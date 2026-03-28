import { Controller, Get, Query } from "@nestjs/common";
import { ReportPeriod } from "@invoice/shared";
import { ReportsService } from "./reports.service";

@Controller("reports")
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get("daily")
  getDaily(@Query("date") date?: string) {
    return this.reportsService.daily(date);
  }

  @Get("summary")
  getSummary(
    @Query("period") period: ReportPeriod = "daily",
    @Query("date") date?: string,
  ) {
    return this.reportsService.summary(period, date);
  }
}
