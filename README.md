# Quote Agents

**Two Rovo agents on one approved offer.** One builds a sales proposal with the seller. The other explains it to buyers. The app does the math, decides what is missing, and checks every page before it is published.

An Atlassian Forge app for Confluence, made for [Codegeist 2026](https://codegeist2026.devpost.com/) (category: Apps for Business Teams).

- **Try it:** [installation and step-by-step walkthrough](docs/INSTALL.md)
- [Privacy policy](docs/PRIVACY.md) · [Terms](docs/TERMS.md)

## How it works
| | Who decides |
|---|---|
| Prices, terms, answers to buyers | The seller |
| What is still missing, all totals, whether a page can be published | The app (plain, tested code) |
| The conversation | The Rovo agents |

1. **Quote Builder** interviews the seller. A fixed checklist in the app picks the next three questions.
2. The engine calculates line totals, tax, deposit, installments and the total of every client option.
3. Before publishing, the app blocks missing data, figures that do not match the engine, stale dates, repeated conditions, excessive discounts and leaked internal names.
4. The proposal becomes a Confluence page that waits for the seller's approval.
5. **Expert Seller** answers questions about the approved offer. What the offer does not say goes back to the seller, and the answer joins the offer only if the seller approves it.

The same 21 actions are available to other agents through a `rovo:mcp` server.

## Code
- [`app/manifest.yml`](app/manifest.yml): 2 `rovo:agent`, 21 `action`, 1 `rovo:mcp`, Forge storage, Confluence scopes. No external calls.
- [`app/src/engine/`](app/src/engine): the engine (totals, checklist, validator, audit, page). No Forge dependencies.
- [`app/src/`](app/src): the actions, storage and Confluence client.
- [`app/prompts/`](app/prompts): the instructions of the two agents.
- [`app/test/`](app/test): 37 tests on fictional data.

```
cd app
npm install
npm test
```

`CLAUDE.md` and `docs/verificacion.md` are the author's working notes, in Spanish.

The source is public so it can be evaluated. No open-source licence is granted.
