#!/usr/bin/env node
/**
 * generate-blog-posts.mjs -- build blog posts from blog-src/<slug>.mjs and register them everywhere a post must appear.
 *
 *   node scripts/generate-blog-posts.mjs                 # every blog-src/*.mjs
 *   node scripts/generate-blog-posts.mjs <slug> [...]    # just these
 *
 * For each post it writes blog/<slug>/index.html (nav, legal strip and footer copied from a live post, so a site-wide
 * footer change reaches these on the next run) and, only when missing, adds the post to:
 *   data/posts.json (feeds the newsletter's "New this week"), the /blog/ index cards (top of the grid), llms.txt's Guides,
 *   BLOG_POSTS in scripts/generate-sitemap.mjs, and PAGES in scripts/render-og-images.js.
 * Then run: node scripts/generate-sitemap.mjs, and the OG renderer from ~/tools/cardgen.
 *
 * A source module default-exports:
 *   { slug, title, metaDesc (<=160), ogDesc, category, readMin, published 'YYYY-MM-DD', crumb, lede (HTML),
 *     body (HTML), faq [{q, a}] (plain text), related [{href, chip, title, desc}] (2), cta {h, p}, cardDesc, llms, og {eyebrow, l1, l2} }
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const wr = (p, s) => fs.writeFileSync(path.join(ROOT, p), s);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const SITE = 'https://slacapital.ai';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Shell pieces from a live post: everything from <body> through the nav, and the footer to the end.
const SHELL = rd('blog/what-is-a-hard-money-loan/index.html');
const bodyStart = SHELL.indexOf('<body>');
const navEnd = SHELL.indexOf('</nav>') + '</nav>'.length;
const footStart = SHELL.indexOf('  <footer class="site-footer">');
if (bodyStart < 0 || navEnd < 10 || footStart < 0) throw new Error('shell markers not found in the template post');
const TOP = SHELL.slice(bodyStart, navEnd);
const FOOT = SHELL.slice(footStart);

function render(p) {
  const url = `${SITE}/blog/${p.slug}/`, img = `${SITE}/assets/og/${p.slug}.png`;
  if (p.metaDesc.length > 160) throw new Error(p.slug + ': meta description ' + p.metaDesc.length + ' chars');
  const d = new Date(p.published + 'T12:00:00Z');
  const article = { '@context': 'https://schema.org', '@type': 'Article', headline: p.title, description: p.metaDesc, image: img,
    author: { '@type': 'Organization', name: 'SLA Capital' },
    publisher: { '@type': 'FinancialService', name: 'SLA Capital', alternateName: 'Sir Lends A Lot LLC', logo: { '@type': 'ImageObject', url: `${SITE}/assets/logo.png` } },
    mainEntityOfPage: url, datePublished: p.published, dateModified: p.published };
  const faq = { '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: p.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
    { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE}/blog/` },
    { '@type': 'ListItem', position: 3, name: p.crumb, item: url }] };
  const ld = (o) => `  <script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
  const faqHtml = p.faq.map((f) => `        <h3 style="font-size:19px;margin:24px 0 8px">${esc(f.q)}</h3>\n        <p>${esc(f.a)}</p>`).join('\n');
  const related = p.related.map((r) => `        <a class="card" href="${r.href}" style="text-decoration:none;color:inherit"><div class="chip">${r.chip}</div><h4>${r.title}</h4><p style="color:var(--muted)">${r.desc}</p></a>`).join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(p.title)} | SLA Capital</title>
  <meta name="description" content="${esc(p.metaDesc)}" />
  <link rel="canonical" href="${url}" />
  <link rel="icon" type="image/x-icon" href="/assets/favicon.ico" />
  <link rel="icon" type="image/png" sizes="any" href="/assets/favicon.png" />
  <link rel="apple-touch-icon" href="/assets/favicon.png" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="SLA Capital" />
  <meta property="og:title" content="${esc(p.title)}" />
  <meta property="og:description" content="${esc(p.ogDesc)}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${img}" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="stylesheet" href="/assets/brand.css" />

${ld(article)}
${ld(faq)}
${ld(crumbs)}
</head>
${TOP}

  <div class="container" style="padding-top:16px;font-size:14px;color:var(--muted)">
    <a href="/" style="color:var(--muted)">Home</a> · <a href="/blog/" style="color:var(--muted)">Blog</a> · <span>${esc(p.crumb)}</span>
  </div>

  <article class="section" style="padding-top:32px">
    <div class="container" style="max-width:760px">
      <div class="eyebrow">${p.category.replace(/&/g, '&amp;')} · ${p.readMin} min read</div>
      <h1 style="font-size:40px;line-height:1.2;margin-bottom:16px">${esc(p.title)}</h1>
      <p style="color:var(--muted);margin-bottom:36px">Published ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()} · By the SLA Capital team</p>

      <p class="lede">${p.lede}</p>
${p.body}
      <h2>Frequently asked questions</h2>
${faqHtml}

      <div style="margin-top:48px;padding:24px;background:var(--surface);border-radius:12px">
        <h3 style="margin-top:0">${p.cta.h}</h3>
        <p style="margin-bottom:16px">${p.cta.p}</p>
        <a href="/apply/" class="btn btn-primary">Get Qualified in Minutes</a>
        <a href="mailto:apply@slacapital.com" class="btn btn-ghost" style="margin-left:8px">Email Your Deal</a>
      </div>
    </div>
  </article>

  <section class="section section-tinted">
    <div class="container" style="max-width:900px">
      <h3 style="text-align:center;margin-bottom:32px">More reading</h3>
      <div class="grid grid-2" style="gap:24px">
${related}
      </div>
    </div>
  </section>

${FOOT}`;
}

function register(p) {
  const done = [];
  // posts.json (the digest's "New this week" + featured rotation)
  const pj = JSON.parse(rd('data/posts.json'));
  if (!pj.posts.some((x) => x.slug === p.slug)) {
    pj.posts.push({ slug: p.slug, title: p.title, description: p.cardDesc, category: p.category, datePublished: p.published });
    wr('data/posts.json', JSON.stringify(pj, null, 2) + '\n'); done.push('posts.json');
  }
  // /blog/ index card, newest first
  let bi = rd('blog/index.html');
  if (!bi.includes(`href="/blog/${p.slug}/"`)) {
    const anchor = '      <div class="grid grid-2" style="gap:24px">\n';
    if (!bi.includes(anchor)) throw new Error('blog index grid not found');
    const card = `
        <a class="card" href="/blog/${p.slug}/" style="text-decoration:none;color:inherit;display:flex;flex-direction:column">
          <div class="chip" style="margin-bottom:16px">${p.category.replace(/&/g, '&amp;')}</div>
          <h3>${esc(p.title)}</h3>
          <p style="color:var(--muted)">${esc(p.cardDesc)}</p>
          <div style="color:var(--primary);font-weight:600;margin-top:auto">Read →</div>
        </a>
`;
    wr('blog/index.html', bi.replace(anchor, anchor + card)); done.push('blog index');
  }
  // llms.txt Guides (end of the list, before State Coverage)
  let ll = rd('llms.txt');
  if (!ll.includes(`/blog/${p.slug}/`)) {
    const a = '\n## State Coverage';
    if (!ll.includes(a)) throw new Error('llms.txt anchor not found');
    wr('llms.txt', ll.replace(a, `- [${p.title}](${SITE}/blog/${p.slug}/):\n  ${p.llms}\n` + a)); done.push('llms.txt');
  }
  // sitemap list
  let sm = rd('scripts/generate-sitemap.mjs');
  if (!sm.includes(`'${p.slug}'`)) {
    const a = '];\n\nconst today';
    if (!sm.includes(a)) throw new Error('sitemap anchor not found');
    wr('scripts/generate-sitemap.mjs', sm.replace(a, `  '${p.slug}',\n` + a)); done.push('sitemap list');
  }
  // OG card list (the file's "];" line is CRLF)
  let og = rd('scripts/render-og-images.js');
  if (!og.includes(`slug: '${p.slug}'`)) {
    const a = og.includes('\n];\r\n') ? '\n];\r\n' : '\n];\n';
    const q = (s) => s.replace(/'/g, "\\'");
    og = og.replace(a, `\n  { slug: '${p.slug}', eyebrow: '${q(p.og.eyebrow.replace(/&(?!amp;)/g, '&amp;'))}', l1: '${q(p.og.l1)}', l2: '${q(p.og.l2)}' },` + a);
    wr('scripts/render-og-images.js', og); done.push('OG list');
  }
  return done;
}

const want = process.argv.slice(2);
const files = fs.readdirSync(path.join(ROOT, 'blog-src')).filter((f) => f.endsWith('.mjs') && (!want.length || want.includes(f.replace(/\.mjs$/, '')))).sort();
for (const f of files) {
  const p = (await import(pathToFileURL(path.join(ROOT, 'blog-src', f)).href)).default;
  fs.mkdirSync(path.join(ROOT, 'blog', p.slug), { recursive: true });
  wr(`blog/${p.slug}/index.html`, render(p));
  const words = p.body.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length + p.lede.split(/\s+/).length;
  console.log('✓', p.slug, '|', words, 'words |', p.metaDesc.length, 'char desc | registered:', register(p).join(', ') || 'already');
}
