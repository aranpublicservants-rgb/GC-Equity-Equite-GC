'use strict';
const REP={Indigenous:'ind','Person with a disability':'pwd',Racialized:'rac',Woman:'woman',Black:'black'};
const STAFF={all:'all',Woman:'woman',Man:'man','Person with a disability':'pwd',Racialized:'rac',Indigenous:'ind',Black:'black'};
const n=v=>v==null||String(v).trim()===''||!Number.isFinite(Number(v))?null:Number(v);
function createDFOAdapter(facts,survey){
 const f=survey.source?.filters;
 if(f?.LEVEL1ID!==5||f?.SURVEYR!==2024||[2,3,4,5].some(i=>f['LEVEL'+i+'ID']!==0)||
 Object.keys(survey.groups).length!==165||Object.keys(survey.definitions).length!==27||facts.years.at(-1)!==2025||
 !facts.staffing.period.includes('2025')||Object.keys(facts.staffing.questions).length!==7)throw Error('Unexpected DFO source scope');
 const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 return {
 choices(lang){return [{key:'all',label:lang==='fr'?'Ensemble du MPO':'All DFO'},...Object.entries(survey.groups).map(([key,x])=>({key,label:x[lang]||key}))];},
 rows(key,lang='en'){
  if(key!=='all'&&!has(survey.groups,key))throw Error('Unpublished DFO group');
  const L=(en,fr)=>lang==='fr'?fr:en,out=[],rep=has(REP,key)?facts.representation.find(x=>x.id===REP[key]):null;
  if(rep)out.push({topic:'workforce',id:'REP-2025',year:'2025',label:L('Share of the employment equity workforce (includes Coast Guard)','Part de l’effectif visé par l’équité en emploi (Garde côtière comprise)'),value:n(rep.values.at(-1)),base:n(rep.counts.at(-1)),comparator:n(rep.wfa),comparisonKind:'workforce-availability',unit:'percent',source:rep.source[lang],baseKind:'published-employee-count'});
  for(const [id,definition] of Object.entries(survey.definitions)){
   const all=facts.overall[id], result=key==='all'?all:survey.groups[key].questions[id];
   out.push({topic:'experience',id,year:'2024',label:definition[lang],value:n(result?.value),base:n(result?.n),comparator:key==='all'?null:n(all?.value),comparisonBase:key==='all'?null:n(all?.n),comparisonKind:'same-question-DFO-overall',source:key==='all'?facts.overallSource[lang]:survey.source.url,unit:'percent',baseKind:'published-question-responses'});
  }
  if(has(STAFF,key))for(const [id,d] of Object.entries(facts.staffing.questions)){
   const v=facts.staffing.values[STAFF[key]]?.[id];
   if(v===undefined&&STAFF[key]!=='all')continue;
   out.push({topic:'staffing',id,year:'2025',label:d[lang],value:n(v),base:null,population:lang==='fr'?d.base_fr:d.base,comparator:key==='all'?null:n(facts.staffing.values.all?.[id]),comparisonKind:'same-question-DFO-eligible-respondents',source:facts.staffing.source[lang],unit:'percent',baseKind:'weighted-survey-result-no-headcount'});
  }
  return out;
 }};
}
if(typeof module==='object')module.exports={createDFOAdapter};

