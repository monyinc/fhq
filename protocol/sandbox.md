# V. The sandbox

Chapter V of [*A New Paradigm for Agentic Commerce*](https://frida.chat/protocol/index.md), v1.5.0, January 1, 2027. On the web: https://frida.chat/protocol/#sandbox

## 5.1 A season played by agents

Up to this point, the argument has lived on paper. The sandbox runs it: a small simulated market where every store and every shopper sends an agent. Twelve general stores stock goods with hard expiration dates: pumpkins until October 31, turkeys until November 26, and Christmas trees until December 24. Between October and December, fifty shoppers arrive, each with something specific to buy, a deadline, and a private spending limit.

It works the way this guide proposes. Stores price with the SDK’s reference policy, and buyers use its `negotiate()`. Each side sees only its own numbers.

| What the guide proposes | What the sandbox runs |
|---|---|
| Code sets the price ([2.3](https://frida.chat/protocol/economics.md)) | Each store’s opening, best and final, and floor come from its stock, its costs, and the calendar. |
| Stores compete at once ([3.4](https://frida.chat/protocol/game.md)) | A buyer asks every store that carries the item and takes the lowest best and final within its limit. |
| A private order book ([2.5](https://frida.chat/protocol/economics.md)) | When none fits, the buyer leaves a standing order until its deadline. Stores see only $5 bands, and sweep them at one price. |
| Trust tiers ([4.6](https://frida.chat/protocol/wire.md)) | Half the shoppers carry a witnessed record of orders kept. The rest get at most 10% off. |
| A bigger pie ([3.5](https://frida.chat/protocol/game.md)) | One perk, home delivery, at its cost plus 70% of what it’s worth beyond that. |
| Settlement ([4.7](https://frida.chat/protocol/wire.md)) | Every deal is paid over x402, in test USDC on a private test chain. |
| Left out | Advertising ([2.4](https://frida.chat/protocol/economics.md)), returns, and merchants’ own track records. |

Every store has one goal: to sell out, or to have the highest sales, the best margin, or the most profit. Its target is what a store of its kind averages with price tags. Before the season opened, the draw was salted and hashed, so no limit could be altered later.

![Two stores, October to December, four products each. In every lane a dotted line is the public price tag, a black line the store’s private best and final, and a thin grey line its private floor. Store A sold 2 of 7: its best and finals start about 13% under the tag and fall in the last days before each deadline, but no costume, rain jacket or pumpkin sold. Store D sold 7 of 9: three of its four turkeys went to standing orders, at 85% of the tag on November 8 and 74% on November 21, both above its floor.](https://frida.chat/protocol/figures/season.png)

Figure 12. Two stores on the same policy. Store A’s prices fell as its deadlines neared, but privately, and no one came back to ask. Store D swept three turkeys from the book, in two sales above its floor.

[Watch the season play out in the sandbox](https://frida.chat/protocol/demo/): a one-minute playback of the prices, the requests, and the order book, across twelve stores and fifty shoppers, from October to December.

## 5.2 What happened

Six of the twelve stores met their goal, and 37 of the fifty shoppers got what they needed. Across all 37 deals, no store sold below its floor, and no shopper exceeded their spending limit.

We had played the same shelves and shoppers this way once before. In that season, on December 29, four stores met their goal. Stores that wanted the best margin had held the full tag to a product’s last day, and two of them were left with a Christmas tree that shoppers had asked for. So we changed the reference policy: in a product’s last two weeks, those stores now price like the ones that want the most profit, and any store can sweep the book. Played again on January 1, both trees sold, at $74 and $70, and both stores met their goal. Over 200 other draws the change does less: 5.8 stores in twelve meet their goal instead of 5.5, and stores’ profit is $635 instead of $590.

|  | The recorded season, Frida Protocol | 200 seasons, Frida Protocol | 200 seasons, agents reading price tags | 200 seasons, people reading price tags |
|---|---|---|---|---|
| Stores that met their goal, of 12 | 6 | 5.8 | 6.3 | 6.2 |
| Shoppers served, of 50 | 37 | 37.0 | 37.4 | 36.7 |
| Total profit, 12 stores | $650 | $635 | $740 | $736 |
| Shopper surplus: limit minus price paid | $684 | $657 | $594 | $568 |
| Both together | $1,334 | $1,292 | $1,334 | $1,304 |
| Paid per $1 of tag price | 86¢ | 86¢ | 91¢ | 90¢ |

The three ways to set a price are those of [1.2](https://frida.chat/protocol/introduction.md), over the same shelves and shoppers. Price tags follow standard markdowns of 25%, 50%, and 75%; most people check one store, and agents check every store, every day. Profit is before rent, wages, and advertising. The 200 seasons are averages of other draws, computed by the same rules without sending messages. Computed that way, the recorded season matches its playback to the cent on 49 of 50 orders, and to two cents on the other.

One season is mostly luck, so the averages carry the result. It depends on what a store wants. Those that want to sell out meet their goal as often as with people reading price tags, 53% of the time, and those that want the highest sales more often, 55% against 49%. Those that want margin or profit still fall short: 41% and 45%, against 53% for both.

Against people reading price tags, shoppers kept 16% more and stores earned 14% less. Chance doesn’t explain either: the 95% interval for the shoppers’ gain runs from $80 to $97, and for the stores’ shortfall from $87 to $113. Together the two sides ended up with $12 less, which chance could explain. The bigger pie of [3.5](https://frida.chat/protocol/game.md) hasn’t shown up yet.

What the table leaves out is the cost this guide set out to remove ([2.4](https://frida.chat/protocol/economics.md)). Stores with price tags sold $1,817 a season. Had they spent 6% of that on ads, and stores on the protocol nothing, both would have earned the same. The traditional web spends 25 to 35% ([1.2](https://frida.chat/protocol/introduction.md)); at 25%, those stores would have kept $282 to the protocol’s $635. That agents bring shoppers without ads is the proposal’s claim. The sandbox assumes it, and can’t test it.

## 5.3 Where the money went

To isolate what moved the stores’ profit, we ran the 200 seasons again and changed one variable at a time, starting from people reading price tags and ending with the proposal.

![Steps from $736 to $635, the average profit of all twelve stores. People reading price tags: $736. Agents reading the same tags in every store: up $4. The reference policy’s prices, posted for all to see: down $127, a discount from day one. The same prices kept private, each shopper asking once: down $100, because nobody sees a private price fall. Less off for strangers: up $16. Standing orders: up $106, because waiting orders get filled. Frida Protocol, as proposed: $635.](https://frida.chat/protocol/figures/profit.png)

Figure 13. From price tags to the proposal, one change at a time. The reference policy’s prices cost stores $127, and keeping them private cost another $100. Standing orders won back $106, and trust tiers $16.

- **The policy discounts too early.** On October 1, with weeks left to sell, 36 of the 48 products already had a best and final below the tag, most often by about 13%. Holding the full tag for as long as an ordinary store does would have saved $112 of the $127.
- **Private markdowns don’t bring shoppers back.** A public sale tag signals everyone; a private price drop signals no one. A shopper who asked early and heard too high a price never learned that it had later fallen within their limit, and stores made $100 less for it.
- **The order book is what brings them back.** A standing order waits so the shopper doesn’t have to ask again. The book made up for that $100, and raised the number of shoppers served in a season from 33.7 to 37.0. In the recorded season, three orders filled this way.

The first of these is a setting, but turning it off isn’t free. If fresh stock never went below its opening price, stores would earn $63 more a season, but shoppers would keep $128 less, and end up behind price tags. The setting moves money from one side to the other, and loses some on the way. What could make more is more to trade ([3.5](https://frida.chat/protocol/game.md)): the sandbox has one perk.

We also tried handing the prices to a language model. An earlier season had the same shelves and shoppers, but language models ran the stores and did the shopping, with no order book. Stores made $371 there and $650 here. This guide leaves pricing to code ([4.8](https://frida.chat/protocol/wire.md)).
