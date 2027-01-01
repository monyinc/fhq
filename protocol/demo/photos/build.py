#!/usr/bin/env python3
"""The demo page's pictures. Each one is meant to be understood alone: a title that says what happened, one
line on what is being looked at, one thing drawn, and a small frida mark. Every number comes from
../season.json and ../average.json, so run this again after recording a new season. Each is drawn twice: wide,
and narrow for phones in phone/, where the wide one's words would be too small to read. It also writes each
picture's size and description into ../index.html. The captions there are written by hand: read them again too.

    python3 protocol/demo/photos/build.py            all of them
    python3 protocol/demo/photos/build.py goals      one of them

Needs Pillow, and Playwright for Python with its Chromium.
"""
import json
import re
import sys
from datetime import date, timedelta
from html import escape
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
INDEX = HERE.parent / 'index.html'
SEASON = json.loads((HERE.parent / 'season.json').read_text())
AVERAGE = json.loads((HERE.parent / 'average.json').read_text())
MARKET, DEALS = SEASON['market'], SEASON['deals']
RESULTS, STORES, SHOPPERS = MARKET['results'], MARKET['stores'], MARKET['shoppers']
START = date.fromisoformat(SEASON['calendar']['start'])
DAYS = SEASON['calendar']['days']

LOGO = re.sub(r'<style>.*?</style>', '', (HERE.parents[2] / 'assets/frida.svg').read_text(), flags=re.S)
LOGO = re.sub(r'stop-color="#\w+"', 'stop-color="#c7c7cc"', LOGO)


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


# ───────── the pictures ─────────
def goals():
    rows = []
    for r in RESULTS['stores']:
        st = store(r['slug'])
        units = sum(l['units'] for l in st['shelf'])
        sold = sum(l['sold'] for l in st['shelf'])
        tags = sum(l['units'] * l['list'] for l in st['shelf'])
        need = st['target'] / 100
        far = r['score'] / r['target']
        if st['goal'] == 'Sell out':
            enough = next(n for n in range(units + 1) if round(100 * n / units) >= st['target'])
            said = f'sold {sold} of {units}, needed {enough}'
            far = sold / enough
        elif st['goal'] == 'Highest sales':
            said = f"took in {dollars(r['revenue'])}, needed {dollars(need * tags)}"
        elif st['goal'] == 'Best margin':
            said = f"kept {r['score']}¢ per $1, needed {st['target']}¢" if sold else 'sold nothing'
        else:
            said = f"made {dollars(r['profit'])}, needed {dollars(need * tags)}"
        rows.append((r['met'], far, st['goal'], said))
    rows.sort(key=lambda x: (-x[0], -x[1]))
    met = sum(x[0] for x in rows)

    def line(x):
        ok, far, goal, said = x
        return f'<li class="{"ok" if ok else ""}"><b>{goal}</b><span class="said">{said}</span><span class="bar"><i style="width:{max(0, min(1, far)) * 100:.1f}%"></i></span></li>'
    body = f'<div class="two"><ul class="goals">{"".join(line(x) for x in rows[:met])}</ul><ul class="goals">{"".join(line(x) for x in rows[met:])}</ul></div>'
    return (f'{met} of {len(rows)} stores met their goal',
            'Each store had one goal, set at what a store like it averages with price tags. A full bar means it got there.', body, None)


SQUARE = '<i class="square {0}"></i>'


def shoppers():
    served = [x for x in SHOPPERS if x.get('deal')]
    without = [x for x in SHOPPERS if not x.get('deal')]
    # A shopper who heard no last price found no store with enough left.
    heard = {e['job'] for e in SEASON['feed'] if e['type'] == 'offer'}
    dear = [x for x in without if x['id'] in heard]
    short = len(without) - len(dear)
    assert len(served) == RESULTS['served']
    squares = SQUARE.format('yes') * len(served) + SQUARE.format('dear') * len(dear) + SQUARE.format('none') * short
    key = ''.join(f'<li>{SQUARE.format(c)}<span><b>{n}</b> {t}</span></li>' for c, n, t in [
        ('yes', len(served), 'bought it, at or under their limit'),
        ('dear', len(dear), 'found every price above their limit'),
        ('none', short, 'found no store with enough left')])
    return (f'{len(served)} of {len(SHOPPERS)} shoppers got what they needed',
            'Each square is a shopper whose agent had to buy something by a deadline, without going over a private limit.',
            f'<div class="crowd"><div class="squares">{squares}</div><ul class="who">{key}</ul></div>', None)


