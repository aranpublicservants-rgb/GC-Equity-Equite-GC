'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const {chromium}=require('playwright');
const {assets,verify}=require('./case.cjs');
const prefix='/GC-Equity-Equite-GC/';
const MIME={html:'text/html',css:'text/css',js:'application/javascript',csv:'text/csv'};
async function main(){
 const files=new Map(await Promise.all([...assets].map(async path=>[path,await fs.readFile(path)])));
 const srv=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1'),name=url.pathname.startsWith(prefix)?url.pathname.slice(prefix.length):'';
  const file=files.get(name);
  if(!file||req.method!=='GET')return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':MIME[name.split('.').at(-1)]+';charset=utf-8','Cache-Control':'no-store'});res.end(file);
 });
 await new Promise((yes,no)=>{srv.once('error',no);srv.listen(0,'127.0.0.1',yes)});
 let browser;
 try{
  browser=await chromium.launch({headless:true});const base='http://127.0.0.1:'+srv.address().port+prefix,origin=new URL(base).origin;
  const run=async(lang,width,noJS,publicTransport=false)=>{
   const touch=width===390;const ctx=await browser.newContext({locale:lang+'-CA',viewport:{width,height:850},hasTouch:touch,isMobile:touch,javaScriptEnabled:!noJS,acceptDownloads:true,serviceWorkers:'block'});
   try{
    await ctx.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===origin&&(u.protocol==='blob:'||u.pathname.startsWith(prefix)&&assets.has(u.pathname.slice(prefix.length)))?r.continue():r.abort()});
    if(publicTransport)await ctx.route('**/data/psc/demo_fol.csv?*',async r=>{
      if(new URL(r.request().url()).origin!==origin)return r.abort();
      const response=await r.fetch({maxRedirects:0,maxRetries:0,timeout:15000});
      assert.equal(response.status(),200);
      await r.fulfill({response});
    });
    if(width===320)await ctx.addInitScript(()=>{const v=()=>document.documentElement.style.setProperty('font-size','200%','important');if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',v,{once:true});else v();});
    const page=await ctx.newPage();page.setDefaultTimeout(20000);
    const result=await verify({page,base,lang,width,native:!noJS,noJS});
    console.log(JSON.stringify({lang,width,touch,publicTransport,...result}));
   }finally{await ctx.close()}
  };
  for(const lang of ['en','fr'])for(const width of [320,390,1280])await run(lang,width,false);
  await run('en',390,true);
  await run('en',390,false,true);
 }finally{if(browser)await browser.close();await new Promise(y=>srv.close(y))}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
