'use strict';
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {assets,verifyAds}=require('./case.cjs');
const prefix='/GC-Equity-Equite-GC/';
const MIME={html:'text/html;charset=utf-8',css:'text/css;charset=utf-8',js:'text/javascript;charset=utf-8',json:'application/json;charset=utf-8'};
async function main(){
 const files=new Map(await Promise.all([...assets].map(async f=>[f,await fs.readFile(f)])));
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1');
  const key=u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):'';
  const data=files.get(key);
  if(!data||!['GET','HEAD'].includes(req.method))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':MIME[key.split('.').at(-1)],'Cache-Control':'no-store'});
  res.end(req.method==='HEAD'?undefined:data);
 });
 await new Promise((r,e)=>{server.once('error',e);server.listen(0,'127.0.0.1',r);});
 const base='http://127.0.0.1:'+server.address().port+prefix,origin=new URL(base).origin;
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  for(const lang of ['en','fr'])for(const width of [320,390,1280]){
   const touch=width===390;
   const ctx=await browser.newContext({viewport:{width,height:850},locale:lang+'-CA',
    isMobile:touch,hasTouch:touch,acceptDownloads:true,serviceWorkers:'block'});
   try{
    await ctx.route('**/*',r=>{
      const u=new URL(r.request().url());
      return u.origin===origin&&(u.protocol==='blob:'||
       (u.pathname.startsWith(prefix)&&assets.has(u.pathname.slice(prefix.length))))?r.continue():r.abort();
    });
    if(width===320)await ctx.addInitScript(()=>{
       const apply=()=>document.documentElement.style.setProperty('font-size','200%','important');
       if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',apply,{once:true});else apply();
    });
    const page=await ctx.newPage();page.setDefaultTimeout(18000);
    const v=await verifyAds({page,base,lang,width,native:true});
    assert.equal(await page.evaluate(()=>innerWidth),width);
    if(width===320)assert.equal(await page.locator('html').evaluate(e=>e.style.fontSize),'200%');
    console.log(JSON.stringify({lang,width,touch,...v}));
   }finally{await ctx.close();}
  }
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
