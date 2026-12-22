# Devpost submission draft (English) – Quote Agents

**Category:** Apps for Business Teams
**Bonus prizes to mark:** Best Agents (Rovo) · Best app with Atlassian MCP
**App ID:** `ed953895-71c2-40af-9d74-53992f96a9f3`
**Tagline (≤ 200 chars):** Two Rovo agents on one approved offer: one builds the proposal with the seller, the other explains it to buyers. The app does all the math, and every price comes from the seller.

## Inspiration
In consultative sales (weddings, events, renovations, custom furniture), a proposal is context that has already been decided: prices, inclusions, terms. Today that context gets lost. Sellers retype it, buyers ask the same questions again, and a generic AI assistant will happily make up a discount or a total. We wanted AI that speeds up quoting while the numbers stay in the hands of the seller and of plain, tested code.

## What it does
**Quote Builder** (for the seller), in Rovo chat in Confluence:
- Turns "a wedding for 100 guests: photographer, buffet, band, DJ" into a structured quote.
- **The app decides what is missing, and the agent only asks.** A deterministic checklist covers prices, quantities, what is and is not included, client choices (band *or* DJ), deposit, installments, validity, tax, change and cancellation policies, and buyer FAQs. The app hands the agent three questions at a time and refuses to publish while anything is missing.
- **Prices come from the seller.** The agent may only propose a price from the seller's own approved quotes ("you charged $28 per guest in Q-1001, keep it?"). When it saves one, the app checks that the cited quote really has that price.
- Every total is computed by a deterministic engine in a Forge function: line totals, tax, deposit, installments, and the total for each client option.
- **Nothing is published until it passes the checks.** The data must be complete, every figure on the page must match the engine, and an audit looks for stale dates, conditions stated twice, excessive discounts and leaked internal names (suppliers, staff).
- Publishes the proposal as a **Confluence page "Awaiting seller approval"**. When the seller approves, the page turns green and becomes the decided offer. If the seller edits it later, the page says so until it is approved again.

**Expert Seller** (for the team that answers buyers, or a buyer with access to the site):
- Loads the *approved* offer only, explains it, compares options and prices any combination through the engine ("the DJ instead of the band saves $1,782").
- Its instructions require it to check each draft answer with the `verify-answer` action, which flags any amount or percentage that is not in the approved offer.
- Does not negotiate. Anything the offer does not answer (for example "can we bring our own wine?") becomes an open question for the seller.
- Saves the option the buyer chose, with its total.

**Knowledge loop:** the seller sees buyer questions in Quote Builder and answers them. Only when the seller says so does the answer become part of the offer: it is added to the approved Confluence page and the Expert Seller uses it from then on. **The offer only grows with what the seller approves.**

## How it meets the technology requirement
Quote Agents is built entirely on **Forge** and integrates with **Rovo** and **Confluence**:
- two `rovo:agent` modules and 21 `action` modules, each backed by a Forge function (Node.js 22);
- one `rovo:mcp` module;
- Forge Key-Value Store for quotes, questions and choices;
- Confluence REST API v2 to create and update the proposal page.

It makes no external calls and uses no third-party LLM.

## Bonus: Best Agents (Rovo)
Two agents with separate jobs share one source of truth. Neither talks to the other: the approved offer is the hand-off. Quote Builder can change a quote but never approves it on its own. Expert Seller can only read approved offers, record a question or save a choice.

## Bonus: Best app with Atlassian MCP
The same 21 actions are exposed as tools through a `rovo:mcp` server. An agent made in Rovo Studio, or an MCP client the admin allows, gets the same checklist, engine and checks, with the caller's identity taken from Forge and not from the tool arguments.

## How we built it
- A pure, dependency-free engine (`quote`, `checklist`, `validate`, `audit`, `render`, `offer`), separate from Forge, with 37 `node:test` tests on fictional data.
- Agents get pre-formatted figures from the engine and are instructed to copy them. The validator checks every page before it is published.
- Rovo asks the user to confirm the actions that create or change data, so a person approves each save.

## Challenges
- On our test site, the Jira Service Management help center's Rovo agent setting listed only agents built in Rovo Studio, not packaged Forge agents. We exposed the actions through `rovo:mcp` so a Studio agent can reuse them, and designed the Expert Seller to be useful to the sales team in Rovo chat.
- Making the validator strict about money without blocking harmless numbers. "400 edited photos" is fine; "$400 off" is not.
- Small ambiguities become wrong totals. "A flat fee of $1,200, 8 hours of coverage" must not become 8 × $1,200, and "tax: 1" must not become 100%. When a value is ambiguous, the app asks again.

## Accomplishments
- The full loop works: interview, complete quote, checked publishing, approval, buyer Q&A, and an approved answer that joins the offer.
- Every amount on the published page comes from the engine and is checked again before publishing.

## What we learned
Rovo agents are strongest when the app owns the facts and the agent owns the conversation.

## What's next
A help center agent for external buyers who do not have a Confluence account, multi-currency, and a Marketplace listing.

## Built with
forge, rovo, confluence, javascript, node.js, mcp

## Links
- Installation link: https://developer.atlassian.com/console/install/ed953895-71c2-40af-9d74-53992f96a9f3?signature=AYABeNvfa%2B1jIoi%2FMOkh4bWHIBAAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBgb9Gk5aGrNTNIsLpHU5ixQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLDJgUBYaugLBUbuAAIBEIA77wi4DJVTGK%2FU2FdShtMR%2Bvqxni4S8OuttHfUfxJ7AdlQotVp56UhqrDZetcyViFYZfqzyJ3KCZa%2BjGQAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgE777NFbzbbYYzFlZlF9xDRAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMVgkY1VzL1O1mbhU4AgEQgDs%2BOO7jGURifDkh7NjFG001csh%2BxT05B8gzYAl18jBqJOYor9YfPYTtA2s%2BXG0VyYM5z4UC1hdrikySEQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAd5S6ocdzQ940yw9f0zXxSUAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzEYH82RQKaIW%2BzKXcCARCAO3%2BqQkt639CwGj0b1JoSxyZyLdAVyZmZQeTTcGkSaIRwAg9Xv8sLuGfV%2F3CI3pnp14v2GxejNX70prWeAgAAAAAMAAAQAAAAAAAAAAAAAAAAAOQ5e6He1m9d%2B7uKvvGz47H%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKuuK7hUZPj7atbPQGMQX8NLuL%2Bme3wZoY5%2FGtKq8tICQXEeF3y9DGIpFcbsfwQqUbv5IdG%2FLwxY7Yo%2FDnyVfgjDqw%3D&product=confluence
- Setup instructions: https://github.com/jlmawyin/codegeist-proforma/blob/main/docs/INSTALL.md (also paste it into the "Installation instructions" field)
- Source code: https://github.com/jlmawyin/codegeist-proforma
- Video: YOUTUBE_LINK_HERE
