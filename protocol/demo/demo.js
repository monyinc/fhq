// The demo page. It plays back a recorded season of the guide's proposal, season.json. On the machine
// that is playing one, ?live follows it as it happens. Whatever an agent wrote only ever goes into
// the page as text.

const params = new URLSearchParams(location.search);
const ref = params.get('ref');
const following = ref != null || params.has('live');
const q = (path) => `${path}${ref ? `${path.includes('?') ? '&' : '?'}ref=${encodeURIComponent(ref)}` : ''}`;
const $ = (id) => document.getElementById(id);
// The pictures and averages are of the recorded season, so they go when another one is on.
if (following) for (const el of document.querySelectorAll('.recorded')) el.hidden = true;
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
/** An agent's words as the page prints them, inside quotes: no long dashes, and curled apostrophes. What was sealed is left as it was. */
const plain = (text) => text.replace(/\s*[\u2013\u2014]\s*(?=\D)/g, ', ').replace(/(^|[\s(])['"]/g, '$1‘').replace(/['"]/g, '’');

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
const whole = (c) => Math.round(c / 100) * 100;
const dollars = (c) => usd(whole(c));
/** Cents for one, as goods are priced: whole dollars from $20, dimes below. */
const tidy = (c) => (c >= 2000 ? Math.round(c / 100) * 100 : Math.max(10, Math.round(c / 10) * 10));
/** What a store's percent is a percent of. */
const OF = { 'Sell out': 'of stock sold', 'Highest sales': 'of the tags taken in', 'Best margin': 'of sales kept', 'Most profit': 'of the tags kept' };

// ───────── opening and closing ─────────
const still = matchMedia('(prefers-reduced-motion: reduce)');
/** Opens or closes a box by its height, its rows coming in one after another. With `hold`, closing scrolls the page by what goes from above the button, which stays where it was pressed. */
function fold(box, open, { rows = [], hold = false } = {}) {
  const root = document.documentElement, from = box.hidden ? 0 : box.offsetHeight, shade = Number(getComputedStyle(box).opacity), moves = [];
  box.halt?.();
  box.hidden = false;
  box.style.height = '';
  // What opens under the window's edge isn't seen, so no time goes to it.
  const room = Math.max(0, innerHeight - box.getBoundingClientRect().top), to = open ? Math.min(box.offsetHeight, Math.max(from, room)) : 0;
  const shift = (y) => hold && !open && y && scrollBy({ top: y, behavior: 'instant' });
  const settle = () => {
    box.style.height = box.style.overflow = root.style.overflowAnchor = '';
    box.hidden = !open;
    if (!open) for (const a of moves) a.cancel();
  };
  if (still.matches || to === from) return shift(to - from), settle();
  const time = Math.min(620, 340 + Math.abs(to - from) * 0.2), start = performance.now();
  const inView = open && !from ? rows.filter((x) => x.getBoundingClientRect().top < innerHeight) : [];
  for (const [i, row] of inView.entries()) moves.push(row.animate({ opacity: [0, 1], transform: ['translateY(-8px)', 'none'] }, { duration: 300, delay: i * 18, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'backwards' }));
  if (from) moves.push(box.animate({ opacity: [shade, open ? 1 : 0] }, { duration: time * 0.6, easing: 'ease-out', fill: 'forwards' }));
  // The browser would also move the page to keep its place.
  root.style.overflowAnchor = 'none';
  box.style.overflow = 'hidden';
  box.style.height = `${from}px`;
  let was = from, frame = 0;
  const step = (at) => {
    const t = Math.min(1, Math.max(0, (at - start) / time)), now = Math.round(from + (to - from) * (1 - (1 - t) ** 3));
    shift(now - was);
    box.style.height = `${now}px`;
    was = now;
    if (t < 1) frame = requestAnimationFrame(step);
    else settle();
  };
  frame = requestAnimationFrame(step);
  box.halt = () => {
    cancelAnimationFrame(frame);
    for (const a of moves) a.cancel();
  };
}

function buildMarket(m) {
  const rows = new Map();
  const stores = m.stores.map((st) => {
    const axis = s('svg', { class: 'axis', 'aria-hidden': 'true' });
    const goal = { text: h('span', {}), fill: h('i') };
    const note = h('button', { type: 'button', class: 'note', 'aria-label': `${st.name}: its rules and prices`, onclick: () => openStore(st.slug) });
    const talk = h('p', { class: 'talk' });
    const shelf = new Map(st.shelf.map((x) => [x.item, { li: null, units: h('span', { class: 'units', 'aria-hidden': 'true' }), left: h('span', { class: 'left' }), svg: s('svg', { role: 'img', 'aria-label': `${title(x.label)}: its best and final price over the season, as a share of the tag` }), hits: [], end: 0, drawn: '' }]));
    const unfold = (button) => {
      const box = el.querySelector('.inside'), open = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', open);
      // Its prices are drawn to its width, so they wait until it has one.
      if (open && box.hidden) {
        box.hidden = false;
        draw();
        box.hidden = true;
      }
      fold(box, open, { rows: [...box.querySelectorAll('li, .axis, .key, .note')] });
    };
    const el = h('section', { class: 'store', 'aria-label': st.name },
      h('div', { class: 'store-head' }, h('h3', {}, st.name), h('span', {}, st.specialty),
        h('button', { type: 'button', class: 'unfold', 'aria-expanded': 'false', 'aria-label': `${st.name}: show its stock and prices`, onclick: (e) => unfold(e.currentTarget) })),
      h('p', { class: 'goal' }, h('span', {}, `Goal: ${st.goal.toLowerCase()}`), goal.text),
      h('div', { class: 'track', 'aria-hidden': 'true' }, goal.fill),
      h('div', { class: 'inside', hidden: true }, h('ul', { class: 'shelf' }, st.shelf.map((x) => {
        const row = shelf.get(x.item);
        return (row.li = h('li', {}, h('span', {}, title(x.label)), h('span', { class: 'until' }, `to ${short(x.ends)}`), row.units, row.left, h('span', { class: 'tag' }, money(x.list)), row.svg));
      })),
      axis, h('p', { class: 'key' }, h('span', {}, h('i', { class: 'k ice' }), 'Its best and final price, private'), h('span', {}, h('i', { class: 'k list' }), 'Price tag'), h('span', {}, h('i', { class: 'k dot' }), 'Sale'), h('span', {}, h('i', { class: 'k dot book' }), 'Sale to a standing order')), note, talk));
    const row = { axis, shelf, talk, note, goal, st, m, wide: 0 };
    for (const [item, lane] of shelf) {
      lane.svg.addEventListener('pointermove', (e) => laneTip(e, lane, row.st, row.st.shelf.find((l) => l.item === item), row.m));
      lane.svg.addEventListener('pointerleave', hideTip);
      lane.svg.addEventListener('pointerup', (e) => { const d = saleAt(e, lane); if (d) openDeal(d.id); });
    }
    rows.set(st.slug, row);
    return el;
  });
  // Two columns of their own, so opening a store moves only the ones under it.
  const half = Math.ceil(stores.length / 2);
  $('market').replaceChildren(h('div', { class: 'stores' }, h('div', {}, stores.slice(0, half)), h('div', {}, stores.slice(half))));

  const orders = m.shoppers.map((x) => {
    const state = h('button', { type: 'button', class: 'said', onclick: () => openOrder(x.id) }), limit = h('span', { class: 'limit' }), where = h('span', { class: 'where' });
    return { id: x.id, state, limit, where, drawn: '', el: h('div', { class: 'order' }, h('span', { class: 'when' }, short(x.from)), h('span', { class: 'need' }, h('b', {}, title(x.goods)), ` (${x.who.replace(/^(an?|the) /, '')})`), where, limit, state) };
  });
  const all = $('shoppers').classList.contains('all'), rest = h('div', { class: 'rest', hidden: !all }, orders.slice(10).map((o) => o.el));
  const more = h('button', { type: 'button', class: 'more', 'aria-expanded': String(all) }), label = (open) => (more.textContent = open ? 'Show fewer' : `Show all ${orders.length}`);
  label(all);
  more.addEventListener('click', () => {
    const open = $('shoppers').classList.toggle('all');
    more.setAttribute('aria-expanded', open);
    label(open);
    fold(rest, open, { rows: [...rest.children], hold: true });
  });
  $('shoppers').replaceChildren(h('h2', { id: 'shoppers-h' }, 'Every Order'), h('p', {}, 'When each order arrived and how it resolved. Pick one to inspect the agent and store messages.'), h('div', { class: 'orders' }, orders.slice(0, 10).map((o) => o.el), rest),
    more);
  $('sealed').replaceChildren(following && m.state !== 'closed' ? 'Limits, costs and records are sealed until the season ends, as ' : 'Limits, costs, and records were sealed before open as ', h('code', {}, `${m.hash.slice(0, 16)}…`));
  $('shoppers').hidden = false;
  buildTimeline();
  return { hash: m.hash, rows, orders };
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

/** What a store has on its shelf and hasn't sold, by the moment on show. Where stores restock, what it gets in for one order never waits there. */
function onShelf(f, st, l) {
  if (!l.purchases) return l.units - soldBy(f, st, l);
  const today = f.over ? info.calendar.days : dayOf(f.t);
  const came = l.purchases.filter((p) => p.for === 'shelf' && p.arrives <= today).reduce((n, p) => n + p.quantity, 0);
  return l.units + came - f.deals.filter((d) => d.store === st.slug && d.item === l.item && (d.via === 'asked' || d.via === 'swept')).reduce((n, d) => n + d.quantity, 0);
}
/** Everything a store has had of a product so far, sold or not. */
const hadOf = (f, st, l) => soldBy(f, st, l) + onShelf(f, st, l);
/** Whether its stores buy their own stock, and sell what they have yet to get in. */
const restocks = (st) => st.shelf.some((l) => l.purchases);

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
  const sold = m.stores.reduce((n, st) => n + st.shelf.reduce((k, l) => k + soldBy(f, st, l), 0), 0), of = m.stores.some(restocks) ? '' : ` of ${m.stores.reduce((n, st) => n + st.shelf.reduce((k, l) => k + l.units, 0), 0)}`;
  const served = m.shoppers.filter((x) => x.t != null && (f.live || x.t <= f.t)).length;
  $('count').textContent = `${sold}${of} sold, ${served} of ${m.shoppers.length} shoppers served`;
  const d = [...f.deals].sort((a, b) => a.t - b.t).at(-1);
  $('latest').textContent = f.over ? (m.results ? `${m.results.met} of ${m.stores.length} stores met their goal` : '') : d ? `Latest deal: ${d.store_name} sold ${d.goods}${d.paid != null ? ` for ${usd(d.paid)}` : ''}${d.who ? ` to ${d.who}` : ''}` : 'No sales yet';
  $('live').hidden = !following || f.live;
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
  showTip(e, [[short(dayOf(t)), title(l.label)], [usd(p[1]), 'best and final'], ...(p[3] != null ? [[usd(p[3]), 'its floor']] : []), [usd(l.list), 'on the tag']]);
}
/** The sale nearest the pointer. Lanes are redrawn as the season goes, so it's found by place and not by its dot. */
function saleAt(e, { svg, hits }) {
  const box = svg.getBoundingClientRect();
  const far = ([x, y]) => Math.hypot(e.clientX - box.left - x, e.clientY - box.top - y);
  const hit = [...hits].sort((a, b) => far(a) - far(b))[0];
  return hit && far(hit) <= 12 ? hit[2] : null;
}

/** One product's best and final over the season, between nothing and its tag. The lane is as long as the product is for sale, and its price stops where the last one sold. */
function drawLane(lane, st, l, f, W) {
  const top = LANE.top, foot = LANE.foot, last = endOf(l.ends);
  const x = (t) => t * W, y = (part) => foot - part * (foot - top);
  const deals = f.deals.filter((d) => d.store === st.slug && d.item === l.item);
  const gone = !l.purchases && soldBy(f, st, l) >= l.units && deals.length;
  const end = (lane.end = Math.min(f.t, last, gone ? Math.max(...deals.map((d) => d.t)) : 1));
  const key = `${W} ${x(end).toFixed(1)} ${deals.length} ${f.over} ${l.trace?.length}`;
  if (lane.drawn === key) return;
  lane.drawn = key;
  const kids = [s('line', { class: 'tagline', x1: 0, x2: x(last), y1: top, y2: top }), s('line', { class: 'base', x1: 0, x2: x(last), y1: foot, y2: foot })];
  const pts = (l.trace ?? []).filter((p) => p[0] <= end).map((p) => [p[0], p[1] / l.list]);
  if (pts.length) {
    // A price holds until it changes.
    const line = `${pts.map((p, i) => (i ? `H${x(p[0]).toFixed(1)}V${y(p[1]).toFixed(1)}` : `M${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`)).join('')}H${x(end).toFixed(1)}`;
    kids.push(s('path', { class: 'ice', d: `${line}V${foot}H0Z` }), s('path', { class: 'edge', d: line }));
  }
  if (!f.over && !gone && f.t < last) kids.push(s('line', { class: 'now', x1: x(f.t), x2: x(f.t), y1: top - 3, y2: foot }));
  // A sealed sale has a time but no price: a hollow mark on the baseline.
  lane.hits = deals.map((d) => [x(d.t), d.cash != null ? y(share(d)) : foot, d]);
  for (const [cx, cy, d] of lane.hits) kids.push(s('circle', { class: d.cash == null ? 'dot shut' : d.via === 'swept' || d.via === 'taken' ? 'dot book' : 'dot', cx, cy, r: 4.5 }));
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

/** A square for each one the store has had. What's for sale drains as its last day nears. */
function drawShelf({ shelf, st }, f) {
  for (const l of st.shelf) {
    const { li, units, left } = shelf.get(l.item);
    const time = 1 - f.t / endOf(l.ends);
    const over = time <= 0 || f.over;
    const sold = soldBy(f, st, l), held = f.live ? l.held : 0;
    const free = onShelf(f, st, l) - held;
    units.replaceChildren(
      ...Array.from({ length: sold }, () => h('span', { class: 'unit sold' })),
      ...Array.from({ length: held }, () => h('span', { class: 'unit held' })),
      ...Array.from({ length: free }, () => {
        if (over) return h('span', { class: 'unit gone' });
        const level = h('i');
        level.style.height = pc(time);
        return h('span', { class: 'unit' }, level);
      }));
    left.textContent = !(free + held) ? (!l.purchases ? 'Sold out' : sold ? `${sold} sold` : over ? 'None sold' : 'None in stock') : over && !held ? `${free} ${l.leftover}` : `${free + held} left`;
    li.classList.toggle('over', over || (!l.purchases && !(free + held)));
  }
}

// ───────── goals and results ─────────
/** Where a store stands at its goal at a moment, in percent, or null before its first sale or when it's sealed. */
const standing = (st, f) => (!st.track || !f.deals.some((d) => d.store === st.slug) ? null : st.track.filter((p) => p[0] <= f.t + 0.001).at(-1)?.[1] ?? null);

function drawGoal({ goal, st, m }, f) {
  const at = standing(st, f);
  const met = f.over && m.results ? m.results.stores.find((x) => x.slug === st.slug)?.met : null;
  // Selling out is counted in goods, so its bar says what its words do.
  const far = st.goal === 'Sell out' && st.track && !restocks(st) ? st.shelf.reduce((n, l) => n + soldBy(f, st, l), 0) / enoughOf(st) : (at ?? 0) / st.target;
  goal.fill.style.width = `${Math.min(1, Math.max(0, far)) * 100}%`;
  goal.fill.className = (met ?? far >= 1) ? 'there' : '';
  goal.text.className = met == null ? '' : met ? 'met' : 'missed';
  goal.text.textContent = title(`${met == null ? '' : met ? 'Met: ' : 'Missed: '}${progress(st, f, at)}`);
}
/** How many a store that wants to sell out has to sell. */
function enoughOf(st) {
  const units = st.shelf.reduce((n, l) => n + l.units, 0);
  return Array.from({ length: units + 1 }, (_, n) => n).find((n) => Math.round((100 * n) / units) >= st.target);
}

/** What a store has made so far, in cents: sales, less what goods and deliveries cost it and what it lost on leftovers. */
function profitOf(st, f) {
  const sales = f.deals.filter((d) => d.store === st.slug), today = Math.floor(f.t * info.calendar.days);
  return sales.reduce((n, d) => n + d.paid - (d.extras.length ? tidy(0.06 * (d.list / d.quantity)) : 0), 0) - st.shelf.reduce((n, l) => {
    const sold = soldBy(f, st, l);
    return n + sold * l.bought + (today >= l.ends || f.over ? onShelf(f, st, l) * (l.bought - l.cost) : 0);
  }, 0);
}
/** Where a store stands, in the units of its goal: "sold 2 of 4 (target: 3)". */
function progress(st, f, at) {
  if (!st.track) return `sealed (target: ${st.target}%)`;
  const share = st.target / 100, of = (target) => ` (target: ${target})`;
  const units = st.shelf.reduce((n, l) => n + hadOf(f, st, l), 0), tags = st.shelf.reduce((n, l) => n + (l.drawn ?? l.units) * l.list, 0);
  if (st.goal === 'Sell out') {
    // It can always get more in, so there is no number it has to reach.
    if (restocks(st)) return at == null ? `no sales${of(`${st.target}%`)}` : `sold ${st.shelf.reduce((n, l) => n + soldBy(f, st, l), 0)} of ${units}${of(`${st.target}%`)}`;
    return `sold ${st.shelf.reduce((n, l) => n + soldBy(f, st, l), 0)} of ${units}${of(enoughOf(st))}`;
  }
  if (st.goal === 'Highest sales') return `revenue ${dollars(f.deals.filter((d) => d.store === st.slug).reduce((n, d) => n + d.paid, 0))}${of(dollars(share * tags))}`;
  if (st.goal === 'Best margin') return at == null ? `no sales${of(`${st.target}¢ per $1`)}` : `${at < 0 ? `lost ${-at}¢` : `kept ${at}¢`} per $1${of(`${st.target}¢`)}`;
  if (st.shelf[0].bought == null) return `${at == null ? 'no sales' : `profit ${at}% of its tags`}${of(`${st.target}%`)}`;
  const made = at == null && !f.over ? 0 : profitOf(st, f);
  return `${made < 0 ? `loss ${dollars(-made)}` : `profit ${dollars(made)}`}${of(dollars(share * tags))}`;
}

/** The averages of many other seasons, worked out by the same rules: one season is mostly luck. */
let average = null;
function overMany() {
  const world = (name) => average.worlds.find((w) => w.name === name), one = (x) => x.toFixed(1);
  const ours = world('Frida Protocol'), people = world('People reading price tags'), agents = world('Agents reading price tags');
  const gap = (a, b) => `${dollars(Math.abs(a - b))} ${a < b ? 'less' : 'more'}`, set = (name) => average.matched.find((w) => w.name === name);
  $('averages-in-words').textContent = `When stores can reorder, those on Frida Protocol earned ${dollars(ours.profit)} a season: ${gap(ours.profit, agents.profit)} than when agents read price tags, and ${gap(ours.profit, people.profit)} than when people do. Shoppers kept ${dollars(ours.kept)}: ${gap(ours.kept, agents.kept)} than with agents reading tags, and ${gap(ours.kept, people.kept)} than with people.`;
  const rows = [['Frida Protocol', ours], ['Agents, price tags', agents], ['People, price tags', people]];
  $('averages').replaceChildren(h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Scenario'), ['Combined', 'Shoppers Served', 'Goals Met', 'Stores With No Sales'].map((x) => h('th', { class: 'n' }, x)))),
    h('tbody', {}, rows.map(([name, w]) => h('tr', {}, h('th', { scope: 'row' }, name), [dollars(w.both), one(w.served), one(w.goals), one(w.idle)].map((x) => h('td', { class: 'n' }, x)))))));
  const without = set('Frida Protocol, no standing orders'), both = set('Agents reading price tags, stores fill standing orders');
  $('ads').replaceChildren(`In the table, every store can reorder after a sale. That is the biggest lift, and price tags get it too. They could also use standing orders: with agents shopping, price-tag stores that filled them would earn ${dollars(both.profit)}, while stores on Frida without them would earn ${dollars(without.profit)}. Frida’s stores would draw level with agents reading price tags if those stores spent ${Math.round((100 * (agents.profit - ours.profit)) / agents.revenue)}% of sales on ads and Frida’s spent nothing, which we haven’t tested. If shoppers cared half as much about price, stores on Frida would earn $21 less than when people read price tags, and shoppers would still keep $308 more.`);
}

/** How each order ended. The list sits far from the playback, so only a season being played now fills it in as it goes. */
function drawShoppers(m, f) {
  const ended = f.over || !following, today = ended ? info.calendar.days + 1 : dayOf(f.t);
  const byId = new Map(m.shoppers.map((x) => [x.id, x])), book = new Map((m.standing ?? []).map((x) => [x.job, x])), sale = new Map(m.deals.map((d) => [d.id, d]));
  for (const o of shown.orders) {
    const x = byId.get(o.id), left = book.get(o.id);
    const done = x.t != null && (ended || f.live || x.t <= f.t);
    const over = today > x.by, soon = today < x.from;
    const text = done ? (x.paid != null ? `Paid ${money(x.paid)}` : 'Paid, sealed') : over ? 'Went without' : soon ? '' : left && left.t <= f.t ? 'Standing order' : 'Shopping';
    const limit = x.limit != null && (done || over) ? `limit ${money(x.limit)}` : '';
    const where = done ? sale.get(x.deal)?.store_name ?? '' : '';
    const drawn = [text, limit, where].join('|');
    if (o.drawn === drawn) continue;
    o.drawn = drawn;
    o.el.className = `order${done ? ' won' : soon ? ' soon' : over ? ' over' : ''}`;
    o.state.textContent = text;
    o.limit.textContent = limit;
    o.where.textContent = where;
  }
}

// ───────── what was said ─────────
/** The recording's conversations by store and by order, each in the order they happened. */
let heard = { byStore: new Map(), byOrder: new Map() };
const grouped = (xs, key) => {
  const out = new Map();
  for (const x of xs) out.has(x[key]) ? out.get(x[key]).push(x) : out.set(x[key], [x]);
  return out;
};
const ms = (t) => t * (info.window_ms ?? 1);

/** The last shopper to ask at a store, if that was in the last three days, and what came of it. */
function overheard(slug, m, f) {
  const now = ms(f.t), e = heard.byStore.get(slug)?.filter((x) => x.at <= now).at(-1);
  if (!e || f.over || now - e.at > ms(3 / info.calendar.days)) return '';
  const x = m.shoppers.find((o) => o.id === e.job), said = heard.byStore.get(slug).filter((y) => y.job === e.job && y.at <= now);
  const last = said.findLast((y) => y.type === 'offer'), bought = said.some((y) => y.type === 'order');
  if (!last) return `${x.buyer} asks for ${x.goods}`;
  return `${x.buyer}, ${x.goods}: ${bought ? `sold for ${usd(last.price)}` : `${last.final ? 'best and final' : 'opens at'} ${usd(last.price)}${said.some((y) => y.type === 'withdraw') ? ', no sale' : ''}`}`;
}
/** One change of price, and why. */
function noted(n, notes, st) {
  if (n.prices.length !== 1) return n.why;
  const [p] = n.prices, before = notes.slice(0, notes.indexOf(n)).findLast((x) => x.prices.some((y) => y.item === p.item))?.prices.find((y) => y.item === p.item);
  const name = title(st.shelf.find((l) => l.item === p.item)?.one ?? p.item);
  return `${name} ${!before ? 'at' : p.lowest < before.lowest ? 'down to' : 'up to'} ${usd(p.lowest)}. ${n.why}`;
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
    const why = note ? `${note.day.replace(/^(\w{3})\w*/, '$1')}: ${noted(note, st.notes, st)}` : following ? 'Its prices open when the season ends.' : '';
    if (row.note.textContent !== why) row.note.textContent = why;
    const talks = f.live && !f.over ? m.talks.filter((t) => t.store === st.slug) : [];
    row.talk.hidden = f.over;
    row.talk.textContent = !f.live ? overheard(st.slug, m, f) : ref && state.ref ? [...new Map(talks.map((t) => [t.agent, t.price]))].map(([a, p]) => `${a} ${usd(p)}`).join(', ')
      : talks.length ? `${talks.length} sealed ${talks.length === 1 ? 'conversation' : 'conversations'}, ${talks.reduce((n, t) => n + t.n, 0)} messages` : '';
  }
  drawShoppers(m, f);
}

// ───────── dialogs ─────────
const words = (e, d) => {
  const extras = e.extras?.length ? ` with ${e.extras.join(', ').toLowerCase()}` : '';
  if (e.type === 'request') return `Asks for ${d.goods}`;
  // Its bid changes nothing here: a store's last price is the same whatever is bid.
  if (e.type === 'counter') return `Asks for the best and final${extras}, bidding ${usd(e.price)}`;
  if (e.type === 'offer') return `${e.agreed ? 'Agreed at' : e.final ? 'Best and final' : 'Opens at'} ${usd(e.price)}${extras}`;
  if (e.type === 'accept') return 'Accepts';
  if (e.type === 'order') return `Signs the order, ${usd(e.price)}`;
  if (e.type === 'withdraw') return `Walks away${e.text ? `: ${e.text}` : ''}`;
  return `Says no${e.text ? `: ${e.text}` : ''}`;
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
const wide = (text) => ((pen.font = `500 13px ${getComputedStyle(document.body).fontFamily}`), pen.measureText(text).width);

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
    ...(tag == null ? [] : (zone.length > 1 && x(tag) > zone[0][1] - 4 && x(tag) < zone[1][0] + 4 ? [[36, 44], [64, 98]] : [[36, 98]]).map(([y1, y2]) => s('line', { class: 'public', x1: x(tag), x2: x(tag), y1, y2 }))),
    ...[a, b].map((p) => s('line', { class: 'own', x1: p, x2: p, y1: 36, y2: 98 })),
    ...zone.map(([p, q]) => s('line', { class: 'between', x1: p, x2: q, y1: 54, y2: 54 })),
    ...(zone.length > 1 ? [s('text', { class: 'who', x: mid, y: 58, 'text-anchor': 'middle' }, words)] : []),
    ...labels(W, 12, [[a, `Store’s floor ${usd(lowest)}`, 'store only'], [b, `Limit ${usd(limit)}`, 'shopper only'], ...(tag == null ? [] : [[x(tag), `Tag ${usd(tag)}`, 'everyone']])]),
    ...at.map(([c, , hollow]) => s('circle', { class: hollow ? 'dot shut' : 'dot', cx: x(c), cy: 98, r: 6 })),
    ...labels(W, 84, at.map(([c, text]) => [x(c), text]), 'name over'));
}

/** A deal's two private numbers and its price, once both are public. Drawn at the size it's shown, so the words stay readable on a phone. */
const zone = (d) => h('div', { class: 'range' }, ruler({ W: Math.min(560, innerWidth) - 56, lowest: d.best + d.paid - d.cash, limit: d.value, tag: d.list, at: [[d.paid, `Paid ${usd(d.paid)}`]], label: `The store’s floor is ${usd(d.best + d.paid - d.cash)}, the limit is ${usd(d.value)}, the tag is ${usd(d.list)}, and it sold for ${usd(d.paid)}.` }));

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

// ───────── inside an agent ─────────
/** Used from the day they come, so worth less the later that is. Everything else is for one day. */
const FADES = new Set(['chair', 'jacket', 'lights', 'tree', 'sweater']);
/** What every buyer's agent ran in the recorded season, word for word (fridaprotocol, arena/template/arena.ts). */
const ROUTINE = ['/** Ask every store again each day until one sells within your limit. In between, a standing order waits in the book. */', `
async everyDay(): Promise<Bought | null> {
  while (!this.bought && this.left() > 0) if (!(await this.negotiate())) await this.stand(true);
  return this.bought;
}`];
const NO_MODEL = 'This agent is code, not a language model, so it has no system prompt.';
/** Which parts are open, by name. They stay that way from one agent to the next. */
const opened = new Map();
const part = (name, open, ...kids) => {
  const on = opened.get(name) ?? open, box = h('div', { class: 'in', hidden: !on }, kids);
  return h('section', { class: 'part' }, h('h3', {}, h('button', { type: 'button', 'aria-expanded': String(on), onclick: (e) => {
    const to = box.hidden || e.currentTarget.getAttribute('aria-expanded') !== 'true';
    opened.set(name, to);
    e.currentTarget.setAttribute('aria-expanded', to);
    fold(box, to);
  } }, name)), box);
};
const facts = (rows) => h('dl', {}, rows.filter(Boolean).flatMap(([k, ...v]) => [h('dt', {}, k), h('dd', {}, v)]));
const source = (to, text) => h('a', { href: to, target: '_blank', rel: 'noopener' }, text);
/** Which agent is on show, and a way to the others. */
const pick = (label, options, on, go) => h('label', { class: 'pick' }, h('select', { 'aria-label': label, onchange: (e) => {
  go(e.currentTarget.value);
  $('deal').querySelector('select').focus();
} }, options.map(([value, text]) => h('option', { value, selected: value === on }, text))));
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const need = (x) => `${title(x.goods)} for ${x.who}`;
/** What a store has to do to meet its goal. */
const TASK = { 'Sell out': (n) => `Sell ${n}% of its stock`, 'Highest sales': (n) => `Take in ${n}% of what an ordinary season’s stock would bring at its price tags`, 'Best margin': (n) => `Keep ${n}% of its sales as profit`, 'Most profit': (n) => `Make a profit of ${n}% of what an ordinary season’s stock would bring at its price tags` };

/** A store's agent: what it goes by, what it has in front of it, and what it did. While a season is on, only what is public. */
function openStore(slug) {
  const m = view?.m ?? state.market, f = frame(m), st = m.stores.find((x) => x.slug === slug), about = info.stores.find((x) => x.slug === slug);
  const notes = (st.notes ?? []).filter((n) => !following || f.live || n.at <= ms(f.t)), end = m.results?.stores?.find((x) => x.slug === slug && x.score != null);
  const sales = m.deals.filter((d) => d.store === slug), units = sales.reduce((n, d) => n + d.quantity, 0), open = st.shelf[0].bought != null;
  show(h('h2', { id: 'deal-h' }, 'Inside a store’s agent'), pick('Store', m.stores.map((x) => [x.slug, `${x.name}, ${x.specialty.toLowerCase()}, ${x.goal.toLowerCase()}`]), slug, openStore),
    part('Instructions', true, h('p', { class: 'sub' }, `${NO_MODEL} This is the policy it runs, in the words published with the season.`), h('div', { class: 'prompt' }, about.prompt)),
    part('What it was given', true, facts([
      ['Goal', st.goal],
      ['Target', `${TASK[st.goal](st.target)}. That is what ${st.specialty.toLowerCase()} stores average with price tags and fixed stock, over 400 other simulated seasons.`],
      open && info.restocking && ['Opening stock', 'None. It can reorder on any day, and goods come seven days later.'],
      ['Every night', 'Its own stock and sales, what an ordinary year sells, and how many units shoppers want in each $5 band of standing orders.'],
      ['When asked', 'The product, the quantity, the deadline, and whether the buyer has kept past orders.'],
    ]), h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Product'), h('th', { class: 'n' }, 'Tag'), open ? [h('th', { class: 'n' }, 'Cost'), h('th', { class: 'n' }, 'If unsold')] : null, h('th', { class: 'n' }, 'Last day'))),
      h('tbody', {}, st.shelf.map((l) => h('tr', {}, h('td', {}, title(l.one)), h('td', { class: 'n' }, usd(l.list)), open ? [h('td', { class: 'n' }, usd(l.bought)), h('td', { class: 'n' }, usd(l.cost))] : null, h('td', { class: 'n' }, short(l.ends)))))))),
    part('What it never saw', false, h('p', {}, 'Any shopper’s exact ceiling, who was asking, or what the other stores charge.')),
    part('What it did', false, end ? h('p', {}, `${units ? `It sold ${count(units, 'unit')} in ${count(sales.length, 'order')}` : 'It sold nothing'}, and ${end.met ? 'met' : 'missed'} its goal at ${end.score}%. With price tags it meets it in ${Math.round(end.tags_met * 40)} of 40 runs.`) : null, h('p', { class: 'sub' }, 'Each change to a best and final price, and why:'),
      notes.length ? h('ol', { class: 'notes' }, notes.map((n) => h('li', {}, h('time', {}, n.day.replace(/^(\w{3})\w*/, '$1')), h('p', {}, `${noted(n, st.notes, st)}.`)))) : h('p', { class: 'sub' }, 'Opens when the season ends.')));
}

