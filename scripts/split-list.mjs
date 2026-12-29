#!/usr/bin/env node
/**
 * split-list.mjs -- make a random-half list in Brevo for a split test of the weekly email.
 *
 *   set -a && . ~/.config/sla/brevo.env && set +a
 *   node scripts/split-list.mjs <sourceListId> "<new list name>" [--apply]
 *
 * Reads every contact on the source list, drops the ones Brevo will not email anyway (emailBlacklisted),
 * shuffles the rest and puts exactly half on a NEW list in the same folder. The other half needs no list:
 * the split-test announcement sends that side to "source list MINUS the new list" (see splitSends in
 * netlify/functions/digest-prepare.mjs), so anyone who joins after the split still gets one of the two emails.
 * Without --apply it only counts. Prints the new list id: put it in data/announcements.json.
 */
const BREVO = 'https://api.brevo.com/v3';
const key = process.env.BREVO_API_KEY;
if (!key) { console.error('BREVO_API_KEY not set'); process.exit(1); }
const [src, name] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const apply = process.argv.includes('--apply');
if (!src || !name) { console.error('usage: split-list.mjs <sourceListId> "<new list name>" [--apply]'); process.exit(1); }

async function brevo(method, path, body) {
  const res = await fetch(BREVO + path, { method, headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  if (!res.ok) throw new Error(`Brevo ${method} ${path} -> ${res.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

const list = await brevo('GET', `/contacts/lists/${src}`);
const all = [];
for (let offset = 0; ; offset += 500) {
  const page = await brevo('GET', `/contacts/lists/${src}/contacts?limit=500&offset=${offset}`);
  all.push(...(page.contacts || []));
  if (!page.contacts || page.contacts.length < 500) break;
}
const sendable = all.filter(c => !c.emailBlacklisted);
// Fisher-Yates
for (let i = sendable.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [sendable[i], sendable[j]] = [sendable[j], sendable[i]]; }
const half = sendable.slice(0, Math.floor(sendable.length / 2));
console.log(`source list ${src} "${list.name}": ${all.length} contacts, ${sendable.length} Brevo will email | new list gets ${half.length}, the other side keeps ${sendable.length - half.length}`);
if (!apply) { console.log('read-only (pass --apply to create the list)'); process.exit(0); }

const made = await brevo('POST', '/contacts/lists', { name, folderId: list.folderId });
for (let i = 0; i < half.length; i += 150) {
  await brevo('POST', `/contacts/lists/${made.id}/contacts/add`, { ids: half.slice(i, i + 150).map(c => c.id) });
}
const check = await brevo('GET', `/contacts/lists/${made.id}`);
console.log(`created list ${made.id} "${name}" | contacts on it now: ${check.uniqueSubscribers ?? check.totalSubscribers}`);
