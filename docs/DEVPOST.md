# Devpost submission draft (English) – Quote Agents

**Category:** Business Teams
**Bonus prizes to mark:** Rovo agents (rovo:agent + actions) · Atlassian MCP (rovo:mcp)
**Tagline (≤ 200 chars):** Two Rovo agents on one approved offer: one builds the proposal with the seller, the other explains it to buyers. Neither can invent a price.

## Inspiration
In consultative sales (weddings, events, renovations, custom furniture), a proposal is the context that has already been decided: prices, inclusions, terms. Today that context gets lost. Sellers retype it, buyers ask the same questions again, and generic AI happily makes up a discount or a total. We wanted AI that speeds up quoting while being structurally unable to invent numbers.

## What it does
**Quote Builder** (for the seller), in Rovo chat in Confluence:
- Turns "a wedding for 100 guests: photographer, buffet, band, DJ" into a structured quote.
- **The app decides what is missing, and the agent only asks.** A deterministic checklist covers prices, quantities, what is and is not included, client choices (band *or* DJ), deposit, installments, validity, tax, change and cancellation policies, and buyer FAQs. The agent asks three questions at a time and cannot finish while anything is missing.
- **The agent never sets prices.** It can only propose a price from a previously approved quote ("you charged $28 per guest in Q-1001, keep it?"), and the seller confirms.
- Every total is computed by a deterministic engine in a Forge function: line totals, tax, deposit, installments, and the total for each client option.
- Before publishing, three gates run. The data must be complete. A number validator checks that every figure on the page matches the engine. A pre-send audit looks for stale dates, conditions stated twice and leaked internal names (suppliers, staff).
- Publishes the proposal as a **Confluence page "Awaiting seller approval"**. The PDF comes from Confluence's own export. When the seller approves, the page turns green and becomes the decided offer.

**Expert Seller** (for the buyer, or for the seller drafting replies):
- Loads the *approved* offer only, explains it, compares options and prices any combination through the engine ("the DJ instead of the band saves $1,782").
- Its instructions require it to check each draft answer with the `verify-answer` action, which rejects any figure that is not in the approved offer.
- Does not negotiate. Anything the offer does not answer (for example "can we bring our own wine?") becomes an open question for the seller.
- Saves the option the buyer chose, with its total.

**Knowledge loop:** the seller sees buyer questions in Quote Builder and answers them. Only when the seller says so does the answer become part of the offer: it is added to the approved Confluence page and the Expert Seller uses it for every future buyer. **The agent learns only what the seller approves.**

**MCP:** the same 20 actions are exposed through a `rovo:mcp` server, so agents built in Rovo Studio (for example a Jira Service Management help center agent) can use the same engine.

## How we built it
- Forge app (Node.js 22 runtime) with two `rovo:agent` modules, 20 `action` modules, one `rovo:mcp` module and Forge KVS storage. It runs on Atlassian, with no external calls and no third-party LLM (eligible for Runs on Atlassian).
- A pure, dependency-free engine (`quote`, `checklist`, `validate`, `audit`, `render`, `offer`) with 22 `node:test` tests on fictional data.
- Agents get pre-formatted figures from the engine and are instructed to copy them. The validator enforces this on every published page and every buyer answer.
- Confluence REST v2 to create and update the proposal page in storage format, including a status lozenge.
- Rovo asks the user to confirm every action that creates or changes data, so a human approves each save.

## Challenges
- On our test site, the JSM help center's Rovo agent setting listed no packaged Forge agents, only agents built in Rovo Studio, and it serves only customers signed in with an Atlassian account. We exposed the actions through `rovo:mcp` so a Studio agent can reuse them, and built the Expert Seller so it also works for the seller in Rovo chat.
- Making the validator strict about money without blocking harmless numbers. Amounts with a currency symbol must match the engine exactly. Percentages must match the terms. Small counts and the quote reference are allowed.

## Accomplishments
- The full loop works end to end on a live site: interview, complete quote, gated publish, approval, buyer Q&A with exact figures, and an approved answer that becomes knowledge.
- No figure in the demo was produced by the language model.

## What we learned
Rovo agents are strongest when the app owns the facts and the agent owns the conversation.

## What's next
A JSM help center service agent wired to the MCP tools, multi-currency, and a Marketplace listing.

## Built with
forge, rovo, confluence, javascript, node.js, mcp

## Links
- Installation link: https://developer.atlassian.com/console/install/ed953895-71c2-40af-9d74-53992f96a9f3?signature=AYABeNvfa%2B1jIoi%2FMOkh4bWHIBAAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBgb9Gk5aGrNTNIsLpHU5ixQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLDJgUBYaugLBUbuAAIBEIA77wi4DJVTGK%2FU2FdShtMR%2Bvqxni4S8OuttHfUfxJ7AdlQotVp56UhqrDZetcyViFYZfqzyJ3KCZa%2BjGQAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgE777NFbzbbYYzFlZlF9xDRAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMVgkY1VzL1O1mbhU4AgEQgDs%2BOO7jGURifDkh7NjFG001csh%2BxT05B8gzYAl18jBqJOYor9YfPYTtA2s%2BXG0VyYM5z4UC1hdrikySEQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAd5S6ocdzQ940yw9f0zXxSUAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzEYH82RQKaIW%2BzKXcCARCAO3%2BqQkt639CwGj0b1JoSxyZyLdAVyZmZQeTTcGkSaIRwAg9Xv8sLuGfV%2F3CI3pnp14v2GxejNX70prWeAgAAAAAMAAAQAAAAAAAAAAAAAAAAAOQ5e6He1m9d%2B7uKvvGz47H%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKuuK7hUZPj7atbPQGMQX8NLuL%2Bme3wZoY5%2FGtKq8tICQXEeF3y9DGIpFcbsfwQqUbv5IdG%2FLwxY7Yo%2FDnyVfgjDqw%3D&product=confluence
- Setup instructions: https://github.com/jlmawyin/codegeist-proforma/blob/main/docs/INSTALL.md (also paste it into the "Installation instructions" field)
- Source code: https://github.com/jlmawyin/codegeist-proforma
- Video: YOUTUBE_LINK_HERE
