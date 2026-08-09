import { invoke } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";

import {
  calculateGrandTotal,
  calculateLineSubtotal,
  createBlankRow,
  createDefaultQuote,
  formatCurrency,
  normalizeQuote,
  sanitizeNumericInput,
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
  const total = calculateGrandTotal(quote.rows);

  useEffect(() => {
    saveQuote(quote);
  }, [quote]);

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

  async function printQuote(): Promise<void> {
    setPrintError(null);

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
  }

  return (
    <main className="app-shell">
      <section className="quote-document" aria-label="Editor de presupuesto">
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

          <button
            className="print-button screen-only"
            type="button"
            onClick={printQuote}
          >
            <span aria-hidden="true">↗</span>
            Imprimir / Guardar como PDF
          </button>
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
    </main>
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
