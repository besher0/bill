import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { ProductDto } from "@invoice/shared";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { CreateProductDto } from "./dto/create-product.dto";
import { UpdateProductDto } from "./dto/update-product.dto";

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<ProductDto[]> {
    const products = await this.prisma.product.findMany({
      orderBy: { createdAt: "desc" },
    });

    return products.map((product) => ({
      ...product,
      basePrice: product.basePrice.toNumber(),
      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt.toISOString(),
    }));
  }

  async create(payload: CreateProductDto): Promise<ProductDto> {
    const product = await this.prisma.product.create({
      data: {
        name: payload.name.trim(),
        unitType: payload.unitType,
        basePrice: payload.basePrice,
      },
    });

    return {
      ...product,
      basePrice: product.basePrice.toNumber(),
      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt.toISOString(),
    };
  }

  async update(id: string, payload: UpdateProductDto): Promise<ProductDto> {
    const existing = await this.prisma.product.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException("Product not found");
    }

    const product = await this.prisma.product.update({
      where: { id },
      data: {
        ...(payload.name !== undefined ? { name: payload.name.trim() } : {}),
        ...(payload.basePrice !== undefined
          ? { basePrice: payload.basePrice }
          : {}),
        ...(payload.isActive !== undefined ? { isActive: payload.isActive } : {}),
      },
    });

    return {
      ...product,
      basePrice: product.basePrice.toNumber(),
      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt.toISOString(),
    };
  }

  async remove(id: string): Promise<{ success: true }> {
    const existing = await this.prisma.product.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException("Product not found");
    }

    try {
      await this.prisma.product.delete({ where: { id } });
      return { success: true };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2003"
      ) {
        throw new BadRequestException(
          "Cannot delete product because it is already used in invoices. You can disable it instead.",
        );
      }

      throw error;
    }
  }
}
