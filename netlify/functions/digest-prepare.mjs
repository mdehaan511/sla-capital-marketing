// digest-prepare.mjs — weekly Brevo digest for the SLA Borrowers list.
//
// Runs every MONDAY 16:00 UTC (9am PDT) via the schedule in netlify.toml.
// Flow: build digest HTML from the live site's posts.json + rates.json,
// create a Brevo campaign scheduled for TUESDAY 16:00 UTC, then email a
// preview + review notice to NOTIFY_EMAIL. Mike has ~24h to cancel or edit
// the campaign in Brevo (Campaigns → the queued digest → Unschedule).
//
// Idempotent: if a campaign named for this Tuesday already exists, it skips.
//
// Env (set on the Netlify marketing site):
//   BREVO_API_KEY          — required
//   BREVO_DIGEST_LIST_ID   — optional, defaults to 11 (SLA Borrowers)
//   DIGEST_NOTIFY_EMAIL    — optional, defaults to mdehaan51@gmail.com

const SITE = 'https://slacapital.ai';
const BREVO = 'https://api.brevo.com/v3';
const SENDER = { name: 'SLA Capital', email: 'apply@slacapital.com' };

function nextTuesday1600Utc(from) {
  const d = new Date(from.getTime());
  d.setUTCHours(16, 0, 0, 0);
  while (d.getUTCDay() !== 2 || d <= from) d.setUTCDate(d.getUTCDate() + 1);
  return d;
}

