/* GC-0203: exact PSC historical recruitment rows, with overlaps and RPL held. */
(function(){
'use strict';
const file='data/psc/CFPPSC_AR1T.csv', anchor='#historical-recruitment-by-region';
const headers=['fiscal_year','geo_region_e','geo_region_f','program_e','program_f','description_e','descdription_f','n'];
const programs={
 FSWEP:['PFETE','Federal Student Work Experience Program','Programme fédéral d’expérience de travail étudiant'],
 COOP:['Coop','Post-secondary co-op and internship program','Programme d’enseignement coopératif et de stages postsecondaires'],
 RAP:['PAR','Research Affiliate Program','Programme des adjoints de recherche'],
 PSR:['RP','Post-Secondary Recruitment Program','Programme de recrutement postsecondaire'],
 'General recruitment':['Recrutement Général','General recruitment','Recrutement général'],
 RPL:['RLP','Recruitment of Policy Leaders','Recrutement de leaders en politiques']
};
const measures={
 student:['Student hiring activity',"Activité d'embauche d'étudiants",'Student hiring','Embauche d’étudiants'],
 appointments:['Appointment','Nominations à la fonction publique','Appointments','Nominations']
};
function csvRows(text){
 if(typeof text!=='string'||text.length>31000)throw Error('Invalid file length');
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
 if(JSON.stringify(raw.shift())!==JSON.stringify(headers)||raw.length!==221)throw Error('Unexpected schema or row count');
 const results=[],duplicate=[],held=[],keys=new Set(),regions=new Map();
 for(const x of raw){
  if(x.length!==headers.length||x.some(v=>!v.trim()))throw Error('Incomplete publisher row');
  const [year,geoEn,geoFr,pg,pgFr,desc,descFr,n]=x;
  const measure=Object.keys(measures).find(k=>measures[k][0]===desc&&measures[k][1]===descFr);
  if(!['2015_2016','2016_2017','2017_2018'].includes(year)||!measure||!Object.hasOwn(programs,pg)||programs[pg][0]!==pgFr||!/^\d+$/.test(n)||!Number.isSafeInteger(Number(n)))throw Error('Unexpected publisher value');
  if(regions.has(geoEn)&&regions.get(geoEn)!==geoFr)throw Error('Conflicting regional labels');
  regions.set(geoEn,geoFr);
  const studentProgram=['FSWEP','COOP','RAP'].includes(pg);
  if((measure==='student')!==studentProgram)throw Error('Unexpected program and measure');
  const key=JSON.stringify([year,geoEn,pg,measure]);
  if(keys.has(key))throw Error('Repeated publisher key');
  keys.add(key);
  const row={year,region:[geoEn,geoFr],program:pg,programLabels:[pg,pgFr],measure,description:[desc,descFr],n};
  if(pg==='RPL')held.push(row);
  else if(year==='2017_2018'&&(measure==='student'||pg==='PSR'))duplicate.push(row);
  else results.push(row);
 }
 if(results.length!==159||held.length!==6||duplicate.length!==56||regions.size!==16||duplicate.filter(r=>r.measure==='student').length!==43)throw Error('Unexpected source eligibility counts');
 return {results,held,duplicate};
}
function select(rows,year,measure){return rows.filter(r=>r.year===year&&r.measure===measure);}
function csvCell(s){return '"'+String(s).replace(/^[\t\r ]*[=+\-@\t\r]/,"'$&").replace(/"/g,'""')+'"';}
function csv(rows,i){
 const labels=i?['Source','Exercice','Région','Programme publié','Activité publiée','Nombre publié']:['Source','Fiscal year','Region','Published program','Published activity','Published count'];
 return '\uFEFF'+[labels,...rows.map(r=>['GC-0203',r.year.replace('_','-'),r.region[i],r.programLabels[i],r.description[i],r.n])].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
if(typeof module!=='undefined'&&module.exports){module.exports=Object.freeze({parse,select,csv});return;}
const section=document.querySelector(anchor),drawer=section?.querySelector('details'),host=section?.querySelector('[data-ar1t-reader]');
if(!drawer||!host)return;
const root=new URL('../',document.currentScript.src);
if(root.origin!==location.origin)return;
let state='idle', rows=[], year='2016_2017',measure='student';
const tr=(a,b)=>document.documentElement.lang.toLowerCase().startsWith('fr')?b:a;
function el(tag,parent,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent.append(n);return n;}
const controls=el('div',host),status=el('p',host),tabHost=el('div',host),download=el('button',host),downloadStatus=el('span',host);
controls.className='ar1t-controls';status.setAttribute('role','status');tabHost.className='cta-scroll table-scroll';download.type='button';download.id='ar1t-download';download.className='gce-wv-btn secondary';downloadStatus.setAttribute('role','status');downloadStatus.className='gce-download-status';
function filter(){
 const label=el('label',controls),name=el('span',label),input=el('select',label);
 return {name,input};
}
const kind=filter(),fy=filter();
kind.input.onchange=()=>{measure=kind.input.value;render();};
fy.input.onchange=()=>{year=fy.input.value;render();};
function options(input,list,value){
 input.replaceChildren(...list.map(([v,u])=>new Option(u,v)));
 input.value=value;
}
function render(){
 const i=tr(0,1);
 const coll=new Intl.Collator(tr('en-CA','fr-CA'));
 const years=[...new Set(rows.filter(x=>x.measure===measure).map(x=>x.year))].sort().reverse();
 if(years.length&&!years.includes(year))year=years[0];
 kind.name.textContent=tr('What to show','Données à afficher');fy.name.textContent=tr('Fiscal year','Exercice');
 options(kind.input,Object.entries(measures).map(([k,m])=>[k,m[i+2]]),measure);
 options(fy.input,years.map(y=>[y,y.replace('_','–')]),year);
 controls.hidden=state!=='ready';
 download.textContent=tr('Download this table (CSV)','Télécharger ce tableau (CSV)');download.removeAttribute('aria-label');
 tabHost.replaceChildren();tabHost.removeAttribute('tabindex');tabHost.removeAttribute('role');tabHost.removeAttribute('aria-label');
 const name=r=>programs[r.program][i+1];
 const found=select(rows,year,measure).sort((a,b)=>coll.compare(name(a),name(b))||coll.compare(a.region[i],b.region[i]));
 download.hidden=!found.length;
 status.textContent=state==='error'?tr('Could not check the file. Use the publisher file below.','Impossible de vérifier le fichier. Utilisez le fichier de la source ci-dessous.'):state!=='ready'?tr('Loading the historical results…','Chargement des résultats historiques…'):'';
 if(!found.length)return;
 const table=el('table',tabHost),title=measures[measure][i+2]+' · '+year.replace('_','–');
 table.dataset.gcwReady='yes';table.dataset.gceLocal='opt-out';
 el('caption',table,title);download.setAttribute('aria-label',download.textContent+': '+title);tabHost.tabIndex=0;tabHost.setAttribute('role','region');tabHost.setAttribute('aria-label',title);
 const h=el('tr',el('thead',table)), body=el('tbody',table);
 [tr('Recruitment program','Programme de recrutement'),tr('Region','Région'),tr('Published count','Nombre publié')].forEach(v=>{el('th',h,v).scope='col';});
 const fmt=new Intl.NumberFormat(tr('en-CA','fr-CA'));
 for(const r of found){
  const row=el('tr',body);el('th',row,name(r)).scope='row';el('td',row,r.region[i]);el('td',row,fmt.format(Number(r.n)));
 }
 download.onclick=()=>{
  const name='GC-0203-'+measure+'-'+year.replace('_','-')+'-'+tr('en','fr')+'.csv',text=csv(found,i);
  let ok=window.GCEDownloads?window.GCEDownloads.downloadText(name,text,'text/csv;charset=utf-8'):undefined;
  if(ok===undefined){const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));const a=el('a',host);a.href=url;a.download=name;a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);ok=true;}
  downloadStatus.textContent=window.GCEDownloads?window.GCEDownloads.statusText(ok?'downloadStarted':'downloadFailed',tr('en','fr')):tr(ok?'Download started.':'The download could not start.',ok?'Téléchargement commencé.':'Le téléchargement n’a pas pu commencer.');
 };
}
async function load(){
 if(!drawer.open||state!=='idle')return;
 state='loading';render();
 try{const r=await fetch(new URL(file,root),{redirect:'error',credentials:'same-origin'});if(!r.ok)throw Error('Source unavailable');rows=parse(await r.text()).results;state='ready';}
 catch{state='error';}
 render();
}
function deepLink(){if(location.hash===anchor){drawer.open=true;load();}}
drawer.addEventListener('toggle',load);window.addEventListener('hashchange',deepLink);
new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
render();deepLink();
})();