/** A buyer's agent, in the recorded season: one shopper's order, and how it went. */
function openBuyer(id) {
  const m = state.market, x = m.shoppers.find((o) => o.id === id), d = m.deals.find((y) => y.id === x.deal), left = m.standing.find((y) => y.job === id);
  const said = heard.byOrder.get(id) ?? [], first = dayOf(said[0].at / info.window_ms), last = dayOf(said.at(-1).at / info.window_ms), fades = FADES.has(x.item);
  /** Each store's own last price, as first heard. One that later sells to a standing order has another. */
  const asked = m.stores.flatMap((st) => {
    const l = st.shelf.find((y) => y.item === x.item), e = said.find((y) => y.store === st.slug && y.type === 'offer' && y.final);
    return l && e ? [{ st, tag: l.list * x.quantity, price: e.price }] : [];
  }).sort((p, q) => p.price - q.price);
  const many = x.quantity > 1, [they, them] = many ? ['they', 'them'] : ['it', 'it'];
  const seen = left && `No price fit, so it left a standing order. Stores saw ${many ? `${x.quantity} wanted` : 'one wanted'} between ${usd(left.band)} and ${usd(left.band + 500)}${many ? ' each' : ''}.`;
  show(h('h2', { id: 'deal-h' }, 'Inside a buyer’s agent'), pick('Shopper', m.shoppers.map((o) => [o.id, need(o)]), id, openBuyer),
    part('Instructions', true, h('p', { class: 'sub' }, `${NO_MODEL} This is the whole routine it ran.`), h('div', { class: 'prompt' }, h('span', { class: 'said-of' }, ROUTINE[0]), ROUTINE[1]),
      h('p', { class: 'sub' }, h('code', {}, 'negotiate()'), ' asks every store that carries the product at once, and buys at the lowest final price within the limit. A store with the goods in stock comes before one that has to order them in. ', h('code', {}, 'stand()'), ' leaves a standing order until the next day.')),
    part('What it was given', true, facts([
      ['Order', `${title(x.goods)}, from one store`],
      ['For', title(x.who)],
      ['Price ceiling', `${usd(x.limit)}${fades ? `${d ? ' on the day it arrived' : ''}. It falls a little each day, by up to 25% at the deadline.` : ''}`],
      ['Received', dated(x.from, 'long')],
      ['Deadline', `${dated(x.by, 'long')}. Later than that, it is worth nothing.`],
      ['Track record', x.known ? 'Five past orders kept, signed by a witness' : 'None, so it gets at most 10% off a store’s opening price'],
      ['Stores', `${asked.map((y) => y.st.name.replace('Store ', '')).sort().join(', ')}, with their price tags`],
    ])),
    part('What it never saw', false, h('p', {}, 'How low any store would go, what it had in stock, what its goal was, or who else was shopping.')),
    part('What it did', true, h('p', {}, `It asked ${count(asked.length, 'store')} ${first === last ? `on ${dated(first, 'long')}` : `every day from ${dated(first, 'long')} to ${dated(last, 'long')}`}. ${seen ? `${seen} ` : ''}${!d ? 'No store filled it, so it bought nothing.' : left ? `${d.store_name} ordered ${many ? 'them' : 'one'} in and sold ${them} for ${usd(d.paid)}.` : `It bought from ${d.store_name} for ${usd(d.paid)}${d.cash < d.list ? `, ${pc(1 - d.cash / d.list)} under the tag` : ', the full tag'}${d.arrives ? `. The store ordered ${them} in, and ${they} arrived on ${dated(d.arrives, 'long')}` : ''}.`}`),
      h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Store'), h('th', { class: 'n' }, 'Tag'), h('th', { class: 'n' }, 'Best and final'))), h('tbody', {}, asked.map((y) => h('tr', { class: d && !left && d.store === y.st.slug ? 'won' : null }, h('td', {}, y.st.name), h('td', { class: 'n' }, usd(y.tag)), h('td', { class: 'n' }, usd(y.price)))))),
      h('button', { class: 'link', type: 'button', onclick: () => openOrder(id) }, d ? 'Read this deal’s messages' : 'Read its messages')));
}

