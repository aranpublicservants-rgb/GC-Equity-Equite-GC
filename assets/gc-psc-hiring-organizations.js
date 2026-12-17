/* Published PSC Staffing Dashboard organization rows; no new source or population join. */
(() => {
  'use strict';
  const root = document.getElementById('psc-hiring-by-organization');
  if (!root) return;
  const find = (key) => root.querySelector('[data-hiring-' + key + ']');
  const controls = Object.fromEntries([...root.querySelectorAll('[data-hiring-control]')].map(el => [el.dataset.hiringControl, el]));
  const fr = () => document.documentElement.lang.toLowerCase().startsWith('fr');
  const t = (en, french) => fr() ? french : en;
  const lang = () => t('en-CA', 'fr-CA');
  const local = pair => pair[fr() ? 1 : 0];
  const norm = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const source = 'data/wave11-psc-series-2026-12/wave11dash-summary.json';
  const views = {
    age:['psc_dash_hiring_age_org','GC-0230','Age group','35 years or more'],
    occupation:['psc_dash_hiring_group_org','GC-0233','Occupational group','AS'],
    region:['psc_dash_hiring_region_org','GC-0234','Region','National Capital Region (NCR)']
  };
  // Use only the eight geographic categories in the publisher's DEMO_REGION legend.
  // The original's undocumented category is not interpreted, displayed or exported.
  const regions = new Map([
    ['Atlantic','Atlantique'], ['British Columbia','Colombie-Britannique'],
    ['National Capital Region (NCR)','Région de la Capitale Nationale (RCN)'],
    ['Ontario (except NCR)','Ontario (sauf RCN)'], ['Outside Canada','Extérieur Canada'],
    ['Prairies','Prairies'], ['Quebec (except NCR)','Québec (sauf RCN)'], ['Territories','Territoires']
  ]);
  const sessionKey = 'gce-staffing-hiring-organizations-v1';
  const state = {dimension:'age', year:'2025-2026', activity:'New Indeterminate', category:'', search:''};
  try {
    const saved = JSON.parse(sessionStorage.getItem(sessionKey) || '{}');
    for (const k of Object.keys(state)) if (typeof saved[k] === 'string') state[k] = saved[k];
  } catch (_) {}
  controls.search.value = state.search;
  let sources, loading = false, failed = false, lastRows = [], observer;
  const actions = find('actions'), loadButton = find('load'), widget = find('widget'), status = find('status');
  actions.hidden = false;

  function decode(payload) {
    const pair = x => Array.isArray(x) && x.length === 2 && x.every(v => typeof v === 'string' && v.length);
    return Object.fromEntries(Object.entries(views).map(([key, [id, sourceID, expectedCategory]]) => {
      const view = payload.views?.[id];
      if (view?.sourceIds?.length !== 1 || view.sourceIds[0] !== sourceID ||
          JSON.stringify(view.cols?.map(c => c.en)) !== JSON.stringify(['Organization','Fiscal year','Type of hire',expectedCategory,'Number']) ||
          !Array.isArray(view.rows) || !view.rows.length) throw new Error('Unexpected PSC view');
      const values = new Map(), roster = new Map(), availability = new Map();
      for (const row of view.rows) {
        if (key === 'region' && (!regions.has(row?.[3]?.[0]) || regions.get(row[3][0]) !== row[3][1])) continue;
        if (!Array.isArray(row) || row.length !== 5 || ![row[0],row[2],row[3]].every(pair) ||
            !/^20\d{2}-20\d{2}$/.test(row[1]) || !Number.isSafeInteger(row[4]) || row[4] < 0) throw new Error('Unexpected PSC row');
        const [organization, year, type, category, count] = row;
        if (!roster.has(organization[0])) roster.set(organization[0], organization);
        if (JSON.stringify(roster.get(organization[0])) !== JSON.stringify(organization)) throw new Error('Organization label conflict');
        const key2 = JSON.stringify([year, type[0], category[0], organization[0]]);
        if (values.has(key2)) throw new Error('Duplicate PSC key');
        values.set(key2, count);
        if (!availability.has(year)) availability.set(year, new Map());
        const yearMap = availability.get(year);
        if (!yearMap.has(type[0])) yearMap.set(type[0], {pair:type, categories:new Map()});
        yearMap.get(type[0]).categories.set(category[0], category);
      }
      if (!values.size) throw new Error('No eligible PSC rows');
      return [key,{values, roster, availability}];
    }));
  }

  function options(name, choices, prefer) {
    const select = controls[name];
    const valid = choices.map(([key]) => key);
    if (!valid.includes(state[name])) state[name] = valid.includes(prefer) ? prefer : valid[0];
    select.replaceChildren(...choices.map(([key, label]) => new Option(label, key)));
    select.value = state[name];
  }
  const choices = pairs => [...pairs].map(pair => [pair[0], local(pair)]).sort((a,b) => a[1].localeCompare(b[1], lang()));
  const yearLabel = year => year === '2026-2027' ? t(year + ' (year to date)', year + ' (exercice en cours)') : year;
  const unpublished = () => t('Not published', 'Non publié');

  function render() {
    options('dimension', [['age',t('Age','Âge')],['occupation',t('Occupational group','Groupe professionnel')],['region',t('Region','Région')]], 'age');
    const data = sources[state.dimension];
    options('year', [...data.availability.keys()].sort().reverse().map(y => [y,yearLabel(y)]), '2025-2026');
    const year = data.availability.get(state.year);
    options('activity', choices([...year.values()].map(x => x.pair)), 'New Indeterminate');
    const activity = year.get(state.activity);
    options('category', choices(activity.categories.values()), views[state.dimension][3]);
    const category = activity.categories.get(state.category);
    const search = norm(controls.search.value);
    const results = [...data.roster.values()]
      .filter(org => !search || org.some(name => norm(name).includes(search)))
      .sort((a,b) => local(a).localeCompare(local(b), lang()))
      .map(org => [local(org), data.values.get(JSON.stringify([state.year,state.activity,state.category,org[0]])) ?? null]);
    find('caption').textContent = [local(category),local(activity.pair),yearLabel(state.year)].join(' · ');
    find('region-note').hidden = state.dimension !== 'region';
    find('period').hidden = state.year !== '2026-2027';
    const body = find('rows');
    body.replaceChildren(...results.map(([name,count]) => {
      const tr = document.createElement('tr'), th = document.createElement('th'), td = document.createElement('td');
      th.scope = 'row'; th.textContent = name; td.className = 'num';
      td.textContent = count === null ? unpublished() : count.toLocaleString(lang());
      tr.append(th, td); return tr;
    }));
    const published = results.filter(x => x[1] !== null).length;
    status.textContent = results.length ? t(published + ' of ' + results.length + ' organizations have a published result.', published + ' organismes sur ' + results.length + ' ont un résultat publié.') : t('No organizations match this search.', 'Aucun organisme ne correspond à cette recherche.');
    lastRows = results;
    find('export').disabled = !results.length;
    try { sessionStorage.setItem(sessionKey, JSON.stringify(state)); } catch (_) {}
  }

  function loadStatus() {
    if (loading) status.textContent = t('Loading the published results…','Chargement des résultats publiés…');
    else if (failed) status.textContent = t('The results could not load. Try again or download the original files below.','Impossible de charger les résultats. Réessayez ou téléchargez les fichiers originaux ci-dessous.');
    const label = loadButton.querySelectorAll('span');
    label[0].textContent = failed ? 'Try again' : 'Load results';
    label[1].textContent = failed ? 'Réessayer' : 'Charger les résultats';
  }

  async function load() {
    if (loading || sources) return;
    observer?.disconnect();
    failed = false; loading = true; loadButton.setAttribute('aria-disabled','true'); loadStatus();
    try {
      const response = await fetch(source);
      if (!response.ok) throw new Error('PSC results HTTP ' + response.status);
      sources = decode(await response.json());
      widget.hidden = false;
      render();
      if (document.activeElement === loadButton) controls.dimension.focus();
      actions.hidden = true;
    } catch (_) {
      sources = null; widget.hidden = true; failed = true;
    } finally {
      loading = false; loadButton.removeAttribute('aria-disabled');
      if (!sources) loadStatus();
    }
  }

  function csvValue(value) {
    let text = String(value ?? '');
    if (/^[=+@]|^-(?!\d+$)|^[\u0000-\u0020]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"','""') + '"';
  }

  loadButton.addEventListener('click', () => load());
  widget.addEventListener('change', e => {
    const key = e.target.dataset.hiringControl;
    if (!sources || !key || key === 'search') return;
    state[key] = e.target.value;
    render();
  });
  controls.search.addEventListener('input', () => { state.search = controls.search.value; if (sources) render(); });
  find('export').addEventListener('click', () => {
    if (!lastRows.length) return;
    const category = controls.category.selectedOptions[0].textContent;
    const activity = controls.activity.selectedOptions[0].textContent;
    const dimension = controls.dimension.selectedOptions[0].textContent;
    const rows = [[t('Source','Source'),t('Organization','Organisme'),t('Fiscal year','Exercice'),t('Period coverage','Couverture de la période'),
      t('Dimension','Dimension'),t('Type of hire','Type d’embauche'),t('Category','Catégorie'),t('Activities','Activités'),t('Publication status','État de publication')]];
    const coverage = state.year === '2026-2027' ? t('Year to date','Exercice en cours') : t('Full fiscal year','Exercice complet');
    for (const [org,count] of lastRows) rows.push([views[state.dimension][1], org, state.year, coverage, dimension, activity, category,
      count === null ? unpublished() : count, count === null ? unpublished() : t('Published','Publié')]);
    const file = new Blob(['\ufeff' + rows.map(row=>row.map(csvValue).join(',')).join('\r\n')], {type:'text/csv;charset=utf-8'});
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url; a.download = 'psc-hiring-by-organization-' + state.dimension + '-' + state.year + '.csv';
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  new MutationObserver(() => sources ? render() : loadStatus()).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) load(); }, {rootMargin:'250px 0px'});
    observer.observe(root);
  }
})();
