#!/usr/bin/env node
// update-queued-digest.mjs -- rebuild an ALREADY-QUEUED weekly digest after the Monday job ran
// (e.g. a lead announcement added to data/announcements.json late). Reads the LIVE site data,
// exactly like digest-prepare's Monday run, as of that run's time.
//
//   set -a; . ~/.config/sla/brevo.env; set +a
//   node scripts/update-queued-digest.mjs 2026-12-15            # read-only: shows the campaign + new subject
//   node scripts/update-queued-digest.mjs 2026-12-15 --apply    # suspend -> PUT content+subject+scheduledAt -> requeue
//
// BREVO GOTCHA: re-queueing a suspended campaign without scheduledAt resets the send to NOW.
// So the PUT always carries scheduledAt, and the script checks it before and after the requeue.

import { buildDigestHtml, activeAnnouncement } from '../netlify/functions/digest-prepare.mjs';

const SITE = 'https://slacapital.ai';
const key = process.env.BREVO_API_KEY;
const tuesdayIso = process.argv[2];
const apply = process.argv.includes('--apply');
if (!key || !/^\d{4}-\d{2}-\d{2}$/.test(tuesdayIso || '')) { console.error('need BREVO_API_KEY and a YYYY-MM-DD send date'); process.exit(1); }

async function brevo(method, path, body) {
  const r = await fetch('https://api.brevo.com/v3' + path, {
    method, headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${path} -> ${r.status} ${t}`);
  return t ? JSON.parse(t) : {};
}

const name = `Weekly Digest — ${tuesdayIso}`;
const list = await brevo('GET', '/emailCampaigns?limit=50&sort=desc');
const c = (list.campaigns || []).find(x => x.name === name);
if (!c) { console.error('no campaign named', name); process.exit(1); }
const sendAt = new Date(tuesdayIso + 'T16:00:00.000Z');
console.log('campaign', c.id, '| status', c.status, '| scheduledAt', c.scheduledAt, '| subject:', c.subject);

// Same inputs as the Monday run (digest-prepare), as of the Monday 16:00 UTC run.
const now = new Date(sendAt.getTime() - 864e5);
const [{ posts }, rates, ann] = await Promise.all(['posts', 'rates', 'announcements'].map(f => fetch(`${SITE}/data/${f}.json?x=${Date.now()}`).then(r => r.json())));
const weekAgo = new Date(now.getTime() - 7 * 864e5);
const newPosts = posts.filter(p => { const d = new Date(p.datePublished + 'T00:00:00Z'); return d > weekAgo && d <= now; });
const featured = posts[Math.floor(now.getTime() / (7 * 864e5)) % posts.length];
const announcement = activeAnnouncement(ann.announcements || [], tuesdayIso);
// No announcement that week: same subject rule as digest-prepare.
const lead = newPosts[0] || featured;
const subject = announcement ? (announcement.subject || announcement.headline)
  : newPosts.length > 1 ? `New investor guides: ${lead.title} + ${newPosts.length - 1} more`
  : newPosts.length ? `New investor guide: ${lead.title}` : `${lead.title} — plus current rates`;
const htmlContent = buildDigestHtml({ newPosts, featured, rates, tuesday: sendAt, announcement });
console.log('new subject:', subject, '| announcement', announcement ? announcement.id : 'none', '| featured:', featured.title, '| new posts:', newPosts.length);

if (!apply) { console.log('read-only (pass --apply to update)'); process.exit(0); }
if (c.status === 'in_process' || c.status === 'sent') { console.error('campaign already', c.status, '- cannot change'); process.exit(1); }
if (sendAt.getTime() - Date.now() < 15 * 60e3) { console.error('send is under 15 minutes away - not touching it'); process.exit(1); }

if (c.status === 'queued') await brevo('PUT', `/emailCampaigns/${c.id}/status`, { status: 'suspended' });
await brevo('PUT', `/emailCampaigns/${c.id}`, { subject, htmlContent, scheduledAt: sendAt.toISOString() });
let d = await brevo('GET', `/emailCampaigns/${c.id}`);
console.log('after PUT: status', d.status, '| scheduledAt', d.scheduledAt);
if (d.status !== 'queued') {
  if (new Date(d.scheduledAt).getTime() !== sendAt.getTime()) { console.error('scheduledAt not set to the send time - NOT requeuing; fix by hand'); process.exit(1); }
  await brevo('PUT', `/emailCampaigns/${c.id}/status`, { status: 'queued' });
  d = await brevo('GET', `/emailCampaigns/${c.id}`);
}
console.log('final: status', d.status, '| scheduledAt', d.scheduledAt, '| subject:', d.subject);
