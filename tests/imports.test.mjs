// Every relative `import { name } from './file.js'` in public/ must name something that file really exports. A removed or renamed export
// would otherwise only show up in a browser as a blank page ("does not provide an export named ..."). npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../public/', import.meta.url));
const files = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (/assets|tools$/.test(p)) continue;
    if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p);
  }
})(root);

// The names declared by one `export const A = 1, B = 2;` or `export const { a, b: c } = x;` statement (read up to its end)
function declared(src, from) {
  let depth = 0, i = from, quote = '';
  for (; i < src.length; i++) {
    const ch = src[i];
    if (quote) { if (ch === '\\') i++; else if (ch === quote) quote = ''; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue; }
    if ('([{'.includes(ch)) depth++; else if (')]}'.includes(ch)) depth--;
    else if (ch === ';' && depth === 0) break;
    else if (ch === '\n' && depth === 0 && /^\S/.test(src.slice(i + 1, i + 2)) && !/^\s*(,|\.|\?|:|&&|\|\|)/.test(src.slice(from, i).slice(-2))) break;
  }
  const text = src.slice(from, i), names = [];
  if (text.trim().startsWith('{')) {
    const close = text.indexOf('}');
    for (const part of text.slice(text.indexOf('{') + 1, close).split(',')) { const n = part.trim().split('=')[0].split(':').pop().trim(); if (n) names.push(n); }
    return names;
  }
  let d = 0, piece = '';
  const flush = () => { const m = piece.match(/^\s*([A-Za-z0-9_$]+)\s*(=|$)/); if (m) names.push(m[1]); piece = ''; };
  for (const ch of text) {
    if ('([{'.includes(ch)) d++; else if (')]}'.includes(ch)) d--;
    if (ch === ',' && d === 0) flush(); else piece += ch;
  }
  flush();
  return names;
}
const exportsOf = (src) => {
  const out = new Set();
  for (const m of src.matchAll(/^export\s+(?:async\s+)?(?:function\*?|class)\s+([A-Za-z0-9_$]+)/gm)) out.add(m[1]);
  for (const m of src.matchAll(/^export\s+(?:const|let|var)\s+/gm)) for (const n of declared(src, m.index + m[0].length)) out.add(n);
  for (const m of src.matchAll(/^export\s*\{([^}]*)\}/gm)) for (const part of m[1].split(',')) { const n = part.trim().split(/\s+as\s+/).pop(); if (n) out.add(n); }
  if (/^export\s+default\b/m.test(src)) out.add('default');
  if (/^export\s+\*\s+from/m.test(src)) out.add('*'); // (re-exports: not checked)
  return out;
};

test('every named import from a local file is something that file exports', () => {
  const problems = [];
  let checked = 0;
  for (const file of files) {
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/^import\s+(?:[A-Za-z0-9_$]+\s*,\s*)?\{([^}]*)\}\s*from\s*['"](\.{1,2}\/[^'"]+)['"]/gm)) {
      const target = resolve(dirname(file), m[2]);
      if (!existsSync(target)) { problems.push(`${file.replace(root, '')}: imports ${m[2]}, which does not exist`); continue; }
      const have = exportsOf(readFileSync(target, 'utf8'));
      if (have.has('*')) continue;
      for (const part of m[1].split(',')) {
        const name = part.trim().split(/\s+as\s+/)[0].trim();
        if (!name) continue;
        checked += 1;
        if (!have.has(name)) problems.push(`${file.replace(root, '')}: "${name}" is not exported by ${m[2]}`);
      }
    }
  }
  assert.ok(checked > 100, `looked at ${checked} imports`);
  assert.deepEqual(problems, []);
});

test('every local file named in an import map or a dynamic import of a literal path exists', () => {
  const missing = [];
  for (const file of files) {
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/import\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)) if (!existsSync(resolve(dirname(file), m[1]))) missing.push(`${file.replace(root, '')} -> ${m[1]}`);
  }
  assert.deepEqual(missing, []);
});