def kept():
    sold = [(x, DEALS[x['deal']]) for x in SHOPPERS if x.get('deal')]
    limit, paid = sum(x['limit'] for x, _ in sold), sum(d['paid'] for _, d in sold)
    left = RESULTS['kept']
    assert abs(limit - paid - left) < 1 and round(limit / 100) - round(paid / 100) == round(left / 100)
    part = lambda cls, c, what: f'<div class="{cls}" style="width:{100 * c / limit:.1f}%"><i></i><b>{dollars(c)}</b><span>{what}</span></div>'
    return (f'Buyers paid {dollars(left)} less than they were willing to',
            f'Each of the {len(sold)} buyers had a private limit. Together the limits came to {dollars(limit)}.',
            f'<div class="split">{part("paid", paid, "paid, delivery included")}{part("left", left, "kept")}</div><p class="beside">With ordinary price tags, the same shoppers keep {dollars(RESULTS["people"]["kept"])} on average.</p>', None)


def below():
    sold = [(x, DEALS[x['deal']]) for x in SHOPPERS if x.get('deal')]
    under = sorted(((d['list'], x['limit'], d['paid'], x['goods'], d['via']) for x, d in sold if x['limit'] < d['list']), reverse=True)
    count = {3: 'Three', 8: 'Eight'}
    waited = sum(1 for u in under if u[4] == 'swept')
    name = lambda g: re.sub(r'^1 ', '', g)[0].upper() + re.sub(r'^1 ', '', g)[1:]
    head = '<thead><tr><th></th><th>Price tag</th><th>Their limit</th><th>Paid</th></tr></thead>'
    rows = [f'<tr><td>{name(g)}</td><td><s>{dollars(t)}</s></td><td>{dollars(l)}</td><td><b>{dollars(p)}</b></td></tr>' for t, l, p, g, _ in under]
    half = (len(rows) + 1) // 2
    body = '<div class="two">' + ''.join(f'<table>{head}<tbody>{"".join(part)}</tbody></table>' for part in (rows[:half], rows[half:])) + '</div>'
    return (f'The price tag was too high for {len(under)} of {len(sold)} buyers. They still got a deal.',
            f'{count[len(under) - waited]} were offered a lower price in private. {count[waited]} left an order waiting, and a store came down to it.', body, None)


def many():
    world = {w['name']: w for w in AVERAGE['worlds']}
    ours, tags = world['Frida Protocol'], world['People reading price tags']
    of = {g: sum(1 for s in STORES if s['goal'] == g) for g in {s['goal'] for s in STORES}}
    rows = [('Highest sales', 'revenue'), ('Sell out', 'clear'), ('Most profit', 'profit'), ('Best margin', 'margin')]

    better = {k: round(100 * ours['by_goal'][k] / of['Sell out']) - round(100 * tags['by_goal'][k] / of['Sell out']) for _, k in rows}
    assert min(better['revenue'], better['clear']) >= 0 > max(better['profit'], better['margin']), 'the title no longer fits the averages'

    def pair(goal, k):
        a, b = (round(100 * w['by_goal'][k] / of[goal]) for w in (ours, tags))
        return f'<li><b>{goal}</b><div><p class="ours"><i style="width:{a * 1.35:.1f}%"></i>{a}%</p><p><i style="width:{b * 1.35:.1f}%"></i>{b}%</p></div></li>'
    return ('Private prices work for stores that want sales, but not yet for stores that want profit',
            f'How often stores met their goal, across {AVERAGE["seasons"]} more simulated seasons.',
            '<p class="key"><span><i class="ours"></i>Private prices, with Frida Protocol</span><span><i></i>Ordinary price tags</span></p><ul class="many">' + ''.join(pair(*r) for r in rows) + '</ul>',
            f'{AVERAGE["seasons"]} simulated seasons, each with {len(STORES)} stores and {len(SHOPPERS)} shoppers')


