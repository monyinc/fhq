# V. The sandbox

Chapter V of [*A New Paradigm for Agentic Commerce*](https://frida.chat/protocol/index.md), v1.3.0, December 28, 2026. On the web: https://frida.chat/protocol/#sandbox

## 5.1 A season played by agents

Up to this point, the argument has lived on paper. The sandbox puts it to the test: a small, unscripted market where AI agents run both sides of the counter. Twelve general stores stock goods with hard expiration dates: pumpkins until October 31, turkeys until November 26, and Christmas trees until December 24. Between October and December, fifty shoppers arrive, each with something specific to buy, a deadline, and a private spending limit.

Every store is managed by a language model with a specific objective, such as clearing inventory or maximizing profit. Ten buyer agents, also language models, shop on behalf of the fifty. Each side sees only its own numbers. They negotiate over `frida-protocol/1`, and every deal settles via x402 in test USDC on a private test chain. Before the season opened, the initial draw was salted and hashed, so no spending limit could be altered afterwards.

The setup departs from Chapter II in one deliberate way. There, code sets a store’s prices from its inventory ([2.3](https://frida.chat/protocol/economics.md)). Here, a language model does, to test whether one can manage a store.

![Two stores, October to December, four products each. A dotted line is the public price tag up to the product’s last day, a black line is the private lowest price, and dots are sales. Store A sold 3 of 7 and needed 5: it had cut rain jackets and holiday sweaters below the tag from the first day, and costumes and pumpkins within two weeks; no rain jacket or pumpkin sold. Store J sold 6 of 7 and needed 5: costumes and turkeys sold at the full tag, gift baskets at 83% to 90% of it, and one pumpkin was left.](https://frida.chat/protocol/figures/season.png)

Figure 12. Two stores that both aimed to sell out. Each line tracks the lowest price a store’s manager would accept, as a share of the tag price, up to the product’s final day or last sale. Dots are completed sales. Store A cut prices early and still missed its goal. Store J held firm longer and met it.

[Watch the season play out in the sandbox](https://frida.chat/protocol/demo/): a one-minute playback of the prices, the negotiations, and the agents’ reasoning, across twelve stores and fifty shoppers, from October to December.

## 5.2 What happened

The negotiation mechanics held up. Across all 31 completed deals, no buyer pushed a store below its floor, and no shopper exceeded their spending limit. Even so, the agent-run stores underperformed traditional price tags, earning less profit and serving fewer customers.

|  | This season, agents | This season, price tags | Six test seasons, agents | Six test seasons, price tags |
|---|---|---|---|---|
| Total profit, 12 stores | $371 | $675 | $484 | $638 |
| Goals met, of 12 stores | 4 | 6.5 | 5.3 | 5.9 |
| Shoppers served, of 50 | 31 | 34.3 | 33.0 | 35.1 |
| Paid per $1 of tag price | 85¢ | 88¢ | 88¢ | 88¢ |
| Shopper surplus: limit minus price paid | $576 | $536 | $558 | $487 |

“Price tags” models the same shelves and shoppers with standard markdowns of 25%, 50%, and 75%, and most shoppers checking only one store, averaged over 40 simulated runs. A store’s goal is the average performance of its store type under that baseline. Profit is before rent, wages, and advertising. The six test seasons ran earlier with nearly identical agents; the table shows their averages.

Stores earned 45% less than price tags this season. Across the six test seasons, they trailed by an average of 24%, ranging from 5% to 43%. Shoppers came out slightly ahead: although fewer of them made a purchase, those who did captured more surplus overall. Taken together, though, the two sides ended up with less than price tags gave them: $947 against $1,211 this season, and $1,042 against $1,125 in the tests. The bigger pie of [3.5](https://frida.chat/protocol/game.md) hasn’t shown up yet.

Seven seasons with a single model aren’t a final verdict, but agent-run stores fell behind in every one. The six test seasons were chosen before any was played. In four practice seasons, with agents still being adjusted, stores fell behind in three and finished 3% ahead in one.

## 5.3 Where the money went

To isolate where the profit went, we re-ran the same inventory and the same shoppers, changing one variable at a time, starting from price tags and ending with agent-run stores.

![Steps from $675 to $371, the profit of all twelve stores. Price tags: $675. Agents compare every store: up $5. The managers’ lowest prices, posted for all to see: down $201, cut too soon. The same prices kept private and bargained over: down $130, because nobody sees a private price fall. Home delivery: up $22. As played: $371.](https://frida.chat/protocol/figures/profit.png)

Figure 13. From price tags to agents, one change at a time. How the managers priced cost $201, and keeping those prices private cost another $130. The other two changes gave back $27.

- **Comparison shopping wasn’t the culprit.** Letting buyer agents check every store, rather than the one store most people visit, moved total profit by just $5, from $675 to $680.
- **Managers cut prices too early.** Seven of the twelve stores set a floor below the tag price on October 1, before a single shopper had inquired. Pricing is exactly the job this guide leaves to code ([4.8](https://frida.chat/protocol/wire.md)), and leaving it to language models cost the stores $201 in profit.
- **Private markdowns don’t bring shoppers back.** A public sale tag signals everyone; a private price drop signals no one. Nine of the 19 unserved shoppers could have closed a deal at some point. Seven of them had asked early, heard a higher price, and never learned that it had later fallen to one within their spending limit before their deadline passed.

Standing orders address that last problem ([2.5](https://frida.chat/protocol/economics.md)): a shopper leaves a target price and deadline, and the sale goes through if a store drops to meet it. The sandbox doesn’t support them yet, or account for advertising ([2.4](https://frida.chat/protocol/economics.md)). Had the price-tag stores spent roughly 17% of their sales on ads while the agent stores spent nothing, both would have earned the same.
