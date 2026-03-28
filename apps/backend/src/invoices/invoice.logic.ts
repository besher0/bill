import { UnitType } from "@invoice/shared";

export function buildInvoiceNumberPrefix(invoiceDate: Date): string {
  const yyyy = invoiceDate.getFullYear();
  const mm = String(invoiceDate.getMonth() + 1).padStart(2, "0");
  const dd = String(invoiceDate.getDate()).padStart(2, "0");
  return `INV-${yyyy}${mm}${dd}`;
}

export function buildNextInvoiceNumber(prefix: string, latestInvoiceNumber?: string | null): string {
  let nextSequence = 1;

  if (latestInvoiceNumber) {
    const suffix = latestInvoiceNumber.split("-").pop();
    const parsed = suffix ? Number(suffix) : Number.NaN;
    if (Number.isFinite(parsed)) {
      nextSequence = parsed + 1;
    }
  }

  return `${prefix}-${String(nextSequence).padStart(3, "0")}`;
}

export function isValidQuantity(unitType: UnitType, quantity: number): boolean {
  if (quantity <= 0) {
    return false;
  }

  if (unitType === UnitType.PIECE) {
    return Number.isInteger(quantity);
  }

  return true;
}
