const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const reg=json('assets/department-pages.json'),rest=json('assets/restored-datasets.json'),hosted=json('assets/hosted-datasets.json'),psc=json('assets/psc-organization-index.json'),scopes=json('assets/organization-source-scopes.json');
const source=read('assets/contextual-source-files.js'),section=source.slice(source.indexOf('const norm='),source.indexOf('// RFC-style CSV reading'));
const routing=new Function('group',section+';return {makeRows,matchRegistry}');
const groups=new Function(source.slice(source.indexOf('const groups='),source.indexOf('const group=groups'))+';return groups')();
const files=rows=>{for(const row of rows){assert.ok(fs.existsSync(path.join(root,row.path)),row.path);assert.ok(!row.path.split('/').includes('..'));}};
test('all organization profiles route only to indexed source files with matching published identities',()=>{
 const {makeRows,matchRegistry}=routing(null),match=matchRegistry(reg);let count=0;
 for(const o of reg.organizations){assert.ok(fs.existsSync(path.join(root,o.path,'index.html')),o.path);const rows=makeRows(reg,rest,hosted,psc,scopes,o);files(rows);for(const r of rows)assert.equal(match(r.scope),o.id,r.path);count+=rows.length;}
 assert.ok(count>0);console.log('Organization source-file choices:',count);
 assert.equal(match('Federal Public Service'),null);assert.equal(match('Small - Average'),null);
});
test('all six group hubs have relevant public and organization choices without employer leakage',()=>{
 for(const [route,g] of Object.entries(groups)){const page=route.endsWith('/')?route+'index.html':route;assert.ok(fs.existsSync(path.join(root,page)),page);const {makeRows,matchRegistry}=routing(g),match=matchRegistry(reg);const totals=makeRows(reg,rest,hosted,psc,scopes,null);assert.ok(totals.length>0,route);files(totals);let count=0;
 for(const o of reg.organizations){const rows=makeRows(reg,rest,hosted,psc,scopes,null,o);files(rows);for(const r of rows){assert.equal(match(r.scope),o.id);assert.equal(r.type,'group-breakdown');}count+=rows.length;}assert.ok(count>0,route);console.log(g.key,'department-specific choices:',count);
 }
});
test('source catalogue has a valid contextual destination for every in-scope register entry',()=>{
 const cat=read('data-catalogue.html'),code=cat.slice(cat.indexOf('const evidenceRoutes='),cat.indexOf('function contextLinks('));const routes=new Function(code+';return relatedPages')();
 const records=json('data/source-register-status.json').rows.filter(r=>!r.excluded);for(const r of records){const links=routes(r);assert.ok(links.length,r.id);for(const [u] of links){const file=u.split(/[?#]/)[0];assert.ok(fs.existsSync(path.join(root,file.endsWith('/')?file+'index.html':file)),r.id+' '+u);}}console.log('In-scope records checked:',records.length);
});
test('every published sitemap URL resolves to an actual HTML file',()=>{
 const urls=[...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(x=>new URL(x[1]));assert.ok(urls.length>=230);
 for(const u of urls){const p=decodeURIComponent(u.pathname.replace(/^\/GC-Equity-Equite-GC\//,''));assert.ok(fs.existsSync(path.join(root,p.endsWith('/')||!p?p+'index.html':p)),u.href);}
 console.log('Sitemap entries checked:',urls.length);
});
test('CSV parser preserves quoting, newlines, zero and suppression',()=>{
 const parser=source.slice(source.indexOf('function csv('),source.indexOf('function makeCsv('));const csv=new Function(parser+';return csv')();
 assert.deepEqual(csv('\uFEFFGroup,Value,Note\r\n"A, B",0,"line 1\nline 2"\r\nC,X,"a""b"'),[['Group','Value','Note'],['A, B','0','line 1\nline 2'],['C','X','a"b']]);
});

test('filtered CSV export preserves numeric cells and guards spreadsheet formulas',()=>{
 const code=source.slice(source.indexOf('function makeCsv('),source.indexOf('async function read('));
 const makeCsv=new Function(code+';return makeCsv')();
 const csv=makeCsv(['Group','Value'],[['A, B','0'],['C','-2.3'],['D','=2+2'],['E',' +SUM(A1:A2)'],['F','X'],['G','a"b']]);
 assert.equal(csv,'\uFEFF"Group","Value"\r\n"A, B","0"\r\n"C","-2.3"\r\n"D","\'=2+2"\r\n"E","\' +SUM(A1:A2)"\r\n"F","X"\r\n"G","a""b"');
});

test('same-question comparisons retain exact categories and published zeros, never aggregate or chart suppressed values',()=>{
 const code=source.slice(source.indexOf('function comparableShares('),source.indexOf('function shareComparison('));
 const compare=new Function(code+';return comparableShares')(),headers=['category','question','question_value_e','shr_w_resp','total_w_resp'];
 const rows=[['A','Q1','Yes','0.5','12'],['B','Q1','Yes','X','20'],['C','Q1','Yes','0','0'],['D','Q1','Yes','0.4','9999'],['E','Q1','Yes','0.1','20'],['E','Q1','Yes','0.2','20'],['A','Q1','No','0.5','12'],['A','Q2','Yes','1','24']];
 assert.deepEqual(compare(headers,rows,'category','Q1','Yes'),[{category:'A',share:0.5,total:'12'},{category:'B',share:null,total:null},{category:'C',share:0,total:'0'},{category:'D',share:0.4,total:'9999'}]);
 assert.deepEqual(compare(headers,rows,'category','Q2','Yes'),[{category:'A',share:1,total:'24'}]);
 assert.deepEqual(compare(headers,rows,'missing','Q1','Yes'),[]);
});
