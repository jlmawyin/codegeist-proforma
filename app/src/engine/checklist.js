// The app decides what is missing; the agent only asks.
// This is the deterministic list of data every quote must have before it can be published.
import { effectiveQuantity, PRICING } from './quote.js';

export const MIN_FAQS = 3;
export const BATCH = 3;

const blank = v => v == null || (typeof v === 'string' && v.trim() === '');

// Each entry: { key, group, question, hint } — `question` is what the agent asks the seller.
export function missingFields(quote) {
  const out = [];
  const add = (key, group, question, hint) => out.push({ key, group, question, hint });

  // 1. Event basics
  if (blank(quote.client.name)) add('client.name', 'event', 'Who is the client (name as it should appear on the proposal)?');
  if (blank(quote.event.type)) add('event.type', 'event', 'What kind of event or project is this?');
  if (blank(quote.event.date)) add('event.date', 'event', 'What is the event date (YYYY-MM-DD)?');
  if (quote.event.guests == null) add('event.guests', 'event', 'How many guests are expected?');

  // 2. Line items: at least one, each priced by the seller with quantity, inclusions and exclusions
  if (quote.items.length === 0) add('items', 'items', 'Which services or products go into this proposal?');
  for (const item of quote.items) {
    const k = `items.${item.id}`;
    if (!item.pricing || !PRICING[item.pricing]) {
      add(`${k}.pricing`, 'items', `How is "${item.name}" charged: flat fee, per guest, per hour or per unit?`);
    }
    if (item.unitPrice == null) {
      add(`${k}.unitPrice`, 'items', `What price do you charge for "${item.name}"${item.pricing && PRICING[item.pricing] ? ` (${PRICING[item.pricing].label})` : ''}?`,
        'Only the seller sets prices. You may offer a price from a previously approved proposal and ask the seller to confirm it.');
    }
    if (item.pricing && item.pricing !== 'flat' && effectiveQuantity(quote, item) == null) {
      add(`${k}.quantity`, 'items', `How many ${PRICING[item.pricing]?.unit || 'units'}s of "${item.name}"?`);
    }
    if (item.includes == null) add(`${k}.includes`, 'items', `What exactly does "${item.name}" include?`);
    if (item.excludes == null) add(`${k}.excludes`, 'items', `What is NOT included in "${item.name}"? (Say "nothing" if there are no exclusions.)`);
  }

  // 3. Client choices
  if (!quote.optionsDecided) {
    add('options', 'options', 'Can the client choose between alternatives or add optional extras? Which ones?',
      'Example: band OR DJ, or an optional photo booth. Say "no options" if the package is fixed.');
  }

  // 4. Terms and conditions
  const t = quote.terms;
  if (t.depositRate == null) add('terms.depositRate', 'terms', 'What deposit do you require to book (percentage of the total)?');
  if (t.installments == null && blank(t.paymentSchedule)) add('terms.payments', 'terms', 'How is the balance paid (number of installments and when)?');
  if (t.validityDays == null) add('terms.validityDays', 'terms', 'How many days is this proposal valid?');
  if (t.taxRate == null) add('terms.tax', 'terms', 'Which tax applies and at what rate? (Say 0 if prices include all taxes.)');
  if (blank(t.changePolicy)) add('terms.changePolicy', 'terms', 'What is your policy for changes (guest count, menu, date)?');
  if (blank(t.cancellationPolicy)) add('terms.cancellationPolicy', 'terms', 'What is your cancellation and refund policy?');

  // 5. Buyer FAQs (questions buyers usually ask, answered by the seller)
  const answered = quote.faqs.filter(f => !blank(f.question) && !blank(f.answer));
  if (answered.length < MIN_FAQS) {
    add('faqs', 'faqs', `What do buyers usually ask before booking? Give me ${MIN_FAQS - answered.length} more question(s) with your answer.`,
      'Typical: dietary restrictions, setup time, overtime, rain plan, travel fees.');
  }
  return out;
}

export function nextQuestions(quote, n = BATCH) {
  const missing = missingFields(quote);
  return { remaining: missing.length, complete: missing.length === 0, next: missing.slice(0, n) };
}

// Human-readable progress for the agent and the page.
export function progress(quote) {
  const { remaining, complete, next } = nextQuestions(quote);
  return complete
    ? 'All required data is complete. The quote can be checked and published for seller approval.'
    : `${remaining} required item(s) still missing. Ask the seller these next (max ${BATCH} at a time): ` +
      next.map((q, i) => `${i + 1}) ${q.question}`).join(' ');
}
