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
 function refresh(){
  brand.textContent=L('GC Equity / Équité-GC','Équité-GC / GC Equity');brand.href=route('index.html');brand.setAttribute('aria-label',L('GC Equity / Équité-GC home page','Équité-GC / GC Equity, page d’accueil'));
  nav.setAttribute('aria-label',L('GC Equity site navigation','Navigation du site Équité-GC'));
  for(let i=0;i<items.length;i++){const [path,hash,en,f]=items[i],a=links[i];a.textContent=L(en,f);a.href=route(path,hash);const u=new URL(a.href);const current=location.pathname.replace(/index\.html$/,'');const next=u.pathname.replace(/index\.html$/,'');if(next===current&&hash===location.hash.slice(1))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
  const target=nativeLanguage();language.hidden=!target&&!tracker;language.textContent=L('Français','English');language.lang=fr()?'en':'fr';language.setAttribute('aria-label',tracker?L('Interface en français','English interface'):L('Lire cette page en français','Read this page in English'));
  skip.textContent=L('Skip to main content','Passer au contenu principal');
  if(extra)extra.textContent=extraTarget.id==='org-search'?L('Skip to department picker','Passer au choix du ministère ou de l’organisme'):L('Skip to filters','Passer aux filtres');
  note.textContent=L('Independent resource based on published information. Not an official Government of Canada website.','Ressource indépendante fondée sur des renseignements publiés. Ce site n’est pas un site officiel du gouvernement du Canada.');
 }
 if(main){skip.href='#'+targetId;main.setAttribute('tabindex','-1');main.classList.add('gce-skip-target');}else skip.hidden=true;
 document.body.prepend(bar);if(main){document.body.prepend(skip);if(extra)skip.after(extra);}refresh();
 function activateSkip(e){const a=e.target.closest?.('a[data-gce-primary-skip],a[data-gce-skip-extra]');if(!a||e.type==='keydown'&&e.key!=='Enter')return;const target=document.getElementById(a.getAttribute('href').slice(1));if(!target)return;e.preventDefault();e.stopImmediatePropagation();if(target.id==='org-search'&&!target.getClientRects().length){document.querySelector('#gce-home-sidebar a[href="#department-data"]')?.click();}if(a.hasAttribute('data-gce-primary-skip'))target.setAttribute('tabindex','-1');target.scrollIntoView({block:a.hasAttribute('data-gce-primary-skip')?'start':'center',behavior:'instant'});target.focus({preventScroll:true});}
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
 controls.setAttribute('role','group');controls.setAttribute('aria-label',t('Accessibility options','Options d’accessibilité'));
 theme.caption.textContent=t('Display','Affichage');size.caption.textContent=t('Text size','Taille du texte');
 controls.querySelectorAll('option').forEach(o=>o.textContent=french()?o.dataset.fr:o.dataset.en);
}
refreshLabels();
const main=document.querySelector('main,[role="main"]');
if(!main)return;
const home=main.id==='gcw-home';
if(!home){
 const titles=[...main.querySelectorAll('h1')].filter(h=>!h.closest('dialog'));
 if(!titles.length){const title=[...document.querySelectorAll('header h1,.page-heading h1')].find(h=>!bar.contains(h));if(title)titles.push(title)}
 titles.forEach(h=>h.classList.add('gce-page-title'));
 // A department or a guide with a real sticky contents panel keeps its own
 // functional navigation; other pages receive a directory generated from headings.
 const existing=main.querySelector('.page-grid>.contents,.layout>.contents,.desktop-toc');
 // Reuse established section navigation where it already has the complete
 // page outline or native behavior. Preserve its original nodes and listeners.
 const nativeMenu = /\/communities\/indigenous\/(?:index\.html)?$/.test(location.pathname)?document.querySelector('nav.tabs'):
   /\/equity-history\/(?:index\.html)?$/.test(location.pathname)?document.querySelector('#secnav'):
   /\/reports\.html$/.test(location.pathname)?main.querySelector('nav.report-nav'):
   /\/barrier-comparisons\/(?:index\.html)?$/.test(location.pathname)?main.querySelector('.barrier-controls'):null;
 if(nativeMenu && nativeMenu.querySelector('a[href],button')){
  const layout=document.createElement('div');layout.className='gce-page-layout';
  const menu=document.createElement('aside');menu.className='gce-section-menu gce-native-section-menu';
  const details=document.createElement('details');details.open=true;
  const summary=document.createElement('summary');summary.className='gce-section-menu-title';
  const update=()=>{summary.textContent=t('On this page','Sur cette page');};
  update();new MutationObserver(update).observe(root,{attributes:true,attributeFilter:['lang']});
  main.before(layout);layout.append(menu,main);details.append(summary,nativeMenu);menu.append(details);
  nativeMenu.classList.add('gce-native-section-nav');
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
   const candidates=[...main.querySelectorAll('h2,h3')].filter(h=>visible(h)&&label(h)&&!h.closest('table,figure,.gcw-dialog,.gce-data-assistant')&&(h.tagName==='H2'||h.id||h.parentElement?.matches('section,article,.subsection[id],.period[id]')));
   used.clear();const rows=[];
   for(const h of candidates){const id=sectionTarget(h);if(used.has(id))continue;used.add(id);rows.push({id,label:label(h),sub:h.tagName==='H3'})}
   if(!rows.length)return;
   // Preserve every original jump destination. Only suppress a contextual
   // menu once every one of its links is present in the shared outline.
   const redundant=[...main.querySelectorAll('nav.jump,nav.period-nav')].filter(n=>{
    if(n.querySelector('button,select,input,textarea,form'))return false;
    const links=[...n.querySelectorAll('a[href]')];
    return links.length>1&&links.every(a=>a.getAttribute('href').startsWith('#')&&rows.some(row=>row.id===decodeURIComponent(a.hash.slice(1))));
   });
   for(const n of redundant)n.classList.add('gce-replaced-toc');
   if(!menu){
    layout=document.createElement('div');layout.className='gce-page-layout';
    menu=document.createElement('aside');menu.className='gce-section-menu';
    details=document.createElement('details');details.open=true;
    const summary=document.createElement('summary');summary.className='gce-section-menu-title';
    nav=document.createElement('nav');ul=document.createElement('ul');nav.append(ul);details.append(summary,nav);menu.append(details);
    main.before(layout);layout.append(menu,main);
    // The old inline table of contents remains available without JavaScript.
    for(const old of main.querySelectorAll('nav.toc'))if(old.querySelectorAll('a[href^="#"]').length>2)old.classList.add('gce-replaced-toc');
   }
   const heading=t('On this page','Sur cette page');details.querySelector('summary').textContent=heading;nav.setAttribute('aria-label',heading);
   const signature=JSON.stringify(rows);if(signature===lastSignature)return;lastSignature=signature;
   const fragment=document.createDocumentFragment();
   for(const row of rows){const li=document.createElement('li'),a=document.createElement('a');if(row.sub)li.className='gce-subheading';a.href='#'+encodeURIComponent(row.id);a.textContent=row.label;li.append(a);fragment.append(li)}
   ul.replaceChildren(fragment);
   nav.querySelectorAll('a').forEach(a=>{if(a.hash===location.hash)a.setAttribute('aria-current','location')});
  }
  const queue=()=>{clearTimeout(timer);timer=setTimeout(refreshMenu,250)};
  refreshMenu();
  main.addEventListener('gce:content-rendered',()=>{clearTimeout(timer);refreshMenu();});
  new MutationObserver(queue).observe(main,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','aria-hidden']});
  new MutationObserver(queue).observe(root,{attributes:true,attributeFilter:['lang']});
  let scrollFrame=0;
  const currentSection=()=>{
   scrollFrame=0;if(!nav)return;
   const links=[...nav.querySelectorAll('a')];let active=links[0];
   for(const a of links){let target;try{target=document.getElementById(decodeURIComponent(a.hash.slice(1)))}catch{continue}if(target&&target.getBoundingClientRect().top<=110)active=a;else if(target)break;}
   for(const a of links){if(a===active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')}
  };
  const scheduleCurrent=()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(currentSection)};
  window.addEventListener('scroll',scheduleCurrent,{passive:true});window.addEventListener('hashchange',scheduleCurrent);scheduleCurrent();
 }
}
new MutationObserver(refreshLabels).observe(root,{attributes:true,attributeFilter:['lang']});
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(start,0),{once:true});else setTimeout(start,0);
})();