/** The market itself: its settings as recorded, what the referee holds everyone to, and what was made up. */
function openMarket() {
  const m = state.market;
  show(h('h2', { id: 'deal-h' }, 'Inside the market'), h('p', { class: 'sub lead' }, `${m.stores.length} stores, ${m.shoppers.length} shoppers, and ${new Set(m.stores.flatMap((st) => st.shelf.map((l) => l.item))).size} products.`),
    part('Settings', true, h('p', { class: 'sub' }, 'As the recorded season saved them.'), h('div', { class: 'prompt' }, settings()), facts([
      ['days', 'A reorder takes seven days to arrive.'],
      ['later', 'A store can sell first and order the goods after.'],
      ['book', 'One store fills each standing order.'],
      ['over_cost', 'A standing order has to pay 15% over cost before a store orders in for it.'],
    ])),
    part('Rules', true, facts([
      ['Orders', 'One product, from one store, by its deadline. Late is worth nothing.'],
      ['Ceilings', 'No shopper pays over their ceiling.'],
      ['Price tags', 'No store sells above its tag, or below its lowest price that day.'],
      ['Cost', 'Goods ordered in for a buyer never sell for less than they cost.'],
      ['Last days', 'After a product’s last day nobody wants it: October 31 for pumpkins, November 26 for turkeys, December 24 for Christmas trees.'],
      ['Seal', 'Every ceiling, cost and track record was sealed before the season opened.'],
    ])),
    part('Assumptions', false, facts([
      ['Made up', 'The stores, shoppers and goods. Price tags are roughly what such things cost in the US. Payments use test money.'],
      ['Demand', '60% of shoppers would pay the average tag, our own estimate. Demand falls 2.62% for each 1% a price rises, the average of ', source('https://repository.tilburguniversity.edu/items/813834f9-4626-45f8-ad0a-2920a545e089', '1,851 published estimates'), '.'],
      ['Track records', 'Half of shoppers have one, our own estimate. Here it was 30 of 50.'],
      ['Timing', 'Half of ', source('https://nrf.com/media-center/press-releases/nrf-halloween-survey-shows-consumer-spending-expected-to-reach-13-5-billion', 'Halloween orders'), ' come in during the first days of October, and 43% of ', source('https://nrf.com/media-center/press-releases/affordability-shapes-winter-holiday-shopping-according-to-nrf-holiday-survey', 'holiday orders'), ' before November.'],
      ['Waiting', 'Shoppers take goods in stock first, even when ordering in is cheaper. Otherwise they don’t mind waiting a week, as long as the goods come in time.'],
      ['Honesty', 'Buyers’ agents never start low or hold out. A standing order carries the shopper’s true ceiling.'],
      ['Suppliers', 'They never run out or deliver late. One unit costs the same as many, with no minimum order.'],
      ['Leftovers', 'They bring back 5% to 38% of the tag, our own estimate.'],
    ])),
    part('Left out', false, h('p', {}, 'Returns, cancellations, rent, wages and advertising. Stores don’t react to one another’s prices, or change what they carry.')));
}
const settings = () => JSON.stringify({ calendar: info.calendar, restocking: info.restocking }, null, 2);