if(typeof document!=='undefined')(()=>{
 const script=document.currentScript, base=new URL('./',script.src), roots=[...document.querySelectorAll('[data-dfo-reader]')];
 if(!roots.length)return;

 const get=async path=>{const r=await fetch(new URL(path,base));if(!r.ok)throw Error('DFO data could not load');return r;};
 const el=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x;};
 let key='all',topic='key',adapter;
 const masters=[...document.querySelectorAll('[data-dfo-master]')];
 const sections=control=>{
  const head=control.closest('article > section'), all=[];
  for(let x=head?.nextElementSibling;x;x=x.nextElementSibling)if(x.matches('section'))all.push(x);
  return all;
 };
 function toggleMaster(control,open){
  const snapshot=control.closest("article > section")?.querySelector(".dfo-evidence-snapshot");
  if(snapshot)snapshot.hidden=!open;
  for(const section of sections(control))section.hidden=!open;
  control.setAttribute('aria-expanded',String(open));
  control.textContent=open?control.dataset.dfoHide:control.dataset.dfoShow;
 }
 function restoreFragment(move){
  let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}
  const target=document.getElementById(id),section=target?.closest('article > section');
  const snapshot=target?.closest('.dfo-evidence-snapshot');if(snapshot)snapshot.hidden=false;
  const control=masters.find(c=>sections(c).includes(section)||(snapshot&&c.closest("article > section")===section));
  if(!target||!control||control.hidden)return;
  toggleMaster(control,true);
  for(let x=target;x&&x!==section;x=x.parentElement)if(x.matches('details'))x.open=true;
  for(const x of target.closest('[hidden]')?[target.closest('[hidden]')]:[]){
   if(!section.contains(x))continue;
   const btn=[...section.querySelectorAll('button[aria-controls]')].find(b=>b.getAttribute('aria-controls')===x.id);
   if(btn&&btn.getAttribute('aria-expanded')==='false')btn.click();
  }
  if(move)requestAnimationFrame(()=>{
   if(!target.getClientRects().length||decodeURIComponent(location.hash.slice(1))!==id)return;
   target.scrollIntoView({block:'start'});
   if(target.matches('h2,h3,h4')&&!target.hasAttribute('tabindex')){
    target.setAttribute('tabindex','-1');
    target.addEventListener('blur',()=>target.removeAttribute('tabindex'),{once:true});
   }
   if(target.matches('h2,h3,h4,button,a,input,select,summary,[tabindex]'))target.focus({preventScroll:true});
  });
 }
 function setupDetails(){
  for(const c of masters){c.hidden=false;toggleMaster(c,false);c.addEventListener('click',()=>toggleMaster(c,c.getAttribute('aria-expanded')!=='true'));}
  addEventListener('hashchange',()=>restoreFragment(true));
  document.addEventListener('click',e=>{
   if(e.button!==0||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
   const a=e.target.closest?.('a[href]');if(!a||a.hasAttribute('download')||(a.target&&a.target!=='_self'))return;
   const u=new URL(a.href);
   if(u.origin===location.origin&&u.pathname===location.pathname&&u.search===location.search&&u.hash&&u.hash===location.hash)restoreFragment(true);
  },true);
  restoreFragment(true);
 }
 const primary=new Set(['REP-2025','Q12','Q42','Q58','Q65','Q84','Q86','STA_14A','STA_13']);
 const csv=x=>'"'+String(x??'').replace(/"/g,'""')+'"';
 function refresh(){
  for(const r of roots){
   const fr=r.dataset.dfoReader==='fr',l=fr?'fr':'en',L=(e,f)=>fr?f:e;
   const group=r.querySelector('[data-dfo-group]'),filter=r.querySelector('[data-dfo-topic]'),status=r.querySelector('[role=status]'),wrapper=r.querySelector('[data-dfo-result]'),button=r.querySelector('[data-dfo-download]');
   group.value=key;filter.value=topic;
   const all=adapter.rows(key,l),rows=all.filter(x=>topic==='all'||topic==='key'&&primary.has(x.id)||x.topic===topic);
   const number=new Intl.NumberFormat(l==='fr'?'fr-CA':'en-CA',{maximumFractionDigits:1}), val=(x,unit)=>x==null?L('Not published','Non publié'):number.format(x)+(unit==='percent'?L('%',' %'):'');
   const table=el('table');table.dataset.gceLocal='1';table.setAttribute('data-no-visual','');
   const caption=el('caption',group.selectedOptions[0].text+' · '+L('published results','résultats publiés'));
   table.append(caption);
   if(rows.length){
    const headings=[L('Measure, source and year','Indicateur, source et année'),L('Selected result','Résultat choisi'),L('Comparison','Comparaison')],head=table.createTHead().insertRow();
    for(const text of headings){const th=el('th',text);th.scope='col';head.append(th);}
    const body=table.createTBody();
    for(const row of rows){
     const tr=body.insertRow(),th=el('th',row.label), link=el('a',L('Source','Source')+' · '+row.year);
     th.scope='row';link.href=row.source;th.append(el('br'),link);tr.append(th);
     const result=tr.insertCell();result.append(val(row.value,row.unit));
     if(row.unit==='percent'&&row.value!=null&&row.value>=0&&row.value<=100){const bar=el('meter');bar.min=0;bar.max=100;bar.value=row.value;bar.setAttribute('aria-hidden','true');result.append(el('br'),bar);}
     if(row.base!=null)result.append(el('br'),el('small',(row.topic==='experience'?L('Published responses: ','Réponses publiées : '):L('Published employees: ','Effectif publié : '))+number.format(row.base)));
     if(row.population)result.append(el('br'),el('small',row.population+' · '+L('Weighted result','Résultat pondéré')));
     const cmp=tr.insertCell();
     const meaning=row.comparisonKind==='workforce-availability'?L('Workforce availability','Disponibilité de la main-d’œuvre'):L('All eligible DFO respondents','Ensemble des répondants admissibles de MPO');
     cmp.append(key==='all'?L('Not applicable','Sans objet'):val(row.comparator,row.unit));
     if(key!=='all'&&row.comparator!=null)cmp.append(el('br'),el('small',meaning));
    }
   }
   wrapper.replaceChildren(...(rows.length?[table]:[]));
   status.textContent=rows.length?'':L('No matching results are published for this group and topic.','Aucun résultat correspondant n’est publié pour ce groupe et ce sujet.');
   button.disabled=!rows.length;
   button.onclick=()=>{
    const headers=fr?['Groupe','Indicateur','Code','Année','Résultat','Unité','Base','Type de base','Population','Comparaison','Type de comparaison','Base de comparaison','Source']:['Group','Measure','Code','Year','Result','Unit','Base','Base type','Population','Comparison','Comparison type','Comparison base','Source'];
    const content=[headers,...rows.map(x=>[group.selectedOptions[0].text,x.label,x.id,x.year,x.value,x.unit,x.base,x.baseKind,x.population,x.comparator,x.comparisonKind,x.comparisonBase,x.source])].map(a=>a.map(csv).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'})),a=el('a');a.href=url;a.download='dfo-equity-results-'+l+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
   };
  }
 }
 Promise.all(['data/visuals.json','data/survey-summary.json'].map(path=>get(path).then(r=>r.json()))).then(([facts,survey])=>{
  adapter=createDFOAdapter(facts,survey);
  for(const r of roots){
   const l=r.dataset.dfoReader,select=r.querySelector('[data-dfo-group]'),filter=r.querySelector('[data-dfo-topic]');
   for(const x of adapter.choices(l)){const o=el('option',x.label);o.value=x.key;select.append(o);}
   select.disabled=false;filter.disabled=false;
   select.addEventListener('change',()=>{key=select.value;refresh();});
   filter.addEventListener('change',()=>{topic=filter.value;refresh();});
  }
  refresh();setupDetails();
 }).catch(()=>roots.forEach(r=>r.querySelector('[role=status]').textContent=r.dataset.dfoReader==='fr'?'L’explorateur n’a pas pu se charger. Les tableaux d’origine demeurent accessibles ci-dessous.':'The reader could not load. The original tables remain available below.'));
})();

/* Load the local group-state bridge on this page only; no source records are duplicated. */
(()=>{const current=document.currentScript;if(!current?.src||document.querySelector('script[data-gce-department-group-sync]'))return;const s=document.createElement('script');s.src=new URL('../assets/department-group-sync.js?v=20261224-dfo-nrcan',current.src).href;s.dataset.gceDepartmentGroupSync='true';document.head.append(s);})();
