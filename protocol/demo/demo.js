// The demo page. It plays back a recorded season, season.json. On the machine that is playing one,
// ?live follows it as it happens. Names, notes and reasoning are written by language models, so
// they only ever go into the page as text.

const params = new URLSearchParams(location.search);
const ref = params.get('ref');
const following = ref != null || params.has('live');
const q = (path) => `${path}${ref ? `${path.includes('?') ? '&' : '?'}ref=${encodeURIComponent(ref)}` : ''}`;
const $ = (id) => document.getElementById(id);
/** For columns: always cents. */
const money = (c) => `${c < 0 ? '-' : ''}$${(Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** For words and tags: $80, but $79.50. */
const usd = (c) => money(c).replace(/\.00$/, '');
const pc = (x) => `${Math.round(x * 100)}%`;

const h = (tag, props = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v; // the season server's policy blocks style attributes
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false).map((x) => (x instanceof Node ? x : String(x))));
  return el;
};
const s = (tag, attrs = {}, ...kids) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
};

/** About the arena: the calendar, the stores with their instructions, the buyers. In a playback, the recording. */
let info = null;
let skew = 0;
/** What the arena last said. In a playback, the season as it ended. */
let state = null;
const now = () => Date.now() + skew;
/** A model's words as the page prints them, inside quotes: no long dashes, and curled apostrophes. What was sealed is left as it was. */
const plain = (text) => text.replace(/\s*[\u2013\u2014]\s*(?=\D)/g, ', ').replace(/(^|[\s(])['"]/g, '$1‘').replace(/['"]/g, '’');
const said = (text) => (/[.!?]$/.test(text) ? plain(text) : `${plain(text)}.`);

// ───────── tooltip ─────────
const tip = $('tip');
function showTip(e, rows) {
  tip.replaceChildren(...rows.map(([strong, rest]) => h('div', {}, h('b', {}, strong), rest ? ` ${rest}` : '')));
  tip.hidden = false;
  const box = tip.getBoundingClientRect();
  tip.style.left = `${Math.min(e.clientX + 14, innerWidth - box.width - 8)}px`;
  tip.style.top = `${Math.min(e.clientY + 14, innerHeight - box.height - 8)}px`;
}
const hideTip = () => (tip.hidden = true);

// ───────── the season ─────────
const dayStart = (n) => new Date(Date.parse(`${info.calendar.start}T00:00:00Z`) + (n - 1) * 86400000);
const dated = (n, month) => dayStart(n).toLocaleDateString('en-US', { month, day: 'numeric', timeZone: 'UTC' });
const short = (n) => dated(n, 'short');
const dayOf = (t) => Math.min(info.calendar.days, 1 + Math.floor(t * info.calendar.days));
const timeOf = (m) => Math.min(1, Math.max(0, (now() - m.opens) / (m.closes - m.opens)));
/** Where a day ends, as a share of the season. */
const endOf = (day) => day / info.calendar.days;
/** The first of each month, as a share of the season, with its name. */
const months = () => Array.from({ length: info.calendar.days }, (_, i) => i + 1).filter((n) => dayStart(n).getUTCDate() === 1).map((n) => [(n - 1) / info.calendar.days, dayStart(n).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })]);
/** A product's lane, in pixels: where its tag and nothing are. */
const LANE = { height: 22, top: 5, foot: 20 };
let shown = null;
const title = (text) => text[0].toUpperCase() + text.slice(1);
/** A whole amount of dollars, for a line of text. */
const dollars = (c) => usd(Math.round(c / 100) * 100);
/** Cents for one, as goods are priced: whole dollars from $20, dimes below. */
const tidy = (c) => (c >= 2000 ? Math.round(c / 100) * 100 : Math.max(10, Math.round(c / 10) * 10));
/** What a store's percent is a percent of. */
const OF = { 'Sell out': 'of stock sold', 'Highest sales': 'of the tags taken in', 'Best margin': 'of sales kept', 'Most profit': 'of the tags kept' };

function buildMarket(m) {
  const rows = new Map();
  const stores = m.stores.map((st) => {
    const axis = s('svg', { class: 'axis', 'aria-hidden': 'true' });
    const goal = { text: h('span', {}), fill: h('i'), tick: h('b') };
    const note = h('button', { type: 'button', class: 'note', 'aria-label': `${st.name}: its manager’s instructions and decisions`, onclick: () => openStore(st.slug) });
    const talk = h('p', { class: 'talk' });
    const shelf = new Map(st.shelf.map((x) => [x.item, { li: null, units: h('span', { class: 'units', 'aria-hidden': 'true' }), left: h('span', { class: 'left' }), svg: s('svg', { role: 'img', 'aria-label': `${title(x.label)}: the lowest price over the season, as a share of the tag` }), hits: [], end: 0, drawn: '' }]));
    // Room for the widest a store can do: a sell-out is 100%, a margin rarely half that.
    const top = st.goal === 'Sell out' || st.goal === 'Highest sales' ? 100 : 80;
    goal.tick.style.left = `${(st.target / top) * 100}%`;
    const el = h('section', { class: 'store', 'aria-label': st.name },
      h('div', { class: 'store-head' }, h('h3', {}, st.name), h('span', {}, `Specialty: ${st.specialty.toLowerCase()}`),
        // On a phone a store is one line until it's opened.
        h('button', { type: 'button', class: 'unfold', 'aria-expanded': 'false', 'aria-label': `${st.name}: show its shelf`, onclick: (e) => { e.currentTarget.setAttribute('aria-expanded', String(el.classList.toggle('open'))), draw(); } })),
      h('p', { class: 'goal' }, h('span', {}, `Goal: ${st.goal.toLowerCase()}`), goal.text),
      h('div', { class: 'track', 'aria-hidden': 'true' }, goal.fill, goal.tick),
      h('ul', { class: 'shelf' }, st.shelf.map((x) => {
        const row = shelf.get(x.item);
        return (row.li = h('li', {}, h('span', {}, title(x.label)), h('span', { class: 'until' }, `to ${short(x.ends)}`), row.units, row.left, h('span', { class: 'tag' }, money(x.list)), row.svg));
      })),
      axis, note, talk);
    const row = { axis, shelf, talk, note, goal, top, st, m, wide: 0 };
    for (const [item, lane] of shelf) {
      lane.svg.addEventListener('pointermove', (e) => laneTip(e, lane, row.st, row.st.shelf.find((l) => l.item === item), row.m));
      lane.svg.addEventListener('pointerleave', hideTip);
      lane.svg.addEventListener('pointerup', (e) => { const d = saleAt(e, lane); if (d) openDeal(d.id); });
    }
    rows.set(st.slug, row);
    return el;
  });
  $('market').replaceChildren(h('div', { class: 'stores' }, stores));

  const orders = m.shoppers.map((x) => {
    const state = h('button', { type: 'button', class: 'said', onclick: () => openOrder(x.id) }), limit = h('span', { class: 'limit' }), by = h('span', { class: 'by' }, x.buyer);
    return { id: x.id, state, limit, by, drawn: '', el: h('div', { class: 'order' }, h('span', { class: 'when' }, short(x.from)), h('span', { class: 'need' }, h('b', {}, title(x.goods)), ` for ${x.who}`), state, h('span', { class: 'when' }, `to ${short(x.by)}`), by, limit) };
  });
  const foot = h('div', { class: 'market-foot' });
  $('shoppers').replaceChildren(h('h2', { id: 'shoppers-h' }, 'Shoppers'), h('p', { class: 'sub' }, 'What each one needs, from the day the order comes in to the day it’s needed by, and the agent sent to get it. Pick one to see what its agent did.'), h('div', { class: 'orders', style: `--halves: ${Math.ceil(orders.length / 2)}; --thirds: ${Math.ceil(orders.length / 3)}` }, orders.map((o) => o.el)),
    h('button', { type: 'button', class: 'more', onclick: (e) => { $('shoppers').classList.add('all'); e.currentTarget.remove(); } }, `Show all ${orders.length}`), foot);
  $('shoppers').hidden = false;
  buildTimeline();
  return { hash: m.hash, rows, orders, foot, results: null, tape: '' };
}

// ───────── the timeline ─────────
/** Set while the page shows a moment other than the present: the season it's in, where, and whether it's playing. A playback always has one. */
let view = null;
const PLAY_MS = 60000;
/** A day on which nobody says anything passes this much faster than a busy one. */
const QUIET = 0.2;
let pace = null;
/** How much of the playback has gone by at the end of each day. Days are given time by how much is said on them. */
function paceOf() {
  const days = info.calendar.days, said = Array(days).fill(0);
  for (const e of info.feed ?? []) said[Math.min(days - 1, Math.floor((e.at / info.window_ms) * days))]++;
  const time = said.map((n) => QUIET + (1 - QUIET) * Math.min(1, n / 6)), all = time.reduce((a, b) => a + b, 0);
  let gone = 0;
  return [0, ...time.map((x) => (gone += x / all))];
}
/** The moment of the season `ms` of playback after `t`. */
function after(t, ms) {
  pace ??= paceOf();
  const days = info.calendar.days, day = Math.min(days - 1, Math.floor(t * days));
  let u = pace[day] + (t * days - day) * (pace[day + 1] - pace[day]) + ms / PLAY_MS;
  if (u >= 1) return 1;
  const k = pace.findIndex((x) => x > u) - 1;
  return (k + (u - pace[k]) / (pace[k + 1] - pace[k])) / days;
}

/** How much of a season has happened, and can be gone back to. */
const edgeOf = (m) => (following && m.hash === state?.market?.hash && m.state === 'open' ? timeOf(m) : 1);

/** The moment on show. In a playback, the sales up to it are what everything else is worked out from. */
function frame(m) {
  if (!view) return { live: true, t: m.state === 'open' ? timeOf(m) : 1, over: m.state !== 'open', deals: m.deals };
  return { live: false, t: view.t, over: view.t >= 1, deals: m.deals.filter((d) => d.t <= view.t) };
}
const soldBy = (f, st, l) => (f.live ? l.sold : f.deals.filter((d) => d.store === st.slug && d.item === l.item).reduce((n, d) => n + d.quantity, 0));

function buildTimeline() {
  const starts = months();
  $('scrub').max = info.calendar.days;
  $('months').replaceChildren(
    h('span', { class: 'ahead' }), h('i'),
    ...starts.map(([from, name], i) => {
      const tick = h('span', { class: 'month' }, name);
      tick.style.left = `${from * 100}%`;
      return Object.assign(tick, { from, to: starts[i + 1]?.[0] ?? 2 });
    }));
  $('timeline').classList.toggle('following', following);
  $('timeline').hidden = false;
  $('lead').hidden = false;
}

function goLive() {
  view = null;
  draw();
}
/** Show a moment of the season on screen. Following a live one, going up to the present is the present. */
function goTo(t, playing = false) {
  const m = view?.m ?? state?.market;
  if (!m) return;
  const end = t >= edgeOf(m);
  view = end && following && m.hash === state.market.hash ? null : { m, t: Math.min(1, Math.max(0, t)), playing: playing && !end, at: performance.now() };
  draw();
}
$('live').addEventListener('click', goLive);
$('play').addEventListener('click', () => {
  if (view?.playing) goTo(view.t);
  else goTo(view && view.t < edgeOf(view.m) ? view.t : 0, true);
});
$('jump').addEventListener('click', () => {
  if (!frame(view?.m ?? state.market).over) goTo(1);
  $('outcome').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
});
$('scrub').addEventListener('input', (e) => goTo(e.target.value / info.calendar.days));
$('scrub').addEventListener('keydown', (e) => {
  const days = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -7, PageUp: 7 }[e.key];
  const m = view?.m ?? state?.market;
  if (!days || !m) return;
  e.preventDefault();
  goTo(frame(m).t + days / info.calendar.days);
});
$('scrub').addEventListener('pointerdown', () => $('bar').classList.add('drag'));
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => $('bar').classList.remove('drag'));

function drawTimeline(m, f) {
  const day = dayOf(f.t);
  $('clock').textContent = dated(day, 'long');
  $('scrub').value = f.t * info.calendar.days;
  $('scrub').setAttribute('aria-valuetext', dated(day, 'long'));
  $('handle').style.setProperty('--t', f.t);
  $('months').querySelector('i').style.width = pc(following ? edgeOf(m) : f.t);
  for (const tick of $('months').querySelectorAll('.month')) tick.classList.toggle('on', f.t >= tick.from && f.t < tick.to);
  const shelves = m.stores.flatMap((st) => st.shelf.map((l) => [soldBy(f, st, l), l.units]));
  const served = m.shoppers.filter((x) => x.t != null && (f.live || x.t <= f.t)).length;
  $('count').textContent = `${shelves.reduce((n, x) => n + x[0], 0)} of ${shelves.reduce((n, x) => n + x[1], 0)} sold, ${served} of ${m.shoppers.length} shoppers served`;
  $('live').hidden = !following || f.live;
  $('jump').hidden = following && !f.over;
  $('play').textContent = f.live ? 'Replay' : view.playing ? 'Pause' : view.t >= 1 ? 'Play again' : 'Play';
}

const share = (d) => d.cash / d.list;

/** What a product's lane says under the pointer: the price that day, and a sale if it is on one. */
function laneTip(e, lane, st, l, m) {
  const box = lane.svg.getBoundingClientRect(), t = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
  const d = saleAt(e, lane);
  lane.svg.classList.toggle('on', d != null);
  if (d) return showTip(e, [[d.paid != null ? usd(d.paid) : 'Sealed', `for ${d.goods}${d.extras?.length ? ', delivered' : ''}`], [usd(d.list), 'on the tag'], ...(d.buyer ? [[d.buyer, '']] : []), [short(dayOf(d.t)), '']]);
  const p = t <= lane.end ? l.trace?.filter((x) => x[0] <= t).at(-1) : null;
  if (!p) return hideTip();
  showTip(e, [[short(dayOf(t)), title(l.label)], [usd(p[1]), 'lowest price'], [usd(l.list), 'on the tag']]);
}
/** The sale nearest the pointer. Lanes are redrawn as the season goes, so it's found by place and not by its dot. */
function saleAt(e, { svg, hits }) {
  const box = svg.getBoundingClientRect();
  const far = ([x, y]) => Math.hypot(e.clientX - box.left - x, e.clientY - box.top - y);
  const hit = [...hits].sort((a, b) => far(a) - far(b))[0];
  return hit && far(hit) <= 12 ? hit[2] : null;
}

/** One product's lowest price over the season, between nothing and its tag. The lane is as long as the product is for sale, and its price stops where the last one sold. */
function drawLane(lane, st, l, f, W) {
  const top = LANE.top, foot = LANE.foot, last = endOf(l.ends);
  const x = (t) => t * W, y = (part) => foot - part * (foot - top);
  const deals = f.deals.filter((d) => d.store === st.slug && d.item === l.item);
  const gone = soldBy(f, st, l) >= l.units && deals.length;
  const end = (lane.end = Math.min(f.t, last, gone ? Math.max(...deals.map((d) => d.t)) : 1));
  const key = `${W} ${x(end).toFixed(1)} ${deals.length} ${f.over} ${l.trace?.length}`;
  if (lane.drawn === key) return;
  lane.drawn = key;
  const kids = [s('line', { class: 'tagline', x1: 0, x2: x(last), y1: top, y2: top }), s('line', { class: 'base', x1: 0, x2: x(last), y1: foot, y2: foot })];
  const pts = (l.trace ?? []).filter((p) => p[0] <= end).map((p) => [p[0], p[1] / l.list]);
  if (pts.length) {
    pts.push([end, pts.at(-1)[1]]);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join('');
    kids.push(s('path', { class: 'ice', d: `${line}V${foot}H0Z` }), s('path', { class: 'edge', d: line }));
  }
  if (!f.over && !gone && f.t < last) kids.push(s('line', { class: 'now', x1: x(f.t), x2: x(f.t), y1: top - 3, y2: foot }));
  // A sealed sale has a time but no price: a hollow mark on the baseline.
  lane.hits = deals.map((d) => [x(d.t), d.cash != null ? y(share(d)) : foot, d]);
  for (const [cx, cy, d] of lane.hits) kids.push(s('circle', { class: d.cash != null ? 'dot' : 'dot shut', cx, cy, r: 4.5 }));
  lane.svg.setAttribute('viewBox', `0 0 ${W} ${LANE.height}`);
  lane.svg.replaceChildren(...kids);
}
/** The months, once, under a store's lanes. */
function drawAxis(row, W) {
  if (row.wide === W) return;
  row.wide = W;
  row.axis.setAttribute('viewBox', `0 0 ${W} 18`);
  row.axis.replaceChildren(...months().flatMap(([at, name]) => [s('line', { class: 'base', x1: at * W, x2: at * W, y1: 0, y2: 5 }), Object.assign(s('text', { x: at * W, y: 15 }), { textContent: name })]));
}

/** A square for each one the store began with. What's for sale drains as its last day nears. */
function drawShelf({ shelf, st }, f) {
  for (const l of st.shelf) {
    const { li, units, left } = shelf.get(l.item);
    const time = 1 - f.t / endOf(l.ends);
    const over = time <= 0 || f.over;
    const sold = soldBy(f, st, l), held = f.live ? l.held : 0;
    const free = l.units - sold - held;
    units.replaceChildren(
      ...Array.from({ length: sold }, () => h('span', { class: 'unit sold' })),
      ...Array.from({ length: held }, () => h('span', { class: 'unit held' })),
      ...Array.from({ length: free }, () => {
        if (over) return h('span', { class: 'unit gone' });
        const level = h('i');
        level.style.height = pc(time);
        return h('span', { class: 'unit' }, level);
      }));
    left.textContent = !(free + held) ? 'Sold out' : over && !held ? `${free} ${l.leftover}` : `${free + held} left`;
    li.classList.toggle('over', over || !(free + held));
  }
}

// ───────── goals and results ─────────
/** Where a store stands at its goal at a moment, in percent, or null before its first sale or when it's sealed. */
const standing = (st, f) => (!st.track || !f.deals.some((d) => d.store === st.slug) ? null : st.track.filter((p) => p[0] <= f.t + 0.001).at(-1)?.[1] ?? null);

function drawGoal({ goal, st, top, m }, f) {
  const at = standing(st, f);
  const met = f.over && m.results ? m.results.stores.find((x) => x.slug === st.slug)?.met : null;
  goal.fill.style.width = `${Math.min(100, Math.max(0, ((at ?? 0) / top) * 100))}%`;
  goal.text.className = met == null ? '' : met ? 'met' : 'missed';
  goal.text.textContent = title(`${met == null ? '' : met ? 'Met: ' : 'Missed: '}${progress(st, f, at)}`);
}

/** What a store has made so far, in cents: sales, less what goods and deliveries cost it and what it lost on leftovers. */
function profitOf(st, f) {
  const sales = f.deals.filter((d) => d.store === st.slug), today = Math.floor(f.t * info.calendar.days);
  return sales.reduce((n, d) => n + d.paid - (d.extras.length ? d.quantity * tidy(0.06 * (d.list / d.quantity)) : 0), 0) - st.shelf.reduce((n, l) => {
    const sold = soldBy(f, st, l);
    return n + sold * l.bought + (today >= l.ends || f.over ? (l.units - sold) * (l.bought - l.cost) : 0);
  }, 0);
}
/** Where a store stands, in the units of its goal: "sold 2 of 4, needs 3". */
function progress(st, f, at) {
  if (!st.track) return `sealed, target ${st.target}%`;
  const needs = f.over ? 'needed' : 'needs', share = st.target / 100;
  const units = st.shelf.reduce((n, l) => n + l.units, 0), tags = st.shelf.reduce((n, l) => n + l.units * l.list, 0);
  if (st.goal === 'Sell out') {
    const enough = Array.from({ length: units + 1 }, (_, n) => n).find((n) => Math.round((100 * n) / units) >= st.target);
    return `sold ${st.shelf.reduce((n, l) => n + soldBy(f, st, l), 0)} of ${units}, ${needs} ${enough}`;
  }
  if (st.goal === 'Highest sales') return `took in ${dollars(f.deals.filter((d) => d.store === st.slug).reduce((n, d) => n + d.paid, 0))}, ${needs} ${dollars(share * tags)}`;
  if (st.goal === 'Best margin') return at == null ? `no sales, ${needs} ${st.target}¢ per $1` : `${at < 0 ? `lost ${-at}¢` : `kept ${at}¢`} per $1, ${needs} ${st.target}¢`;
  if (st.shelf[0].bought == null) return `${at == null ? 'no sales' : `made ${at}% of its tags`}, ${needs} ${st.target}%`;
  const made = at == null && !f.over ? 0 : profitOf(st, f);
  return `${made < 0 ? `lost ${dollars(-made)}` : `made ${dollars(made)}`}, ${needs} ${dollars(share * tags)}`;
}

/** What each goal is a percent of, in full. */
const MEANS = { 'Sell out': 'Stock sold', 'Highest sales': 'Taken in, of the tags’ total', 'Best margin': 'Profit kept, of sales', 'Most profit': 'Profit kept, of the tags’ total' };
const box = (cls, width) => h('i', { class: cls, style: `width: ${width}%` });

/** One thing measured twice: with agents, and with price tags. Things that can be counted are drawn one by one. */
function versus(what, rows) {
  return h('div', { class: 'pair' }, h('h3', {}, what), rows.map(([who, text, mark], i) =>
    h('div', { class: i ? 'side tags' : 'side' }, h('p', {}, h('span', {}, who), h('b', {}, text)), h('div', { class: 'mark', 'aria-hidden': 'true' }, mark))));
}
/** `n` of `all` as squares, `across` to a row. An average fills part of one. */
const squares = (n, all, across) => h('div', { class: 'squares', style: `--across: ${across}` }, Array.from({ length: all }, (_, i) => h('span', { class: n >= i + 1 ? 'full' : '' }, n > i && n < i + 1 ? box('', (n - i) * 100) : null)));
/** A share of something whole, which is outlined. */
const part = (share) => h('div', { class: 'part' }, box('', Math.min(1, share) * 100));
/** An amount beside a larger one. */
const amount = (x, most) => h('div', { class: 'amount' }, box('', most > 0 ? Math.max(0, x / most) * 100 : 0));

/**
 * Every store's run at its own target: bars start at nothing, and the line is the target, so
 * reaching the line is meeting the goal. A loss runs the other way.
 */
function finishLine(m, r) {
  const rows = r.stores.map((x) => ({ ...x, st: m.stores.find((st) => st.slug === x.slug), far: x.score == null ? null : x.score / x.target }));
  const fars = rows.map((x) => x.far ?? 0);
  // A store that sold almost nothing can lose many times its target: its bar is cut short.
  const lo = Math.max(-0.5, Math.min(0, ...fars)), hi = Math.min(2, Math.max(1, ...fars));
  const at = (far) => ((Math.min(hi, Math.max(lo, far)) - lo) / (hi - lo)) * 100;
  const groups = [...Map.groupBy(rows, (x) => x.st.goal)].map(([goal, xs]) => ({ goal, xs: xs.sort((a, b) => b.far - a.far), met: xs.filter((x) => x.met).length }))
    .sort((a, b) => b.met / b.xs.length - a.met / a.xs.length || b.xs.reduce((n, x) => n + x.far, 0) / b.xs.length - a.xs.reduce((n, x) => n + x.far, 0) / a.xs.length);
  const span = (from, to) => `left: ${Math.min(at(from), at(to))}%; width: ${Math.abs(at(to) - at(from))}%`;
  return h('div', { class: 'finish', style: `--zero: ${at(0) / 100}; --target: ${at(1) / 100}` },
    h('div', { class: 'course', 'aria-hidden': 'true' }, h('i', { class: 'zero' }), h('i', { class: 'line' }), h('span', {}, 'Target')),
    h('p', { class: 'cols', 'aria-hidden': 'true' }, h('span', {}, 'Result'), h('span', {}, 'Target')),
    groups.map(({ goal, xs, met }) => h('section', { class: 'heat', 'aria-label': goal },
      h('div', { class: 'heat-head' }, h('h4', {}, goal), h('p', {}, MEANS[goal]), h('p', { class: 'count' }, `${met} of ${xs.length} met`)),
      h('ul', {}, xs.map((x) => h('li', {}, h('button', { type: 'button', class: x.met ? 'run met' : 'run', 'aria-label': `${x.st.name}: ${x.score == null ? 'sealed' : `${x.score}% ${OF[goal]}`}, target ${x.target}%, ${x.met ? 'met' : 'missed'}`, onclick: () => openStore(x.slug) },
        h('span', { class: 'who' }, x.st.name),
        h('span', { class: 'lane' }, x.far == null ? null : [
          h('i', { class: `ran${x.far < 0 ? ' loss' : ''}${x.far < lo || x.far > hi ? ' cut' : ''}`, style: span(0, x.far) }),
          x.far < 1 ? h('i', { class: 'short', style: span(Math.max(0, x.far), 1) }) : null]),
        h('span', { class: 'got' }, x.score == null ? 'sealed' : `${x.score}%`), h('span', { class: 'aim' }, `${x.target}%`), h('span', { class: 'verdict' }, x.met ? 'Met' : 'Missed'))))))));
}

/** The season's results, once it's over: agents beside price tags, then every store's run at its goal. */
function drawResults(m, f) {
  const r = f.over ? m.results : null;
  const key = `${m.hash} ${r != null}`;
  if (shown.results === key) return;
  shown.results = key;
  const head = h('h2', { id: 'results-h' }, 'Results');
  $('outcome').hidden = !r;
  if (!r) return $('results').replaceChildren();
  const one = (x) => x.toFixed(1).replace(/\.0$/, '');
  const whole = (c) => usd(Math.round(c / 100) * 100);
  const paid = r.paid / r.list, tags = r.paid_tags / r.list_tags;
  const change = (a, b, less, more) => { const by = Math.round((a / b - 1) * 100); return by ? `${Math.abs(by)}% ${by < 0 ? less : more}` : 'the same'; };
  // Worked out from the cents on show, so the headline and the bars under it agree.
  const cents = (x) => `${Math.round(x * 100)}¢`, off = Math.round(tags * 100) - Math.round(paid * 100);
  const agents = 'Agents', priced = 'Price tags (1)', most = Math.max(r.profit, r.profit_tags);
  $('results').replaceChildren(head,
    h('p', { class: 'headline' }, h('span', {}, `Shoppers paid ${off ? `${Math.abs(off)}¢ ${off > 0 ? 'less' : 'more'} per dollar than` : 'the same as'} with price tags.`), ' ',
      h('span', {}, r.profit > 0 && r.profit_tags > 0 ? `Stores made ${change(r.profit, r.profit_tags, 'less', 'more')} profit.` : r.profit > 0 ? 'Stores made a profit.' : 'Stores made a loss.')),
    h('div', { class: 'pairs' },
      versus('Goals met', [[agents, `${r.met} of ${m.stores.length}`, squares(r.met, m.stores.length, m.stores.length)], [priced, one(r.met_tags), squares(r.met_tags, m.stores.length, m.stores.length)]]),
      versus('Shoppers served', [[agents, `${r.served} of ${r.shoppers}`, squares(r.served, r.shoppers, Math.ceil(r.shoppers / 2))], [priced, one(r.served_tags), squares(r.served_tags, r.shoppers, Math.ceil(r.shoppers / 2))]]),
      versus('Paid per $1 on the tag', [[agents, cents(paid), part(paid)], [priced, cents(tags), part(tags)]]),
      versus('Stores’ profit', [[agents, whole(r.profit), amount(r.profit, most)], [priced, whole(r.profit_tags), amount(r.profit_tags, most)]])),
    h('h3', { class: 'finish-h' }, 'How close each store came to its goal (2)'),
    finishLine(m, r));
}

function drawShoppers(m, f) {
  const today = f.over ? info.calendar.days + 1 : dayOf(f.t);
  const byId = new Map(m.shoppers.map((x) => [x.id, x]));
  for (const o of shown.orders) {
    const x = byId.get(o.id);
    const done = x.t != null && (f.live || x.t <= f.t);
    const over = today > x.by, soon = today < x.from;
    const text = done ? (x.paid != null ? `Paid ${money(x.paid)}` : 'Paid, sealed') : over ? 'Went without' : soon ? '' : 'Shopping';
    const thought = !done && !over && !soon ? lastThought(x.id, f.t) : null;
    const limit = x.limit != null && (done || over) ? `limit ${money(x.limit)}` : '';
    const drawn = [text, thought, limit, shown.width].join('|');
    if (o.drawn === drawn) continue;
    o.drawn = drawn;
    o.el.className = `order${done ? ' won' : soon ? ' soon' : over ? ' over' : ''}`;
    o.state.textContent = text;
    o.limit.textContent = limit;
    if (thought) quote(o.by, `${x.buyer}: `, plain(thought));
    else quote(o.by, x.buyer);
  }
}

// ───────── what the agents say and think ─────────
/** The recording's conversations by store and thoughts by order, each in the order they happened. */
let heard = { byStore: new Map(), byOrder: new Map(), thoughts: new Map() };
const grouped = (xs, key) => {
  const out = new Map();
  for (const x of xs) out.has(x[key]) ? out.get(x[key]).push(x) : out.set(x[key], [x]);
  return out;
};
const ms = (t) => t * (info.window_ms ?? 1);
const lastThought = (id, t) => heard.thoughts.get(id)?.filter((x) => x.at <= ms(t)).at(-1)?.text ?? null;

/** What was last said at a store, if that was in the last three days: what was done, and the words that went with it. */
function overheard(slug, m, f) {
  const e = heard.byStore.get(slug)?.filter((x) => x.at <= ms(f.t)).at(-1);
  if (!e || f.over || ms(f.t) - e.at > ms(3 / info.calendar.days)) return ['', ''];
  const x = m.shoppers.find((o) => o.id === e.job);
  return [`${e.from === 'buyer' ? x.buyer : 'Store'}: ${words(e, x).replace(/^./, (c) => c.toLowerCase())}`, e.text ? plain(e.text) : ''];
}

/** Words a cut quote shouldn't end on. */
const WEAK = /\s(a|an|and|are|as|at|but|by|for|from|has|have|in|is|it|its|it’s|my|no|not|of|on|only|or|so|still|than|that|that’s|the|their|this|to|too|with|your)$/i;
/** Write `before` and a quote after it, as much of the quote as fits. A cut one ends where the speaker paused, or else on a whole word, and one cut to a few words is left out. */
function quote(el, before, text = '', gap = '') {
  const key = [before, text, shown.width, el.clientWidth > 0].join('|');
  if (el.quoted === key) return;
  el.quoted = key;
  const long = (words) => (el.textContent = words, el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight + 1);
  if (!text) return void (el.textContent = before);
  if (!long(`${before}${gap}“${text}”`)) return;
  const all = text.split(' '), cut = (n) => {
    let words = all.slice(0, n).join(' ');
    while (WEAK.test(words)) words = words.replace(WEAK, '');
    return words.split(' ').length < 4 ? before : /[.!?]$/.test(words) ? `${before}${gap}“${words}”` : `${before}${gap}“${words.replace(/[,;:]+$/, '')} …”`;
  };
  let some = 0, most = all.length - 1;
  while (some < most) {
    const n = Math.ceil((some + most) / 2);
    if (long(cut(n))) most = n - 1;
    else some = n;
  }
  const pause = all.slice(0, some).findLastIndex((w) => /[,;:.!?]$/.test(w)) + 1;
  el.textContent = cut(pause >= 4 ? pause : some);
}

/** Everything on the moment on show: a few times a second, on news from the arena, and as the handle is dragged. */
function draw() {
  if (view && view.m.hash === state?.market?.hash) view.m = state.market;
  if (view?.playing) {
    const at = performance.now();
    view.t = Math.min(edgeOf(view.m), following ? view.t + (at - view.at) / 75000 : after(view.t, at - view.at));
    view.at = at;
    if (view.t >= edgeOf(view.m)) {
      if (following) view = null;
      else view.playing = false;
    }
  }
  const m = view?.m ?? state?.market;
  if (!m) return;
  if (shown?.hash !== m.hash) shown = buildMarket(m);
  const f = frame(m);
  // Measured once, before anything is written: every store in the grid is as wide as the next.
  const widths = new Map([...shown.rows].map(([slug, row]) => [slug, row.axis.clientWidth]));
  shown.width = $('market').clientWidth;
  drawTimeline(m, f);
  for (const st of m.stores) {
    const row = shown.rows.get(st.slug), W = widths.get(st.slug);
    Object.assign(row, { st, m });
    if (W) {
      drawAxis(row, W);
      for (const l of st.shelf) drawLane(row.shelf.get(l.item), st, l, f, W);
    }
    drawShelf(row, f);
    drawGoal(row, f);
    const note = st.notes?.filter((n) => f.live || n.at <= ms(f.t)).at(-1);
    if (note) quote(row.note, `${note.day.replace(/^(\w{3})\w*/, '$1')}: `, plain(note.why));
    else quote(row.note, following ? 'Its manager’s reasons open when the season ends.' : '');
    const talks = f.live && !f.over ? m.talks.filter((t) => t.store === st.slug) : [];
    row.talk.hidden = f.over;
    if (!f.live) {
      const [did, words] = overheard(st.slug, m, f);
      quote(row.talk, did, words, '. ');
    } else quote(row.talk, ref && state.ref ? [...new Map(talks.map((t) => [t.agent, t.price]))].map(([a, p]) => `${a} ${usd(p)}`).join(', ')
      : talks.length ? `${talks.length} sealed ${talks.length === 1 ? 'conversation' : 'conversations'}, ${talks.reduce((n, t) => n + t.n, 0)} messages` : '');
  }
  drawResults(m, f);
  drawShoppers(m, f);
  drawTape(m, f);
  drawBoard(m, f);
  const kids = [h('p', { class: 'sealed-note' }, following && m.state !== 'closed' ? 'Limits and leftover values are sealed until the season ends, as ' : 'Limits and leftover values were sealed before the season opened, as ', h('code', {}, `${m.hash.slice(0, 16)}…`))];
  if (m.thoughts && f.live) {
    const t = m.thoughts.at(-1);
    kids.push(h('p', { class: 'heard' }, t ? `${t.agent}: “${plain(t.text)}”` : ''));
  }
  shown.foot.replaceChildren(...kids);
}

// ───────── the tape ─────────
function drawTape(m, f) {
  const box = $('tape-chart');
  const W = box.clientWidth, HH = box.clientHeight, ROWS = shown.all ? Infinity : 17;
  const key = `${f.deals.length} ${f.over} ${W} ${ROWS}`;
  if (!W || shown.tape === key) return;
  shown.tape = key;
  const deals = [...f.deals].sort((a, b) => a.t - b.t);
  $('all').hidden = deals.length <= ROWS;
  $('all').textContent = `Show all ${deals.length}`;
  $('tape').tBodies[0].replaceChildren(...(deals.length ? deals.toReversed().slice(0, ROWS).map((d) => h('tr', { 'data-id': d.id, onclick: () => openDeal(d.id) },
    h('td', { class: 'quiet' }, short(dayOf(d.t))),
    h('td', {}, h('button', { type: 'button' }, d.buyer ?? 'Sealed')),
    h('td', {}, d.goods, d.extras?.length ? h('span', { class: 'extra' }, ', delivered') : null),
    h('td', {}, d.store_name),
    h('td', { class: 'n' }, d.paid == null ? h('span', { class: 'quiet' }, 'sealed') : money(d.paid)),
    h('td', { class: 'n quiet' }, money(d.list)),
    h('td', { class: 'n' }, d.cash == null ? '' : pc(share(d))))) : [h('tr', {}, h('td', { colspan: 7, class: 'quiet' }, 'No sales yet.'))]));

  const R = 62, T = 10, B = 22;
  const x = (t) => t * (W - R);
  const y = (v) => T + (1 - Math.min(1.05, v) / 1.05) * (HH - T - B);
  const kids = [];
  for (const v of [0, 0.25, 0.5, 0.75]) kids.push(s('line', { class: 'grid', x1: 0, x2: W - R, y1: y(v), y2: y(v) }), Object.assign(s('text', { x: W, y: y(v) + 4, 'text-anchor': 'end' }), { textContent: pc(v) }));
  kids.push(s('line', { class: 'tagline', x1: 0, x2: W - R, y1: y(1), y2: y(1) }), Object.assign(s('text', { x: W, y: y(1) + 4, 'text-anchor': 'end' }), { textContent: 'Price tag' }));
  for (const [at, name] of months()) kids.push(s('line', { class: 'grid', x1: x(at), x2: x(at), y1: y(0), y2: y(0) + 5 }), Object.assign(s('text', { x: x(at), y: HH - 4 }), { textContent: name }));
  for (const d of deals) kids.push(d.cash != null ? s('circle', { class: 'deal', cx: x(d.t), cy: y(share(d)), r: 5 }) : s('line', { class: 'shut', x1: x(d.t), x2: x(d.t), y1: y(0) - 7, y2: y(0) }));
  for (const d of deals) {
    const hit = s('circle', { class: 'hit', cx: x(d.t), cy: d.cash != null ? y(share(d)) : y(0), r: 12 });
    hit.addEventListener('click', () => openDeal(d.id));
    hit.addEventListener('pointermove', (e) => showTip(e, [[d.paid != null ? usd(d.paid) : 'Sealed', `for ${d.goods} at ${d.store_name}`], [usd(d.list), 'on the tag'], ...(d.buyer ? [[d.buyer, '']] : []), [d.day, '']]));
    hit.addEventListener('pointerleave', hideTip);
    kids.push(hit);
  }
  box.replaceChildren(s('svg', { viewBox: `0 0 ${W} ${HH}`, role: 'img', 'aria-label': 'What sales cleared at as a share of the tag, over the season. The table below has the latest.' }, ...kids));
}

$('all').addEventListener('click', () => {
  shown.all = true;
  draw();
});

// ───────── the buyers ─────────
function drawBoard(m, f) {
  const orders = new Map();
  for (const x of m.shoppers) {
    const o = orders.get(x.buyer) ?? { n: 0, got: 0 };
    o.n++;
    if (x.t != null && (f.live || x.t <= f.t)) o.got++;
    orders.set(x.buyer, o);
  }
  const key = JSON.stringify([m.hash, f.over, info.board.agents.length, [...orders]]);
  if (shown.board === key) return;
  shown.board = key;
  const about = new Map(info.board.agents.map((a) => [a.agent, a]));
  const names = [...orders.keys()].sort((a, b) => (f.over ? (about.get(b)?.sharpness.value ?? 0) - (about.get(a)?.sharpness.value ?? 0) : a.localeCompare(b)));
  for (const old of [...$('board').tBodies]) old.remove();
  $('board').append(...names.map((name) => {
    const a = about.get(name), o = orders.get(name), over = f.over && a;
    const bar = h('i');
    bar.style.width = pc(over ? Math.min(1, Math.max(0, a.sharpness.value)) : 0);
    return h('tbody', { ...(a?.prompt ? { onclick: () => openBuyer(name) } : {}) },
      h('tr', {}, h('td', {}, a?.prompt ? h('button', { type: 'button', class: 'name' }, name) : h('span', { class: 'name' }, name)),
        h('td', { class: 'n quiet' }, `${o.got} of ${o.n}`), h('td', { class: 'n quiet' }, over && a.paid_share != null ? pc(a.paid_share) : ''), h('td', { class: 'n pct' }, over ? pc(a.sharpness.value) : '')),
      h('tr', {}, h('td', { colspan: 4 }, h('div', { class: 'track' }, bar), h('p', { class: 'blurb' }, a?.blurb ?? ''))));
  }));
}

// ───────── dialogs ─────────
const words = (e, d) => {
  const extras = e.extras?.length ? ` with ${e.extras.join(', ').toLowerCase()}` : '';
  if (e.type === 'request') return `Asks for ${d.goods}`;
  if (e.type === 'counter') return `Bids ${usd(e.price)}${extras}`;
  if (e.type === 'offer') return `${e.agreed ? 'Agreed at' : e.final ? 'Best and final' : 'Offers'} ${usd(e.price)}${extras}`;
  if (e.type === 'accept') return 'Accepts';
  if (e.type === 'order') return `Signs the order, ${usd(e.price)}`;
  if (e.type === 'withdraw') return 'Walks away';
  return 'Says no';
};

const canon = (v) => (v === null || typeof v !== 'object' ? JSON.stringify(v) : Array.isArray(v) ? `[${v.map(canon).join(',')}]` : `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`);
async function sha(text) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), (b) => b.toString(16).padStart(2, '0')).join('');
}
/** Recompute the chain of salted hashes from the published messages. */
async function headOf(lines) {
  let head = '';
  for (const l of lines) head = await sha(`${head}|${l.salt}|${canon(l.entry)}`);
  return head;
}

const pen = document.createElement('canvas').getContext('2d');
/** Labels in one row, each centred on its mark, or pushed just far enough apart to be read. `under` goes on a second line. */
function labels(W, y, marks, cls = 'name') {
  const gap = 8;
  const row = marks.map(([x, text, under]) => ({ x, text, under, width: Math.max(wide(text), wide(under ?? '')) + 6 })).sort((p, q) => p.x - q.x);
  row.forEach((l, i) => { l.left = Math.max(i ? row[i - 1].left + row[i - 1].width + gap : 0, l.x - l.width / 2); });
  // Too far right: push back from the edge.
  for (let i = row.length - 1, edge = W; i >= 0; edge = row[i].left - gap, i--) row[i].left = Math.max(0, Math.min(row[i].left, edge - row[i].width));
  return row.flatMap((l) => [s('text', { class: cls, x: l.left + l.width / 2, y, 'text-anchor': 'middle' }, l.text), ...(l.under ? [s('text', { class: 'who', x: l.left + l.width / 2, y: y + 16, 'text-anchor': 'middle' }, l.under)] : [])]);
}
const wide = (text) => ((pen.font = `500 12px ${getComputedStyle(document.body).fontFamily}`), pen.measureText(text).width);

const STEPS = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
/**
 * The two private numbers and what happens between them, drawn like the guide's Figures 6 and 7:
 * a line for each number, the zone of agreement between, and prices on the axis. `at` holds the
 * prices to mark: [cents, label, hollow]. `reach` keeps the axis still while they move.
 */
function ruler({ W, lowest, limit, tag, at, reach = [], label }) {
  // With the room for it, the axis stands in far enough for each name to be centred on its line.
  const pad = W > 600 ? 66 : 22;
  const all = [lowest, limit, ...(tag == null ? [] : [tag]), ...at.map((a) => a[0]), ...reach], from = Math.min(...all), to = Math.max(...all);
  const step = STEPS.find((n) => (Math.ceil(to / n) - Math.floor(from / n)) * 56 <= W - 2 * pad) ?? STEPS.at(-1);
  const lo = Math.floor(from / step) * step, hi = Math.max(lo + step, Math.ceil(to / step) * step), x = (c) => pad + ((c - lo) / (hi - lo)) * (W - 2 * pad);
  const words = `zone of agreement: ${usd(limit - lowest)}`, a = x(lowest), b = x(limit), mid = (a + b) / 2, half = wide(words) / 2 + 6;
  const zone = b - a > 2 * half + 24 ? [[a, mid - half], [mid + half, b]] : [[a, b]];
  return s('svg', { viewBox: `0 0 ${W} 122`, role: 'img', 'aria-label': label },
    s('line', { class: 'axis', x1: pad, x2: W - pad, y1: 98, y2: 98 }),
    ...Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step).flatMap((c) => [s('line', { class: 'axis', x1: x(c), x2: x(c), y1: 98, y2: 103 }), s('text', { class: 'who', x: x(c), y: 118, 'text-anchor': 'middle' }, usd(c))]),
    ...(tag == null ? [] : [s('line', { class: 'public', x1: x(tag), x2: x(tag), y1: 36, y2: 98 })]),
    ...[a, b].map((p) => s('line', { class: 'own', x1: p, x2: p, y1: 36, y2: 98 })),
    ...zone.map(([p, q]) => s('line', { class: 'between', x1: p, x2: q, y1: 54, y2: 54 })),
    ...(zone.length > 1 ? [s('text', { class: 'who', x: mid, y: 58, 'text-anchor': 'middle' }, words)] : []),
    ...labels(W, 12, [[a, `Store’s lowest ${usd(lowest)}`, 'store only'], [b, `Limit ${usd(limit)}`, 'shopper only'], ...(tag == null ? [] : [[x(tag), `Tag ${usd(tag)}`, 'everyone']])]),
    ...at.map(([c, , hollow]) => s('circle', { class: hollow ? 'dot shut' : 'dot', cx: x(c), cy: 98, r: 6 })),
    ...labels(W, 84, at.map(([c, text]) => [x(c), text]), 'name over'));
}

/** A deal's two private numbers and its price, once both are public. Drawn at the size it's shown, so the words stay readable on a phone. */
const zone = (d) => h('div', { class: 'range' }, ruler({ W: Math.min(560, innerWidth) - 56, lowest: d.best + d.paid - d.cash, limit: d.value, tag: d.list, at: [[d.paid, `Paid ${usd(d.paid)}`]], label: `The store would take ${usd(d.best + d.paid - d.cash)}, the limit is ${usd(d.value)}, the tag is ${usd(d.list)}, and it sold for ${usd(d.paid)}.` }));

/** A deal's own address: the start of its seal, so an old link never opens a different deal. */
const linkOf = (d) => `#deal-${d.head.slice(0, 10)}`;
$('deal').addEventListener('close', () => location.hash.startsWith('#deal-') && history.replaceState(null, '', location.pathname + location.search));
function openLinked() {
  const d = Object.values(info?.deals ?? {}).find((x) => linkOf(x) === location.hash);
  if (d) openDeal(d.id);
}
addEventListener('hashchange', openLinked);

