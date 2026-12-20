'use strict';
const ESDC='Employment and Social Development Canada';
const Q='Q12,Q24,Q25,Q42,Q43,Q44e,Q45,Q47,Q49,Q51,Q52,Q53,Q58,Q63,Q65,Q70,Q72,Q73p,Q73q,Q77,Q78,Q81,Q84,Q85,Q86,Q87,Q88'.split(',');
const STA='STA_14A,STA_13,STA_01E,STA_01F,STA_01A,STA_09C,STA_04'.split(',');
const REP={Indigenous:'i','Person with a disability':'d',Racialized:'v',Black:'b'};
const STAFF={all:'all',Woman:'woman',Man:'man','Person with a disability':'pwd',Racialized:'rac',Indigenous:'ind',Black:'black'};
const n=v=>v==null||String(v).trim()===''||!Number.isFinite(Number(v))?null:Number(v);
const trip=(cell)=>[n(cell?.[0]),n(cell?.[1])];
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const ESDC_AUDIT={
 en:['Exhibit 3','Number of requests active at some point during the audit period','Number of requests closed','Percentage of closed requests'],
 fr:['Pièce 3','Nombre de demandes actives à un moment donné pendant la période d’audit','Nombre de demandes fermées','Pourcentage de demandes fermées']
};
function readEsdcClosure(root,lang){
 if(!root||!Object.hasOwn(ESDC_AUDIT,lang))return null;
 const [exhibit,...labels]=ESDC_AUDIT[lang];
 const rows=[...root.querySelectorAll('table tr')];
 const values=labels.map(label=>{
  const matches=rows.filter(r=>r.cells.length===3&&r.cells[0].textContent.trim()===label&&r.cells[2].textContent.trim()===exhibit);
  return matches.length===1?matches[0].cells[1].textContent.trim():'';
 });
 const [rawActive,rawClosed,rawShare]=values;
 const group=lang==='fr'?/^(?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)$/ : /^(?:\d{1,3}(?:,\d{3})+|\d+)$/;
 if(!group.test(rawActive)||!group.test(rawClosed)||!/^\d{1,3}\s*%$/.test(rawShare))return null;
 const [active,closed]=[rawActive,rawClosed].map(s=>Number(s.replace(/[, \u00a0\u202f]/g,'')));
 const share=Number(rawShare.slice(0,-1).trim());
 if(!Number.isSafeInteger(active)||!Number.isSafeInteger(closed)||active<=0||closed>active||Math.round(closed/active*100)!==share)return null;
 const path='../data/accessibility-evidence/oag-accessibility-2026/oag-accessibility-2026-esdc-'+lang+'.csv';
 const links=[...root.querySelectorAll('a[download]')].filter(a=>a.getAttribute('href')===path);
 if(links.length!==1)return null;
 return {active,closed,share,source:links[0].href};
}


