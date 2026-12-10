/* Barrier identification and comparison tools for the ISC Black employees page.
   Data: ../data/isc-black-toolkit.json, built by scripts/build-isc-black-toolkit.py
   from published files already on this site. Gaps are calculated here from the
   published rounded percentages. Suppressed or unavailable values stay unavailable. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script) return;
  const fr = document.documentElement.lang.startsWith('fr');
  const lang = fr ? 'fr' : 'en';
  const t = (en, francais) => fr ? francais : en;
  const locale = fr ? 'fr-CA' : 'en-CA';
  const nf = new Intl.NumberFormat(locale, {maximumFractionDigits: 1});
  const READING_LINE = 5;
  const $ = id => document.getElementById(id);
  const na = t('Not published', 'Non publié');
  const isPct = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100;
  const pct = v => isPct(v) ? nf.format(v) + (fr ? ' %' : '%') : na;
  const int = v => Number.isInteger(v) && v >= 0 ? nf.format(v) : na;
  const pts = v => typeof v === 'number' && Number.isFinite(v) ? (v > 0 ? '+' : v < 0 ? '−' : '') + nf.format(Math.abs(v)) : na;
  const ptsWords = v => pts(v) + (Math.abs(v) === 1 ? t(' point', '\u00a0point') : t(' points', '\u00a0points'));
  const round1 = v => Math.round(v * 10) / 10;
  const plain = text => String(text).replace(/^Question\s+[0-9A-Za-z_]+\.\s*/u, '').trim();

  function el(tag, parent, text, cls) {
    const node = document.createElement(tag);
    if (text !== undefined && text !== null) node.textContent = text;
    if (cls) node.className = cls;
    if (parent) parent.append(node);
    return node;
  }
  function link(parent, text, href) {
    const a = el('a', parent, text);
    a.href = href;
    return a;
  }
  function field(parent, id, label) {
    const wrap = el('div', parent, null, 'bt-field');
    const caption = el('label', wrap, label);
    caption.htmlFor = id;
    const select = el('select', wrap);
    select.id = id;
    return select;
  }
  function fill(select, pairs, preferred) {
    const keep = select.value;
    select.replaceChildren();
    for (const item of pairs) {
      if (item.group) {
        const og = el('optgroup', select);
        og.label = item.group;
        for (const [value, text] of item.options) og.append(new Option(text, value));
      } else {
        select.append(new Option(item[1], item[0]));
      }
    }
    const values = [...select.options].map(o => o.value);
    if (values.includes(keep)) select.value = keep;
    else if (preferred !== undefined && values.includes(String(preferred))) select.value = String(preferred);
  }
  const quote = v => {
    let s = v === null || v === undefined ? '' : String(v);
    if (/^[\s﻿]*[=+@-]/u.test(s) && !/^-?\d+(?:\.\d+)?$/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  function saveText(name, text, type) {
    const href = URL.createObjectURL(new Blob([text], {type}));
    const a = el('a', document.body);
    a.href = href;
    a.download = name;
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  function csvButton(parent, label, name, rowsFn) {
    const button = el('button', parent, label, 'bt-download');
    button.type = 'button';
    button.addEventListener('click', () => {
      const rows = rowsFn();
      const text = '﻿' + rows.map(r => r.map(quote).join(',')).join('\r\n') + '\r\n';
      saveText('isc-black-' + name + '-' + lang + '.csv', text, 'text/csv;charset=utf-8');
    });
    return button;
  }
  function sources(parent, data, keys) {
    const p = el('p', parent, t('Source: ', 'Source : '), 'bt-source');
    keys.forEach((key, i) => {
      const s = data.sources[key];
      if (!s) throw Error('Missing source ' + key);
      if (i) p.append(document.createTextNode(' · '));
      link(p, s[lang], s['url_' + lang]);
    });
    return p;
  }
  function tableBlock(parent, caption, headers, rows, options = {}) {
    const scroll = el('div', parent, null, 'scroll-table bt-scroll');
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', caption);
    const table = el('table', scroll, null, options.wide ? 'bt-wide' : '');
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
  /* Horizontal bars on a shared 0 to max scale, with the value written beside each bar. */
  function bars(parent, caption, items, max = 100) {
    const fig = el('figure', parent, null, 'bt-bars');
    el('figcaption', fig, caption);
    for (const item of items) {
      const row = el('div', fig, null, 'bt-bar-row' + (item.mark ? ' bt-mark' : ''));
      el('span', row, item.label, 'bt-bar-label');
      const track = el('span', row, null, 'bt-track');
      track.setAttribute('aria-hidden', 'true');
      if (isPct(item.value)) {
        const fillBar = el('span', track, null, 'bt-fill');
        fillBar.style.inlineSize = Math.min(100, item.value / max * 100) + '%';
      }
      el('span', row, isPct(item.value) ? pct(item.value) : na, 'bt-bar-value');
      if (item.note) el('span', row, item.note, 'bt-bar-note');
    }
    return fig;
  }
  /* Diverging bars: percentage-point differences around zero. */
  function divergent(parent, caption, items, limit) {
    const fig = el('figure', parent, null, 'bt-diverge');
    el('figcaption', fig, caption);
    const legend = el('p', fig, null, 'bt-legend');
    el('span', legend, t('← Black respondents at ISC less positive', '← Répondants noirs de SAC moins favorables'), 'bt-legend-neg');
    el('span', legend, t('More positive →', 'Plus favorables →'), 'bt-legend-pos');
    const scale = Math.max(limit, ...items.map(i => Math.abs(i.gap)));
    for (const item of items) {
      const row = el('div', fig, null, 'bt-div-row');
      const label = el('span', row, null, 'bt-div-label');
      if (item.onOpen) {
        const b = el('button', label, item.label, 'bt-linkish');
        b.type = 'button';
        b.addEventListener('click', item.onOpen);
      } else {
        label.textContent = item.label;
      }
      const track = el('span', row, null, 'bt-div-track');
      track.setAttribute('aria-hidden', 'true');
      const bar = el('span', track, null, 'bt-div-bar ' + (item.gap < 0 ? 'neg' : 'pos'));
      const w = Math.abs(item.gap) / scale * 50;
      bar.style.inlineSize = w + '%';
      bar.style.insetInlineStart = item.gap < 0 ? (50 - w) + '%' : '50%';
      el('span', row, pts(item.gap), 'bt-div-value');
    }
    return fig;
  }
  function note(parent, text) { return el('p', parent, text, 'bt-note'); }

  /* ---------------- Data helpers ---------------- */
  let D;
  const themeName = id => D.pses.themes[id]?.[lang] || '';
  const subName = id => D.pses.subs[id]?.[lang] || '';
  const qText = q => plain(q[lang]);
  const qLabel = q => q.id + ' · ' + qText(q);
  const comparators = () => ({
    inb: {label: t('Other ISC respondents (not Black)', 'Autres répondants de SAC (non noirs)'), short: t('Not Black, ISC', 'Non noirs, SAC'), inline: t('other ISC respondents (not Black)', 'les autres répondants de SAC (non noirs)')},
    ia: {label: t('All ISC respondents', 'Ensemble des répondants de SAC'), short: t('All, ISC', 'Ensemble, SAC'), inline: t('all ISC respondents', 'l’ensemble des répondants de SAC')},
    pb: {label: t('Black respondents across the public service', 'Répondants noirs dans l’ensemble de la fonction publique'), short: t('Black, public service', 'Noirs, fonction publique'), inline: t('Black respondents across the public service', 'les répondants noirs de l’ensemble de la fonction publique')},
  });
  function gapRows(theme, comp) {
    return D.pses.questions
      .filter(q => (theme === 'all' || q.theme === theme) && q.v.ib && q.v[comp])
      .map(q => ({q, black: q.v.ib[0], other: q.v[comp][0], nb: q.v.ib[1], no: q.v[comp][1], gap: q.v.ib[0] - q.v[comp][0]}))
      .sort((a, b) => a.gap - b.gap || a.q.id.localeCompare(b.q.id));
  }
  const stageLabel = {
    'Applicants': t('Applicants', 'Postulants'), 'Hires': t('Hires', 'Embauches'), 'Promotions': t('Promotions', 'Promotions'),
    'Acting appointments': t('Acting appointments', 'Nominations intérimaires'), 'Employees': t('Employees', 'Employés'),
  };
  const yearLabel = y => y.replace(/^(\d{4})-(\d{4})$/, (m, a, b) => a + '–' + b.slice(2));
  function pipelineFor(year) {
    const map = new Map(D.pipeline.filter(r => r[0] === year).map(r => [r[1], r]));
    return Object.keys(stageLabel).map(s => ({stage: s, row: map.get(s) || null}));
  }
  const fullYears = () => [...new Set(D.pipeline.map(r => r[0]))].filter(y => pipelineFor(y).every(x => x.row)).sort();

  /* ---------------- 1. What stands out ---------------- */
  function signals() {
    const host = $('bt-signals-output');
    if (!host) return;
    const items = [];
    const inb = gapRows('all', 'inb');
    const lowerLocal = inb.filter(r => r.gap <= -READING_LINE);
    const higherLocal = inb.filter(r => r.gap >= READING_LINE);
    const top = lowerLocal.slice(0, 3);
    items.push({
      key: 'survey', href: '#survey-gaps',
      title: t('Survey answers: Black respondents compared with other ISC respondents', 'Réponses au sondage : répondants noirs et autres répondants de SAC'),
      text: t(
        `In the 2024 Public Service Employee Survey, Black respondents at ISC gave the most positive answer less often than other ISC respondents by ${READING_LINE} points or more on ${lowerLocal.length} of ${inb.length} questions, and more often by ${READING_LINE} points or more on ${higherLocal.length}. The largest differences: ` +
          top.map(r => `${r.q.id} (${pct(r.black)} compared with ${pct(r.other)})`).join('; ') + '.',
        `Au Sondage auprès des fonctionnaires fédéraux de 2024, les répondants noirs de SAC ont donné la réponse la plus favorable moins souvent que les autres répondants de SAC, par ${READING_LINE} points ou plus, pour ${lowerLocal.length} des ${inb.length} questions, et plus souvent, par ${READING_LINE} points ou plus, pour ${higherLocal.length}. Les écarts les plus importants : ` +
          top.map(r => `${r.q.id} (${pct(r.black)} contre ${pct(r.other)})`).join('; ') + '.'),
      detail: top.map(r => r.q.id + ': ' + qText(r.q)).join(' | '),
    });
    const pb = gapRows('all', 'pb');
    const lowerFederal = pb.filter(r => r.gap <= -READING_LINE);
    const topFederal = lowerFederal.slice(0, 3);
    items.push({
      key: 'federal', href: '#survey-gaps',
      title: t('Survey answers: Black respondents at ISC compared with Black respondents across the public service', 'Réponses au sondage : répondants noirs de SAC et répondants noirs de l’ensemble de la fonction publique'),
      text: t(
        `Black respondents at ISC were ${READING_LINE} points or more less positive than Black respondents across the public service on ${lowerFederal.length} of ${pb.length} questions. The largest differences: ` +
          topFederal.map(r => `${r.q.id} (${pct(r.black)} compared with ${pct(r.other)})`).join('; ') + '. The public service result includes ISC.',
        `Les répondants noirs de SAC étaient moins favorables, par ${READING_LINE} points ou plus, que les répondants noirs de l’ensemble de la fonction publique pour ${lowerFederal.length} des ${pb.length} questions. Les écarts les plus importants : ` +
          topFederal.map(r => `${r.q.id} (${pct(r.black)} contre ${pct(r.other)})`).join('; ') + '. Le résultat de la fonction publique comprend SAC.'),
      detail: topFederal.map(r => r.q.id + ': ' + qText(r.q)).join(' | '),
    });
    const victim = D.pses.questions.filter(q => q.yes);
    const parts = victim.map(q => {
      const y = q.yes;
      const what = q.id === 'Q65' ? t('discrimination', 'de la discrimination') : t('harassment', 'du harcèlement');
      return t(`${pct(y.ib?.[0])} of Black respondents at ISC reported ${what} at work in the previous 12 months (${q.id}), compared with ${pct(y.inb?.[0])} of other ISC respondents and ${pct(y.pb?.[0])} of Black respondents across the public service`,
        `${pct(y.ib?.[0])} des répondants noirs de SAC ont déclaré avoir subi ${what} au travail au cours des 12 mois précédents (${q.id}), contre ${pct(y.inb?.[0])} des autres répondants de SAC et ${pct(y.pb?.[0])} des répondants noirs de l’ensemble de la fonction publique`);
    });
    items.push({
      key: 'victim', href: '#question-view',
      title: t('Reported harassment and discrimination, 2024', 'Harcèlement et discrimination déclarés, 2024'),
      text: parts.join('. ') + '.',
    });
    const barrier = D.snps.find(s => s.q === 'STA_14A');
    const offer = D.snps.find(s => s.q === 'STA_09C');
    if (barrier && offer) items.push({
      key: 'snps', href: '#staffing-compare',
      title: t('Staffing survey, 2025', 'Sondage sur la dotation, 2025'),
      text: t(
        `${pct(barrier.ib[0])} of Black respondents at ISC said they experienced bias or a barrier in a staffing process, compared with ${pct(barrier.ia[0])} of all ISC respondents and ${pct(barrier.pb[0])} of Black respondents across the public service. ${pct(offer.ib[0])} of Black respondents at ISC reported receiving an offer of appointment, compared with ${pct(offer.ia[0])} of all ISC respondents.`,
        `${pct(barrier.ib[0])} des répondants noirs de SAC ont dit avoir vécu un préjugé ou un obstacle dans un processus de dotation, contre ${pct(barrier.ia[0])} de l’ensemble des répondants de SAC et ${pct(barrier.pb[0])} des répondants noirs de l’ensemble de la fonction publique. ${pct(offer.ib[0])} des répondants noirs de SAC ont déclaré avoir reçu une offre de nomination, contre ${pct(offer.ia[0])} de l’ensemble des répondants de SAC.`),
    });
    const years = fullYears();
    const latest = years[years.length - 1];
    if (latest) {
      const s = Object.fromEntries(pipelineFor(latest).map(x => [x.stage, x.row[3]]));
      items.push({
        key: 'pipeline', href: '#staffing-pipeline',
        title: t(`Staffing activity, ${yearLabel(latest)}`, `Activités de dotation, ${yearLabel(latest)}`),
        text: t(
          `Black people were ${pct(s.Applicants)} of applicants to ISC processes, ${pct(s.Hires)} of hires, ${pct(s.Promotions)} of promotions and ${pct(s['Acting appointments'])} of acting appointments. Black employees were ${pct(s.Employees)} of ISC employees in the same source.`,
          `Les personnes noires représentaient ${pct(s.Applicants)} des postulants aux processus de SAC, ${pct(s.Hires)} des embauches, ${pct(s.Promotions)} des promotions et ${pct(s['Acting appointments'])} des nominations intérimaires. Les employés noirs représentaient ${pct(s.Employees)} de l’effectif de SAC dans la même source.`),
      });
    }
    const isc = D.representation.isc.at(-1), ps = D.representation.ps.find(r => r[0] === isc?.[0]);
    if (isc && ps) {
      const published = D.representation.depts.filter(r => isPct(r[4]));
      const above = published.filter(r => r[4] > isc[3]).length;
      items.push({
        key: 'representation', href: '#representation-compare',
        title: t(`Workforce representation, March 31, ${isc[0]}`, `Représentation dans l’effectif, 31 mars ${isc[0]}`),
        text: t(
          `Black employees were ${pct(isc[3])} of ISC staff counted for employment equity, compared with ${pct(ps[3])} across the public service. ${above} of the ${published.length} organizations with a published figure had a higher Black share than ISC.`,
          `Les employés noirs représentaient ${pct(isc[3])} de l’effectif de SAC visé par l’équité en matière d’emploi, contre ${pct(ps[3])} dans l’ensemble de la fonction publique. ${above} des ${published.length} organisations ayant un chiffre publié affichaient une part de personnel noir plus élevée que SAC.`),
      });
    }
    const list = el('ol', host, null, 'bt-signal-list');
    for (const item of items) {
      const li = el('li', list);
      el('h3', li, item.title);
      el('p', li, item.text);
      if (item.detail) el('p', li, item.detail, 'bt-signal-detail');
      link(el('p', li), t('See the evidence', 'Voir les données'), item.href);
    }
    note(host, t(
      `The ${READING_LINE}-point line is a reading aid, not a test of statistical significance. Items 1 to 3 come from the same survey, so they are not independent confirmations of one another. Items 4 to 6 each come from a different source with its own population and period. Read together, they show where to look more closely. They do not show what caused a difference.`,
      `Le seuil de ${READING_LINE} points sert de repère de lecture; ce n’est pas un test de signification statistique. Les éléments 1 à 3 proviennent du même sondage; ils ne se confirment donc pas de façon indépendante. Les éléments 4 à 6 proviennent chacun d’une source distincte, avec sa propre population et sa propre période. Ensemble, ils indiquent où regarder de plus près. Ils n’expliquent pas la cause d’un écart.`));
    const actions = el('div', host, null, 'bt-actions');
    const copy = el('button', actions, t('Copy these findings', 'Copier ces constats'), 'bt-download');
    copy.type = 'button';
    const status = el('p', null, '', 'bt-status');
    status.setAttribute('role', 'status');
    const asText = () => [t('Black employees at Indigenous Services Canada: published evidence', 'Employés noirs à Services aux Autochtones Canada : données publiées'), '']
      .concat(items.map((x, i) => (i + 1) + '. ' + x.title + '\n' + x.text + (x.detail ? '\n' + x.detail : '')))
      .concat(['', location.href.split('#')[0]]).join('\n');
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(asText());
        status.textContent = t('Copied.', 'Copié.');
      } catch {
        saveText('isc-black-findings-' + lang + '.txt', asText(), 'text/plain;charset=utf-8');
        status.textContent = t('Copying is not available here, so the findings were downloaded as a text file.', 'La copie n’est pas possible ici; les constats ont été téléchargés en fichier texte.');
      }
    });
    csvButton(actions, t('Download these findings (CSV)', 'Télécharger ces constats (CSV)'), 'findings',
      () => [[t('Topic', 'Sujet'), t('Finding', 'Constat'), t('Questions', 'Questions'), t('Section', 'Section')]]
        .concat(items.map(x => [x.title, x.text, x.detail || '', location.href.split('#')[0] + x.href])));
    actions.append(status);
  }

  /* ---------------- 2. Largest survey gaps ---------------- */
  let openQuestion = () => {};
  function surveyGaps() {
    const host = $('bt-gaps-output');
    if (!host) return;
    const controls = el('div', host, null, 'bt-controls');
    const theme = field(controls, 'bt-gap-theme', t('Topic', 'Thème'));
    const comp = field(controls, 'bt-gap-compare', t('Compare Black respondents at ISC with', 'Comparer les répondants noirs de SAC avec'));
    const view = field(controls, 'bt-gap-view', t('Show', 'Afficher'));
    fill(theme, [['all', t('All topics', 'Tous les thèmes')], ...Object.entries(D.pses.themes).map(([id, n]) => [id, n[lang]])], 'all');
    const C = comparators();
    fill(comp, Object.entries(C).map(([k, v]) => [k, v.label]), 'inb');
    fill(view, [['low', t('The 15 largest gaps where Black respondents were less positive', 'Les 15 plus grands écarts défavorables aux répondants noirs')],
      ['high', t('The 15 largest gaps where Black respondents were more positive', 'Les 15 plus grands écarts favorables aux répondants noirs')],
      ['all', t('All questions, largest negative gap first', 'Toutes les questions, du plus grand écart défavorable au plus favorable')]], 'low');
    const status = el('p', host, '', 'bt-status');
    status.setAttribute('role', 'status');
    const out = el('div', host);
    const draw = () => {
      out.replaceChildren();
      const all = gapRows(theme.value, comp.value);
      const chosen = view.value === 'low' ? all.filter(r => r.gap < 0).slice(0, 15)
        : view.value === 'high' ? all.filter(r => r.gap > 0).sort((a, b) => b.gap - a.gap).slice(0, 15) : all;
      const lower = all.filter(r => r.gap <= -READING_LINE).length;
      const higher = all.filter(r => r.gap >= READING_LINE).length;
      const cmp = C[comp.value];
      el('p', out, t(
        `${all.length} questions have a published result for both groups${theme.value === 'all' ? '' : ' in this topic'}. Black respondents at ISC were ${READING_LINE} points or more less positive on ${lower} of them and ${READING_LINE} points or more more positive on ${higher}.`,
        `${all.length} questions ont un résultat publié pour les deux groupes${theme.value === 'all' ? '' : ' dans ce thème'}. Les répondants noirs de SAC étaient moins favorables, par ${READING_LINE} points ou plus, pour ${lower} d’entre elles, et plus favorables, par ${READING_LINE} points ou plus, pour ${higher}.`), 'bt-summary');
      status.textContent = t('Showing ', 'Affichage : ') + chosen.length + t(' questions · ', ' questions · ') + cmp.label;
      if (!chosen.length) { el('p', out, t('No question in this selection has a gap in that direction.', 'Aucune question de cette sélection ne présente d’écart dans ce sens.')); return; }
      const visual = chosen.length > 40 ? chosen.slice(0, 40) : chosen;
      divergent(out, t(`Difference in percentage points: Black respondents at ISC minus ${cmp.inline}`, `Écart en points de pourcentage : répondants noirs de SAC moins ${cmp.inline}`) +
        (visual.length < chosen.length ? t(' (first 40 shown; the table has all)', ' (40 premières affichées; le tableau les présente toutes)') : ''),
      visual.map(r => ({label: r.q.id + ' ' + qText(r.q), gap: r.gap, onOpen: () => openQuestion(r.q.id)})), 10);
      const headers = [t('Question', 'Question'), t('Topic', 'Thème'), t('What is counted', 'Ce qui est mesuré'), t('Black respondents at ISC', 'Répondants noirs de SAC'),
        cmp.short, t('Difference (points)', 'Écart (points)'), t('Responses, Black at ISC (rounded)', 'Réponses, noirs de SAC (arrondies)'), t('Responses, comparison group (rounded)', 'Réponses, groupe de comparaison (arrondies)')];
      tableBlock(out, t('2024 survey results used in this comparison', 'Résultats du sondage de 2024 utilisés dans cette comparaison'), headers,
        chosen.map(r => [qLabel(r.q), themeName(r.q.theme) + ' · ' + subName(r.q.sub), r.q['means_' + lang] + (r.q['gate_' + lang] ? ' (' + r.q['gate_' + lang] + ')' : ''),
          pct(r.black), pct(r.other), pts(r.gap), int(r.nb), int(r.no)]),
        {mark: i => Math.abs(chosen[i].gap) >= READING_LINE, wide: true});
      const actions = el('div', out, null, 'bt-actions');
      const csvHead = [t('Question code', 'Code de la question'), t('Question', 'Question'), t('Topic', 'Thème'), t('Subtopic', 'Sous-thème'), t('What is counted', 'Ce qui est mesuré'),
        t('Black respondents at ISC (%)', 'Répondants noirs de SAC (%)'), cmp.label + ' (%)', t('Difference (percentage points)', 'Écart (points de pourcentage)'),
        t('Responses, Black respondents at ISC (rounded)', 'Réponses, répondants noirs de SAC (arrondies)'), t('Responses, comparison group (rounded)', 'Réponses, groupe de comparaison (arrondies)'), t('Survey', 'Sondage')];
      const toCsv = rows => [csvHead].concat(rows.map(r => [r.q.id, qText(r.q), themeName(r.q.theme), subName(r.q.sub), r.q['means_' + lang], r.black, r.other, r.gap, r.nb ?? '', r.no ?? '', '2024 PSES / SAFF 2024']));
      csvButton(actions, t('Download the rows shown (CSV)', 'Télécharger les lignes affichées (CSV)'), 'survey-gaps-shown-' + comp.value, () => toCsv(chosen));
      csvButton(actions, t('Download every question for this topic and comparison (CSV)', 'Télécharger toutes les questions de ce thème et de cette comparaison (CSV)'), 'survey-gaps-all-' + comp.value, () => toCsv(all));
    };
    [theme, comp, view].forEach(s => s.addEventListener('change', draw));
    draw();
    note(host, t(
      'Each result is the survey’s published “most positive” share, which leaves out “don’t know” and “not applicable” answers. The meaning of “positive” depends on the question, so the table says what each one counts. Differences are calculated from published rounded percentages. About 155 Black respondents at ISC answered most questions, so small differences can change from one survey to the next. Select a question in the chart to see it across more groups.',
      'Chaque résultat correspond à la part « la plus favorable » publiée, qui exclut les réponses « ne sais pas » et « ne s’applique pas ». Le sens de « favorable » dépend de la question; le tableau indique ce que chacune mesure. Les écarts sont calculés à partir des pourcentages arrondis publiés. Environ 155 répondants noirs de SAC ont répondu à la plupart des questions; de petits écarts peuvent donc varier d’un sondage à l’autre. Sélectionnez une question dans le graphique pour la voir dans d’autres groupes.'));
    sources(host, D, ['pses']);
  }

  /* ---------------- 3. One question across groups ---------------- */
  function questionView() {
    const host = $('bt-question-output');
    if (!host) return;
    const controls = el('div', host, null, 'bt-controls');
    const select = field(controls, 'bt-question', t('Survey question', 'Question du sondage'));
    const groups = Object.entries(D.pses.themes).map(([id, n]) => ({
      group: n[lang],
      options: D.pses.questions.filter(q => q.theme === id && q.v.ib).map(q => [q.id, qLabel(q)]),
    })).filter(g => g.options.length);
    fill(select, groups, 'Q24');
    const out = el('div', host);
    const draw = () => {
      out.replaceChildren();
      const q = D.pses.questions.find(x => x.id === select.value);
      if (!q) return;
      el('p', out, qText(q), 'bt-question-text');
      el('p', out, t('What is counted: ', 'Ce qui est mesuré : ') + q['means_' + lang] + '. ' + t('Topic: ', 'Thème : ') + themeName(q.theme) + ' · ' + subName(q.sub) + '.' +
        (q['gate_' + lang] ? ' ' + q['gate_' + lang] + '.' : ''), 'bt-note');
      const rows = [
        ['ib', t('Black respondents at ISC', 'Répondants noirs de SAC'), true],
        ['inb', t('Other ISC respondents (not Black)', 'Autres répondants de SAC (non noirs)')],
        ['ia', t('All ISC respondents', 'Ensemble des répondants de SAC')],
        ['pb', t('Black respondents, public service', 'Répondants noirs, fonction publique')],
        ['pnb', t('Other respondents, public service (not Black)', 'Autres répondants, fonction publique (non noirs)')],
        ['pa', t('All respondents, public service', 'Ensemble des répondants, fonction publique')],
      ];
      const grid = el('div', out, null, 'bt-two');
      const left = el('div', grid);
      bars(left, t('Black respondents compared with other groups', 'Répondants noirs comparés aux autres groupes'),
        rows.map(([k, label, mark]) => ({label, value: q.v[k]?.[0], mark, note: q.v[k] ? t('Responses: ', 'Réponses : ') + int(q.v[k][1]) : ''})));
      const right = el('div', grid);
      const sg = Object.entries(D.pses.subgroups).map(([code, n]) => ({code, label: n[lang], v: q.sg[code]}));
      bars(right, t('Racial identity groups at ISC', 'Groupes d’identité raciale à SAC'),
        sg.map(s => ({label: s.label, value: s.v?.[0], mark: s.code === '150', note: s.v ? t('Responses: ', 'Réponses : ') + int(s.v[1]) : ''})));
      if (q.yes) {
        el('p', out, t(
          `Share who answered yes: ${pct(q.yes.ib?.[0])} of Black respondents at ISC, ${pct(q.yes.inb?.[0])} of other ISC respondents, ${pct(q.yes.pb?.[0])} of Black respondents across the public service.`,
          `Part ayant répondu oui : ${pct(q.yes.ib?.[0])} des répondants noirs de SAC, ${pct(q.yes.inb?.[0])} des autres répondants de SAC, ${pct(q.yes.pb?.[0])} des répondants noirs de l’ensemble de la fonction publique.`), 'bt-summary');
      }
      const headers = [t('Group', 'Groupe'), t('Result (%)', 'Résultat (%)'), t('Responses (rounded)', 'Réponses (arrondies)')];
      const tableRows = rows.map(([k, label]) => [label, pct(q.v[k]?.[0]), int(q.v[k]?.[1])])
        .concat(sg.filter(s => s.code !== '150').map(s => [s.label + t(' at ISC', ' à SAC'), pct(s.v?.[0]), int(s.v?.[1])]));
      tableBlock(out, q.id + ' · ' + t('published results by group', 'résultats publiés par groupe'), headers, tableRows, {mark: i => i === 0});
      const actions = el('div', out, null, 'bt-actions');
      csvButton(actions, t('Download this question (CSV)', 'Télécharger cette question (CSV)'), 'question-' + q.id, () =>
        [[t('Question code', 'Code de la question'), t('Question', 'Question'), t('What is counted', 'Ce qui est mesuré'), t('Group', 'Groupe'), t('Result (%)', 'Résultat (%)'), t('Responses (rounded)', 'Réponses (arrondies)'), t('Status', 'Statut')]]
          .concat(rows.map(([k, label]) => [q.id, qText(q), q['means_' + lang], label, q.v[k]?.[0] ?? '', q.v[k]?.[1] ?? '', q.v[k] ? t('Published', 'Publié') : na]))
          .concat(sg.filter(s => s.code !== '150').map(s => [q.id, qText(q), q['means_' + lang], s.label + t(' at ISC', ' à SAC'), s.v?.[0] ?? '', s.v?.[1] ?? '', s.v ? t('Published', 'Publié') : na])));
      note(out, t('Groups overlap: Black respondents at ISC are also counted in “All ISC respondents” and in the public service totals. Small groups may have results that are not published.',
        'Les groupes se chevauchent : les répondants noirs de SAC sont aussi comptés dans « Ensemble des répondants de SAC » et dans les totaux de la fonction publique. Les résultats de petits groupes peuvent ne pas être publiés.'));
    };
    select.addEventListener('change', draw);
    draw();
    sources(host, D, ['pses']);
    openQuestion = id => {
      if (![...select.options].some(o => o.value === id)) return;
      select.value = id;
      draw();
      const section = $('question-view');
      section?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'});
      select.focus({preventScroll: true});
    };
  }

  /* ---------------- 4. Branch gaps ---------------- */
  function branchGaps() {
    const host = $('bt-branch-output');
    if (!host) return;
    const qById = new Map(D.pses.questions.map(q => [q.id, q]));
    const used = new Set();
    for (const bq of D.branches.questions) for (const id of Object.keys(bq.cells)) used.add(id);
    const branches = D.branches.list.filter(b => used.has(b.id));
    const controls = el('div', host, null, 'bt-controls');
    const theme = field(controls, 'bt-branch-theme', t('Topic', 'Thème'));
    fill(theme, [['all', t('All topics', 'Tous les thèmes')], ...Object.entries(D.pses.themes).map(([id, n]) => [id, n[lang]])], 'all');
    const view = field(controls, 'bt-branch-view', t('Show', 'Afficher'));
    fill(view, [['low', t('The 20 questions with the largest gap against Black respondents in any branch', 'Les 20 questions présentant le plus grand écart défavorable aux répondants noirs dans un secteur')], ['all', t('All questions', 'Toutes les questions')]], 'low');
    el('p', host, t(
      `The survey publishes branch results for Black respondents at ISC in ${branches.length} of ${D.branches.list.length} branches: ` + branches.map(b => b[lang]).join('; ') + '. Other branches had too few Black respondents for a published result.',
      `Le sondage publie des résultats par secteur pour les répondants noirs de SAC dans ${branches.length} des ${D.branches.list.length} secteurs : ` + branches.map(b => b[lang]).join('; ') + '. Les autres secteurs comptaient trop peu de répondants noirs pour qu’un résultat soit publié.'), 'bt-summary');
    const out = el('div', host);
    const draw = () => {
      out.replaceChildren();
      const rows = D.branches.questions.map(bq => {
        const q = qById.get(bq.id);
        if (!q || (theme.value !== 'all' && q.theme !== theme.value)) return null;
        const cells = branches.map(b => {
          const c = bq.cells[b.id];
          if (!c || !c[0]) return null;
          return {black: c[0][0], nb: c[0][1], other: c[1]?.[0] ?? null, no: c[1]?.[1] ?? null, gap: c[1] ? c[0][0] - c[1][0] : null};
        });
        const gaps = cells.filter(c => c && c.gap !== null).map(c => c.gap);
        if (!gaps.length) return null;
        return {q, cells, min: Math.min(...gaps)};
      }).filter(Boolean).sort((a, b) => a.min - b.min || a.q.id.localeCompare(b.q.id));
      const chosen = view.value === 'low' ? rows.filter(r => r.min < 0).slice(0, 20) : rows;
      if (!chosen.length) { el('p', out, t('No branch result is published for this selection.', 'Aucun résultat par secteur n’est publié pour cette sélection.')); return; }
      const scroll = el('div', out, null, 'scroll-table bt-scroll');
      scroll.tabIndex = 0;
      scroll.setAttribute('role', 'region');
      const caption = t('Black respondents compared with other respondents in the same branch, 2024 (Black % · other % · difference in points)', 'Répondants noirs comparés aux autres répondants du même secteur, 2024 (% noirs · % autres · écart en points)');
      scroll.setAttribute('aria-label', caption);
      const table = el('table', scroll, null, 'bt-heat');
      el('caption', table, caption);
      const head = el('tr', el('thead', table));
      el('th', head, t('Question', 'Question')).scope = 'col';
      branches.forEach(b => { el('th', head, b[lang]).scope = 'col'; });
      const body = el('tbody', table);
      for (const r of chosen) {
        const tr = el('tr', body);
        const th = el('th', tr);
        th.scope = 'row';
        const b = el('button', th, qLabel(r.q), 'bt-linkish');
        b.type = 'button';
        b.addEventListener('click', () => openQuestion(r.q.id));
        for (const c of r.cells) {
          const td = el('td', tr);
          if (!c) { td.textContent = na; td.className = 'bt-heat-na'; continue; }
          const level = c.gap === null ? 'na' : c.gap <= -15 ? 'n3' : c.gap <= -10 ? 'n2' : c.gap <= -READING_LINE ? 'n1' : c.gap >= READING_LINE ? 'p1' : 'z';
          td.className = 'bt-heat-' + level;
          el('span', td, pct(c.black) + ' · ' + (c.other === null ? na : pct(c.other)), 'bt-heat-values');
          el('strong', td, c.gap === null ? '' : ptsWords(c.gap));
          el('span', td, t('Black responses: ', 'Réponses, noirs : ') + int(c.nb), 'bt-heat-n');
        }
      }
      const actions = el('div', out, null, 'bt-actions');
      csvButton(actions, t('Download the rows shown (CSV)', 'Télécharger les lignes affichées (CSV)'), 'branch-gaps', () => {
        const out = [[t('Question code', 'Code de la question'), t('Question', 'Question'), t('What is counted', 'Ce qui est mesuré'), t('Branch', 'Secteur'), t('Black respondents (%)', 'Répondants noirs (%)'),
          t('Other respondents, not Black (%)', 'Autres répondants, non noirs (%)'), t('Difference (percentage points)', 'Écart (points de pourcentage)'), t('Responses, Black (rounded)', 'Réponses, noirs (arrondies)'), t('Responses, not Black (rounded)', 'Réponses, non noirs (arrondies)')]];
        for (const r of chosen) r.cells.forEach((c, i) => { if (c) out.push([r.q.id, qText(r.q), r.q['means_' + lang], branches[i][lang], c.black, c.other ?? '', c.gap ?? '', c.nb ?? '', c.no ?? '']); });
        return out;
      });
    };
    [theme, view].forEach(s => s.addEventListener('change', draw));
    draw();
    note(host, t('Shading marks differences of 5, 10 and 15 points or more; the numbers carry the meaning. Branch counts are small, often 25 to 50 Black respondents, so treat any one branch result with care and do not rank branches.',
      'L’ombrage signale les écarts de 5, 10 et 15 points ou plus; les chiffres portent l’information. Les nombres par secteur sont faibles, souvent de 25 à 50 répondants noirs; interprétez chaque résultat avec prudence et ne classez pas les secteurs.'));
    sources(host, D, ['pses-branches']);
  }

  /* ---------------- 5. Representation compared ---------------- */
  function representation() {
    const host = $('bt-representation-output');
    if (!host) return;
    const rep = D.representation;
    const years = rep.ps.map(r => r[0]);
    const iscBy = new Map(rep.isc.map(r => [r[0], r]));
    // Line chart: ISC and public service Black share.
    const w = 640, h = 240, pad = {l: 44, r: 16, t: 16, b: 34};
    const max = Math.ceil(Math.max(...rep.ps.map(r => r[3]), ...rep.isc.map(r => r[3])) + 1);
    const x = y => pad.l + (years.indexOf(y) / (years.length - 1)) * (w - pad.l - pad.r);
    const yv = v => pad.t + (1 - v / max) * (h - pad.t - pad.b);
    const fig = el('figure', host, null, 'bt-line');
    el('figcaption', fig, t('Black employees as a share of staff counted for employment equity, March 31 of each year', 'Part du personnel noir dans l’effectif visé par l’équité en matière d’emploi, au 31 mars de chaque année'));
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', t('Line chart. The table below gives the same values.', 'Graphique linéaire. Le tableau ci-dessous présente les mêmes valeurs.'));
    const add = (tag, attrs, text) => { const n = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); if (text !== undefined) n.textContent = text; svg.append(n); return n; };
    for (let v = 0; v <= max; v += 1) {
      add('line', {x1: pad.l, x2: w - pad.r, y1: yv(v), y2: yv(v), class: 'bt-grid'});
      add('text', {x: pad.l - 6, y: yv(v) + 4, 'text-anchor': 'end', class: 'bt-axis'}, nf.format(v) + (fr ? ' %' : '%'));
    }
    years.forEach(y => add('text', {x: x(y), y: h - 10, 'text-anchor': 'middle', class: 'bt-axis'}, String(y)));
    const path = (series, cls) => {
      const pts2 = series.filter(r => isPct(r[3]));
      add('polyline', {points: pts2.map(r => x(r[0]) + ',' + yv(r[3])).join(' '), class: 'bt-series ' + cls, fill: 'none'});
      pts2.forEach(r => add('circle', {cx: x(r[0]), cy: yv(r[3]), r: 4, class: 'bt-dot ' + cls}));
      const last = pts2.at(-1);
      add('text', {x: x(last[0]) - 6, y: yv(last[3]) + (cls === 'isc' ? 18 : -10), 'text-anchor': 'end', class: 'bt-series-label ' + cls}, (cls === 'isc' ? t('ISC ', 'SAC ') : t('Public service ', 'Fonction publique ')) + pct(last[3]));
    };
    path(rep.ps, 'ps');
    path(rep.isc, 'isc');
    fig.append(svg);
    tableBlock(host, t('Black share of staff counted for employment equity, ISC and the public service', 'Part du personnel noir, SAC et fonction publique'),
      [t('March 31', '31 mars'), t('ISC: Black employees', 'SAC : employés noirs'), t('ISC: staff counted', 'SAC : effectif visé'), t('ISC share', 'Part à SAC'),
        t('Public service: Black employees', 'Fonction publique : employés noirs'), t('Public service share', 'Part dans la fonction publique'), t('Difference (points)', 'Écart (points)')],
      rep.ps.map(r => { const i = iscBy.get(r[0]); return [String(r[0]), i ? int(i[1]) : t('Not reported separately', 'Non déclaré séparément'), i ? int(i[2]) : '', i ? pct(i[3]) : '', int(r[1]), pct(r[3]), i ? pts(round1(i[3] - r[3])) : '']; }));
    note(host, t('ISC is first reported separately in this series as of March 31, 2021. The public service total includes ISC. Differences are calculated from published rounded percentages.',
      'SAC est déclaré séparément dans cette série à compter du 31 mars 2021. Le total de la fonction publique comprend SAC. Les écarts sont calculés à partir des pourcentages arrondis publiés.'));
    const actions = el('div', host, null, 'bt-actions');
    csvButton(actions, t('Download the trend (CSV)', 'Télécharger la tendance (CSV)'), 'representation-trend', () =>
      [[t('March 31', '31 mars'), t('Organization', 'Organisation'), t('Black employees', 'Employés noirs'), t('Staff counted for employment equity', 'Effectif visé par l’équité en matière d’emploi'), t('Black share (%)', 'Part noire (%)')]]
        .concat(rep.isc.map(r => [r[0], t('Indigenous Services Canada', 'Services aux Autochtones Canada'), r[1], r[2], r[3]]))
        .concat(rep.ps.map(r => [r[0], t('Public service', 'Fonction publique'), r[1], r[2], r[3]])));
    sources(host, D, ['tbs-subgroups']);

    // Departments, 2025.
    const block = el('div', host, null, 'bt-block');
    const year = rep.isc.at(-1)[0];
    el('h3', block, t(`How ISC compares with other organizations, March 31, ${year}`, `Comparaison de SAC avec d’autres organisations, 31 mars ${year}`));
    const controls = el('div', block, null, 'bt-controls');
    const size = field(controls, 'bt-dept-size', t('Organizations to include', 'Organisations à inclure'));
    fill(size, [['1000', t('1,000 or more employees counted', '1 000 employés visés ou plus')], ['0', t('All organizations with a published figure', 'Toutes les organisations ayant un chiffre publié')]], '1000');
    const out = el('div', block);
    const draw = () => {
      out.replaceChildren();
      const min = Number(size.value);
      const list = rep.depts.filter(r => isPct(r[4]) && (r[2] ?? 0) >= min).sort((a, b) => b[4] - a[4] || a[0].localeCompare(b[0]));
      const iscIndex = list.findIndex(r => r[0] === 'Indigenous Services Canada');
      el('p', out, t(`ISC is ${iscIndex + 1} of ${list.length} organizations in this list, ordered from the highest Black share. The public service share was ${pct(rep.ps.find(r => r[0] === year)?.[3])}.`,
        `SAC occupe le rang ${iscIndex + 1} sur ${list.length} organisations de cette liste, classées de la plus forte part de personnel noir à la plus faible. La part dans la fonction publique était de ${pct(rep.ps.find(r => r[0] === year)?.[3])}.`), 'bt-summary');
      const box = el('div', out, null, 'bt-tall');
      box.tabIndex = 0;
      box.setAttribute('role', 'region');
      box.setAttribute('aria-label', t('Organizations, scrollable list', 'Organisations, liste défilante'));
      bars(box, t('Black share of staff counted for employment equity, by organization', 'Part du personnel noir dans l’effectif visé, par organisation'),
        list.map(r => ({label: fr ? r[1] : r[0], value: r[4], mark: r[0] === 'Indigenous Services Canada', note: t('Staff counted: ', 'Effectif visé : ') + int(r[2])})), Math.ceil(Math.max(...list.map(r => r[4]))));
      const actions = el('div', out, null, 'bt-actions');
      csvButton(actions, t('Download this list (CSV)', 'Télécharger cette liste (CSV)'), 'representation-organizations-' + year, () =>
        [[t('Organization', 'Organisation'), t('Staff counted for employment equity', 'Effectif visé par l’équité en matière d’emploi'), t('Black employees', 'Employés noirs'), t('Black share (%)', 'Part noire (%)'), t('March 31', '31 mars')]]
          .concat(list.map(r => [fr ? r[1] : r[0], r[2], r[3], r[4], year])));
    };
    size.addEventListener('change', draw);
    draw();
    note(block, t('Organizations differ in size, location and type of work, which affects who applies and who is hired. Use this list for context, not as a ranking of performance. A Black-specific workforce availability estimate is not published for any organization in this source.',
      'Les organisations diffèrent par leur taille, leur emplacement et la nature du travail, ce qui influe sur les candidatures et les embauches. Utilisez cette liste comme contexte, et non comme un classement du rendement. Cette source ne publie d’estimation de disponibilité propre au personnel noir pour aucune organisation.'));
    sources(block, D, ['tbs-subgroups']);

    const ctx = el('div', host, null, 'bt-block');
    el('h3', ctx, t('The closest published benchmark: racialized employees at ISC', 'Le repère publié le plus proche : employés racisés à SAC'));
    el('p', ctx, t('No workforce availability estimate is published for Black employees at ISC. The Treasury Board publishes one for racialized employees (members of visible minorities) as a whole. It is context for the Black results, not a substitute for them.',
      'Aucune estimation de disponibilité n’est publiée pour le personnel noir de SAC. Le Conseil du Trésor en publie une pour l’ensemble des employés racisés (membres des minorités visibles). Elle sert de contexte aux résultats sur le personnel noir; elle ne les remplace pas.'));
    tableBlock(ctx, t('Racialized employees at ISC compared with workforce availability', 'Employés racisés à SAC comparés à la disponibilité au sein de la population active'),
      [t('March 31', '31 mars'), t('Racialized share at ISC', 'Part des employés racisés à SAC'), t('Workforce availability', 'Disponibilité'), t('Difference (points)', 'Écart (points)'), t('Census used for availability', 'Recensement utilisé pour la disponibilité')],
      rep.iscRacialized.map(r => [String(r[0]), pct(r[1]), pct(r[2]), pts(round1(r[1] - r[2])), String(r[3])]));
    note(ctx, t('Availability estimates changed from the 2016 to the 2021 Census in 2024, so the jump between 2023 and 2024 reflects a new benchmark, not only a change at ISC.',
      'Les estimations de disponibilité sont passées du Recensement de 2016 à celui de 2021 en 2024; la variation entre 2023 et 2024 reflète donc un nouveau repère, et pas seulement un changement à SAC.'));
    const actions2 = el('div', ctx, null, 'bt-actions');
    csvButton(actions2, t('Download this table (CSV)', 'Télécharger ce tableau (CSV)'), 'racialized-availability', () =>
      [[t('March 31', '31 mars'), t('Racialized share at ISC (%)', 'Part des employés racisés à SAC (%)'), t('Workforce availability (%)', 'Disponibilité (%)'), t('Difference (percentage points)', 'Écart (points de pourcentage)'), t('Census', 'Recensement')]]
        .concat(rep.iscRacialized.map(r => [r[0], r[1], r[2], round1(r[1] - r[2]), r[3]])));
    sources(ctx, D, ['tbs-representation']);
  }

  /* ---------------- 6. Staffing survey compared ---------------- */
  function staffingCompare() {
    const host = $('bt-staffing-output');
    if (!host) return;
    const grid = el('div', host, null, 'bt-cards');
    for (const s of D.snps) {
      const card = el('article', grid, null, 'bt-card');
      el('h3', card, s[lang]);
      el('p', card, s.better === 'lower' ? t('A lower share is more favourable.', 'Une part plus faible est plus favorable.') : t('A higher share is more favourable.', 'Une part plus élevée est plus favorable.'), 'bt-kicker');
      bars(card, s.q, [
        {label: t('Black, ISC', 'Noirs, SAC'), value: s.ib[0], mark: true},
        {label: t('All, ISC', 'Ensemble, SAC'), value: s.ia[0]},
        {label: t('Black, public service', 'Noirs, fonction publique'), value: s.pb[0]},
        {label: t('All, public service', 'Ensemble, fonction publique'), value: s.pa[0]},
      ]);
      const gap = s.ib[0] - s.ia[0];
      const worse = s.better === 'lower' ? gap > 0 : gap < 0;
      el('p', card, t('Black respondents at ISC compared with all ISC respondents: ', 'Répondants noirs de SAC par rapport à l’ensemble des répondants de SAC : ') + ptsWords(gap) +
        (gap === 0 ? '' : worse ? t(' (less favourable)', ' (moins favorable)') : t(' (more favourable)', ' (plus favorable)')), 'bt-card-gap');
    }
    tableBlock(host, t('2025 staffing survey results', 'Résultats du sondage sur la dotation de 2025'),
      [t('Measure', 'Mesure'), t('Black, ISC', 'Noirs, SAC'), t('All, ISC', 'Ensemble, SAC'), t('Black, public service', 'Noirs, fonction publique'), t('All, public service', 'Ensemble, fonction publique'),
        t('Black ISC minus all ISC (points)', 'Noirs SAC moins ensemble SAC (points)'), t('Weighted base, Black ISC', 'Base pondérée, noirs SAC')],
      D.snps.map(s => [s.q + ' · ' + s[lang], pct(s.ib[0]), pct(s.ia[0]), pct(s.pb[0]), pct(s.pa[0]), pts(s.ib[0] - s.ia[0]), int(s.ib[1])]));
    const actions = el('div', host, null, 'bt-actions');
    csvButton(actions, t('Download this table (CSV)', 'Télécharger ce tableau (CSV)'), 'staffing-survey-2025-comparison', () =>
      [[t('Question code', 'Code de la question'), t('Measure', 'Mesure'), t('Higher or lower is more favourable', 'Plus élevé ou plus faible est plus favorable'),
        t('Black, ISC (%)', 'Noirs, SAC (%)'), t('Weighted base, Black ISC', 'Base pondérée, noirs SAC'), t('All, ISC (%)', 'Ensemble, SAC (%)'), t('Weighted base, all ISC', 'Base pondérée, ensemble SAC'),
        t('Black, public service (%)', 'Noirs, fonction publique (%)'), t('Weighted base, Black public service', 'Base pondérée, noirs fonction publique'), t('All, public service (%)', 'Ensemble, fonction publique (%)'), t('Weighted base, all public service', 'Base pondérée, ensemble fonction publique')]]
        .concat(D.snps.map(s => [s.q, s[lang], s.better === 'lower' ? t('Lower', 'Plus faible') : t('Higher', 'Plus élevé'), s.ib[0], s.ib[1], s.ia[0], s.ia[1], s.pb[0], s.pb[1], s.pa[0], s.pa[1]])));
    note(host, t('Results are weighted survey estimates rounded to whole percentages. Weighted bases are survey estimates, not headcounts. “All” includes Black respondents. Each question has its own base: some are asked only of people who applied or took part in a staffing process.',
      'Les résultats sont des estimations pondérées arrondies au pourcentage entier. Les bases pondérées sont des estimations, et non des effectifs. « Ensemble » comprend les répondants noirs. Chaque question a sa propre base : certaines ne sont posées qu’aux personnes ayant postulé ou participé à un processus de dotation.'));
    const detail = el('p', host);
    link(detail, t('See every response option for each question, with Black respondents across the public service, in the staffing survey section', 'Voir toutes les options de réponse de chaque question, avec les répondants noirs de l’ensemble de la fonction publique, dans la section sur le sondage sur la dotation'), '#staffing-survey');
    sources(host, D, ['snps-2025']);
  }

  /* ---------------- 7. Staffing pipeline ---------------- */
  function pipeline() {
    const host = $('bt-pipeline-output');
    if (!host) return;
    const years = fullYears();
    const controls = el('div', host, null, 'bt-controls');
    const year = field(controls, 'bt-pipeline-year', t('Fiscal year', 'Exercice'));
    fill(year, years.slice().reverse().map(y => [y, yearLabel(y)]), years.at(-1));
    const out = el('div', host);
    const draw = () => {
      out.replaceChildren();
      const stages = pipelineFor(year.value);
      const s = Object.fromEntries(stages.map(x => [x.stage, x.row?.[3]]));
      const max = Math.max(5, Math.ceil(Math.max(...stages.map(x => x.row?.[3] ?? 0)) + 1));
      bars(out, t(`Black people as a share of each ISC staffing measure, ${yearLabel(year.value)}`, `Part des personnes noires dans chaque mesure de dotation de SAC, ${yearLabel(year.value)}`),
        stages.map(x => ({label: stageLabel[x.stage], value: x.row?.[3], mark: x.stage === 'Employees', note: x.row ? t('Black: ', 'Noirs : ') + int(x.row[2]) : ''})), max);
      const lines = [];
      if (isPct(s.Applicants) && isPct(s.Hires)) lines.push(t(
        `The Black share of hires (${pct(s.Hires)}) was ${pts(round1(s.Hires - s.Applicants))} points from the Black share of applicants (${pct(s.Applicants)}).`,
        `La part des personnes noires dans les embauches (${pct(s.Hires)}) s’écartait de ${pts(round1(s.Hires - s.Applicants))} points de leur part dans les postulants (${pct(s.Applicants)}).`));
      if (isPct(s.Employees)) for (const k of ['Promotions', 'Acting appointments']) if (isPct(s[k])) lines.push(t(
        `The Black share of ${stageLabel[k].toLowerCase()} (${pct(s[k])}) was ${pts(round1(s[k] - s.Employees))} points from the Black share of employees (${pct(s.Employees)}).`,
        `La part des personnes noires dans les ${stageLabel[k].toLowerCase()} (${pct(s[k])}) s’écartait de ${pts(round1(s[k] - s.Employees))} points de leur part dans l’effectif (${pct(s.Employees)}).`));
      lines.forEach(line => el('p', out, line, 'bt-summary'));
    };
    year.addEventListener('change', draw);
    draw();
    tableBlock(host, t('Black share of each ISC staffing measure, by fiscal year (%)', 'Part des personnes noires dans chaque mesure de dotation de SAC, par exercice (%)'),
      [t('Fiscal year', 'Exercice'), ...Object.values(stageLabel)],
      [...new Set(D.pipeline.map(r => r[0]))].sort().map(y => [yearLabel(y), ...pipelineFor(y).map(x => x.row ? pct(x.row[3]) : na)]));
    const actions = el('div', host, null, 'bt-actions');
    csvButton(actions, t('Download all years (CSV)', 'Télécharger tous les exercices (CSV)'), 'staffing-pipeline', () =>
      [[t('Fiscal year', 'Exercice'), t('Measure', 'Mesure'), t('Black count', 'Nombre de personnes noires'), t('Black share of all records at this stage (%)', 'Part des personnes noires dans l’ensemble des dossiers à cette étape (%)')]]
        .concat(D.pipeline.map(r => [r[0], stageLabel[r[1]] || r[1], r[2], r[3]])));
    note(host, t('Each share is the Black count divided by the ISC total for that measure, as published by the Public Service Commission. Applicants include people from outside ISC and may be counted once per process. Hires, promotions and acting appointments count staffing activities, not unique people, and are not matched to applicants. A lower share at a later stage is a reason to examine that step; it does not by itself show why the share is lower. The 2025–26 file gives applicants only.',
      'Chaque part correspond au nombre de personnes noires divisé par le total de SAC pour cette mesure, tel que publié par la Commission de la fonction publique. Les postulants comprennent des personnes de l’extérieur de SAC et peuvent être comptés une fois par processus. Les embauches, promotions et nominations intérimaires comptent des activités de dotation, et non des personnes distinctes; elles ne sont pas reliées aux postulants. Une part plus faible à une étape ultérieure justifie d’examiner cette étape, sans en expliquer la cause. Le fichier de 2025–2026 ne donne que les postulants.'));
    const compare = el('p', host);
    link(compare, t('Compare each share with the Public Service Commission total for the public service, in Hiring and promotions', 'Comparer chaque part avec le total de la fonction publique publié par la Commission de la fonction publique, dans Embauche et promotions'), '#appointments');
    const federal = el('p', host);
    link(federal, t('See the public-service-wide recruitment funnel for Black candidates, from application to appointment', 'Voir l’entonnoir de recrutement des candidats noirs dans l’ensemble de la fonction publique, de la candidature à la nomination'),
      '../../communities/black/' + (fr ? '?lang=fr' : '?lang=en') + '#first-careers');
    sources(host, D, ['psc-ee']);
  }

  /* ---------------- 8. Data request ---------------- */
  function dataRequest() {
    const box = $('bt-request-text');
    if (!box) return;
    const copy = $('bt-request-copy');
    const save = $('bt-request-download');
    const status = $('bt-request-status');
    copy?.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(box.value); status.textContent = t('Copied.', 'Copié.'); }
      catch { box.select(); status.textContent = t('Select the text and copy it.', 'Sélectionnez le texte et copiez-le.'); }
    });
    save?.addEventListener('click', () => saveText('isc-black-data-request-' + lang + '.txt', box.value, 'text/plain;charset=utf-8'));
  }

  function fail() {
    for (const id of ['bt-signals-output', 'bt-gaps-output', 'bt-question-output', 'bt-branch-output', 'bt-representation-output', 'bt-staffing-output', 'bt-pipeline-output']) {
      const host = $(id);
      if (host && !host.children.length) el('p', host, t('This view could not be loaded. The other evidence and source links on this page are still available.', 'Impossible de charger cette vue. Les autres données et les liens vers les sources de cette page restent accessibles.'), 'bt-note');
    }
  }

  dataRequest();
  fetch(new URL('../data/isc-black-toolkit.json', script.src), {credentials: 'same-origin'})
    .then(r => { if (!r.ok) throw Error('Toolkit data unavailable'); return r.json(); })
    .then(data => {
      if (!data?.pses?.questions?.length || !data.sources) throw Error('Unexpected toolkit data');
      D = data;
      const steps = [questionView, signals, surveyGaps, branchGaps, representation, staffingCompare, pipeline];
      for (const step of steps) {
        try { step(); } catch (e) { console.error(e); }
      }
      fail();
      document.dispatchEvent(new CustomEvent('isc-black-toolkit-ready'));
    })
    .catch(fail);
})();
