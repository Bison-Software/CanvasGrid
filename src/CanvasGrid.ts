/*
 * SPDX-License-Identifier: GPL-3.0-only
 * Copyright (C) 2025 Bison Software LLC
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, version 3.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */


import type { Page, Locator } from '@playwright/test';
import { GridOverlay } from './GridOverlay.js';
import { MouseInteractions, CellPosition, type CellPositionLike } from './MouseInteractions.js';
import { TooltipDetector } from './TooltipDetector.js';
import { ColorSampler } from './ColorSampler.js';
import { GridScanner } from './GridScanner.js';

export { CellPosition, type CellPositionLike };
export type RGBA = [number, number, number, number];
export type Grid = { cols: number; rows: number };

const DEFAULT_GRID: Grid = { cols: 8, rows: 6 };

export class CanvasGrid {
    private page: Page;
    private _selector: string | null = null;
    private _locator: Locator | null = null;
    private _nth = 0;
    private _grid: Grid = DEFAULT_GRID;
    private _overlayId = 'pw-canvas-grid';

    // Component classes
    private gridOverlay!: GridOverlay;
    private mouseInteractions!: MouseInteractions;
    private tooltipDetector!: TooltipDetector;
    private colorSampler!: ColorSampler;
    private gridScanner!: GridScanner;

    constructor(page: Page) {
        this.page = page;
    }

    locator(selector: string) {
        this._selector = selector;
        this._locator = this.page.locator(selector);
        return this;
    }

    nth(index: number) {
        this._nth = index;
        return this;
    }

    gridSize(cols?: number, rows?: number) {
        if (cols && rows) this._grid = { cols, rows };
        return this;
    }

    /** Heuristic "auto grid": coarse for small canvases, denser for big ones */
    private async autoGridIfNeeded() {
        if (this._grid !== DEFAULT_GRID) return;
        const canvas = await this.canvas();
        const rect = await canvas.boundingBox();
        if (!rect) return;
        const maxDim = Math.max(rect.width, rect.height);
        // simple buckets
        if (maxDim < 400) this._grid = { cols: 6, rows: 4 };
        else if (maxDim < 900) this._grid = { cols: 10, rows: 8 };
        else this._grid = { cols: 14, rows: 10 };
    }

    async attach() {
        await this.autoGridIfNeeded();
        const canvas = await this.canvas();

        // Initialize component classes
        this.gridOverlay = new GridOverlay(this.page, canvas, this._overlayId, this._grid);
        this.mouseInteractions = new MouseInteractions(this.page, canvas, this._grid);
        this.tooltipDetector = new TooltipDetector(this.page);
        this.colorSampler = new ColorSampler(this.page, canvas, this._grid);
        this.gridScanner = new GridScanner(
            this.page,
            this._grid,
            this.mouseInteractions,
            this.tooltipDetector,
            this.colorSampler
        );

        await this.gridOverlay.attach();
        return this;
    }

    async interactive(on: boolean) {
        await this.gridOverlay.setInteractive(on);
        return this;
    }

    /** Clicks the center of a cell, or a corner or edge of it: 'top-left', 'bottom', ... */
    async clickCell(col: number, row: number, position?: CellPositionLike) {
        await this.mouseInteractions.clickCell(col, row, position);
    }

    /**
     * Hovers over the center of a cell using realistic mouse movement
     * Canvas elements often need more realistic mouse hover simulation
     */
    async hoverCell(col: number, row: number, options?: {
        moveSteps?: number;        // Number of movement steps for realistic motion
        jitterAmount?: number;     // Tiny movement to simulate realistic mouse behavior
        dwellTime?: number;        // Time to stay hovering at the target in ms
    }) {
        await this.mouseInteractions.hoverCell(col, row, options);
    }

    /** Hovers over a cell and waits for/captures any tooltips that appear */
    async hoverCellAndCaptureTooltip(col: number, row: number, options?: {
        waitTime?: number;
        tooltipSelectors?: string[];
        captureScreenshot?: boolean;
    }) {
        return await this.tooltipDetector.hoverCellAndCaptureTooltip(
            this.mouseInteractions.hoverCell.bind(this.mouseInteractions),
            col, row, options
        );
    }

    /**
     * Hovers over a cell and extracts canvas-drawn tooltip/overlay info
     * Note: Color testing is temporarily disabled and will be reintroduced in a future version
     */
    async hoverCellAndDetectCanvasTooltip(col: number, row: number, options?: {
        waitTime?: number;
        sampleRegion?: { width: number; height: number };
        compareWithBase?: boolean;
    }) {
        return await this.tooltipDetector.hoverCellAndDetectCanvasTooltip(
            this.mouseInteractions.hoverCell.bind(this.mouseInteractions),
            col, row, options
        );
    }

    /** Wait for and capture any visible tooltips/overlays on the page */
    async waitForTooltip(options?: {
        timeout?: number;
        tooltipSelectors?: string[];
    }) {
        return await this.tooltipDetector.waitForTooltip(options);
    }

