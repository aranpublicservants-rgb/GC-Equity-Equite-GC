'use strict';
(() => {
  const host = document.querySelector('[data-pbo-monthly]');
  if (!host) return;
  const q = s => host.querySelector(s), open = q('[data-month-open]');
  const month = q('#pbo-month-date'), organization = q('#pbo-month-org');
  const status = q('[data-month-status]'), controls = q('[data-month-controls]');
  const results = q('[data-month-results]'), caption = q('#pbo-month-caption'), download = q('[data-month-download]');
  const words = {
    en:{month:'Month',org:'Organization',download:'Download these results (CSV)',tenure:'Employment type',pop:'Number of employees',fte:'Full-time equivalents (FTEs)',main:'Organization series',members:'Separate CAF and RCMP member series',loading:'Loading monthly figures…',error:'The table could not load. You can still download the ZIP with the complete employment CSV below.',empty:'The source has no published rows for this organization and month.',types:['Indeterminate','Term','Casual','Student','Employment type not specified','Total']},
    fr:{month:'Mois',org:'Organisme',download:'Télécharger ces résultats (CSV)',tenure:'Durée d’emploi',pop:'Effectif',fte:'Équivalents temps plein (ETP)',main:'Série par organisme',members:'Série distincte sur les membres des FAC et de la GRC',loading:'Chargement des chiffres mensuels…',error:'Le tableau n’a pas pu être chargé. Vous pouvez toujours télécharger le fichier ZIP contenant le CSV complet sur l’emploi ci-dessous.',empty:'La source ne publie aucune ligne pour cet organisme et ce mois.',types:['Indéterminée','Déterminée','Occasionnel','Étudiant','Durée d’emploi non précisée','Total']}
  };
  const sourceTypes = ['Indeterminate','Term','Casual','Student','missing','Total'];
  const memberFteStatus = ["Source FTE field repeats headcount; not a separate FTE measure","La valeur de la colonne ETP répète l’effectif; ce n’est pas une mesure distincte"];
  const records = new Map(), scopes = [new Set(),new Set()];
  let data, state='idle', selection=[];
  function locale(){return document.documentElement.lang.toLowerCase().startsWith('fr')?'fr':'en';}
  const period = d => String(d).replace(/(\d{4})(\d{2})/,'$1-$2');
  const localPeriod = (d,l) => new Intl.DateTimeFormat(l+'-CA',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(period(d)+'-01T00:00:00Z'));
  const numeric = (value,l) => new Intl.NumberFormat(l+'-CA',{maximumFractionDigits:2}).format(Number(value));
  function ingest(j){
    if(j.source!=='GC-0516'||j.sourceBlob!=='57a78934316a49573afa37f5680fe776c64f0ec2'||!Array.isArray(j.orgs)||j.orgs.length!==101||!j.orgs.every(p=>Array.isArray(p)&&p.length===2&&p.every(s=>typeof s==='string'&&s.trim()))||!Array.isArray(j.rows)||j.rows.length!==44460)throw Error('Unexpected monthly employment model');
    const ids=new Set(), counts=[0,0], months=new Set();
    for(const row of j.rows){
      if(!Array.isArray(row)||row.length!==6)throw Error('Unexpected monthly row');
      const [s,d,o,t,pop,fte]=row, key=[d,o], unique=[s,d,o,t].join(':');
      if(![0,1].includes(s)||!Number.isInteger(d)||d<201503||d>202606||d%100<1||d%100>12||!Number.isInteger(o)||!j.orgs[o]||!Number.isInteger(t)||!sourceTypes[t]||(s===1)!==(t===5)||!Number.isSafeInteger(pop)||pop<0||typeof fte!=='string'||!/^\d+(?:\.\d+)?(?:E[+-]?\d+)?$/i.test(fte)||!Number.isFinite(Number(fte))||ids.has(unique))throw Error('Unexpected monthly value');
      ids.add(unique);counts[s]++;scopes[s].add(o);if(s===0)months.add(d);
      if(!records.has(key.join(':')))records.set(key.join(':'),[]);
      records.get(key.join(':')).push(row);
    }
    if(j.rows.some(([s,,,,p,f])=>s===1&&p!==Number(f))||counts[0]!==44408||counts[1]!==52||scopes[0].size!==99||scopes[1].size!==2||months.size!==136||[...scopes[0]].some(o=>scopes[1].has(o)))throw Error('Unexpected monthly coverage');
    data=j;return [...months].sort((a,b)=>b-a);
  }
  let months=[];
  function labels(){
    const l=locale(),t=words[l], i=l==='fr'?1:0;
    host.querySelectorAll('[data-month-label]').forEach(e=>e.textContent=t[e.dataset.monthLabel]);
    if(!data){status.textContent=state==='loading'?t.loading:state==='error'?t.error:'';return;}
    const selectedMonth=month.value||String(months[0]), selectedOrg=organization.value;
    month.replaceChildren(...months.map(d=>new Option(localPeriod(d,l),d)));month.value=selectedMonth;
    organization.replaceChildren(...scopes.map((os,s)=>{
      const g=document.createElement('optgroup');g.label=s?t.members:t.main;
      for(const o of [...os].sort((x,y)=>data.orgs[x][i].localeCompare(data.orgs[y][i],l)))g.append(new Option(data.orgs[o][i],o));
      return g;
    }));
    if(selectedOrg!=='')organization.value=selectedOrg;
    else organization.value=[...organization.options].find(o=>records.has([selectedMonth,o.value].join(':')))?.value||organization.value;
    controls.hidden=false;show();
  }
  function show(){
    const l=locale(), t=words[l], n=Number(organization.value);
    selection=(records.get([month.value,n].join(':'))||[]).slice().sort((a,b)=>a[3]-b[3]);
    status.textContent=selection.length?'':t.empty;
    download.disabled=results.hidden=!selection.length;
    const members=selection[0]?.[0]===1; host.querySelector('[data-month-label=fte]').hidden=members;
    if(!selection.length){q('tbody').replaceChildren();return;}
    caption.textContent=[data.orgs[n][l==='fr'?1:0],localPeriod(Number(month.value),l),selection[0][0]===1?t.members:t.main].join(' · ');
    q('tbody').replaceChildren(...selection.map(row=>{
      const tr=document.createElement('tr'),th=document.createElement('th');th.scope='row';th.textContent=t.types[row[3]];tr.append(th);
      for(const v of (members?row.slice(4,5):row.slice(4))){const td=document.createElement('td');td.textContent=numeric(v,l);tr.append(td);}
      return tr;
    }));
  }
  const safe = x => '"'+String(x).replaceAll('"','""')+'"';
  download.addEventListener('click',()=>{
    if(!selection.length)return;
    const l=locale();
    const header=l==='en'?['Source sheet','Year-month','Organization (EN)','Organization (FR)','Employment type (source EN)','Employment type (FR)','Headcount','FTE (source field)','FTE note','Source ID']:['Feuille source','Année-mois','Organisme (EN)','Organisme (FR)','Durée d’emploi (source EN)','Durée d’emploi (FR)','Effectif','ETP (colonne source)','Note sur les ETP','Source'];
    const rows=selection.map(([s,d,o,type,pop,fte])=>[s?'data-rcpmcaf':'data-main',period(d),...data.orgs[o],sourceTypes[type],words.fr.types[type],pop,fte,s?memberFteStatus[l==='fr'?1:0]:'','GC-0516']);
    const href=URL.createObjectURL(new Blob(['\ufeff'+[header,...rows].map(row=>row.map(safe).join(',')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=href;a.download='GC-0516-'+period(Number(month.value))+'-'+l+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),5000);
  });
  for(const input of [organization,month])input.addEventListener('change',show);
  const src=new URL('../data/pbo-monthly-employment/employment.json.gz',document.currentScript.src);
  async function start(){
    if(!open.open||state!=='idle')return;
    state='loading';labels();
    try{const r=await fetch(src);if(!r.ok)throw Error('Monthly response');const raw=await r.arrayBuffer();const bytes=new Uint8Array(raw);const model=bytes[0]===31&&bytes[1]===139?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(bytes));months=ingest(model);state='ready';labels();}
    catch{data=null;state='error';labels();}
  }
  open.addEventListener('toggle',start);start();
  new MutationObserver(labels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
