#!/usr/bin/env node
/**
 * split-test-report.mjs -- results of a split-test week of the weekly email (one Brevo campaign per version).
 *
 *   set -a && . ~/.config/sla/brevo.env && set +a
 *   node scripts/split-test-report.mjs <tuesday YYYY-MM-DD> [--email]
 *
 * Finds the campaigns named "Weekly Digest — <tuesday> — <key>" and prints, per version: delivered, people who
 * opened, people who clicked anything, and clicks on the OFFER button (the version's own button.url in
 * data/announcements.json). Rates are per delivered email. With --email the same summary is also emailed to
 * DIGEST_NOTIFY_EMAIL (default: the owner's address the Monday review notice goes to), through Brevo.
 *
 * Honest about size: with under ~20 clickers a side, a gap between the versions is a lean, not proof. The report
 * says so instead of naming a winner on a handful of clicks.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BREVO = 'https://api.brevo.com/v3';
const key = process.env.BREVO_API_KEY;
if (!key) { console.error('BREVO_API_KEY not set'); process.exit(1); }
const tuesday = process.argv.slice(2).find(a => /^\d{4}-\d{2}-\d{2}$/.test(a));
const sendEmail = process.argv.includes('--email');
if (!tuesday) { console.error('usage: split-test-report.mjs <tuesday YYYY-MM-DD> [--email]'); process.exit(1); }

async function brevo(method, p, body) {
  const res = await fetch(BREVO + p, { method, headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  if (!res.ok) throw new Error(`Brevo ${method} ${p} -> ${res.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}
const pct = (n, d) => (d ? (100 * n / d).toFixed(2) + '%' : 'n/a');
const sum = (rows, k) => rows.reduce((t, r) => t + (r[k] || 0), 0);

const ann = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'announcements.json'), 'utf8')).announcements
  .find(a => Array.isArray(a.variants) && a.from <= tuesday && tuesday <= (a.until || a.from));
// --prefix="..." reads other campaigns (used to test this script against the dry-run drafts).
const prefix = (process.argv.find(a => a.startsWith("--prefix=")) || "").slice(9) || `Weekly Digest — ${tuesday} — `;
const list = await brevo('GET', '/emailCampaigns?limit=50&sort=desc');
const found = (list.campaigns || []).filter(c => String(c.name || '').startsWith(prefix)).sort((a, b) => a.name.localeCompare(b.name));
if (found.length < 2) { console.error(`found ${found.length} campaign(s) named "${prefix}..." - nothing to compare`); process.exit(1); }

const rows = [];
for (const c of found) {
  const k = c.name.slice(prefix.length);
  const v = ann ? ann.variants.find(x => String(x.key) === k) : null;
  const d = await brevo('GET', `/emailCampaigns/${c.id}?statistics=campaignStats`);
  const cs = (d.statistics && d.statistics.campaignStats) || [];
  let offerClicks = null;
  try {
    const l = await brevo('GET', `/emailCampaigns/${c.id}?statistics=linksStats`);
    const ls = (l.statistics && l.statistics.linksStats) || {};
    if (v && v.button && v.button.url) {
      // Brevo keys links by URL; match on the offer's own campaign tag so an &amp; / encoding difference cannot hide it.
      const tag = (v.button.url.match(/utm_campaign=([^&]+)/) || [])[1];
      offerClicks = Object.keys(ls).filter(u => (tag && u.includes('utm_campaign=' + tag)) || u === v.button.url).reduce((t, u) => t + (ls[u] || 0), 0);
    }
  } catch (e) { console.log('link stats unavailable for', c.id, e.message); }
  rows.push({ key: k, id: c.id, status: d.status, sentDate: d.sentDate || d.scheduledAt, subject: d.subject, code: v ? v.code : '', headline: v ? v.headline : '',
    delivered: sum(cs, 'delivered'), opened: sum(cs, 'uniqueViews'), clicked: sum(cs, 'uniqueClicks'), unsub: sum(cs, 'unsubscriptions'), offerClicks });
}

const lines = [];
lines.push(`Split test results — weekly email of ${tuesday}`);
for (const r of rows) {
  lines.push('');
  lines.push(`Version ${r.key}${r.code ? ' (' + r.code + ')' : ''}: ${r.headline || r.subject}`);
  lines.push(`  status ${r.status} | delivered ${r.delivered}`);
  lines.push(`  opened: ${r.opened} people (${pct(r.opened, r.delivered)})`);
  lines.push(`  clicked anything: ${r.clicked} people (${pct(r.clicked, r.delivered)})`);
  lines.push(`  clicks on the offer button: ${r.offerClicks == null ? 'not available' : r.offerClicks}${r.offerClicks == null ? '' : ' (' + pct(r.offerClicks, r.delivered) + ')'}`);
  lines.push(`  unsubscribed: ${r.unsub}`);
}
const notSent = rows.filter(r => r.status !== 'sent');
const [a, b] = rows;
const metric = rows.every(r => r.offerClicks != null) ? 'offerClicks' : 'clicked';
const ra = a.delivered ? a[metric] / a.delivered : 0, rb = b.delivered ? b[metric] / b.delivered : 0;
lines.push('');
if (notSent.length) lines.push(`NOT FINAL: ${notSent.map(r => 'version ' + r.key + ' is ' + r.status).join(', ')}.`);
else if (a[metric] === 0 && b[metric] === 0) lines.push('No clicks on either version yet, so there is nothing to compare.');
else {
  const lead = ra === rb ? null : (ra > rb ? a : b), other = lead === a ? b : a;
  const small = Math.max(a[metric], b[metric]) < 20;
  if (!lead) lines.push(`Tie on ${metric === 'offerClicks' ? 'offer-button clicks' : 'clicks'}: ${pct(a[metric], a.delivered)} each.`);
  else lines.push(`${small ? 'Leaning' : 'Ahead'}: version ${lead.key}${lead.code ? ' (' + lead.code + ')' : ''} with ${lead[metric]} ${metric === 'offerClicks' ? 'offer-button clicks' : 'clickers'} (${pct(lead[metric], lead.delivered)}) against ${other[metric]} (${pct(other[metric], other.delivered)}).`);
  if (small) lines.push('Small numbers: with fewer than 20 clicks on the leading side, this gap could be chance. Read it with opens and with which offer code shows up on applications.');
}
const text = lines.join('\n');
console.log(text);

if (sendEmail) {
  const to = process.env.DIGEST_NOTIFY_EMAIL || 'mdehaan51@gmail.com';
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  await brevo('POST', '/smtp/email', { sender: { name: 'SLA Capital', email: 'apply@slacapital.com' }, to: [{ email: to }],
    subject: `Split test results: New Year DSCR offers (${tuesday})`,
    htmlContent: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#281D28"><pre style="font-family:inherit;white-space:pre-wrap">${esc(text)}</pre></div>` });
  console.log('\n(emailed to the owner)');
}
