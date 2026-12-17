/* Public Service Commission GC-0199: reported national activity counts, not derived. */
(function () {
'use strict';
const path='data/open-canada-2026-11/psc-hiring-staffing-ar1-legacy/psc-ar1p-staffing-activities-by-type-and-occupational-group-to-2018.csv';
const fields=['fiscal_year','occ_group_e','occ_group_f','description_e','description_f','n'];
const years=['2017_2018','2016_2017','2015_2016'];
const kinds=[
 ['Hiring activity to the Public Service','Nominations externes','External appointments','Nominations externes'],
 ['Promotions','Promotions','Promotions','Promotions'],
 ['Acting appointments','Nominations intérimaires','Acting appointments','Nominations intérimaires'],
 ['Lateral transfers (same classification),lateral transfers (different classification) or downward tranfers','Mutations latérales (même classification), mutations latérales (différente classification) ou mutations régressives','Lateral and downward moves','Mutations latérales et régressives']
];
const held=['2015_2016','EX - Executive','EX - Direction','Promotions','Promotions'];
function records(text) {
 if(typeof text!=='string'||text.length>135000)throw Error('Invalid file length');
 const out=[];let row=[],value='',mode=0;
 text=text.replace(/^\uFEFF/,'');
 const field=()=>{row.push(value);value='';mode=0;};
 const line=()=>{field();out.push(row);row=[];};
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(mode===1){if(c==='"'&&text[i+1]==='"'){value+='"';i++;}else if(c==='"')mode=2;else value+=c;continue;}
  if(c===','){field();continue;}
  if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;line();continue;}
  if(mode===2||c==='"'&&value)throw Error('Invalid quoting');
  if(c==='"')mode=1;else value+=c;
 }
 if(mode===1)throw Error('Invalid quoting');
 if(row.length||value||mode===2)line();
 return out;
}
function parse(text){
 const r=records(text);
 if(JSON.stringify(r.shift())!==JSON.stringify(fields)||r.length!==795)throw Error('Unexpected schema or file length');
 const rows=new Map(), en=new Map(), fr=new Map(), conflicts=[];
 for(const a of r){
  if(a.length!==fields.length||a.some(v=>!v.trim()))throw Error('Incomplete row');
  const [year,occEn,occFr,rawEn,rawFr,n]=a;
  const kind=kinds.findIndex(k=>k[0]===rawEn&&k[1]===rawFr);
  if(!years.includes(year)||kind<0||!/^\d+$/.test(n)||!Number.isSafeInteger(Number(n)))throw Error('Unexpected category or count');
  if(en.has(occEn)&&en.get(occEn)!==occFr||fr.has(occFr)&&fr.get(occFr)!==occEn)throw Error('Conflicting publisher labels');
  en.set(occEn,occFr);fr.set(occFr,occEn);
  const key=JSON.stringify(a.slice(0,5)), unresolved=key===JSON.stringify(held);
  if(rows.has(key)&&!unresolved)throw Error('Unexpected repeated key');
  if(unresolved)conflicts.push(n);
  rows.set(key,{year,occ:[occEn,occFr],kind,raw:[rawEn,rawFr],n:unresolved?'':n,unresolved});
 }
 if(JSON.stringify(conflicts.sort())!=='["1","717"]'||rows.size!==794||en.size!==76)throw Error('Unexpected publisher conflict key');
 return [...rows.values()];
}
function select(rows,year,kind){return rows.filter(r=>r.year===year&&r.kind===kind);}
function field(s){return '"'+String(s).replace(/^[\t\r ]*[=+\-@\t\r]/,"'$&").replace(/"/g,'""')+'"';}
function exportCsv(rows,i){
 const heads=i?['Source','Exercice','Groupe professionnel','Activité publiée','Nombre publié','État']:['Source','Fiscal year','Occupational group','Published activity','Published count','Status'];
 return '\uFEFF'+[heads,...rows.map(r=>['GC-0199',r.year.replace('_','-'),r.occ[i],r.raw[i],r.n,r.unresolved?(i?'Valeurs contradictoires':'Conflicting values'):''])].map(x=>x.map(field).join(',')).join('\r\n')+'\r\n';
}
if(typeof module!=='undefined'&&module.exports){module.exports=Object.freeze({parse,select,exportCsv});return;}
const shell=document.querySelector('#historical-staffing-by-occupation');
const host=shell?.querySelector('[data-ar1p-reader]');
if(!host)return;
const root=new URL('../',document.currentScript.src);
if(root.origin!==location.origin)return;
let year=years[0],kind=0,rows=[],state='idle';
const tr=(a,b)=>document.documentElement.lang.toLowerCase().startsWith('fr')?b:a;
function el(tag,p,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;p.append(n);return n;}
const controls=el('div',host), status=el('p',host), tabHost=el('div',host), download=el('button',host), downloadStatus=el('span',host);
status.setAttribute('role','status');download.type='button';download.id='ar1p-download';download.className='gce-wv-btn secondary';controls.className='ar1p-controls';downloadStatus.setAttribute('role','status');downloadStatus.className='gce-download-status';
tabHost.className='cta-scroll';
function filter(label,items,value,fn){
 const l=el('label',controls,label+' '),s=el('select',l);for(const [v,n] of items)s.add(new Option(n,v));
 s.value=value;s.addEventListener('change',()=>fn(s.value));return s;
}
function render(){
 const i=tr(0,1);
 const shown=select(rows,year,kind).sort((a,b)=>a.occ[i].localeCompare(b.occ[i],tr('en-CA','fr-CA')));
 if(!controls.childNodes.length){
  filter(tr('Fiscal year','Exercice'),years.map(x=>[x,x.replace('_','–')]),year,v=>{year=v;render();});
  filter(tr('Staffing activity','Activité de dotation'),kinds.map((x,j)=>[j,x[2+i]]),kind,v=>{kind=Number(v);render();});
 }
 const [y,a]=controls.querySelectorAll('label'),yearInput=y.querySelector('select'),activityInput=a.querySelector('select');
 y.firstChild.nodeValue=tr('Fiscal year','Exercice')+' ';a.firstChild.nodeValue=tr('Staffing activity','Activité de dotation')+' ';
 for(let j=0;j<kinds.length;j++)activityInput.options[j].text=kinds[j][2+i];
 yearInput.disabled=activityInput.disabled=state!=='ready';
 download.hidden=!shown.length;download.textContent=tr('Download this table (CSV)','Télécharger ce tableau (CSV)');download.removeAttribute('aria-label');tabHost.replaceChildren();
 if(!shown.length){
  tabHost.removeAttribute('tabindex');tabHost.removeAttribute('role');tabHost.removeAttribute('aria-label');
  status.textContent=state==='error'?tr('Could not check the file. Use the publisher file below.','Impossible de vérifier le fichier. Utilisez le fichier de la source ci-dessous.'):tr('Loading the historical table…','Chargement du tableau historique…');
  return;
 }
 status.textContent='';
 const table=el('table',tabHost),name=kinds[kind][2+i]+' · '+year.replace('_','–');
 const caption=el('caption',table,name),r=el('tr',el('thead',table)),body=el('tbody',table);download.setAttribute('aria-label',download.textContent+': '+name);
 tabHost.tabIndex=0;tabHost.setAttribute('role','region');tabHost.setAttribute('aria-label',name);
 for(const v of [tr('Occupational group','Groupe professionnel'),tr('Published count','Nombre publié')])el('th',r,v).scope='col';
 for(const v of shown){
  const row=el('tr',body);
  el('th',row,v.occ[i]).scope='row';
  const cell=el('td',row,v.unresolved?tr('Conflicting values','Valeurs contradictoires'):new Intl.NumberFormat(tr('en-CA','fr-CA')).format(Number(v.n)));
  if(v.unresolved)cell.setAttribute('data-ar1p-held','');
 }
 download.onclick=()=>{
  const name='GC-0199-'+year.replace('_','-')+'-'+kind+'-'+tr('en','fr')+'.csv',text=exportCsv(shown,i);
  let ok=window.GCEDownloads?window.GCEDownloads.downloadText(name,text,'text/csv;charset=utf-8'):undefined;
  if(ok===undefined){const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));const a=el('a',host);a.href=url;a.download=name;a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);ok=true;}
  downloadStatus.textContent=window.GCEDownloads?window.GCEDownloads.statusText(ok?'downloadStarted':'downloadFailed',tr('en','fr')):tr(ok?'Download started.':'The download could not start.',ok?'Téléchargement commencé.':'Le téléchargement n’a pas pu commencer.');
 };
}
async function load(){
 if(state!=='idle')return;state='loading';render();
 try{const res=await fetch(new URL(path,root),{redirect:'error',credentials:'same-origin'});if(!res.ok)throw Error('Source unavailable');rows=parse(await res.text());state='ready';}
 catch{state='error';}
 render();
}
render();
new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
if('IntersectionObserver' in window){
 const io=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){io.disconnect();load();}},{rootMargin:'700px 0px'});
 io.observe(shell);
}else load();
})();
