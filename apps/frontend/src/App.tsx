import { InvoiceDto, ProductDto, ReportSummaryDto } from "@invoice/shared";
import { useEffect, useState } from "react";
import { api } from "./api/client";
import {
  InvoicePrintTemplate,
  PrintSettings,
  exportInvoicePdf,
} from "./components/InvoicePrintTemplate";
import { DailyReportPage } from "./pages/DailyReportPage";
import { InvoiceCreatePage } from "./pages/InvoiceCreatePage";
import { InvoicesPage } from "./pages/InvoicesPage";
import { ProductsPage } from "./pages/ProductsPage";

type View = "products" | "create" | "invoices" | "report";

const PRINT_SETTINGS_KEY = "invoice-print-settings";

const defaultPrintSettings: PrintSettings = {
  shopName: "",
  phone: "",
  footerNote: "",
};

export default function App() {
  const [view, setView] = useState<View>("products");
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [invoices, setInvoices] = useState<InvoiceDto[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceDto | null>(null);
  const [editingInvoice, setEditingInvoice] = useState<InvoiceDto | null>(null);
  const [report, setReport] = useState<ReportSummaryDto | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [thermalWidth, setThermalWidth] = useState<"80" | "58">("80");
  const [printSettings, setPrintSettings] = useState<PrintSettings>(defaultPrintSettings);

  const loadProducts = async () => {
    const data = await api.getProducts();
    setProducts(data);
  };

  const loadInvoices = async () => {
    const data = await api.getInvoices();
    setInvoices(data);
  };

  const loadInvoiceById = async (id: string) => {
    const data = await api.getInvoice(id);
    setSelectedInvoice(data);
  };

  useEffect(() => {
    const bootstrap = async () => {
      try {
        await Promise.all([loadProducts(), loadInvoices()]);

        const raw = localStorage.getItem(PRINT_SETTINGS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PrintSettings>;
          setPrintSettings({
            shopName: parsed.shopName ?? "",
            phone: parsed.phone ?? "",
            footerNote: parsed.footerNote ?? "",
          });
        }
      } catch (err) {
        setBootError(err instanceof Error ? err.message : "تعذر الاتصال بالخادم");
      }
    };

    void bootstrap();
  }, []);

  const printThermal = () => {
    document.body.classList.add("thermal-print");
    if (thermalWidth === "58") {
      document.body.classList.add("thermal-58");
    }

    const cleanup = () => {
      document.body.classList.remove("thermal-print");
      document.body.classList.remove("thermal-58");
      window.removeEventListener("afterprint", cleanup);
    };

    window.addEventListener("afterprint", cleanup);
    window.print();
  };

  const updatePrintSettings = (patch: Partial<PrintSettings>) => {
    setPrintSettings((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem(PRINT_SETTINGS_KEY, JSON.stringify(next));
      return next;
    });
  };

  return (
    <div className="app-shell">
      <header className="hero">
        <h1>نظام الفاتورة اليومية</h1>
        <p>إدارة منتجاتك وفواتير اليوم بسرعة وبدقة</p>
      </header>

      <nav className="nav-tabs">
        <button type="button" className={view === "products" ? "active" : ""} onClick={() => setView("products")}>
          المنتجات
        </button>
        <button type="button" className={view === "create" ? "active" : ""} onClick={() => setView("create")}>
          إنشاء فاتورة
        </button>
        <button type="button" className={view === "invoices" ? "active" : ""} onClick={() => setView("invoices")}>
          الفواتير
        </button>
        <button type="button" className={view === "report" ? "active" : ""} onClick={() => setView("report")}>
          تقرير يومي
        </button>
      </nav>

      {bootError && <p className="error">{bootError}</p>}

      {view === "products" && <ProductsPage products={products} onRefresh={loadProducts} />}
      {view === "create" && (
        <InvoiceCreatePage
          products={products}
          mode={editingInvoice ? "edit" : "create"}
          initialInvoice={editingInvoice}
          onSaved={async (invoiceId) => {
            await Promise.all([loadProducts(), loadInvoices(), loadInvoiceById(invoiceId)]);
            setEditingInvoice(null);
            setView("invoices");
          }}
        />
      )}
      {view === "invoices" && (
        <InvoicesPage
          invoices={invoices}
          onLoaded={setInvoices}
          onSelect={async (invoice) => {
            await loadInvoiceById(invoice.id);
          }}
          onEdit={(invoice) => {
            setEditingInvoice(invoice);
            setView("create");
          }}
        />
      )}
      {view === "report" && <DailyReportPage report={report} onLoaded={setReport} />}

      {selectedInvoice && (
        <section className="panel">
          <div className="actions-row">
            <h2>معاينة الفاتورة</h2>
            <div className="actions-row">
              <select
                value={thermalWidth}
                onChange={(event) => setThermalWidth(event.target.value as "80" | "58")}
              >
                <option value="80">طابعة 80mm</option>
                <option value="58">طابعة 58mm</option>
              </select>
              <button type="button" onClick={() => window.print()}>
                طباعة
              </button>
              <button type="button" onClick={printThermal}>
                طباعة حرارية 80mm
              </button>
              <button type="button" onClick={() => exportInvoicePdf(selectedInvoice, printSettings)}>
                تصدير PDF
              </button>
            </div>
          </div>

          <div className="form-grid print-settings-grid">
            <label>
              اسم المحل
              <input
                value={printSettings.shopName}
                onChange={(event) => updatePrintSettings({ shopName: event.target.value })}
                placeholder="مثال: سوبر ماركت الشام"
              />
            </label>
            <label>
              رقم الهاتف
              <input
                value={printSettings.phone}
                onChange={(event) => updatePrintSettings({ phone: event.target.value })}
                placeholder="09xxxxxxxx"
              />
            </label>
            <label>
              تذييل الفاتورة
              <input
                value={printSettings.footerNote}
                onChange={(event) => updatePrintSettings({ footerNote: event.target.value })}
                placeholder="شكرا لزيارتكم"
              />
            </label>
          </div>

          <InvoicePrintTemplate invoice={selectedInvoice} settings={printSettings} />
        </section>
      )}
    </div>
  );
}
