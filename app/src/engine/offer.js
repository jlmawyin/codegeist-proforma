// Buyer-facing view of an APPROVED offer. Figures are pre-formatted by the engine so the agent
// can only copy them; internal names, suppliers, history and seller ids never leave this function.
import { totals, alternatives, validity, formatMoney, percent, PRICING, itemById, findItem, slug } from './quote.js';

export function publicOffer(quote) {
  const money = n => formatMoney(quote, n);
  const t = totals(quote);
  const v = validity(quote);
  const def = t.total;
  return {
    quoteId: quote.id,
    seller: quote.business?.name || null,
    client: quote.client.name,
    event: `${quote.event.type} on ${quote.event.date} for ${quote.event.guests} guests`,
    items: t.lines.map(l => {
      const it = itemById(quote, l.id);
      return {
        name: l.name,
        price: `${money(l.unitPrice)} ${PRICING[l.pricing]?.label || ''} x ${l.quantity} = ${money(l.total)}`,
        includes: it.includes || [],
        notIncluded: it.excludes?.length ? it.excludes : ['no exclusions']
      };
    }),
    clientChoices: quote.optionGroups.map(g => ({
      choice: g.name,
      rule: g.mode === 'one' ? 'pick exactly one' : 'optional extras',
      items: g.itemIds.map(id => {
        const it = itemById(quote, id);
        const qty = it.pricing === 'per-guest' ? quote.event.guests : (it.quantity ?? 1);
        return `${it.name}: ${money(it.unitPrice)} ${PRICING[it.pricing]?.label || ''}${it.pricing === 'flat' ? '' : ` x ${qty}`}`;
      }),
      includedByDefault: (g.defaults || []).map(id => itemById(quote, id)?.name).filter(Boolean)
    })),
    totalsByOption: alternatives(quote).map(a => ({
      option: a.label,
      total: money(a.totals.total),
      deposit: money(a.totals.deposit),
      differenceVsDefault: a.totals.total === def ? money(0) : `${a.totals.total > def ? '+' : '-'}${money(Math.abs(a.totals.total - def))}`
    })),
    payment: {
      subtotal: money(t.subtotal),
      discount: t.discount ? money(-t.discount) : null,
      tax: `${t.taxName || 'Tax'} ${percent(t.taxRate)} = ${money(t.tax)}`,
      total: money(t.total),
      deposit: `${percent(t.depositRate)} = ${money(t.deposit)}`,
      balance: t.installments.count
        ? `${money(t.remaining)} in ${t.installments.count} installments of ${money(t.installments.amount)}${t.installments.last !== t.installments.amount ? ` (last one ${money(t.installments.last)})` : ''}`
        : money(t.remaining),
      schedule: quote.terms.paymentSchedule || null
    },
    validity: v ? `Issued ${v.issueDate}, valid until ${v.validUntil}` : null,
    changePolicy: quote.terms.changePolicy,
    cancellationPolicy: quote.terms.cancellationPolicy,
    faqs: quote.faqs.map(f => ({ question: f.question, answer: f.answer })),
    pageUrl: quote.pageUrl || null
  };
}

// Parse "Music: DJ; Extras: Photo booth" (or just "DJ") into an engine selection.
export function parseSelection(quote, text) {
  const selection = {};
  const unknown = [];
  for (const part of String(text || '').split(/\s*[;,\n]\s*/).filter(Boolean)) {
    const name = part.includes(':') ? part.split(':').slice(1).join(':').trim() : part.trim();
    const groupHint = part.includes(':') ? slug(part.split(':')[0]) : null;
    const item = findItem(quote, name);
    const group = item && quote.optionGroups.find(g => g.itemIds.includes(item.id) && (!groupHint || g.id === groupHint));
    if (!group) { unknown.push(part); continue; }
    const cur = selection[group.id] ?? [];
    selection[group.id] = group.mode === 'one' ? [item.id] : [...new Set([...cur, item.id])];
  }
  return { selection, unknown };
}
