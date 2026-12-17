/* GC Equity organization directory. Official roster and datasets are identified separately. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
let lang=new URL(location.href).searchParams.get('lang')||localStorage.getItem('gcEquityLang')||'en';
if(lang!=='fr')lang='en';
const txt={
skip:['Skip to main content','Passer au contenu principal'],home:['Home','Accueil'],data:['Equity data','Données sur l’équité'],staffing:['Staffing','Dotation'],sources:['Sources','Sources'],
title:['Find federal organizations and their data','Trouver les organismes fédéraux et leurs données'],
intro:["Search the Government of Canada's official directory, then see which datasets in this collection provide information about an organization. Being listed does not mean that comparable workforce statistics are available.","Recherchez un organisme dans le répertoire officiel du gouvernement du Canada, puis voyez quelles données publiées sont disponibles dans cette collection. La présence dans le répertoire ne signifie pas que des statistiques comparables sur l’effectif sont accessibles."],
scopeTitle:['Coverage matters.','La portée des données importe.'],
scope:["The government directory includes departments, agencies, Crown corporations, programs and other entities. Treasury Board employment-equity representation tables cover the core public administration, not every entity in the directory. A missing figure is not zero.","Le répertoire comprend des ministères, des organismes, des sociétés d’État, des programmes et d’autres entités. Les tableaux du Conseil du Trésor sur la représentation couvrent l’administration publique centrale, et non toutes les entités du répertoire. Une donnée manquante ne signifie pas zéro."],
official:['Official current federal directory','Répertoire fédéral officiel à jour'],search:['Organization or acronym','Organisme ou sigle'],
filter:['Show organizations','Afficher les organismes'],all:['All directory entries','Toutes les entrées du répertoire'],withdata:['With data in this collection','Avec données dans cette collection'],without:['Without data in these selected sources','Sans données dans les sources retenues'],
rep:['Core public administration representation','Représentation dans l’administration publique centrale'],pses:['2024 employee survey','Sondage auprès des fonctionnaires de 2024'],cta:['Call to Action responses','Réponses à l’Appel à l’action'],snps:['2025 staffing survey','Sondage sur la dotation de 2025'],plans:['2026–27 departmental plans','Plans ministériels 2026-2027'],
csv:['Download CSV','Télécharger CSV'],loading:['Loading the directory…','Chargement du répertoire…'],organization:['Organization','Organisme'],coverage:['Published coverage','Données publiées'],action:['Details','Détails'],
caption:['Federal organizations and available published datasets','Organismes fédéraux et jeux de données publiés disponibles'],
notes:["Reporting years and populations differ. Inclusion in the directory does not imply an employment relationship with the Treasury Board. For the definitive current roster consult the official Government of Canada list.","Les années et populations varient selon la source. Une entrée au répertoire ne signifie pas que le Conseil du Trésor est l’employeur. Consultez le répertoire officiel du gouvernement du Canada pour la liste actuelle."],
compare:['Explore published equity statistics','Explorer les statistiques publiées sur l’équité'],related:['Other federal public service resources','Autres ressources sur la fonction publique fédérale'],
footer:['Independent research resource. Figures and links come from the identified published sources, not from estimates made by this website.','Ressource de recherche indépendante. Les chiffres et liens proviennent des sources publiées indiquées, sans estimation ajoutée par ce site.'],
none:['No data in the selected source files','Aucune donnée dans les fichiers sources retenus'],view:['View sources','Voir les sources'],close:['Close details','Fermer les détails'],
directory:['In the official government directory','Dans le répertoire gouvernemental officiel'],
sourceonly:['Dataset label (not an exact directory entry)','Libellé provenant des données (pas une entrée exacte du répertoire)'],
annual:['CSE 2025–26 annual report','Rapport annuel du CSTC 2025-2026'],cseNote:['CSE appears in the 2024 Public Service Employee Survey, but is not included in the Treasury Board core-public-administration representation table used by this site. CSE publishes separate, more recent figures in its own annual report. Do not treat these as the same reporting population or period.','Le CSTC figure dans le Sondage auprès des fonctionnaires fédéraux de 2024, mais pas dans le tableau de représentation de l’administration publique centrale du Conseil du Trésor utilisé ici. Le CSTC publie des chiffres distincts et plus récents dans son rapport annuel. Ne les confondez pas avec la même population ou période de référence.'],
employees:['Total employees (2025–26 report)','Effectif total (rapport 2025-2026)'],women:['Women','Femmes'],pwd:['Persons with disabilities','Personnes en situation de handicap'],racialized:['Racialized persons','Personnes racisées'],indigenous:['Indigenous persons','Personnes autochtones'],csePub:['CSE annual report, reporting year 2025–26','Rapport annuel du CSTC, exercice 2025-2026'],
psesHar:['2024 survey: reported harassment (Q58)','Sondage 2024 : harcèlement déclaré (Q58)'],psesDisc:['2024 survey: reported discrimination (Q65)','Sondage 2024 : discrimination déclarée (Q65)'],
results:['directory entries shown','entrées du répertoire affichées'],extra:['Additional source-specific labels','Autres libellés des sources'],extraNote:['Some published tables use historical names, combined units or employer labels that are not exact current directory entries. They appear separately below, not as new current federal organizations.','Certains tableaux publiés utilisent des noms historiques, des regroupements ou des noms d’employeurs qui ne correspondent pas exactement au répertoire actuel. Ils sont affichés séparément et ne sont pas considérés comme de nouveaux organismes actuels.']
};
const t=k=>txt[k]?.[lang==='fr'?1:0]||k;
let downloadOutcome=null,dlStatus=null;
function showDownloadStatus(){
 if(downloadOutcome===null)return;
 const btn=$('download');if(!btn)return;
 if(!dlStatus||!dlStatus.isConnected){dlStatus=document.createElement('span');dlStatus.setAttribute('role','status');dlStatus.className='gce-download-status';btn.after(dlStatus);}
 dlStatus.textContent=window.GCEDownloads?window.GCEDownloads.statusText(downloadOutcome?'downloadStarted':'downloadFailed',lang):(lang==='fr'?(downloadOutcome?'Téléchargement commencé.':'Le téléchargement n’a pas pu commencer.'):(downloadOutcome?'Download started.':'The download could not start.'));
}
function labelDownload(){const btn=$('download');if(btn)btn.setAttribute('aria-label',t('csv')+': '+t('caption'));showDownloadStatus();}
const sourceNames={rep:['2025 employment equity representation (CPA)','Représentation en matière d’équité en emploi 2025 (APC)'],pses:['2024 Public Service Employee Survey','Sondage auprès des fonctionnaires de 2024'],cta:['2021–24 Call to Action reporting','Rapports de 2021 à 2024 sur l’Appel à l’action'],snps:['2025 Staffing and Non-Partisanship Survey','Sondage sur la dotation et l’impartialité politique de 2025'],plans:['2026–27 departmental plans','Plans ministériels de 2026-2027'],annual:['2025–26 CSE annual report','Rapport annuel du CSTC de 2025-2026']};
const namesFix={
'departmentoffinancecanada':'financecanadadepartmentof',
'departmentofjusticecanada':'justicecanadadepartmentof',
'officeoftheauditorgeneralofcanada':'auditorgeneralofcanadaofficeofthe',
'officeoftheprivacycommissionerofcanada':'privacycommissionerofcanadaofficeofthe',
'officeoftheinformationcommissionerofcanada':'informationcommissionerofficeofthe',
'officeofthesuperintendentoffinancialinstitutionscanada':'superintendentoffinancialinstitutionscanadaofficeofthe',
'correctionalinvestigatorcanada':'correctionalinvestigatorofficeofthe',
'thecorrectionalinvestigatorcanada':'correctionalinvestigatorofficeofthe',
'officeofthecorrectionalinvestigator':'correctionalinvestigatorofficeofthe',
'royalcanadianmountedpolicepublicserviceemployees':'royalcanadianmountedpolice',
'officeofthechiefelectoralofficer':'electionscanada',
'nationalfilmboardofcanada':'nationalfilmboard',
'naturalsciencesandengineeringresearchcouncilofcanada':'naturalsciencesandengineeringresearchcanada',
'canadiantransportationaccidentinvestigationandsafetyboard':'transportationsafetyboardofcanada',
'canadianradiotelevisionandtelecommunicationscommission':'canadianradiotelevisionandtelecommunicationscommission'
};
const getKey=s=>namesFix[norm(s)]||norm(s);
// Existing site acronyms, mapped only to exact current official directory identities.
const knownAcronyms=new Map([
 ['dfo','Fisheries and Oceans Canada'],
 ['mpo','Fisheries and Oceans Canada'],
 ['isc','Indigenous Services Canada'],
 ['sac','Indigenous Services Canada'],
 ['dnd','National Defence'],
 ['mdn','National Defence'],
 ['cra','Canada Revenue Agency'],
 ['arc','Canada Revenue Agency'],
 ['cbsa','Canada Border Services Agency'],
 ['asfc','Canada Border Services Agency'],
 ['psc','Public Service Commission of Canada'],
 ['cfp','Public Service Commission of Canada'],
 ['cse','Communications Security Establishment Canada'],
 ['cstc','Communications Security Establishment Canada']
]);
const load=p=>fetch(p,{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(p+': '+r.status);return r.json()});
let models=[],rows=[],extras=[],entries=new Map(),byKey=new Map(),visible=[],selected=null;
function add(name,langName,flag,url,extraMeta){
 if(!name||['Public Service','Micro-organizations combined','Total','Public Service (Canada)','Youth'].includes(name))return;
 const key=getKey(name);let rec=byKey.get(key);
 if(!rec){rec={name,fr:langName||'',official:false,flags:{},links:{},meta:{}};byKey.set(key,rec);extras.push(rec);}
 if(langName&&!rec.fr)rec.fr=langName;
 if(flag){rec.flags[flag]=true;rec.links[flag]=url||rec.links[flag]||'';if(extraMeta)rec.meta[flag]=extraMeta}
}
function urlFor(k,m,item){
 if(k==='rep')return 'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/employment-equity-demographic-snapshot-2024-2025.html';
 if(k==='pses')return m.sources.psesData||m.sources.pses;
 if(k==='cta')return 'call-to-action.html?org='+encodeURIComponent(item.id)+'#record';
 if(k==='snps')return 'data/snps-2025-by-organization.json';
 if(k==='plans')return 'departmental-plans-2026-27/index.html';
 return '';
}
function renderLang(){
 const iscProfile=document.querySelector('#static-org-directory a[data-isc-profile]');
 if(iscProfile){const u=new URL('isc/',location.href);u.searchParams.set('lang',lang);iscProfile.href=u.href;}
 document.documentElement.lang=lang;
 try{localStorage.setItem('gcEquityLang',lang);}catch{}
 const url=new URL(location.href);url.searchParams.set('lang',lang);if(url.href!==location.href)history.replaceState(history.state,'',url);
 document.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=t(el.dataset.i18n)});
 labelDownload();
 $('lang').textContent=lang==='fr'?'English':'Français';
 $('official').href=lang==='fr'?'https://www.canada.ca/fr/gouvernement/min.html':'https://www.canada.ca/en/government/dept.html';
 $('q').placeholder=lang==='fr'?'p. ex. CSTC ou Centre de la sécurité des télécommunications':'e.g., CSE or Communications Security Establishment';
 render();
}
window.gcSetLang=next=>{lang=next==='fr'?'fr':'en';renderLang();};
const label=r=>lang==='fr'&&r.fr?r.fr:r.name;
const any=r=>Object.values(r.flags).some(Boolean);
// Resolve only already-authored profile links; never guess a route from a name.
const profileRoutes=new Map(),ambiguousProfiles=new Set();
for(const a of document.querySelectorAll('#static-org-directory details li > a[href]')){
 const names=[a.firstChild?.textContent?.replace(/\s*\/\s*$/,'').trim(),a.querySelector('[lang="fr"]')?.textContent?.trim()];
 for(const name of names.filter(Boolean)){const key=getKey(name),path=a.getAttribute('href');if(profileRoutes.has(key)&&profileRoutes.get(key)!==path)ambiguousProfiles.add(key);else profileRoutes.set(key,path)}
}
function profileHref(r){for(const name of [r.name,r.fr].filter(Boolean)){const key=getKey(name);if(ambiguousProfiles.has(key)||!profileRoutes.has(key))continue;const u=new URL(profileRoutes.get(key),location.href);u.searchParams.set('lang',lang);return u.href}return ''}
const pageSize=25;let page=0,lastFilter='';
function render(){
 if(!rows.length)return;
 const q=norm($('q').value),cat=$('category').value;
 const acronym=knownAcronyms.get(q);
 const hits=r=>(acronym?(r.official&&r.name===acronym):(!q||norm(r.name).includes(q)||norm(r.fr).includes(q)))&&
 (cat==='all'||cat==='data'&&any(r)||cat==='nodata'&&!any(r)||r.flags[cat]);
 visible=rows.filter(hits).sort((a,b)=>label(a).localeCompare(label(b),lang));
 const extended=extras.filter(r=>!r.official&&hits(r)).sort((a,b)=>label(a).localeCompare(label(b),lang));
 $('count').textContent=visible.length+' '+t('results')+' ('+rows.length+' '+(lang==='fr'?'au répertoire':'in the directory')+').';
 const show=(r)=>{const url=profileHref(r),name=h(label(r)),profile=url?'<a class="org-profile-link" href="'+h(url)+'">'+name+'</a>':name;return '<tr><th scope="row">'+profile+(!r.official?'<div class="small">'+h(t('sourceonly'))+'</div>':'')+'</th><td>'+(Object.keys(r.flags).length?Object.keys(r.flags).map(k=>'<span class="pill">'+h(sourceNames[k]?.[lang==='fr'?1:0]||k)+'</span>').join(''):'<span class="small">'+h(t('none'))+'</span>')+'</td><td><button type="button" data-org="'+h(r.name)+'">'+h(t('view'))+'</button></td></tr>'};
 const filterKey=q+'|'+cat+'|'+lang;if(filterKey!==lastFilter){page=0;lastFilter=filterKey}
 const all=[...visible,...extended],pages=Math.max(1,Math.ceil(all.length/pageSize));page=Math.min(page,pages-1);
 $('rows').innerHTML=all.slice(page*pageSize,(page+1)*pageSize).map(show).join('');
 let pager=$('org-directory-pager');if(!pager){pager=document.createElement('div');pager.id='org-directory-pager';pager.className='org-directory-pager';$('rows').closest('.table-wrap').after(pager)}
 const fr=lang==='fr';pager.replaceChildren();
 const button=(text,delta,disabled)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.disabled=disabled;b.addEventListener('click',()=>{page+=delta;render();$('count').scrollIntoView({block:'start'})});return b};
 const status=document.createElement('span');status.textContent=(fr?'Page ':'Page ')+(page+1)+' / '+pages+' · '+all.length+(fr?' résultats':' results');
 pager.append(button(fr?'Précédente':'Previous',-1,page===0),status,button(fr?'Suivante':'Next',1,page>=pages-1));pager.hidden=pages<=1;
 if(!visible.length&&!extended.length)$('rows').innerHTML='<tr><td colspan="3">'+(lang==='fr'?'Aucun résultat.':'No matches.')+'</td></tr>';
 if(selected){const rec=byKey.get(getKey(selected));if(rec)detail(rec);}
}
function detail(r){
 selected=r.name;
 const d=$('details'), links=Object.keys(r.flags).map(k=>'<li><a href="'+h(r.links[k])+'" target="_blank" rel="noopener noreferrer">'+h(sourceNames[k]?.[lang==='fr'?1:0]||k)+'</a></li>').join('');
 let extra='';
 if(r.name==='Communications Security Establishment Canada'){
  const m=models[0],q=m?.PSES_DEPT?.['Communications Security Establishment Canada'];
  extra='<p>'+h(t('cseNote'))+'</p><h3>'+h(t('csePub'))+'</h3><dl>'+[['employees','4,178'],['women','33.9%'],['pwd','14.1%'],['racialized','17.9%'],['indigenous','2.6%']].map(([k,v])=>'<dt>'+h(t(k))+'</dt><dd>'+h(v)+'</dd>').join('')+'</dl>';
  if(q)extra+='<p><strong>'+h(t('psesHar'))+': </strong>'+h(String(q.Q58??'n/a'))+'%; <strong>'+h(t('psesDisc'))+': </strong>'+h(String(q.Q65??'n/a'))+'%.</p>';
  extra+='<p><a href="https://www.cse-cst.gc.ca/en/accountability/transparency/reports/communications-security-establishment-canada-annual-report-2025-2026" target="_blank" rel="noopener noreferrer">'+h(t('annual'))+'</a></p>';
 }
 d.innerHTML='<div class="actions" style="justify-content:space-between;align-items:center"><h2>'+h(label(r))+'</h2><button type="button" id="close">'+h(t('close'))+'</button></div>'+
 '<p class="small">'+h(r.official?t('directory'):t('sourceonly'))+'</p>'+(profileHref(r)?'<p><a class="button primary" href="'+h(profileHref(r))+'">'+h(lang==='fr'?'Ouvrir le profil complet':'Open full organization profile')+'</a></p>':'')+extra+
 (links?'<h3>'+h(t('coverage'))+'</h3><ul>'+links+'</ul>':'<p>'+h(t('none'))+'</p>')+
 '<p class="small">'+h(t('scope'))+'</p>';
 $('close').addEventListener('click',()=>{d.innerHTML='';selected=null;});
 d.scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}
function csv(){
 const headers=['Government of Canada directory entry','Name (French where available)','2025 CPA representation','2024 PSES','2021-24 Call to Action','2025 staffing survey','2026-27 departmental plan','CSE annual report'];
 const arr=[headers,...visible.map(r=>[r.name,r.fr||'',...['rep','pses','cta','snps','plans','annual'].map(k=>r.flags[k]?'Yes':'No')])];
 const line=r=>r.map(s=>'"'+String(s).replace(/"/g,'""')+'"').join(',');
 const text='\ufeff'+arr.map(line).join('\r\n');
 const name='GC-Equity-Federal-Organizations.csv';
 let ok=window.GCEDownloads?window.GCEDownloads.downloadText(name,text,'text/csv;charset=utf-8'):undefined;
 if(ok===undefined){
  try{
   const blob=new Blob([text],{type:'text/csv;charset=utf-8'});
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
   ok=true;
  }catch{ok=false;}
 }
 downloadOutcome=ok;showDownloadStatus();
}
async function init(){
 try{
  const [m,d,c,s]=await Promise.all([load('assets/workspace-data.json'),load('assets/federal-organizations-2026-10-15.json'),load('data/call-to-action-comparisons.json'),load('data/snps-2025-by-organization.json')]);
  models=[m,d,c,s];
  for(const name of d.organizations){if(name==='Youth')continue;const rec={name,fr:m.DEPT_FR?.[name]||'',official:true,flags:{},links:{},meta:{}};rows.push(rec);byKey.set(getKey(name),rec);}
  m.DEPTS.forEach(x=>add(x[0],m.DEPT_FR?.[x[0]],'rep',urlFor('rep',m)));
  Object.keys(m.PSES_DEPT||{}).forEach(name=>add(name,m.DEPT_FR?.[name],'pses',urlFor('pses',m)));
  for(const item of c.organizations||[])add(item.name_en,item.name_fr,'cta',urlFor('cta',m,item));
  for(const [name,x] of Object.entries(s.orgs||{}))add(name,x.fr,'snps',urlFor('snps',m));
  for(const x of m.plans||[])add(x.name,m.DEPT_FR?.[x.name],'plans',urlFor('plans',m));
  add('Communications Security Establishment Canada','Centre de la sécurité des télécommunications Canada','annual','https://www.cse-cst.gc.ca/en/accountability/transparency/reports/communications-security-establishment-canada-annual-report-2025-2026');
  extras=extras.filter(x=>!x.official);
  const urlQ=new URLSearchParams(location.search).get('q');
  if(urlQ)$('q').value=urlQ;
  renderLang();
  document.querySelector('#rows').addEventListener('click',e=>{const b=e.target.closest('[data-org]');if(b){const rec=byKey.get(getKey(b.dataset.org));if(rec)detail(rec);}});
  const renderFiltered=()=>{if(selected!==null){selected=null;$('details').innerHTML='';}render();};
  $('q').addEventListener('input',renderFiltered);$('category').addEventListener('change',renderFiltered);$('download').addEventListener('click',csv);
  $('filters').addEventListener('submit',e=>e.preventDefault());
  if(urlQ){const acronym=knownAcronyms.get(norm(urlQ));const r=acronym?rows.find(row=>row.name===acronym):byKey.get(getKey(urlQ));if(r)detail(r);}
 }catch(err){$('count').textContent=(lang==='fr'?'Impossible de charger les fichiers du répertoire. ':'Could not load the directory files. ')+err.message;}
}
$('lang').addEventListener('click',()=>{lang=lang==='fr'?'en':'fr';renderLang();});
renderLang();
init();
})();
