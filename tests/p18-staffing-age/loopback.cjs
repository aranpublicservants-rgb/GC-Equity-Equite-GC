'use strict';
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {assets,runCase}=require('./case.cjs');
const prefix='/GC-Equity-Equite-GC/';
const MIME={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8'};
async function main(){
 const files=new Map(await Promise.all([...assets].map(async f=>[f,await fs.readFile(f)])));
 const server=http.createServer((req,res)=>{
  const p=new URL(req.url,'http://127.0.0.1').pathname;
  const key=p.startsWith(prefix)?p.slice(prefix.length):'';
  if(!['GET','HEAD'].includes(req.method)||!files.has(key))return res.writeHead(404).end();
  const data=files.get(key);
  res.writeHead(200,{'Content-Type':MIME[key.split('.').at(-1)],'Cache-Control':'no-store'});
  res.end(req.method==='HEAD'?undefined:data);
 });
 let browser;
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const base='http://127.0.0.1:'+server.address().port+prefix;
 const origin=new URL(base).origin;
 try{
  browser=await chromium.launch({headless:true});
  for(const lang of ['en','fr']){
   for(const width of [320,390,1280]){
    const touch=width===390;
    const context=await browser.newContext({viewport:{width,height:840},locale:lang+'-CA',
      isMobile:touch,hasTouch:touch,acceptDownloads:true,serviceWorkers:'block'});
    try{
     await context.route('**/*',r=>{
      const u=new URL(r.request().url());
      return u.origin===origin&&(u.protocol==='blob:'||
        (u.pathname.startsWith(prefix)&&assets.has(u.pathname.slice(prefix.length))))?r.continue():r.abort();
     });
     if(width===320)await context.addInitScript(()=>{
      const apply=()=>document.documentElement.style.setProperty('font-size','200%','important');
      if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',apply,{once:true});else apply();
     });
     const page=await context.newPage();
     page.setDefaultTimeout(15000);
     const result=await runCase({page,base,lang,width,download:true});
     assert.equal(await page.evaluate(()=>innerWidth),width);
     if(width===320)assert.equal(await page.locator('html').evaluate(el=>el.style.fontSize),'200%');
     assert.equal(await page.evaluate(()=>navigator.maxTouchPoints>0),touch);
     console.log(JSON.stringify({lang,width,touch,...result}));
    }finally{await context.close();}
   }
   const context=await browser.newContext({viewport:{width:390,height:840},javaScriptEnabled:false,locale:lang+'-CA',serviceWorkers:'block'});
   try{
    await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    console.log(JSON.stringify({lang,width:390,...await runCase({page:await context.newPage(),base,lang,width:390,noJS:true})}));
   }finally{await context.close();}
  }
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
