'use strict';
const A=require('node:assert/strict'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
const official='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const local=process.env.TEST_BASE,base=new URL(local||official);
if(local)A.equal(base.hostname,'127.0.0.1');
else A.match(process.env.EXPECTED_HTML_GIT||'',/^[0-9a-f]{40}$/);
const rgb=s=>(String(s).match(/[\d.]+/g)||[]).map(Number);
const opaque=s=>{const x=rgb(s);return x.length===3||(x.length===4&&x[3]===1);};
const lum=s=>rgb(s).slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((z,v,i)=>z+v*[.2126,.7152,.0722][i],0);
const contrast=(fore,back)=>{A.ok(opaque(fore)&&opaque(back),fore+' on '+back);const a=lum(fore),b=lum(back);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);};
const hash=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const rows={en:['44.4%','69%'],fr:['44,4%','69%']};
const strip=s=>String(s).replace(/\s+/g,'');
let limited=false,reject429,b;
const halted=new Promise((_,reject)=>reject429=reject);
(async()=>{
 try{
 b=await chromium.launch({headless:true,chromiumSandbox:true,executablePath:process.env.CHROME,...(!local&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 await Promise.race([halted,(async()=>{
 for(const lang of ['en','fr'])for(const width of [390,1280])for(const os of (local?['dark','light']:['dark'])){
  A.ok(!limited);
  const c=await b.newContext({viewport:{width,height:844},colorScheme:os,isMobile:width===390,hasTouch:width===390,acceptDownloads:true});
  c.on('response',r=>{if(!limited&&r.status()===429&&new URL(r.url()).origin===base.origin){limited=true;console.error(JSON.stringify({status:429,retryAfter:r.headers()['retry-after']??null,url:r.url()}));reject429(Error('Same-origin 429: remaining cases stopped'));void b.close().catch(()=>{});}});
  try{
   await c.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===base.origin&&u.pathname.startsWith(base.pathname)?r.continue():r.abort()});
   const page=await c.newPage(),id=lang+'-rep-w',q42=lang+'-pses-recourse-by-position-language';
   const r=await page.goto(new URL('barrier-comparisons/index.html?lang='+lang+'#'+id,base).href,{waitUntil:'load',timeout:45000});
   A.equal(r.status(),200);A.equal(new URL(page.url()).hash,'#'+id);
   if(process.env.EXPECTED_HTML_GIT)A.equal(hash(await r.body()),process.env.EXPECTED_HTML_GIT);
   const region=page.locator('#'+id),mode=page.locator('#gce-display-theme');
   await region.locator('button[data-bc-download="svg"]').waitFor({state:'visible'});
   A.equal(await mode.count(),1);A.equal(await mode.inputValue(),'light');
   const read=()=>page.evaluate(({id,q42})=>{
    const s=document.getElementById(id),q=document.getElementById(q42),thead=s.querySelector('thead'),th=thead.querySelector('th'),sort=th.querySelector('button');
    const C=e=>({fg:getComputedStyle(e).color,bg:getComputedStyle(e).backgroundColor});
    return {lang:document.documentElement.lang,scheme:getComputedStyle(document.documentElement).colorScheme,body:C(document.body),header:C(thead),th:C(th),sort:C(sort),buttons:[...s.querySelectorAll('.bc-actions button')].map(C),qHeader:C(q.querySelector('thead')),qBar:C(q.querySelector('.gce-q42-fill')),first:[...s.querySelector('tbody tr').cells].map(x=>x.textContent.trim()),q42Rows:[...q.querySelectorAll('tbody tr')].map(x=>x.cells[1].textContent),overflow:document.documentElement.scrollWidth>innerWidth+1};
   },{id,q42});
   const out=[];
   for(const theme of ['light','dark','contrast','light']){
    if((await mode.inputValue())!==theme){
     await mode.evaluate((e,t)=>{e.value=t;e.dispatchEvent(new Event('change',{bubbles:true}));},theme);
    }
    A.equal(await mode.inputValue(),theme);
    const d=await read();
    A.match(d.lang,new RegExp('^'+lang));A.equal(d.overflow,false);A.equal(d.buttons.length,3);
    A.deepEqual(d.first.slice(1,3).map(strip),rows[lang]);A.deepEqual(d.q42Rows.map(x=>Number(x.replace(/\D/g,''))),[49,51,51,56,47]);
    A.equal(d.scheme,theme==='dark'?'dark':'light only');
    const headerBg=opaque(d.th.bg)?d.th.bg:d.header.bg, sortBg=opaque(d.sort.bg)?d.sort.bg:headerBg;
    const hits=[contrast(d.header.fg,d.header.bg),contrast(d.th.fg,headerBg),contrast(d.sort.fg,sortBg),contrast(d.qHeader.fg,d.qHeader.bg),...d.buttons.map(x=>contrast(x.fg,x.bg))];
    A.ok(hits.every(x=>x>=4.5),JSON.stringify({theme,hits,d}));
    if(theme==='light'){
     A.equal(d.body.bg,'rgb(255, 255, 255)');A.equal(d.header.bg,'rgb(234, 243, 251)');A.equal(d.qHeader.bg,'rgb(234, 243, 251)');A.equal(d.qBar.bg,'rgb(45, 96, 153)');A.ok(d.buttons.every(x=>x.bg==='rgb(255, 255, 255)'));
    }
    if(theme==='dark'){A.equal(d.body.bg,'rgb(21, 38, 53)');A.equal(d.header.bg,'rgb(32, 60, 83)');}
    if(theme==='contrast'){A.equal(d.header.bg,'rgb(255, 255, 255)');A.equal(d.header.fg,'rgb(0, 0, 0)');}
    out.push({theme,minContrast:Math.min(...hits).toFixed(2)});
   }
   if(!local){
    const svg=region.locator('button[data-bc-download="svg"]');await svg.focus();const [file]=await Promise.all([page.waitForEvent('download'),page.keyboard.press('Enter')]);A.match(file.suggestedFilename(),/rep-w-chart\.svg$/);
   }
   console.log(JSON.stringify({mode:local?'local':'production',lang,width,os,display:out}));
  }finally{await c.close().catch(()=>{});}
 }
 })()]);
 }catch(e){console.error(e.stack);process.exitCode=limited?75:1;}finally{await b?.close().catch(()=>{});}
})();
