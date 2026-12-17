/* Keep the original navigation, accessibility, language and workspace controls. */
(() => {
  'use strict';
  const make=(tag,cls)=>Object.assign(document.createElement(tag),{className:cls});
  function mount(){
    const main=document.getElementById('content');
    const bar=document.getElementById('gce-global-shell');
    const inner=bar?.querySelector('.gce-global-inner');
    const layout=main?.closest('.gce-page-layout');
    if(!document.body.classList.contains('black-aran-pilot')||!layout||!inner)return false;
    if(bar.dataset.blackAranReady)return true;
    const brand=bar.querySelector('.gce-global-brand');
    const guide=bar.querySelector('[data-gce-site-guide]');
    const nav=inner.querySelector(':scope > nav');
    const language=bar.querySelector('.gce-global-language');
    const display=bar.querySelector('.gce-display-controls');
    const oldEntry=inner.querySelector('.gce-global-entry');
    if(!brand||!guide||!nav||!language||!display)return false;
    const utility=make('div','black-aran-identity-line');
    const identity=make('div','black-aran-identity-inner');
    const controls=make('div','black-aran-utility-actions');
    const access=make('details','black-aran-access');
    const accessLabel=make('summary','black-aran-utility-button');
    const accessPanel=make('div','black-aran-access-panel');
    const product=make('div','black-aran-product-row');
    const mast=make('span','name');
    const menu=make('details','black-aran-primary-menu');
    const menuLabel=make('summary','black-aran-menu-toggle');
    const navRow=make('div','black-aran-nav-row');
    const note=bar.querySelector(':scope > .gce-global-note');
    accessPanel.append(display);
    access.append(accessLabel,accessPanel);
    controls.append(access,language);
    identity.append(brand,controls);
    utility.append(identity);
    bar.prepend(utility);
    product.append(mast,guide);
    inner.prepend(product);
    navRow.append(nav);
    menu.append(menuLabel,navRow);
    inner.append(menu);
    if(oldEntry&&!oldEntry.children.length)oldEntry.remove();
    const mq=matchMedia('(min-width:721px)');
    const menuMode=()=>{menu.open=mq.matches;};
    mq.addEventListener('change',menuMode);
    menuMode();
    function locale(){
      const fr=document.documentElement.lang.startsWith('fr');
      mast.textContent=fr?'Données sur les employés noirs':'Black employees data hub';
      accessLabel.textContent=fr?'Accessibilité':'Accessibility';
      menuLabel.textContent='Menu';
    }
    function tools(){
      const workspace=bar.querySelector('#gcw-header.gce-workspace-tools');
      if(!workspace)return;
      const search=workspace.querySelector('#gcw-search-button');
      if(search){
        const prev=controls.querySelector('#gcw-search-button');
        const focused=prev&&prev===document.activeElement;
        if(prev&&prev!==search)prev.remove();
        controls.prepend(search);
        if(focused)search.focus({preventScroll:true});
      }
      if(workspace.parentElement!==navRow)navRow.append(workspace);
    }
    const responsiveTables=()=>{
      for(const t of main.querySelectorAll('.tblwrap > table:not(.sr-only):not([data-black-phone-table])')){
        const heads=t.tHead?.rows;
        if(!heads||heads.length!==1||heads[0].cells.length<4||heads[0].cells.length>9||!t.caption||t.tBodies.length!==1)continue;
        const columns=[...heads[0].cells],rows=[...t.tBodies[0].rows];
        if(!rows.length||rows.some(r=>r.cells.length!==columns.length)||t.querySelector('[colspan],[rowspan],thead button,thead a'))continue;
        const labels=columns.map(h=>h.innerText.trim());
        if(labels.some(l=>!l))continue;
        t.dataset.blackPhoneTable='1';
        t.setAttribute('role','table');
        for(const g of [t.tHead,t.tBodies[0]])g.setAttribute('role','rowgroup');
        heads[0].setAttribute('role','row');
        for(const h of columns)h.setAttribute('role','columnheader');
        for(const row of rows){
          row.setAttribute('role','row');
          for(const [i,cell] of [...row.cells].entries()){
            cell.setAttribute('role',i===0&&cell.tagName==='TH'?'rowheader':'cell');
            if(i>0)cell.dataset.blackLabel=labels[i];
          }
        }
      }
    };
    let frame=0,observedHero=null;
    function update(){
      if(frame)return;
      frame=requestAnimationFrame(()=>{
        frame=0;
        const hero=main.querySelector(':scope > .hero');
        if(hero!==observedHero){
          if(observedHero)ro?.unobserve(observedHero);
          if(hero)ro?.observe(hero);
          observedHero=hero;
        }
        const breadcrumbs=document.getElementById('gcw-context');
        if(hero&&note&&note.parentElement!==hero)hero.append(note);
        if(hero&&breadcrumbs&&breadcrumbs.parentElement!==hero)hero.append(breadcrumbs);
        const bounds=layout.getBoundingClientRect();
        const px=n=>Math.round(n*100)/100+'px';
        const set=(el,k,v)=>{if(el.style.getPropertyValue(k)!==v)el.style.setProperty(k,v);};
        set(document.documentElement,'--black-aran-header-height',px(bar.getBoundingClientRect().height));
        set(layout,'--black-aran-outer-start',px(bounds.left));
        set(layout,'--black-aran-outer-end',px(document.documentElement.clientWidth-bounds.right));
        set(layout,'--black-aran-hero-height',px(hero?.getBoundingClientRect().height||0));
        responsiveTables();
      });
    }
    const ro=window.ResizeObserver?new ResizeObserver(update):null;
    ro?.observe(bar);ro?.observe(layout);
    window.addEventListener('resize',update);
    const primaryClick=event=>{
      const link=event.target.closest('.black-aran-hero a.primary[href="#first-overview"]');
      if(!link)return;
      const h=document.getElementById('first-overview');
      if(!h)return;
      // Native fragment navigation plus a labelled keyboard focus target.
      requestAnimationFrame(()=>h.focus({preventScroll:true}));
    };
    main.addEventListener('click',primaryClick);
    document.addEventListener('gce-refresh-shell',tools);
    new MutationObserver(tools).observe(inner,{childList:true,subtree:true});
    new MutationObserver(update).observe(main,{childList:true,subtree:true});
    new MutationObserver(()=>{locale();update();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    bar.dataset.blackAranReady='1';
    layout.dataset.blackAranReady='1';
    locale();tools();update();
    return true;
  }
  function init(){
    if(mount())return;
    const observer=new MutationObserver(()=>{if(mount())observer.disconnect();});
    observer.observe(document.body,{childList:true,subtree:true});
    setTimeout(()=>observer.disconnect(),2500);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
