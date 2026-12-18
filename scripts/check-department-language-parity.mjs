// Static departmental EN/FR evidence-structure regression gate, W-008 / CAP-002.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {load} from 'cheerio';
const fields=['sections','tables','captions','rows'];
const empty=()=>({sections:0,tables:0,captions:0,rows:0});
export function inspect(html){
 if(!html)return {status:'missing'};
 const $=load(html),result={status:'paired',languages:{}};
 if($('meta[http-equiv="refresh" i]').length)return {status:'redirect'};
 for(const lang of ['en','fr']){
  const root=$('#lang-'+lang);
  if(root.length!==1){result.status='unsupported-wrapper';result.languages[lang]={wrapperCount:root.length};continue;}
  // Language wrappers may be hidden until selected. Exclude scripts/templates, not the wrapper.
  const copy=root.clone();
  copy.find('script,style,template,noscript,nav,footer').remove();
  const count=node=>({sections:node.find('h2[id]').length,tables:node.find('table').length,captions:node.find('table caption').length,rows:node.find('table tr').length});
  const metrics=count(copy),anchors=[],sections={};
  copy.find('h2[id]').each((_,n)=>{
   const h=$(n),id=h.attr('id'),parent=h.closest('section');
   anchors.push(id);
   if(!parent.length||Object.hasOwn(sections,id))return;
   // Only the actual nearest evidence section is paired; no inferred translated anchor strings.
   sections[id]=count(parent);
  });
  result.languages[lang]={wrapperCount:1,metrics,anchors,sections};
 }
 return result;
}
function mismatch(a,b){return Object.fromEntries(fields.map(k=>[k,Math.abs((a?.[k]??0)-(b?.[k]??0))]));}
export function regressions(before,after){
 if(before?.status==='paired'&&after?.status!=='paired')return [{type:'paired-language-wrapper-lost',before:before.status,after:after?.status??'missing'}];
 if(after?.status!=='paired')return [];
 const en=after.languages.en,fr=after.languages.fr,prior=before?.status==='paired'?before.languages:null;
 const issues=[];
 function check(scope,oldDiff,newDiff){for(const k of fields)if(newDiff[k]>oldDiff[k])issues.push({type:'worsened-language-imbalance',scope,metric:k,before:oldDiff[k],after:newDiff[k]});}
 check('page',prior?mismatch(prior.en.metrics,prior.fr.metrics):empty(),mismatch(en.metrics,fr.metrics));
 // Pair only stable IDs from an already equally sized bilingual section outline.
 // If prior structure differs, retain page-level diagnostics rather than guessing a translation.
 if(prior&&prior.en.anchors.length===prior.fr.anchors.length){
  prior.en.anchors.forEach((a,i)=>{
   const b=prior.fr.anchors[i],oldEn=prior.en.sections[a],oldFr=prior.fr.sections[b];
   if(!oldEn||!oldFr)return;
   const nextEn=en.sections[a],nextFr=fr.sections[b];
   if(Boolean(nextEn)!==Boolean(nextFr)){issues.push({type:'one-sided-anchor-loss',en:a,fr:b});return;}
   if(nextEn&&nextFr)check(a+' / '+b,mismatch(oldEn,oldFr),mismatch(nextEn,nextFr));
  });
 }
 return issues;
}
function run(){
 const base=process.env.GCE_PARITY_BASE||'',reportOnly=!base;
 if(base&&!/^[a-f0-9]{40}$/.test(base))throw Error('GCE_PARITY_BASE must be a full commit SHA');
 if(base)execFileSync('git',['rev-parse','--verify',base+'^{commit}'],{stdio:'ignore'});
 const changed=base?new Set(execFileSync('git',['diff','--name-only',base,'HEAD'],{encoding:'utf8'}).split('\n')):new Set();
 const registry=JSON.parse(fs.readFileSync('assets/department-pages.json','utf8'));
 const paths=new Map();
 for(const o of registry.organizations){
  if(typeof o.path!=='string'||!/^[-\w./]+$/.test(o.path)||o.path.startsWith('/')||o.path.split('/').includes('..'))throw Error('Invalid registered path '+o.path);
  const file=o.path.endsWith('/')?o.path+'index.html':o.path;
  if(file.endsWith('.html'))paths.set(file,o.id);
 }
 if(base){
  const old=JSON.parse(execFileSync('git',['show',base+':assets/department-pages.json'],{encoding:'utf8',maxBuffer:16*1024*1024}));
  // Include previously registered pages that changed, including removals.
  for(const o of old.organizations){const file=o.path.endsWith('/')?o.path+'index.html':o.path;if(changed.has(file)&&!paths.has(file))paths.set(file,o.id);}
 }
 const pages=[],failures=[];
 for(const [file,id] of [...paths.entries()].sort((a,b)=>a[0].localeCompare(b[0]))){
  const after=inspect(fs.existsSync(file)?fs.readFileSync(file,'utf8'):null);
  const row={file,id,status:after.status,metrics:after.status==='paired'?{en:after.languages.en.metrics,fr:after.languages.fr.metrics,difference:mismatch(after.languages.en.metrics,after.languages.fr.metrics)}:null};
  if(base&&changed.has(file)){
   let previous=null;try{previous=execFileSync('git',['show',base+':'+file],{encoding:'utf8',maxBuffer:32*1024*1024,stdio:['ignore','pipe','ignore']});}catch(e){if(e.status!==128)throw e;}
   const before=inspect(previous),issues=regressions(before,after);
   if(issues.length)failures.push({file,id,issues});
   row.changed=true;row.regressions=issues;
  }
  pages.push(row);
 }
 const summary={mode:reportOnly?'inventory-only':'changed-page-regression',base:base||null,registered:pages.length,paired:pages.filter(p=>p.status==='paired').length,unsupported:pages.filter(p=>p.status!=='paired').length,changed:pages.filter(p=>p.changed).length,existingImbalance:pages.filter(p=>p.metrics&&Object.values(p.metrics.difference).some(Boolean)).length,regressions:failures.length};
 fs.writeFileSync(process.argv[2]||'department-language-parity.json',JSON.stringify({summary,pages,failures},null,2)+'\n');
 console.log(JSON.stringify(summary));if(failures.length){console.error(JSON.stringify(failures,null,2));process.exitCode=1;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)run();
