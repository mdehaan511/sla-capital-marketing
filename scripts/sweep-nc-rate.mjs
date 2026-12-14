#!/usr/bin/env node
// sweep-nc-rate.mjs -- move the published New Construction "from" rate everywhere it is written by hand.
// Mike 12/14/2026: New Construction from 10% -> 9.875% (the Premium Rate ground-up starting rate) on the site and in the email.
//
//   node scripts/sweep-nc-rate.mjs 10% 9.875%          # dry run: every hit with its context
//   node scripts/sweep-nc-rate.mjs 10% 9.875% --apply
//
// Only "from <old>" / "from <strong><old>" are touched (every "from 10%" on the site is New Construction: DSCR, Fix & Flip
// and commercial publish other numbers or none). data/rates.json, the generators and the generated pages are separate
// steps (see the commit). Skips node_modules, .git, data/social-queue.json (posted history) and data/announcements.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [oldR, newR] = process.argv.slice(2, 4);
const apply = process.argv.includes('--apply');
if (!/^\d+(\.\d+)?%$/.test(oldR || '') || !/^\d+(\.\d+)?%$/.test(newR || '')) { console.error('usage: sweep-nc-rate.mjs 10% 9.875% [--apply]'); process.exit(1); }
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const RE = new RegExp('\\b(from|From) (<strong>)?' + esc(oldR), 'g');
const SKIP = new Set(['node_modules', '.git', '.netlify']);
const SKIP_FILES = new Set(['data/social-queue.json', 'data/announcements.json', 'scripts/sweep-nc-rate.mjs']);
let files = 0, hits = 0;
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name), rel = path.relative(ROOT, p).split(path.sep).join('/');
    if (e.isDirectory()) { walk(p); continue; }
    if (!/\.(html|txt|json|mjs|js|xml)$/.test(e.name) || SKIP_FILES.has(rel)) continue;
    const s = fs.readFileSync(p, 'utf8');
    const m = [...s.matchAll(RE)];
    if (!m.length) continue;
    files++; hits += m.length;
    if (!apply) for (const x of m.slice(0, 3)) console.log(rel + ': ...' + s.slice(Math.max(0, x.index - 70), x.index + 30).replace(/\s+/g, ' ') + '...');
    if (apply) fs.writeFileSync(p, s.replace(RE, (all, w, strong) => w + ' ' + (strong || '') + newR));
  }
})(ROOT);
console.log((apply ? 'changed ' : 'would change ') + hits + ' in ' + files + ' files');
