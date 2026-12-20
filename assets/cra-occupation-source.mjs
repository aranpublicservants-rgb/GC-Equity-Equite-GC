/* Additive CRA occupational representation source; consumes existing publisher CSV only. */
const SRC={
 disability:['2-3','7a2e21fde9ecf1ea23f1e5df42aad443c333070d','f78501315249650776b8a42e6bcecc91be776b01'],
 women:['2-5','3d4090ab2c046c500e513a8378e21818b06283b4','00d54d70f3151cc0ed0acf26736f65e1b8ad1443'],
 indigenous:['2-2','1f789548f113188d034035ec59bd823e27e6a446','a9557c3170d07c758474fd4c1abcdb5a2065bcbe'],
 racialized:['2-4','5f4c7798e6f26e41d6285cc47d8fdcef59a081d6','38a47b9067cf6db280a8bb8afc4c9aeadeb916fe']
};
const LABELS={
 indigenous:['Indigenous peoples','Autochtones'],racialized:['Visible minorities','Minorités visibles'],
 disability:['Persons with disabilities','Personnes en situation de handicap'],women:['Women','Femmes']
};
const CODES=['02','03','04','05','07','10','11','12+13'];
const ROOT='data/department-ee-2024-25/cra/';
const cells=line=>[...line.matchAll(/(?:^|,)(?:"((?:""|[^"])*)"|([^,]*))/g)].map(m=>(m[1]??m[2]).replaceAll('""','"'));
const num=v=>/^\d+(?:[\s,]\d{3})*$/.test(v)?+v.replace(/[\s,]/g,''):NaN;
const precision=v=>/^\d+(?:[.,]\d+)?$/.test(v)?v.replace(',','.'):null;
export function parseCraOccupations(csv,{group,lang,repoBase}){
 const src=Object.hasOwn(SRC,group)&&SRC[group];
 if(!src||!['en','fr'].includes(lang))return [];
 const [t,en,fr]=src, prefix=lang==='fr'?'CPÉME':'EEOG', withheld=lang==='fr'?'Supprimé':'Suppressed';
 const [header,...entries]=csv.trimEnd().split(/\r?\n/).map(cells);
 if(header.length!==6||entries.length!==9||
    !(lang==='fr'?/^Nombre total d.employés$/:/^Total number of employees$/).test(entries[8][0])||
    num(entries[8][1])!==53676)throw new Error('Invalid CRA occupation source');
 return entries.slice(0,8).map(([occupation,total,workforceShare,count,percent,lma],i)=>{
    const codes=[...occupation.matchAll(new RegExp('\\('+prefix+'(\\d{2})\\)','g'))].map(m=>m[1]).join('+');
    const benchmarkRaw=precision(lma);
    const suppressed=[total,workforceShare,count,percent].every(x=>x===withheld);
    if(codes!==CODES[i]||benchmarkRaw===null||+benchmarkRaw>100||
       (!suppressed&&(!Number.isInteger(num(total))||num(total)<=0||!Number.isInteger(num(count))||num(count)>num(total)||
       precision(percent)===null||+(100*num(count)/num(total)).toFixed(1)!==+precision(percent))))
       throw new Error('Invalid CRA occupation row');
    return {
      table:t,group,metric:'occupation-representation',scope:'workforce-excluding-ex-dm',
      sourceGroup:LABELS[group][lang==='fr'?1:0], benchmarkSource:group==='disability'?'canadian-survey-disability-2022':'census-2021',
      occupation,occupationCode:codes,snapshot:'2025-03-31',status:suppressed?'not-published':'published',
      total:suppressed?null:num(total),count:suppressed?null:num(count),
      percent:suppressed?null:+precision(percent),percentRaw:suppressed?null:precision(percent),
      benchmarkKind:'cra-lma',benchmarkPercent:+benchmarkRaw,benchmarkRaw,
      sourceBlob:lang==='fr'?fr:en,
      sourceCsv:new URL(ROOT+'cra-2024-25-t'+t+'-'+lang+'.csv',repoBase).href,
      sourceView:new URL('cra/?lang='+lang+'#cra-ee-2024-25-t'+t+'-'+lang,repoBase).href
    };
 });
}
export async function loadCraOccupations({group,lang,repoBase,fetcher=fetch}){
 if(!Object.hasOwn(SRC,group)||!['en','fr'].includes(lang))return [];
 const [t]=SRC[group];
 const r=await fetcher(new URL(ROOT+'cra-2024-25-t'+t+'-'+lang+'.csv',repoBase));
 if(!r.ok)throw new Error('CRA occupation source unavailable');
 return parseCraOccupations(await r.text(),{group,lang,repoBase});
}
