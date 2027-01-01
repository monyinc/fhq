#!/usr/bin/env python3
"""The demo page's figures. Each one is meant to be understood alone: a title that says what happened, one
line on what is being looked at, one thing drawn, and a small frida mark. Every number comes from
../season.json and ../average.json, so run this again after recording a new season.

They are text and graphics in ../index.html, which this writes between each figure's markers, and ../demo.css
says how they look. It then takes a picture of each from the page itself, to share on its own. The captions
in ../index.html are written by hand: read them again too.

    python3 protocol/demo/photos/build.py            all of them
    python3 protocol/demo/photos/build.py goals      one of them

Needs Playwright for Python with its Chromium.
"""
import functools
import http.server
import json
import re
import sys
import threading
from datetime import date, timedelta
from html import escape
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
INDEX = HERE.parent / 'index.html'
SEASON = json.loads((HERE.parent / 'season.json').read_text())
AVERAGE = json.loads((HERE.parent / 'average.json').read_text())
MARKET, DEALS = SEASON['market'], SEASON['deals']
RESULTS, STORES, SHOPPERS = MARKET['results'], MARKET['stores'], MARKET['shoppers']
START = date.fromisoformat(SEASON['calendar']['start'])
DAYS = SEASON['calendar']['days']


def usd(cents):
    return f'${cents / 100:,.2f}'.removesuffix('.00')


def dollars(cents):
    return f'${round(cents / 100):,}'


def day(t):
    return min(DAYS, int(t * DAYS) + 1)


def dated(n):
    d = START + timedelta(days=n - 1)
    return f'{d:%B} {d.day}'


def brief(n):
    return dated(n).replace('October', 'Oct').replace('November', 'Nov')


def store(slug):
    return next(s for s in STORES if s['slug'] == slug)


def order(n):
    return next(x for x in SHOPPERS if x['id'].endswith(f'-{n}'))


def last_prices(x, at):
    """Each store's last price to one shopper on one day, lowest first, without delivery."""
    said = [e for e in SEASON['feed'] if e['job'] == x['id'] and e['type'] == 'offer' and e.get('final') and not e.get('extras') and day(e['at'] / SEASON['window_ms']) == at]
    return sorted({e['store']: e['price'] for e in said}.items(), key=lambda p: p[1])


# ───────── the figures ─────────
def bar(share, cls=''):
    """A bar, as a share of its track. Sizes are attributes, since the season server's policy blocks inline styles."""
    return f'<svg class="meter{cls}" aria-hidden="true"><rect width="{max(0, min(1, share)) * 100:.1f}%" height="100%"/></svg>'


def goals():
    groups = {g: [] for g in ('Most profit', 'Highest sales', 'Best margin', 'Sell out')}
    for r in RESULTS['stores']:
        st = store(r['slug'])
        had = sum(l['units'] + sum(p['quantity'] for p in l['purchases']) for l in st['shelf'])
        sold = sum(l['sold'] for l in st['shelf'])
        tags = sum(l['drawn'] * l['list'] for l in st['shelf'])
        need = st['target'] / 100
        # Its profit in dollars comes first, whatever it was after. A store that wants the most profit has said all there is to say.
        made = f"{dollars(r['profit'])} profit" if sold else 'No sales'
        said = {'Most profit': f'target {dollars(need * tags)}',
                'Highest sales': (f"{dollars(r['revenue'])} sold, " if sold else '') + f'target {dollars(need * tags)}',
                'Best margin': (f"{r['score']}¢ per $1, " if sold else '') + f"target {st['target']}¢",
                'Sell out': (f'{sold} of {had} sold, ' if sold else '') + f"target {st['target']}%"}[st['goal']]
        groups[st['goal']].append((-r['profit'], f'<li class="{"ok" if r["met"] else ""}"><b>{st["name"]}</b><span>{made}</span><span class="said">{said}</span>{bar(r["score"] / r["target"])}</li>\n'))
    met, rows = sum(r['met'] for r in RESULTS['stores']), len(RESULTS['stores'])
    assert abs(sum(r['profit'] for r in RESULTS['stores']) - RESULTS['profit']) < 1
    people, agents = RESULTS['people'], RESULTS['agents']
    assert (dollars(people['profit']), round(people['met']), dollars(agents['profit']), round(agents['met'])) == ('$900', 8, '$983', 5), 'the caption says what price tags average here'
    body = '<div class="two">' + ''.join(f'<section><h4>{g}</h4><ul class="goals">{"".join(line for _, line in sorted(xs))}</ul></section>' for g, xs in groups.items()) + '</div>'
    return (f'Stores made {dollars(RESULTS["profit"])} in profit, and {met} of {rows} met their goal',
            'Each store had one goal, set before opening. A full bar means it reached its target.', body, None)


