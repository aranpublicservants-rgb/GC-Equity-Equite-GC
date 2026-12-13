'use strict';
(()=>{
// Detached GC-0232 reader model. No routes, network calls or DOM updates.
const source = Object.freeze({
 path:'data/psc/demo_fol.csv', id:'GC-0232', git:'fe1e4f8112c452fbfbd089b1c3864e18cbb61870',
 bytes:335062, sha256:'d5433a074eaddbe05a26640a3c597f3ac416caf92c2f1ad4c31031a2c9cfe024',
 publisher:'https://open.canada.ca/data/dataset/26ffad36-ca9b-431c-8f6d-a6df02665e2c/resource/845143a0-fe5e-459a-9534-10fd688f5b10/download/demo_fol.csv',
 methodologyEn:'https://www.canada.ca/en/public-service-commission/services/publications/staffing-dashboard.html',
 methodologyFr:'https://www.canada.ca/fr/commission-fonction-publique/services/publications/tableau-de-bord-dotation.html',
 partialYear:'2026-2027'
});
const header='"department_e","department_f","fiscal_year","fol_e","fol_f","count"';
const years=Array.from({length:16},(_,i)=>[2011+i,2012+i].join('-'));
const fols=['Anglophones','Francophones'];
const national=['Public Service - Total','Fonction Publique - Total'];
const averages=new Set(['Public Service - Average','Micro - Average','Small - Average','Medium - Average','Large - Average']);
const rx=/^"((?:[^"]|"")*)","((?:[^"]|"")*)","(\d{4}-\d{4})","(Anglophones|Francophones)","(Anglophones|Francophones)",([0-9]+)$/;
const key=(...a)=>JSON.stringify(a);
const unquote=v=>v.replaceAll('""','"');
const describe=(later)=>later===source.partialYear?'partial':'published';
const norm=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();

function model(raw) {
 if(typeof raw!=='string'||!raw.endsWith('\r\n'))throw Error('Unexpected source line endings');
 // TextDecoder commonly removes the BOM. All exports restore the known source BOM.
 const rows=raw.replace(/^\ufeff/,'').slice(0,-2).split('\r\n');
 if(rows.shift()!==header)throw Error('Unexpected source header');
 const nationalRows=new Map(), byOrg=new Map(), pairs=new Map(), avg=new Map(), organizationOrder=[];
 for(const line of rows){
  const m=rx.exec(line);
  if(!m)throw Error('Unexpected source row');
  const [,oe,of,year,folEn,folFr,count]=m;
  const en=unquote(oe),fr=unquote(of),n=Number(count);
  if(!years.includes(year)||folEn!==folFr||!Number.isSafeInteger(n))throw Error('Unexpected source key');
  const k=key(en,year,folEn);
  if(pairs.has(k))throw Error('Duplicate source row: '+k);
  const record=Object.freeze({en,fr,year,folEn,folFr,count:n,period:describe(year),line});
  pairs.set(k,record);
  if(en===national[0]){
   if(fr!==national[1])throw Error('Unexpected federal publisher label');
   nationalRows.set(key(year,folEn),record);
  }else if(averages.has(en)){
   avg.set(k,record);
  }else{
   if(!byOrg.has(en)){byOrg.set(en,{en,fr,rows:new Map()});organizationOrder.push(en);}
   const o=byOrg.get(en);
   if(o.fr!==fr)throw Error('Changed paired organization labels: '+en);
   o.rows.set(key(year,folEn),record);
  }
 }
 const orgTotal=[...byOrg.values()].reduce((a,x)=>a+x.rows.size,0);
 if(rows.length!==2624||nationalRows.size!==32||avg.size!==160||orgTotal!==2432||byOrg.size!==91)throw Error('Unexpected signed source row totals');
 const search=(term='',locale='en')=>{
  const q=norm(term),collator=new Intl.Collator(locale==='fr'?'fr-CA':'en-CA');
  return organizationOrder.map(x=>byOrg.get(x)).filter(o=>!q||norm(o.en).includes(q)||norm(o.fr).includes(q))
   .map(({en,fr})=>({en,fr})).sort((a,b)=>collator.compare(a[locale==='fr'?'fr':'en'],b[locale==='fr'?'fr':'en']));
 };
 const view=({scope='federal',organization='',year='',language=''}={})=>{
  if(!['federal','organization'].includes(scope)||(year&&!years.includes(year))||(language&&!fols.includes(language)))throw Error('Invalid filter');
  if(scope==='federal'&&organization)throw Error('Federal series cannot be combined with selected organization');
  if(scope==='organization'&&organization&&!byOrg.has(organization))throw Error('Unknown exact publisher organization');
  const buckets=scope==='federal'? [{en:national[0],fr:national[1],rows:nationalRows}] : organization?[byOrg.get(organization)]:organizationOrder.map(k=>byOrg.get(k));
  return buckets.flatMap(o=>(year?[year]:years).flatMap(y=>(language?[language]:fols).map(f=>{
   const item=o.rows.get(key(y,f));
   return item??{en:o.en,fr:o.fr,year:y,folEn:f,folFr:f,count:null,period:describe(y),line:null};
  })));
 };
 const download=items=>'\ufeff'+header+'\r\n'+items.filter(r=>r.line!==null).map(r=>r.line+'\r\n').join('');
 return {search,view,download,fullOriginal:'\ufeff'+rowsWithHeader(rows),excludedPublisherAverages:avg.size};
}
function rowsWithHeader(rows){return [header,...rows].join('\r\n')+'\r\n';}
// Detached source reader. Keep the original GC-0232 source file in its existing location.

const ID='gc0232-first-official-language';
const DEFAULT_YEAR='2025-2026';
const copy={
 en:{title:'Staffing by first official language',intro:'The Public Service Commission reports appointments by the first official language of the person appointed. The dashboard covers departments and agencies subject to all or part of the Public Service Employment Act. These are recorded appointments, not counts of unique people or bilingual positions and not evidence of why appointments were made.',note:'Some very small organizations were suppressed by the publisher. A missing count is not a zero. The federal total is the publisher’s own series, not a sum of the organizations displayed here.',partial:'The 2026-2027 fiscal year is incomplete in this file. The source does not identify the cutoff date.',controls:'Filter the results',scope:'Results for',fed:'Federal total',org:'Organizations',year:'Fiscal year',end:' (partial)',find:'Search by organization name',choose:'Organization',all:'All matching organizations',download:'Download displayed published rows (bilingual CSV)',raw:'Download original publisher file (bilingual CSV)',methods:'Public Service Commission source and methods',table:'Counts of appointments by first official language',name:'Publisher organization or total',anglo:'Anglophones',franco:'Francophones',missing:'Not published',loading:'Loading records…',failure:'This table could not load. You can still download the original file.',noMatches:'No matching organization names.',noPublished:'No published rows to download for these filters.',noJS:'Download the original source to view the records without JavaScript.',result:n=>n===1?'1 row displayed':n+' rows displayed'},
 fr:{title:'Dotation selon la première langue officielle',intro:'La Commission de la fonction publique présente les nominations selon la première langue officielle de la personne nommée. Le tableau de bord couvre les ministères et organismes assujettis à tout ou partie de la Loi sur l’emploi dans la fonction publique. Il s’agit de nominations consignées, et non de nombres de personnes distinctes ou de postes bilingues. Ces données ne donnent pas les raisons des nominations.',note:'La source a supprimé les données de certains très petits organismes. Un nombre non publié n’est pas un zéro. Le total fédéral provient directement de la source et ne correspond pas à une somme calculée à partir des organismes affichés ici.',partial:'L’exercice 2026-2027 est incomplet dans ce fichier. La source n’indique pas sa date de clôture.',controls:'Filtrer les résultats',scope:'Résultats pour',fed:'Total fédéral',org:'Organismes',year:'Exercice financier',end:' (partiel)',find:'Rechercher par nom d’organisme',choose:'Organisme',all:'Tous les organismes correspondants',download:'Télécharger les lignes publiées affichées (CSV bilingue)',raw:'Télécharger le fichier original de la source (CSV bilingue)',methods:'Source et méthode de la Commission de la fonction publique',table:'Nombre de nominations selon la première langue officielle',name:'Organisme ou total selon la source',anglo:'Anglophones',franco:'Francophones',missing:'Non publié',loading:'Chargement des données…',failure:'Impossible de charger le tableau. Vous pouvez tout de même télécharger le fichier original.',noMatches:'Aucun nom d’organisme ne correspond à la recherche.',noPublished:'Aucune ligne publiée à télécharger pour ces filtres.',noJS:'Téléchargez le fichier original pour consulter les données sans JavaScript.',result:n=>n===1?'1 ligne affichée':n+' lignes affichées'},
};
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paired=k=>'<span lang="en" class="gce-next-en">'+escape(copy.en[k])+'</span><span lang="fr" class="gce-next-fr">'+escape(copy.fr[k])+'</span>';
const element=(name,props={},content='')=>'<'+name+Object.entries(props).map(([key,value])=>' '+key+(value===''?'':'="'+escape(value)+'"')).join('')+'>'+content+'</'+name+'>';
const field=(key,markup)=>element('label',{for:ID+'-'+key},paired(key))+markup;
const link=(u,label,attrs={})=>element('a',{href:u,...attrs},label);
const localizedSources=link(source.methodologyEn,escape(copy.en.methods),{lang:'en',class:'gce-next-en'})+link(source.methodologyFr,escape(copy.fr.methods),{lang:'fr',class:'gce-next-fr'});

function template(){
 return '<section id="'+ID+'" class="cta-section" aria-labelledby="'+ID+'-title" data-no-visual>'+
 '<style>#'+ID+'{border-top:2px solid #B23844;padding-top:1rem;min-width:0}#'+ID+' [hidden]{display:none!important}:is(html[lang^="fr"] #'+ID+' .gce-next-en,html:not([lang^="fr"]) #'+ID+' .gce-next-fr){display:none}#'+ID+' [data-fol-filters]{display:flex;flex-wrap:wrap;gap:1rem;margin-block:1rem}#'+ID+' [data-fol-filters]>div{flex:1 1 12rem;min-inline-size:0;max-inline-size:100%}#'+ID+' label{display:block;overflow-wrap:anywhere}#'+ID+' :is(select,input){box-sizing:border-box;display:block;inline-size:100%;min-inline-size:0;max-inline-size:100%;min-height:2.75rem}#'+ID+' .cta-scroll{inline-size:100%;min-inline-size:0;max-inline-size:100%;overflow-x:auto}#'+ID+' th{white-space:normal}#'+ID+' tbody td{text-align:end}#'+ID+' .num{white-space:nowrap}</style>'+
 '<h2 id="'+ID+'-title">'+paired('title')+'</h2><p>'+paired('intro')+'</p><p>'+paired('note')+'</p>'+
 '<p data-fol-partial hidden>'+paired('partial')+'</p>'+
 '<div role="group" aria-labelledby="'+ID+'-filter-title" data-fol-filters hidden>'+
 '<h3 id="'+ID+'-filter-title" class="visually-hidden">'+paired('controls')+'</h3>'+
 '<div>'+field('scope','<select id="'+ID+'-scope"><option value="federal">'+copy.en.fed+'</option><option value="organization">'+copy.en.org+'</option></select>')+'</div>'+
 '<div>'+field('year','<select id="'+ID+'-year"></select>')+'</div>'+
 '<div data-fol-org hidden>'+field('find','<input type="search" id="'+ID+'-find" autocomplete="off">')+'</div>'+
 '<div data-fol-org hidden>'+field('choose','<select id="'+ID+'-choose"></select>')+'</div></div>'+
 '<p data-fol-message role="status"></p>'+
 '<div class="cta-scroll" role="region" tabindex="0" aria-labelledby="'+ID+'-title" data-fol-results hidden><table><caption>'+paired('table')+'</caption><thead><tr>'+
 '<th scope="col">'+paired('name')+'</th><th scope="col">'+paired('anglo')+'</th><th scope="col">'+paired('franco')+'</th></tr></thead><tbody></tbody></table></div>'+
 '<p data-fol-downloads><a data-fol-filtered download hidden>'+paired('download')+'</a></p>'+
 '<p>'+link(source.path,paired('raw'),{download:''})+'</p><p>'+localizedSources+'</p>'+
 '<noscript><p>'+paired('noJS')+'</p></noscript></section>';
}

function projection(m, {scope,year,organization='',query='',locale='en'}){
 const options=m.search(query,locale);
 const selected=options.some(o=>o.en===organization)?organization:'';
 const requested=scope==='federal'?[null]:selected?options.filter(o=>o.en===selected):options;
 const forCSV=[];
 const grid=[];
 for(const x of requested){
  const rows=m.view(x?{scope:'organization',organization:x.en,year}:{scope:'federal',year});
  // One table row per publisher organization; the raw scoped export retains source records only.
  grid.push({name:rows[0][locale],values:rows.map(r=>r.count)});
  for(const row of rows)if(row.line!==null)forCSV.push(row);
 }
 return {options,selected,grid,forCSV};
}

async function mount(root,{rawText,sourceUrl=source.path}={}){
 if(!root||root.id!==ID||root.dataset.folMounted)return;
 root.dataset.folMounted='true';
 const get=k=>root.querySelector('#'+ID+'-'+k);
 const [scope,year,find,choose]=['scope','year','find','choose'].map(get);
 const locate=k=>root.querySelector('[data-fol-'+k+']');
 const results=locate('results'), tbody=results.querySelector('tbody'), status=locate('message'), filtered=locate('filtered');
 const locale=()=>document.documentElement.lang.startsWith('fr')?'fr':'en';
 const tr=()=>copy[locale()];
 status.textContent=tr().loading;
 let m;
 try{
  if(rawText===undefined){
   const response=await fetch(sourceUrl,{credentials:'same-origin'});
   if(!response.ok)throw Error('Source response '+response.status);
   rawText=await response.text();
  }
  m=model(rawText);
 }catch(e){status.textContent=tr().failure;return;}
 const years=m.view().filter((_,i)=>i%2===0).map(r=>r.year).reverse();
 let url='';
 function relabel(){
  const t=tr(), y=year.value||DEFAULT_YEAR;
  scope.options[0].text=t.fed;scope.options[1].text=t.org;
  year.replaceChildren(...years.map(v=>new Option(v+(v===source.partialYear?t.end:''),v)));
  year.value=y;
 }
 function render(){
  const l=locale(),t=tr(), isOrg=scope.value==='organization';
  const p=projection(m,{scope:scope.value,year:year.value,organization:choose.value,query:find.value,locale:l});
  for(const con of root.querySelectorAll('[data-fol-org]'))con.hidden=!isOrg;
  choose.replaceChildren(new Option(t.all,''),...p.options.map(o=>new Option(o[l],o.en)));
  choose.value=p.selected;
  const number=new Intl.NumberFormat(l==='fr'?'fr-CA':'en-CA');
  tbody.innerHTML=p.grid.map(r=>'<tr><th scope="row">'+escape(r.name)+'</th>'+r.values.map(x=>'<td'+(x===null?'':' class="num"')+'>'+escape(x===null?t.missing:number.format(x))+'</td>').join('')+'</tr>').join('');
  results.hidden=p.grid.length===0;
  locate('partial').hidden=year.value!==source.partialYear;
  status.textContent=!p.grid.length?t.noMatches:(!p.forCSV.length?t.noPublished:t.result(p.grid.length));
  filtered.hidden=p.forCSV.length===0;
  if(url){URL.revokeObjectURL(url);url='';}
  if(p.forCSV.length){
   url=URL.createObjectURL(new Blob([m.download(p.forCSV)],{type:'text/csv;charset=utf-8'}));
   filtered.href=url;
   filtered.download='gc-0232-'+(l==='fr'?'premiere-langue-officielle':'first-official-language')+'-'+year.value+'.csv';
  }else filtered.removeAttribute('href');
 }
 relabel();render();locate('filters').hidden=false;
 for(const control of [scope,year,choose])control.addEventListener('change',render);
 find.addEventListener('input',render);
 const observer=new MutationObserver(()=>{relabel();render();});
 observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 return {destroy(){observer.disconnect();if(url)URL.revokeObjectURL(url);}};
}


const root=document.getElementById('gc0232-first-official-language');
if(!root)return;
let loading=false;
const load=async()=>{
 if(loading)return;
 loading=true;
 observer?.disconnect();
 root.classList.add('gc-fol-enabled');
 const button=root.querySelector('[data-fol-load]');
 if(button)button.hidden=true;
 const fallback=root.querySelector('[data-fol-fallback]');
 try{
  const response=await fetch('data/psc/demo_fol.csv?v=fe1e4f8',{credentials:'same-origin',redirect:'error'});
  if(!response.ok)throw Error('Publisher record response '+response.status);
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength!==335062)throw Error('Source changed');
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
  if(digest!==source.sha256)throw Error('Source identity changed');
  const mounted=await mount(root,{rawText:new TextDecoder().decode(bytes)});
  if(!mounted)throw Error('Reader did not initialize');
  if(fallback)fallback.hidden=true;
 }catch(_){
  root.querySelector('[data-fol-message]').textContent=copy[document.documentElement.lang.startsWith('fr')?'fr':'en'].failure;
 }
};
const trigger=root.querySelector('[data-fol-load]');
let observer=null;
if(trigger){trigger.hidden=false; trigger.addEventListener('click',load,{once:true});}
if('IntersectionObserver' in window){
 observer=new IntersectionObserver(rows=>{if(rows.some(r=>r.isIntersecting)){observer.disconnect();load();}},{rootMargin:'200px'});
 observer.observe(root);
}else load();

})();
