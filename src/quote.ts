export interface QuoteRow {
  id: string;
  description: string;
  quantity: string;
  unitPrice: string;
}

export interface Quote {
  shopName: string;
  quoteDate: string;
  quoteNumber: string;
  rows: QuoteRow[];
}

interface NormalizeOptions {
  idFactory?: () => string;
  today?: string;
}

const DEFAULT_SHOP_NAME = "Tu negocio";
const PREVIOUS_DEFAULT_SHOP_NAME = "Your Shop";
const DEFAULT_QUOTE_NUMBER = "Q-001";
const MAX_STORED_ROWS = 250;

function createId(): string {
  return crypto.randomUUID();
}

export function getToday(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createBlankRow(idFactory: () => string = createId): QuoteRow {
  return {
    id: idFactory(),
    description: "",
    quantity: "1",
    unitPrice: "",
  };
}

export function createDefaultQuote(options: NormalizeOptions = {}): Quote {
  const idFactory = options.idFactory ?? createId;

  return {
    shopName: DEFAULT_SHOP_NAME,
    quoteDate: options.today ?? getToday(),
    quoteNumber: DEFAULT_QUOTE_NUMBER,
    rows: [createBlankRow(idFactory)],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeText(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function normalizeShopName(value: unknown): string {
  const shopName = normalizeText(value, DEFAULT_SHOP_NAME);
  return shopName === PREVIOUS_DEFAULT_SHOP_NAME ? DEFAULT_SHOP_NAME : shopName;
}

function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function toNonNegativeNumber(value: unknown): number {
  if (
    (typeof value !== "string" && typeof value !== "number") ||
    value === ""
  ) {
    return 0;
  }

  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : 0;
}

function normalizeNumericValue(value: unknown, fallback: string): string {
  if (value === "") {
    return "";
  }

  if (typeof value !== "string" && typeof value !== "number") {
    return fallback;
  }

  const number = Number(value);
  return Number.isFinite(number) ? String(Math.max(0, number)) : fallback;
}

export function sanitizeNumericInput(value: string): string {
  if (value === "") {
    return "";
  }

  const number = Number(value);
  if (!Number.isFinite(number)) {
    return "";
  }

  return number < 0 ? "0" : value;
}

function uniqueRowId(
  candidate: unknown,
  usedIds: Set<string>,
  idFactory: () => string,
): string {
  const generated = idFactory();
  const base =
    typeof candidate === "string" && candidate.trim() ? candidate : generated;
  let id = base;
  let suffix = 1;

  while (usedIds.has(id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }

  usedIds.add(id);
  return id;
}

export function normalizeQuote(
  value: unknown,
  options: NormalizeOptions = {},
): Quote {
  const idFactory = options.idFactory ?? createId;
  const today = options.today ?? getToday();
  const fallback = createDefaultQuote({ idFactory, today });

  if (!isRecord(value)) {
    return fallback;
  }

  const usedIds = new Set<string>();
  const storedRows = Array.isArray(value.rows)
    ? value.rows.slice(0, MAX_STORED_ROWS)
    : [];
  const rows = storedRows.map((storedRow) => {
    const row = isRecord(storedRow) ? storedRow : {};
    return {
      id: uniqueRowId(row.id, usedIds, idFactory),
      description: normalizeText(row.description),
      quantity: normalizeNumericValue(row.quantity, "1"),
      unitPrice: normalizeNumericValue(row.unitPrice, ""),
    };
  });

  return {
    shopName: normalizeShopName(value.shopName),
    quoteDate: isValidIsoDate(value.quoteDate) ? value.quoteDate : today,
    quoteNumber: normalizeText(value.quoteNumber, DEFAULT_QUOTE_NUMBER),
    rows: rows.length > 0 ? rows : [createBlankRow(idFactory)],
  };
}

function roundMoney(value: number): number {
  if (!Number.isFinite(value) || value < 0) {
    return 0;
  }

  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateLineSubtotal(
  row: Pick<QuoteRow, "quantity" | "unitPrice">,
): number {
  return roundMoney(
    toNonNegativeNumber(row.quantity) * toNonNegativeNumber(row.unitPrice),
  );
}

export function calculateGrandTotal(rows: QuoteRow[]): number {
  return roundMoney(
    rows.reduce((total, row) => total + calculateLineSubtotal(row), 0),
  );
}

export function formatCurrency(value: number): string {
  const safeValue = Number.isFinite(value) && value >= 0 ? value : 0;
  return `$${safeValue.toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
