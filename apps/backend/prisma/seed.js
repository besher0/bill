"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    const products = [
        { name: "سكر", unitType: client_1.UnitType.KG, basePrice: 12000 },
        { name: "رز", unitType: client_1.UnitType.KG, basePrice: 15000 },
        { name: "ماء", unitType: client_1.UnitType.PIECE, basePrice: 3000 },
    ];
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
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
