'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const PUBLIC_BASE = 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const ROOT = 'isc/indigenous-employees/';
const ANCHOR = '#experience-intersections';
const SOURCE = 'https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/EEINFODV.csv';
const KEY = 'iscIntersectionGroup';
const groupIds = ['indigenous-women','indigenous-executives'];
const codes = ['Q24','Q28','Q34','Q42','Q43','Q45','Q47','Q52','Q53','D57_1','Q58','Q62l','Q65','Q69l','Q84','Q86'];
const measures = [
 [[71,695],[76,695],[59,695],[44,695],[54,695],[56,695],[66,695],[37,695],[78,695],
  [37,695],[20,695],[46,135],[13,695],[52,90],[31,695],[65,225]],
 [[74,40],[86,40],[74,40],[42,40],[63,40],[66,40],[82,40],[53,40],[81,40],
  [30,40],[21,40],null,null,null,[20,40],null]
];
const assets = new Set([
 ROOT+'index.html',ROOT+'fr.html',ROOT+'page.css',ROOT+'aran-reader.css',
 ROOT+'aran-reader.js',ROOT+'p18-intersections.js','isc/site.css','isc/extra.css',
 'gc-shared-shell.css','gc-shared-shell.js','isc/group-toolkit/group-toolkit.css',
 'isc/group-toolkit/group-toolkit.js','assets/aran-design.css'
]);
const assetPins = {
 [ROOT+'aran-reader.css']:'8caadb7ff8ed03d6a1e47398d43031b8e40de210',
 [ROOT+'p18-intersections.js']:'5bf1617528f3524b8a2d53ae5c066c62905c703f'
};
const languages = {
 en:{route:ROOT+'index.html',pin:'928ac5e776517bb0627c148a828230a76244205d',
  org:'Indigenous Services Canada', groups:['Indigenous women','Indigenous executives'],
  title:'Workplace survey results for Indigenous subgroups', label:'Survey group',
  sourceLabel:'Treasury Board: original 2024 survey results (CSV)', pending:'Not published',
  status:'Published', caveats:['Group membership may overlap.','Do not add the groups together or treat differences as a ranking.','Only eligible respondents were asked','A result marked Not published is not zero.'],
  headers:['Organization','Group','Question','Published response','Published percentage','Rounded responses','Publication status','Source marker'],
  csv:['144847458ff348bad21f682024f6e29b1f4f0ffdf3215cbd49a15e7d6b6a2717','da9a75f46b414ce7a37d463cd41b48380cd733dc87720242679e1b7972fc591a'], sizes:[1649,1718]},
 fr:{route:ROOT+'fr.html',pin:'7842f4ff73a72c36d57b430d25a4bf993a129e8b',
  org:'Services aux Autochtones Canada', groups:['Femmes autochtones','Cadres autochtones'],
  title:'Résultats du sondage en milieu de travail par sous-groupe autochtone',label:'Groupe du sondage',
  sourceLabel:'Conseil du Trésor : résultats originaux du sondage de 2024 (CSV)',pending:'Non publié',
  status:'Publié',caveats:['Une même personne peut appartenir aux deux groupes.','N’additionnez pas les groupes et n’interprétez pas les écarts comme un classement.','Seules les personnes admissibles ont répondu','Un résultat non publié ne vaut pas zéro.'],
  headers:['Organisation','Groupe','Question','Réponse publiée','Pourcentage publié','Réponses arrondies','État de la publication','Marqueur source'],
  csv:['b7d0e63c2936b5993e3d2244671251780ee2decf8c4de1e64b1665f2f0bc913f','01f36f7ae84288f73f76209b4b24a5d755fa2aa39d505f4ea26b4177db660dbb'], sizes:[1737,1726]}
};
const sha = b => createHash('sha256').update(b).digest('hex');
const blob = b => createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const clean = s => s.replace(/\s+/gu,' ').trim();
function expectedRow(i,j) {
 const pair=measures[j][i];
 return [codes[i],i<9?'POSITIVE':'ANSWER1=AGREE',pair?String(pair[0]):'',pair?String(pair[1]):'',pair?'published':'suppressed',pair?'':'X'];
}
function parseLocalData(href, lang, j) {
 const cfg=languages[lang], stem='data:text/csv;charset=utf-8,';
 assert.ok(href.startsWith(stem),'Expected native local data URL, without remote download');
 const bytes=Buffer.from(decodeURIComponent(href.slice(stem.length)),'utf8');
 assert.equal(bytes.length,cfg.sizes[j]);
 assert.equal(sha(bytes),cfg.csv[j]);
 assert.deepEqual([...bytes.subarray(0,3)],[239,187,191]);
 const payload=bytes.subarray(3).toString('utf8');
 assert.ok(payload.endsWith('\r\n'));
 const [header,...rows]=payload.slice(0,-2).split('\r\n').map(line=>{
  assert.match(line,/^"(?:[^"]|"")*"(?:,"(?:[^"]|"")*")*$/u);
  return [...line.matchAll(/"((?:[^"]|"")*)"/gu)].map(m=>m[1].replaceAll('""','"'));
 });
 assert.deepEqual(header,cfg.headers);
 assert.deepEqual(rows,codes.map((_,i)=>{
  const [code, field, pct, count, status, marker]=expectedRow(i,j);
  return [cfg.org,cfg.groups[j],code,field,pct,count,status==='published'?cfg.status:cfg.pending,marker];
 }));
 return {bytes:bytes.length,sha256:sha(bytes)};
}
async function verifyIscIndigenous983({page,base,lang,width,touch,release,assertNoRateLimit}) {
 const cfg=languages[lang], scope=new URL(base);
 assert.ok(cfg);
 assert.ok(scope.href===PUBLIC_BASE || (scope.protocol==='http:' && ['127.0.0.1','localhost','[::1]'].includes(scope.hostname)));
 assert.ok([390,1280].includes(width));assert.equal(touch,width===390);
 const assetsSeen=new Map(), receipts=[];
 const observe=response=>{const u=new URL(response.url()), rel=u.pathname.slice(scope.pathname.length);
  if(u.origin===scope.origin && Object.hasOwn(assetPins,rel)) assetsSeen.set(rel,response);
 };
 page.on('response',observe);
 try {
  // Separate first/default and direct selected bookmark visits. No click, tap, download or offsite request.
  for(let j=0;j<groupIds.length;j++) {
   const wanted=new URL(cfg.route,scope);wanted.searchParams.set('lang',lang);
   if(j===1) wanted.searchParams.set(KEY,groupIds[j]);
   wanted.hash=ANCHOR;
   assertNoRateLimit();
   const main=await page.goto(wanted.href,{waitUntil:'load'});
   assertNoRateLimit();
   assert.ok(main);
   assert.equal(main.status(),200);
   assert.equal(blob(await main.body()),cfg.pin);
   for(const [path,pin] of Object.entries(assetPins)) {
    const a=assetsSeen.get(path);
    assert.ok(a,'Missing scoped asset response: '+path);
    assert.equal(a.status(),200);assert.equal(blob(await a.body()),pin);
   }
   const current=new URL(page.url());
   assert.equal(current.origin,wanted.origin);assert.equal(current.pathname,wanted.pathname);
   assert.equal(current.hash,ANCHOR);assert.equal(current.searchParams.get(KEY),j?groupIds[j]:null);
   assert.equal((await page.locator('html').getAttribute('lang')).split('-')[0],lang);
   const host=page.locator(ANCHOR);
   assert.equal(await host.count(),1);
   assert.equal(await page.locator('#experience').count(),1);
   assert.equal(clean(await host.locator('h2').innerText()),cfg.title);
   const paragraphs=clean((await host.locator(':scope > p').allInnerTexts()).join(' '));
   for(const phrase of cfg.caveats) assert.ok(paragraphs.includes(phrase),phrase);
   const src=host.locator('p.source a');
   assert.equal(await src.getAttribute('href'),SOURCE);
   assert.equal(clean(await src.innerText()),cfg.sourceLabel);
   const controls=host.locator('[data-p18-controls]');
   await controls.waitFor({state:'visible'});
   assert.equal(clean(await controls.locator('label').innerText()),cfg.label);
   assert.equal(await controls.locator('select').inputValue(),groupIds[j]);
   const panels=host.locator('[data-p18-group]');
   assert.equal(await panels.count(),2);
   for(let k=0;k<2;k++) {
    const panel=host.locator('[data-p18-group="'+groupIds[k]+'"]');
    assert.equal(await panel.isVisible(),k===j);
    assert.equal(clean(await panel.locator('caption').textContent()),cfg.groups[k]);
    const rows=await panel.locator('tbody tr').evaluateAll(rr=>rr.map(r=>({
      data:['code','field','pct','n','status','marker'].map(k=>r.dataset[k]),
      cells:[...r.querySelectorAll('td')].map(n=>n.textContent.trim())
    })));
    assert.equal(rows.length,16);
    rows.forEach((row,i)=>{
      const exp=expectedRow(i,k);
      assert.deepEqual(row.data,exp);
      assert.equal(row.cells.length,3);
      if(exp[4]==='suppressed') assert.deepEqual(row.cells.slice(1),[cfg.pending,cfg.pending]);
      else {
       assert.match(row.cells[1],/%/);
       assert.equal(row.cells[1].replace(/\D/g,''),exp[2]);
       assert.equal(row.cells[2].replace(/\D/g,''),exp[3]);
      }
    });
   }
   const link=controls.locator('[data-p18-download]');
   const suggested='isc-indigenous-intersections-2024-'+groupIds[j]+'-'+lang+'.csv';
   assert.equal(await link.getAttribute('download'),suggested);
   const payload=parseLocalData(await link.getAttribute('href'),lang,j);
   assertNoRateLimit();
   receipts.push({group:groupIds[j],rows:16,suggested,...payload});
  }
 } finally {page.off('response',observe);}
 return {route:cfg.route,anchor:ANCHOR,mode:'read-only bookmarks and generated data URL; no native download',htmlGitBlob:cfg.pin,assets:assetPins,source:SOURCE,published:28,suppressed:4,downloads:receipts};
}
module.exports={verifyIscIndigenous983,parseLocalData,assets};
