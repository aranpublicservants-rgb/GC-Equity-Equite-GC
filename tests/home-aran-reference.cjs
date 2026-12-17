// Compare actual pinned ARAN source with the candidate, not a mock or previous GC Equity page.
// Evidence for visual review only: screenshots and measured properties are not approval.
const { chromium } = require('playwright');
const openDisplay=async p=>{const a=p.locator('#gce-global-shell details.gce-aran-access');if(await a.count()&&!await a.evaluate(e=>e.open))await a.locator(':scope > summary').click();await p.locator('#gce-display-theme').waitFor({state:'visible'});},closeDisplay=async p=>{const a=p.locator('#gce-global-shell details.gce-aran-access');if(await a.count()&&await a.evaluate(e=>e.open)){await p.keyboard.press('Escape');if(await a.evaluate(e=>e.open))await a.locator(':scope > summary').click();}};
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const assert = require('node:assert/strict');
const [candidate, reference, out] = process.argv.slice(2).map(x => path.resolve(x));
const refSHA = 'ff32cecfcdc9e15aa537452a4ae6c79a4263f04d';
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.csv':'text/csv'};
function serve(root,prefix) {
  const server = http.createServer((req,res) => {
    try {
      const url = new URL(req.url,'http://localhost');
      if (!url.pathname.startsWith(prefix)) {res.writeHead(404);return res.end();}
      let file = path.resolve(root,decodeURIComponent(url.pathname.slice(prefix.length)));
      if (file!==root && !file.startsWith(root+path.sep)) {res.writeHead(403);return res.end();}
      if (fs.statSync(file).isDirectory()) file=path.join(file,'index.html');
      res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});
      fs.createReadStream(file).pipe(res);
    } catch {res.writeHead(404);res.end();}
  });
  return new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve({server,url:'http://127.0.0.1:'+server.address().port+prefix})));
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const a=await serve(reference,'/aran-raar/'), g=await serve(candidate,'/GC-Equity-Equite-GC/');
  let browser;
  const rows=[],errors=[];
  try {
    browser=await chromium.launch();
    const views=[320,390,1280].map(width=>({width,mode:'default'})).concat([
      {width:390,mode:'device-dark'},{width:1280,mode:'device-dark'},
      {width:390,mode:'largest-native'},{width:1280,mode:'largest-native'},
      {width:390,mode:'contrast'},{width:1280,mode:'contrast'},
      {width:390,mode:'explicit-dark'},{width:1280,mode:'explicit-dark'}
    ]);
    for (const lang of ['en','fr']) for (const {width,mode} of views) {
      for (const [site,base] of [['aran',a.url],['gce',g.url]]) {
        // ARAN has no explicit dark theme; do not invent one.
        if (site==='aran' && mode==='explicit-dark') continue;
        const key=site+'-'+lang+'-'+width+'-'+mode;
        const ctx=await browser.newContext({viewport:{width,height:900},colorScheme:mode==='device-dark'?'dark':'light',reducedMotion:'reduce'});
        try {
          const p=await ctx.newPage();
          const url=site==='aran'?base+(lang==='fr'?'fr.html':'index.html'):base+'index.html?lang='+lang;
          const response=await p.goto(url,{waitUntil:'domcontentloaded',timeout:90000});
          assert.ok(response?.ok(),'page must load');
          const title=site==='aran'?'.hero h1':'#gc-dashboard .gce-intro h1';
          await p.locator(title).waitFor({state:'visible'});
          await p.waitForFunction(l=>document.documentElement.lang.toLowerCase().startsWith(l),lang);
          if(site==='gce'){
            await openDisplay(p);
            if(mode==='largest-native') await p.locator('#gce-display-size').selectOption('largest');
            if(mode==='contrast'||mode==='explicit-dark') await p.locator('#gce-display-theme').selectOption(mode==='contrast'?'contrast':'dark');
            await closeDisplay(p);
            const secondary=p.locator('#gce-legacy-home-links');
            assert.equal(await secondary.evaluate(d=>d.open),width>=1050);
            assert.equal(await p.locator('#gce-home-launch .gce-launch-entry:visible').count(),3);
            assert.equal(await p.locator('#gce-home-hub .gce-hub-card:visible').count(),0);
            if(!await secondary.evaluate(d=>d.open))await secondary.locator(':scope > summary').click();
            const hashes=[];
            for(const theme of await secondary.locator('.gce-sidebar-theme').all()){
             await theme.locator(':scope > summary').click();
             const card=theme.locator('.gce-hub-card:visible');assert.equal(await card.count(),1);
             hashes.push(await card.evaluate(a=>a.hash));
             assert.equal(await secondary.locator('.gce-sidebar-theme[open]').count(),1);
            }
            assert.deepEqual(hashes,['#department-data','#equity-groups','#equity-data','#resources-and-tools']);
          } else if(mode==='largest-native'||mode==='contrast'){
            await p.locator('[data-open-access]').first().click();
            if(mode==='largest-native') await p.locator('#text-size').selectOption('2');
            else await p.locator('#high-contrast').check();
            await p.keyboard.press('Escape');
          }
          await p.evaluate(()=>document.fonts.ready);
          await p.screenshot({path:path.join(out,key+'.png'),animations:'disabled'});
          const result=await p.evaluate(({title,site})=>{
            const props=e=>{if(!e)return null;const s=getComputedStyle(e);const b=e.getBoundingClientRect();return {font:s.fontFamily,size:s.fontSize,weight:s.fontWeight,lineHeight:s.lineHeight,color:s.color,background:s.backgroundColor,backgroundImage:s.backgroundImage,topBorder:s.borderTopColor,topBorderWidth:s.borderTopWidth,width:Math.round(b.width),height:Math.round(b.height)}};
            const first=document.querySelector(title);
            return {language:document.documentElement.lang,theme:document.documentElement.dataset.theme||null,contrast:document.documentElement.dataset.contrast||null,textSize:document.documentElement.dataset.textSize||document.documentElement.dataset.gceTextSize||null,viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,heading:props(first),hero:props(document.querySelector(site==='aran'?'.hero':'.gce-home-headline')),identity:props(document.querySelector(site==='aran'?'.identity-line':'#gce-global-shell')),firstCard:props(document.querySelector(site==='aran'?'.join-card':'.gce-hub-card')),sidebarVisible:site==='gce'?!!document.querySelector('#gce-home-sidebar')?.getClientRects().length:null};
          },{title,site});
          if(mode==='default'){
            assert.ok(result.documentWidth<=width+2,'page-wide horizontal overflow');
            if(site==='gce'&&width===1280) assert.equal(result.sidebarVisible,false,'desktop homepage sidebar must be hidden');
          }
          // Capture keyboard focus from a clean start without altering the screenshot above.
          if(mode==='default'&&width===390){
            await p.keyboard.press('Tab');
            result.firstKeyboardFocus=await p.evaluate(()=>({tag:document.activeElement?.tagName,text:document.activeElement?.textContent?.trim().slice(0,100),outline:getComputedStyle(document.activeElement).outlineStyle}));
            await p.screenshot({path:path.join(out,key+'-keyboard.png'),animations:'disabled'});
          }
          rows.push({key,site,lang,width,mode,...result});
        }catch(e){errors.push({key,error:String(e)});console.error(key,e);}
        finally{await ctx.close();}
      }
    }
  } finally {
    if(browser)await browser.close();
    a.server.close();g.server.close();
    fs.writeFileSync(path.join(out,'measurements.json'),JSON.stringify({referenceCommit:refSHA,candidateCommit:process.env.GCE_CANDIDATE_SHA||'local',rows,errors},null,2));
    fs.writeFileSync(path.join(out,'README.md'),['# ARAN homepage comparison','Reference commit: '+refSHA,'Candidate checkout: '+(process.env.GCE_CANDIDATE_SHA||'local'),'Matched first-screen captures are named by site, language, width and mode. Largest native settings differ between the sites; this is not proof of 200% GC Equity zoom or independent visual acceptance. ARAN has no explicit dark theme. Review the pictures, including keyboard focus, before publication. Local source rendering is not public deployment verification.','Captured: '+rows.length+'; errors: '+errors.length].join('\n'));
  }
  assert.equal(errors.length,0,'one or more evidence captures or baseline checks failed');
})().catch(e=>{console.error(e);process.exitCode=1;});