    /** Get all currently visible tooltips/overlays */
    async getVisibleTooltips(tooltipSelectors?: string[]) {
        return await this.tooltipDetector.getVisibleTooltips(tooltipSelectors);
    }

    /** Scan all grid cells for tooltips/hover effects and return findings */
    async scanAllCellsForTooltips(options?: {
        hoverDelay?: number;
        detectionSensitivity?: number;
        skipEmptyCells?: boolean;
        progressCallback?: (progress: { current: number; total: number; cell: { col: number; row: number } }) => void;
    }) {
        return await this.gridScanner.scanAllCellsForTooltips(options);
    }

    /** Quick scan - just check if ANY tooltips exist in the grid */
    async hasAnyTooltips(options?: {
        maxCellsToCheck?: number;
        hoverDelay?: number;
        detectionSensitivity?: number;
    }) {
        return await this.gridScanner.hasAnyTooltips(options);
    }

    /** Double-clicks the center of a cell */
    async doubleClickCell(col: number, row: number) {
        await this.mouseInteractions.doubleClickCell(col, row);
    }

    /** Right-clicks the center of a cell */
    async rightClickCell(col: number, row: number) {
        await this.mouseInteractions.rightClickCell(col, row);
    }

    /** Drags from one cell to another */
    async dragFromCellToCell(fromCol: number, fromRow: number, toCol: number, toRow: number) {
        await this.mouseInteractions.dragFromCellToCell(fromCol, fromRow, toCol, toRow);
    }

    /** Read averaged RGBA at a cell; tries WebGL/2D direct read, falls back to PNG clip */
    async sampleCell(col: number, row: number): Promise<RGBA> {
        return await this.colorSampler.sampleCell(col, row);
    }

    /** tiny assertion helper (per-channel tolerance) */
    static within(actual: RGBA, expected: RGBA, tol = 12) {
        return ColorSampler.within(actual, expected, tol);
    }

    /** convenience: show/hide overlay (for humans) */
    async toggleOverlay(show: boolean) {
        await this.gridOverlay.toggleVisibility(show);
        return this;
    }

    /**
     * Add super visible cell highlighting with animated SVG overlay
     * This is dramatically more visible than the regular grid overlay
     */
    async highlightCell(col: number, row: number, options?: {
        color?: string;
        duration?: number;
        thickness?: number;
    }) {
        await this.gridOverlay.highlightCell(col, row, options);
        return this;
    }

    /** internal */
    private async canvas(): Promise<Locator> {
        if (!this._locator) throw new Error('call .locator(selector) first');
        const loc = this._locator.nth(this._nth);
        if (!(await loc.count())) throw new Error(`no elements match "${this._selector}" at index ${this._nth}`);
        return loc;
    }

    /**
     * Select a rectangular region of cells and extract any text content
     * This method will hover over each cell in the region and look for tooltips
     */
    async selectCellsAndExtractText(options: {
        startCol: number;
        startRow: number;
        endCol: number;
        endRow: number;
        hoverDelay?: number;
        tooltipSelectors?: string[];
        includeCoordinates?: boolean;
    }) {
        return await this.gridScanner.selectCellsAndExtractText(options);
    }

    /**
     * Quick method to extract text from a single cell
     */
    async extractCellText(col: number, row: number, options?: {
        hoverDelay?: number;
        tooltipSelectors?: string[];
    }) {
        return await this.gridScanner.extractCellText(col, row, options);
    }

    /**
     * Extract text from an entire row
     */
    async extractRowText(row: number, options?: {
        hoverDelay?: number;
        tooltipSelectors?: string[];
        includeCoordinates?: boolean;
    }) {
        return await this.gridScanner.extractRowText(row, options);
    }

    /**
     * Extract text from an entire column
     */
    async extractColumnText(col: number, options?: {
        hoverDelay?: number;
        tooltipSelectors?: string[];
        includeCoordinates?: boolean;
    }) {
        return await this.gridScanner.extractColumnText(col, options);
    }

    /**
     * Enhanced scan that attempts to extract text from canvas tooltips
     */
    async scanWithTextExtraction(options?: {
        hoverDelay?: number;
        detectionSensitivity?: number;
        skipEmptyCells?: boolean;
        extractCanvasText?: boolean;
        progressCallback?: (progress: { current: number; total: number; cell: { col: number; row: number } }) => void;
    }) {
        return await this.gridScanner.scanWithTextExtraction(options);
    }

    /** expose grid for callers */
    get grid() { return this._grid; }

    /** Detach the grid overlay from the canvas */
    async detach() {
        // Remove overlay by id (works even if the app already removed the canvas)
        await this.page.evaluate((overlayId) => {
            const overlay = document.getElementById(overlayId);
            if (overlay && overlay.parentNode) {
                // Call cleanup if present
                if (typeof (overlay as any).__cleanup === 'function') {
                    (overlay as any).__cleanup();
                }
                overlay.parentNode.removeChild(overlay);
            }
        }, this._overlayId);
        return this;
    }
}