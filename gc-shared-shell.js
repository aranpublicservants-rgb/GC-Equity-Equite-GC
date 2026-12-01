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
 const utilities=el('div','',inner);utilities.className='gce-global-utilities';
 const assistant=el('a','',utilities);assistant.className='gce-global-assistant';
 const language=el('button','',utilities);language.type='button';language.className='gce-global-language';language.hidden=true;
 function nativeLanguage(){
  const other=fr()?'en':'fr',pair=fr()?['#enLang','#enBtn']:['#frLang','#frBtn'];
  const selectors=[...pair,'#gcw-lang','#lang-switch','#language','#switch-language','#language-switch','#langbtn','#switch','#lang','a[hreflang="'+other+'"]'];
  for(const sel of selectors){for(const candidate of document.querySelectorAll(sel)){if(bar.contains(candidate)||!candidate.matches('button,a[href]')||candidate.closest('[hidden]')||!candidate.getClientRects().length||candidate.disabled)continue;
   const declared=candidate.getAttribute('hreflang')||candidate.getAttribute('lang');
   if(declared&&declared.toLowerCase().slice(0,2)!==other)continue;
   if(candidate.tagName==='A'){try{const u=new URL(candidate.href);if(u.origin!==location.origin||!u.pathname.startsWith(base.pathname))continue;}catch{continue;}}
   return candidate;
  }}return null;
 }
 language.addEventListener('click',()=>{const candidate=nativeLanguage();if(candidate)candidate.click();});
 const main=document.querySelector('main,[role="main"]');
 const targetId=main?(main.id||(main.id='gce-global-main')):'';
 const existing=[...document.querySelectorAll('a.skip-link,a.gcw-skip,a.gce-global-skip')].filter(a=>a.getAttribute('href')==='#'+targetId);
 const skip=existing.find(a=>a.id==='skip')||existing[0]||el('a','');
 skip.classList.add('gce-global-skip');skip.dataset.gcePrimarySkip='1';
 for(const duplicate of existing)if(duplicate!==skip)duplicate.remove();
 let extra=null;const extraTarget=document.getElementById('org-search')||document.getElementById('trk-search');
 if(extraTarget){extra=el('a','');extra.className='gce-global-skip';extra.dataset.gceSkipExtra='1';extra.href='#'+extraTarget.id;}
 const note=el('p','',bar);note.className='gce-global-note';
 function refresh(){
  brand.textContent=L('GC Equity / Équité-GC','Équité-GC / GC Equity');brand.href=route('index.html');brand.setAttribute('aria-label',L('GC Equity / Équité-GC home page','Équité-GC / GC Equity, page d’accueil'));
  nav.setAttribute('aria-label',L('GC Equity site navigation','Navigation du site Équité-GC'));
  for(let i=0;i<items.length;i++){const [path,hash,en,f]=items[i],a=links[i];a.textContent=L(en,f);a.href=route(path,hash);const u=new URL(a.href);const current=location.pathname.replace(/index\.html$/,'');const next=u.pathname.replace(/index\.html$/,'');if(next===current&&hash===location.hash.slice(1))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
  assistant.textContent=L('Find data and help','Trouver des données et de l’aide');
  const destination=new URL(route('index.html','gce-front-door'));
  const current=location.pathname.slice(base.pathname.length).replace(/(^|\/)index\.html$/,'$1').replace(/^communities\/indigenous\/fr\.html$/,'communities/indigenous/');
  if(current&&/^[a-z0-9][a-z0-9/-]*\/?$/.test(current)&&current.length<=150)destination.searchParams.set('assistantFrom',current);
  const g=new URL(location.href).searchParams.get('group');
  if(['w','i','d','v','b','lgbt','man'].includes(g))destination.searchParams.set('assistantGroup',g);
  assistant.href=destination.href;
  const target=nativeLanguage();language.hidden=!target;language.textContent=L('Français','English');language.lang=fr()?'en':'fr';language.setAttribute('aria-label',L('Lire cette page en français','Read this page in English'));
  skip.textContent=L('Skip to main content','Passer au contenu principal');
  if(extra)extra.textContent=extraTarget.id==='org-search'?L('Skip to department picker','Passer au choix du ministère ou de l’organisme'):L('Skip to filters','Passer aux filtres');
  note.textContent=L('Independent resource based on published information. Not an official Government of Canada website.','Ressource indépendante fondée sur des renseignements publiés. Ce site n’est pas un site officiel du gouvernement du Canada.');
 }
 if(main){skip.href='#'+targetId;main.setAttribute('tabindex','-1');main.classList.add('gce-skip-target');}else skip.hidden=true;
 document.body.prepend(bar);if(main){document.body.prepend(skip);if(extra)skip.after(extra);}refresh();
 function activateSkip(e){const a=e.target.closest?.('a[data-gce-primary-skip],a[data-gce-skip-extra]');if(!a||e.type==='keydown'&&e.key!=='Enter')return;const target=document.getElementById(a.getAttribute('href').slice(1));if(!target)return;e.preventDefault();e.stopImmediatePropagation();if(a.hasAttribute('data-gce-primary-skip'))target.setAttribute('tabindex','-1');target.scrollIntoView({block:a.hasAttribute('data-gce-primary-skip')?'start':'center',behavior:'instant'});target.focus({preventScroll:true});}
 document.addEventListener('keydown',activateSkip,true);document.addEventListener('click',activateSkip,true);
 new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 window.addEventListener('hashchange',refresh);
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

/* Apply the same local contents layout to the three group hubs that already have a
   bilingual contents list. Move existing nodes, never rebuild tables or controls. */
(()=>{const script=document.currentScript;if(!script?.src)return;
 const root=new URL('./',script.src),relative=location.pathname.slice(root.pathname.length);
 if(!/^(women-femmes|racialized-racises|pride-fierte)\/(?:index\.html)?$/.test(relative))return;
 function layout(){
  const main=document.querySelector('main'),menu=main?.querySelector(':scope > nav.toc');
  if(!menu||menu.closest('.gce-reference-layout'))return;
  const content=document.createElement('div'),grid=document.createElement('div');
  grid.className='gce-reference-layout';content.className='gce-reference-content';
  const following=[];for(let node=menu.nextSibling;node;node=node.nextSibling)following.push(node);
  if(!following.some(node=>node.nodeType===1))return;
  menu.before(grid);menu.classList.add('gce-reference-contents');grid.append(menu,content);content.append(...following);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',layout,{once:true});else layout();
})();

/* Reference outline for legacy evidence pages. Use existing content and anchors, not
   duplicate pages, copied data or a second set of controls. Explicitly scoped to
   reviewed legacy routes; complex filters retain their native section controls. */
(()=>{const script=document.currentScript;if(!script?.src)return;
 const root=new URL('./',script.src),route=location.pathname.slice(root.pathname.length).replace(/\/index\.html$/,'/');
 const plans={
 'branch-equity.html':{scope:'main',head:'h2',min:3},
 'communities/filipino/':{scope:'main',head:':scope > section[id] > h2',min:3},
 'resource-library/':{scope:'main',head:'#resources > article > h2',min:3},
 'duty-to-accommodate/accessibility.html':{scope:'main > .wrap',head:'h2',min:3},
 'communities/indigenous/fr.html':{scope:'main',existing:':scope > nav'},
 'equity-history/employee-networks/':{scope:'main',existing:'header nav:has(a[href="#timeline"])',outer:true},
 'reports.html':{scope:'main',existing:'.report-nav'},
 'source-access.html':{scope:'main',head:'h2[id]',min:3},
 'data-coverage.html':{scope:'main > [data-cov-lang]',head:':scope > h2',min:2},
 'register-copies.html':{scope:'main > [data-cov-lang]',head:':scope > h2',min:2},
 'where-data-agree-guide.html':{scope:'main > [lang]',head:'h2',min:3},
 'isc/racialized-employees/':{scope:'main',head:'h2',min:3},
 'departmental-plans-2026-27/':{scope:'main',head:'h2',min:3},
 'accessibility-inclusion/disability-data.html':{scope:'main',head:'h2',min:3},
 'communities/black/':{scope:'main',head:'h2[id^="first-"]',min:3},
 'equity-history/employee-networks/support-tracker/':{scope:'main',head:'h2',min:3}
 };
 const p=plans[route];if(!p)return;
 const fr=()=>document.documentElement.lang.toLowerCase().startsWith('fr');
 const label=()=>fr()?'Sur cette page':'On this page';
 const visible=e=>e.getClientRects().length>0&&!e.closest('[hidden]')&&getComputedStyle(e).visibility!=='hidden';
 function name(h){return (h.innerText||h.textContent).replace(/\s+/g,' ').trim();}
 function layout(){
  for(const scope of document.querySelectorAll(p.scope)){
   if(scope.querySelector(':scope > .gce-reference-layout'))continue;
   let menu=p.existing?(p.outer?document.querySelector(p.existing):scope.querySelector(p.existing)):null;
   const heads=p.head?[...scope.querySelectorAll(p.head)].filter(h=>!h.closest('table,details,nav,[data-gce-extension],.first-visit,.gce-reference-contents')):[];
   if(!menu&&heads.length<(p.min||3))continue;
   let first=menu&&!p.outer?menu:heads[0]||scope.firstElementChild;
   while(first&&first.parentElement!==scope)first=first.parentElement;
   if(!first)continue;
   // Never move a title/introduction into the contents column; if the first
   // heading is inside the only content wrapper, use that whole wrapper.
   if(!menu){
    menu=document.createElement('nav');menu.setAttribute('aria-label',label());
    const ul=document.createElement('ul');menu.append(ul);
    heads.forEach((h,i)=>{
     let target=h.closest('section[id],article[id]')||h;
     if(!target.id){let id='gce-outline-'+(scope.getAttribute('lang')||scope.id||'main')+'-'+(i+1);while(document.getElementById(id))id+='-section';target.id=id;}
     const li=document.createElement('li'),a=document.createElement('a');a.href='#'+target.id;a.textContent=name(h);a.dataset.gceHeading=target.id;li.append(a);ul.append(li);
    });
    first.before(menu);
   }else if(p.outer){first.before(menu);}
   // Retain all original nav destinations and any existing event handlers.
   menu.classList.add('gce-reference-contents');menu.setAttribute('aria-label',label());
   if(!menu.querySelector('ul,ol')){
    const direct=[...menu.children].filter(e=>e.matches('a[href]'));
    if(direct.length>=2){const list=document.createElement('ul');for(const a of direct){const li=document.createElement('li');li.append(a);list.append(li);}for(const n of [...menu.childNodes])if(n.nodeType===3&&/^[\s·|]+$/.test(n.textContent))n.remove();menu.append(list);}
   }
   const grid=document.createElement('div'),content=document.createElement('div');grid.className='gce-reference-layout';content.className='gce-reference-content';
   const nodes=[];for(let n=menu.nextSibling;n;n=n.nextSibling)nodes.push(n);
   if(!nodes.some(n=>n.nodeType===1))continue;
   menu.before(grid);grid.append(menu,content);content.append(...nodes);
  }
 }
 function refresh(){
  for(const menu of document.querySelectorAll('.gce-reference-contents')){
   menu.setAttribute('aria-label',label());for(const a of menu.querySelectorAll('[data-gce-heading]')){const h=document.getElementById(a.dataset.gceHeading);if(h&&visible(h)){const heading=h.matches('h2,h3')?h:h.querySelector('h2,h3');if(heading)a.textContent=name(heading);}}
  }
 }
 function init(){layout();refresh();new MutationObserver(()=>{layout();refresh()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
