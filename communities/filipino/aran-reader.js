/* Map the existing GC Equity controls into the ARaN utility/header hierarchy.
   Nodes keep their handlers; no ARaN content, services or actions are imported. */
(() => {
  'use strict';
  function mount(){
  const main=document.getElementById('main');
  const oldHeader=document.querySelector('body > header:has(.hero-layout)');
  const bar=document.getElementById('gce-global-shell');
  const body=document.body;
  if(!body.classList.contains('filipino-aran-pilot')||!main||!bar||bar.dataset.filipinoAranReady)return;
  const inner=bar.querySelector('.gce-global-inner');
  const brand=bar.querySelector('.gce-global-brand');
  const guide=bar.querySelector('[data-gce-site-guide]');
  const overviewNav=inner?.querySelector(':scope > nav');
  const language=bar.querySelector('.gce-global-language');
  const display=bar.querySelector('.gce-display-controls');
  const oldSettings=oldHeader?.querySelector('#settings, .settings');
  const legacyMast=document.querySelector('body > .resource-masthead');
  const mastTitle=legacyMast?.querySelector('.resource-name');
  const legacyStatus=legacyMast?.querySelector('.resource-status');
  const localLanguage=oldHeader?.querySelector('.ctrlbar:has(#btn-en):has(#btn-fr)');
  const layout=main.closest('.gce-page-layout');
  const rail=layout?.querySelector('.gce-native-section-menu:has(#filipino-section-nav)');
  const launcher=document.getElementById('chatLauncher');
  const dialog=document.getElementById('chatPanel');
  const searchPanel=oldHeader?.querySelector('.search-panel');
  const title=oldHeader?.querySelector('h1');
  const action=oldHeader?.querySelector('.hero-actions .action-primary');
  if(!inner||!brand||!guide||!overviewNav||!language||!display||!mastTitle||!rail||!title||!action||!dialog||!launcher||!localLanguage)return;

  const create=(name,cl)=>{const e=document.createElement(name);e.className=cl;return e;};
  const utility=create('div','filipino-identity-line');
  const utilityInner=create('div','filipino-identity-inner');
  const actions=create('div','filipino-utility-actions');
  const access=create('details','filipino-access');
  const accessButton=create('summary','filipino-utility-button');
  const accessPanel=create('div','filipino-access-panel');
  const product=create('div','filipino-product-row');
  const toggle=create('details','filipino-primary-menu');
  const toggleLabel=create('summary','filipino-menu-toggle');
  const navRow=create('div','filipino-nav-row');
  const hero=oldHeader;
  const heroContext=create('div','filipino-hero-context');
  mastTitle.classList.add('name');
  title.classList.add('gce-page-title');
  hero.classList.add('hero','filipino-page-hero');
  action.classList.add('primary');
  action.closest('.hero-actions').classList.add('actions');
  if(legacyStatus)heroContext.append(legacyStatus);
  const breadcrumb=hero.querySelector('.breadcrumb');
  if(breadcrumb)heroContext.append(breadcrumb);
  hero.append(heroContext);
  main.prepend(hero);
  if(searchPanel)hero.after(searchPanel);
  const phone=matchMedia('(max-width:850px)');
  const positionRail=()=>{
    if(phone.matches)hero.after(rail);
    else layout.prepend(rail);
  };
  positionRail();
  phone.addEventListener('change',positionRail);
  language.addEventListener('click',e=>{
    e.stopImmediatePropagation();
    const target=document.documentElement.lang.startsWith('fr')?'en':'fr';
    localLanguage.querySelector('#btn-'+target)?.click();
    const u=new URL(location.href);
    u.searchParams.set('lang',target);
    if(u.href!==location.href)history.replaceState(history.state,'',u);
  },true);
  new MutationObserver(()=>{if(language.hidden)locale();}).observe(language,{attributes:true,attributeFilter:['hidden']});
  const sitewide=create('a','filipino-all-tools');
  sitewide.href=guide.getAttribute('href');
  dialog.querySelector('.chat-note')?.after(sitewide);
  guide.setAttribute('aria-haspopup','dialog');
  guide.setAttribute('aria-controls','chatPanel');
  const syncDialog=()=>guide.setAttribute('aria-expanded',String(!dialog.hidden));
  syncDialog();
  new MutationObserver(syncDialog).observe(dialog,{attributes:true,attributeFilter:['hidden']});
  guide.addEventListener('click',e=>{
    if(e.altKey||e.ctrlKey||e.shiftKey||e.metaKey)return;
    e.preventDefault();
    guide.focus({preventScroll:true});
    launcher.click();
  });
  action.addEventListener('click',e=>{
    if(e.altKey||e.ctrlKey||e.shiftKey||e.metaKey)return;
    const target=document.getElementById('explorer');
    if(target)requestAnimationFrame(()=>target.focus({preventScroll:true}));
  });
  const desktop=matchMedia('(min-width:721px)');
  let desktopMode;
  access.append(accessButton,accessPanel);
  accessPanel.append(display);
  const pageSearch=create('button','filipino-utility-button filipino-page-search');
  pageSearch.type='button';
  pageSearch.setAttribute('aria-controls','q');
  pageSearch.addEventListener('click',()=>{
    const q=document.getElementById('q');
    if(!q)return;
    q.scrollIntoView({block:'center'});
    q.focus({preventScroll:true});
  });
  if(document.getElementById('q'))actions.append(pageSearch);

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
  if(legacyMast)legacyMast.classList.add('filipino-aran-native-header');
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
    pageSearch.textContent=fr?'Rechercher':'Search';
    pageSearch.setAttribute('aria-label',fr?'Rechercher dans cette page':'Search this page');
    if(language.hidden)language.hidden=false;
    language.textContent=fr?'English':'Français';
    language.lang=fr?'en':'fr';
    language.setAttribute('aria-label',fr?'Read this page in English':'Lire cette page en français');
    hero.setAttribute('aria-label',fr?'Présentation':'Overview');
    sitewide.textContent=fr?'Voir les outils de tout Équité-GC':'Browse tools across GC Equity';
    sitewide.href=guide.getAttribute('href');
  };
  const readyTools=()=>{
    const w=bar.querySelector('#gcw-header.gce-workspace-tools');
    if(!w)return;
    const search=w.querySelector('#gcw-search-button');
    if(search)pageSearch.remove();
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
    if(document.documentElement.style.getPropertyValue('--filipino-header-height')!==edge)document.documentElement.style.setProperty('--filipino-header-height',edge);
    if(!hero||!layout)return;
    const left=Math.round(layout.getBoundingClientRect().left*100)/100;
    const right=Math.round((document.documentElement.clientWidth-layout.getBoundingClientRect().right)*100)/100;
    layout.style.setProperty('--filipino-outer-start',left+'px');
    layout.style.setProperty('--filipino-outer-end',right+'px');
    layout.style.setProperty('--filipino-hero-height',Math.ceil(hero.getBoundingClientRect().height)+'px');
  };
  if(window.ResizeObserver){const ro=new ResizeObserver(resize);ro.observe(bar);if(hero)ro.observe(hero);if(layout)ro.observe(layout);}
  window.addEventListener('resize',resize);
  resize();
  bar.dataset.filipinoAranReady='1';
  if(layout)layout.dataset.filipinoAranReady='1';
  const data=main.querySelector(':scope > #explorer');
  if(data&&!data.hasAttribute('tabindex'))data.tabIndex=-1;
  for(const table of main.querySelectorAll('table.cardable')){
    if(!table.tHead||table.tHead.rows.length!==1||[...table.rows].some(r=>[...r.cells].some(c=>c.colSpan!==1||c.rowSpan!==1)))continue;
    table.setAttribute('role','table');
    table.caption?.setAttribute('role','caption');
    for(const group of [...table.children].filter(x=>x.matches('thead,tbody,tfoot'))){
      group.setAttribute('role','rowgroup');
      for(const row of group.rows){
        row.setAttribute('role','row');
        for(const cell of row.cells)cell.setAttribute('role',cell.matches('th[scope=row]')?'rowheader':cell.matches('th')?'columnheader':'cell');
      }
    }
  }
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
