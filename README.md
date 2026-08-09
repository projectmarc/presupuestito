# Presupuestito

Presupuestito is a compact Tauri desktop app for creating informal quotes and budgets. It keeps the current quote on the device, calculates line subtotals and the grand total, and uses the system print dialog for paper or PDF output.

## Descargas

Descarga la versión más reciente desde [GitHub Releases](https://github.com/projectmarc/presupuestito/releases):

- **Windows x86_64:** usa el instalador `.msi` o `.exe`.
- **Linux x86_64:** usa el paquete `.AppImage` o `.deb`.
- **macOS Apple Silicon:** usa el `.dmg` para `aarch64`.
- **macOS Intel:** usa el `.dmg` para `x86_64`.

> **Aviso importante:** los binarios iniciales no están firmados ni notarizados. Windows SmartScreen y macOS Gatekeeper pueden mostrar una advertencia antes de abrir la aplicación. Descarga Presupuestito únicamente desde la página oficial de Releases enlazada arriba.

## Quick Start

Prerequisites: Node.js 20.19 or newer, Rust 1.77.2 or newer, and the [Tauri 2 system dependencies](https://v2.tauri.app/start/prerequisites/) for your operating system.

```bash
npm install
npm run desktop:dev
```

## Commands

| Command                 | Purpose                                 |
| ----------------------- | --------------------------------------- |
| `npm run dev`           | Run the frontend in a browser           |
| `npm run desktop:dev`   | Run the desktop app in development      |
| `npm test`              | Run calculation and normalization tests |
| `npm run build`         | Type-check and build the frontend       |
| `npm run desktop:build` | Create a native desktop bundle          |
| `npm run format`        | Format project source and documentation |

## Data And Output

The current quote is saved automatically in local storage and restored when the app reopens. Use **Imprimir / Guardar como PDF** to open the native print dialog on macOS; other platforms fall back to the webview print dialog. Controls are removed automatically from the printed document.

The MVP intentionally excludes taxes, clients, inventory, accounting, and quote history.
