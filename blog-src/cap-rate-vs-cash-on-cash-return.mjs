export default {
  slug: 'cap-rate-vs-cash-on-cash-return',
  title: 'Cap Rate vs. Cash-on-Cash Return: Which Number Should Decide Your Deal?',
  crumb: 'Cap Rate vs. Cash-on-Cash',
  category: 'Strategy',
  readMin: 8,
  published: '2026-12-21',
  metaDesc: 'Cap rate measures the property; cash-on-cash measures your money after the loan. Both formulas, one worked rental, and how financing changes the answer.',
  ogDesc: 'One measures the property, one measures your money. Both formulas, one worked rental, and where leverage helps or hurts.',
  cardDesc: 'One number measures the property, the other measures your money after the loan. Both formulas and one worked rental, start to finish.',
  llms: 'cap rate vs cash-on-cash return: formulas, one worked rental example, the loan constant and when leverage helps or hurts returns.',
  og: { eyebrow: 'Investor guide · Strategy', l1: 'Cap rate vs.', l2: 'cash-on-cash.' },
  lede: `Cap rate and cash-on-cash return are the two numbers investors quote most, and they get mixed up constantly. They answer different questions. <strong>Cap rate</strong> tells you what the property earns, no matter how you pay for it. <strong>Cash-on-cash</strong> tells you what <em>your money</em> earns once the loan is in the picture. Here are both formulas, one rental worked from top to bottom, and the simple test that tells you whether financing is helping your return or hurting it.`,
  body: `
      <h2>Cap rate: the property's return</h2>
      <p><strong>Cap rate = net operating income ÷ property value (or price).</strong></p>
      <p>Net operating income (NOI) is a year of rent minus vacancy and operating expenses: taxes, insurance, repairs, capital reserves and management. It leaves out the mortgage on purpose. That makes cap rate a clean way to compare properties to each other and to the market, because two buyers with different loans are still looking at the same building.</p>

      <h2>Cash-on-cash: your money's return</h2>
      <p><strong>Cash-on-cash = annual pre-tax cash flow ÷ total cash you invested.</strong></p>
      <p>Cash flow is NOI minus the year's loan payments. Cash invested is the down payment plus closing costs plus any up-front repairs. This is the number that tells you whether this property is a better home for your capital than the next one, or than leaving the money in the bank.</p>

      <h2>One rental, worked end to end</h2>
      <p>A single-family rental at a <strong>$250,000</strong> purchase price, renting for <strong>$2,500 a month</strong>:</p>
      <ul>
        <li>Gross rent: $30,000 a year</li>
        <li>Less vacancy at 5%: $1,500</li>
        <li>Less taxes $3,000, insurance $1,600, repairs and capital reserve at 8% $2,400, management at 8% $2,400</li>
        <li><strong>NOI: $19,100</strong></li>
        <li><strong>Cap rate: $19,100 ÷ $250,000 = 7.64%</strong></li>
      </ul>
      <p>Now finance it with a 75% loan-to-value <a href="/rental/">DSCR loan</a>: $187,500 at an illustrative 7.25%, 30-year fixed. Principal and interest are about $1,279 a month, or <strong>$15,349 a year</strong>.</p>
      <ul>
        <li>Cash flow: $19,100 − $15,349 = <strong>$3,751 a year</strong></li>
        <li>Cash invested: $62,500 down + about $7,500 closing costs = <strong>$70,000</strong></li>
        <li><strong>Cash-on-cash: $3,751 ÷ $70,000 = 5.4%</strong></li>
      </ul>
      <p>For the lender, the same deal works out to a DSCR of about <strong>1.50</strong>: $2,500 rent against roughly $1,662 of principal, interest, taxes and insurance. It qualifies easily (<a href="/blog/dscr-calculator/">run your own</a>).</p>

      <h2>Why the financed return came out lower, and why that's not the end of the story</h2>
      <p>Bought all-cash, this property returns about 7.5% on the money (NOI over price plus closing costs). Financed, it returns 5.4%. That's <strong>negative leverage</strong>, and there is a one-line test for it. Divide the annual loan payment by the loan amount to get the <strong>loan constant</strong>: $15,349 ÷ $187,500 = 8.2%. When the loan constant is higher than the cap rate, every borrowed dollar costs more than it earns, and cash-on-cash falls below the cap rate. When the cap rate is higher than the loan constant, borrowing pushes cash-on-cash <em>above</em> it.</p>
      <p>Negative leverage doesn't make the deal bad. The financed investor still collects the property's appreciation and loan paydown on a $250,000 asset with $70,000 of capital, and the other $180,000 that an all-cash buyer would have tied up can fund two or three more. Total return, counting appreciation, paydown and tax benefits, is where leverage usually wins. Cash-on-cash only measures the cash flow slice.</p>

      <h2>Which number should decide the deal?</h2>
      <ul>
        <li><strong>Use cap rate to choose the property.</strong> Is this building priced well against its market and its own income? A low cap rate means you are paying up for location, condition or growth.</li>
        <li><strong>Use cash-on-cash to choose the structure.</strong> Is 75% leverage, 80%, or <a href="/blog/interest-only-dscr-loans/">interest-only</a> the right fit for your goals? Run cash-on-cash for each option.</li>
        <li><strong>Use DSCR to check the loan.</strong> The lender's question is whether the rent covers the payment with room to spare.</li>
      </ul>

      <h2>Common mistakes</h2>
      <ul>
        <li><strong>Using the seller's NOI.</strong> Rebuild it with your own taxes (often reassessed after a sale), real insurance quotes, and a management fee even if you self-manage.</li>
        <li><strong>Skipping capital reserves.</strong> Roofs and HVAC systems are expenses that just haven't arrived yet.</li>
        <li><strong>Leaving closing costs out of cash invested.</strong> It inflates cash-on-cash every time (<a href="/blog/dscr-loan-closing-costs/">what closing really costs</a>).</li>
      </ul>
      <p>The numbers above are illustrative, not a quote. Current DSCR pricing is on our <a href="/rates/">rates page</a>.</p>
`,
  faq: [
    { q: 'What is the difference between cap rate and cash-on-cash return?', a: 'Cap rate is net operating income divided by the property\'s price, and it ignores financing. Cash-on-cash return is the annual cash flow after loan payments divided by the cash you actually invested, so it measures how your money performs with the loan in place.' },
    { q: 'What is a good cash-on-cash return for a rental property?', a: 'It depends on the market, the interest rate and your goals. Many investors look for cash-on-cash returns somewhere in the mid single digits or higher on long-term rentals, and they weigh it alongside appreciation, loan paydown and tax benefits rather than on its own.' },
    { q: 'Why is my cash-on-cash return lower than the cap rate?', a: 'That is negative leverage. If the loan constant (annual debt service divided by the loan amount) is higher than the cap rate, borrowed money costs more than the property earns on it, which pulls cash-on-cash below the cap rate.' },
    { q: 'Do lenders use cap rate or cash-on-cash?', a: 'On residential rental loans, lenders mostly use the debt service coverage ratio (DSCR): rent divided by the monthly principal, interest, taxes, insurance and HOA. Cap rate and cash-on-cash are investor tools for choosing the property and the loan structure.' },
  ],
  related: [
    { href: '/blog/dscr-calculator/', chip: 'DSCR', title: 'DSCR Calculator', desc: 'The lender\'s ratio, worked line by line, so you can test any rental.' },
    { href: '/blog/brrrr-method-financing/', chip: 'Strategy', title: 'BRRRR Method Financing', desc: 'How to recycle the same capital into the next rental.' },
  ],
  cta: { h: 'Want the real numbers on your rental?', p: 'Send the address, price and rent. We will quote the loan so you can run cash-on-cash on real terms, not estimates.' },
};
