'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs/promises');
const http=require('node:http');
const {chromium}=require('playwright');
const {serialCases}=require('../p18-serial-local/serial-browser.cjs');
const {checkoutPins,browserPaths,indigenousStaffingCase}=require('./indigenous-staffing-case.cjs');
const prefix='/GC-Equity-Equite-GC/';
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',json:'application/json'};
const git=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');

async function main(){
  const files=new Map();
  for(const key of browserPaths){
    assert.match(key,/^[A-Za-z0-9._/-]+\.(?:html|js|css|json)$/);
    assert.ok(!key.includes('..')&&!key.startsWith('/'));
    const data=await fs.readFile(key);
    if(Object.hasOwn(checkoutPins,key))assert.equal(git(data),checkoutPins[key],key);
    files.set(key,data);
  }
  assert.equal(files.size,10);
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
    const write=receipt=>{const x=JSON.parse(receipt);assert.equal(x.verification,'rendered-link-only');assert.equal(x.downloadClicks,0);count++;console.log(receipt);};
    await serialCases({base:'http://127.0.0.1:'+server.address().port+prefix,chromium,release:'loopback-only',cases:[indigenousStaffingCase],write});
    assert.equal(count,4);
  }finally{await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
