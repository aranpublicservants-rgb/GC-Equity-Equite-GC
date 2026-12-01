/* Shared bilingual navigation; no external dependencies or tracking. */
(function(){
'use strict';
const script=document.currentScript;if(!script)return;
const base=new URL('./',script.src);
const fr=()=>document.documentElement.lang.toLowerCase().startsWith('fr');
const L=(en,f)=>fr()?f:en;
const route=(path,hash='')=>{const u=new URL(path,base);u.searchParams.set('lang',fr()?'fr':'en');u.hash=hash;return u.href;};
const el=(tag,txt,parent)=>{const n=document.createElement(tag);if(txt)n.textContent=txt;if(parent)parent.append(n);return n;};
function mount(){
 if(!document.body||document.getElementById('gce-global-shell'))return;
 const bar=el('header');bar.id='gce-global-shell';bar.className='gce-global-shell';
 const inner=el('div','',bar);inner.className='gce-global-inner';
 const brand=el('a','',inner);brand.className='gce-global-brand';
 const nav=el('nav','',inner);
 const items=[['index.html','department-data','Departments and agencies','Ministères et organismes'],['index.html','equity-groups','Equity groups','Groupes visés par l’équité'],['index.html','equity-data','Equity across the public service','Équité dans la fonction publique']];
 const links=items.map(()=>el('a','',nav));
 // For the two directories, adopt the actual local switch instead of duplicating it.
 const relative=location.pathname.slice(base.pathname.length).replace(/index\.html$/,'');
 const simpleSwitches={'website-directory/':'lang','companion-sites/':'lang-switch','resource-library/':'lang','youth-and-students/':'lang','accessibility-inclusion/':'switch-language','evidence-review.html':'language-switch','organizations.html':'lang'};
 const adopted=simpleSwitches[relative]?document.getElementById(simpleSwitches[relative]):null;
 const language=adopted||el('button','',inner);if(adopted)inner.append(adopted);
 language.type='button';language.classList.add('gce-global-language');language.hidden=!adopted;
 function nativeLanguage(){
  const other=fr()?'en':'fr',pair=fr()?['#enLang','#enBtn']:['#frLang','#frBtn'];
  const selectors=[...pair,'[data-lang-btn="'+other+'"]','#gcw-lang','#lang-switch','#language','#switch-language','#language-switch','#langbtn','#switch','#lang','a[hreflang="'+other+'"]'];
  for(const sel of selectors){for(const candidate of document.querySelectorAll(sel)){if((bar.contains(candidate)&&!candidate.matches('[data-gce-language-proxy]'))||!candidate.matches('button,a[href]')||(!candidate.matches('[data-gce-language-proxy]')&&(candidate.closest('[hidden]')||!candidate.getClientRects().length))||candidate.disabled)continue;
   const declared=candidate.getAttribute('hreflang')||candidate.getAttribute('lang');
   if(declared&&declared.toLowerCase().slice(0,2)!==other)continue;
   if(candidate.tagName==='A'){try{const u=new URL(candidate.href);if(u.origin!==location.origin||!u.pathname.startsWith(base.pathname))continue;}catch{continue;}}
   return candidate;
  }}return null;
 }
 if(!adopted)language.addEventListener('click',()=>{const candidate=nativeLanguage();if(candidate)candidate.click();});
 const main=document.querySelector('main,[role="main"]');
 const targetId=main?(main.id||(main.id='gce-global-main')):'';
 const existing=[...document.querySelectorAll('a.skip-link,a.gcw-skip,a.gce-global-skip,a.skip,a#skip')].filter(a=>a.getAttribute('href')==='#'+targetId);
 const skip=existing.find(a=>a.id==='skip')||existing[0]||el('a','');
 skip.classList.remove('skip');skip.classList.add('gce-global-skip');skip.dataset.gcePrimarySkip='1';skip.removeAttribute('hidden');skip.tabIndex=0;
 for(const duplicate of existing)if(duplicate!==skip)duplicate.remove();
 let extra=null;const extraTarget=document.getElementById('org-search')||document.getElementById('trk-search');
 if(extraTarget){extra=el('a','');extra.className='gce-global-skip';extra.dataset.gceSkipExtra='1';extra.href='#'+extraTarget.id;}
 const note=el('p','',bar);note.className='gce-global-note';
 function refresh(){
  brand.textContent=L('GC Equity / Équité-GC','Équité-GC / GC Equity');brand.href=route('index.html');brand.setAttribute('aria-label',L('GC Equity / Équité-GC home page','Équité-GC / GC Equity, page d’accueil'));
  nav.setAttribute('aria-label',L('GC Equity site navigation','Navigation du site Équité-GC'));
  for(let i=0;i<items.length;i++){const [path,hash,en,f]=items[i],a=links[i];a.textContent=L(en,f);a.href=route(path,hash);const u=new URL(a.href);const current=location.pathname.replace(/index\.html$/,'');const next=u.pathname.replace(/index\.html$/,'');if(next===current&&hash===location.hash.slice(1))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
  const target=nativeLanguage();language.hidden=!adopted&&!target;language.textContent=L('Français','English');language.lang=fr()?'en':'fr';language.setAttribute('aria-label',L('Lire cette page en français','Read this page in English'));
  skip.textContent=L('Skip to main content','Passer au contenu principal');
  if(extra)extra.textContent=extraTarget.id==='org-search'?L('Skip to department picker','Passer au choix du ministère ou de l’organisme'):L('Skip to filters','Passer aux filtres');
  note.textContent=L('Independent resource based on published information. Not an official Government of Canada website.','Ressource indépendante fondée sur des renseignements publiés. Ce site n’est pas un site officiel du gouvernement du Canada.');
 }
 if(main){skip.href='#'+targetId;main.setAttribute('tabindex','-1');main.classList.add('gce-skip-target');}else skip.hidden=true;
 document.body.prepend(bar);if(main){document.body.prepend(skip);if(extra)skip.after(extra);}refresh();
 // A second page script may prepend a workspace header after this shared shell.
 // Preserve a single first keyboard stop without a positive tabindex.
 if(main){const firstSkip=()=>{if(document.body.firstElementChild!==skip)document.body.prepend(skip);};const watcher=new MutationObserver(firstSkip);watcher.observe(document.body,{childList:true});firstSkip();}
 function activateSkip(e){const a=e.target.closest?.('a[data-gce-primary-skip],a[data-gce-skip-extra]');if(!a||e.type==='keydown'&&e.key!=='Enter')return;const target=document.getElementById(a.getAttribute('href').slice(1));if(!target)return;e.preventDefault();e.stopImmediatePropagation();if(a.hasAttribute('data-gce-primary-skip'))target.setAttribute('tabindex','-1');target.scrollIntoView({block:a.hasAttribute('data-gce-primary-skip')?'start':'center',behavior:'instant'});target.focus({preventScroll:true});}
 document.addEventListener('keydown',activateSkip,true);document.addEventListener('click',activateSkip,true);
 new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 window.addEventListener('hashchange',refresh);
 window.dispatchEvent(new Event('gce-shell-ready'));refresh();
}
// The tracker displays both languages together. Name generic source links by the
// actual row, reporting context and linked document, without changing destinations.
function nameTrackerSources(){
 if(!document.getElementById('trk-search'))return;
 if(location.pathname.includes('/employee-networks/support-tracker/')&&!document.getElementById('gce-cta-network-link')){
  const p=el('p');p.id='gce-cta-network-link';p.className='gce-evidence-next';
  const a=el('a','',p);const refresh=()=>{a.textContent=L('Compare the same 2024 Call to Action self-assessments with organization-wide results','Comparer les mêmes autoévaluations de 2024 de l’appel à l’action aux résultats de l’ensemble de l’organisme');a.href=route('call-to-action.html','record');};refresh();
  const main=document.querySelector('main');if(main){const heading=main.querySelector('h1,h2');if(heading)heading.after(p);else main.prepend(p);new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});}
 }
 const links=[...document.querySelectorAll('main a[href]')].filter(a=>/^(?:sources?|sourcesources?|sourcessources?)$/i.test(a.textContent.replace(/\s+/g,'')));
 const used=new Map();
 const tidy=v=>String(v||'').replace(/\s+/g,' ').trim();
 for(const a of links){
  const row=a.closest('tr'),table=a.closest('table'),section=a.closest('section,article,.org');
  const header=row?.querySelector('th[scope="row"],th')||row?.cells?.[0];
  const period=row?.cells?.[1];
  const context=tidy(header?.innerText||section?.querySelector('h2,h3,h4')?.innerText||table?.caption?.innerText||'');
  const detail=period&&period!==header?tidy(period.innerText).slice(0,180):'';
  const dest=new URL(a.href);const documentId=dest.hostname+dest.pathname;
  // Source is the same word in both official languages. Use one visible label
  // rather than two identical words separated by a line break. Keep context.
  const compact=a.textContent.replace(/\s+/g,'');
  if(/^(source|sources)\1$/i.test(compact))a.textContent=/^sources/i.test(compact)&&compact.toLowerCase()==='sourcessources'?'Sources':'Source';
  const label=[tidy(a.innerText||a.textContent),context,detail,documentId].filter(Boolean).join(': ');
  const ordinal=(used.get(label)||0)+1;used.set(label,ordinal);
  a.setAttribute('aria-label',label+(ordinal>1?' ('+ordinal+')':''));
 }
 const count=document.getElementById('trk-count');if(count){count.setAttribute('role','status');count.setAttribute('aria-live','polite');}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',nameTrackerSources,{once:true});else nameTrackerSources();
// Source lines under tables: show the date modified recorded for the official source
// (data/source-dates.json, refreshed by the weekly source check).
let sourceDates=null;
function annotateSources(root){
 if(!sourceDates)return;
 root.querySelectorAll('.source a[href], .source-line a[href], .factsource a[href], .smallsource a[href]').forEach(a=>{
  if(a.dataset.gceDated)return;const key=a.href.split('#')[0].replace(/\/$/,'');const date=sourceDates[key];a.dataset.gceDated='1';if(!date)return;
  const s=document.createElement('span');s.className='gce-source-date';s.dataset.gceDate=date;
  const set=()=>{s.textContent=fr()?' (date de modification à la source : '+date+')':' (date modified at source: '+date+')';};set();
  new MutationObserver(set).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});a.after(s);});
}
let datesRequested=false;
function loadSourceDates(){
 if(datesRequested)return;
 if(!document.querySelector('.source a[href], .source-line a[href], .factsource a[href], .smallsource a[href]'))return;
 datesRequested=true;
 fetch(new URL('data/source-dates.json',base)).then(r=>r.ok?r.json():null).then(d=>{if(!d)return;sourceDates={};for(const x of d.sources||[])if(x.url&&x.checked)sourceDates[x.url.replace(/\/$/,'')]=x.checked;annotateSources(document);
  new MutationObserver(m=>{for(const r of m)for(const n of r.addedNodes)if(n.nodeType===1)annotateSources(n);}).observe(document.body,{childList:true,subtree:true});}).catch(()=>{});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(loadSourceDates,0),{once:true});else setTimeout(loadSourceDates,0);