function show(...kids) {
  const box = $('deal');
  box.replaceChildren(h('button', { class: 'close', type: 'button', onclick: () => box.close() }, 'Close'), ...kids.flat().filter(Boolean));
  if (!box.open) box.showModal();
  box.scrollTop = 0;
}
$('deal').addEventListener('click', (e) => e.target === $('deal') && $('deal').close());
const instructions = (text) => [h('h3', {}, 'Its instructions'), h('div', { class: 'prompt' }, text)];

/** A store: what its manager was told, and what it decided up to the moment on show. */
function openStore(slug) {
  const m = view?.m ?? state.market, f = frame(m), st = m.stores.find((x) => x.slug === slug), about = info.stores.find((x) => x.slug === slug);
  const notes = (st.notes ?? []).filter((n) => f.live || n.at <= ms(f.t));
  const name = (item) => title(st.shelf.find((l) => l.item === item)?.one ?? item);
  const beside = f.over ? m.results?.stores.find((x) => x.slug === slug && x.score != null) : null;
  show(h('h2', { id: 'deal-h' }, `${st.name}’s manager`), h('p', { class: 'sub' }, `Goal: ${st.goal.toLowerCase()}, target ${st.target}% ${OF[st.goal]}. It is a language model that sees only this store’s books.`), beside ? h('p', { class: 'sub' }, `It ended at ${beside.score}%. With price tags the store meets this goal in ${Math.round(beside.tags_met * 40)} of 40 runs.`) : null,
    instructions(about.prompt), h('h3', {}, 'What it decided'),
    notes.length ? h('ol', { class: 'notes' }, notes.map((n) => h('li', {}, h('time', {}, n.day.replace(/^(\w{3})\w*/, '$1')), h('div', {}, h('p', {}, said(n.why)),
      n.prices.length ? h('p', { class: 'sub' }, n.prices.map((p) => `${name(p.item)} ${p.open === p.lowest ? usd(p.open) : `${usd(p.open)}, lowest ${usd(p.lowest)}`}`).join('. ')) : null)))) : h('p', { class: 'sub' }, 'Opens when the season ends.'));
}
function openBuyer(name) {
  const a = info.board.agents.find((x) => x.agent === name);
  show(h('h2', { id: 'deal-h' }, name), h('p', { class: 'sub' }, `${a.blurb} It is the same language model as the others, and sees only the order, the price tags and what stores answer.`), instructions(a.prompt));
}

