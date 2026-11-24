/*
 * SPDX-License-Identifier: GPL-3.0-only
 * Copyright (C) 2026 Bison Software LLC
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
// Turns the CommonJS build (dist-cjs/*.js) and the ESM declarations (dist/*.d.ts)
// into dist/*.cjs + dist/*.d.cts, so `require()` users get CommonJS-typed declarations.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const CJS_DIR = 'dist-cjs';
const OUT_DIR = 'dist';
mkdirSync(OUT_DIR, { recursive: true });

// dist-cjs/X.js -> dist/X.cjs, with require("./Y.js") -> require("./Y.cjs")
for (const f of readdirSync(CJS_DIR).filter((f) => f.endsWith('.js'))) {
  const src = readFileSync(join(CJS_DIR, f), 'utf8')
    .replace(/require\((['"])\.\/([^'"/]+?)(?:\.js)?\1\)/g, 'require($1./$2.cjs$1)');
  writeFileSync(join(OUT_DIR, f.replace(/\.js$/, '.cjs')), src);
}

// dist/X.d.ts -> dist/X.d.cts, with from './Y.js' -> from './Y.cjs'
for (const f of readdirSync(OUT_DIR).filter((f) => f.endsWith('.d.ts'))) {
  const src = readFileSync(join(OUT_DIR, f), 'utf8')
    .replace(/(from\s+|import\s*\(\s*)(['"])\.\/([^'"/]+?)(?:\.js)?\2/g, '$1$2./$3.cjs$2');
  writeFileSync(join(OUT_DIR, f.replace(/\.d\.ts$/, '.d.cts')), src);
}
console.log('CJS build + .d.cts declarations written to dist/');