def ask():
    x = order(42)
    deal = DEALS[x['deal']]
    at = day(deal['t'])
    heard = last_prices(x, at)
    top = max(p for _, p in heard)
    rows = ''.join(f'<li class="{"ok" if s == deal["store"] else ""}"><b>{store(s)["name"]}</b><span class="bar"><i style="width:{p / top * 100:.1f}%"></i></span><span class="said">{usd(p)}</span></li>' for s, p in heard)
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

    def chart(cls, W, H):
        R, T, B = 124, 8, 46
        px = lambda d: (d - 1) / (last - 1) * (W - R)
        py = lambda c: T + (1 - c / 5000) * (H - T - B)
        path = f'M{px(1):.1f} {py(pts[0][1]):.1f}' + ''.join(f'H{px(d):.1f}V{py(c):.1f}' for d, c in pts[1:]) + f'H{px(last):.1f}'
        ticks = ''.join(f'<text class="q" x="{px(d):.1f}" y="{H - 8}" text-anchor="{a}">{t}</text>' for d, t, a in [(1, 'October 1', 'start'), (32, 'November 1', 'middle'), (last, 'Thanksgiving', 'middle')])
        return (f'<svg class="line {cls}" viewBox="0 0 {W} {H}"><path class="area" d="{path}V{py(0):.1f}H0Z"/><line class="tag" x1="0" x2="{px(last):.1f}" y1="{py(l["list"]):.1f}" y2="{py(l["list"]):.1f}"/>'
                f'<path class="price" d="{path}"/><line class="foot" x1="0" x2="{px(last):.1f}" y1="{py(0):.1f}" y2="{py(0):.1f}"/>'
                f'<text class="q" x="{px(last) + 16:.1f}" y="{py(l["list"]) + 9:.1f}">{usd(l["list"])} tag</text>'
                f'<text class="n" x="16" y="{py(pts[0][1]) + 42:.1f}">{usd(pts[0][1])}</text>'
                f'<text class="n" x="{px(drop[0]) - 14:.1f}" y="{py(drop[1]) + 12:.1f}" text-anchor="end">{usd(drop[1])} on {dated(drop[0])}</text>'
                f'<text class="n" x="{px(last) + 16:.1f}" y="{py(pts[-1][1]) + 12:.1f}">{usd(pts[-1][1])}</text>{ticks}</svg>')
    svg = chart('wide', 1328, 300) + chart('slim', 660, 320)
    return (f'In the last week before Thanksgiving, a {usd(pts[0][1])} turkey fell to {usd(pts[-1][1])}',
            f'The lowest price one store’s agent would give, day by day. Only a shopper who asked could see it: the tag stayed at {usd(l["list"])}.', svg, None)


def waited():
    x = order(46)
    deal = DEALS[x['deal']]
    first, then = x['from'], day(deal['t'])
    heard = last_prices(x, first)
    assert deal['via'] == 'swept' and heard[0][1] > x['limit'] > deal['paid']
    gap = {2: 'Two', 3: 'Three', 4: 'Four'}[then - first]
    step = lambda cls, when, big, text: f'<li class="{cls}"><time>{when}</time><div><strong>{big}</strong><span>{text}</span></div></li>'
    body = '<ol class="steps">' + step('', dated(first), usd(heard[0][1]), f'The lowest price at any store. The family could pay about {dollars(round(x["limit"] / 500) * 500)}, so its agent left an order waiting.') + step('ok', dated(then), usd(deal['paid']), f'{deal["store_name"]} lowered its price to fill the order, and the family got its tree.') + '</ol>'
    return (f'The tree was too expensive. {gap} days later, a store came down to the family’s price.',
            'When no price fits, an order can wait. Stores see what is wanted and for roughly how much, never by whom.', body, None)


PHOTOS = {
    'goals': ('stores-met-their-goal', goals),
    'shoppers': ('shoppers-got-what-they-needed', shoppers),
    'below': ('buyers-below-the-price-tag', below),
    'kept': ('buyers-paid-less-than-their-limit', kept),
    'many': ('which-stores-do-well', many),
    'ask': ('one-tree-four-prices', ask),
    'turkey': ('turkey-price-before-thanksgiving', turkey),
    'waited': ('an-order-that-waited', waited),
}

