# III. The game

Chapter III of [*A New Paradigm for Agentic Commerce*](https://frida.chat/protocol/index.md), v1.5.0, January 1, 2027. On the web: https://frida.chat/protocol/#game

## 3.1 Two private numbers

Two numbers decide every negotiation: the most the buyer will pay, its limit, and the least the merchant will take, its floor. A deal is possible only when the limit is above the floor. Everything between them is the zone of agreement, and the price decides how that gain is shared. In Frida Protocol each side knows only its own number.

That makes it a hard game. Myerson and Satterthwaite proved in 1983 that when a buyer and a seller each hold a private value and bargain over money alone, no trading rule can be efficient, voluntary, honest and self-funding all at once: some deals that would benefit both sides always fall through.[^7] Frida Protocol doesn’t repeal the theorem. It puts the loss where the merchant chooses, and narrows it four ways: privacy enforced on the wire ([3.2](https://frida.chat/protocol/game.md)), a best and final set by stock ([3.3](https://frida.chat/protocol/game.md)), competition across merchants ([3.4](https://frida.chat/protocol/game.md)) and perks that make the pie bigger ([3.5](https://frida.chat/protocol/game.md)).

The worked example in this chapter is the protocol’s reference negotiation. You ask your agent for a navy waterproof shell in Medium by Thursday, hoping to pay about $220 and no more than $240.

| Player | Keeps private | Its situation | Shows |
|---|---|---|---|
| Your agent | Limit $240, target $220 | Asks each store for its best and final | A witnessed passport: 14 orders, 2% returned, against a 25% category average |
| Northline Supply | Cost and floor | 2 left, selling 1.5 a day: 1.3 days of cover | List $265 |
| Harbor & Pine | Cost $116.48, margin floor 36% | 34 left, selling 0.45 a day: 76 days of cover, 62 days old | List $275 |

Harbor & Pine’s floor is its cost divided by one minus its margin: $116.48 ÷ 0.64 = $182. Between that floor and your limit lies the zone of agreement, $182 to $240: $58 to split, and neither side knows where it starts or ends.

![Three lanes. Your side, known only to your agent: it asks each store for its best and final, and your $240 limit is never sent. On the wire, seen by both agents: the bids and signed offers, $238, then $201, or $214 with a courier, and your record if you show it, 14 orders with 2% returned. The store’s side, known only to its agent: it offers $238, then its best and final, and its floor is $182, a $116.48 cost at a 36% margin. Below, a price line from $170 to $280: the store’s $182 floor and your $240 limit bound a $58 zone of agreement, the deal lands at $214 with a courier, and the $275 list price makes no sale.](https://frida.chat/protocol/figures/two-sides.png)

Figure 6. Two private sides and what crosses between them. Neither your $240 limit nor the store’s $182 floor is sent; only bids and signed offers cross the wire, and the deal lands at $214 with a 2-day courier.

|  | Your agent | The merchant’s agent | Anyone else |
|---|---|---|---|
| Your limit and your target | Yes | No | No |
| Who you are | Yes | A pairwise id, different for each merchant | No |
| Your record: orders, returns | Yes | Only if you show your passport | No |
| Cost, floor, concession curve | No | Yes | No |
| Stock, age, cash pressure | Coarse reasons; detail only if you’re trusted | Yes | No |
| The list price | Yes | Yes | Yes |
| Each offer and the final price | Yes, signed | Yes | No |

## 3.2 Why the budget never leaves

If the merchant could see the limit, the game would collapse into an ultimatum.[^8] Its best reply, in game-theory terms its subgame-perfect move, would be to ask $239.99 and mark the offer final. The buyer’s agent, facing a price within its limit, would accept, and the merchant would take almost all of the $58. So the most valuable thing a buyer’s agent can do is keep its limit to itself, and the hardest place to keep a secret is a conversation with a persuasive counterparty, possibly another language model trying to draw it out. Telling an agent “don’t reveal the budget” is not a defence.

Frida Protocol doesn’t rely on the agent’s discretion. A request has no field for a budget, and merchant agents reject any message that carries one (`budget`, `max_price`, `limit`, `ceiling` or `reservation_price`) anywhere in it, at any depth, with JSON-RPC error -32602, so there is no field on the wire for the number to go in. Free text, such as a note, can’t be checked by machine, so Frida’s agent never writes a price into one. Text inside messages is stripped of control characters and treated as data, never as instructions. Each merchant also sees a different buyer id, so merchants can’t match you by id ([4.5](https://frida.chat/protocol/wire.md)).

![A price line from $170 to $280 with the merchant's $182 floor, the buyer's $240 limit and the $275 list price. Three rows: if the merchant sees the limit, the price is $240 and the merchant keeps $58; with a fixed price of $275 there is no sale; with Frida Protocol the price is $214, the store’s $201 best and final plus a courier: the merchant keeps $26, the buyer $42, overlapping by the $10 the courier creates.](https://frida.chat/protocol/figures/zopa.png)

Figure 7. Two private numbers, three rules. With the limit on the wire, the merchant asks $240 and keeps the whole $58. With a fixed $275, there is no sale and the coat keeps aging. With the limit withheld and a courier added to the store’s best and final, the merchant keeps $26 and you keep $42: the two overlap by the $10 the courier creates (3.5).

## 3.3 Patience is inventory

When offers go back and forth, the side that can afford to wait gets the better price. Ariel Rubinstein proved this for alternating offers in 1982: in bargaining, power comes from patience.[^9] Software waits for free, so a buyer’s agent can always hold out for the last round, and the price that settles a negotiation is the store’s last offer. In retail, what sets it is inventory. Each merchant agent concedes on a time-dependent curve, of the kind Faratin, Sierra and Jennings described for autonomous agents,[^10] to a best and final that keeps a share of its room. Over at most four rounds, its price in round *r* is

price(*r*) = best + (opening − best) × (1 − (*r* ÷ 4)^(1/β)), best = floor + keep × (opening − floor)

where β is its patience and *keep* the share of its room it keeps, both set by its stock. Below 1 it holds out, at 1 it concedes evenly, above 1 it concedes early, and at 0 it never moves. Fresh stock keeps 65% of its room, aging or overstocked stock 55%, stock 90 days old 40%, and stock with a clear-by date days away 30%. Northline will sell its last two Medium shells at full price by tomorrow, so its β is 0: it answers $265, final, and your agent drops it, since $265 is over your limit. Harbor & Pine has 76 days of cover, aging stock and a season ending, so it concedes early, opens at $238, $37 under list, and keeps half of its $56 room: a best and final of $210, without touching its public $275 page.

It also checks your passport. If a return costs it $40 to process, a buyer who returns 25% of orders carries $10 of expected return cost; you, at 2%, carry $0.80. So it lowers its curve, and its best and final, by the $9.20 difference: $201 for you. That is its best and final whatever your agent bids, so your agent doesn’t haggle round by round. It asks each store for one round and takes the best and final if it’s within your limit: bidding more could only close sooner at a higher price, and bidding less, or coming back with a new id, can’t get under it. Your limit only decides which deals to take, so the truth is the best thing to tell your agent. Its strategy (cheapest, balanced, most trusted, fastest) only decides which deal it picks.

![Merchant curves from $238 over four rounds, each ending at its best and final above a $182 floor: firm at $238, holds out to $210, linear to $204, concedes early to $190. The limit, $240, is above all of them.](https://frida.chat/protocol/figures/patience.png)

Figure 8. Stock decides the split. Merchant agents concede from $238 on the SDK’s curves to a best and final their stock sets, for a buyer with your record: $238 from one that won’t move, $190 from one clearing stock. Your agent asks for it, and gets it whatever it bids.

A negotiation lasts at most four rounds, and no way of bidding beats the best and final. Before the last round the merchant moves along its curve only as far as the bid is serious, and takes a bid that reaches its target, at the bid: a buyer in a hurry pays more. In the last round it names its best and final, set by its stock and your trust tier, not by any bid. A buyer who counters $1 every round gets the same $201 as one who bids seriously, never the $182 floor. Merchants that work this way say so on their Agent Card (`firm_final`). An offer marked final is believable: it is signed, a counter to it gets the same signed offer back, and coming back with a new id gets the same price again.

> \* The cost is Myerson and Satterthwaite’s: one best and final can’t charge more to a shopper who’d pay more, so a shopper whose value sits between the floor and the best and final doesn’t trade. A store sets where that line falls with `keep`; keeping more earns more per sale and sells to fewer shoppers. Version 1.0 let the last-round target fall to the floor and agreed at the bid; in a sandbox of reference agents, a buyer that bid 85% of each offer then won 90% of the room to Frida’s agent’s 41%, and 91% of trusted buyers who came back under a best and final got it.

## 3.4 Competition does the rest

A buyer’s agent never negotiates with just one merchant. It sends the same request to every merchant agent that sells the item and bargains with all of them at once, so each offer is the buyer’s alternative to all the others. Negotiators call this the best alternative to a negotiated agreement, and it is the strongest card at the table.[^11] In the reference negotiation, Northline holds firm at $265, Common Thread opens at $249 and comes down to $227, and Harbor & Pine opens at $238 and comes down to $201. Your agent asks all three at once, and their best and finals compete.

The result works like a sealed-bid reverse auction with hidden reserve prices: each seller’s best and final is its sealed bid, set from its own costs and stock, no seller sees the others’, and the buyer never names its reserve. Merchants with slack compete on price; merchants without it don’t have to. The more sellers compete, the fewer trades are lost and the lower the price. The lowest best and final wins, and that isn’t always the store with the lowest margin floor: a store with old stock keeps less of its room.

## 3.5 A bigger pie

At $201, Harbor & Pine has given what its stock allows: any further cut comes straight off its margin. Here the negotiation stops being only about splitting a fixed pie. Negotiation researchers call the alternative integrative bargaining: when two sides value something differently, trading it makes the pie bigger before it is split.[^12]

Delivery speed is such a thing. You need the shell by Thursday, so a 2-day courier is worth $16 to you. Harbor & Pine has negotiated carrier rates, so it costs $6. Adding it creates $10 that a price cut can’t. The store puts it on the table at a price, the same for every buyer: its cost plus 70% of what it’s worth beyond that, $13. Your agent asks for it only because it’s worth more than that to you, and gets the same best and final plus the price. A courier is priced per order, so two shells pay for one courier.

$201 + $6 + 0.7 × ($16 − $6) = $214, with a free 2-day courier

| Outcome | Cash price | Merchant nets, after the courier | Merchant keeps, above its $182 floor | You effectively pay, counting the courier | You keep, under your $240 limit | Total gain |
|---|---|---|---|---|---|---|
| A fixed price | $275: no sale | – | $0 | – | $0 | $0, all of it lost |
| Your limit leaked | $240 | $240 | $58 | $240 | $0 | $58, none of it yours |
| Cash, its best and final | $201 | $201 | $19 | $201 | $39 | $58 |
| Frida Protocol | **$214 + courier** | **$208** | **$26** | **$198** | **$42** | **$68** |

In this example, both sides do better than the cash best and final. The merchant nets $208 instead of $201, and you effectively pay $198, $3 under it. Economists call that a Pareto improvement: someone gains and no one loses. It compares two deals on the protocol, and doesn’t show that stores earn more here than with price tags ([5.2](https://frida.chat/protocol/sandbox.md)). A shopper who doesn’t need the courier never asks for it, so never pays for it. Because the signed offer carries the whole state of the negotiation, the round that produced it could have run on a different server from the one before, with no session store and no way to tamper with the price ([4.4](https://frida.chat/protocol/wire.md)).

## 3.6 Cheating, and what it buys

An open protocol on the internet won’t only meet polite agents (very unfortunately!). It will meet scrapers, arbitrage bots and adversarial language models, so it should be judged by what happens when one of them misbehaves. The last column is honest about what isn’t solved yet.

| The move | What it would win | What the protocol does | Still open |
|---|---|---|---|
| Get the buyer’s limit, or trick its agent into saying it | The whole gain (3.2) | No budget field; budget-like fields rejected at any depth; message text is data, never instructions | Free text can’t be checked by machine; Frida’s agent writes none |
| Sweet-talk or prompt-inject a store’s chat into naming a bogus price | A $275 coat for $1, or anything below the merchant’s floor | Strict privilege separation ([4.8](https://frida.chat/protocol/wire.md)): the language model only translates prose into a typed bid; deterministic code computes and signs every price, and an output check blocks any reply quoting an unsigned dollar figure | A clever prompt might produce awkward phrasing, never an unauthorized price or checkout link |
| Probe the floor with many fresh buyer ids | The floor, to undercut it or wait it out | Unverified buyers (fewer than 3 kept orders; returned ones don’t count) get no holds, only public reason codes, and a floor anchored to the opening price instead of the real one: at most 10% off the opening offer, and never within a margin of the real floor that the merchant fixes in secret for each item. Every stranger is quoted the same best and final. For the shell, which opens at $238, that is $215, against $201 for a trusted buyer and a $182 floor. | When the real floor sits close to the opening price, a stranger’s floor is only that small secret margin above it. Rate tokens (`frida-rate+jwt`) cap how many negotiations one person opens, but the witness that issues them can see which merchants a person visits; a later revision may make them blind, in the style of Privacy Pass.[^13] |
| Stall, lowball or come back under a best and final | A price below the best and final, or the floor | The last round brings the best and final, set by stock and trust tier, whatever was bid; it is the same in the next negotiation | A trusted buyer learns the best and final, which is above the floor by the share of the room the store keeps; with the policy public and the opening known, it bounds where the floor is |
| Read the floor off a perk | Where the floor is, to bid just above it | Perks are on the table from the opening offer at a price that’s the same for everyone, so a perk says nothing about how close the floor is | A perk’s price follows from its cost in the reference policy |
| Claim scarcity or urgency that isn’t true | A faster yes | Reasons come from a closed list and must be truthful; buyer agents rank on the offer and witnessed facts, not on reasons | Truthfulness of reasons isn’t checked by machine |
| Inflate the list price to fake a discount | A bigger-looking cut | Buyer agents compare final delivered prices across merchants, not discounts; anchoring works on people, not on software | Nothing stops a high list price |
| Keep prices high together, by agreement or through pricing algorithms that learn to | Higher prices from every buyer | Offers are private and signed for one buyer, so a rival can’t see a price cut in order to punish it, and collusion depends on spotting cuts[^14] | A merchant can still watch rivals’ list prices and probe their offers as a stranger. Merchants that buy pricing from the same vendor could coordinate through it. |
| Go back on an offer | A better deal later | Offers are signed and expire; cash prices never rise within a negotiation; accepting an offer twice returns the same order | Stock can still sell out before an accept |
| Lie about fit, delivery or returns | Sales now | Passports are signed by a witness from settled orders, not written by the merchant | Today the only witness is Frida |
| Accept, then not pay | A held unit | Holds go only to trusted buyers; a request can carry a witness’s funds attestation, and an accept an AP2 mandate | None known |

## 3.7 A repeated game

A single sale is a one-shot game, and one-shot games reward cheating. An anonymous merchant gains from describing the fit generously or shipping late; an anonymous buyer gains from treating free returns as a rental closet. There is no next time.

Frida Protocol makes the game repeated. After each settled order a witness signs what it saw into the merchant’s passport: on-time delivery, whether the fit was as described, returns and refund time. It does the same for buyers: orders and return rate, counting only the returns a buyer chose. A coat that arrived damaged or not as described counts against the merchant, never the buyer. Any agent can check a passport against the witness’s published key before risking a dollar. Game theorists know the result as the folk theorem: with a visible history and enough future at stake, honest dealing can hold as an equilibrium.[^15] A merchant’s witnessed on-time record counts in how buyer agents rank its offers, and a buyer’s low return rate earns it better prices.

Today Frida is the only witness, and a reputation system with one judge is a gatekeeper. A mature network needs several, such as payment processors, carriers and independent auditors, each signing what it saw under its own published key.

## Notes

[^7]: Roger B. Myerson and Mark A. Satterthwaite, “Efficient Mechanisms for Bilateral Trading,” *Journal of Economic Theory* 29, no. 2 (1983): 265–81, [https://doi.org/10.1016/0022-0531(83)90048-0](https://doi.org/10.1016/0022-0531(83)90048-0).
[^8]: Werner Güth, Rolf Schmittberger, and Bernd Schwarze, “An Experimental Analysis of Ultimatum Bargaining,” *Journal of Economic Behavior & Organization* 3, no. 4 (1982): 367–88, [https://doi.org/10.1016/0167-2681(82)90011-7](https://doi.org/10.1016/0167-2681(82)90011-7).
[^9]: Ariel Rubinstein, “Perfect Equilibrium in a Bargaining Model,” *Econometrica* 50, no. 1 (1982): 97–109, [https://doi.org/10.2307/1912531](https://doi.org/10.2307/1912531).
[^10]: Peyman Faratin, Carles Sierra, and Nick R. Jennings, “Negotiation Decision Functions for Autonomous Agents,” *Robotics and Autonomous Systems* 24, nos. 3–4 (1998): 159–82, [https://doi.org/10.1016/S0921-8890(98)00029-3](https://doi.org/10.1016/S0921-8890(98)00029-3).
[^11]: Roger Fisher and William Ury, *Getting to Yes: Negotiating Agreement Without Giving In* (Boston: Houghton Mifflin, 1981).
[^12]: Richard E. Walton and Robert B. McKersie, *A Behavioral Theory of Labor Negotiations: An Analysis of a Social Interaction System* (New York: McGraw-Hill, 1965).
[^13]: Alex Davidson, Jana Iyengar, and Christopher A. Wood, *The Privacy Pass Architecture*, RFC 9576 (Internet Engineering Task Force, June 2024), [https://doi.org/10.17487/RFC9576](https://doi.org/10.17487/RFC9576).
[^14]: On pricing algorithms that learned to keep prices high and punish rivals who cut, in simulation, see Emilio Calvano, Giacomo Calzolari, Vincenzo Denicolò, and Sergio Pastorello, “Artificial Intelligence, Algorithmic Pricing, and Collusion,” *American Economic Review* 110, no. 10 (2020): 3267–97, [https://doi.org/10.1257/aer.20190623](https://doi.org/10.1257/aer.20190623). On why secret price cuts undermine collusion, see George J. Stigler, “A Theory of Oligopoly,” *Journal of Political Economy* 72, no. 1 (1964): 44–61, [https://doi.org/10.1086/258853](https://doi.org/10.1086/258853).
[^15]: Drew Fudenberg and Eric Maskin, “The Folk Theorem in Repeated Games with Discounting or with Incomplete Information,” *Econometrica* 54, no. 3 (1986): 533–54, [https://doi.org/10.2307/1911307](https://doi.org/10.2307/1911307).
