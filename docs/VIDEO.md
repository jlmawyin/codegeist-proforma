# Video script (English, target 3:30–4:30, hard limit < 5:00)

Setup before recording:
- Set the Atlassian profile language to **English** (Profile → Language), so Rovo replies in English.
- Use a fresh quote (start a new one; Q-1001 already exists and is approved).
- Rovo chat open in Confluence, browser at 100% zoom, notifications muted.
- All data is fictional: "Marigold Lane Events (demo)", "Ana & Leo (demo couple)".

---

## 0:00–0:25 · Hook
**On screen:** a Confluence proposal page with the green "Approved by seller" status.
**Voice:** "A sales proposal is decided context: prices, inclusions, terms. Generic AI is great at talking about it, and just as good at inventing a discount. Quote Agents puts two Rovo agents on one approved offer, and neither of them can invent a number."

## 0:25–1:50 · Scene 1: the interview (Quote Builder)
**On screen:** Rovo chat → Quote Builder.
1. Type: "Create a proposal for a wedding reception for 100 guests: photographer, buffet, band and DJ."
   Point out the **Please review / Confirm** card: "Rovo asks me before the app saves anything."
2. The agent asks exactly three questions. **Voice:** "The agent doesn't decide what to ask. The app keeps a checklist and hands the agent the next three gaps."
3. Answer: "The buffet is $28 per guest, the photographer is a flat $1,200…"
   Highlight the reply "$28 per guest x 100 = $2,800". **Voice:** "That multiplication was done by a deterministic engine in a Forge function, not by the model."
4. Fast-forward (cut) through the details, options (band or DJ), terms and FAQs.
5. *(Optional, 15 s)* "You charged $28 per guest in Q-1001, keep it?". **Voice:** "It can only suggest prices the seller already approved, and I have to confirm."

## 1:50–2:40 · Scene 2: the proposal (Confluence)
1. Type: "Check it and publish it to the Confluence space MAR."
   **Voice:** "Publishing runs three gates: nothing missing; every figure on the page matches the engine; and a pre-send audit for stale dates, repeated conditions and internal supplier names."
2. Open the page: yellow **Awaiting seller approval**, investment table, "Your options" with Band $6,912 vs DJ $5,130, deposit, installments, validity, FAQ.
3. *(Optional)* show the Confluence **Export to PDF** menu for a second.
4. Type: "Q-xxxx is approved." The page turns green. **Voice:** "Now this is the decided offer."

## 2:40–4:00 · Scene 3: buyer Q&A without invention (Expert Seller)
1. Switch the agent to **Expert Seller**. Type as the buyer: "For proposal Q-xxxx: how much do we save with the DJ instead of the band? And can we bring our own wine?"
2. Highlight "$1,782", "$5,130" and "$6,912". **Voice:** "The figures come from the engine, and the agent has a verify action that rejects any figure not in the approved offer."
3. Highlight "I've sent your question to the seller". **Voice:** "Wine isn't in the offer, so it doesn't guess. It asks the seller."
4. Switch back to **Quote Builder**: "Any buyer questions?" → answer "Yes, you can bring your own wine…" and "Add it to the offer." Confirm.
5. Refresh the page: the new FAQ is there. **Voice:** "The agent learns only what the seller approves."

## 4:00–4:30 · Close
**On screen:** a simple slide or the manifest: 2 `rovo:agent`, 20 actions, `rovo:mcp`, Forge storage, no external calls.
**Voice:** "Two Rovo agents, one deterministic engine, and an MCP server exposing the same twenty actions, all running on Atlassian. Quote Agents: AI that speeds up quoting and still can't make up a price."
