'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {readFile}=require('node:fs/promises');
const {gunzipSync}=require('node:zlib');
const route='staffing.html';
const anchor='#snps-2023-barriers-by-age';
const sourcePath='data/restored/org/2cbf1fb774a291bb69/federal-public-service-6c8ef9f9.csv.gz';
const src='https://open.canada.ca/data/dataset/88f45a5c-bc57-4483-bc85-2c19bc342039/resource/85ec7faf-90e5-4015-932b-f24fb97133b2/download/cfppsc_snps09.csv';
const assets=new Set([route,'gc-workspace.css','gc-shared-shell.css','gc-shared-shell.js','gc-workspace.js','assets/aran-shell.css','assets/aran-workspace.css','assets/aran-shell.js']);
const yes=['11.4','14.4','16.2','17.5','19.1','19.2','19.8','22.4','21.8','18.1'];
const bases=['3840','14077','15518','15588','16886','15738','12220','7862','4503','106748'];
const head={
 en:['Survey','Code','Age group','Response','Weighted percentage','Weighted total for this answer','Weighted base','Source'],
 fr:['Sondage','Code','Groupe d’âge','Réponse','Pourcentage pondéré','Total pondéré de cette réponse','Base pondérée','Source']
};
const title={en:'Staffing barriers by age (2023)',fr:'Obstacles à la dotation selon l’âge (2023)'};
const key=['24-or-under','25-to-29','30-to-34','35-to-39','40-to-44','45-to-49','50-to-54','55-to-59','60-or-over','all-ages'];
const responses=['Yes','No',"Don't know",'All respondents'];
const sha=b=>createHash('sha256').update(b).digest('hex');
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const sectionOf=b=>b.toString('utf8').match(/<section id="snps-2023-barriers-by-age"[\s\S]*?<\/script><\/section>/)?.[0];
async function expected(){
  const data=await readFile(sourcePath);
  assert.equal(sha(data),'6e6a9fb2ef1aa9f4e2ce03fb777980cf505c5b6078eb0af93b109a5e3a3b05d1');
  assert.equal(blob(data),'0a0ff962e9e5cd7dc84703a0912bd26a1ec907cf');
  const rows=gunzipSync(data).toString('utf8').trimEnd().split(/\r?\n/).slice(1).map(r=>r.split(',')).filter(r=>r[4]==='sta_57');
  assert.equal(rows.length,40);
  return key.map((k,i)=>{
    const q=rows.slice(i*4,i*4+4);
    assert.deepEqual(q.map(r=>r[6]),responses);
    assert.equal(q.every(r=>r.length===9&&r[1]==='Federal public service'&&r[3]===q[0][3]),true);
    assert.equal((Number(q[0][7])*100).toFixed(1),yes[i]);
    assert.equal(q[3][8],bases[i]);
    return q;
  });
}
function csv(lang, groups){
  return Buffer.from('\ufeff'+[head[lang],...groups.flatMap(q=>q.map(r=>[
    '2023','sta_57',r[lang==='fr'?2:3],r[lang==='fr'?5:6],(Number(r[7])*100).toFixed(1),r[8],q[3][8],src
  ]))].map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n');
}
function display(lang, groups){
  return groups.map(q=>[q[0][lang==='fr'?2:3],...q.slice(0,3).map(r=>{
    const n=(Number(r[7])*100).toFixed(1);
    return lang==='fr'?n.replace('.',',')+' %':n+'%';
  }),new Intl.NumberFormat(lang==='fr'?'fr-CA':'en-CA').format(Number(q[3][8]))]);
}
async function runCase({page,base,lang,width,download,noJS=false}){
  const groups=await expected();
  const local=await readFile(route);
  const url=new URL(route+'?lang='+lang+anchor,base);
  const res=await page.goto(String(url),{waitUntil:'domcontentloaded'});
  assert.equal(res?.status(),200);
  const raw=await res.body();
  assert.equal(sectionOf(raw),sectionOf(local));
  assert.ok(sectionOf(raw));
  const block=page.locator(anchor), rows=block.locator('tbody tr');
  assert.equal(await rows.count(),10);
  for(const x of ['#wave6-hist','#psc-outflow-quarter','#snps-2025-barriers-participation'])
    assert.equal(await page.locator(x).count(),1);
  const nav=page.locator('a[href="'+anchor+'"]');
  assert.ok(await nav.count()>=1);
  assert.equal(await nav.filter({hasText:title[lang]}).count()>=1,true);
  assert.equal(await block.locator('a[href="'+src+'"]').count(),2);
  const loc=block.locator('[data-age-select]');
  if(noJS){
    assert.equal(await rows.filter({visible:true}).count(),10);
    assert.equal(await loc.isVisible(),false);
    return {fullTable:10,noJS:true};
  }
  await loc.waitFor({state:'visible'});
  assert.equal(await block.locator('h2 [data-age-locale]:visible').textContent(),title[lang]);
  assert.equal(await block.locator('h2 [data-age-locale]:visible').count(),1);
  assert.equal(await loc.locator('option').count(),10);
  const visible=()=>rows.evaluateAll(rr=>rr.filter(r=>!r.hidden).map(r=>[...r.cells].map(c=>c.innerText.trim().replace(/[\u00a0\u202f]/g,' '))));
  const canon=x=>x.map(row=>row.map(s=>s.replace(/[\u00a0\u202f]/g,' ')));
  assert.deepEqual(await visible(),canon(display(lang,groups)));
  await loc.focus();
  await loc.press('ArrowDown');
  if(await loc.inputValue()!=='24-or-under')await loc.selectOption('24-or-under');
  assert.equal(new URL(page.url()).searchParams.get('snpsAge'),'24-or-under');
  assert.equal(new URL(page.url()).hash,anchor);
  assert.deepEqual(await visible(),canon(display(lang,[groups[0],groups.at(-1)])));
  let csvSha256=null;
  const button=block.locator('[data-age-export]');
  assert.equal(await button.isVisible(),true);
  if(download){
    const pending=page.waitForEvent('download');
    await button.focus();
    await button.press('Enter');
    const native=await pending;
    assert.equal(native.suggestedFilename(),'GC-0129-sta-57-'+lang+'.csv');
    const a=await readFile(await native.path());
    assert.deepEqual(a,csv(lang,[groups[0],groups.at(-1)]));
    csvSha256=sha(a);
    await native.delete();
  }
  await page.reload({waitUntil:'domcontentloaded'});
  await loc.waitFor({state:'visible'});
  assert.equal(await loc.inputValue(),'24-or-under');
  assert.equal(await rows.filter({visible:true}).count(),2);
  const sizing=await block.evaluate(element=>{
    const wrap=element.querySelector('.age-table');
    return {block:element.getBoundingClientRect().width,wrap:wrap.getBoundingClientRect().width,scroll:wrap.scrollWidth,width:innerWidth};
  });
  assert.ok(sizing.wrap<=sizing.block+1&&sizing.block<=width+1,JSON.stringify(sizing));
  if(download){
    const toggle=page.locator('.gce-global-language:visible').first();
    await toggle.waitFor({state:'visible'});
    await toggle.focus();
    await toggle.press('Enter');
    const other=lang==='fr'?'en':'fr';
    await page.waitForFunction(next=>document.documentElement.lang.startsWith(next),other);
    assert.equal(new URL(page.url()).hash,anchor);
    assert.equal(new URL(page.url()).searchParams.get('snpsAge'),'24-or-under');
    assert.equal(await loc.inputValue(),'24-or-under');
    assert.deepEqual(await visible(),canon(display(other,[groups[0],groups.at(-1)])));
    assert.equal(await block.locator('h2 [data-age-locale]:visible').textContent(),title[other]);
  }
  await loc.selectOption('overview');
  assert.equal(await rows.filter({visible:true}).count(),10);
  assert.equal(new URL(page.url()).searchParams.has('snpsAge'),false);
  return {rows:10,sourceRecords:40,localized:true,referenceRetained:true,selectedAgePersisted:true,nativeDownload:download,csvSha256};
}
module.exports={assets,route,anchor,runCase,blob,sectionOf};
