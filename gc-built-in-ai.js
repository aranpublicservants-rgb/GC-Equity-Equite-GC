/* GC Equity: local search, summaries and evidence-to-briefing tools. No service keys. */
(()=>{'use strict';
if(window.GCEBuiltIn)return;
const script=document.currentScript,base=new URL('.',script.src);
const fr=()=>document.documentElement.lang.toLowerCase().startsWith('fr'),t=(a,b)=>fr()?b:a;
const clean=x=>String(x??'').replace(/\s+/g,' ').trim(),norm=x=>clean(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const el=(tag,txt,parent)=>{const e=document.createElement(tag);if(txt!==null)e.textContent=txt;if(parent)parent.append(e);return e};
const btn=(txt,parent,fn)=>{const b=el('button',txt,parent);b.type='button';b.onclick=fn;return b};
const visible=e=>e&&!e.closest('[hidden],[aria-hidden="true"]')&&e.getClientRects().length>0;
const local=p=>new URL(p,base);
const url=p=>{try{const u=local(p);return /^https?:$/.test(u.protocol)?u:null}catch{return null}};
// Curated destinations for explicitly named communities, not new data or group aliases.
const communityDestinations={
 asian:Object.freeze({id:'named-community-asian',url:'racialized-racises/asian/',urlFr:'racialized-racises/asian/fr.html',en:'Asian public servants',fr:'Fonctionnaires asiatiques',guide:true}),
 filipino:Object.freeze({id:'named-community-filipino',url:'communities/filipino/',en:'Filipino public servants',fr:'Fonctionnaires philippins',guide:true})
};
function namedCommunityIntent(input){
 const q=norm(input);
 // A personal recourse or accommodation question should still use the support router.
 if(/\b(complaints?|grievance|recourse|deadline|workplace rights|my rights|plainte|grief|recours|delai|droits? au travail|accommodat[a-z]*|adaptation|billet medical|certificat medical)\b/.test(q))return [];
 const evidence=/\b(data|statistics|survey|results?|representation|staffing|workforce|workplace experience|public servants?|federal employees?|donnees|statistiques|sondage|saff|resultats?|effectif|dotation|experience au travail|fonctionnaires?|employes? federaux)\b/.test(q);
 const direct=/^(?:asian|asiatiques?|filipin[oa]s?|philippins?|philippine)$/.test(q);
 if(!evidence&&!direct)return [];
 const named=[];
 if(/\b(filipin[oa]s?|philippins?|philippine)\b/.test(q))named.push(communityDestinations.filipino);
 if(/\b(asian|asiatiques?)\b/.test(q))named.push(communityDestinations.asian);
 return named;
}
const allowed=d=>{const u=url(d.url);return u&&u.origin===base.origin&&u.pathname.startsWith(base.pathname)&&(!(/\/(?:racialized-executives|communities\/filipino|youth)(?:\/|$)/i.test(u.pathname))||d===communityDestinations.filipino)};
const route=[
['duty-to-accommodate/','Workplace accommodation','Mesures d’adaptation au travail','telework remote work disability medical note denied accommodation religious accommodation family status return office manager refusal','teletravail refus adaptation handicap certificat medical religion situation familiale retour bureau gestionnaire'],
['recourse/','Workplace rights and recourse','Droits et recours au travail','grievance complaint discrimination harassment retaliation reprisal union unfair treatment bullying deadline hostile environment','grief plainte discrimination harcelement represailles syndicat traitement injuste intimidation delai milieu hostile'],
['career-development/','Career development','Perfectionnement professionnel','promotion acting staffing hiring interview language training career advancement recruitment blocked','promotion interim dotation embauche entrevue formation linguistique avancement recrutement'],
['racism-hazard-prevention/','Racism and discrimination as workplace hazards','Racisme et discrimination comme risques au travail','psychological safety occupational health racism hostile environment stress mental health violence bullying','securite psychologique sante securite travail racisme milieu hostile stress sante mentale violence intimidation'],
['organizations.html','Departments and agencies','Ministères et organismes','department branch team organization workplace employee survey PSES comparison representation','ministere direction equipe organisme sondage SAFF comparaison representation'],
['barrier-comparisons/','Compare systemic barriers','Comparer les obstacles systémiques','barrier gap unequal outcomes compare departments discrimination systemic racism','obstacle ecart inegalite comparaison ministeres discrimination racisme systemique'],
['systemic-change/','Tools for systemic change','Outils de changement systémique','action recommendations policy process tweak senior leadership equity briefing intervention','action recommandations politique processus changement direction equite note intervention'],
['equity-history/','Federal equity history','Histoire de l’équité fédérale','history progress changes milestones employment equity','histoire progres changements jalons equite emploi'],
['departmental-plans-2026-27/','Departmental plans and commitments','Plans et engagements ministériels','commitment results accountability plan targets action leadership','engagement resultats responsabilisation plan cibles action direction'],
['accessibility-inclusion/','Accessibility and inclusion','Accessibilité et inclusion','accessibility disability accessibility plan inclusive barriers','accessibilite handicap plan obstacles inclusion'],
['explorer.html','Compare public service equity data','Comparer les données sur l’équité','workforce availability representation employment equity statistics gap compare survey trend changes','disponibilite effectif representation equite emploi statistiques ecart sondage tendance evolution']
].map((r,i)=>({id:'guide-'+i,url:r[0],en:r[1],fr:r[2],text:r[3],textFr:r[4],guide:true}));
let indexPromise,modelPromise,vectorsPromise,registryPromise,navigationPromise;
const orgDoc=o=>({id:'org-local-'+o.id,url:o.path,en:o.en,fr:o.fr,text:'Departmental profile: representation, staffing, PSES, employee groups, branches and commitments.',textFr:'Profil ministériel : représentation, dotation, SAFF, groupes, directions et engagements.'});
// An exact reviewed bilingual label is navigation, not a semantic inference.
const searchRegistry=()=>registryPromise??=getJSON('assets/department-pages.json').catch(()=>({organizations:[],redirects:{}}));
function exactNavigationMap(reg,rows){
 const byId=new Map(reg.organizations.map(o=>[o.id,o])),matches=new Map;
 function add(label,d){const k=norm(label);if(!k||!allowed(d))return;const key=url(d.url).href;let m=matches.get(k);if(!m){m=new Map;matches.set(k,m)}if(!m.has(key))m.set(key,d);}
 for(const o of reg.organizations){const target=byId.get(reg.redirects?.[o.id]||o.id);if(!target)continue;const d=orgDoc(target);for(const label of [o.en,o.fr,...(o.aliases||[])])add(label,d)}
 for(const r of rows){if(['departments','views'].includes(r.group)||r.path==='equity-history/employee-networks/historical-research/')continue;const d={id:'directory-exact-'+r.path,url:r.path,en:r.en,fr:r.fr,guide:true};add(r.en,d);add(r.fr,d)}
 // Match retired directory labels exactly, without treating them as the same employer.
 for(const [retired,id,en,frLabel] of [
  ['bank-of-canada-museum','bank-of-canada','Bank of Canada Museum','Musée de la Banque du Canada'],
  ['environmental-protection-review-canada','environmental-protection-tribunal-of-canada','Environmental Protection Review Canada',"Révision de la protection de l'environnement Canada"]
 ]){
  const target=byId.get(id);
  if(!target||byId.has(retired))continue;
  const d=orgDoc(target);add(en,d);add(frLabel,d);
 }
 // Preserve reviewed legacy labels even when their duplicate directory rows have been retired.
 // Explicit French-page labels retain that language; the old public-service URL redirects to the consolidated page.
 for(const [path,en,frLabel] of [
  // Tools now shown as tabs on systemic-change/decision-tools/ or as a section of call-to-action.html; the old address forwards there.
  ['systemic-change/commitments-tracker/','Commitments and accountability tracker','Suivi des engagements et de la responsabilisation'],
  ['systemic-change/decision-equity-check/','Decision equity check','Vérification de l’équité des décisions'],
  ['systemic-change/equity-impact-simulator/','Equity impact simulator','Simulateur des effets sur l’équité'],
  ['systemic-change/hr-process-toolkit/','HR process review toolkit','Outils d’examen des processus de ressources humaines'],
  ['systemic-change/managers-equity-toolkit/','The Manager’s Equity Toolkit','Trousse d’équité pour les gestionnaires'],
  ['career-development/index-fr.html','Career development (French page)','Perfectionnement professionnel dans la fonction publique'],
  ['communities/indigenous/fr.html','Indigenous public servants: data and barriers (French page)','Fonctionnaires autochtones : données et obstacles'],
  ['racism-hazard-prevention/index-fr.html','Racism and discrimination as workplace hazards (French page)','Le racisme et la discrimination comme risques professionnels'],
  ['equity.html','Equity across the public service','Équité dans l’ensemble de la fonction publique'],
  ['duty-to-accommodate/','Workplace accommodation: evidence and employee guidance','Mesures d’adaptation au travail : données et conseils aux employés'],
  ['isc/employees-with-disabilities/','Employees with disabilities at Indigenous Services Canada','Personnel en situation de handicap à Services aux Autochtones Canada'],
  ['accessibility-inclusion/','Accessibility and inclusion','Accessibilité et inclusion'],
  ['duty-to-accommodate/accessibility.html','Accessibility and plain-language statement','Déclaration sur l’accessibilité et le langage clair'],
  // Pages folded into a section of a main page; the old address forwards to that section.
  ['duty-to-accommodate/evidence.html','DTA Evidence Library','Bibliothèque de données sur les mesures d’adaptation'],
  ['evidence-review.html','Evidence quality review: 50 checks','Examen de la qualité des données : 50 vérifications'],
  ['fswep-browser.html','FSWEP public referral requests','Demandes de présentation de candidatures du PFETE'],
  ['recourse/companion/','Recourse Assistant','Assistant de recours'],
  ['where-data-agree-guide.html','How to use Where the data agree','Guide de l’outil Là où les données concordent'],
  ['website-directory/#browse','Websites and tools','Sites Web et outils par thème'],
  ['resource-library/','Resource library','Bibliothèque de ressources']
 ]){const d={id:'legacy-exact-'+path,url:path,en,fr:frLabel,guide:true};add(en,d);add(frLabel,d)}
 const unique=new Map;for(const [k,m] of matches)if(m.size===1)unique.set(k,m.values().next().value);return unique;
}
const exactNavigation=()=>navigationPromise??=Promise.all([searchRegistry(),getJSON('website-directory/routes.json').catch(()=>[])]).then(([reg,rows])=>exactNavigationMap(reg,rows)).catch(()=>new Map);
function preferExact(ranked,exact){if(!exact)return ranked;const key=url(exact.url).href;return [exact,...ranked.filter(d=>url(d.url)?.href!==key)].slice(0,12)}
const docs=()=>indexPromise??=Promise.all([fetch(local('assets/search-index.json')).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(x=>x.docs.filter(allowed)).catch(()=>[]),searchRegistry().then(x=>x.organizations.map(orgDoc).filter(allowed)).catch(()=>[]),fetch(local('assets/local-search-pages.json')).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(x=>x.docs.filter(allowed)).catch(()=>[])]).then(([a,b,p])=>[...route,...b,...p,...a]);
const stop=new Set('a an the my i me is are was were do does did can could would should to of in for on and or with about how what where which who why not at by from le la les un une des du de dans au aux et ou je mon ma mes est sont pour sur avec comment que qui quel quelle quoi'.split(' '));
const tokens=q=>norm(q).split(' ').filter(w=>w.length>1&&!stop.has(w));

// A bilingual, model-free topic router is always available, including on managed devices.
const topicRules=[
 ['duty-to-accommodate/',/work from home|remote work|telework|teletravail|workplace adjustment|medical note|medical documentation|return to (?:the )?office|back to (?:the )?office|accommod|adaptation|handicap|disability|religious observance|pratique religieuse|obligation familiale|family status|certificat medical/],
 ['recourse/',/file a complaint|file a grievance|grievance|complaint|recourse|reprisal|retaliation|harass|bully|union|deadline|grief|plainte|recours|represaille|harcel|syndicat|delai|unfair treatment|traitement injuste/],
 ['racism-hazard-prevention/',/psychological safety|unsafe workplace|hostile environment|mental health|occupational health|workplace violence|safety hazard|securite psychologique|milieu hostile|sante mentale|sante et securite|violence au travail|racism|racisme/],
 ['career-development/',/promotion|acting assignment|career|hiring|staffing|recruit|interview|language training|advance|carriere|avancement|embauche|dotation|recrutement|entrevue|formation linguistique|interim/],
 ['organizations.html',/compare (?:my |the )?department|compare (?:my |the )?agency|my branch|team results|comparer (?:mon |les )?ministere|ma direction|mon organisme|mon equipe|departmental profile|profil ministeriel/],
 ['barrier-comparisons/',/systemic barrier|unequal outcome|disparit|systemic racism|obstacle systemique|inegalite|racisme systemique|\bcompare (?:(?:the|workplace) )?barriers?\b|\bcomparer (?:(?:les|des) )?obstacles?\b/],
 ['systemic-change/',/briefing|management action|process review|policy change|senior leadership|note de breffage|note d information|examen des processus|haute direction|changement de politique|recommandation/],
 ['equity-history/',/history|historical|milestone|over time|histoire|historique|jalon|au fil du temps/],
 ['accessibility-inclusion/',/accessibility plan|accessible workplace|plan d accessibilite|accessibilite|inclusion/],
 ['explorer.html',/workforce availability|representation|employment equity|percentage point|survey result|public service wide|disponibilite|equite en matiere d emploi|point de pourcentage|resultat du sondage|saff|pses/]
];
const WEAK_MATCH=18;// below this the best match has no topic-rule boost (18 or 32) and at most a few incidental word hits
function topicScore(d,q){const text=norm(q);let s=0;for(const [path,re] of topicRules){if(!re.test(text))continue;if(d.url===path)s+=d.guide?32:18;else if(d.url.startsWith(path)&&path.endsWith('/'))s+=9}return s}

function lexical(d,q){const a=norm(d.en+' '+d.fr),b=norm(d.text+' '+d.textFr),w=tokens(q);return w.reduce((s,k)=>s+(a.includes(k)?6:b.includes(k)?(d.guide?5:1):0),0)+(a.includes(norm(q))?10:0)+topicScore(d,q)}
const embedText=d=>'passage: '+clean([d.en,d.fr,d.text,d.textFr].join(' ')).slice(0,2200);
const model=()=>modelPromise??=import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1').then(m=>m.pipeline('feature-extraction','Xenova/multilingual-e5-small',{dtype:'q8',device:'wasm'})).catch(e=>{modelPromise=null;throw e});
const vectorData=()=>vectorsPromise??=fetch(local('assets/semantic-vectors.json')).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).catch(()=>{vectorsPromise=null;return null});
function dot(a,b){if(a.length!==b.length)return -1;let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s}
async function semantic(q,ds){const [pipe,v]=await Promise.all([model(),vectorData()]);const query=Array.from((await pipe('query: '+q,{pooling:'mean',normalize:true})).data);let rows=[];
if(v?.model==='Xenova/multilingual-e5-small'&&v.rows?.length){const by=new Map(ds.map(d=>[d.id,d]));rows=v.rows.flatMap(r=>{const d=by.get(r.id);return d&&r.url===d.url&&r.text===embedText(d)?[{d,score:dot(query,r.vector)}]:[]})}
{const subset=rows.length?ds.filter(d=>d.guide):[...ds.filter(d=>d.guide),...ds.filter(d=>!d.guide).map(d=>({d,s:lexical(d,q)})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s).slice(0,24).map(x=>x.d)];for(let i=0;i<subset.length;i+=4){const batch=subset.slice(i,i+4),out=await pipe(batch.map(embedText),{pooling:'mean',normalize:true});rows.push(...batch.map((d,j)=>({d,score:dot(query,Array.from(out.data.slice(j*query.length,(j+1)*query.length)))})))}}
return rows.sort((a,b)=>b.score-a.score).slice(0,8).map(r=>r.d)}
function results(host,ds){host.replaceChildren();const list=el('ol',null,host),seen=new Set;for(const d of ds){const u=url(fr()&&d===communityDestinations.asian?d.urlFr:d.url);if(!u||!allowed(d))continue;const useFrench=fr()||/\/(?:index-fr\.html|fr\.html|fr\/)$/i.test(u.pathname);if(useFrench){if(u.pathname.endsWith('/recourse/'))u.pathname+='fr/';else if(u.pathname.endsWith('/racism-hazard-prevention/')||u.pathname.endsWith('/career-development/'))u.pathname+='index-fr.html';else if(u.pathname.endsWith('/communities/indigenous/'))u.pathname+='fr.html';u.searchParams.set('lang','fr')}else u.searchParams.set('lang','en');if(seen.has(u.href))continue;seen.add(u.href);const li=el('li',null,list),a=el('a',fr()?d.fr||d.en:d.en||d.fr,li);a.href=u.href;if(d.evidence){for(const line of d.evidence)el('p',t(line.en,line.fr),li).className='gce-source-answer';try{const source=new URL(d.source);if(source.protocol==='https:'&&['open.canada.ca','www.canada.ca'].includes(source.hostname)){const cite=el('a',t('Published survey source','Source publiée du sondage'),li);if(fr()&&source.hostname==='open.canada.ca')source.pathname=source.pathname.replace('/data/en/','/data/fr/');cite.href=source.href;}}catch{}}if(!d.guide||d.id?.startsWith('question-')&&!d.evidence){const text=clean(fr()?d.textFr||d.text:d.text||d.textFr);if(text)el('p',text.slice(0,180),li)}}if(!list.children.length){list.remove();const directory=new URL('website-directory/',base);const p=el('p',t('Try a shorter search or ','Essayez une recherche plus courte ou '),host);const a=el('a',t('browse the website directory','consultez le répertoire du site'),p);directory.searchParams.set('lang',fr()?'fr':'en');a.href=directory.href;p.append('.');}}
function rankView(out,first,other){
 if(!first.length){results(out,other.slice(0,8));return;}
 results(out,first);
 out.querySelector('ol')?.setAttribute('data-gce-assistant-best','1');
 const used=new Set(first.map(d=>url(d.url)?.href)),rest=other.filter(d=>!used.has(url(d.url)?.href)).slice(0,5);
 if(rest.length){const more=el('details',null,out);el('summary',t('Related resources','Ressources connexes'),more);const list=el('div',null,more);results(list,rest);}
}
function searchPanel(parent,home){const root=el('section',null,parent);root.id='gce-local-search';root.className='gce-local-panel';const title=el('h2',null,root),form=el('form',null,root);title.hidden=false;form.setAttribute('role','search');const label=el('label',null,form);label.htmlFor='gce-local-query';const input=el('input',null,form);input.id=label.htmlFor;input.type='search';input.maxLength=500;input.autocomplete='off';input.setAttribute('aria-describedby','gce-assistant-note');const submit=el('button',null,form);submit.type='submit';const clear=btn('',form,()=>{++runId;input.value='';out.replaceChildren();status.textContent='';clear.hidden=true;input.focus()});clear.hidden=true;input.addEventListener('input',()=>{++runId;out.replaceChildren();status.textContent='';clear.hidden=!input.value;});const note=el('p',null,root),examples=el('div',null,root),status=el('p','',root),out=el('div',null,root),advanced=el('details',null,root),advancedLabel=el('summary',null,advanced),advancedNote=el('p',null,advanced),smart=btn('',advanced,()=>run(true));note.id='gce-assistant-note';examples.className='gce-assistant-examples';out.className='gce-assistant-matches';advanced.className='gce-assistant-options';status.setAttribute('role','status');let runId=0;
function labels(){title.textContent=home?t('Site Assistant','Assistant du site'):t('Search by keyword','Rechercher par mot-clé');label.textContent=t('What would you like to find?','Que souhaitez-vous trouver?');input.placeholder=t('Enter a topic or question','Entrez un sujet ou une question');submit.textContent=t('Find answers','Trouver des réponses');clear.textContent=t('Clear','Effacer');advancedLabel.textContent=t('More search options','Autres options de recherche');smart.textContent=t('Search by meaning','Rechercher par sens');note.textContent=t('Ask in your own words. The assistant points to published data and relevant workplace guidance. Your question stays in this browser. Don’t enter personal details.','Posez votre question dans vos propres mots. L’assistant vous dirige vers des données publiées et des ressources utiles. Votre question reste dans ce navigateur. N’entrez pas de renseignements personnels.');advancedNote.textContent=t('This optional search may download about 118 MB plus supporting files. Regular search works without it.','Cette recherche facultative peut télécharger environ 118 Mo, en plus des fichiers nécessaires. La recherche ordinaire fonctionne sans ce téléchargement.');examples.replaceChildren();for(const r of [['Workforce representation','Représentation de l’effectif'],['Barriers to promotion','Obstacles à la promotion'],['Workplace harassment','Harcèlement au travail'],['Workplace accommodation','Mesures d’adaptation au travail']])btn(t(...r),examples,()=>{input.value=t(...r);run(false)})}
async function run(ai){if(ai&&smart.getAttribute('aria-disabled')==='true')return;const q=input.value.trim();if(!q){status.textContent=t('Enter a topic or choose an example.','Entrez un sujet ou choisissez un exemple.');return input.focus();}if(ai)smart.setAttribute('aria-disabled','true');try{clear.hidden=false;const id=++runId;status.textContent=t('Finding relevant resources…','Recherche de ressources pertinentes…');const [ds,navigation,matched]=await Promise.all([docs(),exactNavigation(),home&&window.GCEHomeIntent?window.GCEHomeIntent(q).catch(()=>[]):Promise.resolve([])]);const exact=navigation.get(norm(q)),scored=ds.map(d=>({d,s:lexical(d,q)})).filter(r=>r.s>0).sort((a,b)=>b.s-a.s),ranked=preferExact(scored.slice(0,12).map(r=>r.d),exact);if(id!==runId)return;const named=namedCommunityIntent(q);const first=exact?[exact]:named.length?named:matched.slice(0,3);rankView(out,first,ranked);// A best score under WEAK_MATCH means no topic rule matched and only a few incidental words did. Say so, and point to the meaning search, instead of presenting the list as a confident answer.
status.textContent=exact?t('Exact directory match, followed by related resources.','Correspondance exacte du répertoire, suivie de ressources connexes.'):first.length?t('Start here. These links match the topic and any organization or group named in your question.','Commencez ici. Ces liens correspondent au sujet ainsi qu’à tout organisme ou groupe nommé dans votre question.'):!ranked.length?t('No results found.','Aucun résultat trouvé.'):(scored[0]?.s||0)<WEAK_MATCH?t('These keyword matches may not fit. Try fewer words or open more search options.','Ces résultats par mots-clés peuvent ne pas convenir. Essayez moins de mots ou ouvrez les autres options de recherche.'):t('Topic and keyword matches.','Résultats par sujet et mot-clé.');if(ai){status.textContent=t('Loading meaning search; ordinary results remain available.','Chargement de la recherche par sens; les résultats ordinaires restent disponibles.');try{const hits=await semantic(q,ds);if(id===runId){rankView(out,first,[...hits,...ranked]);status.textContent=t('Resources matched by meaning. Check original sources.','Ressources trouvées par sens. Vérifiez les sources originales.')}}catch{if(id===runId)status.textContent=t('Search by meaning is unavailable on this device. Bilingual topic and keyword results are shown.','La recherche par sens n’est pas disponible sur cet appareil. Les résultats bilingues par sujet et mot-clé sont affichés.')}}}finally{if(ai)smart.removeAttribute('aria-disabled');}}
form.onsubmit=e=>{e.preventDefault();run(false)};labels();return ()=>{labels();if(input.value.trim()&&out.children.length)run(false);}}
const sources=root=>[...new Set([...root.querySelectorAll('a[href]')].filter(visible).map(a=>a.href).filter(s=>{try{return /(^|\.)(canada\.ca|gc\.ca|statcan\.gc\.ca|canlii\.org)$/.test(new URL(s).hostname)}catch{return false}}))];
const caveat=()=>t('Missing or suppressed values are not zero; never reconstruct them. Preserve reporting dates, response counts, populations, question wording and source-specific measures. Appointment share is not individual hiring probability. Commitments and reported activities are not verified outcomes. Differences are descriptive; they do not establish causation, discrimination or statistical significance. Use only displayed public information and organization-approved tools; do not include personal, protected or classified information.','Les valeurs manquantes ou supprimées ne sont pas nulles; ne les reconstituez jamais. Conservez les dates, les nombres de réponses, les populations, le libellé des questions et les mesures propres aux sources. La part des nominations n’est pas une probabilité individuelle d’embauche. Les engagements et activités déclarées ne sont pas des résultats vérifiés. Les écarts sont descriptifs et ne démontrent ni causalité, ni discrimination, ni signification statistique. Utilisez seulement les données publiques affichées et les outils autorisés par votre organisme; n’incluez aucun renseignement personnel, protégé ou classifié.');
const currentURL=()=>{const u=new URL(location.href);for(const k of [...u.searchParams.keys()])if(!['lang','org','dept','group','topic','view','brorg','brpair','brq','brunit'].includes(k))u.searchParams.delete(k);return u.href};
function snapshot(table){const root=table.closest('#branch-results,#gce-depth-root,.gce-data-block,section,article,.card')||document.querySelector('main')||document.body;const rows=exportTableRows(table);const filters=[...root.querySelectorAll('select')].filter(visible).map(s=>localizedNodeText(s.labels?.[0]||s)+': '+localizedNodeText(s.selectedOptions[0]));return {title:tableActionTitle(table),rows,filters,sources:sources(root),context:exportTableContext(table),url:currentURL()}}
function prompt(s){return [t('Draft a concise, evidence-based briefing in English. Use only the supplied figures. Distinguish observations, limitations and options for action. Cite the original source links; if none are listed, state that verification is required.','Rédigez une note concise et factuelle en français. Utilisez uniquement les chiffres fournis. Distinguez les observations, limites et options d’action. Citez les sources originales; si aucun lien ne figure, indiquez qu’une vérification est nécessaire.'),s.title,...(s.filters||[]),s.context||'',...(s.rows||[]).map(r=>r.join('\t')),t('Source links','Liens sources')+':\n'+(s.sources||[]).join('\n'),t('Supporting view','Vue justificative')+': '+s.url,caveat(),t('Identify questions for management and possible process changes; do not invent evidence or make legal findings.','Proposez des questions à la direction et des ajustements de processus; n’inventez pas de preuves et ne formulez pas de conclusions juridiques.')].join('\n\n')}
function copyPanel(parent,value){let area=parent.querySelector('textarea.gce-local-copy');if(!area){area=el('textarea',null,parent);area.className='gce-local-copy';area.rows=8;area.readOnly=true;area.setAttribute('aria-label',t('Briefing text','Texte de la note'))}area.value=value;area.focus();area.select();let status=parent.querySelector('.gce-copy-status');if(!status){status=el('p','',parent);status.className='gce-copy-status';status.setAttribute('role','status')}if(navigator.clipboard?.writeText){navigator.clipboard.writeText(value).then(()=>{status.textContent=t('Copied.','Copié.')}).catch(()=>{status.textContent=t('Copy the selected text manually.','Copiez le texte sélectionné manuellement.')})}else status.textContent=t('Copy the selected text manually.','Copiez le texte sélectionné manuellement.');}
function summaryText(root){return [...root.querySelectorAll('h1,h2,h3,p,li')].filter(visible).filter(x=>!x.closest('nav,header,footer,form,.gce-local-panel,.gce-local-table-tools')&&!x.querySelector('p,li')).map(x=>clean(x.innerText)).filter(x=>x.length>60).join('\n').slice(0,18000)}
function summaryPanel(parent,root){const p=el('section',null,parent);p.className='gce-local-panel';const title=el('h2',null,p),status=el('p','',p),out=el('div',null,p);status.setAttribute('role','status');const plain=btn('',p,()=>{const lines=summaryText(root).split('\n').filter(Boolean);out.replaceChildren();const ul=el('ul',null,out);for(const l of [...new Set(lines)].slice(0,3))el('li',l,ul);status.textContent=t('Extracts from the current page, not a generated summary.','Extraits de la page actuelle, et non un résumé généré.')});const ai=btn('',p,async()=>{ai.disabled=true;let session;try{const lang=fr()?'fr':'en',options={type:'key-points',format:'plain-text',length:'short',expectedInputLanguages:[lang],outputLanguage:lang};session=await self.Summarizer.create(options);const text=summaryText(root);if(!text)throw Error();const result=await session.summarize(text);out.replaceChildren();el('p',result,out).style.whiteSpace='pre-wrap';status.textContent=t('AI summary — check against the original page.','Résumé par IA — vérifiez dans la page originale.')}catch{status.textContent=t('On-device AI is unavailable. Use the page extracts instead.','IA locale indisponible. Utilisez plutôt les extraits.')}finally{session?.destroy?.();ai.disabled=false}});function labels(){title.textContent=t('Summarize this page','Résumer cette page');plain.textContent=t('Show key excerpts','Voir les extraits clés');ai.textContent=t('Summarize with local AI','Résumer avec l’IA locale');ai.hidden=true;if(typeof self.Summarizer?.availability==='function'&&typeof self.Summarizer?.create==='function'){const lang=fr()?'fr':'en';self.Summarizer.availability({type:'key-points',format:'plain-text',length:'short',expectedInputLanguages:[lang],outputLanguage:lang}).then(v=>{if((fr()?'fr':'en')===lang)ai.hidden=!['available','downloadable','downloading'].includes(v)}).catch(()=>{})}}labels();return labels}

function explainCell(parent,table){let panel=parent.querySelector('.gce-stat-explanation');if(panel){panel.remove();return}panel=el('div',null,parent);panel.className='gce-stat-explanation';const s=snapshot(table),header=[...table.tHead?.rows||[]].at(-1),cells=[];for(const row of [...table.rows].filter(visible)){if(row.closest('thead'))continue;const name=clean(row.cells[0]?.innerText);for(const cell of [...row.cells].filter(visible)){const value=clean(cell.innerText);if(cell.cellIndex===0||!/^[-+−]?\d[\d\s,.]*(?:%| pp| points?)?$/.test(value))continue;const col=clean(header?.cells[cell.cellIndex]?.innerText||s.rows[0]?.[cell.cellIndex]);cells.push({name,col,value});if(cells.length>=300)break}if(cells.length>=300)break}
if(!cells.length){el('p',t('No visible numeric cells to explain. Read the original source and table labels.','Aucune cellule numérique visible à expliquer. Consultez la source originale et les libellés.'),panel);return}
const label=el('label',t('Select a displayed statistic','Choisissez une statistique affichée'),panel),select=el('select',null,panel);select.setAttribute('aria-label',label.textContent);label.append(select);cells.forEach((x,i)=>{const o=el('option',x.name+' · '+x.col+' · '+x.value,select);o.value=i});const p=el('p',null,panel);p.setAttribute('role','status');function show(){const x=cells[Number(select.value)],m=norm(x.col+' '+s.title);let meaning=t('This is the published value for the named row and column. Check the reporting period and population.','Il s’agit de la valeur publiée pour la ligne et la colonne indiquées. Vérifiez la période et la population.');
if(/availability|disponibilite/.test(m))meaning=t('Workforce availability is an estimate of the share of people available for the relevant occupations. It is not the number employed by this department.','La disponibilité au sein de la population active estime la proportion de personnes disponibles pour les professions pertinentes. Elle ne correspond pas au nombre de personnes employées par ce ministère.');
else if(/response count|answer count|reponses|respondents|repondants/.test(norm(x.col)))meaning=t('A response count is the published number answering this question, which may be rounded. It is not necessarily the full workforce or survey sample.','Un nombre de réponses est le nombre publié de personnes ayant répondu à cette question, parfois arrondi. Il ne correspond pas nécessairement à tout l’effectif ni à tout l’échantillon.');
else if(/percentage points|points de pourcentage|difference|ecart/.test(norm(x.col)))meaning=t('A percentage-point difference subtracts one percentage from another. Check which group is the reference; it is not a relative percent change.','Un écart en points de pourcentage soustrait un pourcentage d’un autre. Vérifiez le groupe de référence; il ne s’agit pas d’une variation relative.');
else if(/positive|negative|positiv|negativ|agree|accord/.test(norm(x.col)))meaning=t('This is a published survey response measure for the question and group shown. It does not describe all employees; other responses may include neutral or other categories.','Il s’agit d’une mesure de réponse au sondage pour la question et le groupe indiqués. Elle ne décrit pas tous les employés; les autres réponses peuvent être neutres ou appartenir à d’autres catégories.');
else if(/representation|representation/.test(m))meaning=t('Representation describes the share of the covered workforce in the named group and period, not the share of applicants or promotions.','La représentation décrit la part de l’effectif visé dans le groupe et la période indiqués, et non la part des candidatures ou promotions.');
p.textContent=x.name+' · '+x.col+' = '+x.value+'. '+meaning+' '+caveat()}select.onchange=show;show();select.focus()}
function reviewQuestions(parent,table){let panel=parent.querySelector('.gce-review-questions');if(panel){panel.remove();return}panel=el('div',null,parent);panel.className='gce-review-questions';const s=snapshot(table),m=norm(s.title+' '+s.filters.join(' ')+' '+s.context.slice(0,1000));let qs;
if(/staffing|hiring|promotion|career|dotation|embauche|carriere|avancement/.test(m))qs=[['Which screening, assessment or acting-assignment criteria could create unequal access?','Quels critères de présélection, d’évaluation ou d’intérim pourraient créer un accès inégal?'],['Can managers audit eligibility, assessment and selection separately by group, where disclosure permits?','Les gestionnaires peuvent-ils examiner séparément l’admissibilité, l’évaluation et la sélection par groupe, si la divulgation le permet?']];
else if(/accommod|adaptation|disabil|handicap/.test(m))qs=[['Are accommodation requests assessed consistently, with clear timelines and reasons?','Les demandes d’adaptation sont-elles évaluées de façon uniforme, avec des délais et motifs clairs?'],['Can the process reduce unnecessary medical documentation and delays?','Le processus peut-il réduire les documents médicaux inutiles et les délais?']];
else if(/harass|discrimin|racism|reprisal|harcel|racisme|represailles/.test(m))qs=[['Can employees raise concerns without fear of reprisal, and receive timely information on recourse?','Les employés peuvent-ils signaler des préoccupations sans crainte de représailles et obtenir rapidement de l’information sur les recours?'],['Which workplace hazard-prevention, reporting and response procedures should be reviewed with employee representatives?','Quelles procédures de prévention, de signalement et d’intervention devraient être examinées avec les représentants des employés?']];
else qs=[['Which specific process could explain the observed difference, and what further evidence would test that hypothesis?','Quel processus précis pourrait expliquer l’écart observé et quelles données permettraient de vérifier cette hypothèse?'],['Who has authority to change the process, and how can outcomes be tracked for the same population over time?','Qui a le pouvoir de modifier le processus et comment suivre les résultats pour la même population dans le temps?']];
el('h4',t('Questions for a process review','Questions pour un examen des processus'),panel);const ul=el('ul',null,panel);for(const q of qs)el('li',t(...q),ul);el('p',t('These are options for investigation, not findings of cause or legal responsibility.','Il s’agit de pistes d’examen, non de constats de cause ou de responsabilité juridique.'),panel);const a=el('a',t('Open systemic change tools','Ouvrir les outils de changement systémique'),panel);a.href=local('systemic-change/?lang='+(fr()?'fr':'en')).href;}


let downloadHelperPromise=null;
function loadDownloadHelper(){
 if(window.GCEDownloads)return Promise.resolve(window.GCEDownloads);
 if(downloadHelperPromise)return downloadHelperPromise;
 downloadHelperPromise=new Promise((resolve,reject)=>{
  const existing=document.querySelector('script[data-gce-download-helper]');
  const script=existing||el('script',null,document.head);
  const done=()=>window.GCEDownloads?resolve(window.GCEDownloads):reject(Error('download helper unavailable'));
  script.addEventListener('load',done,{once:true});
  script.addEventListener('error',()=>{downloadHelperPromise=null;reject(Error('download helper unavailable'))},{once:true});
  if(!existing){script.dataset.gceDownloadHelper='1';script.src=local('assets/download-helper.js?v=20261216-static-table').href;}
  else if(window.GCEDownloads)done();
 });
 return downloadHelperPromise;
}
function localizedNodeText(node){
 if(!node)return '';
 const copy=node.cloneNode(true),inactive=fr()?'en':'fr';
 copy.querySelectorAll(`.${inactive},[lang^="${inactive}"]`).forEach(part=>part.remove());
 copy.querySelectorAll('script,style,button,input,select,textarea,.gce-local-table-tools,.dv-downloads,[hidden],[aria-hidden="true"]').forEach(part=>part.remove());
 return clean(copy.textContent);
}
function exportTableRows(table){
 const sections=[...(table.tHead?[table.tHead]:[]),...table.tBodies,...(table.tFoot?[table.tFoot]:[])];
 const sourceRows=sections.length?sections.flatMap(section=>[...section.rows]):[...table.rows];
 const grid=[],spans=new Map();
 for(const row of sourceRows.filter(visible)){
  const out=[];let column=0;
  const fillSpans=()=>{
   while(spans.has(column)){
    const span=spans.get(column);out[column]=span.value;
    if(--span.remaining<=0)spans.delete(column);
    column++;
   }
  };
  for(const cell of [...row.cells].filter(visible)){
   fillSpans();
   const value=localizedNodeText(cell);
   const colspan=Math.max(1,cell.colSpan||1),rowspan=Math.max(1,cell.rowSpan||1);
   for(let offset=0;offset<colspan;offset++){
    out[column+offset]=value;
    if(rowspan>1)spans.set(column+offset,{value,remaining:rowspan-1});
   }
   column+=colspan;
  }
  fillSpans();
  grid.push(out);
 }
 const width=Math.max(0,...grid.map(row=>row.length));
 return grid.map(row=>Array.from({length:width},(_,index)=>row[index]??''));
}
function exportTableContext(table){
 const root=table.closest('#branch-results,#gce-depth-root,.gce-data-block,section,article,.card')||document.querySelector('main')||document.body;
 return [...root.querySelectorAll('p,.source-note,.source,.gce-source')]
  .filter(visible)
  .filter(node=>!node.closest('.gce-local-panel,.gce-local-table-tools'))
  .slice(0,12)
  .map(localizedNodeText)
  .filter(Boolean)
  .join('\n')
  .slice(0,6000);
}
function chartableTableServed(table){
 return [...document.querySelectorAll('.dv-widget')].some(host=>
  host._gceSourceTable===table&&host.querySelector('[data-dv-action="download-csv"]'));
}
async function downloadDisplayedTable(table,status){
 try{
  const helper=await loadDownloadHelper(),rows=exportTableRows(table);
  if(!rows.length)throw Error('no displayed rows');
  const name=helper.filename({
   title:tableActionTitle(table),
   scope:fr()?'lignes-affichees':'displayed-rows',
   lang:fr()?'fr':'en',
   extension:'csv',
  });
  const started=helper.downloadText(name,helper.csvText(rows,{bom:true}),'text/csv;charset=utf-8');
  status.textContent=helper.statusText(started?'downloadStarted':'downloadFailed',fr()?'fr':'en');
 }catch{
  status.textContent=t('The download could not start. Try copy or print instead.','Le téléchargement n’a pas pu commencer. Essayez plutôt de copier ou d’imprimer.');
 }
}
async function copyDisplayedTable(table,panel,status){
 try{
  const helper=await loadDownloadHelper(),snap=snapshot(table),rows=exportTableRows(table);
  if(!rows.length)throw Error('no displayed rows');
  const date=new Date().toISOString().slice(0,10);
  const text=[
   tableActionTitle(table),
   ...(snap.filters||[]),
   helper.tsvText(rows),
   snap.context,
   ...(snap.sources||[]).map(url=>t('Source','Source')+': '+url),
   t('Exported from GC Equity on ','Exporté d’Équité-GC le ')+date+t(' (English, displayed rows only).',' (français, lignes affichées seulement).'),
   t('Missing and suppressed values are not zero.','Les valeurs manquantes ou supprimées ne sont pas des zéros.'),
   snap.url,
  ].filter(Boolean).join('\n\n');
  if(await helper.copyText(text))status.textContent=helper.statusText('copied',fr()?'fr':'en');
  else{copyPanel(panel,text);status.textContent=helper.statusText('copyFailed',fr()?'fr':'en');}
 }catch{
  status.textContent=t('Copy is unavailable here. Use the CSV download instead.','La copie n’est pas disponible ici. Utilisez plutôt le téléchargement CSV.');
 }
}

function printDisplayedTable(table){
 const snap=snapshot(table),sheet=document.createElement('section');sheet.id='gce-selected-print';sheet.className='gce-selected-print';document.getElementById(sheet.id)?.remove();
 el('h1',snap.title,sheet);el('p',snap.filters.join(' | '),sheet);el('p',t('Displayed rows only; verify population, period and definitions in the source.','Lignes affichées seulement; vérifiez la population, la période et les définitions dans la source.'),sheet);
 const output=el('table',null,sheet);for(const [i,r] of snap.rows.entries()){const tr=el('tr',null,output);for(const [j,c] of r.entries()){const cell=el(i===0||j===0?'th':'td',c,tr);if(cell.tagName==='TH')cell.scope=i===0?'col':'row'}}
 el('h2',t('Source context and limitations','Contexte et limites des sources'),sheet);el('p',snap.context||t('See original source for definitions.','Consultez la source originale pour les définitions.'),sheet);el('p',caveat(),sheet);
 el('h2',t('Source links','Liens sources'),sheet);if(snap.sources.length){const list=el('ul',null,sheet);for(const url of snap.sources)el('li',url,list)}else el('p',t('No source link was captured. Verify the original before relying on this table.','Aucun lien source saisi. Vérifiez l’original avant de vous appuyer sur ce tableau.'),sheet);el('p',snap.url,sheet);
 document.body.append(sheet);document.body.classList.add('gce-print-one-table');window.print();
}
window.addEventListener?.('afterprint',()=>{document.body.classList.remove('gce-print-one-table');document.getElementById('gce-selected-print')?.remove()});
function langPart(node){if(!node)return null;const fr=String(document.documentElement.lang||'').toLowerCase().startsWith('fr');return node.querySelector(fr?':scope > .fr,:scope > [lang^="fr"]':':scope > .en,:scope > [lang^="en"]')||node}
function tableActionTitle(table){
 const root=table.closest('#branch-results,#gce-depth-root,.gce-data-block,section,article,.card')||table.closest('main')||document.body;
 const headings=[...root.querySelectorAll('h2,h3,h4')].filter(h=>h.compareDocumentPosition(table)&Node.DOCUMENT_POSITION_FOLLOWING);
 return clean(langPart(table.caption)?.textContent||headings.at(-1)?.textContent||root.querySelector('h2,h3,h4')?.textContent||document.title);
}
function labelTableTools(bar,table){
 let title=tableActionTitle(table);if(String(document.documentElement.lang||'').toLowerCase().startsWith('fr'))title=title.replace(/ ([:;?!%»])/g,'\u00a0$1');
 bar.querySelector('.gce-local-table-toggle').textContent=t('Table actions: ','Actions du tableau : ')+title;
 for(const button of bar.querySelectorAll('[data-local-label]'))button.setAttribute('aria-label',button.textContent+t(': ',' : ')+title);
 const served=chartableTableServed(table);
 bar.querySelectorAll('[data-local-label="download"],[data-local-label="copy"]').forEach(button=>{button.hidden=served});
 const status=bar.querySelector('.gce-local-table-status');if(status&&served)status.textContent='';
}
let tableToolId=0;
function addTableTools(root){for(const table of root.querySelectorAll('table')){if(table.dataset.gceLocal||table.closest('.gce-local-panel'))continue;table.dataset.gceLocal='1';const bar=el('div',null);bar.className='gce-local-table-tools';bar._gceTable=table;const holder=table.closest('.gcw-table-wrap,.gce-table-scroll,.tblwrap,.table-scroll')||table;holder.before(bar);
const panel=el('div',null);panel.className='gce-local-table-actions';panel.id='gce-local-table-actions-'+(++tableToolId);panel.hidden=true;
const toggle=btn('',bar,()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden));});toggle.className='gce-local-table-toggle';toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',panel.id);bar.append(panel);
const a=btn(t('Create briefing prompt','Créer une invite de note'),panel,()=>copyPanel(panel,prompt(snapshot(table))));const b=btn(t('Explain this statistic','Expliquer cette statistique'),panel,()=>explainCell(panel,table));const action=btn(t('Turn evidence into action','Passer des données à l’action'),panel,()=>reviewQuestions(panel,table));const status=el('span','',panel);status.className='gce-local-table-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');const download=btn(t('Download displayed rows (CSV)','Télécharger les lignes affichées (CSV)'),panel,()=>downloadDisplayedTable(table,status));const copy=btn(t('Copy displayed table','Copier le tableau affiché'),panel,()=>copyDisplayedTable(table,panel,status));const print=btn(t('Print / save displayed table','Imprimer / enregistrer le tableau affiché'),panel,()=>printDisplayedTable(table));panel.append(status);print.dataset.localLabel='print';action.dataset.localLabel='action';a.dataset.localLabel='brief';b.dataset.localLabel='explain';download.dataset.localLabel='download';copy.dataset.localLabel='copy';labelTableTools(bar,table);}}

