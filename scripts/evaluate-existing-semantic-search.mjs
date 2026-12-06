/* Read-only evaluation of the existing optional multilingual E5 search.
   No user data, paid inference API, ranking changes, or generated site assets.
   Node CPU inference is not a browser performance or availability test. */
import fs from 'node:fs/promises';
import {pipeline,env} from '@huggingface/transformers';
const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const read=p=>fs.readFile(p,'utf8'),json=async p=>JSON.parse(await read(p));
const src=await read('gc-built-in-ai.js');
const body=src.slice(src.indexOf('(()=>'),src.indexOf('window.GCEBuiltIn='))+'return {lexical,route,orgDoc,allowed,embedText,exactNavigationMap,preferExact,norm,dot,semantic};})();';
const modelLine="const model=()=>modelPromise??=import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1').then(m=>m.pipeline('feature-extraction','Xenova/multilingual-e5-small',{dtype:'q8',device:'wasm'})).catch(e=>{modelPromise=null;throw e});";
if(!body.includes(modelLine))throw Error('Browser model definition changed; inspect before evaluating');
env.allowLocalModels=false;if(process.env.TRANSFORMERS_CACHE)env.cacheDir=process.env.TRANSFORMERS_CACHE;
const pipe=await pipeline('feature-extraction','Xenova/multilingual-e5-small',{dtype:'q8',device:'cpu'});
try{
 const registry=await json('assets/department-pages.json'),idx=await json('assets/search-index.json'),local=await json('assets/local-search-pages.json'),directory=await json('website-directory/routes.json'),vectors=await json('assets/semantic-vectors.json');
 const patched=body.replace(modelLine,'const model=()=>Promise.resolve(inference);');
 const api=new Function('window','document','URL','location','fetch','inference','return '+patched)({},{currentScript:{src:base+'gc-built-in-ai.js'},documentElement:{lang:'en'}},URL,new URL(base),async u=>({ok:true,json:async()=>{if(!String(u).endsWith('assets/semantic-vectors.json'))throw Error('Unexpected fetch');return vectors;}}),pipe);
 const docs=[...api.route,...registry.organizations.map(api.orgDoc),...local.docs,...idx.docs].filter(api.allowed),by=new Map(docs.map(d=>[d.id,d]));
 const valid=r=>Array.isArray(r.vector)&&r.vector.length===384&&r.vector.every(Number.isFinite)&&Math.abs(Math.sqrt(r.vector.reduce((s,x)=>s+x*x,0))-1)<.02;
 if(vectors.model!=='Xenova/multilingual-e5-small'||vectors.rows.some(r=>!valid(r)))throw Error('Invalid existing vector index');
 const matching=vectors.rows.filter(r=>{const d=by.get(r.id);return d&&r.url===d.url&&r.text===api.embedText(d)});
 const ids=new Set(matching.map(r=>r.id));
 const missing=docs.filter(d=>!d.guide&&!ids.has(d.id)).map(d=>({id:d.id,url:d.url}));
 const exact=api.exactNavigationMap(registry,directory);
 function top3(ds,lang){let seen=new Set(),out=[];for(const d of ds){const u=new URL(d.url,base);if(!api.allowed(d)||seen.has(u.href))continue;seen.add(u.href);if(lang==='fr'){if(u.pathname.endsWith('/recourse/'))u.pathname+='fr/';else if(u.pathname.endsWith('/racism-hazard-prevention/')||u.pathname.endsWith('/career-development/'))u.pathname+='index-fr.html'}u.searchParams.set('lang',lang);out.push(u.href);if(out.length===3)break}return out}
 const fixture=await json(process.argv[2]||'scripts/keyword-search-fresh-2026-11-30.json');
 const outcomes=[];
 for(const [lang,q,want] of fixture.queries){
  if(!['en','fr'].includes(lang)||typeof q!=='string'||!Array.isArray(want)||!want.length)throw Error('Invalid question fixture');
  const ranked=docs.map(d=>({d,s:api.lexical(d,q)})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s).slice(0,12).map(x=>x.d);
  const ordinary=top3(api.preferExact(ranked,exact.get(api.norm(q))),lang),meaning=top3([...(await api.semantic(q,docs)),...ranked],lang),hit=xs=>xs.some(u=>want.some(w=>u.includes(w)));
  outcomes.push({lang,q,want,ordinary,meaning,ordinaryHit:hit(ordinary),meaningHit:hit(meaning)});
 }
 function summary(rs){return {n:rs.length,ordinary:rs.filter(r=>r.ordinaryHit).length,meaning:rs.filter(r=>r.meaningHit).length,regressions:rs.filter(r=>r.ordinaryHit&&!r.meaningHit).length,improvements:rs.filter(r=>!r.ordinaryHit&&r.meaningHit).length}}
 const result={scope:'Existing production ranking and stored vectors; Node CPU rather than browser WASM. Previously inspected synthetic questions, not an independent release gate.',model:vectors.model,documents:docs.length,storedVectors:vectors.rows.length,matchingVectors:matching.length,unmatchedCurrentDocuments:missing,staleStoredVectors:vectors.rows.filter(r=>!ids.has(r.id)).map(r=>({id:r.id,url:r.url})),summary:summary(outcomes),english:summary(outcomes.filter(r=>r.lang==='en')),french:summary(outcomes.filter(r=>r.lang==='fr')),outcomes};
 await fs.writeFile(process.env.GCE_SEMANTIC_REPORT||'/tmp/semantic-search-evaluation.json',JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({documents:result.documents,storedVectors:result.storedVectors,matchingVectors:result.matchingVectors,unmatchedCurrentDocuments:missing.length,summary:result.summary,english:result.english,french:result.french}));
}finally{await pipe.dispose?.()}
// December 4 read-only audit trigger; no executable changes.
