(() => {
  'use strict';
  const root=document.querySelector('[data-historical-fte]');
  if(!root)return;
  const path=new URL('../data/infobase-historical-detail-2017-18/fte.json',document.currentScript.src);
  const get=k=>root.querySelector('[data-hfte-'+k+']');
  const org=get('org'), depth=get('depth'), controls=get('controls'), status=get('status'), results=get('results'), table=get('table'), button=get('download');
  const fr=()=>document.documentElement.lang.toLowerCase().startsWith('fr');
  const pro={
    title:['Historical full-time equivalents by sub-program','Équivalents temps plein historiques par sous-programme'],
    org:['Organization','Organisme'], depth:['Level of detail','Niveau de détail'], sub:['Sub-program','Sous-programme'], lower:['Sub-sub-program','Sous-sous-programme'],
    caption:['2017–18 full-time equivalents by sub-program','Équivalents temps plein par sous-programme en 2017–2018'],
    program:['Program','Programme'], planned:['Planned FTEs','ETP prévus'], actual:['Actual FTEs','ETP réels'], na:['Not available','Non disponible'],
    fiscal:['Fiscal year','Exercice'], id:['Source ID','Identifiant source'], record:['Source record','Enregistrement source'],
    code:['Program code','Code du programme'],
    download:['Download these results (CSV)','Télécharger ces résultats (CSV)'],
    loading:['Loading the historical table…','Chargement du tableau historique…'],
    failed:['The table could not load. You can still download the full employment table below.','Le tableau n’a pas pu être chargé. Vous pouvez toujours télécharger le tableau complet sur l’emploi ci-dessous.'],
    noRows:['The source has no records at this level for the selected organization. This does not mean zero.','La source ne contient aucune ligne à ce niveau pour l’organisme sélectionné. Cela ne signifie pas zéro.'],
    found:['Published rows','Lignes publiées']
  };
  const t=k=>pro[k][fr()?1:0];
  const cell=(tag,s)=>{const n=document.createElement(tag);n.textContent=s;return n;};
  const val=(x)=>x===null?t('na'):new Intl.NumberFormat(fr()?'fr-CA':'en-CA',{maximumFractionDigits:12}).format(Number(x));
  const safeCSV=(x)=>{
    let s=String(x??'');
    if(/^[=@\t\r]/.test(s)||/^[+-](?![\d.]+$)/.test(s))s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
  };
  let payload=null,failed=false,selection=[];
  function render(){
    for(const e of root.querySelectorAll('[data-hfte-copy]'))e.textContent=t(e.dataset.hfteCopy);
    if(!payload){status.textContent=t(failed?'failed':'loading');return;}
    const rows=payload.records[fr()?'fr':'en'];
    const language=fr()?'fr-CA':'en-CA';
    const labels=new Map(rows.map(r=>[r[1],r[2]]));
    const sorted=[...labels].sort((a,b)=>a[1].localeCompare(b[1],language));
    const prev=org.value;
    org.replaceChildren(...sorted.map(([id,n])=>{const o=cell('option',n);o.value=id;return o;}));
    if(labels.has(prev))org.value=prev;
    selection=rows.filter(r=>r[1]===org.value&&r[8]===Number(depth.value));
    const detailKey=depth.value==='2'?'lower':'sub';
    get('detail').textContent=t(detailKey);
    get('sub').hidden=depth.value!=='2';
    const body=table.tBodies[0];
    body.replaceChildren(...selection.map(r=>{
      const tr=document.createElement('tr');
      const p=cell('th',r[5]);p.scope='row';
      tr.append(p, ...(r[8]===2?[cell('td',r[6]||t('na'))]:[]),cell('td',r[8]===2?r[7]:r[6]),cell('td',val(r[9])),cell('td',val(r[10])));
      return tr;
    }));
    table.caption.textContent=t('caption')+': '+labels.get(org.value)+' · '+t(detailKey);
    controls.hidden=false;
    status.textContent=selection.length?t('found')+': '+selection.length:t('noRows');
    results.hidden=!selection.length;
    button.disabled=!selection.length;
  }
  for(const el of [org,depth])el.addEventListener('change',render);
  button.addEventListener('click',()=>{
    const titles=['fiscal','org','code','program','sub','lower','planned','actual','id','record'].map(t);
    const rows=selection.map(r=>[payload.fiscal,r[2],r[4],r[5],r[6],r[7],r[9],r[10],fr()?'GC-0359':'GC-0358',r[0]]);
    const data='\uFEFF'+[titles,...rows].map(r=>r.map(safeCSV).join(',')).join('\r\n')+'\r\n';
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}));link.download='infobase-fte-2017-18-'+org.value+'-'+depth.value+'-'+(fr()?'fr':'en')+'.csv';
    const u=link.href;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);
  });
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  render();
  fetch(path).then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(v=>{
    if(v.fiscal!=='2017-18'||!v.records||v.records.en.length!==882||v.records.fr.length!==882)throw Error('Unexpected data');
    payload=v;render();
  }).catch(()=>{failed=true;render();});
})();
