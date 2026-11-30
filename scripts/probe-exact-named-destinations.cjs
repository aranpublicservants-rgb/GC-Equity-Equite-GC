/* Compare the exact named-route contract and unchanged free-text queries against production. */
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const src=read('gc-built-in-ai.js'),probe=read('scripts/probe-keyword-search.cjs');
const body=src.slice(src.indexOf('(()=>'),src.indexOf('window.GCEBuiltIn='))+'return {lexical,route,orgDoc,allowed,norm,exactNavigationMap,preferExact};})();';
const a=new Function('window','document','URL','location','fetch','return '+body)({},{currentScript:{src:base+'gc-built-in-ai.js'},documentElement:{lang:'en'}},URL,new URL(base),async()=>({ok:false}));
const reg=json('assets/department-pages.json'),dir=json('website-directory/routes.json');
const ds=[...a.route,...reg.organizations.map(a.orgDoc),...json('assets/local-search-pages.json').docs,...json('assets/search-index.json').docs].filter(a.allowed),exact=a.exactNavigationMap(reg,dir);
const canonical=d=>new URL(d.url,base).href;
function rank(q,newMode){let docs=ds.map(d=>({d,s:a.lexical(d,q)})).filter(r=>r.s>0).sort((x,y)=>y.s-x.s).slice(0,12).map(r=>r.d);if(newMode)docs=a.preferExact(docs,exact.get(a.norm(q)));let seen=new Set;return docs.filter(d=>{const k=canonical(d);if(seen.has(k))return false;seen.add(k);return true}).slice(0,3).map(d=>d.url)}
const fixture=json('scripts/keyword-search-named-destinations-2026-11-30.json');
const named=fixture.cases.map(([lang,q,want])=>{const hit=r=>r.some(x=>new URL(x,base).href===new URL(want,base).href);return {lang,q,want,before:hit(rank(q,false)),after:hit(rank(q,true))}});
const old=new Function(probe.slice(probe.indexOf('const A='),probe.indexOf('const idx='))+'return [Q,Q2];')();
const sets=[...old,json('scripts/keyword-search-illustrative-2026-11-30.json').queries,json('scripts/keyword-search-fresh-2026-11-30.json').queries];
const free=sets.map(qs=>{let before=0,after=0,regressions=0,triggers=0;for(const [lang,q,want] of qs){const hit=r=>r.some(x=>want.some(w=>x.includes(w)));const x=hit(rank(q,false)),y=hit(rank(q,true));before+=+x;after+=+y;regressions+=+(x&&!y);triggers+=+exact.has(a.norm(q));}return {n:qs.length,before,after,regressions,triggers}});
const report={named:{n:named.length,before:named.filter(x=>x.before).length,after:named.filter(x=>x.after).length,misses:named.filter(x=>!x.after)},free,ambiguous:fixture.ambiguous.length,negative:fixture.negative.length,scope:'Exact reviewed names only; no natural-language improvement claimed.'};
console.log(JSON.stringify(report,null,2));
if(report.named.after!==report.named.n||report.named.after-report.named.before<4||free.some(x=>x.regressions||x.after<x.before))process.exitCode=1;
