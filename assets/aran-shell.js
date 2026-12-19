/* ARAN header for GC Equity pages that use the shared shell (aranpublicservants-rgb/aran-raar ff32cec).
   Maps #gce-global-shell into ARAN's identity line (tag, Accessibility, language), product row
   (GC Equity, Site Assistant, Menu on phones) and navigation row. Existing controls are moved, not copied,
   so their handlers, labels and keyboard access stay as they are. Styles: aran-shell.css. */
(()=>{document.body.classList.add('gce-aran-shell');
const mk=(t,c)=>{const e=document.createElement(t);e.className=c;return e;};
function mount(){const bar=document.getElementById('gce-global-shell');if(!bar||bar.dataset.aranReady)return !!bar;
 const inner=bar.querySelector('.gce-global-inner'),brand=bar.querySelector('.gce-global-brand'),guide=bar.querySelector('.gce-global-ai-guide'),nav=inner?.querySelector(':scope nav'),language=bar.querySelector('.gce-global-language');
 if(!inner||!brand||!nav||!language)return true;bar.dataset.aranReady='1';
 const id=mk('div','gce-aran-identity'),idIn=mk('div','gce-aran-identity-inner'),tag=mk('a','gce-aran-tag'),acts=mk('div','gce-aran-utility'),acc=mk('details','gce-aran-access'),accS=mk('summary','gce-aran-utility-button'),accP=mk('div','gce-aran-access-panel');
 tag.textContent='GC Equity / Équité-GC';tag.href=brand.href;acc.append(accS,accP);acts.append(acc,language);idIn.append(tag,acts);id.append(idIn);bar.prepend(id);
 const prod=mk('div','gce-aran-product'),right=mk('div','gce-aran-product-actions'),menu=mk('details','gce-aran-menu'),menuS=mk('summary','gce-aran-menu-toggle'),row=mk('div','gce-aran-nav-row');
 if(guide)right.append(guide);right.append(menu);menu.append(menuS);prod.append(brand,right);row.append(nav);inner.prepend(prod);inner.append(row);
 const adopt=()=>{const d=bar.querySelector('.gce-display-controls');if(d&&d.parentElement!==accP)accP.prepend(d);const t=document.getElementById('accessibility-toggle');if(t&&!accP.contains(t))accP.append(t);
  const n=bar.querySelector('.gce-global-note'),h=document.querySelector('.gce-dept-hero-inner,[data-aran-note-target]');if(n&&h)h.append(n);
  const w=inner.querySelector(':scope > .gce-workspace-tools');if(w)row.append(w);const e=inner.querySelector(':scope > .gce-global-entry');if(e&&!e.children.length)e.hidden=true;};adopt();
 const ob=new MutationObserver(adopt);ob.observe(bar,{childList:true,subtree:true});setTimeout(()=>ob.disconnect(),15000);
 const mq=matchMedia('(max-width:720px)');const place=()=>{if(mq.matches){menu.append(row);}else{menu.open=false;inner.append(row);}};mq.addEventListener('change',place);place();
 const words=()=>{const fr=document.documentElement.lang.startsWith('fr');tag.href=brand.href;tag.textContent=fr?'Équité-GC / GC Equity':'GC Equity / Équité-GC';tag.setAttribute('aria-label',brand.getAttribute('aria-label')||(fr?'Équité-GC, page d’accueil':'GC Equity home page'));accS.textContent=fr?'Accessibilité':'Accessibility';menuS.textContent='Menu';};words();
 new MutationObserver(words).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 // ARAN's identity line spans the window. On pages whose body is inset (a margin or a centred width), widen the header to the window.
 let bled=false;const bleed=()=>{const st=bar.style;if(bled)for(const k of ['margin-left','width','max-width','box-sizing'])st.removeProperty(k);bled=false;const r=bar.getBoundingClientRect(),w=document.documentElement.clientWidth;if(Math.abs(r.left)<=1&&Math.abs(r.width-w)<=1)return;bled=true;st.setProperty('box-sizing','border-box','important');st.setProperty('max-width','none','important');st.setProperty('width',w+'px','important');st.setProperty('margin-left',(parseFloat(getComputedStyle(bar).marginLeft)-r.left)+'px','important');};
 bleed();addEventListener('resize',()=>requestAnimationFrame(bleed));addEventListener('load',bleed);
 // Keep the desktop reader rail and anchors below the real header, including
 // changes in header height when the language or text size changes.
 if(['staffing.html','organizations.html'].some(p=>new URL(p,brand.href).pathname===location.pathname)){
  const measure=()=>{const h=getComputedStyle(bar).position==='sticky'?Math.ceil(bar.getBoundingClientRect().height):0;
   const value=h+'px';if(document.body.style.getPropertyValue('--gce-reader-header-height')!==value)document.body.style.setProperty('--gce-reader-header-height',value);
   const mode=h&&innerHeight-h>=160?'fit':'flow';if(document.body.dataset.gceStickyReader!==mode)document.body.dataset.gceStickyReader=mode;
  };
  measure();if(typeof ResizeObserver==='function')new ResizeObserver(measure).observe(bar);
  addEventListener('resize',measure);addEventListener('load',measure);
 }
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){for(const d of [acc,menu])if(d.open){d.open=false;d.querySelector('summary').focus();}}});
 return true;}
if(!mount()){const o=new MutationObserver(()=>{if(mount())o.disconnect();});o.observe(document.body,{childList:true,subtree:true});setTimeout(()=>o.disconnect(),10000);}
})();
