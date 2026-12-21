// render-og.js — generate 1200x630 Open Graph images for slacapital.ai pages.
// Run from ~/tools/cardgen so sharp resolves: node ~/sla-og/render-og.js
const sharp = require(process.env.HOME + '/tools/cardgen/node_modules/sharp');
const fs = require('fs');
const OUT = process.env.HOME + '/code/sla-capital-marketing/assets/og/';
fs.mkdirSync(OUT, { recursive: true });

const PAGES = [
  { slug: 'dscr-loans-explained',        eyebrow: 'Investor guide · DSCR',            l1: 'DSCR loans,',              l2: 'explained.' },
  { slug: 'arv-fix-and-flip-explained',  eyebrow: 'Investor guide · Fix &amp; Flip',  l1: 'ARV: what lenders',        l2: 'actually count.' },
  { slug: 'dscr-cash-out-seasoning-v2',  eyebrow: 'Investor guide · DSCR',            l1: 'Cash-out seasoning:',      l2: '3, 6, and 12 months.' },
  { slug: 'dscr-loan-requirements',      eyebrow: 'Investor guide · DSCR',            l1: 'DSCR loan requirements:',  l2: 'the full checklist.' },
  { slug: 'hard-money-vs-dscr-loans',    eyebrow: 'Investor guide · Strategy',        l1: 'Hard money vs. DSCR:',     l2: 'which fits your deal?' },
  { slug: 'how-construction-draws-work', eyebrow: 'Investor guide · Construction',    l1: 'How construction',         l2: 'draws work.' },
  { slug: 'rates',                       eyebrow: 'Always public',                    l1: 'Rates. Posted.',           l2: 'Publicly.' },
  { slug: 'careers',                     eyebrow: 'Now hiring · Loan Officer',        l1: 'Bring the hustle.',        l2: 'We bring the machine.' },
  { slug: 'dscr-loans-for-airbnb',       eyebrow: 'Investor guide · DSCR',            l1: 'DSCR loans for',           l2: 'Airbnb &amp; STRs.' },
  { slug: 'fix-and-flip-loans-for-beginners', eyebrow: 'Investor guide · Fix &amp; Flip', l1: 'Your first flip,',      l2: 'financed.' },
  { slug: 'llc-rental-property-loans',   eyebrow: 'Investor guide · Entity lending',  l1: 'Buying rentals',           l2: 'in an LLC.' },
  { slug: 'brrrr-method-financing', eyebrow: 'Investor guide · Strategy', l1: 'BRRRR financing:', l2: 'the two-loan playbook.' },
  { slug: 'dscr-vs-conventional-mortgage', eyebrow: 'Investor guide · DSCR', l1: 'DSCR vs. conventional:', l2: 'which fits investors?' },
  { slug: 'spec-home-construction-loans', eyebrow: 'Investor guide · Construction', l1: 'Spec home loans,', l2: 'ground-up.' },
  { slug: 'how-to-choose-a-dscr-lender', eyebrow: 'Investor guide · DSCR', l1: 'Choosing a DSCR lender:', l2: '12 questions to ask.' },
  { slug: 'dscr-calculator', eyebrow: 'Investor tool · DSCR', l1: 'Calculate your DSCR', l2: 'in seconds.' },
  { slug: 'faq', eyebrow: 'Straight answers', l1: 'Investor lending,', l2: 'answered.' },
  { slug: 'glossary', eyebrow: 'Plain English', l1: 'The investor lending', l2: 'vocabulary.' },
  { slug: 'rental-property-cash-out-refinance', eyebrow: 'Investor guide · DSCR', l1: 'Pulling equity out', l2: 'of a rental.' },
  { slug: 'portfolio-loans-for-rental-properties', eyebrow: 'Investor guide · DSCR', l1: 'One loan for your', l2: 'whole portfolio.' },
  { slug: 'how-fast-can-a-hard-money-loan-close', eyebrow: 'Investor guide · Fix &amp; Flip', l1: 'The 72-hour close,', l2: 'explained.' },
  { slug: 'no-seasoning-cash-out-refinance', eyebrow: 'Program update · DSCR', l1: 'Cash-out with', l2: 'no seasoning.' },
  { slug: 'refinance-out-of-a-hard-money-loan', eyebrow: 'Investor guide · Strategy', l1: 'Exiting hard money,', l2: 'on your schedule.' },
  { slug: 'build-to-rent-financing', eyebrow: 'Investor guide · Construction', l1: 'Build-to-rent,', l2: 'financed.' },
  { slug: 'how-many-dscr-loans-can-you-have', eyebrow: 'Investor guide · DSCR', l1: 'No cap on', l2: 'DSCR loans.' },
  { slug: 'dscr-prepayment-penalties', eyebrow: 'Investor guide · DSCR', l1: 'Prepay penalties,', l2: 'decoded.' },
  { slug: 'how-much-money-do-you-need-to-flip-a-house', eyebrow: 'Investor guide · Fix &amp; Flip', l1: 'The real cost', l2: 'of a flip.' },
  { slug: 'what-credit-score-do-you-need-for-a-dscr-loan', eyebrow: 'Investor guide · DSCR', l1: 'Your score sets', l2: 'your rate.' },
  { slug: 'dscr-loan-down-payment', eyebrow: 'Investor guide · DSCR', l1: 'The real down', l2: 'payment math.' },
  { slug: 'what-is-a-hard-money-loan', eyebrow: 'Investor guide · Fix &amp; Flip', l1: 'Hard money,', l2: 'explained.' },
  { slug: 'dscr-loans-for-2-4-unit-properties', eyebrow: 'Investor guide · DSCR', l1: 'Four rents,', l2: 'one payment.' },
  { slug: 'ltv-ltc-arv-explained', eyebrow: 'Investor guide · Strategy', l1: 'LTV, LTC, ARV:', l2: 'the lowest wins.' },
  { slug: 'investment-property-insurance-requirements', eyebrow: 'Investor guide · Strategy', l1: 'Insurance that', l2: 'closes on time.' },
  { slug: 'knights-referral', eyebrow: '&#9876; Knights of the Realm · Referral program', l1: 'Refer investors.', l2: 'Get paid when they close.' },
  { slug: 'commercial', eyebrow: 'Now offering · Commercial loans', l1: 'Commercial loans,', l2: 'up to $20M.' },
  { slug: 'brokers', eyebrow: 'Preferred Partners · For mortgage brokers', l1: 'Price it yourself.', l2: 'Close it with us.' },
  { slug: '1031-exchange-financing', eyebrow: 'Investor guide · Strategy', l1: '1031 exchange?', l2: 'Finance it on time.' },
  { slug: 'cap-rate-vs-cash-on-cash-return', eyebrow: 'Investor guide · Strategy', l1: 'Cap rate vs.', l2: 'cash-on-cash.' },
  { slug: 'dscr-loan-closing-costs', eyebrow: 'Investor guide · DSCR', l1: 'DSCR closing costs,', l2: 'line by line.' },
  { slug: 'dscr-loan-vacant-property', eyebrow: 'Investor guide · DSCR', l1: 'Vacant rental?', l2: 'Still qualifies.' },
  { slug: 'ground-up-construction-loan-requirements', eyebrow: 'Investor guide · New Construction', l1: 'Build-ready:', l2: 'the lender checklist.' },
  { slug: 'how-to-write-a-rehab-scope-of-work', eyebrow: 'Investor guide · Fix &amp; Flip', l1: 'A scope of work', l2: 'that gets funded.' },
  { slug: 'interest-only-dscr-loans', eyebrow: 'Investor guide · DSCR', l1: 'Interest-only:', l2: 'cash flow now.' },
  { slug: 'investment-property-loans-without-tax-returns', eyebrow: 'Investor guide · DSCR', l1: 'No tax returns.', l2: 'Rent qualifies.' },
];

