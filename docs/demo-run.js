/*
 * SPDX-License-Identifier: GPL-3.0-only
 * Copyright (C) 2026 Bison Software LLC
 *
 * Runs the real CanvasGrid library in this tab. The library only talks to a small part of
 * Playwright's Page (mouse, locator, evaluate, waitForTimeout), so `page` below stands in
 * for it and dispatches ordinary DOM mouse events. docs/lib/ is a copy of dist/, refreshed
 * by `npm run site:build`.
 */
import { CanvasGrid, CellPosition } from './lib/index.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const cursor = document.getElementById('cursor');
const out = document.getElementById('output');
let pos = { x: 0, y: 0 }, hovered = null;

const isVisible = el => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
};

function fire(type, x, y, target = document.elementFromPoint(x, y)) {
    target?.dispatchEvent(new MouseEvent(type, {
        clientX: x, clientY: y, view: window, cancelable: true, button: 0,
        bubbles: type !== 'mouseleave', detail: type === 'dblclick' ? 2 : 1,
    }));
}

async function move(x, y, { steps = 1 } = {}) {
    const from = pos;
    for (let i = 1; i <= steps; i++) {
        const px = from.x + (x - from.x) * i / steps, py = from.y + (y - from.y) * i / steps;
        const target = document.elementFromPoint(px, py);
        if (target !== hovered) { if (hovered) fire('mouseleave', px, py, hovered); hovered = target; }
        fire('mousemove', px, py, target);
    }
    pos = { x, y };
    cursor.style.display = 'block';
    cursor.style.transform = `translate(${x}px, ${y}px)`;
}

function locator(selector) {
    const [css, filter] = selector.split(/\s*>>\s*/);
    const all = () => [...document.querySelectorAll(css)].filter(el => filter !== 'visible=true' || isVisible(el));
    const make = pick => {
        const el = () => pick(all())[0] ?? null;
        return {
            first: () => make(els => pick(els).slice(0, 1)),
            nth: i => make(els => pick(els).slice(i, i + 1)),
            count: async () => pick(all()).length,
            elementHandle: async () => el(),
            isVisible: async () => !!el() && isVisible(el()),
            textContent: async () => el()?.textContent ?? null,
            innerHTML: async () => el()?.innerHTML ?? '',
            boundingBox: async () => {
                const r = el()?.getBoundingClientRect();
                return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
            },
            async waitFor({ timeout = 30000 } = {}) {
                const end = Date.now() + timeout;
                while (!pick(all()).some(isVisible)) {
                    if (Date.now() > end) throw new Error(`Timeout ${timeout}ms waiting for ${selector}`);
                    await sleep(50);
                }
            },
        };
    };
    return make(els => els);
}

const press = (x, y) => { fire('mousedown', x, y); fire('mouseup', x, y); fire('click', x, y); };
const page = {
    mouse: {
        move,
        async click(x, y) { await move(x, y); press(x, y); },
        async dblclick(x, y) { await move(x, y); press(x, y); press(x, y); fire('dblclick', x, y); },
        async down() { fire('mousedown', pos.x, pos.y); },
        async up() { fire('mouseup', pos.x, pos.y); },
    },
    locator,
    evaluate: async (fn, arg) => fn(arg),
    waitForTimeout: sleep,
    async screenshot() { throw new Error('screenshots need a real Playwright page'); },
};

// ---- scenes ----------------------------------------------------------------------------

let grid = null;
const GRID = { dashboard: [4, 3], map: [10, 7], game: [10, 7] };
const currentView = () => document.body.dataset.view || 'dashboard';
const setup = () => `const grid = new CanvasGrid(page)
  .locator('#board')
  .gridSize(${GRID[currentView()].join(', ')});
await grid.attach();`;
const show = text => { out.textContent = text; };
const log = text => { out.textContent += text; out.scrollTop = out.scrollHeight; };
const json = v => JSON.stringify(v, null, 2);

