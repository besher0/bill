import { BadRequestException, Injectable } from "@nestjs/common";
import { BackupExportDto, BackupImportInput } from "@invoice/shared";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class BackupService {
  constructor(private readonly prisma: PrismaService) {}

  async exportData(): Promise<BackupExportDto> {
    const products = await this.prisma.product.findMany({
      orderBy: { createdAt: "asc" },
    });

    const invoices = await this.prisma.invoice.findMany({
      orderBy: { invoiceDate: "asc" },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    return {
      exportedAt: new Date().toISOString(),
      products: products.map((product) => ({
        name: product.name,
        unitType: product.unitType,
        basePrice: Number(product.basePrice),
        isActive: product.isActive,
        createdAt: product.createdAt.toISOString(),
        updatedAt: product.updatedAt.toISOString(),
      })),
      invoices: invoices.map((invoice) => ({
        invoiceNumber: invoice.invoiceNumber ?? undefined,
        invoiceDate: invoice.invoiceDate.toISOString(),
        currency: invoice.currency,
        subtotal: Number(invoice.subtotal),
        total: Number(invoice.total),
        notes: invoice.notes ?? undefined,
        createdAt: invoice.createdAt.toISOString(),
        updatedAt: invoice.updatedAt.toISOString(),
        items: invoice.items.map((item) => ({
          productName: item.product?.name ?? item.productNameSnapshot ?? "منتج محذوف",
          quantity: Number(item.quantity),
          unitPriceAtSale: Number(item.unitPriceAtSale),
          lineTotal: Number(item.lineTotal),
        })),
      })),
    };
  }

  async importData(payload: BackupImportInput): Promise<{ success: true; importedInvoices: number }> {
    if (!payload?.data) {
      throw new BadRequestException("Backup payload is required");
    }

    const mode = payload.mode ?? "replace";

    await this.prisma.$transaction(async (tx) => {
      if (mode === "replace") {
        await tx.invoiceItem.deleteMany();
        await tx.invoice.deleteMany();
        await tx.product.deleteMany();
      }

      const productIdByName = new Map<string, string>();

      for (const product of payload.data.products) {
        const upserted = await tx.product.upsert({
          where: { name: product.name },
          update: {
            unitType: product.unitType,
            basePrice: new Prisma.Decimal(product.basePrice),
            isActive: product.isActive,
          },
          create: {
            name: product.name,
            unitType: product.unitType,
            basePrice: new Prisma.Decimal(product.basePrice),
            isActive: product.isActive,
          },
        });

        productIdByName.set(product.name, upserted.id);
      }

      for (const invoice of payload.data.invoices) {
        if (mode === "append" && invoice.invoiceNumber) {
          const existing = await tx.invoice.findFirst({
            where: { invoiceNumber: invoice.invoiceNumber },
          });

          if (existing) {
            continue;
          }
        }

        await tx.invoice.create({
          data: {
            invoiceNumber: invoice.invoiceNumber,
            invoiceDate: new Date(invoice.invoiceDate),
            currency: invoice.currency,
            subtotal: new Prisma.Decimal(invoice.subtotal),
            total: new Prisma.Decimal(invoice.total),
            notes: invoice.notes,
            items: {
              create: invoice.items.map((item) => {
                const productId = productIdByName.get(item.productName);

                if (!productId) {
                  throw new BadRequestException(
                    `Product '${item.productName}' from backup was not found during import`,
                  );
                }

                return {
                  productId,
                  productNameSnapshot: item.productName,
                  unitTypeSnapshot:
                    payload.data.products.find((product) => product.name === item.productName)
                      ?.unitType ?? "PIECE",
                  quantity: new Prisma.Decimal(item.quantity),
                  unitPriceAtSale: new Prisma.Decimal(item.unitPriceAtSale),
                  lineTotal: new Prisma.Decimal(item.lineTotal),
                };
              }),
            },
          },
        });
      }
    });

    return { success: true, importedInvoices: payload.data.invoices.length };
  }
}
