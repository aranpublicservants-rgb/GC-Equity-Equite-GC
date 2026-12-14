'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const zlib=require('node:zlib');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');

const prefix='/GC-Equity-Equite-GC/';
const candidate=process.env.GCE_BRANCH_PREVIEW_ROOT||'.';
const original=process.env.GCE_BRANCH_BASELINE_ROOT||'.';
const assets=new Set(['branch-equity.html','assets/branch-survey-themes.js','gc-workspace.css','gc-workspace.js',
  'gc-shared-shell.css','gc-shared-shell.js','assets/aran-shell.css','assets/aran-workspace.css','assets/aran-shell.js',
  'assets/data-visuals.js','assets/gc-waves-evidence.js','assets/branch-q65-gaps.js','assets/branch-q65-gaps.json',
  'assets/department-branch-index.json','assets/department-branch-definitions.json','data/view-summaries.json']);
for(let i=0;i<7;i++)assets.add('assets/branch-q65-gaps/part-0'+i+'.json');
const MIME={html:'text/html',css:'text/css',js:'application/javascript',json:'application/json',gz:'application/gzip'};
const file=n=>fs.readFile(path.join(original,n));
const candidateNames=new Set(['branch-equity.html','assets/branch-survey-themes.js']);
function parseCSV(text){
  return text.trim().replace(/^\uFEFF/,'').split(/\r?\n/).map(r=>Array.from(r.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g),m=>m[1].replaceAll('""','"')));
}
const read=async(h)=>parseCSV(await fs.readFile(await h.path(),'utf8'));
const take=async(page,btn,width)=>{
  const event=page.waitForEvent('download');
  if(width===390)await btn.tap();else await btn.press('Enter');
  return event;
};
const field=(raw,n,i,max=100)=>raw?.[3+i]!==null&&raw?.[3+i]!==undefined&&raw[3+i]!==''&&+raw[3+i]>=0&&+raw[3+i]<=max&&raw[3+i]!=9999&&n!==null&&+n>0&&+n!==9999?+raw[3+i]:null;
async function main(){
  const index=JSON.parse(await file('assets/department-branch-index.json'));
  const defs=JSON.parse(await file('assets/department-branch-definitions.json'));
  for(const id of [index.isc.id,index['innovation-science-and-economic-development-canada'].id])assets.add('data/pses-2024-branches/'+id+'.json.gz');
  const server=http.createServer(async(req,res)=>{
    const u=new URL(req.url,'http://127.0.0.1');
    const name=u.pathname.slice(prefix.length);
    if (!u.pathname.startsWith(prefix)||!assets.has(name))return res.writeHead(404).end();
    try{
      const contents=await fs.readFile(path.join(candidateNames.has(name)?candidate:original,name));
      res.writeHead(200,{'Content-Type':MIME[name.split('.').pop()]||'application/octet-stream','Cache-Control':'no-store'}).end(contents);
    }catch{res.writeHead(404).end();}
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  const b=await chromium.launch({headless:true,...(process.env.GCE_CHROMIUM?{executablePath:process.env.GCE_CHROMIUM,args:['--no-sandbox','--disable-gpu','--no-zygote']}: {})});
  const base='http://127.0.0.1:'+server.address().port+prefix;
  const archive=await file('data/pses-2024-branches/'+index.isc.id+'.json.gz');
  const raw=JSON.parse(zlib.gunzipSync(archive));
  const question=id=>defs.questions.findIndex(q=>q.id===id);
  const member=code=>defs.demographics.findIndex(d=>d.code===code);
  const n=defs.schema.indexOf('ANSCOUNT'), ag=defs.schema.indexOf('AGREE');
  const members=[member('Q114A = 1'),member('Q114A = 2')];
  const expected=id=>index.isc.branches.map(branch=>{
    const rs=members.map(m=>raw.find(r=>String(r[0])===String(branch.id)&&r[1]===m&&r[2]===question(id)));
    const ns=rs.map(r=>r?.[3+n]===null||r?.[3+n]===''||r?.[3+n]==9999||r?.[3+n]===undefined?null:+r[3+n]);
    return {branch,ns,values:rs.map((r,i)=>field(r,ns[i],ag))};
  });
  try{
    for(const lang of ['en','fr'])for(const width of [320,390,1280]){
      const c=await b.newContext({locale:lang+'-CA',viewport:{width,height:860},isMobile:width===390,hasTouch:width===390,acceptDownloads:true,serviceWorkers:'block'});
      try{
        await c.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===new URL(base).origin&&u.pathname.startsWith(prefix)&&assets.has(u.pathname.slice(prefix.length))?r.continue():r.abort();});
        if(width===320)await c.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>document.documentElement.style.setProperty('font-size','200%','important'),{once:true}));
        const page=await c.newPage();
        const nav=await page.goto(base+'branch-equity.html?lang='+lang+'&org=isc#branch-survey',{waitUntil:'domcontentloaded'});
        assert.equal(nav.status(),200);
        const section=page.locator('#branch-survey');
        const sel=k=>section.locator('#branch-survey-'+k);
        const rows=()=>section.locator('tbody tr');
        await section.locator('table').waitFor({state:'visible'});
        assert.equal(await sel('question').locator('option').count(),207);
        assert.equal(await sel('org').locator('option').count(),66);
        assert.equal(await page.locator('#q65-comparisons h2').count(),1);
        if(width===1280){
          const header=page.locator('#gce-global-shell');
          if(await header.count()){
            const heading=await section.locator('h2').boundingBox();
            const bottom=await header.evaluate(e=>getComputedStyle(e).position==='sticky'?e.getBoundingClientRect().bottom:0);
            assert.ok(heading.y>=bottom-1,'The sticky header must not cover the section title');
          }
        }
        assert.match(await section.locator('#branch-survey-questionnaire').getAttribute('href'),lang==='fr'?/canada\.ca\/fr\//:/canada\.ca\/en\//);
        await sel('pair').selectOption('Black');
        const results=expected('Q58');
        await sel('question').selectOption(String(question('Q58')));
        await sel('measure').selectOption('AGREE');
        assert.equal(await rows().count(),results.length);
        const tap=section.getByRole('button',{name:lang==='fr'?'Télécharger cette vue (CSV)':'Download this view (CSV)'});
        const qdl=await take(page,tap,width);
        assert.match(qdl.suggestedFilename(),/isc-Q58/);
        const qcsv=(await read(qdl)).slice(1);
        assert.deepEqual(qcsv.map(r=>[r[2],r[5],r[7],r[8],r[11],r[12],r[14]]),results.map(({branch,ns,values:v})=>['Q58',branch[lang],...v.flatMap((x,i)=>[String(x??''),String(ns[i]??'')]),v.includes(null)?'':String(Math.round((v[0]-v[1])*100)/100)]));
        const rawDownload=await take(page,section.locator('a[download]'),width);
        assert.deepEqual(await fs.readFile(await rawDownload.path()),archive);
        await sel('mode').selectOption('theme');
        await sel('theme').selectOption('discrimination');
        const tdl=await take(page,tap,width);
        assert.match(tdl.suggestedFilename(),/isc-discrimination/);
        const theme=(await read(tdl)).slice(1);
        const q65=theme.find(row=>row[2]==='Q65');
        const qualified=expected('Q65').filter(r=>r.ns.every(x=>x>=20)&&r.values.every(x=>x!==null));
        qualified.sort((a,b)=>Math.abs(b.values[0]-b.values[1])-Math.abs(a.values[0]-a.values[1])||String(a.branch.id).localeCompare(String(b.branch.id),'en',{numeric:true}));
        assert.equal(+q65[5],qualified.length);
        if(qualified.length>=4){const x=qualified[0];assert.equal(q65[6],x.branch[lang]);assert.equal(+q65[9],Math.round((x.values[0]-x.values[1])*100)/100);}
        await sel('org').selectOption('innovation-science-and-economic-development-canada');
        await section.locator('table').waitFor({state:'visible'});
        assert.equal(await sel('pair').inputValue(),'Black');
        assert.equal(await sel('theme').inputValue(),'discrimination');
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        console.log(lang,width,'207 questions, exact Q58 and Q65 CSV, and retained filters on organization change');
      }finally{await c.close();}
    }
  }finally{await b.close();await new Promise(ok=>server.close(ok));}
}
main().catch(err=>{console.error(err);process.exitCode=1;});
