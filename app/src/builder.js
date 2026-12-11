// Quote Builder actions (seller side). Each action: parse inputs, apply a pure engine op,
// save, and return engine-computed figures plus the next questions the app wants asked.
import { emptyQuote, totals, lineTotal, formatMoney, PRICING, effectiveQuantity, slug, percent } from './engine/quote.js';
import { nextQuestions, BATCH } from './engine/checklist.js';
import { addItems, saveItem, setEvent, setTerms, setOptionGroup, addFaq, setDiscount, addInternalNames, InputError } from './engine/ops.js';

export function accountIdOf(payload, context) {
  return payload?.context?.accountId || context?.principal?.accountId || context?.accountId || 'unknown-user';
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

export function makeBuilder(store) {
  async function resolveQuote(payload, context) {
    const accountId = accountIdOf(payload, context);
    const id = payload?.quoteId || (await store.getActiveQuoteId(accountId));
    const quote = await store.loadQuote(id);
    if (!quote) throw new InputError(id ? `Quote ${id} was not found. Start a new quote first.` : 'There is no quote in progress. Start a new quote first.');
    if (quote.sellerAccountId && quote.sellerAccountId !== accountId) throw new InputError(`Quote ${quote.id} belongs to another seller.`);
    return quote;
  }

  async function mutate(payload, context, fn) {
    try {
      const quote = await resolveQuote(payload, context);
      const message = fn(quote);
      if (quote.status !== 'draft') { quote.status = 'draft'; delete quote.approvedAt; }
      await store.saveQuote(quote);
      return respond(quote, message);
    } catch (err) { return fail(err); }
  }

  return {
    async startQuote(payload, context) {
      try {
        const accountId = accountIdOf(payload, context);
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

    saveLineItem: (payload, context) => mutate(payload, context, quote => {
      const item = saveItem(quote, {
        name: payload.itemName, pricing: payload.pricing, unitPrice: payload.unitPrice, quantity: payload.quantity,
        includes: payload.includes, excludes: payload.excludes,
        priceSource: payload.confirmedFromQuote ? `confirmed-from:${payload.confirmedFromQuote}` : undefined,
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
      if (payload.noOptions === true || !payload.groupName) {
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

    // Proposes a price ONLY from previously approved quotes. The seller must confirm it.
    async suggestPrice(payload) {
      const name = slug(payload.itemName);
      const approved = await store.listApproved();
      const matches = approved
        .flatMap(q => q.items.filter(i => slug(i.name) === name && i.unitPrice != null).map(i => ({ ...i, quoteId: q.id, eventType: q.eventType, eventDate: q.eventDate, approvedAt: q.approvedAt })))
        .sort((a, b) => String(b.approvedAt).localeCompare(String(a.approvedAt)));
      if (!matches.length) {
        return { ok: true, found: false, instructions: `No approved quote has "${payload.itemName}". Ask the seller for the price. Do not suggest one.` };
      }
      const m = matches[0];
      return {
        ok: true, found: true, quoteId: m.quoteId, unitPrice: m.unitPrice, pricing: m.pricing,
        source: `${m.eventType || 'event'} on ${m.eventDate || 'unknown date'} (quote ${m.quoteId})`,
        instructions: `Ask: "In ${m.eventType || 'a previous event'} (${m.eventDate}, quote ${m.quoteId}) you charged $${m.unitPrice} ${PRICING[m.pricing]?.label || ''}. Keep it?" Save it only if the seller confirms, passing confirmedFromQuote=${m.quoteId}.`
      };
    }
  };
}

