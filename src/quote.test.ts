import { describe, expect, it } from "vitest";

import {
  calculateGrandTotal,
  calculateLineSubtotal,
  createDefaultQuote,
  formatCurrency,
  normalizeQuote,
  sanitizeNumericInput,
  toNonNegativeNumber,
  type QuoteRow,
} from "./quote";

function row(quantity: string, unitPrice: string, id = "row-1"): QuoteRow {
  return { id, description: "Item", quantity, unitPrice };
}

describe("quote calculations", () => {
  it("rounds each line to cents before summing the grand total", () => {
    const rows = [row("3", "0.335", "a"), row("2.5", "4.20", "b")];

    expect(calculateLineSubtotal(rows[0])).toBe(1.01);
    expect(calculateGrandTotal(rows)).toBe(11.51);
  });

  it("treats empty, negative, malformed, and non-finite values as zero", () => {
    expect(toNonNegativeNumber("")).toBe(0);
    expect(toNonNegativeNumber("-4")).toBe(0);
    expect(toNonNegativeNumber("not-a-number")).toBe(0);
    expect(calculateLineSubtotal(row("1e309", "10"))).toBe(0);
    expect(calculateGrandTotal([row("-2", "12"), row("2", "oops")])).toBe(0);
  });

  it("formats safe dollar amounts in a Spanish locale with two decimals", () => {
    expect(formatCurrency(1234.5)).toBe("$1234,50");
    expect(formatCurrency(Number.NaN)).toBe("$0,00");
  });
});

describe("quote normalization", () => {
  it("restores valid data while clamping numbers and de-duplicating row IDs", () => {
    let generatedId = 0;
    const normalized = normalizeQuote(
      {
        shopName: "Corner Market",
        quoteDate: "2026-08-07",
        quoteNumber: "Q-42",
        rows: [
          { id: "same", description: "Apples", quantity: -2, unitPrice: "3.5" },
          {
            id: "same",
            description: "Boxes",
            quantity: "4",
            unitPrice: Infinity,
          },
        ],
      },
      {
        idFactory: () => `generated-${generatedId++}`,
        today: "2026-01-01",
      },
    );

    expect(normalized.shopName).toBe("Corner Market");
    expect(normalized.rows).toEqual([
      { id: "same", description: "Apples", quantity: "0", unitPrice: "3.5" },
      { id: "same-1", description: "Boxes", quantity: "4", unitPrice: "" },
    ]);
  });

  it("returns safe defaults for malformed stored data", () => {
    const normalized = normalizeQuote(
      { quoteDate: "2026-02-31", rows: "bad" },
      { idFactory: () => "new-row", today: "2026-08-07" },
    );

    expect(normalized).toMatchObject({
      shopName: "Tu negocio",
      quoteDate: "2026-08-07",
      quoteNumber: "Q-001",
      rows: [{ id: "new-row", description: "", quantity: "1", unitPrice: "" }],
    });
  });

  it("uses the Spanish shop default for new quotes", () => {
    expect(
      createDefaultQuote({
        idFactory: () => "new-row",
        today: "2026-08-07",
      }).shopName,
    ).toBe("Tu negocio");
  });

  it("migrates only the exact previous English shop default", () => {
    const options = { idFactory: () => "new-row", today: "2026-08-07" };

    expect(normalizeQuote({ shopName: "Your Shop" }, options).shopName).toBe(
      "Tu negocio",
    );
    expect(
      normalizeQuote({ shopName: "Your Shop LLC" }, options).shopName,
    ).toBe("Your Shop LLC");
  });

  it("sanitizes numeric edits without allowing negative or non-finite input", () => {
    expect(sanitizeNumericInput("12.50")).toBe("12.50");
    expect(sanitizeNumericInput("-1")).toBe("0");
    expect(sanitizeNumericInput("1e999")).toBe("");
    expect(sanitizeNumericInput("")).toBe("");
  });
});