/* Common evidence navigation on all equity-group pages. Reuse the existing
   dashboard, organization/branch explorer and source library; keep local data.
   Same topics and order for every group. No inferred or fabricated values. */
(()=>{
 const script=document.currentScript;if(!script?.src)return;
 const base=new URL('./',script.src);
 const relative=location.pathname.slice(base.pathname.length).replace(/index\.html$/,'');
 const groups={'women-femmes/':'w','communities/indigenous/':'i','communities/indigenous/fr.html':'i','accessibility-inclusion/disability-data.html':'d','racialized-racises/':'v','communities/black/':'b','pride-fierte/':'lgbt'};
 const group=groups[relative];if(!group)return;
 const topics=[
 ['all','All available data','Toutes les données disponibles'],
 ['workforce','Representation, trends and leadership','Représentation, tendances et leadership'],
 ['experience','Employee surveys and workplace barriers','Sondages auprès des employés et obstacles au travail'],
 ['staffing','Hiring, promotions, departures and staffing surveys','Embauche, promotions, départs et sondages sur la dotation'],
 ['pay','Pay and salary distribution','Rémunération et répartition salariale'],
 ['organizations','Departments and agencies','Ministères et organismes'],
 ['branches','Teams and branches','Équipes et directions'],
 ['sources','Source tables and downloads','Tableaux sources et téléchargements']
 ];
 function start(){
  const main=document.querySelector('main,[role="main"]');if(!main)return;
  const section=document.createElement('section');section.id='gce-group-comparison-links';section.dataset.gceGroup=group;
  section.style.cssText='margin:1rem 0 1.5rem;padding:1rem;box-sizing:border-box;min-width:0;max-width:100%;border:1px solid var(--gce-line,currentColor);border-radius:.6rem;overflow-wrap:anywhere';
  const heading=document.createElement('h2'),note=document.createElement('p'),list=document.createElement('ul');
  section.append(heading,note,list);
  list.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr));gap:.35rem .75rem;list-style:none;padding:0;margin:.65rem 0 0';
  function mount(){
   if(main.contains(section))return;
   const hero=main.querySelector(':scope > .hero'),title=main.querySelector(':scope > h1');
   if(hero)hero.after(section);else if(title)title.after(section);else main.prepend(section);
  }
  function refresh(){
   const french=document.documentElement.lang.startsWith('fr');
   heading.textContent=french?'Explorer les données existantes':'Explore existing data';
   note.textContent=french?'Les mêmes sujets sont proposés pour chaque groupe. Les tableaux utilisent les sources déjà hébergées dans Équité-GC. Les ventilations non publiées sont signalées; les résultats des sondages ne sont pas des dénombrements de l’effectif. Les données propres au groupe restent sur cette page.':'Every group has the same topics, using the data already hosted in GC Equity. Unpublished breakdowns are identified; survey results are not workforce counts. Group-specific evidence remains on this page.';
   list.replaceChildren();
   for(const [topic,en,fr] of topics){
    const li=document.createElement('li'),a=document.createElement('a'),u=new URL('index.html',base);
    li.dataset.topic=topic;
    u.searchParams.set('lang',french?'fr':'en');u.searchParams.set('group',group);
    if(topic==='organizations'||topic==='branches'){
     u.hash='department-data';u.searchParams.set('orgTopic',topic==='branches'?'branches':'all');
    }else{
     u.hash='equity-data';if(topic!=='all')u.searchParams.set('topic',topic);
    }
    let href=u.href,extra='';
    if(topic==='pay'&&group==='w'){
     const pay=document.getElementById('pay');if(pay)href='#pay';
    }
    if(topic==='staffing'&&group==='lgbt'){
     // Existing Pride tables cover published identity-specific 2025/2023 survey
     // results. Do not substitute the all-respondent organization extract.
     if(document.getElementById('staffing'))href='#staffing';
     extra=french?'Résultats publiés selon l’orientation sexuelle et l’identité; cet extrait commun ne contient pas de ventilation par organisme pour ce groupe.':'Published sexual-orientation and identity results; the common extract does not include this group by organization.';
    }
    if(topic==='pay'&&group==='lgbt'){
     // No group salary series in the common dashboard. Show sources, not an
     // empty pay view or a different group's figures.
     u.searchParams.set('topic','sources');href=u.href;
     extra=french?'Aucune série salariale propre au groupe dans les tableaux communs; consulter les sources.':'No group salary series in the common tables; consult sources.';
    }
    if(topic==='workforce'&&group==='lgbt'){
     extra=french?'Données de sondage et limites des dénombrements de l’effectif.':'Survey evidence and workforce-count limitations.';
     u.searchParams.set('topic','experience');href=u.href;
    }
    if(topic==='sources')extra=french?'Bibliothèque complète; certaines tables couvrent plusieurs groupes.':'Full library; some source tables cover multiple groups.';
    a.href=href;a.textContent=french?fr:en;a.style.cssText='display:block;padding:.65rem .7rem;min-height:44px;box-sizing:border-box;border:1px solid var(--gce-line,currentColor);border-radius:.35rem;font-weight:650';li.append(a);
    if(extra){const small=document.createElement('small');small.textContent=extra;small.style.cssText='display:block;margin:.3rem .25rem .5rem';li.append(small);}
    list.append(li);
   }
  }
  mount();refresh();
  // The Black page rebuilds its main element when its language or data changes.
  // Reattach the same node rather than duplicating links or listeners.
  new MutationObserver(()=>{if(!main.contains(section))mount();}).observe(main,{childList:true});
  new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

/* W-009: additive evidence for Black and Indigenous employees.
   Read existing hosted source files only; original community evidence remains intact. */
(()=>{
 const script=document.currentScript;if(!script?.src)return;
 const base=new URL('./',script.src),path=location.pathname.slice(base.pathname.length).replace(/index\.html$/,'');
 const group=path==='communities/black/'?'black':/^communities\/indigenous\/(?:fr\.html)?$/.test(path)?'ind':null;
 if(!group)return;
 const fr=()=>document.documentElement.lang.startsWith('fr'),L=(en,f)=>fr()?f:en;
 const el=(tag,parent,txt)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(parent)parent.append(n);return n};
 const number=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))?Number(v):null;
 const fmt=(v,suffix='')=>number(v)===null?L('Not published','Non publié'):Number(v).toLocaleString(fr()?'fr-CA':'en-CA',{maximumFractionDigits:2})+suffix;
 const label=()=>group==='black'?L('Black respondents','Répondants noirs'):L('Indigenous respondents','Répondants autochtones');
 const asset=p=>new URL(p,base).href;
 const request=(p,type)=>fetch(asset(p)).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return type==='json'?r.json():r.text()});
 function download(rows,name){
  const cell=v=>{let s=String(v??'');if(/^[=+@]/.test(s)||/^-(?!\d)/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
  const blob=new Blob(['\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=el('a',document.body);a.href=url;a.download=name;a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function start(){
  const main=document.querySelector('main,[role="main"]');if(!main)return;
  const panel=el('section');panel.id='gce-group-extra-evidence';panel.style.cssText='margin:1rem 0;padding:1rem;border:1px solid var(--gce-line,currentColor);border-radius:.6rem;min-width:0;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere';
  const title=el('h2',panel),intro=el('p',panel);
  const staffing=el('details',panel),staffSummary=el('summary',staffing),staffBody=el('div',staffing);
  const salary=el('details',panel),paySummary=el('summary',salary),payBody=el('div',salary);
  staffing.id='gce-group-staffing-table';salary.id='gce-group-salary-table';
  for(const summary of [staffSummary,paySummary])summary.style.cssText='cursor:pointer;font-weight:650;padding:.65rem 0;min-height:44px;box-sizing:border-box';
  let staffData=null,payData=null,staffPending=false,payPending=false,question='STA_14A',org='';
  const mount=()=>{if(main.contains(panel))return;const previous=main.querySelector('#gce-group-comparison-links');if(previous)previous.after(panel);else main.prepend(panel)};
  function heading(){title.textContent=L('Additional data from existing federal datasets','Données supplémentaires tirées des jeux de données fédéraux existants');intro.textContent=L('These tables supplement the evidence on this page. They use the same source files as the main GC Equity explorer.','Ces tableaux complètent les données de cette page. Ils utilisent les mêmes fichiers sources que l’explorateur principal Équité-GC.');staffSummary.textContent=L('2025 staffing survey by organization','Sondage sur la dotation de 2025 par organisme');paySummary.textContent=L('Median salary estimates, 2017–2025','Estimations du salaire médian, 2017-2025');}
  function source(parent,url,text){const p=el('p',parent),a=el('a',p,text);a.href=url;return a}
  function table(parent,headers,rows,filename){
   const wrap=el('div',parent);wrap.style.cssText='overflow:auto;min-width:0;max-width:100%;margin:.75rem 0';wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',headers[0]);
   const t=el('table',wrap);t.style.cssText='width:100%;border-collapse:collapse;min-width:26rem';const tr=el('tr',el('thead',t));
   headers.forEach(h=>{const c=el('th',tr,h);c.scope='col';c.style.cssText='padding:.5rem;text-align:start;border-bottom:1px solid currentColor'});
   const body=el('tbody',t);for(const row of rows){const tr=el('tr',body);row.forEach((v,i)=>{const c=el(i===0?'th':'td',tr,v);if(i===0)c.scope='row';c.style.cssText='padding:.4rem .5rem;text-align:start;border-bottom:1px solid var(--gce-line,currentColor)'})}
   const button=el('button',parent,L('Download this table (CSV)','Télécharger ce tableau (CSV)'));button.type='button';button.className='gce-group-csv-download';button.style.minHeight='44px';button.addEventListener('click',()=>download([headers,...rows],filename));
  }
  function renderStaff(){
   if(!staffData)return;staffBody.replaceChildren();const d=staffData;
   const qLabel=el('label',staffBody,L('Staffing survey question','Question du sondage sur la dotation')+' '),select=el('select',qLabel);
   select.style.cssText='max-width:100%;display:block;width:100%;min-height:44px;margin:.3rem 0 .8rem';
   for(const [id,q] of Object.entries(d.questions)){const opt=el('option',select,id+' · '+(fr()?q.fr:q.en));opt.value=id}select.value=question;
   select.addEventListener('change',()=>{question=select.value;renderStaff()});
   const orgLabel=el('label',staffBody,L('Organization','Organisme')+' '),picker=el('select',orgLabel);
   picker.style.cssText='max-width:100%;display:block;width:100%;min-height:44px;margin:.3rem 0 .8rem';
   const opts=Object.entries(d.orgs).filter(([k,v])=>v[group]&&Object.values(v[group]).some(x=>number(x)!==null)).sort((a,b)=>(fr()?a[1].fr||a[0]:a[0]).localeCompare(fr()?b[1].fr||b[0]:b[0]));
   const all=el('option',picker,L('Federal total and organizations with published group results','Total fédéral et organismes ayant des résultats publiés pour le groupe'));all.value='';
   for(const [k,v] of opts){const o=el('option',picker,fr()?v.fr||k:k);o.value=k}picker.value=org;
   picker.addEventListener('change',()=>{org=picker.value;renderStaff()});
   const q=d.questions[question];el('p',staffBody,L('Respondent population: ','Population de répondants : ')+(fr()?q.base_fr:q.base));
   el('p',staffBody,L('Percentages are reported survey responses, not workforce counts. Missing results are not zero.','Les pourcentages correspondent aux réponses au sondage, et non à des dénombrements de l’effectif. Les résultats manquants ne valent pas zéro.'));
   const selected=opts.filter(([k])=>!org||org===k);
   const rows=selected.map(([k,v])=>[fr()?v.fr||k:k,fmt(v.all?.[question],'%'),fmt(v[group]?.[question],'%')]);
   table(staffBody,[L('Organization','Organisme'),L('All respondents','Tous les répondants'),label()],rows,group+'-staffing-2025-'+question+'.csv');
   source(staffBody,fr()?d.dataset_fr||d.dataset:d.dataset,L('Public Service Commission: 2025 Staffing and Non-Partisanship Survey','Commission de la fonction publique : Sondage sur la dotation et l’impartialité politique de 2025'));
   source(staffBody,asset('data/snps-2025-by-organization.json'),L('Download the hosted source extract (JSON)','Télécharger l’extrait source hébergé (JSON)'));
  }
  function renderPay(){
   if(!payData)return;payBody.replaceChildren();el('p',payBody,L('Independent derived estimates, not official Treasury Board median salaries. Differences are descriptive and do not establish unequal pay for equal work.','Estimations dérivées indépendantes, et non salaires médians officiels du Conseil du Trésor. Les écarts sont descriptifs et ne démontrent pas une rémunération inégale pour un travail égal.'));
   const key=group==='black'?'Black Employees':'Indigenous Employees';
   const lines=payData.replace(/^\uFEFF/,'').trim().split(/\r?\n/).map(line=>line.split(',').map(v=>v.replace(/^"|"$/g,'').trim()));
   const heads=lines.shift(),y=heads.indexOf('Year'),a=heads.indexOf('All Employees'),g=heads.indexOf(key);
   if([y,a,g].some(i=>i<0)){el('p',payBody,L('Source columns unavailable.','Colonnes sources non disponibles.'));return}
   const rows=lines.map(row=>[row[y],fmt(row[a],' $'),fmt(row[g],' $')]);
   table(payBody,[L('Year','Année'),L('All employees','Tous les employés'),group==='black'?L('Black employees','Employés noirs'):L('Indigenous employees','Employés autochtones')],rows,group+'-median-salary-2017-2025.csv');
   source(payBody,asset('data/october-2026/DI_medians_salary_by_group_2017-2025.csv'),L('Download the original hosted analytical CSV','Télécharger le fichier CSV analytique original hébergé'));
  }
  async function loadStaff(){if(staffData||staffPending||!staffing.open)return;staffPending=true;staffBody.textContent=L('Loading existing staffing data…','Chargement des données existantes sur la dotation…');try{staffData=await request('data/snps-2025-by-organization.json','json');renderStaff()}catch(e){staffBody.textContent=L('Source unavailable. Close and reopen to retry.','Source indisponible. Fermez et rouvrez pour réessayer.')}finally{staffPending=false}}
  async function loadPay(){if(payData||payPending)return;payPending=true;payBody.textContent=L('Loading existing salary data…','Chargement des données salariales existantes…');try{payData=await request('data/october-2026/DI_medians_salary_by_group_2017-2025.csv','text');renderPay()}catch(e){payData=null;payBody.textContent=L('Source unavailable. Close and reopen to retry.','Source indisponible. Fermez et rouvrez pour réessayer.')}finally{payPending=false}}
  staffing.addEventListener('toggle',loadStaff);salary.addEventListener('toggle',loadPay);
  // Also load on explicit activation, after the native disclosure changes state.
  staffSummary.addEventListener('click',()=>setTimeout(loadStaff,0));
  paySummary.addEventListener('click',()=>setTimeout(loadPay,0));
  heading();mount();loadPay();
  new MutationObserver(()=>{if(!main.contains(panel))mount()}).observe(main,{childList:true});
  new MutationObserver(()=>{heading();renderStaff();renderPay()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
