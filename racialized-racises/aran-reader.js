/* Map the existing GC Equity controls into the ARaN utility/header hierarchy.
   Nodes keep their handlers; no ARaN content, services or actions are imported. */
(() => {
  'use strict';
  function mount(){
  const main=document.getElementById('main');
  const oldHeader=document.querySelector('body > header:not(#gce-global-shell)');
  const bar=document.getElementById('gce-global-shell');
  const body=document.body;
  if(!body.classList.contains('racialized-aran-reader')||!main||!bar||bar.dataset.racializedAranReady)return;
  const inner=bar.querySelector('.gce-global-inner');
  const brand=bar.querySelector('.gce-global-brand');
  const guide=bar.querySelector('[data-gce-site-guide]');
  const overviewNav=inner?.querySelector(':scope > nav');
  const language=bar.querySelector('.gce-global-language');
  const display=bar.querySelector('.gce-display-controls');
  const oldSettings=oldHeader?.querySelector('.settings');
  const mastTitle=oldHeader?.querySelector('.mast .name');
  const oldStatus=oldHeader?.querySelector('.mast .status');
  if(!inner||!brand||!guide||!overviewNav||!language||!display||!mastTitle)return;

  const create=(name,cl)=>{const e=document.createElement(name);e.className=cl;return e;};
  const utility=create('div','racialized-identity-line');
  const utilityInner=create('div','racialized-identity-inner');
  const actions=create('div','racialized-utility-actions');
  const access=create('details','racialized-access');
  const accessButton=create('summary','racialized-utility-button');
  const accessPanel=create('div','racialized-access-panel');
  const product=create('div','racialized-product-row');
  const toggle=create('details','racialized-primary-menu');
  const toggleLabel=create('summary','racialized-menu-toggle');
  const navRow=create('div','racialized-nav-row');
  const menuSet=create('div','racialized-menu-set');
  const mobileTools=create('div','racialized-mobile-tools');
  const layout=main.closest('.gce-page-layout');
  const hero=main.querySelector(':scope > .hero');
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
  menuSet.append(mobileTools,toggle);
  inner.append(menuSet);
  if(oldHeader)oldHeader.classList.add('racialized-aran-native-header');
  const heroContext=hero?.querySelector('.racialized-hero-context');
  const note=bar.querySelector(':scope > .gce-global-note');
  if(note&&heroContext)heroContext.append(note);
  if(oldStatus&&heroContext)heroContext.append(oldStatus);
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
    const destination=desktop.matches?navRow:mobileTools;
    if(w.parentElement!==destination)destination.append(w);
  };
  locale();
  const syncMenu=()=>{
    if(desktopMode===desktop.matches)return;
    desktopMode=desktop.matches;toggle.open=desktopMode;
  };
  syncMenu();
  desktop.addEventListener('change',()=>{syncMenu();readyTools();});
  document.addEventListener('gce-refresh-shell',readyTools);
  new MutationObserver(locale).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  new MutationObserver(readyTools).observe(inner,{childList:true,subtree:true});
  readyTools();
  const resize=()=> {
    const measured=bar.getBoundingClientRect();
    const edge=Math.ceil(measured.height)+'px';
    if(document.documentElement.style.getPropertyValue('--racialized-header-height')!==edge)document.documentElement.style.setProperty('--racialized-header-height',edge);
    if(!hero||!layout)return;
    const left=Math.round(layout.getBoundingClientRect().left*100)/100;
    const right=Math.round((document.documentElement.clientWidth-layout.getBoundingClientRect().right)*100)/100;
    layout.style.setProperty('--racialized-outer-start',left+'px');
    layout.style.setProperty('--racialized-outer-end',right+'px');
    layout.style.setProperty('--racialized-hero-height',Math.ceil(hero.getBoundingClientRect().height)+'px');
  };
  if(window.ResizeObserver){const ro=new ResizeObserver(resize);ro.observe(bar);if(hero)ro.observe(hero);if(layout)ro.observe(layout);}
  window.addEventListener('resize',resize);
  resize();
  bar.dataset.racializedAranReady='1';
  if(layout)layout.dataset.racializedAranReady='1';
  // Give the existing primary jump a native, labelled focus target.
  const findings=main.querySelector(':scope > #findings');
  if(findings&&!findings.hasAttribute('tabindex'))findings.tabIndex=-1;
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
