// Forge function handlers. Each Rovo action in manifest.yml points to one export here.
import * as store from './store.js';
import { makeBuilder } from './builder.js';

const builder = makeBuilder(store);

export const startQuote = (payload, context) => builder.startQuote(payload, context);
export const addLineItems = (payload, context) => builder.addLineItems(payload, context);
export const saveLineItem = (payload, context) => builder.saveLineItem(payload, context);
export const setEventDetails = (payload, context) => builder.setEventDetails(payload, context);
export const setQuoteTerms = (payload, context) => builder.setQuoteTerms(payload, context);
export const setClientOptions = (payload, context) => builder.setClientOptions(payload, context);
export const addBuyerFaq = (payload, context) => builder.addBuyerFaq(payload, context);
export const markInternalNames = (payload, context) => builder.markInternalNames(payload, context);
export const getNextQuestions = (payload, context) => builder.getNextQuestions(payload, context);
export const suggestPrice = (payload, context) => builder.suggestPrice(payload, context);
