import { Module } from "@nestjs/common";
import { BackupModule } from "./backup/backup.module";
import { InvoicesModule } from "./invoices/invoices.module";
import { PrismaModule } from "./prisma/prisma.module";
import { ProductsModule } from "./products/products.module";
import { ReportsModule } from "./reports/reports.module";

@Module({
  imports: [PrismaModule, ProductsModule, InvoicesModule, ReportsModule, BackupModule],
})
export class AppModule {}
