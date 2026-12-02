// Build reproducible public-data artifacts independently of optional neural inference.
import fs from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {runInNewContext} from 'node:vm';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pageReader} from './search-page-text.mjs';
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const write=async(p,x)=>fs.writeFile(p,JSON.stringify(x)+'\n');
const clean=x=>String(x??'').replace(/\s+/g,' ').trim();
const embedText=d=>'passage: '+clean([d.en,d.fr,d.text,d.textFr].join(' ')).slice(0,2200);
const registry=await read('assets/department-pages.json'),idx=await read('assets/department-profile-index.json');
const mode=process.argv[2]||'--all';
if(!['--all','--findings-only','--pages-only','--vectors-only'].includes(mode))throw Error('Unknown build mode');
if(mode==='--all'||mode==='--findings-only'){
 const {matchSource,buildFinding}=runInNewContext((await fs.readFile('scripts/equity-findings-core.js','utf8'))+'\n;({matchSource,buildFinding})');
 const manifest={schema:2,period:idx.period,sources:idx.sources,definitions:idx.definitions,organizations:{},registered:registry.organizations.length};
 const matches=registry.organizations.map(o=>({o,name:matchSource(o,idx)})).filter(x=>x.name);
 const shards=new Map();
 await fs.mkdir('assets/department-key-findings',{recursive:true});
 for(const [i,{o,name}] of matches.entries()){
  const path='assets/department-key-findings/part-'+String(Math.floor(i/10)).padStart(2,'0')+'.json';
  const profile=JSON.parse(gunzipSync(Buffer.from((await fs.readFile(idx.organizations[name].path,'utf8')).trim(),'base64')).toString('utf8'));
  const result=buildFinding(o,profile,idx,name);
  manifest.organizations[o.id]={sourceName:name,shard:path};
  if(!shards.has(path))shards.set(path,{schema:2,organizations:{}});
  shards.get(path).organizations[o.id]=result;
 }
 for(const [path,data] of shards)await write(path,data);
 await write('assets/department-key-findings.json',manifest);
 console.log('Built',matches.length,'directory mappings covering',new Set(matches.map(x=>x.name)).size,'source profiles');
 if(mode==='--findings-only')process.exit(0);
}
const index=await read('assets/search-index.json');
const orgDoc=o=>({id:'org-local-'+o.id,url:o.path,en:o.en,fr:o.fr,text:'Departmental profile: representation, staffing, PSES, employee groups, branches and commitments.',textFr:'Profil ministériel : représentation, dotation, SAFF, groupes, directions et engagements.'});
const base=new URL('https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/');
let publicPages;
if(mode==='--all'||mode==='--pages-only'){
const {load}=await import('cheerio');
publicPages=[];
const sitemap=await fs.readFile('sitemap.xml','utf8');
const directory=await read('website-directory/routes.json');
const canonical=p=>p.split(/[?#]/)[0].replace(/index\.html$/,'')||'./';
const directoryByPath=new Map(directory.map(d=>[canonical(d.path),d]));
const locations=new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]));
for(const d of directory)if(!/[?#]/.test(d.path))locations.add(new URL(d.path,base).href);
const root=process.cwd(),readers=new Map();
async function reader(file){if(!readers.has(file)){let html;try{html=await fs.readFile(file,'utf8')}catch{return null}readers.set(file,pageReader(load,html,path.resolve(file),root));}return readers.get(file);}
for(const location of locations){
 let u;try{u=new URL(location)}catch{continue}
 if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname)||/\/(?:racialized-executives|communities\/filipino|youth)(?:\/|$)/i.test(u.pathname))continue;
 const relative=decodeURIComponent(u.pathname.slice(base.pathname.length));
 if(relative.includes('..')||relative.startsWith('/'))continue;
 const file=relative.endsWith('/')||!relative?relative+'index.html':relative;
 if(registry.organizations.some(o=>canonical(o.path)===canonical(relative)))continue;
 if(!file.endsWith('.html'))continue;
 const page=await reader(file);if(!page||page.$('meta[http-equiv="refresh" i]').length)continue;
 const listed=directoryByPath.get(canonical(relative));
 const frenchRoute={'communities/indigenous/':'communities/indigenous/fr.html','career-development/':'career-development/index-fr.html','racism-hazard-prevention/':'racism-hazard-prevention/index-fr.html','recourse/':'recourse/fr/index.html'}[canonical(relative)];
 const french=frenchRoute?await reader(frenchRoute)||page:page;
 const en=listed?.en||page.title('en')||clean(page.$('title').first().text());
 const fr=listed?.fr||french.title('fr')||en;if(!en)continue;
 const body=p=>p.$('main').first()[0]||p.$('body')[0];
 publicPages.push({id:'page-local-'+file,url:relative||'./',en,fr,text:page.excerpt(body(page),'en')||en,textFr:french.excerpt(body(french),'fr')||fr});
}
await write('assets/local-search-pages.json',{schema:1,docs:publicPages});
// Keep every existing question/source record and its ID. Refresh local section
// translations and add the same discoverable pages to the workspace search.
for(const d of index.docs.filter(d=>d.kind==='section')){
 let u;try{u=new URL(d.url,base)}catch{continue}
 if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname)||!u.hash)continue;
 const rel=decodeURIComponent(u.pathname.slice(base.pathname.length)),file=rel.endsWith('/')||!rel?rel+'index.html':rel;
 const page=await reader(file);if(!page)continue;
 const id=decodeURIComponent(u.hash.slice(1)),node=page.$('[id]').toArray().find(n=>n.attribs.id===id||n.attribs.id==='view-'+id);
 if(!node)continue;
 const heading=page.$(node).find('h1,h2,h3,h4').first()[0];if(!heading)continue;
 const en=page.excerpt(heading,'en'),fr=page.excerpt(heading,'fr');
 if(en)d.en=en;if(fr)d.fr=fr;
 const french=page.excerpt(node,'fr');if(french)d.textFr=french.slice(0,1100);
}
index.docs=[...index.docs.filter(d=>!d.id.startsWith('page-local-')),...publicPages.map(d=>({...d,site:'GC Equity',kind:'page'}))];
await write('assets/search-index.json',index);
const workspaceManifest=await read('assets/workspace-manifest.json');
const bytes=await fs.readFile('assets/search-index.json'),entry=workspaceManifest.files.find(f=>f.file==='assets/search-index.json');
if(entry)Object.assign(entry,{bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
await fs.writeFile('assets/workspace-manifest.json',JSON.stringify(workspaceManifest,null,2)+'\n');
console.log('Indexed',publicPages.length,'public pages in English and French; preserved existing source records.');

if(mode==='--pages-only')process.exit(0);
}else{publicPages=(await read('assets/local-search-pages.json')).docs;}
const model='Xenova/multilingual-e5-small';
const dtype='q8',dimensions=384;
const docs=[...registry.organizations.map(orgDoc),...index.docs,...publicPages].filter(d=>{try{const u=new URL(d.url,base);return d.id&&u.origin===base.origin&&u.pathname.startsWith(base.pathname)&&!(/\/(?:racialized-executives|communities\/filipino|youth)(?:\/|$)/i.test(u.pathname))}catch{return false}});
const unique=[...new Map(docs.map(d=>[d.id,d])).values()];
function validVector(v){return Array.isArray(v)&&v.length===dimensions&&v.every(Number.isFinite)&&Math.abs(Math.sqrt(v.reduce((s,x)=>s+x*x,0))-1)<0.02}
let prior=null;try{prior=await read('assets/semantic-vectors.json')}catch{}
const previous=new Map(prior?.model===model&&prior?.dtype===dtype&&prior?.schema===2?prior.rows.filter(r=>validVector(r.vector)).map(r=>[r.id,r]):[]);
const rows=[],pending=[];
for(const d of unique){const text=embedText(d),old=previous.get(d.id);if(old?.url===d.url&&old.text===text)rows.push(old);else pending.push({id:d.id,url:d.url,text})}
if(pending.length){
 const {pipeline,env}=await import('@huggingface/transformers');
 env.allowLocalModels=false;
 if(process.env.TRANSFORMERS_CACHE)env.cacheDir=process.env.TRANSFORMERS_CACHE;
 const pipe=await pipeline('feature-extraction',model,{dtype,device:'cpu'});
 try{
  for(let i=0;i<pending.length;i+=4){
   const batch=pending.slice(i,i+4);
   const out=await pipe(batch.map(x=>x.text),{pooling:'mean',normalize:true,truncation:true,max_length:512});
   const size=out.dims.at(-1);
   if(size!==dimensions||out.data.length!==batch.length*size)throw Error('Unexpected embedding dimensions');
   for(let j=0;j<batch.length;j++){const vector=Array.from(out.data.slice(j*size,(j+1)*size),x=>Math.round(x*100000)/100000);if(!validVector(vector))throw Error('Invalid vector: '+batch[j].id);rows.push({...batch[j],vector})}
   if(i%100===0)console.log('Embedded',Math.min(i+4,pending.length),'of',pending.length,'new records');
  }
 }finally{await pipe.dispose?.()}
}
rows.sort((a,b)=>a.id.localeCompare(b.id));
if(rows.length!==unique.length||rows.some(r=>!validVector(r.vector)))throw Error('Incomplete semantic index');
await write('assets/semantic-vectors.json',{schema:2,model,dtype,dimensions,rows});
console.log('Verified',rows.length,'semantic vectors;',rows.length-pending.length,'reused,',pending.length,'new');