const bubble = (e, d, who) => h('li', { class: e.from === 'store' ? 'store-said' : '' }, h('time', {}, e.when ?? short(dayOf(e.at / info.window_ms))), e.from === 'mind' ? h('span', { class: 'thought' }, plain(e.text)) : h('div', { class: 'say' }, `${who ? `${who}: ` : ''}${words(e, d)}`, e.text ? h('q', {}, plain(e.text)) : null));

/** One shopper's order: its conversation when something was bought, everything its agent tried when nothing was. */
function openOrder(id) {
  const m = view?.m ?? state.market, f = frame(m), x = m.shoppers.find((o) => o.id === id);
  const done = x.t != null && (f.live || x.t <= f.t);
  if (done && x.deal) return openDeal(x.deal);
  if (following) return;
  const till = (e) => e.at <= ms(f.t);
  const lines = [...(heard.byOrder.get(id) ?? []).filter(till), ...(heard.thoughts.get(id) ?? []).filter(till).map((t) => ({ ...t, from: 'mind' }))].sort((a, b) => a.at - b.at);
  const over = f.over || dayOf(f.t) > x.by;
  const store = (slug) => m.stores.find((st) => st.slug === slug).name;
  show(h('h2', { id: 'deal-h' }, `${title(x.goods)} for ${x.who}`), h('p', { class: 'sub' }, `Buyer: ${x.buyer}, from ${dated(x.from, 'long')} to ${dated(x.by, 'long')}. ${over ? `It bought nothing. The limit was ${usd(x.limit)}.` : 'Still shopping.'}`),
    lines.length ? h('ol', { class: 'lines' }, lines.map((e) => bubble(e, x, e.from === 'mind' ? '' : e.from === 'store' ? store(e.store) : `To ${store(e.store)}`))) : h('p', { class: 'sub' }, 'Its order hasn’t come in yet.'));
}

