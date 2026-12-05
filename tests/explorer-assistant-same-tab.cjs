'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(process.env.GCE_ASSISTANT_TEST_SITE||path.join(__dirname,'..'));
const candidate=process.env.GCE_ASSISTANT_TEST_EXPLORER||path.join(root,'explorer.html');
const fall=process.env.GCE_ASSISTANT_TEST_FALLBACK&&path.resolve(process.env.GCE_ASSISTANT_TEST_FALLBACK);
const shell=process.env.GCE_ASSISTANT_TEST_SHELL;
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json'};
const headers={'content-type':'text/html; charset=utf-8'};
const app=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname.startsWith('/project/')){
  const rel=u.pathname.slice('/project/'.length)||'index.html';
  if(!rel.split('/').includes('..')){
   const sources=[...(rel==='explorer.html'?[candidate]:[]),...(rel==='gc-shared-shell.js'&&shell?[shell]:[]),path.join(root,rel),...(fall?[path.join(fall,rel)]:[])];
   for(const p of sources){
    if(fs.existsSync(p)&&fs.statSync(p).isFile()){res.writeHead(200,{'content-type':(types[path.extname(p)]||'application/octet-stream')+'; charset=utf-8'});return res.end(fs.readFileSync(p));}
   }
  }
 }
 res.writeHead(404);return res.end();
});
const publisher=http.createServer((req,res)=>{res.writeHead(200,headers);res.end('<!doctype html><title>Official source fixture</title><h1>Independent origin</h1>');});
const listen=s=>new Promise(r=>s.listen(0,'127.0.0.1',r));
(async()=>{
 await Promise.all([listen(app),listen(publisher)]);
 const origin='http://127.0.0.1:'+app.address().port;
 const external='http://127.0.0.1:'+publisher.address().port+'/publisher';
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
 try{
  for(const lang of ['en','fr'])for(const width of [320,390,1280]){
   const c=await b.newContext({viewport:{width,height:740},isMobile:width<850,hasTouch:width<850,reducedMotion:'reduce'});
   try{
    await c.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===origin||u.origin===new URL(external).origin?r.continue():r.abort();});
    const p=await c.newPage(), explorer=origin+'/project/explorer.html?lang='+lang+'#orgextras';
    await p.goto(explorer,{waitUntil:'domcontentloaded'});
    const guide=p.locator('.gce-global-shell a[data-gce-site-guide]');
    await guide.waitFor();
    assert.match(await guide.innerText(),lang==='fr'?/Assistant du site/:/Site Assistant/);
    const destination=new URL(await guide.getAttribute('href'));
    assert.equal(destination.origin,origin);
    assert.equal(destination.pathname,'/project/index.html');
    assert.equal(destination.hash,'#gce-supporting-tools');
    assert.equal(destination.searchParams.get('lang'),lang);
    const transition=await Promise.race([
      c.waitForEvent('page',{timeout:15000}).then(p=>({type:'popup',p})).catch(()=>null),
      (async()=>{await guide.focus();await guide.press('Enter');await p.waitForURL(destination.href,{timeout:15000});return {type:'same-tab'};})().catch(()=>null),
    ]);
    assert.equal(transition?.type,'same-tab','Site Assistant destination must replace this tab, not open a popup');
    assert.equal(c.pages().length,1);
    assert.equal(new URL(p.url()).hash,'#gce-supporting-tools');
    await p.locator('#gce-supporting-tools').waitFor({state:'attached'});
    await p.goBack({waitUntil:'domcontentloaded'});
    assert.equal(p.url(),explorer);
    await guide.waitFor();
    await p.evaluate(url=>{
     const a=document.createElement('a');a.id='fixture-publisher-link';a.href=url;a.textContent='Local independent publisher';document.body.prepend(a);
    },external);
    const original=p.url();
    const [popup]=await Promise.all([c.waitForEvent('page'),p.locator('#fixture-publisher-link').click()]);
    await popup.waitForURL(external,{waitUntil:'domcontentloaded'});
    assert.equal(popup.url(),external);
    assert.equal(await popup.evaluate(()=>window.opener===null),true);
    assert.equal(p.url(),original);
    await popup.close();
    console.log('PASS keyboard Site Assistant same tab/Back; external popup and null opener',lang,width);
   }finally{await c.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{app.close();publisher.close();});
