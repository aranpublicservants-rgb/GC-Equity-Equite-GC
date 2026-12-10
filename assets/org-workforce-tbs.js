/* Treasury Board workforce headcounts, March 31, 2010–2026. GC-0269/70/71/72. */
(() => {
  'use strict';
  const dir = 'data/open-canada-2026-11/tbs-fps-population-2010-2026/';
  const stems = {
    total: 'population-of-the-federal-public-service-by-department-or-agency-march-2026-',
    tenure: 'population-of-the-federal-public-service-by-department-and-tenure-march-2026-'
  };
  const sources = Object.fromEntries(Object.entries(stems).map(([type, stem]) => [type, { en: dir + stem + 'en.csv', fr: dir + stem + 'fr.csv' }]));
  const tenureLabels = [
    ['Indeterminate', 'Période indéterminée'], ['Term', 'Période déterminée'],
    ['Casual', 'Employé occasionnel'], ['Student', 'Étudiant'], ['Unknown', 'Non disponible']
  ];
  const universes = {
    CPA: ['Core public administration', 'Administration publique centrale'],
    SA: ['Separate agencies', 'Organismes distincts']
  };
  const universeFr = { CPA: 'APC', SA: 'OD' };
  // One publisher spelling varies between the two French sheets; exact English key verified in both.
  const frenchTenureAlias = new Map([[
    'Office of the Secretary to the Governor General',
    ['Bureau du secrétaire du gouverneur général', 'Bureau du secrétaire du Gouverneur general']
  ]]);
  const words = {
    title: ['Workforce size and employment type', 'Effectif et durée d’emploi'],
    intro: ['Compare published employee counts by organization and employment type as of March 31 each year, from 2010 to 2026.', 'Comparez le nombre publié de personnes employées par organisme et durée d’emploi au 31 mars de chaque année, de 2010 à 2026.'],
    scope: ['The Treasury Board figures cover active employees in the core public administration and covered separate agencies. Some separate agencies are not in the pay-system data. Organizations can merge or change names, so historical names stay as published.', 'Les chiffres du Conseil du Trésor couvrent le personnel actif de l’administration publique centrale et des organismes distincts visés. Certains organismes distincts ne figurent pas dans les données du système de paye. Les organismes peuvent fusionner ou changer de nom : les noms historiques sont conservés tels qu’ils ont été publiés.'],
    missingNote: ['“Not listed” means this source does not list that employment type for this organization and year. It is blank in the filtered download, not zero. “Unknown” is a category published by Treasury Board.', '« Non indiqué » signifie que la source ne présente pas cette durée d’emploi pour cet organisme et cette année. La cellule est vide dans le fichier filtré, et non égale à zéro. « Non disponible » est une catégorie publiée par le Conseil du Trésor.'],
    year: ['Year', 'Année'], employer: ['Organization', 'Organisme'], all: ['All organizations', 'Tous les organismes'],
    universe: ['Population', 'Population'], total: ['Total employees', 'Effectif total'],
    caption: ['Published March 31 employee counts', 'Effectifs publiés au 31 mars'],
    missing: ['Not listed', 'Non indiqué'],
    source: ['Source: Treasury Board of Canada Secretariat, Federal public service statistics, March 2026', 'Source : Secrétariat du Conseil du Trésor du Canada, Statistiques sur la fonction publique fédérale, mars 2026'],
    originalTotal: ['Download original employer totals (CSV)', 'Télécharger les effectifs d’origine par organisme (CSV)'],
    originalTenure: ['Download original employment type counts (CSV)', 'Télécharger les effectifs d’origine par durée d’emploi (CSV)'],
    filtered: ['Download matching rows (CSV)', 'Télécharger les lignes correspondantes (CSV)'],
    rows: ['Organizations shown: ', 'Organismes affichés : '],
    loading: ['Loading published figures…', 'Chargement des chiffres publiés…'],
    unavailable: ['The table is unavailable. You can still download the original files.', 'Le tableau n’est pas disponible. Vous pouvez toujours télécharger les fichiers d’origine.'],
    empty: ['No published result for this organization and year.', 'Aucun résultat publié pour cet organisme et cette année.']
  };
  const publisher = {
    en: 'https://open.canada.ca/data/en/dataset/f0d12b41-54dc-4784-ad2b-83dffed2ab84',
    fr: 'https://ouvert.canada.ca/data/fr/dataset/f0d12b41-54dc-4784-ad2b-83dffed2ab84'
  };
  const exactHeaders = {
    total: [
      ['Year', 'Universe', 'Department or agency', 'Number of employees'],
      ['Année', 'Univers', 'Ministère ou organisme', 'Nombre des employés']
    ],
    tenure: [
      ['Year', 'Department or agency', 'Tenure', 'Number of employees'],
      ['Année', 'Ministère ou organisme', 'Durée d’emploi', 'Nombre des employés']
    ]
  };
  const key = (...xs) => JSON.stringify(xs);
  function requireCondition(pass) { if (!pass) throw Error('Invalid paired Treasury Board workforce sources'); }
  function parseCSV(text) {
    const rows = [];
    let row = [], value = '', quoted = false, afterQuote = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"') {
          if (text[i + 1] === '"') { value += '"'; i++; }
          else { quoted = false; afterQuote = true; }
        } else value += c;
      } else if (c === ',' || c === '\r' || c === '\n') {
        row.push(value); value = ''; afterQuote = false;
        if (c !== ',') {
          if (c === '\r' && text[i + 1] === '\n') i++;
          if (row.length !== 1 || row[0] !== '') rows.push(row);
          row = [];
        }
      } else if (c === '"' && !value && !afterQuote) quoted = true;
      else {
        requireCondition(!afterQuote && c !== '"');
        value += c;
      }
    }
    requireCondition(!quoted);
    if (value || row.length || afterQuote) { row.push(value); rows.push(row); }
    return rows;
  }
  function decode(bytes, type, language) {
    const text = new TextDecoder(language === 'fr' ? 'windows-1252' : 'utf-8', { fatal: true }).decode(bytes);
    requireCondition(!/[\u0080-\u009F\uFFFD]/.test(text));
    const [header, ...rows] = parseCSV(text);
    requireCondition(key(...header) === key(...exactHeaders[type][language === 'fr' ? 1 : 0]) && rows.length > 0);
    for (const row of rows) requireCondition(row.length === 4 && /^20\d{2}$/.test(row[0]) && row[1] && row[2] && /^\d+$/.test(row[3]) && Number.isSafeInteger(Number(row[3])));
    return rows;
  }
  function buildModel(input) {
    const totals = new Map(), aliases = new Map(), reverse = new Map(), tenureNames = new Map(tenureLabels);
    function pairEmployer(en, fr) {
      requireCondition((!aliases.has(en) || aliases.get(en) === fr) && (!reverse.has(fr) || reverse.get(fr) === en));
      aliases.set(en, fr); reverse.set(fr, en);
    }
    requireCondition(input.total.en.length === input.total.fr.length && input.tenure.en.length === input.tenure.fr.length);
    for (const [i, [year, pop, employer, n]] of input.total.en.entries()) {
      const [yfr, pfr, efr, nfr] = input.total.fr[i];
      requireCondition(year === yfr && n === nfr && universeFr[pop] === pfr);
      pairEmployer(employer, efr);
      const id = key(year, employer);
      requireCondition(!totals.has(id));
      totals.set(id, { year, universe: pop, employer, total: n, tenure: new Map() });
    }
    for (const [i, [year, employer, type, n]] of input.tenure.en.entries()) {
      const [yfr, efr, tfr, nfr] = input.tenure.fr[i];
      const frTotal = aliases.get(employer), spellings = frenchTenureAlias.get(employer);
      const sameEmployer = frTotal === efr || (spellings && frTotal === spellings[0] && efr === spellings[1]);
      requireCondition(year === yfr && n === nfr && tenureNames.get(type) === tfr && sameEmployer);
      const total = totals.get(key(year, employer));
      requireCondition(total && !total.tenure.has(type));
      total.tenure.set(type, n);
    }
    for (const row of totals.values()) {
      requireCondition(row.tenure.size && [...row.tenure.values()].reduce((sum, v) => sum + Number(v), 0) === Number(row.total));
    }
    return { rows: [...totals.values()], aliases };
  }
  const labels = (l) => {
    const locale = l === 'fr' ? 1 : 0;
    return [words.employer[locale], words.universe[locale], words.total[locale], ...tenureLabels.map(x => x[locale])];
  };
  function cells(model, row, l, display) {
    const locale = l === 'fr' ? 1 : 0;
    const vals = [row.total, ...tenureLabels.map(([en]) => row.tenure.get(en))];
    const fmt = new Intl.NumberFormat(l === 'fr' ? 'fr-CA' : 'en-CA');
    return [locale ? model.aliases.get(row.employer) : row.employer, universes[row.universe][locale],
      ...vals.map(value => value === undefined ? (display ? words.missing[locale] : '') : (display ? fmt.format(Number(value)) : value))];
  }
  const csvCell = v => '"' + String(v).replace(/"/g, '""') + '"';
  function matchingCSV(model, rows, l) {
    const header = [words.year[l === 'fr' ? 1 : 0], ...labels(l)];
    return '\uFEFF' + [header, ...rows.map(row => [row.year, ...cells(model, row, l, false)])].map(one => one.map(csvCell).join(',')).join('\r\n') + '\r\n';
  }
  function boot(mount) {
    const language = () => document.documentElement.lang.toLowerCase().startsWith('fr') ? 'fr' : 'en';
    const t = k => words[k][language() === 'fr' ? 1 : 0];
    const make = (tag, content = '') => Object.assign(document.createElement(tag), { textContent: content });
    const intro = make('p'), scope = make('p'), caveat = make('p'), title = make('h2');
    title.id = mount.id + '-title';
    const filters = make('div'), year = make('select'), employer = make('select'), yearText = make('span'), employerText = make('span');
    filters.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr));gap:.75rem';
    const yLabel = make('label'), eLabel = make('label');
    yLabel.append(yearText, year); eLabel.append(employerText, employer); filters.append(yLabel, eLabel);
    const status = make('p'); status.setAttribute('role', 'status');
    const reader = make('div'); reader.className = 'table-wrap'; reader.style.cssText = 'max-width:100%;overflow:auto';
    reader.tabIndex = 0; reader.setAttribute('role','region'); reader.setAttribute('aria-labelledby',title.id);
    const table = make('table'), caption = make('caption'), head = make('thead'), body = make('tbody');
    table.append(caption, head, body); reader.append(table);
    const controls = make('div'); controls.className = 'actions';
    const filtered = make('button'), originalTotal = make('a'), originalTenure = make('a'), source = make('a'), sourceLine = make('p');
    filtered.type = 'button'; originalTotal.download = ''; originalTenure.download = ''; sourceLine.append(source);
    controls.append(filtered, originalTotal, originalTenure);
    const rendered = make('div');
    rendered.append(title, intro, scope, filters, status, reader, caveat, sourceLine, controls);
    mount.replaceChildren(rendered); mount.setAttribute('aria-labelledby',title.id);
    let model, failed = false, visible = [];
    function refreshRows() {
      const l = language();
      visible = model.rows.filter(row => row.year === year.value && (!employer.value || row.employer === employer.value));
      visible.sort((a,b) => (l === 'fr' ? model.aliases.get(a.employer) : a.employer).localeCompare(l === 'fr' ? model.aliases.get(b.employer) : b.employer,l));
      const tr = make('tr');
      for (const name of labels(l)) {
        const th = make('th',name); th.scope = 'col'; tr.append(th);
      }
      head.replaceChildren(tr);
      body.replaceChildren(...visible.map(row => {
        const r = make('tr');
        cells(model,row,l,true).forEach((value,i) => {
          const c = make(i === 0 ? 'th' : 'td', value);
          if (i === 0) { c.scope = 'row'; c.style.position = 'static'; }
          r.append(c);
        });
        return r;
      }));
      reader.hidden = !visible.length; filtered.disabled = !visible.length;
      status.textContent = visible.length ? t('rows') + visible.length : t('empty');
    }
    function fill(select, pairs) {
      const current = select.value;
      select.replaceChildren(...pairs.map(([value,label]) => new Option(label,value)));
      if (pairs.some(([key]) => key === current)) select.value = current;
    }
    function render() {
      const l = language();
      for (const [node,k] of [[title,'title'],[intro,'intro'],[scope,'scope'],[yearText,'year'],[employerText,'employer'],[caption,'caption'],[caveat,'missingNote'],[source,'source'],[filtered,'filtered'],[originalTotal,'originalTotal'],[originalTenure,'originalTenure']]) node.textContent = t(k);
      source.href = publisher[l]; originalTotal.href = sources.total[l]; originalTenure.href = sources.tenure[l];
      filters.style.display = model ? 'grid' : 'none'; filtered.style.display = model ? '' : 'none';
      if (!model) { reader.hidden = true; status.textContent = t(failed ? 'unavailable' : 'loading'); return; }
      const years = [...new Set(model.rows.map(row => row.year))].sort().reverse();
      const names = [...model.aliases].map(([en,fr]) => [en,l === 'fr' ? fr : en]).sort((a,b) => a[1].localeCompare(b[1],l));
      fill(year,years.map(y => [y,y])); fill(employer,[['',t('all')],...names]);
      refreshRows();
    }
    year.addEventListener('change',refreshRows); employer.addEventListener('change',refreshRows);
    filtered.addEventListener('click',() => {
      if (!visible.length) return;
      const l = language(), url = URL.createObjectURL(new Blob([matchingCSV(model,visible,l)], { type:'text/csv;charset=utf-8' }));
      const a = make('a'); a.href = url; a.download = 'tbs-workforce-size-employment-type-' + year.value + '-' + l + '.csv';
      a.click(); setTimeout(() => URL.revokeObjectURL(url),1000);
    });
    new MutationObserver(render).observe(document.documentElement,{ attributes:true,attributeFilter:['lang'] });
    render();
    const load = async (type, locale) => {
      const response = await fetch(sources[type][locale]); requireCondition(response.ok);
      return decode(await response.arrayBuffer(),type,locale);
    };
    Promise.all([load('total','en'),load('total','fr'),load('tenure','en'),load('tenure','fr')])
      .then(([te,tf,ne,nf]) => { model = buildModel({ total:{en:te,fr:tf},tenure:{en:ne,fr:nf} }); render(); })
      .catch(() => { failed = true; render(); });
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { sources, parseCSV, decode, buildModel, cells, matchingCSV };
  if (typeof document !== 'undefined') {
    const mount = document.querySelector('[data-tbs-workforce]');
    if (mount) boot(mount);
  }
})();
