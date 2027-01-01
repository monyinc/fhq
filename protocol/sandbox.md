# V. The sandbox

Chapter V of [*A New Paradigm for Agentic Commerce*](https://frida.chat/protocol/index.md), v1.5.0, January 1, 2027. On the web: https://frida.chat/protocol/#sandbox

## 5.1 A season played by agents

Up to this point, the argument has lived on paper. The sandbox runs it: a small simulated market where every store and every shopper sends an agent. Twelve general stores sell goods with hard expiration dates: pumpkins until October 31, turkeys until November 26, and Christmas trees until December 24. Every store opens with an empty shelf and orders in what it sells, which takes a week. Between October and December, fifty shoppers arrive, each with something specific to buy, a deadline, and a private spending limit.

It works the way this guide proposes, and goes one step further: a store can sell what it has yet to order in. Stores price with the SDK’s reference policy, and buyers use its `negotiate()`. Each side sees only its own numbers.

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

Every store has one goal: to sell out, or to have the highest sales, the best margin, or the most profit. Its target is what a store of its kind averages with price tags and a fixed stock. That makes selling out easy here: a store that only orders in what it has sold always clears its shelf. Before the season opened, the draw was salted and hashed, so no limit could be altered later.

![Two stores, October to December, four products each. In every lane a dotted line is the public price tag, a black line the store’s private best and final, and a thin grey line its private floor. Store A sold nothing: its best and finals start about 13% under the tag, and fall to 70% of it in November for rain jackets and holiday sweaters. Store D sold 8: one of the three turkeys it bought ahead, at 96% of the tag on November 2, and seven Christmas trees between November 26 and December 11, one of them to a standing order at 69% of the tag. Its best and final on turkeys falls from 96% of the tag to 62% in the last week before Thanksgiving, and on trees it rises to the full tag in mid-December.](https://frida.chat/protocol/figures/season.png)

Figure 12. Two stores on the same policy. Store A never had the lowest best and final when a shopper asked, and sold nothing. Store D was the cheapest for Christmas trees, and sold seven without one in stock.

[Watch the season unfold in the sandbox](https://frida.chat/protocol/demo/): a one-minute playback of the prices, the requests, and the order book, across twelve stores and fifty shoppers, from October to December.

## 5.2 What happened

Seven of the twelve stores met their goal, and 49 of the fifty shoppers got what they needed. Across all 49 deals, no store sold below its floor, and no shopper exceeded their spending limit. Two stores sold nothing: with nothing to run out of, the cheapest store can serve everyone who asks.

The same fifty shoppers had been here twice before, when stores had only the stock they opened with. On December 29, four stores met their goal. Stores that wanted the best margin had held the full tag to a product’s last day, and two of them were left with a Christmas tree that shoppers had asked for. So we changed the reference policy: in a product’s last two weeks, those stores now price like the ones that want the most profit, and any store can sweep the book. Played again on January 1, both trees sold, six stores met their goal, and 37 shoppers were served. Then we let stores sell first and order in after, which is how 48 of the 49 sales here happened.

|  | The recorded season, Frida Protocol | 200 seasons, Frida Protocol | 200 seasons, agents reading price tags | 200 seasons, people reading price tags |
|---|---|---|---|---|
| Stores that met their goal, of 12 | 7 | 7.8 | 7.2 | 8.6 |
| Shoppers served, of 50 | 49 | 49.7 | 44.3 | 39.8 |
| Total profit, 12 stores | $1,022 | $1,068 | $1,103 | $1,005 |
| Shopper surplus: limit minus price paid | $863 | $888 | $739 | $602 |
| Both together | $1,884 | $1,956 | $1,842 | $1,607 |
| Paid per $1 of tag price | 87¢ | 84¢ | 93¢ | 89¢ |

The three ways to set a price are those of [1.2](https://frida.chat/protocol/introduction.md), over the same shelves and shoppers. In all of them, stores can sell first and order in after. Price tags follow standard markdowns of 25%, 50%, and 75%; most people check one store, and agents check every store, every day. Profit is before rent, wages, and advertising. The 200 seasons are averages of other draws, computed by the same rules without sending messages. Computed that way, the recorded season gives the same 49 sales, each at the same store, price, and day.

One season is mostly luck, so the averages carry the result. It depends on what a store wants. Those that want the highest sales meet their goal more often than with people reading price tags, 69% of the time against 48%. The others still fall short: 88% against 95% for selling out, 50% against 59% for the most profit, and 53% against 86% for the best margin. People walk into stores that agents pass over, so with price tags more stores get to sell.

Against people reading price tags, shoppers kept 48% more and stores earned 6% more. Chance doesn’t explain either: the 95% interval for the shoppers’ gain runs from $277 to $295, and for the stores’ from $51 to $74. Together the two sides ended up with $349 more. Against agents reading price tags the gap is smaller: shoppers kept $149 more, stores earned $35 less, and together they had $114 more. The bigger pie of [3.5](https://frida.chat/protocol/game.md) has shown up, though not from perks. It came from filling orders that no price fit.

Selling first and ordering in after is the larger gain, and it isn’t the protocol’s own. With a fixed stock, the two sides together had $1,304 with people reading price tags, and $1,292 on the protocol. Ordering in lifts both.

What the table leaves out is the cost this guide set out to remove ([2.4](https://frida.chat/protocol/economics.md)). Where agents read price tags, stores sold $2,037 a season. Had they spent 2% of that on ads, and stores on the protocol nothing, both would have earned the same. The traditional web spends 25 to 35% ([1.2](https://frida.chat/protocol/introduction.md)); at 25%, those stores would have kept $594 to the protocol’s $1,068. That agents bring shoppers without ads is the proposal’s claim. The sandbox assumes it, and can’t test it.

## 5.3 Where the money went

To isolate what moved the stores’ profit, we ran the 200 seasons again and changed one variable at a time, starting from people reading price tags in stores with a fixed stock, and ending with the market above.

![Steps from $736 to $1,068, the average profit of all twelve stores. People reading price tags, with a fixed stock: $736. Ordering in after a sale: up $269, because stores stop guessing. Agents reading the same tags in every store: up $98. The reference policy’s prices, posted for all to see: down $158, a discount from day one. The same prices kept private: down $1. Less off for strangers: up $32. Buying for standing orders: up $92, because waiting orders get filled. Frida Protocol, with ordering in: $1,068.](https://frida.chat/protocol/figures/profit.png)

Figure 13. From price tags to the proposal, one change at a time. Ordering in after a sale added $269, and any kind of price can have it. The reference policy’s prices cost stores $158. Standing orders won back $92, and trust tiers $32.

- **The policy discounts too early.** On October 1, with weeks left to sell, 36 of the 48 products already had a best and final below the tag, most often by about 13%. Holding the full tag for as long as an ordinary store does would have saved $150 of the $158.
- **Keeping prices private costs almost nothing.** With a fixed stock it cost stores $100: a shopper who asked early and heard too high a price never learned that it had later fallen. Now no store runs out, so an agent that finds a price within its limit buys at once. In the recorded season, all 49 buyers got a deal on the day they first asked.
- **The order book is what the protocol adds.** When no price fits, a store can order in for a standing order that still pays. That made stores $92 more, and raised the number of shoppers served in a season from 43.8 to 49.7. In the recorded season, five orders filled this way.

The first of these is a setting. If fresh stock never went below its opening price, except at stores that want the highest sales, stores would earn $137 more a season, and shoppers would keep $142 less. That moves money from one side to the other, but leaves both ahead of agents reading price tags: stores would make $1,205 against $1,103, and shoppers would keep $746 against $739. The same holds over 200 other seasons. The sandbox still plays by the default.

How low agents will bid is still open. If every shopper’s agent first left a standing order 30% under its limit, stores would make $739 a season, less than the $946 they make by posting the same prices. One agent that does it alone gains about $4 an order, so the order book ([2.5](https://frida.chat/protocol/economics.md)) doesn’t yet take away the reason to bid low. Small orders could also cost stores more. If stock bought for one order cost 25% more, they would make $809.

We also tried handing the prices to a language model. An earlier season had the same shoppers and a fixed stock, but language models ran the stores and did the shopping, with no order book. Stores made $371 there, and $650 when code set the prices. This guide leaves pricing to code ([4.8](https://frida.chat/protocol/wire.md)).
