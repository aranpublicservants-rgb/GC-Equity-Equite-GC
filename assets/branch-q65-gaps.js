/* Cross-organization Q65 comparisons. No new inference or client-side raw survey downloads. */
(()=>{
'use strict';
const root=document.getElementById('q65-comparisons');if(!root)return;
const base=new URL('../',document.currentScript.src),fr=()=>document.documentElement.lang.toLowerCase().startsWith('fr'),t=(e,f)=>fr()?f:e;
const el=(tag,text,parent)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(parent)parent.append(e);return e};
const get=async p=>{const r=await fetch(new URL(p,base));if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
const nf=v=>v==null?t('Unavailable','Indisponible'):Number(v).toLocaleString(fr()?'fr-CA':'en-CA',{maximumFractionDigits:2});
let data,index,all=[],group='',org='',exactBranch='',min=0,higher='',page=0,loading=false,failed=false,observer;
const pageSize=25;
const minimumChoices=[20,50,100,500];
function restoreFilters(){
 const q=new URLSearchParams(location.search),requestedGroup=q.get('q65group')??q.get('group'),requestedOrg=q.get('q65org')??q.get('org')??q.get('dept'),requestedMin=Number(q.get('q65min')),requestedHigher=q.get('q65higher');
 group=data.groups.some(g=>g.key===requestedGroup)?requestedGroup:'';
 org=Object.hasOwn(data.organizations,requestedOrg)?requestedOrg:'';
 const requestedBranch=q.get('q65branch');
 exactBranch=org==='isc'&&index.isc?.branches.some(b=>String(b.id)===requestedBranch)?requestedBranch:'';
 min=minimumChoices.includes(requestedMin)?requestedMin:0;
 higher=requestedHigher==='1'||requestedHigher==='2'?requestedHigher:'';
 page=0;
}
function rememberFilters(){
 const url=new URL(location.href);
 for(const [key,value] of [['q65group',group],['q65org',org],['q65branch',exactBranch],['q65min',min],['q65higher',higher]]){
  if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);
 }
 if(url.href!==location.href)history.replaceState(history.state,'',url.href);
}
function labelGroup(g){return g.members.map(m=>fr()?m.fr:m.en).join(t(' and ',' et '))}
/* Minimum responses apply to both groups; an unpublished count never passes a minimum. Group 1 or 2 higher means a positive or negative gap. */
function filtered(){return all.filter(x=>(!group||x.group===group)&&(!org||x.slug===org)&&(!exactBranch||x.branch===exactBranch)&&(!min||(x.na!=null&&x.nb!=null&&x.na>=min&&x.nb>=min))&&(!higher||(higher==='1'?x.gap>0:x.gap<0))).sort((a,b)=>Math.abs(b.gap)-Math.abs(a.gap)||a.slug.localeCompare(b.slug)||a.branch.localeCompare(b.branch)||a.group.localeCompare(b.group))}
function viewURL(x){
 if(x.slug==='isc'){
   const exact=new URL('branch-equity.html',base);
   exact.search=new URLSearchParams({lang:fr()?'fr':'en',q65org:x.slug,q65group:x.group,q65branch:x.branch});
   exact.hash='q65-comparisons';
   return exact.href;
 }
 const u=new URL(x.slug+'/',base);u.searchParams.set('lang',fr()?'fr':'en');u.searchParams.set('brorg',x.slug);u.searchParams.set('brq','Q65');u.searchParams.set('brpair',x.group);u.searchParams.set('brunit',x.branch);u.searchParams.set('brview','table');u.hash='branch-results';return u.href}
function name(x){const o=index[x.slug],b=o.branches.find(b=>String(b.id)===x.branch);return {org:fr()?o.fr:o.en,branch:fr()?b.fr:b.en}}
function exportCSV(rows){const names=['Organization','Branch','Group 1','Group 2','Group 1 yes (%)','Group 2 yes (%)','Group 1 response count','Group 2 response count','Gap (group 1 minus group 2, percentage points)','Survey year','Question','Official source','Exact view link'];
 const headers=fr()?['Organisme','Direction','Groupe 1','Groupe 2','Groupe 1 oui (%)','Groupe 2 oui (%)','Nombre de réponses groupe 1','Nombre de réponses groupe 2','Écart (groupe 1 moins groupe 2, points de pourcentage)','Année','Question','Source officielle','Lien vers la vue exacte']:names;
 const quote=v=>{let s=String(v??'');if(typeof v==='string'&&/^[\s]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 const lines=[headers,...rows.map(x=>{const g=data.groups.find(g=>g.key===x.group),n=name(x);return [n.org,n.branch,...g.members.map(m=>fr()?m.fr:m.en),x.a,x.b,x.na,x.nb,x.gap,data.year,'Q65',data.source,viewURL(x)]})];
 const u=URL.createObjectURL(new Blob(['\ufeff',lines.map(r=>r.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=el('a');a.href=u;a.download='GC-Equity-Q65-branch-comparisons-'+(fr()?'fr':'en')+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
function render(){
 root.replaceChildren();el('h2',t('Compare discrimination survey results across departments and branches','Comparer les résultats du sondage sur la discrimination entre ministères et directions'),root);
 el('p',t('2024 Public Service Employee Survey, question 65: respondents who reported discrimination at work in the past 12 months. Compare two published percentages from the same branch.','Sondage auprès des fonctionnaires fédéraux de 2024, question 65 : répondants ayant déclaré avoir subi de la discrimination au travail au cours des 12 derniers mois. Comparez deux pourcentages publiés pour la même direction.'),root);
 const source=el('a',t('Official dataset and methodology','Jeu de données officiel et méthode'),el('p',undefined,root));source.href=fr()?'https://ouvert.canada.ca/data/fr/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f':'https://open.canada.ca/data/en/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f';
 if(!data){const s=el('p',loading?t('Loading published comparisons…','Chargement des comparaisons publiées…'):failed?t('The comparison index could not be loaded. No results are estimated.','Impossible de charger l’index des comparaisons. Aucun résultat n’est estimé.'):t('Load the compact comparison index to explore the published results.','Chargez l’index compact pour explorer les résultats publiés.'),root);s.setAttribute('role','status');const b=el('button',failed?t('Try again','Réessayer'):t('Load comparisons','Charger les comparaisons'),root);b.type='button';b.disabled=loading;b.className='gcw-btn';b.onclick=load;return}
 el('p',t(nf(data.totalComparisons)+' published comparisons out of '+nf(data.totalPossible)+' possible branch and group combinations, across '+nf(Object.keys(data.organizations).length)+' indexed organizations. '+nf(data.totalPossible-data.totalComparisons)+' combinations excluded because both percentages were not published.',nf(data.totalComparisons)+' comparaisons publiées sur '+nf(data.totalPossible)+' combinaisons possibles de directions et de groupes, dans '+nf(Object.keys(data.organizations).length)+' organismes indexés. '+nf(data.totalPossible-data.totalComparisons)+' combinaisons exclues faute de deux pourcentages publiés.'),root);
 el('p',t('Sorted by absolute percentage-point difference, not by severity or proof of discrimination. The difference is group 1 minus group 2; response counts are rounded and small samples can be unstable. Groups can overlap across comparisons. Missing percentages are excluded; no missing counts are reconstructed. Zero means a published zero, not a suppressed result.','Tri selon l’écart absolu en points de pourcentage, et non selon la gravité ou une preuve de discrimination. L’écart est le groupe 1 moins le groupe 2; les nombres de réponses sont arrondis et les petits échantillons peuvent être instables. Les groupes peuvent se chevaucher entre les comparaisons. Les pourcentages manquants sont exclus; aucun nombre manquant n’est reconstitué. Zéro correspond à une valeur zéro publiée, et non à un résultat supprimé.'),root);
 const controls=el('div',undefined,root);controls.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr));gap:1rem';
 function select(id,label,items,value,change){const wrap=el('div',undefined,controls),l=el('label',label,wrap),s=el('select',undefined,wrap);l.htmlFor=s.id=id;s.style.cssText='display:block;width:100%;max-width:100%;padding:.55rem;font:inherit';for(const [v,txt] of items){const o=el('option',txt,s);o.value=v}s.value=value;s.onchange=()=>{change(s.value);page=0;rememberFilters();results()}}
 select('q65-gap-group',t('Employee group comparison','Comparaison des groupes d’employés'),[['',t('All group pairs','Toutes les paires de groupes')],...data.groups.map(g=>[g.key,labelGroup(g)])],group,v=>group=v);
 select('q65-gap-organization',t('Department or agency','Ministère ou organisme'),[['',t('All indexed organizations','Tous les organismes indexés')],...Object.entries(data.organizations).sort((a,b)=>(fr()?a[1].fr:a[1].en).localeCompare(fr()?b[1].fr:b[1].en,fr()?'fr':'en')).map(([id,o])=>[id,fr()?o.fr:o.en])],org,v=>{org=v;exactBranch=''});
 select('q65-gap-min',t('Minimum responses in each group','Nombre minimal de réponses dans chaque groupe'),[['0',t('Any published result','Tout résultat publié')],...minimumChoices.map(n=>[String(n),t(nf(n)+' or more',nf(n)+' ou plus')])],String(min),v=>min=Number(v));
 select('q65-gap-higher',t('Higher share answering yes','Proportion de oui la plus élevée'),[['',t('Either group','L’un ou l’autre groupe')],['1',t('Group 1','Groupe 1')],['2',t('Group 2','Groupe 2')]],higher,v=>higher=v);
 const download=el('button',t('Download filtered comparisons (CSV)','Télécharger les comparaisons filtrées (CSV)'),root);download.className='gcw-btn';download.type='button';download.style.margin='1rem 0';download.onclick=()=>exportCSV(filtered());
 const selected=el('div',undefined,root);selected.id='q65-gap-selected-branch';
 const status=el('p','',root);status.id='q65-gap-status';status.setAttribute('role','status');const out=el('div',undefined,root);out.id='q65-gap-output';results()
}
function results(){
 const out=document.getElementById('q65-gap-output'),status=document.getElementById('q65-gap-status');if(!out||!status)return;out.replaceChildren();const rows=filtered(),first=page*pageSize;
 status.textContent=rows.length?t('Showing '+nf(first+1)+' to '+nf(Math.min(first+pageSize,rows.length))+' of '+nf(rows.length)+' matching published comparisons.','Affichage de '+nf(first+1)+' à '+nf(Math.min(first+pageSize,rows.length))+' sur '+nf(rows.length)+' comparaisons publiées correspondantes.'):t('No published comparisons match these filters.','Aucune comparaison publiée ne correspond à ces filtres.');
 const selected=document.getElementById('q65-gap-selected-branch');
 selected.replaceChildren();
 if(exactBranch){
  const unit=index.isc.branches.find(b=>String(b.id)===exactBranch);
  el('p',t('ISC branch selected: ','Secteur de SAC sélectionné : ')+(fr()?unit.fr:unit.en),selected);
  const clear=el('button',t('Show all ISC branches','Afficher tous les secteurs de SAC'),selected);
  clear.type='button';clear.className='gcw-btn';
  clear.onclick=()=>{exactBranch='';page=0;rememberFilters();results();status.tabIndex=-1;status.focus()};
 }
 if(!rows.length)return;
 const wrap=el('div',undefined,out);wrap.className='table-scroll';wrap.style.cssText='overflow-x:auto;max-width:100%';wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',t('Scrollable Q65 comparisons','Comparaisons Q65 avec défilement'));
 const table=el('table',undefined,wrap);table.style.cssText='width:100%;min-width:40rem;border-collapse:collapse';el('caption',t('Published Q65 differences within the same branch, ordered by absolute gap','Écarts Q65 publiés au sein de la même direction, classés par écart absolu'),table);
 const head=el('thead',undefined,table),tr=el('tr',undefined,head);for(const label of [t('Organization / branch','Organisme / direction'),t('Group 1: yes / responses','Groupe 1 : oui / réponses'),t('Group 2: yes / responses','Groupe 2 : oui / réponses'),t('Gap (percentage points)','Écart (points de pourcentage)')]){const th=el('th',label,tr);th.scope='col';th.style.padding='.55rem'}
 const body=el('tbody',undefined,table);for(const x of rows.slice(first,first+pageSize)){const g=data.groups.find(g=>g.key===x.group),n=name(x),r=el('tr',undefined,body),th=el('th',undefined,r);th.scope='row';th.style.cssText='padding:.5rem;text-align:left';el('strong',n.org,th);const link=el('a',n.branch,el('div',undefined,th));link.href=viewURL(x);
  for(const [m,v,count] of [[g.members[0],x.a,x.na],[g.members[1],x.b,x.nb]]){const td=el('td',undefined,r);td.style.padding='.5rem';el('strong',fr()?m.fr:m.en,td);el('div',nf(v)+t('%',' %')+' / '+nf(count),td)}
  const td=el('td',(x.gap>0?'+':'')+nf(x.gap),r);td.style.cssText='padding:.5rem;white-space:nowrap';
 }
 const nav=el('div',undefined,out);nav.style.cssText='display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.8rem';for(const [text,offset,disabled] of [[t('Previous','Précédent'),-1,page===0],[t('Next','Suivant'),1,first+pageSize>=rows.length]]){const b=el('button',text,nav);b.className='gcw-btn';b.type='button';b.disabled=disabled;b.onclick=()=>{page+=offset;results();document.getElementById('q65-gap-status').tabIndex=-1;document.getElementById('q65-gap-status').focus()}}
}
async function load(){if(data||loading)return;loading=true;failed=false;observer?.disconnect();render();try{
 const [manifest,idx]=await Promise.all([get('assets/branch-q65-gaps.json'),get('assets/department-branch-index.json')]);if(manifest.schema!==1||manifest.measure!=='AGREE'||manifest.question.id!=='Q65')throw Error('Unexpected manifest');
 const parts=await Promise.all(manifest.shards.map(get)),seen=new Set(),result=[];for(const part of parts)for(const [slug,o] of Object.entries(part.organizations)){if(seen.has(slug)||!idx[slug]||String(idx[slug].id)!==o.sourceId||o.rows.length!==manifest.organizations[slug]?.comparisons)throw Error('Organization mismatch');seen.add(slug);for(const [branch,group,a,b,na,nb,gap] of o.rows){if(!idx[slug].branches.some(x=>String(x.id)===branch)||!manifest.groups.some(x=>x.key===group)||![a,b].every(v=>Number.isFinite(v)&&v>=0&&v<=100)||![na,nb].every(v=>v==null||(Number.isInteger(v)&&v>0))||!Number.isFinite(gap)||Math.abs(gap-(a-b))>1e-6)throw Error('Invalid comparison');result.push({slug,branch,group,a,b,na,nb,gap})}}
 if(seen.size!==Object.keys(idx).length||result.length!==manifest.totalComparisons)throw Error('Incomplete index');
 data=manifest;index=idx;all=result;restoreFilters();
 }catch{failed=true;data=null}finally{loading=false;render()}}
 render();if(location.hash==='#q65-comparisons'||['q65group','q65org','q65branch','q65min','q65higher'].some(k=>new URLSearchParams(location.search).has(k)))load();else if(typeof IntersectionObserver==='function'&&navigator.connection?.saveData!==true){observer=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting))load()},{rootMargin:'150px'});observer.observe(root)}
 window.addEventListener('popstate',()=>{if(data){restoreFilters();render()}});
 new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
