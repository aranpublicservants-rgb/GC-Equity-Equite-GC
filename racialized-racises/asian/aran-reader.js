/* Keep the original navigation, accessibility, language and workspace controls. */
(() => {
  'use strict';
  const make=(tag,cls)=>Object.assign(document.createElement(tag),{className:cls});
  function mount(){
    const main=document.getElementById('main');
    const bar=document.getElementById('gce-global-shell');
    const inner=bar?.querySelector('.gce-global-inner');
    const layout=main?.closest('.gce-page-layout');
    if(!document.body.classList.contains('asian-aran-pilot')||!layout||!inner)return false;
    if(bar.dataset.asianAranReady)return true;
    const brand=bar.querySelector('.gce-global-brand');
    const guide=bar.querySelector('[data-gce-site-guide]');
    const nav=inner.querySelector(':scope > nav');
    const language=bar.querySelector('.gce-global-language');
    const display=bar.querySelector('.gce-display-controls');
    const oldEntry=inner.querySelector('.gce-global-entry');
    if(!brand||!guide||!nav||!language||!display)return false;
    const utility=make('div','asian-aran-identity-line');
    const identity=make('div','asian-aran-identity-inner');
    const controls=make('div','asian-aran-utility-actions');
    const access=make('details','asian-aran-access');
    const accessLabel=make('summary','asian-aran-utility-button');
    const accessPanel=make('div','asian-aran-access-panel');
    const product=make('div','asian-aran-product-row');
    const mast=make('span','name');
    const menu=make('details','asian-aran-primary-menu');
    const menuLabel=make('summary','asian-aran-menu-toggle');
    const navRow=make('div','asian-aran-nav-row');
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
      mast.textContent=fr?'Fonctionnaires asiatiques':'Asian public servants';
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
    let tableCount=0;
    const hints=new WeakMap();
    const scrollTables=()=>{
      const fr=document.documentElement.lang.startsWith('fr');
      for(const wrap of main.querySelectorAll('.asian-scroll')){
        const overflowing=wrap.scrollWidth>wrap.clientWidth+1;
        wrap.toggleAttribute('data-asian-overflow',overflowing);
        let hint=hints.get(wrap);
        if(!hint&&overflowing){
          hint=make('p','asian-table-scroll-hint');
          hint.id='asian-table-scroll-'+(++tableCount);
          hint.textContent=fr?'Faites défiler le tableau horizontalement pour voir toutes les colonnes.':'Scroll the table sideways to see all columns.';
          wrap.before(hint);
          hints.set(wrap,hint);
        }
        if(hint&&hint.hidden===overflowing)hint.hidden=!overflowing;
        if(hint){
          const ids=(wrap.getAttribute('aria-describedby')||'').split(/\s+/).filter(x=>x&&x!==hint.id);
          if(overflowing)ids.push(hint.id);
          const value=ids.join(' ');
          if(value&&wrap.getAttribute('aria-describedby')!==value)wrap.setAttribute('aria-describedby',value);
          else if(!value&&wrap.hasAttribute('aria-describedby'))wrap.removeAttribute('aria-describedby');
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
        set(document.documentElement,'--asian-aran-header-height',px(bar.getBoundingClientRect().height));
        set(layout,'--asian-aran-outer-start',px(bounds.left));
        set(layout,'--asian-aran-outer-end',px(document.documentElement.clientWidth-bounds.right));
        set(layout,'--asian-aran-hero-height',px(hero?.getBoundingClientRect().height||0));
        scrollTables();
      });
    }
    const ro=window.ResizeObserver?new ResizeObserver(update):null;
    ro?.observe(bar);ro?.observe(layout);
    window.addEventListener('resize',update);
    const primaryClick=event=>{
      const link=event.target.closest('.first-asian-hero a.primary[href="#representation"]');
      if(!link)return;
      const h=document.getElementById('representation-h');
      if(!h)return;
      // Native fragment navigation plus a labelled keyboard focus target.
      requestAnimationFrame(()=>h.focus({preventScroll:true}));
    };
    main.addEventListener('click',primaryClick);
    document.addEventListener('gce-refresh-shell',tools);
    new MutationObserver(tools).observe(inner,{childList:true,subtree:true});
    new MutationObserver(update).observe(main,{childList:true,subtree:true});
    new MutationObserver(()=>{locale();update();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    // Keep the native alternate link available to the shared click handler.
    // Only the shared on-screen switch should be exposed after the masthead mounts.
    const alternate=main.querySelector('.asian-language');
    if(alternate&&!language.hidden){
      alternate.setAttribute('aria-hidden','true');
      alternate.tabIndex=-1;
      alternate.classList.add('asian-aran-delegated-language');
    }
    bar.dataset.asianAranReady='1';
    layout.dataset.asianAranReady='1';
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
