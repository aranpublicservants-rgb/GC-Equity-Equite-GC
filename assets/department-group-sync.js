/* Three reviewed department pages only. Link published source keys exactly; preserve all source tables. */
(()=>{
'use strict';
const doc=document, path=location.pathname.replace(/\/?index\.html$/,'').replace(/\/$/,'');
const dfo=path.endsWith('/dfo'),nrcan=path.endsWith('/natural-resources-canada'),isc=path.endsWith('/isc');
if(!dfo&&!nrcan&&!isc)return;
const primary=dfo?'select[data-dfo-group]':isc?'select.guide-group':'select.dp-group';
const short=Object.freeze({rac:'Racialized',ind:'Indigenous',pwd:'Person with a disability',black:'Black',woman:'Woman'});
const urlAliases=Object.freeze({v:'Racialized',i:'Indigenous',d:'Person with a disability',b:'Black',w:'Woman',man:'Man',nonind:'Non-Indigenous',nopwd:'Person without a disability',nonrac:'Non-racialized',lgbt:'2SLGBTQIA+',...short});
const snapshot=Object.freeze({racialized:'Racialized',indigenous:'Indigenous',disability:'Person with a disability',black:'Black',women:'Woman'});
const primaryOptions=()=>[...doc.querySelectorAll(primary)].filter(s=>!s.disabled&&s.options.length>1);
const pairs=()=>[
 ...[...doc.querySelectorAll(primary)].map(select=>({select,keys:null,primary:true})),
 ...(!isc?[...doc.querySelectorAll(dfo?'.survey-widget select':'.dp-guide-group,[data-gce-group-primary]')].map(select=>({select,keys:null})):[]),
 ...[...doc.querySelectorAll('#gce-key-group,#gce-depth-group')].map(select=>({select,keys:null,independentTool:true})),
 ...[...doc.querySelectorAll('#gce-overview-group')].map(select=>({select,keys:isc?null:short,independentTool:isc})),
 ...(isc?[...doc.querySelectorAll('[id^=staff-explorer-group-],[id^=psx-group-]')].map(select=>({select,keys:null,independentTool:true})):[]),
 ...(dfo?[...doc.querySelectorAll('.dfo-evidence-snapshot select')].map(select=>({select,keys:snapshot})):[]),
];
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const published=(s,value)=>Array.from(s.options).some(o=>o.value===value&&!o.disabled);
const canonical=(x,value)=>x.keys?(has(x.keys,value)?x.keys[value]:null):value||null;
const local=(x,key)=>x.keys?Object.keys(x.keys).find(k=>x.keys[k]===key):key;
const lang=s=>s.closest('[lang]')?.lang==='fr'||(!s.closest('[lang]')&&doc.documentElement.lang.startsWith('fr'));
const label=(s,key)=>[...s.options].find(o=>o.value===key)?.textContent.trim()||key;
const scoped=new WeakMap(), independentChoices=new Map();
const token=x=>x.select.id||((x.select.matches('[data-gce-group-primary]')?'nrcan-primary':x.select.matches('.dp-guide-group')?'guide':'group')+'-'+(lang(x.select)?'fr':'en'));let number=0,queued=false,syncing=false;
let selected=null,requested=new URL(location.href).searchParams.get('group');
if(requested&&has(urlAliases,requested))requested=urlAliases[requested];
function pageLabel(key,fr){const ss=primaryOptions(),s=ss.find(s=>lang(s)===fr)||ss[0];return s?label(s,key):key;}
function note(x,message){
 const s=x.select;let p=scoped.get(s);
 if(!message){if(p&&p.isConnected){p.remove();const ids=(s.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!==p.id);if(ids.length)s.setAttribute('aria-describedby',ids.join(' '));else s.removeAttribute('aria-describedby');}return;}
 if(!p||!p.isConnected){p=doc.createElement('p');p.id='gce-group-sync-status-'+(++number);p.className='gce-group-sync-status';p.setAttribute('role','status');p.dataset.noVisual='';const parent=s.closest('label')||s;parent.after(p);const ids=(s.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean).filter(id=>doc.getElementById(id));s.setAttribute('aria-describedby',[...ids,p.id].join(' '));scoped.set(s,p);}
 if(p.textContent!==message)p.textContent=message;
}
function announceIndependent(x,key){
 const s=x.select,fr=lang(s),page=pageLabel(key,fr),view=label(s,s.value);
 note(x,fr?'Vue indépendante : le groupe choisi pour la page (« '+page+' ») n’est pas offert dans cette vue. Son sélecteur reste sur « '+view+' ». Aucun résultat de remplacement n’est utilisé pour le groupe de la page.':'Independent view: the selected page group (“'+page+'”) is not offered here. This selector remains on “'+view+'”. No result is substituted for the page group.');
}
function announceUnlinkedSelection(x,key){
 const s=x.select,fr=lang(s),page=pageLabel(selected,fr),view=label(s,s.value);
 note(x,fr?'Vue indépendante : le groupe choisi ici (« '+view+' ») n’est pas offert dans le sélecteur de la page. Le groupe de la page reste « '+page+' ».':'Independent view: the group selected here (“'+view+'”) is not offered in the page selector. The page group remains “'+page+'”.');
}
function sourceKeys(){if(!nrcan)return null;const a=doc.querySelector('[data-gce-group-primary][data-gce-source-groups]');try{return a?JSON.parse(a.dataset.gceSourceGroups):null;}catch{return null;}}
function primaryHas(key){const keys=sourceKeys();return (!nrcan||Array.isArray(keys)&&keys.includes(key))&&primaryOptions().some(s=>published(s,key));}
function announceTool(x){const s=x.select,fr=lang(s),page=selected?pageLabel(selected,fr):null,view=label(s,s.value);note(x,fr?'Outil indépendant : il utilise son propre groupe (« '+view+' »). Ses résultats ne sont pas liés au groupe de la page'+(page?' (« '+page+' »)':'')+'.':'Separate tool: it uses its own employee group (“'+view+'”). Its results are not linked to the page selection'+(page?' (“'+page+'”)':'')+'.');}
function updateURL(key){const u=new URL(location.href);if(key==='all')u.searchParams.delete('group');else u.searchParams.set('group',key);if(u.href!==location.href)history.replaceState(null,'',u);}
function apply(){
 queued=false;if(syncing)return;
 const ready=primaryOptions();if(!ready.length||(nrcan&&!sourceKeys()))return;
 if(selected===null){
  if(requested&&!primaryHas(requested)){
   for(const s of ready)note({select:s},lang(s)?'Le groupe indiqué dans le lien (« '+requested+' ») n’est pas offert. Choisissez un groupe publié; ce sélecteur affiche « '+label(s,s.value)+' ».':'The linked group (“'+requested+'”) is not offered. Choose a published group; this selector currently displays “'+label(s,s.value)+'”.');
   if(isc)for(const x of pairs())if(x.independentTool&&x.select.options.length)announceTool(x);
   return;
  }
  selected=requested||ready[0].value||'all';
 }
 const active=doc.activeElement;
 syncing=true;
 try{
  for(const x of pairs()){
   const s=x.select;if(!s.isConnected||s.disabled)continue;
   if(x.independentTool){if(!isc||s.options.length)announceTool(x);continue;}
   const independent=!x.primary&&independentChoices.get(token(x));
   if(independent){const desired=local(x,independent);if(desired&&published(s,desired)){if(s.value!==desired){s.value=desired;s.dispatchEvent(new Event('change',{bubbles:true}));}announceUnlinkedSelection(x,independent);continue;}independentChoices.delete(token(x));}
   const value=local(x,selected);
   if(!value||!published(s,value)){if(!x.primary)announceIndependent(x,selected);continue;}
   note(x,'');
   if(s.value!==value){s.value=value;s.dispatchEvent(new Event('change',{bubbles:true}));}
  }
 }finally{syncing=false;if(active?.isConnected&&doc.activeElement!==active&&typeof active.focus==='function')active.focus({preventScroll:true});}
}
function queue(){if(!queued){queued=true;queueMicrotask(apply);}}
doc.addEventListener('change',event=>{
 if(syncing)return;
 const x=pairs().find(x=>x.select===event.target);if(!x)return;
 if(x.independentTool){queue();return;}
 const key=canonical(x,x.select.value);
 if(!key||!primaryHas(key)){if(key&&selected!==null&&!x.primary){independentChoices.set(token(x),key);announceUnlinkedSelection(x,key);}return;}
 requested=null;independentChoices.clear();selected=key;updateURL(key);queue();
},true);
if(isc)window.addEventListener('popstate',()=>{selected=null;requested=new URL(location.href).searchParams.get('group')||'all';if(has(urlAliases,requested))requested=urlAliases[requested];independentChoices.clear();queue();});
const tracked=primary+',.survey-widget select,.dp-guide-group,[data-gce-group-primary],#gce-key-group,#gce-depth-group,#gce-overview-group,.dfo-evidence-snapshot select,[id^=staff-explorer-group-],[id^=psx-group-]';
const watched=n=>n.nodeType===1&&(n.matches(tracked)||!!n.querySelector(tracked));
new MutationObserver(records=>{if(records.some(r=>r.target.nodeType===1&&(r.target.closest('select')?.matches(tracked)||[...r.addedNodes,...r.removedNodes].some(watched))))queue();}).observe(doc.body,{childList:true,subtree:true});
new MutationObserver(queue).observe(doc.documentElement,{attributes:true,attributeFilter:['lang']});
queue();
})();
