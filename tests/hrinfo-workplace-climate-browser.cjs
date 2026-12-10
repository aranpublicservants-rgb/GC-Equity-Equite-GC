'use strict';
const A=require('node:assert/strict'),F=require('node:fs/promises'),C=require('node:crypto'),P=require('node:path'),{chromium}=require('playwright');
const base=new URL(process.env.TEST_BASE||'http://127.0.0.1:48779/');
const dataPath='data/pses-2024-gc-0080-workplace-climate/';
const sha=x=>C.createHash('sha256').update(x).digest('hex');
const n=s=>Number(s.replace(/[\s%,]/g,''));
const source='https://www.canada.ca/content/dam/tbs-sct/documents/datasets/pses-2024/HRINFO.csv';
const field=s=>'"'+String(s).replaceAll('"','""')+'"';
async function enterDownload(p,el){
  await el.focus();
  const [d]=await Promise.all([p.waitForEvent('download'),p.keyboard.press('Enter')]);
  return [await F.readFile(await d.path()),d.suggestedFilename()];
}
(async()=>{
 const data=JSON.parse(await F.readFile(P.join(__dirname,'..',dataPath,'workplace-climate.json'),'utf8'));
 const csvSha='461862f9811ac2a4a25329be40de15f50ad381c50ab0726f02ecde753ca63ac1';
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME,chromiumSandbox:true});
 try{
 for(const lang of ['en','fr'])for(const width of [320,390,1280]){
  const c=await b.newContext({viewport:{width,height:860},acceptDownloads:true});
  const p=await c.newPage(),requests=[],bugs=[];
  p.on('request',r=>{if(r.url().includes(dataPath)&&r.url().endsWith('.json'))requests.push(r.url());});
  p.on('pageerror',e=>bugs.push(e.message));
  await c.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
  const id=lang+'-hrinfo-workplace', active=p.locator('#'+id), twin=p.locator('#'+(lang==='en'?'fr':'en')+'-hrinfo-workplace');
  const url=new URL('barrier-comparisons/index.html?lang='+lang+'#'+id,base);
  A.equal((await p.goto(url.href)).status(),200);
  const q=active.locator('select'),search=active.locator('input[type=search]'), status=active.locator('[role=status]');
  await q.waitFor();
  A.equal(await active.isVisible(),true); A.equal(await twin.isVisible(),false);
  A.equal(await q.locator('option').count(),9);
  A.equal(await q.inputValue(),'Q24');
  A.equal(await active.locator('tbody tr').count(),18);
  A.match(await status.innerText(),/18.*202/);
  A.equal(await active.locator('.gce-local-table-tools,canvas,svg').count(),0);
  const nav=p.locator('.bc-nav [href="#'+id+'"]');
  A.equal(await nav.count(),1);
  await nav.focus();await p.keyboard.press('Enter');
  A.equal(await active.evaluate(e=>e===document.activeElement),true);
  const old=p.locator('#'+lang+'-pses-recourse-by-position-language');
  A.equal(await old.locator('tbody tr').count(),5);
  A.deepEqual(await old.locator('tbody tr td').allTextContents().then(a=>a.map(n)),[49,81245,51,76875,51,4930,56,16605,47,6150]);
  A.equal(await active.locator('a[href="'+source+'"]').count(),1);
  const wf=p.locator('#wave2-pses select[id$="-view"]');
  await wf.waitFor();
  A.equal(await wf.locator('option').count(),4);
  await q.selectOption('Q42');
  A.equal(await active.locator('#'+id+'-wording').innerText(),data.questions.Q42.wording[lang==='fr'?1:0]);
  await search.fill('Indigenous Services Canada');
  A.equal(await active.locator('tbody tr').count(),3);
  A.deepEqual(await active.locator('tbody td').allTextContents().then(a=>a.filter((_,i)=>i%3!==0).map(n)),[52,170,43,1135,47,3045]);
  A.equal(await search.evaluate(e=>e===document.activeElement),true);
  const [subset,name]=await enterDownload(p,active.locator('button').first());
  A.equal(name,'pses-2024-hrinfo-q42.csv');
  const expected=data.questions.Q42.rows.filter(r=>r[0]==='17').map(([org,g,pct,count])=>[2024,'GC-0080',org,...data.organizations[org],g,...data.groups[g],'Q42',...data.questions.Q42.wording,pct,count,source].map(field).join(','));
  A.deepEqual(subset.toString('utf8').trimEnd().split('\r\n').slice(1),expected);
  await q.selectOption('Q24'); await search.fill(lang==='fr'?'Commission canadienne des grains':'Canadian Grain Commission');
  A.equal(await active.locator('tbody tr').count(),2);
  A.equal(await active.locator('tbody tr').filter({hasText:/Executives|Cadres supérieurs/}).count(),0);
  await search.fill('does not exist');
  A.equal(await active.locator('tbody tr').count(),0);
  A.match(await status.innerText(),lang==='fr'?/Aucun résultat publié/:/No published results/);
  A.equal(await active.locator('button').first().isDisabled(),true);
  await search.fill('');
  await active.locator('button').nth(1).click();
  A.equal(await active.locator('tbody tr').count(),54);
  A.equal(await status.evaluate(e=>e===document.activeElement),true);
  if (lang==='en'&&width===1280) {
    const more=active.locator('button').nth(1);
    for(let i=0;i<6&&await more.isVisible();i++)await more.click();
    A.equal(await active.locator('tbody tr').count(),202);
    A.equal(await more.isVisible(),false);
    const [all,name]=await enterDownload(p,active.locator('a[download]'));
    A.equal(name,'workplace-climate.csv');A.equal(sha(all),csvSha);
  }
  A.equal(requests.length,1);
  A.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  A.deepEqual(bugs,[]);
  console.log('pass',lang,width,'nine questions, exact two scopes, keyboard CSV, retained Q42/national panels, no extra menus or overflow');
  await c.close();
 }
 const c=await b.newContext();
 await c.route('**/*',r=>{
   if(r.request().url().endsWith(dataPath+'workplace-climate.json'))return r.fulfill({status:503,body:'fixture unavailable'});
   return new URL(r.request().url()).origin===base.origin?r.continue():r.abort();
 });
 const p=await c.newPage();
 await p.goto(new URL('barrier-comparisons/index.html?lang=en#en-hrinfo-workplace',base).href);
 const m=p.locator('#en-hrinfo-workplace');
 await m.getByText('The results did not load.',{exact:false}).waitFor();
 A.equal(await m.locator('table').count(),0);
 A.equal(await m.locator('button').count(),0);
 A.equal(await m.locator('a[download]').count(),1);
 console.log('pass failed dataset: no stale table or filtered download; original scoped and publisher CSV links remain');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
