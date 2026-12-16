/* ARaN chrome for the prevention guide; preserve all native guidance tools. */
(()=>{
'use strict';
function configure(){
  const main=document.getElementById('main');
  const bar=document.getElementById('gce-global-shell');
  const shell=bar?.querySelector('.gce-global-inner');
  const hero=main?.querySelector(':scope > .hero');
  const native=document.querySelector('body > header.masthead');
  const top=document.querySelector('body > nav.topnav');
  const first=top?.querySelector('a[href="#employees"]');
  const rail=main?.querySelector('.layout > .contents');
  const actions=hero?.querySelector('.hero-actions');
  const brand=bar?.querySelector('.gce-global-brand');
  const guide=bar?.querySelector('[data-gce-site-guide]');
  const language=bar?.querySelector('.gce-global-language');
  const display=bar?.querySelector('.gce-display-controls');
  const overviewNav=shell?.querySelector(':scope > nav');
  if(!document.body.classList.contains('hazard-aran-guide')||bar?.dataset.hazardAranReady||!main||!shell||!hero||!native||!top||!first||!rail||!actions||!brand||!guide||!language||!display||!overviewNav)return false;
  const fr=document.documentElement.lang.startsWith('fr');
  const make=(tag,cl,text)=>{const e=document.createElement(tag);e.className=cl;if(text)e.textContent=text;return e;};
  const utility=make('div','hazard-identity-line');
  const uInner=make('div','hazard-identity-inner');
  const uActions=make('div','hazard-utility-actions');
  const access=make('details','hazard-access');
  const summary=make('summary','hazard-utility-button',fr?'Accessibilité':'Accessibility');
  const panel=make('div','hazard-access-panel');
  const product=make('div','hazard-product-row');
  const topic=make('span','hazard-product-title',fr?'Prévention des risques au travail':'Workplace hazard prevention');
  const primary=make('details','hazard-primary-menu');
  const primarySummary=make('summary','hazard-menu-toggle','Menu');
  const navrow=make('div','hazard-nav-row');
  const finder=make('button','hazard-utility-button hazard-source-search',fr?'Sources':'Sources');
  finder.type='button';
  finder.setAttribute('aria-label',fr?'Filtrer les sources de ce guide':'Filter sources in this guide');
  finder.setAttribute('aria-controls','source-filter');
  finder.addEventListener('click',()=>{
    const filter=document.getElementById('source-filter');
    if(!filter)return;
    filter.scrollIntoView({block:'center'});
    filter.focus({preventScroll:true});
  });
  access.append(summary,panel);panel.append(display);
  uActions.append(finder,access,language);uInner.append(brand,uActions);utility.append(uInner);bar.prepend(utility);
  product.append(topic,guide);navrow.append(overviewNav);primary.append(primarySummary,navrow);shell.prepend(product);shell.append(primary);
  native.classList.add('hazard-native-header');native.setAttribute('aria-hidden','true');top.hidden=true;
  for(const a of native.querySelectorAll('a')){a.tabIndex=-1;a.setAttribute('aria-hidden','true');}
  const crumb=document.querySelector('body > .wrap > .breadcrumb');
  if(crumb){const wrapper=crumb.parentElement;hero.querySelector('.hero-grid > div').append(crumb);if(!wrapper.children.length)wrapper.remove();}
  const note=bar.querySelector(':scope > .gce-global-note');
  if(note)hero.querySelector('.hero-grid > div').append(note);
  first.classList.add('button','primary');actions.prepend(first);
  actions.querySelectorAll('a:not(.primary)').forEach(a=>a.classList.add('secondary'));
  for(const a of actions.querySelectorAll('a[href^="#"]'))a.addEventListener('click',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
    const section=document.getElementById(a.hash.slice(1));
    if(section)requestAnimationFrame(()=>section.focus({preventScroll:true}));
  });
  const desktop=matchMedia('(min-width:721px)');
  const toggle=()=>{primary.open=desktop.matches;};toggle();desktop.addEventListener('change',toggle);
  const adoptWorkspace=()=>{
    const w=bar.querySelector('#gcw-header.gce-workspace-tools');if(!w)return;
    if(w.parentElement!==navrow)navrow.append(w);
  };
  new MutationObserver(adoptWorkspace).observe(shell,{childList:true,subtree:true});
  document.addEventListener('gce-refresh-shell',adoptWorkspace);
  adoptWorkspace();
  const layout=main.querySelector('.wrap.layout');
  function measure(){
    const height=Math.ceil(bar.getBoundingClientRect().height);
    const v=height+'px';
    if(document.documentElement.style.getPropertyValue('--hazard-header-height')!==v)document.documentElement.style.setProperty('--hazard-header-height',v);
  }
  if(window.ResizeObserver)new ResizeObserver(measure).observe(bar);
  measure();
  bar.dataset.hazardAranReady='1';
  // Simple guidance tables can reflow without adding or changing any cells.
  for(const table of main.querySelectorAll('.table-wrap > table')){
    const row=table.tHead?.rows[0];
    if(!row||table.tHead.rows.length!==1||table.tBodies.length!==1||table.querySelector('[rowspan],[colspan]')||row.querySelector('button,a,input,select'))continue;
    const columns=[...row.cells];
    const data=[...table.tBodies[0].rows];
    if(data.some(r=>r.cells.length!==columns.length||r.cells[0].tagName!=='TH'))continue;
    table.dataset.hazardGuideTable='simple';table.setAttribute('role','table');
    table.caption?.setAttribute('role','caption');
    table.tHead.setAttribute('role','rowgroup');row.setAttribute('role','row');
    table.tBodies[0].setAttribute('role','rowgroup');
    columns.forEach(c=>c.setAttribute('role','columnheader'));
    for(const r of data){
      r.setAttribute('role','row');r.cells[0].setAttribute('role','rowheader');
      for(let i=1;i<r.cells.length;i++){const cell=r.cells[i];cell.setAttribute('role','cell');cell.dataset.hazardLabel=columns[i].textContent.trim();}
    }
  }
  return true;
}
function initialize(){
  if(configure())return;
  const observer=new MutationObserver(()=>{if(configure())observer.disconnect();});
  observer.observe(document.body,{childList:true,subtree:true});
  setTimeout(()=>observer.disconnect(),2500);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialize,{once:true});else initialize();
})();