const scenes = {
    async overlay() {
        show(setup() + '\n');
        log('\n// Every cell now has an address: (col, row).\n// The labels never receive clicks.');
    },

    async hover() {
        show(`const tip = await grid\n  .hoverCellAndCaptureTooltip(2, 1);\n`);
        const tip = await grid.hoverCellAndCaptureTooltip(2, 1, { waitTime: 300 });
        log(`\n${json(tip)}\n\nexpect(tip.text).toContain('$55k'); // ${tip.text?.includes('$55k') ? 'passes' : 'fails'}`);
    },

    async corner() {
        show(`// The 9 positions in cell (1, 1):\n`);
        for (const position of Object.values(CellPosition)) {
            // Mark where the click lands, and keep this one from reaching the app
            const canvas = document.getElementById('board');
            canvas.addEventListener('click', e => {
                e.stopImmediatePropagation();
                const dot = document.createElement('div');
                dot.className = 'dot';
                dot.style.left = e.clientX - 5 + 'px';
                dot.style.top = e.clientY - 5 + 'px';
                document.body.appendChild(dot);
            }, { capture: true, once: true });
            await grid.clickCell(1, 1, position);
            log(`await grid.clickCell(1, 1, '${position}');\n`);
            await sleep(180);
        }
        log(`\n// Now real clicks. Each tile's pin sits in\n// its top-right corner; the center misses it.\n`);
        for (const [col, row] of [[0, 0], [3, 2]]) {
            await sleep(300);
            await grid.clickCell(col, row, 'top-right');
            log(`await grid.clickCell(${col}, ${row}, 'top-right');\n`);
        }
    },

    async region() {
        const panelText = async () => (await page.locator('.info-panel >> visible=true').textContent()) ?? null;
        const zip = async () => (await panelText())?.match(/ZIP \d{5}/)?.[0] ?? 'no panel';
        // Mark where each click lands, without changing what the app sees
        const mark = () => document.getElementById('board').addEventListener('click', e => {
            const dot = document.createElement('div');
            dot.className = 'dot';
            dot.style.left = e.clientX - 5 + 'px';
            dot.style.top = e.clientY - 5 + 'px';
            document.body.appendChild(dot);
        }, { once: true });
        show(`// Click a cell, then check the app's panel.\nconst panel = page.locator('.info-panel');\n\n`);
        mark();
        await grid.clickCell(6, 3);
        await sleep(300);
        log(`await grid.clickCell(6, 3);\n// panel: ${await zip()}\n\n`);
        await sleep(700);
        log(`// Downtown's ZIP is small. The center of the\n// cell misses it; the top-left corner hits.\n`);
        mark();
        await grid.clickCell(6, 3, 'top-left');
        await sleep(300);
        const z = await zip();
        log(`await grid.clickCell(6, 3, 'top-left');\nawait expect(panel).toContainText('${z}');\n// ${z === 'ZIP 57103' ? 'passes' : 'fails'}`);
    },

    async mapscan() {
        openPanel(-1); // an open panel covers part of the map and would block those hovers
        show(`const r = await grid.scanAllCellsForTooltips();\n`);
        const r = await grid.scanAllCellsForTooltips({ hoverDelay: 20 });
        await move(0, 0);
        cursor.style.display = 'none';
        const cells = {};
        for (const c of r.results) if (c.tooltipText) (cells[c.tooltipText.split(' ')[0]] ??= []).push(`(${c.col},${c.row})`);
        log(`
totalCells:        ${r.totalCells}
cellsWithTooltips: ${r.cellsWithTooltips}  // others: outside city
failedCells:       ${r.failedCells}

${Object.entries(cells).map(([name, list]) => `ZIP ${name} ${String(list.length).padStart(2)} ${list.length === 1 ? "cell" : "cells"}`).join('\n')}`);
    },

    async play() {
        const hint = async () => (await page.locator('#hint').textContent()) ?? '';
        const running = async () => (await hint()).startsWith('Running');
        show(`// Rocks and holes are only pixels. Read the
// cells just ahead of the bison instead.
const sky = await grid.sampleCell(3, 5);
const ground = await grid.sampleCell(3, 6);
`);
        const sky = await grid.sampleCell(3, 5), ground = await grid.sampleCell(3, 6);
        const differs = (c, base) => c.slice(0, 3).reduce((d, v, i) => d + Math.abs(v - base[i]), 0) > 50;
        const ahead = async () => differs(await grid.sampleCell(3, 5), sky) ? 'rock'
            : differs(await grid.sampleCell(3, 6), ground) ? 'hole' : null;
        let jumps = 0;
        const stopAt = Date.now() + 15000;
        window.botPlaying = true;
        try {
            await grid.clickCell(5, 2);
            log(`await grid.clickCell(5, 2); // start

// Rock ahead, or ground missing? Jump.
`);
            const head = out.textContent;
            while (await running() && Date.now() < stopAt) {
                const what = await ahead();
                if (!what) continue;
                await grid.clickCell(5, 2);
                show(`${head}await grid.clickCell(5, 2); // jump ${++jumps}: ${what}\n`);
                while (await running() && await ahead()) { /* wait until it has passed */ }
            }
        } finally {
            window.botPlaying = false;
        }
        const stopped = await running();
        if (stopped) log(`\n// 15 s are up: no more jumps.\n`);
        for (let i = 0; i < 300 && await running(); i++) await sleep(50);
        cursor.style.display = 'none';
        const m = (await hint()).match(/CanvasGrid (\d+) m/)?.[1] ?? '?';
        log(`\n// Game over at ${m} m. Your turn: click\n// the canvas or press Space.`);
    },

    async scan() {
        show(`const r = await grid.scanAllCellsForTooltips();\n`);
        const r = await grid.scanAllCellsForTooltips({ hoverDelay: 120 });
        await move(0, 0);
        cursor.style.display = 'none';
        log(`
totalCells:        ${r.totalCells}
cellsWithTooltips: ${r.cellsWithTooltips}
failedCells:       ${r.failedCells}

${r.results.map(c => `(${c.col}, ${c.row})  ${c.tooltipText ?? '—'}`).join('\n')}`);
    },
};

