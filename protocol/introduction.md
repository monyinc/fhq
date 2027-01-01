# I. Introduction

Chapter I of [*A New Paradigm for Agentic Commerce*](https://frida.chat/protocol/index.md), v1.5.0, January 1, 2027. On the web: https://frida.chat/protocol/#introduction

My first reaction to agentic commerce was pure awe. The idea of AI agents buying things on behalf of humans felt like a huge thesis with a bright future. For a while, though, most of the conversation and “breakthroughs” focused on penetrating Amazon and Walmart bot-walls and offering generic product discovery. That wasn’t the version of agentic commerce behind that awe. So Frida Protocol reimagines what it could be, setting aside incremental shortcuts to focus solely on the kind of true breakthroughs that can fundamentally shift the agent economy.

## 1.1 The missing step

The first agent-commerce protocols solved finding things and paying for them. UCP, from Google, lets an agent search catalogs and check out. ACP, from OpenAI and Stripe, lets it buy inside a chat. AP2 lets a person authorise what their agent may spend.[^1] All three read the price as a fixed field: an assistant finds a $275 jacket and pays $275.

Agentic commerce has been easy to dismiss because, so far, it has just been a faster way to pay sticker price. An agent that finds a $275 jacket and pays $275 saves a few clicks and nothing else: same product, same price, same wait. For the merchant, it is the same margin with one more integration to maintain. Nobody changes how they buy or sell just to skip a checkout form. If agentic commerce is going to displace traditional e-commerce, it needs to put real money back in consumers’ pockets, not just shave seconds off a transaction.

Frida Protocol is the step between product discovery and payment: a short, private, signed negotiation between the buyer’s agent and the merchant’s agent. The merchant’s agent prices from its own stock at that moment. The buyer’s agent bargains within limits the person set, and never sends them to the store. It is an open extension to A2A, the agent-to-agent protocol, so any agent that speaks A2A can adopt it without joining a new network.[^2] On the wire it is called `frida-protocol/1`. Once negotiating costs almost nothing, retail can behave like what it always wanted to be: a continuous, private market for physical goods.

![Four stages left to right: Discover (UCP catalog, price read from a feed), Negotiate (Frida Protocol, price agreed and signed), Check out (UCP, ACP, price carried over), Pay (AP2, a mandate up to a limit). Underneath, A2A connects the agents; Frida Protocol is an A2A extension.](https://frida.chat/protocol/figures/stack.png)

Figure 1. Where Frida Protocol sits. Discovery, checkout and payment already have protocols; the price in between was a field nobody could change.

## 1.2 What changes

There are three ways a price can be set today: by a person reading a web page, by an agent reading a feed, or by two agents agreeing it.

| Dimension | Traditional web e-commerce | Static agentic protocols (UCP, ACP) | Frida Protocol (frida-protocol/1 over A2A) |
|---|---|---|---|
| Price model | Fixed public list price, plus public promo codes | Fixed public list price fetched from a feed | Dynamic, private clearing price negotiated per request |
| Inventory signal | Binary: in stock or out of stock | Binary: in stock or out of stock | Continuous: SKU velocity, days of cover, aging, capacity |
| Buyer leverage | None: take it or leave it | Passive comparison across static feeds | Every store’s best and final at once, plus aggregated AP2 mandates |
| Customer acquisition | Ads and marketplace fees, paid to be seen | Affiliate and referral attribution | Nothing to pay to be asked; a store can put what it saves into its price |
| Trust | Self-reported reviews and return policies | Merchant-of-record brand trust | Cryptographically witnessed delivery, fit and return history |

The rest of this guide looks at that last column three ways. [Chapter II](https://frida.chat/protocol/economics.md) asks what a fixed price leaves on the table, and how a private one could win it back. [Chapter III](https://frida.chat/protocol/game.md) asks what keeps two self-interested agents honest, and where they can still game each other. [Chapter IV](https://frida.chat/protocol/wire.md) shows how it runs on A2A, message by message. [Chapter V](https://frida.chat/protocol/sandbox.md) runs the proposal in a small simulated market and reports what happened, including where stores earned less.

## 1.3 How one negotiation works

Before any math or wire format, the whole model fits in four plain steps. You tell your agent what you want and the most you are willing to pay. Your agent asks every store that carries the item, without sending your max price to any of them. Each store’s software quotes from its own live stock and costs, never crossing its private minimum, and its last offer is its best and final: the same whatever your agent bids. So your agent asks each store for it at once, takes the best signed offer within your limit and hands it to checkout at that exact locked price.

![Four steps, left to right. 1. Set your limit: you tell your agent you want a waterproof shell in Medium by Thursday for at most $240, which stays on your side and is never sent to any store. 2. Ask every store: your agent sends only the item and timing, with no budget field and a new id for each store, so stores can’t see each other. 3. Best and final, one ask to each store, under two seconds: stock sets the price, $238 and then a best and final of $201, or $214 with a 2-day courier, and every offer is signed. 4. Best deal wins: you pay the agreed $214 at checkout while the list price stays $275, so there is no promo code to leak. Underneath, what stays private start to finish: your $240 limit stays with your agent, the store’s $182 floor stays in its code, and other stores never see the deal.](https://frida.chat/protocol/figures/how-it-works.png)

Figure 2. The whole negotiation in plain English. Neither side sends its private limit, every offer is signed, and the public sticker price never changes.

## Notes

[^1]: Universal Commerce Protocol (UCP), accessed November 30, 2026, [https://ucp.dev/](https://ucp.dev/); Agentic Commerce Protocol, accessed November 30, 2026, [https://www.agenticcommerce.dev/](https://www.agenticcommerce.dev/); Agent Payments Protocol (AP2), accessed November 30, 2026, [https://ap2-protocol.org/](https://ap2-protocol.org/).
[^2]: “A2A Protocol Specification,” A2A Protocol, accessed November 30, 2026, [https://a2a-protocol.org/latest/specification/](https://a2a-protocol.org/latest/specification/).
