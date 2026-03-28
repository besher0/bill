import { InvoiceDto } from "@invoice/shared";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { unitTypeLabelAr } from "../constants/unit-labels";

interface InvoicePrintTemplateProps {
  invoice: InvoiceDto;
  settings?: PrintSettings;
}

export interface PrintSettings {
  shopName: string;
  phone: string;
  footerNote: string;
}

const currency = new Intl.NumberFormat("ar-SY", {
  style: "currency",
  currency: "SYP",
  maximumFractionDigits: 2,
});

const ARABIC_FONT_FILE = "NotoNaskhArabic-Regular.ttf";
const ARABIC_FONT_FAMILY = "NotoNaskhArabic";
const ARABIC_FONT_URL =
  "https://cdn.jsdelivr.net/npm/@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-arabic-400-normal.ttf";

let cachedArabicFontBase64: string | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;

  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }

  return btoa(binary);
}

async function ensureArabicFont(doc: jsPDF): Promise<void> {
  const anyDoc = doc as unknown as {
    addFileToVFS?: (fileName: string, data: string) => void;
    addFont?: (fileName: string, family: string, style: string) => void;
    getFontList?: () => Record<string, string[]>;
  };

  const fontList = anyDoc.getFontList?.();
  if (fontList?.[ARABIC_FONT_FAMILY]) {
    return;
  }

  if (!cachedArabicFontBase64) {
    const response = await fetch(ARABIC_FONT_URL);
    if (!response.ok) {
      throw new Error("Failed to load Arabic font");
    }

    const fontBuffer = await response.arrayBuffer();
    cachedArabicFontBase64 = arrayBufferToBase64(fontBuffer);
  }

  if (!anyDoc.addFileToVFS || !anyDoc.addFont) {
    throw new Error("jsPDF font VFS APIs are not available");
  }

  anyDoc.addFileToVFS(ARABIC_FONT_FILE, cachedArabicFontBase64);
  anyDoc.addFont(ARABIC_FONT_FILE, ARABIC_FONT_FAMILY, "normal");
}

const defaultPrintSettings: PrintSettings = {
  shopName: "",
  phone: "",
  footerNote: "",
};