/** One of each to open, with the first lines of what is inside. */
function buildAgents(m) {
  const x = m.shoppers.find((o) => o.id === `${m.id}-13`) ?? m.shoppers[0], st = info.stores.find((y) => y.slug === 'store-j') ?? info.stores[0];
  const tile = (name, of, peek, go) => h('button', { type: 'button', 'aria-label': `Look inside: ${name}`, onclick: go }, h('b', {}, name), h('span', { class: 'of' }, of), h('span', { class: 'peek', 'aria-hidden': 'true' }, peek), h('span', { class: 'open' }, 'Look inside'));
  $('agents')?.replaceChildren(
    tile('Buyer’s Agent', need(x), `Ceiling: ${usd(x.limit)}\nDeadline: ${dated(x.by, 'long')}\nRecord: ${x.known ? '5 orders kept' : 'none'}\n\n${ROUTINE[0]}`, () => openBuyer(x.id)),
    tile('Store’s Agent', `${st.name}, ${st.specialty.toLowerCase()}`, st.prompt.replace(/\n\n/g, '\n'), () => openStore(st.slug)),
    tile('The Market', 'Settings and assumptions', settings(), openMarket));
}

const bubble = (e, d, who) => h('li', { class: e.from === 'store' ? 'store-said' : '' }, h('time', {}, e.when ?? short(dayOf(e.at / info.window_ms))), h('div', { class: 'say' }, `${who ? `${who}: ` : ''}${words(e, d)}`, e.type === 'counter' && e.text ? h('q', {}, plain(e.text)) : null));

