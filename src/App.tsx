import { invoke } from "@tauri-apps/api/core";
import { useEffect, useRef, useState } from "react";

import {
  calculateGrandTotal,
  calculateLineSubtotal,
  createBlankRow,
  createDefaultQuote,
  createFreshQuote,
  createQuoteDocumentTitle,
  formatCurrency,
  formatSpanishDate,
  getPrintableRows,
  normalizeQuote,
  sanitizeNumericInput,
  toNonNegativeNumber,
  type Quote,
  type QuoteRow,
} from "./quote";

const STORAGE_KEY = "presupuestito.currentQuote.v1";

function loadQuote(): Quote {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored ? normalizeQuote(JSON.parse(stored)) : createDefaultQuote();
  } catch {
    return createDefaultQuote();
  }
}

function saveQuote(quote: Quote): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(quote));
  } catch {
    // Keep editing available if local storage is unavailable or full.
  }
}

type EditableRowField = "description" | "quantity" | "unitPrice";

export default function App() {
  const [quote, setQuote] = useState<Quote>(loadQuote);
  const [printError, setPrintError] = useState<string | null>(null);
  const [isNewQuoteDialogOpen, setIsNewQuoteDialogOpen] = useState(false);
  const newQuoteButtonRef = useRef<HTMLButtonElement>(null);
  const cancelNewQuoteButtonRef = useRef<HTMLButtonElement>(null);
  const confirmNewQuoteButtonRef = useRef<HTMLButtonElement>(null);
  const total = calculateGrandTotal(quote.rows);

  useEffect(() => {
    saveQuote(quote);
  }, [quote]);

  useEffect(() => {
    if (!isNewQuoteDialogOpen) {
      return;
    }

    cancelNewQuoteButtonRef.current?.focus();

    function handleDialogKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsNewQuoteDialogOpen(false);
        requestAnimationFrame(() => newQuoteButtonRef.current?.focus());
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const firstControl = cancelNewQuoteButtonRef.current;
      const lastControl = confirmNewQuoteButtonRef.current;

      if (!firstControl || !lastControl) {
        return;
      }

      if (event.shiftKey && document.activeElement === firstControl) {
        event.preventDefault();
        lastControl.focus();
      } else if (!event.shiftKey && document.activeElement === lastControl) {
        event.preventDefault();
        firstControl.focus();
      }
    }

    document.addEventListener("keydown", handleDialogKeyDown);
    return () => document.removeEventListener("keydown", handleDialogKeyDown);
  }, [isNewQuoteDialogOpen]);

  function updateRow(id: string, field: EditableRowField, value: string): void {
    const nextValue =
      field === "description" ? value : sanitizeNumericInput(value);
    setQuote((current) => ({
      ...current,
      rows: current.rows.map((row) =>
        row.id === id ? { ...row, [field]: nextValue } : row,
      ),
    }));
  }

  function addRow(): void {
    const newRow = createBlankRow();
    setQuote((current) => ({ ...current, rows: [...current.rows, newRow] }));
    requestAnimationFrame(() =>
      document.getElementById(`description-${newRow.id}`)?.focus(),
    );
  }

  function removeRow(id: string): void {
    setQuote((current) => {
      const remainingRows = current.rows.filter((row) => row.id !== id);
      return {
        ...current,
        rows: remainingRows.length > 0 ? remainingRows : [createBlankRow()],
      };
    });
  }

  function cancelNewQuote(): void {
    setIsNewQuoteDialogOpen(false);
    requestAnimationFrame(() => newQuoteButtonRef.current?.focus());
  }

  function confirmNewQuote(): void {
    const nextQuote = createFreshQuote(quote);
    setIsNewQuoteDialogOpen(false);
    setQuote(nextQuote);
    setPrintError(null);
    requestAnimationFrame(() =>
      document.getElementById(`description-${nextQuote.rows[0].id}`)?.focus(),
    );
  }

  async function printQuote(): Promise<void> {
    setPrintError(null);
    const originalTitle = document.title;
    document.title = createQuoteDocumentTitle(
      quote.quoteNumber,
      quote.shopName,
    );

    try {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );

      try {
        await invoke("print_current_webview");
        return;
      } catch {
        try {
          if (typeof window.print !== "function") {
            throw new Error("La impresión no está disponible");
          }
          window.print();
        } catch {
          setPrintError(
            "No se pudo abrir el diálogo de impresión. Inténtalo de nuevo.",
          );
        }
      }
    } finally {
      document.title = originalTitle;
    }
  }

  return (
    <main className="app-shell">
      <section
        className="quote-document screen-only"
        aria-label="Editor de presupuesto"
        aria-hidden={isNewQuoteDialogOpen}
        inert={isNewQuoteDialogOpen}
      >
        <header className="quote-header">
          <div className="brand-block">
            <label className="sr-only" htmlFor="shop-name">
              Nombre del negocio
            </label>
            <input
              id="shop-name"
              className="shop-name-input"
              value={quote.shopName}
              onChange={(event) =>
                setQuote((current) => ({
                  ...current,
                  shopName: event.target.value,
                }))
              }
              placeholder="Tu negocio"
              spellCheck="false"
            />
            <p>PRESUPUESTO</p>
          </div>

          <div className="header-actions screen-only">
            <button
              ref={newQuoteButtonRef}
              className="new-quote-button"
              type="button"
              onClick={() => setIsNewQuoteDialogOpen(true)}
            >
              Nuevo presupuesto
            </button>
            <button className="print-button" type="button" onClick={printQuote}>
              <span aria-hidden="true">↗</span>
              Imprimir / Guardar como PDF
            </button>
          </div>
        </header>

        {printError && (
          <p className="print-error screen-only" role="alert">
            {printError}
          </p>
        )}

        <div className="quote-meta">
          <label>
            <span>Número de presupuesto</span>
            <input
              type="text"
              value={quote.quoteNumber}
              onChange={(event) =>
                setQuote((current) => ({
                  ...current,
                  quoteNumber: event.target.value,
                }))
              }
              aria-label="Número de presupuesto"
            />
          </label>
          <label>
            <span>Fecha</span>
            <input
              type="date"
              value={quote.quoteDate}
              onChange={(event) =>
                setQuote((current) => ({
                  ...current,
                  quoteDate: event.target.value,
                }))
              }
              aria-label="Fecha del presupuesto"
            />
          </label>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Descripción</th>
                <th className="quantity-column" scope="col">
                  Cantidad
                </th>
                <th className="price-column" scope="col">
                  Precio unitario
                </th>
                <th className="subtotal-column" scope="col">
                  Subtotal
                </th>
                <th className="actions-column screen-only" scope="col">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {quote.rows.map((row, index) => (
                <QuoteRowEditor
                  key={row.id}
                  row={row}
                  index={index}
                  onChange={updateRow}
                  onRemove={removeRow}
                />
              ))}
            </tbody>
          </table>
        </div>

        <div className="quote-footer">
          <button
            className="add-button screen-only"
            type="button"
            onClick={addRow}
          >
            <span aria-hidden="true">+</span>
            Agregar artículo
          </button>

          <div className="total-block" aria-live="polite">
            <span>Total</span>
            <strong>{formatCurrency(total)}</strong>
          </div>
        </div>

        <footer className="document-note">Gracias por su preferencia.</footer>
      </section>

      {isNewQuoteDialogOpen && (
        <div className="dialog-overlay screen-only">
          <section
            className="confirmation-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-quote-dialog-title"
            aria-describedby="new-quote-dialog-description"
          >
            <h2 id="new-quote-dialog-title">¿Crear un nuevo presupuesto?</h2>
            <p id="new-quote-dialog-description">
              Se descartarán los artículos y todos los datos del presupuesto
              actual. El nombre del negocio se conservará.
            </p>
            <div className="dialog-actions">
              <button
                ref={cancelNewQuoteButtonRef}
                className="dialog-cancel-button"
                type="button"
                onClick={cancelNewQuote}
              >
                Cancelar
              </button>
              <button
                ref={confirmNewQuoteButtonRef}
                className="dialog-confirm-button"
                type="button"
                onClick={confirmNewQuote}
              >
                Descartar y crear nuevo
              </button>
            </div>
          </section>
        </div>
      )}

      <PrintQuoteDocument quote={quote} />
    </main>
  );
}

