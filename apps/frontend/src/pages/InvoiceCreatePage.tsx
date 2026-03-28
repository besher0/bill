import type { CreateInvoiceInput, InvoiceDto, ProductDto } from "@invoice/shared";
import { useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import { unitTypeLabelAr } from "../constants/unit-labels";
import { UnitTypeValues } from "../constants/unit-type";

interface InvoiceCreatePageProps {
  products: ProductDto[];
  mode?: "create" | "edit";
  initialInvoice?: InvoiceDto | null;
  onSaved: (invoiceId: string) => Promise<void>;
}

interface DraftItem {
  productId: string;
  quantity: number;
}

export function InvoiceCreatePage({
  products,
  mode = "create",
  initialInvoice,
  onSaved,
}: InvoiceCreatePageProps) {
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftItem[]>([{ productId: "", quantity: 1 }]);
  const [productQuery, setProductQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeProducts = useMemo(() => products.filter((product) => product.isActive), [products]);
  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) {
      return activeProducts;
    }
    return activeProducts.filter((product) => product.name.toLowerCase().includes(q));
  }, [activeProducts, productQuery]);

  const draftKey = useMemo(
    () =>
      mode === "edit" && initialInvoice
        ? `invoice-draft:edit:${initialInvoice.id}`
        : "invoice-draft:create",
    [mode, initialInvoice],
  );

  useEffect(() => {
    if (mode === "edit" && initialInvoice) {
      setInvoiceDate(initialInvoice.invoiceDate.split("T")[0]);
      setNotes(initialInvoice.notes ?? "");
      setItems(
        initialInvoice.items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
      );
      return;
    }

    setInvoiceDate(new Date().toISOString().split("T")[0]);
    setNotes("");
    setItems([{ productId: "", quantity: 1 }]);
  }, [mode, initialInvoice]);

  useEffect(() => {
    const raw = localStorage.getItem(draftKey);
    if (!raw) {
      return;
    }

    try {
      const parsed = JSON.parse(raw) as {
        invoiceDate: string;
        notes: string;
        items: DraftItem[];
      };

      if (parsed.invoiceDate) setInvoiceDate(parsed.invoiceDate);
      if (typeof parsed.notes === "string") setNotes(parsed.notes);
      if (Array.isArray(parsed.items) && parsed.items.length > 0) setItems(parsed.items);
    } catch {
      localStorage.removeItem(draftKey);
    }
  }, [draftKey]);

  useEffect(() => {
    const payload = JSON.stringify({ invoiceDate, notes, items });
    localStorage.setItem(draftKey, payload);
  }, [draftKey, invoiceDate, notes, items]);

  const updateItem = (index: number, patch: Partial<DraftItem>) => {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const addItem = () => setItems((prev) => [...prev, { productId: "", quantity: 1 }]);

  const removeItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const getProductById = (id: string) => activeProducts.find((product) => product.id === id);

  const normalizeQuantity = (unitType: ProductDto["unitType"] | undefined, rawValue: number) => {
    if (!Number.isFinite(rawValue) || rawValue <= 0) {
      return unitType === UnitTypeValues.PIECE ? 1 : 0.001;
    }

    if (unitType === UnitTypeValues.PIECE) {
      return Math.max(1, Math.round(rawValue));
    }

    return Number(rawValue.toFixed(3));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) {
      return;
    }
    setError(null);

    const cleaned = items.filter((item) => item.productId && item.quantity > 0);

    if (cleaned.length === 0) {
      setError("يجب إدخال عنصر واحد على الأقل");
      return;
    }

    for (const item of cleaned) {
      const product = getProductById(item.productId);
      if (!product) {
        setError("يوجد منتج غير صالح");
        return;
      }
      if (product.unitType === UnitTypeValues.PIECE && !Number.isInteger(item.quantity)) {
        setError(`المنتج ${product.name} يباع بالقطعة ويحتاج رقمًا صحيحًا`);
        return;
      }
    }

    const payload: CreateInvoiceInput = {
      invoiceDate: new Date(invoiceDate).toISOString(),
      notes: notes.trim() || undefined,
      items: cleaned,
    };

    setLoading(true);
    try {
      const saved =
        mode === "edit" && initialInvoice
          ? await api.updateInvoice(initialInvoice.id, payload)
          : await api.createInvoice(payload);

      localStorage.removeItem(draftKey);

      if (mode === "create") {
        setItems([{ productId: "", quantity: 1 }]);
        setNotes("");
      }

      await onSaved(saved.id);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : mode === "edit"
            ? "فشل تعديل الفاتورة"
            : "فشل إنشاء الفاتورة",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="panel">
      <h2>{mode === "edit" ? "تعديل الفاتورة" : "إنشاء فاتورة يومية"}</h2>
      <form className="invoice-form" onSubmit={submit}>
        <div className="form-grid">
          <label>
            بحث سريع عن منتج
            <input
              value={productQuery}
              onChange={(event) => setProductQuery(event.target.value)}
              placeholder="اكتب اسم المنتج..."
            />
          </label>
          <label>
            تاريخ الفاتورة
            <input type="date" value={invoiceDate} onChange={(event) => setInvoiceDate(event.target.value)} />
          </label>
          <label>
            ملاحظات
            <input value={notes} onChange={(event) => setNotes(event.target.value)} />
          </label>
        </div>

        <div className="items-list">
          {items.map((item, index) => {
            const product = getProductById(item.productId);
            return (
              <div className="item-row" key={`${index}-${item.productId}`}>
                <select
                  required
                  value={item.productId}
                  onChange={(event) => {
                    const nextProductId = event.target.value;
                    const nextProduct = getProductById(nextProductId);
                    updateItem(index, {
                      productId: nextProductId,
                      quantity: normalizeQuantity(nextProduct?.unitType, item.quantity),
                    });
                  }}
                >
                  <option value="">اختر منتج</option>
                  {filteredProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} - {p.basePrice.toLocaleString("ar-SY")} ل.س / {unitTypeLabelAr[p.unitType]}
                    </option>
                  ))}
                </select>
                <input
                  required
                  min={product?.unitType === UnitTypeValues.PIECE ? "1" : "0.001"}
                  step={product?.unitType === UnitTypeValues.PIECE ? "1" : "0.001"}
                  type="number"
                  value={item.quantity}
                  onChange={(event) =>
                    updateItem(index, {
                      quantity: normalizeQuantity(product?.unitType, Number(event.target.value)),
                    })
                  }
                />
                <button type="button" onClick={() => removeItem(index)} disabled={items.length <= 1}>
                  حذف
                </button>
              </div>
            );
          })}
        </div>

        <div className="actions-row">
          <button type="button" onClick={addItem}>
            إضافة سطر
          </button>
          <button disabled={loading} type="submit">
            {loading
              ? mode === "edit"
                ? "جارٍ التعديل..."
                : "جارٍ الإنشاء..."
              : mode === "edit"
                ? "حفظ التعديل"
                : "حفظ الفاتورة"}
          </button>
        </div>
      </form>
      {error && <p className="error">{error}</p>}
    </section>
  );
}