function createESDCAdapter(profile, partition, model, auditByLocale={}){
 if(profile.id!=='esdc'||profile.combinedPopulation!==false||profile.psesOrganization!==ESDC||partition.organization!==ESDC||
    !profile.sourceNames?.psesDetailed?.includes(ESDC)||!profile.sourceNames?.psesSummary?.includes(ESDC)||
    profile.representationName!==ESDC||!profile.sourceNames?.tbsRepresentation?.includes(ESDC)||!profile.sourceNames?.snps2025?.includes(ESDC)||
    profile.psesEntry.path!=='data/department-profiles/employment-and-social-development-canada-45ea94bc.json.gz.b64'||
    Object.keys(partition.groups).length!==168||Object.keys(partition.overall).length!==27||
    Q.some(q=>!has(partition.overall,q)||!model.definitions[q]||
      JSON.stringify(partition.overall[q])!==JSON.stringify(profile.overall[q]))||
    STA.some(q=>!model.staffingQuestions[q])||
    !['overall','pses','staffing','tbs','women'].every(k=>/^https:\/\//.test(model.sources[k]||'')))throw Error('Unexpected ESDC source identity, coverage or URLs');
 const groupKeys=Object.keys(partition.groups);
 function choices(lang){return [{key:'all',label:lang==='fr'?'Tout le ESDC':'All ESDC'},...groupKeys.map(key=>({key,label:lang==='fr'?partition.groups[key].fr||key:key}))];}
 function rows(key,lang='en'){
  if(key!=='all'&&!has(partition.groups,key))throw Error('Unpublished ESDC group');
  const fr=lang==='fr', L=(e,f)=>fr?f:e, out=[], rec=key==='all'?partition.overall:partition.groups[key].questions;
  const rep=has(REP,key)?profile.representation[REP[key]]?.['2025']:null;
  const w=key==='Woman'?profile.women:null;
  if(key==='all'||rep||w)out.push({topic:'workforce',id:'REP-2025',year:'2025',label:key==='all'?L('Employees in the employment equity workforce','Employés dans l’effectif visé par l’équité en emploi'):L('Share of the employment equity workforce','Part de l’effectif visé par l’équité en emploi'),value:key==='all'?n(profile.women.Employees):n(w?.['Women (%)']??rep?.[2]),base:key==='all'?null:n(w?.['Published count']??rep?.[1]),comparator:key==='all'?null:n(w?.['Departmental workforce availability for women (%)']??rep?.[3]),comparisonKind:'workforce-availability',unit:key==='all'?'people':'percent',source:w?model.sources.women:model.sources.tbs,baseKind:'published-employee-count'});
  for(const q of Q){
   const [value,base]=trip(rec?.[q]), [all,wholeBase]=trip(partition.overall[q]);
   out.push({topic:'experience',id:q,year:'2024',label:model.definitions[q][lang],value,base,comparator:key==='all'?null:all,comparisonBase:key==='all'?null:wholeBase,comparisonKind:'same-question-ESDC-overall',source:key==='all'?model.sources.overall:model.sources.pses,unit:'percent',baseKind:'rounded-question-responses'});
  }
  if(has(STAFF,key))for(const q of STA){
   const def=model.staffingQuestions[q], group=profile.staffing[STAFF[key]];
   out.push({topic:'staffing',id:q,year:'2025',label:def[lang],value:n(group?.[q]),base:null,population:fr?def.base_fr:def.base,comparator:key==='all'?null:n(profile.staffing.all?.[q]),comparisonKind:'same-question-ESDC-eligible-respondents',source:model.sources.staffing,unit:'percent',baseKind:'weighted-survey-result-no-headcount'});
  }
  const audit=key==='all'?auditByLocale[lang]:null;
  if(audit)out.push({topic:'accommodation',id:'OAG-2026-E3-ESDC',year:L('2026 audit','audit de 2026'),label:L('Accommodation requests closed during the audit','Demandes de mesures d’adaptation fermées pendant l’audit'),value:audit.share,unit:'percent',base:audit.active,baseKind:'active-accommodation-requests-during-audit',closed:audit.closed,source:audit.source});
  return out;
 }
 return {rows,choices};
}
if(typeof module==='object')module.exports={createESDCAdapter};


if(typeof document!=='undefined')(()=>{
 const script=document.currentScript, base=new URL('../',script.src), roots=[...document.querySelectorAll('[data-esdc-reader]')];
 if(!roots.length)return;
 const profile=JSON.parse(document.getElementById('dp-data').textContent);
 const get=async path=>{const r=await fetch(new URL(path,base));if(!r.ok)throw Error('ESDC data could not load');return r;};
 const el=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x;};
 let key='all',topic='key',adapter;
 const masters=[...document.querySelectorAll('[data-esdc-master]')];
 const sections=control=>{
  const head=control.closest('article > section'), all=[];
  for(let x=head?.nextElementSibling;x;x=x.nextElementSibling)if(x.matches('section'))all.push(x);
  return all;
 };
 function toggleMaster(control,open){
  for(const section of sections(control))section.hidden=!open;
  control.setAttribute('aria-expanded',String(open));
  control.textContent=open?control.dataset.esdcHide:control.dataset.esdcShow;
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
   const fr=r.dataset.esdcReader==='fr',l=fr?'fr':'en',L=(e,f)=>fr?f:e;
   const group=r.querySelector('[data-esdc-group]'),filter=r.querySelector('[data-esdc-topic]'),status=r.querySelector('[role=status]'),wrapper=r.querySelector('[data-esdc-result]'),button=r.querySelector('[data-esdc-download]');
   group.value=key;filter.value=topic;
   filter.querySelector('option[value="accommodation"]').disabled=key!=='all';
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
     if(row.baseKind==='active-accommodation-requests-during-audit')result.append(el('br'),el('small',number.format(row.closed)+' / '+number.format(row.base)+' '+L('tracked requests closed. Requests handled only by supervisors may not have been tracked. Closure does not necessarily mean an accommodation was granted.','demandes suivies ont été fermées. Les demandes traitées uniquement par la supervision peuvent ne pas avoir été consignées. La fermeture ne signifie pas nécessairement qu’une mesure a été accordée.')));
     else if(row.base!=null)result.append(el('br'),el('small',(row.baseKind==='rounded-question-responses'?L('Rounded responses: ','Réponses arrondies : '):L('Published employees: ','Effectif publié : '))+number.format(row.base)));
     if(row.population)result.append(el('br'),el('small',row.population+' · '+L('Weighted result','Résultat pondéré')));
     const cmp=tr.insertCell();
     const meaning=row.comparisonKind==='workforce-availability'?L('Workforce availability','Disponibilité de la main-d’œuvre'):L('All eligible ESDC respondents','Ensemble des répondants admissibles de l’EDSC');
     cmp.append(key==='all'?L('Not applicable','Sans objet'):val(row.comparator,row.unit));
     if(key!=='all'&&row.comparator!=null)cmp.append(el('br'),el('small',meaning));
    }
   }
   wrapper.replaceChildren(...(rows.length?[table]:[]));
   status.textContent=rows.length?'':L('No matching results are published for this group and topic.','Aucun résultat correspondant n’est publié pour ce groupe et ce sujet.');
   button.disabled=!rows.length;
   button.onclick=()=>{
    const headers=fr?['Groupe','Indicateur','Code','Année','Résultat','Unité','Base','Type de base','Population','Comparaison','Type de comparaison','Base de comparaison','Source']:['Group','Measure','Code','Year','Result','Unit','Base','Base type','Population','Comparison','Comparison type','Comparison base','Source'];
    const content=[headers,...rows.map(x=>[group.selectedOptions[0].text,x.label,x.id,x.year,x.value,x.unit,x.base,x.baseKind,x.closed==null?x.population:(String(x.closed)+L(' tracked requests closed',' demandes suivies fermées')),x.comparator,x.comparisonKind,x.comparisonBase,x.source])].map(a=>a.map(csv).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'})),a=el('a');a.href=url;a.download='esdc-equity-results-'+l+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
   };
  }
 }
 Promise.all([get('assets/department-page-model.json').then(r=>r.json()),get(profile.psesEntry.path).then(r=>r.text()).then(async s=>{
  const a=Uint8Array.from(atob(s.trim()),c=>c.charCodeAt(0));return new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
 })]).then(([model,partition])=>{
  const auditByLocale=Object.fromEntries(['en','fr'].map(l=>[l,readEsdcClosure(document.getElementById('access-evidence-oag-esdc-'+l),l)]));
  adapter=createESDCAdapter(profile,partition,model,auditByLocale);
  for(const r of roots){
   const l=r.dataset.esdcReader,select=r.querySelector('[data-esdc-group]'),filter=r.querySelector('[data-esdc-topic]');
   for(const x of adapter.choices(l)){const o=el('option',x.label);o.value=x.key;select.append(o);}
   select.disabled=false;filter.disabled=false;
   select.addEventListener('change',()=>{key=select.value;if(key!=='all'&&topic==='accommodation')topic='all';refresh();});
   filter.addEventListener('change',()=>{topic=filter.value;refresh();});
  }
  refresh();setupDetails();
 }).catch(()=>roots.forEach(r=>r.querySelector('[role=status]').textContent=r.dataset.esdcReader==='fr'?'L’explorateur n’a pas pu se charger. Les tableaux d’origine demeurent accessibles ci-dessous.':'The reader could not load. The original tables remain available below.'));
})();