SQUARE = '<i class="{0}"></i>'


def shoppers():
    served = [x for x in SHOPPERS if x.get('deal')]
    without = [x for x in SHOPPERS if not x.get('deal')]
    # A shopper who heard no last price found no store with enough left.
    heard = {e['job'] for e in SEASON['feed'] if e['type'] == 'offer'}
    dear = [x for x in without if x['id'] in heard]
    short = len(without) - len(dear)
    assert len(served) == RESULTS['served']
    squares = SQUARE.format('yes') * len(served) + SQUARE.format('dear') * len(dear) + SQUARE.format('none') * short
    key = ''.join(f'<li>{SQUARE.format(c)}<span><b>{n}</b> {t}</span></li>\n' for c, n, t in [
        ('yes', len(served), 'bought at or below their limit'),
        ('dear', len(dear), 'found every price above their limit'),
        ('none', short, 'found no store with enough left')] if n)
    assert DEALS and all(d['paid'] <= d['value'] + .5 and d['cash'] >= d['best'] - .5 for d in DEALS.values()), 'the caption says nobody broke a limit or a floor'
    return (f'{len(served)} of {len(SHOPPERS)} shoppers got what they needed',
            'Each square represents a shopper whose agent had to buy before a deadline without exceeding a private limit.',
            f'<div class="crowd"><div class="squares" aria-hidden="true">{squares}</div>\n<ul class="who">{key}</ul></div>', None)


def kept():
    sold = [(x, DEALS[x['deal']]) for x in SHOPPERS if x.get('deal')]
    limit, paid = sum(x['limit'] for x, _ in sold), sum(d['paid'] for _, d in sold)
    left = RESULTS['kept']
    assert abs(limit - paid - left) < 1
    at = f'{100 * paid / limit:.1f}%'
    svg = (f'<svg class="split" role="img" aria-label="{dollars(paid)} paid, delivery included, and {dollars(left)} kept"><rect width="100%" height="42" class="left"/><rect width="{at}" height="42"/><line x1="{at}" x2="{at}" y2="42"/>'
           f'<text class="big" y="80">{dollars(paid)}</text><text class="q" y="101">paid (delivery included)</text><text class="big left" x="{at}" y="80">{dollars(left)}</text><text class="q" x="{at}" y="101">kept</text></svg>')
    return (f'Buyers paid {dollars(left)} less than their combined limits',
            f'Across the {len(sold)} buyers, total limits came to roughly {dollars(round(limit / 1000) * 1000)}.',
            f'{svg}\n<p class="beside">{dollars(left)} kept, vs. {dollars(RESULTS["people"]["kept"])} on average with human shoppers on price tags, and {dollars(RESULTS["agents"]["kept"])} with buying agents.</p>', None)


