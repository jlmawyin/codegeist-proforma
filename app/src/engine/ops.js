// Pure operations that apply what the seller said to a quote. Inputs arrive as strings/numbers
// extracted by Rovo, so everything is parsed and checked here before it touches the quote.
import { slug, findItem, PRICING, round2, parseISODate } from './quote.js';

export class InputError extends Error {
  constructor(message) { super(message); this.name = 'InputError'; }
}

export function parseMoney(value, field = 'price') {
  if (value == null || value === '') return null;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) throw new InputError(`${field} must be a positive number.`);
    return round2(value);
  }
  const s = String(value).replace(/usd|us\$|\$|dollars?/gi, '').trim();
  const m = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  const n = Number(m);
  if (!Number.isFinite(n) || n < 0) throw new InputError(`${field} "${value}" is not a valid amount. Ask the seller for the exact number.`);
  return round2(n);
}

// Always a percentage: 30, "30" and "30%" -> 0.3; 1 -> 0.01. A bare number between 0 and 1 is
// ambiguous (0.5 could be 0.5% or 50%), so the seller is asked instead of guessing.
export function parseRate(value, field = 'rate') {
  if (value == null || value === '') return null;
  const s = String(value).trim();
  const digits = s.replace(/\s*(%|percent)$/i, '');
  const n = digits === '' ? NaN : Number(digits);
  if (!Number.isFinite(n) || n < 0) throw new InputError(`${field} "${value}" is not a valid percentage.`);
  if (n > 0 && n < 1 && !/(%|percent)$/i.test(s)) throw new InputError(`${field} "${value}" is ambiguous. Give it as a percentage, for example 8 for 8%.`);
  if (n > 100) throw new InputError(`${field} cannot be more than 100%.`);
  return Number((n / 100).toFixed(6));
}

// "a; b; c" -> ['a','b','c'];  "nothing" / "none" -> []
export function parseList(value) {
  if (value == null) return null;
  if (Array.isArray(value)) return value.map(String).map(s => s.trim()).filter(Boolean);
  const s = String(value).trim();
  if (!s) return null;
  if (/^(nothing|none|no exclusions|n\/a|-|nada|ninguno)\.?$/i.test(s)) return [];
  return s.split(/\s*(?:;|\n|•)\s*/).map(x => x.replace(/^[-*]\s*/, '').trim()).filter(Boolean);
}

export function parsePricing(value) {
  if (value == null || value === '') return null;
  const s = String(value).toLowerCase();
  if (/guest|person|head|pax|plate|persona|invitad/.test(s)) return 'per-guest';
  if (/hour|hora|hr/.test(s)) return 'per-hour';
  if (/flat|fixed|package|total|global|fijo/.test(s)) return 'flat';
  if (/unit|each|piece|unidad/.test(s)) return 'per-unit';
  if (PRICING[s]) return s;
  throw new InputError(`Pricing "${value}" not recognised. Use flat, per guest, per hour or per unit.`);
}

function touch(quote, what) {
  quote.history.push({ at: new Date().toISOString(), what });
  quote.status = quote.status === 'approved' ? 'draft' : quote.status;
  return quote;
}

export function setEvent(quote, { clientName, eventType, eventDate, guests, businessName } = {}) {
  if (clientName) quote.client.name = String(clientName).trim();
  if (eventType) quote.event.type = String(eventType).trim();
  if (businessName) quote.business.name = String(businessName).trim();
  if (eventDate) {
    if (!parseISODate(eventDate)) throw new InputError(`Event date "${eventDate}" must be YYYY-MM-DD.`);
    quote.event.date = eventDate;
  }
  if (guests != null && guests !== '') {
    const g = Number(guests);
    if (!Number.isInteger(g) || g <= 0) throw new InputError('Guest count must be a whole number above zero.');
    quote.event.guests = g;
  }
  return touch(quote, 'event');
}

export function addItems(quote, names) {
  const list = parseList(names) || [];
  const added = [];
  for (const raw of list) {
    for (const name of raw.split(/\s*,\s*(?![^()]*\))/)) {
      if (!name || findItem(quote, name)) continue;
      let id = slug(name), n = 2;
      while (quote.items.some(i => i.id === id)) id = `${slug(name)}-${n++}`;
      const display = name.trim().replace(/^\p{Ll}/u, c => c.toUpperCase());
      quote.items.push({ id, name: display, pricing: null, unitPrice: null, quantity: null, includes: null, excludes: null, priceSource: null });
      added.push(display);
    }
  }
  touch(quote, `items:+${added.join(',')}`);
  return added;
}

// Save one line item. The unit price must come from the seller (directly or confirmed from a past approved quote).
export function saveItem(quote, { name, pricing, unitPrice, quantity, includes, excludes, priceSource, supplier }) {
  if (!name) throw new InputError('Item name is required.');
  let item = findItem(quote, name);
  if (!item) { addItems(quote, [String(name)]); item = findItem(quote, name); }
  const p = parsePricing(pricing);
  if (p) item.pricing = p;
  const price = parseMoney(unitPrice, 'unitPrice');
  if (price != null) {
    item.unitPrice = price;
    item.priceSource = priceSource && /^confirmed-from:/.test(priceSource) ? priceSource : 'seller';
  }
  if (quantity != null && quantity !== '') {
    const q = Number(quantity);
    if (!Number.isFinite(q) || q <= 0) throw new InputError('Quantity must be a number above zero.');
    item.quantity = q;
  }
  // "Per guest x all guests" is the default: do not freeze it, so it follows a later guest count change.
  if (item.pricing === 'per-guest' && item.quantity === quote.event.guests) item.quantity = null;
  const inc = parseList(includes); if (inc) item.includes = inc;   // [] = explicitly nothing
  const exc = parseList(excludes); if (exc) item.excludes = exc;
  if (supplier) item.supplier = String(supplier).trim();
  touch(quote, `item:${item.id}`);
  return item;
}

