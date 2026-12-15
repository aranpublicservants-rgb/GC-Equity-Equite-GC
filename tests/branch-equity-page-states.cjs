'use strict';
// H04 on the branch equity page: the answer count decides each cell's state.
// Checks real ISC rows in English and French at 390px and 1280px:
//   genuine 0% (FRO, Q65, executives), suppressed (HR, Q65, executives),
//   0 respondents (Corporate Secretariat, Q59a, women) and a missing row
//   (Corporate Secretariat, Q58, Black employees).
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');

const prefix='/GC-Equity-Equite-GC/';
const root=path.resolve(__dirname,'..');
const MIME={html:'text/html',css:'text/css',js:'application/javascript',json:'application/json',gz:'application/gzip'};
const shots=process.env.GCE_H04_SHOTS||'';
const L={
  en:{sup:'Suppressed',zero:'0 respondents • Not applicable',unav:'Unavailable',dl:'Download this view (CSV)'},
  fr:{sup:'Supprimé',zero:'0 répondant • Sans objet',unav:'Indisponible',dl:'Télécharger cette vue (CSV)'},
};
const parseCSV=text=>text.trim().replace(/^﻿/,'').split(/\r?\n/).map(r=>Array.from(r.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g),m=>m[1].replaceAll('""','"')));

async function main(){
  const index=JSON.parse(await fs.readFile(path.join(root,'assets/department-branch-index.json')));
  const defs=JSON.parse(await fs.readFile(path.join(root,'assets/department-branch-definitions.json')));
  const branch=prefixText=>index.isc.branches.find(b=>b.en.startsWith(prefixText));
  const q=id=>String(defs.questions.findIndex(x=>x.id===id));
  const server=http.createServer(async(req,res)=>{
    const u=new URL(req.url,'http://127.0.0.1');
    if(!u.pathname.startsWith(prefix))return res.writeHead(404).end();
    const name=path.normalize(decodeURIComponent(u.pathname.slice(prefix.length))||'index.html');
    if(name.startsWith('..'))return res.writeHead(404).end();
    try{res.writeHead(200,{'Content-Type':MIME[name.split('.').pop()]||'application/octet-stream','Cache-Control':'no-store'}).end(await fs.readFile(path.join(root,name)));}
    catch{res.writeHead(404).end();}
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  const base='http://127.0.0.1:'+server.address().port+prefix;
  if(shots)await fs.mkdir(shots,{recursive:true});
  const b=await chromium.launch({headless:true});
  try{
    for(const lang of ['en','fr'])for(const width of [390,1280]){
      const x=L[lang];
      const c=await b.newContext({locale:lang+'-CA',viewport:{width,height:900},isMobile:width===390,hasTouch:width===390,acceptDownloads:true,serviceWorkers:'block'});
      try{
        await c.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
        const page=await c.newPage();
        await page.goto(base+'branch-equity.html?lang='+lang+'&org=isc#branch-survey',{waitUntil:'domcontentloaded'});
        const section=page.locator('#branch-survey');
        const sel=k=>section.locator('#branch-survey-'+k);
        await section.locator('table').waitFor({state:'visible'});
        const row=b=>section.locator('tbody tr').filter({has:page.locator('th',{hasText:b[lang]})});
        const cells=async b=>(await row(b).locator('td').allInnerTexts()).map(s=>s.trim().replace(/\u2212/g,'-'));
        const states=async b=>row(b).locator('td').evaluateAll(ts=>ts.map(t=>t.dataset.state||''));

        // Genuine 0% and suppressed: Q65, executives / non-executives, affirmative answers.
        await sel('pair').selectOption('Executives');
        await sel('question').selectOption(q('Q65'));
        await sel('measure').selectOption('AGREE');
        const fro=branch('FRO-'),hr=branch('HR-'),cs=branch('CS-');
        assert.deepEqual(await cells(fro),['0','15','15','250','-15'],lang+' genuine 0% stays 0');
        assert.deepEqual((await states(fro)).slice(0,4),['published','published','published','published']);
        assert.deepEqual(await cells(hr),[x.sup,x.sup,'6','180',x.unav],lang+' suppressed has no number');
        assert.deepEqual((await states(hr)).slice(0,2),['suppressed','suppressed']);
        assert.deepEqual(await cells(cs),[x.sup,x.sup,'16','30',x.unav]);
        if(shots)await row(hr).screenshot({path:path.join(shots,`page-q65-${lang}-${width}.png`),animations:'disabled'});

        // 0 respondents: Q59a, women / not women.
        await sel('pair').selectOption('Woman');
        await sel('question').selectOption(q('Q59a'));
        await sel('measure').selectOption('AGREE');
        assert.deepEqual(await cells(cs),[x.zero,'0',x.sup,x.sup,x.unav],lang+' zero respondents is not suppressed');
        assert.deepEqual((await states(cs)).slice(0,4),['no-responses','no-responses','suppressed','suppressed']);
        const btn=section.getByRole('button',{name:x.dl});
        const ev=page.waitForEvent('download');
        if(width===390)await btn.tap();else await btn.press('Enter');
        const csv=parseCSV(await fs.readFile(await (await ev).path(),'utf8'));
        const line=csv.find(r=>r[5]===cs[lang]);
        assert.deepEqual([line[7],line[8],line[9],line[11],line[12],line[13],line[14]],['','0',x.zero,'','',x.sup,''],lang+' CSV keeps the states apart');
        if(shots)await row(cs).screenshot({path:path.join(shots,`page-q59a-${lang}-${width}.png`),animations:'disabled'});

        // Missing row: Q58, Black employees.
        await sel('pair').selectOption('Black');
        await sel('question').selectOption(q('Q58'));
        await sel('measure').selectOption('AGREE');
        assert.deepEqual(await cells(cs),[x.unav,x.unav,'11','30',x.unav]);
        assert.equal((await states(cs))[0],'unavailable');

        // Nothing reads as Not published where the count decides the state.
        assert.equal(await section.locator('tbody td',{hasText:lang==='fr'?'Non publié':'Not published'}).count(),0);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no sideways scroll');
        if(shots)await page.screenshot({path:path.join(shots,`page-q58-${lang}-${width}.png`),fullPage:false,animations:'disabled'});
        console.log(lang,width,'genuine 0%, suppressed, 0 respondents and missing rows are distinct');
      }finally{await c.close();}
    }
  }finally{await b.close();await new Promise(ok=>server.close(ok));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
