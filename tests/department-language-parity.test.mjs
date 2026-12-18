import assert from 'node:assert/strict';
import {test} from 'node:test';
import {inspect,regressions} from '../scripts/check-department-language-parity.mjs';
const sec=(id,rows)=>'<section><h2 id="'+id+'">Evidence</h2><table><caption>Data</caption><tbody>'+Array.from({length:rows},()=>'<tr><td>value</td></tr>').join('')+'</tbody></table></section>';
const page=(en,fr)=>'<main><div id="lang-en" lang="en">'+en+'</div><div id="lang-fr" lang="fr" hidden>'+fr+'</div></main>';
test('equal bilingual evidence is accepted even with distinct translated anchors',()=>{
 const a=inspect(page(sec('representation',2),sec('representation-fr',2)));
 assert.equal(a.status,'paired');assert.deepEqual(regressions(a,a),[]);
 assert.equal(a.languages.fr.metrics.rows,2);
});
test('one-sided data removal and French wrapper loss are regressions',()=>{
 const before=inspect(page(sec('a',3),sec('b',3)));
 const after=inspect(page(sec('a',3),sec('b',2)));
 assert.ok(regressions(before,after).some(x=>x.metric==='rows'));
 assert.ok(regressions(before,inspect('<div id="lang-en">'+sec('a',3)+'</div>')).some(x=>x.type==='paired-language-wrapper-lost'));
});
test('unchanged pre-existing imbalance is reported but not a new regression; widening is blocked',()=>{
 const a=inspect(page(sec('a',3),sec('b',2)));
 assert.deepEqual(regressions(a,a),[]);
 assert.ok(regressions(a,inspect(page(sec('a',4),sec('b',2)))).some(x=>x.metric==='rows'));
 assert.deepEqual(regressions(a,inspect(page(sec('a',3),sec('b',3)))),[]);
});
test('per-section regression cannot be hidden by compensating row loss in a different section',()=>{
 const a=inspect(page(sec('a',2)+sec('c',2),sec('b',2)+sec('d',2)));
 const b=inspect(page(sec('a',1)+sec('c',3),sec('b',2)+sec('d',2)));
 assert.equal(b.languages.en.metrics.rows,b.languages.fr.metrics.rows);
 assert.ok(regressions(a,b).some(x=>x.scope==='a / b'&&x.metric==='rows'));
});
test('both-language reorganization is allowed and one-sided anchor loss is detected',()=>{
 const a=inspect(page(sec('a',2)+sec('c',1),sec('b',2)+sec('d',1)));
 assert.deepEqual(regressions(a,inspect(page(sec('c',1)+sec('a',2),sec('d',1)+sec('b',2)))),[]);
 assert.ok(regressions(a,inspect(page(sec('a',2)+sec('c',1),sec('b',2)+sec('other',1)))).some(x=>x.type==='one-sided-anchor-loss'));
});
test('template tables excluded and unsupported layouts explicitly reported',()=>{
 const a=inspect(page(sec('a',1)+'<template>'+sec('x',5)+'</template>',sec('b',1)));
 assert.equal(a.languages.en.metrics.rows,1);
 assert.equal(inspect('<main>Separate language file</main>').status,'unsupported-wrapper');
});
