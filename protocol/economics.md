# II. The economics

Chapter II of [*A New Paradigm for Agentic Commerce*](https://frida.chat/protocol/index.md), v1.5.0, January 1, 2027. On the web: https://frida.chat/protocol/#economics

## 2.1 Why price tags exist

The price tag is younger than it looks. Department stores such as Wanamaker’s in Philadelphia and Le Bon Marché in Paris made fixed prices the norm in the second half of the nineteenth century.[^3] Before them, most retail was bargained, and prices moved with the hour of the day, the freshness of the goods and the cash the merchant needed that week.

The fixed price won because bargaining is expensive for people. It takes time, information and nerve, and nobody wants to negotiate a jacket, a bag of coffee and a dinner reservation in the same afternoon. Commerce gave up precision in exchange for peace of mind.

The first agent-commerce protocols inherited that trade without questioning it: we built negotiators that never tire, then sent them to pay the sticker price. Software isn’t worn out by haggling or swayed by a crossed-out list price. When both sides have an agent, agreeing a price costs a few messages and a second or two, and the reason for a single public price goes away.

When the public dismissed agentic commerce as just automated e-commerce, that skepticism was completely natural, and honestly, they were right. Even with brand-new infrastructure, everyone was still building on old retail principles rather than thinking from first principles.

## 2.2 What a fixed price leaves on the table

A merchant’s lowest acceptable price, its floor, is not constant. A waterproof shell in its first week of autumn earns full margin and sells quickly. Sixty-two days later, with 34 left in Medium selling 0.45 a day, it has about 76 days of stock on the shelf and spring on the way. Holding it costs money, and a markdown gets likelier every week. Its price tag hasn’t moved, and that mismatch fails in three ways.

- **Trades that never happen.** Buyers who would pay more than the merchant’s floor today, but less than its list price, leave empty-handed. Each of those trades would leave both sides better off, and none happens. That gap is where deadweight loss emerges (Figure 3).
- **Markdowns that teach waiting.** When the merchant finally runs a public sale, say from $275 to $199, it hands $76 to every buyer who would have paid list, because a posted price can’t tell the shopper who would pay $275 from the one who will only pay $199. It also teaches all of them to wait for the next one. Economists know the pattern from the Coase conjecture: a seller that can’t commit to its price ends up competing with its own future discounts.[^4] Once shoppers expect the jacket to reach $199 by its sixtieth day, fewer pay $275 before then, and winning them back takes an earlier or deeper sale next season.
- **Paying for attention up front.** Because a storefront can’t clear stock privately, the merchant buys attention instead, and pays for each click before it knows whether anyone will buy ([2.4](https://frida.chat/protocol/economics.md)). Say a hundred people click an ad at $2.50 and two of them buy: the merchant has spent $250, or $125 an order, before shipping a box. The price has to carry that cost, so an order that must earn back $125 of advertising has $125 less to give the buyer.

![A downward-sloping line of buyers' limits from $300 to $150. At a fixed list price of $275, ten buyers buy; a triangle between the line and the $182 floor marks 37 buyers who would pay more than the floor but less than list. A dashed box under a $199 markdown marks what the markdown gives to buyers who would have paid list.](https://frida.chat/protocol/figures/surplus.png)

Figure 3. What a fixed price leaves on the table. Illustrative: 60 buyers with limits from $300 down to $150, a $275 list price and a $182 floor today. At $275, ten buy and 37 who would pay more than the floor don’t. A public markdown to $199 wins most of them back, and gives the dashed box to the ten who would have paid list.

Frida Protocol prices each request instead. A trade can clear anywhere between the merchant’s floor and that buyer’s limit, privately, while the list price stays where it is. A buyer whose agent could have paid list can still bargain; what goes away is the public markdown, not the bargain. How much room the merchant gives depends on its stock, and on the buyer’s witnessed record if the buyer chooses to show it ([2.3](https://frida.chat/protocol/economics.md)). When an agent asks for a price, the answer doesn’t depend on how much the buyer is willing to pay, because the merchant isn’t told.

## 2.3 Inventory melts

Think of stock less as boxes on a shelf and more as ice sculptures. Every unit has a clock: seasonal stock loses value as the season runs out, and a table for two at 7:30 is worth nothing at 8:00. A merchant agent reads five signals and turns them into a private floor and a concession curve for every SKU, each time it is asked. The thresholds below are from the reference policy in the SDK; merchants can replace it with their own.

| Signal | What the agent reads | What it does | In the example |
|---|---|---|---|
| 1. Velocity and days of cover | Units on hand, divided by units sold a day | Under a week of cover with 3 or fewer left: firm at list. Over 45 days of cover: room to move. | Northline’s Medium shell: 2 left, selling 1.5 a day, firm at $265 |
| 2. Aging and perishability | Days in stock; hours to a deadline | Past 45, 60 and 90 days, the price steps down and the curve steepens. In the last 3 hours before a deadline, capacity falls toward its floor. | Harbor & Pine’s shell: 62 days old, opens at $238 against a $275 list |
| 3. Unit economics | Cost of goods | A margin floor it never crosses. Perks on the table at a price, worth more to a buyer than they cost. | A 36% margin on a $116.48 cost: floor $182 |
| 4. Warehouse and cash | Congestion, payroll, packing backlog | Clears bulky stock before a delivery lands; trades 5% of margin for cash now; moves demand to slower shipping when packing is behind. | A container lands Friday: bulky stock 4% lower |
| 5. Counterparty quality | The buyer’s witnessed return rate | Passes on the return cost it expects to save. | 2% returns against a 25% category average: $9.20 off |

![Left: a shell with 34 on hand opens at $262 from day one, steps down to $249 at 45 days, $238 at 60 and $221 at 90, above a $182 floor. Right: a table for two holds $136 until three hours before seating, then falls to $88.40; an hour out it is $104.](https://frida.chat/protocol/figures/melting.png)

Figure 4. Inventory on a clock, priced by the SDK’s reference policy. Left: a shell with 76 days of cover opens below list from the first day, then steps down at 45, 60 and 90 days, never below its margin floor. Right: a table for two holds its price until three hours before seating, then falls toward its floor, the most the restaurant will give.

## 2.4 From the ad tax to the buyer

Much of digital advertising is a toll on search. It exists because a person can’t survey four hundred stores in two seconds. An agent can. On the web, a merchant pays to be seen, by the click or the view, whether or not anyone buys. With Frida Protocol a merchant pays nothing to be asked: the buyer’s agent sends its request to every merchant agent that sells the item. Money that would have gone into winning that buyer can go into the price instead, as a concession paid only when a sale actually closes.

|  | The web | Frida Protocol |
|---|---|---|
| To reach a buyer, the merchant pays | Ad networks and marketplaces | Nobody: the request comes to its agent |
| It pays | Before it knows whether anyone will buy | Only in a sale it agreed to |
| The money goes to | The ad network | Nobody else: the merchant keeps it, or gives it to the buyer as a lower price or a perk |
| The sale goes to | The best ad | The best offer from a merchant whose record checks out |

That claim has three limits. It is untested: no store in our simulated market pays for ads ([5.2](https://frida.chat/protocol/sandbox.md)). It holds once the buyer’s agent knows which merchants sell the item. Finding them is the discovery layer’s job (Figure 1), and whoever runs a catalog or an index could charge merchants to be included or ranked higher, moving the toll instead of removing it. And it covers winning a shopper who already knows what to buy: search ads, retargeting, clearance promotions. Spending to make people want a brand in the first place stays.

## 2.5 A private order book

Negotiating on the spot suits a buyer in a hurry. Buyers who are not in a rush can leave a standing order, which is a signed AP2 mandate with a deadline to buy if a merchant clears at or below their price limit. Across buyers, those mandates form a private order book of real demand.

The merchant sees the book only in $5 price bands. A band tells it roughly what a buyer would pay, but never who placed the order or their exact limit. It can sweep it at a single private price to clear aging stock. In Figure 5, Harbor & Pine has 18 overcoats left after 75 days in stock, with a $295 list price, a $124 unit cost, and a $193.75 price floor. Sweeping at $225 fills all 18 coats for $4,050 in revenue, which is $1,818 above the $2,232 unit cost for those 18 coats, or a 44.9% gross margin, with zero ad spend. Setting a lower sweep price would not sell more coats because supply is capped at 18, while a higher price would leave coats unsold.

![Bars for sweep prices from $245 down to $200 show standing orders that would fill: 2, 5, 8, 12, 18, 23, 27 and 30. A dashed line marks 18 coats on hand. Revenue labels peak at $4,050 for $225; the floor is $193.75.](https://frida.chat/protocol/figures/book.png)

Figure 5. The book for one coat (18 on hand, floor $193.75). Each bar counts the standing orders that fill if the merchant sweeps at that price; the label is the revenue, capped by the coats it has. $225 clears the most.

In a sweep of stock on hand, every filled order pays the same $225, whatever its limit, as in the call auctions that open and close stock exchanges. Since what a buyer pays there doesn’t depend on its own limit, there is little reason to understate it. Shading a limit only risks missing a fill that would have cost the same, as long as the book is deep enough that no one order decides where the merchant sweeps. In market terms, retail gets a dark pool. Aging stock moves in a block, privately, and the posted $295 never moves. An order that a store buys stock for is different. It is filled alone, at a price that can depend on its band, so a lower limit can mean a lower price ([5.3](https://frida.chat/protocol/sandbox.md)).

A book could teach waiting, as public markdowns do ([2.2](https://frida.chat/protocol/economics.md)). A buyer’s agent that guesses how a merchant’s price falls with age could park a low order and sit. Three things blunt that. Buyers never see the book or when a merchant sweeps it, so there is no sale date to wait for. Waiting carries risk, because the coat can go first to a spot buyer or to a higher order. And however long a buyer waits, the price stops at the merchant’s floor, which its agent won’t cross. A patient buyer can still win by waiting; it just can’t count on it.

## 2.6 When prices clear at machine speed

Zoom out from one coat to an economy in which buyer and merchant agents agree prices in seconds. The effects could reach well past the checkout. This section is a forecast. Our runs don’t test it.

|  | Today | When agents agree prices |
|---|---|---|
| Finding buyers | Paid search and ads, because people can’t compare hundreds of stores | A buyer’s agent asks every merchant agent that sells the item; being asked is free |
| Changing a price | Slow and costly (economists call these menu costs), so prices stick[^5] | Free: prices follow stock, deliveries, payroll and demand as they change |
| Overstock | Builds until a clearance sale, and the swings ripple back up the supply chain (the bullwhip effect)[^6] | Clears early and quietly, a few units at a time, with less left over to destroy |
| Price statistics | Posted prices are a fair guide to what people pay | Posted prices say less; measuring inflation needs the prices actually paid |
| Personal data | Personalised pricing can mean charging people more for who they seem to be | The price follows the merchant’s stock; the one buyer signal is a record the buyer chooses to show |
| Marketplaces | Independent shops rent a marketplace’s search bar, checkout and trust | The buyer’s agent searches, UCP, ACP and AP2 check out, and passports carry trust to any shop |
| What wins | Persuasion: ads, countdown timers, coupon pop-ups | Fundamentals: landed cost, accurate sizing, fast delivery |

The line between clearing stock and surveillance pricing matters most. Personalised pricing has often meant using what a shopper seems to be (a device, a zip code, an inferred urgency) to charge more. Frida Protocol is built the other way round. Prices answer to the merchant’s operating state, buyer ids are pairwise, so an id alone can’t link you from one store to the next, and no merchant is told exactly what a buyer would pay. The one buyer signal is the return record a buyer may present, and showing it can only help: it lowers the price and unlocks the merchant’s real curve. Buyers who show nothing are treated as strangers ([4.6](https://frida.chat/protocol/wire.md)), as a defence against probing, not a judgement about them.

The same machinery could unbundle the big marketplaces. Their hold on independent shops rests on three conveniences for tired people: one search bar, one checkout and one guarantee of trust. When a buyer’s agent does the searching, open protocols do the checkout and witnessed passports carry trust between sites, an independent bootmaker with a 99% on-time record could compete on equal footing inside every assistant, without paying for a marketplace listing or an ad auction.

## Notes

[^3]: Michael B. Miller, *The Bon Marché: Bourgeois Culture and the Department Store, 1869–1920* (Princeton, NJ: Princeton University Press, 1981).
[^4]: R. H. Coase, “Durability and Monopoly,” *Journal of Law and Economics* 15, no. 1 (1972): 143–49, [https://doi.org/10.1086/466731](https://doi.org/10.1086/466731).
[^5]: N. Gregory Mankiw, “Small Menu Costs and Large Business Cycles: A Macroeconomic Model of Monopoly,” *Quarterly Journal of Economics* 100, no. 2 (1985): 529–37, [https://doi.org/10.2307/1885395](https://doi.org/10.2307/1885395).
[^6]: Hau L. Lee, V. Padmanabhan, and Seungjin Whang, “Information Distortion in a Supply Chain: The Bullwhip Effect,” *Management Science* 43, no. 4 (1997): 546–58, [https://doi.org/10.1287/mnsc.43.4.546](https://doi.org/10.1287/mnsc.43.4.546).
