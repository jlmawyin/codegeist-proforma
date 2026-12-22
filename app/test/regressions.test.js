// One test per defect found in the pre-submission audit. Fictional data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBuilder } from '../src/builder.js';
import { makePublisher } from '../src/publisher.js';
import { makeSeller } from '../src/seller.js';
import { totals, percent } from '../src/engine/quote.js';
import { checkNumbers } from '../src/engine/validate.js';
import { publicOffer } from '../src/engine/offer.js';
import { renderQuote } from '../src/engine/render.js';
import { InputError, parseRate, saveItem, setEvent, setOptionGroup, setDiscount, setTerms, addFaq } from '../src/engine/ops.js';
import { weddingComplete, TODAY } from './fixtures.js';

const seller = { principal: { accountId: 'demo-seller' } };
const other = { principal: { accountId: 'other-seller' } };

function world(quote, { today = TODAY } = {}) {
  const m = new Map(quote ? [[`quote:${quote.id}`, structuredClone(quote)]] : []);
  const pages = [];
  let n = 1000, qn = 0, updateError = null;
  const store = {
    loadQuote: async id => (id ? structuredClone(m.get(`quote:${String(id).toUpperCase()}`)) ?? null : null),
    saveQuote: async q => { m.set(`quote:${q.id}`, structuredClone(q)); return q; },
    nextQuoteId: async () => `Q-${++n}`,
    getActiveQuoteId: async a => m.get(`active:${a}`) ?? quote?.id,
    setActiveQuoteId: async (a, id) => m.set(`active:${a}`, id),
    indexApproved: async q => m.set(`approved:${q.sellerAccountId}:${q.id}`, structuredClone({ id: q.id, eventType: q.event.type, eventDate: q.event.date, approvedAt: q.approvedAt, items: q.items })),
    listApproved: async a => [...m].filter(([k]) => k.startsWith(`approved:${a}:`)).map(([, v]) => v),
    getSellerSpace: async () => 'SALES',
    setSellerSpace: async () => {},
    saveQuestion: async q => { if (!q.id) { q.n = ++qn; q.id = `BQ-1001-${q.n}`; } m.set(`question:${q.id}`, structuredClone(q)); return q; },
    loadQuestion: async id => m.get(`question:${id}`) ?? null,
    saveChoice: async (id, c) => m.set(`choice:${id}`, c)
  };
  const confluence = {
    findSpaceId: async () => '1',
    createPage: async p => { pages.push({ op: 'create', ...p }); return { id: `page-${pages.length}`, url: 'u' }; },
    updatePage: async p => { if (updateError) throw updateError; pages.push({ op: 'update', ...p }); return { id: p.id, url: 'u' }; }
  };
  const opts = { today: () => today };
  return { m, store, pages, failUpdates: e => { updateError = e; }, b: makeBuilder(store, confluence), p: makePublisher(store, confluence, opts), s: makeSeller(store, confluence, opts) };
}
const approved = () => Object.assign(weddingComplete(), { status: 'approved', pageId: 'page-0' });

test('a FAQ that leaks an internal name can be corrected, and the quote can then be published', async () => {
  const w = world(weddingComplete());
  await w.b.markInternalNames({ names: 'Rivera Catering' }, seller);
  await w.b.addBuyerFaq({ question: 'Who cooks?', answer: 'Rivera Catering cooks everything on site.' }, seller);
  assert.equal((await w.p.checkQuote({}, seller)).readyToPublish, false);
  await w.b.addBuyerFaq({ question: 'who cooks', answer: 'Our own kitchen team cooks on site.' }, seller);
  const check = await w.p.checkQuote({}, seller);
  assert.equal(check.readyToPublish, true, JSON.stringify(check));
  const q = weddingComplete();
  addFaq(q, { question: '駐車場はありますか', answer: 'はい' });
  addFaq(q, { question: '雨の場合は', answer: 'テント' });
  assert.equal(q.faqs.length, 5);   // different questions never overwrite each other
});

