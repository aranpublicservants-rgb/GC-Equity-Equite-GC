'use strict';
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css; charset=utf-8'};
const server=http.createServer((req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  let file=path.resolve(root,'.'+pathname);
  if(file===root||fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  fs.readFile(file,(err,b)=>{if(err){res.writeHead(404);res.end();return;}res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(b);});
 }catch{res.writeHead(400);res.end();}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  for(const mode of [{lang:'en',options:{viewport:{width:1366,height:850}}},{lang:'fr',options:{...devices['Pixel 5']}}]){
   const ctx=await browser.newContext({...mode.options,acceptDownloads:true});
   const page=await ctx.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.emulateMedia({colorScheme:'dark'});
   await page.goto(base+'data-coverage.html?lang='+mode.lang+'#evidence-review');
   await page.locator('.review-item').first().waitFor();
   assert.equal(await page.locator('.review-item').count(),50,'all 50 checks must render');
   assert.equal(await page.locator('.review-group').count(),5,'five areas must render');
   assert.equal(await page.locator('.review-item .item-number').first().innerText(),'01');
   const review=page.locator('#evidence-review'), primary=page.locator('#review-checklist');
   assert.equal(await primary.isVisible(),true);
   const back=page.locator('#main>.gce-return-to-start>a');
   await back.waitFor();
   assert.ok((await back.boundingBox()).height>=44,'back-to-top link must have a usable tap target');
   assert.equal(await page.evaluate(()=>Boolean(document.querySelector('#review-list').compareDocumentPosition(document.querySelector('#learn')) & Node.DOCUMENT_POSITION_FOLLOWING)),true,'show the checks before the optional guides');
   // The open ARAN article wrapper is transparent. Test the white panel visitors see.
   assert.equal(await primary.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)','OS dark preference alone must not darken the checklist panel');
   assert.equal(await review.evaluate(e=>getComputedStyle(e).color),'rgb(23, 48, 68)');
   assert.equal(await review.locator('#download-review').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(45, 96, 153)');
   assert.equal(await review.locator('.review-group-header').first().evaluate(e=>getComputedStyle(e).borderBottomColor),'rgb(178, 56, 68)');
   assert.equal(await primary.evaluate(e=>{const h=document.documentElement,previous=h.getAttribute('data-gce-display-theme');h.setAttribute('data-gce-display-theme','dark');const dark=getComputedStyle(e).backgroundColor;h.setAttribute('data-gce-display-theme','contrast');const contrast=getComputedStyle(e).color;if(previous===null)h.removeAttribute('data-gce-display-theme');else h.setAttribute('data-gce-display-theme',previous);return dark+'|'+contrast}),'rgb(26, 40, 58)|rgb(0, 0, 0)','explicit themes still work');
   // Keep optional learning guides separate from the full 50 checks.
   await page.locator('#review-role-guide > summary').click();
   assert.equal(await page.locator('#review-role-guide > details').count(),4);
   for(const id of ['employee','manager','hr','champion']){
     const role=page.locator('#role-'+id);
     await role.locator('summary').click();
     assert.equal(await role.locator('h3').count(),4);
     assert.equal(await role.locator('ul').first().locator('li').count(),3);
     assert.ok(await role.locator('a').count()>=3);
     await role.locator('summary').click();
   }
   await page.locator('#review-role-guide > summary').click();
   await page.locator('#review-explainers > summary').click();
   assert.equal(await page.locator('#review-explainers > details').count(),5);
   await page.locator('#review-explainers > summary').click();
   await page.locator('#review-quiz > summary').click();
   assert.equal(await page.locator('#review-quiz fieldset').count(),3);
   await page.locator('#review-quiz-q1 input[value="1"]').check();
   assert.match(await page.locator('#review-quiz-feedback-1').innerText(),mode.lang==='fr'?/Une autre façon/:/Another way/);
   await page.locator('#review-quiz-q1 input[value="0"]').check();
   await page.locator('#review-quiz-q2 input[value="0"]').check();
   await page.locator('#review-quiz-q3 input[value="1"]').check();
   assert.match(await page.locator('#review-quiz-progress').innerText(),mode.lang==='fr'?/3 sur 3/:/3 of 3/);
   await page.selectOption('#review-group','survey');
   assert.equal(await page.locator('.review-item').count(),10,'one area has ten reviews');
   await page.selectOption('#review-group','all');
   const state=page.locator('#state-01'),note=page.locator('#note-01');
   await state.selectOption('followup');
   await note.fill('=1+2');
   assert.match(await page.locator('#review-count').innerText(),/1/);
   await page.locator('#gce-global-shell .gce-global-language').click();
   assert.equal(await page.locator('#review-quiz-q3 input[value="1"]').isChecked(),true,'quiz choices survive language switch');
   assert.match(await page.locator('#review-quiz-progress').innerText(),mode.lang==='en'?/3 sur 3/:/3 of 3/);
   assert.equal(await page.locator('#state-01').inputValue(),'followup','language switch must not erase selections');
   assert.equal(await page.locator('#note-01').inputValue(),'=1+2','language switch must not erase notes');
   assert.equal(await page.locator('html').getAttribute('lang'),mode.lang==='en'?'fr':'en');
   const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download-review').click()]);
   const csv=fs.readFileSync(await download.path(),'utf8');
   assert.ok(csv.includes('01'));
   assert.ok(csv.includes(`"'=1+2"`),'spreadsheet-formula note must be escaped in CSV');
   await page.locator('#review-query').fill('NONEXISTENT_SEARCH_TERM_XYZ');
   assert.equal(await page.locator('.review-item').count(),0);
   await page.locator('#review-query').fill('');
   assert.equal(await page.locator('.review-item').count(),50);
   await page.reload();
   await page.locator('.review-item').first().waitFor();
   assert.equal(await page.locator('#review-quiz input:checked').count(),0,'quiz answers must not persist after reload');
   await page.locator('#review-quiz > summary').click();
   assert.match(await page.locator('#review-quiz-progress').innerText(),mode.lang==='en'?/0 sur 3/:/0 of 3/);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+2),false,'learning aids must reflow');
   assert.equal(await page.locator('#state-01').inputValue(),'unreviewed','review status cannot persist after reload');
   assert.equal(await page.locator('#note-01').inputValue(),'','private notes cannot persist after reload');
   assert.deepEqual(errors,[],'browser JS errors: '+errors.join(' | '));
   const axePath=require.resolve('axe-core');
   await page.addScriptTag({path:axePath});
   const audit=await page.evaluate(async()=>await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));
   const severe=audit.violations.filter(v=>v.impact==='critical'||v.impact==='serious');
   assert.equal(severe.length,0,'severe automated accessibility violations: '+JSON.stringify(severe.map(x=>x.id)));
   await ctx.close();
   console.log('PASS '+mode.lang+': 50 rendered reviews, filters, language, safe CSV, ephemeral notes, automated accessibility');
  }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exit(1);});
