/* Compare Black employees' published results in any federal organization.
   Data: data/black-department-compare.json, built by scripts/build-black-department-compare.py
   from files already on this site. Differences are calculated here from published rounded
   percentages. The page re-renders its own content when the language changes, so this
   section re-inserts itself when it is removed. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const READING_LINE = 5;
  const isFr = () => document.documentElement.lang.toLowerCase().startsWith('fr');
  let fr = isFr(), lang = fr ? 'fr' : 'en';
  const t = (en, francais) => fr ? francais : en;
  let nf = new Intl.NumberFormat('en-CA', {maximumFractionDigits: 1});
  const na = () => t('Not published', 'Non publié');
  const isPct = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100;
  const pct = v => isPct(v) ? nf.format(v) + (fr ? ' %' : '%') : na();
  const int = v => Number.isInteger(v) && v >= 0 ? nf.format(v) : na();
  const pts = v => typeof v === 'number' && Number.isFinite(v) ? (v > 0 ? '+' : v < 0 ? '−' : '') + nf.format(Math.abs(v)) : na();
  const plain = s => String(s).replace(/^Question\s+[0-9A-Za-z_]+\.\s*/u, '').trim();
  const params = new URLSearchParams(location.search);
  const state = {org: params.get('dept') || '', q: params.get('dq') || 'Q24', comp: 'all', sort: 'gap', theme: 'all'};
  let D, section;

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
  function csvButton(parent, label, name, rowsFn) {
    const b = el('button', parent, label, 'bt-download');
    b.type = 'button';
    b.addEventListener('click', () => {
      const href = URL.createObjectURL(new Blob(['﻿' + rowsFn().map(r => r.map(quote).join(',')).join('\r\n') + '\r\n'], {type: 'text/csv;charset=utf-8'}));
      const a = el('a', document.body); a.href = href; a.download = `black-employees-${name}-${lang}.csv`; a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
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
  // For one organization: Black result, comparison result, gap, responses.
  function rowsFor(o, comp) {
    return D.questions.map((q, i) => {
      const b = o.v[i][0], c = comp === 'ps' ? ps().v[i][0] : o.v[i][1];
      if (!b || !c) return null;
      return {q, b: b[0], nb: b[1], c: c[0], nc: c[1], gap: b[0] - c[0]};
    }).filter(r => r && (state.theme === 'all' || r.q.theme === state.theme)).sort((a, b) => a.gap - b.gap || a.q.id.localeCompare(b.q.id));
  }
  function share() {
    const u = new URL(location.href);
    u.searchParams.set('lang', lang); u.searchParams.set('dept', state.org); u.searchParams.set('dq', state.q); u.hash = 'dept-compare';
    return u.href;
  }

  function draw() {
    fr = isFr(); lang = fr ? 'fr' : 'en';
    nf = new Intl.NumberFormat(fr ? 'fr-CA' : 'en-CA', {maximumFractionDigits: 1});
    section.replaceChildren();
    el('h2', section, t('Compare departments and agencies', 'Comparer les ministères et organismes')).id = 'dept-compare-title';
    el('p', section, t('Choose any organization to see where its Black respondents’ 2024 survey results differ most from all respondents in the same organization or from Black respondents across the public service, with its representation and staffing survey results. Then compare every organization on one question.',
      'Choisissez une organisation pour voir où les résultats du sondage de 2024 de ses répondants noirs diffèrent le plus de ceux de l’ensemble des répondants de la même organisation ou des répondants noirs de l’ensemble de la fonction publique, avec ses résultats de représentation et du sondage sur la dotation. Comparez ensuite toutes les organisations sur une question.'));
    const controls = el('div', section, null, 'bt-controls');
    const list = D.orgs.slice(1).slice().sort((a, b) => orgName(a).localeCompare(orgName(b), lang));
    if (!state.org) state.org = list.reduce((m, o) => (o.v[qIndex('Q24')][0]?.[1] || 0) > (m.v[qIndex('Q24')][0]?.[1] || 0) ? o : m, list[0]).id;
    field(controls, 'dc-org', t('Organization', 'Organisation'), list.map(o => [o.id, orgName(o)]), state.org, v => { state.org = v; draw(); document.getElementById('dc-org')?.focus(); });
    const o = org();

    // Findings
    const vsAll = rowsFor(o, 'all'), vsPs = rowsFor(o, 'ps');
    const items = [];
    const worse = vsAll.filter(r => r.gap <= -READING_LINE);
    items.push([t('Survey answers within the organization', 'Réponses au sondage au sein de l’organisation'),
      t(`Black respondents at ${orgName(o)} gave the most positive answer at least ${READING_LINE} points less often than all respondents in the organization on ${worse.length} of ${vsAll.length} questions.`,
        `Les répondants noirs de ${orgName(o)} ont donné la réponse la plus favorable au moins ${READING_LINE} points moins souvent que l’ensemble des répondants de l’organisation pour ${worse.length} des ${vsAll.length} questions.`) +
      (worse.length ? t(' Largest: ', ' Les plus grands écarts : ') + worse.slice(0, 3).map(r => `${r.q.id} (${pct(r.b)} ${t('compared with', 'contre')} ${pct(r.c)})`).join('; ') + '.' : '')]);
    const fw = vsPs.filter(r => r.gap <= -READING_LINE);
    items.push([t('Compared with Black respondents across the public service', 'Comparaison avec les répondants noirs de l’ensemble de la fonction publique'),
      t(`Results were ${READING_LINE} points or more less positive than for Black respondents across the public service on ${fw.length} of ${vsPs.length} questions.`, `Les résultats étaient moins favorables, par ${READING_LINE} points ou plus, que ceux des répondants noirs de l’ensemble de la fonction publique pour ${fw.length} des ${vsPs.length} questions.`) +
      (fw.length ? t(' Largest: ', ' Les plus grands écarts : ') + fw.slice(0, 3).map(r => `${r.q.id} (${pct(r.b)} ${t('compared with', 'contre')} ${pct(r.c)})`).join('; ') + '.' : '')]);
    items.push([t('Reported harassment and discrimination', 'Harcèlement et discrimination déclarés'),
      t(`Harassment (Q58): ${pct(o.yes[0]?.[0])} of Black respondents, ${pct(o.yesAll[0]?.[0])} of all respondents in the organization, ${pct(ps().yes[0]?.[0])} of Black respondents across the public service. Discrimination (Q65): ${pct(o.yes[1]?.[0])}, ${pct(o.yesAll[1]?.[0])} and ${pct(ps().yes[1]?.[0])}.`,
        `Harcèlement (Q58) : ${pct(o.yes[0]?.[0])} des répondants noirs, ${pct(o.yesAll[0]?.[0])} de l’ensemble des répondants de l’organisation, ${pct(ps().yes[0]?.[0])} des répondants noirs de l’ensemble de la fonction publique. Discrimination (Q65) : ${pct(o.yes[1]?.[0])}, ${pct(o.yesAll[1]?.[0])} et ${pct(ps().yes[1]?.[0])}.`)]);
    const sb = o.snps.STA_14A;
    items.push([t('Staffing survey, 2025', 'Sondage sur la dotation, 2025'), sb
      ? t(`${pct(sb[0])} of Black respondents reported bias or a barrier in a staffing process, compared with ${pct(sb[2])} of all respondents in the organization and ${pct(ps().snps.STA_14A?.[0])} of Black respondents across the public service.`, `${pct(sb[0])} des répondants noirs ont déclaré un préjugé ou un obstacle dans un processus de dotation, contre ${pct(sb[2])} de l’ensemble des répondants de l’organisation et ${pct(ps().snps.STA_14A?.[0])} des répondants noirs de l’ensemble de la fonction publique.`)
      : t('No 2025 staffing survey result for Black respondents is published for this organization.', 'Aucun résultat du sondage sur la dotation de 2025 n’est publié pour les répondants noirs de cette organisation.')]);
    const rep = o.tbs.at(-1), prep = ps().tbs.find(r => r[0] === rep?.[0]);
    items.push([t('Representation', 'Représentation'), rep && isPct(rep[3])
      ? t(`Black employees were ${pct(rep[3])} of staff counted for employment equity on March 31, ${rep[0]}, compared with ${pct(prep?.[3])} across the core public administration.`, `Les employés noirs représentaient ${pct(rep[3])} de l’effectif visé par l’équité en matière d’emploi au 31 mars ${rep[0]}, contre ${pct(prep?.[3])} dans l’administration publique centrale.`)
      : t('Black representation is not published for this organization in the Treasury Board series used here, which covers the core public administration.', 'La représentation des personnes noires n’est pas publiée pour cette organisation dans la série du Conseil du Trésor utilisée ici, qui porte sur l’administration publique centrale.')]);
    const listEl = el('ol', section, null, 'bt-signal-list');
    for (const [h, p] of items) { const li = el('li', listEl); el('h3', li, h); el('p', li, p); }
    note(section, t(`“All respondents in the organization” includes Black respondents, so the published files do not allow a comparison with non-Black respondents at this level. The ${READING_LINE}-point line is a reading aid, not a significance test. Small organizations have few Black respondents; check the response counts.`,
      `« L’ensemble des répondants de l’organisation » comprend les répondants noirs; les fichiers publiés ne permettent donc pas de comparaison avec les répondants non noirs à ce niveau. Le seuil de ${READING_LINE} points sert de repère de lecture; ce n’est pas un test de signification. Les petites organisations comptent peu de répondants noirs; vérifiez le nombre de réponses.`));
    const copyRow = el('div', section, null, 'bt-actions');
    const copy = el('button', copyRow, t('Copy a link to this organization', 'Copier un lien vers cette organisation'), 'bt-download');
    copy.type = 'button';
    const status = el('p', null, '', 'bt-status'); status.setAttribute('role', 'status');
    copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(share()); status.textContent = t('Link copied.', 'Lien copié.'); } catch { status.textContent = share(); } });
    if (o.id === '17') { const a = el('a', copyRow, t('Full ISC evidence for Black employees', 'Données complètes de SAC sur le personnel noir')); a.href = '../../isc/black-employees/' + (fr ? 'fr.html' : ''); }
    copyRow.append(status);

    // Gap table for the organization
    const block = el('div', section, null, 'bt-block');
    block.id = 'dc-gaps';
    el('h3', block, t('Largest survey gaps in this organization', 'Plus grands écarts au sondage dans cette organisation'));
    const c2 = el('div', block, null, 'bt-controls');
    field(c2, 'dc-comp', t('Compare Black respondents with', 'Comparer les répondants noirs avec'), [['all', t('All respondents in the organization', 'Ensemble des répondants de l’organisation')], ['ps', t('Black respondents across the public service', 'Répondants noirs de l’ensemble de la fonction publique')]], state.comp, v => { state.comp = v; draw(); document.getElementById('dc-comp')?.focus(); });
    field(c2, 'dc-theme', t('Topic', 'Thème'), [['all', t('All topics', 'Tous les thèmes')], ...Object.entries(D.themes).map(([id, n]) => [id, n[lang]])], state.theme, v => { state.theme = v; draw(); document.getElementById('dc-theme')?.focus(); });
    const rows = rowsFor(o, state.comp);
    const shown = rows.filter(r => r.gap < 0).slice(0, 15);
    const compLabel = state.comp === 'ps' ? t('Black, public service', 'Noirs, fonction publique') : t('All, organization', 'Ensemble, organisation');
    if (shown.length) table(block, t('The 15 largest gaps where Black respondents were less positive', 'Les 15 plus grands écarts défavorables aux répondants noirs'),
      [t('Question', 'Question'), t('What is counted', 'Ce qui est mesuré'), t('Black, organization', 'Noirs, organisation'), compLabel, t('Difference (points)', 'Écart (points)'), t('Black responses (rounded)', 'Réponses, noirs (arrondies)')],
      shown.map(r => [r.q.id + ' · ' + plain(r.q[lang]), r.q['means_' + lang], pct(r.b), pct(r.c), pts(r.gap), int(r.nb)]), i => shown[i].gap <= -READING_LINE);
    else el('p', block, t('No question in this selection shows Black respondents as less positive.', 'Aucune question de cette sélection ne montre de résultat moins favorable pour les répondants noirs.'));
    const a2 = el('div', block, null, 'bt-actions');
    csvButton(a2, t('Download every question for this organization (CSV)', 'Télécharger toutes les questions de cette organisation (CSV)'), 'survey-' + o.id, () =>
      [[t('Organization', 'Organisation'), t('Question code', 'Code de la question'), t('Question', 'Question'), t('What is counted', 'Ce qui est mesuré'), t('Black respondents (%)', 'Répondants noirs (%)'), t('Black responses (rounded)', 'Réponses, noirs (arrondies)'), compLabel + ' (%)', t('Comparison responses (rounded)', 'Réponses, comparaison (arrondies)'), t('Difference (percentage points)', 'Écart (points de pourcentage)')]]
        .concat(rows.map(r => [orgName(o), r.q.id, plain(r.q[lang]), r.q['means_' + lang], r.b, r.nb, r.c, r.nc, r.gap])));
    sources(block, ['pses']);

    // Every organization on one question
    const cross = el('div', section, null, 'bt-block');
    cross.id = 'dc-cross';
    el('h3', cross, t('Every organization on one question', 'Toutes les organisations sur une question'));
    const c3 = el('div', cross, null, 'bt-controls');
    const groups = Object.entries(D.themes).map(([id, n]) => [n[lang], D.questions.filter(q => q.theme === id)]);
    const qs = el('div', c3, null, 'bt-field');
    el('label', qs, t('Survey question', 'Question du sondage')).htmlFor = 'dc-q';
    const sel = el('select', qs); sel.id = 'dc-q';
    for (const [label, list2] of groups) { if (!list2.length) continue; const og = el('optgroup', sel); og.label = label; for (const q of list2) og.append(new Option(q.id + ' · ' + plain(q[lang]), q.id)); }
    if (qIndex(state.q) >= 0) sel.value = state.q;
    sel.addEventListener('change', () => { state.q = sel.value; draw(); document.getElementById('dc-q')?.focus(); });
    field(c3, 'dc-sort', t('Order by', 'Trier selon'), [['gap', t('Gap within the organization, largest first', 'Écart au sein de l’organisation, du plus grand au plus petit')], ['black', t('Black respondents’ result, lowest first', 'Résultat des répondants noirs, du plus bas au plus haut')], ['name', t('Name', 'Nom')]], state.sort, v => { state.sort = v; draw(); document.getElementById('dc-sort')?.focus(); });
    const qi = qIndex(state.q), q = D.questions[qi];
    el('p', cross, t('What is counted: ', 'Ce qui est mesuré : ') + q['means_' + lang] + '.' + (q['gate_' + lang] ? ' ' + q['gate_' + lang] + '.' : ''), 'bt-note');
    const all = D.orgs.map(x => ({o: x, b: x.v[qi][0], a: x.v[qi][1]})).filter(x => x.b && x.a).map(x => ({...x, gap: x.b[0] - x.a[0]}));
    const psRow = all.find(x => x.o.id === '00');
    const orgs2 = all.filter(x => x.o.id !== '00').sort(state.sort === 'gap' ? (a, b) => a.gap - b.gap : state.sort === 'black' ? (a, b) => a.b[0] - b.b[0] : (a, b) => orgName(a.o).localeCompare(orgName(b.o), lang));
    el('p', cross, t(`${orgs2.length} organizations have a published result for Black respondents on ${q.id}. Across the public service: ${pct(psRow?.b[0])} of Black respondents and ${pct(psRow?.a[0])} of all respondents.`, `${orgs2.length} organisations ont un résultat publié pour les répondants noirs à la question ${q.id}. Dans l’ensemble de la fonction publique : ${pct(psRow?.b[0])} des répondants noirs et ${pct(psRow?.a[0])} de l’ensemble des répondants.`), 'bt-summary');
    table(cross, q.id + ' · ' + t('Black respondents and all respondents, by organization, 2024', 'Répondants noirs et ensemble des répondants, par organisation, 2024'),
      [t('Organization', 'Organisation'), t('Black respondents', 'Répondants noirs'), t('All respondents', 'Ensemble des répondants'), t('Difference (points)', 'Écart (points)'), t('Black responses (rounded)', 'Réponses, noirs (arrondies)')],
      orgs2.map(x => [orgName(x.o), pct(x.b[0]), pct(x.a[0]), pts(x.gap), int(x.b[1])]), i => orgs2[i].o.id === state.org);
    const a3 = el('div', cross, null, 'bt-actions');
    csvButton(a3, t('Download this question for every organization (CSV)', 'Télécharger cette question pour toutes les organisations (CSV)'), 'question-' + q.id, () =>
      [[t('Organization', 'Organisation'), t('Question code', 'Code de la question'), t('What is counted', 'Ce qui est mesuré'), t('Black respondents (%)', 'Répondants noirs (%)'), t('Black responses (rounded)', 'Réponses, noirs (arrondies)'), t('All respondents (%)', 'Ensemble des répondants (%)'), t('All responses (rounded)', 'Réponses, ensemble (arrondies)'), t('Difference (percentage points)', 'Écart (points de pourcentage)')]]
        .concat(all.map(x => [orgName(x.o), q.id, q['means_' + lang], x.b[0], x.b[1], x.a[0], x.a[1], x.gap])));
    note(cross, t('Organizations differ in size and in the work they do. Results based on few Black respondents can change a lot from one survey to the next. Use this view to choose where to look more closely, not to rank organizations.',
      'Les organisations diffèrent par leur taille et la nature de leur travail. Les résultats fondés sur peu de répondants noirs peuvent beaucoup varier d’un sondage à l’autre. Utilisez cette vue pour choisir où regarder de plus près, et non pour classer les organisations.'));
    sources(cross, ['pses']);

    // Representation and staffing survey across organizations
    const rep2 = el('div', section, null, 'bt-block');
    rep2.id = 'dc-representation';
    el('h3', rep2, t('Representation and staffing survey results, every organization', 'Représentation et sondage sur la dotation, toutes les organisations'));
    const repRows = D.orgs.slice(1).filter(x => x.tbs.length || Object.keys(x.snps).length).sort((a, b) => orgName(a).localeCompare(orgName(b), lang));
    const last = x => x.tbs.at(-1), first = x => x.tbs.find(r => r[0] === 2021);
    table(rep2, t('Black representation (core public administration) and 2025 staffing barriers, by organization', 'Représentation des personnes noires (administration publique centrale) et obstacles à la dotation en 2025, par organisation'),
      [t('Organization', 'Organisation'), t('Black share, 2025', 'Part noire, 2025'), t('Change since 2021 (points)', 'Variation depuis 2021 (points)'), t('Staffing bias or barrier, Black respondents (2025)', 'Préjugé ou obstacle à la dotation, répondants noirs (2025)'), t('Same, all respondents', 'Idem, ensemble des répondants')],
      repRows.map(x => [orgName(x), last(x) ? pct(last(x)[3]) : na(), last(x) && first(x) && isPct(first(x)[3]) ? pts(Math.round((last(x)[3] - first(x)[3]) * 10) / 10) : na(), pct(x.snps.STA_14A?.[0]), pct(x.snps.STA_14A?.[2])]),
      i => repRows[i].id === state.org);
    const a4 = el('div', rep2, null, 'bt-actions');
    csvButton(a4, t('Download representation and staffing survey rows (CSV)', 'Télécharger les lignes de représentation et du sondage sur la dotation (CSV)'), 'representation-staffing', () => {
      const out = [[t('Organization', 'Organisation'), t('Source', 'Source'), t('Year', 'Année'), t('Measure', 'Mesure'), t('Black (%)', 'Noirs (%)'), t('Black count or weighted base', 'Nombre de personnes noires ou base pondérée'), t('All (%)', 'Ensemble (%)'), t('Population or weighted base', 'Population ou base pondérée')]];
      for (const x of D.orgs) {
        for (const r of x.tbs) out.push([orgName(x), 'TBS', r[0], t('Black share of staff counted for employment equity', 'Part noire de l’effectif visé'), r[3], r[1], '', r[2]]);
        for (const [code, v] of Object.entries(x.snps)) out.push([orgName(x), 'SNPS', 2025, code + ' ' + D.snpsMeasures[code][lang], v[0], v[1], v[2], v[3]]);
      }
      return out;
    });
    note(rep2, t('Treasury Board representation covers the core public administration, so separate employers such as the Canada Revenue Agency are not in it. Staffing survey results are weighted estimates. Blank cells mean the source does not publish a value.',
      'La représentation selon le Conseil du Trésor porte sur l’administration publique centrale; les employeurs distincts comme l’Agence du revenu du Canada n’y figurent pas. Les résultats du sondage sur la dotation sont des estimations pondérées. Une cellule « non publié » signifie que la source ne publie pas de valeur.'));
    sources(rep2, ['tbs-subgroups', 'snps-2025']);
  }

  function place() {
    const content = document.getElementById('content');
    if (!content || !D) return;
    if (!section) {
      section = document.createElement('section');
      section.id = 'dept-compare';
      section.className = 'bt-section gt-section';
      section.setAttribute('aria-labelledby', 'dept-compare-title');
      section.dataset.noVisual = '';
    }
    if (section.isConnected && isFr() === fr) return;
    const brief = document.getElementById('first-brief');
    if (brief && brief.parentNode === content) content.insertBefore(section, brief); else content.append(section);
    draw();
  }
  document.body.classList.add('gt-root');
  fetch(new URL('data/black-department-compare.json', script.src))
    .then(r => { if (!r.ok) throw Error('Data unavailable'); return r.json(); })
    .then(data => {
      D = data;
      place();
      const content = document.getElementById('content');
      if (content) new MutationObserver(() => place()).observe(content, {childList: true});
      new MutationObserver(() => place()).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
    })
    .catch(() => {});
})();
