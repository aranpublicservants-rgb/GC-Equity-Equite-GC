'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const {chromium}=require('playwright');
const {assets,verifyNext}=require('./case.cjs');
const prefix='/GC-Equity-Equite-GC/';
const MIME={html:'text/html;charset=utf-8',css:'text/css;charset=utf-8',js:'text/javascript;charset=utf-8',json:'application/json;charset=utf-8',csv:'text/csv;charset=utf-8'};
async function run(){
 const files=new Map(await Promise.all([...assets].map(async f=>[f,await fs.readFile(f)])));
 const s=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1');
  const name=u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):'';
  const data=files.get(name);
  if(!data||!['HEAD','GET'].includes(req.method))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':MIME[name.split('.').at(-1)],'Cache-Control':'no-store'});
  res.end(req.method==='HEAD'?undefined:data);
 });
 await new Promise((y,n)=>{s.once('error',n);s.listen(0,'127.0.0.1',y);});
 const base='http://127.0.0.1:'+s.address().port+prefix,origin=new URL(base).origin;
 let b;
 try{
  b=await chromium.launch({headless:true});
  const test=async (lang,width,noJS)=>{
    const touch=width===390;
    const c=await b.newContext({locale:lang+'-CA',viewport:{width,height:850},isMobile:touch,hasTouch:touch,
     acceptDownloads:true,javaScriptEnabled:!noJS,serviceWorkers:'block'});
    try{
     await c.route('**/*',r=>{
      const u=new URL(r.request().url());
      const an=r.request().url().startsWith('data:text/csv;charset=utf-8;base64,');
      return an||u.origin===origin&&(u.protocol==='blob:'||u.pathname.startsWith(prefix)&&assets.has(u.pathname.slice(prefix.length)))?r.continue():r.abort();
     });
     if(width===320&&!noJS)await c.addInitScript(()=>{
      const v=()=>document.documentElement.style.setProperty('font-size','200%','important');
      if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',v,{once:true});else v();
     });
     const page=await c.newPage();page.setDefaultTimeout(20000);
     const v=await verifyNext({page,base,lang,width,native:!noJS,noJS});
     assert.equal(await page.evaluate(()=>innerWidth),width);
     if(width===320&&!noJS)assert.equal(await page.locator('html').evaluate(el=>el.style.fontSize),'200%');
     console.log(JSON.stringify({lang,width,touch,...v}));
    }finally{await c.close();}
  };
  for(const lang of ['en','fr']){
   for(const width of [320,390,1280])await test(lang,width,false);
   await test(lang,390,true);
  }
 }finally{if(b)await b.close();await new Promise(y=>s.close(y));}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
