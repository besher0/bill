import { Body, Controller, Get, Post } from "@nestjs/common";
import { BackupImportInput } from "@invoice/shared";
import { BackupService } from "./backup.service";

@Controller("backup")
export class BackupController {
  constructor(private readonly backupService: BackupService) {}

  @Get("export")
  exportData() {
    return this.backupService.exportData();
  }

  @Post("import")
  importData(@Body() payload: BackupImportInput) {
    return this.backupService.importData(payload);
  }
}
