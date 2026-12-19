/* Standalone CRA work-location source reader, based on annual report T1.2–T1.5.
 * Do not combine with occupational categories or infer regional availability.
 */
const SRC={
  "indigenous": [
    "1-2",
    "f63e8e174c13aed598714d70e9d178686647a1fa",
    "b6fdcbac7c63951cd9413b53ad797608991b5f2c"
  ],
  "disability": [
    "1-3",
    "eb357043844e84bb401293c86bccf635252266e8",
    "c35ca1b7152b9dda565457452acbda290669efce"
  ],
  "racialized": [
    "1-4",
    "00d92486cf45b2a414ce88e56d55f8e28a9657fa",
    "901cb816b5fd1f7f802c3c487ea52c95cbaacdee"
  ],
  "women": [
    "1-5",
    "aee5b8906a31909034c0c4d600ad751a47ad5897",
    "556ea54daeef10ff585b1747d5dd942c823ca7d9"
  ]
};
const ROOT='data/department-ee-2024-25/cra/';
const KEYS=['ab','bc','mb','nb','ncr','nl','ns','on-minus-ncr','pei','qc-minus-ncr','sk'];
const LABELS={
 en:['Alberta','British Columbia','Manitoba','New Brunswick','National Capital Region','Newfoundland and Labrador','Nova Scotia','Ontario minus NCR','Prince Edward Island','Quebec minus NCR','Saskatchewan'],
 fr:['Alberta','Colombie-Britannique','Manitoba','Nouveau-Brunswick','Région de la capitale nationale','Terre-Neuve-et-Labrador','Nouvelle-Écosse','Ontario (moins la RCN)','Île-du-Prince-Édouard','Québec (moins la RCN)','Saskatchewan']
};
const DISABILITY_CONFLICTS={nl:[1099,618,24],ns:[1206,253,23]};
const cells=line=>[...line.matchAll(/(?:^|,)(?:"((?:""|[^"])*)"|([^,]*))/g)].map(m=>(m[1]??m[2]).replaceAll('""','"'));
const count=v=>/^\d+(?:[\s,]\d{3})*$/.test(v)?+v.replace(/[\s,]/g,''):NaN;
const precision=v=>/^\d+(?:[.,]\d+)?$/.test(v)?v.replace(',','.'):null;

export function parseCraRegions(csv,{group,lang,repoBase}){
 if(!Object.hasOwn(SRC,group)||!Object.hasOwn(LABELS,lang))return [];
 const [table,en,fr]=SRC[group], [header,...raw]=csv.trimEnd().split(/\r?\n/).map(cells);
 if(header.length!==4||raw.length!==11||header[0]!== (lang==='fr'?'Lieu de travail':'Work location'))throw new Error('Unexpected CRA location input');
 return raw.map(([location,base,n,share],i)=>{
  const key=KEYS[i], total=count(base), groupCount=count(n), percentRaw=precision(share), percent=+percentRaw;
  if(location!==LABELS[lang][i]||!Number.isInteger(total)||total<10||!Number.isInteger(groupCount)||groupCount>total||percentRaw===null)throw new Error('Unexpected CRA location row');
  const conflict=group==='disability'&&Object.hasOwn(DISABILITY_CONFLICTS,key);
  if(conflict){
   if([total,groupCount,percent].join()!==DISABILITY_CONFLICTS[key].join())throw new Error('Recheck changed publisher discrepancy');
  }else if(+(100*groupCount/total).toFixed(1)!==percent)throw new Error('Recheck new publisher discrepancy');
  return {
   metric:'work-location-representation',scope:'workforce-excluding-ex-dm',location,locationKey:key,group,snapshot:'2025-03-31',
   total:conflict?null:total,count:conflict?null:groupCount,percent:conflict?null:percent,percentRaw:conflict?null:percentRaw,
   status:conflict?'source-discrepancy':'published',table,sourceBlob:lang==='fr'?fr:en,
   sourceView:new URL('cra/?lang='+lang+'#cra-ee-2024-25-t'+table+'-'+lang,repoBase).href,
   sourceCsv:new URL(ROOT+'cra-2024-25-t'+table+'-'+lang+'.csv',repoBase).href
  };
 });
}

export async function loadCraRegions({group,lang,repoBase,fetcher=fetch}){
 if(!Object.hasOwn(SRC,group)||!Object.hasOwn(LABELS,lang))return [];
 const [t]=SRC[group], r=await fetcher(new URL(ROOT+'cra-2024-25-t'+t+'-'+lang+'.csv',repoBase));
 if(!r.ok)throw new Error('CRA location source unavailable');
 return parseCraRegions(await r.text(),{group,lang,repoBase});
}
