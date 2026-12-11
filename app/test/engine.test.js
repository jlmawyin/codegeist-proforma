import { test } from 'node:test';
import assert from 'node:assert/strict';
import { totals, alternatives, lineTotal, findItem, validity } from '../src/engine/quote.js';
import { missingFields, nextQuestions } from '../src/engine/checklist.js';
import { checkNumbers } from '../src/engine/validate.js';
import { audit } from '../src/engine/audit.js';
import { saveItem, setOptionGroup, addInternalNames, InputError, parseRate, parseMoney, parseList } from '../src/engine/ops.js';
import { weddingDraft, weddingComplete, TODAY } from './fixtures.js';

test('a new wedding draft asks for missing data three at a time', () => {
  const q = weddingDraft();
  const { next, remaining, complete } = nextQuestions(q);
  assert.equal(complete, false);
  assert.equal(next.length, 3);
  assert.ok(remaining > 10);
  assert.deepEqual(next.map(n => n.key), ['client.name', 'event.date', 'items.photographer.pricing']);
});

test('the app computes line totals; per-guest items follow the guest count', () => {
  const q = weddingDraft();
  saveItem(q, { name: 'buffet', pricing: 'per guest', unitPrice: '$28' });
  const buffet = findItem(q, 'Buffet');
  assert.equal(buffet.unitPrice, 28);
  assert.equal(buffet.priceSource, 'seller');
  assert.equal(lineTotal(q, buffet), 2800);
  // price no longer missing for buffet, but includes/excludes are
  const keys = missingFields(q).map(m => m.key);
  assert.ok(!keys.includes('items.buffet.unitPrice'));
  assert.ok(keys.includes('items.buffet.includes'));
});

test('cannot finish while a required field is missing', () => {
  const q = weddingComplete();
  assert.equal(nextQuestions(q).complete, true, JSON.stringify(missingFields(q)));
  q.terms.cancellationPolicy = '';
  assert.equal(nextQuestions(q).complete, false);
  assert.equal(nextQuestions(q).next[0].key, 'terms.cancellationPolicy');
});

test('totals, tax, deposit and installments are deterministic', () => {
  const q = weddingComplete();
  const t = totals(q);
  // Photographer 1200 + Buffet 2800 + Band 2400 (DJ is the alternative) = 6400
  assert.equal(t.subtotal, 6400);
  assert.equal(t.tax, 512);
  assert.equal(t.total, 6912);
  assert.equal(t.deposit, 2073.6);
  assert.equal(t.remaining, 4838.4);
  assert.deepEqual(t.installments, { count: 2, amount: 2419.2, last: 2419.2 });
  const alts = alternatives(q);
  const dj = alts.find(a => a.label === 'Music: DJ');
  assert.equal(dj.totals.subtotal, 4750); // 1200 + 2800 + 750
  assert.equal(validity(q).validUntilISO, '2026-12-25');
});

test('validator accepts engine figures and rejects invented ones', () => {
  const q = weddingComplete();
  assert.equal(checkNumbers('The buffet is $28 per guest for 100 guests: $2,800. Total with sales tax: $6,912.', q).valid, true);
  assert.equal(checkNumbers('Choosing the DJ instead of the band saves $1,782 on the total.', q).valid, true);
  assert.equal(checkNumbers('A 30% deposit of $2,073.60 books the date.', q).valid, true);
  const bad = checkNumbers('The buffet is $30 per guest and we can give you a 10% discount.', q);
  assert.equal(bad.valid, false);
  assert.deepEqual(bad.unknown.map(u => u.text), ['30', '10']);
  assert.equal(checkNumbers('Price: {{offer.total}}', q).valid, false);
});

test('audit flags stale dates, repeated conditions and internal names', () => {
  const q = weddingComplete();
  assert.equal(audit(q, TODAY).passed, true, JSON.stringify(audit(q, TODAY).issues));

  const stale = weddingComplete();
  stale.terms.issueDate = '2026-11-02';
  stale.faqs[0].answer += ' Offer valid until October 31, 2026.';
  const s = audit(stale, TODAY);
  assert.ok(s.issues.some(i => /Issue date is 2026-11-02/.test(i.detail)));
  assert.ok(s.issues.some(i => /October 31, 2026/.test(i.detail)));

  const rep = weddingComplete();
  rep.terms.cancellationPolicy = rep.terms.changePolicy;
  assert.ok(audit(rep, TODAY).issues.some(i => i.check === 'repeated-condition'));

  const leak = weddingComplete();
  addInternalNames(leak, 'Rivera Catering');
  saveItem(leak, { name: 'Buffet', supplier: 'Rivera Catering', includes: 'three mains by Rivera Catering; dessert table' });
  assert.ok(audit(leak, TODAY).issues.some(i => i.check === 'internal-name' && /Rivera Catering/.test(i.detail)));
});

test('input parsing is strict', () => {
  assert.equal(parseRate('30%'), 0.3);
  assert.equal(parseRate(0.08), 0.08);
  assert.equal(parseMoney('$1,250.50'), 1250.5);
  assert.deepEqual(parseList('nothing'), []);
  assert.throws(() => parseMoney('about thirty'), InputError);
  const q = weddingDraft();
  assert.throws(() => setOptionGroup(q, { name: 'Music', items: '' }), InputError);
});
