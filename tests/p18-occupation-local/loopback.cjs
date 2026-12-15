'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const {chromium}=require('playwright');
const {verifyGC0056,verifyGC0056NoJS}=require('./case.cjs');
const {verifyGc0056Live,assets}=require('./live-case.cjs');
const prefix='/GC-Equity-Equite-GC/';
const route='barrier-comparisons/';
const raw='data/gc-0056-national-q64-by-occupation-2022-23.csv';
const list=[route+'index.html',route+'barrier-aran-reader.js',route+'barrier-aran-reader.css',
  route+'gc-0056-q64-occupations.js',raw,'assets/aran-design.css','gc-shared-shell.css','gc-shared-shell.js'];
assert.deepEqual([...assets].sort(),list.map(p=>p===route+'index.html'?route:p).sort());
const MIME={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',csv:'text/csv; charset=utf-8'};
async function main(){
  const files=new Map(await Promise.all(list.map(async p=>[p,await fs.readFile(p)])));
  const s=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1');
    const tail=url.pathname.startsWith(prefix)?url.pathname.slice(prefix.length):'';
    const key=tail===route?route+'index.html':tail;
    if(!['GET','HEAD'].includes(req.method)||!files.has(key))return res.writeHead(404).end();
    const data=files.get(key);
    res.writeHead(200,{'Content-Type':MIME[key.split('.').at(-1)],'Cache-Control':'no-store','Content-Length':data.length});
    res.end(req.method==='HEAD'?undefined:data);
  });
  let browser;
  await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve);});
  const base='http://127.0.0.1:'+s.address().port+prefix;
  const origin=new URL(base).origin;
  async function usePage({lang,width,noJs},run){
    const touch=width!==1280;
    const ctx=await browser.newContext({viewport:{width,height:900},isMobile:touch,hasTouch:touch,locale:lang+'-CA',
      javaScriptEnabled:!noJs,acceptDownloads:true,serviceWorkers:'block'});
    try{
      await ctx.route('**/*',r=>{
        const u=new URL(r.request().url());
        return u.origin===origin&&(u.protocol==='blob:'||['GET','HEAD'].includes(r.request().method()))?r.continue():r.abort();
      });
      if(width===320&&!noJs)await ctx.addInitScript(()=>{
        const apply=()=>document.documentElement.style.setProperty('font-size','200%','important');
        if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',apply,{once:true});else apply();
      });
      const page=await ctx.newPage();
      page.setDefaultTimeout(15000);
      const result=await run({page,base,width,lang,touch,rawBytes:files.get(raw),assertNoRateLimit:()=>{}});
      if(width===320&&!noJs)assert.equal(await page.locator('html').evaluate(el=>el.style.fontSize),'200%');
      console.log(JSON.stringify({result,cssTextScale:width===320&&!noJs?200:100}));
    }finally{await ctx.close();}
  }
  try{
    browser=await chromium.launch({headless:true});
    for(const lang of ['en','fr']){
      for(const width of [320,390,1280])await usePage({lang,width,noJs:false},verifyGC0056);
      await usePage({lang,width:390,noJs:true},verifyGC0056NoJS);
      for(const width of [390,1280])await usePage({lang,width,noJs:false},verifyGc0056Live);
    }
  }finally{try{if(browser)await browser.close()}finally{await new Promise((resolve,reject)=>s.close(e=>e?reject(e):resolve()));}}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
