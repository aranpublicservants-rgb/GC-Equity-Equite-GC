/* Detached GC-0053 workload view. Does not infer results or join survey cycles. */
(function(){
'use strict';
const cfg={"id":"pses-2022-23-workload","labels":{"en":{"title":"Workload and stress at work (2022 to 2023)","intro":"Compare how employees across departments and agencies answered two workload questions in the 2022 to 2023 Public Service Employee Survey.","question":"Question","completion":"Finishing assigned work during regular hours","stress":"Stress caused by a heavy workload","scope":"Results for","federal":"Federal public service","organizations":"Departments and agencies","search":"Find a department or agency","row":"Department, agency or federal total","pct":"Published percentage","responses":"Responses (rounded)","guide":"The response count is rounded. Each question can have a different count. The federal figures come directly from the survey and are separate from the department results.","choice":"The percentages describe different answers to different questions. Do not subtract one from the other or treat them as a change over time.","csv":"Download matching results (CSV)","caption":"Published answers on workload and stress","source":"Survey questions and sources"},"fr":{"title":"Charge de travail et stress au travail (2022-2023)","intro":"Comparez les réponses des employés de différents ministères et organismes à deux questions du Sondage auprès des fonctionnaires fédéraux de 2022-2023.","question":"Question","completion":"Accomplissement du travail assigné pendant les heures normales","stress":"Stress causé par une lourde charge de travail","scope":"Résultats pour","federal":"Fonction publique fédérale","organizations":"Ministères et organismes","search":"Rechercher un ministère ou un organisme","row":"Ministère, organisme ou total fédéral","pct":"Pourcentage publié","responses":"Réponses (nombre arrondi)","guide":"Le nombre de réponses est arrondi. Ce nombre peut varier d’une question à l’autre. Les chiffres fédéraux viennent directement du sondage et sont distincts des résultats par ministère.","choice":"Les pourcentages portent sur des réponses à des questions différentes. Ne les soustrayez pas et ne les interprétez pas comme une évolution dans le temps.","csv":"Télécharger les résultats correspondants (CSV)","caption":"Réponses publiées sur la charge de travail et le stress","source":"Questions du sondage et sources"}},"measure":{"Q17":["Always or almost always, or often","Toujours ou presque toujours, ou souvent"],"Q72b":["To a large or very large extent","Dans une grande ou une très grande mesure"]},"sha":"724e9f83f2b9103c9c3d88fe67059f616628557a99f351c2896db0ec18f59e09","prefix":"pses-2022-23-workload"},root=document.getElementById(cfg.id);
if(!root)return;
const key=n=>'data-workload-'+n, at=n=>root.querySelector('['+key(n)+']'), by=n=>document.getElementById(cfg.id+'-'+n);
const q=by('question'),scope=by('scope'),search=by('search'),status=at('status'),download=at('download');
const body=root.querySelector('tbody');
const fr=()=>document.documentElement.lang.startsWith('fr'),locale=()=>fr()?'fr-CA':'en-CA',t=(en,f)=>fr()?f:en;
const item=(el,text='')=>{const n=document.createElement(el);n.textContent=text;return n;};
const normalized=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const params=['psesWorkQuestion','psesWorkScope','psesWorkOrganization'];
const answers=Object.keys(cfg.measure);
const scopes=['federal','organizations'];
const url=new URL('../data/pses-2022-23/workload-comparisons.json?v='+cfg.sha.slice(0,9),document.currentScript.src);
let data, observer, loading=false, currentView=[];
const loadButton=item('button',t('Load comparisons','Charger les comparaisons'));
loadButton.type='button';loadButton.className='gcw-btn';status.after(loadButton);
function setStateFromUrl(){
 const p=new URL(location.href).searchParams;
 q.value=answers.includes(p.get(params[0]))?p.get(params[0]):'Q17';
 scope.value=scopes.includes(p.get(params[1]))?p.get(params[1]):'federal';
 search.value=p.get(params[2])||'';
}
function writeState(){
 const u=new URL(location.href);
 for(const [i,value] of [q.value==='Q17'?'':q.value,scope.value==='federal'?'':scope.value,scope.value==='organizations'?search.value.trim():''].entries()){
  if(value)u.searchParams.set(params[i],value);else u.searchParams.delete(params[i]);
 }
 if(u.href!==location.href)history.replaceState(history.state,'',u.href);
}
function choices(){
 const language=fr()?'fr':'en',tr=cfg.labels[language],qv=q.value,sv=scope.value;
 q.replaceChildren(new Option(tr.completion,'Q17'),new Option(tr.stress,'Q72b'));q.value=qv||'Q17';
 scope.replaceChildren(new Option(tr.federal,'federal'),new Option(tr.organizations,'organizations'));scope.value=sv||'federal';
}
function entry(o,key){
 const x=o[key];return {code:String(x.pubLevel1id??'0'),names:o.organizationName??o.name,percent:x.publishedPercent,count:x.publishedRoundedResponseCount};
}
function paint(){
 if(!data)return;
 at('search-wrap').hidden=scope.value!=='organizations';
 const n=fr()?1:0,term=normalized(search.value);
 currentView=scope.value==='federal'?[entry(data.federalReference,q.value)]:data.rows
  .filter(o=>!term||o.organizationName.some(name=>normalized(name).includes(term)))
  .map(o=>entry(o,q.value)).sort((a,b)=>a.names[n].localeCompare(b.names[n],locale()));
 const f=new Intl.NumberFormat(locale()), missing=t('Not published','Non publié');
 body.replaceChildren(...currentView.map(r=>{
   const line=item('tr'),label=item('th',r.names[n]);label.scope='row';
   const pct=item('td',r.percent==null?missing:f.format(r.percent)+t('%',' %')),count=item('td',r.count==null?missing:f.format(r.count));
   pct.className=count.className='num';line.append(label,pct,count);return line;
 }));
 const caption=scope.value==='federal'?t('Federal public service result','Résultat pour la fonction publique fédérale'):t('Published results by organization','Résultats publiés par organisme');
 const cap=root.querySelector('caption');cap.textContent=caption;
 status.textContent=currentView.length?t(f.format(currentView.length)+' results shown.',f.format(currentView.length)+' résultats affichés.'):t('No published organization matches that search.','Aucun organisme ne correspond à cette recherche.');
 at('measure').textContent=t('Answer shown: ','Réponse affichée : ')+cfg.measure[q.value][n];
 download.hidden=currentView.length===0;
}
const quote=x=>{
 let val=String(x??'');
 if(/^[=+@]|^-(?!\d+$)|^[\u0000-\u0020]/.test(val))val="'"+val;
 return '"'+val.replace(/"/g,'""')+'"';
};
function save(){
 if(!currentView.length)return;
 const title=['source','survey_period','scope','publisher_level1_code','organization_en','organization_fr','question_code','measure_en','measure_fr','publisher_answer_codes','published_percent','published_rounded_response_count','publication_status_en','publication_status_fr'];
 const rows=currentView.map(r=>['GC-0053','2022-23',scope.value,r.code,...r.names,q.value,...cfg.measure[q.value],q.value==='Q17'?'1,2':'4,5',r.percent,r.count,r.percent===null?'Not published':'Published',r.percent===null?'Non publié':'Publié']);
 const csv='\ufeff'+title.join(',')+'\r\n'+rows.map(r=>r.map(quote).join(',')).join('\r\n')+'\r\n';
 const href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 const a=item('a');a.href=href;a.download='GC-0053-'+q.value+'-'+scope.value+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);
}
async function load(){
 if(data||loading)return;loading=true;observer?.disconnect();loadButton.disabled=true;status.textContent=t('Loading comparisons…','Chargement des comparaisons…');
 try{
  const r=await fetch(url.href,{redirect:'error',credentials:'same-origin'});
  if(!r.ok)throw Error('Source response');
  const b=await r.arrayBuffer(),d=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
  if(d!==cfg.sha)throw Error('Source identity changed');
  const x=JSON.parse(new TextDecoder().decode(b)),codes=new Set();
  if(x.source!=='GC-0053'||x.surveyPeriod!=='2022-23'||x.rows.length!==66||x.rows.some(o=>codes.has(o.organizationCode)||[0,73,95].includes(o.organizationCode)||!codes.add(o.organizationCode)))throw Error('Published roster changed');
  for(const r of [x.federalReference,...x.rows])for(const q of answers){
   const n=r[q],names=r.organizationName??r.name;
   if(!Array.isArray(names)||names.length!==2||names.some(v=>typeof v!=='string'||!v.length)||
     n.publishedPercent!==null&&(!Number.isInteger(n.publishedPercent)||n.publishedPercent<0||n.publishedPercent>100)||
     n.publishedRoundedResponseCount!==null&&(!Number.isSafeInteger(n.publishedRoundedResponseCount)||n.publishedRoundedResponseCount<0))throw Error('Invalid published cell');
  }
  data=x;choices();setStateFromUrl();at('controls').hidden=false;at('default-note').hidden=true;
  loadButton.hidden=true;paint();
 }catch(_){status.textContent=t('Comparisons could not load. The federal figure and source are still available.','Impossible de charger les comparaisons. Le résultat fédéral et la source restent accessibles.');loadButton.textContent=t('Try again','Réessayer');loadButton.disabled=false;}
 finally{loading=false;}
}
loadButton.addEventListener('click',load);
for(const c of [q,scope])c.addEventListener('change',()=>{writeState();paint();});
search.addEventListener('input',()=>{writeState();paint();});
download.addEventListener('click',save);
addEventListener('popstate',()=>{if(data){setStateFromUrl();paint();}});
new MutationObserver(()=>{if(data){choices();paint();}else if(!loading)loadButton.textContent=t('Load comparisons','Charger les comparaisons');}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
if(location.hash==='#'+cfg.id||params.some(k=>new URLSearchParams(location.search).has(k)))load();
else if('IntersectionObserver' in window&&navigator.connection?.saveData!==true){
 observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))load();},{rootMargin:'150px'});observer.observe(root);
}
})();
