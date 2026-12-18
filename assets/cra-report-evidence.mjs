/* Optional CRA evidence source, consumed by one existing group-first renderer.
 * Pass repository base URL (trailing slash), current locale, and fetch implementation.
 * No DOM, no new data files, no writes. Each input is a separate source outcome.
 */
const DIR = 'data/department-ee-2024-25/cra/';
const GROUPS = ['indigenous','disability','racialized','women'];
export const CRA_SOURCE_BLOBS = Object.freeze({
  '1-1':['5e1d67ee37b286d98b4d9bdca96ddc3405952286','a4319e2d7e938d129867ae60b66045a426103bf8'],
  '2-1':['e9dc96a4643565da767dd943b8490cafe027a6a3','a169dec8f08cdefec2ef524c9e8accea56bf5a31'],
  '5-1':['6621eaa45c9e1850ac239c2000bf988c6fd4585d','63427c5ab280d1704b5ae495e5197990561c15a1'],
  '5-2':['e0a5d2e52291121ac132019fb74a02c2f3683e19','8a605e82b7d4e54e7b5d05752082fb2148b86a22'],
  '5-3':['c6775fa2b62b43622cfbdad6e1545dfb4ae271ad','34598f8e7c11c0745e71eec6dce7f7f45d94ab95'],
  '6':['4246aa17c01db094c7e4a2a84824862889e3ab9e','04c303afe10497517818477c0a30ba9daafaf2f3']
});
const asCount = v => typeof v==='string' && /^\d+(?:[\s,]\d{3})*$/.test(v.trim()) ? +v.trim().replace(/[\s,]/g,'') : NaN;
const asPercent = v => typeof v==='string' && /^\d+(?:[.,]\d+)?(?:\s*%)?$/.test(v.trim()) ? +v.trim().replace(',','.').replace(/[\s%]/g,'') : NaN;
const precision = v => v.trim().replace(',','.').replace(/[\s%]/g,'');
const csvLines = input => input.trimEnd().split(/\r?\n/).map(line =>
  [...line.matchAll(/(?:^|,)(?:"((?:""|[^"])*)"|([^,]*))/g)].map(m=>(m[1]??m[2]).replaceAll('""','"')));
const paths = (table,lang)=>({file:DIR+'cra-2024-25-t'+table+'-'+lang+'.csv',anchor:'cra/?lang='+lang+'#cra-ee-2024-25-t'+table+'-'+lang});

export function parseCraSource(table, text, lang, base) {
  if (!Object.hasOwn(CRA_SOURCE_BLOBS,table) || !['en','fr'].includes(lang)) throw new Error('Invalid CRA source');
  const [head,...rows] = csvLines(text);
  const {file,anchor} = paths(table,lang);
  const shared = {table,sourceCsv:new URL(file,base).href,sourceView:new URL(anchor,base).href};
  const verify = (group,count,total,percent,extra) => {
    if (!Number.isInteger(count) || !Number.isInteger(total) || total<=0 || count<0 || count>total ||
       +(100*count/total).toFixed(1)!==percent) throw new Error('Invalid CRA value');
    return {...shared,...extra,group,count,total,percent};
  };
  if (table==='1-1'||table==='2-1') {
    const executive = table==='2-1';
    const total = executive ? 483 : 53676;
    const sourceGroups = lang==='fr'
      ? ['Autochtones','Personnes en situation de handicap','Minorités visibles','Femmes']
      : ['Indigenous peoples','Persons with disabilities','Visible minorities','Women'];
    if (head.length!==4 || rows.length!==(executive?4:5) || (!executive && asCount(rows[4][1])!==total)) throw new Error('Invalid CRA workforce schema');
    return rows.slice(0,4).map(([sourceGroup,n,p,b],i)=>{
      if (sourceGroup!==sourceGroups[i] || !b.trim() || !Number.isFinite(asPercent(b)) || asPercent(b)<0 || asPercent(b)>100) throw new Error('Invalid CRA benchmark');
      return verify(GROUPS[i],asCount(n),total,asPercent(p),{
        metric:'representation',scope:executive?'executive':'workforce-excluding-ex-dm',snapshot:'2025-03-31',sourceGroup,
        percentRaw:precision(p),benchmarkKind:'cra-lma',benchmarkPercent:asPercent(b),benchmarkRaw:precision(b),benchmarkSource:GROUPS[i]==='disability'?'canadian-survey-disability-2022':'census-2021'
      });
    });
  }
  if (table==='6') {
    if (head.length!==3 || rows.length!==1 || rows[0].length!==3 || asCount(rows[0][0])!==53676) throw new Error('Invalid CRA Table 6 schema');
    const [total,n,p] = rows[0];
    return [verify('2slgbtqi-plus',asCount(n),asCount(total),asPercent(p),{
      metric:'representation',percentRaw:precision(p),scope:'workforce-excluding-ex-dm',period:'2024-2025',sourcePopulation:'workforce-profile-questionnaire'
    })];
  }
  const metric = {'5-1':'hiring','5-2':'separation','5-3':'promotion'}[table];
  const target = {hiring:1423,separation:9887,promotion:1953}[metric];
  if (head.length!==10 || rows.length!==1 || rows[0].length!==10 || rows[0][0]!=='2024-2025' || asCount(rows[0][1])!==target) throw new Error('Invalid CRA staffing schema');
  const data = rows[0];
  return GROUPS.map((group,i)=>verify(group,asCount(data[2+i*2]),target,asPercent(data[3+i*2]),{
    metric,percentRaw:precision(data[3+i*2]),scope:table==='5-1'?'first-time-external-and-bridged-students':table==='5-2'?'reported-separations':'reported-promotions',
    period:'2024-2025'
  }));
}

export async function loadCraReportEvidence({lang,repoBase,fetcher=fetch,tables=Object.keys(CRA_SOURCE_BLOBS)}) {
  if (!['en','fr'].includes(lang) || new Set(tables).size!==tables.length || tables.some(t=>!Object.hasOwn(CRA_SOURCE_BLOBS,t))) throw new Error('Invalid CRA source selection');
  const results = await Promise.allSettled(tables.map(async t=>{
    const r = await fetcher(new URL(paths(t,lang).file,repoBase));
    if (!r.ok) throw new Error('CRA source unavailable');
    return parseCraSource(t,await r.text(),lang,repoBase);
  }));
  return {rows:results.flatMap(x=>x.status==='fulfilled'?x.value:[]),unavailable:tables.filter((t,i)=>results[i].status==='rejected')};
}

export function craRowsForGroup(rows,group) {
  // All values exist only as source denominator metadata. Never turn them into group rows.
  return rows.filter(r=>r.group===group);
}
