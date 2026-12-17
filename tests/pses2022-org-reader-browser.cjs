'use strict';
const A=require('node:assert/strict'),F=require('node:fs/promises'),P=require('node:path');
const {chromium}=require('playwright');
const B=new URL(process.env.TEST_BASE||'http://127.0.0.1:48777/');
const K='data/pses-2022-23-equity-2026-12/';
const M=K+'reader-orgs/';
const json=async path=>JSON.parse(await F.readFile(P.join(__dirname,'..',M,path),'utf-8'));
const csvify=s=>'"'+String(s??'').replace(/"/g,'""')+'"';
const norm=s=>s.trim().replaceAll(/\s+/g,' ');
const numeric=s=>Number(s.replace(/[\s,%]/g,''));
const loc=(page,sel)=>page.locator('#pses-2022-23-equity '+sel);
const rows=page=>loc(page,'tbody tr');
const count=page=>loc(page,'.gce-wv-meta');
const choice=(page,s)=>loc(page,'select[id$="-'+s+'"]');
const wait=async(f,m)=>{for(let i=0;i<100;i++){if(await f())return;await new Promise(r=>setTimeout(r,30));}throw Error(m);};
(async()=>{
 const index=await json('index.json');
 const b=await chromium.launch({headless:true,chromiumSandbox:true,executablePath:process.env.CHROME});
 try{
 for(const lang of ['en','fr'])for(const width of [390,1280]){
  const ctx=await b.newContext({viewport:{width,height:850},acceptDownloads:true});
  const p=await ctx.newPage(), requested=[], bugs=[];
  p.on('request',r=>{const u=new URL(r.url());if(u.pathname.includes('/reader-orgs/'))requested.push(u.pathname.split('/').at(-1));});
  p.on('pageerror',e=>bugs.push(e.message));
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===B.origin?r.continue():r.abort());
  await p.goto(new URL('public-service-employee-survey/index.html?lang='+lang+'#pses-2022-23-equity',B).href);
  await choice(p,'view').waitFor();
  A.deepEqual(requested,[]);
  A.equal(await loc(p,'a[download]').count(),1);
  A.ok((await loc(p,'a[download]').getAttribute('href')).endsWith(K+'pses-2022-23-ee-subgroups-fps.csv'));
  await choice(p,'view').selectOption('1');
  await wait(async()=>await rows(p).count()>1,'first shard render');
  A.equal(await choice(p,'f1').locator('option').count(),69);
  A.equal(await choice(p,'f1').locator('option[value=__all__]').count(),1);
  A.equal(requested.length,2);
  await choice(p,'f1').selectOption('__all__');
  A.match(await loc(p,'.gce-wv-note').first().innerText(),lang==='fr'?/3 733 résultats sélectionnés/:/3,733 selected results/);
  await choice(p,'f2').selectOption('__all__');
  await loc(p,'input[type=search]').fill('Q64');
  A.match(await count(p).innerText(),/421/);
  const allSearch=loc(p,'button[id$="-dl"]'); await allSearch.focus();
  const [oldExport]=await Promise.all([p.waitForEvent('download'),p.keyboard.press('Enter')]);
  const csv=(await F.readFile(await oldExport.path(),'utf-8')).split('\r\n').slice(1);
  A.equal(csv.length,421);
  A.ok(csv.every(l=>l.includes('Q64')));
  A.ok(csv.some(l=>l.includes(lang==='fr'?'Services aux autochtones Canada':'Indigenous Services Canada')));
  A.equal(requested.length,2);
  await loc(p,'input[type=search]').fill('');
  for(const id of ['17','86']){
   const org=index.organizations.find(a=>a[0]===id);
   await choice(p,'f1').selectOption(org[1]);
   const shard=await json(id+'.json');
   const desiredGroup=shard.groups.NA[0];
   await wait(async()=>await choice(p,'f2').locator('option').evaluateAll(es=>es.map(e=>e.value)).then(a=>a.includes(desiredGroup)),'organization switch did not render exact group');
   await choice(p,'f2').selectOption(desiredGroup);
   const matched=shard.rows.filter(r=>r[0]==='NA');
   await wait(async()=>norm(await count(p).innerText()).includes(' '+matched.length+' '),'filter count');
   const values=await rows(p).evaluateAll(rs=>rs.map(row=>Array.from(row.cells).map(c=>c.innerText)));
   const l=lang==='fr'?1:0;
   A.deepEqual(values.map(v=>v.slice(4,6).map(numeric)),matched.slice(0,values.length).map(r=>r.slice(2)));
   A.ok(values.some(v=>v[2].includes('Q48')&&numeric(v[4])===(id==='17'?65:66)));
   A.equal(await loc(p,'.gce-wv-bars').count(),0);
   const full=loc(p,'a[download]');
   A.equal(await full.count(),1);
   A.ok((await full.getAttribute('href')).endsWith(K+'pses-2022-23-ee-subgroups-by-department.csv'));
   const source=loc(p,'a[href*="a534300a"]');
   A.equal(await source.count(),1);
   A.ok((await source.getAttribute('href')).includes(lang==='fr'?'ouvert.canada.ca/data/fr/':'open.canada.ca/data/en/'));
   const button=loc(p,'button[id$="-dl"]'); await button.focus();
   const [d]=await Promise.all([p.waitForEvent('download'),p.keyboard.press('Enter')]);
   const bytes=await F.readFile(await d.path(),'utf-8');
   const expected=matched.map(([code,q,percent,base])=>[
     org[1+l],shard.groups[code][l],q+(l?' : ':': ')+index.questions[q][l],index.questions[q][2+l],percent,base,org[3]
   ].map(csvify).join(','));
   A.deepEqual(bytes.split('\r\n').slice(1),expected);
  }
  A.equal(requested.length,4);
  A.ok(requested.slice(-2).join(',')==='17.json,86.json');
  A.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  A.deepEqual(bugs,[]);
  await choice(p,'view').selectOption('0');
  A.ok((await loc(p,'a[download]').getAttribute('href')).endsWith(K+'pses-2022-23-ee-subgroups-fps.csv'));
  console.log('pass',lang,width,'68 orgs + retained cross-org subset, lazy index + 3 single shards, retained federal view, exact Q48 for both source halves, two keyboard CSVs, no wide overflow');
  await ctx.close();
 }
 // Hold the optional index indefinitely until both national visits completed.
 {
  const ctx=await b.newContext({viewport:{width:390,height:850}});
  const p=await ctx.newPage(), requests=[];
  let started,release;
  const intercepted=new Promise(r=>started=r), stalled=new Promise(r=>release=r);
  await ctx.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin!==B.origin)return r.abort();
   if(u.pathname.endsWith('/reader-orgs/index.json')){
    requests.push(u.pathname);
    started(); await stalled;
   }
   return r.continue();
  });
  try{
   await p.goto(new URL('public-service-employee-survey/index.html?lang=en',B).href);
   await choice(p,'view').waitFor({timeout:3000});
   A.deepEqual(requests,[]);
   A.ok((await loc(p,'a[download]').getAttribute('href')).endsWith(K+'pses-2022-23-ee-subgroups-fps.csv'));
   await choice(p,'view').selectOption('1');
   await intercepted;
   A.equal(await choice(p,'view').evaluate(e=>e===document.activeElement),true);
   A.equal(await count(p).innerText(),'Loading results…');
   A.equal(await rows(p).count(),0);
   A.equal(await loc(p,'button[id$="-dl"]').count(),0);
   await choice(p,'f1').selectOption('__all__');
   A.ok(await rows(p).count()>=1);
   A.equal(requests.length,1);
   await choice(p,'view').selectOption('0');
   A.ok(await rows(p).count()>=1);
   A.ok((await loc(p,'a[download]').getAttribute('href')).endsWith(K+'pses-2022-23-ee-subgroups-fps.csv'));
   await choice(p,'view').selectOption('1');
   await choice(p,'f1').selectOption('__all__');
   await choice(p,'f2').selectOption('__all__');
   const query=loc(p,'input[type=search]');
   await query.fill('Q64');
   const completed=p.waitForResponse(r=>r.url().endsWith('/reader-orgs/index.json'));
   release();
   await completed;
   A.match(await count(p).innerText(),/421/);
   A.equal(await query.inputValue(),'Q64');
   A.equal(await query.evaluate(e=>e===document.activeElement),true);
   const loaded=await p.evaluate(()=>performance.getEntriesByType('resource').map(x=>x.name).filter(s=>s.includes('/reader-orgs/')));
   A.ok(loaded.every(u=>u.endsWith('/index.json')));
   await query.fill('');
   await choice(p,'f1').selectOption('Indigenous Services Canada');
   await wait(async()=>await rows(p).count()>1,'selected scope after delayed index');
   A.equal(requests.length,1);
   A.equal(await choice(p,'f1').evaluate(e=>e===document.activeElement),true);
   console.log('pass stalled index: national and combined subset independent; settlement leaves cross-org search and focus intact');
  }finally{release();await ctx.close();}
 }
 for(const fail of ['index','17','tamper-17']){
  const ctx=await b.newContext({viewport:{width:390,height:850}});
  const p=await ctx.newPage();
  await ctx.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin!==B.origin)return r.abort();
   if(fail==='tamper-17'&&u.pathname.endsWith('/17.json')){
    const altered=await json('17.json');
    altered.rows[0][2]=0;
    return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(altered)});
   }
   if(u.pathname.endsWith('/'+fail+'.json'))return r.fulfill({status:503,body:'fixture unavailable'});
   return r.continue();
  });
  await p.goto(new URL('public-service-employee-survey/index.html?lang=en',B).href);
  await choice(p,'view').selectOption('1');
  if(fail!=='index') await choice(p,'f1').selectOption('Indigenous Services Canada');
  await wait(async()=>/did not load/.test(await count(p).innerText()),'explicit unavailable message');
  A.equal(await rows(p).count(),0);
  A.equal(await loc(p,'button[id$="-dl"]').count(),0);
  A.ok((await loc(p,'a[download]').getAttribute('href')).endsWith(K+'pses-2022-23-ee-subgroups-by-department.csv'));
  await choice(p,'f1').selectOption('__all__');
  A.ok(await rows(p).count()>1);
  A.match(await loc(p,'.gce-wv-note').first().innerText(),/3,733 selected results/);
  A.equal(await loc(p,'button[id$="-dl"]').count(),1);
  console.log('pass unavailable',fail,'individual fail-closed; complete exact CSV and labelled cross-org subset remain');
  await ctx.close();
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