const bar = document.getElementById('run');
const buttons = [...document.querySelectorAll('#run button, .views button')];
const embedded = document.documentElement.classList.contains('embed');
const placeholder = () => show(embedded
    ? '// Pick a step above. The code it runs\n// and what it returns appear here.'
    : '// Press a button above. The code it runs\n// and what it returns appear here.');
const reset = async () => {
    await grid?.detach();
    grid = null;
    document.querySelectorAll('.dot').forEach(d => d.remove());
    cursor.style.display = 'none';
    placeholder();
};

// Switching views: the overlay belongs to the old grid size, so start over
addEventListener('viewchange', reset);

async function run(scene) {
    buttons.forEach(b => (b.disabled = true));
    try {
        if (scene === 'reset') {
            await reset();
            pinned.clear(); pinned.add(1);
            stopGame(); draw();
            openPanel(-1);
            return;
        }
        if (!grid) grid = await new CanvasGrid(page).locator('#board').gridSize(...GRID[currentView()]).attach();
        await scenes[scene]();
    } catch (err) {
        log(`\n\n// Error: ${err.message}`);
    } finally {
        buttons.forEach(b => (b.disabled = false));
    }
}

bar.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (button) run(button.id === 'reset' ? 'reset' : button.dataset.scene);
});

// The home page's feature tour drives the demo through this: each step starts clean.
window.runScene = async (view, scene) => {
    if (currentView() !== view) setView(view);
    if (view === 'map') { await loadMap(); draw(); }
    await run('reset');
    await run(scene);
};

// Playwright sets navigator.webdriver; keep the bar out of the generated screenshots.
if (!navigator.webdriver) { bar.hidden = false; placeholder(); }
