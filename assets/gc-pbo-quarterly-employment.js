(() => {
  'use strict';
  const root = document.querySelector('[data-pbo-quarterly]');
  if (!root) return;
  const src = new URL('../data/pbo-quarterly/employment.json', document.currentScript.src);
  const get = id => root.querySelector('[data-pbo-' + id + ']');
  const [period, org] = ['period','org'].map(get);
  const controls = get('controls'), status = get('status'), results = get('results'), table = get('table'), download = get('download');
  const tbody = table.querySelector('tbody');
  const copy = {
    quarter:['Quarter','Trimestre'], org:['Organization','Organisme'], tenure:['Employment type','Durée d’emploi'],
    allOrg:['All organizations','Tous les organismes'],
    avgHead:['Average number of employees','Nombre moyen de personnes employées'], avgFte:['Average full-time equivalents (FTEs)','Nombre moyen d’équivalents temps plein (ETP)'],
    download:['Download these results (CSV)','Télécharger ces résultats (CSV)'], caption:['Quarterly federal employment','Emploi fédéral par trimestre'],
    loading:['Loading the quarterly results…','Chargement des résultats trimestriels…'],
    error:['The table could not load. The original workbook is still available below.','Le tableau n’a pas pu être chargé. Le classeur d’origine demeure disponible ci-dessous.'],
    empty:['The source contains no row for these filters. This does not mean zero.','La source ne contient aucune ligne pour cette sélection. Cela ne signifie pas zéro.'],
    count:['Published rows in this view','Lignes publiées dans cette vue'], source:['Source','Source']
  };
  const fr = () => document.documentElement.lang.toLowerCase().startsWith('fr');
  const tr = k => copy[k][fr() ? 1 : 0];
  const loc = pair => pair[fr() ? 1 : 0];
  const qlabel = v => fr() ? v.slice(0,4)+' T'+v.slice(-1) : v.slice(0,4)+' Q'+v.slice(-1);
  const publicType = pair => pair[0] === 'missing' ? (fr() ? 'Durée d’emploi non précisée' : 'Employment type not specified') : loc(pair);
  const el = (tag, text) => { const node = document.createElement(tag); node.textContent = text; return node; };
  let data = null, failed = false, view = [];
  const choices = (selector, rows, base) => {
    const prev = selector.value || base;
    selector.replaceChildren(...rows.map(([v,t]) => { const opt = el('option',t); opt.value = v; return opt; }));
    selector.value = prev;
    if (selector.selectedIndex < 0) selector.value = base;
  };
  const units = (o,t) => [loc(data.org[o]),publicType(data.tenure[t])];
  const quote = x => '"' + String(x).replaceAll('"','""') + '"';
  function render() {
    for (const node of root.querySelectorAll('[data-pbo-copy]')) node.textContent = tr(node.dataset.pboCopy);
    if (!data) { status.textContent = tr(failed?'error':'loading'); return; }
    const quarters = Object.keys(data.quarters).sort().reverse();
    choices(period, quarters.map(q=>[q,qlabel(q)]), quarters[0]);
    const orgs = data.org.map((o,i)=>[String(i),loc(o)]).sort((a,b)=>a[1].localeCompare(b[1],fr()?'fr-CA':'en-CA'));
    choices(org, [['*',tr('allOrg')],...orgs], '*');
    view = data.quarters[period.value].filter(([o])=>org.value==='*'||+org.value===o);
    const num = new Intl.NumberFormat(fr()?'fr-CA':'en-CA',{maximumFractionDigits:6});
    tbody.replaceChildren(...view.map(([o,t,h,f]) => {
      const row = el('tr',''); const [name,type] = units(o,t);
      const head = el('th',name); head.scope = 'row';
      row.append(head,el('td',type),el('td',num.format(h)),el('td',num.format(f))); return row;
    }));
    table.caption.textContent = tr('caption') + ': ' + qlabel(period.value);
    controls.hidden = false;
    status.textContent = view.length ? tr('count') + ': ' + num.format(view.length) : tr('empty');
    results.hidden = !view.length; download.disabled = !view.length;
  }
  for (const node of [period,org]) node.addEventListener('change',render);
  download.addEventListener('click',() => {
    if (!view.length) return;
    const headers = ['quarter','org','tenure','avgHead','avgFte','source'].map(tr);
    const rows = view.map(([o,t,h,f])=>[period.value,...units(o,t),h,f,'PBO / DPB (GC-0514)']);
    const csv = '\uFEFF' + [headers,...rows].map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n';
    const blob = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const link = el('a',''); link.href = blob; link.download = 'pbo-gc-0514-' + period.value + '-' + (fr()?'fr':'en')+'.csv';
    document.body.append(link); link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(blob),1000);
  });
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  render();
  fetch(src).then(r=>{if(!r.ok)throw Error(r.status); return r.json();}).then(v=>{data=v; render();}).catch(()=>{failed=true;render();});
})();
