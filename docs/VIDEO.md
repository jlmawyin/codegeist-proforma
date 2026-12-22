# Video script (English, target 3:45–4:30, hard limit < 5:00)

Setup before recording:
- Set the Atlassian profile language to **English** (Profile → Language), so Rovo replies in English.
- Follow the walkthrough in `docs/INSTALL.md`: same data, same totals. All data is fictional.
- Use a fresh quote and replace `Q-xxxx` with its number.
- Rovo chat open in Confluence, browser at 100% zoom, notifications muted. No music or third-party logos.

---

## 0:00–0:25 · Hook
**On screen:** a Confluence proposal page with the green "Approved by seller" status.
**Voice:** "Every event planner knows this: the price, the inclusions and the terms are decided, and then they get lost in chats. Generic AI makes it worse, because it will happily invent a discount. Quote Agents puts two Rovo agents on one approved offer. The seller sets the prices, and the app does the math."

## 0:25–1:35 · Scene 1: the interview (Quote Builder)
**On screen:** Rovo chat → Quote Builder.
1. Type: "Create a proposal for a wedding reception for 100 guests: photographer, buffet, band and DJ."
   Point out the confirmation card: "Rovo asks me before the app saves anything."
2. The agent asks three questions. **Voice:** "The agent doesn't decide what to ask. The app keeps a checklist and hands it the next three gaps."
3. Answer: "The buffet is $28 per guest…"
   Highlight "$28 per guest x 100 = $2,800". **Voice:** "That multiplication was done by plain, tested code in a Forge function, not by the model."
4. Fast-forward (cut) through the details, options (band or DJ), terms and FAQs.

## 1:35–2:35 · Scene 2: the app says no, then publishes (Confluence)
1. Type: "Check it and publish it to the Confluence space <KEY>." It is **blocked**: a FAQ names the supplier, Rivera Catering.
   **Voice:** "The agent wanted to publish. The app refused: my supplier's name was about to reach the client."
2. Correct the answer and publish.
   **Voice:** "Before publishing, the app checks that nothing is missing, that every figure matches the engine, and that there are no stale dates, repeated conditions or internal names."
3. Open the page: yellow **Awaiting seller approval**, investment table, "Your options" with Band $6,912 vs DJ $5,130, deposit, installments, validity, FAQ.
4. Type: "Q-xxxx is approved." The page turns green. **Voice:** "Now this is the decided offer."

## 2:35–3:40 · Scene 3: buyer questions (Expert Seller)
1. Switch to **Expert Seller**. Type: "For proposal Q-xxxx: how much do we save with the DJ instead of the band? And can we bring our own wine?"
2. Highlight "$1,782", "$5,130" and "$6,912". **Voice:** "The figures come from the engine. The agent also has a tool to check its draft against the approved offer."
3. Highlight that the question was sent to the seller. **Voice:** "Wine isn't in the offer, so it doesn't guess. It asks the seller."
4. Back in **Quote Builder**: "Any buyer questions?" → answer "Yes, you can bring your own wine, with no corkage fee. Add it to the offer." Confirm.
5. Refresh the page: the new FAQ is there. **Voice:** "The offer only grows with what the seller approves."

## 3:40–4:10 · Scene 4: MCP (needed for the MCP bonus)
**On screen:** an agent in Rovo Studio with the **Quote Agents** tools added, answering "What is the total of Q-xxxx with the DJ?"
**Voice:** "The same twenty-one actions are available through a Rovo MCP server, so any Studio agent gets the same engine and the same checks."
If this scene is not recorded, do not claim in the video that it was shown.

## 4:10–4:30 · Close
**On screen:** the manifest: 2 `rovo:agent`, 21 actions, `rovo:mcp`, Forge storage, no external calls.
**Voice:** "Two Rovo agents, one approved offer, and an app that does the math, all running on Atlassian. This is Quote Agents."
