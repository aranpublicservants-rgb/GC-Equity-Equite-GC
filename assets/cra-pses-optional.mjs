/* CRA PSES 2024 optional input. No DOM, no archive changes. */
export const PARTITION='data/department-profiles/canada-revenue-agency-90877950.json.gz.b64';
export const MODEL='assets/department-page-model.json';
export const EXPECTED_JSON_SHA256='ef845c4fcfe743fc26db2150743b1ab4c1fc399c715c4a3c18e3016716add949';
const KEYS={
 'all':['',''],
 'indigenous':['Indigenous','Non-Indigenous'],
 'disability':['Person with a disability','Person without a disability'],
 'racialized':['Racialized','Non-racialized'],
 'black':['Black','Not Black'],
 'women':['Woman',''],
 '2slgbtqi-plus':['2SLGBTQIA+','Not 2SLGBTQIA+']
};
const TOPICS={
 survey:['Q12','Q24','Q25','Q42','Q43','Q45','Q47','Q49','Q51','Q52','Q53','Q77','Q78','Q81'],
 harassment:['Q58','Q65','Q24','Q42','Q63','Q70','Q72'],
 accommodation:['Q84','Q85','Q86','Q87','Q88','Q44e','Q73p','Q73q']
};
const value=cell=>{
 if(Array.isArray(cell)&&cell.length===2&&cell[0]==='X'&&cell[1]==='')return {percent:null,responseBase:null,status:'not-published'};
 if(!Array.isArray(cell)||cell.length!==2||!/^\d+$/.test(cell[0])||!/^\d+$/.test(cell[1])||+cell[0]>100||+cell[1]<=0)throw new Error('Invalid CRA PSES cell');
 return {percent:+cell[0],responseBase:+cell[1],status:'published'};
};
export function craPsesRows(partition,model,{group,topic,compare='none',lang,repoBase}){
 if(!Object.hasOwn(KEYS,group)||!Object.hasOwn(TOPICS,topic)||!['en','fr'].includes(lang)||!['none','overall','counterpart'].includes(compare))return [];
 if(partition?.organization!=='Canada Revenue Agency'||partition.period!=='2024'||Object.keys(partition.overall??{}).length!==27||Object.keys(partition.groups??{}).length!==168)throw new Error('Not the CRA 2024 PSES partition');
 const [key,peer]=KEYS[group], fr=lang==='fr';
 const cohorts=[key];
 if(key && compare==='overall')cohorts.push('');
 if(key && peer && compare==='counterpart')cohorts.push(peer);
 return TOPICS[topic].flatMap(code=>{
   const q=model.definitions[code];
   if(!q||!q[lang]||!q.field)throw new Error('Missing CRA PSES question definition');
   return cohorts.map(selected=>{
    const source=selected?partition.groups[selected]:null;
    if(selected&&!source)throw new Error('Unknown CRA PSES source cohort');
    return {metric:'pses',group,cohort:selected?(fr?source.fr:selected):(fr?'Ensemble des répondants de l’ARC':'All CRA respondents'),
     question:code,label:q[lang],responseField:q.field,period:'2024',...value((source?.questions??partition.overall)[code]),
     sourceView:new URL('cra/?lang='+lang+'#'+({survey:fr?'experience-fr':'experience',harassment:fr?'harcelement':'harassment',accommodation:fr?'mesures-adaptation':'accommodation'}[topic]),repoBase).href,
     officialSource:selected?model.sources.pses:model.sources.overall};
   });
 });
}
export async function loadCraPses({repoBase,fetcher=fetch}){
 const [p,m]=await Promise.all([PARTITION,MODEL].map(file=>fetcher(new URL(file,repoBase))));
 if(!p.ok||!m.ok)throw new Error('CRA PSES source unavailable');
 const encoded=(await p.text()).trim();
 const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
 const json=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',json))].map(b=>b.toString(16).padStart(2,'0')).join('');
 if(sha!==EXPECTED_JSON_SHA256)throw new Error('Unexpected CRA PSES source version');
 return {partition:JSON.parse(new TextDecoder().decode(json)),model:await m.json()};
}
