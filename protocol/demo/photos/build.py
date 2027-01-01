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
    rows = []
    for r in RESULTS['stores']:
        st = store(r['slug'])
        had = sum(l['units'] + sum(p['quantity'] for p in l['purchases']) for l in st['shelf'])
        sold = sum(l['sold'] for l in st['shelf'])
        tags = sum(l['drawn'] * l['list'] for l in st['shelf'])
        need = st['target'] / 100
        far = r['score'] / r['target']
        if not sold:
            said = 'sold nothing'
        elif st['goal'] == 'Sell out':
            said = f"sold {sold} of {had}, needed {st['target']}%"
        elif st['goal'] == 'Highest sales':
            said = f"took in {dollars(r['revenue'])}, needed {dollars(need * tags)}"
        elif st['goal'] == 'Best margin':
            said = f"kept {r['score']}¢ per $1, needed {st['target']}¢"
        else:
            said = f"made {dollars(r['profit'])}, needed {dollars(need * tags)}"
        rows.append((r['met'], far, st['goal'], said))
    rows.sort(key=lambda x: (-x[0], -x[1]))
    met = sum(x[0] for x in rows)

    def line(x):
        ok, far, goal, said = x
        return f'<li class="{"ok" if ok else ""}"><b>{goal}</b><span class="said">{said}</span>{bar(far)}</li>\n'
    body = f'<div class="two"><ul class="goals">{"".join(line(x) for x in rows[:met])}</ul><ul class="goals">{"".join(line(x) for x in rows[met:])}</ul></div>'
    return (f'{met} of {len(rows)} stores met their goal',
            'Each store had one goal, set before the season opened. A full bar means it got there.', body, None)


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
        ('yes', len(served), 'bought it, at or under their limit'),
        ('dear', len(dear), 'found every price above their limit'),
        ('none', short, 'found no store with enough left')] if n)
    assert DEALS and all(d['paid'] <= d['value'] + .5 and d['cash'] >= d['best'] - .5 for d in DEALS.values()), 'the caption says nobody broke a limit or a floor'
    return (f'{len(served)} of {len(SHOPPERS)} shoppers got what they needed',
            'Each square is a shopper whose agent had to buy something by a deadline, without going over a private limit.',
            f'<div class="crowd"><div class="squares" aria-hidden="true">{squares}</div>\n<ul class="who">{key}</ul></div>', None)


def kept():
    sold = [(x, DEALS[x['deal']]) for x in SHOPPERS if x.get('deal')]
    limit, paid = sum(x['limit'] for x, _ in sold), sum(d['paid'] for _, d in sold)
    left = RESULTS['kept']
    assert abs(limit - paid - left) < 1
    at = f'{100 * paid / limit:.1f}%'
    svg = (f'<svg class="split" role="img" aria-label="{dollars(paid)} paid, delivery included, and {dollars(left)} kept"><rect width="100%" height="42" class="left"/><rect width="{at}" height="42"/><line x1="{at}" x2="{at}" y2="42"/>'
           f'<text class="big" y="80">{dollars(paid)}</text><text class="q" y="101">paid, delivery included</text><text class="big left" x="{at}" y="80">{dollars(left)}</text><text class="q" x="{at}" y="101">kept</text></svg>')
    return (f'Buyers paid {dollars(left)} less than they were willing to',
            f'Each of the {len(sold)} buyers had a private limit. Together the limits came to about {dollars(round(limit / 1000) * 1000)}.',
            f'{svg}\n<p class="beside">With ordinary price tags, the same shoppers keep {dollars(RESULTS["people"]["kept"])} on average when people do the looking, and {dollars(RESULTS["agents"]["kept"])} when agents do.</p>', None)


