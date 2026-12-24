(() => {
'use strict';
const doc=typeof document==='undefined'?null:document;
const id='natural-resources-canada', all='all';
const TOPICS={experience:'Q12,Q24,Q25,Q42,Q43,Q45,Q47,Q49,Q51,Q52,Q53,Q77,Q78,Q81',harm:'Q58,Q65,Q63,Q70,Q72',accommodation:'Q84,Q85,Q86,Q87,Q88,Q44e,Q73p,Q73q'};
const available=(d,t,topic,year)=>TOPICS[topic].split(',').filter(q=>Object.hasOwn(d.overall,q)&&(year==='2024'||t.rows.some(x=>x.q===q&&x.values[year]&&!(q==='Q42'&&year==='2011'))));
function evidence(d,m,key,l) {
  const fr=l==='fr', L=(a,b)=>fr?b:a;
  const repKeys={'Indigenous':'i','Person with a disability':'d','Racialized':'v','Black':'b'};
  const staffingKeys={all:'all',Woman:'woman',Man:'man','Person with a disability':'pwd',Indigenous:'ind',Racialized:'rac',Black:'black'};
  const pct=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100?String(v):typeof v==='string'&&/^\d+(?:\.\d+)?$/.test(v)&&Number(v)<=100?v:'';
  const number=v=>typeof v==='number'&&Number.isInteger(v)&&v>=0?String(v):'';
  const women=key==='Woman'?d.women:null, rep=d.representation?.[repKeys[key]]?.['2025'];
  const repSources={"Woman":"https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/employment-equity-public-service-representation-women-department-agency-departmental-workforce-availability-estimates.html","Indigenous":"https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/employment-equity-public-service-representation-indigenous-peoples-department-agency-departmental-workforce-availability-estimates.html","Person with a disability":"https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/employment-equity-public-service-representation-persons-disabilities-department-agency-departmental-workforce-availability-estimates.html","Racialized":"https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/employment-equity-public-service-representation-members-visible-minority-group-department-agency-departmental-workforce-availability-estimates.html","Black":"https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/distribution-public-service-canada-employees-designated-sub-group-department-members-visible-minorities.html"};
  const repSource=repSources[key]||m.sources.tbs, staffKey=staffingKeys[key], current=d.staffing?.[staffKey];
  const asPct=v=>{const n=pct(v);return n?n.replace('.',fr?',':'.')+(fr?' %':'%'):'';};
  const localizedSources={tbs:'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion.html',staffing:'https://ouvert.canada.ca/data/fr/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22'};
  return [
   {measure:L('Share of NRCan workforce','Part de l’effectif de RNCan'),period:'2025-03-31',value:key==='all'?number(d.representation?.i?.['2025']?.[0]):asPct(women?women['Women (%)']:rep?.[2]),base:number(women?women['Published count']:rep?.[1]),comparison:key==='all'?'':asPct(women?women['Departmental workforce availability for women (%)']:rep?.[3]),comparisonType:L('Published workforce availability','Disponibilité publiée de la main-d’œuvre'),code:'',source:repSource,note:key==='all'?L('Count of employees in the employment equity population; no benchmark applies.','Effectif visé par l’équité en matière d’emploi; aucun repère ne s’applique.'):L('Published workforce share and group headcount. No published benchmark is shown where unavailable.','Part et effectif publiés du groupe; aucun repère n’est affiché lorsqu’il est indisponible.')},
   {measure:L('Reported bias or barriers in staffing','Préjugés ou obstacles signalés en dotation'),period:'2025',value:asPct(current?.STA_14A),base:'',comparison:asPct(d.staffing?.all?.STA_14A),comparisonType:L('All eligible NRCan respondents','Ensemble des répondants admissibles de RNCan'),code:'STA_14A',source:m.sources.staffing,note:L('Weighted survey result among participants in advertised staffing, not a hiring rate or complaint count.','Résultat pondéré du sondage auprès des participants à la dotation annoncée, et non taux d’embauche ou nombre de plaintes.')}
  ];
 }
function read(d,m,t,g,p,q,year,key,lang){
 const fr=lang==='fr', question=m.definitions[q], group=key===all?null:p.groups[key];
 if(!question||!Object.hasOwn(d.overall,q)||(key!==all&&!group))return null;
 const history=g.groups.find(x=>x.group===key);
 const same=t.rows.find(x=>x.q===q);
 const row=year==='2024'?(key===all?d.overall[q]:group.questions[q]):
  q==='Q42'&&year==='2011'?null:
  key===all?same?.values[year]:same&&history?.published?.[year]?history.rows.find(x=>x.q===q)?.values[year]:null;
 const source=year==='2024'?(key===all?m.sources.overall:m.sources.pses):(key===all?t:g).sources[year]?.url;
 const pct=String(row?.[0]??''), base=String(row?.[1]??'');
 const num=/^\d+(?:[.,]\d+)?$/;
 const validPct=num.test(pct)&&Number(pct.replace(',','.'))<=100;
 const historicalLabel=year==='2024'?null:history?.published?.[year]?.[fr?1:0];
 return {question:question[lang], label:key===all?(fr?'Tous les répondants':'All respondents'):(historicalLabel||(fr?(group.fr||history?.fr||key):key)),
 code:row?.[2]||(year==='2024'?q:''), pct:validPct?pct.replace(',','.'):'', base:validPct&&/^\d+$/.test(base)?base:'', source };
}
if(typeof module==='object')module.exports={read,available,evidence,TOPICS};
if(!doc)return;
const script=doc.currentScript;
const base=new URL('../',script.src), json=async path=>{const r=await fetch(new URL(path,base));if(!r.ok)throw Error('data');return r.json();};
let d;try{d=JSON.parse(doc.getElementById('dp-data')?.textContent||'null');}catch{return;}
if(d?.id!==id||!d.psesEntry?.path)return;
const decode=async()=>{const r=await fetch(new URL(d.psesEntry.path,base));if(!r.ok)throw Error('profile');const bytes=Uint8Array.from(atob((await r.text()).trim()),x=>x.charCodeAt(0));return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();};
const make=(tag,text)=>{const e=doc.createElement(tag);if(text!=null)e.textContent=text;return e;};
const csv=rows=>'\ufeff'+rows.map(row=>row.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(',')).join('\r\n')+'\r\n';
Promise.all([json('assets/department-page-model.json'),json('assets/department-survey-trends/'+id+'.json'),json('assets/department-group-trends/'+id+'.json'),decode()]).then(([m,t,g,p])=>{
 if(p.organization!==d.psesOrganization||t.organization!==id||g.organization!==id||!m.definitions.Q12||!d.overall.Q12)throw Error('identity');
 const state={topic:'experience',year:'2024',q:'Q12',a:all,b:''}, refresh=[];
 const prepared=[];
 for(const l of ['en','fr']){
  const fr=l==='fr', L=(a,b)=>fr?b:a;
  const page=doc.getElementById('lang-'+l), mount=page.querySelector('[data-nrcan-survey-reader]');
  if(!mount)throw Error('mount');
  const block=make('section'), h=make('h3',L('Explore results for a group','Explorer les résultats d’un groupe'));h.tabIndex=-1;h.id='nrcan-survey-'+l;
  block.append(h,make('p',L('Choose one or two groups. See their most recent published workforce and staffing results, then select a year and question for the employee survey. The sources count different populations.','Choisissez un ou deux groupes. Consultez les résultats publiés les plus récents sur l’effectif et la dotation, puis choisissez une année et une question du sondage auprès du personnel. Chaque source couvre une population différente.')));
  function control(key,label){const wrap=make('label',label+' '), s=make('select');wrap.append(s);block.append(wrap);s.addEventListener('change',()=>{state[key]=s.value;refresh.forEach(fn=>fn());});return s;}
  const a=control('a',L('First group','Premier groupe')), b=control('b',L('Compare with','Comparer avec'));
  a.setAttribute('data-gce-group-primary',''); a.setAttribute('data-gce-source-groups',JSON.stringify([all,...Object.keys(p.groups)])); // exact page group only; the comparison group remains independent
  const topic=control('topic',L('Employee survey topic','Thème du sondage auprès du personnel'));
  const year=control('year',L('Employee survey year','Année du sondage auprès du personnel')), question=control('q',L('Employee survey question','Question du sondage auprès du personnel'));
  const definition=make('p');definition.hidden=true;block.append(definition);
  const result=make('div'), status=make('p'), download=make('button',L('Download displayed results (CSV)','Télécharger les résultats affichés (CSV)'));status.setAttribute('role','status');download.type='button';block.append(status,result,download);
  const heads=[L('Measure','Indicateur'),L('Group','Groupe'),L('Period','Période'),L('Published result','Résultat publié'),L('Comparison','Comparaison'),L('Count or rounded responses','Effectif ou réponses arrondies'),L('Population and source','Population et source')], missing=L('Not published or not comparable','Non publié ou non comparable');
  let file=[];
  download.addEventListener('click',()=>{const link=make('a'),url=URL.createObjectURL(new Blob([csv(file)],{type:'text/csv;charset=utf-8'}));link.href=url;link.download='nrcan-group-evidence-'+state.year+'-'+l+'.csv';doc.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);});
  function options(s,items,key){s.replaceChildren(...items.map(([v,label])=>{const item=make('option',label);item.value=v;return item;}));s.value=state[key];}
  const update=()=>{
   const years=t.cycles.filter(c=>available(d,t,state.topic,c).length).slice().reverse();
   if(!years.includes(state.year))state.year=years[0];
   const qs=available(d,t,state.topic,state.year).map(q=>[q,m.definitions[q]]);
   options(topic,[['experience',L('Employee experience','Expérience des employés')],['harm',L('Harassment and discrimination','Harcèlement et discrimination')],['accommodation',L('Workplace accommodation','Mesures d’adaptation en milieu de travail')]],'topic');
   if(!qs.some(([q])=>q===state.q))state.q=qs[0][0];
   const readRow=k=>read(d,m,t,g,p,state.q,state.year,k,l);
   const choices=[[all,readRow(all).label],...Object.keys(p.groups).filter(k=>state.year==='2024'||g.groups.some(x=>x.group===k&&x.published?.[state.year])).map(k=>[k,readRow(k).label])];
   if(!choices.some(x=>x[0]===state.a))state.a=all;
   if(state.a===state.b||!choices.some(x=>x[0]===state.b))state.b='';
   options(year,years.map(y=>[y,fr&&y==='2022-23'?'2022-2023':y]),'year');options(question,qs.map(([q,x])=>[q,x[l]]),'q');
   options(a,choices,'a');options(b,[['',L('No comparison','Aucune comparaison')],...choices.filter(x=>x[0]!==state.a)],'b');
   const keys=[state.a,...(state.b?[state.b]:[])];
   const rows=keys.flatMap(key=>{
    const r=readRow(key), workforceLabel=fr?(p.groups[key]?.fr||r.label):key;
    const contextual=evidence(d,m,key,l).map(x=>({...x,label:key===all?L('All NRCan','Ensemble de RNCan'):workforceLabel}));
    return [...contextual,{measure:r.question,label:r.label,period:state.year,
      value:r.pct?r.pct.replace('.',fr?',':'.')+(fr?' %':'%'):'',base:r.base,comparison:'',comparisonType:'',
      code:r.code,source:r.source,note:L('Employee survey responses to this question only.','Réponses à cette question du sondage auprès du personnel seulement.')}];
   });
   definition.hidden=state.year==='2024';definition.textContent=L('Historical results use the 2024 wording as a topic label. Check the original question code and source for that year.','Pour les résultats historiques, le libellé de 2024 sert à identifier le sujet. Consultez le code et la source de la question de l’année choisie.');
   const cap=L('Published results for selected groups','Résultats publiés pour les groupes choisis'), wrapper=make('div'), table=make('table'), thead=make('thead'), tr=make('tr'), tbody=make('tbody');
   wrapper.className='table-scroll';wrapper.tabIndex=0;wrapper.setAttribute('role','region');wrapper.setAttribute('aria-label',cap);wrapper.dataset.exportReady='true';wrapper.dataset.noVisual='';
   table.dataset.gceLocal='1'; // Native filtered CSV is already provided by this reader.
   table.append(make('caption',cap),thead,tbody);thead.append(tr);
   for(const label of heads){const th=make('th',label);th.scope='col';tr.append(th);}
   file=[[...heads.slice(0,6),L('Original question code','Code original de la question'),L('Comparison population','Population de comparaison'),L('Population note','Note sur la population'),L('Source','Source')]];
   for(const r of rows){const row=make('tr'), th=make('th',r.measure);th.scope='row';row.append(th);
    const comparison=r.comparison?r.comparison+(r.comparisonType?' · '+r.comparisonType:''):(r.comparisonType?missing:'');
    [r.label,r.period,r.value||missing,comparison,r.base||''].forEach(x=>row.append(make('td',x)));
    const provenance=make('td'), note=make('p',r.note);provenance.append(note);
    if(r.code)provenance.append(make('p',L('Original question code: ','Code original de la question : ')+r.code));
    if(r.source){const anchor=make('a',L('Official source','Source officielle'));anchor.href=r.source;provenance.append(anchor);}
    row.append(provenance);tbody.append(row);
    file.push([r.measure,r.label,r.period,r.value||missing,r.comparison||'',r.base||'',r.code||'',r.comparisonType||'',r.note,r.source||'']);
   }
   wrapper.append(table);
   const source=make('p',L('Workforce and staffing retain their own reporting periods when the employee survey year changes. Blank counts were not supplied or do not apply.','L’effectif et la dotation conservent leurs propres périodes lorsque l’année du sondage change. Les effectifs laissés en blanc ne sont pas fournis ou ne s’appliquent pas.'));
   result.replaceChildren(wrapper,source);status.textContent=L('Results shown: ','Résultats affichés : ')+rows.length;
  };
  refresh.push(update);prepared.push({block,mount,page,l});
 }
 refresh.forEach(fn=>fn());
 for(const {block,mount,page,l} of prepared){
  mount.append(block);
  for(const link of page.querySelectorAll('[data-nrcan-survey-topic]')){
   link.addEventListener('click',e=>{
    const value=link.getAttribute('data-nrcan-survey-topic');
    if(!Object.hasOwn(TOPICS,value)||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    state.topic=value;refresh.forEach(fn=>fn());
    requestAnimationFrame(()=>block.querySelector('h3').focus());
   });
  }
  const legacy='.dp-survey,.dp-trend,.dp-group-trends';
  const refs=l==='fr'?['experience-fr','harcelement','mesures-adaptation']:['experience','harassment','accommodation'];
  const scopes=refs.map(id=>page.querySelector('section[aria-labelledby="'+id+'"]')).filter(Boolean);
  function archive(node){
   if(node.closest('details,[data-nrcan-survey-reader]')||!scopes.some(s=>s.contains(node)))return;
   const detail=make('details'), summary=make('summary',l==='fr'?'Tableaux et sources de référence':'Reference tables and sources');
   detail.setAttribute('data-nrcan-survey-reference','');
   node.before(detail);detail.append(summary,node);
  }
  for(const scope of scopes)scope.querySelectorAll(legacy).forEach(archive);
  if(typeof MutationObserver==='function')new MutationObserver(records=>{
   for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1&&!node.closest('details,[data-nrcan-survey-reader]')){
    if(node.matches(legacy))archive(node);
    node.querySelectorAll(legacy).forEach(archive);
   }
  }).observe(page,{childList:true,subtree:true});
 }
}).catch(()=>{ /* The page retains its original survey tables when data are unavailable. */ });
})();

/* Load the local group-state bridge on this page only; no source records are duplicated. */
(()=>{if(!document.querySelector('[data-nrcan-survey-reader]'))return;const current=document.currentScript;if(!current?.src||document.querySelector('script[data-gce-department-group-sync]'))return;const s=document.createElement('script');s.src=new URL('./department-group-sync.js?v=20261224-dfo-nrcan',current.src).href;s.dataset.gceDepartmentGroupSync='true';document.head.append(s);})();
