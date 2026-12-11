// Builder actions against an in-memory store (same interface as src/store.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBuilder } from '../src/builder.js';

function memoryStore() {
  const m = new Map();
  let n = 1000;
  return {
    m,
    loadQuote: async id => (id ? structuredClone(m.get(`quote:${String(id).toUpperCase()}`)) ?? null : null),
    saveQuote: async q => { m.set(`quote:${q.id}`, structuredClone(q)); return q; },
    nextQuoteId: async () => `Q-${++n}`,
    getActiveQuoteId: async a => m.get(`seller:${a}:active`),
    setActiveQuoteId: async (a, id) => m.set(`seller:${a}:active`, id),
    listApproved: async () => [...m.entries()].filter(([k]) => k.startsWith('approved:')).map(([, v]) => v)
  };
}

const ctx = { context: { accountId: 'seller-1' } };

test('demo scene 1: start the wedding, the app asks what is missing, one item gets priced by the app', async () => {
  const b = makeBuilder(memoryStore());
  const start = await b.startQuote({ ...ctx, eventType: 'Wedding', guests: 100, items: 'photographer, buffet, band, DJ' });
  assert.equal(start.ok, true);
  assert.equal(start.quoteId, 'Q-1001');
  assert.equal(start.askNext.length, 3);
  assert.equal(start.complete, false);
  assert.match(start.message, /No prices were set/);

  const saved = await b.saveLineItem({ ...ctx, itemName: 'Buffet', pricing: 'per guest', unitPrice: '28' });
  assert.equal(saved.ok, true);
  assert.match(saved.message, /\$28 per guest x 100 = \$2,800/);
  assert.deepEqual(saved.pricedLines, ['Buffet: $28 per guest x 100 = $2,800']);
});

test('bad values are bounced back to the seller, never guessed', async () => {
  const b = makeBuilder(memoryStore());
  await b.startQuote({ ...ctx, eventType: 'Wedding', guests: 100, items: 'buffet' });
  const r = await b.saveLineItem({ ...ctx, itemName: 'Buffet', unitPrice: 'around thirty' });
  assert.equal(r.ok, false);
  assert.match(r.instructions, /Do not guess/);
});

test('another seller cannot edit the quote', async () => {
  const s = memoryStore();
  const b = makeBuilder(s);
  const { quoteId } = await b.startQuote({ ...ctx, eventType: 'Wedding', guests: 100 });
  const r = await b.saveLineItem({ context: { accountId: 'intruder' }, quoteId, itemName: 'Buffet', unitPrice: 1 });
  assert.equal(r.ok, false);
  assert.match(r.error, /another seller/);
});

test('price suggestions only come from approved quotes and need confirmation', async () => {
  const s = memoryStore();
  const b = makeBuilder(s);
  assert.equal((await b.suggestPrice({ itemName: 'Buffet' })).found, false);
  s.m.set('approved:Q-0900', { id: 'Q-0900', eventType: 'Wedding', eventDate: '2026-10-17', approvedAt: '2026-09-30', items: [{ name: 'Buffet', pricing: 'per-guest', unitPrice: 28 }] });
  const sug = await b.suggestPrice({ itemName: 'buffet' });
  assert.equal(sug.found, true);
  assert.equal(sug.unitPrice, 28);
  assert.match(sug.instructions, /Keep it\?/);
  await b.startQuote({ ...ctx, eventType: 'Wedding', guests: 100, items: 'buffet' });
  await b.saveLineItem({ ...ctx, itemName: 'Buffet', pricing: 'per guest', unitPrice: 28, confirmedFromQuote: 'Q-0900' });
  const q = await s.loadQuote('Q-1001');
  assert.equal(q.items[0].priceSource, 'confirmed-from:Q-0900');
});
