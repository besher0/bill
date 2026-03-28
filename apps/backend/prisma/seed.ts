import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const products = [
    { name: "سكر", unitType: "KG", basePrice: 12000 },
    { name: "رز", unitType: "KG", basePrice: 15000 },
    { name: "ماء", unitType: "PIECE", basePrice: 3000 },
  ] as const;

  for (const product of products) {
    await prisma.product.upsert({
      where: { name: product.name },
      update: {
        basePrice: product.basePrice,
        unitType: product.unitType,
        isActive: true,
      },
      create: product,
    });
  }
}

main()
  .catch((error) => {
    console.error(error);
    throw error;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
