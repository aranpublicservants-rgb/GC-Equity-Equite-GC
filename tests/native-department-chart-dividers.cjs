'use strict';
const A=require('node:assert/strict'), {chromium}=require('playwright');
const live=process.env.GCE_TEST_LIVE_BASE, base=live||'http://127.0.0.1:8362/';
const groups={
  'dnd/':['trend','benchmark','experience','accommodation','staffing','caf','fte'],
  'dfo/':['trend','benchmark','experience','accommodation','staffing','fte'],
  'isc/equity-explorer/':['trend','benchmark','experience','accommodation','staffing','fte']
};
const dndHeadings={
 en:{trend:'dnd-sub-2',benchmark:'dnd-sub-3',experience:'dnd-sub-5',accommodation:'dnd-sub-8',staffing:'dnd-sub-10',caf:'dnd-sub-13',fte:'dnd-sub-23'},
 fr:{trend:'dnd-sub-27',benchmark:'dnd-sub-28',experience:'dnd-sub-30',accommodation:'dnd-sub-33',staffing:'dnd-sub-35',caf:'dnd-sub-38',fte:'dnd-sub-48'},
};
const red=['2px','solid','rgb(178, 56, 68)'];
const border=e=>{const s=getComputedStyle(e);return [s.borderTopWidth,s.borderTopStyle,s.borderTopColor];};
(async()=>{const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM,...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
try{
 for(const [route,keys] of Object.entries(groups))for(const lang of ['en','fr'])for(const width of [390,1280]){
  const p=await b.newPage({viewport:{width,height:850},ignoreHTTPSErrors:!!live});
  try{
   if(live)p.on('response',r=>{if(r.status()===429&&new URL(r.url()).host===new URL(live).host){console.error('HTTP 429',r.url(),r.headers()['retry-after']);process.exit(29);}});
   const response=await p.goto(new URL(route+'?lang='+lang,base).href,{waitUntil:'load'});
   A.equal(response.status(),200);
   await p.waitForFunction(l=>document.documentElement.lang.startsWith(l),lang);
   if(route==='dfo/'){
    const detail=p.locator('[data-dfo-master="'+lang+'"]');
    await detail.waitFor({state:'visible'});
    A.equal(await detail.getAttribute('aria-expanded'),'false');
    await detail.click();
    A.equal(await detail.getAttribute('aria-expanded'),'true');
   }
   const cards=p.locator('.evidence-chart[data-lang="'+lang+'"]');
   A.deepEqual(await cards.evaluateAll(ns=>ns.map(n=>n.dataset.chart)),keys);
   const cardFor=key=>route==='dnd/'
    ? cards.and(p.locator('[data-chart="'+key+'"]'))
    : cards.filter({has:p.locator('#chart-'+key+'-'+lang)});
   for(const key of keys){
    const card=cardFor(key);
    if(route==='dnd/'){
     const id=dndHeadings[lang][key];
     A.equal(await card.count(),1,lang+key+' unique chart');
     A.equal(await card.locator(':scope > h3#'+id).count(),1,lang+key+' authored heading');
     A.equal(await p.locator('#'+id).count(),1,lang+key+' unique bookmark');
     A.equal(await card.getAttribute('aria-labelledby'),id,lang+key+' chart heading relationship');
    }
    const plot=card.locator('.chart-plot');
    await plot.locator('svg[role="img"],.bar-line').first().waitFor({state:'visible',timeout:16000});
    A.deepEqual(await card.evaluate(border),red,route+lang+key+' open red separator');
   }
   const trend=cardFor('trend');
   const select=trend.locator('.chart-controls select').first();
   const first=await select.inputValue(),opts=await select.locator('option').evaluateAll(os=>os.map(o=>o.value));
   const second=opts.find(v=>v!==first);
   A.ok(second,route+lang+' trend has another group');
   await select.selectOption(second);
   A.equal(await select.inputValue(),second);
   await trend.locator('.chart-plot svg[role="img"]').waitFor({state:'visible'});
   A.deepEqual(await trend.evaluate(border),red,route+lang+' filtered trend');
   await trend.locator('.chart-views').getByRole('button',{name:lang==='fr'?'Tableau':'Table',exact:true}).click();
   A.equal(await trend.locator('.chart-plot').isVisible(),false);
   A.ok(await trend.locator('.chart-table table').isVisible());
   A.notDeepEqual(await trend.evaluate(border),red,'no chart divider on table-only view');
   const both=route!=='isc/equity-explorer/';
   await trend.locator('.chart-views').getByRole('button',{name:lang==='fr'?(both?'Les deux':'Graphique'):(both?'Both':'Chart'),exact:true}).click();
   A.ok(await trend.locator('.chart-plot').isVisible());
   A.equal(await trend.locator('.chart-table table').isVisible(),both);
   A.deepEqual(await trend.evaluate(border),red,'red divider restored when the chart returns');
   console.log('PASS native open chart dividers, group filter and display modes:',route,lang,width,keys.length);
  }finally{await p.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});

