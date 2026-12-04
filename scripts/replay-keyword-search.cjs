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
let ext=null;
const preflight=process.argv[2]==='--preflight';
const fixturePath=process.argv[preflight?3:2];
if(preflight&&!fixturePath)throw Error('Usage: node scripts/replay-keyword-search.cjs --preflight /path/to/frozen-questions.json');
if(fixturePath)ext=JSON.parse(fs.readFileSync(fixturePath,'utf8'));
function coverage(rows,lang){return rows.filter(x=>x[0]===lang).length}
function fixtureIssues(f){
 const issues=[];
 if(!f||typeof f!=='object'||!Array.isArray(f.queries)||!Array.isArray(f.negativeControls)||!Array.isArray(f.metadata))return ['Require queries, negativeControls and metadata arrays in the frozen gate format.'];
 const qs=f.queries,cs=f.negativeControls,meta=f.metadata;
 if([...qs,...cs].some(x=>!Array.isArray(x)||x.length!==3||!['en','fr'].includes(x[0])||typeof x[1]!=='string'||!x[1].trim()||!Array.isArray(x[2])||!x[2].length||x[2].some(y=>typeof y!=='string'||!y.trim())))return ['Every question/control requires a valid language, nonempty query and nonempty destination strings.'];
 if(coverage(qs,'en')<50||coverage(qs,'fr')<50||coverage(qs,'en')!==coverage(qs,'fr'))issues.push('Require at least 50 scored questions per language, balanced.');
 if(coverage(cs,'en')<10||coverage(cs,'fr')<10)issues.push('Require at least 10 separate negative controls per language.');
 if(!/^[a-f0-9]{40}$/i.test(f.rulesCommit||'')||!f.frozenAt||f.scoringDefinition!=='top-3 destination hit')issues.push('Record frozen rules commit, date and scoring definition.');
 if(meta.length!==qs.length+cs.length||meta.some(m=>!m||typeof m!=='object'||!m.author||!m.date||!m.source||!m.destinationReviewer||m.author===m.destinationReviewer||!m.topic))issues.push('Require provenance and separate destination reviewer for every question/control.');
 const known=new Set(sets.filter(([n])=>n!=='external').flatMap(([,rows])=>rows.map(x=>norm(x[1]))));const seen=new Set;
 for(const x of [...qs,...cs]){const k=norm(x[1]);if(!k||known.has(k)||seen.has(k))issues.push('Duplicate or previously inspected question: '+x[1]);seen.add(k);}
 const topics=['duty-to-accommodate','recourse','career-development','racism-hazard-prevention','departmental-plans','systemic-change','equity-history','explorer','barrier-comparisons'];
 for(const l of ['en','fr']){
  const counts=new Map;qs.forEach((x,i)=>{if(x[0]===l){const t=meta[i]?.topic;counts.set(t,(counts.get(t)||0)+1)}});
  for(const t of topics)if((counts.get(t)||0)<5)issues.push(l+' needs five scored questions on '+t);
  if(qs.filter((x,i)=>x[0]===l&&meta[i]?.intersectional===true).length<5)issues.push(l+' needs five intersectional questions');
  if([...counts.values()].some(n=>n>coverage(qs,l)*.2))issues.push(l+' has an overrepresented topic');
 }
 return issues;
}
// Validate before any ranking, so an invalid independent fixture is not spent
// merely by checking its structure or topic coverage.
if(fixturePath){
 const issues=fixtureIssues(ext);
 if(preflight||issues.length){
  console.log(JSON.stringify({mode:'fixture-preflight',eligibleForScoring:!issues.length,fixtureIssues:issues,scored:false,releaseApproved:false,note:'No queries were ranked. Human independence and destination review still require confirmation.'},null,2));
  process.exit(issues.length?1:0);
 }
 sets.push(['external',ext.queries]);
}
function evaluate(qs){
 let before=0,after=0,improvements=0,regressions=0;const changes=[],outcomes=[];
 for(const [lang,q,want] of qs){
   if(!['en','fr'].includes(lang)||typeof q!=='string'||!Array.isArray(want)||!want.length)throw Error('Invalid fixture entry');
   const a=rank(q,lang,false),b=rank(q,lang,true),hit=arr=>arr.some(u=>want.some(w=>u.includes(w)));
   const x=hit(a),y=hit(b);before+=+x;after+=+y;if(x!==y){improvements+=+y;regressions+=+!y;changes.push({lang,q,improved:y,baseline:a,candidate:b})}
   outcomes.push({lang,q,want,baselineHit:x,candidateHit:y,baseline:a,candidate:b});
 }
 const languages=Object.fromEntries(['en','fr'].map(l=>{const o=outcomes.filter(x=>x.lang===l);return [l,{n:o.length,before:o.filter(x=>x.baselineHit).length,after:o.filter(x=>x.candidateHit).length,regressions:o.filter(x=>x.baselineHit&&!x.candidateHit).length}]}));
 return {n:qs.length,before,after,improvements,regressions,languages,changes,outcomes};
}
const report={scope:'Production keyword replay; candidate title/IDF experiment; URL scoring tests, not actual user traffic. Optional semantic model not tested.',documents:docs.length,sets:sets.map(([name,qs])=>({name,...evaluate(qs)}))};
const external=report.sets.find(s=>s.name==='external');
if(external){
 const issues=fixtureIssues(ext),controls=(ext.negativeControls||[]).map(([lang,q,forbidden])=>{
  if(!['en','fr'].includes(lang)||typeof q!=='string'||!Array.isArray(forbidden)||!forbidden.length)throw Error('Negative control requires language, question and forbidden destination substrings');
  const baseline=rank(q,lang,false),candidate=rank(q,lang,true);
  return {lang,q,forbidden,baseline,candidate,baselineOvermatch:baseline.some(u=>forbidden.some(w=>u.includes(w))),candidateOvermatch:candidate.some(u=>forbidden.some(w=>u.includes(w)))};
 });
 const numeric=external.after-external.before>=4&&external.regressions===0&&Object.values(external.languages).every(x=>x.after-x.before>=2&&x.regressions===0);
 const other=report.sets.filter(s=>s.name!=='external').every(s=>s.after>=s.before);
 report.externalGate={meetsNumericalThreshold:numeric,otherSetsNoNetRegression:other,fixtureIssues:issues,negativeControls:controls,negativeControlsPass:controls.length>=20&&controls.every(x=>!x.candidateOvermatch),eligibleForHumanReview:!issues.length&&numeric&&other&&controls.length>=20&&controls.every(x=>!x.candidateOvermatch),releaseApproved:false,note:'Independent authorship, frozen commit and destination judgments must be independently confirmed. Browser warning behavior and bilingual usability still require review.'};
}else report.externalGate={meetsNumericalThreshold:false,releaseApproved:false,note:'No independent external fixture supplied.'};
console.log(JSON.stringify(report,null,2));
// December 4 read-only audit trigger; no executable changes.