async function openDeal(id) {
  let d = info.deals?.[id];
  if (!d) {
    const res = await fetch(q(`/api/deals/${encodeURIComponent(id)}`));
    if (!res.ok) return;
    d = await res.json();
  }
  const facts = h('dl', { class: 'facts' }, [
    ['Payment', info.explorer ? h('a', { href: `${info.explorer}/tx/${d.tx}`, target: '_blank', rel: 'noreferrer' }, h('code', {}, d.tx)) : h('code', {}, d.tx)],
    ['On chain', `${d.block ? `Block ${d.block} on ${info.label}. ` : ''}Paid ${d.settle_ms < 1000 ? `${Math.round(d.settle_ms)} ms` : `${(d.settle_ms / 1000).toFixed(1)} s`} after the handshake.`],
    ['Seal', h('code', {}, d.head)],
  ].flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));
  if (!d.lines) return show(h('h2', { id: 'deal-h' }, `${d.store_name} sold ${d.goods}, price sealed`), h('p', { class: 'sub' }, `One side asked to keep this conversation closed. It took ${d.messages} messages. Price tag ${usd(d.list)}.`), facts);
  const cut = d.list - d.cash, extras = d.extras.join(', ').toLowerCase();
  const lines = [...d.lines.map((l) => ({ ...l.entry })), ...(d.thoughts ?? []).map((t) => ({ ...t, from: 'mind' }))].sort((a, b) => a.at - b.at);
  const checked = h('p', { class: 'checked', role: 'status' });
  if (!following) history.replaceState(null, '', linkOf(d));
  show(h('h2', { id: 'deal-h' }, `${d.store_name} sold ${d.goods} for ${usd(d.paid)}`),
    h('p', { class: 'sub' }, `Buyer: ${d.buyer}, for ${d.who}, on ${d.day}. ${cut > 0 ? `${usd(cut)} under` : 'At'} the ${usd(d.list)} tag${extras ? `, plus ${extras}` : ''}. ${d.cash === d.best ? 'Exactly the store’s lowest price.' : `${usd(d.cash - d.best)} more than the store would have taken.`}`),
    d.value != null && d.cost != null ? [zone(d), h('p', { class: 'sub' }, `The limit is what it would have cost to ${d.instead}${extras ? `, plus what ${extras} is worth here` : ''}.`)] : [],
    h('ol', { class: 'lines' }, lines.map((e) => bubble(info.window_ms ? e : { ...e, when: `${(e.at / 1000).toFixed(1)} s` }, d))),
    h('button', { class: 'check', type: 'button', onclick: async () => {
      const ok = (await headOf(d.lines)) === d.head;
      checked.textContent = ok ? `It matches. These ${d.lines.length} messages are the ones sealed while the season was on.` : 'It doesn’t match: these are not the messages that were sealed.';
    } }, 'Check the seal'),
    following ? null : h('button', { class: 'check plain', type: 'button', onclick: async (e) => {
      const button = e.currentTarget, done = await navigator.clipboard?.writeText(location.href).then(() => true, () => false);
      button.textContent = done ? 'Link copied' : 'Copy it from the address bar';
    } }, 'Copy a link to this deal'), checked, facts);
}

