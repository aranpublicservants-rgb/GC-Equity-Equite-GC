'use strict';
const A=require('node:assert/strict'),C=require('node:crypto'),{chromium}=require('playwright');
const base=new URL(process.env.TEST_BASE||'http://127.0.0.1:48784/');
const k=['q72','q86','q87','q88'];
const norm=s=>s.trim().replaceAll(/\s+/g,' ');
const numeric=s=>Number(s.replace(/[\s,%]/g,''));
const hash=x=>C.createHash('sha256').update(x).digest('hex');
async function dl(p,x){
 const count=await p.evaluate(()=>window.__nativeSaves.length);
 await x.click();
 await p.waitForFunction(n=>window.__nativeSaves.length>n,count,{timeout:6500});
 const record=await p.evaluate(async n=>{
  const save=window.__nativeSaves[n],bytes=await save.blob.arrayBuffer();
  return {name:save.name,bytes:[...new Uint8Array(bytes)]};
 },count);
 const ext=await x.getAttribute('data-bc-download');
 A.match(record.name,new RegExp('\\.'+ext+'$'));
 return Buffer.from(record.bytes);
}
async function observe(p,lang,reference) {
 const u=new URL('barrier-comparisons/'+(reference?'reference.html':'index.html')+'?lang='+lang,base);
 u.searchParams.set('orgSearch',lang==='en'?'Indigenous Services Canada':'Services aux Autochtones Canada');
 A.equal((await p.goto(u.href)).status(),200);
 const result={};
 for(const id of [...k,'rep-w']){
  const host=p.locator('#'+lang+'-'+id);
  const box=host.locator('[data-bc-chart]');
  const rows=await box.locator('.bc-list .bc-row').evaluateAll(es=>es.map(x=>[x.querySelector('.bc-lab').textContent,x.querySelector('.bc-val').textContent,x.querySelector('.bc-fill')?.style.width]));
  A.ok(rows.length>=2);
  const nonRep=k.includes(id);
  for(const [_name,label] of rows){
   if(!nonRep)A.doesNotMatch(label,/rounded responses|réponses \(nombre arrondi\)/i);
   else if(reference)A.match(label,/, n /);
   else {
    A.doesNotMatch(label,/,\s*n\s*\d/i);
    A.match(label,lang==='fr'?/Réponses \(nombre arrondi\)\s*:/i:/Rounded responses:/i);
   }
  }
  const csv=await dl(p,box.locator('[data-bc-download=csv]'));
  const svgbytes=await dl(p,box.locator('[data-bc-download=svg]'));
  const svg=svgbytes.toString('utf8');
  if(nonRep){
   if(reference)A.match(svg,/, n /);
   else {
    A.doesNotMatch(svg,/,\s*n\s*\d/i);
    A.match(svg,lang==='fr'?/Réponses \(nombre arrondi\)\s*:/i:/Rounded responses:/i);
    const chartProperties=await p.evaluate(raw=>{
      const div=document.createElement('div');
      div.style.position='absolute';div.style.left='-10000px';div.innerHTML=raw;document.body.append(div);
      const e=div.querySelector('svg'),width=e.viewBox.baseVal.width;
      const labels=[...e.querySelectorAll('text')].filter(t=>t.textContent.includes('Rounded responses:')||t.textContent.includes('Réponses (nombre arrondi)'));
      const bounds=labels.map(x=>Number(x.getAttribute('x'))+x.getComputedTextLength());
      const paints=[...new Set([...e.querySelectorAll('rect')].slice(1).map(x=>x.getAttribute('fill')))].sort();
      div.remove();
      return {width,labels:labels.length,right:Math.max(...bounds),paints};
    },svg);
    A.equal(chartProperties.width,1180);
    A.equal(chartProperties.labels,rows.length);
    A.ok(chartProperties.right<chartProperties.width);
    A.deepEqual(chartProperties.paints,['#143759','#2D6099']);
   }
   const png=await dl(p,box.locator('[data-bc-download=png]'));
   A.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
   A.equal(png.readUInt32BE(16),reference?2000:2360);
  }
  const saved=rows.map(([name,caption,width])=>[name,width,numeric(caption.split('%')[0]),Number((caption.match(/[:n]\s*([\d,\u00a0\u202f ]+)$/)||[])[1]?.replace(/[\s,]/g,'')||0)]);
  // Normalize only the survey value labels for comparison; keep bar widths and all CSV bytes exact.
  result[id]={rows:nonRep?saved:rows,csv:hash(csv),svg:nonRep?null:hash(svgbytes)};
 }
 return result;
}
(async()=>{
 const b=await chromium.launch({headless:true,chromiumSandbox:true,executablePath:process.env.CHROME});
 try{for(const l of ['en','fr'])for(const w of [390,1280]){
   const c=await b.newContext({viewport:{width:w,height:820},acceptDownloads:true});
   await c.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
   await c.addInitScript(()=>{
    // Observe only the exact blobs and filenames yielded by the real native export handlers.
    // Standalone browser download behavior is checked separately by the Q42 tests.
    const blobs=new Map(),objectURL=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
    window.__nativeSaves=[];
    URL.createObjectURL=function(blob){const url=objectURL.call(URL,blob);blobs.set(url,blob);return url;};
    HTMLAnchorElement.prototype.click=function(){
      if(this.download&&blobs.has(this.href)){window.__nativeSaves.push({name:this.download,blob:blobs.get(this.href)});return;}
      return click.call(this);
    };
   });
   const p=await c.newPage(), errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   const prior=await observe(p,l,true),after=await observe(p,l,false);
   A.deepEqual(prior,after);
   A.deepEqual(errors,[]);
   console.log(l,w,'4 PSES label sets and SVG/PNG exports, same values/axis, all chart CSV bytes and representative non-survey chart unchanged');
   await c.close();
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
