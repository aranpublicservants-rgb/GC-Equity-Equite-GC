'use strict';
const A=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const live=process.env.GCE_TEST_LIVE_BASE;
const base=live||'http://127.0.0.1:8398/';
async function inspect(chart,table,locale,series,tableCols,wideRows){
 await chart.waitFor();
 const summary=await chart.evaluate(c=>({
  red:getComputedStyle(c).borderTopColor,
  ticks:[...c.querySelectorAll('.isc-branch-ticks span')].map(n=>n.textContent),
  labels:[...c.querySelectorAll('.isc-branch-legend li')].map(n=>n.textContent),
  rows:[...c.querySelectorAll('.isc-branch-rows > li')].map(r=>[
   r.querySelector('.isc-branch-name').textContent,
   ...Array.from(r.querySelectorAll('.isc-branch-line'),l=>[l.querySelector('.isc-branch-reading').textContent,l.querySelector('.isc-branch-bar')?.style.width??null])
  ])
 }));
 A.equal(summary.red,'rgb(179, 45, 57)');
 A.equal(summary.labels.length,series);
 A.deepEqual(summary.ticks,['0 %','25 %','50 %','75 %','100 %']);
 A.ok(summary.rows.length>0&&summary.rows.length<=11);
 const rows=wideRows?await table.locator('tbody').evaluateAll(ns=>ns.map(body=>{
  const affirmative=Array.from(body.closest('table').tHead.rows[0].cells).findIndex(c=>/Affirmative/i.test(c.textContent));
  const first=body.rows[0],next=body.rows[1];
  return [first.cells[0].textContent.trim(),first.cells[affirmative].textContent.trim(),next.cells[affirmative-1].textContent.trim()];
 })):await table.locator('tbody tr').evaluateAll(ns=>ns.map(n=>Array.from(n.cells,c=>c.textContent.trim())));
 A.equal(rows.length,summary.rows.length);
 for(let i=0;i<rows.length;i++){
  A.equal(summary.rows[i][0],rows[i][0]);
  for(let j=0;j<series;j++){
   const expected=rows[i][tableCols[j]];
   const m=expected.match(/^(\d+(?:[.,]\d+)?)(?:\s*%|$)/);
   const value=m?Number(m[1].replace(',','.')):null;
   const [label,width]=summary.rows[i][j+1];
   if(value===null){
    A.equal(width,null,'suppressed or unavailable cannot be drawn as zero');
    // H04: a suppressed or no-respondent row keeps the same label as its table cell; anything else is not published.
    const stateLabels=locale==='fr'?['Supprimé','0 répondant • Sans objet']:['Suppressed','0 respondents • Not applicable'];
    A.equal(label,stateLabels.includes(expected)?expected:(locale==='fr'?'Non publié':'Not published'));
   }else{
    A.equal(width,value+'%');
    A.equal(Number(label.replace('%','').trim().replace(',','.')),value);
   }
  }
 }
 A.ok(await chart.evaluate(n=>[...n.querySelectorAll('li,strong')].every(x=>x.scrollWidth<=x.clientWidth+1)),'bars and branch names fit without overflow');
 return summary;
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined,...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 try{
 for(const lang of ['en','fr'])for(const width of [390,1280]){
  const p=await browser.newPage({viewport:{width,height:800},acceptDownloads:true,ignoreHTTPSErrors:!!live});
  if(live)p.on('response',r=>{if(r.status()===429&&new URL(r.url()).host===new URL(base).host){console.error('HTTP 429',r.url(),r.headers()['retry-after']);process.exit(29);}});
  const fr=lang==='fr';
  for(const target of ['parent','black','disability','racialized']){
   const paths={parent:'isc/',black:'isc/black-employees/',disability:'isc/employees-with-disabilities/',racialized:'isc/racialized-employees/'};
   const anchor=target==='parent'&&fr?'unites':'branches';
   const suffix='?lang='+lang+'#'+anchor;
   A.equal((await p.goto(new URL(paths[target]+suffix,base).href)).status(),200);
   const host=p.locator('#'+anchor);
   if(target==='parent'){
    const overview=p.locator('#branch-results');
    await overview.scrollIntoViewIfNeeded();
    const question=overview.locator('#gce-branch-question'),group=overview.locator('#gce-branch-group');
    await question.waitFor();
    A.match(await question.locator('option:checked').textContent(),/Question 65/);
    A.equal(await group.locator('option').count(),9);
    await group.selectOption('Black');
    const chart=overview.locator('figure.isc-branch-compare'),table=overview.locator('#gce-branch-output > .table-scroll table');
    const state=await inspect(chart,table,lang,2,[1,2],true);
    A.equal(state.rows.length,11);
    A.deepEqual(state.rows.map(r=>r[1][1]).filter(Boolean).sort(),['16%','21%','9%']);
    const dl=p.waitForEvent('download');
    await overview.getByRole('button',{name:fr?'Télécharger cette comparaison (CSV)':'Download this comparison (CSV)',exact:true}).click();
    const file=await dl;
    A.equal(file.suggestedFilename(),'isc-branches-Q65-'+lang+'.csv');
    A.match(await fs.readFile(await file.path(),'utf8'),/,"21","25"/);
    const unit=overview.locator('#gce-branch-unit');
    await unit.selectOption('209');
    A.equal((await inspect(chart,table,lang,2,[1,2],true)).rows.length,1);
    await overview.locator('#gce-branch-view').selectOption('heatmap');
    A.equal(await chart.count(),0);
    A.ok(await overview.locator('table').first().isVisible());
    A.equal(await p.locator('[aria-labelledby="'+anchor+'"] a[href$="#branches"]:visible').count(),3);
   }else{
    const chart=host.locator('figure.isc-branch-compare');
    if(target==='black'){
     const table=host.locator('table');
     const state=await inspect(chart,table,lang,1,[1]);
     A.deepEqual(state.rows.map(r=>r[1][1]).filter(Boolean).sort(),['16%','21%','9%']);
     await p.locator('#branch-answer').selectOption('1');
     await inspect(chart,table,lang,1,[1]);
    }else if(target==='disability'){
     await inspect(chart,host.locator('[data-branch-question]:visible table'),lang,2,[1,2]);
     await p.locator('#branch-question').selectOption('Q87');
     await inspect(chart,host.locator('[data-branch-question]:visible table'),lang,2,[1,2]);
     await p.locator('#lang').evaluate(n=>n.click());
     await inspect(chart,host.locator('[data-branch-question]:visible table'),fr?'en':'fr',2,[1,2]);
    }else{
     const table=p.locator('#branch-table table');
     await inspect(chart,table,lang,2,[1,3]);
     await p.locator('#b-sort').selectOption('gap');
     await inspect(chart,table,lang,2,[1,3]);
    }
   }
   A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),target+' fits viewport');
   if(target==='black'||target==='disability'||target==='racialized')A.equal(await p.locator('figure.isc-branch-compare .isc-branch-rows > li').count(),11);
   if(process.env.ISC_CHART_SCREENSHOT&&target==='disability'&&width===390&&lang==='en')
    await p.locator('figure.isc-branch-compare').screenshot({path:process.env.ISC_CHART_SCREENSHOT});
   console.log('PASS ISC branch comparison:',target,lang,width);
  }
  await p.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
