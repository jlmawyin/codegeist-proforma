// Expert Seller and knowledge loop, with fake store and Confluence client.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSeller } from '../src/seller.js';
import { publicOffer } from '../src/engine/offer.js';
import { weddingComplete, TODAY } from './fixtures.js';

function setup(status = 'approved') {
  const q = weddingComplete();
  q.status = status;
  q.pageId = '1001';
  q.internal.names = ['Rivera Catering'];
  q.items[1].supplier = 'Rivera Catering';
  const m = new Map([[`quote:${q.id}`, structuredClone(q)]]);
  const pages = [];
  let n = 0;
  const store = {
    m,
    loadQuote: async id => structuredClone(m.get(`quote:${String(id).toUpperCase()}`)) ?? null,
    saveQuote: async x => m.set(`quote:${x.id}`, structuredClone(x)),
    getActiveQuoteId: async () => q.id,
    saveQuestion: async x => { if (!x.id) { x.n = ++n; x.id = `BQ-1001-${x.n}`; } m.set(`question:${x.id}`, structuredClone(x)); return x; },
    loadQuestion: async id => structuredClone(m.get(`question:${id}`)) ?? null,
    listQuestions: async () => [...m.entries()].filter(([k]) => k.startsWith('question:')).map(([, v]) => v),
    saveChoice: async (id, c) => m.set(`choice:${id}`, c),
    getChoice: async id => m.get(`choice:${id}`)
  };
  const confluence = { pages, updatePage: async p => { pages.push(p); return { id: p.id }; } };
  return { store, confluence, s: makeSeller(store, confluence, { today: () => TODAY }) };
}

const seller = { context: { accountId: 'demo-seller' } };
const buyer = { context: { accountId: 'buyer-1' } };

test('the public offer never leaks internal names or seller ids', () => {
  const q = weddingComplete();
  q.internal.names = ['Rivera Catering'];
  q.items[1].supplier = 'Rivera Catering';
  const text = JSON.stringify(publicOffer(q));
  assert.ok(!text.includes('Rivera'));
  assert.ok(!text.includes('demo-seller'));
  assert.match(text, /\$6,912/);
});

test('buyers only see approved offers', async () => {
  const { s } = setup('pending-approval');
  const r = await s.getApprovedOffer({ ...buyer, quoteId: 'Q-1001' });
  assert.equal(r.ok, false);
});

test('scene 3: buyer compares options; figures come from the engine; invented figures are caught', async () => {
  const { s } = setup();
  const offer = await s.getApprovedOffer({ ...buyer, quoteId: 'q-1001' });
  assert.equal(offer.ok, true);
  assert.ok(offer.offer.totalsByOption.some(o => o.option === 'Music: DJ' && o.total === '$5,130' && o.differenceVsDefault === '-$1,782'));

  const dj = await s.priceForSelection({ ...buyer, quoteId: 'Q-1001', choices: 'Music: DJ' });
  assert.equal(dj.total, '$5,130');

  const notAChoice = await s.priceForSelection({ ...buyer, quoteId: 'Q-1001', choices: 'Fireworks' });
  assert.equal(notAChoice.ok, false);

  assert.equal((await s.verifyAnswer({ quoteId: 'Q-1001', draftAnswer: 'With the DJ the total is $5,130, $1,782 less.' })).valid, true);
  const bad = await s.verifyAnswer({ quoteId: 'Q-1001', draftAnswer: 'I can do it for $4,900 if you book today.' });
  assert.equal(bad.valid, false);
  assert.deepEqual(bad.unknownFigures, ['4,900']);
});

test('buyer choice is saved with its engine total', async () => {
  const { s, store } = setup();
  const r = await s.saveClientChoice({ ...buyer, quoteId: 'Q-1001', choices: 'DJ', buyerName: 'Ana' });
  assert.equal(r.total, '$5,130');
  assert.equal(store.m.get('choice:Q-1001').total, 5130);
});

test('knowledge loop: unknown question goes to the seller; only approved answers become offer knowledge', async () => {
  const { s, store, confluence } = setup();
  const asked = await s.askSeller({ ...buyer, quoteId: 'Q-1001', question: 'Can we bring our own wine?', buyerName: 'Ana' });
  assert.equal(asked.ok, true);
  const open = await s.listBuyerQuestions(seller);
  assert.equal(open.openQuestions.length, 1);

  // Answer for this buyer only: not learned
  const once = await s.answerBuyerQuestion({ ...seller, questionId: asked.questionId, answer: 'Yes, with no corkage fee.' });
  assert.equal(once.learned, false);
  assert.equal((await store.loadQuote('Q-1001')).faqs.length, 3);

  // Second question, approved into the offer
  const q2 = await s.askSeller({ ...buyer, quoteId: 'Q-1001', question: 'Is parking included?' });
  const learned = await s.answerBuyerQuestion({ ...seller, questionId: q2.questionId, answer: 'Yes, the venue parking is free for guests.', addToOffer: true });
  assert.equal(learned.learned, true, JSON.stringify(learned));
  const quote = await store.loadQuote('Q-1001');
  assert.equal(quote.faqs.length, 4);
  assert.equal(quote.faqs[3].source, 'buyer-approved');
  assert.equal(quote.status, 'approved');
  assert.equal(confluence.pages.length, 1);

  // A seller answer that leaks an internal name is not learned
  const q3 = await s.askSeller({ ...buyer, quoteId: 'Q-1001', question: 'Who cooks?' });
  const leak = await s.answerBuyerQuestion({ ...seller, questionId: q3.questionId, answer: 'Rivera Catering cooks everything on site.', addToOffer: true });
  assert.equal(leak.ok, false);
  assert.ok(leak.auditIssues.some(i => /Rivera Catering/.test(i)));
});

test('another seller cannot answer the questions', async () => {
  const { s } = setup();
  const asked = await s.askSeller({ ...buyer, quoteId: 'Q-1001', question: 'Can we bring our own wine?' });
  const r = await s.answerBuyerQuestion({ context: { accountId: 'intruder' }, questionId: asked.questionId, answer: 'No' });
  assert.equal(r.ok, false);
});
