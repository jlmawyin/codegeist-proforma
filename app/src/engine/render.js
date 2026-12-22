// Renders a quote as a Confluence page (storage format). Every figure comes from the engine.
// Also returns the plain client-facing text so the validator and audit can check exactly what is published.
import { totals, alternatives, validity, formatMoney, percent, PRICING, itemById, effectiveQuantity } from './quote.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const STATUS = {
  'pending-approval': { colour: 'Yellow', title: 'Awaiting seller approval' },
  approved: { colour: 'Green', title: 'Approved by seller' },
  revision: { colour: 'Grey', title: 'Being revised by seller' },
  draft: { colour: 'Grey', title: 'Draft' }
};

export function pageTitle(quote) {
  return `Proposal ${quote.id} - ${quote.event.type || 'Event'} - ${quote.client.name || 'Client'}`;
}

export function renderQuote(quote) {
  const t = totals(quote);
  const v = validity(quote);
  const money = n => formatMoney(quote, n);
  const text = [];          // plain client-facing text, in order
  const html = [];
  const p = s => { text.push(s); html.push(`<p>${esc(s)}</p>`); };
  const h = s => { text.push(s); html.push(`<h2>${esc(s)}</h2>`); };
  const table = (head, rows) => {
    text.push(head.join(' | '), ...rows.map(r => r.join(' | ')));
    html.push(`<table><tbody><tr>${head.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
  };
  const st = STATUS[quote.status] || STATUS.draft;

  html.push(`<p><ac:structured-macro ac:name="status"><ac:parameter ac:name="colour">${st.colour}</ac:parameter><ac:parameter ac:name="title">${esc(st.title)}</ac:parameter></ac:structured-macro></p>`);
  p(`${quote.business.name ? quote.business.name + ': p' : 'P'}roposal ${quote.id} for ${quote.client.name}.`);
  p(`${quote.event.type} on ${quote.event.date} for ${quote.event.guests} guests.`);

  h('What is included');
  const grouped = new Set(quote.optionGroups.flatMap(g => g.itemIds));
  for (const line of t.lines) {
    const item = itemById(quote, line.id);
    html.push(`<h3>${esc(item.name)}</h3>`); text.push(item.name);
    if (item.includes?.length) { text.push('Includes: ' + item.includes.join('; ')); html.push(`<p><strong>Includes:</strong></p><ul>${item.includes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`); }
    p(item.excludes?.length ? `Not included: ${item.excludes.join('; ')}.` : 'Not included: no exclusions.');
  }

  h('Investment');
  table(['Item', 'Pricing', 'Unit price', 'Quantity', 'Total'],
    t.lines.map(l => [l.name, PRICING[l.pricing]?.label || '', money(l.unitPrice), String(l.quantity), money(l.total)]));
  const sumRows = [['Subtotal', money(t.subtotal)]];
  if (t.discount) sumRows.push(['Discount', money(-t.discount)]);
  sumRows.push([`${t.taxName || 'Tax'} ${percent(t.taxRate)}`, money(t.tax)], ['Total', money(t.total)]);
  table(['', 'Amount'], sumRows);

  if (quote.optionGroups.length) {
    h('Your options');
    const alts = alternatives(quote);
    for (const g of quote.optionGroups) {
      const names = g.itemIds.map(id => itemById(quote, id)?.name).filter(Boolean);
      p(g.mode === 'one'
        ? `${g.name}: choose one of ${names.join(' or ')}. Included by default: ${names[0] && itemById(quote, g.defaults?.[0])?.name || names[0]}.`
        : `${g.name}: optional extras - ${names.join(', ')}.`);
    }
    for (const g of quote.optionGroups) {
      for (const id of g.itemIds) {
        if (t.lines.some(l => l.id === id)) continue;   // already described above
        const item = itemById(quote, id);
        html.push(`<h3>${esc(item.name)} (option)</h3>`); text.push(item.name);
        const qty = effectiveQuantity(quote, item);
        p(`${money(item.unitPrice)} ${PRICING[item.pricing]?.label || ''}${item.pricing === 'flat' ? '' : ` x ${qty}`}.`);
        if (item.includes?.length) { text.push('Includes: ' + item.includes.join('; ')); html.push(`<p><strong>Includes:</strong></p><ul>${item.includes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`); }
        p(item.excludes?.length ? `Not included: ${item.excludes.join('; ')}.` : 'Not included: no exclusions.');
      }
    }
    table(['Option', 'Total'], alts.map(a => [a.label, money(a.totals.total)]));
  }
  for (const id of grouped) if (!itemById(quote, id)) throw new Error(`Option refers to missing item ${id}`);

  h('Payments');
  const pay = [`Deposit to book the date: ${percent(t.depositRate)} of the total, ${money(t.deposit)}.`];
  if (t.installments.count) {
    pay.push(t.installments.last !== t.installments.amount
      ? `Balance of ${money(t.remaining)} in ${t.installments.count} installments: ${t.installments.count - 1} of ${money(t.installments.amount)} and one of ${money(t.installments.last)}.`
      : `Balance of ${money(t.remaining)} in ${t.installments.count} installments of ${money(t.installments.amount)}.`);
  }
  if (quote.terms.paymentSchedule) pay.push(quote.terms.paymentSchedule);
  pay.forEach(p);

  h('Validity');
  p(v ? `Issued on ${v.issueDate}. Valid for ${v.days} days, until ${v.validUntil}.` : 'Validity not set.');

  h('Changes and cancellation');
  p(`Changes: ${quote.terms.changePolicy}`);
  p(`Cancellation: ${quote.terms.cancellationPolicy}`);

  if (quote.faqs.length) {
    h('Frequently asked questions');
    for (const f of quote.faqs) {
      text.push(f.question, f.answer);
      html.push(`<p><strong>${esc(f.question)}</strong></p><p>${esc(f.answer)}</p>`);
    }
  }

  html.push(`<p><em>${esc(`All amounts were calculated by the app from the seller's prices. Quote ${quote.id}.`)}</em></p>`);
  return { title: pageTitle(quote), storage: html.join('\n'), text };
}
