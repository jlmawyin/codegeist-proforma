// Pre-send audit: stale dates, repeated conditions and leaked internal names.
import { combinations, formatMoney, parseISODate, totals, validity } from './quote.js';
import { sellerTexts } from './validate.js';

const MONTH_NAMES = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9%$ ]+/g, ' ').replace(/\s+/g, ' ').trim();

// Dates written inside free text: 2026-10-14, October 14, 2026, 14 October 2026.
export function datesIn(text) {
  const out = [];
  const s = String(text || '');
  for (const m of s.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) {
    const d = parseISODate(m[0]);
    if (d) out.push({ text: m[0], date: d });
  }
  const months = MONTH_NAMES.join('|');
  for (const m of s.matchAll(new RegExp(`\\b(${months})\\s+(\\d{1,2}),?\\s+(\\d{4})\\b`, 'gi'))) {
    const d = new Date(Date.UTC(+m[3], MONTH_NAMES.indexOf(m[1].toLowerCase()), +m[2]));
    out.push({ text: m[0], date: d });
  }
  for (const m of s.matchAll(new RegExp(`\\b(\\d{1,2})\\s+(${months}),?\\s+(\\d{4})\\b`, 'gi'))) {
    const d = new Date(Date.UTC(+m[3], MONTH_NAMES.indexOf(m[2].toLowerCase()), +m[1]));
    out.push({ text: m[0], date: d });
  }
  return out;
}

export function staleDates(quote, todayISO) {
  const today = parseISODate(todayISO);
  const issues = [];
  const issue = parseISODate(quote.terms.issueDate);
  if (!issue) issues.push({ check: 'stale-date', detail: 'Issue date is missing.' });
  else if (quote.terms.issueDate !== todayISO) {
    issues.push({ check: 'stale-date', detail: `Issue date is ${quote.terms.issueDate} but the proposal is being sent on ${todayISO}. Re-issue it with today's date.` });
  }
  const v = validity(quote);
  if (v && v.validUntilISO < todayISO) issues.push({ check: 'stale-date', detail: `Proposal expired on ${v.validUntilISO}.` });
  const event = parseISODate(quote.event.date);
  if (event && event < today) issues.push({ check: 'stale-date', detail: `Event date ${quote.event.date} is in the past.` });
  if (event && v && v.validUntilISO > quote.event.date) {
    issues.push({ check: 'stale-date', detail: `Proposal stays valid until ${v.validUntilISO}, after the event (${quote.event.date}).` });
  }
  for (const text of sellerTexts(quote)) {
    for (const d of datesIn(text)) {
      if (d.date < today) issues.push({ check: 'stale-date', detail: `Text mentions a past date: "${d.text}".` });
    }
  }
  return issues;
}

const words = s => new Set(norm(s).split(' ').filter(w => w.length > 2));
function similarity(a, b) {
  const A = words(a), B = words(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

// Conditions stated twice (exactly or almost) confuse buyers and drift apart over time.
export function repeatedConditions(quote, threshold = 0.8) {
  const t = quote.terms;
  const entries = [
    ['change policy', t.changePolicy],
    ['cancellation policy', t.cancellationPolicy],
    ['payment schedule', t.paymentSchedule],
    ...quote.faqs.map(f => [`FAQ "${f.question}"`, f.answer]),
    ...quote.items.flatMap(i => (i.includes || []).map(x => [`${i.name} includes`, x]))
  ].filter(([, text]) => text && norm(text).split(' ').length >= 4);
  const issues = [];
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const s = similarity(entries[i][1], entries[j][1]);
      if (s >= threshold) {
        issues.push({ check: 'repeated-condition', detail: `"${entries[i][0]}" and "${entries[j][0]}" say the same thing. Keep it in one place.` });
      }
    }
  }
  // Same FAQ question twice
  const seen = new Map();
  for (const f of quote.faqs) {
    const k = norm(f.question);
    if (seen.has(k)) issues.push({ check: 'repeated-condition', detail: `FAQ "${f.question}" appears twice.` });
    seen.set(k, true);
  }
  return issues;
}

const INTERNAL_WORDS = /\b(margin|markup|mark-up|cost price|our cost|internal|confidential|do not share|todo|tbd|supplier price|commission)\b/i;

// Internal names (suppliers, staff, codes) the seller marked as private must never reach the buyer.
export function internalLeaks(quote, clientTexts = sellerTexts(quote)) {
  const names = [
    ...(quote.internal?.names || []),
    ...quote.items.map(i => i.supplier).filter(Boolean)
  ].filter(n => String(n).trim().length >= 3);
  const issues = [];
  for (const text of clientTexts) {
    const n = norm(text);
    for (const name of names) {
      if (` ${n} `.includes(` ${norm(name)} `)) issues.push({ check: 'internal-name', detail: `Internal name "${name}" appears in client-facing text: "${String(text).slice(0, 80)}".` });
    }
    const m = INTERNAL_WORDS.exec(text);
    if (m) issues.push({ check: 'internal-name', detail: `Internal wording "${m[0]}" in client-facing text: "${String(text).slice(0, 80)}".` });
  }
  return issues;
}

// No combination the client can choose may end up free or negative because of the discount.
export function excessiveDiscount(quote) {
  if (!quote.discount) return [];
  const lowest = Math.min(...combinations(quote).map(sel => totals(quote, sel).subtotal));
  return quote.discount < lowest ? [] : [{ check: 'discount', detail: `The discount (${formatMoney(quote, quote.discount)}) is not smaller than the lowest subtotal the client can choose (${formatMoney(quote, lowest)}).` }];
}

export function audit(quote, todayISO, extraClientTexts = []) {
  const issues = [
    ...excessiveDiscount(quote),
    ...staleDates(quote, todayISO),
    ...repeatedConditions(quote),
    ...internalLeaks(quote, [...sellerTexts(quote), ...extraClientTexts])
  ];
  const unique = [...new Map(issues.map(i => [i.detail, i])).values()];
  return { passed: unique.length === 0, issues: unique };
}

