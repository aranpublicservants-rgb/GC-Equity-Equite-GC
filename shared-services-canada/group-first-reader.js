'use strict';
const SSC='Shared Services Canada';
const Q='Q12,Q24,Q25,Q42,Q43,Q44e,Q45,Q47,Q49,Q51,Q52,Q53,Q58,Q63,Q65,Q70,Q72,Q73p,Q73q,Q77,Q78,Q81,Q84,Q85,Q86,Q87,Q88'.split(',');
const STA='STA_14A,STA_13,STA_01E,STA_01F,STA_01A,STA_09C,STA_04'.split(',');
const REP={Indigenous:'i','Person with a disability':'d',Racialized:'v',Black:'b'};
const STAFF={all:'all',Woman:'woman',Man:'man','Person with a disability':'pwd',Racialized:'rac',Indigenous:'ind',Black:'black'};
const n=v=>v==null||String(v).trim()===''||!Number.isFinite(Number(v))?null:Number(v);
const trip=(cell)=>[n(cell?.[0]),n(cell?.[1])];
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);

const SSC_AUDIT_LABELS={
 en:['Exhibit 2','Promotion rate (percentage) for persons with disabilities (average of 2023-24 and 2024-25)','Promotion rate (percentage) for persons without disabilities (average of 2023-24 and 2024-25)'],
 fr:['Pièce 2','Taux de promotion (pourcentage) des personnes en situation de handicap (moyenne pour 2023-2024 et 2024-2025)','Taux de promotion (pourcentage) des personnes non en situation de handicap (moyenne pour 2023-2024 et 2024-2025)']
};
function readSSCAudit(root,lang){
 if(!root||!Object.prototype.hasOwnProperty.call(SSC_AUDIT_LABELS,lang))return null;
 const [exhibit,...labels]=SSC_AUDIT_LABELS[lang];
 const rows=[...root.querySelectorAll('table tr')];
 const values=labels.map(label=>{
  const found=rows.filter(r=>r.cells.length===3&&r.cells[0].textContent.trim()===label&&r.cells[2].textContent.trim()===exhibit);
  if(found.length!==1)return null;
  const raw=found[0].cells[1].textContent.trim();
  if(!/^\d+(?:[.,]\d+)?\s*%$/.test(raw))return null;
  const value=Number(raw.slice(0,-1).trim().replace(',','.'));
  return value>=0&&value<=100?value:null;
 });
 const path='../data/accessibility-evidence/oag-accessibility-2026/oag-accessibility-2026-ssc-'+lang+'.csv';
 const links=[...root.querySelectorAll('a[download]')].filter(a=>a.getAttribute('href')===path);
 if(values.some(v=>v===null)||links.length!==1)return null;
 return {value:values[0],comparator:values[1],source:links[0].href};
}

