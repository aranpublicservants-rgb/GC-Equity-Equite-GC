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
const langVariants={'communities/indigenous/':'communities/indigenous/fr.html','racialized-racises/asian/':'racialized-racises/asian/fr.html','career-development/':'career-development/index-fr.html','racism-hazard-prevention/':'racism-hazard-prevention/index-fr.html'};
const localSelectors=['.gce-section-menu','.gce-legacy-mobile-menu','.career-aran-contents','.gce-reference-contents','.gce-home-contents','.gce-evidence-contents','.systemic-hub-contents','.contents','.desktop-toc','nav.toc','nav.jump','nav.tabs','nav#secnav','nav[aria-label="On this page"]','nav[aria-label="Dans cette page"]','nav[aria-label="Sur cette page"]','.mobile-jump select','#section-jump','#barrier-measure','nav.report-nav','nav.period-nav','nav#tabbar'];
const pageRoutes=registry.map(r=>r.path);
const tracked=require('node:child_process').execFileSync('git',['ls-files','-z','--','*.html'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
const canonical=r=>r.split(/[?#]/)[0].replace(/^\.\//,'').replace(/(^|\/)index\.html$/,'$1');
const dtaAliasTargets={
 'accessibility-inclusion/duty-to-accommodate/accessibility.html':'#about-page',
 'accessibility-inclusion/duty-to-accommodate/get-help.html':'#employees',
 'accessibility-inclusion/duty-to-accommodate/':'passthrough',
 'accessibility-inclusion/':'accessibility',
 'duty-to-accommodate/accessibility.html':'#about-page',
 'duty-to-accommodate/get-help.html':'#employees',
};
function expectedDtaAlias(route,source,base){
 const key=canonical(route);
 if(!Object.hasOwn(dtaAliasTargets,key))return null;
 const target=dtaAliasTargets[key], result=new URL('duty-to-accommodate/',base);
 if(target.startsWith('#')){
  result.pathname+='index.html';
  if(source.searchParams.get('lang')==='fr')result.searchParams.set('lang','fr');
  result.hash=target;
 }else{
  result.search=source.search;
  result.hash=source.hash;
  if(target==='accessibility'){
   const bookmark=source.hash.match(/^#(oag-audit|oag-heading|access-publications|access-publications-title|accessibility-official)-(en|fr)$/);
   result.hash=bookmark?'#'+bookmark[1]+'-'+source.searchParams.get('lang'):'#accessibility';
  }
 }
 // The destination reader removes the default English lang query after load.
 if(result.searchParams.get('lang')==='en')result.searchParams.delete('lang');
 return result;
}
const indexed=new Set(registry.map(r=>canonical(r.path)));
const variantSet=new Set(Object.values(langVariants));
const extra=tracked.filter(p=>{
 if(p==='404.html'||variantSet.has(p)||p.startsWith('racialized-executives/')||/^(?:archive-source|lib|vendor|node_modules|tests|data|assets)\//.test(p))return false;
 const html=fs.readFileSync(path.join(root,p),'utf8');
 if(/http-equiv=["']?refresh/i.test(html)||html.trimStart().startsWith('<!-- source')||!html.includes('data-gce-shared-shell'))return false;
 return !indexed.has(canonical(p));
}).map(p=>({path:p,group:'additional-tracked-page'}));
const homeRoute=registry.some(r=>r.path==='index.html'||r.path==='')?[]:[{path:'index.html',group:'home'}];
const allRoutes=[...homeRoute,...registry,...extra];
const isRacializedReader=route=>canonical(route)==='racialized-racises/';
const isSogiReader=route=>canonical(route)==='pride-fierte/';
const iscIndigenousRoutes=['isc/indigenous-employees/','isc/indigenous-employees/fr.html'];
const batchTwoMarkers={
 'barrier-comparisons/':'barrier-aran',
 ...Object.fromEntries(iscIndigenousRoutes.map(route=>[route,'isc-ind-aran'])),
 'duty-to-accommodate/':'dta-aran',
 'racism-hazard-prevention/':'hazard-aran',
 'career-development/':'career-aran',
 'career-development/index-fr.html':'career-aran',
 'communities/black/':'black-aran',
 'communities/indigenous/':'indigenous-aran',
 'accessibility-inclusion/disability-data.html':'pwd-aran',
 'racialized-racises/asian/':'asian-aran',
 'communities/filipino/':'filipino-aran',
};
const batchTwoMarker=route=>canonical(route)==='racism-hazard-prevention/index-fr.html'?'hazard-aran':batchTwoMarkers[canonical(route)];
const tasks=allRoutes.flatMap(r=>['en','fr'].flatMap(lang=>((isRacializedReader(r.path)||isSogiReader(r.path)||batchTwoMarker(r.path)||canonical(r.path)==='equity-history/employee-networks/support-tracker/')?[1280,390,320]:[1280,390]).map(width=>({route:r.path,group:r.group,lang,width}))));
async function auditAranAccessibility(page){
 const disclosure=page.locator('#gce-global-shell details.gce-aran-access');
 const summary=disclosure.locator(':scope > summary.gce-aran-utility-button');
 const theme=disclosure.locator(':scope > .gce-aran-access-panel #gce-display-theme');
 const size=disclosure.locator(':scope > .gce-aran-access-panel #gce-display-size');
 await summary.waitFor({state:'visible',timeout:12000});
 if(await disclosure.evaluate(e=>e.open))throw Error('Accessibility disclosure must start closed');
 try{
  await summary.press('Enter');
  if(!await disclosure.evaluate(e=>e.open))throw Error('Enter did not open the Accessibility disclosure');
  await Promise.all([theme.waitFor({state:'visible',timeout:12000}),size.waitFor({state:'visible',timeout:12000})]);
  if(!await theme.isEnabled()||!await size.isEnabled())throw Error('Accessibility display control is disabled');
 }finally{
  if(await disclosure.evaluate(e=>e.open))await summary.press('Enter');
 }
 if(await disclosure.evaluate(e=>e.open))throw Error('Enter did not close the Accessibility disclosure');
 await Promise.all([theme.waitFor({state:'hidden',timeout:12000}),size.waitFor({state:'hidden',timeout:12000})]);
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+prefix;
 const browser=await chromium.launch({headless:true,...(process.env.GCE_CHROMIUM_EXECUTABLE?{executablePath:process.env.GCE_CHROMIUM_EXECUTABLE}:{})});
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
     await page.setViewportSize({width:t.width,height:850});
     const heldRoute=canonical(t.route)==='equity-history/employee-networks/support-tracker/',heldRequests=[];
     if(heldRoute)page.on('request',r=>heldRequests.push({type:r.resourceType(),url:r.url()}));
     const response=await page.goto(u.href,{waitUntil:'domcontentloaded',timeout:45000});
     // Deliberately self-contained, exact held route. Test it positively at every
     // viewport and language; the shared loader would expose unrelated source relationships.
     if(heldRoute){
      await page.waitForLoadState('load');
      const result=await page.evaluate(({t,prefix})=>{
       const findings=[],visible=e=>e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';const mains=[...document.querySelectorAll('main')].filter(visible),h1=[...document.querySelectorAll('h1')].filter(visible),shell=document.querySelector('#gce-global-shell'),status=document.querySelector('#tracker-status');
       if(document.querySelectorAll('#gce-global-shell').length!==1||!visible(shell))findings.push('shared-header-count');
       if(mains.length!==1)findings.push('main-count');if(h1.length!==1)findings.push('h1-count');if(!document.title.trim())findings.push('title-missing');if(document.documentElement.lang!==t.lang)findings.push('language-mismatch');
       if(document.body.dataset.gceHeldNetworkTracker!=='1'||!visible(status)||!status.innerText.includes(t.lang==='fr'?'Données en cours d’examen':'Evidence under review'))findings.push('held-status-missing');
       if(document.querySelector('.org,main table,main input,main select,main a[download],[data-funding],script[src],link[rel=stylesheet]'))findings.push('held-reader-or-resource-present');
       if(document.querySelectorAll('.legacy-anchor').length!==106||!document.getElementsByName('trk-search').length)findings.push('held-bookmarks-missing');
       const nav=[...shell.querySelectorAll('nav a')].map(a=>new URL(a.href));if(nav.length!==3||nav.some((a,i)=>a.pathname!==prefix||a.hash!==['#department-data','#equity-groups','#equity-data'][i]||a.searchParams.get('lang')!==t.lang))findings.push('primary-navigation');
       if(!shell.querySelector('a[href*="gce-supporting-tools"]')||document.querySelectorAll('a[data-gce-primary-skip]').length!==1||!document.querySelector('a[href="#main"]'))findings.push('held-support-or-skip');
       const langLink=document.querySelector('a[hreflang="'+(t.lang==='fr'?'en':'fr')+'"]');if(!visible(langLink)||new URL(langLink.href).searchParams.get('lang')==t.lang)findings.push('language-control');
       const controls=[...shell.querySelectorAll('button[data-theme-option],button[data-text-option]')];if(controls.length!==6||controls.some(b=>!visible(b)||b.disabled||!b.hasAttribute('aria-pressed')))findings.push('held-display-controls');
       const overflow=document.documentElement.scrollWidth>innerWidth+2||shell.scrollWidth>shell.clientWidth+2;if(overflow)findings.push('horizontal-overflow');
       const targets=[...mains[0]?.querySelectorAll('a[href]')??[]].map(a=>new URL(a.href));if(targets.some(a=>a.origin!==location.origin||a.pathname.includes('/data/')||a.pathname.includes('/raw/')))findings.push('held-link-scope');
       return {title:document.title,finalPath:location.pathname+location.search+location.hash,heading:h1.map(h=>h.innerText),language:document.documentElement.lang,menus:[],targets:targets.map(a=>a.pathname+a.search+a.hash),findings};
      },{t,prefix});
      await page.locator('button[data-theme-option="contrast"]').click();if(await page.locator('html').getAttribute('data-theme')!=='contrast'||await page.locator('button[data-theme-option="contrast"]').getAttribute('aria-pressed')!=='true')result.findings.push('held-contrast-failed');
      await page.locator('button[data-text-option="larger"]').click();if(await page.locator('html').getAttribute('data-text')!=='larger'||await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2))result.findings.push('held-large-text-reflow');
      if(heldRequests.some(r=>r.type!=='document'&&!new URL(r.url).pathname.endsWith('/favicon.ico')))result.findings.push('held-resource-request');
      results.push({...t,status:response?.status(),...result,errors});continue;
     }
     const alias=expectedDtaAlias(t.route,u,base);
     if(alias)await page.waitForURL(alias.href,{waitUntil:'domcontentloaded',timeout:12000});
     const rendered=alias?{...t,route:'duty-to-accommodate/'}:t;
     await page.locator('#gce-global-shell').waitFor({state:'visible',timeout:12000}).catch(()=>{});
     // Shared ARAN pages place these controls in a native, default-closed disclosure.
     // Test the same controls through the keyboard, then restore the closed layout.
     let aranAccessibilityPassed=null;
     if(await page.locator('body.gce-aran-shell, script[data-gce-aran-shell]').count()){
      try{await auditAranAccessibility(page);aranAccessibilityPassed=true;}
      catch(e){aranAccessibilityPassed=false;errors.push('ARAN Accessibility: '+String(e.message).slice(0,215));}
     }else{
      await page.locator('#gce-display-theme').waitFor({state:'visible',timeout:12000}).catch(()=>{});
     }
     if(isRacializedReader(t.route)){
      if(t.width===320)await page.evaluate(()=>document.documentElement.style.setProperty('font-size','200%','important'));
      await page.locator('#gce-global-shell[data-racialized-aran-ready] .racialized-identity-line #gcw-search-button').waitFor({state:'visible',timeout:5000}).catch(()=>{});
     }
     if(isSogiReader(t.route)){
      if(t.width===320)await page.evaluate(()=>document.documentElement.style.setProperty('font-size','200%','important'));
      await page.locator('#gce-global-shell[data-sogi-aran-ready] .sogi-identity-line #gcw-search-button').waitFor({state:'visible',timeout:5000}).catch(()=>{});
     }
     const batchTwo=batchTwoMarker(rendered.route);
     if(batchTwo){
      if(t.width===320)await page.evaluate(()=>document.documentElement.style.setProperty('font-size','200%','important'));
      await page.locator('#gce-global-shell[data-'+batchTwo+'-ready]').waitFor({state:'visible',timeout:5000}).catch(()=>{});
      if(t.width===320&&(batchTwo==='asian-aran'||batchTwo==='filipino-aran'||batchTwo==='isc-ind-aran'||batchTwo==='dta-aran')){
       // These hero widths update after the phone text scale changes.
       await page.waitForFunction(()=>{const r=document.querySelector('main > .hero')?.getBoundingClientRect();return r&&Math.abs(r.left)<=1&&Math.abs(r.right-innerWidth)<=1;},{},{timeout:3000}).catch(()=>{});
      }
     }
     const result=await page.evaluate(({localSelectors,t,prefix,aranAccessibilityPassed})=>{
      const visible=e=>!!e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden]');
      const shell=document.querySelector('#gce-global-shell');
      const nav=Array.from(shell?.querySelectorAll('nav a')||[]).map(a=>new URL(a.href).pathname+new URL(a.href).hash);
      const candidates=[...new Set(localSelectors.flatMap(s=>Array.from(document.querySelectorAll(s))))].filter(visible);
      // A desktop aside and the nav inside it are one component, not two menus.
      const menus=candidates.filter(m=>!m.hasAttribute('data-gce-section-navigation')&&!candidates.some(other=>other!==m&&other.contains(m)));
      const mains=[...document.querySelectorAll('main,[role="main"]')].filter(visible);
      const h1=[...document.querySelectorAll('h1')].filter(visible);
      const targets=menus.flatMap(m=>m.tagName==='SELECT'&&m.matches('.mobile-jump select,#section-jump')?[...m.options].filter(o=>o.value).map(o=>({href:'#'+o.value,exists:!!document.getElementById(o.value.replace(/^#/,''))})):Array.from(m.querySelectorAll('a[href^="#"]')).filter(visible).map(a=>({href:a.hash,exists:!!document.getElementById(decodeURIComponent(a.hash.slice(1)))})));
      const href=decodeURIComponent(location.hash.slice(1));
      const secondary=[...document.querySelectorAll('[data-gce-section-navigation] a[href^="#"]')].map(a=>({href:a.hash,exists:!!document.getElementById(decodeURIComponent(a.hash.slice(1)))}));
      const findings=[]; let identityDetails;
      if(document.querySelectorAll('#gce-global-shell').length!==1)findings.push('shared-header-count');
      const guides=[...document.querySelectorAll('#gce-home-ai-guide,.gce-global-ai-guide')].filter(visible);
      if(guides.length!==1)findings.push('site-guide-count');

      const brand=shell?.querySelector('.gce-global-brand'),theme=shell?.querySelector('#gce-display-theme'),size=shell?.querySelector('#gce-display-size');
      const landing=document.querySelector('#gc-dashboard[data-home-view="home"]');
      // These individually migrated equity pages follow the published ARaN masthead,
      // not the previous individual pale-blue identity chip. Exact reference:
      // aranpublicservants-rgb/aran-raar@ff32cecfcdc9e15aa537452a4ae6c79a4263f04d.
      // The enrolled group pages keep their original controls and entry points.
      const batchTwoRoute=t.route.split(/[?#]/)[0].replace(/index\.html$/,'');
      const iscIndigenous=['isc/indigenous-employees/','isc/indigenous-employees/fr.html'].includes(batchTwoRoute);
      const dtaAran=batchTwoRoute==='duty-to-accommodate/';
      const hazardAran=batchTwoRoute==='racism-hazard-prevention/'||batchTwoRoute==='racism-hazard-prevention/index-fr.html';
      const careerAran=batchTwoRoute==='career-development/'||batchTwoRoute==='career-development/index-fr.html';
      const batchTwoAran={
       ...(careerAran?{[batchTwoRoute]:{prefix:'career-aran',marker:'career-aran-page',ready:'careerAranReady',hero:'#main-content > .hero',cta:'.actions a[href="#guide"]',anchor:'#guide',height:44,access:'.career-aran-access-label',openHeading:'#guide .section-heading > h2'}}:{}),
       ...(hazardAran?{[batchTwoRoute]:{prefix:'hazard',marker:'hazard-aran-guide',ready:'hazardAranReady',hero:'#main > .hero',cta:'.hero-actions a[href="#employees"]',anchor:'#employees',height:50,access:'.hazard-access > summary',search:'.hazard-source-search',openHeading:'#employees > h2'}}:{}),
       'duty-to-accommodate/':{prefix:'dta',marker:'dta-aran-pilot',ready:'dtaAranReady',hero:'#content > .hero',cta:'.first-visit div[lang="'+t.lang+'"] .dta-primary-task',anchor:'#employees',height:50,access:'.dta-access > summary.dta-utility-button',openHeading:'#employeesTitle'},
       'barrier-comparisons/':{prefix:'barrier-aran',ready:'barrierAranReady',hero:'#gce-global-main > article > .hero',cta:'.barrier-aran-action a',anchor:'#barrier-measure',height:50,access:'.barrier-aran-access > summary',search:'.barrier-aran-page-search,#gcw-search-button',openHeading:'article:not([hidden]) > section > h2'},
       ...(iscIndigenous?{[batchTwoRoute]:{prefix:'isc-ind',marker:'isc-ind-aran-pilot',ready:'iscIndAranReady',hero:'#main > .isc-ind-hero',cta:':scope > .actions a.primary',anchor:'#gt-survey-gaps',height:50,access:'.isc-ind-utility-button',openHeading:'#rights > h2'}}:{}),
       'communities/black/':{prefix:'black-aran',ready:'blackAranReady',hero:'#content > .black-aran-hero',cta:':scope > .actions a.primary',anchor:'#first-overview',height:50,access:'.black-aran-utility-button'},
       'communities/indigenous/':{prefix:'indigenous',marker:'indigenous-aran-pilot',ready:'indigenousAranReady',hero:'main > .indigenous-hero',cta:':scope > .actions a.primary',anchor:'#view-experience',height:50,access:'.indigenous-utility-button'},
       'accessibility-inclusion/disability-data.html':{prefix:'pwd-aran',ready:'pwdAranReady',hero:'#main > .hero',cta:'.pwd-top-tasks a[href="#representation"]',anchor:'#representation',height:44,access:'.pwd-aran-access > summary',search:'.pwd-aran-page-search'},
       'racialized-racises/asian/':{prefix:'asian-aran',ready:'asianAranReady',hero:'#main > .first-asian-hero',cta:':scope > .actions a.primary',anchor:'#representation',height:50,access:'.asian-aran-utility-button'},
       'communities/filipino/':{prefix:'filipino',marker:'filipino-aran-pilot',ready:'filipinoAranReady',hero:'#main > .filipino-page-hero',cta:'.hero-copy .actions a.primary[href="#explorer"]',anchor:'#explorer',height:50,access:'.filipino-access > summary',search:'.filipino-page-search,#gcw-search-button'}
      }[batchTwoRoute];
      const womenAran=t.route.split(/[?#]/)[0].replace(/index\.html$/,'')==='women-femmes/';
      const racializedAran=t.route.split(/[?#]/)[0].replace(/index\.html$/,'')==='racialized-racises/';
      const sogiAran=t.route.split(/[?#]/)[0].replace(/index\.html$/,'')==='pride-fierte/';
      const aranPrefix=racializedAran?'racialized':sogiAran?'sogi':'women';
      const aranMarker=racializedAran?'racialized-aran-reader':sogiAran?'sogi-aran-pilot':'women-aran-pilot';
      const aranReady=aranPrefix+'AranReady';
      const deptAran=document.body.classList.contains('gce-aran-dept');
      // Pages that load assets/aran-shell.js (department pages and Data Explorer) share one ARAN header.
      const shellAran=deptAran||document.body.classList.contains('gce-aran-shell');
      if(womenAran||racializedAran||sogiAran){
       const band=shell?.querySelector(`:scope > .${aranPrefix}-identity-line`),barStyle=shell&&getComputedStyle(shell);
       const bandStyle=band&&getComputedStyle(band),r=band?.getBoundingClientRect();
       const utility=band&&[brand,band.querySelector('.gce-global-language'),band.querySelector(`.${aranPrefix}-utility-button`),band.querySelector('#gcw-search-button')];
       if(!document.body.classList.contains(aranMarker)||shell?.dataset[aranReady]!=='1'||!band||!visible(band)||Math.abs(r.left)>1||Math.abs(r.right-innerWidth)>1||r.height<44||
          bandStyle.backgroundColor!=='rgb(45, 96, 153)'||barStyle.backgroundColor!=='rgb(255, 255, 255)'||barStyle.borderTopWidth!=='5px'||barStyle.borderTopColor!=='rgb(178, 56, 68)'||
          utility.some(e=>!e||!band.contains(e)||!visible(e)||e.getBoundingClientRect().height<44||getComputedStyle(e).color!=='rgb(255, 255, 255)'||getComputedStyle(e).backgroundColor!=='rgba(0, 0, 0, 0)'))findings.push('identity-blue');
      }else if(batchTwoAran){
       const {prefix:part,marker=part+'-pilot',ready,access,search}=batchTwoAran;
       const band=shell?.querySelector(careerAran?':scope > .career-aran-band':':scope > .'+part+'-identity-line'),barStyle=shell&&getComputedStyle(shell);
       const bandStyle=band&&getComputedStyle(band),r=band?.getBoundingClientRect();
       const utility=band&&[brand,band.querySelector(careerAran?'#lang':'.gce-global-language'),band.querySelector(access),...(search?[band.querySelector(search)]:[])];
       if(!document.body.classList.contains(marker)||shell?.dataset[ready]!=='1'||!band||!visible(band)||Math.abs(r.left)>1||Math.abs(r.right-innerWidth)>1||r.height<44||
          bandStyle.backgroundColor!=='rgb(45, 96, 153)'||barStyle.backgroundColor!=='rgb(255, 255, 255)'||barStyle.borderTopWidth!=='5px'||barStyle.borderTopColor!=='rgb(178, 56, 68)'||
          utility.some(e=>!e||!band.contains(e)||!visible(e)||e.getBoundingClientRect().height<44||getComputedStyle(e).color!=='rgb(255, 255, 255)'||getComputedStyle(e).backgroundColor!==((iscIndigenous||dtaAran)&&e.matches(access)?'rgb(45, 96, 153)':'rgba(0, 0, 0, 0)')))findings.push('identity-blue');
      }else if(shellAran){
       // Pages on the shared ARAN header (assets/aran-shell.css and aran-shell.js): identity line, product row, navigation row.
       const band=shell?.querySelector(':scope > .gce-aran-identity'),barStyle=shell&&getComputedStyle(shell),bandStyle=band&&getComputedStyle(band),r=band?.getBoundingClientRect();
       // The homepage keeps its own language button (#gcw-lang), moved into the identity line; exactly one language button must show there.
       const langs=band?[...band.querySelectorAll('.gce-global-language,#gcw-lang')].filter(visible):[];
       const utility=band&&[langs.length===1?langs[0]:null,band.querySelector('.gce-aran-utility-button')];
       if(shell?.dataset.aranReady!=='1'||!band||!visible(band)||Math.abs(r.left)>1||Math.abs(r.right-innerWidth)>1||r.height<44||
          bandStyle.backgroundColor!=='rgb(45, 96, 153)'||barStyle.backgroundColor!=='rgb(255, 255, 255)'||barStyle.borderTopWidth!=='5px'||barStyle.borderTopColor!=='rgb(178, 56, 68)'||
          !brand||!shell.querySelector('.gce-aran-product')?.contains(brand)||
          utility.some(e=>!e||!visible(e)||e.getBoundingClientRect().height<44||getComputedStyle(e).color!=='rgb(255, 255, 255)'||getComputedStyle(e).backgroundColor!=='rgba(0, 0, 0, 0)')){
        findings.push('identity-blue');
        const detail=e=>{if(!e)return null;const rect=e.getBoundingClientRect(),cs=getComputedStyle(e);return {tag:e.tagName,id:e.id,className:String(e.className),visible:visible(e),left:rect.left,right:rect.right,height:rect.height,width:rect.width,background:cs.backgroundColor,color:cs.color,borderTopWidth:cs.borderTopWidth,borderTopColor:cs.borderTopColor,display:cs.display,position:cs.position,margin:cs.margin,padding:cs.padding};};
        identityDetails={viewport:innerWidth,clientWidth:document.documentElement.clientWidth,ready:shell?.dataset.aranReady,body:detail(document.body),shell:detail(shell),band:detail(band),brand:detail(brand),brandInProduct:!!shell?.querySelector('.gce-aran-product')?.contains(brand),visibleLanguageCount:langs.length,utility:utility?.map(detail)};
       }
      }else if(landing){if(!brand||!shell||getComputedStyle(shell).backgroundColor!=='rgb(45, 96, 153)'||getComputedStyle(shell).borderTopColor!=='rgb(178, 56, 68)'||getComputedStyle(brand).color!=='rgb(255, 255, 255)'||getComputedStyle(brand).backgroundColor!=='rgb(45, 96, 153)')findings.push('identity-blue');}else if(!brand||getComputedStyle(brand).backgroundColor!=='rgb(234, 243, 251)')findings.push('identity-blue');
      const invalidDisplayControls=careerAran
        ? !theme?.closest('.career-aran-access')||!size?.closest('.career-aran-access')
        : shellAran
          ? aranAccessibilityPassed!==true||!theme?.closest('.gce-aran-access-panel')||!size?.closest('.gce-aran-access-panel')
          : !theme||!visible(theme)||!size||!visible(size);
      if(invalidDisplayControls||theme?.options.length!==3||size?.options.length!==4)findings.push('display-controls');
      if(landing){const secondary=landing.querySelector('#gce-legacy-home-links'),launchCards=[...landing.querySelectorAll('#gce-home-launch .gce-launch-entry')];const themeSummaries=[...secondary?.querySelectorAll('.gce-sidebar-theme>summary')||[]],desktop=t.width>=1050;if(!secondary||secondary.open!==desktop||themeSummaries.length!==4||themeSummaries.filter(visible).length!==(desktop?4:0)||secondary.querySelector('.gce-sidebar-theme[open]')||launchCards.length!==3||!launchCards.every(visible)||[...secondary.querySelectorAll('.gce-hub-card')].some(visible))findings.push('homepage-single-entry');if(secondary)secondary.open=true;}
      const inOpenTheme=(item,check)=>{
       const theme=item?.closest('.gce-sidebar-theme');
       if(!theme)return false;
       theme.open=true;
       try{return check();}finally{theme.open=false;}
      };
      if(landing){const cards=[...landing.querySelectorAll('#gce-home-hub .gce-hub-card')],blue="rgb(234, 243, 251)",line="rgb(185, 202, 216)";if(cards.length!==4||cards.some(c=>!inOpenTheme(c,()=>visible(c)&&getComputedStyle(c).backgroundColor==="rgb(255, 255, 255)"&&getComputedStyle(c).borderTopColor===line&&c.querySelector(".gce-hub-card-heading")&&getComputedStyle(c.querySelector(".gce-hub-card-heading")).backgroundColor===blue)))findings.push('homepage-cards');const hero=landing.querySelector('.gce-home-headline'),sidebar=landing.querySelector('#gce-home-sidebar'),toggle=landing.querySelector('#gce-home-menu-toggle');const intro=hero?.closest('.gce-intro');if(!hero||!intro||!getComputedStyle(intro).backgroundImage.includes('linear-gradient')||getComputedStyle(intro).borderBottomColor!=='rgb(211, 225, 237)'||getComputedStyle(intro).borderTopWidth!=='0px')findings.push('homepage-aran-hero');if(t.width===1280&&(!sidebar||visible(sidebar)||Math.abs(landing.querySelector('.gce-home-content').getBoundingClientRect().width-landing.querySelector('.gce-home-layout').getBoundingClientRect().width)>2))findings.push('homepage-sidebar');if(t.width===390&&(!toggle||!visible(toggle)))findings.push('homepage-mobile-menu');}
      if(landing){
       const guide=landing.querySelector('#gce-home-ai-guide'), actions=guide?.closest('.gce-home-actions');
       if(!guide||!visible(guide)||guide.getAttribute('href')!=='#gce-assistant-question'||!actions||getComputedStyle(actions).position!=='sticky')findings.push('home-ai-guide');
       const hub=landing.querySelector('#gce-home-hub');
       const cardGroups=['departments','groups','public','resources'].map(name=>[...hub.querySelectorAll('.gce-hub-'+name+' .gce-public-lane')]);
       const hasVisibleLinks=groups=>groups.every(section=>inOpenTheme(section,()=>{
        const heading=section.querySelector(':scope>h3');
        const links=[...section.querySelectorAll('ul>li>a')];
        const finder=heading?.id==='gce-home-lane-dept-find'?heading.querySelector('a[href]'):null;
        const finderUrl=finder?new URL(finder.href):null;
        const hasNavigation=finder?visible(finder)&&finderUrl.pathname.endsWith('/organizations.html')&&finderUrl.hash==='#static-org-directory'&&links.length===0:links.length>0;
        return heading&&visible(heading)&&heading.id===section.getAttribute('aria-labelledby')&&hasNavigation&&links.every(visible)&&!section.querySelector('details');
       }));
       const deptLinks=[...hub.querySelectorAll('.gce-hub-departments a[href]')];
       const branchLinks=deptLinks.filter(a=>new URL(a.href).pathname.endsWith('/branch-equity.html'));
       const branchLink=branchLinks[0];
       const branchLabel=t.lang==='fr'?'Résultats du sondage auprès du personnel par direction':'Employee survey results by branch';
       const branchNavigation=branchLinks.length===1&&inOpenTheme(branchLink,()=>visible(branchLink))&&branchLink.textContent.trim()===branchLabel&&branchLink.closest('.gce-public-lane')?.getAttribute('aria-labelledby')==='gce-home-lane-dept-measures'&&!deptLinks.some(a=>new URL(a.href).searchParams.get('orgTopic')==='branches');
       if(cardGroups[0].length!==2||cardGroups[1].length!==2||!hasVisibleLinks([...cardGroups[0],...cardGroups[1]])||!branchNavigation)findings.push('home-topic-panels');
       if(cardGroups[2].length!==3||cardGroups[3].length!==2||!hasVisibleLinks([...cardGroups[2],...cardGroups[3]])||cardGroups[2][0]?.getAttribute('aria-labelledby')!=='gce-public-lane-data'||cardGroups[3][1]?.getAttribute('aria-labelledby')!=='gce-public-lane-systemic')findings.push('home-public-topic-group');
       const menuLinks=[...hub.querySelectorAll('.gce-public-lane a[href]')];
       const targets=menuLinks.map(a=>new URL(a.href));
       const external=targets.filter(url=>url.origin!==location.origin);
       const matrix=new URL('https://aranpublicservants-rgb.github.io/Interactive-data-matrix/?lang='+t.lang);
       if(external.length!==1||external[0].href!==matrix.href)findings.push('home-matrix-link');
       const routes=targets.filter(url=>url.origin===location.origin).map(url=>url.pathname);
       const homePath=new URL('index.html',location.href).pathname.replace(/index\.html$/,'');
       // Only the four known tool tabs and the named sections that replaced separate
       // pages are distinct destinations within consolidated pages; arbitrary query
       // strings and other fragments are not. Same list as tests/home-entry-navigation.cjs.
       const foldedSections=['call-to-action.html#commitments-tracker','staffing.html#fswep-referral-requests','where-data-agree.html#guide','duty-to-accommodate#evidence-library','website-directory#community-resources'];
       const toolKeys=['decision-equity-check','equity-impact-simulator','managers-equity-toolkit','hr-process-toolkit'];
       const pages=targets.filter(url=>url.origin===location.origin&&url.pathname!==homePath&&url.pathname!==homePath+'index.html').map(url=>{
        const p=url.pathname.replace(/\/index\.html$/,'/').replace(/\/$/,'');
        if(p===homePath+'systemic-change/decision-tools'&&toolKeys.includes(url.searchParams.get('tool')))return p+'?tool='+url.searchParams.get('tool');
        if(foldedSections.includes(p.slice(homePath.length)+url.hash))return p+url.hash;
        return p;
       });
       const essential=['barrier-comparisons/','duty-to-accommodate/',t.lang==='fr'?'recourse/fr/':'recourse/','equity-history/','systemic-change/'];
       if(pages.length!==48||new Set(pages).size!==48||pages.some(path=>path.includes('/isc/')||path.endsWith('/isc'))||essential.some(path=>!routes.includes(new URL(path,location.href).pathname)))findings.push('home-public-start');
       const data=[...hub.querySelectorAll('.gce-home-data-cluster')];
       if(data.length!==3||data.some((section,i)=>{
        const title=section.querySelector('h4');
        return !title||!inOpenTheme(title,()=>visible(title))||section.querySelectorAll('ul>li>a').length!==[6,2,6][i];
       }))findings.push('home-public-categories');

      }
      const content=mains[0];
      if(!document.querySelector('#gc-dashboard')&&h1.length===1){
       const title=getComputedStyle(h1[0]),assistant=getComputedStyle(guides[0]||brand||shell);
       if(womenAran||racializedAran||sogiAran){
        const hero=h1[0].closest('#main > .hero'),heroStyle=hero&&getComputedStyle(hero),cta=hero?.querySelector(':scope > .actions a.primary');
        const ctaStyle=cta&&getComputedStyle(cta),outline=guides[0];
        if(!hero||!visible(hero)||title.backgroundColor!=='rgba(0, 0, 0, 0)'||title.borderBottomWidth!=='0px'||title.color!=='rgb(23, 48, 68)'||
           heroStyle.borderBottomWidth!=='1px'||heroStyle.borderBottomColor!=='rgb(211, 225, 237)'||!cta||!visible(cta)||cta.getBoundingClientRect().height<50||
           ctaStyle.backgroundColor!=='rgb(45, 96, 153)'||ctaStyle.borderTopColor!=='rgb(45, 96, 153)'||ctaStyle.color!=='rgb(255, 255, 255)')findings.push('interior-title-palette');
        // GC Equity keeps its Site Assistant, styled as the reference outline button.
        if(!outline||!outline.closest(`#gce-global-shell .${aranPrefix}-product-row`)||outline.getBoundingClientRect().height<44||
           assistant.backgroundColor!=='rgb(255, 255, 255)'||assistant.color!=='rgb(10, 87, 149)'||
           ['Top','Right','Bottom','Left'].some(side=>assistant['border'+side+'Width']!=='1px'||assistant['border'+side+'Color']!=='rgb(10, 87, 149)'))findings.push('interior-assistant-palette');
       }else if(batchTwoAran){
        const hero=h1[0].closest(batchTwoAran.hero),heroStyle=hero&&getComputedStyle(hero),cta=hero?.querySelector(batchTwoAran.cta),r=hero?.getBoundingClientRect();
        const ctaStyle=cta&&getComputedStyle(cta),outline=guides[0];
        if(!hero||!visible(hero)||Math.abs(r.left)>1||Math.abs(r.right-innerWidth)>1||title.backgroundColor!=='rgba(0, 0, 0, 0)'||title.borderBottomWidth!=='0px'||title.color!=='rgb(23, 48, 68)'||
           heroStyle.borderBottomWidth!=='1px'||heroStyle.borderBottomColor!=='rgb(211, 225, 237)'||!cta||!visible(cta)||cta.getAttribute('href')!==batchTwoAran.anchor||
           !document.getElementById(batchTwoAran.anchor.slice(1))||cta.getBoundingClientRect().height<batchTwoAran.height||ctaStyle.backgroundColor!=='rgb(45, 96, 153)'||
           ctaStyle.borderTopColor!=='rgb(45, 96, 153)'||ctaStyle.color!=='rgb(255, 255, 255)')findings.push('interior-title-palette');
        const expectedTitle=t.width===1280?'57.6px':t.width===320?'65.6px':'32.8px';
        const resolvedTitle=(iscIndigenous||dtaAran)?Math.abs(parseFloat(title.fontSize)-parseFloat(getComputedStyle(document.documentElement).fontSize)*(t.width===1280?3.6:2.05))<.02:title.fontSize===expectedTitle;
        if(!resolvedTitle||!title.fontFamily.includes('system-ui')||title.fontWeight!=='650'||Math.abs(parseFloat(title.lineHeight)/parseFloat(title.fontSize)-1.23)>.02)findings.push('aran-reader-title-type');
        if(!hero||heroStyle.backgroundImage!=='linear-gradient(120deg, rgb(234, 243, 251), rgb(255, 255, 255) 64%)')findings.push('aran-reader-hero');
        const openHeading=content.querySelector(batchTwoAran.openHeading||(batchTwoRoute==='communities/black/'?'h2[id^="first-"]:not(#first-overview)':batchTwoRoute==='communities/indigenous/'?'#view-experience > h2':'#representation > h2'));
        const openSection=openHeading?.closest('section');
        const frame=openSection||openHeading;
        const frameCSS=frame&&getComputedStyle(frame);
        const openCSS=openHeading&&getComputedStyle(openHeading);
        if(!document.body.classList.contains('gce-aran')||
           ![...document.styleSheets].some(style=>style.href&&new URL(style.href).pathname===prefix+'assets/aran-design.css')||
           !openHeading||!visible(openHeading)||openCSS.fontWeight!=='650'||!frameCSS||
           frameCSS.borderRadius!=='0px'||frameCSS.boxShadow!=='none')findings.push('aran-reader-open-section');
        if(!outline||!outline.closest(careerAran?'#gce-global-shell .career-aran-product':'#gce-global-shell .'+batchTwoAran.prefix+'-product-row')||outline.getBoundingClientRect().height<44||
           assistant.backgroundColor!=='rgb(255, 255, 255)'||assistant.color!=='rgb(10, 87, 149)'||
           ['Top','Right','Bottom','Left'].some(side=>assistant['border'+side+'Width']!=='1px'||assistant['border'+side+'Color']!=='rgb(10, 87, 149)'))findings.push('interior-assistant-palette');
       }else if(shellAran){
        // Department pages open with the ARAN gradient section; Data Explorer's open title sits on the ARAN page gradient.
        const hero=deptAran?h1[0].closest('.page-heading'):h1[0],outline=guides[0];
        if(!hero||!visible(hero)||title.backgroundColor!=='rgba(0, 0, 0, 0)'||title.borderBottomWidth!=='0px'||title.color!=='rgb(23, 48, 68)'||!/linear-gradient\(120deg, rgb\(234, 243, 251\)/.test(getComputedStyle(deptAran?hero:(document.querySelector('.gce-page-layout')||document.body)).backgroundImage))findings.push('interior-title-palette');
        if(!outline||!outline.closest('#gce-global-shell .gce-aran-product')||outline.getBoundingClientRect().height<44||
           assistant.backgroundColor!=='rgb(255, 255, 255)'||assistant.color!=='rgb(10, 87, 149)'||
           ['Top','Right','Bottom','Left'].some(side=>assistant['border'+side+'Width']!=='1px'||assistant['border'+side+'Color']!=='rgb(10, 87, 149)'))findings.push('interior-assistant-palette');
       }else{
        if(title.backgroundColor!=='rgb(226, 239, 249)'||title.borderBottomColor!=='rgb(178, 56, 68)'||title.color!=='rgb(23, 48, 68)')findings.push('interior-title-palette');
        if(assistant.backgroundColor!=='rgb(255, 255, 255)'||assistant.borderTopColor!=='rgb(183, 133, 139)')findings.push('interior-assistant-palette');
       }
       if(getComputedStyle(document.body).backgroundColor!=='rgb(255, 255, 255)')findings.push('interior-paper');
       // These representative reader routes are browser-tested against the
       // measured ARAN styles. The existing every-route palette and layout
       // assertions above and below are unchanged.
       const reference=t.route.split(/[?#]/)[0].replace(/index\.html$/,'');
       if(['women-femmes/','racialized-racises/','pride-fierte/','staffing.html','dfo/','systemic-change/'].includes(reference)){
        if(!title.fontFamily.includes('system-ui')||title.fontWeight!=='650'||Math.abs(parseFloat(title.lineHeight)/parseFloat(title.fontSize)-1.23)>.02)findings.push('aran-reader-title-type');
        const section=[...content.querySelectorAll('section>h2,article>h2')].find(h=>visible(h)&&!h.classList.contains('gce-toc-original-title'));
        if(section){const style=getComputedStyle(section);if(style.backgroundColor!=='rgb(241, 246, 249)'||style.fontWeight!=='650')findings.push('aran-reader-section-styling');}
        if(['women-femmes/','racialized-racises/','pride-fierte/','dfo/'].includes(reference)){
         const hero=h1[0].closest('.hero,.gce-intro,.masthead,.site-hero,.page-hero,.page-heading');
         if(!hero||getComputedStyle(hero).backgroundImage!=='linear-gradient(120deg, rgb(234, 243, 251), rgb(255, 255, 255) 64%)')findings.push('aran-reader-hero');
        }
       }
      }
      if(careerAran){
       const local=menus[0],compact=t.width<=850;
       const primary=shell?.querySelector('.career-aran-menu'),summary=primary?.querySelector(':scope > summary');
       const localSummary=local?.querySelector(':scope > summary'),picker=local?.querySelector('#section-jump');
       const rail=local?.querySelector(':scope > .toc-inner'),paint=rail&&getComputedStyle(rail);
       if(menus.length!==1||!local?.matches(compact?'.career-aran-contents':'.desktop-toc')||
          !primary||primary.open!==(t.width>720)||!summary||(t.width<=720&&(!visible(summary)||summary.getBoundingClientRect().height<44))||
          document.querySelectorAll('#lang').length!==1||!shell?.querySelector('.career-aran-band #lang')||
          (shell.querySelector('.gce-global-language')&&visible(shell.querySelector('.gce-global-language')))||
          (compact?(local.open||!localSummary||!visible(localSummary)||localSummary.getBoundingClientRect().height<44||
            !picker||![...picker.options].filter(option=>option.value).every(option=>document.getElementById(option.value))):
           (!rail||!rail.querySelector('a[href^="#"]')||paint.borderInlineStartWidth!=='2px'||paint.borderTopWidth!=='0px'||paint.borderRadius!=='0px'||paint.boxShadow!=='none')))
         findings.push('career-aran-outline');
      }else if(batchTwoAran){
       const pageRail=hazardAran?content?.querySelector(':scope > .layout > aside.contents'):content?.closest('.gce-page-layout')?.querySelector('.gce-section-menu');
       const disclosure=shell?.querySelector('.'+batchTwoAran.prefix+'-primary-menu');
       const summary=disclosure?.querySelector(':scope > summary');
       const railPaint=pageRail&&getComputedStyle(pageRail);
       if(!pageRail||!railPaint||railPaint.borderInlineStartWidth!=='2px'||railPaint.borderTopWidth!=='0px'||
          railPaint.borderRadius!=='0px'||railPaint.boxShadow!=='none')findings.push('aran-reader-plain-contents');
       const indigenous=batchTwoRoute==='communities/indigenous/';
       const nativeTabs=[...pageRail?.querySelectorAll('nav.tabs button[data-tab][aria-controls]')||[]];
       const localLinks=indigenous?(nativeTabs.length>=6&&nativeTabs.filter(b=>b.hasAttribute('aria-current')).length===1&&
          nativeTabs.every(b=>document.getElementById(b.getAttribute('aria-controls')))):!!pageRail?.querySelector('nav a[href^="#"]');
       if(!pageRail||!visible(pageRail)||!localLinks||!disclosure||disclosure.open!==(t.width>720)||!summary||
          (t.width<=720&&(!visible(summary)||summary.getBoundingClientRect().height<44)))findings.push('aran-batch-two-outline');
      }
      if(racializedAran){
       const outline=content?.closest('.gce-page-layout')?.querySelector('.gce-section-menu');
       const menu=shell?.querySelector('.racialized-primary-menu'),summary=menu?.querySelector(':scope > summary');
       const cta=content?.querySelector(':scope > .hero > .actions a.primary');
       const target=content?.querySelector(':scope > #findings');
       const titleStyle=h1.length===1&&getComputedStyle(h1[0]);
       const expectedTitle=t.width===1280?'57.6px':t.width===320?'65.6px':'32.8px';
       if(!titleStyle||titleStyle.fontSize!==expectedTitle)findings.push('racialized-aran-title-size');
       if(!outline||!visible(outline)||outline.querySelectorAll('nav a[href^="#"]').length!==26||!menu||menu.open!==(t.width>720)||!summary||
          (t.width<=720&&(!visible(summary)||summary.getBoundingClientRect().height<44)))findings.push('racialized-aran-outline');
       if(!cta||cta.getAttribute('href')!=='#findings'||!target||target.getAttribute('tabindex')!=='-1'||target.getAttribute('aria-labelledby')!=='findings-h')findings.push('racialized-aran-findings-jump');
       const local=new Set([...content?.querySelectorAll('.hero .related-community a[href]')||[]].filter(visible).map(a=>new URL(a.href).pathname+new URL(a.href).search));
       const community=['racialized-racises/asian/'+(t.lang==='fr'?'fr.html':''),'communities/filipino/?lang='+t.lang];
       if(local.size!==2||community.some(p=>!local.has(prefix+p)))findings.push('racialized-aran-community-links');
      }
      if(content&&t.width===1280&&!landing){const leftMenus=menus.filter(m=>m.tagName!=='SELECT'&&m.matches('.gce-section-menu,.gce-reference-contents,.gce-home-contents,.gce-evidence-contents,.systemic-hub-contents,.contents,.desktop-toc'));
       if(!document.querySelector('#gc-dashboard')&&!leftMenus.length)findings.push('missing-desktop-left-menu');
       for(const menu of leftMenus){const r=menu.getBoundingClientRect();if(r.left>innerWidth/2)findings.push('right-side-menu');}
      }
      if(JSON.stringify(nav)!==JSON.stringify(['department-data','equity-groups','equity-data'].map(h=>prefix+'index.html#'+h)))findings.push('primary-navigation');
      if(mains.length!==1)findings.push('visible-main-count');
      if(h1.length!==1)findings.push('visible-heading-count');
      if(!document.documentElement.lang.startsWith(t.lang))findings.push('language');
      const hasPageOverflow=document.documentElement.scrollWidth>innerWidth+3;
      if(hasPageOverflow)findings.push('page-overflow');
      // Diagnose the exact overflowing element on a failing route without relaxing the assertion.
      const overflowDetails=hasPageOverflow?{
       viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,
       candidates:[...document.querySelectorAll('body *')].filter(visible).flatMap(e=>{
        const r=e.getBoundingClientRect(),style=getComputedStyle(e);
        if(!r.width)return [];
        const contentRight=!/^(auto|scroll|hidden|clip)$/.test(style.overflowX)&&e.scrollWidth>e.clientWidth+3
          ?r.left+e.clientLeft+e.scrollWidth:r.right;
        const right=Math.max(r.right,contentRight);
        if(right<=innerWidth+3)return [];
        for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){
         const a=p.getBoundingClientRect(),s=getComputedStyle(p);
         if(/^(auto|scroll|hidden|clip)$/.test(s.overflowX)&&a.left>=-3&&a.right<=innerWidth+3)return [];
        }
        return [{e,r,style,right}];
       }).sort((a,b)=>b.right-a.right).slice(0,24).map(({e,r,style,right})=>({
        tag:e.tagName,id:e.id,className:String(e.className).slice(0,160),
        parent:e.parentElement?.id||String(e.parentElement?.className||'').slice(0,100),
        left:Math.round(r.left),right:Math.round(r.right),contentRight:Math.round(right),
        clientWidth:e.clientWidth,scrollWidth:e.scrollWidth,minWidth:style.minWidth,
        whiteSpace:style.whiteSpace,display:style.display,overflowX:style.overflowX,
        ariaHidden:!!e.closest('[aria-hidden="true"]')
       }))
      }:undefined;
      if([...targets,...secondary].some(a=>!a.exists))findings.push('missing-local-target');
      if(href&&!document.getElementById(href))findings.push('route-fragment-needs-review');
      if(menus.length>1)findings.push('multiple-local-menus');
      const managedMenus=menus.filter(m=>m.matches('.gce-section-menu,.gce-legacy-mobile-menu,.layout>.contents:has(>details)'));
      for(const menu of managedMenus){
       const disclosure=menu.matches('details')?menu:menu.querySelector(':scope > details');
       if(!disclosure||!disclosure.querySelector(':scope > summary')||disclosure.open!==(t.width>850||menu.matches('.gce-barrier-filter-menu')))findings.push('section-menu-default');
      }
      // Complex evidence pages should have an identifiable local navigation.
      if(!landing&&mains[0]&&[...mains[0].querySelectorAll('h2')].filter(visible).length>=5&&!menus.length)findings.push('long-page-no-local-menu');
      return {title:document.title,finalPath:location.pathname+location.search+location.hash,heading:h1.map(h=>h.innerText.slice(0,200)),language:document.documentElement.lang,menus:menus.map(m=>({className:String(m.className),links:m.querySelectorAll('a[href^="#"]').length,position:getComputedStyle(m).position})),targets,findings,overflowDetails,identityDetails};
     },{localSelectors,t:rendered,prefix,aranAccessibilityPassed});
     results.push({...t,status:response?.status(),...result,errors});
    }catch(e){results.push({...t,findings:['load-failed'],error:String(e.message).slice(0,300)});}
    finally{await page.close();}
   }
  }finally{await ctx.close();}
 }
 try{await Promise.all(Array.from({length:5},()=>worker()));}
 finally{await browser.close();server.close();}
 results.sort((a,b)=>a.route.localeCompare(b.route)||a.lang.localeCompare(b.lang)||a.width-b.width);
 const counts={};for(const r of results)for(const f of r.findings||[])counts[f]=(counts[f]||0)+1;
 const report={directoryEntries:pageRoutes.length,additionalTrackedPages:extra.length,attempts:results.length,verifiedWithoutFindings:results.filter(r=>!r.findings.length&&r.status===200&&!r.errors?.length).length,counts,results};
 fs.writeFileSync(process.argv[2]||'site-outline-report.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({...report,results:undefined}));
 for(const r of results.filter(r=>r.findings.length||r.errors?.length||r.status!==200))console.log(r.route,r.lang,r.width,r.status||'',r.findings.join(','),r.errors?.join('; ')||r.error||'');
 for(const r of results.filter(r=>r.overflowDetails))console.log('Overflow details',r.route,r.lang,r.width,JSON.stringify(r.overflowDetails));
 for(const r of results.filter(r=>r.identityDetails))console.log('Identity details',r.route,r.lang,r.width,JSON.stringify(r.identityDetails));
 // Fail if any rendered route has an exception; do not equate a generated report with verification.
 if(results.length!==tasks.length||report.verifiedWithoutFindings!==results.length)process.exitCode=1;
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
