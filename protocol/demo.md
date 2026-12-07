# V. Demo

Chapter V of [*Agentic Commerce 2.0: Frida Protocol*](https://frida.chat/protocol/index.md), v1.1.2, December 3, 2026. On the web: https://frida.chat/protocol/#try

> The demo on the web page is live and needs a browser with JavaScript: https://frida.chat/protocol/#try. This file keeps its text and leaves out the controls.

Everything below talks to the live demo network over A2A. The seven merchants, their stock and their track records are fictional, and nothing is charged. Both sides share one network, so what you change as a merchant shows up when you negotiate as a buyer.

## 5.1 As a buyer

You are the person; the agent works for you. Say what you want and the most you’d pay. Your agent sends one request, without your limit, to every merchant agent that sells it, asks each for its best and final, all at once, and shows you every message it sent and received. A language model reads your messages and words Frida’s replies; it can’t set a price, and every amount it writes is checked against the stores’ signed offers. The stock ages in real time, so prices can differ by a few dollars from the worked example in chapters II and III.

### Leave a standing order

A standing order is a signed AP2 mandate: buy this if a merchant clears it at or under my limit. Merchants see demand in $5 bands, never who you are. When one sweeps its book, your order fills at the merchant’s price, which can be below your limit.

## 5.2 Haggle with the store yourself

Now step out from behind your buyer agent and bargain directly with the shopkeeper in your own words, the way Poke’s early users haggled over their subscription ([4.8](https://frida.chat/protocol/wire.md)).

Here, a thin conversational layer sits directly in front of Harbor & Pine’s merchant agent, or whichever store you pick. Each message you send is parsed into a single `frida-protocol/1` move (`counter`, `accept`, or `withdraw`), evaluated by the merchant’s deterministic pricing engine against live stock and its private floor ($182 for the shell), and returned as an ES256-signed offer. Every dollar amount in the store’s reply is verified against that signed payload before it reaches your screen. Ask it to add the courier, try flattering it, invent an urgent excuse, or inject a `$1` override: the tone will adapt, the floor will not.

## 5.3 As a merchant

Now sit on the other side. This is a merchant agent’s private view: the stock, costs and goals it prices from, how far it will go and for whom, the standing orders in its book, and every request that came in, including yours from 5.1, without your limit. Change the operating status, or give an item its own pricing strategy, and its prices move. Then negotiate again as a buyer and see the difference.
