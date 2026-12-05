const {createServer}=require('node:http');
const {readFileSync}=require('node:fs');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const html=`<!doctype html><html lang="LANG"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><script defer src="/assets/data-visuals.js"></script><main><h1>Published workforce</h1><section><h2>Workforce representation</h2><table><caption>Representation and availability</caption><thead><tr><th>Year</th><th>Department</th><th>Representation (%)</th><th>Availability (%)</th></tr></thead><tbody><tr><th>2023</th><td>Finance</td><td>10%</td><td>25%</td></tr><tr><th>2024</th><td>Health</td><td>20%</td><td>50%</td></tr></tbody></table></section></main></html>`;
const replies={'/assets/data-visuals.js':['text/javascript',process.argv[2]||path.join(__dirname,'../assets/data-visuals.js')],'/assets/data-visuals.css':['text/css',process.argv[3]||path.join(__dirname,'../assets/data-visuals.css')]};
const server=createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/')return res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(html.replace('LANG',url.searchParams.get('lang')));
 if(!Object.hasOwn(replies,url.pathname))return res.writeHead(404).end();
 const [type,file]=replies[url.pathname];
 res.writeHead(200,{'content-type':type+'; charset=utf-8'}).end(readFileSync(file));
});
async function run(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try {
  browser=await chromium.launch({headless:true,executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
  let failures=0;
  for(const width of [1280,390])for(const lang of ['en','fr']){
   const page=await browser.newPage({viewport:{width,height:860}});
   await page.goto('http://127.0.0.1:'+server.address().port+'/?lang='+lang);
   const host=page.locator('section .dv-widget').first();
   await host.locator('summary').first().click();
   for(const field of ['measure','x']){
    const menu=host.locator('select[id$="-'+field+'"]');
    await menu.waitFor();
    assert.ok(await menu.locator('option').count()>1,field+' has more than one option');
    await menu.focus();
    const old=await menu.elementHandle();
    const initial=await menu.inputValue();
    await menu.press('End');
    await page.waitForFunction(e=>!e.isConnected,old);
    assert.notEqual(await menu.inputValue(),initial,field+' changed option');
    const focusStayed=await menu.evaluate(e=>e===document.activeElement);
    console.log(lang,width,field,focusStayed?'retained focus':'lost focus');
    if(!focusStayed)failures++;
   }
   await page.close();
  }
  assert.equal(failures,0,'select rebuilt by a user action must retain keyboard focus');
 }finally{if(browser)await browser.close(); server.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
