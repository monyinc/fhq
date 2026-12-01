// The live demo on the Frida Protocol page: negotiate as a buyer and run a merchant, against the
// demo network's API (protocol.frida.chat/demo/api, which allows this origin). Plain HTML built
// with DOM APIs only (no innerHTML on data). Charts are SVG in the outline style of the figures.
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const SVGNS = 'http://www.w3.org/2000/svg';
  const FONT = "-apple-system, 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif";
  const INK = '#1D1D1F';
  const MUTE = '#86868B';
  const RIM = '#D2D2D7';
  const EDGE = '#A1A1A6';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // The network this page drives. A local copy can point at a local server: ?api=http://127.0.0.1:3000
  const guide = $('[data-api]');
  const override = new URLSearchParams(location.search).get('api');
  const API = override && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(override) ? override : guide ? guide.getAttribute('data-api') : 'https://protocol.frida.chat';

  function el(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'text') e.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : String(v));
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false || kid === '') continue;
      e.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    }
    return e;
  }
  function svg(tag, attrs, text) {
    const e = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, String(v));
    if (text != null) e.textContent = text;
    return e;
  }

  const usd = (c) => {
    if (c == null || Number.isNaN(c)) return '–';
    const v = c / 100;
    return '$' + (c % 100 ? v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : v.toLocaleString('en-US'));
  };
  const day = (iso) => {
    if (!iso) return '';
    const dateOnly = iso.length === 10;
    return new Date(dateOnly ? iso + 'T12:00:00Z' : iso).toLocaleDateString('en-US', dateOnly ? { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' } : { weekday: 'short', month: 'short', day: 'numeric' });
  };
  const clock = (iso) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const ago = (iso) => {
    const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
    if (s < 60) return s + ' s ago';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    return Math.round(s / 86400) + ' d ago';
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const total = (o) => o.totals.find((t) => t.type === 'total').amount;
  const replayUrl = (id) => API + '/demo/runs/' + encodeURIComponent(id);

  async function api(path, body) {
    let res;
    try {
      res = await fetch(API + path, {
        method: body === undefined ? 'GET' : 'POST',
        headers: body === undefined ? { accept: 'application/json' } : { 'content-type': 'application/json', accept: 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new Error('The demo network didn’t answer. Try again in a moment.');
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = data && data.error ? data.error.message : 'The demo network answered ' + res.status + '.';
      const details = data && data.error && Array.isArray(data.error.details) ? ' (' + data.error.details.map((d) => d.path + ': ' + d.message).join('; ') + ')' : '';
      throw new Error(msg + details);
    }
    return data;
  }

  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
    },
  };

  const REASONS = {
    aging: 'aging stock',
    high_cover: 'lots of cover',
    low_cover: 'low cover, so firm',
    season_end: 'season ending',
    perishable: 'perishable',
    space: 'clearing space',
    cash_conversion: 'cash now',
    packing_backlog: 'packing backlog',
    low_return_buyer: 'low-return buyer',
    perk_instead_of_cut: 'a perk, not a cut',
    sold_out: 'sold out',
    // public codes, for buyers without a witnessed passport
    promotional: 'promotional price',
    limited_stock: 'limited stock, so firm',
    time_sensitive: 'time-sensitive',
    fulfillment_adjusted: 'delivery adjusted',
    buyer_reward: 'reward for your record',
    perk_offered: 'a perk, not a cut',
  };
  const reasons = (codes) => codes.map((c) => REASONS[c] || c).join(', ');

  // The merchant side of the page, once it exists: lets the buyer side open a merchant's view.
  let merchantView = null;
  function showMerchant(slug, sku) {
    if (!merchantView) return;
    merchantView.select(slug, sku);
    const target = sku ? $('#book') : $('#try-merchant');
    if (target) target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  // ───────────────────────── the negotiation table ─────────────────────────

  /** One line for a message, from the buyer's point of view. */
  function line(entry) {
    const m = entry.message;
    switch (m.type) {
      case 'request': {
        const it = m.items[0];
        const bits = [it.query];
        if (it.attributes && it.attributes.size) bits.push('size ' + it.attributes.size);
        if (m.need_by) bits.push('by ' + day(m.need_by));
        return { text: '→ request: ' + bits.join(', '), note: 'no budget in it' + (m.buyer && m.buyer.passport ? '; passport attached' : '') };
      }
      case 'offer': {
        const l = m.lines[0];
        const notes = [];
        if (m.round === 0 && m.reasons.length) notes.push(reasons(m.reasons));
        else if (m.reasons.includes('perk_instead_of_cut') || m.reasons.includes('perk_offered')) notes.push(REASONS.perk_instead_of_cut);
        if (m.hold) notes.push('held until ' + clock(m.hold.until));
        if (m.fulfillment.price.amount > 0) notes.push(m.fulfillment.label.toLowerCase() + ' ' + usd(m.fulfillment.price.amount));
        const perks = m.perks.length ? ' + ' + m.perks.map((p) => p.label).join(', ') : '';
        const tag = m.agreed ? 'agreed' : m.final ? 'best and final' : m.round === 0 ? 'opening offer' : 'counter-offer';
        return { text: '← ' + tag + ': ' + usd(l.unit_price.amount) + perks, note: notes.join('; '), strong: m.agreed };
      }
      case 'counter':
        return { text: '→ counter: ' + usd(m.price.amount), note: entry.why };
      case 'hold':
        return { text: '→ hold for ' + m.minutes + ' minutes', note: entry.why };
      case 'withdraw':
        return { text: '→ withdraw', note: entry.why || m.reason };
      case 'accept':
        return { text: '→ accept ' + usd(total(m.in_reply_to)), note: 'settled in the sandbox', strong: true };
      case 'order':
        return { text: '← signed order: ' + usd(total(m)), note: m.settlement.reference ? 'reference ' + m.settlement.reference : '', strong: true };
      case 'decline':
        return m.code === 'withdrawn' ? { text: '← closed', note: '' } : { text: '← declined: ' + m.message, note: m.code };
      default:
        return { text: m.type, note: '' };
    }
  }

  /** The JSON that actually went over the wire for this entry. */
  function wire(run, entry, index) {
    if (entry.from === 'merchant' && entry.exchange) return entry.exchange.response;
    if (entry.from === 'buyer') {
      const reply = run.transcript.slice(index + 1).find((e) => e.url === entry.url && e.from === 'merchant' && e.exchange);
      if (reply) return reply.exchange.request;
    }
    return entry.message;
  }

  function Board(root) {
    const boardEl = $('[data-board]', root);
    const clockEl = $('[data-clock]', root);
    const resultsEl = $('[data-results]', root);
    let run = null;
    let cols = [];
    let tbody = null;
    let foot = null;
    let counts = new Map();

    function cell(entry, index) {
      const l = line(entry);
      const summary = el('summary', {}, l.strong ? el('b', {}, l.text) : l.text);
      const details = el('details', {}, summary, el('pre', {}, JSON.stringify(wire(run, entry, index), null, 2)));
      return [details, l.note ? el('small', {}, l.note) : null];
    }

    function add(entry, index) {
      const col = cols.indexOf(entry.url);
      if (col < 0) return;
      const row = counts.get(entry.url) || 0;
      counts.set(entry.url, row + 1);
      while (tbody.rows.length <= row) {
        const r = tbody.rows.length;
        const tr = el('tr', {}, el('th', { scope: 'row' }, r % 2 === 0 ? 'your agent' : 'merchant'));
        for (let i = 0; i < cols.length; i++) tr.append(el('td'));
        tbody.append(tr);
      }
      tbody.rows[row].cells[col + 1].append(...cell(entry, index).filter(Boolean));
    }

    function outcomes() {
      foot.textContent = '';
      const tr = el('tr', {}, el('th', { scope: 'row' }, 'outcome'));
      for (const slug of cols) {
        const o = run.outcomes.find((x) => x.slug === slug);
        const deal = run.deals.find((d) => d.slug === slug);
        let content;
        if (run.order_merchant === slug) content = el('b', {}, 'ordered at ' + usd(total(run.order)));
        else if (deal && run.best === slug && !run.order) content = el('b', {}, 'best deal: ' + usd(deal.total) + ' all-in');
        else if (deal) content = 'acceptable: ' + usd(deal.total) + ' all-in';
        else if (o) content = (o.status === 'declined' ? 'no offer: ' : 'walked away: ') + o.detail;
        else content = '';
        tr.append(el('td', {}, content));
      }
      foot.append(tr);
    }

    function receipt(order) {
      const l = order.lines[0];
      const rows = [
        ['Merchant', order.merchant.name],
        ['Item', l.title + (l.attributes && l.attributes.size ? ', size ' + l.attributes.size : '')],
        ['Total', usd(total(order)) + ' (list ' + usd(l.list_price.amount * l.quantity) + ')'],
        order.perks.length ? ['Included', order.perks.map((p) => p.label).join(', ')] : null,
        order.fulfillment.starts_at ? ['Starts', day(order.fulfillment.starts_at) + ', ' + clock(order.fulfillment.starts_at)] : ['Arrives by', day(order.fulfillment.arrives_by) + ' (' + order.fulfillment.label.toLowerCase() + ')'],
        ['Order', order.order_id],
        ['Settlement', 'sandbox, reference ' + order.settlement.reference + '. Nothing was charged.'],
        ['Signature', order.signature.slice(0, 32) + '…, verified by your agent against the merchant’s published key'],
      ].filter(Boolean);
      return [el('h4', {}, 'Signed order'), el('table', { border: '1' }, el('tbody', {}, rows.map(([k, v]) => el('tr', {}, el('th', { scope: 'row' }, k), el('td', {}, v)))))];
    }

    function results(onAccept) {
      resultsEl.textContent = '';
      if (!run.merchants.length) {
        resultsEl.append(el('p', {}, 'No merchant agent on the demo network sells that. Try outerwear, boots, ceramics, coffee or a dinner table.'));
        return;
      }
      const sent = el('details', {},
        el('summary', {}, 'What your agent sent to every merchant'),
        el('p', {}, 'Your limit (' + usd(run.input.limit_cents) + ')' + (run.input.target_cents ? ' and what you hoped to pay (' + usd(run.input.target_cents) + ')' : '') + ' never left your agent. Each merchant also got a different buyer id, so they can’t compare notes.'),
        el('pre', {}, JSON.stringify(run.request, null, 2)));
      if (!run.deals.length) {
        resultsEl.append(el('h4', {}, 'No deal within your limit'), el('p', {}, 'Every merchant held above ' + usd(run.input.limit_cents) + ' or had nothing that fits. Raise your limit, try another size, or ', el('a', { href: '#standing' }, 'leave a standing order'), ' and let merchants come to you.'), sent);
        return;
      }
      resultsEl.append(el('h4', {}, run.order ? 'Deals' : 'Deals your agent would take, best first'));
      const ol = el('ol');
      run.deals.forEach((d, i) => {
        const l = d.offer.lines[0];
        const size = l.attributes && l.attributes.size ? ', size ' + l.attributes.size : '';
        const button = run.order ? null : el('button', { type: 'button', onclick: (ev) => onAccept(d, ev.currentTarget) }, 'Accept ' + usd(d.total));
        ol.append(el('li', {},
          el('b', {}, d.merchant), ': ' + l.title + size + ', ', el('b', {}, usd(d.total)), ' all-in (list ' + usd(d.list_total) + '). ',
          run.order_merchant === d.slug ? el('b', {}, 'Ordered.') : button,
          el('br'), el('small', {}, d.reasons.join('; ') + (i === 0 && !run.order ? '. Your agent ranks this first.' : '.'))));
      });
      resultsEl.append(ol);
      if (run.order) resultsEl.append(...receipt(run.order));
      resultsEl.append(sent);
    }

    async function render(newRun, opts) {
      run = newRun;
      boardEl.textContent = '';
      resultsEl.textContent = '';
      counts = new Map();
      cols = run.merchants.map((m) => m.slug);
      if (!cols.length) {
        clockEl.textContent = 'The directory found no merchant agent that sells “' + run.request.items[0].query + '”.';
        results(opts.onAccept);
        return;
      }
      tbody = el('tbody');
      foot = el('tfoot');
      const head = el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, ''), run.merchants.map((m) => {
        const view = el('a', { href: '#try-merchant' }, m.name);
        view.addEventListener('click', (ev) => { ev.preventDefault(); showMerchant(m.slug); });
        return el('th', { scope: 'col' }, view, el('br'), el('small', {}, el('a', { href: m.url + '/.well-known/agent-card.json' }, 'agent card')));
      })));
      boardEl.append(el('table', { border: '1' }, head, tbody, foot));
      const animate = opts.animate && !reduce;
      for (let i = 0; i < run.transcript.length; i++) {
        add(run.transcript[i], i);
        clockEl.textContent = 't = ' + run.transcript[i].at + ' ms';
        if (animate) await sleep(Math.min(300, 2400 / run.transcript.length) + 80);
      }
      clockEl.textContent = '';
      clockEl.append(run.merchants.length + ' merchant agent' + (run.merchants.length === 1 ? '' : 's') + ', ' + run.transcript.length + ' messages over A2A, ' + run.ms + ' ms. Replay: ', el('a', { href: replayUrl(run.id) }, replayUrl(run.id)));
      outcomes();
      results(opts.onAccept);
    }

    async function accepted(result) {
      const before = run.transcript.length;
      run = result.run;
      for (let i = before; i < run.transcript.length; i++) {
        add(run.transcript[i], i);
        if (!reduce) await sleep(200);
      }
      outcomes();
    }

    return { render, accepted, results, get run() { return run; } };
  }

  // ───────────────────────── a plain transcript, shared by both chats ─────────────────────────
  // One paragraph per message: the speaker in bold, what happened on the wire in small type.

  function Transcript(log) {
    const keep = (node) => {
      const empty = $('[data-empty]', log);
      if (empty) empty.remove();
      log.append(node);
      node.scrollIntoView({ block: 'nearest' });
      return node;
    };
    const lines = (text) => String(text).split('\n').flatMap((t, i) => (i ? [el('br'), t] : [t]));
    return {
      clear() { log.textContent = ''; },
      note(text) { return keep(el('p', {}, el('small', {}, text))); },
      /** Returns the small-print line so the caller can fill it in later. */
      say(who, text, meta, wire) {
        const small = el('small', {}, meta || '');
        keep(el('p', {}, el('b', {}, who + ': '), lines(text), meta != null ? [el('br'), small] : null));
        if (wire) keep(wire);
        return small;
      },
      typing(who) { return keep(el('p', {}, el('i', {}, who + ' is typing…'))); },
      choices(options) {
        const row = el('p', {}, options.flatMap(([label, act], i) => [i ? ' ' : null, el('button', { type: 'button', onclick: () => { row.remove(); act(label); } }, label)]));
        return keep(row);
      },
      dropChoices() { $$('p > button[type="button"]', log).forEach((b) => b.parentElement.remove()); },
    };
  }
  const wireOf = (sent, reply) => (sent || reply ? el('details', {}, el('summary', {}, 'What went over the wire'), el('pre', {}, JSON.stringify({ sent, reply }, null, 2))) : null);

  // ───────────────────────── your agent, as a chat ─────────────────────────
  // You text Frida what you want. She reads it (the parse API), asks for a limit if you gave none,
  // negotiates with every store over A2A, and reports back. The step-by-step board sits below.

  function buyerChat(root) {
    const t = Transcript($('[data-buyer-log]', root));
    const say = $('[data-buyer-say]', root);
    const input = say.elements.namedItem('text');
    const controls = [input, ...$$('button', say)];
    const strategy = root.querySelector('select[name="strategy"]');
    const passport = root.querySelector('input[name="passport"]');
    const board = Board(document);
    const unit = (o) => o.lines[0].unit_price.amount;
    let pending = null; // what you asked for, waiting for a limit
    let last = null; // the last thing Frida shopped for, so "how about $24?" can raise its limit
    let run = null; // the last negotiation, while its deals are open
    let busy = false;
    const enable = (on) => controls.forEach((c) => { c.disabled = !on; });
    const frida = (text, meta) => t.say('Frida', text, meta);
    const decline = () => { run = null; frida('Fine. Nothing bought, and your limit never left this chat.'); };

    function narrate(r) {
      if (!r.merchants.length) {
        frida('No store on the demo network sells that. Try outerwear, boots, ceramics, coffee or a dinner table.');
        return;
      }
      const lines = r.merchants.map((m) => {
        const offers = r.transcript.filter((e) => e.url === m.slug && e.message.type === 'offer').map((e) => e.message);
        const o = r.outcomes.find((x) => x.slug === m.slug);
        const deal = r.deals.find((d) => d.slug === m.slug);
        if (!offers.length) return m.name + ': ' + (o ? o.detail : 'no offer') + '.';
        const first = offers[0];
        const last = offers[offers.length - 1];
        const perks = last.perks.length ? ' + ' + last.perks.map((x) => x.label).join(', ') : '';
        const path = unit(first) === unit(last) && !perks ? 'held at ' + usd(unit(first)) : 'came down from ' + usd(unit(first)) + ' to ' + usd(unit(last)) + perks;
        if (deal) return m.name + ': ' + path + '.';
        return m.name + ': ' + (o ? o.detail : path) + (o && o.status !== 'declined' ? ', so I walked.' : '.');
      });
      frida(lines.join('\n'), r.merchants.length + ' store' + (r.merchants.length === 1 ? '' : 's') + ', ' + r.transcript.length + ' messages over A2A, ' + r.ms + ' ms. None of them saw your limit.');
      if (!r.deals.length) {
        run = null;
        // The cheapest best-and-final over the limit: one click tries again at that price.
        const finals = r.merchants
          .map((m) => r.transcript.filter((e) => e.url === m.slug && e.message.type === 'offer').map((e) => e.message).pop())
          .filter(Boolean)
          .map(total)
          .filter((c) => c > r.input.limit_cents);
        frida('Nobody came in under ' + usd(r.input.limit_cents) + '. Raise your limit, or leave a standing order below and let the stores come to you.');
        if (finals.length) {
          const raise = Math.ceil(Math.min(...finals) / 100) * 100;
          t.choices([
            ['Raise my limit to ' + usd(raise), (label) => handle(label)],
            ['No thanks', (label) => { t.say('You', label); decline(); }],
          ]);
        }
        return;
      }
      const best = r.deals[0];
      frida('Best deal: ' + best.merchant + ', ' + usd(best.total) + ' all-in (list ' + usd(best.list_total) + '). Want it?', best.reasons.slice(0, 3).join('; ') + '.');
      t.choices([
        ...r.deals.slice(0, 2).map((d) => ['Take ' + d.merchant + ' at ' + usd(d.total), (label) => { t.say('You', label); accept(d); }]),
        ['No thanks', (label) => { t.say('You', label); decline(); }],
      ]);
    }

    async function negotiate(p) {
      last = p;
      const known = (p.understood || []).filter((u) => !/^your limit/.test(u));
      known.push('your limit: ' + usd(p.limit_cents) + ' (private: never sent to stores)');
      frida('Got it.\n' + known.map((u) => '· ' + u).join('\n') + '\nAsking every store that sells it.');
      const dots = t.typing('Frida');
      try {
        const r = await api('/demo/api/negotiate', {
          text: (p.text || '').slice(0, 500) || undefined,
          query: p.query,
          size: p.size || undefined,
          need_by: p.need_by || undefined,
          target_cents: p.target_cents && p.target_cents <= p.limit_cents ? p.target_cents : undefined,
          limit_cents: p.limit_cents,
          strategy: strategy.value,
          passport: passport.checked,
          scenario: store.get('frida.scenario', {}),
        });
        dots.remove();
        run = r;
        await board.render(r, { animate: false, onAccept: (deal) => { if (!busy) { t.dropChoices(); t.say('You', 'Take ' + deal.merchant + ' at ' + usd(deal.total)); accept(deal); } } });
        document.dispatchEvent(new Event('frida:traded'));
        narrate(r);
      } catch (err) {
        dots.remove();
        frida(err.message);
      }
    }

    async function accept(deal) {
      if (!run || run.order) return;
      busy = true;
      enable(false);
      t.dropChoices();
      const dots = t.typing('Frida');
      try {
        const result = await api('/demo/api/runs/' + encodeURIComponent(run.id) + '/accept', { merchant: deal.slug });
        dots.remove();
        run = result.run;
        await board.accepted(result);
        board.results(() => {});
        const o = result.order;
        const perks = o.perks.length ? ', with ' + o.perks.map((x) => x.label).join(', ') : '';
        frida('Done. ' + o.merchant.name + ' signed the order: ' + usd(total(o)) + perks + '. Order ' + o.order_id + ', settled in the sandbox, so nothing was charged.', 'Signed order, checked against ' + o.merchant.name + '’s published key. I withdrew from the other stores.');
        document.dispatchEvent(new Event('frida:traded'));
      } catch (err) {
        dots.remove();
        frida(err.message);
      } finally {
        busy = false;
        enable(true);
      }
    }

    async function handle(text) {
      text = text.trim().slice(0, 500);
      if (busy || !text) return;
      t.dropChoices();
      t.say('You', text);
      input.value = '';
      if (run && !run.order && /^(y(es|ep|eah)?|sure|deal|ok(ay)?|take it|do it|lock it( in)?)\b/i.test(text)) return accept(run.deals[0]);
      if (run && !run.order && /^(no|nope|nah|pass)\b/i.test(text)) return decline();
      busy = true;
      enable(false);
      const dots = t.typing('Frida');
      try {
        let p;
        // A price on its own ("$24", "how about $24?", "raise my limit to $24") answers the
        // question Frida asked, or raises the limit on the last thing she shopped for.
        const amount = /\$?\s*(\d{1,6}(?:\.\d{1,2})?)/.exec(text);
        const rest = amount ? text.replace(/[\s$.,?!\d]|\b(dollars?|bucks|max(imum)?|tops|at most|up to|limit|how about|what about|raise|make it|try|then|my|to|ok(ay)?)\b/gi, '').length : Infinity;
        const base = pending && rest < 12 ? pending : last && rest === 0 ? last : null;
        if (base) {
          p = { ...base, limit_cents: Math.round(Number(amount[1]) * 100) };
          pending = null;
        } else {
          p = await api('/demo/api/parse', { text });
          p.text = text;
          pending = null;
        }
        dots.remove();
        if (!p.query) frida('What are you looking for? Something like “waterproof chelsea boots in size 11, under $190”.');
        else if (!p.limit_cents) { pending = p; frida('What’s the most you’d pay? I won’t tell the stores.'); }
        else await negotiate(p);
      } catch (err) {
        dots.remove();
        frida(err.message);
      } finally {
        busy = false;
        enable(true);
      }
    }

    say.addEventListener('submit', (ev) => { ev.preventDefault(); handle(input.value); });
    $$('[data-say]', say).forEach((b) => b.addEventListener('click', () => handle(b.getAttribute('data-say'))));
  }

  // Standing orders: kept by id in this browser.
  async function standing(form) {
    const list = $('[data-so-list]');
    const error = $('[data-so-error]', form);
    const select = form.elements.namedItem('product');
    const limit = form.elements.namedItem('limit');
    const days = form.elements.namedItem('days');
    let products = [];
    try { products = await api('/demo/api/products'); } catch (err) { error.textContent = err.message; return; }
    const groups = new Map();
    for (const p of products) {
      if (!groups.has(p.merchant)) groups.set(p.merchant, el('optgroup', { label: p.merchant }));
      const size = p.attributes.size ? ', ' + p.attributes.size : '';
      groups.get(p.merchant).append(el('option', { value: p.slug + '|' + p.sku, 'data-list': p.list }, p.title + size + ' (list ' + usd(p.list) + ')'));
    }
    groups.forEach((g) => select.append(g));
    select.value = 'harbor-and-pine|HP-COAT-NVY-M';
    select.addEventListener('change', () => {
      const opt = select.selectedOptions[0];
      if (opt) limit.value = String(Math.round((Number(opt.getAttribute('data-list')) * 0.8) / 100));
    });

    async function refresh() {
      const ids = store.get('frida.standing', []);
      list.textContent = '';
      if (!ids.length) return;
      let orders = [];
      try { orders = await api('/demo/api/standing?ids=' + encodeURIComponent(ids.join(','))); } catch { return; }
      for (const o of orders) {
        const status = o.status === 'filled' ? el('b', {}, 'filled at ' + usd(o.fill.price_cents) + ' (' + usd(o.limit_cents - o.fill.price_cents) + ' under your limit)') : o.status === 'expired' ? 'expired' : 'open';
        const book = el('a', { href: '#book' }, 'See the merchant’s book');
        book.addEventListener('click', (ev) => { ev.preventDefault(); showMerchant(o.slug, o.sku); });
        list.append(el('li', {}, o.title + ' from ' + o.merchant + ', limit ' + usd(o.limit_cents) + ': ', status, '. ', book));
      }
    }

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      error.textContent = '';
      const [slug, sku] = (select.value || '').split('|');
      const cents = Math.round(Number(limit.value) * 100);
      if (!slug || !(cents > 0)) { error.textContent = 'Pick a product and a limit.'; return; }
      try {
        const o = await api('/demo/api/standing', { slug, sku, limit_cents: cents, days: Number(days.value) });
        store.set('frida.standing', [o.id, ...store.get('frida.standing', [])].slice(0, 20));
        await refresh();
        document.dispatchEvent(new Event('frida:traded'));
      } catch (err) {
        error.textContent = err.message;
      }
    });
    document.addEventListener('frida:swept', refresh);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
    refresh();
  }

  // ───────────────────────── haggle in your own words ─────────────────────────
  // A chat with one store's merchant agent. The browser holds the last signed offer and sends it
  // back with each message, as any buyer agent would: the server keeps nothing in between.

  function haggleScreen(root) {
    const form = $('[data-haggle-start]', root);
    const say = $('[data-haggle-say]', root);
    const t = Transcript($('[data-haggle-log]', root));
    const error = $('[data-haggle-error]', form);
    const state = $('[data-haggle-state]', say);
    const select = form.elements.namedItem('product');
    const input = say.elements.namedItem('text');
    const start = form.querySelector('button[type="submit"]');
    const controls = [input, ...$$('button', say)];
    const products = new Map();
    let slug = null;
    let name = null;
    let offer = null;
    let busy = false;
    const enable = (on) => controls.forEach((c) => { c.disabled = !on; });

    (async () => {
      try {
        const list = await api('/demo/api/products');
        const groups = new Map();
        for (const p of list) {
          const key = p.slug + '|' + p.sku;
          products.set(key, p);
          if (!groups.has(p.merchant)) groups.set(p.merchant, el('optgroup', { label: p.merchant }));
          const size = p.attributes.size ? ', ' + p.attributes.size : '';
          groups.get(p.merchant).append(el('option', { value: key }, p.title + size + ' (list ' + usd(p.list) + ')'));
        }
        groups.forEach((g) => select.append(g));
        select.value = 'harbor-and-pine|HP-SHELL-NVY-M';
      } catch (err) {
        error.textContent = err.message;
      }
    })();

    const moveText = (m) =>
      m.action === 'counter' ? 'a counter-offer at ' + usd(m.price) + (m.nudge ? ', since you asked for a better price' : '')
      : m.action === 'accept' ? 'a yes to the offer'
      : m.action === 'walk' ? 'walking away'
      : 'nothing: no move was sent';
    const offerText = (o) => usd(o.lines[0].unit_price.amount) + (o.perks.length ? ' + ' + o.perks.map((p) => p.label).join(', ') : '') + ', round ' + o.round + ' of ' + o.max_rounds + (o.final ? ', final' : '') + (o.hold ? ', held until ' + clock(o.hold.until) : '');
    const signedText = (msg) =>
      !msg ? ''
      : msg.type === 'offer' ? 'Signed offer: ' + offerText(msg) + '. '
      : msg.type === 'order' ? 'Signed order ' + msg.order_id + ': ' + usd(total(msg)) + ', settled in the sandbox. '
      : msg.code === 'withdrawn' ? 'Closed. '
      : 'Declined: ' + msg.code + '. ';
    const theirs = (m) => t.say(m.name, m.text, signedText(m.message) + 'Worded by ' + (m.written_by === 'model' ? 'the language model' : 'a template') + '.', wireOf(m.sent, m.message));

    function settle(turn) {
      offer = turn.offer;
      if (turn.done || !offer) {
        enable(false);
        state.textContent = '';
        t.note('This negotiation is over. Ask for a price again to start another.');
      } else {
        enable(true);
        state.textContent = 'Your move. This offer expires at ' + clock(offer.expires_at) + '.';
      }
    }

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (busy) return;
      const key = select.value || '';
      const [s, sku] = key.split('|');
      const p = products.get(key);
      if (!s || !p) return;
      busy = true;
      start.disabled = true;
      enable(false);
      error.textContent = '';
      state.textContent = '';
      t.clear();
      const size = p.attributes.size ? ' in ' + p.attributes.size : '';
      t.note(p.merchant + ', ' + p.title + size + ', list ' + usd(p.list) + '.');
      t.say('You', 'Hi! What’s your best price on the ' + p.title + size + '?', 'Sent as a request, with no budget in it.');
      const dots = t.typing(p.merchant);
      try {
        const turn = await api('/demo/api/haggle/start', { slug: s, sku, passport: form.elements.namedItem('passport').checked, scenario: store.get('frida.scenario', {}) });
        slug = s;
        name = p.merchant;
        dots.remove();
        theirs(turn.merchant);
        settle(turn);
      } catch (err) {
        dots.remove();
        t.note(err.message);
      } finally {
        busy = false;
        start.disabled = false;
        start.textContent = 'Start over';
      }
    });

    async function message(text) {
      text = text.trim().slice(0, 300);
      if (busy || !offer || !text) return;
      busy = true;
      enable(false);
      input.value = '';
      state.textContent = '';
      const meta = t.say('You', text, 'Sending…');
      const dots = t.typing(name);
      try {
        const turn = await api('/demo/api/haggle/say', { slug, text, offer, scenario: store.get('frida.scenario', {}) });
        meta.textContent = 'Sent as ' + moveText(turn.you.move) + '. Read by ' + (turn.you.read_by === 'model' ? 'the language model' : 'rules') + '.';
        dots.remove();
        theirs(turn.merchant);
        settle(turn);
      } catch (err) {
        dots.remove();
        meta.textContent = 'Not sent: ' + err.message;
        enable(true);
      } finally {
        busy = false;
      }
    }
    say.addEventListener('submit', (ev) => { ev.preventDefault(); message(input.value); });
    $$('[data-say]', say).forEach((b) => b.addEventListener('click', () => message(b.getAttribute('data-say'))));
  }

  // ───────────────────────── charts (outline style, like the figures) ─────────────────────────

  /** Price by round: any buyer (black) and a low-return buyer (grey, dashed), with the floor. */
  function curveChart(curve, low, floor) {
    const w = 150;
    const h = 46;
    const values = [...curve, ...low, floor].filter((v) => v != null);
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    const y = (v) => 4 + (1 - (v - lo) / Math.max(1, hi - lo)) * (h - 8);
    const x = (i, n) => 4 + (i / Math.max(1, n - 1)) * (w - 8);
    const s = svg('svg', { width: w, height: h, viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': 'Price by round from ' + usd(curve[0]) + ' to ' + usd(curve[curve.length - 1]) + '; floor ' + usd(floor) });
    s.append(svg('title', {}, curve.map(usd).join(' → ') + (low.length ? ' (low-return buyer: ' + low.map(usd).join(' → ') + ')' : '')));
    s.append(svg('line', { x1: 2, x2: w - 2, y1: y(floor), y2: y(floor), stroke: RIM, 'stroke-width': 1 }));
    const poly = (arr, color, dash) => {
      const p = svg('polyline', { points: arr.map((v, i) => x(i, arr.length) + ',' + y(v).toFixed(1)).join(' '), fill: 'none', stroke: color, 'stroke-width': 1.5 });
      if (dash) p.setAttribute('stroke-dasharray', '3 2.5');
      s.append(p);
      arr.forEach((v, i) => s.append(svg('rect', { x: x(i, arr.length) - 2, y: y(v) - 2, width: 4, height: 4, fill: 'none', stroke: color, 'stroke-width': 1 })));
    };
    if (low.length) poly(low, EDGE, true);
    if (curve.length) poly(curve, INK, false);
    return s;
  }

  /** Standing orders by $5 band, outlined bars; bands at or above the sweep price drawn in ink. */
  function bookChart(b, sweepCents) {
    const rowH = 26;
    const left = 64;
    const barMax = 260;
    const w = left + barMax + 150;
    const h = 20 + b.bands.length * rowH + 30;
    const max = Math.max(...b.bands.map((x) => x.count), 1);
    const s = svg('svg', { width: w, height: h, viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': 'Standing orders by limit band', 'font-family': FONT });
    let sweepY = null;
    b.bands.forEach((band, i) => {
      const top = 14 + i * rowH;
      const fills = band.price >= sweepCents;
      const len = (band.count / max) * barMax;
      s.append(svg('text', { x: left - 10, y: top + 15, 'text-anchor': 'end', 'font-size': 12, fill: MUTE }, usd(band.price)));
      s.append(svg('rect', { x: left, y: top + 4, width: Math.max(1, len), height: 14, rx: 2, fill: 'none', stroke: fills ? INK : EDGE, 'stroke-width': fills ? 1.6 : 1 }));
      s.append(svg('text', { x: left + len + 8, y: top + 15, 'font-size': 12, fill: MUTE }, String(band.count)));
      if (fills) sweepY = top + rowH - 1;
    });
    s.append(svg('line', { x1: left, x2: left, y1: 10, y2: 14 + b.bands.length * rowH, stroke: RIM }));
    if (sweepY != null && sweepCents >= (b.floor || 0)) {
      s.append(svg('line', { x1: left - 4, x2: left + barMax + 30, y1: sweepY, y2: sweepY, stroke: INK, 'stroke-width': 1.6 }));
      s.append(svg('text', { x: left + barMax + 36, y: sweepY + 4, 'font-size': 12, fill: INK, 'font-weight': 600 }, 'sweep at ' + usd(sweepCents)));
    }
    s.append(svg('text', { x: left, y: h - 8, 'font-size': 12, fill: MUTE }, 'standing orders per $5 band of buyer limits; floor ' + usd(b.floor)));
    return s;
  }

  // ───────────────────────── merchant ─────────────────────────

  function merchantScreen(root) {
    let slug = root.getAttribute('data-merchant');
    const pick = $('[data-pick]', root);
    const profile = $('[data-profile]', root);
    const knobs = $('[data-knobs]', root);
    const inventory = $('[data-inventory]', root);
    const bookEl = $('[data-book]', root);
    const feed = $('[data-feed]', root);
    let selected = null;
    let data = null;

    const scenario = store.get('frida.scenario', {});
    const settings = () => scenario[slug] || {};
    const query = () => {
      const s = settings();
      const q = new URLSearchParams();
      if (s.cashConversion) q.set('cash', '1');
      if (s.warehouseCongested) q.set('space', '1');
      if (s.packingBacklog) q.set('backlog', '1');
      if (s.marginFloor) q.set('margin', String(s.marginFloor));
      const pricing = Object.entries(s.pricing || {}).map(([sku, p]) => sku + ':' + p).join(',');
      if (pricing) q.set('pricing', pricing);
      return q.toString();
    };
    // A pricing strategy per item (balanced unless chosen); stays in this browser like the rest.
    const STRATEGIES = [['balanced', 'Balanced'], ['protect_margin', 'Protect margin'], ['clear', 'Clear old stock'], ['cash', 'Raise cash'], ['full_price', 'Full price']];
    const setStrategy = (sku, value) => {
      const pricing = Object.assign({}, settings().pricing);
      if (value === 'balanced') delete pricing[sku];
      else pricing[sku] = value;
      scenario[slug] = Object.assign({}, settings(), { pricing });
      store.set('frida.scenario', scenario);
      load();
    };
    const marginOut = knobs.elements.namedItem('marginOut');
    const margin = knobs.elements.namedItem('marginFloor');
    const boxes = ['cashConversion', 'warehouseCongested', 'packingBacklog'].map((name) => knobs.elements.namedItem(name));
    const syncKnobs = () => boxes.forEach((box) => { box.checked = !!settings()[box.name]; });
    boxes.forEach((box) => box.addEventListener('change', () => { scenario[slug] = Object.assign({}, settings(), { [box.name]: box.checked }); store.set('frida.scenario', scenario); load(); }));
    margin.addEventListener('input', () => { marginOut.value = Math.round(Number(margin.value) * 100) + '%'; });
    margin.addEventListener('change', () => { scenario[slug] = Object.assign({}, settings(), { marginFloor: Number(margin.value) }); store.set('frida.scenario', scenario); load(); });

    function renderProfile() {
      const m = data.merchant;
      const r = m.record;
      profile.textContent = '';
      profile.append(
        el('p', {}, m.tagline + ' Agent card: ', el('a', { href: m.url + '/.well-known/agent-card.json' }, el('code', {}, m.url.replace(/^https?:\/\/[^/]+/, '') + '/.well-known/agent-card.json'))),
        el('p', {}, 'Goals, in the merchant’s words:'),
        el('blockquote', {}, el('p', {}, m.goals)),
        el('p', {}, 'Witnessed record: ' + (r.on_time_rate * 100).toFixed(1) + '% on time, ' + (r.fit_accuracy * 100).toFixed(0) + '% fit as described, ' + (r.return_rate * 100).toFixed(0) + '% returned, over ' + r.orders.toLocaleString('en-US') + ' orders.'));
    }

    function renderInventory() {
      const head = el('tr', {}, ['Item', 'Strategy', 'On hand', 'Sold a day', 'Days of cover', 'Age or time left', 'Cost', 'Floor', 'Opens at', 'Price by round', 'Why', 'Book'].map((t) => el('th', { scope: 'col' }, t)));
      const rows = data.skus.map((s) => {
        const attrs = Object.entries(s.attributes).filter(([k]) => k !== 'starts').map(([k, v]) => k + ' ' + v).join(', ');
        const life = s.hours_left != null ? (s.hours_left < 48 ? Math.max(0, s.hours_left).toFixed(1) + ' h left' : Math.round(s.hours_left / 24) + ' days left') : s.age_days + ' days old';
        const choose = el('a', { href: '#book' }, s.title);
        choose.addEventListener('click', (ev) => { ev.preventDefault(); selected = s.sku; renderInventory(); loadBook(); bookEl.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); });
        const strategy = el('select', { 'aria-label': 'Pricing strategy for ' + s.title + (attrs ? ', ' + attrs : ''), onchange: (ev) => setStrategy(s.sku, ev.currentTarget.value) },
          STRATEGIES.map(([value, label]) => el('option', { value, selected: value === (s.pricing || 'balanced') }, label)));
        return el('tr', {},
          el('td', {}, s.sku === selected ? el('b', {}, choose) : choose, attrs ? [el('br'), el('small', {}, attrs)] : null),
          el('td', {}, strategy),
          el('td', {}, String(s.on_hand)),
          el('td', {}, s.velocity == null ? '–' : String(s.velocity)),
          el('td', {}, s.days_of_cover == null ? '–' : String(Math.round(s.days_of_cover))),
          el('td', {}, life),
          el('td', {}, usd(s.cost)),
          el('td', {}, usd(s.floor)),
          el('td', {}, s.open == null ? '–' : [el('b', {}, usd(s.open)), s.open < s.list ? [' ', el('s', {}, usd(s.list))] : null]),
          el('td', {}, s.curve.length ? curveChart(s.curve, s.curve_low_return, s.floor) : '–'),
          el('td', {}, reasons(s.reasons) || '–'),
          el('td', {}, s.book.orders ? String(s.book.orders) : '–'));
      });
      inventory.textContent = '';
      inventory.append(
        el('table', { border: '1' }, el('thead', {}, head), el('tbody', {}, rows)),
        el('p', {}, el('small', {}, 'Strategy is how the agent prices each item: Balanced reads the signals above; Protect margin negotiates only older or overstocked stock; Clear old stock opens older stock lower and gives ground faster; Raise cash gives more room to sell sooner; Full price never discounts. Cost and floor never leave the agent. “Price by round” is where its price would be in each of four rounds: black for any buyer, grey dashed for a buyer whose witnessed passport shows few returns. Click an item to see its book.')));
    }

    function renderFeed() {
      feed.textContent = '';
      if (!data.recent.length) {
        feed.append(el('p', {}, 'No requests yet. ', el('a', { href: '#try-buyer' }, 'Negotiate as a buyer'), ' and come back: your request shows up here, without your budget.'));
        return;
      }
      feed.append(el('ul', {}, data.recent.map((r) => {
        const it = r.item;
        const what = [it.query, it.attributes && it.attributes.size ? 'size ' + it.attributes.size : null, r.need_by ? 'by ' + day(r.need_by) : null].filter(Boolean).join(', ');
        const path = r.opening == null ? 'no offer' : usd(r.opening) + (r.last !== r.opening ? ' to ' + usd(r.last) : '') + (r.perks.length ? ' + ' + r.perks.join(', ') : '');
        return el('li', {}, el('b', {}, what), ': ' + path + '. ', el('i', {}, r.status.replace('_', ' ')), '. ', el('small', {}, (r.passport ? 'Passport shown' : 'No passport') + ', from ' + (r.via === 'mcp' ? 'an assistant' : r.via) + ', ' + ago(r.at) + '. ', el('a', { href: replayUrl(r.run_id) }, 'Replay')));
      })));
    }

    async function loadBook() {
      if (!selected) return;
      bookEl.textContent = '';
      bookEl.append(el('p', {}, 'Loading…'));
      let b;
      try { b = await api('/demo/api/merchants/' + encodeURIComponent(slug) + '/book/' + encodeURIComponent(selected) + '?' + query()); } catch (err) { bookEl.textContent = err.message; return; }
      bookEl.textContent = '';
      const size = b.attributes.size ? ', size ' + b.attributes.size : '';
      bookEl.append(el('p', {}, el('b', {}, b.title + size)));
      if (!b.total) {
        bookEl.append(el('p', {}, 'No standing orders for this one yet. ', el('a', { href: '#standing' }, 'Leave one as a buyer'), ' and it appears here as a band.'));
        return;
      }
      bookEl.append(el('p', {}, b.total + ' signed AP2 limit orders, shown in $5 bands: you never see who placed them or their exact limits. List ' + usd(b.list) + ', ' + b.on_hand + ' on hand, floor ' + usd(b.floor) + '.'));
      const price = el('input', { type: 'number', name: 'price', min: String(Math.ceil((b.floor || 0) / 100)), step: '1', value: String((b.suggestion ? b.suggestion.price : b.bands[0].price) / 100) });
      const chartHolder = el('div', { class: 'scroll' });
      const summary = el('p');
      const result = el('p');
      const paint = () => {
        const p = Math.round(Number(price.value) * 100);
        chartHolder.textContent = '';
        chartHolder.append(bookChart(b, p));
        const units = Math.min(b.bands.filter((x) => x.price >= p).reduce((a, x) => a + x.count, 0), b.on_hand);
        summary.textContent = p < (b.floor || 0)
          ? usd(p) + ' is below your floor of ' + usd(b.floor) + ': the agent won’t sell there.'
          : 'Sweeping at ' + usd(p) + ' fills ' + units + ' order' + (units === 1 ? '' : 's') + ' for ' + usd(units * p) + '. Each buyer pays ' + usd(p) + ', not their limit. Your public price stays ' + usd(b.list) + '.' + (b.suggestion && b.suggestion.price === p ? ' This is the price that clears the most revenue.' : '');
      };
      price.addEventListener('input', paint);
      const button = el('button', { type: 'submit' }, 'Sweep the book');
      const sweepForm = el('form', {}, el('p', {}, el('label', {}, 'Clearing price $', price), ' ', button));
      sweepForm.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        button.disabled = true;
        result.textContent = '';
        try {
          const r = await api('/demo/api/merchants/' + encodeURIComponent(slug) + '/sweep', { sku: b.sku, price_cents: Math.round(Number(price.value) * 100), settings: settings() });
          result.append(el('b', {}, 'Cleared ' + r.units + ' at ' + usd(r.price) + ': ' + usd(r.revenue) + ' of inventory, privately.'), ' ' + (r.your_buyers ? r.your_buyers + ' came from visitors’ standing orders, which now show as filled. ' : '') + 'Public price still ' + usd(r.public_price) + '. (Demo stock resets.)');
          document.dispatchEvent(new Event('frida:swept'));
          load(false);
        } catch (err) {
          result.textContent = err.message;
        } finally {
          button.disabled = false;
        }
      });
      bookEl.append(chartHolder, sweepForm, summary, result);
      paint();
    }

    async function load(withBook = true) {
      try {
        data = await api('/demo/api/merchants/' + encodeURIComponent(slug) + '?' + query());
      } catch (err) {
        profile.textContent = '';
        inventory.textContent = err.message;
        return;
      }
      margin.value = String(data.settings.marginFloor);
      marginOut.value = Math.round(data.settings.marginFloor * 100) + '%';
      if (!selected || !data.skus.some((s) => s.sku === selected)) selected = (data.skus.find((s) => s.book.orders) || data.skus.find((s) => s.open != null) || {}).sku || null;
      renderProfile();
      renderInventory();
      renderFeed();
      if (withBook) loadBook();
    }

    function select(next, sku) {
      if (next !== slug) { slug = next; selected = null; pick.value = slug; syncKnobs(); }
      if (sku) selected = sku;
      load();
    }

    (async () => {
      try {
        const merchants = await api('/demo/api/merchants');
        pick.textContent = '';
        for (const m of merchants) pick.append(el('option', { value: m.slug }, m.name + ': ' + m.category));
        pick.value = slug;
      } catch { /* keep the one option */ }
    })();
    pick.addEventListener('change', () => select(pick.value));
    document.addEventListener('frida:traded', () => load(false));
    syncKnobs();
    load();
    return { select };
  }

  document.addEventListener('DOMContentLoaded', () => {
    const merchant = $('[data-merchant]');
    if (merchant) merchantView = merchantScreen(merchant);
    const buyer = $('[data-buyer-chat]');
    if (buyer) buyerChat(buyer);
    const so = $('[data-standing]');
    if (so) standing(so);
    const haggle = $('[data-haggle]');
    if (haggle) haggleScreen(haggle);
  });
})();