def below():
    sold = [(x, DEALS[x['deal']]) for x in SHOPPERS if x.get('deal')]
    # Any store can order in what it sells, so what counts is the lowest tag at any of them.
    lowest = lambda x: x['quantity'] * min(l['list'] for s in STORES for l in s['shelf'] if l['item'] == x['item'])
    under = sorted(((lowest(x), x['limit'], d['paid'], x['goods'], d['via']) for x, d in sold if x['limit'] < lowest(x)), reverse=True)
    count = {3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight'}
    waited = sum(1 for u in under if u[4] == 'taken')
    assert all(u[4] in ('taken', 'later', 'asked') for u in under)
    name = lambda g: re.sub(r'^1 ', '', g)[0].upper() + re.sub(r'^1 ', '', g)[1:]
    head = '<thead><tr><td></td><th>Lowest tag</th><th>Their limit</th><th>Paid</th></tr></thead>'
    rows = [f'<tr><td>{name(g)}</td><td><s>{dollars(t)}</s></td><td>{dollars(l)}</td><td><b>{dollars(p)}</b></td></tr>\n' for t, l, p, g, _ in under]
    half = (len(rows) + 1) // 2
    body = '<div class="two">' + ''.join(f'<table>{head}<tbody>{"".join(part)}</tbody></table>' for part in (rows[:half], rows[half:])) + '</div>'
    return (f'Every price tag was too high for {len(under)} of {len(sold)} buyers. They still got a deal.',
            f'{count[len(under) - waited]} were offered a lower price in private. {count[waited]} left an order waiting, and a store filled it.', body, None)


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
    return ('Private prices help stores that want sales. Price tags still do better on the other goals.',
            f'How often stores met their goal, across {AVERAGE["seasons"]} more simulated seasons.',
            '<p class="legend"><span><i class="ours"></i>Private prices, with Frida Protocol</span><span><i></i>Ordinary price tags</span></p>\n<ul class="many">' + ''.join(pair(*r) for r in rows) + '</ul>',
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
    return (f'{words.capitalize()} stores were asked for a Christmas tree. The lowest price won.',
            f'A shopper’s agent asked them all at once on {dated(at)}. No store saw the shopper’s limit or another store’s price.',
            f'<ul class="ask">{rows}</ul>', None)


def turkey():
    st = store('store-d')
    l = next(y for y in st['shelf'] if y['item'] == 'turkey')
    pts = [(day(p[0]), p[1]) for p in l['trace']]
    last = l['ends']
    drop = next(p for p in pts if p[1] < 4000)
    assert last - drop[0] <= 7, 'the title says it fell in the last week'
    ahead = [p for p in l['purchases'] if p['for'] == 'shelf']
    assert sum(p['quantity'] for p in ahead) == 3 and l['sold'] == 1 and [dated(day(d['t'])) for d in DEALS.values() if d['store'] == 'store-d' and d['item'] == 'turkey'] == ['November 2'] and max(day(d['t']) for d in DEALS.values() if d['item'] == 'turkey') == 37, 'the caption tells what became of its turkeys'

    x, y = (lambda d: round((d - 1) / (last - 1) * 100, 2)), (lambda c: round((1 - c / 5000) * 100, 2))
    path = f'M0 {y(pts[0][1])}' + ''.join(f'H{x(d)}V{y(c)}' for d, c in pts[1:]) + 'H100'
    tag, first, low = usd(l['list']), usd(pts[0][1]), usd(pts[-1][1])
    # The line stretches to any width. The words, placed by percent, don't.
    svg = (f'<svg class="plot" role="img" aria-label="Its lowest price: {first} from October 1, {usd(drop[1])} on {dated(drop[0])}, {low} at Thanksgiving. The price tag: {tag} throughout.">'
           f'<svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" overflow="visible"><path class="area" d="{path}V100H0Z"/><path class="foot-line" d="M0 100H100"/><path class="price" d="{path}"/></svg>'
           f'<line class="tag" x2="100%" y1="{y(l["list"])}%" y2="{y(l["list"])}%"/>\n'
           f'<text class="q" x="100%" dx="9" y="{y(l["list"])}%" dy="5">{tag} tag</text><text class="n" dx="9" y="{y(pts[0][1])}%" dy="24">{first}</text>'
           f'<text class="n" x="{x(drop[0])}%" dx="-8" y="{y(drop[1])}%" dy="6" text-anchor="end">{usd(drop[1])} on {dated(drop[0])}</text><text class="n" x="100%" dx="9" y="{y(pts[-1][1])}%" dy="6">{low}</text>\n'
           + ''.join(f'<text class="q" x="{x(d)}%" y="100%" dy="22" text-anchor="{a}">{t}</text>' for d, t, a in [(1, 'October 1', 'start'), (32, 'November 1', 'middle'), (last, 'Thanksgiving', 'middle')]) + '</svg>')
    return (f'In the last week before Thanksgiving, a {usd(pts[0][1])} turkey fell to {usd(pts[-1][1])}',
            f'The lowest price one store’s agent would give, day by day. Only a shopper who asked could see it: the tag stayed at {usd(l["list"])}.', svg, None)


def waited():
    x = order(45)
    deal = DEALS[x['deal']]
    first, then = x['from'], day(deal['t'])
    # What each store said before the order was left waiting.
    left = next(s for s in MARKET['standing'] if s['job'] == x['id'])
    low = min(e['price'] for e in SEASON['feed'] if e['job'] == x['id'] and e['type'] == 'offer' and e.get('final') and e['at'] / SEASON['window_ms'] <= left['t'])
    assert deal['via'] == 'taken' and first == then and low > x['limit'] > deal['paid']
    step = lambda cls, when, big, text: f'<li class="{cls}"><time>{when}</time><div><strong>{big}</strong><span>{text}</span></div></li>\n'
    body = '<ol class="steps">' + step('', dated(first), usd(low), f'The lowest price at any store. The shopper could pay about {dollars(round(x["limit"] / 500) * 500)}, so its agent left an order waiting.') + step('ok', 'Later that day', usd(deal['paid']), f'{deal["store_name"]} filled the order. It ordered a tree in, which came on {dated(deal["arrives"])}.') + '</ol>'
    return ('The tree was too expensive. Later that day, a store filled the order for less.',
            'When no price fits, an order can wait. Stores see what is wanted and for roughly how much, never by whom.', body, None)


PHOTOS = {
    'goals': ('stores-met-their-goal', goals),
    'shoppers': ('shoppers-got-what-they-needed', shoppers),
    'below': ('buyers-below-the-price-tag', below),
    'kept': ('buyers-paid-less-than-their-limit', kept),
    'many': ('which-stores-do-well', many),
    'ask': ('five-prices-for-one-tree', ask),
    'turkey': ('turkey-price-before-thanksgiving', turkey),
    'waited': ('an-order-that-waited', waited),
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
ALONE = '.guide figure { display: block; } .pic { display: block; box-sizing: border-box; width: 800px; margin-left: -32px; padding: 26px 32px 20px; background: #fff; } .foot { display: flex; align-items: flex-end; justify-content: space-between; } .foot span { display: block; } .timeline { position: static !important; }'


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
