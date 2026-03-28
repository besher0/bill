import { InvoiceDto } from "@invoice/shared";
import { useState } from "react";
import { api } from "../api/client";

interface InvoicesPageProps {
  invoices: InvoiceDto[];
  onLoaded: (invoices: InvoiceDto[]) => void;
  onSelect: (invoice: InvoiceDto) => void;
  onEdit: (invoice: InvoiceDto) => void;
}

export function InvoicesPage({ invoices, onLoaded, onSelect, onEdit }: InvoicesPageProps) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);

  const search = async () => {
    setLoading(true);
    try {
      const result = await api.getInvoices({ from: from || undefined, to: to || undefined, q: q || undefined });
      onLoaded(result);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="panel">
      <h2>قائمة الفواتير والبحث</h2>
      <div className="form-grid">
        <label>
          من تاريخ
          <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label>
          إلى تاريخ
          <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
        <label>
          بحث
          <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="رقم الفاتورة أو ملاحظات" />
        </label>
        <button onClick={search} type="button" disabled={loading}>
          {loading ? "جارٍ البحث..." : "بحث"}
        </button>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>رقم</th>
              <th>تاريخ</th>
              <th>عناصر</th>
              <th>الإجمالي</th>
              <th>فتح</th>
              <th>تعديل</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice) => (
              <tr key={invoice.id}>
                <td>{invoice.invoiceNumber ?? invoice.id.slice(-8)}</td>
                <td>{new Date(invoice.invoiceDate).toLocaleDateString("ar-SY")}</td>
                <td>{invoice.items.length}</td>
                <td>{invoice.total.toLocaleString("ar-SY")} ل.س</td>
                <td>
                  <button type="button" onClick={() => onSelect(invoice)}>
                    عرض
                  </button>
                </td>
                <td>
                  <button type="button" onClick={() => onEdit(invoice)}>
                    تعديل
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