/** One shopper's order: its conversation when something was bought, everything its agent heard when nothing was. */
function openOrder(id) {
  const m = view?.m ?? state.market, f = frame(m), x = m.shoppers.find((o) => o.id === id);
  if (x.t != null && x.deal && (!following || f.live || x.t <= f.t)) return openDeal(x.deal);
  if (following) return;
  // An agent that asks again every day hears much the same: the first day is shown, and the rest said.
  const all = heard.byOrder.get(id) ?? [], on = (e) => dayOf(e.at / info.window_ms), lines = all.filter((e) => on(e) === on(all[0])), until = all.length ? on(all.at(-1)) : 0;
  const left = m.standing?.find((s) => s.job === id);
  const store = (slug) => m.stores.find((st) => st.slug === slug).name;
  show(h('h2', { id: 'deal-h' }, `${title(x.goods)} for ${x.who}`), h('p', { class: 'sub' }, `Buyer: ${x.buyer}, from ${dated(x.from, 'long')} to ${dated(x.by, 'long')}. It bought nothing. The limit was ${usd(x.limit)}.`),
    lines.length ? null : h('p', { class: 'sub' }, `On ${dated(x.from, 'long')} no store had enough left to sell it ${x.goods}.`),
    left ? h('p', { class: 'sub' }, `It left a standing order on ${dated(dayOf(left.t), 'long')}. Stores saw ${x.quantity > 1 ? `${x.quantity} wanted` : 'one wanted'} between ${usd(left.band)} and ${usd(left.band + 500)}${x.quantity > 1 ? ' each' : ''}${x.limit / x.quantity >= left.band + 500 ? ', once its limit had fallen: the later this comes, the less it is worth' : ''}. ${m.stores.some(restocks) ? 'No store filled it' : 'None swept at a price that fit'}.`) : null,
    lines.length < all.length ? h('p', { class: 'sub' }, `Its agent asked every day until ${dated(until, 'long')}. The lowest price it heard was ${usd(Math.min(...all.filter((e) => e.type === 'offer').map((e) => e.price)))}. This is what was said on the first day.`) : null,
    lines.length ? h('ol', { class: 'lines' }, lines.map((e) => bubble(e, x, e.from === 'store' ? store(e.store) : `To ${store(e.store)}`))) : null);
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
  const lines = d.lines.map((l) => l.entry), m = view?.m ?? state.market, x = m.shoppers.find((o) => o.deal === d.id), swept = d.via === 'swept' ? m.sweeps?.find((y) => y.orders.includes(x?.id)) : null;
  const checked = h('p', { class: 'checked', role: 'status' });
  if (!following) history.replaceState(null, '', linkOf(d));
  show(h('h2', { id: 'deal-h' }, `${d.store_name} sold ${d.goods} for ${usd(d.paid)}`),
    h('p', { class: 'sub' }, `Buyer: ${d.buyer}, for ${d.who}, on ${d.day}. ${cut > 0 ? `${usd(cut)} under` : 'At'} the ${usd(d.list)} tag${extras ? `, plus ${extras}` : ''}. ${d.via === 'taken' && d.cost ? `${pc(d.cash / d.cost - 1)} over what the store paid.` : d.cash === d.best ? 'Exactly the store’s floor.' : `${usd(d.cash - d.best)} above the store’s floor.`}`),
    swept ? h('p', { class: 'sub' }, `Swept from the book at ${usd(swept.price)}${d.quantity > 1 ? ' each' : ''}: one price, whatever each order’s limit was.`) : null,
    d.arrives ? h('p', { class: 'sub' }, `${d.via === 'taken' ? 'This filled a standing order. The store' : 'The store had none to sell, so it'} ordered ${d.quantity > 1 ? 'them' : 'it'} in, and ${d.quantity > 1 ? 'they' : 'it'} came on ${dated(d.arrives, 'long')}.`) : null,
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
  heard = { byStore: grouped(info.feed, 'store'), byOrder: grouped(info.feed, 'job') };
  state = { market: info.market };
  average = await fetch('average.json').then((r) => (r.ok ? r.json() : null), () => null);
  if (average) overMany();
  // A season played with other stock has other order numbers: a caption’s button opens one of this season’s.
  for (const b of document.querySelectorAll('[data-order]')) b.addEventListener('click', () => openOrder(state.market.shoppers[b.dataset.order - 1].id));
  const link = (to, text) => h('a', { href: `../#${to}` }, text);
  $('played').replaceChildren(`Stores price with the SDK’s reference policy (`, link('inventory-melts', 'Section 2.3'), `), and buyers use `, h('code', {}, 'negotiate()'), ` (`, link('competition', 'Section 3.4'), `). Played ${new Date(`${info.played.on}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}. Messages use `, h('code', {}, 'frida-protocol/1'), ` over A2A; payments are USDC transfers on ${info.explorer ? info.label : `${info.label}, so they do not appear on BaseScan`}.${info.restocking ? ' Selling before ordering goes beyond the guide.' : ''}`);
  buildAgents(state.market);
  view = { m: state.market, t: 0, playing: false, at: performance.now() };
  draw();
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
  $('played').textContent = 'This season is being played now. Stores price with the SDK’s reference policy and buyers use its negotiate().';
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
setInterval(draw, 100);

/** The button to the guide: in view from the end of the title to the footer. A reader who came from the guide goes back to where they were in it. */
const back = $('back'), edges = new Map([['.hero', true], ['body > footer', false]].map(([at, seen]) => [document.querySelector(at), seen]));
back.hidden = false;
const ends = new IntersectionObserver((changes) => {
  for (const c of changes) edges.set(c.target, c.isIntersecting);
  back.classList.toggle('shown', ![...edges.values()].includes(true));
});
for (const el of edges.keys()) ends.observe(el);
back.addEventListener('click', (e) => {
  const before = window.navigation?.entries()[window.navigation.currentEntry.index - 1]?.url;
  if (before?.split(/[?#]/)[0] !== back.href || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  history.back();
});
addEventListener('resize', draw);
