// Demo data: a FICTIONAL event company and client. Never real customer data.
import { emptyQuote } from '../src/engine/quote.js';
import { addItems, saveItem, setEvent, setTerms, setOptionGroup, addFaq } from '../src/engine/ops.js';

export const TODAY = '2026-12-10';

export function weddingDraft() {
  const q = emptyQuote({ id: 'Q-1001', business: 'Marigold Lane Events (demo)', sellerAccountId: 'demo-seller' });
  setEvent(q, { eventType: 'Wedding reception', guests: 100 });
  addItems(q, 'Photographer, Buffet, Band, DJ');
  return q;
}

export function weddingComplete() {
  const q = weddingDraft();
  setEvent(q, { clientName: 'Ana & Leo (demo couple)', eventDate: '2027-03-20' });
  saveItem(q, { name: 'Photographer', pricing: 'flat', unitPrice: 1200, includes: '8 hours of coverage; online gallery with 400 edited photos', excludes: 'printed album' });
  saveItem(q, { name: 'Buffet', pricing: 'per guest', unitPrice: '$28', includes: 'three mains; two sides; dessert table; soft drinks', excludes: 'alcoholic beverages' });
  saveItem(q, { name: 'Band', pricing: 'flat', unitPrice: '2,400', includes: '4-piece band; 3 sets of 45 minutes; sound system', excludes: 'nothing' });
  saveItem(q, { name: 'DJ', pricing: 'per hour', unitPrice: 150, quantity: 5, includes: 'DJ booth; lights; playlist meeting', excludes: 'nothing' });
  setOptionGroup(q, { name: 'Music', mode: 'one', items: 'Band; DJ', defaultItem: 'Band' });
  setTerms(q, {
    depositRate: '30%', installments: 2, validityDays: 15, taxName: 'Sales tax', taxRate: 8,
    changePolicy: 'Guest count can change up to 14 days before the event; the buffet is recalculated per guest.',
    cancellationPolicy: 'Cancellations more than 60 days before the event get the deposit back minus a processing fee.'
  });
  q.terms.issueDate = TODAY;
  addFaq(q, { question: 'Can you handle dietary restrictions?', answer: 'Yes. Vegetarian and gluten-free plates are included at no extra cost if we know 14 days ahead.' });
  addFaq(q, { question: 'How long does setup take?', answer: 'We arrive three hours before the guests to set up the buffet and the music.' });
  addFaq(q, { question: 'What happens if the party runs late?', answer: 'Overtime for the band or DJ is billed per extra hour at the same hourly rate.' });
  return q;
}