function createSSCAdapter(profile, partition, model, auditByLocale={}){
 if(profile.id!=='shared-services-canada'||profile.combinedPopulation!==false||profile.psesOrganization!==SSC||partition.organization!==SSC||
    !profile.sourceNames?.psesDetailed?.includes(SSC)||!profile.sourceNames?.psesSummary?.includes(SSC)||
    profile.representationName!==SSC||!profile.sourceNames?.tbsRepresentation?.includes(SSC)||!profile.sourceNames?.snps2025?.includes(SSC)||
    profile.psesEntry.path!=='data/department-profiles/shared-services-canada-04f4378b.json.gz.b64'||
    Object.keys(partition.groups).length!==167||Object.keys(partition.overall).length!==27||
    Q.some(q=>!has(partition.overall,q)||!model.definitions[q]||
      JSON.stringify(partition.overall[q])!==JSON.stringify(profile.overall[q]))||
    STA.some(q=>!model.staffingQuestions[q])||
    !['overall','pses','staffing','tbs','women'].every(k=>/^https:\/\//.test(model.sources[k]||'')))throw Error('Unexpected SSC source identity, coverage or URLs');
 const groupKeys=Object.keys(partition.groups);
 function choices(lang){return [{key:'all',label:lang==='fr'?'Ensemble de Services partagés Canada':'All Shared Services Canada'},...groupKeys.map(key=>({key,label:lang==='fr'?partition.groups[key].fr||key:key}))];}
 function rows(key,lang='en'){
  if(key!=='all'&&!has(partition.groups,key))throw Error('Unpublished SSC group');
  const fr=lang==='fr', L=(e,f)=>fr?f:e, out=[], rec=key==='all'?partition.overall:partition.groups[key].questions;
  const rep=has(REP,key)?profile.representation[REP[key]]?.['2025']:null;
  const w=key==='Woman'?profile.women:null;
  if(key==='all'||rep||w)out.push({topic:'workforce',id:'REP-2025',year:'2025',label:key==='all'?L('Employees in the employment equity workforce','Employés dans l’effectif visé par l’équité en emploi'):L('Share of the employment equity workforce','Part de l’effectif visé par l’équité en emploi'),value:key==='all'?n(profile.women.Employees):n(w?.['Women (%)']??rep?.[2]),base:key==='all'?null:n(w?.['Published count']??rep?.[1]),comparator:key==='all'?null:n(w?.['Departmental workforce availability for women (%)']??rep?.[3]),comparisonKind:'workforce-availability',unit:key==='all'?'people':'percent',source:w?model.sources.women:model.sources.tbs,baseKind:'published-employee-count'});
  for(const q of Q){
   const [value,base]=trip(rec?.[q]), [all,wholeBase]=trip(partition.overall[q]);
   out.push({topic:'experience',id:q,year:'2024',label:model.definitions[q][lang],value,base,comparator:key==='all'?null:all,comparisonBase:key==='all'?null:wholeBase,comparisonKind:'same-question-SSC-overall',source:key==='all'?model.sources.overall:model.sources.pses,unit:'percent',baseKind:'rounded-question-responses'});
  }
  if(has(STAFF,key))for(const q of STA){
   const def=model.staffingQuestions[q], group=profile.staffing[STAFF[key]];
   out.push({topic:'staffing',id:q,year:'2025',label:def[lang],value:n(group?.[q]),base:null,population:fr?def.base_fr:def.base,comparator:key==='all'?null:n(profile.staffing.all?.[q]),comparisonKind:'same-question-SSC-eligible-respondents',source:model.sources.staffing,unit:'percent',baseKind:'weighted-survey-result-no-headcount'});
  }
  const audit=key==='Person with a disability'?auditByLocale[lang]:null;
  if(audit)out.push({topic:'staffing',id:'OAG-2026-E2-SSC',year:fr?'2023-2024 / 2024-2025':'2023-24 / 2024-25',label:L('Promotion rate (two-year audit average)','Taux de promotion (moyenne sur deux ans selon l’audit)'),value:audit.value,comparator:audit.comparator,comparisonKind:'same-audit-ssc-employees-without-disabilities',unit:'percent',source:audit.source});
  return out;
 }
 return {rows,choices};
}
if(typeof module==='object')module.exports={createSSCAdapter};


if(typeof document!=='undefined')(()=>{
 const script=document.currentScript, base=new URL('../',script.src), roots=[...document.querySelectorAll('[data-ssc-reader]')];
 if(!roots.length)return;
 const profile=JSON.parse(document.getElementById('dp-data').textContent);
 const get=async path=>{const r=await fetch(new URL(path,base));if(!r.ok)throw Error('SSC data could not load');return r;};
 const el=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x;};
 let key='all',topic='key',adapter;
 const masters=[...document.querySelectorAll('[data-ssc-master]')];
 const sections=control=>{
  const head=control.closest('article > section'), all=[];
  for(let x=head?.nextElementSibling;x;x=x.nextElementSibling)if(x.matches('section'))all.push(x);
  return all;
 };
 function toggleMaster(control,open){
  for(const section of sections(control))section.hidden=!open;
  control.setAttribute('aria-expanded',String(open));
  control.textContent=open?control.dataset.sscHide:control.dataset.sscShow;
 }
 function restoreFragment(move){
  let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}
  const target=document.getElementById(id),section=target?.closest('article > section');
  const control=masters.find(c=>sections(c).includes(section));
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
   const fr=r.dataset.sscReader==='fr',l=fr?'fr':'en',L=(e,f)=>fr?f:e;
   const group=r.querySelector('[data-ssc-group]'),filter=r.querySelector('[data-ssc-topic]'),status=r.querySelector('[role=status]'),wrapper=r.querySelector('[data-ssc-result]'),button=r.querySelector('[data-ssc-download]');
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
     if(row.base!=null)result.append(el('br'),el('small',(row.baseKind==='rounded-question-responses'?L('Rounded responses: ','Réponses arrondies : '):L('Published employees: ','Effectif publié : '))+number.format(row.base)));
     if(row.population)result.append(el('br'),el('small',row.population+' · '+L('Weighted result','Résultat pondéré')));
     const cmp=tr.insertCell();
     const meaning=row.comparisonKind==='workforce-availability'?L('Workforce availability','Disponibilité de la main-d’œuvre'):row.comparisonKind==='same-audit-ssc-employees-without-disabilities'?L('SSC employees without disabilities','Personnel de SPC sans handicap'):L('All eligible Shared Services Canada respondents','Ensemble des répondants admissibles de Services partagés Canada');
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
    const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'})),a=el('a');a.href=url;a.download='ssc-equity-results-'+l+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
   };
  }
 }
 Promise.all([get('assets/department-page-model.json').then(r=>r.json()),get(profile.psesEntry.path).then(r=>r.text()).then(async s=>{
  const a=Uint8Array.from(atob(s.trim()),c=>c.charCodeAt(0));return new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
 })]).then(([model,partition])=>{
  const audits=Object.fromEntries(['en','fr'].map(l=>[l,readSSCAudit(document.getElementById('access-evidence-oag-'+l),l)]));
  adapter=createSSCAdapter(profile,partition,model,audits);
  for(const r of roots){
   const l=r.dataset.sscReader,select=r.querySelector('[data-ssc-group]'),filter=r.querySelector('[data-ssc-topic]');
   for(const x of adapter.choices(l)){const o=el('option',x.label);o.value=x.key;select.append(o);}
   select.disabled=false;filter.disabled=false;
   select.addEventListener('change',()=>{key=select.value;refresh();});
   filter.addEventListener('change',()=>{topic=filter.value;refresh();});
  }
  refresh();setupDetails();
 }).catch(()=>roots.forEach(r=>r.querySelector('[role=status]').textContent=r.dataset.sscReader==='fr'?'L’explorateur n’a pas pu se charger. Les tableaux d’origine demeurent accessibles ci-dessous.':'The reader could not load. The original tables remain available below.'));
})();
