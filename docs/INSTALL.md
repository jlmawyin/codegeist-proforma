# Quote Agents – installation and setup

Quote Agents is a Forge app for Confluence with two Rovo agents that work on the same approved offer:

- **Quote Builder** (for sellers) interviews the seller, lets the app decide what is still missing, and publishes a complete proposal as a Confluence page that waits for the seller's approval.
- **Expert Seller** (for buyers, or for the seller drafting replies to a buyer) explains an approved proposal with exact, app-calculated figures. It never negotiates. Questions the offer does not answer go back to the seller.

All amounts are calculated by a deterministic engine inside a Forge function. The AI never sets or computes a price.

## Requirements
- A Confluence Cloud site with **Rovo** enabled (Rovo chat available in Confluence).
- Permission to install apps on the site (site or Confluence admin).
- At least one Confluence space where proposals will be published (for example a "Sales" space).

## Install
1. Open the [installation link](https://developer.atlassian.com/console/install/ed953895-71c2-40af-9d74-53992f96a9f3?signature=AYABeNvfa%2B1jIoi%2FMOkh4bWHIBAAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBgb9Gk5aGrNTNIsLpHU5ixQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLDJgUBYaugLBUbuAAIBEIA77wi4DJVTGK%2FU2FdShtMR%2Bvqxni4S8OuttHfUfxJ7AdlQotVp56UhqrDZetcyViFYZfqzyJ3KCZa%2BjGQAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgE777NFbzbbYYzFlZlF9xDRAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMVgkY1VzL1O1mbhU4AgEQgDs%2BOO7jGURifDkh7NjFG001csh%2BxT05B8gzYAl18jBqJOYor9YfPYTtA2s%2BXG0VyYM5z4UC1hdrikySEQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAd5S6ocdzQ940yw9f0zXxSUAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzEYH82RQKaIW%2BzKXcCARCAO3%2BqQkt639CwGj0b1JoSxyZyLdAVyZmZQeTTcGkSaIRwAg9Xv8sLuGfV%2F3CI3pnp14v2GxejNX70prWeAgAAAAAMAAAQAAAAAAAAAAAAAAAAAOQ5e6He1m9d%2B7uKvvGz47H%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKuuK7hUZPj7atbPQGMQX8NLuL%2Bme3wZoY5%2FGtKq8tICQXEeF3y9DGIpFcbsfwQqUbv5IdG%2FLwxY7Yo%2FDnyVfgjDqw%3D&product=confluence).
2. Choose your site and **Confluence**, then accept the requested permissions:
   - `storage:app`: stores quotes, buyer questions and choices in Forge storage, on Atlassian.
   - `read:space:confluence`: finds the space you choose for proposals.
   - `read:page:confluence` and `write:page:confluence`: create and update the proposal page.
3. The app runs entirely on Atlassian (Forge). It makes no external calls and uses no third-party AI.

## Try it in 5 minutes
1. In Confluence, open **Rovo chat** (top bar), open the agent picker and choose **Quote Builder**.
2. Type: `Create a proposal for a wedding reception for 100 guests: photographer, buffet, band and DJ.`
   Rovo asks you to confirm each action that saves data. The app creates quote `Q-xxxx` and asks the first three things it still needs.
3. Answer with your own prices and details. For example:
   - `Client: Ana & Leo. Date: 2027-03-20. The buffet is $28 per guest. The photographer is a flat fee of $1,200.`
     The app replies with its own math: `$28 per guest x 100 = $2,800`.
   - `Photographer includes 8 hours of coverage; online gallery. Not included: printed album. Buffet includes three mains; dessert table. Not included: alcohol. Band: flat $2,400, includes 3 sets; sound system, nothing excluded. DJ: $150 per hour for 5 hours, includes lights, nothing excluded.`
   - `The client picks one for Music: Band or DJ, Band by default. 30% deposit, 2 installments, valid 15 days, sales tax 8%. Changes: guest count up to 14 days before. Cancellation: deposit refunded more than 60 days before, minus a fee.`
   - Three buyer FAQs with your answers (dietary restrictions, setup time, overtime).
4. When the app says the data is complete, say `Check it and publish it to the Confluence space <KEY>`. The app runs three gates first:
   - every required item is present;
   - every figure on the page matches the engine;
   - the pre-send audit finds no stale dates, repeated conditions or internal names (try `Mark Rivera Catering as an internal name` and then use it in an answer to see the audit block it).
5. Open the page link. It is marked **Awaiting seller approval**. Export it to PDF with Confluence's own export.
6. Say `Q-xxxx is approved.` The page turns **Approved by seller**, and its prices become suggestions for future quotes. The agent can propose "you charged $28 per guest in Q-xxxx, keep it?", but never sets a price itself.
7. Switch the agent to **Expert Seller** and ask as a buyer: `For proposal Q-xxxx: how much do we save with the DJ instead of the band? Can we bring our own wine?`
   - The savings and totals come from the app. The agent checks its own draft with `verify-answer` before replying.
   - The wine question is not in the offer, so it goes to the seller as an open question. The agent does not guess.
8. Back in **Quote Builder**: `Any buyer questions?`, then answer one and say it should be part of the offer. The answer is added to the approved page, and from then on the Expert Seller knows it. **The agent only learns what the seller approves.**

## Rovo MCP server
The app also declares a `rovo:mcp` server named **Quote Agents** that exposes the same 20 actions as tools. Site admins can use these tools from agents built in Rovo Studio, for example a Jira Service Management help center agent.

## Notes
- Quotes are scoped to the seller who created them. Another user cannot edit or answer questions on them. Buyers can only read **approved** offers.
- Remove the app from **Confluence settings → Manage apps**. What happens to the app's Forge storage after that follows Atlassian's Forge data retention rules.
