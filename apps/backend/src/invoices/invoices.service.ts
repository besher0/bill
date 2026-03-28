import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { InvoiceDto, UnitType } from "@invoice/shared";
import type { Prisma, Product } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { CreateInvoiceDto } from "./dto/create-invoice.dto";
import { buildInvoiceNumberPrefix, buildNextInvoiceNumber, isValidQuantity } from "./invoice.logic";
import { UpdateInvoiceDto } from "./dto/update-invoice.dto";

type InvoiceWithItems = Prisma.InvoiceGetPayload<{
  include: {
    items: {
      include: {
        product: true;
      };
    };
  };
}>;

@Injectable()
export class InvoicesService {
  constructor(private readonly prisma: PrismaService) {}

  private async generateInvoiceNumber(
    tx: Prisma.TransactionClient,
    invoiceDate: Date,
  ): Promise<string> {
    const prefix = buildInvoiceNumberPrefix(invoiceDate);
    const latest = await tx.invoice.findFirst({
      where: {
        invoiceNumber: {
          startsWith: `${prefix}-`,
        },
      },
      orderBy: {
        invoiceNumber: "desc",
      },
      select: {
        invoiceNumber: true,
      },
    });

    return buildNextInvoiceNumber(prefix, latest?.invoiceNumber);
  }

  private mapInvoice(invoice: InvoiceWithItems): InvoiceDto {
    return {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber ?? undefined,
      invoiceDate: invoice.invoiceDate.toISOString(),
      currency: invoice.currency,
      subtotal: Number(invoice.subtotal),
      total: Number(invoice.total),
      notes: invoice.notes ?? undefined,
      createdAt: invoice.createdAt.toISOString(),
      items: invoice.items.map((item: InvoiceWithItems["items"][number]) => ({
        id: item.id,
        productId: item.productId ?? "",
        productName: item.product?.name ?? item.productNameSnapshot ?? "منتج محذوف",
        unitType:
          item.product?.unitType ?? item.unitTypeSnapshot ?? UnitType.PIECE,
        quantity: Number(item.quantity),
        unitPriceAtSale: Number(item.unitPriceAtSale),
        lineTotal: Number(item.lineTotal),
      })),
    };
  }

  private async buildLineInputs(payload: CreateInvoiceDto | UpdateInvoiceDto) {
    const productIds = Array.from(new Set(payload.items.map((item) => item.productId)));
    const products = await this.prisma.product.findMany({
      where: {
        id: { in: productIds },
        isActive: true,
      },
    });

    if (products.length !== productIds.length) {
      throw new BadRequestException("One or more selected products are invalid or inactive");
    }

    const productById = new Map<string, Product>(
      products.map((product: Product) => [product.id, product]),
    );

    const lineInputs = payload.items.map((item: CreateInvoiceDto["items"][number]) => {
      const product = productById.get(item.productId);

      if (!product) {
        throw new BadRequestException("Product not found");
      }

      if (!isValidQuantity(product.unitType, item.quantity)) {
        const message =
          product.unitType === "PIECE"
            ? `Quantity for product '${product.name}' must be an integer`
            : `Quantity for product '${product.name}' must be greater than zero`;
        throw new BadRequestException(message);
      }

      const quantity = item.quantity;
      const lineTotal = Number(quantity) * Number(product.basePrice);

      return {
        product,
        quantity,
        lineTotal,
      };
    });

    const subtotal = lineInputs.reduce((acc, line) => acc + line.lineTotal, 0);

    return { lineInputs, subtotal };
  }

  private parseDateStart(value: string): Date {
    const date = new Date(value);
    date.setHours(0, 0, 0, 0);
    return date;
  }

  private parseDateEnd(value: string): Date {
    const date = new Date(value);
    date.setHours(23, 59, 59, 999);
    return date;
  }

  async create(payload: CreateInvoiceDto): Promise<InvoiceDto> {
    const { lineInputs, subtotal } = await this.buildLineInputs(payload);
    const invoiceDate = new Date(payload.invoiceDate);

    const invoice: InvoiceWithItems = await this.prisma.$transaction(async (tx) => {
      const invoiceNumber = await this.generateInvoiceNumber(tx, invoiceDate);

      return tx.invoice.create({
        data: {
          invoiceNumber,
          invoiceDate,
          notes: payload.notes?.trim(),
          currency: "SYP",
          subtotal,
          total: subtotal,
          items: {
            create: lineInputs.map((line) => ({
              productId: line.product.id,
              productNameSnapshot: line.product.name,
              unitTypeSnapshot: line.product.unitType,
              quantity: line.quantity,
              unitPriceAtSale: line.product.basePrice,
              lineTotal: line.lineTotal,
            })),
          },
        },
        include: {
          items: {
            include: {
              product: true,
            },
          },
        },
      });
    });

    return this.mapInvoice(invoice);
  }

  async update(id: string, payload: UpdateInvoiceDto): Promise<InvoiceDto> {
    const existing = await this.prisma.invoice.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException("Invoice not found");
    }

    const { lineInputs, subtotal } = await this.buildLineInputs(payload);

    const invoice = await this.prisma.$transaction(async (tx) => {
      await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });

      return tx.invoice.update({
        where: { id },
        data: {
          invoiceDate: new Date(payload.invoiceDate),
          notes: payload.notes?.trim(),
          currency: "SYP",
          subtotal,
          total: subtotal,
          items: {
            create: lineInputs.map((line) => ({
              productId: line.product.id,
              productNameSnapshot: line.product.name,
              unitTypeSnapshot: line.product.unitType,
              quantity: line.quantity,
              unitPriceAtSale: line.product.basePrice,
              lineTotal: line.lineTotal,
            })),
          },
        },
        include: {
          items: {
            include: {
              product: true,
            },
          },
        },
      });
    });

    return this.mapInvoice(invoice);
  }

  async findAll(filters: { from?: string; to?: string; q?: string }): Promise<InvoiceDto[]> {
    const where: Prisma.InvoiceWhereInput = {};

    if (filters.from || filters.to) {
      where.invoiceDate = {
        ...(filters.from ? { gte: this.parseDateStart(filters.from) } : {}),
        ...(filters.to ? { lte: this.parseDateEnd(filters.to) } : {}),
      };
    }

    if (filters.q) {
      where.OR = [
        {
          invoiceNumber: { contains: filters.q, mode: "insensitive" },
        },
        {
          id: { contains: filters.q, mode: "insensitive" },
        },
        {
          notes: { contains: filters.q, mode: "insensitive" },
        },
      ];
    }

    const invoices: InvoiceWithItems[] = await this.prisma.invoice.findMany({
      where,
      orderBy: { invoiceDate: "desc" },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    return invoices.map((invoice: InvoiceWithItems) => this.mapInvoice(invoice));
  }

  async findOne(id: string): Promise<InvoiceDto> {
    const invoice: InvoiceWithItems | null = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!invoice) {
      throw new NotFoundException("Invoice not found");
    }

    return this.mapInvoice(invoice);
  }

  async remove(id: string): Promise<{ success: true }> {
    const existing = await this.prisma.invoice.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException("Invoice not found");
    }

    await this.prisma.invoice.delete({ where: { id } });
    return { success: true };
  }
}
