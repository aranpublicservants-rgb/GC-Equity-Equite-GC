'use strict';
const fs=require('node:fs/promises');
const http=require('node:http');
const {chromium}=require('playwright');
const {assets,verifyTypeahead}=require('./case.cjs');
const prefix='/GC-Equity-Equite-GC/';
const MIME={html:'text/html',css:'text/css',js:'application/javascript',json:'application/json'};
async function main(){
 const fixture=new Set([...assets,'isc/index.html']);
 const files=new Map(await Promise.all([...fixture].map(async p=>[p,await fs.readFile(p)])));
 const srv=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1'),name=u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):'',p=name==='isc/'?'isc/index.html':name,b=files.get(p);
  if(!b||req.method!=='GET')return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':MIME[p.split('.').at(-1)]+';charset=utf-8','Cache-Control':'no-store'});res.end(b);
 });
 await new Promise((yes,no)=>{srv.once('error',no);srv.listen(0,'127.0.0.1',yes)});
 let browser;
 try{
  browser=await chromium.launch({headless:true});const base='http://127.0.0.1:'+srv.address().port+prefix,origin=new URL(base).origin;
  const run=async(lang,width,noJS)=>{
   const touch=width===390;const ctx=await browser.newContext({locale:lang+'-CA',viewport:{width,height:850},hasTouch:touch,isMobile:touch,javaScriptEnabled:!noJS,serviceWorkers:'block'});
   try{
    await ctx.route('**/*',r=>{const u=new URL(r.request().url()),n=u.pathname.slice(prefix.length),p=n==='isc/'?'isc/index.html':n;return u.origin===origin&&u.pathname.startsWith(prefix)&&fixture.has(p)?r.continue():r.abort()});
    if(width===320)await ctx.addInitScript(()=>{const v=()=>document.documentElement.style.setProperty('font-size','200%','important');if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',v,{once:true});else v();});
    const page=await ctx.newPage();page.setDefaultTimeout(20000);
    const result=await verifyTypeahead({page,base,lang,width,native:!noJS,noJS});
    console.log(JSON.stringify({lang,width,touch,...result}));
   }finally{await ctx.close()}
  };
  for(const lang of ['en','fr'])for(const width of [320,390,1280])await run(lang,width,false);
  await run('en',390,true);
 }finally{if(browser)await browser.close();await new Promise(ok=>srv.close(ok))}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
