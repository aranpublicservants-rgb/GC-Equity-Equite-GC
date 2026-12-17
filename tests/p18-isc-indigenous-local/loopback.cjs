'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const {chromium}=require('playwright');
const {serialCases}=require('../p18-serial-local/serial-browser.cjs');
const {assets,verifyIscIndigenous983}=require('./case.cjs');
const prefix='/GC-Equity-Equite-GC/';
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',json:'application/json'};

async function main(){
  const files=new Map();
  for(const key of assets){
    assert.match(key,/^[A-Za-z0-9._/-]+\.(?:html|js|css|json)$/);
    assert.ok(!key.includes('..')&&!key.startsWith('/'));
    const data=await fs.readFile(key);
    files.set(key,data);
  }
  assert.equal(files.size,13);
  const server=http.createServer((req,res)=>{
    const u=new URL(req.url,'http://127.0.0.1');
    const key=u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):'';
    if(!['GET','HEAD'].includes(req.method)||!files.has(key))return res.writeHead(404).end();
    const data=files.get(key);
    res.writeHead(200,{'Content-Type':mime[key.split('.').at(-1)],'Cache-Control':'no-store','Content-Length':data.length});
    res.end(req.method==='HEAD'?undefined:data);
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  try{
    let count=0;
    const write=receipt=>{const x=JSON.parse(receipt);assert.equal(x.published,28);assert.equal(x.suppressed,4);assert.equal(x.downloads.length,2);count++;console.log(receipt);};
    await serialCases({base:'http://127.0.0.1:'+server.address().port+prefix,chromium,release:'loopback-only',cases:[{name:'B06-ISC-Indigenous-983-loopback',assets,run:verifyIscIndigenous983}],write});
    assert.equal(count,4);
  }finally{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