function PrintQuoteDocument({ quote }: { quote: Quote }) {
  const rows = getPrintableRows(quote.rows);
  const total = calculateGrandTotal(rows);

  return (
    <article className="print-document print-only" aria-label="Presupuesto">
      <header className="print-document-header">
        <p className="print-shop-name">
          {quote.shopName.trim() || "Nombre del negocio"}
        </p>
        <h1>PRESUPUESTO</h1>
      </header>

      <dl className="print-meta">
        <div>
          <dt>Número de presupuesto</dt>
          <dd>{quote.quoteNumber.trim() || "Sin número"}</dd>
        </div>
        <div>
          <dt>Fecha</dt>
          <dd>{formatSpanishDate(quote.quoteDate)}</dd>
        </div>
      </dl>

      <table className="print-table">
        <thead>
          <tr>
            <th scope="col">Descripción</th>
            <th scope="col">Cantidad</th>
            <th scope="col">Precio unitario</th>
            <th scope="col">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {rows.length > 0 ? (
            rows.map((row) => (
              <tr key={row.id}>
                <td>{row.description.trim() || "Sin descripción"}</td>
                <td>{row.quantity.trim() || "0"}</td>
                <td>{formatCurrency(toNonNegativeNumber(row.unitPrice))}</td>
                <td>{formatCurrency(calculateLineSubtotal(row))}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td className="print-empty-state" colSpan={4}>
                Este presupuesto no incluye artículos.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <section className="print-total" aria-label="Total del presupuesto">
        <span>Total</span>
        <strong>{formatCurrency(total)}</strong>
      </section>

      <footer className="print-note">
        Gracias por su preferencia. Este presupuesto es informativo.
      </footer>
    </article>
  );
}

interface QuoteRowEditorProps {
  row: QuoteRow;
  index: number;
  onChange: (id: string, field: EditableRowField, value: string) => void;
  onRemove: (id: string) => void;
}

function QuoteRowEditor({
  row,
  index,
  onChange,
  onRemove,
}: QuoteRowEditorProps) {
  const itemNumber = index + 1;

  return (
    <tr data-row-id={row.id}>
      <td>
        <input
          id={`description-${row.id}`}
          type="text"
          value={row.description}
          onChange={(event) =>
            onChange(row.id, "description", event.target.value)
          }
          placeholder="Producto o servicio"
          aria-label={`Descripción del artículo ${itemNumber}`}
        />
      </td>
      <td>
        <input
          className="numeric-input"
          type="number"
          min="0"
          step="any"
          inputMode="decimal"
          value={row.quantity}
          onChange={(event) => onChange(row.id, "quantity", event.target.value)}
          aria-label={`Cantidad del artículo ${itemNumber}`}
        />
      </td>
      <td>
        <div className="money-input">
          <span aria-hidden="true">$</span>
          <input
            className="numeric-input"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={row.unitPrice}
            onChange={(event) =>
              onChange(row.id, "unitPrice", event.target.value)
            }
            placeholder="0,00"
            aria-label={`Precio unitario del artículo ${itemNumber}`}
          />
        </div>
      </td>
      <td>
        <output
          className="line-total"
          aria-label={`Subtotal del artículo ${itemNumber}`}
        >
          {formatCurrency(calculateLineSubtotal(row))}
        </output>
      </td>
      <td className="actions-column screen-only">
        <button
          className="remove-button"
          type="button"
          onClick={() => onRemove(row.id)}
          aria-label={`Eliminar artículo ${itemNumber}`}
          title="Eliminar artículo"
        >
          ×
        </button>
      </td>
    </tr>
  );
}
