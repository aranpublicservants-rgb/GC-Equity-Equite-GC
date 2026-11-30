/* W-002: offline, production-path search replay and experimental title/IDF ranking.
   Uses Node's WHATWG URL implementation and production allowed(), corpus order, lexical(),
   top-12 truncation and destination deduplication. No model or network downloads.
   Neither the development nor fresh synthetic set is externally independent. */
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const src=read('gc-built-in-ai.js'),probe=read('scripts/probe-keyword-search.cjs');
const body=src.slice(src.indexOf('(()=>'),src.indexOf('window.GCEBuiltIn='))+'return {lexical,route,orgDoc,allowed,norm,tokens,topicScore};})();';
const api=new Function('window','document','URL','location','fetch','return '+body)({},{currentScript:{src:base+'gc-built-in-ai.js'},documentElement:{lang:'en'}},URL,new URL(base),async()=>({ok:false}));
const docs=[...api.route,...json('assets/department-pages.json').organizations.map(api.orgDoc),...json('assets/local-search-pages.json').docs,...json('assets/search-index.json').docs].filter(api.allowed);
const labels=new Map(json('website-directory/routes.json').filter(r=>r.group!=='views').map(r=>[new URL(r.path,base).href,r]));
const norm=api.norm,tokenize=s=>new Set(api.tokens(s)),url=d=>new URL(d.url,base).href;
const prepared=docs.map(d=>{const label=labels.get(url(d));return {d,key:url(d),en:tokenize([d.en,label?.en].join(' ')),fr:tokenize([d.fr,label?.fr].join(' ')),body:tokenize([d.text,d.textFr].join(' ')),label}});
const df=new Map;for(const row of prepared)for(const token of new Set([...row.en,...row.fr,...row.body]))df.set(token,(df.get(token)||0)+1);
function candidateScore(row,q,lang){
 const d=row.d,w=[...tokenize(q)],nq=norm(q),titles=lang==='fr'?row.fr:row.en,other=lang==='fr'?row.en:row.fr;let title=0,text=0,full=0;
 for(const k of w){const idf=Math.log(1+(prepared.length+1)/((df.get(k)||0)+1));if(titles.has(k)){title+=idf;full++}else if(other.has(k)){title+=idf*.6;full++}else if(row.body.has(k))text+=idf}
 return api.topicScore(d,q)+title*3+text*.7+(w.length>1&&full===w.length?12:0)+(nq.length>=4&&[d.en,d.fr,row.label?.en,row.label?.fr].some(x=>norm(x)===nq)?40:0);
}
function renderedUrl(d,lang){
 const u=new URL(d.url,base);
 if(lang==='fr'){if(u.pathname.endsWith('/recourse/'))u.pathname+='fr/';else if(u.pathname.endsWith('/racism-hazard-prevention/')||u.pathname.endsWith('/career-development/'))u.pathname+='index-fr.html'}
 u.searchParams.set('lang',lang);return u.href;
}
function rank(q,lang,candidate){
 const rows=prepared.map(r=>({r,s:candidate?candidateScore(r,q,lang):api.lexical(r.d,q)})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s);
 const seen=new Set,selected=[];
 for(const x of (candidate?rows:rows.slice(0,12))){
   if(seen.has(x.r.key))continue;seen.add(x.r.key);
   selected.push(renderedUrl(x.r.d,lang));
   if(selected.length===3)break;
 }
 return selected;
}
const sets0=new Function(probe.slice(probe.indexOf('const A='),probe.indexOf('const idx='))+'return [Q,Q2];')();
const sets=[['development-1',sets0[0]],['development-2',sets0[1]],['illustrative',json('scripts/keyword-search-illustrative-2026-11-30.json').queries],['spent-fresh',json('scripts/keyword-search-fresh-2026-11-30.json').queries]];
if(process.argv[2]){const ext=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));if(!Array.isArray(ext.queries))throw Error('External fixture requires queries array');sets.push(['external',ext.queries]);}
function evaluate(qs){
 let before=0,after=0,improvements=0,regressions=0;const changes=[],outcomes=[];
 for(const [lang,q,want] of qs){
   if(!['en','fr'].includes(lang)||typeof q!=='string'||!Array.isArray(want)||!want.length)throw Error('Invalid fixture entry');
   const a=rank(q,lang,false),b=rank(q,lang,true),hit=arr=>arr.some(u=>want.some(w=>u.includes(w)));
   const x=hit(a),y=hit(b);before+=+x;after+=+y;if(x!==y){improvements+=+y;regressions+=+!y;changes.push({lang,q,improved:y,baseline:a,candidate:b})}
   outcomes.push({lang,q,want,baselineHit:x,candidateHit:y,baseline:a,candidate:b});
 }
 return {n:qs.length,before,after,improvements,regressions,changes,outcomes};
}
const report={scope:'Production keyword replay; candidate title/IDF experiment; URL scoring tests, not actual user traffic. Optional semantic model not tested.',documents:docs.length,sets:sets.map(([name,qs])=>({name,...evaluate(qs)}))};
const external=report.sets.find(s=>s.name==='external');
report.externalGate=external?{meetsNumericalThreshold:external.after-external.before>=4&&external.regressions===0,otherSetsNoNetRegression:report.sets.filter(s=>s.name!=='external').every(s=>s.after>=s.before),note:'Independent provenance and negative controls still require review; this is not automatic deployment approval.'}:{meetsNumericalThreshold:false,note:'No independent external fixture supplied.'};
console.log(JSON.stringify(report,null,2));