CSS = '''
:root { --ink: #1d1d1f; --mute: #6e6e73; --line: #e5e5ea; --line-2: #c7c7cc; --blue: #0066cc; --ice: #d9e9fa; }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { background: #fff; color: var(--ink); font: 28px/1.4 -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif; font-variant-numeric: tabular-nums; }
/* The page lets a picture out by this padding at each side, so what is drawn lines up with its text. */
.photo { padding: 40px 56px 32px; }
h1 { font: 400 42px/1.18 "Source Serif 4", Georgia, serif; font-variation-settings: "opsz" 20; letter-spacing: -0.015em; text-wrap: balance; }
.sub { margin-top: 10px; color: var(--mute); text-wrap: balance; }
.body { padding: 36px 0 32px; }
footer { display: flex; align-items: flex-end; justify-content: space-between; color: #8e8e93; font-size: 22px; line-height: 1.3; }
footer svg { display: block; height: 38px; width: auto; }
.slim { display: none; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 0 64px; align-items: start; }
ul, ol { list-style: none; }
b { font-weight: 500; }
.bar { height: 14px; background: #f2f2f4; }
.bar i { display: block; height: 100%; background: var(--line-2); }
.ok .bar i { background: var(--blue); }
.goals li { display: grid; grid-template-columns: auto auto; justify-content: space-between; gap: 6px 24px; }
.goals li + li { margin-top: 16px; }
.goals .bar { grid-column: 1 / -1; }
.goals .said { color: var(--mute); white-space: nowrap; }
.goals .ok .said { color: var(--ink); }
.crowd { display: grid; grid-template-columns: 650px 1fr; gap: 64px; align-items: center; }
.squares { display: grid; grid-template-columns: repeat(10, 1fr); gap: 10px; }
.square { display: block; aspect-ratio: 1; background: var(--blue); }
.square.dear { background: var(--line-2); }
.square.none { border: 3px solid var(--line-2); background: #fff; }
.who li { display: flex; align-items: center; gap: 18px; height: 56px; }
.who .square { width: 26px; }
.split { display: flex; gap: 6px; }
.split i { display: block; height: 76px; background: var(--ice); }
.split .paid i { background: var(--blue); }
.split b { display: block; margin-top: 18px; font: 400 60px/1 "Source Serif 4", Georgia, serif; font-variation-settings: "opsz" 20; letter-spacing: -0.02em; }
.split .left b { color: var(--blue); }
.split span { display: block; margin-top: 4px; color: var(--mute); }
.beside { margin-top: 24px; color: var(--mute); }
table { width: 100%; table-layout: fixed; border-collapse: collapse; }
th:first-child, td:first-child { width: 38%; }
th { padding-bottom: 8px; color: var(--mute); font-size: 24px; font-weight: 400; }
td { height: 50px; border-top: 1px solid var(--line); white-space: nowrap; }
th:not(:first-child), td:not(:first-child) { text-align: right; }
td s { color: #8e8e93; text-decoration-thickness: 2px; }
td b { color: var(--blue); font-weight: 600; }
.key { display: flex; gap: 40px; margin-bottom: 24px; color: var(--mute); font-size: 26px; }
.key i { display: inline-block; width: 22px; height: 22px; margin-right: 12px; background: var(--line-2); vertical-align: -3px; }
.key .ours { background: var(--blue); }
.many li { display: grid; grid-template-columns: 210px 1fr; align-items: center; }
.many li + li { margin-top: 18px; }
.many p { display: flex; align-items: center; gap: 14px; height: 32px; color: var(--mute); }
.many p i { height: 26px; background: var(--line-2); }
.many .ours { color: var(--ink); font-weight: 500; }
.many .ours i { background: var(--blue); }
.ask li { display: grid; grid-template-columns: 110px 1fr 70px; gap: 24px; align-items: center; height: 56px; }
.ask .bar { height: 34px; background: none; }
.ask .said { font-size: 30px; color: var(--mute); }
.ask .ok .said { color: var(--blue); font-weight: 600; }
.line { width: 100%; overflow: visible; }
.line.wide { display: block; }
.line text { font-size: 28px; fill: var(--ink); }
.line .q { fill: var(--mute); font-size: 26px; }
.line .n { font-size: 30px; font-weight: 500; fill: var(--blue); }
.line .area { fill: var(--ice); }
.line .price { fill: none; stroke: var(--blue); stroke-width: 4; stroke-linejoin: round; }
.line .tag { stroke: var(--mute); stroke-width: 3; stroke-dasharray: 3 7; }
.line .foot { stroke: var(--line-2); stroke-width: 2; }
.steps { display: grid; grid-template-columns: 1fr 1fr; gap: 64px; }
.steps li { padding-top: 18px; border-top: 4px solid var(--line-2); }
.steps .ok { border-color: var(--blue); }
.steps time { display: block; margin-bottom: 10px; color: var(--mute); }
.steps div { display: grid; grid-template-columns: auto 1fr; gap: 28px; align-items: start; }
.steps strong { font: 400 88px/1 "Source Serif 4", Georgia, serif; font-variation-settings: "opsz" 20; letter-spacing: -0.03em; color: var(--mute); }
.steps .ok strong { color: var(--blue); }
@media (max-width: 800px) {
  .photo { padding: 32px 30px 28px; }
  h1 { font-size: 38px; }
  .body { padding: 30px 0 28px; }
  .slim { display: block; }
  .line.wide, .two table + table thead { display: none; }
  .two, .crowd { grid-template-columns: 1fr; }
  .two .goals + .goals { margin-top: 22px; padding-top: 22px; border-top: 1px solid var(--line); }
  .two table + table { border-top: 1px solid var(--line); }
  .two table + table tr:first-child td { border-top: 0; }
  .crowd { gap: 26px; }
  .who li { height: 44px; }
  footer { gap: 24px; text-wrap: balance; }
  footer svg { flex: none; }
  .key { gap: 28px; font-size: 24px; }
  .many li { grid-template-columns: 190px 1fr; }
  .steps { gap: 36px; }
  .steps div { display: block; }
  .steps strong { display: block; margin-bottom: 12px; }
}
'''


