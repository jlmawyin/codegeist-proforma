// Forge function handlers. Each Rovo action in manifest.yml points to one export here.
import * as store from './store.js';
import { makeBuilder } from './builder.js';
import { makePublisher } from './publisher.js';
import * as confluence from './confluence.js';
import { makeSeller } from './seller.js';

const builder = makeBuilder(store, confluence);
const publisher = makePublisher(store, confluence);
const seller = makeSeller(store, confluence);

export const startQuote = (payload, context) => builder.startQuote(payload, context);
export const addLineItems = (payload, context) => builder.addLineItems(payload, context);
export const saveLineItem = (payload, context) => builder.saveLineItem(payload, context);
export const removeLineItem = (payload, context) => builder.removeLineItem(payload, context);
export const setEventDetails = (payload, context) => builder.setEventDetails(payload, context);
export const setQuoteTerms = (payload, context) => builder.setQuoteTerms(payload, context);
export const setClientOptions = (payload, context) => builder.setClientOptions(payload, context);
export const addBuyerFaq = (payload, context) => builder.addBuyerFaq(payload, context);
export const markInternalNames = (payload, context) => builder.markInternalNames(payload, context);
export const getNextQuestions = (payload, context) => builder.getNextQuestions(payload, context);
export const suggestPrice = (payload, context) => builder.suggestPrice(payload, context);
export const checkQuote = (payload, context) => publisher.checkQuote(payload, context);
export const publishQuote = (payload, context) => publisher.publishQuote(payload, context);
export const approveQuote = (payload, context) => publisher.approveQuote(payload, context);
export const getApprovedOffer = (payload, context) => seller.getApprovedOffer(payload, context);
export const priceForSelection = (payload, context) => seller.priceForSelection(payload, context);
export const verifyAnswer = (payload, context) => seller.verifyAnswer(payload, context);
export const askSeller = (payload, context) => seller.askSeller(payload, context);
export const saveClientChoice = (payload, context) => seller.saveClientChoice(payload, context);
export const listBuyerQuestions = (payload, context) => seller.listBuyerQuestions(payload, context);
export const answerBuyerQuestion = (payload, context) => seller.answerBuyerQuestion(payload, context);
