// Forge Key-Value Store access. Keys:
//   quote:<id>                 full quote (draft, pending approval or approved)
//   seller:<accountId>:active  the quote the seller is working on
//   approved:<id>              price index of approved quotes (used to propose past prices)
//   counter:quote              last issued number
import { kvs, WhereConditions } from '@forge/kvs';

export const quoteKey = id => `quote:${id}`;

export async function loadQuote(id) {
  return id ? (await kvs.get(quoteKey(String(id).trim().toUpperCase()))) ?? null : null;
}

export async function saveQuote(quote) {
  quote.updatedAt = new Date().toISOString();
  await kvs.set(quoteKey(quote.id), quote);
  return quote;
}

export async function nextQuoteId() {
  const n = Number((await kvs.get('counter:quote')) || 1000) + 1;
  await kvs.set('counter:quote', n);
  return `Q-${n}`;
}

export async function getActiveQuoteId(accountId) {
  return kvs.get(`seller:${accountId}:active`);
}

export async function setActiveQuoteId(accountId, id) {
  await kvs.set(`seller:${accountId}:active`, id);
}

export async function indexApproved(quote) {
  await kvs.set(`approved:${quote.id}`, {
    id: quote.id,
    eventType: quote.event.type,
    eventDate: quote.event.date,
    approvedAt: quote.approvedAt,
    items: quote.items.map(i => ({ name: i.name, pricing: i.pricing, unitPrice: i.unitPrice }))
  });
}

export async function listApproved(limit = 50) {
  const out = [];
  let cursor;
  do {
    let q = kvs.query().where('key', WhereConditions.beginsWith('approved:')).limit(20);
    if (cursor) q = q.cursor(cursor);
    const page = await q.getMany();
    out.push(...page.results.map(r => r.value));
    cursor = page.nextCursor;
  } while (cursor && out.length < limit);
  return out;
}

export async function getSellerSpace(accountId) {
  return kvs.get(`seller:${accountId}:space`);
}

export async function setSellerSpace(accountId, spaceKey) {
  await kvs.set(`seller:${accountId}:space`, spaceKey);
}
