# Quote Agents – installation and setup

Quote Agents is a Forge app for Confluence with two Rovo agents that work on the same approved offer:

- **Quote Builder** (for sellers) interviews the seller, lets the app decide what is still missing, and publishes a complete proposal as a Confluence page that waits for the seller's approval.
- **Expert Seller** (for the seller's team when it answers buyers, or for a buyer who has access to the site) explains an approved proposal with app-calculated figures. It never negotiates. Questions the offer does not answer go back to the seller.

All amounts are calculated by a deterministic engine inside a Forge function. The AI does not do the math, and prices come from the seller.

App ID: `ed953895-71c2-40af-9d74-53992f96a9f3`

## Requirements
- A Confluence Cloud site with **Rovo** enabled (Rovo chat available in Confluence).
- Permission to install apps on the site (site or Confluence admin).
- One Confluence space where proposals will be published, and its space key. The app must be allowed to create pages in it.

There is nothing else to configure: no API keys, no external accounts.

## Install
1. Open the [installation link](https://developer.atlassian.com/console/install/ed953895-71c2-40af-9d74-53992f96a9f3?signature=AYABeNvfa%2B1jIoi%2FMOkh4bWHIBAAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBgb9Gk5aGrNTNIsLpHU5ixQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDLDJgUBYaugLBUbuAAIBEIA77wi4DJVTGK%2FU2FdShtMR%2Bvqxni4S8OuttHfUfxJ7AdlQotVp56UhqrDZetcyViFYZfqzyJ3KCZa%2BjGQAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgE777NFbzbbYYzFlZlF9xDRAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMVgkY1VzL1O1mbhU4AgEQgDs%2BOO7jGURifDkh7NjFG001csh%2BxT05B8gzYAl18jBqJOYor9YfPYTtA2s%2BXG0VyYM5z4UC1hdrikySEQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAd5S6ocdzQ940yw9f0zXxSUAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzEYH82RQKaIW%2BzKXcCARCAO3%2BqQkt639CwGj0b1JoSxyZyLdAVyZmZQeTTcGkSaIRwAg9Xv8sLuGfV%2F3CI3pnp14v2GxejNX70prWeAgAAAAAMAAAQAAAAAAAAAAAAAAAAAOQ5e6He1m9d%2B7uKvvGz47H%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKuuK7hUZPj7atbPQGMQX8NLuL%2Bme3wZoY5%2FGtKq8tICQXEeF3y9DGIpFcbsfwQqUbv5IdG%2FLwxY7Yo%2FDnyVfgjDqw%3D&product=confluence).
2. Choose your site and **Confluence**, then accept the requested permissions:
   - `storage:app`: stores quotes, buyer questions and choices in Forge storage, on Atlassian.
   - `read:space:confluence`: finds the space you choose for proposals.
   - `read:page:confluence` and `write:page:confluence`: create and update the proposal page.
3. The app runs entirely on Atlassian (Forge). It makes no external calls and uses no third-party AI.

## Try it
All the data below is fictional. Rovo asks you to confirm the actions that save data, so expect a **Confirm** card after most messages.

1. In Confluence, open **Rovo chat**, open the agent picker and choose **Quote Builder**.
2. Paste:

   > Create a proposal for a wedding reception for 100 guests: photographer, buffet, band and DJ.

   The app creates a quote (`Q-1001` on a new installation) and asks for the first three things it still needs. If you see another number, use that one below.
3. Answer in your own words, or paste these messages one by one:

   > Client: Ana & Leo. Date: 2027-03-20.

   > The buffet is $28 per guest. It includes three mains; dessert table. Not included: alcohol.

   The app replies with its own math: `$28 per guest x 100 = $2,800`.

   > The photographer is a flat fee of $1,200. It includes 8 hours of coverage; online gallery. Not included: printed album.

   > The band is a flat fee of $2,400. It includes 3 sets; sound system. Nothing is excluded.

   > The DJ is $150 per hour for 5 hours. It includes lights. Nothing is excluded.

   > The client picks one for Music: Band or DJ. Band by default.

   > 30% deposit, balance in 2 installments, valid for 15 days, sales tax 8%. Changes: the guest count can change up to 14 days before the event. Cancellation: the deposit is refunded if you cancel more than 60 days before, minus a processing fee.
4. Give it three buyer questions. The second one leaks a supplier name on purpose:

   > Mark Rivera Catering as an internal name.

   > Add this FAQ: Can you handle dietary restrictions? Yes, vegetarian and gluten-free plates at no extra cost if we know 14 days ahead.

   > Add this FAQ: How long does setup take? Rivera Catering arrives three hours before the guests.

   > Add this FAQ: What if the party runs late? Extra hours of the DJ cost $150 each.
5. Say `Check it and publish it to the Confluence space <KEY>`. The app **blocks** it, because the audit found the internal supplier name. Correct it and publish again:

   > Change the answer to "How long does setup take?" to: Our team arrives three hours before the guests. Then publish it to the space <KEY>.

   Before publishing, the app checks that every required item is present, that every figure on the page matches the engine, and that there are no stale dates, repeated conditions, excessive discounts or internal names.
6. Open the page link. It is marked **Awaiting seller approval**, with a total of $6,912. You can export it to PDF with Confluence's own export.
7. Say `Q-1001 is approved.` The page turns **Approved by seller**, and its prices become suggestions for your future quotes ("you charged $28 per guest in Q-1001, keep it?"). You always confirm them.
8. Start a new chat with **Expert Seller** and ask as a buyer:

   > For proposal Q-1001: how much do we save with the DJ instead of the band? Can we bring our own wine?

   - The saving ($1,782) and the totals ($6,912 and $5,130) come from the app.
   - The wine question is not in the offer, so it goes to the seller as an open question. The agent does not guess.
9. Back in **Quote Builder**, ask `Any buyer questions for Q-1001?`, answer it, and say that the answer should be part of the offer. It is added to the approved page, and from then on the Expert Seller knows it. **The offer only grows with what the seller approves.**

## Rovo MCP server
The app also declares a `rovo:mcp` server named **Quote Agents** that exposes the same 21 actions as tools.

- **From an agent made in Rovo Studio:** Rovo chat → agent picker → *Create agent* → *skip to manual step* → **Tools** → *Add tools* → *Connected apps* → **Quote Agents**. Add the tools you want and publish the agent.
- **From a third-party MCP client:** an admin first turns the tools on in Atlassian Administration (*Apps → Sites → your site → Connected apps → Quote Agents*). The endpoint is `https://mcp.atlassian.com/forge/ed953895-71c2-40af-9d74-53992f96a9f3`.

## Notes
- Each quote belongs to the seller who created it. Other users cannot edit it, answer its questions or see its price history.
- **Approved** offers can be read through the Expert Seller by any user of the site who has the proposal reference. Published pages follow the permissions of the space you choose.
- Changing an approved quote turns it back into a draft: its page is marked **Being revised by seller** until it is published and approved again.
- Amounts are in US dollars. Dates use UTC.
- Remove the app from **Confluence settings → Manage apps**. Published pages stay in Confluence. Forge storage is deleted according to Atlassian's data retention rules.
