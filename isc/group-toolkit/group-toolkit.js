/* Barrier identification and comparison tools for ISC employee group pages
   (Black, racialized, Indigenous, disability). Load with:
     <script src="../group-toolkit/group-toolkit.js" data-group="indigenous" defer></script>
   Optional data-prefix (default "gt") sets the prefix of the output, control and request ids.
   "See the evidence" links point to the section that holds each output, whatever its id.
   Data: ../data/isc-<group>-toolkit.json, built by scripts/build-isc-group-toolkits.py
   from published files already on this site. Gaps are calculated here from the
   published rounded percentages. Unavailable values stay unavailable.
   The tools re-render when the page language changes. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const group = script.dataset.group;
  const P = script.dataset.prefix || 'gt';
  const READING_LINE = 5;
  const $ = id => document.getElementById(id);
  const isFr = () => document.documentElement.lang.toLowerCase().startsWith('fr');
  let fr = isFr(), lang = fr ? 'fr' : 'en';
  const t = (en, francais) => fr ? francais : en;
  let nf = new Intl.NumberFormat(fr ? 'fr-CA' : 'en-CA', {maximumFractionDigits: 1});
  const na = () => t('Not published', 'Non publié');
  const isPct = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100;
  const pct = v => isPct(v) ? nf.format(v) + (fr ? ' %' : '%') : na();
  const int = v => Number.isInteger(v) && v >= 0 ? nf.format(v) : na();
  const pts = v => typeof v === 'number' && Number.isFinite(v) ? (v > 0 ? '+' : v < 0 ? '−' : '') + nf.format(Math.abs(v)) : na();
  const ptsWords = v => pts(v) + (Math.abs(v) === 1 ? t(' point', ' point') : t(' points', ' points'));
  const round1 = v => Math.round(v * 10) / 10;
  const plain = text => String(text).replace(/^Question\s+[0-9A-Za-z_]+\.\s*/u, '').trim();

  /* Group wording. "g" is the group at ISC, "o" the other ISC respondents, "a" all ISC respondents,
     "pg", "po" and "pa" the same groups across the public service. */
  const WORDS = {
    black: {
      en: {name: 'Black', people: 'Black employees', persons: 'Black people', g: 'Black respondents at ISC', o: 'Other ISC respondents (not Black)', pg: 'Black respondents across the public service', po: 'Other respondents across the public service (not Black)', gs: 'Black, ISC', os: 'Not Black, ISC', pgs: 'Black, public service', sg: 'Racial identity groups at ISC', rep: 'Black employees'},
      fr: {name: 'noirs', people: 'Employés noirs', persons: 'Personnes noires', g: 'Répondants noirs de SAC', o: 'Autres répondants de SAC (non noirs)', pg: 'Répondants noirs de l’ensemble de la fonction publique', po: 'Autres répondants de l’ensemble de la fonction publique (non noirs)', gs: 'Noirs, SAC', os: 'Non noirs, SAC', pgs: 'Noirs, fonction publique', sg: 'Groupes d’identité raciale à SAC', rep: 'employés noirs'},
      // Links to other evidence on the same page or site, shown with the related view.
      links: {
        staffing: [['#staffing-survey', 'See every response option for each question, with Black respondents across the public service, in the staffing survey section', 'Voir toutes les options de réponse de chaque question, avec les répondants noirs de l’ensemble de la fonction publique, dans la section sur le sondage sur la dotation']],
        pipeline: [['#appointments', 'Compare each share with the Public Service Commission total for the public service, in Hiring and promotions', 'Comparer chaque part avec le total de la fonction publique publié par la Commission de la fonction publique, dans Embauche et promotions'],
          [l => '../../communities/black/?lang=' + l + '#first-careers', 'See the public-service-wide recruitment funnel for Black candidates, from application to appointment', 'Voir l’entonnoir de recrutement des candidats noirs dans l’ensemble de la fonction publique, de la candidature à la nomination']],
      },
    },
    racialized: {
      en: {name: 'racialized', people: 'Racialized employees', persons: 'Racialized people', g: 'Racialized respondents at ISC', o: 'Non-racialized respondents at ISC', pg: 'Racialized respondents across the public service', po: 'Non-racialized respondents across the public service', gs: 'Racialized, ISC', os: 'Non-racialized, ISC', pgs: 'Racialized, public service', sg: 'Racial identity and intersecting groups at ISC', rep: 'racialized employees (members of visible minorities)'},
      fr: {name: 'racisés', people: 'Employés racisés', persons: 'Personnes racisées', g: 'Répondants racisés de SAC', o: 'Répondants non racisés de SAC', pg: 'Répondants racisés de l’ensemble de la fonction publique', po: 'Répondants non racisés de l’ensemble de la fonction publique', gs: 'Racisés, SAC', os: 'Non racisés, SAC', pgs: 'Racisés, fonction publique', sg: 'Groupes d’identité raciale et groupes croisés à SAC', rep: 'employés racisés (membres des minorités visibles)'},
    },
    indigenous: {
      en: {name: 'Indigenous', people: 'Indigenous employees', persons: 'Indigenous people', g: 'Indigenous respondents at ISC', o: 'Non-Indigenous respondents at ISC', pg: 'Indigenous respondents across the public service', po: 'Non-Indigenous respondents across the public service', gs: 'Indigenous, ISC', os: 'Non-Indigenous, ISC', pgs: 'Indigenous, public service', sg: 'First Nations, Métis and Inuit respondents and intersecting groups at ISC', rep: 'Indigenous employees'},
      fr: {name: 'autochtones', people: 'Employés autochtones', persons: 'Personnes autochtones', g: 'Répondants autochtones de SAC', o: 'Répondants non autochtones de SAC', pg: 'Répondants autochtones de l’ensemble de la fonction publique', po: 'Répondants non autochtones de l’ensemble de la fonction publique', gs: 'Autochtones, SAC', os: 'Non autochtones, SAC', pgs: 'Autochtones, fonction publique', sg: 'Répondants des Premières Nations, métis et inuits, et groupes croisés à SAC', rep: 'employés autochtones'},
    },
    disability: {
      en: {name: 'with a disability', people: 'Employees with disabilities', persons: 'People with disabilities', g: 'Respondents with a disability at ISC', o: 'Respondents without a disability at ISC', pg: 'Respondents with a disability across the public service', po: 'Respondents without a disability across the public service', gs: 'With a disability, ISC', os: 'Without a disability, ISC', pgs: 'With a disability, public service', sg: 'Types of disability and intersecting groups at ISC', rep: 'employees with disabilities'},
      fr: {name: 'en situation de handicap', people: 'Employés en situation de handicap', persons: 'Personnes en situation de handicap', g: 'Répondants en situation de handicap de SAC', o: 'Répondants sans handicap de SAC', pg: 'Répondants en situation de handicap de l’ensemble de la fonction publique', po: 'Répondants sans handicap de l’ensemble de la fonction publique', gs: 'En situation de handicap, SAC', os: 'Sans handicap, SAC', pgs: 'En situation de handicap, fonction publique', sg: 'Types de handicap et groupes croisés à SAC', rep: 'employés en situation de handicap'},
    },
  };
  if (!WORDS[group]) return;
  const W = () => WORDS[group][lang];
  // Lower-case the first letter for use inside a sentence, except for proper nouns.
  const lower = s => /^(Indigenous|Non-Indigenous|First Nations|Black|ISC)\b/u.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1);
  const SMALL = 30;
  const KEY = () => ({
    g: {label: W().g, short: W().gs}, o: {label: W().o, short: W().os},
    a: {label: t('All ISC respondents', 'Ensemble des répondants de SAC'), short: t('All, ISC', 'Ensemble, SAC')},
    pg: {label: W().pg, short: W().pgs}, po: {label: W().po, short: t('Others, public service', 'Autres, fonction publique')},
    pa: {label: t('All respondents across the public service', 'Ensemble des répondants de la fonction publique'), short: t('All, public service', 'Ensemble, fonction publique')},
  });

  function el(tag, parent, text, cls) {
    const node = document.createElement(tag);
    if (text !== undefined && text !== null) node.textContent = text;
    if (cls) node.className = cls;
    if (parent) parent.append(node);
    return node;
  }
  function link(parent, text, href) { const a = el('a', parent, text); a.href = href; return a; }
  function field(parent, id, label) {
    const wrap = el('div', parent, null, 'bt-field');
    el('label', wrap, label).htmlFor = id;
    const select = el('select', wrap);
    select.id = id;
    return select;
  }
  const remembered = {};
  function fill(select, pairs, preferred) {
    select.replaceChildren();
    for (const item of pairs) {
      if (item.group) {
        const og = el('optgroup', select);
        og.label = item.group;
        for (const [value, text] of item.options) og.append(new Option(text, value));
      } else select.append(new Option(item[1], item[0]));
    }
    const values = [...select.options].map(o => o.value);
    const keep = remembered[select.id];
    if (keep && values.includes(keep)) select.value = keep;
    else if (preferred !== undefined && values.includes(String(preferred))) select.value = String(preferred);
    select.addEventListener('change', () => { remembered[select.id] = select.value; });
  }
  const quote = v => {
    let s = v === null || v === undefined ? '' : String(v);
    if (/^[\s﻿]*[=+@-]/u.test(s) && !/^-?\d+(?:\.\d+)?$/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  function saveText(name, text, type) {
    const href = URL.createObjectURL(new Blob([text], {type}));
    const a = el('a', document.body);
    a.href = href; a.download = name; a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  function csvButton(parent, label, name, rowsFn) {
    const button = el('button', parent, label, 'bt-download');
    button.type = 'button';
    button.addEventListener('click', () => {
      const text = '﻿' + rowsFn().map(r => r.map(quote).join(',')).join('\r\n') + '\r\n';
      saveText(`isc-${group}-${name}-${lang}.csv`, text, 'text/csv;charset=utf-8');
    });
    return button;
  }
  const SVG_NS = 'http://www.w3.org/2000/svg';
  function svgNode(parent, tag, attrs = {}, value) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [key, v] of Object.entries(attrs)) node.setAttribute(key, v);
    if (value !== undefined) node.textContent = value;
    if (parent) parent.append(node);
    return node;
  }
  const svgPalette = {ink: '#172f42', muted: '#3d596e', base: '#e6eef6', blue: '#346397', dark: '#163b57', red: '#8a2f39'};
  const svgText = (svg, x, y, value, attrs = {}) => svgNode(svg, 'text', {x, y, 'font-family': 'system-ui,sans-serif', 'font-size': 15, fill: svgPalette.ink, ...attrs}, value);
  const svgBox = (svg, x, y, width, height, fill) => svgNode(svg, 'rect', {x, y, width, height, fill, rx: 3});
  function svgWrap(value, limit = 86) {
    const lines = [];
    let line = '';
    for (const word of value.trim().split(/\s+/u)) {
      if (line && line.length + word.length + 1 > limit) { lines.push(line); line = word; }
      else line += (line ? ' ' : '') + word;
    }
    return line ? [...lines, line] : lines;
  }
  function graphic(description, width, height, title) {
    const svg = svgNode(null, 'svg', {width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-labelledby': 'chart-title chart-description'});
    svg.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:lang', fr ? 'fr-CA' : 'en-CA');
    svgNode(svg, 'title', {id: 'chart-title'}, title);
    svgNode(svg, 'desc', {id: 'chart-description'}, description);
    svgBox(svg, 0, 0, width, height, '#ffffff');
    return svg;
  }
  function chartButton(figure, label, svgFn) {
    const button = el('button', figure, t('Download chart (SVG)', 'Télécharger le graphique (SVG)'), 'bt-chart-download');
    button.type = 'button';
    button.setAttribute('aria-label', button.textContent + ': ' + label);
    button.addEventListener('click', () => {
      const section = figure.closest('section[id]');
      const position = section ? [...section.querySelectorAll('.bt-chart-download')].indexOf(button) + 1 : 1;
      saveText(`isc-${group}-${section?.id || 'chart'}-${position}-${lang}.svg`,
        new XMLSerializer().serializeToString(svgFn()), 'image/svg+xml;charset=utf-8');
    });
    return button;
  }
  function barGraphic(title, items, scale, diverging = false, signKey = '') {
    const width = 880, barWidth = 670;
    const headings = svgWrap(title, 69);
    const rows = items.map(item => ({item, label: svgWrap(item.label), note: item.note ? svgWrap(item.note) : []}));
    const top = 26 + headings.length * 26 + (signKey ? 26 : 0);
    const height = top + rows.reduce((sum, row) => sum + 40 + row.label.length * 18 + row.note.length * 16, 0) + 18;
    const formatted = item => diverging ? ptsWords(item.adj) : pct(item.value);
    const description = [signKey, ...items.map(item => [item.label + ': ' + formatted(item), item.note].filter(Boolean).join('. '))].filter(Boolean).join('; ');
    const svg = graphic(description, width, height, title);
    headings.forEach((line, i) => svgText(svg, 24, 30 + i * 26, line, {'font-size': 20, 'font-weight': 700}));
    if (signKey) svgText(svg, 24, top - 20, signKey, {fill: svgPalette.muted});
    let y = top;
    for (const {item, label, note} of rows) {
      label.forEach((line, i) => svgText(svg, 24, y + i * 18, line, item.mark ? {'font-weight': 700} : {}));
      y += label.length * 18;
      svgBox(svg, 24, y, barWidth, 14, svgPalette.base);
      if (diverging) {
        const mid = 24 + barWidth / 2;
        svgNode(svg, 'line', {x1: mid, x2: mid, y1: y - 2, y2: y + 16, stroke: svgPalette.muted, 'stroke-width': 2});
        const span = Math.abs(item.adj) / scale * barWidth / 2;
        if (span) svgBox(svg, item.adj < 0 ? mid - span : mid, y, span, 14, item.adj < 0 ? svgPalette.red : svgPalette.blue);
      } else if (isPct(item.value) && item.value > 0) {
        svgBox(svg, 24, y, Math.min(1, item.value / scale) * barWidth, 14, item.mark ? svgPalette.dark : svgPalette.blue);
      }
      svgText(svg, width - 24, y + 12, formatted(item), {'text-anchor': 'end', 'font-weight': 700});
      note.forEach((line, i) => svgText(svg, 24, y + 33 + i * 16, line, {fill: svgPalette.muted, 'font-size': 13}));
      y += 40 + note.length * 16;
    }
    return svg;
  }
  function sources(parent, keys) {
    const p = el('p', parent, t('Source: ', 'Source : '), 'bt-source');
    keys.forEach((key, i) => {
      const s = D.sources[key];
      if (i) p.append(document.createTextNode(' · '));
      link(p, s[lang], s['url_' + lang]);
    });
  }
  function region(parent, caption) {
    const scroll = el('div', parent, null, 'scroll-table bt-scroll');
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', caption);
    return scroll;
  }
  function tableBlock(parent, caption, headers, rows, options = {}) {
    const table = el('table', region(parent, caption), null, options.wide ? 'bt-wide' : '');
    el('caption', table, caption);
    const head = el('tr', el('thead', table));
    headers.forEach(h => { el('th', head, h).scope = 'col'; });
    const body = el('tbody', table);
    rows.forEach((cells, i) => {
      const tr = el('tr', body);
      if (options.mark && options.mark(i)) tr.className = 'bt-mark';
      el('th', tr, cells[0]).scope = 'row';
      cells.slice(1).forEach(c => el('td', tr, c));
    });
    return table;
  }
  function bars(parent, caption, items, max = 100) {
    const fig = el('figure', parent, null, 'bt-bars');
    el('figcaption', fig, caption);
    for (const item of items) {
      const row = el('div', fig, null, 'bt-bar-row' + (item.mark ? ' bt-mark' : ''));
      el('span', row, item.label, 'bt-bar-label');
      const track = el('span', row, null, 'bt-track');
      track.setAttribute('aria-hidden', 'true');
      if (isPct(item.value)) el('span', track, null, 'bt-fill').style.inlineSize = Math.min(100, item.value / max * 100) + '%';
      el('span', row, pct(item.value), 'bt-bar-value');
      if (item.note) el('span', row, item.note, 'bt-bar-note');
    }
    const contextTitle = (fig.closest('.bt-card')?.querySelector('h3') ||
      fig.closest('#' + P + '-question-output')?.querySelector('.bt-question-text'))?.textContent;
    const exportTitle = contextTitle ? contextTitle + ' (' + caption + ')' : caption;
    if (items.some(item => isPct(item.value))) chartButton(fig, exportTitle, () => barGraphic(exportTitle, items, max));
    return fig;
  }
  function divergent(parent, caption, items) {
    const fig = el('figure', parent, null, 'bt-diverge');
    el('figcaption', fig, caption);
    const legend = el('p', fig, null, 'bt-legend');
    el('span', legend, t('← Less favourable for ', '← Moins favorable pour les ') + lower(W().g), 'bt-legend-neg');
    el('span', legend, t('More favourable →', 'Plus favorable →'), 'bt-legend-pos');
    const scale = Math.max(10, ...items.map(i => Math.abs(i.adj)));
    for (const item of items) {
      const row = el('div', fig, null, 'bt-div-row');
      const label = el('span', row, null, 'bt-div-label');
      const b = el('button', label, item.label, 'bt-linkish');
      b.type = 'button';
      b.addEventListener('click', item.onOpen);
      const track = el('span', row, null, 'bt-div-track');
      track.setAttribute('aria-hidden', 'true');
      const bar = el('span', track, null, 'bt-div-bar ' + (item.adj < 0 ? 'neg' : 'pos'));
      const w = Math.abs(item.adj) / scale * 50;
      bar.style.inlineSize = w + '%';
      bar.style.insetInlineStart = item.adj < 0 ? (50 - w) + '%' : '50%';
      el('span', row, pts(item.adj), 'bt-div-value');
    }
    const signKey = t('Negative: less favourable. Positive: more favourable.', 'Négatif : moins favorable. Positif : plus favorable.');
    const compare = fig.closest('#' + P + '-gaps-output')?.querySelector('#' + P + '-gap-compare')?.selectedOptions[0]?.textContent;
    const title = compare ? caption + ' (' + t('compared with', 'comparaison avec') + ' ' + compare + ')' : caption;
    chartButton(fig, title, () => barGraphic(title, items, scale, true, signKey));
  }
  const note = (parent, text) => el('p', parent, text, 'bt-note');
  // The section that holds an output, for "See the evidence" links.
  const at = name => '#' + ($(P + '-' + name + '-output')?.closest('section[id]')?.id || '');
  function pageLinks(host, key) {
    for (const [href, en, francais] of WORDS[group].links?.[key] || []) link(el('p', host), t(en, francais), typeof href === 'function' ? href(lang) : href);
  }

  /* ---------------- Data helpers ---------------- */
  let D;
  const themeName = id => D.pses.themes[id]?.[lang] || '';
  const subName = id => D.pses.subs[id]?.[lang] || '';
  const qText = q => plain(q[lang]);
  const qLabel = q => q.id + ' · ' + qText(q);
  const betterText = q => q.better === 'lower' ? t('Lower is more favourable', 'Plus faible est plus favorable') : t('Higher is more favourable', 'Plus élevé est plus favorable');
  // Favourability-adjusted gap: negative means less favourable for the group.
  const adjust = (q, gap) => q.better === 'lower' ? -gap : gap;
  const comparatorsAvailable = () => ['o', 'a', 'pg'].filter(k => D.pses.questions.some(q => q.v[k]));
  function gapRows(theme, comp) {
    return D.pses.questions
      .filter(q => (theme === 'all' || q.theme === theme) && q.v.g && q.v[comp])
      .map(q => { const gap = q.v.g[0] - q.v[comp][0]; return {q, g: q.v.g[0], c: q.v[comp][0], ng: q.v.g[1], nc: q.v[comp][1], gap, adj: adjust(q, gap)}; })
      .sort((a, b) => a.adj - b.adj || a.q.id.localeCompare(b.q.id));
  }
  const branchQuestion = id => D.pses.questions.find(q => q.id === id) || D.branches.meta[id];
  const stageLabel = () => ({'Applicants': t('Applicants', 'Candidatures'), 'Hires': t('Hires', 'Embauches'), 'Promotions': t('Promotions', 'Promotions'), 'Acting appointments': t('Acting appointments', 'Nominations intérimaires'), 'Employees': t('Employees', 'Employés')});
  const yearLabel = y => y.replace(/^(\d{4})-(\d{4})$/, (m, a, b) => a + '–' + b.slice(2));
  const pipelineFor = year => { const m = new Map(D.pipeline.filter(r => r[0] === year).map(r => [r[1], r])); return Object.keys(stageLabel()).map(s => ({stage: s, row: m.get(s) || null})); };
  // Staffing survey years in the data, newest first, and the ISC comparison used (others if published, otherwise all).
  const snpsYears = () => [...new Set(D.snps.flatMap(s => Object.keys(s).filter(k => /^y\d{4}$/.test(k) && Object.keys(s[k]).length)))].sort().reverse();
  const snpsOther = y => D.snps.some(s => s[y]?.o) ? 'o' : 'a';
  const hasWfa = () => [...D.representation.isc, ...D.representation.ps].some(r => isPct(r[4]));
  const repSource = () => D.representation.source || 'tbs-representation';
  const fullYears = () => [...new Set(D.pipeline.map(r => r[0]))].filter(y => pipelineFor(y).every(x => x.row)).sort();

  /* ---------------- 1. What stands out ---------------- */
  function signals(host) {
    const items = [];
    const local = gapRows('all', 'o');
    const worse = local.filter(r => r.adj <= -READING_LINE), better = local.filter(r => r.adj >= READING_LINE);
    const top = worse.slice(0, 3);
    items.push({href: at('gaps'), title: t('Survey answers compared with other ISC respondents', 'Réponses au sondage comparées à celles des autres répondants de SAC'),
      text: t(`In the 2024 Public Service Employee Survey, results for ${lower(W().g)} were less favourable than for ${lower(W().o)} by ${READING_LINE} points or more on ${worse.length} of ${local.length} questions, and more favourable by ${READING_LINE} points or more on ${better.length}.`,
        `Au Sondage auprès des fonctionnaires fédéraux de 2024, les résultats des ${lower(W().g)} étaient moins favorables que ceux des ${lower(W().o)}, par ${READING_LINE} points ou plus, pour ${worse.length} des ${local.length} questions, et plus favorables, par ${READING_LINE} points ou plus, pour ${better.length}.`) +
        (top.length ? t(' The largest differences: ', ' Les écarts les plus importants : ') + top.map(r => `${r.q.id} (${pct(r.g)} ${t('compared with', 'contre')} ${pct(r.c)})`).join('; ') + '.' : ''),
      detail: top.map(r => r.q.id + ': ' + qText(r.q)).join(' | ')});
    if (comparatorsAvailable().includes('pg')) {
      const fed = gapRows('all', 'pg'), fw = fed.filter(r => r.adj <= -READING_LINE), ft = fw.slice(0, 3);
      items.push({href: at('gaps'), title: t('Survey answers compared with the same group across the public service', 'Réponses au sondage comparées au même groupe dans l’ensemble de la fonction publique'),
        text: t(`Results for ${lower(W().g)} were ${READING_LINE} points or more less favourable than for ${lower(W().pg)} on ${fw.length} of ${fed.length} questions.`,
          `Les résultats des ${lower(W().g)} étaient moins favorables, par ${READING_LINE} points ou plus, que ceux des ${lower(W().pg)} pour ${fw.length} des ${fed.length} questions.`) +
          (ft.length ? t(' The largest differences: ', ' Les écarts les plus importants : ') + ft.map(r => `${r.q.id} (${pct(r.g)} ${t('compared with', 'contre')} ${pct(r.c)})`).join('; ') + '.' : '') + t(' The public service result includes ISC.', ' Le résultat de la fonction publique comprend SAC.'),
        detail: ft.map(r => r.q.id + ': ' + qText(r.q)).join(' | ')});
    }
    const yesQs = D.pses.questions.filter(q => q.yes);
    if (yesQs.length) {
      const parts = yesQs.map(q => {
        const y = q.yes, what = q.id === 'Q65' ? t('discrimination', 'de la discrimination') : t('harassment', 'du harcèlement');
        return t(`${pct(y.g?.[0])} of ${lower(W().g)} reported ${what} at work in the previous 12 months (${q.id}), compared with ${pct(y.o?.[0])} of ${lower(W().o)} and ${pct(y.pg?.[0])} of ${lower(W().pg)}`,
          `${pct(y.g?.[0])} des ${lower(W().g)} ont déclaré avoir subi ${what} au travail au cours des 12 mois précédents (${q.id}), contre ${pct(y.o?.[0])} des ${lower(W().o)} et ${pct(y.pg?.[0])} des ${lower(W().pg)}`);
      });
      items.push({href: at('question'), title: t('Reported harassment and discrimination, 2024', 'Harcèlement et discrimination déclarés, 2024'), text: parts.join('. ') + '.'});
    }
    const branchRows = branchGapRows('all').filter(r => r.min !== null);
    const counted = branchRows.reduce((n, r) => n + r.cells.filter(c => c && !c.small && c.adj !== null && c.adj <= -10).length, 0);
    const worst = branchRows[0];
    if (worst) {
      const i = worst.cells.findIndex(c => c && !c.small && c.adj === worst.min);
      const b = branchesUsed()[i];
      items.push({href: at('branch'), title: t('Inside ISC branches', 'Au sein des secteurs de SAC'),
        text: t(`Across ${branchesUsed().length} branches and ${branchRows.length} questions, ${counted} branch results for ${lower(W().g)} based on 30 or more responses were 10 points or more less favourable than for ${lower(W().o)} in the same branch. The largest: ${worst.q.id} in ${b[lang]} (${pct(worst.cells[i].g)} compared with ${pct(worst.cells[i].o)}).`,
          `Dans ${branchesUsed().length} secteurs et ${branchRows.length} questions, ${counted} résultats par secteur des ${lower(W().g)} fondés sur 30 réponses ou plus étaient moins favorables, par 10 points ou plus, que ceux des ${lower(W().o)} du même secteur. Le plus important : ${worst.q.id}, ${b[lang]} (${pct(worst.cells[i].g)} contre ${pct(worst.cells[i].o)}).`),
        detail: worst.q.id + ': ' + qText(worst.q)});
    }
    const barrier = D.snps.find(s => s.q === 'STA_14A');
    if (barrier?.y2025?.g) {
      const y = barrier.y2025, ok = snpsOther('y2025'), K = KEY();
      const offer = D.snps.find(s => s.q === 'STA_09C')?.y2025;
      const ofEn = lower(K[ok].label), ofFr = ok === 'o' ? 'des ' + lower(W().o) : 'de l’ensemble des répondants de SAC';
      items.push({href: at('staffing'), title: t('Staffing survey, 2025', 'Sondage sur la dotation, 2025'),
        text: t(`${pct(y.g?.[0])} of ${lower(W().g)} said they experienced bias or a barrier in a staffing process, compared with ${pct(y[ok]?.[0])} of ${ofEn} and ${pct(y.pg?.[0])} of ${lower(W().pg)}.`,
          `${pct(y.g?.[0])} des ${lower(W().g)} ont dit avoir vécu un préjugé ou un obstacle dans un processus de dotation, contre ${pct(y[ok]?.[0])} ${ofFr} et ${pct(y.pg?.[0])} des ${lower(W().pg)}.`) +
          (offer?.g ? t(` ${pct(offer.g[0])} of ${lower(W().g)} reported receiving an offer of appointment, compared with ${pct(offer[ok]?.[0])} of ${ofEn}.`, ` ${pct(offer.g[0])} des ${lower(W().g)} ont déclaré avoir reçu une offre de nomination, contre ${pct(offer[ok]?.[0])} ${ofFr}.`) : '')});
    }
    const years = fullYears(), latest = years.at(-1);
    if (latest) {
      const s = Object.fromEntries(pipelineFor(latest).map(x => [x.stage, x.row[3]]));
      items.push({href: at('pipeline'), title: t(`Staffing activity, ${yearLabel(latest)}`, `Activités de dotation, ${yearLabel(latest)}`),
        text: t(`${W().persons} were ${pct(s.Applicants)} of applicants to ISC processes, ${pct(s.Hires)} of hires, ${pct(s.Promotions)} of promotions and ${pct(s['Acting appointments'])} of acting appointments. ${W().people} were ${pct(s.Employees)} of ISC employees in the same source.`,
          `Les ${lower(W().persons)} représentaient ${pct(s.Applicants)} des personnes ayant posé leur candidature à SAC, ${pct(s.Hires)} des embauches, ${pct(s.Promotions)} des promotions et ${pct(s['Acting appointments'])} des nominations intérimaires. Les ${lower(W().people)} représentaient ${pct(s.Employees)} de l’effectif de SAC dans la même source.`)});
    }
    const isc = D.representation.isc.at(-1), ps = D.representation.ps.find(r => r[0] === isc[0]);
    const published = D.representation.depts.filter(r => isPct(r[4])), above = published.filter(r => r[4] > isc[3]).length;
    if (!isPct(isc[4])) items.push({href: at('representation'), title: t(`Workforce representation, March 31, ${isc[0]}`, `Représentation dans l’effectif, 31 mars ${isc[0]}`),
      text: t(`${W().people} were ${pct(isc[3])} of ISC staff counted for employment equity, compared with ${pct(ps?.[3])} across the public service. ${above} of the ${published.length} organizations with a published figure had a higher share than ISC.`,
        `Les ${lower(W().people)} représentaient ${pct(isc[3])} de l’effectif de SAC visé par l’équité en matière d’emploi, contre ${pct(ps?.[3])} dans l’ensemble de la fonction publique. ${above} des ${published.length} organisations ayant un chiffre publié affichaient une part plus élevée que SAC.`)});
    else items.push({href: at('representation'), title: t(`Workforce representation, March 31, ${isc[0]}`, `Représentation dans l’effectif, 31 mars ${isc[0]}`),
      text: t(`${W().people} were ${pct(isc[3])} of ISC staff counted for employment equity, against a workforce availability estimate of ${pct(isc[4])} for ISC. Across the public service the share was ${pct(ps?.[3])} against availability of ${pct(ps?.[4])}.`,
        `Les ${lower(W().people)} représentaient ${pct(isc[3])} de l’effectif de SAC visé par l’équité en matière d’emploi, pour une disponibilité estimée de ${pct(isc[4])} à SAC. Dans l’ensemble de la fonction publique, la part était de ${pct(ps?.[3])} pour une disponibilité de ${pct(ps?.[4])}.`)});
    const list = el('ol', host, null, 'bt-signal-list');
    for (const item of items) {
      const li = el('li', list);
      el('h3', li, item.title);
      el('p', li, item.text);
      if (item.detail) el('p', li, item.detail, 'bt-signal-detail');
      link(el('p', li), t('See the evidence', 'Voir les données'), item.href);
    }
    note(host, t(`The ${READING_LINE}-point line is a reading aid, not a test of statistical significance. The survey items come from the same survey, so they do not confirm one another independently. Each other item has its own source, population and period. Together they show where to look more closely. They do not show what caused a difference.`,
      `Le seuil de ${READING_LINE} points sert de repère de lecture; ce n’est pas un test de signification statistique. Les éléments tirés du sondage proviennent du même sondage; ils ne se confirment donc pas de façon indépendante. Chaque autre élément a sa propre source, sa population et sa période. Ensemble, ils indiquent où regarder de plus près. Ils n’expliquent pas la cause d’un écart.`));
    const actions = el('div', host, null, 'bt-actions');
    const copy = el('button', actions, t('Copy these findings', 'Copier ces constats'), 'bt-download');
    copy.type = 'button';
    const asText = () => [document.querySelector('h1')?.textContent.trim() || '', ''].concat(items.map((x, i) => (i + 1) + '. ' + x.title + '\n' + x.text + (x.detail ? '\n' + x.detail : ''))).concat(['', location.href.split('#')[0]]).join('\n');
    const status = el('p', null, '', 'bt-status');
    status.setAttribute('role', 'status');
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(asText()); status.textContent = t('Copied.', 'Copié.'); }
      catch { saveText(`isc-${group}-findings-${lang}.txt`, asText(), 'text/plain;charset=utf-8'); status.textContent = t('Copying is not available here, so the findings were downloaded as a text file.', 'La copie n’est pas possible ici; les constats ont été téléchargés en fichier texte.'); }
    });
    csvButton(actions, t('Download these findings (CSV)', 'Télécharger ces constats (CSV)'), 'findings', () =>
      [[t('Topic', 'Sujet'), t('Finding', 'Constat'), t('Questions', 'Questions'), t('Section', 'Section')]].concat(items.map(x => [x.title, x.text, x.detail || '', location.href.split('#')[0] + x.href])));
    actions.append(status);
  }

  /* ---------------- 2. Largest survey gaps ---------------- */
  let openQuestion = () => {};
  function surveyGaps(host) {
    const controls = el('div', host, null, 'bt-controls');
    const theme = field(controls, P + '-gap-theme', t('Topic', 'Thème'));
    const comp = field(controls, P + '-gap-compare', t('Compare with', 'Comparer avec'));
    const view = field(controls, P + '-gap-view', t('Show', 'Afficher'));
    const usedThemes = new Set(D.pses.questions.map(q => q.theme));
    fill(theme, [['all', t('All topics', 'Tous les thèmes')], ...Object.entries(D.pses.themes).filter(([id]) => usedThemes.has(id)).map(([id, n]) => [id, n[lang]])], 'all');
    const K = KEY();
    fill(comp, comparatorsAvailable().map(k => [k, K[k].label]), 'o');
    fill(view, [['low', t('The 15 largest gaps where results were less favourable', 'Les 15 plus grands écarts défavorables')], ['high', t('The 15 largest gaps where results were more favourable', 'Les 15 plus grands écarts favorables')], ['all', t('All questions, least favourable first', 'Toutes les questions, de la moins favorable à la plus favorable')]], 'low');
    const status = el('p', host, '', 'bt-status');
    status.setAttribute('role', 'status');
    const out = el('div', host);
    const draw = () => {
      out.replaceChildren();
      const all = gapRows(theme.value, comp.value), cmp = K[comp.value];
      const chosen = view.value === 'low' ? all.filter(r => r.adj < 0).slice(0, 15) : view.value === 'high' ? all.filter(r => r.adj > 0).sort((a, b) => b.adj - a.adj).slice(0, 15) : all;
      el('p', out, t(`${all.length} questions have a published result for both groups. Results for ${lower(W().g)} were ${READING_LINE} points or more less favourable on ${all.filter(r => r.adj <= -READING_LINE).length} and ${READING_LINE} points or more more favourable on ${all.filter(r => r.adj >= READING_LINE).length}.`,
        `${all.length} questions ont un résultat publié pour les deux groupes. Les résultats des ${lower(W().g)} étaient moins favorables, par ${READING_LINE} points ou plus, pour ${all.filter(r => r.adj <= -READING_LINE).length} d’entre elles, et plus favorables, par ${READING_LINE} points ou plus, pour ${all.filter(r => r.adj >= READING_LINE).length}.`), 'bt-summary');
      status.textContent = t('Showing ', 'Affichage : ') + chosen.length + t(' questions · ', ' questions · ') + cmp.label;
      if (!chosen.length) { el('p', out, t('No question in this selection has a gap in that direction.', 'Aucune question de cette sélection ne présente d’écart dans ce sens.')); return; }
      const visual = chosen.slice(0, 40);
      divergent(out, t('Difference in percentage points, adjusted so that a negative value is always less favourable for ', 'Écart en points de pourcentage, ajusté pour qu’une valeur négative soit toujours moins favorable aux ') + lower(W().g) + (visual.length < chosen.length ? t(' (first 40 shown; the table has all)', ' (40 premières affichées; le tableau les présente toutes)') : ''),
        visual.map(r => ({label: r.q.id + ' ' + qText(r.q), adj: r.adj, onOpen: () => openQuestion(r.q.id)})));
      tableBlock(out, t('2024 survey results used in this comparison', 'Résultats du sondage de 2024 utilisés dans cette comparaison'),
        [t('Question', 'Question'), t('What is counted', 'Ce qui est mesuré'), t('Better result', 'Meilleur résultat'), W().gs, cmp.short, t('Difference (points)', 'Écart (points)'), t('Less favourable for the group?', 'Moins favorable au groupe?'), t('Responses, group (rounded)', 'Réponses, groupe (arrondies)'), t('Responses, comparison (rounded)', 'Réponses, comparaison (arrondies)')],
        chosen.map(r => [qLabel(r.q), r.q['means_' + lang] + (r.q['gate_' + lang] ? ' (' + r.q['gate_' + lang] + ')' : ''), betterText(r.q), pct(r.g), pct(r.c), pts(r.gap), r.adj < 0 ? t('Yes', 'Oui') : r.adj > 0 ? t('No', 'Non') : t('No difference', 'Aucun écart'), int(r.ng), int(r.nc)]),
        {mark: i => Math.abs(chosen[i].adj) >= READING_LINE, wide: true});
      const actions = el('div', out, null, 'bt-actions');
      const head = [t('Question code', 'Code de la question'), t('Question', 'Question'), t('Topic', 'Thème'), t('Subtopic', 'Sous-thème'), t('What is counted', 'Ce qui est mesuré'), t('Better result', 'Meilleur résultat'),
        W().g + ' (%)', cmp.label + ' (%)', t('Difference (percentage points)', 'Écart (points de pourcentage)'), t('Favourability-adjusted difference', 'Écart ajusté selon le sens favorable'), t('Responses, group (rounded)', 'Réponses, groupe (arrondies)'), t('Responses, comparison (rounded)', 'Réponses, comparaison (arrondies)')];
      const toCsv = rows => [head].concat(rows.map(r => [r.q.id, qText(r.q), themeName(r.q.theme), subName(r.q.sub), r.q['means_' + lang], betterText(r.q), r.g, r.c, r.gap, r.adj, r.ng ?? '', r.nc ?? '']));
      csvButton(actions, t('Download the rows shown (CSV)', 'Télécharger les lignes affichées (CSV)'), 'survey-gaps-shown-' + comp.value, () => toCsv(chosen));
      csvButton(actions, t('Download every question for this topic and comparison (CSV)', 'Télécharger toutes les questions de ce thème et de cette comparaison (CSV)'), 'survey-gaps-all-' + comp.value, () => toCsv(all));
    };
    [theme, comp, view].forEach(s => s.addEventListener('change', draw));
    draw();
    note(host, t('Each result is the share published by the survey for the measure named in the table. Some questions count a favourable answer and others an unfavourable one, so the table says which direction is better and the chart adjusts for it. Differences are calculated from published rounded percentages. Select a question in the chart to see it across more groups.',
      'Chaque résultat correspond à la part publiée par le sondage pour la mesure indiquée dans le tableau. Certaines questions comptent une réponse favorable et d’autres une réponse défavorable; le tableau indique donc le sens favorable et le graphique en tient compte. Les écarts sont calculés à partir des pourcentages arrondis publiés. Sélectionnez une question dans le graphique pour la voir dans d’autres groupes.'));
    sources(host, ['pses']);
  }

  /* ---------------- 3. One question across groups ---------------- */
  function questionView(host) {
    const controls = el('div', host, null, 'bt-controls');
    const select = field(controls, P + '-question', t('Survey question', 'Question du sondage'));
    fill(select, Object.entries(D.pses.themes).map(([id, n]) => ({group: n[lang], options: D.pses.questions.filter(q => q.theme === id && q.v.g).map(q => [q.id, qLabel(q)])})).filter(g => g.options.length),
      D.pses.questions.some(q => q.id === 'Q24') ? 'Q24' : D.pses.questions[0].id);
    const out = el('div', host);
    const K = KEY();
    const draw = () => {
      out.replaceChildren();
      const q = D.pses.questions.find(x => x.id === select.value);
      if (!q) return;
      el('p', out, qText(q), 'bt-question-text');
      note(out, t('What is counted: ', 'Ce qui est mesuré : ') + q['means_' + lang] + '. ' + betterText(q) + '. ' + t('Topic: ', 'Thème : ') + themeName(q.theme) + ' · ' + subName(q.sub) + '.' + (q['gate_' + lang] ? ' ' + q['gate_' + lang] + '.' : ''));
      const keys = ['g', 'o', 'a', 'pg', 'po', 'pa'].filter(k => k in q.v);
      const grid = el('div', out, null, 'bt-two');
      bars(el('div', grid), t('Compared with other groups', 'Comparaison avec d’autres groupes'), keys.map(k => ({label: K[k].label, value: q.v[k]?.[0], mark: k === 'g', note: q.v[k] ? t('Responses: ', 'Réponses : ') + int(q.v[k][1]) : ''})));
      const sg = Object.entries(D.pses.subgroups).map(([code, n]) => ({code, label: n[lang], v: q.sg[code]}));
      // A subgroup that is the same population as the group is marked in the chart and not repeated in the table.
      const self = D.pses.self, others = sg.filter(s => s.code !== self);
      bars(el('div', grid), W().sg, sg.map(s => ({label: s.label, value: s.v?.[0], mark: s.code === self, note: s.v ? t('Responses: ', 'Réponses : ') + int(s.v[1]) : ''})));
      if (q.yes) el('p', out, t(`Share who answered yes: ${pct(q.yes.g?.[0])} of ${lower(W().g)}, ${pct(q.yes.o?.[0])} of ${lower(W().o)}, ${pct(q.yes.pg?.[0])} of ${lower(W().pg)}.`,
        `Part ayant répondu oui : ${pct(q.yes.g?.[0])} des ${lower(W().g)}, ${pct(q.yes.o?.[0])} des ${lower(W().o)}, ${pct(q.yes.pg?.[0])} des ${lower(W().pg)}.`), 'bt-summary');
      tableBlock(out, q.id + ' · ' + t('published results by group', 'résultats publiés par groupe'), [t('Group', 'Groupe'), t('Result (%)', 'Résultat (%)'), t('Responses (rounded)', 'Réponses (arrondies)')],
        keys.map(k => [K[k].label, pct(q.v[k]?.[0]), int(q.v[k]?.[1])]).concat(others.map(s => [s.label + t(' (ISC)', ' (SAC)'), pct(s.v?.[0]), int(s.v?.[1])])), {mark: i => i === 0});
      const actions = el('div', out, null, 'bt-actions');
      csvButton(actions, t('Download this question (CSV)', 'Télécharger cette question (CSV)'), 'question-' + q.id, () =>
        [[t('Question code', 'Code de la question'), t('Question', 'Question'), t('What is counted', 'Ce qui est mesuré'), t('Group', 'Groupe'), t('Result (%)', 'Résultat (%)'), t('Responses (rounded)', 'Réponses (arrondies)'), t('Status', 'Statut')]]
          .concat(keys.map(k => [q.id, qText(q), q['means_' + lang], K[k].label, q.v[k]?.[0] ?? '', q.v[k]?.[1] ?? '', q.v[k] ? t('Published', 'Publié') : na()]))
          .concat(others.map(s => [q.id, qText(q), q['means_' + lang], s.label + t(' (ISC)', ' (SAC)'), s.v?.[0] ?? '', s.v?.[1] ?? '', s.v ? t('Published', 'Publié') : na()])));
      note(out, t('Groups overlap: the group is also counted in “All ISC respondents” and in the public service totals, and the identity groups can overlap one another. Small groups may have results that are not published.',
        'Les groupes se chevauchent : le groupe est aussi compté dans « Ensemble des répondants de SAC » et dans les totaux de la fonction publique, et les groupes d’identité peuvent se recouper. Les résultats de petits groupes peuvent ne pas être publiés.'));
    };
    select.addEventListener('change', draw);
    draw();
    sources(host, ['pses']);
    openQuestion = id => {
      if (![...select.options].some(o => o.value === id)) return;
      select.value = id; remembered[select.id] = id; draw();
      $(at('question').slice(1))?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'});
      select.focus({preventScroll: true});
    };
  }

  /* ---------------- 4. Branch gaps ---------------- */
  const branchesUsed = () => { const used = new Set(); for (const q of D.branches.questions) for (const id of Object.keys(q.cells)) used.add(id); return D.branches.list.filter(b => used.has(b.id)); };
  function branchGapRows(theme) {
    const list = branchesUsed();
    return D.branches.questions.map(bq => {
      const q = branchQuestion(bq.id);
      if (!q || (theme !== 'all' && q.theme !== theme)) return null;
      const cells = list.map(b => {
        const c = bq.cells[b.id];
        if (!c || !c[0]) return null;
        const gap = c[1] ? c[0][0] - c[1][0] : null;
        // Published cells stay in All and CSV. Either small base excludes a gap from ranking.
        const small = !(c[0][1] >= SMALL) || (Boolean(c[1]) && !(c[1][1] >= SMALL));
        return {g: c[0][0], ng: c[0][1], o: c[1]?.[0] ?? null, no: c[1]?.[1] ?? null, gap, adj: gap === null ? null : adjust(q, gap), small};
      });
      const adj = cells.filter(c => c && c.adj !== null && !c.small).map(c => c.adj);
      return cells.some(Boolean) ? {q, cells, min: adj.length ? Math.min(...adj) : null} : null;
    }).filter(Boolean).sort((a, b) => (a.min ?? Infinity) - (b.min ?? Infinity) || a.q.id.localeCompare(b.q.id));
  }
  function branchGaps(host) {
    const list = branchesUsed();
    const controls = el('div', host, null, 'bt-controls');
    const theme = field(controls, P + '-branch-theme', t('Topic', 'Thème'));
    fill(theme, [['all', t('All topics', 'Tous les thèmes')], ...Object.entries(D.pses.themes).map(([id, n]) => [id, n[lang]])], 'all');
    const view = field(controls, P + '-branch-view', t('Show', 'Afficher'));
    fill(view, [['low', t('The 20 questions with the largest unfavourable gap in any branch', 'Les 20 questions présentant le plus grand écart défavorable dans un secteur')], ['all', t('All questions', 'Toutes les questions')]], 'low');
    el('p', host, t(`The survey publishes branch results for ${lower(W().g)} in ${list.length} of ${D.branches.list.length} ISC branches. Each cell compares them with ${lower(W().o)} in the same branch.`,
      `Le sondage publie des résultats par secteur pour les ${lower(W().g)} dans ${list.length} des ${D.branches.list.length} secteurs de SAC. Chaque cellule les compare aux ${lower(W().o)} du même secteur.`), 'bt-summary');
    const out = el('div', host);
    const draw = () => {
      out.replaceChildren();
      const rows = branchGapRows(theme.value);
      const chosen = view.value === 'low' ? rows.filter(r => r.min !== null && r.min < 0).slice(0, 20) : rows;
      if (!chosen.length) { el('p', out, view.value === 'low' ? t('No unfavourable gap can be ranked for this selection. Choose All questions to see any published results.', 'Aucun écart défavorable ne peut être classé pour cette sélection. Choisissez Toutes les questions pour voir les résultats publiés, s’il y en a.') : t('No branch result is published for this selection.', 'Aucun résultat par secteur n’est publié pour cette sélection.')); return; }
      const caption = t('Group compared with others in the same branch, 2024 (group % · others % · difference in points)', 'Groupe comparé aux autres répondants du même secteur, 2024 (% groupe · % autres · écart en points)');
      const table = el('table', region(out, caption), null, 'bt-heat');
      el('caption', table, caption);
      const head = el('tr', el('thead', table));
      el('th', head, t('Question', 'Question')).scope = 'col';
      for (const b of list) {
        const th = el('th', head, b[lang]);
        th.scope = 'col';
      }
      const body = el('tbody', table);
      for (const r of chosen) {
        const tr = el('tr', body);
        const th = el('th', tr);
        th.scope = 'row';
        const inPses = D.pses.questions.some(q => q.id === r.q.id && q.v.g);
        if (inPses) { const b = el('button', th, qLabel(r.q), 'bt-linkish'); b.type = 'button'; b.addEventListener('click', () => openQuestion(r.q.id)); }
        else th.textContent = qLabel(r.q);
        el('span', th, r.q['means_' + lang] + '. ' + betterText(r.q) + '.', 'bt-heat-n');
        for (const c of r.cells) {
          const td = el('td', tr);
          if (!c) { td.textContent = na(); td.className = 'bt-heat-na'; continue; }
          const a = c.adj;
          td.className = 'bt-heat-' + (a === null || c.small ? 'na' : a <= -15 ? 'n3' : a <= -10 ? 'n2' : a <= -READING_LINE ? 'n1' : a >= READING_LINE ? 'p1' : 'z');
          el('span', td, pct(c.g) + ' · ' + (c.o === null ? na() : pct(c.o)), 'bt-heat-values');
          el('strong', td, c.gap === null ? '' : ptsWords(c.gap));
          el('span', td, t('Group responses: ', 'Réponses du groupe : ') + int(c.ng) + (c.small ? t(' (fewer than 30 responses in at least one group, not ranked)', ' (moins de 30 réponses dans au moins un groupe, non classé)') : ''), 'bt-heat-n');
        }
      }
      const actions = el('div', out, null, 'bt-actions');
      csvButton(actions, t('Download the rows shown (CSV)', 'Télécharger les lignes affichées (CSV)'), 'branch-gaps', () => {
        const rowsOut = [[t('Question code', 'Code de la question'), t('Question', 'Question'), t('What is counted', 'Ce qui est mesuré'), t('Better result', 'Meilleur résultat'), t('Branch', 'Secteur'), W().g + ' (%)', W().o + ' (%)', t('Difference (percentage points)', 'Écart (points de pourcentage)'), t('Responses, group (rounded)', 'Réponses, groupe (arrondies)'), t('Responses, others (rounded)', 'Réponses, autres (arrondies)'), t('Fewer than 30 responses in at least one group', 'Moins de 30 réponses dans au moins un groupe')]];
        for (const r of chosen) r.cells.forEach((c, i) => { if (c) rowsOut.push([r.q.id, qText(r.q), r.q['means_' + lang], betterText(r.q), list[i][lang], c.g, c.o ?? '', c.gap ?? '', c.ng ?? '', c.no ?? '', c.small ? t('Yes', 'Oui') : t('No', 'Non')]); });
        return rowsOut;
      });
    };
    [theme, view].forEach(s => s.addEventListener('change', draw));
    draw();
    note(host, t('Each cell uses the survey’s published most favourable response share for that question. Shading marks unfavourable gaps of 5, 10 and 15 points or more. If either group has fewer than 30 responses, the result is not shaded and is not used to rank questions. It is still available under All questions and in that view’s CSV if the survey published it. Use these comparisons to look for patterns, not to rank branches.',
      'Chaque cellule présente la proportion de réponses les plus favorables publiée pour la question. L’ombrage signale les écarts défavorables d’au moins 5, 10 ou 15 points. Si l’un des groupes compte moins de 30 réponses, le résultat n’est pas ombré et ne sert pas à classer les questions. Si le sondage l’a publié, le résultat reste accessible sous Toutes les questions et dans le fichier CSV de cette vue. Servez-vous de ces comparaisons pour repérer des tendances, et non pour classer les secteurs.'));
    sources(host, ['pses-branches']);
  }

  /* ---------------- 5. Representation compared ---------------- */
  function representation(host) {
    const rep = D.representation;
    const years = rep.ps.map(r => r[0]);
    const iscBy = new Map(rep.isc.map(r => [r[0], r]));
    const w = 640, h = 250, pad = {l: 44, r: 16, t: 16, b: 34};
    const all = [...rep.ps, ...rep.isc].flatMap(r => [r[3], r[4]]).filter(isPct);
    const max = Math.ceil(Math.max(...all) * 1.1 + 1);
    const step = max > 20 ? 5 : max > 10 ? 2 : 1;
    const x = y => pad.l + (years.indexOf(y) / (years.length - 1)) * (w - pad.l - pad.r);
    const yv = v => pad.t + (1 - v / max) * (h - pad.t - pad.b);
    const fig = el('figure', host, null, 'bt-line');
    el('figcaption', fig, t(`${W().people} as a share of staff counted for employment equity, March 31 of each year`, `Part des ${lower(W().people)} dans l’effectif visé par l’équité en matière d’emploi, au 31 mars de chaque année`));
    const legend = el('p', fig, null, 'bt-line-legend');
    el('span', legend, t('ISC share', 'Part à SAC'), 'isc');
    el('span', legend, t('Public service share', 'Part dans la fonction publique'), 'ps');
    const wfa = hasWfa();
    if (wfa) el('span', legend, t('ISC workforce availability', 'Disponibilité à SAC'), 'wfa');
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', t('Line chart. The table below gives the same values.', 'Graphique linéaire. Le tableau ci-dessous présente les mêmes valeurs.'));
    const add = (tag, attrs, text) => { const n = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); if (text !== undefined) n.textContent = text; svg.append(n); return n; };
    for (let v = 0; v <= max; v += step) {
      add('line', {x1: pad.l, x2: w - pad.r, y1: yv(v), y2: yv(v), class: 'bt-grid'});
      add('text', {x: pad.l - 6, y: yv(v) + 4, 'text-anchor': 'end', class: 'bt-axis'}, nf.format(v) + (fr ? ' %' : '%'));
    }
    years.forEach(y => add('text', {x: x(y), y: h - 10, 'text-anchor': 'middle', class: 'bt-axis'}, String(y)));
    const line = (series, idx, cls) => {
      const pts2 = series.filter(r => isPct(r[idx]));
      if (!pts2.length) return;
      add('polyline', {points: pts2.map(r => x(r[0]) + ',' + yv(r[idx])).join(' '), class: 'bt-series ' + cls, fill: 'none'});
      pts2.forEach(r => add('circle', {cx: x(r[0]), cy: yv(r[idx]), r: 4, class: 'bt-dot ' + cls}));
    };
    line(rep.ps, 3, 'ps'); line(rep.isc, 4, 'wfa'); line(rep.isc, 3, 'isc');
    fig.append(svg);
    const trendTitle = fig.querySelector('figcaption').textContent;
    const trendSeries = [
      [legend.querySelector('.isc').textContent, rep.isc, 3, 'isc', svgPalette.dark, ''],
      [legend.querySelector('.ps').textContent, rep.ps, 3, 'ps', svgPalette.blue, '6 4'],
      [legend.querySelector('.wfa')?.textContent, rep.isc, 4, 'wfa', svgPalette.red, '2 4'],
    ].filter(x => x[0]);
    chartButton(fig, trendTitle, () => {
      const titles = svgWrap(trendTitle, 60);
      const chartY = 64 + titles.length * 24 + trendSeries.length * 20;
      const description = trendSeries.map(([label, rows, index]) => label + ': ' + rows.map(r => r[0] + ' ' + pct(r[index])).join(', ')).join('; ');
      const result = graphic(description, w + 44, h + chartY, trendTitle);
      titles.forEach((line, i) => svgText(result, 22, 28 + i * 24, line, {'font-size': 20, 'font-weight': 700}));
      trendSeries.forEach(([label, rows, index, cls, colour, dash], i) => {
        const y = 33 + titles.length * 24 + i * 20;
        svgNode(result, 'line', {x1: 22, x2: 52, y1: y - 4, y2: y - 4, stroke: colour, 'stroke-width': 3, 'stroke-dasharray': dash || 'none'});
        svgText(result, 60, y, label);
      });
      const plot = svgNode(result, 'g', {transform: `translate(22 ${chartY - 12})`});
      for (const element of svg.children) {
        const clone = element.cloneNode(true);
        if (clone.classList.contains('bt-grid')) clone.setAttribute('stroke', svgPalette.base);
        if (clone.classList.contains('bt-axis')) {
          clone.setAttribute('fill', svgPalette.muted);
          clone.setAttribute('font-family', 'system-ui,sans-serif');
          clone.setAttribute('font-size', '12');
        }
        const series = trendSeries.find(([, , , cls]) => clone.classList.contains(cls));
        if (series && clone.classList.contains('bt-series')) {
          clone.setAttribute('stroke', series[4]);
          clone.setAttribute('stroke-width', '3');
          if (series[5]) clone.setAttribute('stroke-dasharray', series[5]);
        }
        if (series && clone.classList.contains('bt-dot')) clone.setAttribute('fill', series[4]);
        clone.removeAttribute('class');
        plot.append(clone);
      }
      return result;
    });
    if (wfa) tableBlock(host, t('Representation and workforce availability, ISC and the public service', 'Représentation et disponibilité, SAC et fonction publique'),
      [t('March 31', '31 mars'), t('ISC: employees in the group', 'SAC : employés du groupe'), t('ISC: staff counted', 'SAC : effectif visé'), t('ISC share', 'Part à SAC'), t('ISC availability', 'Disponibilité à SAC'), t('ISC share minus availability (points)', 'Part à SAC moins disponibilité (points)'), t('Public service share', 'Part dans la fonction publique'), t('Public service availability', 'Disponibilité dans la fonction publique')],
      rep.ps.map(r => { const i = iscBy.get(r[0]); return [String(r[0]), i ? int(i[1]) : t('Not reported separately', 'Non déclaré séparément'), i ? int(i[2]) : '', i ? pct(i[3]) : '', i ? pct(i[4]) : '', i && isPct(i[4]) ? pts(round1(i[3] - i[4])) : '', pct(r[3]), pct(r[4])]; }), {wide: true});
    else tableBlock(host, t('Share of staff counted for employment equity, ISC and the public service', 'Part de l’effectif visé par l’équité en matière d’emploi, SAC et fonction publique'),
      [t('March 31', '31 mars'), t('ISC: employees in the group', 'SAC : employés du groupe'), t('ISC: staff counted', 'SAC : effectif visé'), t('ISC share', 'Part à SAC'), t('Public service: employees in the group', 'Fonction publique : employés du groupe'), t('Public service share', 'Part dans la fonction publique'), t('ISC minus public service (points)', 'SAC moins fonction publique (points)')],
      rep.ps.map(r => { const i = iscBy.get(r[0]); return [String(r[0]), i ? int(i[1]) : t('Not reported separately', 'Non déclaré séparément'), i ? int(i[2]) : '', i ? pct(i[3]) : '', int(r[1]), pct(r[3]), i ? pts(round1(i[3] - r[3])) : '']; }), {wide: true});
    note(host, t('ISC is reported separately in this series from March 31, 2021. The public service total includes ISC. ', 'SAC est déclaré séparément dans cette série à compter du 31 mars 2021. Le total de la fonction publique comprend SAC. ') +
      (wfa ? t('Availability estimates come from the Census and changed from the 2016 to the 2021 Census in 2024, so a change between 2023 and 2024 can reflect the new benchmark. ', 'Les estimations de disponibilité proviennent du Recensement et sont passées du Recensement de 2016 à celui de 2021 en 2024; une variation entre 2023 et 2024 peut donc refléter le nouveau repère. ')
        : t('This source publishes no workforce availability estimate for this group. ', 'Cette source ne publie aucune estimation de disponibilité pour ce groupe. ')) +
      t('Differences are calculated from published rounded percentages.', 'Les écarts sont calculés à partir des pourcentages arrondis publiés.'));
    const actions = el('div', host, null, 'bt-actions');
    csvButton(actions, t('Download the trend (CSV)', 'Télécharger la tendance (CSV)'), 'representation-trend', () =>
      [[t('March 31', '31 mars'), t('Organization', 'Organisation'), t('Employees in the group', 'Employés du groupe'), t('Staff counted for employment equity', 'Effectif visé par l’équité en matière d’emploi'), t('Share (%)', 'Part (%)'), t('Workforce availability (%)', 'Disponibilité (%)')]]
        .map(row => wfa ? row : row.slice(0, 5))
        .concat(rep.isc.map(r => [r[0], t('Indigenous Services Canada', 'Services aux Autochtones Canada'), r[1], r[2], r[3], r[4] ?? ''].slice(0, wfa ? 6 : 5))).concat(rep.ps.map(r => [r[0], t('Public service', 'Fonction publique'), r[1], r[2], r[3], r[4] ?? ''].slice(0, wfa ? 6 : 5))));
    sources(host, [repSource()]);

    const block = el('div', host, null, 'bt-block');
    const year = rep.isc.at(-1)[0];
    el('h3', block, t(`How ISC compares with other organizations, March 31, ${year}`, `Comparaison de SAC avec d’autres organisations, 31 mars ${year}`));
    const controls = el('div', block, null, 'bt-controls');
    const size = field(controls, P + '-dept-size', t('Organizations to include', 'Organisations à inclure'));
    fill(size, [['1000', t('1,000 or more employees counted', '1 000 employés visés ou plus')], ['0', t('All organizations with a published figure', 'Toutes les organisations ayant un chiffre publié')]], '1000');
    const order = wfa ? field(controls, P + '-dept-order', t('Order by', 'Trier selon')) : {value: 'share', addEventListener() {}};
    if (wfa) fill(order, [['share', t('Share of staff', 'Part de l’effectif')], ['gap', t('Share minus availability', 'Part moins disponibilité')]], 'share');
    const out = el('div', block);
    const draw = () => {
      out.replaceChildren();
      const byGap = order.value === 'gap';
      const list = rep.depts.filter(r => isPct(r[4]) && (r[2] ?? 0) >= Number(size.value) && (!byGap || isPct(r[5])))
        .map(r => ({r, gap: isPct(r[5]) ? round1(r[4] - r[5]) : null}))
        .sort((a, b) => (byGap ? b.gap - a.gap : b.r[4] - a.r[4]) || a.r[0].localeCompare(b.r[0]));
      const rank = list.findIndex(x => x.r[0] === 'Indigenous Services Canada');
      el('p', out, t(`ISC is ${rank + 1} of ${list.length} organizations in this list, ordered from the highest ${byGap ? 'share minus availability' : 'share'}.`, `SAC occupe le rang ${rank + 1} sur ${list.length} organisations de cette liste, classées de la plus élevée à la plus faible ${byGap ? 'part moins disponibilité' : 'part'}.`) +
        (wfa ? '' : t(` The public service share was ${pct(rep.ps.find(r => r[0] === year)?.[3])}.`, ` La part dans la fonction publique était de ${pct(rep.ps.find(r => r[0] === year)?.[3])}.`)), 'bt-summary');
      const box = el('div', out, null, 'bt-tall');
      box.tabIndex = 0;
      box.setAttribute('role', 'region');
      box.setAttribute('aria-label', t('Organizations, scrollable list', 'Organisations, liste défilante'));
      bars(box, t('Share of staff counted for employment equity, by organization', 'Part de l’effectif visé, par organisation'),
        list.map(x => ({label: fr ? x.r[1] : x.r[0], value: x.r[4], mark: x.r[0] === 'Indigenous Services Canada', note: (wfa ? t('Availability: ', 'Disponibilité : ') + pct(x.r[5]) + (x.gap === null ? '' : ' · ' + t('difference: ', 'écart : ') + ptsWords(x.gap)) + ' · ' + t('staff counted: ', 'effectif visé : ') : t('Staff counted: ', 'Effectif visé : ')) + int(x.r[2])})),
        Math.ceil(Math.max(...list.map(x => x.r[4]))));
      const actions = el('div', out, null, 'bt-actions');
      csvButton(actions, t('Download this list (CSV)', 'Télécharger cette liste (CSV)'), 'representation-organizations-' + year, () =>
        [[t('Organization', 'Organisation'), t('Staff counted for employment equity', 'Effectif visé par l’équité en matière d’emploi'), t('Employees in the group', 'Employés du groupe'), t('Share (%)', 'Part (%)'), t('Workforce availability (%)', 'Disponibilité (%)'), t('Share minus availability (percentage points)', 'Part moins disponibilité (points de pourcentage)'), t('March 31', '31 mars')]]
          .concat(list.map(x => [fr ? x.r[1] : x.r[0], x.r[2], x.r[3], x.r[4], x.r[5] ?? '', x.gap ?? '', year]))
          .map(row => wfa ? row : [...row.slice(0, 4), row[6]]));
    };
    [size, order].forEach(s => s.addEventListener('change', draw));
    draw();
    note(block, t('Organizations differ in size, location and type of work. ', 'Les organisations diffèrent par leur taille, leur emplacement et la nature du travail. ') +
      (wfa ? t('Each availability estimate is specific to its organization. ', 'Chaque estimation de disponibilité est propre à son organisation. ') : t('This source publishes no availability estimate for this group in any organization. ', 'Cette source ne publie d’estimation de disponibilité pour ce groupe dans aucune organisation. ')) +
      t('Use this list for context, not as a ranking of performance.', 'Utilisez cette liste comme contexte, et non comme un classement du rendement.'));
    sources(block, [repSource()]);
    if (rep.iscRacialized) racializedBenchmark(host, rep.iscRacialized);
  }

  // The closest published availability benchmark when none exists for the group itself.
  function racializedBenchmark(host, rows) {
    const ctx = el('div', host, null, 'bt-block');
    el('h3', ctx, t('The closest published benchmark: racialized employees at ISC', 'Le repère publié le plus proche : employés racisés à SAC'));
    el('p', ctx, t(`No workforce availability estimate is published for ${lower(W().people)} at ISC. The Treasury Board publishes one for racialized employees (members of visible minorities) as a whole. It is context for these results, not a substitute for them.`,
      `Aucune estimation de disponibilité n’est publiée pour les ${lower(W().people)} de SAC. Le Conseil du Trésor en publie une pour l’ensemble des employés racisés (membres des minorités visibles). Elle sert de contexte à ces résultats; elle ne les remplace pas.`));
    tableBlock(ctx, t('Racialized employees at ISC compared with workforce availability', 'Employés racisés à SAC comparés à la disponibilité au sein de la population active'),
      [t('March 31', '31 mars'), t('Racialized share at ISC', 'Part des employés racisés à SAC'), t('Workforce availability', 'Disponibilité'), t('Difference (points)', 'Écart (points)'), t('Census used for availability', 'Recensement utilisé pour la disponibilité')],
      rows.map(r => [String(r[0]), pct(r[1]), pct(r[2]), pts(round1(r[1] - r[2])), String(r[3])]));
    note(ctx, t('Availability estimates changed from the 2016 to the 2021 Census in 2024, so the jump between 2023 and 2024 reflects a new benchmark, not only a change at ISC.',
      'Les estimations de disponibilité sont passées du Recensement de 2016 à celui de 2021 en 2024; la variation entre 2023 et 2024 reflète donc un nouveau repère, et pas seulement un changement à SAC.'));
    const actions = el('div', ctx, null, 'bt-actions');
    csvButton(actions, t('Download this table (CSV)', 'Télécharger ce tableau (CSV)'), 'racialized-availability', () =>
      [[t('March 31', '31 mars'), t('Racialized share at ISC (%)', 'Part des employés racisés à SAC (%)'), t('Workforce availability (%)', 'Disponibilité (%)'), t('Difference (percentage points)', 'Écart (points de pourcentage)'), t('Census', 'Recensement')]]
        .concat(rows.map(r => [r[0], r[1], r[2], round1(r[1] - r[2]), r[3]])));
    sources(ctx, ['tbs-representation']);
  }


  /* ---------------- 6. Staffing survey compared ---------------- */
  function staffingCompare(host) {
    const K = KEY();
    const controls = el('div', host, null, 'bt-controls');
    // Survey years with published results; one year needs no selector.
    const years = snpsYears().map(y => y.slice(1));
    const year = years.length > 1 ? field(controls, P + '-snps-year', t('Survey year', 'Année du sondage')) : {value: years[0], addEventListener() {}};
    if (years.length > 1) fill(year, years.map(y => [y, y]), years[0]);
    else controls.remove();
    const out = el('div', host);
    const draw = () => {
      out.replaceChildren();
      const y = 'y' + year.value, ok = snpsOther(y);
      const keys = ['g', 'o', 'a', 'pg', 'pa'].filter(k => D.snps.some(s => s[y]?.[k]));
      const okEn = ok === 'o' ? 'others at ISC' : 'all ISC respondents', okFr = ok === 'o' ? 'autres à SAC' : 'ensemble des répondants de SAC';
      const grid = el('div', out, null, 'bt-cards');
      for (const s of D.snps) {
        const card = el('article', grid, null, 'bt-card');
        el('h3', card, s[lang]);
        el('p', card, (s.better === 'lower' ? t('A lower share is more favourable. ', 'Une part plus faible est plus favorable. ') : t('A higher share is more favourable. ', 'Une part plus élevée est plus favorable. ')) + (s['base_' + lang] ? t('Base: ', 'Base : ') + lower(s['base_' + lang]) + '.' : ''), 'bt-kicker');
        bars(card, s['code' + year.value] + ' · ' + year.value, keys.map(k => ({label: K[k].short, value: s[y]?.[k]?.[0], mark: k === 'g'})));
        if (s[y]?.g && s[y][ok]) {
          const gap = s[y].g[0] - s[y][ok][0], worse = s.better === 'lower' ? gap > 0 : gap < 0;
          el('p', card, t(`Compared with ${okEn}: `, ok === 'o' ? 'Par rapport aux autres à SAC : ' : 'Par rapport à l’ensemble des répondants de SAC : ') + ptsWords(gap) + (gap === 0 ? '' : worse ? t(' (less favourable)', ' (moins favorable)') : t(' (more favourable)', ' (plus favorable)')), 'bt-card-gap');
        }
      }
      tableBlock(out, t(`Staffing survey results, ${year.value}`, `Résultats du sondage sur la dotation, ${year.value}`),
        [t('Measure', 'Mesure'), ...keys.map(k => K[k].short), t(`Group minus ${okEn} (points)`, `Groupe moins ${okFr} (points)`)],
        D.snps.map(s => [s['code' + year.value] + ' · ' + s[lang], ...keys.map(k => pct(s[y]?.[k]?.[0])), s[y]?.g && s[y][ok] ? pts(s[y].g[0] - s[y][ok][0]) : na()]), {wide: true});
      const actions = el('div', out, null, 'bt-actions');
      const getRows = years => {
        const rows = [[t('Survey year', 'Année du sondage'), t('Publisher question code', 'Code de la question du sondage'), t('Measure summary', 'Résumé de la mesure'), t('Base', 'Base'), t('Group', 'Groupe'), t('Result (%)', 'Résultat (%)'), t('Weighted base', 'Base pondérée'), t('Open data source', 'Source des données ouvertes'), t('Questionnaire', 'Questionnaire')]];
        for (const yy of years) for (const s of D.snps) for (const k of ['g', 'o', 'a', 'pg', 'po', 'pa']) {
          if (!s['y' + yy]?.[k]) continue;
          rows.push([yy, s['code' + yy], s[lang], s['base_' + lang] || '', K[k].label, s['y' + yy][k][0], s['y' + yy][k][1],
            D.sources['snps-' + yy]['url_' + lang], D.sources['snps-questionnaire-' + yy]['url_' + lang]]);
        }
        return rows;
      };
      csvButton(actions, t('Download selected year (CSV)', 'Télécharger l’année sélectionnée (CSV)'), 'staffing-survey-' + year.value, () => getRows([year.value]));
      if (years.length > 1) csvButton(actions, t('Download both snapshots (CSV)', 'Télécharger les deux années (CSV)'), 'staffing-survey-snapshots', () => getRows(years.slice().reverse()));
      note(out, t('Reference period for questions about recent staffing activities: ', 'Période de référence des questions sur les activités de dotation récentes : ') + D.snps_period[year.value][lang]);
      sources(out, ['snps-' + year.value, 'snps-questionnaire-' + year.value]);
    };
    year.addEventListener('change', draw);
    draw();
    note(host, t('Results are weighted survey estimates rounded to whole percentages; answers of “don’t know” stay in the base. Weighted bases are estimates, not headcounts. “All” includes the group.',
      'Les résultats sont des estimations pondérées arrondies au pourcentage entier; les réponses « je ne sais pas » restent dans la base. Les bases pondérées sont des estimations, et non des effectifs. « Ensemble » comprend le groupe.'));
    if (years.length > 1) note(host, t('The two survey years are shown separately. The short measure labels help you find results; consult each questionnaire for the exact wording. A difference between the two surveys does not, on its own, show that conditions changed.',
      'Les deux années de sondage sont présentées séparément. Les libellés abrégés aident à repérer les résultats; consultez chaque questionnaire pour le libellé exact. Un écart entre les deux sondages ne suffit pas à démontrer que la situation a changé.'));
    else note(host, t('The short measure labels help you find results; consult the questionnaire for the exact wording. Each question has its own base: some are asked only of people who applied or took part in a staffing process.',
      'Les libellés abrégés aident à repérer les résultats; consultez le questionnaire pour le libellé exact. Chaque question a sa propre base : certaines ne sont posées qu’aux personnes ayant postulé ou participé à un processus de dotation.'));
    pageLinks(host, 'staffing');
  }

  /* ---------------- 7. Staffing pipeline ---------------- */
  function pipeline(host) {
    const years = fullYears();
    const S = stageLabel();
    const controls = el('div', host, null, 'bt-controls');
    const year = field(controls, P + '-pipeline-year', t('Fiscal year', 'Exercice'));
    fill(year, years.slice().reverse().map(y => [y, yearLabel(y)]), years.at(-1));
    const out = el('div', host);
    const draw = () => {
      out.replaceChildren();
      const stages = pipelineFor(year.value);
      const s = Object.fromEntries(stages.map(x => [x.stage, x.row?.[3]]));
      const max = Math.max(5, Math.ceil(Math.max(...stages.map(x => x.row?.[3] ?? 0)) + 1));
      bars(out, t(`${W().people} as a share of each ISC staffing measure, ${yearLabel(year.value)}`, `Part des ${lower(W().people)} dans chaque mesure de dotation de SAC, ${yearLabel(year.value)}`),
        stages.map(x => ({label: S[x.stage], value: x.row?.[3], mark: x.stage === 'Employees', note: x.row ? t('Count: ', 'Nombre : ') + int(x.row[2]) : ''})), max);
      if (isPct(s.Applicants) && isPct(s.Hires)) el('p', out, t(`The share of hires (${pct(s.Hires)}) was ${pts(round1(s.Hires - s.Applicants))} points from the share of applicants (${pct(s.Applicants)}).`, `La part des embauches (${pct(s.Hires)}) s’écartait de ${pts(round1(s.Hires - s.Applicants))} points de la part des candidatures (${pct(s.Applicants)}).`), 'bt-summary');
      for (const k of ['Promotions', 'Acting appointments']) if (isPct(s[k]) && isPct(s.Employees)) el('p', out, t(`The share of ${S[k].toLowerCase()} (${pct(s[k])}) was ${pts(round1(s[k] - s.Employees))} points from the share of employees (${pct(s.Employees)}).`, `La part des ${S[k].toLowerCase()} (${pct(s[k])}) s’écartait de ${pts(round1(s[k] - s.Employees))} points de la part dans l’effectif (${pct(s.Employees)}).`), 'bt-summary');
    };
    year.addEventListener('change', draw);
    draw();
    const coverage = y => {
      const published = pipelineFor(y).filter(x => x.row);
      if (published.length === Object.keys(S).length) return t('All five measures', 'Les cinq mesures');
      if (published.length === 1 && published[0].stage === 'Applicants') return t('Applicants only', 'Candidatures seulement');
      return t('Some measures not published', 'Certaines mesures ne sont pas publiées');
    };
    const allYears = [...new Set(D.pipeline.map(r => r[0]))].sort();
    tableBlock(host, t('Share of each ISC staffing measure, by fiscal year (%)', 'Part pour chaque mesure de dotation à SAC, par exercice (%)'), [t('Fiscal year', 'Exercice'), t('Published measures', 'Mesures publiées'), ...Object.values(S)],
      allYears.map(y => [yearLabel(y), coverage(y), ...pipelineFor(y).map(x => x.row ? pct(x.row[3]) : na())]));
    const actions = el('div', host, null, 'bt-actions');
    const csv = rows => [[t('Fiscal year', 'Exercice'), t('Published measures for the year', 'Mesures publiées pour l’exercice'), t('Measure', 'Mesure'), t('Count', 'Nombre'), t('Share of the ISC total for this measure (%)', 'Part du total de SAC pour cette mesure (%)')]]
      .concat(rows.map(r => [r[0], coverage(r[0]), S[r[1]] || r[1], r[2], r[3]]));
    csvButton(actions, t('Download the selected year (CSV)', 'Télécharger l’exercice sélectionné (CSV)'), 'staffing-pipeline-selected', () =>
      csv(pipelineFor(year.value).map(x => x.row).filter(Boolean)));
    csvButton(actions, t('Download all years (CSV)', 'Télécharger tous les exercices (CSV)'), 'staffing-pipeline', () => csv(D.pipeline));
    note(host, t('Each share is the group count divided by the ISC total for that measure, as published by the Public Service Commission. Applicants include people from outside ISC and may be counted once per process. Hires, promotions and acting appointments count staffing activities, not unique people, and are not matched to applicants. These shares are not hiring or promotion rates. A difference can show where to look more closely, but it does not tell us why it occurred.',
      'Chaque part compare le nombre publié pour le groupe au total de SAC pour la même mesure. Les candidatures peuvent provenir de personnes qui ne travaillent pas à SAC. Une personne peut être comptée dans plus d’un processus. Les embauches, les promotions et les nominations intérimaires comptent des activités, pas des personnes distinctes. Ces activités ne sont pas reliées aux candidatures. Ces parts ne sont pas des taux d’embauche ou de promotion. Un écart indique où regarder de plus près, mais n’explique pas pourquoi il existe.'));
    pageLinks(host, 'pipeline');
    sources(host, ['psc-ee']);
  }

  /* ---------------- Static text, request box, rendering ---------------- */
  function staticText() {
    for (const node of document.querySelectorAll('[data-gt-en]')) {
      const value = node.getAttribute(fr ? 'data-gt-fr' : 'data-gt-en');
      if (node.tagName === 'TEXTAREA') { if (!node.dataset.gtEdited) node.value = value; }
      else node.textContent = value;
    }
  }
  function request() {
    const box = $(P + '-request-text');
    if (!box || box.dataset.gtBound) return;
    box.dataset.gtBound = '1';
    box.addEventListener('input', () => { box.dataset.gtEdited = '1'; });
    const status = $(P + '-request-status');
    $(P + '-request-copy')?.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(box.value); status.textContent = t('Copied.', 'Copié.'); }
      catch { box.select(); status.textContent = t('Select the text and copy it.', 'Sélectionnez le texte et copiez-le.'); }
    });
    $(P + '-request-download')?.addEventListener('click', () => saveText(`isc-${group}-data-request-${lang}.txt`, box.value, 'text/plain;charset=utf-8'));
  }
  const STEPS = [['signals', signals], ['gaps', surveyGaps], ['question', questionView], ['branch', branchGaps],
    ['representation', representation], ['staffing', staffingCompare], ['pipeline', pipeline]].map(([name, fn]) => [P + '-' + name + '-output', fn]);
  function render() {
    fr = isFr(); lang = fr ? 'fr' : 'en';
    nf = new Intl.NumberFormat(fr ? 'fr-CA' : 'en-CA', {maximumFractionDigits: 1});
    staticText();
    if (!D) return;
    // The question view must exist before other views link to it.
    const order = [STEPS[2], ...STEPS.filter((s, i) => i !== 2)];
    for (const [id, fn] of order) {
      const host = $(id);
      if (!host) continue;
      host.replaceChildren();
      try { fn(host); } catch (e) { console.error(e); host.replaceChildren(); note(host, t('This view could not be shown.', 'Impossible d’afficher cette vue.')); }
    }
    document.dispatchEvent(new CustomEvent('isc-group-toolkit-ready', {detail: {group, lang}}));
  }
  function fail() {
    for (const [id] of STEPS) {
      const host = $(id);
      if (host && !host.children.length) note(host, t('This view could not be loaded. The other evidence and source links on this page are still available.', 'Impossible de charger cette vue. Les autres données et les liens vers les sources de cette page restent accessibles.'));
    }
  }
  document.body.classList.add('gt-root');
  // ISC ARAN reader pilot: move the existing evidence nodes, never clone or
  // regenerate them. Preserve every ID, table, download, listener and control.
  // Fail closed if a page changes its section contract.
  const readerOrders = {
    indigenous: ['representation','gt-representation-compare','staffing','gt-staffing-compare','experience','gt-survey-gaps','gt-question-view','branches','gt-branch-gaps','gaps','gt-evidence-gaps','sources'],
    disability: ['representation','gt-representation-compare','disability-groups','staffing','staffing-2021','workplace','accommodation','gt-survey-gaps','gt-question-view','branches','gt-branch-gaps','gt-evidence-gaps','sources'],
    racialized: ['representation','gt-representation-compare','staffing','gt-staffing-pipeline','snps','gt-staffing-compare','staffing-2021','pses','gt-survey-gaps','gt-question-view','branches','gt-branch-gaps','coverage','gt-evidence-gaps','sources','downloads'],
    black: ['representation','representation-compare','appointments','staffing-pipeline','staffing-survey','staffing-compare','experience','matched-workplace-comparisons','survey-gaps','question-view','branches','branch-gaps','trends','isc-black-barrier-finder','evidence-availability','evidence-gaps','sources']
  };
  function applyReaderOrder() {
    const order=readerOrders[group], main=document.querySelector('main');
    if(!order||!main)return;
    const targets=order.map(id=>document.getElementById(id));
    const parent=targets[0]?.parentElement;
    if(!parent||!main.contains(parent)||targets.some(n=>!n||!main.contains(n)||!n.matches('section,details')))return;
    // Historical staffing sections can be nested inside their staffing block
    // or inside an existing one-section wrapper. Move the whole parent block.
    const nodes=[];
    for(const target of targets){
      let node=target;
      while(node.parentElement&&node.parentElement!==parent)node=node.parentElement;
      if(node.parentElement!==parent)return;
      if(!nodes.includes(node))nodes.push(node);
    }
    const existing=[...parent.children].filter(n=>nodes.includes(n));
    if(existing.length!==nodes.length)return;
    // Leave unrelated siblings in place, including introductory and support sections.
    const slots=existing.map(n=>{const slot=document.createComment('isc reader section');n.before(slot);return slot;});
    nodes.forEach((n,i)=>slots[i].replaceWith(n));
    main.dataset.iscAranReader=group;
    targets.forEach(n=>n.classList.add('isc-aran-topic'));
    const rank=new Map(order.map((id,i)=>[id,i]));
    // Keep existing native contents links in the same sequence as the evidence.
    // Preserve any links not included in the topic map.
    const containers=[...document.querySelectorAll('main nav.toc ul,main nav.toc ol,.gce-section-menu nav ul,.gce-section-menu nav ol')];
    for(const list of containers){
      const entries=[...list.children].filter(li=>li.matches('li')&&li.querySelector(':scope > a[href^="#"]'));
      const selected=entries.filter(li=>rank.has(li.querySelector(':scope > a').hash.slice(1)));
      if(selected.length<2)continue;
      const sorted=[...selected].sort((a,b)=>rank.get(a.querySelector(':scope > a').hash.slice(1))-rank.get(b.querySelector(':scope > a').hash.slice(1)));
      const places=selected.map(li=>{const s=document.createComment('isc menu position');li.before(s);return s;});
      sorted.forEach((li,i)=>places[i].replaceWith(li));
    }
    document.querySelectorAll('.gce-section-menu nav').forEach(n=>n.dispatchEvent(new Event('gce:menu-updated')));
  }
  applyReaderOrder();
  // Use the one existing shared top assistant, with the verified ISC scope.
  const assistantGroup={indigenous:'i',disability:'d',racialized:'v',black:'b'}[group];
  function scopeTopAssistant(){
    const guide=document.querySelector('#gce-global-shell .gce-global-ai-guide');
    if(!guide||!assistantGroup)return;
    const dest=new URL('../../index.html',script.src);
    dest.searchParams.set('lang',isFr()?'fr':'en');
    dest.searchParams.set('gcaScope','org');
    dest.searchParams.set('gcaOrg','Indigenous Services Canada');
    dest.searchParams.set('gcaGroup',assistantGroup);
    dest.hash='data-assistant';
    if(guide.href!==dest.href)guide.href=dest.href;
  }
  scopeTopAssistant();
  document.addEventListener('gce-refresh-shell',scopeTopAssistant);
  document.addEventListener('DOMContentLoaded',scopeTopAssistant,{once:true});
  new MutationObserver(scopeTopAssistant).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  const topGuide=document.querySelector('#gce-global-shell .gce-global-ai-guide');
  if(topGuide)new MutationObserver(scopeTopAssistant).observe(topGuide,{attributes:true,attributeFilter:['href']});

  request();
  staticText();
  new MutationObserver(() => { if (isFr() !== fr) render(); }).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
  fetch(new URL(`../data/isc-${group}-toolkit.json`, script.src), {credentials: 'same-origin'})
    .then(r => { if (!r.ok) throw Error('Toolkit data unavailable'); return r.json(); })
    .then(data => { if (data.group !== group || !data.pses?.questions?.length) throw Error('Unexpected toolkit data'); D = data; render(); })
    .catch(fail);
})();
