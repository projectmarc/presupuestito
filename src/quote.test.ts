import { describe, expect, it } from "vitest";

import {
  calculateGrandTotal,
  calculateLineSubtotal,
  createDefaultQuote,
  createFreshQuote,
  createQuoteDocumentTitle,
  formatCurrency,
  formatSpanishDate,
  getPrintableRows,
  incrementQuoteNumber,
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

describe("print formatting", () => {
  it("creates a descriptive title from the current quote fields", () => {
    expect(createQuoteDocumentTitle(" Q-002 ", " Mi negocio ")).toBe(
      "Presupuesto Q-002 - Mi negocio",
    );
  });

  it("uses natural Spanish fallbacks for blank fields", () => {
    expect(createQuoteDocumentTitle("  ", "\n\t")).toBe(
      "Presupuesto Sin número - Nombre del negocio",
    );
  });

  it("replaces filename-invalid and control characters", () => {
    expect(
      createQuoteDocumentTitle(" Q:<002>|?* ", " Mi/negocio\\central\u0000 "),
    ).toBe("Presupuesto Q 002 - Mi negocio central");
  });

  it("removes whitespace introduced by leading invalid characters", () => {
    expect(createQuoteDocumentTitle("/Q", "/Negocio")).toBe(
      "Presupuesto Q - Negocio",
    );
  });

  it("collapses whitespace and replacement separators", () => {
    expect(
      createQuoteDocumentTitle(" Q   002 ", " Taller///   del\nCentro "),
    ).toBe("Presupuesto Q 002 - Taller del Centro");
  });

  it("keeps Unicode and truncates long titles without splitting surrogates", () => {
    const title = createQuoteDocumentTitle(
      "Ñ-🧾",
      `Cotización ${"🚀".repeat(100)}`,
    );

    expect(title.startsWith("Presupuesto Ñ-🧾 - Cotización ")).toBe(true);
    expect(Array.from(title)).toHaveLength(120);
    expect(title.endsWith("🚀")).toBe(true);
    expect(title).not.toContain("�");
  });

  it("removes trailing periods and spaces", () => {
    expect(createQuoteDocumentTitle("Q-002... ", "Mi negocio...   ")).toBe(
      "Presupuesto Q-002 - Mi negocio",
    );
  });

  it("never returns a blank title when fields contain only unsafe content", () => {
    expect(createQuoteDocumentTitle("///", "\u0000***")).toBe(
      "Presupuesto Sin número - Nombre del negocio",
    );
  });

  it("formats valid ISO dates as a human-readable Spanish date", () => {
    expect(formatSpanishDate("2026-08-07")).toBe("7 de agosto de 2026");
    expect(formatSpanishDate("2024-02-29")).toBe("29 de febrero de 2024");
    expect(formatSpanishDate("2026-02-31")).toBe("Fecha no especificada");
    expect(formatSpanishDate("")).toBe("Fecha no especificada");
  });

  it("omits untouched and whitespace-only blank rows from print", () => {
    const rows = [
      { id: "blank", description: "", quantity: "1", unitPrice: "" },
      { id: "spaces", description: "  ", quantity: " ", unitPrice: "  " },
      { id: "item", description: "Servicio", quantity: "1", unitPrice: "25" },
      { id: "changed-quantity", description: "", quantity: "2", unitPrice: "" },
    ];

    expect(getPrintableRows(rows).map(({ id }) => id)).toEqual([
      "item",
      "changed-quantity",
    ]);
  });

  it("returns no printable rows when every editor row is blank", () => {
    expect(
      getPrintableRows([
        { id: "blank", description: "", quantity: "1", unitPrice: "" },
      ]),
    ).toEqual([]);
  });
});

describe("new quotes", () => {
  it("increments the final numeric suffix while preserving its padding", () => {
    expect(incrementQuoteNumber("Q-001")).toBe("Q-002");
    expect(incrementQuoteNumber("PRES-009")).toBe("PRES-010");
    expect(incrementQuoteNumber("99")).toBe("100");
    expect(incrementQuoteNumber("PRES-2026-A-099")).toBe("PRES-2026-A-100");
  });

  it("uses safe fallbacks when there is no numeric suffix", () => {
    expect(incrementQuoteNumber("SIN-NUMERO")).toBe("SIN-NUMERO-001");
    expect(incrementQuoteNumber("")).toBe("Q-001");
  });

  it("increments suffixes beyond the safe integer range as digit strings", () => {
    expect(incrementQuoteNumber("Q-999999999999999999999999999999")).toBe(
      "Q-1000000000000000000000000000000",
    );
    expect(incrementQuoteNumber("Q-000000000000000000000000000009")).toBe(
      "Q-000000000000000000000000000010",
    );
  });

  it("preserves the shop name and creates a dated quote with one blank row", () => {
    const current = {
      shopName: "Taller del Centro",
      quoteDate: "2026-08-08",
      quoteNumber: "Q-041",
      rows: [
        { id: "old-1", description: "Trabajo", quantity: "2", unitPrice: "50" },
        {
          id: "old-2",
          description: "Material",
          quantity: "1",
          unitPrice: "20",
        },
      ],
    };

    expect(
      createFreshQuote(current, {
        idFactory: () => "fresh-row",
        today: "2026-08-09",
      }),
    ).toEqual({
      shopName: "Taller del Centro",
      quoteDate: "2026-08-09",
      quoteNumber: "Q-042",
      rows: [
        {
          id: "fresh-row",
          description: "",
          quantity: "1",
          unitPrice: "",
        },
      ],
    });
    expect(current.rows).toHaveLength(2);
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
