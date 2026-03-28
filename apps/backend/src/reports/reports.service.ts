import { BadRequestException, Injectable } from "@nestjs/common";
import { DailyReportDto, ReportPeriod, ReportSummaryDto, UnitType } from "@invoice/shared";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  private buildRange(date: Date, period: ReportPeriod) {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);

    const end = new Date(start);

    if (period === "daily") {
      end.setDate(end.getDate() + 1);
      return { start, end };
    }

    if (period === "weekly") {
      const day = start.getDay();
      const diffToMonday = day === 0 ? -6 : 1 - day;
      start.setDate(start.getDate() + diffToMonday);
      end.setTime(start.getTime());
      end.setDate(end.getDate() + 7);
      return { start, end };
    }

    if (period === "monthly") {
      start.setDate(1);
      end.setTime(start.getTime());
      end.setMonth(end.getMonth() + 1);
      return { start, end };
    }

    throw new BadRequestException("Invalid report period");
  }

  private formatDateLabel(date: Date): string {
    return date.toISOString().split("T")[0];
  }

  async daily(date?: string): Promise<DailyReportDto> {
    const targetDate = date ? new Date(date) : new Date();
    const dayStart = new Date(targetDate);
    dayStart.setHours(0, 0, 0, 0);

    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);

    const invoices = await this.prisma.invoice.findMany({
      where: {
        invoiceDate: {
          gte: dayStart,
          lt: dayEnd,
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

    const topProductsMap = new Map<
      string,
      {
        productId: string;
        productName: string;
        unitType: UnitType;
        totalQuantity: number;
        totalSales: number;
      }
    >();

    let totalSales = 0;

    for (const invoice of invoices) {
      totalSales += Number(invoice.total);

      for (const item of invoice.items) {
        const key =
          item.productId ??
          `deleted:${item.productNameSnapshot ?? "unknown"}:${item.unitTypeSnapshot ?? "PIECE"}`;
        const productName = item.product?.name ?? item.productNameSnapshot ?? "منتج محذوف";
        const unitType = item.product?.unitType ?? item.unitTypeSnapshot ?? UnitType.PIECE;
        const current = topProductsMap.get(key);

        if (!current) {
          topProductsMap.set(key, {
            productId: key,
            productName,
            unitType,
            totalQuantity: Number(item.quantity),
            totalSales: Number(item.lineTotal),
          });
          continue;
        }

        current.totalQuantity += Number(item.quantity);
        current.totalSales += Number(item.lineTotal);
      }
    }

    const topProducts = Array.from(topProductsMap.values())
      .map((entry) => ({
        productId: entry.productId,
        productName: entry.productName,
        unitType: entry.unitType,
        totalQuantity: entry.totalQuantity,
        totalSales: entry.totalSales,
      }))
      .sort((a, b) => b.totalSales - a.totalSales)
      .slice(0, 10);

    return {
      date: dayStart.toISOString().split("T")[0],
      totalSales,
      invoicesCount: invoices.length,
      topProducts,
    };
  }

  async summary(period: ReportPeriod, date?: string): Promise<ReportSummaryDto> {
    const targetDate = date ? new Date(date) : new Date();
    const { start, end } = this.buildRange(targetDate, period);

    const invoices = await this.prisma.invoice.findMany({
      where: {
        invoiceDate: {
          gte: start,
          lt: end,
        },
      },
      orderBy: { invoiceDate: "asc" },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    const topProductsMap = new Map<
      string,
      {
        productId: string;
        productName: string;
        unitType: UnitType;
        totalQuantity: number;
        totalSales: number;
      }
    >();
    const trendMap = new Map<string, { sales: number; invoicesCount: number }>();

    let totalSales = 0;

    for (const invoice of invoices) {
      const invoiceDate = new Date(invoice.invoiceDate);
      const trendKey = this.formatDateLabel(invoiceDate);
      const trendEntry = trendMap.get(trendKey) ?? { sales: 0, invoicesCount: 0 };

      trendEntry.sales += Number(invoice.total);
      trendEntry.invoicesCount += 1;
      trendMap.set(trendKey, trendEntry);

      totalSales += Number(invoice.total);

      for (const item of invoice.items) {
        const key =
          item.productId ??
          `deleted:${item.productNameSnapshot ?? "unknown"}:${item.unitTypeSnapshot ?? "PIECE"}`;
        const productName = item.product?.name ?? item.productNameSnapshot ?? "منتج محذوف";
        const unitType = item.product?.unitType ?? item.unitTypeSnapshot ?? UnitType.PIECE;
        const current = topProductsMap.get(key);

        if (!current) {
          topProductsMap.set(key, {
            productId: key,
            productName,
            unitType,
            totalQuantity: Number(item.quantity),
            totalSales: Number(item.lineTotal),
          });
          continue;
        }

        current.totalQuantity += Number(item.quantity);
        current.totalSales += Number(item.lineTotal);
      }
    }

    const topProducts = Array.from(topProductsMap.values())
      .sort((a, b) => b.totalSales - a.totalSales)
      .slice(0, 10);

    const trend = Array.from(trendMap.entries())
      .map(([label, entry]) => ({
        label,
        sales: entry.sales,
        invoicesCount: entry.invoicesCount,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));

    return {
      period,
      rangeStart: this.formatDateLabel(start),
      rangeEnd: this.formatDateLabel(new Date(end.getTime() - 1)),
      totalSales,
      invoicesCount: invoices.length,
      averageInvoiceValue: invoices.length ? totalSales / invoices.length : 0,
      topProducts,
      trend,
    };
  }
}
