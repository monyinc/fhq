# V. The sandbox

Chapter V of [*A New Paradigm for Agentic Commerce*](https://frida.chat/protocol/index.md), v1.5.0, January 1, 2027. On the web: https://frida.chat/protocol/#sandbox

## 5.1 A season played by agents

Up to this point, the argument has lived on paper. The sandbox runs it: a small simulated market where every store and every shopper sends an agent. Twelve general stores sell goods with hard expiration dates: pumpkins until October 31, turkeys until November 26, and Christmas trees until December 24. Every store opens with an empty shelf and orders in what it sells, which takes a week. Between October and December, fifty shoppers arrive, each with something specific to buy, a deadline, and a private spending limit.

It works the way this guide proposes, and goes one step further: a store can sell what it has yet to order in. Stores price with the SDK’s reference policy, and buyers use its `negotiate()`. Neither side is sent the other’s private numbers.

| What the guide proposes | What the sandbox runs |
|---|---|
| Code sets the price ([2.3](https://frida.chat/protocol/economics.md)) | Each store’s opening, best and final, and floor come from its stock, its costs, and the calendar. |
| Stores compete at once ([3.4](https://frida.chat/protocol/game.md)) | A buyer asks every store that carries the item, every day until it buys, and takes the lowest best and final within its limit. |
| A private order book ([2.5](https://frida.chat/protocol/economics.md)) | When none fits, the buyer leaves a standing order until its deadline. Stores see only $5 bands. They can sweep them for goods they hold, or order in for one that pays at least 15% over cost. |
| Trust tiers ([4.6](https://frida.chat/protocol/wire.md)) | 30 of the 50 shoppers carry a witnessed record of orders kept. The rest get at most 10% off. |
| A bigger pie ([3.5](https://frida.chat/protocol/game.md)) | One perk, home delivery, at its cost plus 70% of what it’s worth beyond that. Only goods in stock can carry it, and no sale in this season did. |
| Settlement ([4.7](https://frida.chat/protocol/wire.md)) | Every deal is paid over x402, in test USDC on a private test chain. |
| Beyond the guide | A store can sell first and order in after, if the goods will come by the buyer’s deadline. The SDK supports this from version 1.12.0. |
| Left out | Advertising ([2.4](https://frida.chat/protocol/economics.md)), returns, late deliveries, minimum orders, and merchants’ own track records. |

Every store has one goal: to sell out, or to have the highest sales, the best margin, or the most profit. Its target is what a store of its kind averages with price tags and a fixed stock. That makes selling out easy here: a store that only orders in what it has sold always clears its shelf. Stores that can reorder also find the other targets easier to meet. Before the season opened, the draw was salted and hashed, so no limit could be altered later.

![Two stores, October to December, four products each. In every lane a dotted line is the public price tag, a black line the store’s private best and final, and a thin grey line its private floor. Store A sold nothing: its best and finals start about 13% under the tag, and fall to 70% of it in November for rain jackets and holiday sweaters. Store D sold 8: one of the three turkeys it bought ahead, at 96% of the tag on November 2, and seven Christmas trees between November 26 and December 11, one of them to a standing order at 69% of the tag. Its best and final on turkeys falls from 96% of the tag to 62% in the last week before Thanksgiving, and on trees it rises to the full tag in mid-December.](https://frida.chat/protocol/figures/season.png)

Figure 12. Two stores on the same policy. Store A never had the lowest best and final when a shopper asked, and sold nothing. Store D was the cheapest for Christmas trees, and sold seven without one in stock.

[Watch the season unfold in the sandbox](https://frida.chat/protocol/demo/): a one-minute playback of the prices, the requests, and the order book, across twelve stores and fifty shoppers, from October to December.

## 5.2 What happened

These results come from our own simulations, and nobody outside Frida has reviewed them. In the recorded season, the twelve stores made $1,022 in profit, and seven of them met their goal. 49 of the fifty shoppers got what they needed. Across all 49 deals, no store sold below cost, and no shopper exceeded their spending limit. Two stores sold nothing: with nothing to run out of, the cheapest store can serve everyone who asks.

The same fifty shoppers had been here twice before, when stores had only the stock they opened with. On December 29, four stores met their goal. Stores that wanted the best margin had held the full tag to a product’s last day, and two of them were left with a Christmas tree that shoppers had asked for. So we changed the reference policy: in a product’s last two weeks, those stores now price like the ones that want the most profit, and any store can sweep the book. Played again on January 1, both trees sold, six stores met their goal, and 37 shoppers were served. We had picked that rule after seeing this same season, so the jump flatters it: over 200 other seasons it adds 0.3 stores, from 5.5 to 5.8. Then we let stores sell first and order in after, which is how 48 of the 49 sales here happened. Because its shoppers had been seen before, the recorded season isn’t a blind test. Its seal shows only that nothing was altered.

|  | The recorded season, Frida Protocol | 200 seasons, Frida Protocol | 200 seasons, agents reading price tags | 200 seasons, people reading price tags |
|---|---|---|---|---|
| Total profit, 12 stores | $1,022 | $1,069 | $1,103 | $1,003 |
| Shopper surplus: limit minus price paid | $863 | $888 | $739 | $594 |
| Both together | $1,884 | $1,957 | $1,842 | $1,597 |
| Shoppers served, of 50 | 49 | 49.7 | 44.3 | 39.6 |
| Stores that met their goal, of 12 | 7 | 7.8 | 7.2 | 8.7 |
| Stores that sold nothing, of 12 | 2 | 1.8 | 2.9 | 0.6 |
| Paid per $1 of tag price | 87¢ | 84¢ | 93¢ | 89¢ |

The three ways to set a price are those of [1.2](https://frida.chat/protocol/introduction.md), over the same shelves and shoppers. In all of them, stores can sell first and order in after. Price tags follow standard markdowns of 25%, 50%, and 75%; most people check one store, and agents check every store, every day. Profit is before rent, wages, and advertising. The 200 seasons are averages of other draws, computed by the same rules without sending messages. Computed that way, the recorded season gives the same 49 sales, each at the same store, price, and day.

One season is mostly luck, so the averages carry the result. It depends on what a store wants. Those that want the highest sales meet their goal more often than with people reading price tags, 69% of the time against 46%. The others still fall short: 88% against 96% for selling out, 51% against 61% for the most profit, and 52% against 87% for the best margin. Chance alone could move each of these gaps by about four points. People walk into stores that agents pass over, so with price tags more stores get to sell.

Against people reading price tags, shoppers kept $294 more a season, and stores earned $66 more. Chance could put the first anywhere from $286 to $303, and the second from $55 to $76 (95% intervals). Those ranges cover chance, not our assumptions. If shoppers cared half as much about price as we assume, stores would earn $21 less than with people reading price tags, and shoppers would still keep $308 more. So in these runs the shoppers’ gain holds up, and the stores’ gain doesn’t.

Against agents reading price tags, shoppers kept $149 more, stores earned $35 less, and together they had $115 more. The bigger pie of [3.5](https://frida.chat/protocol/game.md) has shown up, though not from perks. It came from filling orders that no price fit, which stores with price tags could do too ([5.3](https://frida.chat/protocol/sandbox.md)).

Selling first and ordering in after is the larger gain, and it isn’t the protocol’s own. When stores had only the stock they opened with, those on the protocol earned the least of the three.

| 200 seasons, fixed stock | Frida Protocol | Agents reading price tags | People reading price tags |
|---|---|---|---|
| Total profit, 12 stores | $641 | $772 | $729 |
| Shopper surplus: limit minus price paid | $658 | $583 | $571 |
| Both together | $1,298 | $1,355 | $1,300 |
| Shoppers served, of 50 | 37.4 | 37.5 | 36.7 |

What these tables leave out is the cost this guide set out to remove ([2.4](https://frida.chat/protocol/economics.md)). Where agents read price tags and stores can reorder, stores sold $2,037 a season. Had they spent 2% of that on ads, and stores on the protocol nothing, both would have earned the same. If they also filled standing orders, it would take 7% to 9%. For scale, companies in Gartner’s 2026 survey put 7.8% of their revenue into marketing of every kind.[^18] Nobody knows yet how much of that agents could save a store. That agents bring shoppers without ads is the proposal’s claim. The sandbox assumes it, and can’t test it.

## 5.3 Where the money went

To isolate what moved the stores’ profit, we ran the 200 seasons again and changed one variable at a time, starting from people reading price tags in stores with a fixed stock, and ending with the market above.

![Steps from $729 to $1,069, the average profit of all twelve stores. People reading price tags, with a fixed stock: $729. Ordering in after a sale: up $274, because stores stop guessing. Agents reading the same tags in every store: up $100. The reference policy’s prices, posted for all to see: down $158, a discount from day one. The same prices kept private: down $1. Less off for strangers: up $32. Buying for standing orders: up $92, because waiting orders get filled. Frida Protocol, with ordering in: $1,069.](https://frida.chat/protocol/figures/profit.png)

Figure 13. From price tags to the proposal, one change at a time. Ordering in after a sale added $274, and any kind of price can have it. The reference policy’s prices cost stores $158. Standing orders won back $92, and trust tiers $32. The size of each step depends on the order they are taken in.

- **The policy discounts too early.** On October 1, with weeks left to sell, 36 of the 48 products already had a best and final below the tag, most often by about 13%. Holding the full tag for as long as an ordinary store does would have saved $150 of the $158.
- **Keeping prices private, on its own, costs almost nothing.** With a fixed stock it cost stores $99: a shopper who asked early and heard too high a price never learned that it had later fallen. Now no store runs out, so an agent that finds a price within its limit buys at once. In the recorded season, all 49 buyers got a deal on the day they first asked.
- **Standing orders win back the most, and they don’t need private prices.** When no price fits, a store can order in for a standing order that still pays. That made stores $92 more, and raised the number of shoppers served in a season from 43.8 to 49.7. In the recorded season, five orders filled this way. Stores with price tags could fill them too. With agents shopping, those stores would make $1,224, and shoppers would keep $738. Both together come to $1,962, against $1,957 on the protocol. So in these runs, private prices don’t make the pie bigger. They move money from stores to shoppers.

The first of these is a setting. If fresh stock never went below its opening price, except at stores that want the highest sales, stores would earn $137 more a season, and shoppers would keep $142 less. That moves money from one side to the other, but leaves both ahead of agents reading price tags: stores would make $1,206 against $1,103, and shoppers would keep $746 against $739. The same holds over 200 other seasons. That is about level with price tags whose stores also fill standing orders. The sandbox still plays by the default.

How low agents will bid is still open. If every shopper’s agent first left a standing order 30% under its limit, stores would make $737 a season, less than the $946 they make by posting the same prices. One agent that does it alone comes out ahead, so the order book ([2.5](https://frida.chat/protocol/economics.md)) doesn’t yet take away the reason to bid low. If agents start low and bid up slowly, they can cut stores’ profit sharply. Small orders could also cost stores more. If stock bought for one order cost 25% more, they would make $809.

We also tried handing the prices to a language model. In an earlier version, language models ran the stores and did the shopping, with a fixed stock and no order book. Over six test seasons, those stores made $484 on average, against $638 with price tags. This guide leaves pricing to code ([4.8](https://frida.chat/protocol/wire.md)).

## Notes

[^18]: Sara Karlovitch, “AI Remains a Top Priority for CMOs, but Spending Lags: Gartner,” *Marketing Dive*, May 11, 2026, [https://www.marketingdive.com/news/ai-remains-a-top-priority-for-cmos-but-spending-lags/819806/](https://www.marketingdive.com/news/ai-remains-a-top-priority-for-cmos-but-spending-lags/819806/). The survey covers 401 marketing leaders.
