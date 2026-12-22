// Forge Key-Value Store access. Keys:
//   quote:<id>                 full quote (draft, pending approval or approved)
//   seller:<accountId>:active  the quote the seller is working on
//   approved:<accountId>:<id>  that seller's own approved prices (used to propose past prices)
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
  let n = Number((await kvs.get('counter:quote')) || 1000) + 1;
  while (await kvs.get(quoteKey(`Q-${n}`))) n++;   // never hand out a number that is already in use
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
  await kvs.set(`approved:${quote.sellerAccountId}:${quote.id}`, {
    id: quote.id,
    currency: quote.currency,
    eventType: quote.event.type,
    eventDate: quote.event.date,
    approvedAt: quote.approvedAt,
    items: quote.items.map(i => ({ name: i.name, pricing: i.pricing, unitPrice: i.unitPrice }))
  });
}

export async function listApproved(accountId, limit = 200) {
  const out = [];
  let cursor;
  do {
    let q = kvs.query().where('key', WhereConditions.beginsWith(`approved:${accountId}:`)).limit(20);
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

// Buyer questions: question:<quoteId>:<n>, id "BQ-<number>-<n>" (e.g. BQ-1001-2)
const questionKey = (quoteId, n) => `question:${quoteId}:${n}`;

export async function saveQuestion(q) {
  if (!q.id) {
    const n = Number((await kvs.get(`qcounter:${q.quoteId}`)) || 0) + 1;
    await kvs.set(`qcounter:${q.quoteId}`, n);
    q.id = `BQ-${q.quoteId.replace(/^Q-/, '')}-${n}`;
    q.n = n;
  }
  await kvs.set(questionKey(q.quoteId, q.n), q);
  return q;
}

export async function loadQuestion(id) {
  const m = /^BQ-(\d+)-(\d+)$/i.exec(String(id || '').trim());
  return m ? (await kvs.get(questionKey(`Q-${m[1]}`, Number(m[2])))) ?? null : null;
}

export async function listQuestions(quoteId) {
  const page = await kvs.query().where('key', WhereConditions.beginsWith(`question:${quoteId}:`)).limit(50).getMany();
  return page.results.map(r => r.value).sort((a, b) => a.n - b.n);
}

export async function saveChoice(quoteId, choice) {
  await kvs.set(`choice:${quoteId}`, choice);
}

export async function getChoice(quoteId) {
  return kvs.get(`choice:${quoteId}`);
}
