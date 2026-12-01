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
 const language=el('button','',inner);language.type='button';language.className='gce-global-language';language.hidden=true;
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


/* Shared local contents menu. Keep established department/career sidebars and
   turn inline contents lists into a single sticky desktop menu on other pages. */
(()=>{
'use strict';
const init=()=>{
 const main=document.querySelector('main,[role="main"]');
 if(!main||document.querySelector('[data-gce-page-contents]'))return;
 // These templates already provide a desktop sidebar and mobile selector.
 if(main.querySelector('.page-grid nav.contents,.desktop-toc nav'))return;
 const isFr=()=>document.documentElement.lang.toLowerCase().startsWith('fr');
 const t=(en,fr)=>isFr()?fr:en;
 const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
 const shown=n=>!!n?.getClientRects().length&&!n.closest('[hidden]')&&getComputedStyle(n).visibility!=='hidden';
 const title=n=>{
  if(!n)return '';
  const lang=isFr()?'fr':'en';
  const translated=n.getAttribute('data-gce-'+lang)||n.getAttribute('data-'+lang)||n.getAttribute('data-label-'+lang);
  if(translated)return clean(translated);
  const specific=[...n.querySelectorAll('[lang],.recourse-en,.recourse-fr,.en,.fr')].filter(x=>(x.lang|| (x.classList.contains('fr')||x.classList.contains('recourse-fr')?'fr':x.classList.contains('en')||x.classList.contains('recourse-en')?'en':'')).toLowerCase().startsWith(lang));
  if(specific.length)return clean(specific.filter(x=>!specific.some(y=>y!==x&&y.contains(x))).map(x=>x.getAttribute('data-'+lang)||x.textContent).join(' '));
  const translatedChild=[...n.querySelectorAll('[data-'+lang+'],[data-gce-'+lang+']')].find(x=>x.getAttribute('data-'+lang)||x.getAttribute('data-gce-'+lang));
  return clean(translatedChild?.getAttribute('data-'+lang)||translatedChild?.getAttribute('data-gce-'+lang)||n.textContent);
 };
 const target=a=>{
  const href=a.getAttribute('href')||'';
  if(!href.startsWith('#')||href.length<2)return null;
  try{const n=document.getElementById(decodeURIComponent(href.slice(1)));return n&&main.contains(n)?n:null;}catch{return null;}
 };
 const nativeMenus=[...main.querySelectorAll('nav.toc,nav.contents,nav.page-toc,nav[aria-label],aside nav')].filter(n=>
  n.matches('nav.toc,nav.contents,nav.page-toc')||/^(on this page|sur cette page)(?:\s*\/.*)?$/i.test(clean(n.getAttribute('aria-label'))));
 // Keep a functioning sticky menu on any additional template.
 if(nativeMenus.some(n=>{for(let a=n;a&&a!==main;a=a.parentElement)if(['sticky','fixed'].includes(getComputedStyle(a).position))return true;return false;}))return;
 const source=nativeMenus.find(n=>shown(n)&&n.querySelectorAll('a[href^="#"]').length>=2&&[...n.querySelectorAll('a[href]')].every(a=>target(a))&&!n.querySelector('button,input,select'));
 const entries=[],seen=new Set();
 const add=(node,label)=>{
  if(!node||seen.has(node)||!shown(node))return;
  if(!title(label))return;
  if(!node.id){let i=entries.length+1;while(document.getElementById('gce-section-'+i))i++;node.id='gce-section-'+i;}
  seen.add(node);entries.push({node,label});
 };
 if(main.id==='gcw-home'){
  // The home page has a deliberately small, ordered set of navigation destinations.
  for(const id of ['department-data','equity-groups','equity-data','related-public-resources','gce-home-help','understand-data']){
   const n=document.getElementById(id);if(n)add(n,n.querySelector('h2,summary'));
  }
 }else if(source)for(const a of source.querySelectorAll('a[href]'))add(target(a),a);
 else {
  const headingFor=n=>n.querySelector('h2,h3')||null;
  for(const n of main.querySelectorAll('section,article,h2')){
   if(n.closest('nav,aside,footer,dialog,[role="dialog"],.first-visit'))continue;
   const parent=n.parentElement.closest('section,article');
   if(parent&&main.contains(parent)&&headingFor(parent))continue;
   if(n.matches('h2')){add(n,n);continue;}
   const h=headingFor(n);if(h)add(n.id?n:h,h);
  }
 }
 // Short pages do not need a redundant one-link menu.
 if(entries.length<2)return;
 const style=document.createElement('style');
 style.textContent=[
 '.gce-page-layout{display:grid;grid-template-columns:minmax(190px,236px) minmax(0,1fr);align-items:start;gap:clamp(1rem,2vw,2rem);width:min(100%,1550px);margin-inline:auto;padding-inline:clamp(.6rem,1.5vw,1.25rem);box-sizing:border-box}',
 '.gce-page-layout>main,.gce-page-layout>[role=main]{min-width:0;width:100%;max-width:100%;margin-inline:0;box-sizing:border-box}',
 '.gce-page-contents{position:sticky;top:1rem;align-self:start;min-width:0;max-height:calc(100vh - 2rem);overflow:auto;overscroll-behavior:contain;background:var(--gce-toc-bg,#f1f6f9);color:var(--gce-toc-ink,#173044);border:1px solid var(--gce-toc-border,#b9cad8);border-radius:.6rem;padding:.8rem .65rem;font:400 .9rem/1.4 system-ui,sans-serif;box-sizing:border-box;z-index:4}',
 '.gce-page-contents .gce-toc-title{font-weight:750;margin:0 .4rem .55rem;font-size:1rem;color:inherit}',
 '.gce-page-contents ol{list-style:none;margin:0;padding:0;display:block}',
 '.gce-page-contents li{margin:0;padding:0;display:block}',
 '.gce-page-contents a{display:block;padding:.48rem .5rem;margin:0;border-left:3px solid transparent;border-radius:.2rem;color:inherit!important;text-decoration:none;overflow-wrap:anywhere;font-weight:550;white-space:normal}',
 '.gce-page-contents a:hover,.gce-page-contents a[aria-current=location]{background:var(--gce-toc-active,#dcebf7);border-left-color:var(--gce-toc-accent,#0a5795);text-decoration:underline;text-underline-offset:.15em;font-weight:750}',
 '.gce-page-contents a:focus-visible,.gce-page-contents select:focus-visible{outline:3px solid var(--gce-toc-accent,#0a5795);outline-offset:2px}',
 '.gce-page-contents select,.gce-page-contents label{display:none}',
 '.gce-toc-replaced[hidden]{display:none!important}',
 'html[data-theme=dark],html.dark,body[data-theme=dark],body.dark{--gce-toc-bg:#152c38;--gce-toc-ink:#f2f6f7;--gce-toc-border:#6f8791;--gce-toc-active:#294b5f;--gce-toc-accent:#a2dfd5}',
 '@media(max-width:1099px){.gce-page-layout{display:block;padding-inline:0}.gce-page-contents{top:0;max-height:none;margin:0 .65rem .65rem;padding:.55rem .7rem;overflow:visible}.gce-page-contents ol,.gce-page-contents .gce-toc-title{display:none}.gce-page-contents label{display:block;font-weight:750;margin-bottom:.25rem}.gce-page-contents select{display:block;width:100%;min-width:0;max-width:100%;font:inherit;color:inherit;background:var(--gce-toc-bg,#f1f6f9);border:1px solid var(--gce-toc-border,#b9cad8);border-radius:.3rem;padding:.45rem}.gce-section-target{scroll-margin-top:5.5rem}}',
 '@media print{.gce-page-contents{display:none!important}.gce-page-layout{display:block;padding:0;width:100%}}',
 '@media(forced-colors:active){.gce-page-contents a[aria-current=location]{border-left-color:Highlight;outline:1px solid Highlight}}'
 ].join('\n');
 document.head.append(style);
 const layout=document.createElement('div');layout.className='gce-page-layout';
 const nav=document.createElement('nav');nav.className='gce-page-contents';nav.dataset.gcePageContents='1';
 const caption=document.createElement('p');caption.className='gce-toc-title';nav.append(caption);
 const label=document.createElement('label');label.htmlFor='gce-page-section';nav.append(label);
 const select=document.createElement('select');select.id='gce-page-section';nav.append(select);
 const placeholder=document.createElement('option');placeholder.value='';select.append(placeholder);
 const ol=document.createElement('ol');nav.append(ol);
 for(const item of entries){
  const li=document.createElement('li'),a=document.createElement('a'),option=document.createElement('option');
  a.href='#'+encodeURIComponent(item.node.id);option.value=item.node.id;
  item.node.classList.add('gce-section-target');li.append(a);ol.append(li);select.append(option);
  item.a=a;item.li=li;item.option=option;
 }
 main.before(layout);layout.append(nav,main);
 if(source){source.classList.add('gce-toc-replaced');source.hidden=true;}
 // The recourse header mixes links to other pages with same-page shortcuts.
 // Keep cross-page links, remove only shortcuts now available in the local menu.
 if(document.body.classList.contains('recourse-guide')){
  for(const a of document.querySelectorAll('body > nav.nav a[href^="#"]')){
   if(entries.some(e=>e.node===target(a))){a.classList.add('gce-toc-replaced');a.hidden=true;}
  }
 }
 function refresh(){
  const heading=t('On this page','Sur cette page');
  caption.textContent=label.textContent=heading;nav.setAttribute('aria-label',heading);
  placeholder.textContent=t('Choose a section','Choisir une section');
  for(const e of entries){e.a.textContent=e.option.textContent=title(e.label);const visible=shown(e.node);e.li.hidden=e.option.hidden=!visible;}
 }
 let active=null,queued=false;
 function update(){
  queued=false;const visible=entries.filter(e=>shown(e.node));
  const line=Math.max(96,nav.getBoundingClientRect().bottom*(matchMedia('(max-width:1099px)').matches?1:0)+12);
  let next=visible[0]||null;
  for(const e of visible){if(e.node.getBoundingClientRect().top<=line)next=e;else break;}
  if(visible.length&&window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-4)next=visible[visible.length-1];
  if(next===active)return;
  if(active)active.a.removeAttribute('aria-current');
  active=next;select.value=next?.node.id||'';
  if(next){
   next.a.setAttribute('aria-current','location');
   if(matchMedia('(min-width:1100px)').matches){
    const r=next.a.getBoundingClientRect(),box=nav.getBoundingClientRect();
    if(r.top<box.top+8)nav.scrollTop-=box.top+8-r.top;
    else if(r.bottom>box.bottom-8)nav.scrollTop+=r.bottom-box.bottom+8;
   }
  }
 }
 const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(update);}};
 select.addEventListener('change',()=>{const e=entries.find(x=>x.node.id===select.value);if(!e)return;location.hash=encodeURIComponent(e.node.id);e.node.scrollIntoView({block:'start'});schedule();});
 window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',()=>{refresh();schedule();});window.addEventListener('hashchange',schedule);
 new MutationObserver(()=>{refresh();schedule();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 // Language switches may update translated text and visibility asynchronously.
 for(const event of ['recourse:language','gcw:language','languagechange'])document.addEventListener(event,()=>requestAnimationFrame(()=>{refresh();schedule();}));
 refresh();schedule();
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