test('rates are always percentages', () => {
  assert.equal(parseRate(1), 0.01);
  assert.equal(parseRate('1%'), 0.01);
  assert.equal(parseRate('0.5%'), 0.005);
  assert.equal(parseRate(100), 1);
  assert.equal(parseRate(0), 0);
  assert.throws(() => parseRate(0.5), InputError);
  assert.throws(() => parseRate('%'), InputError);
  assert.throws(() => parseRate(101), InputError);
  assert.equal(parseRate(8.875), 0.08875);
  assert.equal(percent(0.08875), '8.875%');
  const q = weddingComplete();
  setTerms(q, { taxRate: 8.875 });
  assert.equal(checkNumbers(renderQuote(q).text.join('\n'), q).valid, true);
});

test('hours mentioned with a flat fee do not multiply it', () => {
  const q = weddingComplete();
  saveItem(q, { name: 'Photographer', pricing: 'flat', unitPrice: 1200, quantity: 8 });
  assert.equal(totals(q).lines[0].total, 1200);
  assert.equal(totals(q).total, 6912);
});

test('per-guest items keep following the guest count; a different quantity from the seller is respected everywhere', () => {
  const q = weddingComplete();
  saveItem(q, { name: 'Buffet', quantity: 100 });
  setEvent(q, { guests: 120 });
  assert.equal(totals(q).lines.find(l => l.id === 'buffet').total, 3360);
  saveItem(q, { name: 'DJ', pricing: 'per guest', unitPrice: 5, quantity: 80 });
  assert.match(JSON.stringify(publicOffer(q).clientChoices), /DJ: \$5 per guest x 80/);
  assert.match(renderQuote(q).text.join('\n'), /\$5 per guest x 80/);
});

test('client choices: unknown default and missing name are asked again, never guessed', async () => {
  const q = weddingComplete();
  assert.throws(() => setOptionGroup(q, { name: 'Music', items: 'Band; DJ', defaultItem: 'live band' }), InputError);
  assert.equal(totals(q).total, 6912);
  const w = world(weddingComplete());
  assert.equal((await w.b.setClientOptions({ items: 'Band; DJ' }, seller)).ok, false);
  assert.equal((await w.b.setClientOptions({ noOptions: true }, seller)).ok, true);
  assert.equal((await w.store.loadQuote('Q-1001')).optionGroups.length, 0);
});

test('a discount that makes the quote free or negative cannot be published', async () => {
  const q = weddingComplete();
  setDiscount(q, 5000);   // less than the band option (6,400) but more than the DJ option (4,750)
  const check = await world(q).p.checkQuote({}, seller);
  assert.equal(check.readyToPublish, false);
  assert.ok(check.auditIssues.some(i => /\$5,000.*\$4,750/.test(i)));
  setDiscount(q, 400);
  assert.equal((await world(q).p.checkQuote({}, seller)).readyToPublish, true);
});

test('totals of two combined choices pass verify-answer', async () => {
  const q = approved();
  saveItem(q, { name: 'Photo booth', pricing: 'flat', unitPrice: 500, includes: 'props', excludes: 'nothing' });
  setOptionGroup(q, { name: 'Extras', mode: 'any', items: 'Photo booth' });
  q.status = 'approved';
  const { s } = world(q);
  const r = await s.priceForSelection({ quoteId: 'Q-1001', choices: 'Music: DJ; Extras: Photo booth' });
  assert.equal(r.total, '$5,670');
  assert.equal(r.differenceVsDefault, '-$1,242');
  assert.equal((await s.verifyAnswer({ quoteId: 'Q-1001', draftAnswer: `DJ plus photo booth: ${r.total}, a difference of ${r.differenceVsDefault}.` })).valid, true);
});

test('a number keeps its meaning: "400 edited photos" does not approve "$400"', () => {
  const q = weddingComplete();
  assert.equal(checkNumbers('You get 400 edited photos.', q).valid, true);
  assert.equal(checkNumbers('I can give you a $400 discount.', q).valid, false);
  assert.equal(checkNumbers('I can give you 14% off.', q).valid, false);
  assert.equal(checkNumbers('Shirts in XXL.', q).valid, true);
});

