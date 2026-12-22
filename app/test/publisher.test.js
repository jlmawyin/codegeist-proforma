// Publish gates and Confluence page rendering, with fake store and Confluence client.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makePublisher } from '../src/publisher.js';
import { renderQuote } from '../src/engine/render.js';
import { checkNumbers } from '../src/engine/validate.js';
import { weddingComplete, weddingDraft, TODAY } from './fixtures.js';

function fakes(quote) {
  const m = new Map([[`quote:${quote.id}`, structuredClone(quote)]]);
  const pages = [];
  const store = {
    m,
    loadQuote: async id => structuredClone(m.get(`quote:${id}`)) ?? null,
    saveQuote: async q => m.set(`quote:${q.id}`, structuredClone(q)),
    getActiveQuoteId: async () => quote.id,
    getSellerSpace: async () => m.get('space'),
    setSellerSpace: async (a, k) => m.set('space', k),
    indexApproved: async q => m.set(`approved:${q.id}`, q)
  };
  const confluence = {
    pages,
    findSpaceId: async key => (key === 'SALES' ? '98304' : null),
    createPage: async p => { pages.push({ op: 'create', ...p }); return { id: '1001', url: 'https://demo.atlassian.net/wiki/spaces/SALES/pages/1001' }; },
    updatePage: async p => { pages.push({ op: 'update', ...p }); return { id: p.id, url: 'https://demo.atlassian.net/wiki/spaces/SALES/pages/1001' }; }
  };
  return { store, confluence };
}

const ctx = { principal: { accountId: 'demo-seller' } };   // second argument of a Forge function

test('rendered page passes the number validator and contains only engine figures', () => {
  const q = weddingComplete();
  const r = renderQuote({ ...q, status: 'pending-approval' });
  assert.match(r.title, /^Proposal Q-1001 - Wedding reception/);
  assert.match(r.storage, /Awaiting seller approval/);
  assert.match(r.storage, /\$6,912/);
  assert.match(r.storage, /Music: DJ/);
  assert.equal(checkNumbers(r.text.join('\n'), q).valid, true, JSON.stringify(checkNumbers(r.text.join('\n'), q).unknown));
});

test('publishing is blocked while data is missing', async () => {
  const { store, confluence } = fakes(weddingDraft());
  const r = await makePublisher(store, confluence, { today: () => TODAY }).publishQuote({ spaceKey: 'SALES' }, ctx);
  assert.equal(r.ok, false);
  assert.ok(r.missingCount > 0);
  assert.equal(confluence.pages.length, 0);
});

test('publishing is blocked by the audit (leaked internal name)', async () => {
  const q = weddingComplete();
  q.internal.names = ['Rivera Catering'];
  q.faqs[1].answer = 'Rivera Catering arrives three hours before the guests.';
  const { store, confluence } = fakes(q);
  const r = await makePublisher(store, confluence, { today: () => TODAY }).publishQuote({ spaceKey: 'SALES' }, ctx);
  assert.equal(r.ok, false);
  assert.ok(r.auditIssues.some(i => /Rivera Catering/.test(i)));
  assert.equal(confluence.pages.length, 0);
});

test('complete quote is published awaiting approval, then approved and indexed', async () => {
  const q = weddingComplete();
  q.terms.issueDate = null; // the app sets the issue date on publish
  const { store, confluence } = fakes(q);
  const pub = makePublisher(store, confluence, { today: () => TODAY });
  const r = await pub.publishQuote({ spaceKey: 'SALES' }, ctx);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.status, 'Awaiting seller approval');
  const saved = await store.loadQuote('Q-1001');
  assert.equal(saved.status, 'pending-approval');
  assert.equal(saved.terms.issueDate, TODAY);
  assert.equal(confluence.pages[0].op, 'create');

  const a = await pub.approveQuote({}, ctx);
  assert.equal(a.ok, true, JSON.stringify(a));
  assert.equal((await store.loadQuote('Q-1001')).status, 'approved');
  assert.match(confluence.pages[1].storage, /Approved by seller/);
  assert.ok(store.m.has('approved:Q-1001'));
});

test('unknown space is bounced back to the seller', async () => {
  const { store, confluence } = fakes(weddingComplete());
  const r = await makePublisher(store, confluence, { today: () => TODAY }).publishQuote({ spaceKey: 'NOPE' }, ctx);
  assert.equal(r.ok, false);
  assert.match(r.instructions, /another space key/);
});
