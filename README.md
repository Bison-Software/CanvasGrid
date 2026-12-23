# Canvas Grid Library

[![npm version](https://img.shields.io/npm/v/@bisonsoftware/canvas-grid-playwright.svg)](https://www.npmjs.com/package/@bisonsoftware/canvas-grid-playwright)
[![npm downloads](https://img.shields.io/npm/dw/@bisonsoftware/canvas-grid-playwright.svg)](https://www.npmjs.com/package/@bisonsoftware/canvas-grid-playwright)
[![license](https://img.shields.io/npm/l/@bisonsoftware/canvas-grid-playwright.svg)](./LICENSE)
![types](https://img.shields.io/npm/types/@bisonsoftware/canvas-grid-playwright.svg)

A Playwright-first library for testing HTML5 Canvas elements using a grid-based approach.

**Documentation:** [bison-software.github.io/CanvasGrid](https://bison-software.github.io/CanvasGrid/) · [API reference](https://bison-software.github.io/CanvasGrid/api.html) · [Demo](https://bison-software.github.io/CanvasGrid/demo.html)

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
- `.detach()` - Remove the overlay (safe to call even if the app already removed the canvas)

#### Mouse Interactions
- `.clickCell(col, row, position?)` - Left-click the center of a cell, or a corner or edge of it (see [Clicking inside a cell](#clicking-inside-a-cell))
- `.hoverCell(col, row)` - Hover over center of cell
- `.doubleClickCell(col, row)` - Double-click center of cell
- `.rightClickCell(col, row)` - Right-click center of cell
- `.dragFromCellToCell(fromCol, fromRow, toCol, toRow)` - Drag between cells

#### Tooltip Detection
- `.hoverCellAndCaptureTooltip(col, row, options?)` - Hover and capture DOM tooltips
- `.waitForTooltip(options?)` - Wait for tooltip to appear
- `.getVisibleTooltips(selectors?)` - Get all currently visible tooltips
- `.scanAllCellsForTooltips(options?)` - Hover every cell and report which ones show a DOM tooltip
- `.hasAnyTooltips(options?)` - Quick check on up to 20 cells spread across the grid
- `.scanWithTextExtraction(options?)` - Enhanced scan for DOM tooltips

#### Text Extraction (via tooltips)
- `.extractCellText(col, row, options?)` - Tooltip text of one cell, or `null`
- `.extractRowText(row, options?)` / `.extractColumnText(col, options?)` - Tooltip text of a whole row or column
- `.selectCellsAndExtractText({ startCol, startRow, endCol, endRow, ... })` - Tooltip text of a region. The region is clamped to the grid; a region fully outside it returns `totalCells: 0`

#### Color & Visual Helpers
- `.sampleCell(col, row)` - Averaged RGBA at the cell center. Falls back to a screenshot when the canvas can't be read directly (e.g. CORS-tainted)
- `CanvasGrid.within(actual, expected, tol = 12)` - Per-channel color comparison
- `.highlightCell(col, row, options?)` - Temporary animated highlight around a cell, for humans and recordings

#### Overlay Control
- `.interactive(boolean)` - Enable/disable overlay mouse events
- `.toggleOverlay(boolean)` - Show/hide overlay visibility

## Clicking inside a cell

`clickCell` clicks the center of a cell. When the target (a button, a handle) sits in a corner or along an edge of the cell, pass a position as the third argument. Your editor autocompletes all nine:

```typescript
await grid.clickCell(8, 8);             // center, as before
await grid.clickCell(8, 8, 'top-left');
await grid.clickCell(2, 3, 'bottom');

// Prefer an enum? CellPosition has the same values:
import { CellPosition } from '@bisonsoftware/canvas-grid-playwright';
await grid.clickCell(8, 8, CellPosition.TopLeft);
```

Each cell is split into a 3×3 sub-grid and the click lands in the middle of the chosen part, so it stays inside the cell and clear of its border:

| | Left | Center | Right |
|---|---|---|---|
| **Top** | `'top-left'` | `'top'` | `'top-right'` |
| **Middle** | `'left'` | `'center'` | `'right'` |
| **Bottom** | `'bottom-left'` | `'bottom'` | `'bottom-right'` |

The same names exist as `CellPosition.TopLeft`, `CellPosition.Bottom` and so on. If a target is smaller than a third of a cell, use a denser `gridSize`.

## Tooltip Selectors

All tooltip methods look for the **first visible** element matching these selectors by default:

```
[role="tooltip"]  .tooltip  .hover-info  .chart-tooltip  .data-tooltip  .tippy-content  .d3-tip
```

Pass `tooltipSelectors` to use your own. `[data-tooltip]` is no longer a default: it matches the element that *has* a tooltip (e.g. `<button data-tooltip="Save">`), which is always visible, so any such element on the page was reported as a tooltip. If your app renders tooltips with that attribute, pass it explicitly:

```typescript
await grid.hoverCellAndCaptureTooltip(3, 2, { tooltipSelectors: ['[data-tooltip]'] });
```

## Scan Results

`scanAllCellsForTooltips()` and `scanWithTextExtraction()` hover every cell and return per-cell results plus a summary. Check `failedCells`: it counts cells whose hover threw (for example, the canvas was removed mid-scan). If it isn't `0`, the result is incomplete, not clean.

Color-change detection is temporarily disabled (`colorTestingDisabled: true`), so `detectionSensitivity` and `skipEmptyCells` currently have no effect.

## Overlay

`attach()` places the overlay inside the canvas's parent element. If that parent is `position: static`, it is set to `relative` so the overlay can align; parents positioned by your CSS (`absolute`, `fixed`, `sticky`, …) are left untouched. `detach()` restores the original value.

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
