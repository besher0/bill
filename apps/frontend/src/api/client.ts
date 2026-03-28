import {
  BackupExportDto,
  BackupImportInput,
  CreateInvoiceInput,
  CreateProductInput,
  DailyReportDto,
  InvoiceDto,
  ProductDto,
  ReportPeriod,
  ReportSummaryDto,
  UpdateInvoiceInput,
  UpdateProductInput,
} from "@invoice/shared";

const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    const text = await response.text();
    let message = text || "Request failed";

    try {
      const parsed = JSON.parse(text) as { message?: string | string[] };
      if (Array.isArray(parsed.message)) {
        message = parsed.message.join(" | ");
      } else if (parsed.message) {
        message = parsed.message;
      }
    } catch {
      // Keep plain text fallback.
    }

    if (/duplicate|unique constraint|already exists/i.test(message)) {
      throw new Error("القيمة موجودة مسبقًا. يرجى إدخال قيمة مختلفة.");
    }

    if (/invalid or inactive|not found|cannot delete product/i.test(message)) {
      throw new Error("تعذر تنفيذ العملية بسبب بيانات غير صالحة أو عنصر مستخدم سابقًا.");
    }

    if (/validation/i.test(message) || response.status === 400) {
      throw new Error("البيانات المدخلة غير صحيحة. يرجى التحقق من الحقول.");
    }

    if (response.status >= 500) {
      throw new Error("حدث خطأ داخلي في الخادم. حاول مرة أخرى بعد قليل.");
    }

    throw new Error(message);
  }

  return (await response.json()) as T;
}

export const api = {
  getProducts: () => request<ProductDto[]>("/products"),
  createProduct: (payload: CreateProductInput) =>
    request<ProductDto>("/products", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateProduct: (id: string, payload: UpdateProductInput) =>
    request<ProductDto>(`/products/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteProduct: (id: string) =>
    request<{ success: true }>(`/products/${id}`, {
      method: "DELETE",
    }),
  createInvoice: (payload: CreateInvoiceInput) =>
    request<InvoiceDto>("/invoices", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateInvoice: (id: string, payload: UpdateInvoiceInput) =>
    request<InvoiceDto>(`/invoices/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  getInvoices: (query?: { from?: string; to?: string; q?: string }) => {
    const params = new URLSearchParams();
    if (query?.from) params.set("from", query.from);
    if (query?.to) params.set("to", query.to);
    if (query?.q) params.set("q", query.q);

    const suffix = params.toString() ? `?${params.toString()}` : "";
    return request<InvoiceDto[]>(`/invoices${suffix}`);
  },
  getInvoice: (id: string) => request<InvoiceDto>(`/invoices/${id}`),
  getDailyReport: (date?: string) => {
    const suffix = date ? `?date=${date}` : "";
    return request<DailyReportDto>(`/reports/daily${suffix}`);
  },
  getReportSummary: (period: ReportPeriod, date?: string) => {
    const params = new URLSearchParams({ period });
    if (date) {
      params.set("date", date);
    }
    return request<ReportSummaryDto>(`/reports/summary?${params.toString()}`);
  },
  exportBackup: () => request<BackupExportDto>("/backup/export"),
  importBackup: (payload: BackupImportInput) =>
    request<{ success: true; importedInvoices: number }>("/backup/import", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