def below():
    sold = [(x, DEALS[x['deal']]) for x in SHOPPERS if x.get('deal')]
    # Any store can order in what it sells, so what counts is the lowest tag at any of them.
    lowest = lambda x: x['quantity'] * min(l['list'] for s in STORES for l in s['shelf'] if l['item'] == x['item'])
    under = sorted(((lowest(x), x['limit'], d['paid'], x['goods'], d['via']) for x, d in sold if x['limit'] < lowest(x)), reverse=True)
    count = {3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight'}
    waited = sum(1 for u in under if u[4] == 'taken')
    assert all(u[4] in ('taken', 'later', 'asked') for u in under)
    name = lambda g: re.sub(r'^1 ', '', g)[0].upper() + re.sub(r'^1 ', '', g)[1:]
    head = '<thead><tr><td></td><th>Lowest Tag</th><th>Buyer’s Limit</th><th>Paid</th></tr></thead>'
    rows = [f'<tr><td>{name(g)}</td><td><s>{dollars(t)}</s></td><td>{dollars(l)}</td><td><b>{dollars(p)}</b></td></tr>\n' for t, l, p, g, _ in under]
    half = (len(rows) + 1) // 2
    body = '<div class="two">' + ''.join(f'<table>{head}<tbody>{"".join(part)}</tbody></table>' for part in (rows[:half], rows[half:])) + '</div>'
    return (f'{len(under)} of {len(sold)} buyers beat a prohibitive price tag',
            f'{count[len(under) - waited]} received a lower private quote. {count[waited]} left a standing order that a store later filled.', body, None)


def same():
    """The same ways to set a price, with reordering and with a fixed stock, so only one thing differs between two rows."""
    world = {w['name']: w for w in AVERAGE['matched']}
    sets = [('Stores can reorder after a sale', ''), ('Stores sell only what they opened with', ', fixed stock')]
    rows = [('Frida Protocol', 'Frida Protocol'), ('Agents, price tags', 'Agents reading price tags'), ('People, price tags', 'People reading price tags')]
    top = max(w['both'] for w in world.values())
    for _, end in sets:
        ours, agents, people = (world[n + end] for _, n in rows)
        assert ours['profit'] < agents['profit'] and ours['kept'] > max(agents['kept'], people['kept']), 'the title no longer fits the averages'

    def line(name, w):
        a, b = 100 * w['profit'] / top, 100 * w['both'] / top
        return (f'<li class="{"ours" if name == "Frida Protocol" else ""}"><b>{name}</b><svg class="meter" aria-hidden="true"><rect class="left" width="{b:.1f}%" height="100%"/><rect width="{a:.1f}%" height="100%"/><line x1="{a:.1f}%" x2="{a:.1f}%" y2="100%"/></svg>'
                f'<span>{dollars(w["profit"])}</span><span>{dollars(w["kept"])}</span></li>\n')
    body = ''.join(f'<ul class="same"><li class="top"><h4>{t}</h4><span>Stores</span><span>Shoppers</span></li>\n' + ''.join(line(name, world[n + end]) for name, n in rows) + '</ul>' for t, end in sets)
    return ('Shoppers keep the most on Frida, and stores earn more when agents read price tags',
            f'What stores earned and shoppers kept in an average season, over {AVERAGE["seasons"]} simulated seasons.', body,
            f'{AVERAGE["seasons"]} simulated seasons, each with {len(STORES)} stores and {len(SHOPPERS)} shoppers')


def many():
    world = {w['name']: w for w in AVERAGE['worlds']}
    ours, tags = world['Frida Protocol'], world['People reading price tags']
    of = {g: sum(1 for s in STORES if s['goal'] == g) for g in {s['goal'] for s in STORES}}
    rows = [('Highest sales', 'revenue'), ('Sell out', 'clear'), ('Most profit', 'profit'), ('Best margin', 'margin')]

    better = {k: round(100 * ours['by_goal'][k] / of['Sell out']) - round(100 * tags['by_goal'][k] / of['Sell out']) for _, k in rows}
    assert better['revenue'] > 0 > max(better['clear'], better['profit'], better['margin']), 'the title no longer fits the averages'

    def pair(goal, k):
        a, b = (round(100 * w['by_goal'][k] / of[goal]) for w in (ours, tags))
        one = lambda cls, n: f'<p class="{cls}"><svg width="{n * 0.85:.1f}%" aria-hidden="true"><rect width="100%" height="100%"/></svg>{n}%</p>'
        return f'<li><b>{goal}</b><div>{one("ours", a)}{one("tags", b)}</div></li>\n'
    gaps = [ours['against']['by_goal'][k] for _, k in rows]
    assert all(lo * hi > 0 for _, lo, hi in gaps) and 3 <= max(max(hi - x, x - lo) for x, lo, hi in gaps) / 3 * 100 < 4.5, 'the caption says how far chance could move each gap'
    return ('More stores reach a sales goal on Frida, and fewer reach the other three',
            f'Share of stores meeting their goal across {AVERAGE["seasons"]} simulated seasons.',
            '<p class="legend"><span><i class="ours"></i>Frida Protocol</span><span><i></i>Price tags, people shopping</span></p>\n<ul class="many">' + ''.join(pair(*r) for r in rows) + '</ul>',
            f'{AVERAGE["seasons"]} simulated seasons, each with {len(STORES)} stores and {len(SHOPPERS)} shoppers')


def ask():
    x = order(42)
    deal = DEALS[x['deal']]
    at = day(deal['t'])
    assert deal['via'] == 'later' and dated(deal['arrives']) == 'December 6', 'the caption says when it came'
    heard = last_prices(x, at)
    top = max(p for _, p in heard)
    rows = ''.join(f'<li class="{"ok" if s == deal["store"] else ""}"><b>{store(s)["name"]}</b>{bar(p / top)}<span class="said">{usd(p)}</span></li>\n' for s, p in heard)
    words = {3: 'three', 4: 'four', 5: 'five'}[len(heard)]
    assert deal['paid'] == heard[0][1]
    return (f'{words.capitalize()} stores quoted a Christmas tree; the lowest won',
            f'On {dated(at)}, a shopper’s agent queried {words} stores at once. None saw the shopper’s limit or rival quotes.',
            f'<ul class="ask">{rows}</ul>', None)


def turkey():
    st = store('store-d')
    l = next(y for y in st['shelf'] if y['item'] == 'turkey')
    # A day's start is saved to three places, which can fall just short of it.
    pts = [(day(p[0] + .0005), p[1]) for p in l['trace']]
    last = l['ends']
    drop = next(p for p in pts if p[1] < 4000)
    assert last - drop[0] <= 7, 'the title says it fell in the last week'
    ahead = [p for p in l['purchases'] if p['for'] == 'shelf']
    assert sum(p['quantity'] for p in ahead) == 3 and l['sold'] == 1 and [dated(day(d['t'])) for d in DEALS.values() if d['store'] == 'store-d' and d['item'] == 'turkey'] == ['November 2'] and max(day(d['t']) for d in DEALS.values() if d['item'] == 'turkey') == 37, 'the caption tells what became of its turkeys'

    asked = [e for e in SEASON['feed'] if e['type'] == 'offer' and e.get('final') and next(s for s in SHOPPERS if s['id'] == e['job'])['item'] == 'turkey']
    each = lambda slug: {e['price'] // next(s for s in SHOPPERS if s['id'] == e['job'])['quantity'] for e in asked if e['store'] == slug}
    quiet = max(day(e['at'] / SEASON['window_ms']) for e in asked)
    assert each('store-d') == {4500} and each('store-j') == {3000} and dated(quiet) == 'November 6' and dated(drop[0]) == 'November 21', 'the caption says what shoppers were quoted, and when they stopped asking'

    x, y = (lambda d: round((d - 1) / (last - 1) * 100, 2)), (lambda c: round((1 - c / 5000) * 100, 2))
    path = f'M0 {y(pts[0][1])}' + ''.join(f'H{x(d)}V{y(c)}' for d, c in pts[1:]) + 'H100'
    tag, first, low = usd(l['list']), usd(pts[0][1]), usd(pts[-1][1])
    # The line stretches to any width. The words, placed by percent, don't.
    svg = (f'<svg class="plot" role="img" aria-label="Its lowest price: {first} from October 1, {usd(drop[1])} on {dated(drop[0])}, {low} at Thanksgiving. The price tag: {tag} throughout. The last shopper asked on {dated(quiet)}.">'
           f'<svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" overflow="visible"><path class="area" d="{path}V100H0Z"/><path class="foot-line" d="M0 100H100"/><path class="price" d="{path}"/></svg>'
           f'<line class="tag" x2="100%" y1="{y(l["list"])}%" y2="{y(l["list"])}%"/><line class="quiet" x1="{x(quiet)}%" x2="{x(quiet)}%" y1="58%" y2="100%"/>\n'
           f'<text class="q" y="{y(l["list"])}%" dy="-9">Public tag: {tag}</text><text class="n" dx="9" y="{y(pts[0][1])}%" dy="24">Oct 1 to {brief(drop[0] - 1)}: {first}</text>'
           f'<text class="n" x="{x(drop[0])}%" dx="-8" y="{y(drop[1])}%" dy="6" text-anchor="end">{brief(drop[0])}: {usd(drop[1])}</text><text class="q" x="{x(quiet)}%" dx="-9" y="100%" dy="-12" text-anchor="end">Last shopper asked {brief(quiet)}</text><text class="n" x="100%" dx="9" y="{y(pts[-1][1])}%" dy="6">{low}</text>\n'
           + ''.join(f'<text class="q" x="{x(d)}%" y="100%" dy="22" text-anchor="{a}">{t}</text>' for d, t, a in [(1, 'Oct 1', 'start'), (32, 'Nov 1', 'middle'), (last, 'Thanksgiving', 'end')]) + '</svg>')
    return (f'Before Thanksgiving, one store’s lowest turkey price fell from {usd(pts[0][1])} to {usd(pts[-1][1])}',
            f'The least Store D would have taken each day. It shows a price only to a shopper who asks.', svg, None)


def waited():
    x, d = order(45), store('store-d')
    deal, tag = DEALS[x['deal']], next(l['list'] for l in d['shelf'] if l['item'] == 'tree')
    sold = [(o, DEALS[o['deal']]) for o in SHOPPERS if o['item'] == 'tree' and o.get('deal') and DEALS[o['deal']]['store'] == 'store-d']
    price = lambda via, known: [(o, y['paid'] // o['quantity']) for o, y in sold if y['via'] == via and bool(o['known']) == known]
    record, none, left = price('later', True), price('later', False), price('taken', False)
    assert len(record) == 4 and {p for _, p in record} == {5600} and [(o['quantity'], p) for o, p in none] == [(2, 5900)] and [o['id'] for o, _ in left] == [x['id']] and len(sold) == 6, 'the text says who paid what'
    low = min(e['price'] for e in SEASON['feed'] if e['job'] == x['id'] and e['type'] == 'offer' and e.get('final') and e['at'] / SEASON['window_ms'] <= next(s for s in MARKET['standing'] if s['job'] == x['id'])['t'])
    assert low == none[0][1] and x['from'] == day(deal['t']) and deal['paid'] < x['limit'] < low and tag == 6500
    step = lambda cls, when, big, text: f'<li class="{cls}"><p>{when}</p><strong>{big}</strong><span>{text}</span></li>\n'
    body = ('<ol class="steps">' + step('', 'No purchase record', usd(low), f'A shopper the store can’t check gets at most 10% off the {usd(tag)} tag.')
            + step('', 'A record of past orders', usd(record[0][1]), 'Four shoppers showed five orders they had kept, and paid less.')
            + step('ok', 'A standing order', usd(deal['paid']), f'One without a record couldn’t pay {usd(low)}, and left an order at a lower price.') + '</ol>')
    return ('One store sold the same Christmas tree at three prices',
            'What Store D charged for a tree depended on the shopper’s record, and on whether they left a standing order.', body, None)


PHOTOS = {
    'goals': ('stores-met-their-goal', goals),
    'shoppers': ('shoppers-got-what-they-needed', shoppers),
    'below': ('buyers-below-the-price-tag', below),
    'kept': ('buyers-paid-less-than-their-limit', kept),
    'same': ('who-gains-from-each-kind-of-price', same),
    'many': ('which-stores-do-well', many),
    'ask': ('five-prices-for-one-tree', ask),
    'turkey': ('turkey-price-before-thanksgiving', turkey),
    'waited': ('three-prices-for-one-tree', waited),
}

def figure(key, title, sub, body, foot):
    foot = foot or f'A simulated season: {len(STORES)} stores and {len(SHOPPERS)} shoppers, each with its own agent'
    return f'''<div class="pic" id="fig-{key}">
<h3>{escape(title)}</h3>
<p class="about">{escape(sub)}</p>
<div class="drawn">{body}</div>
<p class="foot"><span>{escape(foot)}</span><svg class="mark" aria-label="frida" role="img"><use href="#frida-mark"/></svg></p>
</div>'''


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


# A picture of a figure: on white, with room around it.
ALONE = '.guide figure { display: block; } .pic { display: block; box-sizing: border-box; width: 800px; margin-left: -32px; padding: 26px 32px 20px; background: #fff; } .foot { display: flex; align-items: flex-end; justify-content: space-between; } .foot span { display: block; } .timeline { position: static !important; } .to-guide { display: none; }'


def main():
    want = sys.argv[1:] or list(PHOTOS)
    html = INDEX.read_text()
    for key in want:
        title, sub, body, foot = PHOTOS[key][1]()
        html, n = re.subn(rf'(<!-- {key} -->\n).*?(\n *<!-- /{key} -->)', lambda m: m[1] + figure(key, title, sub, body, foot) + m[2], html, flags=re.S)
        assert n == 1, f'the page has no place for {key}'
    INDEX.write_text(html)

    site = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=HERE.parents[2]))
    threading.Thread(target=site.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        browser = p.chromium.launch()
        tab = browser.new_page(viewport={'width': 1000, 'height': 900}, device_scale_factor=3, color_scheme='light', reduced_motion='reduce')
        tab.goto(f'http://127.0.0.1:{site.server_port}/protocol/demo/', wait_until='networkidle')
        tab.add_style_tag(content=ALONE)
        assert tab.evaluate('document.fonts.check(\'23px "Source Serif 4"\')'), 'the title’s font didn’t load'
        for key in want:
            tab.locator(f'#fig-{key}').screenshot(path=HERE / f'{PHOTOS[key][0]}.png')
            print(f'{key}: {PHOTOS[key][0]}.png')
        browser.close()


main()