export function InvoicePrintTemplate({ invoice, settings }: InvoicePrintTemplateProps) {
  const resolved = settings ?? defaultPrintSettings;

  return (
    <div id="print-area" className="print-card">
      <header className="print-header">
        <div>
          <h2>{resolved.shopName || "فاتورة يومية"}</h2>
          {resolved.phone && <p className="print-meta">هاتف: {resolved.phone}</p>}
        </div>
        <div>
          <p>رقم الفاتورة: {invoice.invoiceNumber ?? invoice.id}</p>
          <p>التاريخ: {new Date(invoice.invoiceDate).toLocaleDateString("ar-SY")}</p>
        </div>
      </header>
      <table>
        <thead>
          <tr>
            <th>المنتج</th>
            <th>الوحدة</th>
            <th>الكمية</th>
            <th>سعر الوحدة</th>
            <th>الإجمالي</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((item) => (
            <tr key={item.id}>
              <td>{item.productName}</td>
              <td>{unitTypeLabelAr[item.unitType]}</td>
              <td>{item.quantity}</td>
              <td>{currency.format(item.unitPriceAtSale)}</td>
              <td>{currency.format(item.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <footer className="print-footer">
        <div>
          <strong>الإجمالي النهائي: {currency.format(invoice.total)}</strong>
          {resolved.footerNote && <p className="print-meta">{resolved.footerNote}</p>}
        </div>
      </footer>
    </div>
  );
}

export async function exportInvoicePdf(invoice: InvoiceDto, settings?: PrintSettings) {
  const resolved = settings ?? defaultPrintSettings;
  const printArea = document.getElementById("print-area");

  if (!printArea) {
    throw new Error("Invoice print area not found");
  }

  const doc = new jsPDF({
    orientation: "p",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 10;

  try {
    await ensureArabicFont(doc);

    const anyDoc = doc as unknown as {
      processArabic?: (text: string) => string;
      setR2L?: (value: boolean) => void;
    };

    const shapeArabic = (text: string) => {
      return anyDoc.processArabic ? anyDoc.processArabic(text) : text;
    };

    anyDoc.setR2L?.(true);
    doc.setFont(ARABIC_FONT_FAMILY, "normal");

    const rightX = pageWidth - margin;
    let y = margin + 6;

    doc.setFontSize(16);
    doc.text(shapeArabic(resolved.shopName || "فاتورة يومية"), rightX, y, { align: "right" });
    y += 8;

    doc.setFontSize(11);
    if (resolved.phone) {
      doc.text(shapeArabic(`هاتف: ${resolved.phone}`), rightX, y, { align: "right" });
      y += 6;
    }
    doc.text(shapeArabic(`رقم الفاتورة: ${invoice.invoiceNumber ?? invoice.id}`), rightX, y, {
      align: "right",
    });
    y += 6;
    doc.text(
      shapeArabic(`التاريخ: ${new Date(invoice.invoiceDate).toLocaleDateString("ar-SY")}`),
      rightX,
      y,
      { align: "right" },
    );
    y += 8;

    const productX = 190;
    const unitX = 150;
    const qtyX = 122;
    const unitPriceX = 92;
    const totalX = 62;

    const drawHeader = () => {
      doc.setFontSize(11);
      doc.text(shapeArabic("المنتج"), productX, y, { align: "right" });
      doc.text(shapeArabic("الوحدة"), unitX, y, { align: "right" });
      doc.text(shapeArabic("الكمية"), qtyX, y, { align: "right" });
      doc.text(shapeArabic("سعر الوحدة"), unitPriceX, y, { align: "right" });
      doc.text(shapeArabic("الإجمالي"), totalX, y, { align: "right" });
      y += 2;
      doc.line(margin, y, pageWidth - margin, y);
      y += 5;
    };

    drawHeader();

    for (const item of invoice.items) {
      if (y > pageHeight - margin - 12) {
        doc.addPage();
        y = margin + 6;
        drawHeader();
      }

      doc.setFontSize(10);
      doc.text(shapeArabic(item.productName), productX, y, { align: "right" });
      doc.text(shapeArabic(unitTypeLabelAr[item.unitType]), unitX, y, { align: "right" });
      doc.text(shapeArabic(String(item.quantity)), qtyX, y, { align: "right" });
      doc.text(shapeArabic(currency.format(item.unitPriceAtSale)), unitPriceX, y, { align: "right" });
      doc.text(shapeArabic(currency.format(item.lineTotal)), totalX, y, { align: "right" });
      y += 6;
    }

    y += 2;
    doc.line(margin, y, pageWidth - margin, y);
    y += 8;
    doc.setFontSize(12);
    doc.text(shapeArabic(`الإجمالي النهائي: ${currency.format(invoice.total)}`), rightX, y, {
      align: "right",
    });

    if (resolved.footerNote) {
      y += 7;
      doc.setFontSize(10);
      doc.text(shapeArabic(resolved.footerNote), rightX, y, {
        align: "right",
      });
    }

    doc.save(`invoice-${invoice.id}.pdf`);
    return;
  } catch {
    // Fallback to raster export if font loading/shaping is unavailable.
  }

  const canvas = await html2canvas(printArea, {
    scale: 2,
    useCORS: true,
    backgroundColor: "#ffffff",
  });

  const imgData = canvas.toDataURL("image/png");

  const contentWidth = pageWidth - margin * 2;
  const contentHeight = pageHeight - margin * 2;

  const imageWidth = contentWidth;
  const imageHeight = (canvas.height * imageWidth) / canvas.width;

  let remainingHeight = imageHeight;
  let yOffset = margin;

  doc.addImage(imgData, "PNG", margin, yOffset, imageWidth, imageHeight, undefined, "FAST");
  remainingHeight -= contentHeight;

  while (remainingHeight > 0) {
    doc.addPage();
    yOffset = margin - (imageHeight - remainingHeight);
    doc.addImage(imgData, "PNG", margin, yOffset, imageWidth, imageHeight, undefined, "FAST");
    remainingHeight -= contentHeight;
  }

  doc.save(`invoice-${invoice.id}.pdf`);
}
