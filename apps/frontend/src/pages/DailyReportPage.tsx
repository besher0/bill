import { BackupExportDto, ReportPeriod, ReportSummaryDto } from "@invoice/shared";
import { useRef, useState } from "react";
import { api } from "../api/client";
import { unitTypeLabelAr } from "../constants/unit-labels";

interface DailyReportPageProps {
  report: ReportSummaryDto | null;
  onLoaded: (report: ReportSummaryDto) => void;
}

export function DailyReportPage({ report, onLoaded }: DailyReportPageProps) {
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [period, setPeriod] = useState<ReportPeriod>("daily");
  const [importMode, setImportMode] = useState<"append" | "replace">("append");
  const [loading, setLoading] = useState(false);
  const [backupLoading, setBackupLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadReport = async () => {
    setLoading(true);
    try {
      const result = await api.getReportSummary(period, date);
      onLoaded(result);
    } finally {
      setLoading(false);
    }
  };

  const exportBackup = async () => {
    setBackupLoading(true);
    try {
      const backup = await api.exportBackup();
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setBackupLoading(false);
    }
  };

  const importBackup = async (file: File) => {
    setBackupLoading(true);
    try {
      const text = await file.text();
      const data = JSON.parse(text) as BackupExportDto;
      await api.importBackup({ mode: importMode, data });
      await loadReport();
      alert("تم استيراد النسخة الاحتياطية بنجاح");
    } catch {
      alert("تعذر استيراد النسخة الاحتياطية. تأكد من الملف.");
    } finally {
      setBackupLoading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return (
    <section className="panel">
      <h2>ملخص مبيعات اليوم</h2>
      <div className="form-grid">
        <label>
          الفترة
          <select value={period} onChange={(event) => setPeriod(event.target.value as ReportPeriod)}>
            <option value="daily">يومي</option>
            <option value="weekly">أسبوعي</option>
            <option value="monthly">شهري</option>
          </select>
        </label>
        <label>
          تاريخ مرجعي
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </label>
        <button type="button" onClick={loadReport} disabled={loading}>
          {loading ? "جارٍ التحميل..." : "تحميل التقرير"}
        </button>
        <button type="button" onClick={exportBackup} disabled={backupLoading}>
          {backupLoading ? "جارٍ التصدير..." : "تصدير نسخة احتياطية"}
        </button>
        <label>
          وضع الاستيراد
          <select
            value={importMode}
            onChange={(event) => setImportMode(event.target.value as "append" | "replace")}
          >
            <option value="append">إضافة (Append)</option>
            <option value="replace">استبدال كامل (Replace)</option>
          </select>
        </label>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={backupLoading}
        >
          {backupLoading ? "جارٍ الاستيراد..." : "استيراد نسخة احتياطية"}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) {
              void importBackup(file);
            }
          }}
        />
      </div>

      {report && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <h3>إجمالي المبيعات</h3>
              <p>{report.totalSales.toLocaleString("ar-SY")} ل.س</p>
            </div>
            <div className="kpi-card">
              <h3>عدد الفواتير</h3>
              <p>{report.invoicesCount}</p>
            </div>
            <div className="kpi-card">
              <h3>متوسط الفاتورة</h3>
              <p>{report.averageInvoiceValue.toLocaleString("ar-SY")} ل.س</p>
            </div>
            <div className="kpi-card">
              <h3>نطاق التقرير</h3>
              <p>
                {report.rangeStart} - {report.rangeEnd}
              </p>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>اليوم</th>
                  <th>المبيعات</th>
                  <th>عدد الفواتير</th>
                </tr>
              </thead>
              <tbody>
                {report.trend.map((point) => (
                  <tr key={point.label}>
                    <td>{point.label}</td>
                    <td>{point.sales.toLocaleString("ar-SY")} ل.س</td>
                    <td>{point.invoicesCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>المنتج</th>
                  <th>الوحدة</th>
                  <th>الكمية</th>
                  <th>المبيعات</th>
                </tr>
              </thead>
              <tbody>
                {report.topProducts.map((row) => (
                  <tr key={row.productId}>
                    <td>{row.productName}</td>
                    <td>{unitTypeLabelAr[row.unitType]}</td>
                    <td>{row.totalQuantity}</td>
                    <td>{row.totalSales.toLocaleString("ar-SY")} ل.س</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