export function setTerms(quote, { depositRate, installments, paymentSchedule, validityDays, taxName, taxRate, changePolicy, cancellationPolicy } = {}) {
  const t = quote.terms;
  const d = parseRate(depositRate, 'depositRate'); if (d != null) t.depositRate = d;
  if (installments != null && installments !== '') {
    const n = Number(installments);
    if (!Number.isInteger(n) || n < 0 || n > 24) throw new InputError('Installments must be a whole number between 0 and 24.');
    t.installments = n;
  }
  if (paymentSchedule) t.paymentSchedule = String(paymentSchedule).trim();
  if (validityDays != null && validityDays !== '') {
    const n = Number(validityDays);
    if (!Number.isInteger(n) || n <= 0 || n > 365) throw new InputError('Validity must be between 1 and 365 days.');
    t.validityDays = n;
  }
  if (taxName) t.taxName = String(taxName).trim();
  const r = parseRate(taxRate, 'taxRate'); if (r != null) { t.taxRate = r; if (!t.taxName) t.taxName = 'Tax'; }
  if (changePolicy) t.changePolicy = String(changePolicy).trim();
  if (cancellationPolicy) t.cancellationPolicy = String(cancellationPolicy).trim();
  return touch(quote, 'terms');
}

// Take items out of every client choice, keeping each remaining choice consistent.
function dropFromGroups(quote, ids) {
  for (const g of quote.optionGroups) {
    g.itemIds = g.itemIds.filter(x => !ids.includes(x));
    g.defaults = (g.defaults || []).filter(x => g.itemIds.includes(x));
    if (g.mode === 'one' && !g.defaults.length && g.itemIds.length) g.defaults = [g.itemIds[0]];
  }
  quote.optionGroups = quote.optionGroups.filter(g => g.itemIds.length);
}

export function removeItem(quote, name) {
  const item = findItem(quote, name);
  if (!item) throw new InputError(`"${name}" is not in this quote. Items: ${quote.items.map(i => i.name).join(', ') || 'none'}.`);
  quote.items = quote.items.filter(i => i !== item);
  dropFromGroups(quote, [item.id]);
  touch(quote, `item:-${item.id}`);
  return item;
}

// Client choices. mode 'one' = pick exactly one (band OR DJ); 'any' = optional extras.
export function setOptionGroup(quote, { name, mode = 'one', items, defaultItem, description }) {
  if (!name) {
    quote.optionGroups = [];
    quote.optionsDecided = true;
    return touch(quote, 'options:none');
  }
  const names = parseList(items) || [];
  const ids = [];
  for (const n of names) {
    let it = findItem(quote, n);
    if (!it) { addItems(quote, [n]); it = findItem(quote, n); }
    ids.push(it.id);
  }
  if (ids.length === 0) throw new InputError('An option group needs at least one item.');
  const m = /any|extra|add|optional/i.test(String(mode)) ? 'any' : 'one';
  const def = defaultItem ? findItem(quote, defaultItem)?.id : (m === 'one' ? ids[0] : null);
  if (defaultItem && !ids.includes(def)) throw new InputError(`The default item "${defaultItem}" is not one of the items in "${name}": ${names.join(', ')}.`);
  const id = slug(name);
  quote.optionGroups = quote.optionGroups.filter(g => g.id !== id);
  // An item belongs to one group only.
  dropFromGroups(quote, ids);
  quote.optionGroups.push({ id, name: String(name).trim(), mode: m, itemIds: ids, defaults: def ? [def] : [], description: description || null });
  quote.optionsDecided = true;
  return touch(quote, `options:${id}`);
}

// Saving the same question again replaces its answer, so the seller can always correct a FAQ.
const faqKey = s => String(s).normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

export function addFaq(quote, { question, answer, source = 'seller' }) {
  if (!question || !answer) throw new InputError('A FAQ needs both the question and the seller\'s answer.');
  const existing = quote.faqs.find(f => faqKey(f.question) === faqKey(question));
  if (existing) {
    Object.assign(existing, { answer: String(answer).trim(), source, approvedAt: new Date().toISOString() });
    touch(quote, `faq:${existing.id}`);
    return existing.id;
  }
  const id = `faq-${quote.faqs.length + 1}`;
  quote.faqs.push({ id, question: String(question).trim(), answer: String(answer).trim(), source, approvedAt: new Date().toISOString() });
  touch(quote, `faq:${id}`);
  return id;
}

export function setDiscount(quote, amount) {
  const d = parseMoney(amount, 'discount');
  quote.discount = d || 0;
  return touch(quote, 'discount');
}

export function addInternalNames(quote, names) {
  const list = parseList(names) || [];
  quote.internal.names = [...new Set([...(quote.internal.names || []), ...list])];
  return touch(quote, 'internal');
}
