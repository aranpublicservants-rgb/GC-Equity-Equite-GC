/* Map the existing GC Equity controls into the ARaN utility/header hierarchy.
   Nodes keep their handlers; no ARaN content, services or actions are imported. */
(() => {
  'use strict';
  function mount(){
  const main=document.getElementById('main');
  const bar=document.getElementById('gce-global-shell');
  const body=document.body;
  if(!body.classList.contains('isc-ind-aran-pilot')||!main||!bar||bar.dataset.iscIndAranReady)return;
  const inner=bar.querySelector('.gce-global-inner');
  const brand=bar.querySelector('.gce-global-brand');
  const guide=bar.querySelector('[data-gce-site-guide]');
  const overviewNav=inner?.querySelector(':scope > nav');
  const language=bar.querySelector('.gce-global-language');
  const display=bar.querySelector('.gce-display-controls');
  const hero=main.querySelector(':scope > .page-heading');
  const layout=main.closest('.gce-page-layout');
  const title=hero?.querySelector('h1');
  const languageSibling=hero?.querySelector('a[data-language-sibling]');
  const barrier=document.getElementById('gt-survey-gaps');
  const barrierTitle=document.getElementById('gt-survey-gaps-title');
  if(!inner||!brand||!guide||!overviewNav||!language||language.hidden||!display||!hero||!layout||!title||!languageSibling||!barrier||!barrierTitle)return;

  const create=(name,cl)=>{const e=document.createElement(name);e.className=cl;return e;};
  const utility=create('div','isc-ind-identity-line');
  const utilityInner=create('div','isc-ind-identity-inner');
  const actions=create('div','isc-ind-utility-actions');
  const access=create('details','isc-ind-access');
  const accessButton=create('summary','isc-ind-utility-button');
  const accessPanel=create('div','isc-ind-access-panel');
  const product=create('div','isc-ind-product-row');
  const toggle=create('details','isc-ind-primary-menu');
  const toggleLabel=create('summary','isc-ind-menu-toggle');
  const navRow=create('div','isc-ind-nav-row');
  const profileLink=hero.querySelector(':scope > p:first-child > a:first-child');
  const mastTitle=profileLink||create('a','');
  mastTitle.classList.add('name','isc-ind-product-home');
  if(!profileLink){
    mastTitle.href='../';
    mastTitle.textContent=document.documentElement.lang.startsWith('fr')?'L’équité à SAC':'Equity at ISC';
  }
  hero.classList.add('hero','isc-ind-hero');
  title.classList.add('gce-page-title');
  if(!title.id)title.id='isc-indigenous-page-title';
  hero.setAttribute('role','region');
  hero.setAttribute('aria-labelledby',title.id);
  const introLinks=hero.querySelector(':scope > p:first-child');
  const actionsRow=create('p','actions');
  const firstEvidence=create('a','primary isc-ind-barrier-entry');
  firstEvidence.href='#gt-survey-gaps';
  actionsRow.append(firstEvidence);
  const help=hero.querySelector('.isc-help-first');
  if(help)help.after(actionsRow);
  else title.after(actionsRow);
  if(!barrier.hasAttribute('tabindex'))barrier.tabIndex=-1;
  firstEvidence.addEventListener('click',e=>{
    if(!e.altKey&&!e.ctrlKey&&!e.shiftKey&&!e.metaKey)
      requestAnimationFrame(()=>barrier.focus({preventScroll:true}));
  });
  const context=create('div','isc-ind-hero-context');
  hero.append(context);
  if(introLinks)context.append(introLinks);
  languageSibling.classList.add('isc-ind-native-language');
  languageSibling.setAttribute('aria-hidden','true');
  languageSibling.tabIndex=-1;
  const sep=languageSibling.previousSibling;
  if(sep?.nodeType===3&&/^\s*·\s*$/.test(sep.textContent))sep.textContent='';
  language.addEventListener('click',e=>{
    e.preventDefault();
    e.stopImmediatePropagation();
    const dest=new URL(languageSibling.href);
    dest.search=location.search;
    dest.searchParams.set('lang',languageSibling.hreflang);
    dest.hash=location.hash;
    location.assign(dest.href);
  },true);
  const desktop=matchMedia('(min-width:721px)');
  let desktopMode;
  access.append(accessButton,accessPanel);
  accessPanel.append(display);
  actions.append(access,language);
  utilityInner.append(brand,actions);
  utility.append(utilityInner);
  bar.prepend(utility);
  product.append(mastTitle,guide);
  inner.prepend(product);
  navRow.append(overviewNav);
  toggle.append(toggleLabel,navRow);
  inner.append(toggle);
  const heroContext=context;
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
    firstEvidence.textContent=barrierTitle.getAttribute(fr?'data-gt-fr':'data-gt-en')||barrierTitle.textContent;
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
    if(document.documentElement.style.getPropertyValue('--isc-ind-header-height')!==edge)document.documentElement.style.setProperty('--isc-ind-header-height',edge);
    if(!hero||!layout)return;
    const left=Math.round(layout.getBoundingClientRect().left*100)/100;
    const right=Math.round((document.documentElement.clientWidth-layout.getBoundingClientRect().right)*100)/100;
    layout.style.setProperty('--isc-ind-outer-start',left+'px');
    layout.style.setProperty('--isc-ind-outer-end',right+'px');
    layout.style.setProperty('--isc-ind-hero-height',Math.ceil(hero.getBoundingClientRect().height)+'px');
  };
  if(window.ResizeObserver){const ro=new ResizeObserver(resize);ro.observe(bar);if(hero)ro.observe(hero);if(layout)ro.observe(layout);}
  window.addEventListener('resize',resize);
  resize();
  bar.dataset.iscIndAranReady='1';
  if(layout)layout.dataset.iscIndAranReady='1';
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