function actionPanel(parent){const root=el('section',null,parent);root.className='gce-local-panel';const h=el('h2',null,root),p=el('p',null,root),list=el('ul',null,root);function labels(){h.textContent=t('Turn evidence into action','Passer des données à l’action');p.textContent=t('Use published results to identify questions for a process review, not to assign blame or infer a cause.','Utilisez les résultats publiés pour cibler des questions d’examen des processus, non pour attribuer une responsabilité ou déduire une cause.');list.replaceChildren();for(const [path,en,f] of [['organizations.html','Compare departments and employee groups','Comparer les ministères et groupes'],['barrier-comparisons/','Identify potential systemic barriers','Repérer les obstacles systémiques possibles'],['systemic-change/','Review processes and possible improvements','Examiner les processus et les améliorations possibles'],['recourse/','Find workplace rights and recourse','Trouver les droits et recours'],['index.html?tool=changes','Review trends and changes over time','Examiner les tendances et l’évolution']]){const a=el('a',t(en,f),el('li',null,list));const u=local(path);if(fr()){if(u.pathname.endsWith('/recourse/'))u.pathname+='fr/';u.searchParams.set('lang','fr')}a.href=u.href}}labels();return labels}

const percent=x=>x!==null&&x!==undefined&&String(x).trim()!==''&&Number.isFinite(Number(x))&&Number(x)>=0&&Number(x)<=100?Number(x):null;
const count=x=>x!==null&&x!==undefined&&String(x).trim()!==''&&!['9999','-1','X','x','*','—'].includes(String(x))&&Number.isFinite(Number(x))&&Number(x)>=0?Number(x):null;
const getJSON=p=>fetch(local(p)).then(r=>{if(!r.ok)throw Error(r.status);return r.json()});
async function keyFindingData(slug){
 // Generated evidence is optional. Read the retained exact source if a build is not yet available.
 try{const data=await getJSON('assets/department-key-findings.json');const meta=data.organizations[slug];if(meta){const org=meta.shard?(await getJSON(meta.shard)).organizations[slug]:meta;if(org&&org.groups)return {org,definitions:data.definitions,sources:data.sources,period:data.period,sourceName:meta.sourceName||null};}}catch{}
 const [reg,idx]=await Promise.all([getJSON('assets/department-pages.json'),getJSON('assets/department-profile-index.json')]);const record=reg.organizations.find(x=>x.id===slug);if(!record)return null;
 const nameKey=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');const names=new Set([record.en,record.fr,...(record.aliases||[])].map(nameKey));const matches=Object.entries(idx.organizations).filter(([k,v])=>names.has(nameKey(k))||names.has(nameKey(v.fr)));const sourceName=idx.organizations[record.en]?record.en:matches.length===1?matches[0][0]:null;
 const org={en:record.en,fr:record.fr,status:'not-indexed',groups:{}},entry=idx.organizations[sourceName];
 if(entry?.path){const r=await fetch(local(entry.path));if(!r.ok)throw Error(r.status);const bytes=Uint8Array.from(atob((await r.text()).trim()),x=>x.charCodeAt(0));const profile=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();if(profile.organization!==sourceName)throw Error('Organization mismatch');org.status='indexed';
 for(const [key,g] of Object.entries(profile.groups||{})){const rows=[];for(const [q,cell] of Object.entries(g.questions||{})){const other=profile.overall?.[q],v=percent(cell?.[0]),o=percent(other?.[0]);if(!idx.definitions[q]||v===null||o===null)continue;rows.push({q,v,o,n:count(cell?.[1]),overallN:count(other?.[1]),gap:Math.round((v-o)*100)/100})}org.groups[key]={fr:g.fr||key,rows:rows.sort((a,b)=>Math.abs(b.gap)-Math.abs(a.gap)||a.q.localeCompare(b.q)).slice(0,3),comparable:rows.length}}}
 return {org,definitions:idx.definitions,sources:idx.sources,period:idx.period,sourceName}
}
function keyFindings(parent,slug){const section=el('section',null,parent);section.className='gce-local-panel';section.id='gce-key-findings';let state,selected='',failed=false;const number=x=>x===null||x===undefined?t('Not published','Non publié'):Number(x).toLocaleString(fr()?'fr-CA':'en-CA',{maximumFractionDigits:2});function render(){section.replaceChildren();el('h2',t('What the data tells us','Ce que les données nous disent'),section);
 if(failed){el('p',t('Findings could not be loaded. No values were inferred.','Impossible de charger les constats. Aucune valeur n’a été déduite.'),section);return}
 if(!state){el('p',t('Checking published departmental evidence…','Vérification des données ministérielles publiées…'),section);return}
 const {org,definitions,sources,period,sourceName}=state,groups=Object.entries(org.groups);el('p',(fr()?org.fr:org.en)+' · '+t('Public Service Employee Survey','Sondage auprès des fonctionnaires fédéraux')+' '+period,section);
 if(!groups.length){el('p',t('No group-level survey results are indexed here. This is a coverage limitation, not evidence that no barriers exist.','Aucun résultat du sondage par groupe n’est indexé ici. Il s’agit d’une limite de couverture, et non d’une preuve d’absence d’obstacles.'),section);return}
 const q=new URL(location.href).searchParams.get('depth_group'),alias={w:'Woman',i:'Indigenous',d:'Person with a disability',v:'Racialized',b:'Black'}[new URL(location.href).searchParams.get('group')];if(!org.groups[selected])selected=org.groups[q]?q:org.groups[alias]?alias:groups[0][0];
 const label=el('label',t('Employee group','Groupe d’employés'),section),select=el('select',null,section);label.htmlFor=select.id='gce-key-group';for(const [k,g] of groups){const o=el('option',fr()?g.fr:k,select);o.value=k}select.value=selected;select.onchange=()=>{selected=select.value;render();section.querySelector('select')?.focus()};
 const g=org.groups[selected];el('p',t('Largest absolute differences among published comparable questions for this group. This is not a ranking of discrimination or statistical significance.','Plus grands écarts absolus parmi les questions comparables publiées pour ce groupe. Il ne s’agit pas d’un classement de la discrimination ni de la signification statistique.'),section);
 const ul=el('ul',null,section);for(const row of g.rows){const q=definitions[row.q],li=el('li',null,ul);el('strong',(fr()?q?.fr:q?.en)||row.q,li);el('p',number(row.v)+'% '+t('selected group','groupe choisi')+' · '+number(row.o)+'% '+t('all departmental respondents','ensemble des répondants ministériels')+' · '+(row.gap>0?'+':'')+number(row.gap)+' '+t('percentage points','points de pourcentage')+'. '+t('Published rounded responses (group / overall): ','Réponses arrondies publiées (groupe / ensemble) : ')+number(row.n)+' / '+number(row.overallN),li);const rowRef=el('p',null,li);rowRef.className='gce-source-row';rowRef.textContent=t('Source row identifiers: ','Identifiants de la ligne source : ')+(sourceName?'DEPT_E = '+sourceName+' · ':'')+'DESCRIP_E = '+selected+' · QUESTION = '+row.q+' · '+t('Published fields','Champs publiés')+': '+(q?.field||t('Not specified','Non précisé'))+', ANSCOUNT';}
 if(!g.rows.length)el('p',t('No comparable published percentages for the selected group.','Aucun pourcentage comparable publié pour le groupe choisi.'),section);
 el('p',caveat()+' '+t('The selected group is part of the overall respondent population.','Le groupe choisi fait partie de la population globale des répondants.'),section);
 for(const [label,link] of [[t('Official group data','Données officielles par groupe'),sources.groups],[t('Official departmental overall data','Données officielles de l’ensemble ministériel'),sources.overallPublisherUrl]]){if(!link)continue;const a=el('a',label,el('p',null,section));a.href=link}
 const detail=el('a',t('Explore all survey questions and process-review options','Explorer toutes les questions et les options d’examen des processus'),el('p',null,section));detail.href='#gce-depth-root';detail.addEventListener('click',()=>document.getElementById('gce-depth-load')?.click());
 btn(t('Create briefing prompt','Créer une invite de note'),section,()=>copyPanel(section,prompt({title:(fr()?org.fr:org.en)+' — '+period,filters:[fr()?g.fr:selected],context:section.querySelector('ul').innerText,rows:[],sources:[sources.groups,sources.overallPublisherUrl].filter(Boolean),url:currentURL()})));
 }
 render();keyFindingData(slug).then(d=>{if(!d){section.remove();return}state=d;render()}).catch(()=>{failed=true;render()});return render
}

