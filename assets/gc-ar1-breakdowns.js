/* GC Equity: published PSC AR1 regional detail; optional, lazy panel. */
(function () {
'use strict';
const script = typeof document === 'undefined' ? null : document.currentScript;
const paths = Object.freeze({regional:['GC-0211','CFPPSC_AR1CC.csv'],student:['GC-0214','ar1ff.csv'],modern:['GC-0215','ar1gg.csv']});
const pair = (en,fr) => [en,fr];
const portal='https://open.canada.ca/data/en/dataset/2fe6b7f1-fbfe-4aaf-808f-b977d40d44db';
function readCsv(text,maxLength=1050000) {
 if(typeof text!=='string'||text.length>maxLength)throw Error('CSV size');
 text=text.replace(/^\uFEFF/,'');
 const rows=[];let row=[],field='',state=0;
 const endField=()=>{row.push(field);field='';state=0;};
 const endRow=()=>{endField();rows.push(row);row=[];};
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(state===1){if(c==='"'&&text[i+1]==='"'){field+='"';i++;}else if(c==='"')state=2;else field+=c;continue;}
  if(c===','){endField();continue;}
  if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;endRow();continue;}
  if(state===2||c==='"'&&field)throw Error('CSV quote');
  if(c==='"')state=1;else field+=c;
 }
 if(state===1)throw Error('CSV quote');if(row.length||field||state===2)endRow();
 return rows;
}
const fold=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const aggregate=/^(canada|canada total|total canada|national|national total|all|all regions|toutes les regions|total|total national|ensemble des regions|all organizations|tous les organismes|public service|fonction publique)$/;
function parse(mode,text) {
 if(!Object.hasOwn(paths,mode))throw Error('Unknown source');
 const student=mode==='student',modern=mode==='modern',rows=readCsv(text,modern?5200000:1050000);
 const columns=['fiscal_year','geo_region_e','geo_region_f',modern?'orgnization_e':'organization_e','organization_f',...(student?['program_e','program_f']:modern?['staffing_act_appt_type_e','staffing_act_appt_type_f']:[]),'description_e','description_f',student||modern?'n':'N'];
 if(JSON.stringify(rows.shift())!==JSON.stringify(columns)||!rows.length||rows.length>(modern?17000:5000))throw Error('Unknown schema');
 const keys=new Set();
 return rows.map(r=>{
  if(r.length!==columns.length||r.some(x=>!x.trim()))throw Error('Missing value');
  const [original,regEn,regFr,orgEn,orgFr,...end]=r;
  const ym=/^(\d{4})[-_](\d{4})$/.exec(original);
  const [progEn,progFr]=student?end.splice(0,2):['',''];
  const suppliedType=modern?end.splice(0,2):null;
  const [actEn,actFr,published]=end;
  if(!ym||+ym[2]!==+ym[1]+1||!(/^\d+$/.test(published)&&Number.isSafeInteger(Number(published)))||
   [regEn,regFr,orgEn,orgFr].some(x=>aggregate.test(fold(x))))throw Error('Unverified published token or geography');
  const year=ym[1]+'-'+ym[2],key=JSON.stringify([year,regEn,orgEn,progEn,suppliedType?.[0]??actEn,actEn]);
  if(keys.has(key))throw Error('Duplicate row');keys.add(key);
  return {source:paths[mode][0],year,original,region:pair(regEn,regFr),organization:pair(orgEn,orgFr),program:pair(progEn,progFr),measure:suppliedType??pair(actEn,actFr),category:suppliedType?pair(actEn,actFr):null,published};
 });
}
function select(rows,{org='',year='',region='',program=''}={}) {
 if(!org||!year||!region)return [];
 return rows.filter(r=>r.organization[0]===org&&r.year===year&&r.region[0]===region&&(!program||r.program[0]===program));
}
const names={
 source:['Source ID','Identifiant de la source'],year:['Fiscal year','Exercice'],org:['Organization','Organisme'],
 region:['Region','Région'],program:['Program','Programme'],measure:['Published activity or appointment type','Activité ou type de nomination publié'],category:['Published category','Catégorie publiée'],count:['Published count','Nombre publié']
};
function columns(mode){return ['source','org','year','region',...(mode==='student'?['program']:[]),'measure',...(mode==='modern'?['category']:[]),'count'];}
function values(r,mode,index,asPublished=false){
 return [r.source,r.organization[index],asPublished?r.original:r.year,r.region[index],...(mode==='student'?[r.program[index]]:[]),r.measure[index],...(mode==='modern'?[r.category[index]]:[]),r.published];
}
const escape=s=>'"'+String(s).replace(/^[\t\r ]*[=+\-@\t\r]/,"'$&").replace(/"/g,'""')+'"';
function csv(rows,mode,locale){
 const i=locale==='fr'?1:0;
 return '\uFEFF'+[columns(mode).map(k=>names[k][i]),...rows.map(r=>values(r,mode,i,true))].map(r=>r.map(escape).join(',')).join('\r\n')+'\r\n';
}
const mounts=new WeakMap();
function mount(host,{organization='',fixedOrganization=Boolean(organization),lang=document.documentElement.lang}={}){
 if(mounts.has(host))return mounts.get(host);
 if(!script?.src||new URL(script.src).origin!==location.origin)throw Error('Unapproved source origin');
 const root=new URL('../',script.src);
 let index=lang?.startsWith('fr')?1:0, mode='', token=0, busy=false, failed=false, shown=[],org=organization,year='',region='',program='',downloadStatus='';
 const cache=new Map(),downloads=new Map();let displayMode='';
 const t=(en,fr)=>index?fr:en;
 function el(tag,parent,txt){const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;parent.append(n);return n;}
 const wrap=el('div',host), lab=el('label',wrap), labText=el('span',lab), type=el('select',lab);
 const filters=el('div',wrap), status=el('p',wrap), citation=el('p',wrap), tableHost=el('div',wrap);
 filters.className='gce-wv-controls';citation.className='gce-wv-note';
 status.setAttribute('role','status');tableHost.className='gce-wv-scroll cta-scroll table-scroll';
 const button=el('button',wrap);button.type='button';button.className='gce-wv-btn secondary';
 const dlStatus=el('span',wrap);dlStatus.className='gce-download-status';dlStatus.setAttribute('role','status');
 const controls={};
 for(const k of ['org','year','region','program']){const l=el('label',filters),n=el('span',l),s=el('select',l);controls[k]={l,n,s};}
 const option=(value,text)=>new Option(text,value);
 const choices=(rows,field)=>[...new Map(rows.map(r=>[r[field][0],r[field][index]])).entries()].sort((a,b)=>a[1].localeCompare(b[1],index?'fr':'en'));
 function set(k,items,selected,label){const {n,s}=controls[k];n.textContent=names[k][index]+' ';s.setAttribute('aria-label',names[k][index]);s.replaceChildren(option('',label),...items.map(p=>option(...p)));s.value=items.some(x=>x[0]===selected)?selected:'';return s.value;}
 function render(){
  labText.textContent=t('Staffing breakdown ','Ventilation de la dotation ');
  type.setAttribute('aria-label',labText.textContent.trim());
  type.replaceChildren(option('',t('Choose a breakdown','Choisir une ventilation')),option('regional',t('Staffing activities by region','Activités de dotation par région')),option('student',t('Student hiring by program and region','Embauche étudiante selon le programme et la région')));type.value=mode;
  button.textContent=t('Download this selection (CSV)','Télécharger cette sélection (CSV)');button.hidden=true;button.removeAttribute('aria-label');dlStatus.hidden=true;dlStatus.textContent=downloadStatus?window.GCEDownloads?window.GCEDownloads.statusText(downloadStatus,t('en','fr')):t(downloadStatus==='downloadStarted'?'Download started.':'The download could not start.',downloadStatus==='downloadStarted'?'Téléchargement commencé.':'Le téléchargement n’a pas pu commencer.'):'';shown=[];tableHost.tabIndex=-1;tableHost.removeAttribute('role');tableHost.removeAttribute('aria-label');tableHost.replaceChildren();citation.replaceChildren();
  const rows=cache.get(mode);filters.hidden=!rows;controls.program.l.hidden=mode!=='student';
  if(!mode){status.textContent='';return;}
  el('span',citation,t('Public Service Commission of Canada: ','Commission de la fonction publique du Canada : '));
  const sourceKeys=mode==='regional'?['regional','modern']:[mode];
  sourceKeys.forEach((key,i)=>{
   const [id,filename]=paths[key];
   if(i)el('span',citation,' · ');
   const years=key==='regional'?' (2015–2018)':key==='modern'?' (2018–2025)':'';
   const a=el('a',citation,id+' '+filename+years);a.href=new URL('survey-file-browser.html?catalogue='+id+'&lang='+t('en','fr'),root).href;
  });
  el('span',citation,' · ');
  const pub=el('a',citation,t('Publisher record','Fiche de l’éditeur'));pub.href=index?portal.replace('/en/','/fr/'):portal;
  if(busy){status.textContent=t('Loading the publisher file…','Chargement du fichier de l’éditeur…');return;}
  if(failed||!rows){status.textContent=t('This source could not be loaded or verified. No figures are shown.','La source n’a pas pu être chargée ou vérifiée. Aucun chiffre n’est affiché.');return;}
  const orgs=choices(rows,'organization');
  org=set('org',orgs,fixedOrganization?organization:org,t('Choose an organization','Choisir un organisme'));
  controls.org.l.hidden=fixedOrganization;
  if(fixedOrganization&&!org){status.textContent=t('No published rows for this organization in this source.','Aucune ligne publiée pour cet organisme dans cette source.');return;}
  const byOrg=rows.filter(r=>r.organization[0]===org), years=[...new Set(byOrg.map(r=>r.year))].sort().reverse().map(y=>[y,y]);
  year=set('year',years,year,t('Choose a fiscal year','Choisir un exercice'));const byYear=byOrg.filter(r=>r.year===year);
  region=set('region',choices(byYear,'region'),region,t('Choose a region','Choisir une région'));
  if(mode==='student')program=set('program',choices(byYear.filter(r=>r.region[0]===region),'program'),program,t('All programs published for this selection','Tous les programmes publiés pour cette sélection'));
  shown=select(rows,{org,year,region,program});
  displayMode=mode==='regional'&&year>='2018-2019'?'modern':mode;
  status.textContent=!org||!year||!region?t('Choose an organization, fiscal year and region.','Choisissez un organisme, un exercice et une région.'):!shown.length?t('No published rows for this selection.','Aucune ligne publiée pour cette sélection.'):t('Counts are activities, not people. No national total is calculated.','Les nombres représentent des activités, pas des personnes. Aucun total national n’est calculé.');
  if(!shown.length)return;
  const table=el('table',tableHost),caption=el('caption',table,t('Published regional rows','Lignes régionales publiées')),tr=el('tr',el('thead',table));
  table.className='gce-wv-table';tableHost.tabIndex=0;tableHost.setAttribute('role','region');tableHost.setAttribute('aria-label',caption.textContent);
  for(const key of columns(displayMode)){const h=el('th',tr,names[key][index]);h.scope='col';}
  const body=el('tbody',table);for(const row of shown){const tr=el('tr',body);for(const v of values(row,displayMode,index))el('td',tr,v);}
  button.setAttribute('aria-label',t('Download this selection (CSV)','Télécharger cette sélection (CSV)')+': '+caption.textContent);
  button.hidden=false;dlStatus.hidden=false;
 }
 async function choose(next){
  if(next&&!Object.hasOwn(paths,next))return;
  const n=++token;mode=next;year='';region='';program='';busy=false;failed=false;
  if(!mode||cache.has(mode)){render();return;}
  busy=true;render();
  try{
   function published(key){
    if(!downloads.has(key)){
     const url=new URL('data/psc/'+paths[key][1],root);
     downloads.set(key,fetch(url,{redirect:'error',credentials:'same-origin'}).then(async r=>{
      if(!r.ok)throw Error('Source unavailable');
      return parse(key,await r.text());
     }).catch(error=>{downloads.delete(key);throw error;}));
    }
    return downloads.get(key);
   }
   const rows=next==='regional'?(await Promise.all([published('regional'),published('modern')])).flatMap((rows,i)=>rows.filter(r=>i?r.year>='2018-2019':r.year<'2018-2019')):await published(next);
   if(n!==token)return;cache.set(next,rows);
  }catch{if(n!==token)return;failed=true;}
  if(n===token){busy=false;render();}
 }
 type.addEventListener('change',()=>choose(type.value));
 controls.org.s.onchange=()=>{org=controls.org.s.value;year='';region='';program='';render();};
 controls.year.s.onchange=()=>{year=controls.year.s.value;region='';program='';render();};
 controls.region.s.onchange=()=>{region=controls.region.s.value;program='';render();};
 controls.program.s.onchange=()=>{program=controls.program.s.value;render();};
 button.onclick=()=>{
  if(!shown.length)return;
  const name=paths[displayMode][0]+'-'+t('selection','selection-fr')+'.csv',text=csv(shown,displayMode,t('en','fr'));
  let ok=window.GCEDownloads?window.GCEDownloads.downloadText(name,text,'text/csv;charset=utf-8'):undefined;
  if(ok===undefined){
   const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
   const a=el('a',wrap);a.href=url;a.download=name;a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),1500);ok=true;
  }
  downloadStatus=ok?'downloadStarted':'downloadFailed';
  dlStatus.textContent=window.GCEDownloads?window.GCEDownloads.statusText(downloadStatus,t('en','fr')):t(ok?'Download started.':'The download could not start.',ok?'Téléchargement commencé.':'Le téléchargement n’a pas pu commencer.');
  dlStatus.hidden=false;
 };
 const api={setLanguage(next){const i=next?.startsWith('fr')?1:0;if(i!==index){index=i;render();}},destroy(){++token;wrap.remove();mounts.delete(host);}};
 mounts.set(host,api);render();return api;
}
const api=Object.freeze({mount,parse,select,csv});
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else window.GCEAR1Breakdowns=api;
})();
