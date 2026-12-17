(() => {
  'use strict';
  const root=document.querySelector('[data-march-workplace]');
  if(!root)return;
  const target=new URL('../data/tbs-march-workplace/locations.json',document.currentScript.src);
  const get=k=>root.querySelector('[data-march-place-'+k+']');
  const year=get('year'),org=get('org'),table=get('table'),csv=get('csv'),status=get('status'),controls=get('controls'),view=get('view');
  const lang=()=>document.documentElement.lang.toLowerCase().startsWith('fr')?'fr':'en';
  const copy={
    year:['March year','Année de référence (mars)'],org:['Organization','Organisme'],
    place:['Province or territory of work','Province ou territoire de travail'],employees:['Number of employees','Nombre de personnes employées'],
    caption:['Employees by place of work','Effectif selon le lieu de travail'],
    download:['Download these results (CSV)','Télécharger ces résultats (CSV)'],
    loading:['Loading the published headcounts…','Chargement des effectifs publiés…'],
    failed:['The table could not be loaded. The original data are still available below.','Le tableau n’a pas pu être chargé. Les données d’origine demeurent disponibles ci-dessous.'],
    count:['Published locations','Lieux pour lesquels un chiffre est publié'],
    source:['Source ID','Identifiant source']
  };
  const t=k=>copy[k][lang()==='fr'?1:0];
  const el=(type,value)=>{const node=document.createElement(type);node.textContent=value;return node;};
  const opt=(v,label)=>{const n=el('option',label);n.value=v;return n;};
  const q=s=>{
    let v=String(s);
    if(/^[=@\t\r]/.test(v)||/^[+-](?!\d+$)/.test(v))v="'"+v;
    return '"'+v.replaceAll('"','""')+'"';
  };
  let payload,previousLocale,visible=[],failed=false;
  const march=()=>lang()==='fr'?'31 mars '+year.value:'March 31, '+year.value;
  function render(){
    root.querySelectorAll('[data-march-place-copy]').forEach(x=>{x.textContent=t(x.dataset.marchPlaceCopy);});
    if(!payload){status.textContent=t(failed?'failed':'loading');return;}
    const l=lang(), d=payload.data[l];
    const priorYear=year.value, priorOrg=previousLocale===l?org.value:null;
    const years=Object.keys(d.snapshots).sort().reverse();
    year.replaceChildren(...years.map(y=>opt(y,y)));
    year.value=years.includes(priorYear)?priorYear:years[0];
    const snapshot=d.snapshots[year.value];
    const names=Object.keys(snapshot).sort((a,b)=>d.names[a].localeCompare(d.names[b],l==='fr'?'fr-CA':'en-CA'));
    org.replaceChildren(...names.map(i=>opt(i,d.names[i])));
    org.value=names.includes(priorOrg)?priorOrg:names[0];
    previousLocale=l;
    visible=snapshot[org.value];
    const fmt=new Intl.NumberFormat(l==='fr'?'fr-CA':'en-CA');
    const rows=visible.map(([g,n])=>{
      const tr=document.createElement('tr'), th=el('th',d.geography[g]);th.scope='row';
      tr.append(th,el('td',fmt.format(n)));return tr;
    });
    table.tBodies[0].replaceChildren(...rows);
    table.caption.textContent=d.names[org.value]+' · '+march()+' · '+t('caption');
    status.textContent=t('count')+': '+fmt.format(rows.length);
    controls.hidden=false;
    view.hidden=false;
    csv.disabled=false;
  }
  for(const control of [year,org])control.addEventListener('change',render);
  csv.addEventListener('click',()=>{
    if(!payload||!visible.length)return;
    const l=lang(), d=payload.data[l];
    const headings=l==='en'?['Year','Department or agency','Province or territory of work','Number of employees']:['Année','Ministère ou organisme','Province ou territoire de travail','Nombre des employés'];
    const origin=l==='en'?'GC-0273':'GC-0274';
    const rows=visible.map(([g,n])=>[year.value,d.names[org.value],d.geography[g],n,origin]);
    const out='\uFEFF'+[[...headings,t('source')],...rows].map(r=>r.map(q).join(',')).join('\r\n')+'\r\n';
    const href=URL.createObjectURL(new Blob([out],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=href;a.download='tbs-march-workplace-'+year.value+'-'+l+'.csv';document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(href),1000);
  });
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  render();
  fetch(target).then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(v=>{
    if(v.schema!==1||!v.data.en||!v.data.fr)throw Error('Unexpected data');
    payload=v;render();
  }).catch(()=>{failed=true;render();});
})();
