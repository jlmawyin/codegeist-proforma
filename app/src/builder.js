// Quote Builder actions (seller side). Each action: parse inputs, apply a pure engine op,
// save, and return engine-computed figures plus the next questions the app wants asked.
import { emptyQuote, totals, lineTotal, formatMoney, PRICING, effectiveQuantity, slug, percent } from './engine/quote.js';
import { nextQuestions, BATCH } from './engine/checklist.js';
import { addItems, saveItem, removeItem, setEvent, setTerms, setOptionGroup, addFaq, setDiscount, addInternalNames, parseMoney, InputError } from './engine/ops.js';
import { renderQuote } from './engine/render.js';

// Who is calling. Only the context Forge builds is trusted: the payload carries values extracted by
// the AI (or sent by an MCP client), so it must never decide whose quotes can be read or edited.
export function accountIdOf(context) {
  const id = context?.principal?.accountId || context?.accountId;
  if (!id) throw new InputError('Your Atlassian account could not be identified, so no quote was opened.');
  return id;
}

// Text the agent must relay. Figures come only from the engine.
function figures(quote) {
  const t = totals(quote);
  const priced = t.lines.filter(l => l.total != null);
  const lines = priced.map(l => `${l.name}: ${formatMoney(quote, l.unitPrice)} ${PRICING[l.pricing]?.label || ''} x ${l.quantity} = ${formatMoney(quote, l.total)}`);
  const summary = t.complete
    ? `Subtotal ${formatMoney(quote, t.subtotal)}${t.discount ? `, discount ${formatMoney(quote, -t.discount)}` : ''}, ${t.taxName || 'tax'} ${percent(t.taxRate)} ${formatMoney(quote, t.tax)}, total ${formatMoney(quote, t.total)}.`
    : `Running subtotal of priced items: ${formatMoney(quote, t.subtotal)} (not final: some items have no price yet).`;
  return { lines, summary, totals: t };
}

function respond(quote, message) {
  const nq = nextQuestions(quote);
  const f = figures(quote);
  return {
    ok: true,
    quoteId: quote.id,
    message,
    pricedLines: f.lines,
    figures: f.summary,
    complete: nq.complete,
    missingCount: nq.remaining,
    askNext: nq.next.map(q => q.hint ? `${q.question} (${q.hint})` : q.question),
    instructions: nq.complete
      ? 'All required data is complete. Offer to run check-quote, then publish it for the seller\'s approval.'
      : `Ask the seller ONLY the askNext questions (at most ${BATCH}), in order. Do not invent or estimate any price. Quote figures exactly as given above.`
  };
}

function fail(err) {
  if (err instanceof InputError) return { ok: false, error: err.message, instructions: 'Ask the seller to clarify this value. Do not guess it.' };
  throw err;
}