// ───────── one bargain ─────────
/** The bargain on show: which it is, how many of its lines have been said, and when the next one is due. */
let bargain = null;
/** The season's bargains: those with room to bargain in first, the longest of them first. A sale without a bid is no bargain. */
const roomy = (d) => (d.value - d.best - (d.paid - d.cash)) / d.list >= 0.15;
const bargains = () => Object.values(info.deals).filter((d) => d.lines && d.value != null).map((d) => ({ d, bids: d.lines.filter((l) => l.entry.type === 'counter').length })).filter((x) => x.bids).sort((a, b) => roomy(b.d) - roomy(a.d) || b.bids - a.bids || a.d.t - b.d.t).map((x) => x.d);

/** Show the `n`th bargain, from its first line, or whole when nothing should move. */
function openBargain(n = 0) {
  const all = bargains();
  if (!all.length) return;
  const d = all[n % all.length], lines = d.lines.map((l) => l.entry).filter((e) => e.type !== 'accept' && e.type !== 'order');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const figure = h('div', { class: 'range' }), talk = h('ol', { class: 'lines' }), end = h('p', { class: 'end', role: 'status' });
  bargain = { d, lines, n, said: still ? lines.length + 1 : 0, due: 0, drawn: '', figure, talk, end };
  $('bargain').replaceChildren(
    h('div', {}, h('h2', { id: 'bargain-h' }, 'One bargain'),
      h('p', { class: 'sub' }, `${d.store_name} has ${d.goods}, tagged ${usd(d.list)}. ${d.buyer} is shopping for ${d.who}, who would otherwise ${d.instead}. Neither side is told the other’s number: the least the store would take, and the most the shopper would pay. You see both.`),
      h('div', { class: 'acts' }, h('button', { type: 'button', onclick: () => openBargain(n + 1) }, 'Next bargain'), h('button', { type: 'button', onclick: () => openDeal(d.id) }, 'Read all of it'))),
    h('div', { class: 'stage' }, figure, talk, end));
  $('bargain').hidden = false;
  drawBargain();
}