// Commercial property-type pages (/commercial/<slug>/) -- one card each, from data/commercial-types.json.
const ESC = (s) => String(s).replace(/&/g, '&amp;');
JSON.parse(fs.readFileSync(process.env.HOME + '/code/sla-capital-marketing/data/commercial-types.json', 'utf8')).types.forEach(function (t) {
  PAGES.push({ slug: 'commercial-' + t.slug, eyebrow: 'Commercial loans · ' + ESC(t.name), l1: ESC(t.name) + ' loans,', l2: 'bridge to DSCR.' });
});

function svg(p) {
  return `<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
<rect width="1200" height="630" fill="#281D28"/>
<rect x="72" y="64" width="8" height="88" fill="#DA7238"/>
<rect x="88" y="64" width="8" height="88" fill="#DA7238"/>
<text x="116" y="112" font-family="DejaVu Sans, sans-serif" font-size="40" font-weight="bold" fill="#FFFFFF">SLA <tspan fill="#DA7238">Capital</tspan></text>
<text x="116" y="144" font-family="DejaVu Sans, sans-serif" font-size="20" fill="#B8AFB8">Private lending for real estate investors</text>
<text x="72" y="300" font-family="DejaVu Sans, sans-serif" font-size="28" font-weight="bold" letter-spacing="3" fill="#FFBC7D">${p.eyebrow}</text>
<text x="72" y="390" font-family="DejaVu Serif, Georgia, serif" font-size="72" font-weight="bold" fill="#FFFFFF">${p.l1}</text>
<text x="72" y="472" font-family="DejaVu Serif, Georgia, serif" font-size="72" font-weight="bold" fill="#FFFFFF">${p.l2}</text>
<text x="72" y="570" font-family="DejaVu Sans, sans-serif" font-size="24" fill="#8F858F">slacapital.ai &#183; NMLS #2863552</text>
</svg>`;
}

(async () => {
  for (const p of PAGES) {
    const png = OUT + p.slug + '.png';
    await sharp(Buffer.from(svg(p))).resize(1200, 630).png({ compressionLevel: 9 }).toFile(png);
    console.log(p.slug + '.png', Math.round(fs.statSync(png).size / 1024) + 'KB');
  }
})();