async function brevo(apiKey, method, path, body) {
  const res = await fetch(BREVO + path, {
    method,
    headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* non-JSON body */ }
  if (!res.ok) throw new Error(`Brevo ${method} ${path} → ${res.status}: ${text.slice(0, 300)}`);
  return json;
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// The data/announcements.json entry whose from..until window covers the send date (YYYY-MM-DD).
export function activeAnnouncement(list, sendIso) {
  return (list || []).find(a => a && (a.headline || (Array.isArray(a.variants) && a.variants.length)) && a.from <= sendIso && sendIso <= (a.until || a.from)) || null;
}

// SPLIT TEST (Mike 12/29/2026, New Year DSCR offers): an announcement may carry `variants`, each a full lead block
// (headline, subject, intro, points, button...) plus a `key` and an `audience`. One campaign is queued per variant,
// "Weekly Digest — <date> — <key>", everything below the lead block identical, so the only difference is the offer.
//   audience: { listIds: [N] }          -> exactly the people on list N (a random half made by scripts/split-list.mjs)
//   audience: { excludeListIds: [N] }   -> the digest list MINUS list N (so anyone who joined after the split still gets one)
// Throws rather than risk one person getting both emails: every variant needs an audience, only ONE may be the
// "everyone else" side, and it must exclude every list the other variants send to.
export function splitSends(announcement, digestListId) {
  const vs = announcement && Array.isArray(announcement.variants) ? announcement.variants : [];
  if (!vs.length) return null;
  if (vs.length < 2) throw new Error('split test needs at least 2 variants');
  const named = [];
  vs.forEach(v => { const l = (v.audience && v.audience.listIds) || []; l.forEach(id => named.push(id)); });
  const rest = vs.filter(v => !(v.audience && Array.isArray(v.audience.listIds) && v.audience.listIds.length));
  if (rest.length > 1) throw new Error('split test: only one variant may be the "everyone else" side');
  if (new Set(named).size !== named.length) throw new Error('split test: two variants send to the same list');
  if (named.includes(digestListId)) throw new Error('split test: a variant sends to the whole digest list');
  return vs.map(v => {
    if (!v.key || !v.headline) throw new Error('split test: every variant needs a key and a headline');
    const own = (v.audience && v.audience.listIds) || [];
    let recipients;
    if (own.length) recipients = { listIds: own };
    else {
      const ex = (v.audience && v.audience.excludeListIds) || [];
      if (named.some(id => !ex.includes(id))) throw new Error('split test: the "everyone else" variant must exclude lists ' + named.join(', '));
      recipients = { listIds: [digestListId], exclusionListIds: ex };
    }
    const a = Object.assign({}, announcement, v); delete a.variants; delete a.audience;
    return { key: String(v.key), announcement: a, subject: a.subject || a.headline, recipients };
  });
}

// Optional rate table inside an announcement: { caption, columns: [..], rows: [[..], ..], note }.
// First column reads as the row label; every cell is plain text (escaped). Rates must match what the
// pricing engine quotes (see the announcements.json note).
function rateTable(t) {
  const cols = t.columns || [];
  const head = cols.map((c, i) => `<th align="${i ? 'center' : 'left'}" style="padding:9px 10px;font-size:12px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:#FFFFFF;background:#281D28">${esc(c)}</th>`).join('');
  const body = (t.rows || []).map((r, ri) => '<tr>' + r.map((c, i) => `<td align="${i ? 'center' : 'left'}" style="padding:10px;font-size:15px;${i ? 'font-weight:700;color:#DA7238' : 'font-weight:600;color:#281D28'};background:${ri % 2 ? '#FBF8F6' : '#FFFFFF'};border-top:1px solid #EFE6E0">${esc(c)}</td>`).join('') + '</tr>').join('');
  return `
        ${t.caption ? `<div style="font-size:14px;font-weight:700;color:#281D28;margin:8px 0 8px">${esc(t.caption)}</div>` : ''}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-radius:8px;overflow:hidden;border:1px solid #EFE6E0;margin:0 0 6px">
          <tr>${head}</tr>${body}
        </table>
        ${t.note ? `<div style="font-size:12px;line-height:1.5;color:#6b6470;margin:0 0 14px">${esc(t.note)}</div>` : ''}`;
}

// Email-safe lead block for an announcement. Every string is escaped; only the layout is HTML.
function announcementBlock(a) {
  const points = (a.points || []).map(p => `
          <tr><td valign="top" style="padding:0 10px 10px 0;color:#DA7238;font-weight:700;font-size:15px">&#10003;</td>
              <td style="padding:0 0 10px;font-size:15px;line-height:1.55;color:#281D28">${p.strong ? `<strong>${esc(p.strong)}</strong> ` : ''}${esc(p.text || '')}</td></tr>`).join('');
  return `
  <tr><td style="padding:0 32px 28px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FDF1E9;border-radius:10px;border-left:4px solid #DA7238">
      <tr><td style="padding:24px 24px 8px">
        <div style="font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#DA7238">${esc(a.eyebrow || 'New at SLA Capital')}</div>
        <div style="font-size:24px;line-height:1.25;font-weight:700;color:#281D28;margin:6px 0 10px">${esc(a.headline)}</div>
        ${a.intro ? `<div style="font-size:15px;line-height:1.6;color:#281D28;margin:0 0 14px">${esc(a.intro)}</div>` : ''}
        ${a.table ? rateTable(a.table) : ''}
        <table role="presentation" cellpadding="0" cellspacing="0">${points}</table>
        ${a.how ? `<div style="font-size:15px;line-height:1.6;color:#281D28;margin:4px 0 18px">${esc(a.how)}</div>` : ''}
      </td></tr>
      ${a.button && a.button.url ? `<tr><td style="padding:0 24px 18px">
        <a href="${esc(a.button.url)}" style="display:inline-block;background:#DA7238;color:#FFFFFF;font-size:16px;font-weight:700;text-decoration:none;padding:13px 26px;border-radius:8px">${esc(a.button.label || 'Learn more')}</a>
      </td></tr>` : ''}
      ${a.partners ? `<tr><td style="padding:0 24px 22px;font-size:13px;line-height:1.6;color:#6b6470">${esc(a.partners)}</td></tr>` : ''}
    </table>
  </td></tr>`;
}

// Email-safe (table + inline styles) digest HTML in site brand colors.
export function buildDigestHtml({ newPosts, featured, rates, tuesday, announcement = null }) {
  const dateStr = tuesday.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const rentalNote = (rates.products.filter(function (p) { return p.slug === 'rental'; })[0] || {}).rateNote || '';

  const postBlock = (p, label) => `
    <tr><td style="padding:0 32px 8px">
      <div style="font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#DA7238">${esc(label)} · ${esc(p.category)}</div>
    </td></tr>
    <tr><td style="padding:0 32px 6px">
      <a href="${SITE}/blog/${p.slug}/?utm_source=brevo&amp;utm_medium=email&amp;utm_campaign=weekly-digest" style="font-size:20px;font-weight:700;color:#281D28;text-decoration:none">${esc(p.title)}</a>
    </td></tr>
    <tr><td style="padding:0 32px 24px;font-size:15px;line-height:1.6;color:#6b6470">${esc(p.description)}
      <br><a href="${SITE}/blog/${p.slug}/?utm_source=brevo&amp;utm_medium=email&amp;utm_campaign=weekly-digest" style="color:#DA7238;font-weight:600">Read the guide →</a>
    </td></tr>`;

  const newSection = newPosts.length
    ? newPosts.map(p => postBlock(p, 'New this week')).join('')
    : postBlock(featured, 'Featured guide');

  const rateRows = rates.products.map(p => `
    <tr>
      <td style="padding:10px 12px;border-bottom:1px solid #E0DCDC;font-size:14px;color:#281D28;font-weight:600">${esc(p.shortName)}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #E0DCDC;font-size:14px;color:#DA7238;font-weight:700;white-space:nowrap">from ${esc(p.rateFrom)}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #E0DCDC;font-size:13px;color:#6b6470">${esc(p.closeTime)}</td>
    </tr>`).join('');

  return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"></head><body style="margin:0;padding:0;background:#F2F2F2">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2F2F2"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FFFFFF;border-radius:12px;overflow:hidden;font-family:Roboto,'Segoe UI',Arial,sans-serif">

  <tr><td style="background:#281D28;padding:24px 32px" align="left">
    <!-- logo-alt = white-lettered variant; logo.png is invisible on the dark header -->
    <img src="${SITE}/assets/logo-alt.png" alt="SLA Capital" height="40" style="height:40px;width:auto;display:block" />
  </td></tr>

  <tr><td style="padding:32px 32px 8px">
    <div style="font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#6b6470">The SLA Capital Weekly · ${esc(dateStr)}</div>
  </td></tr>
  <tr><td style="padding:0 32px 24px;font-size:15px;line-height:1.6;color:#281D28">
    Straight answers for real estate investors — no fluff, no bait-and-switch. Here's this week's read and where our rates stand.
  </td></tr>

  ${announcement ? announcementBlock(announcement) : ''}

  ${newSection}

  <tr><td style="padding:0 32px 12px">
    <div style="font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#DA7238">Current rates</div>
  </td></tr>
  <tr><td style="padding:0 32px 8px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E0DCDC;border-radius:8px">
      ${rateRows}
    </table>
  </td></tr>
  <tr><td style="padding:0 32px 28px;font-size:12px;color:#6b6470">
    ${rentalNote ? esc(rentalNote) + ' · ' : ''}Effective ${esc(rates.effectiveDate)} · ${esc(rates.shared.pricingBasis)} · <a href="${SITE}/rates/?utm_source=brevo&amp;utm_medium=email&amp;utm_campaign=weekly-digest" style="color:#DA7238">Full rate sheet →</a>
  </td></tr>

  <tr><td align="center" style="padding:0 32px 36px">
    <a href="${SITE}/apply/?utm_source=brevo&amp;utm_medium=email&amp;utm_campaign=weekly-digest" style="display:inline-block;background:#DA7238;color:#FFFFFF;font-size:16px;font-weight:700;text-decoration:none;padding:14px 32px;border-radius:8px">Get Qualified in Minutes</a>
    <div style="font-size:13px;color:#6b6470;margin-top:10px">Real term sheet, no obligation — or just reply to this email with your deal.</div>
  </td></tr>

  <tr><td style="background:#281D28;padding:24px 32px;font-size:12px;line-height:1.7;color:rgba(255,255,255,0.65)">
    SLA Capital — a Sir Lends A Lot LLC Company · 707 W Main Ave #31, Spokane, WA 99201<br>
    Sir Lends A Lot LLC · NMLS ID #2863552 · <a href="https://www.nmlsconsumeraccess.org/EntityDetails.aspx/COMPANY/2863552" style="color:rgba(255,255,255,0.85)">NMLS Consumer Access</a> · Idaho Mortgage Broker/Lender License #MBL-2082863552 · Oregon Mortgage Lending License #2863552<br>
    Certified Member — American Association of Private Lenders (AAPL)<br>
    Follow SLA Capital: <a href="https://www.linkedin.com/company/slacapital/" style="color:rgba(255,255,255,0.85)">LinkedIn</a> · <a href="https://www.facebook.com/slacapital" style="color:rgba(255,255,255,0.85)">Facebook</a> · <a href="https://www.instagram.com/slacapital/" style="color:rgba(255,255,255,0.85)">Instagram</a><br>
    Business-purpose loans only. Rates shown are floors for qualified borrowers; your quote may differ.<br><br>
    You're receiving this because you've worked with or inquired with SLA Capital.
    <a href="{{ unsubscribe }}" style="color:rgba(255,255,255,0.85)">Unsubscribe</a>
  </td></tr>

</table>
</td></tr></table>
</body></html>`;
}

export async function prepareDigest({ apiKey, listId, notifyEmail, dryRun = false, now = new Date() }) {
  const [postsRes, ratesRes] = await Promise.all([
    fetch(`${SITE}/data/posts.json`),
    fetch(`${SITE}/data/rates.json`),
  ]);
  const { posts } = await postsRes.json();
  const rates = await ratesRes.json();
  // Optional: a missing or broken announcements file just means no lead announcement this week.
  let announcements = [];
  try {
    const r = await fetch(`${SITE}/data/announcements.json`);
    if (r.ok) announcements = (await r.json()).announcements || [];
  } catch (e) { console.log('[digest] announcements.json unreadable (non-fatal):', e.message); }

  const weekAgo = new Date(now.getTime() - 7 * 864e5);
  const newPosts = posts.filter(p => { const d = new Date(p.datePublished + 'T00:00:00Z'); return d > weekAgo && d <= now; });

  // Featured rotation: cycle through the catalog by week number so repeat
  // sends don't repeat content back-to-back.
  const weekNum = Math.floor(now.getTime() / (7 * 864e5));
  const featured = posts[weekNum % posts.length];

  const tuesday = nextTuesday1600Utc(now);
  const tuesdayIso = tuesday.toISOString().slice(0, 10);
  const name = dryRun ? `TEST — Weekly Digest (safe to delete)` : `Weekly Digest — ${tuesdayIso}`;

  // Idempotency: bail if this Tuesday's campaign already exists.
  if (!dryRun) {
    const existing = await brevo(apiKey, 'GET', '/emailCampaigns?limit=50&sort=desc');
    if ((existing.campaigns || []).some(c => c.name === name || String(c.name || '').indexOf(name + ' — ') === 0)) {
      return { skipped: true, reason: `campaign "${name}" already exists` };
    }
  }

  const announcement = activeAnnouncement(announcements, tuesdayIso);
  const lead = newPosts[0] || featured;
  const defaultSubject = newPosts.length > 1
    ? `New investor guides: ${lead.title} + ${newPosts.length - 1} more`
    : newPosts.length
      ? `New investor guide: ${lead.title}`
      : `${lead.title} — plus current rates`;

  // One send normally; one per variant on a split-test week (see splitSends).
  const split = splitSends(announcement, listId);
  const sends = split
    ? split.map(v => Object.assign(v, { name: `${name} — ${v.key}` }))
    : [{ key: '', name, announcement, subject: announcement ? (announcement.subject || announcement.headline) : defaultSubject, recipients: { listIds: [listId] } }];

  const made = [];
  for (const sd of sends) {
    const htmlContent = buildDigestHtml({ newPosts, featured, rates, tuesday, announcement: sd.announcement });
    const campaign = await brevo(apiKey, 'POST', '/emailCampaigns', {
      name: sd.name,
      subject: sd.subject,
      sender: SENDER,
      type: 'classic',
      htmlContent,
      recipients: sd.recipients,
      replyTo: SENDER.email,
      // dryRun: leave as a draft (never sends). Real run: schedule for Tuesday.
      ...(dryRun ? {} : { scheduledAt: tuesday.toISOString() }),
    });
    // Preview: Brevo renders the real campaign to the reviewer's inbox.
    let previewSent = true;
    try {
      await brevo(apiKey, 'POST', `/emailCampaigns/${campaign.id}/sendTest`, { emailTo: [notifyEmail] });
    } catch (e) {
      previewSent = false;
      console.log('[digest] sendTest failed (non-fatal):', e.message);
    }
    made.push({ campaignId: campaign.id, key: sd.key, name: sd.name, subject: sd.subject, recipients: sd.recipients, previewSent });
  }
  const previewSent = made.every(m => m.previewSent);
  const subject = made.map(m => (m.key ? m.key + ': ' : '') + m.subject).join(' | ');
  const audienceLine = split
    ? `SPLIT TEST, ${made.length} versions, each to its own part of list #${listId} (SLA Borrowers): ` + made.map(m => `${esc(m.key)} = "${esc(m.subject)}"`).join('; ')
    : `list #${listId} (SLA Borrowers)`;

  // Review notice via transactional email — always goes through.
  await brevo(apiKey, 'POST', '/smtp/email', {
    sender: SENDER,
    to: [{ email: notifyEmail }],
    subject: dryRun
      ? `[TEST] Weekly digest draft created — review in Brevo`
      : `Review: weekly digest sends Tuesday (${tuesdayIso})${split ? ' — split test' : ''}`,
    htmlContent: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#281D28">
      <p><strong>${dryRun ? 'TEST draft created — it will NOT send.' : `The weekly digest is queued to send Tuesday ${tuesdayIso} at 16:00 UTC (8am PT).`}</strong></p>
      <p>${split ? '' : `Subject: <em>${esc(made[0].subject)}</em><br>`}
      Audience: ${audienceLine}<br>
      Content: ${announcement ? `lead announcement "${esc(announcement.headline || announcement.id || 'split test')}" + ` : ''}${newPosts.length ? `${newPosts.length} new post(s)` : `featured guide "${esc(featured.title)}"`} + current rates.</p>
      <p>${previewSent ? `A preview of ${split ? 'each version' : 'the exact email'} was sent to you separately.` : 'Preview send failed — open the campaign in Brevo to review it.'}</p>
      <p>To change or cancel: <a href="https://my.brevo.com/camp/lists/list">open Brevo → Campaigns</a>, find "${esc(name)}"${split ? ' (one campaign per version)' : ''}, and edit or unschedule it. Do nothing and it ${dryRun ? 'stays a draft' : 'sends as scheduled'}.</p>
    </div>`,
  });

  return { skipped: false, campaignId: made[0].campaignId, name, subject, scheduledAt: dryRun ? null : tuesday.toISOString(), previewSent, campaigns: made };
}

export default async function handler() {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    console.log('[digest] BREVO_API_KEY missing — aborting');
    return new Response(JSON.stringify({ error: 'BREVO_API_KEY not configured' }), { status: 500 });
  }
  const listId = parseInt(process.env.BREVO_DIGEST_LIST_ID || '11', 10);
  const notifyEmail = process.env.DIGEST_NOTIFY_EMAIL || 'mdehaan51@gmail.com';

  try {
    const result = await prepareDigest({ apiKey, listId, notifyEmail });
    console.log('[digest] result:', JSON.stringify(result));
    return new Response(JSON.stringify(result), { status: 200 });
  } catch (e) {
    console.log('[digest] FAILED:', e.message);
    return new Response(JSON.stringify({ error: e.message }), { status: 500 });
  }
}
