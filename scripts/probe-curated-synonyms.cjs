/* Offline experiment only. No production ranking changes. Run: node scripts/probe-curated-synonyms.cjs */
const fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'..');
const src=fs.readFileSync(path.join(root,'gc-built-in-ai.js'),'utf8');
const probe=fs.readFileSync(path.join(__dirname,'probe-keyword-search.cjs'),'utf8');
const body=src.slice(src.indexOf('(()=>'),src.indexOf('window.GCEBuiltIn='))+'return {lexical,route,norm,tokens};})();';
const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const mk=lang=>new Function('window','document','URL','location','fetch','return '+body)({},{currentScript:{src:base+'gc-built-in-ai.js'},documentElement:{lang}},URL,new URL(base),async()=>({ok:false}));
const groups=JSON.parse(fs.readFileSync(path.join(__dirname,'curated-synonyms-proposal.json'),'utf8')).groups;
const baseModel=mk('en'),norm=baseModel.norm;
const prep=groups.map(g=>({triggers:[...g.triggers_en,...g.triggers_fr].map(norm),terms:[...new Set([...g.expand_en,...g.expand_fr].map(norm).filter(x=>x.length>2&&x!=='wfa'))]}));
const has=(hay,needle)=>(' '+hay+' ').includes(' '+needle+' ');
const tokens=baseModel.tokens;
function matchPhrase(q,p){if(has(q,p))return true;const a=[...new Set(tokens(p))], b=new Set(tokens(q));if(a.length<2)return false;return a.every(w=>b.has(w));}
function expansion(q,mode){const nq=norm(q),terms=new Set();for(const g of prep)if(g.triggers.some(p=>mode==='exact'?has(nq,p):matchPhrase(nq,p)))for(const term of g.terms)if(!has(nq,term))terms.add(term);return [...terms]}
function boost(d,terms){const a=norm(d.en+' '+d.fr),b=norm(d.text+' '+d.textFr);return Math.min(12,.7*terms.reduce((s,k)=>s+(has(a,k)?6:has(b,k)?(d.guide?5:1):0),0))}
const oldSets=new Function(probe.slice(probe.indexOf("const A="),probe.indexOf("const idx="))+"return [Q,Q2];")();
const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,'keyword-search-illustrative-2026-11-30.json'),'utf8'));
const sets=[...oldSets,fixture.queries];
const ds=[...baseModel.route,...JSON.parse(fs.readFileSync(path.join(root,'assets/local-search-pages.json'),'utf8')).docs,...JSON.parse(fs.readFileSync(path.join(root,'assets/search-index.json'),'utf8')).docs];
const models={en:mk('en'),fr:mk('fr')};
function evaluate(qs,mode){let before=0,after=0,matched=0,changed=[];for(const [lang,q,want] of qs){const terms=expansion(q,mode);if(terms.length)matched++;const r=ds.map(d=>({u:d.url||'',s:models[lang].lexical(d,q),b:boost(d,terms)}));const hit=rs=>rs.slice(0,3).some(x=>want.some(w=>x.u.includes(w)));const a=hit(r.filter(x=>x.s>0).sort((a,b)=>b.s-a.s));const b=hit(r.filter(x=>x.s+x.b>0).sort((a,b)=>(b.s+b.b)-(a.s+a.b)));before+=a?1:0;after+=b?1:0;if(a!==b)changed.push({q,improved:b});}return {n:qs.length,before,after,matched,changed}}
const results={exact:sets.map(q=>evaluate(q,'exact')),token:sets.map(q=>evaluate(q,'token'))};
console.log(JSON.stringify(results,null,2));
console.log('Release requires at least four more hits on a pre-change set without regression elsewhere; the incomplete French input and absence of real search logs must also be reviewed.');
