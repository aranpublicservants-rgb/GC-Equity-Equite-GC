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
 // The historical tracker is deliberately bilingual, with original-language
 // source extracts. Localize the interface, not the underlying evidence.
 const tracker=!!document.getElementById('trk-search')&&/\/equity-history\/employee-networks\/support-tracker\/(?:index\.html)?$/.test(location.pathname);
 if(tracker){
  const requested=new URL(location.href).searchParams.get('lang');
  document.documentElement.lang=requested==='fr'?'fr':'en';
  const content=document.querySelector('main');content.lang='en';
  const search=document.getElementById('trk-search'),filter=document.getElementById('trk-filter');
  search.lang=filter.lang=fr()?'fr':'en';
  search.placeholder=L('Search an organization','Rechercher une organisation');
  search.setAttribute('aria-label',L('Search organizations','Rechercher des organismes'));
  filter.setAttribute('aria-label',L('Filter organizations','Filtrer les organismes'));
  for(const option of filter.options){const parts=option.textContent.split(' / ');if(parts.length===2)option.textContent=parts[fr()?1:0];}
  const note=el('p','');note.className='note';note.lang=fr()?'fr':'en';
  note.textContent=L('This tracker presents evidence in both official languages, including extracts in their original language. The language control changes the interface; some source material is available only in its original language.','Ce suivi présente les données dans les deux langues officielles, y compris des extraits dans leur langue originale. Le choix de langue modifie l’interface; certaines sources sont disponibles uniquement dans leur langue originale.');
  content.querySelector('.hero')?.append(note);
  for(const a of content.querySelectorAll(':scope > nav a[href]')){const href=a.getAttribute('href');if(href.startsWith('#'))continue;const u=new URL(a.href);if(u.origin===location.origin){u.searchParams.set('lang',fr()?'fr':'en');a.href=u.href;}}
 }
 const bar=el('header');bar.id='gce-global-shell';bar.className='gce-global-shell';
 const inner=el('div','',bar);inner.className='gce-global-inner';
 const entry=el('div','',inner);entry.className='gce-global-entry';
 const brand=el('a','',entry);brand.className='gce-global-brand';
 // The homepage already has a pinned entry. Other pages share this same guide.
 const guide=document.querySelector('#gce-home-ai-guide')?null:el('a','',entry);
 if(guide){guide.className='gce-global-ai-guide';guide.dataset.gceSiteGuide='1';guide.innerHTML='<span class="gce-site-assistant-icon" aria-hidden="true"></span><span></span>';}
 const nav=el('nav','',inner);
 const items=[['index.html','department-data','Departments and agencies','Ministères et organismes'],['index.html','equity-groups','Equity groups','Groupes visés par l’équité'],['index.html','equity-data','Equity across the public service','Équité dans la fonction publique']];
 const links=items.map(()=>el('a','',nav));
 const language=el('button','',inner);language.type='button';language.className='gce-global-language';language.hidden=true;
 function nativeLanguage(){
  const other=fr()?'en':'fr',pair=fr()?['#enLang','#enBtn','button#en[aria-pressed]']:['#frLang','#frBtn','button#fr[aria-pressed]'];
  const readerHub=document.querySelector('main[data-gce-reader-hub="racialized"]');
  const hubLanguage=readerHub?'button[data-lang-btn="'+other+'"]':null;
  // These ARAN readers already have native language controls; adopt their exact existing controls.
  const pagePath=location.pathname.slice(base.pathname.length).replace(/index\.html$/,'');
  const staticLanguage=pagePath==='official-employer-publications/'||pagePath==='recourse/cases/static.html';
  const readerLanguage=pagePath==='recourse/cases/'?['#site-language']:staticLanguage?['body > header:not(#gce-global-shell) a[href="?lang='+other+'"]']:[];
  const selectors=[...readerLanguage,...(hubLanguage?[hubLanguage]:[]),...pair,'#gcw-lang','#lang-switch','#language','#switch-language','#language-switch','#langbtn','#switch','#lang','a[hreflang="'+other+'"]'];
  for(const sel of selectors){for(const candidate of document.querySelectorAll(sel)){if((bar.contains(candidate)&&!candidate.closest('#gcw-header'))||!candidate.matches('button,a[href]')||candidate.closest('[hidden]')||(!candidate.getClientRects().length&&!candidate.matches('#gcw-lang')&&!(hubLanguage&&candidate.matches(hubLanguage)))||candidate.disabled)continue;
   const declared=candidate.getAttribute('hreflang')||candidate.getAttribute('lang');
   if(declared&&declared.toLowerCase().slice(0,2)!==other)continue;
   if(candidate.tagName==='A'){try{const u=new URL(candidate.href);if(u.origin!==location.origin||!u.pathname.startsWith(base.pathname))continue;}catch{continue;}}
   return candidate;
  }}return null;
 }
 language.addEventListener('click',()=>{if(tracker){const u=new URL(location.href);u.searchParams.set('lang',fr()?'en':'fr');location.assign(u.href);return;}const candidate=nativeLanguage();if(candidate)candidate.click();});
 const main=document.querySelector('main,[role="main"]');
 const targetId=main?(main.id||(main.id='gce-global-main')):'';
 const existing=[...document.querySelectorAll('a.skip-link,a.gcw-skip,a.gce-global-skip')].filter(a=>a.getAttribute('href')==='#'+targetId);
 const skip=existing.find(a=>a.id==='skip')||existing[0]||el('a','');
 skip.classList.add('gce-global-skip');skip.dataset.gcePrimarySkip='1';
 for(const duplicate of existing)if(duplicate!==skip)duplicate.remove();
 let extra=null;const extraTarget=document.getElementById('org-search')||document.getElementById('trk-search');
 if(extraTarget){extra=el('a','');extra.className='gce-global-skip';extra.dataset.gceSkipExtra='1';extra.href='#'+extraTarget.id;}
 const note=el('p','',bar);note.className='gce-global-note';
 let departmentAssistant=null;
 function refresh(){
  brand.textContent=L('GC Equity / Équité-GC','Équité-GC / GC Equity');brand.href=route('index.html');brand.setAttribute('aria-label',L('GC Equity / Équité-GC home page','Équité-GC / GC Equity, page d’accueil'));
  if(guide){
   guide.lastElementChild.textContent=L('Site Assistant','Assistant du site');
   const youthPath=new URL('youth-and-students/',base).pathname;
   const isYouthTopic=location.pathname===youthPath||location.pathname===youthPath+'index.html';
   // Use the canonical employer only when the registry has matched this page.
   // Do not infer an employer from query parameters or links on public-service-wide pages.
   const destination=departmentAssistant?new URL(route('index.html','data-assistant')):null;
   if(destination){destination.searchParams.set('gcaScope','org');destination.searchParams.set('gcaOrg',departmentAssistant);}
   const href=destination?.href||route('index.html',isYouthTopic?'gce-assistant-question':'gce-supporting-tools');
   if(guide.href!==href)guide.href=href;
  }
  nav.setAttribute('aria-label',L('GC Equity site navigation','Navigation du site Équité-GC'));
  for(let i=0;i<items.length;i++){const [path,hash,en,f]=items[i],a=links[i];a.textContent=L(en,f);a.href=route(path,hash);const u=new URL(a.href);const current=location.pathname.replace(/index\.html$/,'');const next=u.pathname.replace(/index\.html$/,'');if(next===current&&hash===location.hash.slice(1))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
  const target=nativeLanguage();
  const nativePair='button#en[aria-pressed],button#fr[aria-pressed]';
  const staticPair='body > header:not(#gce-global-shell) a[href="?lang=en"],body > header:not(#gce-global-shell) a[href="?lang=fr"]';
  const staticReaderPath=location.pathname.slice(base.pathname.length).replace(/index\.html$/,'');
  const hasStaticPair=staticReaderPath==='official-employer-publications/'||staticReaderPath==='recourse/cases/static.html';
  const duplicates=target?.matches(nativePair)?[...document.querySelectorAll(nativePair)]:hasStaticPair&&target?.matches(staticPair)?[...target.parentElement.querySelectorAll('a[href="?lang=en"],a[href="?lang=fr"]')]:[target];
  for(const duplicate of duplicates){
   if(!duplicate||!(duplicate.tagName==='BUTTON'||duplicate.closest('header')))continue;
   duplicate.dataset.gceNativeLanguage='1';duplicate.tabIndex=-1;duplicate.setAttribute('aria-hidden','true');
  }
  language.hidden=!target&&!tracker;language.textContent=L('Français','English');language.lang=fr()?'en':'fr';language.setAttribute('aria-label',tracker?L('Interface en français','English interface'):L('Lire cette page en français','Read this page in English'));
  skip.textContent=L('Skip to main content','Passer au contenu principal');
  if(extra)extra.textContent=extraTarget.id==='org-search'?L('Skip to department picker','Passer au choix du ministère ou de l’organisme'):L('Skip to filters','Passer aux filtres');
  note.textContent=L('Independent resource based on published information. Not an official Government of Canada website.','Ressource indépendante fondée sur des renseignements publiés. Ce site n’est pas un site officiel du gouvernement du Canada.');
 }
 if(main){skip.href='#'+targetId;main.setAttribute('tabindex','-1');main.classList.add('gce-skip-target');}else skip.hidden=true;
 document.body.prepend(bar);if(main){document.body.prepend(skip);if(extra)skip.after(extra);}refresh();
 // Departments reuse the Site Assistant without making readers choose the employer twice.
 if(main&&document.querySelector('script[src*="department-depth.js"],script[src*="department-page.js"]')){
  const slug=location.pathname.slice(base.pathname.length).replace(/\/?index\.html$|\/$/g,'');
  fetch(new URL('assets/department-pages.json',base)).then(r=>r.ok?r.json():null).then(reg=>{
   const org=reg?.organizations?.find(o=>o.id===slug||o.path?.replace(/\/$/,'')===slug);
   if(!org)return;
   departmentAssistant=org.en;
   refresh();
   const paragraph=el('p'),a=el('a','',paragraph);a.id='gce-department-datasets';
   const label=()=>{
    a.textContent=L('Browse datasets for this department','Parcourir les jeux de données de cet organisme');
    a.setAttribute('aria-label',a.textContent+': '+L(org.en,org.fr));
    const u=new URL(route('index.html','data-assistant'));u.searchParams.set('gcaScope','org');u.searchParams.set('gcaOrg',org.en);a.href=u.href;
   };
   label();
   const title=main.querySelector(':scope > h1,:scope > header:has(h1)');
   const tools=main.querySelector('[data-gce-profile-tools]');
   if(tools)tools.append(paragraph);else if(title)title.after(paragraph);else main.prepend(paragraph);
   new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  }).catch(()=>{});
 }
 function activateSkip(e){const a=e.target.closest?.('a[data-gce-primary-skip],a[data-gce-skip-extra]');if(!a||e.type==='keydown'&&e.key!=='Enter')return;const target=document.getElementById(a.getAttribute('href').slice(1));if(!target)return;e.preventDefault();e.stopImmediatePropagation();if(target.id==='org-search'&&!target.getClientRects().length){([...document.querySelectorAll('a[href="#department-data"]')].find(x=>x.getClientRects().length&&!x.closest('#gce-global-shell'))||document.querySelector('#gce-home-sidebar a[href="#department-data"]'))?.click();}if(a.hasAttribute('data-gce-primary-skip'))target.setAttribute('tabindex','-1');target.scrollIntoView({block:a.hasAttribute('data-gce-primary-skip')?'start':'center',behavior:'instant'});target.focus({preventScroll:true});}
 document.addEventListener('keydown',activateSkip,true);document.addEventListener('click',activateSkip,true);
 new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 const workspaceHeader=document.getElementById('gcw-header');
 if(workspaceHeader)new MutationObserver(refresh).observe(workspaceHeader,{childList:true,subtree:true});
 window.addEventListener('hashchange',refresh);
 document.addEventListener('gce-refresh-shell',refresh);
}
// The tracker displays both languages together. Name generic source links by the
// actual row, reporting context and linked document, without changing destinations.
function nameTrackerSources(){
 if(!document.getElementById('trk-search'))return;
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
// Carry the chosen organization and employee group to the tools that accept them.
const CARRY=/(?:^|\/)(?:index\.html|where-data-agree\.html|branch-equity\.html)?$/;
function carry(event){
 const a=event.target.closest&&event.target.closest('a[href]');if(!a||a.target==='_blank'||a.hasAttribute('download')||a.hasAttribute('data-gce-site-guide'))return;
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
(()=>{const current=document.currentScript;if(!current?.src||document.querySelector('script[data-gce-visuals]')||window.GCEquityVisuals)return;const script=document.createElement('script');script.src=new URL('assets/data-visuals.js?v=20261217-heading-parity',current.src).href;script.dataset.gceVisuals='true';script.defer=true;document.head.append(script);})();

/* Lazy department-specific employee survey explorer. Original evidence sections remain intact. */
(()=>{const current=document.currentScript;if(!current?.src)return;const init=()=>{if(!document.querySelector('#experience,#experience-fr')||document.querySelector('script[data-gce-pses-explorer]'))return;const script=document.createElement('script');script.src=new URL('assets/pses-explorer.js?v=20261216-lang',current.src).href;script.dataset.gcePsesExplorer='1';script.defer=true;document.head.append(script);};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();})();

/* Readable native options and full keyboard/touch question menus, plus consolidated staffing evidence. */
(()=>{const current=document.currentScript;if(!current?.src)return;for(const file of ['gc-option-descriptions.js','gc-staffing-explorer.js']){if(document.querySelector('script[data-gce-extension="'+file+'"]'))continue;const script=document.createElement('script');script.src=new URL(file+'?v=20261203-3',current.src).href;script.dataset.gceExtension=file;script.defer=true;document.head.append(script);}})();

/* Common display preferences and page section directory. */
(()=>{
'use strict';
const start=()=>{
const root=document.documentElement,bar=document.getElementById('gce-global-shell');
if(!bar||bar.querySelector('.gce-display-controls'))return;
const read=(k,f)=>{try{return localStorage.getItem(k)||f}catch{return f}};
const save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const french=()=>root.lang.toLowerCase().startsWith('fr');
const t=(en,fr)=>french()?fr:en;
const controls=document.createElement('div');controls.className='gce-display-controls';
const makeSelect=(name,choices)=>{
 const label=document.createElement('label'),caption=document.createElement('span'),select=document.createElement('select');
 label.append(caption,select);controls.append(label);select.id='gce-display-'+name;
 for(const [value,en,fr] of choices){const option=document.createElement('option');option.value=value;option.dataset.en=en;option.dataset.fr=fr;select.append(option)}
 return {caption,select};
};
const theme=makeSelect('theme',[['light','Light','Clair'],['dark','Dark','Sombre'],['contrast','High contrast','Contraste élevé']]);
const size=makeSelect('size',[['standard','Standard','Normal'],['large','Large','Grand'],['larger','Larger','Plus grand'],['largest','Largest','Très grand']]);
bar.querySelector('.gce-global-inner').append(controls);
const profileTools=document.querySelector('main[data-reader-first] [data-gce-profile-tools]');
let displaySummary;
if(profileTools){
 const displayMenu=document.createElement('details');displayMenu.className='gce-profile-display-menu';
 displaySummary=document.createElement('summary');
 controls.before(displayMenu);displayMenu.append(displaySummary,controls);
 // Reuse the one explorer without making it the first task on a department profile.
 const placeExplorer=()=>{const explorer=document.getElementById('gce-chart-explorer');if(!explorer)return false;profileTools.prepend(explorer);return true;};
 if(!placeExplorer()){
  const observer=new MutationObserver(()=>{if(placeExplorer())observer.disconnect();});
  observer.observe(document.body,{childList:true});
 }
}
const validTheme=x=>['light','dark','contrast'].includes(x)?x:'light';
const validSize=x=>['standard','large','larger','largest'].includes(x)?x:'standard';
function setTheme(value){
 value=validTheme(value);
 const native=document.querySelector('#gcw-theme');
 if(native){if(native.value!==value){native.value=value;native.dispatchEvent(new Event('change',{bubbles:true}))}}
 else{
  const button=document.querySelector('[data-theme-btn="'+value+'"],[data-theme-set="'+value+'"],#th-'+value);
  if(button&&button.getAttribute('aria-pressed')!=='true')button.click();
 }
 if(value==='light'){delete root.dataset.theme;delete root.dataset.gceDisplayTheme}
 else {root.dataset.theme=value;root.dataset.gceDisplayTheme=value}
 theme.select.value=value;save('gcEquityTheme',value);
}
function setSize(value){
 value=validSize(value);const n=['standard','large','larger','largest'].indexOf(value);
 const button=document.querySelector('[data-size-btn="'+n+'"],#fs-'+n);
 if(button&&button.getAttribute('aria-pressed')!=='true')button.click();
 root.dataset.gceTextSize=value;size.select.value=value;save('gcEquityTextSize',value);
}
theme.select.addEventListener('change',()=>setTheme(theme.select.value));
size.select.addEventListener('change',()=>setSize(size.select.value));
setTheme(read('gcEquityTheme',root.dataset.theme||'light'));
setSize(read('gcEquityTextSize','standard'));
function refreshLabels(){
 if(displaySummary)displaySummary.textContent=t('Display options','Options d’affichage');
 controls.setAttribute('role','group');controls.setAttribute('aria-label',t('Accessibility options','Options d’accessibilité'));
 theme.caption.textContent=t('Display','Affichage');size.caption.textContent=t('Text size','Taille du texte');
 controls.querySelectorAll('option').forEach(o=>o.textContent=french()?o.dataset.fr:o.dataset.en);
}
refreshLabels();
const main=document.querySelector('main,[role="main"]');
if(!main)return;
const home=main.id==='gcw-home';
const iscEquityGroupOutline=/(?:^|\/)isc\/(?:(?:black-employees|indigenous-employees)\/(?:index\.html|fr\.html)?|(?:racialized-employees|employees-with-disabilities)\/(?:index\.html)?)$/.test(location.pathname);
const equityGroupOutline=iscEquityGroupOutline||/(?:^|\/)(?:women-femmes\/(?:index\.html)?|racialized-racises\/(?:index\.html|asian\/(?:index\.html|fr\.html)?)?|pride-fierte\/(?:index\.html)?|communities\/(?:black|filipino)\/(?:index\.html)?|accessibility-inclusion\/disability-data\.html)$/.test(location.pathname);

/* Department profiles: one predictable topic menu for both rich and sparse profiles.
   Existing sections, links, tables and their event listeners remain intact. */
const departmentProfiles=[...main.querySelectorAll('#lang-en,#lang-fr')].filter(p=>p.querySelector('.page-heading h1')&&p.querySelector('.page-grid > nav.contents > ol')&&p.querySelector('.page-grid > article'));
const isDepartment=departmentProfiles.length===2;
const departmentTopics=[
 ['overview','Overview','Aperçu',['at-a-glance']],
 ['workforce','Who works here: Representation and executives','Qui travaille ici : Représentation et cadres',['who-works','identities']],
 ['experience','Employee experience in the workplace','Expérience des employés en milieu de travail',['experience','harassment','accommodation']],
 ['careers','Hiring, staffing, and advancement','Embauche, dotation et avancement',['hiring','branches']],
 ['finder','Find data by topic','Trouver des données par sujet',['data-guide']],
 ['military','Military service','Service militaire',['caf']],
 ['accountability','Commitments, accessibility plans, and evidence gaps','Engagements, plans d’accessibilité et lacunes dans les données',['conduct','promised','planned','accessibility-plan','recourse','coast-guard','missing']],
 ['sources','Sources, methods, and related pages','Sources, méthodes et pages connexes',['data-library','publications','requests','actions','sources']]
];
const departmentAliases={apercu:'at-a-glance','guide-donnees':'data-guide','qui-travaille':'who-works','effectif-civil':'who-works',identites:'identities','experience-fr':'experience',harcelement:'harassment','mesures-adaptation':'accommodation',embauche:'hiring',unites:'branches',secteurs:'branches',promesses:'promised',engagements:'promised',plans:'planned','plan-accessibilite':'accessibility-plan',recours:'recourse',fac:'caf',conduite:'conduct','garde-cotiere':'coast-guard',lacunes:'missing',manquant:'missing','donnees-manquantes':'missing',bibliotheque:'data-library','publications-fr':'publications',demandes:'requests',agir:'actions','sources-fr':'sources'};
const departmentLabels={
 'data-guide':['Find data by topic','Trouver des données par sujet'],
 'branches':['Teams and branches','Équipes et directions'],
 'recourse':['Workplace complaints and decisions','Plaintes au travail et décisions'],
 'missing':['What data are missing','Quelles données manquent'],
 'data-library':['All datasets','Tous les jeux de données'],
 'actions':['Use data to improve the workplace','Utiliser les données pour améliorer le milieu de travail']
};
// Pilot the same evidence paths on all registered templates without rewriting source pages.
// Remove the preview condition for approved profiles only after the rendered pilot is accepted.
function setupEvidencePaths(prepared){
 const params=new URLSearchParams(location.search);
 const defence=prepared.every(p=>p.rows.some(r=>r.key==='caf'));
 if(!defence && params.get('departmentPreview')!=='1')return;
 const views=[
  ['workforce',defence?'Civilian employees':'Workforce',defence?'Personnel civil':'Effectif',
   ['who-works','identities','hiring','branches']],
  ['caf','Canadian Armed Forces','Forces armées canadiennes',['caf']],
  ['experience','Workplace experiences','Expériences au travail',
   ['experience','harassment','accommodation','conduct','recourse']],
  ['evidence','Data and sources','Données et sources',['data-library','publications','missing','sources']]
 ];
 const chosen=params.get('deptView');
 const tools=document.createElement('details');
 tools.className='dept-path-tools';
 const summary=document.createElement('summary');
 tools.append(summary);
 const slots=[];
 for(const {profile,rows,fr} of prepared){
  const T=(en,f)=>fr?f:en;
  const title=profile.querySelector('.page-heading h1');
  const nav=document.createElement('nav');
  nav.className='dept-paths';
  nav.setAttribute('aria-label',T('Choose a topic','Choisir un sujet'));
  const links=[];
  const urlFor=view=>{
   const url=new URL(location.href);
   url.hash='';
   url.searchParams.set('lang',profile.lang);
   if(view)url.searchParams.set('deptView',view);else url.searchParams.delete('deptView');
   return url;
  };
  for(const [key,en,f,keys] of views){
   const matches=rows.filter(r=>keys.includes(r.key)&&!document.getElementById(r.id)?.closest('.dp-coverage-gap'));
   if(!matches.length||links.length===3)continue;
   const a=document.createElement('a'),label=document.createElement('strong'),hint=document.createElement('span');
   a.href=urlFor(key);
   a.dataset.path=key;
   label.textContent=T(en,f);
   const defenceHints={
    workforce:T('Representation, hiring and teams','Représentation, embauche et équipes'),
    caf:T('Representation, goals and military surveys','Représentation, objectifs et sondages militaires'),
    experience:T('Harassment, accommodation and complaints','Harcèlement, adaptation et plaintes')
   };
   hint.textContent=defenceHints[key]&&defence?defenceHints[key]:matches.slice(0,2).map(r=>r.a.textContent.trim()).join(' · ');
   a.append(label,hint);
   nav.append(a);
   links.push({key,a,matches});
  }
  if(!links.length)continue;
  const selected=links.find(link=>link.key===chosen);
  const slot=document.createElement('div');
  slots.push({profile,slot});
  title.after(nav,slot);
  if(!selected)continue;
  // A permalink is a filtered view of the original document. No duplicate tables or handlers.
  const keep=new Set(selected.matches.map(row=>row.id));
  const back=document.createElement('a');
  back.href=urlFor('');
  back.className='dept-path-back';
  back.textContent=T('All topics','Tous les sujets');
  title.before(back);
  const original=title.textContent;
  title.textContent=selected.a.querySelector('strong').textContent;
  const context=document.createElement('span');
  context.className='dept-path-context';
  context.textContent=original;
  back.after(context);
  nav.hidden=true;
  // The coverage module may rebuild the menu with new evidence-gap notices.
  const filterMenu=()=>{
   for(const row of rows){
    const section=document.getElementById(row.id)?.closest('section');
    if(!section||!profile.contains(section)||keep.has(row.id))continue;
    section.dataset.pathExcluded='';
    row.li.dataset.pathExcluded='';
   }
   for(const group of profile.querySelectorAll('.gce-dept-topic')){
    if(!group.querySelector('ol>li:not([data-path-excluded])'))group.dataset.pathExcluded='';
   }
  };
  filterMenu();
  document.addEventListener('gce-department-coverage-updated',event=>{
   if(event.detail?.language===profile.lang)filterMenu();
  });
  // Give the military reader direct links to the published headings, including future additions.
  if(selected.key==='caf'){
   const section=document.getElementById(selected.matches[0].id).closest('section');
   const list=profile.querySelector('.gce-dept-topic:not([data-path-excluded]) ol');
   const h2=section.querySelector('h2');
   h2.textContent=T('Representation and goals','Représentation et objectifs');
   selected.matches[0].a.textContent=h2.textContent;
   for(const [i,h] of [...section.querySelectorAll('h3')].entries()){
    if(!h.id)h.id='dept-'+profile.lang+'-caf-'+i;
    const item=document.createElement('li'),a=document.createElement('a');
    a.href='#'+h.id;
    a.textContent=h.textContent;
    item.append(a);list.append(item);
   }
  }
  profile.dataset.pathSelected=selected.key;
  main.dataset.deptView=selected.key;
 }
 if(!slots.length)return;
 main.classList.add('dept-path-reader');
 const sync=()=>{
  const active=slots.find(x=>!x.profile.hidden);
  if(!active)return;
  if(tools.parentElement!==active.slot)active.slot.append(tools);
  summary.textContent=active.profile.lang==='fr'?'Autres outils et comparaisons':'More tools and comparisons';
  if(active.profile.dataset.pathSelected){
   document.title=active.profile.querySelector('h1').textContent+' | '+active.profile.querySelector('.dept-path-context').textContent;
  }
 };
 sync();
 new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['lang']});
 // Move the existing controls as they arrive, retaining their IDs, listeners and translations.
 const collect=()=>{
  for(const node of main.querySelectorAll(':scope > .gce-aran-quicklinks,:scope > .gce-profile-actions,:scope > p:has(#gce-department-datasets)'))tools.append(node);
 };
 collect();
 new MutationObserver(collect).observe(main,{childList:true});
 const follow=()=>{
  if(!chosen||!location.hash)return;
  let dest;try{dest=document.getElementById(decodeURIComponent(location.hash.slice(1)));}catch{return;}
  if(!dest?.closest('[data-path-excluded], #gce-depth-root, #gce-dept-waves-root, #gce-ce-profile, #gce-local-tools'))return;
  const full=new URL(location.href);
  full.searchParams.delete('deptView');
  location.replace(full.href);
 };
 window.addEventListener('hashchange',follow);
 follow();
}

function setupDepartmentProfiles(){
 if(!isDepartment)return false;
 const prepared=departmentProfiles.map(profile=>{
  const nav=profile.querySelector('.page-grid > nav.contents'),list=nav.querySelector(':scope > ol'),items=[...list.children];
  const benchmark=list.classList.contains('isc-benchmark-nav')&&/(?:^|\/)isc\/(?:index\.html)?$/.test(location.pathname);
  if(!items.length||items.some(li=>!li.matches('li')||(!benchmark&&!li.querySelector(':scope > a[href^="#"]'))))return null;
  const fr=profile.lang==='fr';
  const rowItems=benchmark?[...list.querySelectorAll('li')].filter(li=>li.querySelector(':scope > a[href^="#"]')):items;
  const rows=rowItems.map(li=>{const a=benchmark?li.querySelector(':scope > a[href^="#"]'):li.querySelector('a');const id=a.hash.slice(1);const key=departmentAliases[id]||id;return {li,a,id,key}});
  if(rows.some(row=>!document.getElementById(row.id)))return null;
  return {profile,nav,list,rows,fr,benchmark};
 });
 if(prepared.some(x=>!x))return false;
 for(const {profile,nav,list,rows,fr,benchmark} of prepared){
  const T=(en,f)=>fr?f:en;
  const disclosure=document.createElement('details');disclosure.className='gce-dept-menu-disclosure';
  const summary=document.createElement('summary');summary.textContent=T('Explore this department','Explorer cet organisme');
  const directory=document.createElement('a');directory.className='gce-dept-switch';const url=new URL('organizations.html',bar.querySelector('.gce-global-brand').href);url.searchParams.set('lang',fr?'fr':'en');url.hash='filters';directory.href=url.href;directory.textContent=T('Choose another department or agency','Choisir un autre ministère ou organisme');
  const originalTitle=nav.querySelector(':scope > p');if(originalTitle)originalTitle.classList.add('gce-dept-original-title');
  list.classList.add('gce-dept-topic-list');list.before(disclosure);disclosure.append(summary,list);
  // The table of contents follows the article, including sections added as its data loads.
  function groupRows(){
   if(benchmark)return; // ISC already supplies its eight native topic categories.
   let prior=null,sub=null;
   for(const row of rows){
    const group=main.hasAttribute('data-reader-first')&&row.key==='data-guide'
     ?departmentTopics.find(x=>x[0]==='sources')
     :departmentTopics.find(x=>x[3].includes(row.key))||['other','Department-specific topics','Sujets propres à cet organisme',[]];
    if(group[0]!==prior){
     const li=document.createElement('li');li.className='gce-dept-topic';const heading=document.createElement('p');heading.className='gce-dept-topic-title';heading.textContent=T(group[1],group[2]);
     sub=document.createElement('ol');li.append(heading,sub);list.append(li);prior=group[0];
    }
    sub.append(row.li);
    const label=departmentLabels[row.key];if(label&&!row.a.querySelector('span'))row.a.textContent=label[fr?1:0];
   }
  }
  groupRows();
  // Use each department's own section titles for the collapsed phone menu.
  const markerAtHash=()=>rows.find(row=>row.a.hash===location.hash);
  const markerInMenu=()=>rows.find(row=>row.a.getAttribute('aria-current')==='location');
  const markSection=active=>{
   if(!active||!profile.getClientRects().length)return;
   for(const row of rows){
    if(row===active){
     if(row.a.getAttribute('aria-current')!=='location')row.a.setAttribute('aria-current','location');
    }else if(row.a.hasAttribute('aria-current'))row.a.removeAttribute('aria-current');
   }
  };
  const refreshSectionLabel=(preferHash=false)=>{
   const linked=markerAtHash(),tracked=markerInMenu();
   const active=([preferHash?linked:tracked,preferHash?tracked:linked,...rows]).find(row=>row&&!row.li.hasAttribute('data-path-excluded'));
   // Seed Overview and handle explicit fragments. Existing generic observers
   // remain in charge of which section is current during ordinary scrolling.
   if(!tracked||(preferHash&&linked&&linked!==tracked))markSection(active);
   const name=active?.a.textContent.replace(/\s+/g,' ').trim();
   const baseLabel=T('On this page','Sur cette page');
   const next=smallSectionMenu.matches
    ?(name?baseLabel+T(': ','\u00a0: ')+name:baseLabel)
    :T('Explore this department','Explorer cet organisme');
   if(summary.textContent!==next)summary.textContent=next;
  };
  new MutationObserver(()=>refreshSectionLabel()).observe(list,{attributes:true,attributeFilter:['aria-current'],childList:true,subtree:true,characterData:true});
  window.addEventListener('hashchange',()=>refreshSectionLabel(true));
  smallSectionMenu.addEventListener('change',()=>refreshSectionLabel());
  new MutationObserver(()=>refreshSectionLabel(true)).observe(root,{attributes:true,attributeFilter:['lang']});
  refreshSectionLabel(true);

  // DFO, ISC and DND use bespoke profiles without the generic scroll marker.
  if(!document.getElementById('dp-data')&&/(?:^|\/)(?:dfo|isc|dnd)\/(?:index\.html)?$/.test(location.pathname)){
   let sectionFrame=0;
   const trackDedicatedSection=()=>{
    sectionFrame=0;
    if(!profile.getClientRects().length)return;
    const offset=Math.max(110,bar.getBoundingClientRect().bottom+12);
    const padding=parseFloat(getComputedStyle(root).scrollPaddingTop)||0;
    const hashMarker=markerAtHash();
    let active=rows.find(row=>!row.li.hasAttribute('data-path-excluded')),best=-Infinity;
    for(const row of rows){
     const target=document.getElementById(row.id);
     if(!target||!profile.contains(target)||!target.getClientRects().length)continue;
     const top=target.getBoundingClientRect().top;
     const landing=row===hashMarker?(parseFloat(getComputedStyle(target).scrollMarginTop)||0)+padding+4:0;
     if(top<=Math.max(offset,landing)&&top>=best){active=row;best=top;}
    }
    markSection(active);
    refreshSectionLabel();
   };
   const queueDedicatedSection=()=>{if(!sectionFrame)sectionFrame=requestAnimationFrame(trackDedicatedSection);};
   window.addEventListener('scroll',queueDedicatedSection,{passive:true});
   window.addEventListener('resize',queueDedicatedSection);
   window.addEventListener('pageshow',queueDedicatedSection);
   if(window.ResizeObserver)new ResizeObserver(queueDedicatedSection).observe(profile);
   queueDedicatedSection();
  }
  document.addEventListener('gce-department-coverage-updated',event=>{
   if(event.detail?.language!==profile.lang)return;
   const refreshed=(benchmark?[...list.querySelectorAll('li')]:[...list.children]).map(li=>{
    const a=li.querySelector(':scope > a[href^="#"]');if(!a)return null;
    const id=a.hash.slice(1);return {li,a,id,key:departmentAliases[id]||id};
   }).filter(Boolean);
   if(!refreshed.length)return;
   rows.splice(0,rows.length,...refreshed);groupRows();
  });
  if(main.hasAttribute('data-reader-first')){
   const placeDirectory=()=>{if(smallSectionMenu.matches)disclosure.append(directory);else disclosure.after(directory);};
   placeDirectory();smallSectionMenu.addEventListener('change',placeDirectory);
  }else disclosure.after(directory);
  wireSectionMenu(disclosure);
  // Existing bookmark links still navigate natively. After a keyboard or
  // assistive-technology activation, focus the actual content heading.
  disclosure.addEventListener('click',event=>{
   if(event.detail!==0||event.button!==0||event.defaultPrevented||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   const anchor=event.target.closest?.('a[href^="#"]:not([download]):not([target])');
   const row=rows.find(item=>item.a===anchor);
   if(!row)return;
   const initialFocus=document.activeElement;
   requestAnimationFrame(()=>{
    if(event.defaultPrevented||location.hash!==anchor.hash)return;
    const heading=document.getElementById(row.id);
    if(!heading?.matches('h2[id]')||!profile.contains(heading)||!heading.getClientRects().length)return;
    const active=document.activeElement;
    if(active===heading)return;
    if(active&&active!==initialFocus&&active!==anchor&&active!==summary&&active!==document.body)return;
    const temporary=!heading.hasAttribute('tabindex');
    if(temporary)heading.setAttribute('tabindex','-1');
    heading.focus({preventScroll:true});
    if(temporary){
     const clean=()=>{if(heading.getAttribute('tabindex')==='-1')heading.removeAttribute('tabindex');};
     if(document.activeElement===heading)heading.addEventListener('blur',clean,{once:true});
     else clean();
    }
   });
  });
  const openCurrent=()=>{if(smallSectionMenu.matches)return;const a=rows.find(row=>row.a.hash===location.hash);if(a){disclosure.open=true;if(benchmark){const group=a.a.closest('details');if(group)group.open=true;}}};
  window.addEventListener('hashchange',openCurrent);
  const hero=profile.querySelector('.page-heading .container');if(hero)hero.classList.add('gce-dept-hero-inner');
  // Remove no content: empty metric grids are only decorative placeholders.
  for(const grid of profile.querySelectorAll('.stat-grid'))if(!grid.children.length)grid.classList.add('gce-dept-empty-grid');
  if(rows.some(row=>row.key==='missing')){
   const p=document.createElement('p');p.className='gce-dept-coverage-hint';
   p.textContent=T('Sections reflect available evidence. Missing or unpublished figures are identified in the data section.','Les sections reflètent les données disponibles. Les valeurs manquantes ou non publiées sont indiquées dans la section des données.');disclosure.append(p);
  }
 }
 document.body.classList.add('gce-department-standard');
 setupEvidencePaths(prepared);
 return true;
}

const smallSectionMenu=matchMedia('(max-width:850px)');
function wireSectionMenu(details,{mobileOnly=false,showFilters=false}={}){
 const toggleForWidth=()=>{details.open=showFilters||(!mobileOnly&&!smallSectionMenu.matches);};
 toggleForWidth();smallSectionMenu.addEventListener('change',toggleForWidth);
 details.addEventListener('click',e=>{
  if(!smallSectionMenu.matches||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const anchor=e.target.closest('a[href^="#"]:not([download]):not([target])');
  const tab=e.target.closest('[role="tab"]');
  if(anchor||tab)details.open=false;
 });
 if(mobileOnly)details.addEventListener('change',e=>{
  if(e.target.matches('select'))details.open=false;
 });
}
// One local outline with an overview and a current-section label. Only the
// listed equity group routes opt in; original links/buttons keep their actions.
function keepGroupBookmark(menu,nav){
 // Some evidence panels render after the visitor activates a link. Keep the
 // requested section in place while those initial panels load; stop at once
 // when the visitor starts scrolling or makes another choice.
 let pending=null,until=0,frame=0;
 const remember=(id)=>{pending=id||null;until=performance.now()+8000};
 const fromHash=()=>{try{remember(decodeURIComponent(location.hash.slice(1)))}catch{pending=null}};
 const settle=()=>{
  frame=0;
  if(!pending||performance.now()>until)return;
  const destination=document.getElementById(pending);
  if(!destination||!destination.getClientRects().length)return;
  const top=destination.getBoundingClientRect().top;
  const header=Math.max(0,bar.getBoundingClientRect().bottom);
  if(top>Math.max(170,header+110)||top<header-55)destination.scrollIntoView({block:'start',behavior:'instant'});
 };
 const queue=()=>{if(!frame&&pending)frame=requestAnimationFrame(settle)};
 const cancel=()=>{pending=null};
 menu.addEventListener('click',e=>{
  const trigger=e.target.closest('a[href^="#"],button[data-tab][aria-controls]');
  if(!trigger||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
  if(trigger.matches('button'))remember(trigger.getAttribute('aria-controls'));
  else try{remember(decodeURIComponent(trigger.hash.slice(1)))}catch{pending=null}
 });
 window.addEventListener('hashchange',()=>{fromHash();queue()});
 for(const type of ['wheel','touchmove'])window.addEventListener(type,cancel,{passive:true});
 window.addEventListener('keydown',e=>{if(e.key==='Tab'||/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/.test(e.key)&&!e.target.closest('button,input,textarea,select,[contenteditable],summary'))cancel()});
 fromHash();
 if(window.ResizeObserver)new ResizeObserver(queue).observe(main);
 main.addEventListener('gce:content-rendered',queue);
}
function wireEquityGroupOutline(layout,menu,details,nav){
 const summary=details.querySelector('summary');
 const h1=[...main.querySelectorAll('h1')].find(h=>!h.closest('[hidden],[aria-hidden="true"]')&&h.getClientRects().length)
  ||[...document.querySelectorAll('header h1')].find(h=>!bar.contains(h)&&h.getClientRects().length);
 const intro=main.querySelector(':scope > .hero,:scope > .page-heading')
  ||(iscEquityGroupOutline?main.querySelector(':scope > .wrap > .hero'):null);
 const target=intro||h1||main;
 if(!target.id)target.id='gce-group-overview';
 const overview=document.createElement('a');
 overview.href='#'+encodeURIComponent(target.id);
 overview.dataset.gceGroupOverview='1';
 details.insertBefore(overview,nav);
 menu.dataset.gceGroupOutline='1';
 const place=()=>{
  if(!smallSectionMenu.matches){if(menu.parentElement!==layout)layout.prepend(menu);return}
  const after=intro||(h1?.parentElement===main?(h1.nextElementSibling?.tagName==='P'?h1.nextElementSibling:h1):null);
  if(after&&after.nextElementSibling!==menu)after.after(menu);
 };
 place();smallSectionMenu.addEventListener('change',place);
 let frame=0;
 const current=()=>{
  frame=0;
  const links=[...nav.querySelectorAll('a[href^="#"],button[data-tab][aria-controls]')];
  const existingOverview=links.find(link=>['#first-overview','#overview'].includes(link.getAttribute('href'))||link.getAttribute('href')===overview.getAttribute('href'));
  overview.style.display=existingOverview?'none':'';
  const controls=existingOverview?links:[overview,...links];
  const offset=Math.max(110,bar.getBoundingClientRect().bottom+12);
  let active=existingOverview||overview,best=-Infinity;
  let hash;try{hash=decodeURIComponent(location.hash.slice(1));}catch{hash=null;}
  for(const control of controls){
   let id;
   try{id=control.matches('button')?control.getAttribute('aria-controls'):decodeURIComponent(control.hash.slice(1));}catch{continue}
   const section=document.getElementById(id);
   if(!section||!section.getClientRects().length||section.closest('[hidden],[aria-hidden="true"]'))continue;
   const top=section.getBoundingClientRect().top;
   const jumpOffset=id===hash?(parseFloat(getComputedStyle(section).scrollMarginTop)||0)+(parseFloat(getComputedStyle(root).scrollPaddingTop)||0)+4:0;
   if(top<=Math.max(offset,jumpOffset)&&top>=best){active=control;best=top}
  }
  const label=t('Overview','Aperçu');
  if(overview.textContent!==label)overview.textContent=label;
  for(const control of controls){
   if(control===active){if(control.getAttribute('aria-current')!=='location')control.setAttribute('aria-current','location')}
   else if(control.hasAttribute('aria-current'))control.removeAttribute('aria-current');
  }
  let name=(active.innerText||active.textContent||'').replace(/\s+/g,' ').trim();
  const visible=[...active.querySelectorAll('span[lang],span.en,span.fr')].filter(v=>(french()?/^fr/.test(v.lang)||v.classList.contains('fr'):/^en/.test(v.lang)||v.classList.contains('en'))&&!v.closest('[hidden]'));
  if(visible.length===1)name=visible[0].textContent.replace(/\s+/g,' ').trim();
  const title=t('On this page','Sur cette page')+': '+(name||label);
  if(summary.textContent!==title)summary.textContent=title;
 };
 const queue=()=>{if(!frame)frame=requestAnimationFrame(current)};
 menu.addEventListener('click',e=>{
  if(smallSectionMenu.matches&&e.target.closest('button[data-tab]'))details.open=false;
  queue();
 });
 window.addEventListener('scroll',queue,{passive:true});
 window.addEventListener('hashchange',queue);
 window.addEventListener('pageshow',queue);
 window.addEventListener('resize',queue);
 nav.addEventListener('gce:menu-updated',queue);
 new MutationObserver(queue).observe(root,{attributes:true,attributeFilter:['lang']});
 new MutationObserver(queue).observe(nav,{childList:true,subtree:true,characterData:true});
 if(window.ResizeObserver)new ResizeObserver(queue).observe(main);
 queue();
}
function wrapLegacyPhoneMenu(control){
 if(!control||control.closest('.gce-legacy-mobile-menu'))return;
 const details=document.createElement('details');details.className='gce-legacy-mobile-menu';
 const summary=document.createElement('summary');summary.className='gce-section-menu-title';
 const update=()=>{summary.textContent=t('On this page','Sur cette page');};
 update();new MutationObserver(update).observe(root,{attributes:true,attributeFilter:['lang']});
 control.before(details);details.append(summary,control);wireSectionMenu(details,{mobileOnly:true});
}
if(!home){
 const titles=[...main.querySelectorAll('h1')].filter(h=>!h.closest('dialog'));
 if(!titles.length){const title=[...document.querySelectorAll('header h1,.page-heading h1')].find(h=>!bar.contains(h));if(title)titles.push(title)}
 titles.forEach(h=>h.classList.add('gce-page-title'));
 // A department or a guide with a real sticky contents panel keeps its own
 // functional navigation; other pages receive a directory generated from headings.
 const existing=main.querySelector('.page-grid>.contents,.layout>.contents,.desktop-toc');
 const departmentReady=setupDepartmentProfiles();
 if(existing&&!departmentReady){
  for(const disclosure of main.querySelectorAll('.layout>.contents>details'))wireSectionMenu(disclosure);
  for(const control of document.querySelectorAll('.mobile-jump:has(select),.mobile-toc:has(#section-jump)')){
   wrapLegacyPhoneMenu(control);
  }
  if(document.querySelector('.gce-legacy-mobile-menu'))document.body.classList.add('gce-has-legacy-phone-menu');
 }
 // Reuse established section navigation where it already has the complete
 // page outline or native behavior. Preserve its original nodes and listeners.
 const nativeMenu = /\/communities\/indigenous\/(?:index\.html|fr\.html)?$/.test(location.pathname)?document.querySelector('nav.tabs'):
   /\/accessibility-inclusion\/disability-data\.html$/.test(location.pathname)?main.querySelector('#disability-section-nav'):
   /\/equity-history\/employee-networks\/(?:index\.html)?$/.test(location.pathname)?document.querySelector('#employee-history-section-nav'):
   /\/equity-history\/(?:index\.html)?$/.test(location.pathname)?document.querySelector('#secnav'):
   /\/reports\.html$/.test(location.pathname)?main.querySelector('nav.report-nav'):
   /\/barrier-comparisons\/(?:index\.html)?$/.test(location.pathname)?main.querySelector('.barrier-controls'):
   !existing?[...main.querySelectorAll('nav.toc')].find(n=>{const links=[...n.querySelectorAll('a[href]')];return links.length>2&&!n.querySelector('button,select,input,textarea,form')&&links.every(a=>a.getAttribute('href').startsWith('#')&&document.getElementById(a.hash.slice(1)));}):null;
 if(nativeMenu && nativeMenu.querySelector('a[href],button')){
  const layout=document.createElement('div');layout.className='gce-page-layout';
  const menu=document.createElement('aside');menu.className='gce-section-menu gce-native-section-menu';
  const details=document.createElement('details');
  // Filters are the primary task on this page, including on phones.
  wireSectionMenu(details,{showFilters:nativeMenu.matches('.barrier-controls')});
  const summary=document.createElement('summary');summary.className='gce-section-menu-title';
  const update=()=>{summary.textContent=t('On this page','Sur cette page');};
  update();new MutationObserver(update).observe(root,{attributes:true,attributeFilter:['lang']});
  main.before(layout);layout.append(menu,main);details.append(summary,nativeMenu);menu.append(details);
  const readerHero=main.matches('[data-gce-reader-hub="racialized"]')&&main.querySelector(':scope > .hero');
  if(readerHero&&!equityGroupOutline){
   const place=()=>{if(smallSectionMenu.matches)readerHero.after(menu);else layout.prepend(menu);};
   place();smallSectionMenu.addEventListener('change',place);
  }
  nativeMenu.classList.add('gce-native-section-nav');
  if(equityGroupOutline)wireEquityGroupOutline(layout,menu,details,nativeMenu);
  if(equityGroupOutline||nativeMenu.matches('nav.tabs')&&nativeMenu.querySelector('button[data-tab][aria-controls]'))keepGroupBookmark(menu,nativeMenu);
   // Keep the history’s period links in its single sidebar, not a second menu.
   if(nativeMenu.id==='employee-history-section-nav'){
    const periods=main.querySelector('nav.period-nav[aria-labelledby="history-period-picker"]');
    const heading=main.querySelector('#history-period-picker');
    if(periods&&heading){
     const label=document.createElement('p');label.id=heading.id;
     label.append(...heading.childNodes);heading.remove();
     periods.classList.add('gce-native-section-nav');details.append(label,periods);
    }
   }
  // Keep the descriptive period cards in the article, where readers can see them.
  if(nativeMenu.matches('nav.toc')){
   nativeMenu.classList.add('gce-reused-toc');
   const heading=nativeMenu.querySelector(':scope > h2,:scope > h3');
   if(heading)heading.classList.add('gce-toc-original-title');
  }
  if(nativeMenu.matches('.barrier-controls')){
   menu.classList.add('gce-barrier-filter-menu');
   const caption=()=>{summary.textContent=t('Choose a measure and filter','Choisir une mesure et filtrer');};
   caption();new MutationObserver(caption).observe(root,{attributes:true,attributeFilter:['lang']});
  }
  // The report menu has inline separator text nodes, unnecessary in the sidebar.
  for(const n of [...nativeMenu.childNodes])if(n.nodeType===3&&/^[\s·|]+$/.test(n.textContent))n.remove();
 }else if(!existing){
  let menu,details,nav,ul,layout,lastSignature='',timer;
  const used=new Set();
  const visible=h=>!h.closest('[hidden],[aria-hidden="true"],nav,dialog,.gce-section-menu,.gce-replaced-toc')&&h.getClientRects().length>0;
  const label=h=>(h.innerText||h.textContent||'').replace(/\s+/g,' ').trim();
  function sectionTarget(h){
   const section=h.closest('section[id],article[id],.subsection[id],.period[id]');
   if(section&&section.querySelector('h2,h3')===h&&!used.has(section.id))return section.id;
   if(h.id)return h.id;
   const slug=label(h).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,65)||'section';
   let id='gce-section-'+slug,i=2;while(document.getElementById(id))id='gce-section-'+slug+'-'+i++;
   h.id=id;return id;
  }
  function refreshMenu(){
   main.querySelectorAll('h1').forEach(h=>{if(!h.closest('dialog'))h.classList.add('gce-page-title')});
   const candidates=[...main.querySelectorAll('h2,h3')].filter(h=>visible(h)&&label(h)&&!h.closest('table,figure,.gcw-dialog,.gce-data-assistant,aside')&&(h.tagName==='H2'||h.id||h.parentElement?.matches('section,article,.subsection[id],.period[id]')));
   used.clear();const rows=[];
   for(const h of candidates){const id=sectionTarget(h);if(used.has(id))continue;used.add(id);rows.push({id,label:label(h),sub:h.tagName==='H3'})}
   if(!rows.length){
    const title=[...document.querySelectorAll('h1.gce-page-title')].find(h=>visible(h)&&label(h));
    if(!title)return;
    rows.push({id:sectionTarget(title),label:t('Overview','Aperçu'),sub:false});
   }
   // Preserve every original jump destination. Only suppress a contextual
   // menu once every one of its links is present in the shared outline.
   const contextualMenus='nav.jump,nav.period-nav,nav.toc,ul.wda-jump,ul.cta-jump';
   const redundant=[...main.querySelectorAll(contextualMenus)].filter(n=>{
    if(n.querySelector('button,select,input,textarea,form'))return false;
    // Staffing deliberately hides legacy links handled by its recruitment picker.
    // Do not confuse those hidden links with currently available destinations.
    const links=[...n.querySelectorAll('a[href]')].filter(a=>!n.matches('ul.wda-jump,ul.cta-jump')||!a.closest('[hidden],[aria-hidden="true"]'));
    return links.length>1&&links.every(a=>a.getAttribute('href').startsWith('#')&&rows.some(row=>row.id===decodeURIComponent(a.hash.slice(1))));
   });
   for(const n of main.querySelectorAll(contextualMenus))n.classList.toggle('gce-replaced-toc',redundant.includes(n));
   if(!menu){
    layout=document.createElement('div');layout.className='gce-page-layout';
    menu=document.createElement('aside');menu.className='gce-section-menu';
    details=document.createElement('details');wireSectionMenu(details);
    const summary=document.createElement('summary');summary.className='gce-section-menu-title';
    nav=document.createElement('nav');ul=document.createElement('ul');nav.append(ul);details.append(summary,nav);menu.append(details);
    main.before(layout);layout.append(menu,main);
    if(equityGroupOutline){wireEquityGroupOutline(layout,menu,details,nav);keepGroupBookmark(menu,nav);}
    // A contextual menu is hidden only if all its destinations remain reachable.
   }
   const heading=t('On this page','Sur cette page');if(!equityGroupOutline)details.querySelector('summary').textContent=heading;nav.setAttribute('aria-label',heading);
   const signature=JSON.stringify(rows);if(signature===lastSignature)return;lastSignature=signature;
   const fragment=document.createDocumentFragment();
   for(const row of rows){const li=document.createElement('li'),a=document.createElement('a');if(row.sub)li.className='gce-subheading';a.href='#'+encodeURIComponent(row.id);a.textContent=row.label;li.append(a);fragment.append(li)}
   ul.replaceChildren(fragment);
   nav.dispatchEvent(new Event('gce:menu-updated'));
   nav.querySelectorAll('a').forEach(a=>{if(a.hash===location.hash)a.setAttribute('aria-current','location')});
  }
  // Every generated outline follows the reader's language as soon as it changes.
  // Content changes are batched, but a page that keeps updating its tables or
  // charts must never postpone the refresh indefinitely, so a pending refresh is
  // not restarted by later changes.
  const refreshNow=()=>{clearTimeout(timer);timer=0;refreshMenu();};
  const queue=()=>{
   if(timer)return;
   timer=setTimeout(()=>{timer=0;refreshMenu();},250);
  };
  // Page handlers may translate headings in the same event or mutation delivery.
  // Refresh immediately, then reconcile once after those handlers finish.
  const refreshLocale=()=>{refreshNow();queueMicrotask(refreshNow);};
  refreshMenu();
  main.addEventListener('gce:content-rendered',refreshNow);
  new MutationObserver(queue).observe(main,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','aria-hidden']});
  new MutationObserver(refreshLocale).observe(root,{attributes:true,attributeFilter:['lang']});
  document.addEventListener('langchange',refreshLocale);
  let scrollFrame=0;
  const currentSection=()=>{
   scrollFrame=0;if(!nav)return;
   const links=[...nav.querySelectorAll('a')];let active=links[0];
   for(const a of links){let target;try{target=document.getElementById(decodeURIComponent(a.hash.slice(1)))}catch{continue}if(target&&target.getBoundingClientRect().top<=110)active=a;else if(target)break;}
   for(const a of links){if(a===active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')}
  };
  const scheduleCurrent=()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(currentSection)};
  if(!equityGroupOutline){window.addEventListener('scroll',scheduleCurrent,{passive:true});window.addEventListener('hashchange',scheduleCurrent);scheduleCurrent();}
 }
}
// Add a small local section finder only to long, flat section lists. It never
// filters the page contents or changes any source/data table.
function enhanceSectionFinder(nav){
 if(!nav||nav.dataset.gceSectionFinder||nav.querySelector('details,select,button,input,form'))return;
 const links=()=>[...nav.querySelectorAll('a[href^="#"]')];
 if(links().length<12)return;
 const entries=links().map(a=>a.closest('li')).filter(Boolean);
 if(entries.length!==links().length||new Set(entries).size!==entries.length||entries.some(li=>li.querySelector('ul,ol')))return;
 nav.dataset.gceSectionFinder='1';
 const wrap=document.createElement('div');wrap.className='gce-section-finder';
 const label=document.createElement('label'),input=document.createElement('input'),status=document.createElement('p');
 input.type='search';input.autocomplete='off';status.className='gce-section-finder-status';status.setAttribute('role','status');
 label.append(input);wrap.append(label,status);if(nav.matches('.contents')){const list=nav.querySelector(':scope > ol,:scope > ul');if(list)list.before(wrap);else nav.prepend(wrap)}else nav.before(wrap);
 const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const filter=()=>{const q=normalize(input.value.trim());let count=0;for(const a of links()){const li=a.closest('li');if(!li)continue;const match=normalize(a.textContent).includes(q);li.hidden=!match;if(match)count++}status.textContent=q?(count?t(count+' matching sections',count+' sections correspondantes'):t('No matching sections','Aucune section correspondante')):''};
 const localize=()=>{input.placeholder=t('Find a section','Trouver une section');input.setAttribute('aria-label',input.placeholder);filter()};
 input.addEventListener('input',filter);nav.addEventListener('gce:menu-updated',filter);new MutationObserver(localize).observe(root,{attributes:true,attributeFilter:['lang']});localize();
}
if(!home){
 const scan=()=>{for(const nav of document.querySelectorAll('.gce-section-menu nav,.page-grid>.contents, .desktop-toc nav'))enhanceSectionFinder(nav)};
 scan();let finderTimer;new MutationObserver(()=>{clearTimeout(finderTimer);finderTimer=setTimeout(scan,200)}).observe(main,{childList:true,subtree:true});
 // A simple end-of-page return link; leave existing navigation and footer alone.
 if(!main.querySelector('.gce-return-to-start')){
  const p=document.createElement('p');p.className='gce-return-to-start';
  const a=document.createElement('a');a.href='#gce-global-shell';p.append(a);
  const localize=()=>a.textContent=t('↑ Back to top','↑ Retour en haut');
  localize();new MutationObserver(localize).observe(root,{attributes:true,attributeFilter:['lang']});
  const footer=main.querySelector(':scope > footer');if(footer)footer.before(p);else main.append(p);
 }
}
new MutationObserver(refreshLabels).observe(root,{attributes:true,attributeFilter:['lang']});
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(start,0),{once:true});else setTimeout(start,0);
})();

/* Load context-specific original data only on department profiles and group hubs. */
(()=>{const current=document.currentScript;if(!current?.src)return;const base=new URL('./',current.src);const relative=location.pathname.slice(base.pathname.length).replace(/index\.html$/,'');const group=/^(women-femmes\/|communities\/(?:indigenous|black)\/|racialized-racises\/|pride-fierte\/|accessibility-inclusion\/disability-data\.html)(?:fr\.html|index-fr\.html)?$/.test(relative);const dept=!!document.querySelector('#lang-en .page-grid>nav.contents')&&!!document.querySelector('#lang-fr .page-grid>nav.contents');if(!group&&!dept)return;if(document.querySelector('script[data-gce-context-files]'))return;const script=document.createElement('script');script.src=new URL('assets/contextual-source-files.js?v=20261203-context',base).href;script.dataset.gceContextFiles='1';script.defer=true;document.head.append(script)})();
/* Department profiles: one header and one display entry.
   Department pages carry an older header with a second brand, a second language button and an
   Accessibility button. The extra display options (text spacing, reduced motion, tables instead of
   charts) are unique, so the button moves into the shared display group. The page links move to the
   top of the page. The old language button stays rendered but hidden, because the shared language
   button operates it. Per-section "Back to top" links are removed when the shared end-of-page return
   link is present. */
(()=>{
'use strict';
const french=()=>document.documentElement.lang.toLowerCase().startsWith('fr');
function merge(){
 const bar=document.getElementById('gce-global-shell'),controls=bar&&bar.querySelector('.gce-display-controls');
 const legacy=document.querySelector('header.site-header'),toggle=document.getElementById('accessibility-toggle');
 if(!controls||!legacy||!toggle||legacy.dataset.gceMerged)return !!(legacy&&legacy.dataset.gceMerged);
 legacy.dataset.gceMerged='1';
 toggle.dataset.labelEn='More display options';toggle.dataset.labelFr='Autres options d’affichage';
 toggle.textContent=french()?toggle.dataset.labelFr:toggle.dataset.labelEn;
 toggle.classList.add('gce-more-display');controls.append(toggle);
 const panel=document.getElementById('accessibility-panel');if(panel)bar.after(panel);
 const actions=legacy.querySelector('.header-actions'),main=document.querySelector('main,[role="main"]');
 if(actions&&main){
  const row=legacy.querySelector('.header-row')||legacy;
  for(const a of [...actions.querySelectorAll(':scope > a[href]')]){if(a.dataset.labelEn==='All organizations'||['../','./','../index.html','../../'].includes(a.getAttribute('href')))row.append(a);}
  const language=actions.querySelector('#language');if(language)row.append(language);
  actions.classList.add('gce-profile-actions');
  const label=()=>actions.setAttribute('aria-label',french()?'Actions pour ce ministère ou organisme':'Actions for this department or agency');
  label();new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  actions.setAttribute('role','navigation');
  const profileTools=main.querySelector('[data-gce-profile-tools]');
  if(profileTools)profileTools.append(actions);else main.prepend(actions);
 }
 legacy.classList.add('gce-merged-legacy-header');legacy.setAttribute('aria-hidden','true');
 for(const el of legacy.querySelectorAll('a,button'))el.tabIndex=-1;
 return true;
}
function trimReturnLinks(){
 if(!document.querySelector('.gce-return-to-start'))return;
 for(const a of document.querySelectorAll('.section-tools > a[href^="#"]')){
  if(/^\s*(Back to top|Haut de la page|Retour en haut)\s*$/i.test(a.textContent))a.remove();
 }
}
function run(){
 let tries=0;
 const step=()=>{const done=merge();trimReturnLinks();if(!done&&document.querySelector('header.site-header')&&++tries<20)setTimeout(step,150);};
 setTimeout(step,0);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run,{once:true});else run();
})();

/* Shared group-level comparison entry points, without duplicating the source-file browser. */
(()=>{const current=document.currentScript;if(!current?.src)return;const base=new URL('./',current.src),relative=location.pathname.slice(base.pathname.length).replace(/index\.html$/,'');if(!/^(women-femmes\/|communities\/(?:indigenous|black)\/|racialized-racises\/|pride-fierte\/|accessibility-inclusion\/disability-data\.html)(?:fr\.html|index-fr\.html)?$/.test(relative))return;if(document.querySelector('script[data-gce-group-links]'))return;const script=document.createElement('script');script.src=new URL('assets/group-comparison-links.js?v=20261203-1',base).href;script.dataset.gceGroupLinks='1';script.defer=true;document.head.append(script)})();

// One banner landmark: screen readers list every page-level header as a "banner". Older page headers kept for
// their controls stay visible and usable but are no longer announced as a second or third site banner.
(()=>{const inside='article,aside,main,nav,section,[role=main],[role=region],[role=navigation],[role=complementary],[role=article]';
function oneBanner(){const g=document.getElementById('gce-global-shell');if(!g)return;
 document.querySelectorAll('header:not([role]),[role=banner]').forEach(h=>{if(h===g||h.contains(g)||g.contains(h)||h.closest(inside))return;h.setAttribute('role','none');h.dataset.gceBannerMerged='1'});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',oneBanner,{once:true});else oneBanner();
new MutationObserver(m=>{if(m.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('header,[role=banner]')||n.querySelector&&n.querySelector('header,[role=banner]')))))oneBanner()}).observe(document.documentElement,{childList:true,subtree:true});})();

/* The public-service careers view reuses the staffing indicators, not another data copy. */
(()=>{
 const careers=document.getElementById('view-flows'),script=document.currentScript;
 if(!careers||!script?.src||careers.querySelector('.gce-drf'))return;
 const mount=document.createElement('section');mount.id='staffing-performance';mount.className='gce-drf';mount.dataset.drf='all';
 careers.append(mount);
 const loader=document.createElement('script');loader.src=new URL('gc-staffing-indicators.js?v=1',script.src).href;document.head.append(loader);
})();

/* Source-specific evidence at a glance; retain the department's existing section menu. */
(()=>{const current=document.currentScript;if(!current?.src||!document.querySelector('script[src*="department-page.js"],script[src*="department-depth.js"]')||document.querySelector('script[data-gce-department-overview]'))return;const s=document.createElement('script');s.src=new URL('assets/department-overview.js?v=20261204-2',current.src).href;s.dataset.gceDepartmentOverview='true';s.defer=true;document.head.append(s);})();

/* One header. Pages that load gc-workspace.js also carry the workspace header (#gcw-header) with a second brand,
   second navigation and second language control. Its unique functions (Search, Tools and guides: saved evidence,
   briefing, compare, assistant) move into the shared header. The duplicate brand, links and language button stay in
   the page but are hidden, because the shared controls operate them. */
(()=>{
'use strict';
let tries=0;
function merge(){
 const bar=document.getElementById('gce-global-shell'),ws=document.getElementById('gcw-header');
 if(!bar||!ws||document.getElementById('gc-dashboard'))return !!(ws&&ws.dataset.gceMergedWorkspace);
 if(ws.dataset.gceMergedWorkspace)return true;
 const inner=bar.querySelector('.gce-global-inner');if(!inner)return false;
 ws.dataset.gceMergedWorkspace='1';ws.classList.add('gce-workspace-tools');
 const language=inner.querySelector('.gce-global-language');
 if(language)language.before(ws);else inner.append(ws);
 bar.classList.add('gce-has-workspace-tools');
 // The workspace links to the three areas duplicate the shared navigation. Keep its tools menu, drop the second navigation landmark.
 const flatten=()=>{const n=ws.querySelector(':scope > nav.gcw-nav');if(!n)return;const d=document.createElement('div');d.className=n.className;for(const c of [...n.children])if(!c.matches('a'))d.append(c);n.replaceWith(d);};
 flatten();new MutationObserver(flatten).observe(ws,{childList:true});
 document.dispatchEvent(new Event('gce-refresh-shell'));
 const ctx=document.getElementById('gcw-context');if(ctx)bar.after(ctx);
 return true;
}
function run(){const step=()=>{if(!merge()&&++tries<40)setTimeout(step,150);};step();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run,{once:true});else run();
})();
