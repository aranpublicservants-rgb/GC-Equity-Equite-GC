/* Cross-organization Q65 comparisons. No new inference or client-side raw survey downloads. */
(()=>{
'use strict';
const root=document.getElementById('q65-comparisons');if(!root)return;
const base=new URL('../',document.currentScript.src),fr=()=>document.documentElement.lang.toLowerCase().startsWith('fr'),t=(e,f)=>fr()?f:e;
const el=(tag,text,parent)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(parent)parent.append(e);return e};
const get=async p=>{const r=await fetch(new URL(p,base));if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
const nf=v=>v==null?t('Unavailable','Indisponible'):Number(v).toLocaleString(fr()?'fr-CA':'en-CA',{maximumFractionDigits:2});
let data,index,all=[],group='',org='',exactBranch='',min=0,higher='',order='',ranked=false,advancedOpen=false,page=0,loading=false,failed=false,observer;
const pageSize=25;
const minimumChoices=[20,50,100,500];
function restoreFilters(){
 const q=new URLSearchParams(location.search),requestedGroup=q.get('q65group')??q.get('group'),requestedOrg=q.get('q65org')??q.get('org')??q.get('dept'),requestedMin=Number(q.get('q65min')),requestedHigher=q.get('q65higher');
 ranked=q.get('q65view')==='top';
 order=q.get('q65sort')==='name'?'name':'';
 group=data.groups.some(g=>g.key===requestedGroup)?requestedGroup:'';
 org=Object.hasOwn(data.organizations,requestedOrg)?requestedOrg:'';
 const requestedBranch=q.get('q65branch');
 exactBranch=org&&index[org]?.branches.some(b=>String(b.id)===requestedBranch)?requestedBranch:'';
 min=minimumChoices.includes(requestedMin)?requestedMin:0;
 higher=requestedHigher==='1'||requestedHigher==='2'?requestedHigher:'';
 if(min||higher||order)advancedOpen=true;
 page=0;
}
function rememberFilters(){
 const url=new URL(location.href);
 for(const [key,value] of [['q65group',group],['q65org',org],['q65branch',exactBranch],['q65min',min],['q65higher',higher],['q65sort',order],['q65view',ranked?'top':'']]){
  if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);
 }
 for(const alias of ['group','org','dept'])url.searchParams.delete(alias);
 if(url.href!==location.href)history.replaceState(history.state,'',url.href);
}
function member(m){return fr()?m.fr:m.en}
function labelGroup(g){return g.members.map(member).join(t(' compared with ',' par rapport à '))}
function directionLabels(){
 const pair=data.groups.find(g=>g.key===group);
 return [['',t('Show both directions','Afficher les deux sens de l’écart')],['1',pair?member(pair.members[0]):t('First group in each row','Premier groupe de chaque ligne')],['2',pair?member(pair.members[1]):t('Second group in each row','Deuxième groupe de chaque ligne')]];
}
/* Minimum responses apply to both groups; an unpublished count never passes a minimum. Group 1 or 2 higher means a positive or negative gap. */
const rankingMinimum=20, rankingBranches=4, rankingLimit=15;
function eligibleRankingRows(){
 const eligible=all.filter(x=>group===x.group&&(!org||x.slug===org)&&Number.isInteger(x.na)&&Number.isInteger(x.nb)&&x.na>=Math.max(min,rankingMinimum)&&x.nb>=Math.max(min,rankingMinimum));
 const branches=new Map();
 for(const x of eligible){
  if(!branches.has(x.slug))branches.set(x.slug,new Set());
  branches.get(x.slug).add(x.branch);
 }
 return eligible.filter(x=>branches.get(x.slug).size>=rankingBranches);
}
function filtered(){
 if(ranked)return eligibleRankingRows().filter(x=>x.gap!==0&&(!higher||(higher==='1'?x.gap>0:x.gap<0))).sort((a,b)=>Math.abs(b.gap)-Math.abs(a.gap)||a.slug.localeCompare(b.slug)||a.branch.localeCompare(b.branch)).slice(0,rankingLimit);
 return all.filter(x=>(!group||x.group===group)&&(!org||x.slug===org)&&(!exactBranch||x.branch===exactBranch)&&(!min||(x.na!=null&&x.nb!=null&&x.na>=min&&x.nb>=min))&&(!higher||(higher==='1'?x.gap>0:x.gap<0))).sort((a,b)=>{
 const loc=fr()?'fr-CA':'en-CA';
 if(order==='name'){const A=name(a),B=name(b);return A.org.localeCompare(B.org,loc)||A.branch.localeCompare(B.branch,loc)||a.group.localeCompare(b.group);}
 return Math.abs(b.gap)-Math.abs(a.gap)||a.slug.localeCompare(b.slug)||a.branch.localeCompare(b.branch)||a.group.localeCompare(b.group);
})}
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
 const focus=root.contains(document.activeElement)?document.activeElement.id:'';
 root.replaceChildren();
 el('h2',t('Compare reported discrimination by branch','Comparer la discrimination déclarée par direction'),root);
 el('p',t('See the percentage of each group who said they experienced discrimination at work in the past 12 months. The groups are from the same branch. The figures come from question 65 of the 2024 employee survey.','Cet outil compare la proportion de répondants de deux groupes d’une même direction qui ont déclaré avoir subi de la discrimination au travail au cours des 12 derniers mois. Il utilise la question 65 du sondage de 2024.'),root);
 if(!data){
  const text=loading?t('Loading comparisons…','Chargement des comparaisons…'):failed?t('The comparisons could not load. Try again.','Impossible de charger les comparaisons. Réessayez.'):t('Load the tool to choose a department and the groups you want to compare.','Chargez l’outil pour choisir un ministère et les groupes à comparer.');
  const status=el('p',text,root);status.setAttribute('role','status');
  const b=el('button',failed?t('Try again','Réessayer'):t('Load comparisons','Charger les comparaisons'),root);b.type='button';b.disabled=loading;b.className='gcw-btn';b.onclick=load;return;
 }
 el('p',t('Choose a department or agency, then choose the groups to compare. You can leave either filter set to all.','Choisissez un ministère ou un organisme, puis les groupes à comparer. Vous pouvez laisser l’un ou l’autre filtre à « Tous ».'),root);
 const controls=el('div',undefined,root);controls.className='branch-q65-controls';
 function setOptions(node,items,value){node.replaceChildren();for(const [v,txt] of items){const o=el('option',txt,node);o.value=v}node.value=value;}
 function select(parent,id,label,items,value,change){const wrap=el('div',undefined,parent),l=el('label',label,wrap),s=el('select',undefined,wrap);l.htmlFor=s.id=id;setOptions(s,items,value);s.onchange=()=>{change(s.value);page=0;rememberFilters();results()};return s}
 select(controls,'q65-gap-view',t('Results to show','Résultats à afficher'),[['all',t('All published comparisons','Toutes les comparaisons publiées')],['top',t('15 largest gaps','15 plus grands écarts')]],ranked?'top':'all',v=>{ranked=v==='top';render()});
 select(controls,'q65-gap-organization',t('Department or agency','Ministère ou organisme'),[['',t('All departments and agencies','Tous les ministères et organismes')],...Object.entries(data.organizations).sort((a,b)=>(fr()?a[1].fr:a[1].en).localeCompare(fr()?b[1].fr:b[1].en,fr()?'fr':'en')).map(([id,o])=>[id,fr()?o.fr:o.en])],org,v=>{org=v;exactBranch='';setBranchOptions()});
 let direction,branchSelect;
 select(controls,'q65-gap-group',t('Groups to compare','Groupes à comparer'),[['',t('All group comparisons','Toutes les comparaisons de groupes')],...data.groups.map(g=>[g.key,labelGroup(g)])],group,v=>{group=v;setOptions(direction,directionLabels(),higher)});
 const branchChoices=()=>[['',t('All branches','Toutes les directions')],...(org?index[org].branches.map(b=>[String(b.id),fr()?b.fr:b.en]).sort((a,b)=>a[1].localeCompare(b[1],fr()?'fr-CA':'en-CA')):[])];
 function setBranchOptions(){setOptions(branchSelect,branchChoices(),exactBranch);branchSelect.parentElement.hidden=!org||ranked;}
 branchSelect=select(controls,'q65-gap-branch',t('Branch','Direction'),branchChoices(),exactBranch,v=>exactBranch=v);
 branchSelect.parentElement.hidden=!org||ranked;
 const more=el('details',undefined,root);more.className='branch-q65-more';more.open=advancedOpen;el('summary',t('More filters and sorting','Filtres et options de tri'),more);more.ontoggle=()=>advancedOpen=more.open;
 const other=el('div',undefined,more);other.className='branch-q65-controls';
 select(other,'q65-gap-min',t('Minimum responses per group','Nombre minimal de réponses par groupe'),[...(ranked?[['0',t('20 or more (default)','20 ou plus (par défaut)')]]:[['0',t('No minimum','Aucun minimum')]]),...minimumChoices.filter(n=>!ranked||n>rankingMinimum||n===min).map(n=>[String(n),t(nf(n)+' or more',nf(n)+' ou plus')])],String(min),v=>min=Number(v));
 direction=select(other,'q65-gap-higher',t('Show where this group had a higher percentage','Afficher les résultats où le pourcentage de ce groupe est plus élevé'),directionLabels(),higher,v=>higher=v);
 const sort=select(other,'q65-gap-sort',t('Sort results by','Trier les résultats par'),[['',t('Largest differences first','Écarts les plus grands en premier')],['name',t('Department and branch, A to Z','Ministère et direction, de A à Z')]],order,v=>order=v);sort.parentElement.hidden=ranked;
 el('p',t('A minimum excludes any comparison without a published response count for both groups.','Un minimum exclut les comparaisons sans nombre de réponses publié pour les deux groupes.'),more);
 const actions=el('div',undefined,root);actions.className='branch-q65-actions';
 const clear=el('button',t('Clear filters','Effacer les filtres'),actions);clear.id='q65-gap-reset';clear.type='button';clear.className='gcw-btn';
 clear.onclick=()=>{group=org=exactBranch=higher=order='';min=page=0;ranked=advancedOpen=false;rememberFilters();render();root.querySelector('#q65-gap-organization').focus()};
 const download=el('button',t('Download matching results (CSV)','Télécharger les résultats correspondants (CSV)'),actions);download.id='q65-gap-download';download.className='gcw-btn';download.type='button';download.onclick=()=>exportCSV(filtered());
 const selected=el('div',undefined,root);selected.id='q65-gap-selected-branch';
 const status=el('p','',root);status.id='q65-gap-status';status.setAttribute('role','status');
 const out=el('div',undefined,root);out.id='q65-gap-output';results();
 const notes=el('details',undefined,root);notes.className='branch-q65-more';
 el('summary',t('How the results are calculated','Comment les résultats sont calculés'),notes);
 el('p',t(nf(data.totalComparisons)+' comparisons have published percentages for both groups. '+nf(data.totalPossible-data.totalComparisons)+' other possible comparisons do not. The tool covers '+nf(Object.keys(data.organizations).length)+' departments and agencies.',nf(data.totalComparisons)+' comparaisons ont des pourcentages publiés pour les deux groupes. Pour les '+nf(data.totalPossible-data.totalComparisons)+' autres comparaisons possibles, il manque au moins un pourcentage. L’outil couvre '+nf(Object.keys(data.organizations).length)+' ministères et organismes.'),notes);
 el('p',t('The difference is the first percentage minus the second. Response counts are rounded. Results based on few responses can change a lot from one survey to the next. Groups can overlap across comparisons. These results cannot tell us why a difference exists.','L’écart correspond au premier pourcentage moins le second. Le nombre de réponses est arrondi. Les résultats qui reposent sur peu de réponses peuvent varier beaucoup d’un sondage à l’autre. Les groupes peuvent se chevaucher d’une comparaison à l’autre. Ces résultats ne permettent pas d’expliquer les écarts.'),notes);
 const source=el('a',t('Survey data and methods','Données et méthode du sondage'),el('p',undefined,notes));source.href=fr()?'https://ouvert.canada.ca/data/fr/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f':'https://open.canada.ca/data/en/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f';
 if(focus)document.getElementById(focus)?.focus();
}
function results(){
 const out=document.getElementById('q65-gap-output'),status=document.getElementById('q65-gap-status');if(!out||!status)return;out.replaceChildren();const rows=filtered(),first=page*pageSize;
 const reset=document.getElementById('q65-gap-reset'),download=document.getElementById('q65-gap-download');
 reset.disabled=!(org||group||exactBranch||min||higher||order||ranked);download.disabled=!rows.length;
 const pair=data.groups.find(g=>g.key===group),agency=data.organizations[org];
 const shown=[agency?(fr()?agency.fr:agency.en):t('All departments and agencies','Tous les ministères et organismes'),pair?labelGroup(pair):t('All group comparisons','Toutes les comparaisons de groupes')];
 if(exactBranch&&!ranked){const unit=index[org].branches.find(b=>String(b.id)===exactBranch);shown.push(fr()?unit.fr:unit.en);}
 status.textContent=shown.join(' · ')+'. '+(rows.length?t('Showing '+nf(first+1)+' to '+nf(Math.min(first+pageSize,rows.length))+' of '+nf(rows.length)+' matches.','Résultats '+nf(first+1)+' à '+nf(Math.min(first+pageSize,rows.length))+' sur '+nf(rows.length)+'.'):t('No published results match. Try clearing a filter.','Aucun résultat publié ne correspond. Essayez de retirer un filtre.'));
 const selected=document.getElementById('q65-gap-selected-branch');
 selected.replaceChildren();
 if(ranked){
  const n=nf(Math.max(min,rankingMinimum));
  el('p',t('A department needs at least four branches with '+n+' or more published responses in each of the two groups. The biggest differences come first, in either direction unless you filter the results.','Il faut au moins quatre directions par ministère, avec '+n+' réponses publiées ou plus dans chacun des deux groupes. Les plus grands écarts sont affichés en premier, dans les deux sens sauf si vous filtrez les résultats.'),selected);
  el('p',t('Use these gaps to decide what to look into. They do not tell us why the groups answered differently.','Ces écarts peuvent guider un examen plus approfondi. Ils ne permettent pas de savoir pourquoi les groupes ont répondu différemment.'),selected);
  if(!group)status.textContent=t('Choose the groups to compare to see the largest gaps.','Choisissez les groupes à comparer pour voir les plus grands écarts.');
  else if(!rows.length)status.textContent=t('No gaps match the filters and branch requirements for these groups.','Aucun écart ne correspond aux filtres et au minimum de directions pour ces groupes.');
  const eligible=org&&group?eligibleRankingRows():[];
  if(eligible.length){
   const gaps=eligible.map(x=>x.gap);
   el('p',t('Across '+nf(eligible.length)+' eligible branches in this department, the gap varied by '+nf(Math.max(...gaps)-Math.min(...gaps))+' percentage points.','Dans les '+nf(eligible.length)+' directions admissibles de ce ministère, l’écart a varié de '+nf(Math.max(...gaps)-Math.min(...gaps))+' points de pourcentage.'),selected);
  }
 }
 if(exactBranch&&!ranked){
  const unit=index[org].branches.find(b=>String(b.id)===exactBranch);
  el('p',t('Selected branch: ','Direction sélectionnée : ')+(fr()?unit.fr:unit.en),selected);
  const clear=el('button',t('Show all branches in this department','Afficher toutes les directions de cet organisme'),selected);
  clear.type='button';clear.className='gcw-btn';
  clear.onclick=()=>{exactBranch='';page=0;document.getElementById('q65-gap-branch').value='';rememberFilters();results();status.tabIndex=-1;status.focus()};
 }
 if(!rows.length)return;
 const wrap=el('div',undefined,out);wrap.className='table-scroll';wrap.style.cssText='overflow-x:auto;max-width:100%';wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',t('Comparison results','Résultats de la comparaison'));
 const table=el('table',undefined,wrap);table.className='branch-q65-table';table.setAttribute('role','table');el('caption',t('Respondents who reported discrimination at work','Répondants ayant déclaré avoir subi de la discrimination au travail'),table);
 const head=el('thead',undefined,table),tr=el('tr',undefined,head);head.setAttribute('role','rowgroup');tr.setAttribute('role','row');
 for(const label of [t('Department and branch','Ministère et direction'),pair?member(pair.members[0]):t('First group','Premier groupe'),pair?member(pair.members[1]):t('Second group','Deuxième groupe'),t('Difference (percentage points)','Écart (points de pourcentage)')]){const th=el('th',label,tr);th.scope='col';th.setAttribute('role','columnheader')}
 const body=el('tbody',undefined,table);body.setAttribute('role','rowgroup');for(const x of rows.slice(first,first+pageSize)){const g=data.groups.find(g=>g.key===x.group),n=name(x),r=el('tr',undefined,body),th=el('th',undefined,r);r.setAttribute('role','row');th.setAttribute('role','rowheader');th.scope='row';el('strong',n.org,th);const link=el('a',n.branch,el('div',undefined,th));link.href=viewURL(x);
  for(const [m,v,count] of [[g.members[0],x.a,x.na],[g.members[1],x.b,x.nb]]){const td=el('td',undefined,r);td.setAttribute('role','cell');el('strong',member(m),td);el('div',nf(v)+t('%',' %'),td);el('div',count==null?t('Response count not published','Nombre de réponses non publié'):nf(count)+t(' responses',' réponses'),td)}
  const td=el('td',undefined,r);td.setAttribute('role','cell');td.className='branch-q65-difference';
  if(x.gap===0)el('span',t('Same percentage','Même pourcentage'),td);
  else{const points=nf(Math.abs(x.gap)),who=member(g.members[x.gap>0?0:1]);el('strong',t(points+' points higher',points+' points de plus'),td);el('div',who,td);}
 }
 if(ranked)return;
 const nav=el('div',undefined,out);nav.style.cssText='display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.8rem';for(const [text,offset,disabled] of [[t('Previous results','Résultats précédents'),-1,page===0],[t('Next results','Résultats suivants'),1,first+pageSize>=rows.length]]){const b=el('button',text,nav);b.className='gcw-btn';b.type='button';b.disabled=disabled;b.onclick=()=>{page+=offset;results();document.getElementById('q65-gap-status').tabIndex=-1;document.getElementById('q65-gap-status').focus()}}
}
async function load(){if(data||loading)return;loading=true;failed=false;observer?.disconnect();render();try{
 const [manifest,idx]=await Promise.all([get('assets/branch-q65-gaps.json'),get('assets/department-branch-index.json')]);if(manifest.schema!==1||manifest.measure!=='AGREE'||manifest.question.id!=='Q65')throw Error('Unexpected manifest');
 const parts=await Promise.all(manifest.shards.map(get)),seen=new Set(),result=[];for(const part of parts)for(const [slug,o] of Object.entries(part.organizations)){if(seen.has(slug)||!idx[slug]||String(idx[slug].id)!==o.sourceId||o.rows.length!==manifest.organizations[slug]?.comparisons)throw Error('Organization mismatch');seen.add(slug);for(const [branch,group,a,b,na,nb,gap] of o.rows){if(!idx[slug].branches.some(x=>String(x.id)===branch)||!manifest.groups.some(x=>x.key===group)||![a,b].every(v=>Number.isFinite(v)&&v>=0&&v<=100)||![na,nb].every(v=>v==null||(Number.isInteger(v)&&v>0))||!Number.isFinite(gap)||Math.abs(gap-(a-b))>1e-6)throw Error('Invalid comparison');result.push({slug,branch,group,a,b,na,nb,gap})}}
 if(seen.size!==Object.keys(idx).length||result.length!==manifest.totalComparisons)throw Error('Incomplete index');
 data=manifest;index=idx;all=result;restoreFilters();
 }catch{failed=true;data=null}finally{loading=false;render()}}
 render();if(location.hash==='#q65-comparisons'||['q65group','q65org','q65branch','q65min','q65higher','q65view'].some(k=>new URLSearchParams(location.search).has(k)))load();else if(typeof IntersectionObserver==='function'&&navigator.connection?.saveData!==true){observer=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting))load()},{rootMargin:'150px'});observer.observe(root)}
 window.addEventListener('popstate',()=>{if(data){restoreFilters();render()}});
 new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
