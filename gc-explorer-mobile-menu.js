/* Explorer only: bring its single section menu within keyboard and touch reach. */
(() => {
 'use strict';
 const main=document.querySelector('main#main');
 if(!main?.querySelector(':scope > #view-orgextras'))return;
 const root=document.documentElement;
 const phone=matchMedia('(max-width:850px)');
 const initialHash=location.hash;
 const initialRoute=initialHash.slice(1).split(/[?&]/,1)[0];
 const initialView=phone.matches&&initialRoute&&initialRoute!=='home'&&initialRoute!=='orgextras'&&
  document.getElementById('view-'+initialRoute);
 const alignment=new AbortController();
 if(initialView?.matches?.('section.view')){
  const cancel=()=>alignment.abort();
  for(const event of ['wheel','touchstart','keydown','pointerdown','hashchange','pagehide'])
   window.addEventListener(event,cancel,{once:true,passive:true,signal:alignment.signal});
 }
 function mount(){
  const layout=main.closest('.gce-page-layout');
  const details=layout?.querySelector(':scope > .gce-section-menu > details');
  const summary=details?.querySelector(':scope > summary');
  const nav=details?.querySelector(':scope > nav');
  if(!summary||!nav)return false;
  details.id='gce-explorer-section-disclosure';
  const jump=document.createElement('button');
  jump.type='button';jump.dataset.gceExplorerSectionJump='1';
  jump.setAttribute('aria-controls',details.id);
  jump.style.minHeight='44px';jump.style.maxWidth='100%';jump.style.whiteSpace='normal';
  jump.addEventListener('click',()=>{
   details.open=true;summary.focus({preventScroll:true});
   summary.scrollIntoView({block:'center',behavior:'instant'});
  });
  // Explorer treats changes to the URL hash as routes. Ordinary heading
  // links should keep the current route and focus the referenced evidence.
  nav.addEventListener('click',e=>{
   if(!phone.matches||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
   const link=e.target.closest('a[href^="#"]');if(!link)return;
   const target=document.getElementById(decodeURIComponent(link.hash.slice(1)));
   const view=target?.matches('section.view')?target:null;
   if(!target?.getClientRects().length)return;
   e.preventDefault();details.open=false;
   if(view&&typeof window.go==='function')window.go(view.id.slice(5));
   const heading=view?.querySelector('h2')||target;
   heading.setAttribute('tabindex','-1');heading.focus({preventScroll:true});
   if(!view)heading.scrollIntoView({block:'start',behavior:'instant'});
  });
  let frame=0;
  const placeJump=()=>{
   frame=0;
   const route=location.hash.slice(1).split(/[?&]/,1)[0];
   const active=main.querySelectorAll(':scope > section.view.active');
   const linked=document.getElementById('view-'+route);
   const target=linked?.classList.contains('active')?linked:(active.length===1?active[0]:null);
   const heading=target?.querySelector(':scope > h2');
   if(!phone.matches||!heading||target.id==='view-home'){jump.remove();return;}
   jump.textContent=root.lang.toLowerCase().startsWith('fr')?'Aller à une section':'Jump to a section';
   if(heading.nextElementSibling!==jump)heading.after(jump);
  };
  const scheduleJump=()=>{if(!frame)frame=requestAnimationFrame(placeJump);};
  window.addEventListener('hashchange',scheduleJump);
  phone.addEventListener('change',scheduleJump);
  const changes=new MutationObserver(scheduleJump);
  main.querySelectorAll(':scope > section.view').forEach(view=>changes.observe(view,{attributes:true,attributeFilter:['class']}));
  changes.observe(root,{attributes:true,attributeFilter:['lang']});
  placeJump();
  // Slow initial shell/content layout can push a direct phone bookmark away.
  // Align only this original arrival; input or navigation always stops it.
  if(initialView?.matches?.('section.view')){
   let frame=0;
   const align=()=>{
    frame=0;
    if(alignment.signal.aborted||!phone.matches||location.hash!==initialHash||
       !initialView.classList.contains('active')||!initialView.contains(jump))return;
    const heading=initialView.querySelector(':scope > h2');
    const y=heading?.getBoundingClientRect().top;
    if(typeof y==='number'&&(y<0||y>Math.min(innerHeight*.4,300)||jump.getBoundingClientRect().bottom>innerHeight))
     initialView.scrollIntoView({block:'start',behavior:'instant'});
   };
   const queue=()=>{if(!frame&&!alignment.signal.aborted)frame=requestAnimationFrame(align);};
   const afterLoad=()=>{
    if(alignment.signal.aborted)return;
    requestAnimationFrame(queue);
    setTimeout(queue,500);
    if(window.ResizeObserver){
     const watch=new ResizeObserver(queue);
     watch.observe(document.body);
     alignment.signal.addEventListener('abort',()=>watch.disconnect(),{once:true});
    }
    setTimeout(()=>alignment.abort(),4000);
   };
   if(document.readyState==='complete')afterLoad();
   else window.addEventListener('load',afterLoad,{once:true,signal:alignment.signal});
  }
  return true;
 }
 // The shared shell creates the existing menu asynchronously. Observe only
 // until it mounts, then keep just the scoped view and language observers.
 if(!mount()){
  const pending=new MutationObserver(()=>{if(mount())pending.disconnect();});
  pending.observe(document.body,{childList:true,subtree:true});
  window.addEventListener('load',()=>setTimeout(()=>pending.disconnect(),5000),{once:true});
 }
})();
