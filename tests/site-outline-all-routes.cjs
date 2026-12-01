/* Audit each directory destination in both display modes; report every exception.
   Do not mistake a shared stylesheet or a redirect for a verified page layout. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),prefix='/GC-Equity-Equite-GC/';
const registry=JSON.parse(fs.readFileSync(path.join(root,'website-directory/routes.json'),'utf8'));
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript; charset=utf-8','.json':'application/json','.csv':'text/csv; charset=utf-8','.gz':'application/gzip','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix)){res.writeHead(404);return res.end();}
 let f=path.resolve(root,decodeURIComponent(u.pathname.slice(prefix.length)));
 if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end();}
 try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);}catch{res.writeHead(404);res.end();}
});
const langVariants={'communities/indigenous/':'communities/indigenous/fr.html','career-development/':'career-development/index-fr.html','racism-hazard-prevention/':'racism-hazard-prevention/index-fr.html'};
const localSelectors=['.gce-reference-contents','.gce-home-contents','.gce-evidence-contents','.systemic-hub-contents','.contents','.desktop-toc','nav.toc','nav.jump','nav.tabs','nav#secnav','nav[aria-label="On this page"]','nav[aria-label="Dans cette page"]','nav[aria-label="Sur cette page"]'];
const pageRoutes=registry.map(r=>r.path);
const tasks=registry.flatMap(r=>['en','fr'].map(lang=>({route:r.path,group:r.group,lang})));
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+prefix;
 const browser=await chromium.launch({headless:true});
 const results=[];let next=0;
 async function worker(){
  const ctx=await browser.newContext({viewport:{width:1280,height:850}});
  await ctx.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===new URL(base).origin?r.continue():r.abort();});
  try{
   while(next<tasks.length){
    const t=tasks[next++],page=await ctx.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message.slice(0,240)));
    try{
     const u=new URL(t.route,base);
     if(t.lang==='fr'&&langVariants[t.route])u.pathname=new URL(langVariants[t.route],base).pathname;
     u.searchParams.set('lang',t.lang);
     await page.setViewportSize({width:t.lang==='fr'?390:1280,height:850});
     const response=await page.goto(u.href,{waitUntil:'domcontentloaded',timeout:45000});
     await page.locator('#gce-global-shell').waitFor({state:'visible',timeout:12000}).catch(()=>{});
     const result=await page.evaluate(({localSelectors,t,prefix})=>{
      const visible=e=>!!e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden]');
      const shell=document.querySelector('#gce-global-shell');
      const nav=Array.from(shell?.querySelectorAll('nav a')||[]).map(a=>new URL(a.href).pathname+new URL(a.href).hash);
      const menus=[...new Set(localSelectors.flatMap(s=>Array.from(document.querySelectorAll(s))))].filter(visible);
      const mains=[...document.querySelectorAll('main,[role="main"]')].filter(visible);
      const h1=[...document.querySelectorAll('h1')].filter(visible);
      const targets=menus.flatMap(m=>[...m.querySelectorAll('a[href^="#"]')].filter(visible).map(a=>({href:a.hash,exists:!!document.getElementById(decodeURIComponent(a.hash.slice(1)))})));
      const href=decodeURIComponent(location.hash.slice(1));
      const findings=[];
      if(document.querySelectorAll('#gce-global-shell').length!==1)findings.push('shared-header-count');
      if(JSON.stringify(nav)!==JSON.stringify(['department-data','equity-groups','equity-data'].map(h=>prefix+'index.html#'+h)))findings.push('primary-navigation');
      if(mains.length!==1)findings.push('visible-main-count');
      if(h1.length!==1)findings.push('visible-heading-count');
      if(!document.documentElement.lang.startsWith(t.lang))findings.push('language');
      if(document.documentElement.scrollWidth>innerWidth+3)findings.push('page-overflow');
      if(targets.some(a=>!a.exists))findings.push('missing-local-target');
      if(href&&!document.getElementById(href))findings.push('route-fragment-needs-review');
      if(menus.length>1)findings.push('multiple-local-menus');
      // Complex evidence pages should have an identifiable local navigation.
      if(mains[0]&&mains[0].querySelectorAll('h2').length>=5&&!menus.length)findings.push('long-page-no-local-menu');
      return {title:document.title,finalPath:location.pathname+location.search+location.hash,heading:h1.map(h=>h.innerText.slice(0,200)),language:document.documentElement.lang,menus:menus.map(m=>({className:String(m.className),links:m.querySelectorAll('a[href^="#"]').length,position:getComputedStyle(m).position})),targets,findings};
     },{localSelectors,t,prefix});
     results.push({...t,status:response?.status(),...result,errors});
    }catch(e){results.push({...t,findings:['load-failed'],error:String(e.message).slice(0,300)});}
    finally{await page.close();}
   }
  }finally{await ctx.close();}
 }
 try{await Promise.all(Array.from({length:5},()=>worker()));}
 finally{await browser.close();server.close();}
 results.sort((a,b)=>a.route.localeCompare(b.route)||a.lang.localeCompare(b.lang));
 const counts={};for(const r of results)for(const f of r.findings||[])counts[f]=(counts[f]||0)+1;
 const report={directoryEntries:pageRoutes.length,attempts:results.length,verifiedWithoutFindings:results.filter(r=>!r.findings.length&&r.status===200&&!r.errors?.length).length,counts,results};
 fs.writeFileSync(process.argv[2]||'site-outline-report.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({...report,results:undefined}));
 for(const r of results.filter(r=>r.findings.length||r.errors?.length||r.status!==200))console.log(r.route,r.lang,r.status||'',r.findings.join(','),r.errors?.join('; ')||r.error||'');
 // This new inventory is diagnostic: existing site validation and smoke gates remain unchanged.
 if(results.length!==tasks.length)process.exitCode=1;
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
