import { UnitType } from "./unit-type";

export interface ProductDto {
  id: string;
  name: string;
  unitType: UnitType;
  basePrice: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductInput {
  name: string;
  unitType: UnitType;
  basePrice: number;
}

export interface UpdateProductInput {
  name?: string;
  basePrice?: number;
  isActive?: boolean;
}

export interface CreateInvoiceItemInput {
  productId: string;
  quantity: number;
}

export interface CreateInvoiceInput {
  invoiceDate: string;
  notes?: string;
  items: CreateInvoiceItemInput[];
}

export interface UpdateInvoiceInput {
  invoiceDate: string;
  notes?: string;
  items: CreateInvoiceItemInput[];
}

export interface InvoiceItemDto {
  id: string;
  productId: string;
  productName: string;
  unitType: UnitType;
  quantity: number;
  unitPriceAtSale: number;
  lineTotal: number;
}

export interface InvoiceDto {
  id: string;
  invoiceNumber?: string;
  invoiceDate: string;
  currency: string;
  subtotal: number;
  total: number;
  notes?: string;
  createdAt: string;
  items: InvoiceItemDto[];
}

export interface DailyReportDto {
  date: string;
  totalSales: number;
  invoicesCount: number;
  topProducts: Array<{
    productId: string;
    productName: string;
    unitType: UnitType;
    totalQuantity: number;
    totalSales: number;
  }>;
}

export type ReportPeriod = "daily" | "weekly" | "monthly";

export interface ReportTrendPoint {
  label: string;
  sales: number;
  invoicesCount: number;
}

export interface ReportSummaryDto {
  period: ReportPeriod;
  rangeStart: string;
  rangeEnd: string;
  totalSales: number;
  invoicesCount: number;
  averageInvoiceValue: number;
  topProducts: DailyReportDto["topProducts"];
  trend: ReportTrendPoint[];
}

export interface BackupExportDto {
  exportedAt: string;
  products: Array<{
    name: string;
    unitType: UnitType;
    basePrice: number;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
  }>;
  invoices: Array<{
    invoiceNumber?: string;
    invoiceDate: string;
    currency: string;
    subtotal: number;
    total: number;
    notes?: string;
    createdAt: string;
    updatedAt: string;
    items: Array<{
      productName: string;
      quantity: number;
      unitPriceAtSale: number;
      lineTotal: number;
    }>;
  }>;
}

export interface BackupImportInput {
  mode?: "replace" | "append";
  data: BackupExportDto;
}
