'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const {chromium}=require('playwright');
const {fixtures,verifyBranch}=require('./case.cjs');
const {assets:orgAssets,verifyOrganizationFinder}=require('./organizations.cjs');
const prefix='/GC-Equity-Equite-GC/';
const MIME={html:'text/html',css:'text/css',js:'application/javascript',json:'application/json',csv:'text/csv'};
async function main(){
 const fsx=await fixtures();
 const assets=new Set([...fsx.assets,...orgAssets,'isc/index.html']);
 const files=new Map(await Promise.all([...assets].map(async f=>[f,await fs.readFile(f)])));
 const s=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1');
  const name=u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):'';
  const file=files.get(name==='isc/'?'isc/index.html':name);
  if(!file||req.method!=='GET')return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':MIME[name.split('.').at(-1)]+';charset=utf-8','Cache-Control':'no-store'});res.end(file);
 });
 await new Promise((ok,reject)=>{s.on('error',reject);s.listen(0,'127.0.0.1',ok)});
 let b;
 try{
  b=await chromium.launch({headless:true});
  const base='http://127.0.0.1:'+s.address().port+prefix;
  const run=async(test,lang,width,noJS)=>{
   const touch=width===390;
   const c=await b.newContext({locale:lang+'-CA',viewport:{width,height:875},hasTouch:touch,isMobile:touch,javaScriptEnabled:!noJS,acceptDownloads:true,serviceWorkers:'block'});
   try{
    const origin=new URL(base).origin;
    await c.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===origin&&(u.protocol==='blob:'||u.pathname.startsWith(prefix)&&assets.has(u.pathname.slice(prefix.length)==='isc/'?'isc/index.html':u.pathname.slice(prefix.length)))?r.continue():r.abort()});
    if(width===320)await c.addInitScript(()=>{const v=()=>document.documentElement.style.setProperty('font-size','200%','important');if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',v,{once:true});else v();});
    const page=await c.newPage();page.setDefaultTimeout(20000);
    const proof=test==='branch'?await verifyBranch({page,base,lang,width,fsx,native:!noJS,noJS}):await verifyOrganizationFinder({page,base,lang,width,noJS,follow:!noJS});
    console.log(JSON.stringify({test,lang,width,touch,...proof}));
   }finally{await c.close()}
  };
  for(const test of ['branch','organizations']){
   for(const lang of ['en','fr'])for(const width of [320,390,1280])await run(test,lang,width,false);
   await run(test,'en',390,true);
  }
 }finally{if(b)await b.close();await new Promise(ok=>s.close(ok));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
