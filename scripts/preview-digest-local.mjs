#!/usr/bin/env node
// preview-digest-local.mjs -- render next Tuesday's digest to a local HTML file.
// No Brevo calls, no email: reads posts.json / rates.json from the repo and the
// LOCAL data/announcements.json, so a new lead announcement can be checked before
// it is pushed.
//
//   node scripts/preview-digest-local.mjs [out.html] [YYYY-MM-DD send date]

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDigestHtml, activeAnnouncement, splitSends } from '../netlify/functions/digest-prepare.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));

const out = process.argv[2] || path.join(ROOT, 'digest-preview.html');
let now = new Date();
let tuesday;
if (process.argv[3]) { tuesday = new Date(process.argv[3] + 'T16:00:00Z'); now = new Date(tuesday.getTime() - 86400000); } // as of that Monday's 16:00 UTC run
else {
  tuesday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 16));
  while (tuesday.getUTCDay() !== 2 || tuesday <= now) tuesday = new Date(tuesday.getTime() + 86400000);
}
const iso = tuesday.toISOString().slice(0, 10);

const postsRaw = read('posts.json');
const posts = Array.isArray(postsRaw) ? postsRaw : postsRaw.posts;
const weekAgo = new Date(now.getTime() - 7 * 86400000);
const newPosts = posts.filter(p => { const d = new Date(p.datePublished + 'T00:00:00Z'); return d > weekAgo && d <= now; });
const featured = posts[0];
const rates = read('rates.json');
const announcement = activeAnnouncement(read('announcements.json').announcements, iso);

// A split-test week (announcement.variants) writes one file per version: <out>-A.html, <out>-B.html.
const split = splitSends(announcement, 11);
if (split) {
  for (const v of split) {
    const f = out.replace(/(\.html?)?$/, '-' + v.key + '.html');
    fs.writeFileSync(f, buildDigestHtml({ newPosts, featured, rates, tuesday, announcement: v.announcement }));
    console.log('send date', iso, '| split version', v.key, '| subject:', v.subject, '| to', JSON.stringify(v.recipients), '| ->', f);
  }
  process.exit(0);
}
fs.writeFileSync(out, buildDigestHtml({ newPosts, featured, rates, tuesday, announcement }));
console.log('send date', iso, '| announcement:', announcement ? announcement.id : 'none',
  '| subject:', announcement ? (announcement.subject || announcement.headline) : '(default)', '| ->', out);
