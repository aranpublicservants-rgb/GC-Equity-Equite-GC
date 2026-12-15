/* Compare the exact named-route contract and unchanged free-text queries against production. */
const assert=require('node:assert/strict');
const {loadNamedDestinationContract}=require('./resolve-named-destination-migrations.cjs');
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const src=read('gc-built-in-ai.js'),probe=read('scripts/probe-keyword-search.cjs');
const body=src.slice(src.indexOf('(()=>'),src.indexOf('window.GCEBuiltIn='))+'return {lexical,route,orgDoc,allowed,norm,exactNavigationMap,preferExact,results};})();';
const element=tag=>({tag,children:[],append(e){this.children.push(e)},replaceChildren(){this.children=[]}});
const document={currentScript:{src:base+'gc-built-in-ai.js'},documentElement:{lang:'en'},createElement:element};
const a=new Function('window','document','URL','location','fetch','return '+body)({},document,URL,new URL(base),async()=>({ok:false}));
const reg=json('assets/department-pages.json'),dir=json('website-directory/routes.json');
const ds=[...a.route,...reg.organizations.map(a.orgDoc),...json('assets/local-search-pages.json').docs,...json('assets/search-index.json').docs].filter(a.allowed),exact=a.exactNavigationMap(reg,dir);
const canonical=d=>new URL(d.url,base).href;
function rank(q,newMode){let docs=ds.map(d=>({d,s:a.lexical(d,q)})).filter(r=>r.s>0).sort((x,y)=>y.s-x.s).slice(0,12).map(r=>r.d);if(newMode)docs=a.preferExact(docs,exact.get(a.norm(q)));let seen=new Set;return docs.filter(d=>{const k=canonical(d);if(seen.has(k))return false;seen.add(k);return true}).slice(0,3).map(d=>d.url)}
const {fixture,resolve}=loadNamedDestinationContract(root,reg,dir);
const migrated=[];
const named=fixture.cases.map(([lang,q,want])=>{
 const change=resolve(lang,q,want);
 const expected=change?.to??want;
 const hit=(r,target)=>r.some(x=>new URL(x,base).href===new URL(target,base).href);
 const before=hit(rank(q,false),expected),ranked=rank(q,true),after=hit(ranked,expected);
 if(change){
  const {from,to}=change,matched=exact.get(a.norm(q));
  assert.equal(matched?.url,to,'Exact migrated query must resolve using the real exact-navigation map: '+q);
  assert.equal(ranked[0],to,'Migrated retained profile must be first: '+q);
  assert(!ranked.some(x=>new URL(x,base).pathname.replace(/\/index\.html$/,'/')===new URL(from,base).pathname),'Retired profile still ranked: '+q);
  document.documentElement.lang=lang;
  const host=element('section');
  a.results(host,[matched]);
  document.documentElement.lang='en';
  const links=host.children[0]?.children;
  assert.equal(links?.length,1);
  const shown=new URL(links[0].children[0].href),wanted=new URL(to,base);
  wanted.searchParams.set('lang',lang);
  assert.equal(shown.href,wanted.href,'Rendered exact link must use the selected locale: '+q);
  migrated.push({lang,q,former:from,retained:to,presented:shown.href});
 }
 return {lang,q,want:expected,before,after};
});
assert.equal(migrated.length,4);
for(const {q,paths} of fixture.ambiguous)assert(!exact.has(a.norm(q)),'Ambiguous reviewed query became an exact override: '+q+' ('+paths.join(', ')+')');
for(const q of fixture.negative)assert(!exact.has(a.norm(q)),'Negative control became an exact override: '+q);
const old=new Function(probe.slice(probe.indexOf('const A='),probe.indexOf('const idx='))+'return [Q,Q2];')();
const sets=[...old,json('scripts/keyword-search-illustrative-2026-11-30.json').queries,json('scripts/keyword-search-fresh-2026-11-30.json').queries];
const free=sets.map(qs=>{let before=0,after=0,regressions=0,triggers=0;for(const [lang,q,want] of qs){const hit=r=>r.some(x=>want.some(w=>x.includes(w)));const x=hit(rank(q,false)),y=hit(rank(q,true));before+=+x;after+=+y;regressions+=+(x&&!y);triggers+=+exact.has(a.norm(q));}return {n:qs.length,before,after,regressions,triggers}});
const report={named:{n:named.length,before:named.filter(x=>x.before).length,after:named.filter(x=>x.after).length,misses:named.filter(x=>!x.after)},migrated,free,ambiguous:fixture.ambiguous.length,negative:fixture.negative.length,scope:'Exact reviewed names only; no natural-language improvement claimed.'};
console.log(JSON.stringify(report,null,2));
if(report.named.after!==report.named.n||report.named.after-report.named.before<4||free.some(x=>x.regressions||x.after<x.before))process.exitCode=1;