/** A line stays up long enough to be read. */
const reading = (e) => 1300 + 38 * (e?.text?.length ?? 0);

function drawBargain() {
  const b = bargain;
  if (!b) return;
  const box = $('bargain').getBoundingClientRect(), now = performance.now();
  if (b.said <= b.lines.length && box.top < innerHeight * 0.85 && box.bottom > 0 && !$('deal').open && now >= b.due) {
    b.said++;
    b.due = now + reading(b.lines[b.said - 1]);
  }
  const W = b.figure.clientWidth, key = `${b.said} ${W}`;
  if (!W || b.drawn === key) return;
  b.drawn = key;
  const { d, lines } = b, over = b.said > lines.length, heard = lines.slice(0, b.said);
  // Everything is drawn as it was sold: when delivery came with it, prices named without it get its price added.
  const extra = d.paid - d.cash, fee = extra || d.quantity * tidy(0.12 * (d.list / d.quantity));
  const as = (e) => e.price + (extra && !e.extras?.length ? fee : 0) - (!extra && e.extras?.length ? fee : 0);
  const last = (from) => heard.filter((e) => e.from === from && e.price != null).at(-1);
  const least = d.best + extra, ask = last('store'), bid = last('buyer');
  const at = over ? [[d.paid, `Deal ${usd(d.paid)}`]] : [...(ask ? [[as(ask), `Asked ${usd(as(ask))}`]] : []), ...(bid ? [[as(bid), `Bid ${usd(as(bid))}`, true]] : [])];
  b.figure.replaceChildren(ruler({ W, lowest: least, limit: d.value, at, reach: lines.filter((e) => e.price != null).map(as), label: `The store would take ${usd(least)}. The shopper would pay up to ${usd(d.value)}.` }));
  b.talk.replaceChildren(...heard.slice(-3).map((e) => bubble(e, d)));
  // Long lines leave room for two: a bubble is shown whole or not at all.
  while (b.talk.children.length > 1 && b.talk.firstChild.offsetTop < b.talk.offsetTop) b.talk.firstChild.remove();
  const above = d.cash - d.best, under = d.value - d.paid;
  b.end.replaceChildren(...(over ? [`${above > 0 ? `${usd(above)} more than the store would have taken` : 'Exactly the least the store would have taken'}, and ${usd(under)} less than the shopper would have paid.`,
    ...(bid && as(bid) > d.paid ? [` The ${usd(as(bid))} bid didn’t raise it: a store’s last price is the same whatever was bid (`, h('a', { href: '/protocol/#patience' }, '3.3'), ').'] : []), lines.some((e) => e.from === 'buyer' && e.price != null && as(e) > d.value) ? ' The limit falls a little every day, and was higher when that bid was made.' : '', extra ? ' Prices here include delivery.' : ''] : []));
}

