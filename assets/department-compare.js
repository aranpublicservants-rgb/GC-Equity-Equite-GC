/* Compare an equity group's published results in any federal organization.
   Load with:
     <script src="../assets/department-compare.js" data-group="racialized"
             data-src="data/racialized-department-compare.json" data-after="#departments" defer></script>
   data-group: black | racialized | disability. data-src is relative to the page.
   data-nav-after (optional): a link in the page's section menu; a link to this section is added after it.
   data-after or data-before: where to place the section (a CSS selector); otherwise it goes at
   the end of <main>. Data is built by scripts/build-department-compare.py from files already on
   this site. Differences are calculated here from published rounded percentages.
   Some pages rebuild their content when the language changes, so the section re-inserts itself
   when it is removed and re-renders when the page language changes. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const group = script.dataset.group;
  const READING_LINE = 5;
  const WORDS = {
    black: {
      en: {g: 'Black respondents', gs: 'Black', o: '', os: '', people: 'Black employees', isc: 'isc/black-employees/', iscText: 'Full ISC evidence for Black employees'},
      fr: {g: 'répondants noirs', gs: 'Noirs', o: '', os: '', people: 'employés noirs', isc: 'isc/black-employees/fr.html', iscText: 'Données complètes de SAC sur le personnel noir'},
    },
    racialized: {
      en: {g: 'Racialized respondents', gs: 'Racialized', o: 'Non-racialized respondents', os: 'Non-racialized', people: 'Racialized employees (members of visible minorities)', isc: 'isc/racialized-employees/?lang=en', iscText: 'Full ISC evidence for racialized employees'},
      fr: {g: 'répondants racisés', gs: 'Racisés', o: 'répondants non racisés', os: 'Non racisés', people: 'employés racisés (membres des minorités visibles)', isc: 'isc/racialized-employees/?lang=fr', iscText: 'Données complètes de SAC sur le personnel racisé'},
    },
    disability: {
      en: {g: 'Respondents with a disability', gs: 'With a disability', o: 'Respondents without a disability', os: 'Without a disability', people: 'Employees with disabilities', isc: 'isc/employees-with-disabilities/?lang=en', iscText: 'Full ISC evidence for employees with disabilities'},
      fr: {g: 'répondants en situation de handicap', gs: 'En situation de handicap', o: 'répondants sans handicap', os: 'Sans handicap', people: 'employés en situation de handicap', isc: 'isc/employees-with-disabilities/?lang=fr', iscText: 'Données complètes de SAC sur le personnel en situation de handicap'},
    },
  };
  if (!WORDS[group]) return;
  const isFr = () => document.documentElement.lang.toLowerCase().startsWith('fr');
  let fr = isFr(), lang = fr ? 'fr' : 'en';
  const t = (en, francais) => fr ? francais : en;
  const W = () => WORDS[group][lang];
  // Sentence-case helpers: English group labels start with a capital letter, French ones do not.
  const low = s => fr ? s : s.charAt(0).toLowerCase() + s.slice(1);
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  let nf = new Intl.NumberFormat('en-CA', {maximumFractionDigits: 1});
  const na = () => t('Not published', 'Non publié');
  const isPct = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100;
  const pct = v => isPct(v) ? nf.format(v) + (fr ? ' %' : '%') : na();
  const int = v => Number.isInteger(v) && v >= 0 ? nf.format(v) : na();
  const pts = v => typeof v === 'number' && Number.isFinite(v) ? (v > 0 ? '+' : v < 0 ? '−' : '') + nf.format(Math.abs(v)) : na();
  const plain = s => String(s).replace(/^Question\s+[0-9A-Za-z_]+\.\s*/u, '').trim();
  const params = new URLSearchParams(location.search);
  const hasOthers = () => !!W().o;
  const state = {org: params.get('dept') || '', q: params.get('dq') || 'Q24', comp: params.get('dccomp') || '', sort: params.get('dcsort') || 'gap', theme: params.get('dctheme') || 'all'};
  let D, section;
  const site = new URL('../', script.src);

  function el(tag, parent, text, cls) {
    const n = document.createElement(tag);
    if (text !== undefined && text !== null) n.textContent = text;
    if (cls) n.className = cls;
    if (parent) parent.append(n);
    return n;
  }
  function field(parent, id, label, pairs, value, onChange) {
    const wrap = el('div', parent, null, 'bt-field');
    el('label', wrap, label).htmlFor = id;
    const s = el('select', wrap);
    s.id = id;
    for (const [v, text] of pairs) s.append(new Option(text, v));
    if ([...s.options].some(o => o.value === value)) s.value = value;
    s.addEventListener('change', () => onChange(s.value));
    return s;
  }
  const quote = v => { let s = v === null || v === undefined ? '' : String(v); if (/^[\s﻿]*[=+@-]/u.test(s) && !/^-?\d+(?:\.\d+)?$/.test(s)) s = "'" + s; return '"' + s.replaceAll('"', '""') + '"'; };
  function downloadStatus(parent) {
    const status = el('span', parent, '', 'bt-status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    return status;
  }
  function saveBlob(blob, filename, status) {
    try {
      const href = URL.createObjectURL(blob);
      const a = el('a', document.body); a.href = href; a.download = filename; a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(href), 5000);
      if (status) status.textContent = t('Download started.', 'Téléchargement commencé.');
    } catch {
      if (status) status.textContent = t('The download could not start.', 'Le téléchargement n’a pas pu commencer.');
    }
  }
  function csvButton(parent, label, name, rowsFn) {
    const b = el('button', parent, label, 'bt-download');
    b.type = 'button';
    const status = downloadStatus(parent);
    b.addEventListener('click', () => {
      try {
        saveBlob(new Blob(['﻿' + rowsFn().map(r => r.map(quote).join(',')).join('\r\n') + '\r\n'], {type: 'text/csv;charset=utf-8'}), `${group}-employees-${name}-${lang}.csv`, status);
      } catch {
        status.textContent = t('The download could not start.', 'Le téléchargement n’a pas pu commencer.');
      }
    });
  }
  // Reuse the ISC group toolkit's coordinated blue bars and responsive labels.
  // Exact values remain in the neighbouring table; no missing results are estimated.
  function comparisonChart(parent, title, context, groupLabel, comparatorLabel, rows, name) {
    const fig = el('figure', parent, null, 'bt-bars dc-chart');
    el('figcaption', fig, title);
    el('p', fig, context, 'bt-note');
    const chartRows = [];
    for (const item of rows) {
      for (const [label, value, mark] of [[groupLabel, item.a, true], [comparatorLabel, item.b, false]]) {
        const fullLabel = item.label + ' · ' + label;
        const row = el('div', fig, null, 'bt-bar-row' + (mark ? ' bt-mark' : ''));
        el('span', row, fullLabel, 'bt-bar-label');
        const track = el('span', row, null, 'bt-track');
        track.setAttribute('aria-hidden', 'true');
        if (isPct(value)) el('span', track, null, 'bt-fill').style.inlineSize = value + '%';
        el('span', row, pct(value), 'bt-bar-value');
        chartRows.push({label: fullLabel, value, mark});
      }
    }
    const status = downloadStatus(fig);
    const buildSvg = () => {
      const ns = 'http://www.w3.org/2000/svg';
      const node = (p, tag, attrs, value) => {
        const n = document.createElementNS(ns, tag);
        for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
        if (value !== undefined) n.textContent = value;
        if (p) p.append(n);
        return n;
      };
      const wrap = value => {
        const lines = []; let line = '';
        for (const word of value.split(/\s+/u)) {
          if (line && line.length + word.length + 1 > 83) { lines.push(line); line = ''; }
          line += (line ? ' ' : '') + word;
        }
        if (line) lines.push(line);
        return lines;
      };
      const heading = wrap(title), details = wrap(context);
      const data = chartRows.map(x => ({...x, lines: wrap(x.label)}));
      const height = 68 + (heading.length + details.length) * 22 + data.reduce((h, x) => h + x.lines.length * 20 + 34, 0);
      const svg = node(null, 'svg', {xmlns: ns, width: 900, height, viewBox: '0 0 900 ' + height, role: 'img', 'aria-labelledby': 'chart-title chart-desc', 'xml:lang': lang});
      node(svg, 'title', {id: 'chart-title'}, title);
      node(svg, 'desc', {id: 'chart-desc'}, context + ' ' + chartRows.map(x => x.label + ': ' + pct(x.value)).join('; '));
      node(svg, 'rect', {width: 900, height, fill: '#ffffff'});
      const text = (x, y, value, weight = 400) => node(svg, 'text', {x, y, fill: '#172f42', 'font-family': 'system-ui,sans-serif', 'font-size': 16, 'font-weight': weight}, value);
      let y = 30;
      for (const line of heading) { text(24, y, line, 700); y += 22; }
      for (const line of details) { text(24, y, line); y += 22; }
      y += 12;
      for (const item of data) {
        for (const line of item.lines) { text(24, y, line, item.mark ? 700 : 400); y += 20; }
        node(svg, 'rect', {x: 24, y: y - 10, width: 720, height: 13, rx: 3, fill: '#e6eef6'});
        if (isPct(item.value)) node(svg, 'rect', {x: 24, y: y - 10, width: 720 * item.value / 100, height: 13, rx: 3, fill: item.mark ? '#163b57' : '#346397'});
        text(765, y + 2, pct(item.value), 600);
        y += 34;
      }
      return {svg, height};
    };
    const chartButton = (label, onClick) => {
      const b = el('button', fig, label, 'bt-chart-download');
      b.type = 'button';
      b.setAttribute('aria-label', label + ': ' + title);
      b.addEventListener('click', onClick);
      return b;
    };
    chartButton(t('Download chart (SVG)', 'Télécharger le graphique (SVG)'), () => {
      try { saveBlob(new Blob([new XMLSerializer().serializeToString(buildSvg().svg)], {type: 'image/svg+xml;charset=utf-8'}), group + '-' + name + '-' + lang + '.svg', status); }
      catch { status.textContent = t('The download could not start.', 'Le téléchargement n’a pas pu commencer.'); }
    });
    chartButton(t('Download chart (PNG)', 'Télécharger le graphique (PNG)'), () => {
      // Draw synchronously in the click handler: an async image load loses the
      // user-gesture chain and browsers can block the download as automatic.
      try {
        const wrap = value => {
          const lines = []; let line = '';
          for (const word of value.split(/\s+/u)) {
            if (line && line.length + word.length + 1 > 83) { lines.push(line); line = ''; }
            line += (line ? ' ' : '') + word;
          }
          if (line) lines.push(line);
          return lines;
        };
        const heading = wrap(title), details = wrap(context);
        const data = chartRows.map(x => ({...x, lines: wrap(x.label)}));
        const height = 68 + (heading.length + details.length) * 22 + data.reduce((h, x) => h + x.lines.length * 20 + 34, 0);
        const canvas = document.createElement('canvas');
        canvas.width = 1800; canvas.height = height * 2;
        const ctx = canvas.getContext('2d');
        ctx.scale(2, 2);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 900, height);
        const text = (x, y, value, weight = 400) => { ctx.fillStyle = '#172f42'; ctx.font = weight + ' 16px system-ui,sans-serif'; ctx.fillText(value, x, y); };
        let y = 30;
        for (const line of heading) { text(24, y, line, 700); y += 22; }
        for (const line of details) { text(24, y, line); y += 22; }
        y += 12;
        for (const item of data) {
          for (const line of item.lines) { text(24, y, line, item.mark ? 700 : 400); y += 20; }
          ctx.fillStyle = '#e6eef6'; ctx.fillRect(24, y - 10, 720, 13);
          if (isPct(item.value)) { ctx.fillStyle = item.mark ? '#163b57' : '#346397'; ctx.fillRect(24, y - 10, 720 * item.value / 100, 13); }
          text(765, y + 2, pct(item.value), 600);
          y += 34;
        }
        const a = el('a', document.body);
        a.href = canvas.toDataURL('image/png');
        a.download = group + '-' + name + '-' + lang + '.png';
        a.click(); a.remove();
        status.textContent = t('Download started.', 'Téléchargement commencé.');
      } catch { status.textContent = t('The download could not start.', 'Le téléchargement n’a pas pu commencer.'); }
    });
    chartButton(t('Download chart rows (CSV)', 'Télécharger les lignes du graphique (CSV)'), () => {
      try {
        const rows = [[t('Chart title', 'Titre du graphique'), t('Context', 'Contexte'), t('Row', 'Ligne'), t('Percent', 'Pourcentage')]]
          .concat(chartRows.map(x => [title, context, x.label, isPct(x.value) ? x.value : '']));
        saveBlob(new Blob(['﻿' + rows.map(r => r.map(quote).join(',')).join('\r\n') + '\r\n'], {type: 'text/csv;charset=utf-8'}), `${group}-employees-${name}-chart-rows-${lang}.csv`, status);
      } catch { status.textContent = t('The download could not start.', 'Le téléchargement n’a pas pu commencer.'); }
    });
  }
  function sources(parent, keys) {
    const p = el('p', parent, t('Source: ', 'Source : '), 'bt-source');
    keys.forEach((k, i) => { if (i) p.append(' · '); const a = el('a', p, D.sources[k][lang]); a.href = D.sources[k]['url_' + lang]; });
  }
  function table(parent, caption, headers, rows, mark) {
    const box = el('div', parent, null, 'scroll-table bt-scroll');
    box.tabIndex = 0; box.setAttribute('role', 'region'); box.setAttribute('aria-label', caption);
    const tb = el('table', box, null, 'bt-wide');
    el('caption', tb, caption);
    const hr = el('tr', el('thead', tb));
    headers.forEach(h => { el('th', hr, h).scope = 'col'; });
    const body = el('tbody', tb);
    rows.forEach((cells, i) => { const tr = el('tr', body); if (mark && mark(i)) tr.className = 'bt-mark'; el('th', tr, cells[0]).scope = 'row'; cells.slice(1).forEach(c => el('td', tr, c)); });
  }
  const note = (p, text) => el('p', p, text, 'bt-note');
  const orgName = o => o[lang];
  const ps = () => D.orgs[0];
  const org = () => D.orgs.find(o => o.id === state.org) || D.orgs[1];
  const qIndex = id => D.questions.findIndex(q => q.id === id);
  const COMP = () => ({
    others: {label: t(`${W().o} in the organization`, `${cap(W().o)} de l’organisation`), short: t(`${W().os}, organization`, `${W().os}, organisation`)},
    all: {label: t('All respondents in the organization', 'Ensemble des répondants de l’organisation'), short: t('All, organization', 'Ensemble, organisation')},
    ps: {label: t(`${W().g} across the public service`, `${cap(W().g)} de l’ensemble de la fonction publique`), short: t(`${W().gs}, public service`, `${W().gs}, fonction publique`)},
  });
  const compValue = (o, i, comp) => comp === 'ps' ? ps().v[i][0] : comp === 'others' ? o.v[i][2] : o.v[i][1];
  function rowsFor(o, comp, theme = 'all') {
    return D.questions.map((q, i) => {
      const b = o.v[i][0], c = compValue(o, i, comp);
      if (!b || !c) return null;
      return {q, b: b[0], nb: b[1], c: c[0], nc: c[1], gap: b[0] - c[0]};
    }).filter(r => r && (theme === 'all' || r.q.theme === theme)).sort((a, b) => a.gap - b.gap || a.q.id.localeCompare(b.q.id));
  }
  function share() {
    const u = new URL(location.href);
    u.searchParams.set('lang', lang); u.searchParams.set('dept', state.org); u.searchParams.set('dq', state.q);
    u.searchParams.set('dccomp', state.comp); u.searchParams.set('dcsort', state.sort); u.searchParams.set('dctheme', state.theme); u.hash = 'dept-compare';
    return u.href;
  }
  const refocus = id => document.getElementById(id)?.focus();

  function draw() {
    fr = isFr(); lang = fr ? 'fr' : 'en';
    nf = new Intl.NumberFormat(fr ? 'fr-CA' : 'en-CA', {maximumFractionDigits: 1});
    if (!['all', 'ps', ...(hasOthers() ? ['others'] : [])].includes(state.comp)) state.comp = hasOthers() ? 'others' : 'all';
    if (!['gap', 'black', 'name'].includes(state.sort)) state.sort = 'gap';
    if (state.theme !== 'all' && !Object.hasOwn(D.themes, state.theme)) state.theme = 'all';
    const C = COMP();
    const local = hasOthers() ? 'others' : 'all';
    section.replaceChildren();
    el('h2', section, t('Compare departments and agencies', 'Comparer les ministères et organismes')).id = 'dept-compare-title';
    el('p', section, t(`Choose any organization to see where its ${low(W().g)}’ 2024 survey results differ most from ${hasOthers() ? low(W().o) : 'all respondents'} in the same organization or from ${low(W().g)} across the public service, with its representation and staffing survey results. Then compare every organization on one question.`,
      `Choisissez une organisation pour voir où les résultats du sondage de 2024 de ses ${W().g} diffèrent le plus de ceux ${hasOthers() ? 'des ' + W().o : 'de l’ensemble des répondants'} de la même organisation ou des ${W().g} de l’ensemble de la fonction publique, avec ses résultats de représentation et du sondage sur la dotation. Comparez ensuite toutes les organisations sur une question.`));
    const controls = el('div', section, null, 'bt-controls');
    const list = D.orgs.slice(1).slice().sort((a, b) => orgName(a).localeCompare(orgName(b), lang));
    const q24 = qIndex('Q24');
    if (!D.orgs.some(o => o.id === state.org && o.id !== '00')) state.org = list.reduce((m, o) => (o.v[q24][0]?.[1] || 0) > (m.v[q24][0]?.[1] || 0) ? o : m, list[0]).id;
    field(controls, 'dc-org', t('Organization', 'Organisation'), list.map(o => [o.id, orgName(o)]), state.org, v => { state.org = v; draw(); refocus('dc-org'); });
    const o = org();

    // Findings
    const vsLocal = rowsFor(o, local), vsPs = rowsFor(o, 'ps');
    const worse = vsLocal.filter(r => r.gap <= -READING_LINE), fw = vsPs.filter(r => r.gap <= -READING_LINE);
    const top = rs => rs.slice(0, 3).map(r => `${plain(r.q[lang])} (${pct(r.b)} ${t('compared with', 'contre')} ${pct(r.c)})`).join('; ');
    const items = [];
    items.push([t('Survey answers within the organization', 'Réponses au sondage au sein de l’organisation'),
      t(`At ${orgName(o)}, the share of positive responses from ${low(W().g)} was at least ${READING_LINE} percentage points lower than for ${low(C[local].label)} on ${worse.length} of ${vsLocal.length} questions.`,
        `La part de réponses positives des ${W().g} de ${orgName(o)} était inférieure d’au moins ${READING_LINE} points de pourcentage à celle ${hasOthers() ? 'des ' + W().o : 'de l’ensemble des répondants'} de l’organisation pour ${worse.length} des ${vsLocal.length} questions.`) +
      (worse.length ? t(' Largest: ', ' Les plus grands écarts : ') + top(worse) + '.' : '')]);
    items.push([t('Compared with the same group across the public service', 'Comparaison avec le même groupe dans l’ensemble de la fonction publique'),
      t(`Results were ${READING_LINE} points or more less positive than for ${low(W().g)} across the public service on ${fw.length} of ${vsPs.length} questions.`, `Les résultats étaient moins favorables, par ${READING_LINE} points ou plus, que ceux des ${W().g} de l’ensemble de la fonction publique pour ${fw.length} des ${vsPs.length} questions.`) +
      (fw.length ? t(' Largest: ', ' Les plus grands écarts : ') + top(fw) + '.' : '')]);
    const otherYes = i => hasOthers() ? o.yesOther[i]?.[0] : o.yesAll[i]?.[0];
    const otherYesLabel = hasOthers() ? t(low(W().o) + ' in the organization', W().o + ' de l’organisation') : t('all respondents in the organization', 'répondants de l’organisation dans leur ensemble');
    items.push([t('Reported harassment and discrimination', 'Harcèlement et discrimination déclarés'),
      t(`Harassment (Q58): ${pct(o.yes[0]?.[0])} of ${low(W().g)}, ${pct(otherYes(0))} of ${otherYesLabel}, ${pct(ps().yes[0]?.[0])} of ${low(W().g)} across the public service. Discrimination (Q65): ${pct(o.yes[1]?.[0])}, ${pct(otherYes(1))} and ${pct(ps().yes[1]?.[0])}.`,
        `Harcèlement (Q58) : ${pct(o.yes[0]?.[0])} des ${W().g}, ${pct(otherYes(0))} des ${otherYesLabel}, ${pct(ps().yes[0]?.[0])} des ${W().g} de l’ensemble de la fonction publique. Discrimination (Q65) : ${pct(o.yes[1]?.[0])}, ${pct(otherYes(1))} et ${pct(ps().yes[1]?.[0])}.`)]);
    if (Object.keys(D.orgs[0].snps).length) {
      const sb = o.snps.STA_14A;
      items.push([t('Staffing survey, 2025', 'Sondage sur la dotation, 2025'), sb
        ? t(`${pct(sb[0])} of ${low(W().g)} reported bias or a barrier in a staffing process, compared with ${pct(hasOthers() ? sb[4] : sb[2])} of ${hasOthers() ? low(W().o) : 'all respondents'} in the organization and ${pct(ps().snps.STA_14A?.[0])} of ${low(W().g)} across the public service.`,
          `${pct(sb[0])} des ${W().g} ont déclaré un préjugé ou un obstacle dans un processus de dotation, contre ${pct(hasOthers() ? sb[4] : sb[2])} des ${hasOthers() ? W().o : 'répondants dans leur ensemble'} de l’organisation et ${pct(ps().snps.STA_14A?.[0])} des ${W().g} de l’ensemble de la fonction publique.`)
        : t(`No 2025 staffing survey result for ${low(W().g)} is published for this organization.`, `Aucun résultat du sondage sur la dotation de 2025 n’est publié pour les ${W().g} de cette organisation.`)]);
    }
    const rep = o.tbs.at(-1), prep = ps().tbs.find(r => r[0] === rep?.[0]);
    items.push([t('Representation', 'Représentation'), rep && isPct(rep[3])
      ? t(`${W().people} were ${pct(rep[3])} of staff counted for employment equity on March 31, ${rep[0]}${isPct(rep[4]) ? `, against a workforce availability estimate of ${pct(rep[4])} for this organization` : ''}. Across the core public administration: ${pct(prep?.[3])}.`,
        `Les ${W().people} représentaient ${pct(rep[3])} de l’effectif visé par l’équité en matière d’emploi au 31 mars ${rep[0]}${isPct(rep[4]) ? `, pour une disponibilité estimée de ${pct(rep[4])} dans cette organisation` : ''}. Dans l’administration publique centrale : ${pct(prep?.[3])}.`)
      : t('Representation is not published for this organization in the Treasury Board series used here, which covers the core public administration.', 'La représentation n’est pas publiée pour cette organisation dans la série du Conseil du Trésor utilisée ici, qui porte sur l’administration publique centrale.')]);
    const listEl = el('ol', section, null, 'bt-signal-list');
    for (const [h, p] of items) { const li = el('li', listEl); el('h3', li, h); el('p', li, p); }
    note(section, (hasOthers() ? '' : t('“All respondents in the organization” includes the group, because the published organization files do not separate the other respondents for this group. ', '« L’ensemble des répondants de l’organisation » comprend le groupe, car les fichiers publiés par organisation ne distinguent pas les autres répondants pour ce groupe. ')) +
      t(`The ${READING_LINE}-point line is a reading aid, not a significance test. Small organizations have few respondents in the group; check the response counts.`, `Le seuil de ${READING_LINE} points sert de repère de lecture; ce n’est pas un test de signification. Les petites organisations comptent peu de répondants du groupe; vérifiez le nombre de réponses.`));
    const copyRow = el('div', section, null, 'bt-actions');
    const copy = el('button', copyRow, t('Copy a link to this organization', 'Copier un lien vers cette organisation'), 'bt-download');
    copy.type = 'button';
    const status = el('p', null, '', 'bt-status'); status.setAttribute('role', 'status');
    copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(share()); status.textContent = t('Link copied.', 'Lien copié.'); } catch { status.textContent = share(); } });
    if (o.id === '17') { const a = el('a', copyRow, W().iscText); a.href = new URL(W().isc, site).href; }
    copyRow.append(status);
    sources(section, ['pses', ...(Object.keys(D.orgs[0].snps).length ? ['snps-2025'] : []), ...(D.orgs.some(x => x.tbs.some(r => isPct(r[4]))) ? ['tbs-representation'] : ['tbs-subgroups'])]);

    // Largest gaps in one organization
    const block = el('div', section, null, 'bt-block');
    block.id = 'dc-gaps';
    el('h3', block, t('Largest survey gaps in this organization', 'Plus grands écarts au sondage dans cette organisation'));
    const c2 = el('div', block, null, 'bt-controls');
    const comps = (hasOthers() ? ['others'] : []).concat(['all', 'ps']);
    field(c2, 'dc-comp', t('Compare with', 'Comparer avec'), comps.map(k => [k, C[k].label]), state.comp, v => { state.comp = v; draw(); refocus('dc-comp'); });
    field(c2, 'dc-theme', t('Topic', 'Thème'), [['all', t('All topics', 'Tous les thèmes')], ...Object.entries(D.themes).map(([id, n]) => [id, n[lang]])], state.theme, v => { state.theme = v; draw(); refocus('dc-theme'); });
    const rows = rowsFor(o, state.comp, state.theme);
    const shown = rows.filter(r => r.gap < 0).slice(0, 15);
    if (shown.length) comparisonChart(block,
      t('2024 employee survey: largest gaps for ' + orgName(o), 'Sondage auprès des fonctionnaires de 2024 : plus grands écarts pour ' + orgName(o)),
      t('First five questions with the largest unfavourable gaps. The table below includes up to 15; the CSV includes all comparable questions in the selected topic.', 'Cinq questions présentant les plus grands écarts défavorables. Le tableau ci-dessous en présente jusqu’à 15; le CSV comprend toutes les questions comparables du thème sélectionné.'),
      cap(W().g), C[state.comp].label,
      shown.slice(0, 5).map(r => ({label: plain(r.q[lang]) + ' · ' + r.q['means_' + lang], a: r.b, b: r.c})), 'gaps-' + o.id);
    if (shown.length) table(block, t('The 15 largest gaps where the group was less positive', 'Les 15 plus grands écarts défavorables au groupe'),
      [t('Question', 'Question'), t('What is counted', 'Ce qui est mesuré'), t(`${W().gs}, organization`, `${W().gs}, organisation`), C[state.comp].short, t('Difference (points)', 'Écart (points)'), t('Group responses (rounded)', 'Réponses du groupe (arrondies)')],
      shown.map(r => [r.q.id + ' · ' + plain(r.q[lang]), r.q['means_' + lang], pct(r.b), pct(r.c), pts(r.gap), int(r.nb)]), i => shown[i].gap <= -READING_LINE);
    else el('p', block, rows.length ? t('No question in this selection shows the group as less positive.', 'Aucune question de cette sélection ne montre de résultat moins favorable pour le groupe.') : t('No comparable published results for this selection.', 'Aucun résultat comparable publié pour cette sélection.'));
    const a2 = el('div', block, null, 'bt-actions');
    csvButton(a2, t('Download comparable questions in the selected topic (CSV)', 'Télécharger les questions comparables du thème sélectionné (CSV)'), 'survey-' + o.id, () =>
      [[t('Organization', 'Organisation'), t('Question code', 'Code de la question'), t('Question', 'Question'), t('What is counted', 'Ce qui est mesuré'), cap(W().g) + ' (%)', t('Group responses (rounded)', 'Réponses du groupe (arrondies)'), C[state.comp].label + ' (%)', t('Comparison responses (rounded)', 'Réponses, comparaison (arrondies)'), t('Difference (percentage points)', 'Écart (points de pourcentage)')]]
        .concat(rows.map(r => [orgName(o), r.q.id, plain(r.q[lang]), r.q['means_' + lang], r.b, r.nb, r.c, r.nc, r.gap])));
    sources(block, ['pses']);

    // Every organization on one question
    const cross = el('div', section, null, 'bt-block');
    cross.id = 'dc-cross';
    el('h3', cross, t('Every organization on one question', 'Toutes les organisations sur une question'));
    const c3 = el('div', cross, null, 'bt-controls');
    const qs = el('div', c3, null, 'bt-field');
    el('label', qs, t('Survey question', 'Question du sondage')).htmlFor = 'dc-q';
    const sel = el('select', qs); sel.id = 'dc-q';
    for (const [id, n] of Object.entries(D.themes)) { const list2 = D.questions.filter(q => q.theme === id); if (!list2.length) continue; const og = el('optgroup', sel); og.label = n[lang]; for (const q of list2) og.append(new Option(q.id + ' · ' + plain(q[lang]), q.id)); }
    if (qIndex(state.q) >= 0) sel.value = state.q; else state.q = sel.value;
    sel.addEventListener('change', () => { state.q = sel.value; draw(); refocus('dc-q'); });
    field(c3, 'dc-sort', t('Order by', 'Trier selon'), [['gap', t('Gap within the organization, largest first', 'Écart au sein de l’organisation, du plus grand au plus petit')], ['black', t('Group result, lowest first', 'Résultat du groupe, du plus bas au plus haut')], ['name', t('Name', 'Nom')]], state.sort, v => { state.sort = v; draw(); refocus('dc-sort'); });
    const qi = qIndex(state.q), q = D.questions[qi];
    el('p', cross, t('What is counted: ', 'Ce qui est mesuré : ') + q['means_' + lang] + '.' + (q['gate_' + lang] ? ' ' + q['gate_' + lang] + '.' : ''), 'bt-note');
    const all = D.orgs.map(x => ({o: x, b: x.v[qi][0], a: compValue(x, qi, local)})).filter(x => x.b && x.a).map(x => ({...x, gap: x.b[0] - x.a[0]}));
    const psRow = all.find(x => x.o.id === '00');
    const orgs2 = all.filter(x => x.o.id !== '00').sort(state.sort === 'gap' ? (a, b) => a.gap - b.gap : state.sort === 'black' ? (a, b) => a.b[0] - b.b[0] : (a, b) => orgName(a.o).localeCompare(orgName(b.o), lang));
    el('p', cross, t(`${orgs2.length} organizations have both published comparison results for ${low(W().g)} on ${q.id}. Across the public service: ${pct(psRow?.b[0])} of ${low(W().g)} and ${pct(psRow?.a[0])} of ${hasOthers() ? low(W().o) : 'all respondents'}.`,
      `${orgs2.length} organisations ont les deux résultats publiés nécessaires à la comparaison pour les ${W().g} à la question ${q.id}. Dans l’ensemble de la fonction publique : ${pct(psRow?.b[0])} des ${W().g} et ${pct(psRow?.a[0])} des ${hasOthers() ? W().o : 'répondants dans leur ensemble'}.`), 'bt-summary');
    const chartOrgs = orgs2.slice(0, 6);
    const selected = orgs2.find(x => x.o.id === state.org);
    if (selected && !chartOrgs.includes(selected)) chartOrgs.push(selected);
    if (psRow) chartOrgs.unshift(psRow);
    if (chartOrgs.length) comparisonChart(cross,
      t('2024 employee survey: ', 'Sondage auprès des fonctionnaires de 2024 : ') + plain(q[lang]),
      q['means_' + lang] + '. ' + t('Public service comparator where available, first six organizations in the selected order, and your selected organization if available. All comparable organizations remain in the table and CSV.', 'Comparateur de la fonction publique si disponible, six premières organisations selon le tri sélectionné et votre organisation si disponible. Toutes les organisations comparables figurent dans le tableau et le CSV.'),
      cap(W().g), hasOthers() ? cap(W().o) : t('All respondents', 'Ensemble des répondants'),
      chartOrgs.map(x => ({label: orgName(x.o), a: x.b[0], b: x.a[0]})), 'question-' + q.id);
    table(cross, q.id + ' · ' + t('the group and the comparison, by organization, 2024', 'le groupe et la comparaison, par organisation, 2024'),
      [t('Organization', 'Organisation'), cap(W().g), C[local].short, t('Difference (points)', 'Écart (points)'), t('Group responses (rounded)', 'Réponses du groupe (arrondies)')],
      orgs2.map(x => [orgName(x.o), pct(x.b[0]), pct(x.a[0]), pts(x.gap), int(x.b[1])]), i => orgs2[i].o.id === state.org);
    const a3 = el('div', cross, null, 'bt-actions');
    csvButton(a3, t('Download this question for every organization (CSV)', 'Télécharger cette question pour toutes les organisations (CSV)'), 'question-' + q.id, () =>
      [[t('Organization', 'Organisation'), t('Question code', 'Code de la question'), t('What is counted', 'Ce qui est mesuré'), cap(W().g) + ' (%)', t('Group responses (rounded)', 'Réponses du groupe (arrondies)'), C[local].label + ' (%)', t('Comparison responses (rounded)', 'Réponses, comparaison (arrondies)'), t('Difference (percentage points)', 'Écart (points de pourcentage)')]]
        .concat(all.map(x => [orgName(x.o), q.id, q['means_' + lang], x.b[0], x.b[1], x.a[0], x.a[1], x.gap])));
    note(cross, t('Organizations differ in size and in the work they do. Results based on few respondents can change a lot from one survey to the next. Use this view to choose where to look more closely, not to rank organizations.',
      'Les organisations diffèrent par leur taille et la nature de leur travail. Les résultats fondés sur peu de répondants peuvent beaucoup varier d’un sondage à l’autre. Utilisez cette vue pour choisir où regarder de plus près, et non pour classer les organisations.'));
    sources(cross, ['pses']);

    // Representation and staffing survey across organizations
    const rep2 = el('div', section, null, 'bt-block');
    rep2.id = 'dc-representation';
    const withSnps = Object.keys(D.orgs[0].snps).length > 0;
    const withWfa = D.orgs.some(x => x.tbs.some(r => isPct(r[4])));
    el('h3', rep2, withSnps ? t('Representation and staffing survey results, every organization', 'Représentation et sondage sur la dotation, toutes les organisations') : t('Representation, every organization', 'Représentation, toutes les organisations'));
    const repRows = D.orgs.slice(1).filter(x => x.tbs.length || Object.keys(x.snps).length).sort((a, b) => orgName(a).localeCompare(orgName(b), lang));
    const last = x => x.tbs.find(r => r[0] === 2025), first = x => x.tbs.find(r => r[0] === 2021);
    const head = [t('Organization', 'Organisation'), t('Share, 2025', 'Part, 2025')].concat(withWfa ? [t('Availability', 'Disponibilité'), t('Share minus availability (points)', 'Part moins disponibilité (points)')] : []).concat([t('Change from 2021 to 2025 (points)', 'Variation de 2021 à 2025 (points)')])
      .concat(withSnps ? [t('Staffing bias or barrier, group (2025)', 'Préjugé ou obstacle à la dotation, groupe (2025)'), hasOthers() ? t('Same, others', 'Idem, autres') : t('Same, all respondents', 'Idem, ensemble des répondants')] : []);
    table(rep2, withSnps ? t('Representation (core public administration) and 2025 staffing barriers, by organization', 'Représentation (administration publique centrale) et obstacles à la dotation en 2025, par organisation') : t('Representation (core public administration), by organization', 'Représentation (administration publique centrale), par organisation'), head,
      repRows.map(x => {
        const l = last(x), f = first(x);
        return [orgName(x), l ? pct(l[3]) : na()].concat(withWfa ? [l ? pct(l[4]) : na(), l && isPct(l[3]) && isPct(l[4]) ? pts(Math.round((l[3] - l[4]) * 10) / 10) : na()] : [])
          .concat([l && f && isPct(l[3]) && isPct(f[3]) ? pts(Math.round((l[3] - f[3]) * 10) / 10) : na()])
          .concat(withSnps ? [pct(x.snps.STA_14A?.[0]), pct(hasOthers() ? x.snps.STA_14A?.[4] : x.snps.STA_14A?.[2])] : []);
      }), i => repRows[i].id === state.org);
    const a4 = el('div', rep2, null, 'bt-actions');
    csvButton(a4, t('Download all published years and staffing measures (CSV)', 'Télécharger toutes les années et mesures de dotation publiées (CSV)'), 'representation-staffing', () => {
      const out = [[t('Organization', 'Organisation'), t('Source', 'Source'), t('Year', 'Année'), t('Measure', 'Mesure'), t('Group (%)', 'Groupe (%)'), t('Group count or weighted base', 'Nombre ou base pondérée du groupe'), t('All (%)', 'Ensemble (%)'), t('Population or weighted base', 'Population ou base pondérée'), t('Others (%)', 'Autres (%)'), t('Workforce availability (%)', 'Disponibilité (%)')]];
      for (const x of D.orgs) {
        for (const r of x.tbs) out.push([orgName(x), 'TBS', r[0], t('Share of staff counted for employment equity', 'Part de l’effectif visé'), r[3], r[1], '', r[2], '', r[4] ?? '']);
        for (const [code, v] of Object.entries(x.snps)) out.push([orgName(x), 'SNPS', 2025, code + ' ' + D.snpsMeasures[code][lang], v[0], v[1], v[2] ?? '', v[3] ?? '', v[4] ?? '', '']);
      }
      return out;
    });
    note(rep2, t('Treasury Board representation covers the core public administration, so separate employers such as the Canada Revenue Agency are not in it. Each availability estimate is specific to its organization. Staffing survey results are weighted estimates. “Not published” means the source does not publish a value.',
      'La représentation selon le Conseil du Trésor porte sur l’administration publique centrale; les employeurs distincts comme l’Agence du revenu du Canada n’y figurent pas. Chaque estimation de disponibilité est propre à son organisation. Les résultats du sondage sur la dotation sont des estimations pondérées. « Non publié » signifie que la source ne publie pas de valeur.'));
    sources(rep2, (withWfa ? ['tbs-representation'] : ['tbs-subgroups']).concat(withSnps ? ['snps-2025'] : []));
  }

  function place() {
    if (!D) return;
    if (!section) {
      section = document.createElement('section');
      section.id = 'dept-compare';
      section.className = 'bt-section gt-section';
      section.setAttribute('aria-labelledby', 'dept-compare-title');
      section.dataset.noVisual = '';
    }
    if (section.isConnected && isFr() === fr && section.childElementCount) return;
    if (!section.isConnected) {
      const after = script.dataset.after && document.querySelector(script.dataset.after);
      const before = script.dataset.before && document.querySelector(script.dataset.before);
      if (before) before.parentNode.insertBefore(section, before);
      else if (after) after.after(section);
      else (document.querySelector('main') || document.body).append(section);
    }
    navLink();
    draw();
  }
  // Optional: data-nav-after names a link in the page's own section menu; the new section's link goes after it.
  function navLink() {
    const anchor = script.dataset.navAfter && document.querySelector(script.dataset.navAfter);
    if (!anchor || document.querySelector('a[data-dc-nav]')) return;
    const item = anchor.closest('li');
    const a = document.createElement('a');
    a.href = '#dept-compare';
    a.dataset.dcNav = '';
    a.innerHTML = '<span class="en">Compare one organization</span><span class="fr" lang="fr-CA">Comparer une organisation</span>';
    if (item) { const li = document.createElement('li'); li.append(a); item.after(li); } else anchor.after(a);
  }
  document.body.classList.add('gt-root');
  fetch(new URL(script.dataset.src, document.baseURI))
    .then(r => { if (!r.ok) throw Error('Data unavailable'); return r.json(); })
    .then(data => {
      if (data.group !== group) throw Error('Unexpected data');
      D = data;
      place();
      const host = document.querySelector('main') || document.body;
      new MutationObserver(() => place()).observe(host, {childList: true});
      new MutationObserver(() => place()).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
    })
    .catch(() => {
      if (section?.isConnected) return;
      const host = document.querySelector('main') || document.body;
      const message = el('p', host, t('Department comparison data could not be loaded. The other evidence on this page remains available. Reload the page to try again.', 'Les données de comparaison des ministères n’ont pas pu être chargées. Les autres données de cette page restent accessibles. Rechargez la page pour réessayer.'), 'bt-note');
      message.setAttribute('role', 'status');
    });
})();
