// Number validator: every figure in a text must match the engine or the seller's own words.
import { alternatives, combinations, totals, round2, validity, parseISODate } from './quote.js';

export function parseNumber(token) {
  let t = String(token).replace(/[.,]$/, '');
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');            // 1,234.56
  else if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); // 1.234,56
  else if (/^\d+,\d{1,2}$/.test(t)) t = t.replace(',', '.');                    // 12,5
  const n = Number(t);
  return Number.isFinite(n) ? round2(n) : NaN;
}

const NUMBER = /\d[\d.,]*\d|\d/g;

// Each number in a text with what it stands for: money ("$28", "50 dollars"), percent ("8%") or a plain number.
function numbersIn(text) {
  const src = String(text ?? '');
  const out = [];
  for (const m of src.matchAll(NUMBER)) {
    const before = src.slice(Math.max(0, m.index - 4), m.index);
    const after = src.slice(m.index + m[0].length, m.index + m[0].length + 9);
    const kind = /\$\s*$|USD\s*$/i.test(before) || /^\s*(USD|dollars?)/i.test(after) ? 'money'
      : /^\s*(%|percent)/i.test(after) ? 'percent' : 'number';
    // In a percentage "8.875" is a decimal, never 8,875 written the European way.
    const n = kind === 'percent' ? round2(Number(m[0].replace(/[.,]$/, '').replace(',', '.'))) : parseNumber(m[0]);
    if (!Number.isFinite(n)) continue;
    out.push({ n, text: m[0], kind });
  }
  return out;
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

  // Every combination the client can choose, so a total from price-for-selection is always recognised.
  const all = [...combinations(quote), ...alternatives(quote).map(a => a.selection)].map(sel => totals(quote, sel));
  const def = totals(quote);
  for (const t of all) {
    for (const l of t.lines) { addMoney(l.unitPrice); addMoney(l.total); addPlain(l.quantity); }
    [t.subtotal, t.discount, t.base, t.tax, t.total, t.deposit, t.remaining, t.installments.amount, t.installments.last].forEach(addMoney);
    addPlain(t.installments.count);
    // Difference between an alternative and the default is a figure buyers ask for.
    addMoney(round2(Math.abs(t.total - def.total)));
    addMoney(round2(Math.abs(t.base - def.base)));
  }
  const tr = quote.terms;
  // toFixed first: 0.08875 * 100 is 8.874999... in floating point, but the page says 8.875%.
  const addPercent = rate => percents.add(round2(Number((rate * 100).toFixed(4))));
  if (tr.taxRate != null) addPercent(tr.taxRate);
  if (tr.depositRate != null) { addPercent(tr.depositRate); addPercent(1 - tr.depositRate); }
  addPlain(tr.validityDays);
  addPlain(tr.installments);
  addPlain(quote.event.guests);
  for (const d of [quote.event.date, tr.issueDate, validity(quote)?.validUntilISO]) {
    const date = parseISODate(d);
    if (date) { addPlain(date.getUTCDate()); addPlain(date.getUTCMonth() + 1); addPlain(date.getUTCFullYear()); }
  }
  for (const { n } of numbersIn(quote.id)) addPlain(n);   // the quote reference itself, e.g. Q-1001
  for (const text of sellerTexts(quote)) {
    // "400 edited photos" does not make "$400" an approved amount: a number keeps its meaning.
    for (const { n, kind } of numbersIn(text)) {
      addPlain(n);
      if (kind === 'money') money.add(n);
      if (kind === 'percent') percents.add(n);
    }
  }
  for (const p of percents) plain.add(p);
  return { money, plain, percents };
}

// Returns { valid, unknown: [{ text, kind }] }.
export function checkNumbers(text, quote) {
  const sets = approvedSets(quote);
  const unknown = [];
  const src = String(text ?? '');
  for (const { n, text: token, kind } of numbersIn(src)) {
    if (kind === 'money') {
      if (!sets.money.has(n)) unknown.push({ text: token, kind });
    } else if (kind === 'percent') {
      if (!sets.percents.has(n)) unknown.push({ text: token, kind });
    } else {
      if (Number.isInteger(n) && n >= 0 && n <= 12) continue;      // ordinals, small counts
      if (Number.isInteger(n) && n >= 2020 && n <= 2099) continue;  // years (dates are audited separately)
      if (!sets.plain.has(n)) unknown.push({ text: token, kind });
    }
  }
  const placeholders = /\{\{|\bTBD\b|\[price\]|\bX{3,}\b/i.test(src);
  return { valid: unknown.length === 0 && !placeholders, unknown, placeholders };
}
