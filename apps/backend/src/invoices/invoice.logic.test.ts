import { UnitType } from "@invoice/shared";
import { describe, expect, it } from "vitest";
import {
  buildInvoiceNumberPrefix,
  buildNextInvoiceNumber,
  isValidQuantity,
} from "./invoice.logic";

describe("invoice.logic", () => {
  it("builds daily invoice prefix", () => {
    const date = new Date("2026-03-28T12:00:00.000Z");
    expect(buildInvoiceNumberPrefix(date)).toBe("INV-20260328");
  });

  it("increments invoice number suffix", () => {
    const prefix = "INV-20260328";
    expect(buildNextInvoiceNumber(prefix, `${prefix}-009`)).toBe(`${prefix}-010`);
  });

  it("starts invoice number sequence from 001", () => {
    const prefix = "INV-20260328";
    expect(buildNextInvoiceNumber(prefix, null)).toBe(`${prefix}-001`);
  });

  it("validates quantity rules by unit type", () => {
    expect(isValidQuantity(UnitType.PIECE, 3)).toBe(true);
    expect(isValidQuantity(UnitType.PIECE, 3.5)).toBe(false);
    expect(isValidQuantity(UnitType.KG, 3.5)).toBe(true);
    expect(isValidQuantity(UnitType.KG, 0)).toBe(false);
  });
});