export function makeBuilder(store, confluence = null) {
  async function resolveQuote(payload, context) {
    const accountId = accountIdOf(context);
    const id = payload?.quoteId || (await store.getActiveQuoteId(accountId));
    const quote = await store.loadQuote(id);
    if (!quote) throw new InputError(id ? `Quote ${id} was not found. Start a new quote first.` : 'There is no quote in progress. Start a new quote first.');
    if (quote.sellerAccountId && quote.sellerAccountId !== accountId) throw new InputError(`Quote ${quote.id} belongs to another seller.`);
    return quote;
  }

  async function mutate(payload, context, fn) {
    try {
      const quote = await resolveQuote(payload, context);
      const before = structuredClone(quote);
      let message = await fn(quote);
      quote.status = 'draft';
      delete quote.approvedAt;
      await store.saveQuote(quote);
      if (before.status !== 'draft') {
        message += ` This quote was already ${before.status === 'approved' ? 'approved' : 'published'}: it is a draft again, and buyers cannot ask about it until the seller publishes and approves it again.`;
        await markPageAsRevised(before);
      }
      return respond(quote, message);
    } catch (err) { return fail(err); }
  }

  // A page must not keep saying "Approved by seller" while the seller is changing the quote.
  async function markPageAsRevised(before) {
    if (!confluence || !before.pageId) return;
    try {
      const page = renderQuote({ ...before, status: 'revision' });
      await confluence.updatePage({ id: before.pageId, title: page.title, storage: page.storage });
    } catch (err) {
      console.error(`Could not mark the page of ${before.id} as revised: ${err.message}`);   // the edit itself is saved
    }
  }

  const approvedPrices = async (accountId, itemName) => (await store.listApproved(accountId))
    .flatMap(q => q.items.filter(i => slug(i.name) === slug(itemName) && i.unitPrice != null)
      .map(i => ({ ...i, quoteId: q.id, currency: q.currency || 'USD', eventType: q.eventType, eventDate: q.eventDate, approvedAt: q.approvedAt })))
    .sort((a, b) => String(b.approvedAt).localeCompare(String(a.approvedAt)));

  return {
    async startQuote(payload, context) {
      try {
        const accountId = accountIdOf(context);
        const quote = emptyQuote({ id: await store.nextQuoteId(), sellerAccountId: accountId, business: payload.businessName });
        setEvent(quote, { clientName: payload.clientName, eventType: payload.eventType, eventDate: payload.eventDate, guests: payload.guests });
        const added = payload.items ? addItems(quote, payload.items) : [];
        await store.saveQuote(quote);
        await store.setActiveQuoteId(accountId, quote.id);
        return respond(quote, `Quote ${quote.id} started${added.length ? ` with ${added.join(', ')}` : ''}. No prices were set: only the seller sets prices.`);
      } catch (err) { return fail(err); }
    },

    addLineItems: (payload, context) => mutate(payload, context, quote => {
      const added = addItems(quote, payload.items);
      return added.length ? `Added ${added.join(', ')} (no prices yet).` : 'Those items were already in the quote.';
    }),

    removeLineItem: (payload, context) => mutate(payload, context, quote =>
      `Removed "${removeItem(quote, payload.itemName).name}" from the quote.`),

    saveLineItem: (payload, context) => mutate(payload, context, async quote => {
      // "The seller confirmed the price of quote X" is checked, not believed.
      if (payload.confirmedFromQuote && payload.unitPrice != null) {
        const ref = String(payload.confirmedFromQuote).trim().toUpperCase();
        const price = parseMoney(payload.unitPrice, 'unitPrice');
        const known = (await approvedPrices(accountIdOf(context), payload.itemName)).find(p => p.quoteId === ref);
        if (known?.unitPrice !== price) throw new InputError(`${ref} has no approved price of ${formatMoney(quote, price)} for "${payload.itemName}". Ask the seller for the price.`);
      }
      const item = saveItem(quote, {
        name: payload.itemName, pricing: payload.pricing, unitPrice: payload.unitPrice, quantity: payload.quantity,
        includes: payload.includes, excludes: payload.excludes,
        priceSource: payload.confirmedFromQuote ? `confirmed-from:${String(payload.confirmedFromQuote).trim().toUpperCase()}` : undefined,
        supplier: payload.internalSupplier
      });
      const total = lineTotal(quote, item);
      const qty = effectiveQuantity(quote, item);
      return total != null
        ? `Saved "${item.name}". The app calculated: ${formatMoney(quote, item.unitPrice)} ${PRICING[item.pricing]?.label || ''} x ${qty} = ${formatMoney(quote, total)}.`
        : `Saved "${item.name}".`;
    }),

    setEventDetails: (payload, context) => mutate(payload, context, quote => {
      setEvent(quote, payload);
      return 'Event details saved.';
    }),

    setQuoteTerms: (payload, context) => mutate(payload, context, quote => {
      setTerms(quote, payload);
      if (payload.discount != null && payload.discount !== '') setDiscount(quote, payload.discount);
      return 'Terms saved.';
    }),

    setClientOptions: (payload, context) => mutate(payload, context, quote => {
      if (!payload.groupName) {
        // Never read a missing name as "no options": band AND DJ would both be charged.
        if (payload.noOptions !== true && payload.noOptions !== 'true') throw new InputError('What is this choice called (for example Music), and which items can the client pick from?');
        setOptionGroup(quote, {});
        return 'Recorded: the client cannot choose alternatives; the package is fixed.';
      }
      setOptionGroup(quote, { name: payload.groupName, mode: payload.mode, items: payload.items, defaultItem: payload.defaultItem, description: payload.description });
      return `Client choice "${payload.groupName}" saved.`;
    }),

    addBuyerFaq: (payload, context) => mutate(payload, context, quote => {
      addFaq(quote, { question: payload.question, answer: payload.answer });
      return 'FAQ saved with the seller\'s answer.';
    }),

    markInternalNames: (payload, context) => mutate(payload, context, quote => {
      addInternalNames(quote, payload.names);
      return 'Internal names recorded. The audit will block them from client-facing text.';
    }),

    async getNextQuestions(payload, context) {
      try { return respond(await resolveQuote(payload, context), 'Current status of the quote.'); } catch (err) { return fail(err); }
    },

    // Proposes a price ONLY from this seller's own approved quotes. The seller must confirm it.
    async suggestPrice(payload, context) {
      let matches;
      try { matches = await approvedPrices(accountIdOf(context), payload.itemName); } catch (err) { return fail(err); }
      if (!matches.length) {
        return { ok: true, found: false, instructions: `No approved quote has "${payload.itemName}". Ask the seller for the price. Do not suggest one.` };
      }
      const m = matches[0];
      return {
        ok: true, found: true, quoteId: m.quoteId, unitPrice: m.unitPrice, pricing: m.pricing,
        source: `${m.eventType || 'event'} on ${m.eventDate || 'unknown date'} (quote ${m.quoteId})`,
        instructions: `Ask: "In ${m.eventType || 'a previous event'} (${m.eventDate}, quote ${m.quoteId}) you charged ${formatMoney(m, m.unitPrice)} ${PRICING[m.pricing]?.label || ''}. Keep it?" Save it only if the seller confirms, passing confirmedFromQuote=${m.quoteId}.`
      };
    }
  };
}

