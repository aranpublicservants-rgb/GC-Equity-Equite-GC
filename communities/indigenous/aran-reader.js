/* Map the existing GC Equity controls into the ARaN utility/header hierarchy.
   Nodes keep their handlers; no ARaN content, services or actions are imported. */
(() => {
  'use strict';
  function mount(){
  const main=document.getElementById('main');
  const oldHeader=document.querySelector('body > header.site');
  const bar=document.getElementById('gce-global-shell');
  const body=document.body;
  if(!body.classList.contains('indigenous-aran-pilot')||!main||!bar||bar.dataset.indigenousAranReady)return;
  const inner=bar.querySelector('.gce-global-inner');
  const brand=bar.querySelector('.gce-global-brand');
  const guide=bar.querySelector('[data-gce-site-guide]');
  const overviewNav=inner?.querySelector(':scope > nav');
  const language=bar.querySelector('.gce-global-language');
  const display=bar.querySelector('.gce-display-controls');
  const oldSettings=oldHeader?.querySelector('.settings');
  const title=oldHeader?.querySelector('h1');
  const lead=oldHeader?.querySelector('p.tag');
  const layout=main.closest('.gce-page-layout');
  const sectionRail=layout?.querySelector('.gce-native-section-menu:has(nav.tabs)');
  if(!inner||!brand||!guide||!overviewNav||!language||!display||!title||!lead||!layout||!sectionRail)return;

  const create=(name,cl)=>{const e=document.createElement(name);e.className=cl;return e;};
  const utility=create('div','indigenous-identity-line');
  const utilityInner=create('div','indigenous-identity-inner');
  const actions=create('div','indigenous-utility-actions');
  const access=create('details','indigenous-access');
  const accessButton=create('summary','indigenous-utility-button');
  const accessPanel=create('div','indigenous-access-panel');
  const product=create('div','indigenous-product-row');
  const toggle=create('details','indigenous-primary-menu');
  const toggleLabel=create('summary','indigenous-menu-toggle');
  const navRow=create('div','indigenous-nav-row');
  const mastTitle=create('p','name');
  const hero=create('div','hero indigenous-hero');
  const eyebrow=create('p','eyebrow');
  const actionsRow=create('p','actions');
  const action=create('a','primary');
  const heroContext=create('div','indigenous-hero-context');
  const other=document.documentElement.lang.startsWith('fr')?'en':'fr';
  const fallbackLanguage=main.querySelector('a[hreflang="'+other+'"]');
  if(fallbackLanguage&&!language.hidden){
    fallbackLanguage.classList.add('indigenous-fallback-language');
    fallbackLanguage.setAttribute('aria-hidden','true');
    fallbackLanguage.tabIndex=-1;
    const next=fallbackLanguage.nextSibling;
    if(next?.nodeType===3)next.textContent=next.textContent.replace(/^\s*·\s*/, '');
  }
  title.classList.add('gce-page-title');
  lead.classList.add('lead');
  action.href='#view-experience';
  action.dataset.go='experience';
  actionsRow.append(action);
  hero.append(eyebrow,title,lead,actionsRow,heroContext);
  main.prepend(hero);
  if(!title.id)title.id='indigenous-page-title';
  hero.setAttribute('role','region');
  hero.setAttribute('aria-labelledby',title.id);
  const smallRail=matchMedia('(max-width:850px)');
  const positionRail=()=>{
    if(smallRail.matches)hero.after(sectionRail);
    else layout.prepend(sectionRail);
  };
  positionRail();
  smallRail.addEventListener('change',positionRail);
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
  if(oldHeader)oldHeader.classList.add('indigenous-aran-native-header');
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
    mastTitle.textContent=fr?'Fonctionnaires autochtones':'Indigenous federal public servants';
    eyebrow.textContent=fr?'Données sur la fonction publique fédérale':'Federal public service data';
    action.textContent=fr?'Explorer les résultats du sondage':'Explore the survey results';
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
    if(document.documentElement.style.getPropertyValue('--indigenous-header-height')!==edge)document.documentElement.style.setProperty('--indigenous-header-height',edge);
    if(!hero||!layout)return;
    const left=Math.round(layout.getBoundingClientRect().left*100)/100;
    const right=Math.round((document.documentElement.clientWidth-layout.getBoundingClientRect().right)*100)/100;
    layout.style.setProperty('--indigenous-outer-start',left+'px');
    layout.style.setProperty('--indigenous-outer-end',right+'px');
    layout.style.setProperty('--indigenous-hero-height',Math.ceil(hero.getBoundingClientRect().height)+'px');
    const content=main.getBoundingClientRect(), mainStyle=getComputedStyle(main);
    layout.style.setProperty('--indigenous-main-start',Math.round((content.left+parseFloat(mainStyle.paddingLeft))*100)/100+'px');
    layout.style.setProperty('--indigenous-main-end',Math.round((document.documentElement.clientWidth-content.right+parseFloat(mainStyle.paddingRight))*100)/100+'px');
  };
  if(window.ResizeObserver){const ro=new ResizeObserver(resize);ro.observe(bar);if(hero)ro.observe(hero);if(layout)ro.observe(layout);}
  window.addEventListener('resize',resize);
  resize();
  bar.dataset.indigenousAranReady='1';
  if(layout)layout.dataset.indigenousAranReady='1';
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
