(() => {
  'use strict';
  const script = document.currentScript;
  const panel = document.getElementById('matched-workplace-comparisons');
  if (!script || !panel) return;
  const fr = document.documentElement.lang.startsWith('fr');
  const t = (en, francais) => fr ? francais : en;
  const locale = fr ? 'fr-CA' : 'en-CA';
  const fmt = new Intl.NumberFormat(locale, {maximumFractionDigits: 1});
  const themeNames = new Map([
    ['harassment', t('Harassment', 'Harcèlement')],
    ['discrimination', t('Discrimination', 'Discrimination')],
    ['raise-concerns', t('Raising concerns', 'Signalement de préoccupations')],
  ]);
  const groups = new Map([
    ['isc-black', t('Black respondents at ISC', 'Répondants noirs à SAC')],
    ['isc-not-black', t('Respondents not identified as Black at ISC', 'Répondants non identifiés comme noirs à SAC')],
    ['isc-other-racialized', t('All other racialized respondents at ISC', 'Tous les autres répondants racisés à SAC')],
    ['federal-black', t('Black respondents across the federal public service', 'Répondants noirs dans l’ensemble de la fonction publique fédérale')],
  ]);
  const host = panel.querySelector('[data-mwc-output]');
  const status = panel.querySelector('[data-mwc-status]');
  function el(tag, parent, label) {
    const n = document.createElement(tag);
    if (label !== undefined) n.textContent = label;
    parent.append(n);
    return n;
  }
  function validate(rows) {
    if (!Array.isArray(rows) || rows.length === 0 || rows.length > 300) throw Error('Invalid comparison data');
    const sets = new Map();
    for (const row of rows) {
      const {year, theme, q, en, fr: wordingFr, group, percent, n} = row ?? {};
      if (!/^(?:19|20)\d{2}(?:–\d{2})?$/.test(year) || !themeNames.has(theme) ||
          !/^Q\d+[A-Z]?$/i.test(q) || !groups.has(group) ||
          typeof en !== 'string' || en.trim().length < 12 ||
          typeof wordingFr !== 'string' || wordingFr.trim().length < 12 ||
          (percent !== null && (!Number.isFinite(percent) || percent < 0 || percent > 100)) ||
          (n !== null && (!Number.isInteger(n) || n < 0)) || (percent === null && n !== null) ||
          (percent !== null && n === 0)) throw Error('Invalid comparison row');
      const key = year + '|' + theme;
      if (!sets.has(key)) sets.set(key, {year, theme, q, en, fr: wordingFr, rows: new Map()});
      const set = sets.get(key);
      if (set.q !== q || set.en !== en || set.fr !== wordingFr || set.rows.has(group)) {
        throw Error('Ambiguous question or duplicate group');
      }
      set.rows.set(group, {percent, n});
    }
    for (const set of sets.values()) if (!set.rows.has('isc-black')) throw Error('Missing ISC group');
    return [...sets.values()].sort((a, b) => b.year.localeCompare(a.year));
  }
  function selectField(root, id, label) {
    const field = el('div', root);
    const caption = el('label', field, label);
    caption.htmlFor = id;
    const input = el('select', field);
    input.id = id;
    return input;
  }
  function setOptions(select, values, preferred) {
    select.replaceChildren();
    for (const [id, label] of values) {
      const option = el('option', select, label);
      option.value = id;
    }
    if ([...select.options].some(o => o.value === preferred)) select.value = preferred;
  }
  const quote = v => {
    let s = String(v);
    if (/^[\s\uFEFF]*[=+@-]/u.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  function download(current, rows) {
    const csv = '\ufeff' + rows.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n';
    const href = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
    const a = el('a', document.body);
    a.href = href;
    a.download = 'isc-black-' + current.theme + '-' + current.year.replace('–', '-') + (fr ? '-fr' : '-en') + '.csv';
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  function build(sets) {
    const controls = el('div', host);
    controls.className = 'mwc-controls';
    const topic = selectField(controls, 'mwc-theme', t('Workplace experience', 'Expérience en milieu de travail'));
    const year = selectField(controls, 'mwc-year', t('Survey cycle', 'Cycle du sondage'));
    const output = el('div', host);
    output.className = 'mwc-result';
    setOptions(topic, [...themeNames].filter(([id]) => sets.some(s => s.theme === id)), 'harassment');
    function draw() {
      const active = sets.find(s => s.year === year.value && s.theme === topic.value);
      if (!active) return;
      output.replaceChildren();
      const question = active.q + ' · ' + (fr ? active.fr : active.en);
      const title = el('p', output, question);
      title.className = 'mwc-question';
      const scroll = el('div', output);
      scroll.className = 'scroll-table mwc-scroll';
      scroll.tabIndex = 0;
      scroll.setAttribute('role', 'region');
      scroll.setAttribute('aria-label', t('Survey comparison table', 'Tableau de comparaison du sondage'));
      scroll.setAttribute('data-no-visual', '');
      const table = el('table', scroll);
      el('caption', table, t('Published results for this question: ', 'Résultats publiés pour cette question : ') + active.year);
      const headings = [t('Respondents', 'Répondants'), t('Yes', 'Oui'), t('Published response base', 'Base de répondants publiée')];
      const header = el('tr', el('thead', table));
      for (const name of headings) el('th', header, name).scope = 'col';
      const body = el('tbody', table);
      const csvRows = [[t('Survey cycle', 'Cycle du sondage'), t('Question code', 'Code de la question'), t('Question', 'Question'),
                         headings[0], t('Yes (percent)', 'Oui (pourcentage)'), headings[2], t('Status', 'Statut')]];
      const notPublished = t('Not published here', 'Non publié ici');
      const localComparator = active.year === '2022–23' ? 'isc-other-racialized' : 'isc-not-black';
      for (const [key, name] of groups) {
        if (key.startsWith('isc-') && key !== 'isc-black' && key !== localComparator && !active.rows.has(key)) continue;
        const entry = active.rows.get(key);
        const found = entry?.percent != null;
        const base = found && entry.n !== null ? fmt.format(entry.n) : notPublished;
        const row = el('tr', body);
        el('th', row, name).scope = 'row';
        el('td', row, found ? fmt.format(entry.percent) + (fr ? '\u00a0%' : '%') : notPublished);
        el('td', row, base);
        csvRows.push([active.year, active.q, fr ? active.fr : active.en, name, found ? entry.percent : '',
                      found && entry.n !== null ? entry.n : '', found ? t('Published', 'Publié') : notPublished]);
      }
      const isc = active.rows.get('isc-black')?.percent;
      const other = active.rows.get(localComparator)?.percent;
      if (isc != null && other != null) {
        const difference = Math.round((isc - other) * 10) / 10;
        const sign = difference > 0 ? '+' : '';
        const context = localComparator === 'isc-other-racialized'
          ? t('Difference within ISC (Black minus other racialized respondents): ', 'Écart à SAC (répondants noirs moins autres répondants racisés) : ')
          : t('Difference within ISC (Black minus not Black): ', 'Écart à SAC (répondants noirs moins répondants non noirs) : ');
        el('p', output, context + sign + fmt.format(difference) + t(' percentage points, calculated from the published rounded percentages.',
            ' points de pourcentage, calculés à partir des pourcentages arrondis publiés.'));
      }
      el('p', output, t('The ISC comparison groups differ by cycle. Do not compare the size of these gaps over time. The federal result includes ISC and is shown for context; the differences do not establish why an outcome occurred.',
          'Les groupes de comparaison à SAC diffèrent selon le cycle. Ne comparez pas l’ampleur de ces écarts au fil du temps. Le résultat fédéral englobe SAC et sert de contexte. Les écarts ne révèlent pas les causes des résultats.'));
      const button = el('button', output, t('Download these results (CSV)', 'Télécharger ces résultats (CSV)'));
      button.type = 'button';
      button.addEventListener('click', () => download(active, csvRows));
      status.textContent = t('Showing ', 'Affichage : ') + themeNames.get(active.theme) + ' · ' + active.year;
    }
    function updateYears() {
      setOptions(year, sets.filter(s => s.theme === topic.value).map(s => [s.year, s.year]), year.value);
      draw();
    }
    topic.addEventListener('change', updateYears);
    year.addEventListener('change', draw);
    updateYears();
  }
  fetch(new URL('../data/isc-black-matched-comparisons.json', script.src), {credentials:'same-origin'})
    .then(response => {
      if (!response.ok) throw Error('Comparison data unavailable');
      return response.json();
    })
    .then(validate)
    .then(build)
    .catch(() => { status.textContent = t('The comparisons could not load. The other evidence on this page is still available.',
      'Impossible de charger les comparaisons. Les autres données de cette page restent accessibles.'); });
})();
