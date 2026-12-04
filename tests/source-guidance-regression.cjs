'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const html=read('recourse/index.html');
const d=JSON.parse(html.match(/<script id="data-json" type="application\/json">([\s\S]*?)<\/script>/)[1]);
for(const id of ['conflict','informal','ethics','wellbeing']){
 const issue=d.issues.find(x=>x.id===id);assert.ok(issue,id);
 assert.match(issue.deadline,/section 62/);assert.match(issue.deadline_fr,/article 62/);
 assert.ok(issue.refs.includes('reg62'));assert.match(issue.deadline,/Do not assume other/);
}
const union=d.issues.find(x=>x.id==='union');assert.match(union.deadline,/188\(b\) and \(c\)/);assert.ok(union.refs.includes('s190'));
assert.match(d.sources.reg62,/section-62\.html$/);assert.match(d.sources_fr.reg62,/article-62\.html$/);
const guide=read('where-data-agree-guide.html'),js=read('where-data-agree.js');
assert.doesNotMatch(guide,/pattern across 10 organizations is weaker/);
assert.doesNotMatch(js,/Most certain link|it would happen by chance less than 1 time/);
assert.match(js,/A p-value is not the probability/);
assert.equal(JSON.parse(read('data/where-data-agree.json')).rules.clear_q,0.1);
console.log('PASS bilingual source-grounded deadline and statistical wording regression');