// ───────── start ─────────
/** A line above the market, only when there is something to say. */
function status(text) {
  $('status').textContent = text;
  $('status').hidden = !text;
}

/** Play back the recorded season, from its first day, once it's in sight. */
async function playBack() {
  const res = await fetch('season.json');
  if (!res.ok) throw new Error(`season.json: ${res.status}`);
  info = await res.json();
  heard = { byStore: grouped(info.feed, 'store'), byOrder: grouped(info.feed, 'job'), thoughts: grouped(info.thoughts, 'job') };
  state = { market: info.market };
  const { played } = info;
  $('played').textContent = `(3) Every manager and buyer is ${played.model}, a language model, working from the instructions you can open. They played this season once, on ${new Date(`${played.on}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}, in ${played.calls} decisions. Nothing they did was scripted. In the guide, code sets a store’s prices from its stock; here a model does. The goods are made up. The messages are frida-protocol/1 over A2A, and the payments are USDC transfers on ${info.explorer ? info.label : `${info.label}, so they aren’t on basescan`}.`;
  view = { m: state.market, t: 0, playing: false, at: performance.now() };
  draw();
  openBargain();
  openLinked();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const seen = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    seen.disconnect();
    if (view.t === 0) goTo(0, true);
  }, { rootMargin: '0px 0px -25% 0px' });
  seen.observe($('market'));
}

async function load() {
  const res = await fetch(q('/api/arena'));
  if (!res.ok) throw new Error(`the arena answered ${res.status}`);
  info = await res.json();
  $('market').querySelector('.down')?.remove();
  $('played').textContent = '(3) This season is being played now. Every manager and buyer is a language model, working from the instructions you can open.';
}

function listen() {
  const es = new EventSource(q('/api/stream'));
  es.addEventListener('state', (e) => {
    state = JSON.parse(e.data);
    skew = state.now - Date.now();
    status(state.ref ? 'Referee’s view: limits, prices and live bids are showing.' : '');
    draw();
  });
  es.addEventListener('board', (e) => (info.board = JSON.parse(e.data)));
  es.onerror = () => {
    status('Reconnecting to the arena.');
    // The browser gives up for good on an answer that isn't a stream.
    if (es.readyState === EventSource.CLOSED) setTimeout(start, 5000);
  };
  let first = true;
  es.onopen = () => {
    if (!first) load().catch(() => {});
    first = false;
  };
}

async function start() {
  try {
    if (!following) return await playBack();
    await load();
    listen();
  } catch {
    status('');
    if (!$('market').children.length) $('market').append(h('p', { class: 'down' }, following ? 'No season is being played right now.' : 'The recorded season didn’t load. Reload the page to try again.'));
    if (following) setTimeout(start, 10000);
  }
}
start();
setInterval(() => {
  draw();
  if (info) drawBargain();
}, 100);
addEventListener('resize', draw);
