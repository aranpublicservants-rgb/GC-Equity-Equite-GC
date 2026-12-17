const {createServer} = require('node:http');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

const labels = {
 en:{group:'Group', category:'Department', replacement:'Region', measure:'Representation (%)', guide:'View chart', more:'More chart options', filter:'Filter chart rows', csv:'Download filtered rows (CSV)'},
 fr:{group:'Groupe', category:'Ministère', replacement:'Région', measure:'Représentation (%)', guide:'Afficher le graphique', more:'Autres options du graphique', filter:'Filtrer les lignes du graphique', csv:'Télécharger les lignes filtrées (CSV)'}
};
const values = [['Women','Finance','10%'], ['Women','Health','20%'], ['Men','Finance','30%']];
const asset = process.argv[2] || path.join(__dirname,'../assets/data-visuals.js');
const css = process.argv[3] || path.join(__dirname,'../assets/data-visuals.css');
const server = createServer((req,res)=>{
 const url = new URL(req.url,'http://localhost');
 if(url.pathname==='/assets/data-visuals.js')return res.setHeader('content-type','application/javascript').end(readFileSync(asset));
 if(url.pathname==='/assets/data-visuals.css')return res.setHeader('content-type','text/css').end(readFileSync(css));
 if(url.pathname!=='/')return res.writeHead(404).end();
 const lang=url.searchParams.get('lang'), l=labels[lang];
 if(!l)return res.writeHead(404).end();
 res.setHeader('content-type','text/html;charset=utf-8').end(`<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><script defer src="/assets/data-visuals.js"></script><main><h1>Chart fixture</h1><section><h2>Published rows</h2><table><caption>Representation</caption><thead><tr><th>${l.group}</th><th>${l.category}</th><th>${l.measure}</th></tr></thead><tbody>${values.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table></section><button id="outside">Outside chart</button></main></html>`);
});
const active = loc=>loc.evaluate(el=>el===document.activeElement);
async function download(page,button,lang){
 await button.focus();
 const [file] = await Promise.all([page.waitForEvent('download'),page.keyboard.press('Enter')]);
 assert.equal(file.suggestedFilename(),lang==='fr'?'gc-equity-representation-lignes-filtrees-fr.csv':'gc-equity-representation-filtered-rows-en.csv');
 return readFileSync(await file.path(),'utf8');
}
async function refresh(page,control,schema){
 const previous = await control.elementHandle();
 assert.ok(previous,'control exists before model refresh');
 await previous.evaluate((node,model)=>{
  window.GCEquityVisuals.update(node.closest('.dv-widget')._gceSourceTable,model||undefined);
 },schema);
 await page.waitForFunction(el=>!el.isConnected,previous);
}
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
  const failures=[];
  for(const lang of ['en','fr'])for(const width of [1280,390]){
   const l=labels[lang], page=await browser.newPage({viewport:{width,height:900},acceptDownloads:true});
   try{
    await page.goto('http://127.0.0.1:'+server.address().port+'/?lang='+lang);
    const widget=page.locator('section .dv-widget');
    const open=widget.getByText(l.guide,{exact:true});
    await open.focus();
    await page.keyboard.press('Enter');
    for(const title of [l.more,l.filter]){
     const summary=widget.getByText(title,{exact:true});
     await summary.focus();
     await page.keyboard.press('Enter');
    }
    const dropdown=widget.getByRole('combobox',{name:l.category,exact:true});
    await dropdown.focus();
    await page.keyboard.press('End');
    assert.equal(await dropdown.inputValue(),'Health');
    const csv=widget.getByRole('button',{name:l.csv,exact:true});
    const before=await download(page,csv,lang);
    assert.equal(before,'\ufeff'+[l.group,l.category,l.measure].map(x=>'"'+x+'"').join(',')+'\r\n"Women","Health","20%"');
    await dropdown.focus();
    await refresh(page,dropdown);
    assert.equal(await dropdown.inputValue(),'Health');
    assert.equal(await dropdown.evaluate(el=>[...el.closest('.dv-advanced').querySelectorAll('details')].every(d=>d.open)&&el.closest('.dv-advanced').open),true);
    if(!await active(dropdown)) failures.push(lang+' '+width+' focus lost on the same categorical control');
    assert.equal(await download(page,csv,lang),before,'same model preserves the identical filtered CSV');

    const outside=page.locator('#outside');
    await outside.focus();
    await refresh(page,dropdown);
    assert.equal(await active(outside),true,'input outside chart keeps focus');

    await dropdown.focus();
    await refresh(page,dropdown,{headers:[l.group,l.replacement,l.measure],rows:values,lang});
    const replacement=widget.getByRole('combobox',{name:l.replacement,exact:true});
    assert.equal(await replacement.count(),1);
    assert.equal(await active(replacement),false,'different category at old column index must not receive focus');
    if(!await active(widget.locator('.dv-local-options > summary'))) failures.push(lang+' '+width+' fallback did not return to the existing chart control');
    console.log(lang,width,failures.filter(s=>s.startsWith(lang+' '+width+' ')));
   }finally{await page.close();}
  }
  assert.deepEqual(failures,[]);
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
