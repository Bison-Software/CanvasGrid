"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.TooltipDetector = exports.DEFAULT_TOOLTIP_SELECTORS = void 0;
/**
 * Selectors for elements that ARE tooltips. `[data-tooltip]` is deliberately absent: it marks the
 * element that HAS a tooltip (a button, a link), which is always visible and caused false positives.
 */
exports.DEFAULT_TOOLTIP_SELECTORS = [
    '[role="tooltip"]',
    '.tooltip',
    '.hover-info',
    '.chart-tooltip',
    '.data-tooltip',
    '.tippy-content',
    '.d3-tip'
];
/** First VISIBLE match: libraries often keep hidden tooltip instances in the DOM */
const visible = (selector) => `${selector} >> visible=true`;
class TooltipDetector {
    constructor(page) {
        this.page = page;
    }
    /** Hovers over a cell and waits for/captures any tooltips that appear */
    async hoverCellAndCaptureTooltip(hoverFn, col, row, options) {
        const { waitTime = 500, tooltipSelectors = exports.DEFAULT_TOOLTIP_SELECTORS, captureScreenshot = false } = options || {};
        // Hover over the cell with enhanced hover behavior for canvas
        await hoverFn(col, row, {
            moveSteps: 3,
            jitterAmount: 2,
            dwellTime: 30
        });
        // Wait for potential tooltip to appear
        await this.page.waitForTimeout(waitTime);
        const tooltipInfo = { visible: false };
        // Check for tooltips using various selectors
        for (const selector of tooltipSelectors) {
            try {
                const tooltip = this.page.locator(visible(selector)).first();
                if (await tooltip.count() > 0) {
                    tooltipInfo.visible = true;
                    tooltipInfo.selector = selector;
                    tooltipInfo.text = await tooltip.textContent() || undefined;
                    tooltipInfo.html = await tooltip.innerHTML() || undefined;
                    break;
                }
            }
            catch (e) {
                // Continue to next selector if this one fails
                continue;
            }
        }
        // Capture screenshot if requested and tooltip is visible
        if (captureScreenshot && tooltipInfo.visible) {
            const screenshot = await this.page.screenshot({ type: 'png' });
            tooltipInfo.screenshot = screenshot.toString('base64');
        }
        return tooltipInfo;
    }
    /**
     * Hovers over a cell and extracts canvas-drawn tooltip/overlay info
     * Note: Color testing is temporarily disabled and will be reintroduced in a future version
     */
    async hoverCellAndDetectCanvasTooltip(hoverFn, col, row, options) {
        const { waitTime = 500, sampleRegion = { width: 100, height: 50 }, compareWithBase = true // Kept for API compatibility
         } = options || {};
        // Hover over the cell with enhanced hover for canvas interactions
        await hoverFn(col, row, {
            moveSteps: 3,
            jitterAmount: 2,
            dwellTime: 30
        });
        await this.page.waitForTimeout(waitTime);
        // For now, return a simple structure indicating we performed a hover
        // but aren't detecting color changes
        return {
            detected: false,
            changedPixels: [],
            colorTestingDisabled: true // Flag to indicate this feature is disabled
        };
    }
    /** Wait for and capture any visible tooltips/overlays on the page */
    async waitForTooltip(options) {
        const { timeout = 3000, tooltipSelectors = exports.DEFAULT_TOOLTIP_SELECTORS } = options || {};
        for (const selector of tooltipSelectors) {
            try {
                const tooltip = this.page.locator(visible(selector)).first();
                await tooltip.waitFor({ state: 'visible', timeout: timeout / tooltipSelectors.length });
                return {
                    selector,
                    text: await tooltip.textContent() || undefined,
                    html: await tooltip.innerHTML(),
                    boundingBox: await tooltip.boundingBox()
                };
            }
            catch (e) {
                // Continue to next selector
                continue;
            }
        }
        throw new Error(`No tooltip found within ${timeout}ms using selectors: ${tooltipSelectors.join(', ')}`);
    }
    /** Get all currently visible tooltips/overlays */
    async getVisibleTooltips(tooltipSelectors) {
        const selectors = tooltipSelectors || exports.DEFAULT_TOOLTIP_SELECTORS;
        const tooltips = [];
        for (const selector of selectors) {
            try {
                const elements = this.page.locator(selector);
                const count = await elements.count();
                for (let i = 0; i < count; i++) {
                    const element = elements.nth(i);
                    const isVisible = await element.isVisible();
                    if (isVisible) {
                        tooltips.push({
                            selector,
                            index: i,
                            text: await element.textContent() || undefined,
                            html: await element.innerHTML(),
                            boundingBox: await element.boundingBox()
                        });
                    }
                }
            }
            catch (e) {
                // Continue to next selector if this one fails
                continue;
            }
        }
        return tooltips;
    }
}
exports.TooltipDetector = TooltipDetector;