def words(body):
    """What a picture shows, as text, for its alt."""
    text = re.sub(r'<(?:title|style).*?</(?:title|style)>|<svg class="line slim".*?</svg>|(?<=</table>)<table><thead>.*?</thead>', '', body, flags=re.S)
    text = re.sub(r'</(?:li|tr|p|div|text|thead)>', '; ', text)
    text = re.sub(r'<[^>]+>', ' ', text)
    return re.sub(r'\s+', ' ', re.sub(r'(\s*;\s*)+', '; ', text)).strip(' ;').replace(' ;', ';')


def page(title, sub, body, foot):
    foot = foot or f'A simulated season: {len(STORES)} stores and {len(SHOPPERS)} shoppers, each with its own agent'
    return f'''<!DOCTYPE html><html lang="en"><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,400&display=swap" rel="stylesheet">
<style>{CSS}</style><div class="photo"><h1>{escape(title)}</h1><p class="sub">{escape(sub)}</p><div class="body">{body}</div><footer><span>{escape(foot)}</span>{LOGO}</footer></div></html>'''


def main():
    want = sys.argv[1:] or list(PHOTOS)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        tab = browser.new_page(device_scale_factor=2)
        (HERE / 'phone').mkdir(exist_ok=True)
        for key in want:
            name, draw = PHOTOS[key]
            title, sub, body, foot = draw()
            tab.set_content(page(title, sub, body, foot), wait_until='networkidle')
            tab.evaluate('document.fonts.ready')
            assert tab.evaluate('document.fonts.check(\'42px "Source Serif 4"\')'), 'the title’s font didn’t load'
            size = {}
            for path, width in ((f'{name}.png', 1440), (f'phone/{name}.png', 720)):
                tab.set_viewport_size({'width': width, 'height': 600})
                assert tab.evaluate('document.documentElement.scrollWidth') == width, f'{path} runs over its edge'
                tab.locator('.photo').screenshot(path=HERE / path)
                size[width] = 'width="%d" height="%d"' % Image.open(HERE / path).size
            # The page's own copy of each size and description, so neither goes stale.
            alt = escape(f'{title.rstrip(".")}. {sub} {words(body)}.')
            there = (f'<a href="photos/{name}.png"><picture><source media="(max-width: 600px)" srcset="photos/phone/{name}.png" {size[720]}>'
                     f'<img src="photos/{name}.png" {size[1440]} loading="lazy" decoding="async" alt="{alt}"></picture></a>')
            html, n = re.subn(rf'<a href="photos/{name}\.png">.*?</a>', lambda m: there, INDEX.read_text(), flags=re.S)
            INDEX.write_text(html)
            print(f'{name}  {size[1440]}, phone {size[720]}' + ('' if n else '  (not on the page)'))
        browser.close()


main()
