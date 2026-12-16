// W-002 / CAP-034: section discovery pilot; existing headings and excerpts, not new statistics.
const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
export const pilotIds=new Set(['isc','cra']);
const abbreviations={isc:{en:'ISC',fr:'SAC'},cra:{en:'CRA',fr:'ARC'}};
export function sectionDocuments(load,html,org){
 if(!pilotIds.has(org.id))return [];
 const $=load(html);
 if($('meta[http-equiv="refresh" i]').length)return [];
 const docs=[];
 for(const lang of ['en','fr']){
  const root=$('#lang-'+lang);
  if(root.length!==1)throw Error('Missing or duplicate language wrapper: '+org.id+' '+lang);
  const other=lang==='en'?'fr':'en';
  // Index language-specific existing heading anchors; never guess translated IDs.
  root.find('h2[id]').each((_,node)=>{
   const h=$(node),id=h.attr('id'),section=h.closest('section');
   if(!id||!section.length||!/^[-A-Za-z0-9_:.]+$/.test(id))return;
   if($('[id]').filter((_,n)=>$(n).attr('id')===id).length!==1)return;
   const title=clean(h.text());
   if(!title)return;
   const copy=section.clone();
   copy.find('script,style,nav,footer,template,noscript,button,select,input,[aria-hidden="true"],[hidden],.section-tools').remove();
   // Include labels and captions across the section, then bounded prose. Do not detach numeric cells from their row/column definitions.
   const labels=copy.find('h3,h4,caption,thead th,tbody th[scope="row"]').map((_,n)=>clean($(n).text())).get().filter(Boolean);
   const paragraphs=copy.find('p').map((_,n)=>clean($(n).text())).get().filter(Boolean);
   const excerpt=[...new Set([...labels,...paragraphs])].join(' · ').slice(0,1800);
   const name=org[lang],abbr=abbreviations[org.id][lang];
   const d={id:'department-section-'+org.id+'-'+lang+'-'+id,kind:'department-section',lang,organization:org.id,organizationNames:[org.en,org.fr,abbreviations[org.id].en,abbreviations[org.id].fr],url:org.path+'?lang='+lang+'#'+encodeURIComponent(id),en:'',fr:'',text:'',textFr:''};
   d[lang]=name+' ('+abbr+') · '+title;
   d[lang==='fr'?'textFr':'text']=excerpt;
   docs.push(d);
  });
 }
 for(const lang of ['en','fr'])if(!docs.some(d=>d.lang===lang))throw Error('No indexed sections: '+org.id+' '+lang);
 return docs;
}
