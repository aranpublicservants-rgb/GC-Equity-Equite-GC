(() => {
  'use strict';
  const roots=document.querySelectorAll('[data-march-average-age]');
  if(!roots.length)return;
  const target=new URL('../data/tbs-march-average-age/ages.json',document.currentScript.src);
  const load=fetch(target).then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(v=>{
    if(v.schema!==1||!v.data.en||!v.data.fr)throw Error('Unexpected data');
    return v;
  });
  for(const root of roots) setup(root);
  function setup(root){
  const get=k=>root.querySelector('[data-march-age-'+k+']');
  const year=get('year'),org=get('org'),table=get('table'),csv=get('csv'),status=get('status'),controls=get('controls'),view=get('view');
  const lang=()=>(root.dataset.marchAgeLang||document.documentElement.lang).toLowerCase().startsWith('fr')?'fr':'en';
  const copy={
    year:['March year','Année de référence (mars)'],org:['Organization','Organisme'],
    place:['Workforce population','Population de l’effectif'],all:['All organizations','Tous les organismes'],employees:['Average age (years)','Âge moyen (ans)'],
    caption:['Average age by organization and workforce population','Âge moyen par organisme et population de l’effectif'],
    download:['Download these results (CSV)','Télécharger ces résultats (CSV)'],
    loading:['Loading the published figures…','Chargement des chiffres publiés…'],
    failed:['The table could not be loaded. The original data are still available below.','Le tableau n’a pas pu être chargé. Les données d’origine demeurent disponibles ci-dessous.'],
    count:['Published rows','Lignes publiées'],
    missing:['No published result for this organization and year.','Aucun résultat publié pour cet organisme et cette année.'],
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
    root.querySelectorAll('[data-march-age-copy]').forEach(x=>{x.textContent=t(x.dataset.marchAgeCopy);});
    if(!payload){status.textContent=t(failed?'failed':'loading');return;}
    const l=lang(), d=payload.data[l];
    const priorYear=year.value, priorOrg=previousLocale===l?org.value:null;
    const years=Object.keys(d.snapshots).sort().reverse();
    year.replaceChildren(...years.map(y=>opt(y,y)));
    year.value=years.includes(priorYear)?priorYear:years[0];
    const snapshot=d.snapshots[year.value];
    const scoped=root.hasAttribute('data-march-age-org-name');
    const names=Object.keys(snapshot).filter(i=>!scoped||d.names[i]===root.dataset.marchAgeOrgName).sort((a,b)=>d.names[a].localeCompare(d.names[b],l==='fr'?'fr-CA':'en-CA'));
    org.replaceChildren(...(scoped?[]:[opt('all',t('all'))]),...names.map(i=>opt(i,d.names[i])));
    org.value=names.includes(priorOrg)?priorOrg:'all';
    previousLocale=l;
    visible=(scoped||org.value==='all'?names:[org.value]).flatMap(i=>snapshot[i].filter(([g])=>!root.hasAttribute("data-march-age-population")||String(g)===root.dataset.marchAgePopulation).map(([g,n])=>[d.names[i],d.population[g],n]));
    const fmt=new Intl.NumberFormat(l==='fr'?'fr-CA':'en-CA');
    const rows=visible.map(([name,pop,age])=>{
      const tr=document.createElement('tr'), th=el('th',name);th.scope='row';
      tr.append(th,el('td',pop),el('td',l==='fr'?age.replace('.',','):age));return tr;
    });
    table.tBodies[0].replaceChildren(...rows);
    table.caption.textContent=t('caption')+' · '+march();
    status.textContent=scoped&&!rows.length?t('missing'):t('count')+': '+fmt.format(rows.length);
    controls.hidden=false;
    view.hidden=false;
    csv.disabled=!visible.length;
  }
  for(const control of [year,org])control.addEventListener('change',render);
  csv.addEventListener('click',()=>{
    if(!payload||!visible.length)return;
    const l=lang();
    const headings=l==='en'?['Year','Department or agency','Universe','Average age']:['Année','Ministère ou organisme','Univers','Âge moyen'];
    const origin=l==='en'?'GC-0277':'GC-0278';
    const rows=visible.map(row=>[year.value,...row,origin]);
    const out='\uFEFF'+[[...headings,t('source')],...rows].map(r=>r.map(q).join(',')).join('\r\n')+'\r\n';
    const href=URL.createObjectURL(new Blob([out],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=href;a.download='tbs-march-average-age-'+year.value+'-'+l+'.csv';document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(href),1000);
  });
  if(!root.dataset.marchAgeLang)new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  render();
  load.then(v=>{payload=v;render();}).catch(()=>{failed=true;render();});
  }
})();
