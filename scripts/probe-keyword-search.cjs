/* Measure how often the keyword search puts an acceptable page in its top 3 for plain-language questions.
   Prints a hit rate; it asserts nothing. Usage: node scripts/probe-keyword-search.cjs

   Why this exists (2026-11-30): extending the topic rules with phrases copied from a probe set took that set from
   28 misses of 59 to 0, but the same change only moved a held-out set from 23 misses of 44 to 21. Tuning on the
   phrases you measure with measures nothing. Add new questions here only AFTER a change, and treat each set as
   spent once you tune against it. The best-match score is a better lever than more patterns: see WEAK_MATCH
   in gc-built-in-ai.js. */
const fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'..');
const src=fs.readFileSync(path.join(root,'gc-built-in-ai.js'),'utf8');
const body=src.slice(src.indexOf('(()=>'),src.indexOf('window.GCEBuiltIn='))+'return {lexical,route};})();';
const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const mk=lang=>new Function('window','document','URL','location','fetch','return '+body)({},{currentScript:{src:base+'gc-built-in-ai.js'},documentElement:{lang}},URL,new URL(base),async()=>({ok:false}));
const A='duty-to-accommodate',R='recourse',C='career-development',H='racism-hazard-prevention',O='organizations.html',B='barrier-comparisons',S='systemic-change',E='equity-history',P='departmental-plans-2026-27',I='accessibility',X='explorer.html';
// HELD OUT: written after the rules were extended, using wording not present in the rule patterns.
const Q=[
['en','Can I get a quiet workspace because of my autism',[A]],['en','My manager will not approve my telework request',[A]],['en','I observe Ramadan and need adjusted hours',[A]],['en','How do I ask for a modified schedule for childcare',[A]],['en','I need a screen reader at my desk',[A,I]],
['fr','Puis-je obtenir un espace calme en raison de mon autisme',[A]],['fr','Mon gestionnaire refuse ma demande de télétravail',[A]],['fr','Je jeûne pendant le ramadan et j’ai besoin d’un horaire ajusté',[A]],['fr','Comment demander un horaire modifié pour la garde de mes enfants',[A]],
['en','My boss humiliated me in a meeting',[R,H]],['en','I was demoted after I spoke up',[R]],['en','Where do I report bullying',[R,H]],['en','I got a disciplinary letter that I think is not fair',[R]],['en','Someone made a false complaint about me',[R]],
['fr','Mon patron m’a humilié en réunion',[R,H]],['fr','J’ai été rétrogradé après avoir dénoncé la situation',[R]],['fr','Où signaler de l’intimidation',[R,H]],['fr','J’ai reçu une lettre disciplinaire que je trouve injuste',[R]],
['en','I never get picked for acting roles',[C]],['en','How do I prepare for an EX competition',[C]],['en','I applied twenty times and never got an interview',[C]],['en','My second language test results are holding me back',[C]],
['fr','Je ne suis jamais choisi pour les postes intérimaires',[C]],['fr','Comment me préparer à un concours de niveau EX',[C]],['fr','J’ai postulé vingt fois sans jamais obtenir d’entrevue',[C]],
['en','My team makes fun of my accent',[H,R]],['en','I get panic attacks because of my manager',[H]],['en','Racism at work is damaging my health',[H]],['fr','Mon équipe se moque de mon accent',[H,R]],['fr','Le racisme au travail nuit à ma santé',[H]],
['en','How can I convince executives to change our hiring process',[S]],['en','I want to propose a policy change',[S]],['fr','Je veux proposer un changement de politique',[S]],['fr','Comment convaincre les cadres de changer notre processus d’embauche',[S]],
['en','How did the Employment Equity Act come about',[E]],['en','What happened with the Abella report',[E]],['fr','Historique de la Loi sur l’équité en matière d’emploi',[E]],
['en','Does my department have an action plan on racism',[P,H]],['en','What targets did the department set',[P]],['fr','Quels engagements ont été pris par mon ministère',[P]],['fr','Mon ministère a-t-il un plan d’action contre le racisme',[P,H]],
['en','Is my department better than average',[O,X,B]],['en','Show me representation of women by department',[O,X]],['fr','Mon ministère est-il meilleur que la moyenne',[O,X,B]]];
const idx=JSON.parse(fs.readFileSync(path.join(root,'assets/search-index.json'),'utf8')).docs;
const loc=JSON.parse(fs.readFileSync(path.join(root,'assets/local-search-pages.json'),'utf8')).docs;
const ds=[...mk('en').route,...loc,...idx];
const hit=(u,want)=>want.some(w=>u.includes(w));
let bad=0;const miss=[];
for(const [lang,q,want] of Q){
 const a=mk(lang);
 const r=ds.map(d=>({u:d.url||'',s:a.lexical(d,q)})).filter(x=>x.s>0).sort((x,y)=>y.s-x.s).slice(0,3);
 if(!r.some(x=>hit(x.u,want))){bad++;miss.push(lang+' | '+q+' | got '+(r.map(x=>x.u.replace(/^.*GC-Equity-Equite-GC\//,'').slice(0,40)+':'+x.s).join(', ')||'(no results)')+' | want '+want.join('/'))}
}
console.log('HELD-OUT misses '+bad+' / '+Q.length);
miss.forEach(m=>console.log(' MISS '+m.slice(0,230)));
