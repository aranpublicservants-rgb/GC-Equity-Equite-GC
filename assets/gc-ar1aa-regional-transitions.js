/* GC-0209: original PSC regional transition counts, never aggregated here. */
(function () {
'use strict';
const file='data/psc/ar1aa.csv', anchor='#regional-tenure-transitions';
const headers=['fiscal_year','geo_region_e','geo_region_f','tenure_before_staffing_e','tenure_before_staffing_f','tenure_after_staffing_e','tenure_after_staffing_f','n'];
const defaultRegion='National Capital Region (NCR)';
function csvRows(text){
 if(typeof text!=='string'||text.length>290000)throw Error('Invalid file length');
 text=text.replace(/^\uFEFF/,'');
 const out=[];let row=[],value='',mode=0;
 function field(){row.push(value);value='';mode=0;}
 function line(){field();out.push(row);row=[];}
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
 const raw=csvRows(text);
 if(JSON.stringify(raw.shift())!==JSON.stringify(headers)||raw.length!==2255)throw Error('Unexpected schema or row count');
 const keys=new Set(), years=new Set(), labels=[new Map(),new Map(),new Map()];
 const rows=raw.map(r=>{
  if(r.length!==headers.length||r.some(v=>!v.trim()))throw Error('Incomplete row');
  const [year,regionEn,regionFr,priorEn,priorFr,afterEn,afterFr,n]=r;
  const fy=/^(\d{4})-(\d{4})$/.exec(year);
  if(!fy||+fy[1]<2015||+fy[1]>2024||+fy[2]!==+fy[1]+1||!/^\d+$/.test(n)||!Number.isSafeInteger(Number(n)))throw Error('Unexpected year or count');
  const pairs=[[regionEn,regionFr],[priorEn,priorFr],[afterEn,afterFr]];
  pairs.forEach(([en,fr],i)=>{const l=labels[i];if(l.has(en)&&l.get(en)!==fr)throw Error('Conflicting labels');l.set(en,fr);});
  const key=JSON.stringify([year,regionEn,priorEn,afterEn]);
  if(keys.has(key))throw Error('Repeated publisher key');
  keys.add(key);years.add(year);
  return {year,region:pairs[0],prior:pairs[1],after:pairs[2],n};
 });
 if(years.size!==10||labels.some((x,i)=>x.size!==[16,7,4][i])||!labels[0].has(defaultRegion))throw Error('Unexpected category coverage');
 return rows;
}
function select(rows,year,region){return rows.filter(r=>r.year===year&&r.region[0]===region);}
const terms=[
 ['Previous employment status','Situation professionnelle antérieure'],
 ['Tenure after staffing','Durée d’emploi après la dotation'],
 ['Published activity count','Nombre d’activités publié']
];
function csvCell(s){return '"'+String(s).replace(/^[\t\r ]*[=+\-@\t\r]/,"'$&").replace(/"/g,'""')+'"';}
function csv(rows,i){
 const heading=i?['Source','Exercice','Région']:['Source','Fiscal year','Region'];
 return '\uFEFF'+[[...heading,...terms.map(t=>t[i])],...rows.map(r=>['GC-0209',r.year,r.region[i],r.prior[i],r.after[i],r.n])].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
if(typeof module!=='undefined'&&module.exports){module.exports=Object.freeze({parse,select,csv});return;}
const section=document.querySelector(anchor), drawer=section?.querySelector('details'), host=section?.querySelector('[data-ar1aa-reader]');
if(!drawer||!host)return;
const root=new URL('../',document.currentScript.src);
if(root.origin!==location.origin)return;
let state='idle', rows=[], year='2024-2025', region=defaultRegion;
const tr=(a,b)=>document.documentElement.lang.toLowerCase().startsWith('fr')?b:a;
function el(tag,parent,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent.append(n);return n;}
const controls=el('div',host), status=el('p',host), tabHost=el('div',host), download=el('button',host), downloadStatus=el('span',host);
controls.className='ar1aa-controls';status.setAttribute('role','status');tabHost.className='cta-scroll table-scroll';download.type='button';download.id='ar1aa-download';download.className='gce-wv-btn secondary';downloadStatus.setAttribute('role','status');downloadStatus.className='gce-download-status';
function filter(){
 const lab=el('label',controls), name=el('span',lab), input=el('select',lab);
 return {name,input};
}
const y=filter(),r=filter();
y.input.onchange=()=>{year=y.input.value;render();};
r.input.onchange=()=>{region=r.input.value;render();};
function options(input,list,val){
 input.replaceChildren(...list.map(([value,label])=>new Option(label,value)));
 input.value=val;
}
function render(){
 const i=tr(0,1);
 const cmp=new Intl.Collator(tr('en-CA','fr-CA'));
 const years=[...new Set(rows.map(x=>x.year))].sort().reverse();
 const regions=[...new Map(rows.map(x=>[x.region[0],x.region[i]])).entries()].sort((a,b)=>cmp.compare(a[1],b[1]));
 y.name.textContent=tr('Fiscal year','Exercice');r.name.textContent=tr('Region','Région');
 options(y.input,years.map(k=>[k,k]),year);options(r.input,regions,region);
 controls.hidden=state!=='ready';
 download.textContent=tr('Download this table (CSV)','Télécharger ce tableau (CSV)');download.removeAttribute('aria-label');
 tabHost.replaceChildren();tabHost.removeAttribute('tabindex');tabHost.removeAttribute('role');tabHost.removeAttribute('aria-label');
 const shown=select(rows,year,region).sort((a,b)=>cmp.compare(a.prior[i],b.prior[i])||cmp.compare(a.after[i],b.after[i]));
 download.hidden=!shown.length;
 status.textContent=state==='error'?tr('Could not check the file. Use the publisher file below.','Impossible de vérifier le fichier. Utilisez le fichier de la source ci-dessous.'):state!=='ready'?tr('Loading the regional results…','Chargement des résultats régionaux…'):!shown.length?tr('No results were published for this selection. This does not mean zero.','Aucun résultat n’a été publié pour cette sélection. Cela ne veut pas dire zéro.'):'';
 if(!shown.length)return;
 const table=el('table',tabHost),title=regions.find(k=>k[0]===region)[1]+' · '+year;
 // This reader owns one scoped download; do not add generic table actions.
 table.dataset.gcwReady='yes';table.dataset.gceLocal='opt-out';
 el('caption',table,title);download.setAttribute('aria-label',download.textContent+': '+title);tabHost.tabIndex=0;tabHost.setAttribute('role','region');tabHost.setAttribute('aria-label',title);
 const head=el('tr',el('thead',table)),body=el('tbody',table);
 terms.forEach(k=>{el('th',head,k[i]).scope='col';});
 const format=new Intl.NumberFormat(tr('en-CA','fr-CA'));
 for(const x of shown){
  const row=el('tr',body);el('th',row,x.prior[i]).scope='row';el('td',row,x.after[i]);el('td',row,format.format(Number(x.n)));
 }
 download.onclick=()=>{
  const name='GC-0209-regional-tenure-'+year+'-'+tr('en','fr')+'.csv',text=csv(shown,i);
  let ok=window.GCEDownloads?window.GCEDownloads.downloadText(name,text,'text/csv;charset=utf-8'):undefined;
  if(ok===undefined){const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));const a=el('a',host);a.href=url;a.download=name;a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);ok=true;}
  downloadStatus.textContent=window.GCEDownloads?window.GCEDownloads.statusText(ok?'downloadStarted':'downloadFailed',tr('en','fr')):tr(ok?'Download started.':'The download could not start.',ok?'Téléchargement commencé.':'Le téléchargement n’a pas pu commencer.');
 };
}
async function load(){
 if(!drawer.open||state!=='idle')return;
 state='loading';render();
 try{const response=await fetch(new URL(file,root),{redirect:'error',credentials:'same-origin'});if(!response.ok)throw Error('Source unavailable');rows=parse(await response.text());state='ready';}
 catch{state='error';}
 render();
}
function deepLink(){if(location.hash===anchor){drawer.open=true;load();}}
drawer.addEventListener('toggle',load);
window.addEventListener('hashchange',deepLink);
new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
render();deepLink();
})();
