/* Map the existing GC Equity controls into the ARaN utility/header hierarchy.
   Nodes keep their handlers; no ARaN content, services or actions are imported. */
(() => {
  'use strict';
  function mount(){
  const main=document.getElementById('gce-global-main');
  const oldHeader=document.querySelector('body > header:not(#gce-global-shell)');
  const bar=document.getElementById('gce-global-shell');
  const body=document.body;
  if(!body.classList.contains('barrier-aran-pilot')||!main||!bar||bar.dataset.barrierAranReady)return;
  const inner=bar.querySelector('.gce-global-inner');
  const brand=bar.querySelector('.gce-global-brand');
  const guide=bar.querySelector('[data-gce-site-guide]');
  const overviewNav=inner?.querySelector(':scope > nav');
  const language=bar.querySelector('.gce-global-language');
  const display=bar.querySelector('.gce-display-controls');
  const oldSettings=oldHeader?.querySelector('.settings');
  const mastTitle=document.createElement('span');
  mastTitle.className='name';
  if(!inner||!brand||!guide||!overviewNav||!language||!display||!mastTitle)return;

  const create=(name,cl)=>{const e=document.createElement(name);e.className=cl;return e;};
  const utility=create('div','barrier-aran-identity-line');
  const utilityInner=create('div','barrier-aran-identity-inner');
  const actions=create('div','barrier-aran-utility-actions');
  const access=create('details','barrier-aran-access');
  const accessButton=create('summary','barrier-aran-utility-button');
  const accessPanel=create('div','barrier-aran-access-panel');
  const product=create('div','barrier-aran-product-row');
  const toggle=create('details','barrier-aran-primary-menu');
  const toggleLabel=create('summary','barrier-aran-menu-toggle');
  const navRow=create('div','barrier-aran-nav-row');
  const layout=main.closest('.gce-page-layout');
  const hero=main.querySelector(':scope > article:not([hidden]) > .hero');
  const desktop=matchMedia('(min-width:721px)');
  let desktopMode;
  access.append(accessButton,accessPanel);
  accessPanel.append(display);
  const pageSearch=create('button','barrier-aran-utility-button barrier-aran-page-search');
  pageSearch.type='button';
  pageSearch.setAttribute('aria-controls','barrier-organization');
  pageSearch.addEventListener('click',()=>{
    focusFilter('barrier-organization');
  });
  function focusFilter(id){
    const field=document.getElementById(id);
    if(!field)return false;
    const disclosure=field.closest('.gce-section-menu > details');
    if(disclosure)disclosure.open=true;
    field.scrollIntoView({block:'nearest'});
    field.focus({preventScroll:true});
    return true;
  }
  if(document.getElementById('barrier-organization'))actions.append(pageSearch);
  hero?.querySelector('.barrier-aran-action a')?.addEventListener('click',e=>{
    if(focusFilter('barrier-measure'))e.preventDefault();
  });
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
  if(oldHeader){
    oldHeader.classList.add('barrier-aran-native-header');
    oldHeader.setAttribute('aria-hidden','true');
    for(const button of oldHeader.querySelectorAll('a,button')){button.tabIndex=-1;button.setAttribute('aria-hidden','true');}
  }
  const heroContext=hero?.querySelector('.barrier-aran-hero-context');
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
    mastTitle.textContent=fr?'Obstacles au travail':'Workplace barriers';
    pageSearch.textContent=fr?'Rechercher':'Search';
    pageSearch.setAttribute('aria-label',fr?'Rechercher un organisme dans cette comparaison':'Search for an organization in this comparison');
    toggleLabel.textContent='Menu';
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
    if(document.documentElement.style.getPropertyValue('--barrier-aran-header-height')!==edge)document.documentElement.style.setProperty('--barrier-aran-header-height',edge);
    if(!hero||!layout)return;
    const left=Math.round(layout.getBoundingClientRect().left*100)/100;
    const right=Math.round((document.documentElement.clientWidth-layout.getBoundingClientRect().right)*100)/100;
    layout.style.setProperty('--barrier-aran-outer-start',left+'px');
    layout.style.setProperty('--barrier-aran-outer-end',right+'px');
    layout.style.setProperty('--barrier-aran-hero-height',Math.ceil(hero.getBoundingClientRect().height)+'px');
  };
  if(window.ResizeObserver){const ro=new ResizeObserver(resize);ro.observe(bar);if(hero)ro.observe(hero);if(layout)ro.observe(layout);}
  window.addEventListener('resize',resize);
  resize();
  // Reflow only simple, rectangular tables. Keep original DOM cells, labels,
  // selectors, focus, sort order and download code; let complex tables scroll.
  const tables=()=> {
    for(const table of main.querySelectorAll('table')){
      const head=table.tHead;
      if(!head||head.rows.length!==1||table.tBodies.length!==1||
         table.querySelector('[rowspan],[colspan]')||table.rows.length<2)continue;
      const columns=[...head.rows[0].cells];
      if(columns.length<2||columns.some(h=>h.tagName!=='TH'))continue;
      const bodyRows=[...table.tBodies[0].rows];
      if(bodyRows.some(r=>r.cells.length!==columns.length||
          r.cells[0]?.tagName!=='TH'||[...r.cells].slice(1).some(c=>c.tagName!=='TD')))continue;
      if((!table.closest('.scroll,.bc-scroll,.wrap,.bt-scroll,.gce-wv-scroll,.gce-w1-scroll,.gce-table-scroll'))||
         head.querySelector('input,select,textarea'))continue;
      const interactive=!!head.querySelector('a[href],button,[tabindex]');
      table.dataset.barrierAranTable=interactive?'interactive':'plain';
      const role=(node,value)=>{if(!node.hasAttribute('role'))node.setAttribute('role',value);};
      role(table,'table');
      if(table.caption)role(table.caption,'caption');
      role(head,'rowgroup');role(table.tBodies[0],'rowgroup');role(head.rows[0],'row');
      for(const heading of columns)role(heading,'columnheader');
      const labels=columns.map(h=>['en','fr'].map(l=>{
        const span=h.querySelector('.'+l);
        return (span||h).textContent.trim().replace(/\s+/g,' ');
      }));
      for(const row of bodyRows){
        role(row,'row');role(row.cells[0],'rowheader');
        for(let i=1;i<row.cells.length;i++){
          const cell=row.cells[i]; role(cell,'cell');
          const prior=cell.getAttribute('data-label');
          if(table.classList.contains('cardable')&&prior)continue;
          cell.dataset.barrierAranLabelEn=labels[i][0];
          cell.dataset.barrierAranLabelFr=labels[i][1];
        }
      }
    }
  };
  let pending=false;
  const refreshTables=()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;tables();});};
  new MutationObserver(refreshTables).observe(main,{childList:true,subtree:true});
  new MutationObserver(refreshTables).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  tables();
  bar.dataset.barrierAranReady='1';
  if(layout)layout.dataset.barrierAranReady='1';
  // Give the existing primary jump a native, labelled focus target.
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
