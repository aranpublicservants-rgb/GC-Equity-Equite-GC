'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {dtaSplit,browserPaths,directCsvManifest}=require('./dta-split.cjs');

const PREFIX='/GC-Equity-Equite-GC/';
const ROUTE='duty-to-accommodate/';
const OLD=ROUTE+'dta-pses2024-group-summary.csv';
const OLD_SHA='adae48631743bef04e034ec244baff719c38a9adbaf925d543fa3d76154cbb8f';
const PIN=Object.freeze({
  [ROUTE+'index.html']:'8b5e3083d9ca7439b353e9ade22346ef0f689e0b',
  [ROUTE+'site.css']:'4b812c35f6b2a4c64e6ed8e698a308fc2457518b',
  [ROUTE+'site.js']:'c124dd6ad04e252c65c8fe02905b2882daf7ba27',
  [ROUTE+'aran-reader.css']:'a36fa0e373ad75b48f8a52a724d44bff4c012510',
  [ROUTE+'aran-reader.js']:'d2fd1b39183c37389c9d9b53dfde9d6098b7bd39',
  [ROUTE+'dta-pses2024-racial-groups.js']:'6a03be45a16f7b6f5b8cea6cd06b1a2ec1a3a9bf',
  [ROUTE+'dta-pses2024-racial-groups-en.csv']:'8fcbf3afd613200bb5d8eec758b167e21a1c5e6f',
  [ROUTE+'dta-pses2024-racial-groups-fr.csv']:'86d6a683004fd6ac33ba78a1b6b990b00423b724',
  [OLD]:'aa9b1b0587679245f04f389036f71d055cc19f9d',
  'assets/aran-design.css':'c4d0563e790b222d4bb20c9e2de6887cca54335f',
  'assets/workplace-support-nav.js':'d331186162bf8cdfc00432bfd6cfb003da997a72',
  'gc-shared-shell.css':'a988a3e14b8ea7dadf6cef8bb0156d84aefa5503',
  'gc-shared-shell.js':'d27416f2ba168eced5c33022af1edb4d3f948aa3',
});
const TEST_PINS=Object.freeze({
  'dta-split.cjs':'e07c62e5382b50a8ceb59b82784a246046d21b9a',
  'expected.json':'05bbce3e31ab2fbe6e18c688d61dd0df5cfa199d',
});
const MIME=Object.freeze({'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8',
  '.js':'application/javascript; charset=utf-8','.csv':'text/csv; charset=utf-8'});
const ALLOWED=new Set([...browserPaths,...Object.keys(directCsvManifest),OLD]);
const SHA=(bytes)=>createHash('sha256').update(bytes).digest('hex');
const gitBlob=(bytes)=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
const fileFor=(requestPath)=>requestPath===ROUTE?ROUTE+'index.html':requestPath;

assert.deepEqual([...ALLOWED].map(fileFor).sort(),Object.keys(PIN).sort());
assert.equal(ALLOWED.size,13);
assert.ok([...ALLOWED].every(p=>!p.startsWith('recourse/')));

function relativeRequest(input,origin) {
  const u=new URL(input,origin);
  if(u.origin!==origin||!u.pathname.startsWith(PREFIX))return null;
  const fragment=u.pathname.slice(PREFIX.length);
  return ALLOWED.has(fragment)?fragment:null;
}

async function signedFixtures(checkout,read=fs.readFile) {
  const result=new Map();
  for(const [p,blob] of Object.entries(PIN)){
    const bytes=await read(path.join(checkout,p));
    assert.equal(gitBlob(bytes),blob,'Unexpected fixture blob: '+p);
    result.set(p,bytes);
  }
  for(const [p,rule] of Object.entries(directCsvManifest)){
    const bytes=result.get(p);
    assert.equal(bytes.length,rule.bytes,p);
    assert.equal(SHA(bytes),rule.sha256,p);
  }
  assert.equal(result.get(OLD).length,749);
  assert.equal(SHA(result.get(OLD)),OLD_SHA);
  return result;
}

function openFixtureServer(files){
  const counts=new Map();
  let origin;
  const server=http.createServer((req,res)=>{
    const p=origin&&relativeRequest(req.url,origin);
    if(!p||!['GET','HEAD'].includes(req.method))return res.writeHead(404).end();
    const key=fileFor(p);
    const bytes=files.get(key);
    if(!bytes)return res.writeHead(404).end();
    counts.set(p,(counts.get(p)||0)+(req.method==='GET'?1:0));
    res.writeHead(200,{'Content-Type':MIME[path.extname(key)],'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff','Content-Length':bytes.length});
    res.end(req.method==='HEAD'?undefined:bytes);
  });
  return {
    counts,
    async start(){
      await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
      origin='http://127.0.0.1:'+server.address().port;
      return origin+PREFIX;
    },
    async stop(){if(server.listening)await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));},
  };
}

async function runLoopback({checkout=path.resolve(__dirname,'..','..'),chromium,write=console.log}={}) {
  for(const [p,git] of Object.entries(TEST_PINS))
    assert.equal(gitBlob(await fs.readFile(path.join(__dirname,p))),git,p);
  const files=await signedFixtures(checkout);
  const fixture=openFixtureServer(files);
  const base=await fixture.start();
  const origin=new URL(base).origin;
  const sourcePaths=Object.keys(directCsvManifest);
  const runs=[];
  let browser;
  try {
    browser=await (chromium??require('playwright').chromium).launch({headless:true});
    for(const lang of ['en','fr'])for(const width of [390,1280]){
      const touch=width===390;
      const context=await browser.newContext({viewport:{width,height:840},locale:lang+'-CA',
        isMobile:touch,hasTouch:touch,acceptDownloads:true,serviceWorkers:'block'});
      try {
        await context.route('**/*',r=>{
          const u=new URL(r.request().url());
          if(u.protocol==='blob:'&&u.origin===origin)return r.continue();
          return relativeRequest(u.href,origin)&&['GET','HEAD'].includes(r.request().method())
            ?r.continue():r.abort();
        });
        const page=await context.newPage();
        page.setDefaultTimeout(12000);
        const counts=()=>[ROUTE,...sourcePaths,OLD].map(p=>fixture.counts.get(p)||0);
        const before=counts();
        const out=await dtaSplit({base,page,lang,width});
        assert.equal(out.mode,'localhost');
        assert.equal(out.nativeDownloadScope,'localhost-only');
        assert.deepEqual(counts().map((n,i)=>n-before[i]),[1,1,1,1],
          'One page plus the three signed native loopback CSV requests per run');
        assert.deepEqual(out.checked,['Q84','Q85','Q86','Q87','Q88']);
        assert.equal(Object.keys(out.localExports).length,9);
        assert.equal(out.rendererSha256,'c336320299e20872112e1951390ce34f3abdd2fccc1a1de53a87b1b4d6076479');
        assert.equal(out.layout.touch,touch);
        const receipt={lang,width,touch,rowsPerQuestion:out.rowsPerQuestion,
          questions:out.checked,localNativeExports:Object.keys(out.localExports).length,
          staticCsvRequests:3,mode:'loopback-only',htmlSha256:out.htmlSha256,rendererSha256:out.rendererSha256};
        runs.push(receipt);
        write(JSON.stringify(receipt));
      } finally {await context.close();}
    }
    assert.equal(runs.length,4);
    return runs;
  } finally {
    try{if(browser)await browser.close();}finally{await fixture.stop();}
  }
}

module.exports={runLoopback,signedFixtures,openFixtureServer,relativeRequest,PIN};
if(require.main===module)runLoopback().catch(err=>{console.error(err);process.exitCode=1;});
