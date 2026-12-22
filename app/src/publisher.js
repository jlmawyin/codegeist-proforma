// Check, publish and approve a quote. Publishing creates (or updates) a Confluence page that
// waits for the seller's approval. Nothing is published while data is missing, while a figure
// does not match the engine, or while the pre-send audit finds a problem.
import { nextQuestions } from './engine/checklist.js';
import { checkNumbers } from './engine/validate.js';
import { audit } from './engine/audit.js';
import { renderQuote } from './engine/render.js';
import { totals, formatMoney } from './engine/quote.js';
import { InputError } from './engine/ops.js';
import { accountIdOf } from './builder.js';

export const todayUTC = () => new Date().toISOString().slice(0, 10);

export function makePublisher(store, confluence, { today = todayUTC } = {}) {
  async function resolveQuote(payload, context) {
    const accountId = accountIdOf(context);
    const id = payload?.quoteId || (await store.getActiveQuoteId(accountId));
    const quote = await store.loadQuote(id);
    if (!quote) throw new InputError(id ? `Quote ${id} was not found.` : 'There is no quote in progress.');
    if (quote.sellerAccountId && quote.sellerAccountId !== accountId) throw new InputError(`Quote ${quote.id} belongs to another seller.`);
    return { quote, accountId };
  }

  // All three gates. Returns { ok, report, rendered }.
  function gates(quote, date) {
    const nq = nextQuestions(quote);
    const candidate = { ...quote, terms: { ...quote.terms, issueDate: date } };
    const report = { missingCount: nq.remaining, askNext: nq.next.map(q => q.question), numberProblems: [], auditIssues: [] };
    if (!nq.complete) return { ok: false, report };
    const rendered = renderQuote({ ...candidate, status: 'pending-approval' });
    const numbers = checkNumbers(rendered.text.join('\n'), candidate);
    report.numberProblems = numbers.unknown.map(u => `${u.text} (${u.kind})`).concat(numbers.placeholders ? ['unresolved placeholder'] : []);
    report.auditIssues = audit(candidate, date, rendered.text).issues.map(i => i.detail);
    return { ok: report.numberProblems.length === 0 && report.auditIssues.length === 0, report, rendered, candidate };
  }

  const fail = err => {
    if (err instanceof InputError) return { ok: false, error: err.message, instructions: 'Tell the seller what is needed. Do not guess.' };
    if (err.status) {   // Confluence said no: explain it instead of failing silently
      console.error(err.message);
      const why = /title/i.test(err.message) ? 'a page with the same title already exists in that space'
        : err.status === 404 ? 'the page or space no longer exists, or the app cannot see it'
        : err.status === 403 ? 'the app is not allowed to write in that space' : `it answered with error ${err.status}`;
      return { ok: false, error: `Confluence did not accept the page: ${why}. The quote is saved and was not published or approved.`, instructions: 'Tell the seller the reason. They can choose another space, or publish the quote again.' };
    }
    throw err;
  };

  return {
    async checkQuote(payload, context) {
      try {
        const { quote } = await resolveQuote(payload, context);
        const g = gates(quote, today());
        return {
          ok: true, quoteId: quote.id, readyToPublish: g.ok, ...g.report,
          instructions: g.ok
            ? 'All checks passed. Offer to publish the proposal to Confluence for the seller\'s approval.'
            : 'Tell the seller exactly which items block publishing (missing data first, then audit issues). Do not fix them yourself.'
        };
      } catch (err) { return fail(err); }
    },

    async publishQuote(payload, context) {
      try {
        const { quote, accountId } = await resolveQuote(payload, context);
        const date = today();
        const g = gates(quote, date);
        if (!g.ok) return { ok: false, quoteId: quote.id, published: false, ...g.report, instructions: 'Publishing was blocked. Tell the seller what to fix, one item at a time.' };

        const spaceKey = payload.spaceKey || payload.context?.confluence?.spaceKey || (await store.getSellerSpace(accountId));
        if (!spaceKey) return { ok: false, error: 'No Confluence space chosen.', instructions: 'Ask the seller for the key of the Confluence space where proposals should be published.' };
        const spaceId = await confluence.findSpaceId(spaceKey);
        if (!spaceId) return { ok: false, error: `Space ${spaceKey} was not found or the app cannot access it.`, instructions: 'Ask the seller for another space key.' };

        const content = { title: g.rendered.title, storage: g.rendered.storage };
        let page = null;
        if (quote.pageId) {
          try { page = await confluence.updatePage({ id: quote.pageId, ...content }); }
          catch (err) { if (err.status !== 404) throw err; }   // the page was deleted: publish a new one
        }
        page ??= await confluence.createPage({ spaceId, ...content });

        Object.assign(quote, { terms: g.candidate.terms, status: 'pending-approval', pageId: page.id, pageUrl: page.url, spaceKey, publishedAt: new Date().toISOString() });
        delete quote.approvedAt;
        quote.history.push({ at: quote.publishedAt, what: 'published' });
        await store.saveQuote(quote);
        await store.setSellerSpace(accountId, spaceKey);
        const t = totals(quote);
        return {
          ok: true, quoteId: quote.id, published: true, pageUrl: page.url, status: 'Awaiting seller approval',
          figures: `Total ${formatMoney(quote, t.total)}, deposit ${formatMoney(quote, t.deposit)}.`,
          instructions: 'Give the seller the page link. Say it waits for their approval and that the PDF comes from Confluence export. Do not approve on their behalf.'
        };
      } catch (err) { return fail(err); }
    },

    async approveQuote(payload, context) {
      try {
        const { quote } = await resolveQuote(payload, context);
        if (quote.status !== 'pending-approval' || !quote.pageId) {
          return { ok: false, error: `Quote ${quote.id} is not waiting for approval (status: ${quote.status}). Publish it first.` };
        }
        const date = today();
        // Re-run the gates with the original issue date: approving days later must not hide stale dates.
        const g = gates(quote, quote.terms.issueDate);
        const late = date > quote.terms.issueDate ? audit(quote, date).issues.filter(i => i.check === 'stale-date' && !/Issue date is/.test(i.detail)) : [];
        if (!g.ok || late.length) return { ok: false, ...g.report, auditIssues: [...g.report.auditIssues, ...late.map(i => i.detail)], instructions: 'Approval blocked. Tell the seller what to fix.' };

        quote.status = 'approved';
        quote.approvedAt = new Date().toISOString();
        const rendered = renderQuote(quote);
        await confluence.updatePage({ id: quote.pageId, title: rendered.title, storage: rendered.storage });
        quote.history.push({ at: quote.approvedAt, what: 'approved' });
        await store.saveQuote(quote);
        await store.indexApproved(quote);
        return { ok: true, quoteId: quote.id, status: 'Approved', pageUrl: quote.pageUrl, instructions: 'Confirm to the seller that the proposal is approved and is now the offer buyers can ask about.' };
      } catch (err) { return fail(err); }
    }
  };
}
