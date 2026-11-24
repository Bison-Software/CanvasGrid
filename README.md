# Canvas Grid Library

[![npm version](https://img.shields.io/npm/v/@bisonsoftware/canvas-grid-playwright.svg)](https://www.npmjs.com/package/@bisonsoftware/canvas-grid-playwright)
[![npm downloads](https://img.shields.io/npm/dw/@bisonsoftware/canvas-grid-playwright.svg)](https://www.npmjs.com/package/@bisonsoftware/canvas-grid-playwright)
[![license](https://img.shields.io/npm/l/@bisonsoftware/canvas-grid-playwright.svg)](./LICENSE)
![types](https://img.shields.io/npm/types/@bisonsoftware/canvas-grid-playwright.svg)

A Playwright-first library for testing HTML5 Canvas elements using a grid-based approach.

## Installation

```bash
npm install -D @bisonsoftware/canvas-grid-playwright
```

Package on npm: [@bisonsoftware/canvas-grid-playwright](https://www.npmjs.com/package/@bisonsoftware/canvas-grid-playwright)

Works in both ESM and CommonJS projects, with TypeScript types for each:

```typescript
import { CanvasGrid } from '@bisonsoftware/canvas-grid-playwright';   // ESM / TypeScript
const { CanvasGrid } = require('@bisonsoftware/canvas-grid-playwright'); // CommonJS
```

## Dependencies

This library requires [Playwright](https://playwright.dev/) (`@playwright/test` 1.44 or newer) as a peer dependency:

```bash
npm install -D @playwright/test
```

You must have Playwright installed in your project to use CanvasGrid.

## Note this whole library is still experimental.

## Basic Usage

```typescript
import { test, expect } from '@playwright/test';
import {CanvasGrid} from "@bisonsoftware/canvas-grid-playwright";

test('canvas testing example', async ({ page }) => {
  await page.goto('https://your-canvas-app.com');
  
  // Create grid overlay
  const grid = new CanvasGrid(page)
    .locator('canvas')
    .gridSize(10, 8);  // 10 cols, 8 rows
  
  await grid.attach();
  
  // Interact with canvas
  await grid.clickCell(5, 4);
  await grid.hoverCell(3, 2);
});
```

## API Reference

### Core Methods

#### Setup
- `new CanvasGrid(page)` - Initialize with Playwright page
- `.locator(selector)` - Select canvas element(s)
- `.nth(index)` - Select specific canvas when multiple match
- `.gridSize(cols, rows)` - Set grid dimensions (optional, auto-sizes by default)
- `.attach()` - Create and attach grid overlay

#### Mouse Interactions
- `.clickCell(col, row)` - Left-click center of cell
- `.hoverCell(col, row)` - Hover over center of cell
- `.doubleClickCell(col, row)` - Double-click center of cell
- `.rightClickCell(col, row)` - Right-click center of cell
- `.dragFromCellToCell(fromCol, fromRow, toCol, toRow)` - Drag between cells

#### Tooltip Detection
- `.hoverCellAndCaptureTooltip(col, row, options?)` - Hover and capture DOM tooltips
- `.waitForTooltip(options?)` - Wait for tooltip to appear
- `.getVisibleTooltips(selectors?)` - Get all currently visible tooltips
- `.scanAllCellsForTooltips(options?)` - Scan entire grid for DOM tooltips
- `.hasAnyTooltips(options?)` - Quick check if any DOM tooltips exist
- `.scanWithTextExtraction(options?)` - Enhanced scan for DOM tooltips

#### Overlay Control
- `.interactive(boolean)` - Enable/disable overlay mouse events
- `.toggleOverlay(boolean)` - Show/hide overlay visibility

## Auto-Grid Sizing

When no grid size is specified, the library automatically chooses based on canvas size:

- **Small canvas** (< 400px): 6×4 grid
- **Medium canvas** (400-900px): 10×8 grid  
- **Large canvas** (> 900px): 14×10 grid

```typescript
// Auto-sizing based on canvas dimensions
const grid = new CanvasGrid(page).locator('#my-canvas');
await grid.attach(); // Grid size determined automatically
```
## License

Copyright (C) 2025-2026 Bison Software LLC.

CanvasGrid is licensed under the [GNU General Public License v3.0 only](https://www.gnu.org/licenses/gpl-3.0.html) (`GPL-3.0-only`). See [LICENSE](./LICENSE) for the full text.
