(() => {
  'use strict';
  const script = document.currentScript;
  const panel = document.getElementById('matched-workplace-comparisons');
  if (!script || !panel) return;
  const host = panel.querySelector('[data-mwc-output]');
  const status = panel.querySelector('[data-mwc-status]');
  if (!host || !status) return;
  const fr = document.documentElement.lang.startsWith('fr');
  const t = (en, francais) => fr ? francais : en;
  const locale = fr ? 'fr-CA' : 'en-CA';
  const fmt = new Intl.NumberFormat(locale, {maximumFractionDigits: 1});
  const themeNames = new Map([
    ['harassment', t('Harassment', 'Harcèlement')],
    ['discrimination', t('Discrimination', 'Discrimination')],
    ['raise-concerns', t('Feeling safe speaking about racism', 'Se sentir à l’aise de parler de racisme')],
    ['accommodation-requested', t('Requesting workplace accommodation', 'Demander des mesures d’adaptation au travail')],
    ['formal-recourse-without-fear', t('Starting formal recourse without fear of reprisal', 'Amorcer un recours officiel sans crainte de représailles')],
    ['psychologically-healthy-workplace', t('Psychologically healthy workplace', 'Milieu de travail sain sur le plan psychologique')],
  ]);
  const groups = new Map([
    ['isc-black', t('Black respondents at ISC', 'Répondants noirs à SAC')],
    ['isc-black-not-selected-vm', t('ISC respondents who identified as a visible minority and did not select Black', 'Répondants à SAC qui se sont identifiés comme membres d’une minorité visible et n’ont pas sélectionné « Noir »')],
    ['isc-not-black', t('Respondents not identified as Black at ISC', 'Répondants non identifiés comme noirs à SAC')],
    ['isc-other-racialized', t('All other racialized respondents at ISC', 'Tous les autres répondants racisés à SAC')],
    ['federal-black', t('Black respondents across the federal public service', 'Répondants noirs dans l’ensemble de la fonction publique fédérale')],
  ]);
  const sources = {
    'GC-0034': ['2e4a1eb3-82ba-4a14-a5a3-f40bc11660bf', '44fd0b25-c2e1-4089-a3f6-6acb94d92c8d', '2019 Public Service Employee Survey, Subset 2', 'Sondage auprès des fonctionnaires fédéraux de 2019, sous-ensemble 2'],
    'GC-0043': ['4301f4bb-1daa-4b50-afab-d1193b5d2284', '63f972a8-8bf2-4584-a735-e5d0c07a9eb6', '2020 Public Service Employee Survey, Subset 3', 'Sondage auprès des fonctionnaires fédéraux de 2020, sous-ensemble 3'],
    'GC-0061': ['9f9501f3-8188-4386-87ba-50730a979044', '18a2505d-b486-4ec1-85ef-af1b69575af9', '2022–23 Public Service Employee Survey, employment equity data for organizations 0 to 35', 'Sondage auprès des fonctionnaires fédéraux de 2022–2023, données sur l’équité en matière d’emploi pour les organismes 0 à 35'],
    'GC-0077': ['7f625e97-9d02-4c12-a756-1ddebb50e69f', 'fa2dc381-0d55-44d8-8d1d-3fb2f7f2b9f8', '2024 Public Service Employee Survey, employment equity derived variable data', 'Sondage auprès des fonctionnaires fédéraux de 2024, données de variables dérivées sur l’équité en matière d’emploi'],
  };
  const years = {
    '2019': {sourceId: 'GC-0034', pair: 'isc-black-not-selected-vm', baseStatus: 'published-response-count', harassment: 'Q58', discrimination: 'Q66'},
    '2020': {sourceId: 'GC-0043', pair: 'isc-black-not-selected-vm', baseStatus: 'published-response-count', harassment: 'Q55', discrimination: 'Q62'},
    '2022–23': {sourceId: 'GC-0061', pair: 'isc-other-racialized', baseStatus: 'published-rounded-response-count', harassment: 'Q57', discrimination: 'Q64'},
    '2024': {sourceId: 'GC-0077', pair: 'isc-not-black', baseStatus: 'published-rounded-response-count', harassment: 'Q58', discrimination: 'Q65', 'raise-concerns': 'Q24', 'psychologically-healthy-workplace': 'Q81', 'formal-recourse-without-fear': 'Q42', 'accommodation-requested': 'Q84'},
  };
  const measures = {
    'published-yes': {
      header: t('Yes (%)', 'Oui (%)'),
      description: t('This is the published share who said they experienced this in the past 12 months, not a count of formal complaints.',
        'Il s’agit de la proportion publiée de personnes qui ont déclaré avoir vécu cette situation au cours des 12 derniers mois, et non d’un nombre de plaintes officielles.'),
    },
    'published-positive': {
      header: t('Positive responses (%)', 'Réponses positives (%)'),
      description: t('This is the published positive result for feeling safe speaking about racism. It does not measure actual reprisals or how often concerns were raised. Other responses include neutral answers.',
        'Il s’agit du résultat positif publié sur le fait de se sentir à l’aise de parler de racisme. Il ne mesure pas les représailles vécues ni la fréquence à laquelle des préoccupations ont été signalées. Les autres réponses comprennent les réponses neutres.'),
    },
  };
  const isPositiveTheme = theme => theme === 'raise-concerns' || theme === 'psychologically-healthy-workplace' || theme === 'formal-recourse-without-fear';
  const q42Description = t('These are published positive responses about whether people feel they can start a formal workplace recourse process without fear of reprisal. They do not measure actual reprisals, complaints filed or complaint outcomes.',
    'Ces données présentent les réponses positives publiées sur la possibilité perçue d’amorcer un recours officiel au travail sans crainte de représailles. Elles ne mesurent ni les représailles vécues, ni les plaintes déposées, ni leurs résultats.');
  const q84Description = t('This is the published share of respondents who requested workplace accommodation in the past two years. It does not show whether measures were put in place or met their needs.',
    'Il s’agit de la proportion publiée des personnes qui ont demandé des mesures d’adaptation au travail au cours des deux dernières années. Elle n’indique pas si des mesures ont été mises en place ou si elles ont répondu aux besoins.');
  const q81Description = t('These percentages show the published positive responses to whether people would describe their workplace as psychologically healthy. They describe perceptions, not diagnoses or causes.',
    'Ces pourcentages présentent les réponses positives publiées à l’énoncé sur la santé psychologique du milieu de travail. Ils décrivent des perceptions, pas des diagnostics ni des causes.');
  const localSource = (id, lang) => {
    const item = sources[id];
    return 'https://open.canada.ca/data/' + lang + '/dataset/' + item[0] + '/resource/' + item[1];
  };
  function el(tag, parent, label) {
    const n = document.createElement(tag);
    if (label !== undefined) n.textContent = label;
    parent.append(n);
    return n;
  }
  function validate(rows) {
    if (!Array.isArray(rows) || rows.length !== 36) throw Error('Invalid comparison data');
    const sets = new Map();
    for (const row of rows) {
      const {year, theme, q, en, fr: wordingFr, group, percent, n, sourceId, measure, baseStatus,
        populationEN, populationFR, condition, demcode, archive, archiveDirectory, archiveSha256} = row ?? {};
      const config = Object.hasOwn(years, year) ? years[year] : null;
      if (!config || !themeNames.has(theme) || config[theme] !== q ||
          !['isc-black', config.pair, 'federal-black'].includes(group) ||
          sourceId !== config.sourceId || measure !== (isPositiveTheme(theme) ? 'published-positive' : 'published-yes') ||
          baseStatus !== config.baseStatus || [en, wordingFr, populationEN, populationFR, condition, archive, archiveDirectory].some(v => typeof v !== 'string' || !v.trim()) ||
          !/^\d+$/.test(demcode) || !/^(?:0|00|17)-01\.csv\.gz$/.test(archive) ||
          !/^[a-f0-9]{64}$/.test(archiveSha256) ||
          (percent !== null && (!Number.isFinite(percent) || percent < 0 || percent > 100)) ||
          (n !== null && (!Number.isInteger(n) || n <= 0)) ||
          (percent === null && n !== null) || (percent !== null && n === null)) throw Error('Invalid comparison row');
      const key = year + '|' + theme;
      if (!sets.has(key)) sets.set(key, {year, theme, q, en, fr: wordingFr, sourceId, measure, baseStatus, rows: new Map(), pair: config.pair});
      const set = sets.get(key);
      if (set.q !== q || set.en !== en || set.fr !== wordingFr || set.rows.has(group)) throw Error('Ambiguous question or duplicate group');
      set.rows.set(group, row);
    }
    if (sets.size !== 12) throw Error('Missing survey question set');
    for (const set of sets.values()) {
      if (set.rows.size !== 3 || !set.rows.has('isc-black') || !set.rows.has(set.pair) || !set.rows.has('federal-black')) throw Error('Missing comparison group');
    }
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
  const csvFields = ['year','theme','q','en','fr','group','percent','n','sourceId','populationEN','populationFR','condition',
    'demcode','measure','baseStatus','archive','archiveDirectory','archiveSha256'];
  const quote = v => {
    let s = String(v ?? '');
    if (/^[\s\uFEFF]*[=+@-]/u.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  function download(current, records) {
    const rows = [[...csvFields,'display_group','display_measure','status','source_url','source_url_en','source_url_fr']];
    for (const row of records) rows.push([...csvFields.map(k => row[k]),
      groups.get(row.group), measures[row.measure].header,
      row.percent === null ? t('Not published', 'Non publié') : t('Published', 'Publié'),
      localSource(row.sourceId, fr ? 'fr' : 'en'), localSource(row.sourceId, 'en'), localSource(row.sourceId, 'fr')]);
    const csv = '\ufeff' + rows.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n';
    const href = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
    const a = el('a', document.body);
    a.href = href;
    a.download = 'isc-black-' + current.theme + '-' + current.year.replace('–','-') + (fr ? '-fr' : '-en') + '.csv';
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  const publishedGroupContexts = {
    Q24: {theme:'raise-concerns', measure:'published-positive', pairs:[[62,835,76,2645],[70,970,72,3245],[65,765,73,3300]]},
    Q58: {theme:'harassment', measure:'published-yes', pairs:[[14,835,14,2645],[19,970,14,3245],[30,765,11,3300]]},
    Q65: {theme:'discrimination', measure:'published-yes', pairs:[[11,835,9,2645],[14,970,9,3240],[23,765,7,3305]]},
  };
  const contextPromises = new Map();
  function loadGroupContext(q) {
    if (!Object.hasOwn(publishedGroupContexts,q)) return Promise.reject(Error('Unsupported ISC group context'));
    if (!contextPromises.has(q)) {
      const expected = publishedGroupContexts[q];
      const contextFile = '../data/isc-'+q.toLowerCase()+'-other-published-groups.json';
      const pending = fetch(new URL(contextFile, script.src), {credentials:'same-origin'})
        .then(response => {
          if (!response.ok) throw Error('ISC group context unavailable');
          return response.json();
        })
        .then(config => {
          const exact = [
            ['racialization','D114','2001','2002'],
            ['indigenous-identity','D113','1990','1991'],
            ['disability','D112','1943','1944'],
          ];
          const localized = item => Boolean(item && ['en','fr'].every(lang => typeof item[lang] === 'string' && item[lang].trim()));
          if (config?.schema !== 'gc-equity-isc-'+q.toLowerCase()+'-other-published-groups-v1' || config.year !== '2024' ||
              config.q !== q || config.measure !== expected.measure ||
              config.baseStatus !== 'published-rounded-response-count' || config.sourceId !== 'GC-0077' ||
              !localized(config.question) || !localized(config.copy?.heading) || !localized(config.copy?.help) ||
              !Array.isArray(config.grouping) || config.grouping.length !== 3 ||
              !Array.isArray(config.rows) || config.rows.length !== 6) throw Error('Invalid ISC group context');
          for (const [i,[pair,condition,...codes]] of exact.entries()) {
            const values=expected.pairs[i];
            const g = config.grouping[i];
            if (g?.id !== pair || g.condition !== condition || !localized(g.label)) throw Error('Invalid ISC group category');
            for (let j = 0; j < 2; j++) {
              const r = config.rows[2*i+j];
              if (r?.pair !== pair || r.scope !== 'isc' || r.level1 !== '17' || r.condition !== condition+' = '+(j+1) ||
                  r.demcode !== codes[j] || r.percent !== values[2*j] || r.n !== values[2*j+1] ||
                  r.publication !== 'direct-already-published' || r.archive !== '17-01.csv.gz' ||
                  r.archiveSha256 !== '046923bc9b59a8b8fa5607d73c316a0ff355fe9faacdd7d8c4c98c337e6bbebd' ||
                  !localized({en:r.populationEN,fr:r.populationFR})) throw Error('Invalid published ISC group pair');
            }
          }
          return config;
        })
        .catch(error => { contextPromises.delete(q); throw error; });
      contextPromises.set(q,pending);
    }
    return contextPromises.get(q);
  }
  function groupContextCsv(config, lang) {
    const headers = ['survey_cycle','question_code','question_en','question_fr','condition_family','category_en','category_fr',
      'population_en','population_fr','display_population','scope','level1','condition','demcode','measure','display_measure',
      'published_percent','response_count_status','published_rounded_responses','status','source_id','source_url','source_url_en',
      'source_url_fr','archive','archive_sha256'];
    const categories = new Map(config.grouping.map(g=>[g.id,g]));
    const lines = [headers, ...config.rows.map(r=>{
      const cat=categories.get(r.pair);
      return [config.year,config.q,config.question.en,config.question.fr,r.pair,cat.label.en,cat.label.fr,
        r.populationEN,r.populationFR,fr?r.populationFR:r.populationEN,r.scope,r.level1,r.condition,r.demcode,config.measure,
        measures[config.measure].header,r.percent,config.baseStatus,r.n,r.publication,config.sourceId,
        localSource(config.sourceId,lang),localSource(config.sourceId,'en'),localSource(config.sourceId,'fr'),r.archive,r.archiveSha256];
    })];
    return '\ufeff'+lines.map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n';
  }
  function appendGroupContext(output, active) {
    const details = el('details',output);
    details.className = active.q === 'Q24' ? 'mwc-q24-context mwc-other-groups-context' : 'mwc-other-groups-context';
    el('summary',details,t('Other published ISC groups','Autres groupes de SAC pour lesquels des résultats sont publiés'));
    const body = el('div',details);
    const lang = fr?'fr':'en';
    let loaded = false;
    details.addEventListener('toggle', async () => {
      if (!details.open || loaded) return;
      loaded = true;
      try {
        const config = await loadGroupContext(active.q);
        if (!details.isConnected) return;
        if (config.question.en !== active.en || config.question.fr !== active.fr) throw Error('ISC group question mismatch');
        body.replaceChildren();
        el('p',body,config.copy.help[lang]);
        const scroll=el('div',body);
        scroll.className='scroll-table mwc-scroll';
        scroll.tabIndex=0;
        scroll.setAttribute('role','region');
        scroll.setAttribute('aria-label',config.copy.heading[lang]);
        scroll.setAttribute('data-no-visual','');
        const table=el('table',scroll);
        el('caption',table,t('2024 Public Service Employee Survey, '+config.q+': published results for other ISC groups',
          'Sondage auprès des fonctionnaires fédéraux de 2024, '+config.q+' : résultats publiés pour d’autres groupes de SAC'));
        const heading=el('tr',el('thead',table));
        for(const v of [t('Category','Catégorie'),t('Respondents','Répondants'),measures[config.measure].header,
          t('Published rounded responses','Réponses publiées (nombre arrondi)')]) el('th',heading,v).scope='col';
        for(const category of config.grouping) {
          const pair=el('tbody',table);
          const selected=config.rows.filter(r=>r.pair===category.id);
          for(const [i,r] of selected.entries()) {
            const tr=el('tr',pair);
            if(i===0){const c=el('th',tr,category.label[lang]); c.scope='rowgroup'; c.rowSpan=2;}
            el('th',tr,fr?r.populationFR:r.populationEN).scope='row';
            el('td',tr,fmt.format(r.percent)+(fr?'\u00a0%':'%'));
            el('td',tr,fmt.format(r.n));
          }
        }
        const link=el('a',el('p',body),t('Source: 2024 Public Service Employee Survey (GC-0077)','Source : Sondage auprès des fonctionnaires fédéraux de 2024 (GC-0077)'));
        link.href=localSource(config.sourceId,lang);
        const save=el('button',body,t('Download other ISC group results (CSV)','Télécharger les résultats des autres groupes de SAC (CSV)'));
        save.type='button';
        save.addEventListener('click',()=>{
          const href=URL.createObjectURL(new Blob([groupContextCsv(config,lang)],{type:'text/csv;charset=utf-8'}));
          const a=el('a',document.body);
          a.href=href;
          a.download='isc-'+config.q.toLowerCase()+'-other-published-groups-'+lang+'.csv';
          a.click();
          a.remove();
          setTimeout(()=>URL.revokeObjectURL(href),1000);
        });
      } catch {
        if (!details.isConnected) return;
        body.replaceChildren();
        const error=el('p',body,t('Other group results could not load. The main comparison is still available.',
          'Impossible de charger les résultats des autres groupes. La comparaison principale reste accessible.'));
        error.setAttribute('role','status');
        loaded=false;
      }
    });
  }
  function build(sets) {
    const controls = el('div', host);
    controls.className = 'mwc-controls';
    const topic = selectField(controls, 'mwc-theme', t('Workplace experience', 'Expérience en milieu de travail'));
    const year = selectField(controls, 'mwc-year', t('Survey cycle', 'Cycle du sondage'));
    const output = el('div', host);
    output.className = 'mwc-result';
    // Restore only an exact topic/cycle pair present in the validated comparison sets.
    const keys = ['mwctopic', 'mwcyear'];
    const sectionHash = '#matched-workplace-comparisons';
    const slugYear = value => value.replace('–', '-');
    const fromURL = () => {
      const p = new URL(location.href).searchParams;
      if (keys.some(k => p.getAll(k).length !== 1)) return null;
      return sets.find(s => s.theme === p.get(keys[0]) && slugYear(s.year) === p.get(keys[1])) || null;
    };
    function syncLanguage(active) {
      const sibling = document.querySelector('a[data-language-sibling][href]');
      if (!sibling) return;
      const alt = new URL(sibling.href);
      if (alt.origin !== location.origin) return;
      alt.searchParams.set(keys[0], active.theme);
      alt.searchParams.set(keys[1], slugYear(active.year));
      sibling.href = alt.href;
    }
    function bookmark(active) {
      const url = new URL(location.href);
      url.searchParams.set(keys[0], active.theme);
      url.searchParams.set(keys[1], slugYear(active.year));
      url.hash = sectionHash;
      // Keep the screen and keyboard focus where they are; do not add history entries.
      try { history.replaceState(history.state, '', url); } catch {}
      // replaceState does not emit hashchange; preserve the existing native switch contract.
      const sibling = document.querySelector('a[data-language-sibling][href]');
      if (sibling && location.hash === sectionHash) {
        const alt = new URL(sibling.href);
        if (alt.origin === location.origin) {
          alt.hash = sectionHash;
          sibling.href = alt.href;
        }
      }
    }
    const initial = fromURL();
    setOptions(topic, [...themeNames].filter(([id]) => sets.some(s => s.theme === id)), initial?.theme || 'harassment');
    function draw() {
      const active = sets.find(s => s.year === year.value && s.theme === topic.value);
      if (!active) return;
      output.replaceChildren();
      const displayMeasure = measures[active.measure];
      const title = el('p', output, active.q + ' · ' + (fr ? active.fr : active.en));
      title.className = 'mwc-question';
      el('p', output, active.q === 'Q81' ? q81Description : active.q === 'Q42' ? q42Description : active.q === 'Q84' ? q84Description : displayMeasure.description);
      const scroll = el('div', output);
      scroll.className = 'scroll-table mwc-scroll';
      scroll.tabIndex = 0;
      scroll.setAttribute('role','region');
      scroll.setAttribute('aria-label',t('Survey comparison table','Tableau de comparaison du sondage'));
      scroll.setAttribute('data-no-visual','');
      const table = el('table',scroll);
      el('caption',table,t('Published results for this question: ','Résultats publiés pour cette question : ')+active.year);
      const headings = [t('Respondents','Répondants'),displayMeasure.header,active.baseStatus === 'published-rounded-response-count' ?
        t('Published rounded responses','Réponses publiées (nombre arrondi)') : t('Published responses','Réponses publiées')];
      const header = el('tr',el('thead',table));
      for (const name of headings) el('th',header,name).scope='col';
      const body = el('tbody',table);
      const notPublished = t('Not published','Non publié');
      const selected = ['isc-black',active.pair,'federal-black'].map(key => active.rows.get(key));
      for (const entry of selected) {
        const row = el('tr',body);
        el('th',row,groups.get(entry.group)).scope='row';
        el('td',row,entry.percent !== null ? fmt.format(entry.percent) + (fr ? '\u00a0%' : '%') : notPublished);
        el('td',row,entry.n !== null ? fmt.format(entry.n) : notPublished);
      }
      const isc=active.rows.get('isc-black').percent;
      const pair=active.rows.get(active.pair).percent;
      if (active.q !== 'Q84' && isc !== null && pair !== null) {
        const difference=Math.round((isc-pair)*10)/10;
        const sign=difference>0?'+':'';
        el('p',output,t('Within ISC, Black respondents minus the comparison group: ',
          'À SAC, répondants noirs moins groupe de comparaison : ') + sign + fmt.format(difference) +
          t(' percentage points (descriptive difference calculated from published percentages).',
            ' points de pourcentage (écart descriptif calculé à partir des pourcentages publiés).'));
      }
      el('p',output,t('Compare groups within one survey cycle and question. Do not compare gaps over time: the ISC comparison group changes and the harassment definition was revised in 2024. The federal result includes ISC. These figures do not establish causes or count incidents.',
        'Comparez les groupes pour une même question et un même cycle du sondage. Ne comparez pas les écarts au fil du temps : le groupe de comparaison à SAC varie et la définition du harcèlement a été révisée en 2024. Le résultat fédéral englobe SAC. Ces chiffres ne révèlent pas les causes et ne comptent pas les incidents.'));
      const ref = el('p',output);
      const name = sources[active.sourceId][fr ? 3 : 2];
      const citation = el('a',ref,t('Source: ','Source : ') + name + ' (' + active.sourceId + ')');
      citation.href = localSource(active.sourceId,fr?'fr':'en');
      const button = el('button',output,t('Download these results (CSV)','Télécharger ces résultats (CSV)'));
      button.type='button';
      button.addEventListener('click',()=>download(active,selected));
      if (active.year === '2024' && Object.hasOwn(publishedGroupContexts,active.q) && publishedGroupContexts[active.q].theme === active.theme) appendGroupContext(output,active);
      status.textContent=t('Showing ','Affichage : ')+themeNames.get(active.theme)+' · '+active.year;
    }
    function updateYears(preferred) {
      setOptions(year,sets.filter(s=>s.theme===topic.value).map(s=>[s.year,s.year]),preferred ?? year.value);
    }
    function renderSelection(remember = false) {
      draw();
      const active = sets.find(s => s.year === year.value && s.theme === topic.value);
      if (!active) return;
      if (remember) bookmark(active);
      syncLanguage(active);
    }
    topic.addEventListener('change', () => { updateYears(); renderSelection(true); });
    year.addEventListener('change', () => renderSelection(true));
    updateYears(initial?.year);
    renderSelection();
  }
  fetch(new URL('../data/isc-black-matched-comparisons.json?v=20261212-q84',script.src),{credentials:'same-origin'})
    .then(response=>{
      if(!response.ok) throw Error('Comparison data unavailable');
      return response.json();
    })
    .then(validate)
    .then(build)
    .catch(()=>{status.textContent=t('The comparisons could not load. The other evidence on this page is still available.',
      'Impossible de charger les comparaisons. Les autres données de cette page restent accessibles.');});
})();
