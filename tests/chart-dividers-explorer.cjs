const A=require('node:assert/strict'),{chromium}=require('playwright'),path=require('node:path');
const base=process.env.GCE_TEST_LIVE_BASE||process.env.GCE_TEST_BASE_URL||'http://127.0.0.1:8362/';
const groups=[
 ['flows','#flowChart'],['salary','#salBars'],['indigenous','#indSubChart'],
 ['demo','#demoMulti'],['groups','#grpIntro>.card'],['ex','#exBars']
];
(async()=>{const browser=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM,...(base.startsWith('https:')&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
const verify=async(p,q)=>{await p.waitForFunction(q=>[...document.querySelectorAll(q)].every(e=>e.getBoundingClientRect().height>3)&&document.querySelectorAll(q).length===q.split(',').length,q,{timeout:18000});
const results=await p.locator(q).evaluateAll(xs=>xs.map(e=>{const s=getComputedStyle(e);const [r,g,b]=s.borderTopColor.match(/\d+/g).map(Number);return {ok:parseInt(s.borderTopWidth)===2&&s.borderTopStyle==='solid'&&r-g>45&&r-b>30,id:e.id}}));
A.ok(results.every(x=>x.ok),p.url()+' '+JSON.stringify(results));};
try{await Promise.all([390,1280].flatMap(w=>['en','fr'].map(async l=>{const p=await browser.newPage({viewport:{width:w,height:850},ignoreHTTPSErrors:true});
try{if(process.env.GCE_TEST_CSS_OVERLAY)await p.route(u=>u.pathname.endsWith('/gc-shared-shell.css'),a=>a.fulfill({path:path.resolve(process.env.GCE_TEST_CSS_OVERLAY),contentType:'text/css'}));
const go=async u=>p.goto(new URL(u,base).href,{waitUntil:'domcontentloaded',timeout:28000});
await go('explorer.html?lang='+l+'#flows');
A.equal(await p.locator('#view-di,#diMedianChart,#diGapChart,#diDisparityChart').count(),0,'retired independent salary index must not render');
for(const [tab,q] of groups){await p.evaluate(tab=>{location.hash=tab;},tab);await verify(p,q);console.log('PASS explorer '+tab+' '+l+' '+w);}
await go('youth-and-students/?lang='+l);
const rule='figure:has(>svg.yap-chart[role="img"])'; const shown=p.locator(rule).filter({visible:true}); await shown.first().waitFor(); const width=await shown.evaluate(e=>getComputedStyle(e).borderTopWidth); A.equal(width,'2px');
console.log('PASS youth '+l+' '+w);
}finally{await p.close();}})));}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
