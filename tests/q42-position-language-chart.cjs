'use strict';
const A=require('node:assert/strict'),F=require('node:fs/promises'),C=require('node:crypto'),{chromium}=require('playwright');
const base=new URL(process.env.TEST_BASE||'http://127.0.0.1:48783/');
const norm=s=>s.trim().replaceAll(/\s+/g,' ');
const numeric=s=>Number(s.replace(/[\s%,]/g,''));
const sha=b=>C.createHash('sha256').update(b).digest('hex');
const data='data/pses-2024-gc-0072-q42-position-language.csv';
const old='data/pses-2024-gc-0072-meeting-language-choice.csv';
const src='https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/subset-6-sous-ensemble-6.csv';
const points=[49,51,51,56,47],bases=[81245,76875,4930,16605,6150];
const names={
 en:['Bilingual','Unilingual English','Unilingual French','Either English or French','Don’t know'],
 fr:['Bilingue','Unilingue anglais','Unilingue français','Anglais ou français','Ne sait pas']
};
async function file(p,l,name,digest){
 A.equal(await l.count(),1);await l.focus();
 const [d]=await Promise.all([p.waitForEvent('download'),p.keyboard.press('Enter')]);
 A.equal(d.suggestedFilename(),name);
 const content=await F.readFile(await d.path());
 A.equal(sha(content),digest);
 return content;
}
(async()=>{
 const b=await chromium.launch({headless:true,chromiumSandbox:true,executablePath:process.env.CHROME});
 try{for(const lang of ['en','fr'])for(const w of [320,390,1280]){
  const c=await b.newContext({viewport:{width:w,height:840},acceptDownloads:true});
  const p=await c.newPage(),bugs=[];
  await c.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
  p.on('pageerror',e=>bugs.push(e.message));
  const id=lang+'-pses-recourse-by-position-language', twin=(lang==='en'?'fr':'en')+'-pses-recourse-by-position-language';
  const u=new URL('barrier-comparisons/index.html?lang='+lang+'#'+id,base);
  A.equal((await p.goto(u.href,{waitUntil:'load'})).status(),200);
  const g=p.locator('#'+id),chart=g.locator('figure.gce-q42-plot'),caption=chart.locator('figcaption'),v=chart.locator('ul');
  A.equal(await g.isVisible(),true);A.equal(await p.locator('#'+twin).isVisible(),false);
  A.equal(await g.getAttribute('data-no-visual'),'');
  A.equal(await g.locator('figure').count(),1);A.equal(await g.locator('table').count(),1);
  A.equal(await v.getAttribute('aria-hidden'),'true');
  A.match(await caption.innerText(),lang==='fr'?/sans crainte de représailles/:/without fear of reprisal/);
  A.match(await chart.locator('p').first().innerText(),lang==='fr'?/nombre arrondi de réponses/:/rounded response counts/);
  A.deepEqual((await chart.locator('.gce-q42-name').allTextContents()).map(norm),names[lang]);
  A.deepEqual((await chart.locator('.gce-q42-val').allTextContents()).map(numeric),points);
  const widths=await chart.locator('.gce-q42-fill').evaluateAll(es=>es.map(e=>e.getBoundingClientRect().width/e.parentElement.getBoundingClientRect().width*100));
  widths.forEach((a,i)=>A.ok(Math.abs(a-points[i])<.15));
  const q=await g.locator('tbody tr').evaluateAll(es=>es.map(tr=>Array.from(tr.cells).map(td=>td.innerText)));
  A.deepEqual(q.map(row=>row[0]),names[lang]);
  A.deepEqual(q.map(row=>row.slice(1).map(numeric)),points.map((v,i)=>[v,bases[i]]));
  A.equal(await g.locator('.dv-widget,button,select,canvas,svg').count(),0);
  A.equal(await g.locator('a[href="'+src+'"]').count(),1);
  A.equal(await g.locator('a[href*="2024-25"][href^="https://www.canada.ca/'+lang+'/"]').count(),1);
  A.equal(await p.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1),true);
  const nav=p.locator('.bc-nav [href="#'+id+'"]');
  await nav.focus();await p.keyboard.press('Enter');A.equal(await g.evaluate(e=>e===document.activeElement),true);
  const themes=[['light','rgb(45, 96, 153)'],['dark','rgb(131, 181, 231)'],['contrast','rgb(0, 0, 0)']];
  for (const [theme,color] of themes){
    await p.evaluate(t=>{document.documentElement.dataset.theme=t;},theme);
    const fill=await chart.locator('.gce-q42-fill').evaluateAll(es=>es.map(e=>getComputedStyle(e).backgroundColor));
    A.deepEqual(fill,Array(5).fill(color));
  }
  const prev=p.locator('#'+lang+'-pses-meeting-language');
  A.deepEqual((await prev.locator('tbody td').allTextContents()).map(numeric),[82,81240,93,76910,90,4930,93,16625,88,6155]);
  await file(p,g.locator('a[download][href$="'+data+'"]'),'pses-2024-gc-0072-q42-position-language.csv','5e5917ec8cd2ac48acf2750b47e9744c1f2d8235f5b9f7fbd8f55eca275fa5f6');
  await file(p,prev.locator('a[download][href$="'+old+'"]'),'pses-2024-gc-0072-meeting-language-choice.csv','876096fb730635e50a93bc5ee0ce5ca173732ecfbef24090cdc5495b45e6694c');
  const asset='gc-0072-q42-position-language-'+lang+'.svg';
  const svghash=lang==='en'?'e4e1211193f648104a4d82f59da174965321fdc9d187d0f8166d2dac564de4c7':'421ad5b710d08711844cd1c2da666113c245cd6ca4ecc216bce000f74793f301';
  const svg=await file(p,chart.locator('a[download][href$="'+asset+'"]'),asset,svghash);
  const plotted=await p.evaluate(data=>{
    const tree=new DOMParser().parseFromString(data,'image/svg+xml');
    const root=tree.documentElement;
    const texts=Array.from(root.querySelectorAll('text')).map(e=>[e.textContent,+e.getAttribute('x')]);
    return {type:root.tagName,language:root.getAttribute('xml:lang'),labels:texts.filter(x=>x[1]===28).slice(3,-1).map(x=>x[0]),
      values:texts.filter(x=>x[1]===720).map(x=>x[0]),bars:Array.from(root.querySelectorAll('rect[fill="#2D6099"]')).map(e=>[+e.getAttribute('x'),+e.getAttribute('width')]),
      blue:root.querySelectorAll('rect[fill="#2D6099"]').length,hasZero:texts.some(x=>/^0\s*%$/.test(x[0])),hasFull:texts.some(x=>/^100\s*%$/.test(x[0]))};
  },svg.toString('utf8'));
  A.equal(plotted.type,'svg');A.equal(plotted.language,lang);A.equal(plotted.blue,5);
  A.deepEqual(plotted.labels.slice(-5),names[lang]);
  A.deepEqual(plotted.values.map(numeric),points);
  plotted.bars.forEach(([x,w],i)=>{A.equal(x,288);A.ok(Math.abs(w-points[i]*4.08)<.0001);});
  A.ok(plotted.hasZero&&plotted.hasFull);
  A.deepEqual(bugs,[]);
  console.log(lang,w,'five source-checked bars, exact native CSVs, chart palette light/dark/contrast, untouched Q02, no extra controls or horizontal page overflow');
  await c.close();
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
