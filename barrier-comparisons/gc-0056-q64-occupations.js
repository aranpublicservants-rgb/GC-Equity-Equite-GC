'use strict';
(() => {
  const script = document.currentScript;
  const box = document.getElementById('occupation-discrimination-2022-23');
  if (!script || !box) return;
  const csv = new URL('../data/gc-0056-national-q64-by-occupation-2022-23.csv', script.src);
  if (csv.origin !== location.origin) return;
  const header = 'source_id,survey_period,original_question,original_group,demcode,occupation_en,occupation_fr,published_yes_percent,published_rounded_responses,publication_status';
  const held = new Set(['094','096','102']);
  const levelPattern = /^Q105A = (\d{3})$/;
  const pick = box.querySelector('select');
  const out = box.querySelector('tbody');
  const status = box.querySelector('[data-gc0056-status]');
  const selected = box.querySelector('[data-gc0056-selected]');
  const ready = box.querySelector('[data-gc0056-ready]');
  const warning = box.querySelector('[data-gc0056-error]');
  const hashParameter = 'gc0056occupation';
  const collators = {en: new Intl.Collator('en-CA', {numeric:true}), fr: new Intl.Collator('fr-CA', {numeric:true})};
  const counts = {en: new Intl.NumberFormat('en-CA'), fr: new Intl.NumberFormat('fr-CA')};
  const language = () => document.documentElement.dataset.barrierReaderLang === 'fr' ||
    document.documentElement.lang.startsWith('fr') ? 'fr' : 'en';
  const visibleWords = {
    en: {all:'All occupational groups', unavailable:'Not published', rows:n=>n===1?'1 occupational group shown.':'Showing '+n+' occupational groups.'},
    fr: {all:'Tous les groupes professionnels', unavailable:'Non publié', rows:n=>n===1?'1 groupe professionnel affiché.':n+' groupes professionnels affichés.'},
  };
  // The validated flat export has no embedded newlines. Keep each complete source
  // line so a selected download is identical to that row in the verified CSV.
  const splitLine = line => {
    const cells = [];
    const re = /(?:^|,)(?:"((?:[^"]|"")*)"|([^",]*))/g;
    let last = 0;
    let m;
    while ((m = re.exec(line))) {
      if (m.index !== last) throw new Error('noncontiguous CSV field');
      cells.push((m[1] ?? m[2]).replaceAll('""','"'));
      last = re.lastIndex;
      if (!m[0].length) throw new Error('nonprogressing CSV field');
    }
    if (last !== line.length || cells.length !== 10) throw new Error('wrong number of CSV fields');
    return cells;
  };
  const parse = raw => {
    const rows = raw.replace(/^\uFEFF/,'').split('\r\n');
    if (rows.shift() !== header || rows.pop() !== '' || rows.length !== 113)
      throw new Error('unexpected approved excerpt layout');
    const ids = new Set();
    const parsed = rows.map(line => {
      const [id,cycle,q,key,demo,en,fr,pct,count,state] = splitLine(line);
      const code = levelPattern.exec(key)?.[1];
      const published = state === 'published';
      if (id !== 'GC-0056' || cycle !== '2022-23' || q !== 'Q64' ||
          !code || held.has(code) || ids.has(code) || !/^\d+$/.test(demo) || !en || !fr ||
          (published
            ? !/^(?:0|[1-9]\d?|100)$/.test(pct) || !/^[1-9]\d*$/.test(count)
            : state !== 'not published' || pct !== '' || count !== ''))
        throw new Error('unapproved occupational result');
      ids.add(code);
      return {code, en, fr, pct, count, published, line};
    });
    if (parsed.filter(x=>x.published).length !== 84 || parsed.filter(x=>x.pct==='0').length !== 6)
      throw new Error('publication status counts changed');
    return parsed;
  };
  let records;
  let visible = [];
  const selection = () => {
    const value=new URL(location.href).searchParams.get(hashParameter);
    return records.some(row=>row.code===value)?value:'all';
  };
  const render = () => {
    const lang=language(), words=visibleWords[lang], opt=pick.value;
    visible=opt==='all'?records:records.filter(row=>row.code===opt);
    const rows=document.createDocumentFragment();
    for(const item of visible){
      const tr=document.createElement('tr');
      tr.dataset.groupCode=item.code;
      const th=document.createElement('th');
      th.scope='row';
      th.textContent=item[lang];
      const pct=document.createElement('td');
      pct.textContent=item.published ? item.pct+(lang==='fr'?'\u00a0%':'%') : words.unavailable;
      const count=document.createElement('td');
      count.textContent=item.published ? counts[lang].format(Number(item.count)) : words.unavailable;
      tr.append(th,pct,count);
      rows.append(tr);
    }
    out.replaceChildren(rows);
    status.textContent=words.rows(visible.length);
    selected.hidden=opt==='all';
  };
  const relabel = () => {
    const lang=language(), words=visibleWords[lang];
    const sorted=[...records].sort((a,b)=>collators[lang].compare(a[lang],b[lang]) || a.code.localeCompare(b.code));
    pick.replaceChildren(new Option(words.all,'all'),...sorted.map(row=>new Option(row[lang],row.code)));
    pick.value=selection();
    render();
  };
  pick.addEventListener('change', () => {
    const u = new URL(location.href);
    if (pick.value==='all') u.searchParams.delete(hashParameter);
    else u.searchParams.set(hashParameter,pick.value);
    history.replaceState(history.state,'',u);
    render();
  });
  selected.addEventListener('click', () => {
    if (visible.length!==1 || pick.value==='all') return;
    const href=URL.createObjectURL(new Blob(['\uFEFF',header,'\r\n',visible[0].line,'\r\n'],
      {type:'text/csv;charset=utf-8'}));
    const temporary=document.createElement('a');
    temporary.href=href;
    temporary.download='GC-0056-Q64-2022-23-'+visible[0].code+'.csv';
    temporary.hidden=true;
    document.body.append(temporary);
    temporary.click();
    temporary.remove();
    setTimeout(()=>URL.revokeObjectURL(href),1000);
  });
  fetch(csv.href,{credentials:'same-origin',redirect:'error'})
    .then(response => {
      if (!response.ok || response.status !== 200) throw new Error('approved excerpt unavailable');
      return response.text();
    })
    .then(raw => {
      records=parse(raw);
      relabel();
      ready.hidden=false;
      new MutationObserver(relabel).observe(document.documentElement,{attributes:true,
        attributeFilter:['lang','data-barrier-reader-lang']});
    })
    .catch(() => {ready.hidden=true;warning.hidden=false;});
})();
