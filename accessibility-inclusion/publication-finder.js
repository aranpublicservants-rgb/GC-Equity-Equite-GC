/* Find indexed federal organization accessibility publications; no external AI or data transfer. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else {root.GCEAccessibilityPublications=api;document.addEventListener('DOMContentLoaded',()=>api.mount(document));}})(typeof window!=='undefined'?window:this,()=>{
'use strict';
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const safeURL=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}};
function kinds(title){
 const s=normalize(title),k=[];
 if(/\bplan(s)?\b/.test(s))k.push('plan');
 if(/\bprogress\b|\brapport(s)? d etape\b/.test(s))k.push('progress');
 if(!k.length||/\bplans? (and|et) (progress|rapports?)\b/.test(s))k.push('other');
 return k;
}
function records(publications,registry){
 const byName=new Map((registry.organizations||[]).map(o=>[o.en,o])),seen=new Set(),out=[];
 for(const [org,data] of Object.entries(publications.organizations||{})){
  const profile=byName.get(org);
  for(const p of data.publications||[]){
   if(!/accessib/i.test(p.title||'')&&!/accessib/i.test(p.titleFr||''))continue;
   const en=safeURL(p.url),fr=safeURL(p.urlFr);
   if(!en&&!fr)continue;
   const id=org+'|'+(en||fr);
   if(seen.has(id))continue;seen.add(id);
   out.push({org,orgFr:profile?.fr||org,profile:profile?.path||'',title:p.title||p.titleFr,titleFr:p.titleFr||p.title,url:en,urlFr:fr,lang:p.lang==='fr'?'fr':'en',types:kinds((p.title||'')+' '+(p.titleFr||''))});
  }
 }
 return out;
}
function filter(rows,query,type,lang){
 const terms=normalize(query).split(' ').filter(Boolean),localized=x=>lang==='fr'?x.orgFr:x.org;
 return rows.filter(x=>(type==='all'||x.types.includes(type))&&terms.every(t=>normalize([x.org,x.orgFr,x.title,x.titleFr].join(' ')).includes(t))).sort((a,b)=>localized(a).localeCompare(localized(b),lang)||a.title.localeCompare(b.title,lang));
}
function mount(doc){
 const panels=['en','fr'].map(lang=>({lang,host:doc.getElementById('access-publications-'+lang)})).filter(x=>x.host);
 if(!panels.length)return;
 const state={query:'',type:'all',rows:null,error:false};
 const el=(tag,text,parent)=>{const e=doc.createElement(tag);if(text)e.textContent=text;if(parent)parent.append(e);return e;};
 const label=(lang,en,fr)=>lang==='fr'?fr:en;
 for(const p of panels){
  p.query=p.host.querySelector('input');p.type=p.host.querySelector('select');p.status=p.host.querySelector('[data-status]');p.list=p.host.querySelector('[data-results]');
  p.query.addEventListener('input',()=>{state.query=p.query.value;render();});
  p.type.addEventListener('change',()=>{state.type=p.type.value;render();});
 }
 function render(){
  for(const p of panels){
   const l=p.lang,t=(en,fr)=>label(l,en,fr);p.query.value=state.query;p.type.value=state.type;p.list.replaceChildren();
   if(state.error){p.status.textContent=t('The publication index could not load. Use the department directory above.','Impossible de charger le répertoire. Consultez le répertoire des ministères ci-dessus.');continue;}
   if(!state.rows){p.status.textContent=t('Loading the publication index…','Chargement du répertoire…');continue;}
   const rows=filter(state.rows,state.query,state.type,l);
   p.status.textContent=t(rows.length+' of '+state.rows.length+' indexed publications.','Publications répertoriées : '+rows.length+' sur '+state.rows.length+'.');
   let last='',list=null;
   for(const x of rows){
    if(x.org!==last){last=x.org;const group=el('section',null,p.list);const heading=el('h3',l==='fr'?x.orgFr:x.org,group);if(/^[a-z0-9][a-z0-9/-]*\/$/.test(x.profile)){const a=el('a',heading.textContent);a.href='../'+x.profile+'?lang='+l;heading.replaceChildren(a);}list=el('ul',null,group);}
    const li=el('li',null,list),preferred=l==='fr'?(x.urlFr||x.url):(x.url||x.urlFr),sourceLang=l==='fr'&&x.urlFr?'fr':x.url?x.lang:'fr';
    const a=el('a',sourceLang==='fr'?x.titleFr:x.title,li);a.href=preferred;a.lang=sourceLang;a.hreflang=sourceLang;
    if(sourceLang!==l)el('span',t(' (French source)',' (Source en anglais)'),li);
   }
   if(!rows.length)el('p',t('No indexed publication matches. Try another search; this does not establish that a publication does not exist.','Aucune publication répertoriée ne correspond. Modifiez votre recherche; cela ne signifie pas qu’aucune publication n’existe.'),p.list);
  }
 }
 render();
 Promise.all(['../assets/department-publication-links.json','../assets/department-pages.json'].map(async url=>{const r=await fetch(url);if(!r.ok)throw Error('Index unavailable');return r.json();})).then(([pub,reg])=>{state.rows=records(pub,reg);render();}).catch(()=>{state.error=true;render();});
}
return {normalize,kinds,records,filter,mount};
});
