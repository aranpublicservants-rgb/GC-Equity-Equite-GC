/* Experimental concept-pair routing. No production ranking change. */
const fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const src=read('gc-built-in-ai.js'),probe=read('scripts/probe-keyword-search.cjs');
const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const body=src.slice(src.indexOf('(()=>'),src.indexOf('window.GCEBuiltIn='))+'return {lexical,route,norm,orgDoc};})();';
const mk=lang=>new Function('window','document','URL','location','fetch','return '+body)({},{currentScript:{src:base+'gc-built-in-ai.js'},documentElement:{lang}},URL,new URL(base),async()=>({ok:false}));
const models={en:mk('en'),fr:mk('fr')},norm=models.en.norm;
const old=new Function(probe.slice(probe.indexOf("const A="),probe.indexOf("const idx="))+"return [Q,Q2];")();
const fresh=json('scripts/keyword-search-fresh-2026-11-30.json').queries;
const sets=[...old,json('scripts/keyword-search-illustrative-2026-11-30.json').queries,fresh,fresh.filter(q=>q[0]==='en'),fresh.filter(q=>q[0]==='fr')];
const ds=[...models.en.route,...json('assets/department-pages.json').organizations.map(models.en.orgDoc),...json('assets/local-search-pages.json').docs,...json('assets/search-index.json').docs].filter(d=>!/^https?:/.test(d.url)||d.url.startsWith(base)).filter(d=>!/(?:^|\/)(?:racialized-executives|communities\/filipino|youth)(?:\/|$)/i.test(d.url));
const rules=[
["duty-to-accommodate/",[/medical|doctor|diagnos|autis|adhd|disabil|handicap|maladie|medecin|tdah|autis|sensor|screen reader|ergonom|religio|ramadan|childcare|caregiv|garde|familial/,/work|office|schedule|request|denied|need|support|adjust|desk|travail|bureau|horaire|demande|refus|besoin|amenag|adapt/]],
["duty-to-accommodate/",[/telework|teletravail|remote work|return.*office|retour.*bureau|retourner.*bureau|flexible schedule|horaire flexible|horaire modifie|modified schedule/,/refus|deni|reject|rejet|need|ask|demand|force|oblig|approv|permission|can|peut|employer|employeur/]],
["recourse/",[/humili|intimid|bull|demot|retrograd|disciplin|unfair|injust|represaille|retaliat|complaint|plainte|harcel|discrimin|denonc|reprisal/,/work|manager|boss|director|meeting|supervisor|speaking|speak|report|treat|letter|job|travail|gestionnair|patron|directeur|reunion|superviseur|signale|trait|lettre|emploi|plainte|options|grief/]],
["career-development/",[/promotion|acting|interim|interview|entrevue|competition|concours|career|carriere|hire|hiring|embauche|manager|gestionnair|language test|test linguistique|candidat|advanc|avancement/,/pick|pass|appl|prep|train|chois|postul|formati|blocked|holding|ignore|never|jamais|select|selection|board|comite|aspir|future|futur/]],
["racism-hazard-prevention/",[/racis|discrimin|hostil|accent|bully|intimid|panic|panique|stress|sick|malade|unsafe|toxique|toxic/,/work|team|manager|health|mental|office|travail|equipe|gestionnair|sante|bureau|milieu/]],
["departmental-plans-2026-27/",[/department|minist|organis|agency/,/plan|commit|engag|promis|promise|target|cible|prevoi|prevoit/]],
["systemic-change/",[/leader|executive|dirigeant|cadre|management|decision|policy|politique|regle|rule|process|processus/,/change|action|remove|fair|equity|equite|barrier|obstacle|mesure|retir|modif|changement|exclu|propos/]],
["equity-history/",[/equity|equite|employment|emploi|federal|employee|employe|designated|designe/,/history|histoire|historique|report|rapport|abella|once|autrefois|origins|origine/]],
["explorer.html",[/representation|workforce|effectif|survey|sondage|statistics|statistiques|figures|chiffres|donnees|data|number|nombre/,/department|minist|organis|group|groupe|employee|employe|staff|personnel|public service|fonction publique|disabil|handicap|black|noir|indigenous|autochtone/]],
["barrier-comparisons/",[/barrier|obstacle|gap|ecart|unequal|inequit|inegal|discrimin|underrepresent|sous represent/,/group|groupe|department|minist|organis|employee|employe|staff|personnel|compare|compar/]]
];
function topics(q){const n=norm(q);return new Set(rules.filter(([p,patterns])=>patterns.every(re=>re.test(n))).map(([p])=>p))}
function bonus(d,ts){let b=0;for(const p of ts){if(d.url===p)b=Math.max(b,d.guide?24:14);else if(p.endsWith('/')&&d.url.startsWith(p))b=Math.max(b,5)}return b}
function evalSet(qs){let a=0,b=0,activated=0,changes=[];for(const [lang,q,want] of qs){let ts=topics(q);if(ts.size)activated++;let rows=ds.map(d=>({u:d.url,s:models[lang].lexical(d,q),b:bonus(d,ts)}));function hit(mode){let seen=new Set();const top=rows.map(r=>({u:r.u,s:r.s+(mode?r.b:0)})).filter(r=>r.s>0).sort((a,b)=>b.s-a.s).filter(r=>{const k=r.u.startsWith(base)?r.u.slice(base.length):r.u;if(seen.has(k))return false;seen.add(k);return true}).slice(0,3);return top.some(x=>want.some(w=>x.u.includes(w)))}let x=hit(false),y=hit(true);a+=+x;b+=+y;if(x!==y)changes.push({q,improved:y});}return {n:qs.length,baseline:a,experiment:b,activated,changes}}
console.log(JSON.stringify({documents:ds.length,results:sets.map(evalSet)},null,2));
