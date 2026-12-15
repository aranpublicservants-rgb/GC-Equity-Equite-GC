'use strict';
/* H04: the homepage branch table uses the same ANSCOUNT gate as department profiles. */
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'..','gc-dashboard.js'),'utf8');
const pick=re=>{const m=src.match(re);A.ok(m,'missing '+re);return m[0]};
const code=[pick(/const branchValue=[^\n]+/),pick(/function branchRowState\([^\n]+/),pick(/function branchCell\([^\n]+/)].join('\n');
const meta={schema:['ANS1','ANS2','ANS3','ANS4','ANS5','ANS6','ANS7','MOSTPOS','NEUTRAL','MOSTNEG','AGREE','SCORE100','ANSCOUNT']};
const X=9999,row=(agree,n)=>['200',4,116,agree,100-agree,X,X,X,X,X,X,X,X,agree,X,n];
for(const french of [false,true])test('four states '+(french?'FR':'EN'),()=>{
 const ctx={L:(e,f)=>french?f:e,N:v=>String(v),missing:()=>french?'Non publié':'Not published'};vm.createContext(ctx);vm.runInContext(code+';this.cell=branchCell;this.state=branchRowState;',ctx);
 const supp=french?'Supprimé':'Suppressed',zero=french?'0 répondant • Sans objet':'0 respondents • Not applicable';
 A.equal(ctx.cell(row(0,25),meta,'AGREE'),'0');A.equal(ctx.state(row(0,25),meta),'ok');
 A.equal(ctx.cell(row(15,30),meta,'AGREE'),'15');
 A.equal(ctx.cell(row(7,null),meta,'AGREE'),supp);A.equal(ctx.cell(row(7,null),meta,'ANSCOUNT'),supp);
 A.equal(ctx.cell(row(7,X),meta,'AGREE'),supp);A.equal(ctx.cell(row(7,''),meta,'AGREE'),supp);
 const z=['200',4,116,0,0,0,0,0,0,0,0,0,0,0,0,0];
 A.equal(ctx.state(z,meta),'zero');A.equal(ctx.cell(z,meta,'AGREE'),zero);A.equal(ctx.cell(z,meta,'MOSTPOS'),zero);A.equal(ctx.cell(z,meta,'ANSCOUNT'),'0');
 A.equal(ctx.cell(row(15,30),meta,'SCORE100'),french?'Non publié':'Not published');
});
