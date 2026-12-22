// Expert Seller actions (buyer side) and the knowledge loop (seller side).
// The expert seller only reads APPROVED offers, never negotiates and never invents figures:
// prices come from the engine, unknown questions go back to the seller, and an answer only
// becomes knowledge when the seller approves it.
import { publicOffer, parseSelection } from './engine/offer.js';
import { totals, formatMoney, percent, validity } from './engine/quote.js';
import { checkNumbers } from './engine/validate.js';
import { audit } from './engine/audit.js';
import { renderQuote } from './engine/render.js';
import { addFaq, InputError } from './engine/ops.js';
import { accountIdOf } from './builder.js';
import { todayUTC } from './publisher.js';

export function makeSeller(store, confluence, { today = todayUTC } = {}) {
  async function approvedOffer(quoteId) {
    if (!quoteId) throw new InputError('I need the proposal reference (for example Q-1001). It is printed on the proposal.');
    const quote = await store.loadQuote(quoteId);
    if (!quote || quote.status !== 'approved') throw new InputError(`There is no approved proposal ${String(quoteId).toUpperCase()}. Ask for the reference printed on the proposal.`);
    return quote;
  }
  const fail = err => {
    if (err instanceof InputError) return { ok: false, error: err.message, instructions: 'Tell the buyer this in one sentence. Do not guess.' };
    throw err;
  };

  async function ownQuote(payload, context) {
    const accountId = accountIdOf(context);
    const id = payload?.quoteId || (await store.getActiveQuoteId(accountId));
    const quote = await store.loadQuote(id);
    if (!quote) throw new InputError('Quote not found.');
    if (quote.sellerAccountId && quote.sellerAccountId !== accountId) throw new InputError(`Quote ${quote.id} belongs to another seller.`);
    return quote;
  }

  return {
    // ---------- buyer side ----------
    async getApprovedOffer(payload) {
      try {
        const quote = await approvedOffer(payload.quoteId);
        const v = validity(quote);
        const expired = !!v && v.validUntilISO < today();
        return {
          ok: true, expired, offer: publicOffer(quote),
          instructions: (expired ? `This proposal expired on ${v.validUntil}: say so first, and that only the seller can renew it. ` : '')
            + 'Answer only from this offer. Copy figures exactly. If the answer is not here, call ask-seller.'
        };
      } catch (err) { return fail(err); }
    },

    async priceForSelection(payload) {
      try {
        const quote = await approvedOffer(payload.quoteId);
        const { selection, unknown } = parseSelection(quote, payload.choices);
        if (unknown.length) return { ok: false, error: `These are not choices in this proposal: ${unknown.join(', ')}.`, instructions: 'Tell the buyer which choices exist (clientChoices in get-approved-offer). Changes outside them go to the seller via ask-seller.' };
        const t = totals(quote, selection);
        const m = n => formatMoney(quote, n);
        const diff = t.total - totals(quote).total;
        return {
          ok: true, quoteId: quote.id,
          items: t.lines.map(l => `${l.name}: ${m(l.total)}`),
          total: m(t.total), differenceVsDefault: `${diff > 0 ? '+' : ''}${m(diff)}`, tax: m(t.tax), deposit: `${percent(t.depositRate)} = ${m(t.deposit)}`,
          balance: t.installments.count ? `${t.installments.count} installments of ${m(t.installments.amount)}` : m(t.remaining),
          instructions: 'Quote these figures exactly. They were calculated by the app.'
        };
      } catch (err) { return fail(err); }
    },

    async verifyAnswer(payload) {
      try {
        const quote = await approvedOffer(payload.quoteId);
        const r = checkNumbers(payload.draftAnswer, quote);
        return r.valid
          ? { ok: true, valid: true, instructions: 'Every figure matches the approved offer. You may send it.' }
          : { ok: true, valid: false, unknownFigures: r.unknown.map(u => u.text), instructions: 'These figures are not in the approved offer. Remove them, or get them from price-for-selection. Never send an unverified figure.' };
      } catch (err) { return fail(err); }
    },

    async askSeller(payload) {
      try {
        const quote = await approvedOffer(payload.quoteId);
        if (!payload.question) throw new InputError('What should I ask the seller?');
        const q = await store.saveQuestion({
          quoteId: quote.id,
          question: String(payload.question).trim(),
          buyer: payload.buyerName || null,
          context: payload.summary || null,
          status: 'open',
          askedAt: new Date().toISOString()
        });
        return { ok: true, questionId: q.id, instructions: `Tell the buyer you passed the question to ${quote.business?.name || 'the seller'} and they will confirm. Do not answer it yourself.` };
      } catch (err) { return fail(err); }
    },

    async saveClientChoice(payload) {
      try {
        const quote = await approvedOffer(payload.quoteId);
        const { selection, unknown } = parseSelection(quote, payload.choices);
        if (unknown.length || !Object.keys(selection).length) throw new InputError(`Not a choice in this proposal: ${unknown.join(', ') || payload.choices}.`);
        const t = totals(quote, selection);
        await store.saveChoice(quote.id, { selection, choices: payload.choices, buyer: payload.buyerName || null, total: t.total, at: new Date().toISOString() });
        return { ok: true, quoteId: quote.id, saved: payload.choices, total: formatMoney(quote, t.total), deposit: formatMoney(quote, t.deposit), instructions: 'Confirm the saved choice and its total to the buyer. The seller will see it.' };
      } catch (err) { return fail(err); }
    },

    // ---------- seller side: the knowledge loop ----------
    async listBuyerQuestions(payload, context) {
      try {
        const quote = await ownQuote(payload, context);
        const qs = await store.listQuestions(quote.id);
        const open = qs.filter(q => q.status === 'open');
        const choice = await store.getChoice(quote.id);
        return {
          ok: true, quoteId: quote.id,
          openQuestions: open.map(q => ({ questionId: q.id, question: q.question, buyer: q.buyer, askedAt: q.askedAt })),
          clientChoice: choice ? `${choice.choices} (total ${formatMoney(quote, choice.total)})` : null,
          instructions: open.length
            ? 'Show the seller each open question. For each, ask for their answer and whether it should become part of the offer for future buyers.'
            : 'No open buyer questions.'
        };
      } catch (err) { return fail(err); }
    },

    async answerBuyerQuestion(payload, context) {
      try {
        const q = await store.loadQuestion(payload.questionId);
        if (!q) throw new InputError(`Question ${payload.questionId} not found.`);
        const quote = await ownQuote({ ...payload, quoteId: q.quoteId }, context);
        if (!payload.answer) throw new InputError('What is your answer to the buyer?');
        q.status = 'answered';
        q.answer = String(payload.answer).trim();
        q.answeredAt = new Date().toISOString();
        let learned = false;
        if (payload.addToOffer === true) {
          if (quote.status !== 'approved') throw new InputError(`Quote ${quote.id} is being revised (status: ${quote.status}). Publish and approve it first, then add this answer to the offer.`);
          const candidate = structuredClone(quote);
          addFaq(candidate, { question: q.question, answer: q.answer, source: 'buyer-approved' });
          candidate.status = 'approved';   // the seller approved this answer explicitly: the offer stays approved
          const date = today();
          const rendered = renderQuote(candidate);
          const issues = audit(candidate, candidate.terms.issueDate || date, rendered.text).issues.map(i => i.detail);
          if (issues.length) return { ok: false, error: 'The answer was not added to the offer.', auditIssues: issues, instructions: 'Tell the seller what to change in the answer.' };
          if (quote.pageId) await confluence.updatePage({ id: quote.pageId, title: rendered.title, storage: rendered.storage });
          await store.saveQuote(candidate);
          learned = true;
        }
        await store.saveQuestion(q);
        return {
          ok: true, questionId: q.id, learned,
          instructions: learned
            ? 'Tell the seller the answer is now part of the approved offer (and its Confluence page): the expert seller will use it for every future buyer.'
            : 'Tell the seller the answer was recorded for this buyer only; it was not added to the offer.'
        };
      } catch (err) { return fail(err); }
    }
  };
}
