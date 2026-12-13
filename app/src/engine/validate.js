// Number validator: every figure in a text must match the engine or the seller's own words.
import { alternatives, round2, validity, parseISODate } from './quote.js';

export function parseNumber(token) {
  let t = String(token).replace(/[.,]$/, '');
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');            // 1,234.56
  else if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); // 1.234,56
  else if (/^\d+,\d{1,2}$/.test(t)) t = t.replace(',', '.');                    // 12,5
  const n = Number(t);
  return Number.isFinite(n) ? round2(n) : NaN;
}

const NUMBER = /\d[\d.,]*\d|\d/g;

function numbersIn(text) {
  return [...String(text ?? '').matchAll(NUMBER)].map(m => parseNumber(m[0])).filter(Number.isFinite);
}

// Texts written (and later approved) by the seller: numbers inside them are the seller's, not the AI's.
export function sellerTexts(quote) {
  const t = quote.terms;
  const out = [t.paymentSchedule, t.changePolicy, t.cancellationPolicy, t.taxName];
  for (const i of quote.items) out.push(i.name, ...(i.includes || []), ...(i.excludes || []));
  for (const g of quote.optionGroups) out.push(g.name, g.description);
  for (const f of quote.faqs) out.push(f.question, f.answer);
  out.push(quote.client.name, quote.event.type, quote.business?.name);
  return out.filter(Boolean);
}

export function approvedSets(quote) {
  const money = new Set();
  const plain = new Set();
  const percents = new Set();
  const addMoney = n => { if (Number.isFinite(n)) { money.add(round2(n)); money.add(round2(Math.abs(n))); plain.add(round2(Math.abs(n))); } };
  const addPlain = n => { if (Number.isFinite(n)) plain.add(round2(n)); };

  const alts = alternatives(quote);
  const def = alts[0].totals;
  for (const alt of alts) {
    const t = alt.totals;
    for (const l of t.lines) { addMoney(l.unitPrice); addMoney(l.total); addPlain(l.quantity); }
    [t.subtotal, t.discount, t.base, t.tax, t.total, t.deposit, t.remaining, t.installments.amount, t.installments.last].forEach(addMoney);
    addPlain(t.installments.count);
    // Difference between an alternative and the default is a figure buyers ask for.
    addMoney(round2(Math.abs(t.total - def.total)));
    addMoney(round2(Math.abs(t.base - def.base)));
  }
  const tr = quote.terms;
  if (tr.taxRate != null) percents.add(round2(tr.taxRate * 100));
  if (tr.depositRate != null) { percents.add(round2(tr.depositRate * 100)); percents.add(round2((1 - tr.depositRate) * 100)); }
  addPlain(tr.validityDays);
  addPlain(tr.installments);
  addPlain(quote.event.guests);
  for (const d of [quote.event.date, tr.issueDate, validity(quote)?.validUntilISO]) {
    const date = parseISODate(d);
    if (date) { addPlain(date.getUTCDate()); addPlain(date.getUTCMonth() + 1); addPlain(date.getUTCFullYear()); }
  }
  for (const n of numbersIn(quote.id)) addPlain(n);   // the quote reference itself, e.g. Q-1001
  for (const text of sellerTexts(quote)) {
    for (const n of numbersIn(text)) { addPlain(n); money.add(n); percents.add(n); }
  }
  for (const p of percents) plain.add(p);
  return { money, plain, percents };
}

// Returns { valid, unknown: [{ text, kind }] }.
export function checkNumbers(text, quote) {
  const sets = approvedSets(quote);
  const unknown = [];
  const src = String(text ?? '');
  for (const m of src.matchAll(NUMBER)) {
    const n = parseNumber(m[0]);
    if (!Number.isFinite(n)) continue;
    const before = src.slice(Math.max(0, m.index - 4), m.index);
    const after = src.slice(m.index + m[0].length, m.index + m[0].length + 5);
    const isMoney = /\$\s*$|USD\s*$/i.test(before) || /^\s*(USD|dollars?)/i.test(after);
    const isPercent = /^\s*(%|percent)/i.test(after);
    if (isMoney) {
      if (!sets.money.has(n)) unknown.push({ text: m[0], kind: 'money' });
    } else if (isPercent) {
      if (!sets.percents.has(n)) unknown.push({ text: m[0], kind: 'percent' });
    } else {
      if (Number.isInteger(n) && n >= 0 && n <= 12) continue;      // ordinals, small counts
      if (Number.isInteger(n) && n >= 2020 && n <= 2099) continue;  // years (dates are audited separately)
      if (!sets.plain.has(n)) unknown.push({ text: m[0], kind: 'number' });
    }
  }
  const placeholders = /\{\{|\bTBD\b|\[price\]|X{2,}/i.test(src);
  return { valid: unknown.length === 0 && !placeholders, unknown, placeholders };
}
