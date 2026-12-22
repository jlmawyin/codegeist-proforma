// Deterministic quote engine. Every figure a buyer or seller sees comes from here.
// The AI never computes or invents amounts: it only asks, explains and calls actions.
// Reference logic: Jorge's "proforma inteligente" template (quote.mjs), adapted to line items.

export const round2 = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const PRICING = {
  flat: { label: 'flat fee', unit: 'service' },
  'per-guest': { label: 'per guest', unit: 'guest' },
  'per-hour': { label: 'per hour', unit: 'hour' },
  'per-unit': { label: 'per unit', unit: 'unit' }
};

export function slug(text) {
  return String(text || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'item';
}

export function emptyQuote({ id, business, clientName, eventType, eventDate, guests, currency = 'USD', sellerAccountId } = {}) {
  return {
    id,
    status: 'draft',
    sellerAccountId: sellerAccountId || null,
    business: { name: business || null },
    client: { name: clientName || null },
    event: { type: eventType || null, date: eventDate || null, guests: guests ?? null },
    currency,
    items: [],
    optionGroups: [],
    optionsDecided: false,
    discount: 0,
    terms: {
      issueDate: null,
      validityDays: null,
      depositRate: null,
      installments: null,
      paymentSchedule: null,
      taxName: null,
      taxRate: null,
      changePolicy: null,
      cancellationPolicy: null
    },
    faqs: [],
    internal: { notes: [], names: [] },
    history: []
  };
}

export function itemById(quote, id) {
  return quote.items.find(i => i.id === id);
}

export function findItem(quote, nameOrId) {
  const key = slug(nameOrId);
  return quote.items.find(i => i.id === key || slug(i.name) === key);
}

// Quantity the engine uses: per-guest items follow the guest count unless the seller set one.
// A flat fee is charged once: "flat $1,200, 8 hours of coverage" must never become 8 x $1,200.
export function effectiveQuantity(quote, item) {
  if (item.pricing === 'flat') return 1;
  if (item.quantity != null) return Number(item.quantity);
  if (item.pricing === 'per-guest' && quote.event.guests != null) return Number(quote.event.guests);
  return null;
}

export function lineTotal(quote, item) {
  const qty = effectiveQuantity(quote, item);
  if (item.unitPrice == null || qty == null) return null;
  return round2(Number(item.unitPrice) * qty);
}

// Which items are in the quote for a given selection of client options.
// selection: { [groupId]: [itemId, ...] }. Missing groups use their defaults.
export function selectedItemIds(quote, selection = {}) {
  const grouped = new Set(quote.optionGroups.flatMap(g => g.itemIds));
  const ids = quote.items.filter(i => !grouped.has(i.id)).map(i => i.id);
  for (const g of quote.optionGroups) {
    let picked = selection[g.id] ?? g.defaults ?? [];
    picked = picked.filter(id => g.itemIds.includes(id));
    if (g.mode === 'one') picked = picked.slice(0, 1);
    ids.push(...picked);
  }
  return ids;
}

export function totals(quote, selection = {}) {
  const ids = selectedItemIds(quote, selection);
  const lines = ids.map(id => {
    const item = itemById(quote, id);
    return {
      id: item.id,
      name: item.name,
      pricing: item.pricing,
      unitPrice: item.unitPrice == null ? null : round2(item.unitPrice),
      quantity: effectiveQuantity(quote, item),
      total: lineTotal(quote, item)
    };
  });
  const complete = lines.every(l => l.total != null);
  const t = quote.terms;
  const subtotal = round2(lines.reduce((sum, l) => sum + (l.total || 0), 0));
  const discount = round2(quote.discount || 0);
  const base = round2(subtotal - discount);
  const taxRate = t.taxRate ?? 0;
  const tax = round2(base * taxRate);
  const total = round2(base + tax);
  const depositRate = t.depositRate ?? 0;
  const deposit = round2(total * depositRate);
  const remaining = round2(total - deposit);
  const count = remaining > 0 && t.installments ? Number(t.installments) : 0;
  const installment = count ? round2(remaining / count) : 0;
  const lastInstallment = count ? round2(remaining - installment * (count - 1)) : 0;
  return {
    complete,
    currency: quote.currency,
    lines,
    subtotal,
    discount,
    base,
    taxName: t.taxName,
    taxRate,
    tax,
    total,
    depositRate,
    deposit,
    remaining,
    installments: { count, amount: installment, last: lastInstallment }
  };
}

// Every client-selectable alternative, priced by the engine (used to compare options).
export function alternatives(quote) {
  const out = [{ label: 'Default selection', selection: {}, totals: totals(quote) }];
  for (const g of quote.optionGroups) {
    for (const id of g.itemIds) {
      const isDefault = (g.defaults || []).includes(id);
      if (g.mode === 'one' && isDefault) continue;
      const base = (g.defaults || []).filter(x => g.mode !== 'one' && x !== id);
      const picked = g.mode === 'one' ? [id] : isDefault ? base : [...base, id];
      const item = itemById(quote, id);
      const label = g.mode === 'one'
        ? `${g.name}: ${item.name}`
        : `${g.name}: ${isDefault ? 'without' : 'with'} ${item.name}`;
      out.push({ label, selection: { [g.id]: picked }, totals: totals(quote, { [g.id]: picked }) });
    }
  }
  return out;
}

// Every combination of client choices, up to a limit (the default selection always comes first).
export function combinations(quote, limit = 512) {
  let out = [{}];
  for (const g of quote.optionGroups) {
    const defaults = (g.defaults || []).filter(id => g.itemIds.includes(id));
    let picks;
    if (g.mode === 'one') {
      picks = [defaults, ...g.itemIds.filter(id => !defaults.includes(id)).map(id => [id])];
    } else {
      picks = [[]];
      for (const id of g.itemIds) {
        if (picks.length * 2 >= limit) break;
        picks = picks.concat(picks.map(p => [...p, id]));
      }
      picks = [defaults, ...picks];
    }
    if (out.length * picks.length > limit) break;   // remaining groups keep their defaults
    out = out.flatMap(sel => picks.map(p => ({ ...sel, [g.id]: p })));
  }
  return out;
}

export function parseISODate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1 ? d : null;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function longDate(date) {
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

export function validity(quote) {
  const issue = parseISODate(quote.terms.issueDate);
  if (!issue || quote.terms.validityDays == null) return null;
  const until = new Date(issue.getTime() + Number(quote.terms.validityDays) * 86400000);
  return {
    issueDate: longDate(issue),
    issueDateISO: quote.terms.issueDate,
    validUntil: longDate(until),
    validUntilISO: until.toISOString().slice(0, 10),
    days: Number(quote.terms.validityDays)
  };
}

export function formatAmount(n) {
  const value = round2(n);
  const fixed = Number.isInteger(value) ? 0 : 2;
  const [int, dec] = Math.abs(value).toFixed(fixed).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (value < 0 ? '-' : '') + grouped + (dec ? '.' + dec : '');
}

export function formatMoney(quote, n) {
  const sym = quote.currency === 'USD' ? '$' : `${quote.currency} `;
  return round2(n) < 0 ? `-${sym}${formatAmount(-n)}` : `${sym}${formatAmount(n)}`;
}

// Up to 4 decimals so a rate such as 8.875% is shown exactly as it is applied.
export const percent = rate => `${Number((Number(rate) * 100).toFixed(4))}%`;
