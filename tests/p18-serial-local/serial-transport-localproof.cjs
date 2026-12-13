'use strict';
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs/promises');
const {gzipSync}=require('node:zlib');
const {createHash}=require('node:crypto');
const {csvReceipts}=require('./csv-receipts.cjs');
const {chromium}=require('playwright');
const {createScopedTransport}=require('./serial-browser.cjs');
const browserPath=process.env.PW_TEST_CHROMIUM;
const expected=Buffer.from('key,value\r\nA,1\r\n','utf8');
const doc=Buffer.from('<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><a id="csv" href="download.csv" download>French Canadian source CSV</a><a id="limited" href="limited.csv" download>Rate-limit test</a>');
const seen=[];
const server=http.createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;
 seen.push(p);
 if(p==='/proof/'){
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','content-encoding':'gzip'});res.end(gzipSync(doc));return;
 }
 if(p==='/proof/download.csv'){
  res.writeHead(200,{'content-type':'text/csv; charset=utf-8','content-encoding':'gzip'});res.end(gzipSync(expected));return;
 }
 if(p==='/proof/limited.csv'){
  setTimeout(()=>{res.writeHead(429,{'retry-after':'17','content-type':'text/plain'});res.end('Stop and wait');},150);return;
 }
 if(p==='/proof/to-unlisted'){
  res.writeHead(302,{location:'/outside.csv'});res.end();return;
 }
 if(p==='/outside.csv'){
  res.writeHead(200,{'content-type':'text/plain'});res.end('Should not reach this URL');return;
 }
 res.writeHead(404);res.end();
});
const paths=new Set(['','download.csv','limited.csv','to-unlisted']);
async function use(b,base,onLimit,work){
 const ctx=await b.newContext({acceptDownloads:true,serviceWorkers:'block'});
 try{
  const intercepted=[];
  const net=createScopedTransport({base,assets:paths,onLimit});
  await ctx.route('**/*',r=>{intercepted.push(new URL(r.request().url()).pathname);return net.handle(r)});
  const page=await ctx.newPage();page.setDefaultTimeout(3800);
  return await work({page,net,intercepted});
 }finally{await ctx.close()}
}
(async()=>{
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const base='http://127.0.0.1:'+server.address().port+'/proof/';
 let b;
 try{
  b=await chromium.launch({headless:true,...(browserPath?{executablePath:browserPath}:{})});
  console.log('Chromium',b.version());
  await use(b,base,()=>{throw Error('unexpected 429')},async({page,net,intercepted})=>{
   const res=await page.goto(base);assert.equal(res.status(),200);
   assert.deepEqual(await res.body(),doc); 
   const [file]=await Promise.all([page.waitForEvent('download'),page.locator('#csv').press('Enter')]);
   assert.equal(file.suggestedFilename(),'download.csv');
   assert.equal(file.url(),base+'download.csv');
   assert.equal(await file.failure(),null);
   assert.deepEqual(await fs.readFile(await file.path()),expected);
   const routeHits=intercepted.filter(p=>p==='/proof/download.csv').length;
   assert.ok(routeHits<=1);
   assert.equal(seen.filter(p=>p==='/proof/download.csv').length,1);
   net.assertNoLimit();
   console.log(JSON.stringify({proof:'loopback-native-only',compressed:true,bytes:expected.length,serverHits:1,browserRouteHits:routeHits}));
  });
  await use(b,base,()=>{throw Error('unexpected 429')},async({page,net,intercepted})=>{
   await assert.rejects(page.goto(base+'to-unlisted'));
   assert.equal(intercepted.filter(p=>p==='/proof/to-unlisted').length,1);
   assert.equal(seen.filter(p=>p==='/proof/to-unlisted').length,1);
   assert.equal(seen.filter(p=>p==='/outside.csv').length,0);
   assert.throws(net.assertNoLimit,/HTTP redirect refused before browser replay/);
   console.log('PASS: refused 302; zero redirected network requests');
  });
  const sha256=createHash('sha256').update(expected).digest('hex');
  const bytes=expected.length;
  const raw=csvReceipts({base,manifest:{'limited.csv':{bytes,sha256},'download.csv':{bytes,sha256}}});
  const before=seen.filter(p=>p==='/proof/download.csv').length;
  const results=await Promise.allSettled([raw.check(base+'limited.csv'),raw.check(base+'download.csv')]);
  assert.ok(results.every(x=>x.status==='rejected' && /Retry-After: 17/.test(x.reason.message)));
  assert.equal(seen.filter(p=>p==='/proof/limited.csv').length,1);
  assert.equal(seen.filter(p=>p==='/proof/download.csv').length,before);
  console.log('PASS: loopback endpoint retrieved one rate-limited response, Retry-After 17, zero subsequent GETs');
 }finally{if(b)await b.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
