# Presupuestito

Presupuestito is a compact Tauri desktop app for creating informal quotes and budgets. It keeps the current quote on the device, calculates line subtotals and the grand total, and uses the system print dialog for paper or PDF output.

> **Language:** The application interface is currently available only in Spanish.

## Downloads

Download the latest version from [GitHub Releases](https://github.com/projectmarc/presupuestito/releases):

- **Windows x86_64:** use the `.msi` or `.exe` installer.
- **Linux x86_64:** use the `.AppImage`, `.deb`, or `.rpm` package.
- **macOS Apple Silicon:** use the `aarch64` `.dmg`.
- **macOS Intel:** use the `x86_64` `.dmg`.

> **Important:** Release binaries are unsigned and not notarized. Windows SmartScreen or macOS Gatekeeper may display a warning before opening the application. Download Presupuestito only from the official Releases page linked above.

Presupuestito does not currently update itself. To upgrade, download and install the newer version manually from the Releases page.

## Features

- Edit the business name, quote number, date, descriptions, quantities, and unit prices in one compact view.
- Calculate line subtotals and the grand total automatically.
- Save the current quote on the device and restore it when the app reopens.
- Start a new quote through a keyboard-accessible confirmation flow while preserving the business name and incrementing the quote number.
- Print a dedicated black-and-white document without application controls.
- Suggest a safe PDF filename based on the quote number and business name.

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

The print action opens the native print dialog on macOS; other platforms fall back to the webview print dialog. Printed output is designed for A4 paper or PDF.

The MVP intentionally excludes taxes, clients, inventory, accounting, and quote history.
