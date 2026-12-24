/* CRA report Tables 4.1 and 4.2 only; preserve their own published workforce population. */
const ROOT='data/department-ee-2024-25/cra/';
const GROUPS=['indigenous','disability','racialized','women'];
const PINS={
 en:['f71da548a02b8db0df8c573cba2990d6ecfcb239','c3783abf3c0a0e751978897e1286d76b9e22dae5'],
 fr:['48e493a01cbfef89f54ec6381b5e0aac799aa223','efa11f70c17b16bc533a9cd82095656e5cd5a37c']
};
const BANDS=['16-24','25-29','30-34','35-39','40-44','45-49','50-54','55-59','60-64','65+'];
const SIZES=[845,5145,7318,7636,8046,7658,6835,5635,3423,1618];
const BASE=54159;
const names=(lang)=>[...BANDS.slice(0,-1).map(b=>lang==='fr'?'De '+b.replace('-',' à ')+' ans':b.replace('-',' to ')),lang==='fr'?'65 et plus':'65+','Total'];
const cells=line=>[...line.matchAll(/(?:^|,)(?:"((?:""|[^"])*)"|([^,]*))/g)].map(m=>(m[1]??m[2]).replaceAll('""','"'));
const scan=csv=>csv.trimEnd().split(/\r?\n/).map(cells);
const number=v=>/^\d+(?:[ ,]\d{3})*$/.test(v)?+v.replace(/[ ,]/g,''):NaN;
const raw=v=>/^\d+[.,]\d$/.test(v)?v.replace(',','.'):null;
function cite(table,lang,repoBase){
 return {table,sourceBlob:PINS[lang][table==='4-1'?0:1],
 sourceView:new URL('cra/?lang='+lang+'#cra-ee-2024-25-t'+table+'-'+lang,repoBase).href,
 sourceCsv:new URL(ROOT+'cra-2024-25-t'+table+'-'+lang+'.csv',repoBase).href};
}
export function parseCraAge(bands,mean,{group,lang,repoBase}){
 const n=GROUPS.indexOf(group);
 if((n<0&&group!=='all')||!Object.hasOwn(PINS,lang))return null;
 const fr=lang==='fr',[h,...rows]=scan(bands),[mh,m,...extra]=scan(mean);
 if(h.length!==10||h[0]!== (fr?"Groupe d'âge":"Age groups")||rows.length!==11||mh.length!==6||mh[0]!== (fr?'Mesure':'Metric')||m?.length!==6||m[0]!== (fr?'Âge moyen (années)':'Average age (years)')||extra.length)throw Error('Unexpected CRA age source');
 const labels=names(lang);
 const out=rows.map((r,i)=>{
  const total=number(r[1]), summary=i===10;
  if(r.length!==10||r[0]!==labels[i]||total!==(summary?BASE:SIZES[i]))throw Error('Unexpected CRA age population');
  const count=n<0?total:number(r[2+2*n]),percentRaw=n<0?null:raw(r[3+2*n]);
  if(!Number.isInteger(count)||count>total||(n>=0&&(percentRaw===null||+(100*count/total).toFixed(1)!==+percentRaw)))throw Error('CRA age result must be reconciled');
  return {band:labels[i],bandKey:summary?'total':BANDS[i],count,total,percentRaw,percent:percentRaw===null?null:+percentRaw,status:'published',snapshot:'2025-03-31',...cite('4-1',lang,repoBase)};
 });
 const total=out.pop(),meanRaw=raw(m[n+2]);
 if(meanRaw===null||out.reduce((a,r)=>a+r.total,0)!==BASE||out.reduce((a,r)=>a+r.count,0)!==total.count)throw Error('Unexpected CRA age summary');
 return {bands:out,total,mean:{value:+meanRaw,valueRaw:meanRaw,unit:'years',snapshot:'2025-03-31',...cite('4-2',lang,repoBase)}};
}
export async function loadCraAge({group,lang,repoBase,fetcher=fetch}){
 if((group!=='all'&&!GROUPS.includes(group))||!Object.hasOwn(PINS,lang))return null;
 const bodies=await Promise.all(['4-1','4-2'].map(async t=>{
  const r=await fetcher(cite(t,lang,repoBase).sourceCsv);
  if(!r.ok)throw Error('CRA age source unavailable');
  return r.text();
 }));
 return parseCraAge(...bodies,{group,lang,repoBase});
}
