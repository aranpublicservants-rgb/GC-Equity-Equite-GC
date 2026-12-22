/* Hidden facts: interactive bilingual charts built only from published federal figures.
 * One component is used in two places:
 *   <div data-gce-hf="themes"></div>          every fact, grouped under the theme sections of hidden-facts.html
 *   <section data-gce-hf="group" data-gce-hf-group="black"></section>   one selector and one chart on an equity group page
 * Data:     data/hidden-facts/catalogue.json (theme, group and file for each fact) and set-1.json to set-5.json (texts and figures)
 * Drawings: assets/hidden-facts/set-1.js to set-5.js
 * Downloads: data/hidden-facts/csv/ (one bilingual file for each fact)
 */
(() => {
  'use strict';
  const me = document.currentScript;
  if (!me || window.GCEHiddenFacts) return;
  const BASE = new URL('../../', me.src), VER = new URL(me.src).search, NS = 'http://www.w3.org/2000/svg';
  const url = p => new URL(p, BASE).href;
  const ver = p => url(p) + VER;
  let L = 0;
  const T = (a, b) => L ? b : a;
  const pick = v => v[L];
  const nf = (v, d = 0) => new Intl.NumberFormat(L ? 'fr-CA' : 'en-CA', { maximumFractionDigits: d, minimumFractionDigits: d }).format(v).replace('\u2212', '-');
  const pc = (v, d = 0) => nf(v, d) + T('%', '\u00a0%');
  const us = v => T('$' + nf(v), nf(v) + '\u00a0$');
  const el = (p, t, s, c) => { const e = document.createElement(t); if (s != null) e.textContent = s; if (c) e.className = c; p.append(e); return e; };
  const mk = (p, t, a, s) => { const e = document.createElementNS(NS, t); for (const q in a) e.setAttribute(q, a[q]); if (s != null) e.textContent = s; p.append(e); return e; };
  const line = (g, x1, y1, x2, y2, c = 'var(--line)', w = 1, x = {}) => mk(g, 'line', { x1, y1, x2, y2, stroke: c, 'stroke-width': w, ...x });
  const txt = (g, x, y, s, c = '', a = 'start', o = {}) => mk(g, 'text', { x, y, class: c, 'text-anchor': a, ...o }, s);
  const path = (g, p, c, w = 3, o = {}) => mk(g, 'path', { d: 'M' + p.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L'), fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linejoin': 'round', ...o });
  const GN = { all: ['All employees', 'Ensemble des employés'], black: ['Black', 'Noirs'], ind: ['Indigenous', 'Autochtones'], pwd: ['With disabilities', 'En situation de handicap'], vm: ['Racialized', 'Racisés'], women: ['Women', 'Femmes'] };
  const GF = { black: ['Black employees', 'les employés noirs'], ind: ['Indigenous employees', 'les employés autochtones'], pwd: ['employees with disabilities', 'les employés en situation de handicap'], vm: ['racialized employees', 'les employés racisés'], women: ['women', 'les femmes'], all: ['all employees', 'l’ensemble des employés'] };
  const RED = 'var(--red)', BL = 'var(--dot)', MU = 'var(--mute)', INK = 'var(--ink)';
  const lg = (g, x, y, c, s, hol) => { mk(g, 'rect', { x, y: y - 11, width: 13, height: 13, ...(hol ? { fill: 'none', stroke: c, 'stroke-width': 1.5 } : { fill: c }) }); return txt(g, x + 19, y, s); };
  const wrap = (g, x, y, w, s, c = '', lh = 18, o = {}) => { let l = '', n = 0; s.split(' ').forEach(q => { if ((l + ' ' + q).length * 7.1 > w && l) { txt(g, x, y + n * lh, l + ' ', c, 'start', o); n++; l = q; } else l = l ? l + ' ' + q : q; }); txt(g, x, y + n * lh, l, c, 'start', o); return y + (n + 1) * lh; };
  const fy = y => T(y.replace('-', ' to '), y.replace('-', ' à '));
  const man = (g, x, y, s, c, o = 1) => { mk(g, 'circle', { cx: x + s / 2, cy: y + s * .2, r: s * .15, fill: c, opacity: o }); mk(g, 'path', { d: `M${x + s * .22} ${y + s * .9}v${-s * .3}a${s * .28} ${s * .24} 0 0 1 ${s * .56} 0v${s * .3}z`, fill: c, opacity: o }); };

  // Long labels stay inside the drawing: a label that crosses an edge is moved back by the same distance.
  const fit = (svg, W) => {
    const bars = [...svg.querySelectorAll('rect,circle')].map(r => r.getBBox()).filter(r => r.x > 20 && r.width < W * .9);
    svg.querySelectorAll('text:not([transform])').forEach(t => {
      const b = t.getBBox(), d = b.x < 0 ? -b.x : b.x + b.width > W ? W - b.x - b.width : 0;
      if (d && Math.abs(d) < 60 && b.width <= W) t.setAttribute('x', +t.getAttribute('x') + d);
      else if (b.x < 4 && b.width > 60) { // a row label that would run into its bar is narrowed slightly
        const hit = bars.filter(r => r.x > b.x + 20 && r.x < b.x + b.width + 3 && Math.min(r.y + r.height, b.y + b.height) - Math.max(r.y, b.y) > 6), room = hit.length ? Math.min(...hit.map(r => r.x)) - b.x - 4 : 0;
        if (room > b.width * .7) { t.setAttribute('textLength', room); t.setAttribute('lengthAdjust', 'spacingAndGlyphs'); }
      }
    });
  };

  const factories = {}, sets = {}, cards = new Set();
  let catalogue = null;
  const js = n => new Promise((ok, no) => { if (factories[n]) return ok(); const s = document.createElement('script'); s.src = ver(`assets/hidden-facts/set-${n}.js`); s.onload = ok; s.onerror = no; document.head.append(s); });
  const json = p => fetch(ver(p)).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  const loadCatalogue = () => catalogue || (catalogue = json('data/hidden-facts/catalogue.json'));
  const loadSet = n => sets[n] || (sets[n] = Promise.all([json(`data/hidden-facts/set-${n}.json`), js(n)]).then(([data]) => {
    const live = {};
    const chart = k => live[k] && live[k].chart(), upd = (k, keep) => live[k] && live[k].update(keep);
    const rng = (p, id, lab, a, b, s, v, f) => { const l = el(p, 'label', lab(v)), i = el(p, 'input'); i.type = 'range'; i.min = a; i.max = b; i.step = s; i.value = v; i.id = `gce-hf-r${n}-${id}`; l.htmlFor = i.id; i.setAttribute('aria-valuetext', lab(v)); i.oninput = () => { f(+i.value); l.textContent = lab(+i.value); i.setAttribute('aria-valuetext', lab(+i.value)); upd(id, 1); }; };
    const set = factories[n]({ T, nf, pc, us, el, mk, line, txt, path, GN, GF, RED, BL, MU, INK, lg, wrap, fy, man, rng, chart, upd, drawing: k => live[k] && live[k].svg, D: data.figures });
    set.lang(L);
    return { ...set, texts: data.texts, live };
  }));

  const near = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { near.unobserve(e.target); e.target.gceShow && e.target.gceShow(); } }), { rootMargin: '700px 0px' }) : null;

  function card(host, item, set, fold) {
    const key = item.key, text = set.texts[key], C = set.charts[key], st = set.state;
    const box = el(host, fold ? 'details' : 'div', null, 'gce-hf-card'); box.id = item.id;
    const head = fold ? el(box, 'summary', null, 'gce-hf-head') : box, h = el(head, 'h3'), kick = el(head, 'p', null, 'gce-hf-kicker');
    const cols = el(box, 'div', null, 'gce-hf-cols'), a = el(cols, 'div', null, 'gce-hf-figure'), t = el(cols, 'div', null, 'gce-hf-text');
    const ct = el(a, 'div', null, 'gce-hf-controls'), ax = el(a, 'p', null, 'gce-hf-axis'), svg = mk(a, 'svg', { role: 'img' }); svg.style.height = '340px';
    const big = el(t, 'p', null, 'gce-hf-result'); big.setAttribute('aria-live', 'polite');
    const dl = el(t, 'dl'), a1 = el(dl, 'dt'), b1 = el(dl, 'dd'), a2 = el(dl, 'dt'), b2 = el(dl, 'dd');
    const d1 = el(t, 'details'), s1 = el(d1, 'summary'), ul = el(d1, 'ul'), d2 = el(t, 'details'), s2 = el(d2, 'summary'), sc = el(d2, 'div', null, 'gce-hf-scroll'), tb = el(sc, 'table');
    tb.dataset.noVisual = ''; sc.tabIndex = 0; sc.setAttribute('role', 'region');
    const down = el(el(t, 'p', null, 'gce-hf-download'), 'a'); down.href = url(item.csv); down.setAttribute('download', item.csv.split('/').pop());
    const o = { item, box, svg, shown: false,
      chart() { if (!o.shown) return; const W = svg.clientWidth || 340; svg.textContent = ''; svg.style.height = C.draw(svg, W) + 'px'; fit(svg, W); svg.setAttribute('role', svg.querySelector('[tabindex]') ? 'group' : 'img'); },
      update(keep) {
        if (!o.shown) return;
        if (!keep) { ct.textContent = ''; if (C.seg) { const g = el(ct, 'div', null, 'gce-hf-choices'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', T('Choose what the chart shows', 'Choisir ce que montre le graphique')); C.seg().forEach(([k, n]) => { const b = el(g, 'button', n); b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-pressed', String(st[key] === k)); b.onclick = () => { st[key] = k; o.update(); const q = [...ct.querySelectorAll('button')].find(z => z.dataset.k === String(k)); q && q.focus(); }; }); } C.extra && C.extra(ct); }
        ax.textContent = C.ax ? C.ax() : pick(C.y); big.textContent = (C.big && C.big()) || pick(text.b || ['', '']); svg.setAttribute('aria-label', pick(text.h) + '. ' + big.textContent); o.chart();
        tb.textContent = ''; const r = C.tab(); el(tb, 'caption', pick(text.h)); const hr = el(el(tb, 'thead'), 'tr'); r[0].forEach(x => { el(hr, 'th', x || T('Result', 'Résultat')).scope = 'col'; }); const bd = el(tb, 'tbody'); r.slice(1).forEach(q => { const w = el(bd, 'tr'); q.forEach((x, i) => { const c = el(w, i ? 'td' : 'th', x); if (!i) c.scope = 'row'; }); });
      },
      words() {
        kick.textContent = pick(text.g); h.textContent = pick(text.h); if (!o.shown) svg.setAttribute('aria-label', pick(text.h)); a1.textContent = T('What the picture shows', 'Ce que montre l’image'); b1.textContent = pick(text.w); a2.textContent = T('What to keep in mind', 'Ce qu’il faut garder en tête'); b2.textContent = pick(text.n);
        s1.textContent = T('Sources', 'Sources'); ul.textContent = ''; text.s.forEach(x => el(ul, 'li', pick(x))); s2.textContent = T('See the numbers', 'Voir les chiffres'); sc.setAttribute('aria-label', T('Table of figures', 'Tableau des chiffres'));
        down.textContent = T('Download the numbers (CSV)', 'Télécharger les chiffres (CSV)'); down.setAttribute('aria-label', down.textContent + ' : ' + pick(text.h));
      },
      show() { if (o.shown) return; o.shown = true; o.update(); },
      remove() { C.stop && C.stop(); cards.delete(o); if (set.live[key] === o) delete set.live[key]; box.remove(); } };
    set.live[key] = o; cards.add(o); o.words();
    if (fold) box.addEventListener('toggle', e => { if (e.target !== box || !box.open || o.shown) return; if (near) { box.gceShow = o.show; near.observe(box); } else o.show(); });
    return o;
  }

  const langOf = () => (document.documentElement.lang || '').toLowerCase().startsWith('fr') ? 1 : 0;
  const listeners = [];
  const relang = async () => { const n = langOf(); if (n === L) return; L = n; for (const k in sets) { try { (await sets[k]).lang(L); } catch { /* shown by the mount */ } } cards.forEach(c => { c.words(); c.update(); }); listeners.forEach(f => f()); };
  const failed = host => { const p = el(host, 'p', T('The charts could not load. The data files are in the downloads folder of this site.', 'Les graphiques n’ont pas pu se charger. Les fichiers de données se trouvent dans le dossier de téléchargement de ce site.')); p.setAttribute('role', 'alert'); };

  async function themes(host) {
    const cat = await loadCatalogue(), all = {};
    (await Promise.all([1, 2, 3, 4, 5].map(loadSet))).forEach((s, i) => { all[i + 1] = s; });
    host.classList.add('gce-hf');
    const bar = el(host, 'div', null, 'gce-hf-filter'), lab = el(bar, 'label'), sel = el(bar, 'select'), every = el(bar, 'button'), count = el(bar, 'p'); every.type = 'button'; sel.id = 'gce-hf-group'; lab.htmlFor = sel.id; count.setAttribute('role', 'status');
    const made = [];
    for (const th of cat.themes) { const s = document.getElementById(th.id); if (!s) continue; s.classList.add('gce-hf'); const none = el(s, 'p', null, 'gce-hf-none'); none.hidden = true; const items = cat.facts.filter(f => f.theme === th.key); made.push({ s, th, none, list: items.map((f, i) => { const c = card(s, f, all[f.set], true); if (!i) c.box.open = true; return c; }) }); }
    let g = new URLSearchParams(location.search).get('group'); if (!cat.groups.some(q => q.key === g)) g = 'any';
    const shut = () => made.some(m => m.list.some(c => !c.box.hidden && !c.box.open)), label = () => { every.textContent = shut() ? T('Open every chart', 'Ouvrir tous les graphiques') : T('Close every chart', 'Fermer tous les graphiques'); };
    every.onclick = () => { const on = shut(); made.forEach(m => m.list.forEach(c => { if (!c.box.hidden) c.box.open = on; })); label(); };
    const names = () => { lab.textContent = T('Employee group', 'Groupe d’employés'); sel.textContent = ''; [['any', T('All groups', 'Tous les groupes')], ...cat.groups.map(q => [q.key, pick(q.label)])].forEach(([k, n]) => { const o = el(sel, 'option', n); o.value = k; o.selected = k === g; }); };
    const filter = () => { let n = 0; made.forEach(m => { let k = 0; m.list.forEach(c => { const on = g === 'any' || c.item.groups.includes(g); c.box.hidden = !on; if (on) k++; }); n += k; m.none.hidden = k > 0; m.none.textContent = T('No facts for this group under this theme.', 'Aucun fait pour ce groupe sous ce thème.'); }); count.textContent = T(`${n} facts shown`, `${n} faits affichés`); made.forEach(m => { const on = m.list.filter(c => !c.box.hidden); if (on.length && !on.some(c => c.box.open)) on[0].box.open = true; }); label(); };
    made.forEach(m => m.s.addEventListener('toggle', label, true));
    sel.onchange = () => { g = sel.value; const u = new URL(location.href); if (g === 'any') u.searchParams.delete('group'); else u.searchParams.set('group', g); history.replaceState(history.state, '', u); filter(); };
    names(); filter(); listeners.push(() => { names(); filter(); });
    const jump = () => { const id = decodeURIComponent(location.hash.slice(1)), t = /^gce-trend-\d+$/.test(id) && document.getElementById(id); if (!t) return; if (t.hidden) { g = 'any'; names(); filter(); } t.open = true; t.scrollIntoView(); t.querySelector('summary').focus({ preventScroll: true }); };
    jump(); addEventListener('hashchange', jump);
  }

  async function group(host) {
    const key = host.dataset.gceHfGroup, cat = await loadCatalogue(), items = cat.facts.filter(f => f.groups.includes(key)), g = cat.groups.find(q => q.key === key);
    if (!items.length || !g) return;
    host.textContent = ''; host.classList.add('gce-hf');
    const h = el(host, 'h2'), intro = el(host, 'p', null, 'gce-hf-intro'), bar = el(host, 'div', null, 'gce-hf-filter'), lab = el(bar, 'label'), sel = el(bar, 'select'), next = el(bar, 'button'), stage = el(host, 'div'), more = el(el(host, 'p'), 'a');
    h.id = `gce-hf-${key}-title`; host.setAttribute('aria-labelledby', h.id); sel.id = `gce-hf-${key}-select`; lab.htmlFor = sel.id; next.type = 'button';
    const own = { black: ['black'], racialized: ['vm'], indigenous: ['ind'], women: ['women', 'Women'], disability: ['pwd'] }[key] || [];
    let now = items.find(f => f.id === g.first) || items[0], live = null;
    const names = () => { h.textContent = pick(g.heading); intro.textContent = T(`Each chart puts published federal sources side by side. There are ${items.length} to choose from.`, `Chaque graphique met en parallèle des sources fédérales publiées. Il y en a ${items.length} au choix.`); lab.textContent = T('Choose a fact', 'Choisir un fait'); next.textContent = T('Next fact', 'Fait suivant'); more.textContent = T('See the facts by theme', 'Voir les faits par thème'); const u = new URL(url('hidden-facts.html')); u.searchParams.set('group', key); if (L) u.searchParams.set('lang', 'fr'); more.href = u.href;
      sel.textContent = ''; cat.themes.forEach(th => { const q = items.filter(f => f.theme === th.key); if (!q.length) return; const og = el(sel, 'optgroup'); og.label = pick(th.label); q.forEach(f => { const o = el(og, 'option', pick(f.title)); o.value = f.id; o.selected = f === now; }); }); };
    const put = async () => { const want = now, set = await loadSet(want.set); if (want !== now) return; live && live.remove(); const C = set.charts[want.key], k = C.seg && C.seg().map(q => q[0]).find(q => own.includes(q)); if (k) set.state[want.key] = k; C.prefer && C.prefer(key); live = card(stage, want, set, false); live.show(); };
    sel.onchange = () => { now = items.find(f => f.id === sel.value); put(); };
    next.onclick = () => { const o = [...sel.options]; sel.selectedIndex = (sel.selectedIndex + 1) % o.length; sel.onchange(); };
    names(); await put(); listeners.push(names);
  }

  L = langOf();
  const boot = () => document.querySelectorAll('[data-gce-hf]:not([data-gce-hf-ready])').forEach(host => {
    host.dataset.gceHfReady = '1';
    const go = () => (host.dataset.gceHf === 'themes' ? themes : group)(host).catch(() => failed(host));
    if (host.dataset.gceHf === 'themes' || !near) go(); else { host.gceShow = go; near.observe(host); }
  });
  window.GCEHiddenFacts = { define(n, f) { factories[n] = f; }, boot };
  new MutationObserver(relang).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  let width = innerWidth; addEventListener('resize', () => { if (innerWidth === width) return; width = innerWidth; cards.forEach(c => c.chart()); });
  addEventListener('beforeprint', () => cards.forEach(c => { if (!c.box.hidden && c.box.tagName === 'DETAILS') c.box.open = true; c.show(); }));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
