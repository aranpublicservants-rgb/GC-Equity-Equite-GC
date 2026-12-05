'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium}=require('playwright');
const site=process.env.GCE_MENU_SITE_ROOT||path.join(__dirname,'..');
const fallback=process.env.GCE_MENU_FALLBACK_ROOT;
const shell=process.env.GCE_MENU_SHELL;
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json'};
const s=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(!u.pathname.startsWith('/project/')){res.writeHead(404);res.end();return;}
 const rel=u.pathname.slice('/project/'.length);
 const files=[...(shell&&rel==='gc-shared-shell.js'?[shell]:[]),path.resolve(site,rel),...(fallback?[path.resolve(fallback,rel)]:[])];
 const f=files.find(f=>fs.existsSync(f)&&fs.statSync(f).isFile());
 if(!f){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',(types[path.extname(f)]||'application/octet-stream')+'; charset=utf-8');res.end(fs.readFileSync(f));
});
async function inView(loc,label){
 await loc.waitFor();
 await loc.evaluate(e=>document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
 const b=await loc.boundingBox();
 assert.ok(b&&b.y>=0&&b.y+b.height<=740.5,label+': '+JSON.stringify(b));
 return b;
}
(async()=>{
 await new Promise(r=>s.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+s.address().port,root=origin+'/project/';
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
 try{
  for(const width of [320,390,1280])for(const lang of ['en','fr']){
   const ctx=await b.newContext({viewport:{width,height:740},hasTouch:width<850,isMobile:width<850,reducedMotion:'reduce'});
   await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   const p=await ctx.newPage();
   const jump=p.locator('[data-gce-explorer-section-jump]');
   const menu=p.locator('.gce-section-menu');
   const summary=menu.locator(':scope > details > summary');
   const base=root+'explorer.html?lang='+lang;
   try{
    for(const route of (width<850?['orgextras','snps','pses','depts']:['orgextras'])){
     await p.goto(base+'#'+route,{waitUntil:'domcontentloaded'});
     await summary.waitFor();
     assert.equal(await menu.count(),1);
     if(width>=850){assert.equal(await jump.count(),0);assert.equal(await menu.locator('details').getAttribute('open'),'');continue;}
     const section=p.locator('#view-'+route);
     const heading=section.locator(':scope > h2');
     await p.waitForFunction(route=>{
      const b=document.querySelector('#view-'+route+' > h2')?.getBoundingClientRect();
      return b&&b.y>=0&&b.y<325;
     },route,{timeout:4500});
     const hb=await inView(heading,lang+' '+route+' title');
     const jb=await inView(jump,lang+' '+route+' section jump');
     assert.ok(jb.height>=44&&jb.y>=hb.y&&jb.y-hb.y<=180);
     assert.equal(await jump.innerText(),lang==='fr'?'Aller à une section':'Jump to a section');
     assert.equal(await jump.getAttribute('aria-controls'),await menu.locator('details').getAttribute('id'));
     await jump.focus();await p.keyboard.press('Enter');
     await inView(summary,lang+' '+route+' focused disclosure');
     assert.equal(await summary.evaluate(e=>document.activeElement===e),true);
     assert.equal(await menu.locator('details').getAttribute('open'),'');
     assert.equal(new URL(p.url()).hash,'#'+route);
     if(route==='orgextras'){
      const a=menu.locator('a[href^="#gce-section-"]').first();
      await a.focus();await p.keyboard.press('Enter');
      assert.equal(await menu.locator('details').getAttribute('open'),null);
      assert.equal(new URL(p.url()).hash,'#orgextras');
      assert.equal(await p.evaluate(()=>document.activeElement.id),(await a.getAttribute('href')).slice(1));
      assert.equal(await section.isVisible(),true);
     }
     if(route==='snps'){
      const pses=menu.locator('a[href="#view-pses"]');
      await pses.focus();await p.keyboard.press('Enter');
      await p.waitForURL('**#pses');
      assert.equal(await p.locator('#view-pses > h2').evaluate(e=>document.activeElement===e),true);
      await p.goBack({waitUntil:'domcontentloaded'});await p.waitForURL('**#snps');
      assert.equal(await p.locator('#view-snps').isVisible(),true);
     }
     console.log('PASS',lang,width,route);
    }
    await p.goto(base,{waitUntil:'domcontentloaded'});
    await p.locator('#view-home.active').waitFor();
    assert.equal(await menu.count(),1);assert.equal(await jump.count(),0);
   }finally{await ctx.close();}
  }
  // A slow shared-shell response used to move this direct phone deep link
  // after the original route retries had expired. Keep the real shell and
  // first view; delay only its response, without scrolling from the test.
  const late=await b.newContext({viewport:{width:320,height:740},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  try{
   await late.route('**/*',async r=>{
    const url=new URL(r.request().url());
    if(url.origin!==origin)return r.abort();
    if(url.pathname.endsWith('/gc-shared-shell.js'))await new Promise(resolve=>setTimeout(resolve,5500));
    return r.continue();
   });
   const page=await late.newPage();
   await page.goto(root+'explorer.html?lang=fr#pses',{waitUntil:'load'});
   const jump=page.locator('[data-gce-explorer-section-jump]');
   await page.waitForFunction(()=>{
    const heading=document.querySelector('#view-pses > h2')?.getBoundingClientRect();
    const shortcut=document.querySelector('#view-pses > [data-gce-explorer-section-jump]')?.getBoundingClientRect();
    return heading&&heading.top>=0&&heading.top<325&&shortcut&&shortcut.bottom<=innerHeight;
   },undefined,{timeout:4500});
   await inView(jump,'FR320 delayed shell section jump');
   assert.equal(new URL(page.url()).hash,'#pses');
   // Subsequent reader input cancels both the deferred load correction and
   // the resize correction; they must not snap the reader to the bookmark.
   await page.evaluate(()=>{
    window.dispatchEvent(new WheelEvent('wheel'));
    window.scrollTo({top:0,behavior:'instant'});
    document.body.style.paddingBottom='150px';
   });
   await page.waitForTimeout(850);
   assert.ok(await page.evaluate(()=>scrollY<250),'reader scroll is not interrupted by initial alignment');
   console.log('PASS fr 320 delayed shell and cancellation after reader scroll');
  }finally{await late.close();}
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>s.close());
