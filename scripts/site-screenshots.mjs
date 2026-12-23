/*
 * SPDX-License-Identifier: GPL-3.0-only
 * Copyright (C) 2026 Bison Software LLC
 *
 * Refreshes the website: copies the built library into docs/lib/ (the live demo runs it in
 * the browser) and regenerates docs/screenshots/ by driving docs/demo.html with it.
 * Each scene crops to what it shows, at 2x so text stays sharp.
 * Run with: npm run site:build
 */
import { chromium } from '@playwright/test';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { mkdirSync, readdirSync, copyFileSync } from 'node:fs';
import { CanvasGrid, CellPosition } from '../dist/index.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const demo = pathToFileURL(root + 'docs/demo.html').href;
const out = root + 'docs/screenshots/';
mkdirSync(out, { recursive: true });

mkdirSync(root + 'docs/lib', { recursive: true });
for (const f of readdirSync(root + 'dist').filter(f => f.endsWith('.js'))) copyFileSync(root + 'dist/' + f, root + 'docs/lib/' + f);

const show = (page, text) => page.evaluate(t => { document.getElementById('output').textContent = t; }, text);
const json = v => JSON.stringify(v, null, 2);
const box = (page, selector) => page.locator(selector).boundingBox();
const pad = (b, p) => ({ x: b.x - p, y: b.y - p, width: b.width + 2 * p, height: b.height + 2 * p });
// Canvas pixel rectangle -> page rectangle (the canvas is shown at its 760x520 size)
const area = async (page, x, y, width, height) => { const c = await box(page, '#board'); return { x: c.x + x, y: c.y + y, width, height }; };

const scenes = {
    // Grid overlay on a map, with an open info panel and a tooltip
    async map(page) {
        // The view switch itself is hidden in shots; wait for the map data to load and draw
        await page.evaluate(async () => { setView('map'); await loadMap(); draw(); });
        const grid = await new CanvasGrid(page).locator('#board').gridSize(10, 7).attach();
        await grid.clickCell(3, 2);
        await grid.hoverCell(6, 3);
        // Then rest the mouse just under the cell's top edge: the tooltip (drawn 14px below the
        // mouse) then fits between this row's labels and the next row's, so no label prints over it
        const c = await box(page, '#board');
        await page.mouse.move(c.x + 6.5 * c.width / 10, c.y + 3 * c.height / 7 + 1);
        await page.waitForTimeout(150);
        return pad(await box(page, '#board'), 1);
    },

    async tooltip(page) {
        const grid = await new CanvasGrid(page).locator('#board').gridSize(4, 3).attach();
        await grid.hoverCellAndCaptureTooltip(2, 1, { waitTime: 300 });
        // The middle of the canvas around the tooltip
        return area(page, 190, 87, 570, 346);
    },

    async corner(page) {
        const grid = await new CanvasGrid(page).locator('#board').gridSize(4, 3).attach();
        // Record where each position lands in cell (1,1) without triggering the app
        const points = [];
        for (const position of Object.values(CellPosition)) {
            await page.evaluate(() => {
                const c = document.getElementById('board');
                c.addEventListener('click', e => { window.__last = [e.clientX, e.clientY]; e.stopImmediatePropagation(); }, { capture: true, once: true });
            });
            await grid.clickCell(1, 1, position);
            points.push([position, await page.evaluate(() => window.__last)]);
        }
        await page.evaluate(pts => {
            for (const [name, [x, y]] of pts) {
                const dot = document.createElement('div');
                dot.style.cssText = `position:fixed;left:${x - 6}px;top:${y - 6}px;width:12px;height:12px;border-radius:50%;background:#d43c2a;border:2px solid #fff;z-index:2147483647`;
                dot.title = name;
                document.body.appendChild(dot);
            }
        }, points);
        // A real click on the pin in the same tile
        await grid.clickCell(1, 1, CellPosition.TopRight);
        await page.mouse.move(0, 0); // no tooltip in the shot
        // Cell (1,1) with a little of its neighbours
        return area(page, 190 - 60, 173 - 50, 190 + 120, 173 + 100);
    },

    async scan(page) {
        const grid = await new CanvasGrid(page).locator('#board').gridSize(4, 3).attach();
        const r = await grid.scanAllCellsForTooltips({ hoverDelay: 60 });
        await page.mouse.move(0, 0);
        await show(page, `const r = await grid.scanAllCellsForTooltips();

r.totalCells          // ${r.totalCells}
r.cellsWithTooltips   // ${r.cellsWithTooltips}
r.failedCells         // ${r.failedCells}

${r.results.map(c => `(${c.col}, ${c.row})  ${c.tooltipText}`).join('\n')}`);
        const c = await box(page, '#board'), o = await box(page, '#output');
        return pad({ x: c.x, y: c.y, width: o.x + o.width - c.x, height: c.height }, 1);
    },
};

const browser = await chromium.launch();
for (const scheme of ['light', 'dark']) {
    for (const [name, run] of Object.entries(scenes)) {
        const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, colorScheme: scheme, deviceScaleFactor: 2 });
        await page.goto(demo);
        // Only the canvas and its output: no site menu, view switch or page title
        await page.addStyleTag({ content: 'nav, .views, #title, #hint { display: none } body { padding: 40px 0 } .wrap { max-width: none } canvas { width: 760px }' });
        const clip = await run(page);
        await page.screenshot({ path: `${out}${name}-${scheme}.png`, clip });
        await page.close();
        console.log(`docs/screenshots/${name}-${scheme}.png  ${Math.round(clip.width * 2)}x${Math.round(clip.height * 2)}`);
    }
}
await browser.close();
