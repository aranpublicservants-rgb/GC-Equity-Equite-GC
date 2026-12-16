'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const here=path.resolve(__dirname,'..');
const workspace=path.resolve(here,'../..');
const inRepo=fs.existsSync(path.join(here,'barrier-comparisons/index.html'));
const site=process.env.GCE_Q72_SITE_ROOT||(inRepo?here:path.join(workspace,'gce-black-department-paths'));
const candidate=process.env.GCE_Q72_EXPLORER_HTML||path.join(here,'explorer.html');
const additions=process.env.GCE_Q72_ADDITIONS_JS||(inRepo?path.join(here,'gc-equity-additions.js'):path.join(workspace,'gce-queue/explorer-route-worker/candidate/gc-equity-additions.js'));
const asset=process.env.GCE_Q72_ASSET_JS||(inRepo?path.join(here,'assets/q72-organization-comparison.js'):path.join(workspace,'gce-queue/q72-component-worker/assets/q72-organization-comparison.js'));
const csvPath='barrier-comparisons/pses-2024-organization-source-cells.csv';
const raw=fs.readFileSync(path.join(site,csvPath));
const overrides={'explorer.html':candidate,'gc-equity-additions.js':additions,'assets/q72-organization-comparison.js':asset};
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 const local=decodeURIComponent(url.pathname).replace(/^\/project\//,'');
 const file=overrides[local]||path.resolve(site,local.endsWith('/')?local+'index.html':local);
 if(!url.pathname.startsWith('/project/')||(!overrides[local]&&!file.startsWith(path.resolve(site)+path.sep))){res.writeHead(404);res.end();return;}
 try{const body=fs.readFileSync(file);res.setHeader('Content-Type',(types[path.extname(file)]||'application/octet-stream')+'; charset=utf-8');res.end(body);}
 catch{res.writeHead(404);res.end();}
});
const settled = p => p.evaluate(async () => {
 await document.fonts.ready;
 await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
});
function inside(box, width, label, minHeight=1){
 assert.ok(box && box.x>=0 && box.y>=0 && box.x+box.width<=width+0.5 &&
   box.y+box.height<=740 && box.height>=minHeight, label+': '+JSON.stringify(box));
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port, root=origin+'/project/';
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
 try{
  const cases=[[320,'en',false],[320,'fr',false],[390,'en',false],[390,'fr',false],[390,'fr',true]];
  for(const [width,lang,slowShell] of cases){
   const ctx=await b.newContext({viewport:{width,height:740},reducedMotion:'reduce'});
   await ctx.route('**/*', r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   // Reproduce late real shell layout, after the former five-second observer ended.
   if(slowShell)await ctx.route('**/gc-shared-shell.js?*',async r=>{
    if(new URL(r.request().url()).origin!==origin)return r.abort();
    await new Promise(done=>setTimeout(done,5500));
    return r.continue();
   });
   try{
    const p=await ctx.newPage();
    const base=root+'explorer.html?lang='+lang;
    const region=p.locator('#view-orgextras');
    const heading=p.locator('#q72-organizations [data-gce-q72-content] h3');
    const search=p.locator('#q72-organizations [data-q72-control=search]');
    const jump=region.locator('#eqQ72SearchJump');
    for(const via of slowShell?['direct']:['direct','home']){
     await p.goto(base+(via==='direct'?'#orgextras':''),{waitUntil:'domcontentloaded'});
     if(via==='home')await p.locator('#view-home a[href="#orgextras"]').click();
     await heading.waitFor();
     await settled(p);
     assert.equal(new URL(p.url()).hash,'#orgextras');
     assert.equal(await jump.count(),1);
     inside(await region.locator('h2').first().boundingBox(),width,lang+' '+via+' section heading');
     inside(await jump.boundingBox(),width,lang+' '+via+' search shortcut',44);
     const h=await heading.boundingBox();
     inside(h,width,lang+' '+via+' Q72 heading');
     await jump.focus();
     await p.keyboard.press('Enter');
     assert.equal(await search.evaluate(e=>document.activeElement===e),true);
     inside(await search.boundingBox(),width,lang+' '+via+' keyboard-focused search',44);
     await p.keyboard.press('Tab');
     assert.equal(await p.evaluate(()=>document.activeElement.dataset.q72Control),'sort');
     assert.equal(new URL(p.url()).hash,'#orgextras');
     console.log('PASS',lang,width,via,slowShell?'with delayed shell':'','Q72 heading',h.y.toFixed(2),(h.y+h.height).toFixed(2),'keyboard shortcut and Tab to sort');
    }
   }finally{await ctx.close();}
  }
  const ctx=await b.newContext({javaScriptEnabled:false,viewport:{width:320,height:740},reducedMotion:'reduce'});
  try{
   await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   const p=await ctx.newPage(); await p.goto(root+'explorer.html',{waitUntil:'domcontentloaded'});
   await p.locator('#eqQ72SearchJump').focus();
   await p.keyboard.press('Enter');
   // Native fragment navigation can finish after the Enter key event.
   await p.waitForURL(u=>u.hash==='#orgextras',{timeout:2500});
   assert.equal(new URL(p.url()).hash,'#orgextras');
   const fallback=p.locator('[data-gce-q72-fallback]');
   inside(await fallback.locator('h3').boundingBox(),320,'bilingual fallback heading');
   await p.keyboard.press('Tab');
   assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('href')),csvPath);
   assert.deepEqual(await (await ctx.request.get(root+csvPath)).body(),raw);
   console.log('PASS no JavaScript: native jump, keyboard-reachable and byte-exact source CSV');
  }finally{await ctx.close();}
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
