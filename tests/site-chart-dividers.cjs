const A=require('node:assert/strict'),{chromium}=require('playwright'),path=require('node:path');
const live=process.env.GCE_TEST_LIVE_BASE||process.env.GCE_TEST_BASE_URL||'http://127.0.0.1:8362/';
const cases=[
 ['communities/indigenous/','en','#repChart,#subChart,#cmpChart',3],
 ['women-femmes/','en','.chartfig:has(svg.chart[role="img"])',1],
 ['women-femmes/','fr','.chartfig:has(svg.chart[role="img"])',1],
 ['racialized-executives/','en','.trend-panel:has(svg[role="img"])',1],
 ['racialized-executives/','fr','.trend-panel:has(svg[role="img"])',1],
 ['dfo/','en','.dfo-snapshot-card',3],
 ['dfo/','fr','.dfo-snapshot-card',3]
];
(async()=>{const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM,...(live.startsWith('https:')&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
let idx=0;const pairs=cases.flatMap(x=>[390,1280].map(w=>[...x,w]));
try{await Promise.all(Array.from({length:3},async()=>{while(idx<pairs.length){const [r,l,q,n,w]=pairs[idx++],p=await b.newPage({ignoreHTTPSErrors:true,viewport:{width:w,height:850}});
try{if(process.env.GCE_TEST_CSS_OVERLAY)await p.route(u=>u.pathname.endsWith('/gc-shared-shell.css'),a=>a.fulfill({path:path.resolve(process.env.GCE_TEST_CSS_OVERLAY),contentType:'text/css'}));
await p.goto(live+r+'?lang='+l,{waitUntil:'domcontentloaded',timeout:25000});
if(r==='dfo/'){
 await p.locator('#lang-'+l+' [data-dfo-result] > table').waitFor();
 const master=p.locator('#lang-'+l+' [data-dfo-master]');
 A.equal(await master.getAttribute('aria-expanded'),'false');
 A.equal(await p.locator('#lang-'+l+' .dfo-evidence-snapshot').isVisible(),false);
 await master.click();
 A.equal(await master.getAttribute('aria-expanded'),'true');
}
await p.waitForFunction(({q,n})=>[...document.querySelectorAll(q)].filter(e=>e.getBoundingClientRect().height>1).length>=n,{q,n},{timeout:18000});
const result=await p.locator(q).evaluateAll(items=>items.filter(e=>e.getBoundingClientRect().height>1).map(e=>{const s=getComputedStyle(e);return [s.borderTopWidth,s.borderTopStyle,s.borderTopColor]}));
A.ok(result.every(([width,style,color])=>{const [r,g,b]=(color.match(/\d+/g)||[]).map(Number);return parseInt(width)>=1&&style==='solid'&&r-g>=45&&r-b>=30}),JSON.stringify({r,l,w,result}));
console.log('PASS',r,l,w,result.length);}finally{await p.close();}}}));}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
