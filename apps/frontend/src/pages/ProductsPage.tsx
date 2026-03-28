import type { CreateProductInput, ProductDto } from "@invoice/shared";
import { useState } from "react";
import { api } from "../api/client";
import { unitTypeLabelAr } from "../constants/unit-labels";
import { UnitTypeValues } from "../constants/unit-type";

interface ProductsPageProps {
  products: ProductDto[];
  onRefresh: () => Promise<void>;
}

export function ProductsPage({ products, onRefresh }: ProductsPageProps) {
  const [form, setForm] = useState<CreateProductInput>({
    name: "",
    unitType: UnitTypeValues.PIECE,
    basePrice: 0,
  });
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await api.createProduct({
        ...form,
        name: form.name.trim(),
      });
      setForm({ name: "", unitType: UnitTypeValues.PIECE, basePrice: 0 });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل إضافة المنتج");
    } finally {
      setLoading(false);
    }
  };

  const toggleActive = async (product: ProductDto) => {
    await api.updateProduct(product.id, { isActive: !product.isActive });
    await onRefresh();
  };

  const deleteProduct = async (product: ProductDto) => {
    const confirmed = window.confirm(`هل تريد حذف المنتج \"${product.name}\"؟`);
    if (!confirmed) {
      return;
    }

    setError(null);
    setDeletingId(product.id);
    try {
      await api.deleteProduct(product.id);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل حذف المنتج");
    } finally {
      setDeletingId(null);
    }
  };

  const startEdit = (product: ProductDto) => {
    setError(null);
    setEditingId(product.id);
    setEditName(product.name);
    setEditPrice(product.basePrice);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName("");
    setEditPrice(0);
  };

  const saveEdit = async (product: ProductDto) => {
    if (!editName.trim()) {
      setError("اسم المنتج مطلوب");
      return;
    }

    if (!Number.isFinite(editPrice) || editPrice <= 0) {
      setError("السعر يجب أن يكون أكبر من صفر");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      await api.updateProduct(product.id, {
        name: editName.trim(),
        basePrice: editPrice,
      });
      await onRefresh();
      cancelEdit();
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل تعديل المنتج");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="panel">
      <h2>إدارة المنتجات</h2>
      <form className="form-grid" onSubmit={handleSubmit}>
        <label>
          اسم المنتج
          <input
            required
            value={form.name}
            onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
          />
        </label>
        <label>
          الوحدة
          <select
            value={form.unitType}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, unitType: event.target.value as CreateProductInput["unitType"] }))
            }
          >
            <option value={UnitTypeValues.PIECE}>قطعة</option>
            <option value={UnitTypeValues.KG}>كيلو</option>
          </select>
        </label>
        <label>
          السعر الأساسي
          <input
            required
            type="number"
            step="0.01"
            min="0.01"
            value={form.basePrice}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, basePrice: Number(event.target.value) }))
            }
          />
        </label>
        <button disabled={loading} type="submit">
          {loading ? "جارٍ الحفظ..." : "إضافة منتج"}
        </button>
      </form>
      {error && <p className="error">{error}</p>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>المنتج</th>
              <th>الوحدة</th>
              <th>السعر</th>
              <th>الحالة</th>
              <th>إجراء</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.id}>
                <td>
                  {editingId === product.id ? (
                    <input
                      value={editName}
                      onChange={(event) => setEditName(event.target.value)}
                    />
                  ) : (
                    product.name
                  )}
                </td>
                <td>{unitTypeLabelAr[product.unitType]}</td>
                <td>
                  {editingId === product.id ? (
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={editPrice}
                      onChange={(event) => setEditPrice(Number(event.target.value))}
                    />
                  ) : (
                    `${product.basePrice.toLocaleString("ar-SY")} ل.س`
                  )}
                </td>
                <td>{product.isActive ? "نشط" : "معطل"}</td>
                <td>
                  <div className="actions-row">
                    {editingId === product.id ? (
                      <>
                        <button onClick={() => saveEdit(product)} type="button" disabled={loading}>
                          {loading ? "جارٍ الحفظ..." : "حفظ"}
                        </button>
                        <button onClick={cancelEdit} type="button" disabled={loading}>
                          إلغاء
                        </button>
                      </>
                    ) : (
                      <>
                        <button onClick={() => startEdit(product)} type="button">
                          تعديل
                        </button>
                        <button onClick={() => toggleActive(product)} type="button">
                          {product.isActive ? "تعطيل" : "تفعيل"}
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => deleteProduct(product)}
                      type="button"
                      disabled={deletingId === product.id || editingId === product.id}
                    >
                      {deletingId === product.id ? "جارٍ الحذف..." : "حذف"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
