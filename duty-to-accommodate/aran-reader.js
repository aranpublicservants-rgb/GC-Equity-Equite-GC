/* Map the existing GC Equity controls into the ARaN utility/header hierarchy.
   Nodes keep their handlers; no ARaN content, services or actions are imported. */
(() => {
  'use strict';
  function mount(){
  const main=document.getElementById('content');
  const oldHeader=document.querySelector('body > header.top');
  const bar=document.getElementById('gce-global-shell');
  const body=document.body;
  if(!body.classList.contains('dta-aran-pilot')||!main||!bar||bar.dataset.dtaAranReady)return;
  const inner=bar.querySelector('.gce-global-inner');
  const brand=bar.querySelector('.gce-global-brand');
  const guide=bar.querySelector('[data-gce-site-guide]');
  const overviewNav=inner?.querySelector(':scope > nav');
  const language=bar.querySelector('.gce-global-language');
  const display=bar.querySelector('.gce-display-controls');
  const oldSettings=oldHeader?.querySelector('.settings');
  const mastTitle=oldHeader?.querySelector('.brand');
  const hero=main.querySelector(':scope > .hero');
  const layout=main.closest('.gce-page-layout');
  const rail=layout?.querySelector('.gce-section-menu');
  const railNav=rail?.querySelector('nav');
  const taskLinks=[...hero?.querySelectorAll('.first-visit div[lang] a[href="#employees"]')||[]];
  const oldJumps=[...oldHeader?.querySelectorAll('nav a[href^="#"]')||[]];
  if(!inner||!brand||!guide||!overviewNav||!language||language.hidden||!display||!mastTitle||!railNav||taskLinks.length!==2)return;

  const create=(name,cl)=>{const e=document.createElement(name);e.className=cl;return e;};
  const utility=create('div','dta-identity-line');
  const utilityInner=create('div','dta-identity-inner');
  const actions=create('div','dta-utility-actions');
  const access=create('details','dta-access');
  const accessButton=create('summary','dta-utility-button');
  const accessPanel=create('div','dta-access-panel');
  const product=create('div','dta-product-row');
  const toggle=create('details','dta-primary-menu');
  const toggleLabel=create('summary','dta-menu-toggle');
  const navRow=create('div','dta-nav-row');
  mastTitle.classList.add('name');
  const title=hero.querySelector('h1');
  if(title)title.classList.add('gce-page-title');
  for(const action of taskLinks){
    action.classList.add('primary','dta-primary-task');
    action.addEventListener('click',e=>{
      if(e.altKey||e.ctrlKey||e.shiftKey||e.metaKey)return;
      const target=document.getElementById('employees');
      if(target){
        if(!target.hasAttribute('tabindex'))target.tabIndex=-1;
        requestAnimationFrame(()=>target.focus({preventScroll:true}));
      }
    });
  }
  const context=create('div','dta-hero-context');
  hero.querySelector(':scope > .wrap').append(context);
  const mobileRail=matchMedia('(max-width:850px)');
  const positionRail=()=>{
    if(mobileRail.matches)hero.after(rail);
    else layout.prepend(rail);
  };
  positionRail();
  mobileRail.addEventListener('change',positionRail);
  const desktop=matchMedia('(min-width:721px)');
  let desktopMode;
  access.append(accessButton,accessPanel);
  accessPanel.append(display);
  if(oldSettings)accessPanel.append(oldSettings);
  actions.append(access,language);
  utilityInner.append(brand,actions);
  utility.append(utilityInner);
  bar.prepend(utility);
  product.append(mastTitle,guide);
  inner.prepend(product);
  navRow.append(overviewNav);
  toggle.append(toggleLabel,navRow);
  inner.append(toggle);
  oldHeader.classList.add('dta-aran-native-header');
  oldHeader.setAttribute('aria-hidden','true');
  for(const C of oldHeader.querySelectorAll('a,button'))C.tabIndex=-1;
  const heroContext=context;

  // Recover old shortcuts if the native general heading index lacks one.
  // Use the original localized anchor node, not a duplicate link or new label.
  const supplement=create('ul','dta-fallback-shortcuts');
  const recoverShortcuts=()=>{
    const missing=oldJumps.filter(a=>![...railNav.querySelectorAll('a[href]')].some(b=>b.hash===a.hash));
    for(const a of missing)if(!supplement.contains(a)){
      const li=create('li','dta-retained-shortcut');li.append(a);a.removeAttribute('tabindex');li.firstChild.tabIndex=0;
      supplement.append(li);
    }
    for(const a of [...supplement.querySelectorAll('a[href]')])if(!missing.includes(a)){
      const li=a.parentElement;oldHeader.querySelector('nav').append(a);a.tabIndex=-1;li.remove();
    }
    if(supplement.childElementCount&&!supplement.isConnected)railNav.after(supplement);
    if(!supplement.childElementCount)supplement.remove();
  };
  new MutationObserver(recoverShortcuts).observe(railNav,{childList:true,subtree:true});
  recoverShortcuts();

  // Keep the current section legible below the measured masthead.
  let frame=0;
  const activeSection=()=>{
    frame=0;
    const threshold=getComputedStyle(bar).position==='sticky'?bar.getBoundingClientRect().bottom+34:110;
    const entries=[...railNav.querySelectorAll('a[href^="#"]'),...supplement.querySelectorAll('a[href^="#"]')];
    let current=null,nearest=-Infinity;
    for(const a of entries){
      const el=document.getElementById(decodeURIComponent(a.hash.slice(1)));
      if(!el||!el.getClientRects().length)continue;
      const y=el.getBoundingClientRect().top;
      if(y<=threshold&&y>nearest){nearest=y;current=a;}
    }
    current ||= entries[0];
    for(const a of entries){
      if(a===current)a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    }
  };
  const scheduleCurrent=()=>{if(!frame)frame=requestAnimationFrame(activeSection);};
  window.addEventListener('scroll',scheduleCurrent,{passive:true});
  window.addEventListener('hashchange',scheduleCurrent);
  window.addEventListener('resize',scheduleCurrent);
  scheduleCurrent();
  const note=bar.querySelector(':scope > .gce-global-note');
  if(note&&heroContext)heroContext.append(note);
  const moveBreadcrumb=()=>{
    const breadcrumb=document.getElementById('gcw-context');
    if(breadcrumb&&heroContext&&breadcrumb.parentElement!==heroContext)heroContext.append(breadcrumb);
  };
  new MutationObserver(moveBreadcrumb).observe(body,{childList:true});
  moveBreadcrumb();
  const locale=()=>{
    const fr=document.documentElement.lang.startsWith('fr');
    accessButton.textContent=fr?'Accessibilité':'Accessibility';
    toggleLabel.textContent='Menu';
  };
  const readyTools=()=>{
    const w=bar.querySelector('#gcw-header.gce-workspace-tools');
    if(!w)return;
    const search=w.querySelector('#gcw-search-button');
    if(search&&search.parentElement!==actions){
      // The workspace recreates its own DOM when the reader changes languages.
      // Replace a previously adopted button, rather than keeping a second ID.
      const adopted=actions.querySelector('#gcw-search-button');
      const restoreFocus=adopted&&adopted===document.activeElement;
      if(adopted&&adopted!==search)adopted.remove();
      actions.prepend(search);
      if(restoreFocus)search.focus({preventScroll:true});
    }
    if(w.parentElement!==navRow)navRow.append(w);
  };
  locale();
  const syncMenu=()=>{
    if(desktopMode===desktop.matches)return;
    desktopMode=desktop.matches;toggle.open=desktopMode;
  };
  syncMenu();
  desktop.addEventListener('change',syncMenu);
  document.addEventListener('gce-refresh-shell',readyTools);
  new MutationObserver(locale).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  new MutationObserver(readyTools).observe(inner,{childList:true,subtree:true});
  readyTools();
  const resize=()=> {
    const measured=bar.getBoundingClientRect();
    const edge=Math.ceil(measured.height)+'px';
    if(document.documentElement.style.getPropertyValue('--dta-header-height')!==edge)document.documentElement.style.setProperty('--dta-header-height',edge);
    if(!hero||!layout)return;
    const left=Math.round(layout.getBoundingClientRect().left*100)/100;
    const right=Math.round((document.documentElement.clientWidth-layout.getBoundingClientRect().right)*100)/100;
    layout.style.setProperty('--dta-outer-start',left+'px');
    layout.style.setProperty('--dta-outer-end',right+'px');
    layout.style.setProperty('--dta-hero-height',Math.ceil(hero.getBoundingClientRect().height)+'px');
  };
  if(window.ResizeObserver){const ro=new ResizeObserver(resize);ro.observe(bar);if(hero)ro.observe(hero);if(layout)ro.observe(layout);}
  window.addEventListener('resize',resize);
  resize();
  bar.dataset.dtaAranReady='1';
  if(layout)layout.dataset.dtaAranReady='1';
  return true;
  }
  function initialize(){
    if(mount())return;
    const wait=new MutationObserver(()=>{if(mount())wait.disconnect();});
    wait.observe(document.body,{childList:true,subtree:true});
    setTimeout(()=>wait.disconnect(),2000);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialize,{once:true});
  else initialize();
})();