let sourceWatch=new MutationObserver(()=>{if(!sourceDates&&document.querySelector('.source a[href]')){sourceWatch.disconnect();loadSourceDates();}});
if(document.documentElement)sourceWatch.observe(document.documentElement,{childList:true,subtree:true});
// Preserve the active language for ordinary footer navigation. Keep intentional
// language links, downloads, external publishers and same-page fragments intact.
const footerFrench={'communities/indigenous/':'communities/indigenous/fr.html','career-development/':'career-development/index-fr.html','racism-hazard-prevention/':'racism-hazard-prevention/index-fr.html','recourse/':'recourse/fr/'};
function localizeFooterLink(a){
 if(!a||a.hasAttribute('download')||a.hasAttribute('hreflang')||a.getAttribute('href')?.startsWith('#'))return;
 const href=a.getAttribute('href');if(!href)return;
 let u;try{u=new URL(href,location.href)}catch{return}
 const lang=fr()?'fr':'en';
 if(u.origin===base.origin&&u.pathname.startsWith(base.pathname)){
  let rel=u.pathname.slice(base.pathname.length);
  if(rel&&!rel.endsWith('/')&&!rel.endsWith('.html'))return;
  for(const [en,f] of Object.entries(footerFrench)){if(rel===en||rel===f||rel===en+'index.html'||rel===f+'index.html'){u.pathname=new URL(lang==='fr'?f:en,base).pathname;break}}
  u.searchParams.set('lang',lang);
 }else if(u.origin==='https://aranpublicservants-rgb.github.io'&&['/aran-raar/','/aran-raar/index.html','/aran-raar/fr.html'].includes(u.pathname)){
  u.pathname=lang==='fr'?'/aran-raar/fr.html':'/aran-raar/';
 }else return;
 if(a.href!==u.href)a.href=u.href;
}
function localizeFooters(){document.querySelectorAll('footer a[href]').forEach(localizeFooterLink)}
function watchFooters(){localizeFooters();new MutationObserver(localizeFooters).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});new MutationObserver(records=>{if(records.some(r=>r.target.closest?.('footer')||[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('footer')||n.querySelector('footer')))))localizeFooters()}).observe(document.body,{subtree:true,childList:true});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watchFooters,{once:true});else watchFooters();
document.addEventListener('click',e=>localizeFooterLink(e.target.closest?.('footer a[href]')),true);
// Contextual links answer the next question inside the existing evidence section.
// These are not another site menu. Each row names a verified destination and its purpose.
const contextualLinks={
 'women-femmes/':[
  ['intersections','racialized-racises/#intersections',null,'Compare the published intersections for racialized employees','Comparer les intersections publiées pour les employés racisés'],
  ['intersections','pride-fierte/#int-pses',null,'Explore the separate Pride intersectional survey results','Explorer les résultats intersectionnels distincts du sondage sur la Fierté'],
  ['careers','career-development/#mobility','career-development/index-fr.html#mobility','Find career mobility guidance','Consulter les conseils sur la mobilité professionnelle'],
  ['pay','systemic-change/department-evidence-explorer/?lens=pay',null,'Explore departmental pay comparisons','Explorer les comparaisons de rémunération ministérielles'],
  ['branches','branch-equity.html#q65-comparisons',null,'Compare reported discrimination across departments and branches','Comparer la discrimination déclarée entre ministères et directions']
 ],
 'pride-fierte/':[
  ['int-pses','racialized-racises/#groups',null,'Explore the broader published racial-group results separately','Explorer séparément les résultats publiés plus larges selon le groupe racial'],
  ['int-pses','communities/indigenous/#view-subgroups','communities/indigenous/fr.html#subgroups','Explore First Nations, Inuit and Métis evidence separately','Explorer séparément les données sur les Premières Nations, les Inuit et les Métis'],
  ['what','barrier-comparisons/#en-q72','barrier-comparisons/#fr-q72','Compare published satisfaction with racism complaint handling by organization','Comparer la satisfaction publiée concernant le traitement des plaintes de racisme par organisme'],
  ['staffing','staffing.html',null,'Consult the broader Public Service Commission staffing datasets','Consulter les jeux de données plus larges de la Commission de la fonction publique sur la dotation'],
  ['branches','index.html?orgTopic=branches#department-data',null,'Open the department-specific branch explorer','Ouvrir l’explorateur des directions par ministère'],
  ['gaps','data-coverage.html',null,'Review the wider collection’s data coverage and limitations','Examiner la couverture et les limites de la collection élargie']
 ],
 'racialized-racises/':[
  ['groups','communities/black/',null,'Explore the dedicated evidence on Black public servants','Explorer les données consacrées aux fonctionnaires noirs'],
  ['intersections','women-femmes/#intersections',null,'Explore women’s intersectional evidence','Explorer les données intersectionnelles sur les femmes'],
  ['careers','career-development/#mobility','career-development/index-fr.html#mobility','Find career mobility guidance','Consulter les conseils sur la mobilité professionnelle'],
  ['audit','call-to-action.html#record',null,'Review organizations’ published Call to Action records separately','Examiner séparément les dossiers publiés des organismes concernant l’appel à l’action'],
  ['pay','systemic-change/department-evidence-explorer/?lens=pay',null,'Explore departmental pay comparisons','Explorer les comparaisons de rémunération ministérielles']
 ],
 'communities/indigenous/':[
  ['view-subgroups','pride-fierte/#int-pses',null,'Explore separately reported 2SLGBTQIA+ results by Indigenous group','Explorer les résultats distincts publiés pour les personnes 2ELGBTQIA+ selon le groupe autochtone'],
  ['view-staffing','systemic-change/hr-process-toolkit/#barriers',null,'Review potential barriers in staffing processes','Examiner les obstacles possibles dans les processus de dotation'],
  ['view-scan','racism-hazard-prevention/#assess','racism-hazard-prevention/index-fr.html#assess','Review how to identify and assess workplace risks','Examiner comment identifier et évaluer les risques au travail'],
  ['view-request','source-access.html',null,'Check what complete public data files are already available','Vérifier quels fichiers de données publiques complets sont déjà disponibles']
 ],
 'communities/indigenous/fr.html':[
  ['subgroups','pride-fierte/#int-pses',null,'Explore separately reported 2SLGBTQIA+ results by Indigenous group','Explorer les résultats distincts publiés pour les personnes 2ELGBTQIA+ selon le groupe autochtone'],
  ['staff','systemic-change/hr-process-toolkit/#barriers',null,'Review potential barriers in staffing processes','Examiner les obstacles possibles dans les processus de dotation'],
  ['scan','racism-hazard-prevention/#assess','racism-hazard-prevention/index-fr.html#assess','Review how to identify and assess workplace risks','Examiner comment identifier et évaluer les risques au travail'],
  ['request','source-access.html',null,'Check what complete public data files are already available','Vérifier quels fichiers de données publiques complets sont déjà disponibles']
 ],
 'communities/black/':[
  ['black-evidence-actions','racialized-racises/#groups',null,'Put the dedicated Black employee evidence beside the broader racial-group results','Mettre les données consacrées aux employés noirs en regard des résultats des autres groupes raciaux'],
  ['black-evidence-actions','career-development/#mobility','career-development/index-fr.html#mobility','Find practical career mobility guidance','Consulter les conseils pratiques sur la mobilité professionnelle']
 ],
 'barrier-comparisons/':[
  ['en-rep-w','women-femmes/#departments',null,'Explore the detailed results for women by department','Explorer les résultats détaillés concernant les femmes par ministère'],
  ['fr-rep-w','women-femmes/#departments',null,'Explore the detailed results for women by department','Explorer les résultats détaillés concernant les femmes par ministère'],
  ['en-rep-i','communities/indigenous/#view-representation','communities/indigenous/fr.html#representation','Explore Indigenous representation, including population definitions','Explorer la représentation autochtone, y compris les définitions de la population'],
  ['fr-rep-i','communities/indigenous/#view-representation','communities/indigenous/fr.html#representation','Explore Indigenous representation, including population definitions','Explorer la représentation autochtone, y compris les définitions de la population'],
  ['en-rep-d','accessibility-inclusion/disability-data.html',null,'Explore the dedicated disability evidence','Explorer les données consacrées aux personnes en situation de handicap'],
  ['fr-rep-d','accessibility-inclusion/disability-data.html',null,'Explore the dedicated disability evidence','Explorer les données consacrées aux personnes en situation de handicap'],
  ['en-rep-v','racialized-racises/#representation',null,'Explore representation and racial-group breakdowns','Explorer la représentation et les ventilations selon le groupe racial'],
  ['fr-rep-v','racialized-racises/#representation',null,'Explore representation and racial-group breakdowns','Explorer la représentation et les ventilations selon le groupe racial']
 ],
 'call-to-action.html':[
  ['record','systemic-change/commitments-tracker/#responses',null,'Follow responses to recommendations using the accountability tracker','Suivre les réponses aux recommandations au moyen du suivi de la responsabilisation']
 ],
 'accessibility-inclusion/':[
  ['oag-audit-en','duty-to-accommodate/#compare',null,'Compare the separate published accommodation survey measures','Comparer les indicateurs distincts du sondage sur les mesures d’adaptation'],
  ['oag-audit-fr','duty-to-accommodate/#compare',null,'Compare the separate published accommodation survey measures','Comparer les indicateurs distincts du sondage sur les mesures d’adaptation']
 ]
};
function addContextualLinks(){
 const rel=location.pathname.slice(base.pathname.length).replace(/index\.html$/,'');
 const entries=contextualLinks[rel];if(!entries)return;
 const main=document.querySelector('main');if(!main)return;
 const key=u=>{u=new URL(u,base);u.searchParams.delete('lang');return u.pathname.replace(/index\.html$/,'')+u.search+u.hash;};
 function refresh(){
  for(const [id,enPath,frPath,enLabel,frLabel] of entries){
   const host=document.getElementById(id);if(!host)continue;
   const french=id.startsWith('fr-')||id.endsWith('-fr')||(!id.startsWith('en-')&&!id.endsWith('-en')&&fr());
   const target=new URL(french&&frPath?frPath:enPath,base);target.searchParams.set('lang',french?'fr':'en');
   const marker=id+'|'+enPath;let p=[...host.querySelectorAll('[data-gce-related]')].find(n=>n.dataset.gceRelated===marker);
   if(!p){
    if([...host.querySelectorAll('a[href]')].some(a=>key(a.href)===key(target)))continue;
    p=el('p');p.dataset.gceRelated=marker;p.className='gce-related-evidence';
    const a=el('a','',p);
    const heading=host.querySelector(':scope > h2,:scope > h3,:scope > h4');
    if(heading){let at=heading;while(at.nextElementSibling?.classList.contains('gce-related-evidence'))at=at.nextElementSibling;at.after(p);}else host.append(p);
   }
   const a=p.querySelector('a'),label=french?frLabel:enLabel;
   if(a.href!==target.href)a.href=target.href;
   if(a.textContent!==label)a.textContent=label;
  }
 }
 refresh();
 new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 if(rel==='communities/black/')new MutationObserver(refresh).observe(main,{childList:true,subtree:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addContextualLinks,{once:true});else addContextualLinks();

// Carry the chosen organization and employee group to the tools that accept them.
const CARRY=/(?:^|\/)(?:index\.html|where-data-agree\.html)?$/;
function carry(event){
 const a=event.target.closest&&event.target.closest('a[href]');if(!a||a.target==='_blank'||a.hasAttribute('download'))return;
 const here=new URL(location.href),org=here.searchParams.get('org')||here.searchParams.get('dept'),group=here.searchParams.get('group');
 if(!org&&!group)return;
 let u;try{u=new URL(a.href);}catch{return;}
 if(u.origin!==location.origin||!u.pathname.startsWith(base.pathname)||!CARRY.test(u.pathname.slice(base.pathname.length)))return;
 // An explicit public-service-wide destination must not inherit a department.
 // Keep this separate from links to department views and compatible data tools.
 const relative=u.pathname.slice(base.pathname.length);
 if((relative===''||relative==='index.html')&&['#equity-data','#equity-groups'].includes(u.hash))return;
 if(u.pathname===here.pathname)return;
 if(org&&!u.searchParams.has('org')&&!u.searchParams.has('dept'))u.searchParams.set('org',org);
 if(group&&group!=='all'&&!u.searchParams.has('group'))u.searchParams.set('group',group);
 a.href=u.href;
}
document.addEventListener('click',carry,true);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();

/* Common chart explorer on every page with the shared site shell. */
(()=>{const current=document.currentScript;if(!current?.src||document.querySelector('script[data-gce-visuals]')||window.GCEquityVisuals)return;const script=document.createElement('script');script.src=new URL('assets/data-visuals.js?v=20261127-legend-2',current.src).href;script.dataset.gceVisuals='true';script.defer=true;document.head.append(script);})();

/* Lazy department-specific employee survey explorer. Original evidence sections remain intact. */
(()=>{const current=document.currentScript;if(!current?.src)return;const init=()=>{if(!document.querySelector('#experience,#experience-fr')||document.querySelector('script[data-gce-pses-explorer]'))return;const script=document.createElement('script');script.src=new URL('assets/pses-explorer.js?v=20261127-1',current.src).href;script.dataset.gcePsesExplorer='1';script.defer=true;document.head.append(script);};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();})();

/* Readable native options and full keyboard/touch question menus, plus consolidated staffing evidence. */
(()=>{const current=document.currentScript;if(!current?.src)return;for(const file of ['gc-option-descriptions.js','gc-staffing-explorer.js']){if(document.querySelector('script[data-gce-extension="'+file+'"]'))continue;const script=document.createElement('script');script.src=new URL(file+'?v=20261127-1',current.src).href;script.dataset.gceExtension=file;script.defer=true;document.head.append(script);}})();
