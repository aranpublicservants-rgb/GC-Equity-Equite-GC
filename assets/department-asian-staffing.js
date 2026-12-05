/* Opt-in staffing summary; reads the existing GC Equity Asian subgroup extract. */
(() => {
  'use strict';
  const script = document.currentScript;
  const profile = document.querySelector('#dp-data');
  if (!script?.hasAttribute('data-gce-asian-staffing')) return;
  const pilot = new Map([
    ['esdc', 'Employment and Social Development Canada'],
    ['immigration-refugees-and-citizenship-canada', 'Immigration, Refugees and Citizenship Canada'],
    ['public-services-and-procurement-canada', 'Public Services and Procurement Canada'],
    ['canada-border-services-agency', 'Canada Border Services Agency'],
    ['environment-and-climate-change-canada', 'Environment and Climate Change Canada'],
    ['global-affairs-canada', 'Global Affairs Canada'],
    ['health-canada', 'Health Canada'],
    ['shared-services-canada', 'Shared Services Canada'],
    ['statistics-canada', 'Statistics Canada'],
    ['agriculture-and-agri-food-canada', 'Agriculture and Agri-Food Canada'],
    ['correctional-service-canada', 'Correctional Service Canada'],
    ['department-of-justice-canada', 'Department of Justice Canada'],
    ['immigration-and-refugee-board-of-canada', 'Immigration and Refugee Board of Canada'],
    ['innovation-science-and-economic-development-canada', 'Innovation, Science and Economic Development Canada'],
    ['natural-resources-canada', 'Natural Resources Canada'],
    ['public-health-agency-of-canada', 'Public Health Agency of Canada'],
    ['public-safety-canada', 'Public Safety Canada'],
    ['transport-canada', 'Transport Canada'],
    ['treasury-board-of-canada-secretariat', 'Treasury Board of Canada Secretariat']
  ]);
  // Reviewed English publisher variants; require the exact bilingual identity.
  const publisherNames = new Map([
    ['office-of-the-superintendent-of-financial-institutions-canada', {
      profile: 'Office of the Superintendent of Financial Institutions Canada',
      source: 'Office of the Superintendent of Financial Institutions',
      fr: 'Bureau du surintendant des institutions financières'
    }],
    ['veterans-affairs-canada', {
      profile: 'Veterans Affairs Canada',
      source: 'Veteran Affairs Canada',
      fr: 'Anciens Combattants Canada'
    }]
  ]);
  let org, publisher;
  if (profile) {
    try { org = JSON.parse(profile.textContent); } catch { return; }
    publisher = publisherNames.get(org.id);
    if (publisher) {
      if (org.en !== publisher.profile || org.fr !== publisher.fr) return;
    } else if (!pilot.has(org.id) || pilot.get(org.id) !== org.en) return;
  } else {
    // These two reviewed bespoke pages have no generated department-profile JSON.
    const departments = new Map([
      ['dfo', 'Fisheries and Oceans Canada'],
      ['isc', 'Indigenous Services Canada']
    ]);
    const id = script.getAttribute('data-gce-asian-staffing');
    const en = departments.get(id);
    if (!en || document.querySelector('#lang-en h1')?.textContent.trim() !== 'Equity at ' + en) return;
    org = {id, en};
  }
  const site = new URL('../', script.src);
  const here = new URL(location.href);
  const path = new URL(org.id + '/', site).pathname;
  if (site.origin !== here.origin || ![path, path + 'index.html'].includes(here.pathname)) return;
  const destinations = [['en', 'hiring'], ['fr', 'embauche']].map(([lang, id]) => {
    const heading = document.querySelector('#lang-' + lang + ' #' + id);
    return [lang, heading?.closest('section')];
  });
  // Require both standard sections so a partial page never silently loses language parity.
  if (destinations.some(([, section]) => !section || section.dataset.gceAsianStaffingMount === '1')) return;

  destinations.forEach(([, section]) => { section.dataset.gceAsianStaffingMount = '1'; });

  const fields = ['Organization (EN)', 'Organisation (FR)', 'Group (EN)', 'Groupe (FR)',
    'Yes (%) / Oui (%)', 'No (%) / Non (%)', 'Don’t know (%) / Ne sait pas (%)', 'Weighted base / Base pondérée'];
  const ranks = new Map(['South Asian','Chinese','Southeast Asian','Filipino','Korean','Japanese','West Asian'].map((name, i) => [name, i]));
  const source = new URL('racialized-racises/asian/staffing-barriers-organizations.csv', site);
  const resource = '/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22/resource/143635eb-63b9-4756-8831-d8a2b0585e78';

  function readCsv(text) {
    const rows = [];
    let row = [], field = '', inQuotes = false, closed = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
        else if (ch === '"') { inQuotes = false; closed = true; }
        else field += ch;
      } else if (ch === ',' || ch === '\n' || ch === '\r') {
        row.push(field);
        field = '';
        closed = false;
        if (ch !== ',') {
          if (ch === '\r' && text[i + 1] === '\n') i++;
          rows.push(row);
          row = [];
        }
      } else if (ch === '"') {
        if (field || closed) throw Error('Invalid quote');
        inQuotes = true;
      } else {
        if (closed) throw Error('Invalid quoted field');
        field += ch;
      }
    }
    if (inQuotes) throw Error('Unclosed field');
    if (field || row.length || closed) rows.push([...row, field]);
    return rows;
  }

  function pick(text) {
    const [head, ...records] = readCsv(text.replace(/^\uFEFF/, ''));
    if (JSON.stringify(head) !== JSON.stringify(fields)) throw Error('Unknown source columns');
    const rows = records.filter(row => row[0] === (publisher?.source || org.en));
    if (publisher && rows.some(row => row[1] !== publisher.fr)) throw Error('Unverifiable bilingual source label');
    const pct = v => /^\d{1,3}\.\d$/.test(v) && +v <= 100;
    if (new Set(rows.map(r => r[2])).size !== rows.length || rows.some(r =>
      r.length !== fields.length || !r[1] || !r[3] || !ranks.has(r[2])
      || !r.slice(4, 7).every(pct) || !/^\d{1,8}$/.test(r[7]))) throw Error('Unverifiable scope');
    return rows.sort((a, b) => ranks.get(a[2]) - ranks.get(b[2]));
  }

  function el(tag, parent, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (parent) parent.append(node);
    return node;
  }

  function csvString(data) {
    return '\uFEFF' + data.map(row => row.map(value => {
      const s = String(value);
      const safe = /^[\s\uFEFF]*[=+@-]/u.test(s) ? "'" + s : s;
      return '"' + safe.replace(/"/g, '""') + '"';
    }).join(',')).join('\r\n') + '\r\n';
  }

  function render(lang, mount, rows, unavailable) {
    const fr = lang === 'fr';
    const t = (en, french) => fr ? french : en;
    const title = t('Staffing barriers reported by Asian subgroups', 'Obstacles en dotation signalés par les sous-groupes asiatiques');
    const label = t('2025 staffing survey, question STA_14A', 'Sondage sur la dotation de 2025, question STA_14A');
    const cols = [t('Subgroup', 'Sous-groupe'), t('Yes (%)', 'Oui (%)'), t('No (%)', 'Non (%)'),
      t('Don’t know (%)', 'Ne sait pas (%)'), t('Weighted base', 'Base pondérée')];
    const aside = el('div', mount);
    if (!profile) mount.querySelector(':scope > .section-tools')?.before(aside);
    aside.dataset.gceAsianStaffingView = lang;
    el('h3', aside, title);
    if (unavailable || !rows.length) {
      el('p', aside, unavailable
        ? t('The results could not be loaded here. Use the source links below.', 'Impossible de charger les résultats ici. Utilisez les liens vers les sources ci-dessous.')
        : t('No matching rows are available in this extract.', 'Aucune ligne correspondante ne figure dans cet extrait.'));
    } else {
      el('p', aside, t('The results cover eligible respondents who took part in an advertised staffing process from April 1, 2024 to March 31, 2025. They were asked whether biases or barriers disadvantaged them. A subgroup not shown does not mean zero. The weighted base is not a headcount. Interpret results based on small weighted bases with care.',
        'Les résultats concernent les répondants admissibles qui ont participé à un processus de dotation annoncé du 1er avril 2024 au 31 mars 2025. On leur a demandé si des préjugés ou des obstacles les avaient désavantagés. L’absence d’un sous-groupe ne signifie pas zéro. La base pondérée n’est pas un effectif. Interprétez avec prudence les résultats fondés sur de petites bases.'));
      const region = el('div', aside);
      region.className = 'table-scroll';
      region.dataset.exportReady = 'true';
      region.tabIndex = 0;
      region.setAttribute('role', 'region');
      region.setAttribute('aria-label', title);
      const table = el('table', region);
      el('caption', table, label);
      const tr = el('tr', el('thead', table));
      cols.forEach(column => { el('th', tr, column).scope = 'col'; });
      const body = el('tbody', table);
      for (const row of rows) {
        const line = el('tr', body);
        el('th', line, row[fr ? 3 : 2]).scope = 'row';
        for (const value of row.slice(4, 7)) el('td', line, fr ? value.replace('.', ',') : value);
        el('td', line, Number(row[7]).toLocaleString(fr ? 'fr-CA' : 'en-CA'));
      }
      const button = el('button', aside, t('Download these rows (CSV)', 'Télécharger ces résultats (CSV)'));
      button.type = 'button';
      button.addEventListener('click', () => {
        const localeCol = fr ? 1 : 0;
        const exportRows = [[t('Organization', 'Organisation'), ...cols],
          ...rows.map(row => [row[localeCol], row[localeCol + 2], ...row.slice(4)])];
        const url = URL.createObjectURL(new Blob([csvString(exportRows)], {type:'text/csv;charset=utf-8'}));
        const a = el('a', document.body);
        a.href = url;
        a.download = org.id + '-staffing-barriers-asian-subgroups-' + lang + '.csv';
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
    }
    if (publisher && rows.length && !unavailable) {
      el('p', aside, t('Organization name in the source: ', 'Nom de l’organisme dans la source : ') + (fr ? publisher.fr : publisher.source));
    }
    const links = el('ul', aside);
    el('a', el('li', links), t('Public Service Commission: original subgroup data', 'Commission de la fonction publique : données originales par sous-groupe'))
      .href = (fr ? 'https://ouvert.canada.ca/data/fr' : 'https://open.canada.ca/data/en') + resource;
    el('a', el('li', links), t('Compare published organization results on the Asian public servants page',
      'Comparer les résultats publiés des organismes sur la page des fonctionnaires asiatiques'))
      .href = new URL('racialized-racises/asian/' + (fr ? 'fr.html' : '') + '#department-results', site).href;
  }

  fetch(source).then(response => {
    if (!response.ok || response.url !== source.href) throw Error('Source unavailable');
    return response.text();
  }).then(pick).then(rows => {
    destinations.forEach(([lang, section]) => render(lang, section, rows, false));
  }).catch(() => {
    destinations.forEach(([lang, section]) => render(lang, section, [], true));
  });
})();