function start(){const root=document.querySelector('main')||document.body;const style=el('style',null,document.head);style.textContent='.gce-selected-print{display:none}@media print{body.gce-print-one-table>*:not(#gce-selected-print){display:none!important}body.gce-print-one-table #gce-selected-print{display:block!important;color:#111;background:#fff;font:11pt/1.4 system-ui,sans-serif}#gce-selected-print table{width:100%;border-collapse:collapse;font-size:9pt}#gce-selected-print th,#gce-selected-print td{border:1px solid #777;padding:4px;vertical-align:top;overflow-wrap:anywhere}#gce-selected-print tr{break-inside:avoid}#gce-selected-print li{overflow-wrap:anywhere}}.gce-local-panel{border:1px solid currentColor;border-radius:.6rem;padding:1rem;margin:1rem 0;line-height:1.5;max-width:76rem}.gce-local-panel label{display:block;font-weight:650}.gce-local-panel input,.gce-local-panel button,.gce-local-table-tools button{font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:.3rem;padding:.55rem;margin:.25rem;min-height:44px}.gce-local-panel input{width:min(calc(100% - .5rem),40rem)}#gce-local-search{scroll-margin-top:5rem}#gce-local-search summary{min-height:44px;cursor:pointer;padding:.5rem 0}#gce-local-search button[hidden],#gce-local-search h2[hidden]{display:none!important}.gce-local-panel button:focus-visible,.gce-local-table-tools button:focus-visible{outline:3px solid currentColor;outline-offset:3px} .gce-local-table-tools{margin:.35rem 0}.gce-local-table-status{display:inline-block;margin:.25rem;min-height:44px;vertical-align:middle}.gce-local-table-tools [hidden]{display:none!important}.gce-local-table-toggle{cursor:pointer;text-align:start}.gce-local-table-toggle[aria-expanded=false]::before{content:"▸ ";content:"▸ " / "";}.gce-local-table-toggle[aria-expanded=true]::before{content:"▾ ";content:"▾ " / "";}.gce-local-copy{display:block;width:95%;font:inherit;color:inherit;background:transparent}.gce-local-panel [hidden]{display:none!important}';
const tools=el('div',null);tools.id='gce-local-tools';const anchor=root.querySelector('h1');const home=location.pathname===base.pathname||location.pathname===base.pathname+'index.html';const directory=location.pathname.includes('/website-directory/');
if(home&&anchor?.closest('header'))anchor.closest('header').after(tools);
else if(home||directory)root.prepend(tools);
else {
 root.append(tools);
 root.addEventListener('gce:content-rendered',()=>{if(!tools.isConnected)root.append(tools);});
}
if(location.pathname.startsWith(new URL('racism-hazard-prevention/',base).pathname)){
 const earlier=document.querySelector('nav.topnav');
 if(earlier){
  const destinations=[...earlier.querySelectorAll('a[href^="#"]')].map(a=>a.hash);
  const covered=()=>{const newer=new Set([...document.querySelectorAll('.gce-section-menu a[href^="#"],.layout>.contents a[href^="#"]')].map(a=>a.hash));
   if(destinations.length&&destinations.every(hash=>newer.has(hash))){earlier.hidden=true;earlier.style.display='none';return true;}return false;};
  if(!covered()){const observer=new MutationObserver(()=>{if(covered())observer.disconnect();});observer.observe(document.body,{childList:true,subtree:true});}
 }
}
if(home){
 // Keep optional chart controls after the dashboard content, not ahead of its main heading.
 const chartHome=document.querySelector('#gc-dashboard .gce-home-content');
 if(chartHome){
  const move=()=>{const panel=document.getElementById('gce-chart-explorer');if(!panel)return false;if(!chartHome.contains(panel))chartHome.append(panel);return true;};
  if(!move()){const observer=new MutationObserver(()=>{if(move())observer.disconnect();});observer.observe(document.body,{childList:true});}
 }
}
const refresh=[];if(location.pathname===base.pathname||location.pathname===base.pathname+'index.html'||location.pathname.includes('/website-directory/')){refresh.push(searchPanel(tools,home),actionPanel(tools))}const slug=location.pathname.slice(base.pathname.length).replace(/\/index\.html$|\/$/g,'');if(document.querySelector('#gce-depth-root')||document.querySelector('script[src*="department-depth.js"]'))refresh.push(keyFindings(tools,slug));if(!home&&!directory)refresh.push(summaryPanel(tools,root));addTableTools(root);let timer;new MutationObserver(m=>{if(m.every(x=>x.target.closest?.('.gce-local-panel,.gce-local-table-tools')))return;clearTimeout(timer);timer=setTimeout(()=>{addTableTools(root);document.querySelectorAll('.gce-local-table-tools').forEach(bar=>{if(bar._gceTable)labelTableTools(bar,bar._gceTable)})},180)}).observe(root,{childList:true,subtree:true});new MutationObserver(()=>{refresh.forEach(f=>f());document.querySelectorAll('[data-local-label]').forEach(b=>{b.textContent=b.dataset.localLabel==='brief'?t('Create briefing prompt','Créer une invite de note'):b.dataset.localLabel==='action'?t('Turn evidence into action','Passer des données à l’action'):b.dataset.localLabel==='print'?t('Print / save displayed table','Imprimer / enregistrer le tableau affiché'):b.dataset.localLabel==='download'?t('Download displayed rows (CSV)','Télécharger les lignes affichées (CSV)'):b.dataset.localLabel==='copy'?t('Copy displayed table','Copier le tableau affiché'):t('Explain this statistic','Expliquer cette statistique')});document.querySelectorAll('.gce-local-table-tools').forEach(bar=>{if(bar._gceTable)labelTableTools(bar,bar._gceTable)})}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})}
window.GCEBuiltIn={snapshot,prompt,copyPanel,route,embedText,loadDownloadHelper};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();