test('identity comes only from the Forge context, and nothing works without it', async () => {
  const w = world(weddingComplete());
  const spoofed = await w.b.getNextQuestions({ quoteId: 'Q-1001', context: { accountId: 'demo-seller' } }, other);
  assert.match(spoofed.error, /another seller/);
  const anonymous = await w.b.getNextQuestions({ quoteId: 'Q-1001', context: { accountId: 'demo-seller' } }, {});
  assert.equal(anonymous.ok, false);
  assert.equal((await w.b.startQuote({ eventType: 'Wedding' }, {})).ok, false);
});

test('past prices are private to each seller and a "confirmed" price is checked', async () => {
  const w = world(weddingComplete());
  await w.p.publishQuote({}, seller);
  assert.equal((await w.p.approveQuote({}, seller)).ok, true);
  assert.equal((await w.b.suggestPrice({ itemName: 'Buffet' }, other)).found, false);
  assert.equal((await w.b.suggestPrice({ itemName: 'Buffet' }, seller)).unitPrice, 28);

  await w.b.startQuote({ eventType: 'Wedding', guests: 50, items: 'Buffet' }, seller);
  for (const bad of [{ unitPrice: 55, confirmedFromQuote: 'Q-1001' }, { unitPrice: 28, confirmedFromQuote: 'Q-0001' }]) {
    assert.equal((await w.b.saveLineItem({ itemName: 'Buffet', ...bad }, seller)).ok, false);
  }
  assert.equal((await w.b.saveLineItem({ itemName: 'Buffet', unitPrice: 28, confirmedFromQuote: 'q-1001' }, seller)).ok, true);
});

test('editing an approved quote says so and the page stops claiming approval', async () => {
  const w = world(approved());
  const r = await w.b.setQuoteTerms({ validityDays: 20 }, seller);
  assert.match(r.message, /already approved: it is a draft again/);
  assert.match(w.pages[0].storage, /Being revised by seller/);
  assert.doesNotMatch(w.pages[0].storage, /Approved by seller/);
  await w.b.setQuoteTerms({ validityDays: 21 }, seller);
  assert.equal(w.pages.length, 1);   // only the first edit touches the page
});

test('an unwanted item can be removed, also from the client choices', async () => {
  const w = world(weddingComplete());
  assert.equal((await w.b.removeLineItem({ itemName: 'band' }, seller)).ok, true);
  const q = await w.store.loadQuote('Q-1001');
  assert.deepEqual(q.optionGroups[0].itemIds, ['dj']);
  assert.deepEqual(q.optionGroups[0].defaults, ['dj']);
  assert.equal(totals(q).total, 5130);
  assert.equal((await w.b.removeLineItem({ itemName: 'Fireworks' }, seller)).ok, false);
});

test('Confluence problems are explained; a deleted page is published again', async () => {
  const q = Object.assign(weddingComplete(), { pageId: 'gone' });
  const w = world(q);
  w.failUpdates(Object.assign(new Error('Read page failed: 404'), { status: 404 }));
  assert.equal((await w.p.publishQuote({}, seller)).ok, true);
  assert.equal(w.pages[0].op, 'create');
  w.failUpdates(Object.assign(new Error('Update page failed: 403'), { status: 403 }));
  const r = await w.p.approveQuote({}, seller);
  assert.equal(r.ok, false);
  assert.match(r.error, /not allowed to write/);
  assert.equal((await w.store.loadQuote('Q-1001')).status, 'pending-approval');
});

test('buyers are told when a proposal has expired', async () => {
  const late = await world(approved(), { today: '2027-01-15' }).s.getApprovedOffer({ quoteId: 'Q-1001' });
  assert.equal(late.expired, true);
  assert.match(late.instructions, /expired on December 25, 2026/);
  assert.equal((await world(approved()).s.getApprovedOffer({ quoteId: 'Q-1001' })).expired, false);
});

test('an answer joins the offer only while the quote is approved; no buyer account id is stored', async () => {
  const w = world(approved());
  const { questionId } = await w.s.askSeller({ quoteId: 'Q-1001', question: 'Can we bring our own wine?' });
  assert.ok(!JSON.stringify([...w.m.values()]).includes('askedBy'));
  await w.b.setQuoteTerms({ validityDays: 20 }, seller);
  const r = await w.s.answerBuyerQuestion({ questionId, answer: 'Yes, no corkage fee.', addToOffer: true }, seller);
  assert.equal(r.ok, false);
  assert.match(r.error, /being revised/);
});
