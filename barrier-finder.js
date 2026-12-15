/* Find where barriers may be: one group choice drives four views built from hosted, published files.
   Published values are shown as released. Differences are calculated here by subtraction and labelled as such.
   No values are combined into a score, averaged across sources or filled in where unpublished. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const fr=()=>document.documentElement.lang.toLowerCase().startsWith('fr');
const tr=(en,f)=>fr()?f:en;
const TEXT={
 eyebrow:['Equity across the public service','L’équité dans l’ensemble de la fonction publique'],
 title:['Find where barriers may be','Repérer où des obstacles peuvent exister'],
 lede:['Choose an employee group. This page follows that group through the employee journey, from availability and hiring to promotion, leadership and departure, then shows which organizations are furthest from availability and at which staffing steps people report barriers. Each view uses published figures, says what it compares and where it comes from, and can be downloaded. A gap shows where to look first. It does not prove discrimination or explain its cause.','Choisissez un groupe d’employés. Cette page suit ce groupe tout au long du parcours d’emploi, de la disponibilité et de l’embauche jusqu’à la promotion, à la haute direction et au départ, puis montre quelles organisations sont les plus éloignées de la disponibilité et à quelles étapes de la dotation des obstacles sont signalés. Chaque vue utilise des chiffres publiés, précise ce qu’elle compare et d’où viennent les données, et peut être téléchargée. Un écart indique où regarder d’abord. Il ne prouve pas la discrimination et n’en explique pas la cause.'],
 loading:['Loading the data…','Chargement des données…'],
 startTitle:['Choose a group','Choisir un groupe'],
 groupLegend:['Which group do you want to look at?','Quel groupe voulez-vous examiner?'],
 jumpGlance:['At a glance','En bref'],jumpJourney:['Employee journey','Parcours d’emploi'],jumpTrend:['Since 2016','Depuis 2016'],jumpDepartments:['Organizations','Organisations'],jumpStages:['Staffing steps','Étapes de dotation'],jumpNext:['What to check next','Quoi vérifier ensuite'],jumpMethod:['How this page works','Fonctionnement de cette page'],
 glanceTitle:['At a glance','En bref'],
 glanceIntro:['Each card compares one step of the journey with the right reference. A red top border marks a direction worth a closer look: below availability, a smaller share of hires or promotions than of the workforce, or a larger share of departures.','Chaque fiche compare une étape du parcours avec la référence appropriée. Une bordure rouge en haut signale une direction qui mérite un examen plus attentif : sous la disponibilité, une part des embauches ou des promotions plus faible que la part de l’effectif, ou une part des départs plus élevée.'],
 glanceNote:['Differences are in percentage points and are calculated by this site from the published percentages. They are not tests of statistical significance.','Les écarts sont exprimés en points de pourcentage et sont calculés par ce site à partir des pourcentages publiés. Ce ne sont pas des tests de signification statistique.'],
 journeyTitle:['Follow the group through the employee journey','Suivre le groupe tout au long du parcours d’emploi'],
 journeyIntro:['Core public administration, 2024 to 2025. Bars show the group’s share at each step. Outlined bars are benchmarks (workforce availability). The dashed line marks the group’s share of the whole workforce, so you can see at a glance whether it gets a smaller or larger share of hires, promotions and departures.','Administration publique centrale, 2024 à 2025. Les barres montrent la part du groupe à chaque étape. Les barres en contour sont des repères (disponibilité au sein de la population active). La ligne pointillée marque la part du groupe dans l’ensemble de l’effectif, pour voir d’un coup d’œil s’il obtient une part plus faible ou plus élevée des embauches, des promotions et des départs.'],
 downloadTable:['Download this table (CSV)','Télécharger ce tableau (CSV)'],
 downloadChart:['Download the chart (SVG)','Télécharger le graphique (SVG)'],
 downloadAllGroups:['All groups and years (CSV)','Tous les groupes et toutes les années (CSV)'],
 downloadRows:['Download the rows shown (CSV)','Télécharger les lignes affichées (CSV)'],
 downloadDeptFile:['Full Treasury Board file, 2017 to 2025 (JSON)','Fichier complet du Conseil du Trésor, 2017 à 2025 (JSON)'],
 downloadStageFile:['All steps and groups (bilingual CSV)','Toutes les étapes et tous les groupes (CSV bilingue)'],
 trendTitle:['Hires, promotions and departures since 2016 to 2017','Embauches, promotions et départs depuis 2016-2017'],
 trendIntro:['The group’s share of all hires, promotions and separations in each fiscal year, as published by Treasury Board. Look for steps where the lines move apart: for example, a rising share of hires with a flat share of promotions.','La part du groupe dans l’ensemble des embauches, des promotions et des départs de chaque exercice, telle que publiée par le Conseil du Trésor. Repérez les étapes où les lignes s’écartent : par exemple, une part des embauches en hausse et une part des promotions stable.'],
 trendNote:['Counts are the published numbers of hires, promotions or separations for the group. Treasury Board’s report gives representation only for March 31, 2024 and 2025, so earlier years have no matching workforce share in this table.','Les nombres sont les nombres publiés d’embauches, de promotions ou de départs pour le groupe. Le rapport du Conseil du Trésor ne donne la représentation qu’au 31 mars 2024 et 2025; les années précédentes n’ont donc pas de part de l’effectif correspondante dans ce tableau.'],
 deptTitle:['Which organizations are furthest from workforce availability?','Quelles organisations sont les plus éloignées de la disponibilité au sein de la population active?'],
 deptIntro:['Each cell is the group’s representation minus its workforce availability in that organization, in percentage points. Red cells are below availability and blue cells are at or above it. Read across a row to see whether one organization is below availability for several groups at once. The list opens with organizations of 100 employees or more, because a few people can move a very small organization by many points. Choose All sizes to see every organization.','Chaque cellule correspond à la représentation du groupe moins sa disponibilité au sein de la population active dans cette organisation, en points de pourcentage. Les cellules rouges sont sous la disponibilité et les cellules bleues sont égales ou supérieures. Lisez une ligne pour voir si une organisation est sous la disponibilité pour plusieurs groupes à la fois. La liste présente d’abord les organisations de 100 employés ou plus, car quelques personnes peuvent faire varier de plusieurs points le résultat d’une très petite organisation. Choisissez Toutes les tailles pour voir chaque organisation.'],
 yearLabel:['As of March 31','Au 31 mars'],sizeLabel:['Organization size','Taille de l’organisation'],findLabel:['Find an organization','Trouver une organisation'],
 belowLabel:['Only rows below availability for the chosen group','Seulement les lignes sous la disponibilité pour le groupe choisi'],
 stageTitle:['At which staffing steps do people report barriers?','À quelles étapes de la dotation des obstacles sont-ils signalés?'],
 stageIntro:['2025 Staffing and Non-Partisanship Survey. These results describe federal public service respondents who said they experienced biases or barriers in a staffing process. They could select more than one step, so rows do not add to 100%. Darker cells are higher shares. The highest step in each row is underlined.','Sondage sur la dotation et l’impartialité politique de 2025. Ces résultats concernent les répondants de la fonction publique fédérale qui ont indiqué avoir subi des préjugés ou des obstacles dans un processus de dotation. Ils pouvaient choisir plusieurs étapes; les lignes ne s’additionnent donc pas à 100 %. Les cellules plus foncées indiquent des parts plus élevées. L’étape la plus élevée de chaque ligne est soulignée.'],
 stageNote:['Weighted bases are not headcounts. These are survey responses, not rates for all candidates. An unpublished result is not zero. The survey file does not split these answers by gender, so there is no view for women here.','Les bases pondérées ne sont pas des nombres de personnes. Il s’agit de réponses au sondage, non de taux pour l’ensemble des candidats. Un résultat non publié ne signifie pas zéro. Le fichier du sondage ne ventile pas ces réponses selon le genre; il n’y a donc pas de vue pour les femmes ici.'],
 nextTitle:['What to check next','Quoi vérifier ensuite'],
 nextIntro:['A gap in one view is a starting point. These pages let you test it against other sources for the same group.','Un écart dans une vue est un point de départ. Ces pages permettent de le vérifier à l’aide d’autres sources pour le même groupe.'],
 nextAgree:['Where the data agree','Là où les données concordent'],nextAgreeNote:['See whether survey and staffing results point to the same organizations.','Voyez si les résultats des sondages et de la dotation désignent les mêmes organisations.'],
 nextBarrier:['Compare workplace barriers','Comparer les obstacles au travail'],nextBarrierNote:['Workplace survey measures by group, age, occupation and work arrangement.','Mesures du sondage sur le milieu de travail selon le groupe, l’âge, la profession et le mode de travail.'],
 nextStaffing:['Staffing','Dotation'],nextStaffingNote:['Appointments, applications and staffing survey results in detail.','Nominations, candidatures et résultats du sondage sur la dotation en détail.'],
 nextExplorer:['Data explorer','Explorateur de données'],nextExplorerNote:['Every hosted dataset, with search, filters and downloads.','Tous les jeux de données hébergés, avec recherche, filtres et téléchargements.'],
 methodTitle:['How this page works','Fonctionnement de cette page'],
 method1:['Published figures are shown exactly as the publisher released them. Differences in percentage points are calculated by this site by subtracting one published percentage from another. No figure is estimated, rounded again or filled in.','Les chiffres publiés sont présentés tels que l’éditeur les a diffusés. Les écarts en points de pourcentage sont calculés par ce site en soustrayant un pourcentage publié d’un autre. Aucun chiffre n’est estimé, arrondi de nouveau ou ajouté.'],
 method2:['Each comparison uses a matching reference: representation is compared with workforce availability for the same population and date, executives with executive availability, and shares of hires, promotions and departures with the group’s share of the whole core public administration on March 31, 2025.','Chaque comparaison utilise une référence correspondante : la représentation est comparée à la disponibilité au sein de la population active pour la même population et la même date, les cadres supérieurs à la disponibilité pour les cadres supérieurs, et les parts des embauches, des promotions et des départs à la part du groupe dans l’ensemble de l’administration publique centrale au 31 mars 2025.'],
 method3:['Workforce availability changed in 2019 (2016 Census), 2022 (permanent residents added) and 2024 (2021 Census). The organization view compares each year only with that year’s benchmark and names the benchmark. Gaps from different benchmarks should not be read as a trend.','La disponibilité au sein de la population active a changé en 2019 (Recensement de 2016), en 2022 (ajout des résidents permanents) et en 2024 (Recensement de 2021). La vue par organisation compare chaque année uniquement avec la valeur de référence de cette année et la nomme. Les écarts calculés avec des valeurs de référence différentes ne doivent pas être lus comme une tendance.'],
 method4:['A blank value was not published, usually to protect small numbers. It is shown as “Not published”, never as zero or as a percentage.','Une valeur vide n’a pas été publiée, habituellement pour protéger de petits nombres. Elle est indiquée « Non publié », jamais comme zéro ni comme pourcentage.'],
 method5:['Results from the three sources are shown side by side and are never added, averaged or combined into a score. Representation is based on voluntary self-identification. Survey results describe respondents, not all employees or candidates.','Les résultats des trois sources sont présentés côte à côte et ne sont jamais additionnés, mis en moyenne ou combinés en une note. La représentation repose sur l’auto-identification volontaire. Les résultats des sondages décrivent les répondants, non l’ensemble des employés ou des candidats.'],
 method6:['The group labels follow each source. Treasury Board reports on members of visible minorities; this site calls that group racialized employees. Black employees are a subgroup with no published workforce availability.','Les noms des groupes suivent chaque source. Le Conseil du Trésor présente les membres des minorités visibles; ce site appelle ce groupe les employés racisés. Les employés noirs forment un sous-groupe sans disponibilité publiée au sein de la population active.'],
 sourcesTitle:['Sources and data files','Sources et fichiers de données'],
};
const GROUPS=[
 {key:'women',en:'Women',fr:'Femmes',dept:'w',stage:null},
 {key:'indigenous',en:'Indigenous Peoples',fr:'Peuples autochtones',dept:'i',stage:'GC-0166'},
 {key:'disability',en:'Persons with disabilities',fr:'Personnes en situation de handicap',dept:'d',stage:'GC-0167'},
 {key:'visible',param:'racialized',en:'Racialized employees',fr:'Employés racisés',dept:'v',stage:'GC-0165',srcEn:'Treasury Board label: members of visible minorities',srcFr:'Nom utilisé par le Conseil du Trésor : membres des minorités visibles'},
 {key:'black',en:'Black employees',fr:'Employés noirs',dept:'b',stage:'GC-0165',stageRow:'Black'},
];
const ALIAS={w:'women',woman:'women',women:'women',i:'indigenous',ind:'indigenous',indigenous:'indigenous',d:'disability',pwd:'disability',disability:'disability',v:'visible',rac:'visible',racialized:'visible',visible:'visible',b:'black',black:'black'};
const SNPS_RECORD='8766bf91-d14c-423b-a5d1-ac47f5b4dd22';
const SNPS_IDS={'GC-0165':'143635eb-63b9-4756-8831-d8a2b0585e78','GC-0166':'692c27f1-7dba-48d8-9e6d-8dcddb35bb87','GC-0167':'00b9cfee-3b00-4d2a-980b-72c81017af74'};
const snpsUrl=(id,lang)=>lang==='fr'?'https://ouvert.canada.ca/data/fr/dataset/'+SNPS_RECORD+'/resource/'+SNPS_IDS[id]:'https://open.canada.ca/data/en/dataset/'+SNPS_RECORD+'/resource/'+SNPS_IDS[id];
const DEPT_GROUPS=['w','i','d','v','b'];
const SIZES=[[0,'All sizes','Toutes les tailles'],[100,'100 employees or more','100 employés ou plus'],[500,'500 employees or more','500 employés ou plus'],[1000,'1,000 employees or more','1 000 employés ou plus'],[10000,'10,000 employees or more','10 000 employés ou plus']];
const state={group:'disability',year:'2025',size:100,find:'',below:false};
let J,T,W,S,P,nameIndex={};

/* Formatting */
const loc=()=>fr()?'fr-CA':'en-CA';
const pct=v=>v==null?tr('Not published','Non publié'):new Intl.NumberFormat(loc(),{minimumFractionDigits:1,maximumFractionDigits:1}).format(v)+(fr()?' %':'%');
const pts=v=>{const n=Math.round(v*10)/10;const s=new Intl.NumberFormat(loc(),{minimumFractionDigits:1,maximumFractionDigits:1}).format(Math.abs(n));return (n>0?'+':n<0?'−':'')+s;};
const int=v=>new Intl.NumberFormat(loc()).format(v);
const diff=(a,b)=>(a==null||b==null)?null:Math.round((a-b)*10)/10;
const g=()=>GROUPS.find(x=>x.key===state.group);
const gname=x=>tr(x.en,x.fr);
const el=(tag,attrs,...kids)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs||{})){if(v==null)continue;if(k==='class')e.className=v;else if(k==='text')e.textContent=v;else e.setAttribute(k,v);}for(const k of kids){if(k!=null)e.append(k);}return e;};
const quote=x=>{if(typeof x==='number'&&Number.isFinite(x))return '"'+String(x)+'"';const s=String(x??'');return /^[=+\-@\t\r]/.test(s)?'"\''+s.replaceAll('"','""')+'"':'"'+s.replaceAll('"','""')+'"';};
function save(name,rows){const text=rows.map(r=>r.map(quote).join(',')).join('\r\n')+'\r\n';const href=URL.createObjectURL(new Blob(['﻿',text],{type:'text/csv;charset=utf-8'}));const a=el('a',{href,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);}
function saveSvg(name,svg){const href=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));const a=el('a',{href,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const local=p=>{const u=new URL(p,location.href);if(fr())u.searchParams.set('lang','fr');else u.searchParams.delete('lang');return u.href;};

/* Group chooser */
function renderGroups(){
 const box=$('bf-groups');box.replaceChildren();
 for(const x of GROUPS){
  const input=el('input',{type:'radio',name:'bf-group',value:x.key,id:'bf-group-'+x.key});
  if(x.key===state.group)input.checked=true;
  input.addEventListener('change',()=>{state.group=x.key;syncURL();renderViews();});
  box.append(el('label',{for:'bf-group-'+x.key},input,el('span',{text:gname(x)})));
 }
}

/* Journey */
function stage(code){return J.stages.find(s=>s.code===code);}
function journeyRows(){
 const k=state.group;
 return J.stages.map(s=>({code:s.code,label:tr(s.en,s.fr),period:tr(s.period_en,s.period_fr),basis:tr(s.basis_en,s.basis_fr),value:s.values[k],bench:s.kind==='benchmark'}));
}
function comparisons(){
 const k=state.group,v=c=>stage(c).values[k];
 const rep=v('representation');
 const out=[];
 const add=(code,label,value,refLabel,ref,bad)=>{const d=diff(value,ref);out.push({code,label,value,refLabel,ref,d,look:d!=null&&bad(d)});};
 add('representation',tr('Representation','Représentation'),rep,tr('Workforce availability','Disponibilité au sein de la population active'),v('wfa'),d=>d<0);
 add('hires',tr('Share of hires','Part des embauches'),v('hires'),tr('Share of the workforce','Part de l’effectif'),rep,d=>d<0);
 add('promotions',tr('Share of promotions','Part des promotions'),v('promotions'),tr('Share of the workforce','Part de l’effectif'),rep,d=>d<0);
 add('separations',tr('Share of departures','Part des départs'),v('separations'),tr('Share of the workforce','Part de l’effectif'),rep,d=>d>0);
 add('executive_representation',tr('Executives','Cadres supérieurs'),v('executive_representation'),tr('Executive availability','Disponibilité pour les cadres supérieurs'),v('executive_wfa'),d=>d<0);
 add('executive_vs_all',tr('Executives compared with the workforce','Cadres supérieurs par rapport à l’effectif'),v('executive_representation'),tr('Share of the workforce','Part de l’effectif'),rep,d=>d<0);
 return out;
}
function direction(d,more,less,same){return d>0?more:d<0?less:same;}
function renderGlance(){
 const box=$('bf-glance');box.replaceChildren();
 for(const c of comparisons()){
  const li=el('li',{class:c.look?'bf-look':null});
  li.append(el('b',{text:c.label}));
  li.append(el('span',{class:'bf-big',text:pct(c.value)}));
  if(c.d==null){li.append(el('span',{class:'bf-sub',text:c.value==null?tr('Treasury Board does not publish this result for this group.','Le Conseil du Trésor ne publie pas ce résultat pour ce groupe.'):tr('No published reference to compare with: ','Aucune référence publiée pour comparer : ')+c.refLabel.toLowerCase()+'.'}));}
  else{
   li.append(el('span',{class:'bf-sub',text:c.refLabel+' '+pct(c.ref)+'. '+(c.d===0?tr('The same.','Identique.'):pts(c.d)+tr(' points',' points')+'.')}));
   if(c.look)li.append(el('span',{class:'bf-tag',text:tr('Worth a closer look','Mérite un examen plus attentif')}));
  }
  box.append(li);
 }
}
function readOut(){
 const x=g(),c=Object.fromEntries(comparisons().map(o=>[o.code,o])),name=gname(x),p=[];
 const r=c.representation;
 if(r.d!=null)p.push(r.d<0?tr(`${name}: representation (${pct(r.value)}) is ${pts(-r.d).replace('+','')} points below workforce availability (${pct(r.ref)}).`,`${name} : la représentation (${pct(r.value)}) est inférieure de ${pts(-r.d).replace('+','')} points à la disponibilité au sein de la population active (${pct(r.ref)}).`):tr(`${name}: representation (${pct(r.value)}) is at or above workforce availability (${pct(r.ref)}).`,`${name} : la représentation (${pct(r.value)}) est égale ou supérieure à la disponibilité au sein de la population active (${pct(r.ref)}).`));
 else p.push(tr(`${name}: representation is ${pct(r.value)}. There is no published workforce availability to compare with.`,`${name} : la représentation est de ${pct(r.value)}. Il n’existe aucune disponibilité publiée au sein de la population active pour comparer.`));
 const h=c.hires,pr=c.promotions,s=c.separations,e=c.executive_vs_all;
 if(h.d!=null)p.push(direction(h.d,tr(`Hiring added the group at a higher share (${pct(h.value)}) than it already holds.`,`L’embauche a ajouté le groupe dans une proportion plus élevée (${pct(h.value)}) que sa part actuelle.`),tr(`Hiring added the group at a lower share (${pct(h.value)}) than it already holds, so hiring alone would not raise its representation.`,`L’embauche a ajouté le groupe dans une proportion plus faible (${pct(h.value)}) que sa part actuelle; à elle seule, l’embauche ne ferait donc pas augmenter sa représentation.`),tr(`Hiring added the group at the same share it already holds.`,`L’embauche a ajouté le groupe dans la même proportion que sa part actuelle.`)));
 if(pr.d!=null)p.push(direction(pr.d,tr(`Its share of promotions (${pct(pr.value)}) is larger than its share of the workforce.`,`Sa part des promotions (${pct(pr.value)}) est plus élevée que sa part de l’effectif.`),tr(`Its share of promotions (${pct(pr.value)}) is smaller than its share of the workforce. Promotion processes are worth examining.`,`Sa part des promotions (${pct(pr.value)}) est plus faible que sa part de l’effectif. Les processus de promotion méritent d’être examinés.`),tr(`Its share of promotions equals its share of the workforce.`,`Sa part des promotions est égale à sa part de l’effectif.`)));
 if(s.d!=null)p.push(direction(s.d,tr(`It makes up a larger share of departures (${pct(s.value)}) than of the workforce. Retention is worth examining.`,`Il représente une part plus élevée des départs (${pct(s.value)}) que de l’effectif. Le maintien en poste mérite d’être examiné.`),tr(`It makes up a smaller share of departures (${pct(s.value)}) than of the workforce.`,`Il représente une part plus faible des départs (${pct(s.value)}) que de l’effectif.`),tr(`Its share of departures equals its share of the workforce.`,`Sa part des départs est égale à sa part de l’effectif.`)));
 if(e.d!=null)p.push(direction(e.d,tr(`It is more represented among executives (${pct(e.value)}) than in the workforce as a whole.`,`Il est plus représenté parmi les cadres supérieurs (${pct(e.value)}) que dans l’ensemble de l’effectif.`),tr(`It is less represented among executives (${pct(e.value)}) than in the workforce as a whole, which can point to a barrier on the way to leadership.`,`Il est moins représenté parmi les cadres supérieurs (${pct(e.value)}) que dans l’ensemble de l’effectif, ce qui peut indiquer un obstacle dans l’accès à la haute direction.`),tr(`Its share of executives equals its share of the workforce.`,`Sa part des cadres supérieurs est égale à sa part de l’effectif.`)));
 else if(e.value==null)p.push(tr('Treasury Board does not publish executive results for this group in this report.','Le Conseil du Trésor ne publie pas de résultats sur les cadres supérieurs pour ce groupe dans ce rapport.'));
 return p;
}
function renderJourney(){
 const x=g(),rows=journeyRows(),rep=stage('representation').values[x.key];
 const max=Math.max(...rows.map(r=>r.value||0),rep||0)||1;
 const chart=$('bf-journey-chart');chart.replaceChildren();
 const list=el('div',{class:'bf-bars'});
 for(const r of rows){
  const row=el('div',{class:'bf-bar-row'});
  row.append(el('div',{class:'bf-bar-label',text:r.label}));
  const track=el('div',{class:'bf-bar-track'});
  if(r.value!=null){track.append(el('div',{class:'bf-bar'+(r.bench?' bf-bar-bench':''),style:'width:calc((100% - 4.5rem) * '+(r.value/max).toFixed(4)+')'}));track.append(el('span',{class:'bf-bar-value',text:pct(r.value)}));}
  else track.append(el('span',{class:'bf-bar-value bf-na',text:tr('Not published','Non publié')}));
  if(rep!=null)track.append(el('div',{class:'bf-bar-ref',style:'left:calc((100% - 4.5rem) * '+(rep/max).toFixed(4)+')'}));
  row.append(track);list.append(row);
 }
 chart.append(list);
 if(rep!=null)chart.append(el('p',{class:'bf-small',text:tr(`Dashed line: share of the whole workforce, ${pct(rep)}.`,`Ligne pointillée : part de l’ensemble de l’effectif, ${pct(rep)}.`)}));
 $('bf-journey-caption').textContent=tr(`${gname(x)}: employee journey, core public administration, 2024 to 2025 (%)`,`${gname(x)} : parcours d’emploi, administration publique centrale, 2024 à 2025 (%)`);
 const head=$('bf-journey-head');head.replaceChildren(el('tr',{},el('th',{scope:'col',text:tr('Step','Étape')}),el('th',{scope:'col',text:tr('Date or period','Date ou période')}),el('th',{scope:'col',class:'num',text:tr('Published share (%)','Part publiée (%)')}),el('th',{scope:'col',class:'num',text:tr('Compared with','Comparé à')}),el('th',{scope:'col',class:'num',text:tr('Difference (points, calculated)','Écart (points, calculé)')})));
 const body=$('bf-journey-body');body.replaceChildren();
 const cmp=Object.fromEntries(comparisons().map(o=>[o.code,o]));
 for(const r of rows){
  const c=cmp[r.code];
  body.append(el('tr',{},el('th',{scope:'row'},r.label,el('span',{class:'bf-sub',text:r.basis})),el('td',{text:r.period}),el('td',{class:'num',text:pct(r.value)}),el('td',{class:'num',text:c&&c.ref!=null?c.refLabel+' '+pct(c.ref):tr('Not applicable','Sans objet')}),el('td',{class:'num',text:c&&c.d!=null?pts(c.d):tr('Not applicable','Sans objet')})));
 }
 const ev=cmp.executive_vs_all;
 body.append(el('tr',{},el('th',{scope:'row'},ev.label,el('span',{class:'bf-sub',text:tr('Table 2 and Table 1','Tableau 2 et tableau 1')})),el('td',{text:tr('March 31, 2025','31 mars 2025')}),el('td',{class:'num',text:pct(ev.value)}),el('td',{class:'num',text:ev.ref!=null?ev.refLabel+' '+pct(ev.ref):tr('Not applicable','Sans objet')}),el('td',{class:'num',text:ev.d!=null?pts(ev.d):tr('Not applicable','Sans objet')})));
 const read=$('bf-journey-read');read.replaceChildren(el('p',{},el('strong',{text:tr('How to read it','Comment le lire')})),...readOut().map(t=>el('p',{text:t})));
 $('bf-journey-note').textContent=J.notes.map(n=>tr(n.en,n.fr)).join(' ')+(x.srcEn?' '+tr(x.srcEn,x.srcFr)+'.':'');
 const src=$('bf-journey-source');src.replaceChildren(tr('Source: Treasury Board of Canada Secretariat, ','Source : Secrétariat du Conseil du Trésor du Canada, '),el('a',{href:J.urls[fr()?'fr':'en'],text:tr(J.report,J.report_fr)}),tr(', Tables 1, 2, 5, 6 and 7. ',', tableaux 1, 2, 5, 6 et 7. '),el('a',{href:'data/barrier-finder/journey-2024-25.json',text:tr('Data file used on this page (JSON)','Fichier de données utilisé sur cette page (JSON)')}),'.');
}
function journeyCsv(){
 const x=g(),cmp=Object.fromEntries(comparisons().map(o=>[o.code,o]));
 const rows=[[tr('Group','Groupe'),tr('Step','Étape'),tr('Date or period','Date ou période'),tr('Published share (%)','Part publiée (%)'),tr('Status','Statut'),tr('Compared with','Comparé à'),tr('Reference (%)','Référence (%)'),tr('Difference (points, calculated by GC Equity)','Écart (points, calculé par Équité GC)'),tr('Published table','Tableau publié'),tr('Source','Source')]];
 for(const r of journeyRows()){const c=cmp[r.code];rows.push([gname(x),r.label,r.period,r.value??'',r.value==null?tr('not published','non publié'):tr('published','publié'),c?c.refLabel:'',c&&c.ref!=null?c.ref:'',c&&c.d!=null?c.d:'',r.basis,J.urls[fr()?'fr':'en']]);}
 const ev=cmp.executive_vs_all;rows.push([gname(x),ev.label,tr('March 31, 2025','31 mars 2025'),ev.value??'',ev.value==null?tr('not published','non publié'):tr('published','publié'),ev.refLabel,ev.ref??'',ev.d??'',tr('Table 2 and Table 1','Tableau 2 et tableau 1'),J.urls[fr()?'fr':'en']]);
 save('barrier-finder-journey-'+(x.param||x.key)+(fr()?'-fr':'')+'.csv',rows);
}
function journeySvg(){
 const x=g(),rows=journeyRows(),rep=stage('representation').values[x.key];
 const W0=760,L=300,R=70,H=40,top=56,h=top+rows.length*H+50,max=Math.max(...rows.map(r=>r.value||0),rep||0)*1.12||1,sc=v=>L+(W0-L-R)*v/max;
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W0} ${h}" width="${W0}" height="${h}" font-family="system-ui,Segoe UI,Arial,sans-serif"><rect width="100%" height="100%" fill="#fff"/><text x="16" y="28" font-size="17" font-weight="650" fill="#173044">${esc($('bf-journey-caption').textContent)}</text>`;
 rows.forEach((r,i)=>{const y=top+i*H;s+=`<text x="${L-10}" y="${y+22}" font-size="13" text-anchor="end" fill="#173044">${esc(r.label)}</text>`;
  if(r.value!=null){s+=`<rect x="${L}" y="${y+8}" width="${(sc(r.value)-L).toFixed(1)}" height="22" ${r.bench?'fill="#fff" stroke="#2D6099" stroke-width="2"':'fill="#2D6099"'}/><text x="${(sc(r.value)+6).toFixed(1)}" y="${y+24}" font-size="13" fill="#173044">${esc(pct(r.value))}</text>`;}
  else s+=`<text x="${L+4}" y="${y+24}" font-size="13" fill="#486174">${esc(tr('Not published','Non publié'))}</text>`;});
 if(rep!=null)s+=`<line x1="${sc(rep).toFixed(1)}" x2="${sc(rep).toFixed(1)}" y1="${top}" y2="${top+rows.length*H}" stroke="#B23844" stroke-width="2" stroke-dasharray="6 4"/>`;
 s+=`<text x="16" y="${h-22}" font-size="12" fill="#486174">${esc(tr('Dashed line: share of the whole workforce. Outlined bars: workforce availability. Source: Treasury Board of Canada Secretariat, Employment Equity in the Public Service of Canada 2024-2025.','Ligne pointillée : part de l’ensemble de l’effectif. Barres en contour : disponibilité. Source : Secrétariat du Conseil du Trésor du Canada, L’équité en matière d’emploi dans la fonction publique du Canada 2024-2025.'))}</text></svg>`;
 saveSvg('barrier-finder-journey-'+(x.param||x.key)+(fr()?'-fr':'')+'.svg',s);
}

/* Trend */
const FLOWS=[['hires','Hires','Embauches','#2D6099',''],['promotions','Promotions','Promotions','#173044','8 5'],['separations','Separations (departures)','Départs','#B23844','2 4']];
const fy=y=>fr()?y.slice(0,5)+'20'+y.slice(5):y.replace('-',' to 20').replace(' to 20','-');
function trendSvg(forExport){
 const x=g(),years=Object.keys(J.trends.hires),W0=640,H0=360,L=54,R=forExport?150:20,top=forExport?50:18,B=48;
 const vals=FLOWS.flatMap(f=>years.map(y=>J.trends[f[0]][y][x.key][1]));
 const max=Math.ceil(Math.max(...vals)*1.15),min=0;
 const sx=i=>L+(W0-L-R)*i/(years.length-1),sy=v=>top+(H0-top-B)*(1-(v-min)/(max-min));
 let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W0} ${H0}" width="${W0}" height="${H0}" font-family="system-ui,Segoe UI,Arial,sans-serif"${forExport?'':' aria-hidden="true" focusable="false"'}>`;
 if(forExport)s+=`<rect width="100%" height="100%" fill="#fff"/><text x="12" y="26" font-size="16" font-weight="650" fill="#173044">${esc($('bf-trend-caption').textContent)}</text>`;
 const step=max<=10?2:max<=30?5:10;
 for(let v=0;v<=max;v+=step)s+=`<line class="bf-axis" x1="${L}" x2="${W0-R}" y1="${sy(v)}" y2="${sy(v)}" stroke="#d5dee6"/><text class="bf-ink" x="${L-8}" y="${sy(v)+5}" font-size="14" text-anchor="end" fill="#173044">${v}</text>`;
 years.forEach((y,i)=>{if(i%2===0||i===years.length-1)s+=`<text class="bf-ink" x="${sx(i)}" y="${H0-B+22}" font-size="14" text-anchor="middle" fill="#173044">${esc(y.slice(0,4))}</text>`;});
 FLOWS.forEach(([k,en,frl,c,dash])=>{const pts2=years.map((y,i)=>sx(i).toFixed(1)+','+sy(J.trends[k][y][x.key][1]).toFixed(1)).join(' ');s+=`<polyline points="${pts2}" fill="none" stroke="${c}" stroke-width="3" ${dash?`stroke-dasharray="${dash}"`:''}/>`;
  years.forEach((y,i)=>{s+=`<circle cx="${sx(i).toFixed(1)}" cy="${sy(J.trends[k][y][x.key][1]).toFixed(1)}" r="3.5" fill="${c}"/>`;});
  if(forExport){const last=J.trends[k][years.at(-1)][x.key][1];s+=`<text x="${sx(years.length-1)+8}" y="${sy(last)+5}" font-size="13" fill="${c}">${esc(tr(en,frl))} ${esc(pct(last))}</text>`;}});
 s+=`<text class="bf-ink" x="${L}" y="${H0-6}" font-size="13" fill="#486174">${esc(tr('Share of all (%) by fiscal year start','Part du total (%) selon le début de l’exercice'))}</text></svg>`;
 return s;
}
function renderTrend(){
 const x=g(),years=Object.keys(J.trends.hires);
 $('bf-trend-caption').textContent=tr(`${gname(x)}: share of all hires, promotions and separations, core public administration, 2016-17 to 2024-25 (%)`,`${gname(x)} : part de l’ensemble des embauches, des promotions et des départs, administration publique centrale, 2016-2017 à 2024-2025 (%)`);
 const chart=$('bf-trend-chart');chart.innerHTML=trendSvg(false);
 const key=el('ul',{class:'bf-legend'});
 for(const [k,en,frl,c,dash] of FLOWS){const sw=el('i');sw.style.background='transparent';sw.style.border='0';sw.style.borderTop='3px '+(dash?(dash.startsWith('2')?'dotted ':'dashed '):'solid ')+c;sw.style.height='0';key.append(el('li',{},sw,tr(en,frl)));}
 chart.append(key);
 const head=$('bf-trend-head');head.replaceChildren(el('tr',{},el('th',{scope:'col',text:tr('Fiscal year','Exercice')}),...FLOWS.flatMap(([k,en,frl])=>[el('th',{scope:'col',class:'num',text:tr(en,frl)+tr(': share (%)',' : part (%)')}),el('th',{scope:'col',class:'num',text:tr(en,frl)+tr(': number',' : nombre')})])));
 const body=$('bf-trend-body');body.replaceChildren();
 for(const y of years)body.append(el('tr',{},el('th',{scope:'row',text:fr()?y.slice(0,5)+'20'+y.slice(5):y}),...FLOWS.flatMap(([k])=>{const v=J.trends[k][y][x.key];return [el('td',{class:'num',text:pct(v[1])}),el('td',{class:'num',text:int(v[0])+' / '+int(J.trends[k][y].all)})];})));
 const src=$('bf-trend-source');src.replaceChildren(tr('Source: ','Source : '),el('a',{href:J.urls[fr()?'fr':'en'],text:tr(J.report,J.report_fr)}),tr(', Tables 5, 6 and 7. Each number is shown with the total for all employees.',', tableaux 5, 6 et 7. Chaque nombre est présenté avec le total pour l’ensemble des employés.'));
}
function trendCsv(){
 const x=g(),years=Object.keys(J.trends.hires);
 const rows=[[tr('Group','Groupe'),tr('Fiscal year','Exercice'),tr('Measure','Mesure'),tr('Group number','Nombre du groupe'),tr('All employees','Tous les employés'),tr('Published share (%)','Part publiée (%)'),tr('Published table','Tableau publié'),tr('Source','Source')]];
 for(const y of years)for(const [k,en,frl] of FLOWS){const v=J.trends[k][y][x.key];rows.push([gname(x),fr()?y.slice(0,5)+'20'+y.slice(5):y,tr(en,frl),v[0],J.trends[k][y].all,v[1],{hires:tr('Table 5','Tableau 5'),promotions:tr('Table 6','Tableau 6'),separations:tr('Table 7','Tableau 7')}[k],J.urls[fr()?'fr':'en']]);}
 save('barrier-finder-trend-'+(x.param||x.key)+(fr()?'-fr':'')+'.csv',rows);
}

/* Organizations */
function orgInfo(name){const o=nameIndex[name];return {label:o?tr(o.en,o.fr):name,path:o?o.path:null};}
function womenDeptRecord(name,year){
 if(year!=='2025')return null;
 const record=T.orgs[name];
 if(!record)return null;
 // Use the publisher's exact year-specific label, not a fuzzy organization match.
 const label=record.labels?.[year]||name;
 const candidate=W.orgs[name]||W.orgs[label];
 if(!candidate)return null;
 const populations=['i','d','v','b'].map(c=>record[c]?.[year]?.[0]).filter(v=>v!=null);
 return populations.length&&populations.every(v=>v===candidate.population)?candidate:null;
}
function deptCell(name,code,year){
 if(code==='w'){const w=womenDeptRecord(name,year);if(year!=='2025')return {na:tr('2025 only on this site','2025 seulement sur ce site')};if(!w)return {na:tr('Not in the table','Absent du tableau')};if(typeof w.representation!=='number')return {na:tr('Suppressed by Treasury Board (*)','Valeur supprimée par le Conseil du Trésor (*)'),pop:w.population};return {rep:w.representation,wfa:w.wfa,gap:diff(w.representation,w.wfa),count:w.count,pop:w.population,publishedGap:w.publishedGap};}
 const rec=T.orgs[name]?.[code]?.[year];
 if(!rec)return {na:tr('Not in the table','Absent du tableau')};
 const rep=rec[2],wfa=code==='b'?null:rec[3];
 return {rep,wfa,gap:diff(rep,wfa),count:rec[1],pop:rec[0],noBench:code==='b'};
}
function band(gap){if(gap==null)return '';if(gap<=-5)return 'bf-h-n3';if(gap<=-2)return 'bf-h-n2';if(gap<0)return 'bf-h-n1';if(gap<2)return 'bf-h-p1';if(gap<5)return 'bf-h-p2';return 'bf-h-p3';}
const canFilterBelow=(code,year)=>code!=='b'&&(code!=='w'||year==='2025');
function deptRows(){
 const x=g(),code=x.dept,year=state.year,q=state.find.trim().toLowerCase();
 const names=Object.keys(T.orgs).filter(n=>n!=='Public Service');
 let rows=names.map(n=>{const info=orgInfo(n);const cells=Object.fromEntries(DEPT_GROUPS.map(c=>[c,deptCell(n,c,year)]));const pop=['i','d','v','b'].map(c=>T.orgs[n]?.[c]?.[year]?.[0]).find(v=>v!=null);return {name:n,info,cells,pop};}).filter(r=>r.pop!=null);
 if(state.size)rows=rows.filter(r=>r.pop>=state.size);
 if(q)rows=rows.filter(r=>r.info.label.toLowerCase().includes(q)||r.name.toLowerCase().includes(q));
 if(state.below&&canFilterBelow(code,year))rows=rows.filter(r=>r.cells[code].gap!=null&&r.cells[code].gap<0);
 const coll=new Intl.Collator(loc());
 if(code==='b')rows.sort((a,b)=>coll.compare(a.info.label,b.info.label));
 else rows.sort((a,b)=>{const ga=a.cells[code].gap,gb=b.cells[code].gap;if(ga==null&&gb==null)return coll.compare(a.info.label,b.info.label);if(ga==null)return 1;if(gb==null)return -1;return ga-gb||coll.compare(a.info.label,b.info.label);});
 return rows;
}
function groupByDept(c){return GROUPS.find(x=>x.dept===c);}
function deptTotalRow(){
 const name='Public Service',record=T.orgs[name];if(!record)return null;
 return {name,info:{label:tr('Core public administration, all organizations','Administration publique centrale, toutes les organisations')},pop:record.i?.[state.year]?.[0],cells:Object.fromEntries(DEPT_GROUPS.map(c=>[c,deptCell(name,c,state.year)]))};
}
function renderDepartments(){
 const x=g(),code=x.dept;
 const ys=$('bf-dept-year');const years=Object.keys(T.wfa_basis).sort().reverse();
 ys.replaceChildren(...years.map(y=>el('option',{value:y,text:y})));ys.value=state.year;
 const ss=$('bf-dept-size');ss.replaceChildren(...SIZES.map(([v,en,frl])=>el('option',{value:String(v),text:tr(en,frl)})));ss.value=String(state.size);
 $('bf-dept-find').value=state.find;const allowBelow=canFilterBelow(code,state.year);
 $('bf-dept-below').checked=allowBelow&&state.below;$('bf-dept-below').disabled=!allowBelow;
 const basis=T.wfa_basis[state.year];
 $('bf-dept-basis').textContent=tr('Workforce availability for '+state.year+': ','Disponibilité au sein de la population active pour '+state.year+' : ')+tr(basis.en,basis.fr)+'.'+(code==='w'?tr(' Women’s results are on this site for 2025 only.',' Les résultats des femmes ne figurent sur ce site que pour 2025.'):'');
 const legend=$('bf-dept-legend');legend.setAttribute('aria-label',tr('Colour key','Légende des couleurs'));
 legend.replaceChildren(...[['bf-h-n3','5 or more points below','5 points ou plus sous'],['bf-h-n2','2 to 4.9 points below','2 à 4,9 points sous'],['bf-h-n1','Less than 2 points below','Moins de 2 points sous'],['bf-h-p1','0 to 1.9 points above','0 à 1,9 point au-dessus'],['bf-h-p2','2 to 4.9 points above','2 à 4,9 points au-dessus'],['bf-h-p3','5 or more points above','5 points ou plus au-dessus']].map(([c,en,frl])=>el('li',{},el('i',{class:c}),tr(en,frl))));
 const rows=deptRows();
 $('bf-dept-caption').textContent=tr(`Representation minus workforce availability by organization, March 31, ${state.year} (percentage points, calculated), sorted for ${gname(x)}`,`Représentation moins disponibilité au sein de la population active selon l’organisation, 31 mars ${state.year} (points de pourcentage, calculé), triée pour ${gname(x)}`);
 const head=$('bf-dept-head');
 head.replaceChildren(el('tr',{},el('th',{scope:'col',text:tr('Organization','Organisation')}),el('th',{scope:'col',class:'num',text:tr('Employees','Employés')}),...DEPT_GROUPS.map(c=>el('th',{scope:'col',class:'num'+(c===code?' bf-sel':''),text:gname(groupByDept(c))+(c==='b'?tr(' (representation only)',' (représentation seulement)'):'')}))));
 const body=$('bf-dept-body');body.replaceChildren();
 const cellNode=(c,v)=>{if(v.na)return el('td',{class:'num'+(c===code?' bf-sel':''),},el('span',{class:'bf-na',text:v.na}));
  if(v.rep==null)return el('td',{class:'num'+(c===code?' bf-sel':'')},el('span',{class:'bf-na',text:tr('Not published','Non publié')}));
  if(v.noBench)return el('td',{class:'num'+(c===code?' bf-sel':'')},pct(v.rep),el('span',{class:'bf-sub',text:tr('No benchmark','Aucune référence')}));
  if(v.gap==null)return el('td',{class:'num'+(c===code?' bf-sel':'')},pct(v.rep),el('span',{class:'bf-sub',text:tr('Availability not published','Disponibilité non publiée')}));
  return el('td',{class:'num '+band(v.gap)+(c===code?' bf-sel':'')},el('strong',{text:pts(v.gap)}),el('span',{class:'bf-sub',text:pct(v.rep)+' / '+pct(v.wfa)}));};
 const total=deptTotalRow();
 if(total)body.append(el('tr',{class:'bf-total'},el('th',{scope:'row',text:total.info.label}),el('td',{class:'num',text:total.pop!=null?int(total.pop):''}),...DEPT_GROUPS.map(c=>cellNode(c,total.cells[c]))));
 for(const r of rows){
  const th=el('th',{scope:'row'});
  if(r.info.path)th.append(el('a',{href:local(r.info.path),text:r.info.label}));else th.append(r.info.label);
  body.append(el('tr',{},th,el('td',{class:'num',text:int(r.pop)}),...DEPT_GROUPS.map(c=>cellNode(c,r.cells[c]))));
 }
 const below=rows.filter(r=>r.cells[code].gap!=null&&r.cells[code].gap<0).length;
 $('bf-dept-status').textContent=code==='b'?tr(`${rows.length} organizations shown, in alphabetical order. Black employees have no published workforce availability, so there is no gap to sort by.`,`${rows.length} organisations affichées, par ordre alphabétique. Il n’existe pas de disponibilité publiée pour les employés noirs; il n’y a donc pas d’écart pour trier.`):(code==='w'&&state.year!=='2025')?tr(`${rows.length} organizations shown. Choose 2025 to sort by women’s results.`,`${rows.length} organisations affichées. Choisissez 2025 pour trier selon les résultats des femmes.`):tr(`${rows.length} organizations shown. ${below} are below availability for ${gname(x)}, sorted from the furthest below.`,`${rows.length} organisations affichées. ${below} sont sous la disponibilité pour le groupe ${gname(x)}, triées de la plus éloignée à la moins éloignée.`);
 $('bf-dept-note').textContent=T.notes.map(n=>tr(n.en,n.fr)).join(' ')+' '+tr('Each cell shows the calculated difference, then representation / availability as published. The all-organizations total remains visible and is included in the CSV even when you filter the organization rows. Small organizations can move several points with a few employees, so check the number of employees before drawing conclusions.','Chaque cellule présente l’écart calculé, puis la représentation et la disponibilité publiées. Le total de l’ensemble des organisations demeure visible et figure dans le fichier CSV même lorsque vous filtrez les lignes des organisations. Dans les petites organisations, quelques employés peuvent faire varier le résultat de plusieurs points; vérifiez donc le nombre d’employés avant de tirer des conclusions.');
 const src=$('bf-dept-source');src.replaceChildren(tr('Source: Treasury Board of Canada Secretariat, representation by department or agency with departmental workforce availability: ','Source : Secrétariat du Conseil du Trésor du Canada, représentation par ministère ou organisme avec la disponibilité propre à chaque organisation : '));
 const frBase='https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/';
 const frSlugs={i:'representation-autochtones-fonction-publique-canada-ministere-organisme-estimations-disponibilite-sein-population-active',d:'representation-personnes-handicapees-fonction-publique-canada-ministere-organisme-estimations-disponibilite-sein-population-active',v:'representation-membres-minorites-visibles-fonction-publique-canada-ministere-organisme-estimations-disponibilite-sein-population-active',b:'repartition-employes-fonction-publique-canada-sous-groupe-designe-ministere-membres-minorites-visibles',w:'representation-femmes-fonction-publique-canada-ministere-organisme-estimations-disponibilite-sein-population-active'};
 [['i',T.pages.i.url],['d',T.pages.d.url],['v',T.pages.v.url],['b',T.pages.b.url],['w',W.source]].forEach(([c,u],i)=>{
  if(i)src.append(', ');
  src.append(el('a',{href:fr()?frBase+frSlugs[c]+'.html':u,text:gname(groupByDept(c))}));
 });
 src.append('. ',el('a',{href:'data/tbs-women-departmental-2025.json',text:tr('Women, 2025 (JSON)','Femmes, 2025 (JSON)')}),'.');
}
function deptCsv(){
 const x=g(),rows=deptRows();
 const total=deptTotalRow();if(total)rows.unshift(total);
 const head=[tr('Organization','Organisation'),tr('As of March 31','Au 31 mars'),tr('Employees','Employés')];
 for(const c of DEPT_GROUPS){const n=gname(groupByDept(c));head.push(n+tr(': employees in group',' : employés du groupe'),n+tr(': representation (%)',' : représentation (%)'),n+tr(': workforce availability (%)',' : disponibilité (%)'),n+tr(': difference (points, calculated by GC Equity)',' : écart (points, calculé par Équité GC)'),n+tr(': status',' : statut'));}
 head.push(tr('Workforce availability basis','Base de la disponibilité'));
 const out=[head],basis=T.wfa_basis[state.year];
 for(const r of rows){const line=[r.info.label,state.year,r.pop];for(const c of DEPT_GROUPS){const v=r.cells[c];line.push(v.count??'',v.rep??'',v.wfa??'',v.gap??'',v.na?v.na:v.rep==null?tr('not published','non publié'):v.noBench?tr('no benchmark','aucune référence'):v.wfa==null?tr('availability not published','disponibilité non publiée'):tr('published','publié'));}line.push(tr(basis.en,basis.fr));out.push(line);}
 save('barrier-finder-organizations-'+state.year+'-'+(x.param||x.key)+(fr()?'-fr':'')+'.csv',out);
}

/* Staffing steps */
function sband(v){if(v==null)return '';if(v<10)return 'bf-s1';if(v<20)return 'bf-s2';if(v<35)return 'bf-s3';return 'bf-s4';}
function stageData(){
 const x=g();if(!x.stage)return null;
 const qs=Object.keys(S.questions),subs=[];
 for(const r of S.rows){if(r[0]!==x.stage)continue;let s=subs.find(o=>o.en===r[1]);if(!s){s={en:r[1],fr:r[2],vals:{},base:null};subs.push(s);}s.vals[r[3]]=r[6]==='published'?Number(r[4]):null;if(r[6]==='published')s.base=Number(r[5]);}
 return {qs,subs,dim:S.dimensions[x.stage]};
}
const stepName=q=>{const t=S.questions[q];return tr(t[0],t[1]).split('? ').slice(1).join('? ');};
function renderStages(){
 const x=g(),d=stageData(),head=$('bf-stage-head'),body=$('bf-stage-body');
 head.replaceChildren();body.replaceChildren();
 const legend=$('bf-stage-legend');legend.setAttribute('aria-label',tr('Colour key','Légende des couleurs'));
 legend.replaceChildren(...[['bf-s1','Under 10%','Moins de 10 %'],['bf-s2','10% to 19.9%','10 % à 19,9 %'],['bf-s3','20% to 34.9%','20 % à 34,9 %'],['bf-s4','35% or more','35 % ou plus']].map(([c,en,frl])=>el('li',{},el('i',{class:c}),tr(en,frl))));
 $('bf-stage-csv').disabled=!d;
 if(!d){$('bf-stage-caption').textContent=tr('No staffing step results by gender in this survey file','Aucun résultat par étape de dotation selon le genre dans ce fichier du sondage');$('bf-stage-scope').textContent=tr('Choose another group to see this view. The survey file breaks these answers down by Indigenous subgroup, type of disability and visible minority subgroup, but not by gender.','Choisissez un autre groupe pour voir cette vue. Le fichier du sondage ventile ces réponses selon le sous-groupe autochtone, le type d’incapacité et le sous-groupe de minorités visibles, mais pas selon le genre.');$('bf-stage-source').textContent='';return;}
 $('bf-stage-scope').textContent=tr(`Showing respondents by ${d.dim[0].toLowerCase()} (published table ${x.stage}).`,`Répondants selon le ${d.dim[1].toLowerCase()} (tableau publié ${x.stage}).`)+(x.stageRow?tr(' The Black row is marked with a red bar.',' La ligne des personnes noires est marquée d’une barre rouge.'):'');
 $('bf-stage-caption').textContent=tr(`Share of respondents who reported biases or barriers, by staffing step and ${d.dim[0].toLowerCase()}, 2025 (%)`,`Part des répondants ayant signalé des préjugés ou des obstacles, selon l’étape de dotation et le ${d.dim[1].toLowerCase()}, 2025 (%)`);
 head.append(el('tr',{},el('th',{scope:'col',text:tr('Respondent group','Groupe de répondants')}),...d.qs.map(q=>el('th',{scope:'col',class:'num',text:stepName(q)})),el('th',{scope:'col',class:'num',text:tr('Weighted base','Base pondérée')})));
 for(const s of d.subs){
  const vals=d.qs.map(q=>s.vals[q]).filter(v=>v!=null),top=vals.length?Math.max(...vals):null;
  body.append(el('tr',{class:x.stageRow&&s.en===x.stageRow?'bf-mine':null},el('th',{scope:'row',text:tr(s.en,s.fr)}),...d.qs.map(q=>{const v=s.vals[q];return el('td',{class:'num '+sband(v)},el('span',{class:v!=null&&v===top?'bf-top':null,text:v==null?tr('Not published','Non publié'):pct(v)}));}),el('td',{class:'num',text:s.base!=null?int(s.base):tr('Not published','Non publié')})));
 }
 const src=$('bf-stage-source');src.replaceChildren(tr('Source: Public Service Commission of Canada, 2025 Staffing and Non-Partisanship Survey, question STA_14C, ','Source : Commission de la fonction publique du Canada, Sondage sur la dotation et l’impartialité politique de 2025, question STA_14C, '),el('a',{href:snpsUrl(x.stage,fr()?'fr':'en'),text:tr('publisher table ','tableau de l’éditeur ')+x.stage}),'.');
}
function stageCsv(){
 const x=g(),d=stageData();if(!d)return;
 const rows=[[tr('Respondent group','Groupe de répondants'),tr('Staffing step','Étape de dotation'),tr('Question code','Code de la question'),tr('Selected (%)','Sélectionné (%)'),tr('Weighted base','Base pondérée'),tr('Status','Statut'),tr('Published table','Tableau publié'),tr('Source','Source')]];
 for(const s of d.subs)for(const q of d.qs){const v=s.vals[q];rows.push([tr(s.en,s.fr),stepName(q),q,v??'',v!=null?s.base:'',v==null?tr('not published','non publié'):tr('published','publié'),x.stage,snpsUrl(x.stage,fr()?'fr':'en')]);}
 save('barrier-finder-staffing-steps-'+x.stage+(fr()?'-fr':'')+'.csv',rows);
}

/* Sources */
function renderSources(){
 const box=$('bf-sources');box.replaceChildren();
 const li=(...k)=>box.append(el('li',{},...k));
 li(el('a',{href:J.urls[fr()?'fr':'en'],text:tr(J.report,J.report_fr)}),tr(', Treasury Board of Canada Secretariat. Tables 1, 2, 5, 6 and 7, and the report’s statement that Black employees represent 5.1% of the core public administration. This site’s copies: ',', Secrétariat du Conseil du Trésor du Canada. Tableaux 1, 2, 5, 6 et 7, et l’énoncé du rapport selon lequel les employés noirs représentent 5,1 % de l’administration publique centrale. Copies sur ce site : '),el('a',{href:J.hosted_copies.en,text:'EN'}),', ',el('a',{href:J.hosted_copies.fr,text:'FR'}),'. ',el('a',{href:'data/barrier-finder/journey-2024-25.csv',text:tr('Extracted values (CSV)','Valeurs extraites (CSV)')}),'.');
 li(tr('Treasury Board of Canada Secretariat, representation by department or agency with departmental workforce availability, March 31, 2017 to 2025: ','Secrétariat du Conseil du Trésor du Canada, représentation par ministère ou organisme avec la disponibilité propre à chaque organisation, 31 mars 2017 à 2025 : '),el('a',{href:'data/tbs-departmental-representation-2017-2025.json',text:tr('this site’s file (JSON)','fichier sur ce site (JSON)')}),tr('; women, 2025: ','; femmes, 2025 : '),el('a',{href:'data/tbs-women-departmental-2025.json',text:tr('this site’s file (JSON)','fichier sur ce site (JSON)')}),'.');
 li(tr('Public Service Commission of Canada, 2025 Staffing and Non-Partisanship Survey, staffing steps where biases or barriers were reported: ','Commission de la fonction publique du Canada, Sondage sur la dotation et l’impartialité politique de 2025, étapes de dotation où des préjugés ou des obstacles ont été signalés : '),el('a',{href:fr()?'https://ouvert.canada.ca/data/fr/dataset/'+SNPS_RECORD:'https://open.canada.ca/data/en/dataset/'+SNPS_RECORD,text:tr('open data record','dossier de données ouvertes')}),', ',el('a',{href:'data/snps-2025-staffing-barrier-stages.csv',text:tr('this site’s file (CSV)','fichier sur ce site (CSV)')}),'.');
 li(tr('Comparisons and differences on this page are calculated by GC Equity from the published figures. They are not Government of Canada statistics.','Les comparaisons et les écarts présentés sur cette page sont calculés par Équité GC à partir des chiffres publiés. Ce ne sont pas des statistiques du gouvernement du Canada.'));
}

/* Page */
function syncURL(){const u=new URL(location.href);u.searchParams.set('group',g().param||g().key);if(state.year!=='2025')u.searchParams.set('year',state.year);else u.searchParams.delete('year');if(state.size!==100)u.searchParams.set('size',state.size);else u.searchParams.delete('size');history.replaceState(null,'',u);}
function renderViews(){if(!J)return;renderGlance();renderJourney();renderTrend();renderDepartments();renderStages();
 document.querySelectorAll('[data-bf-link]').forEach(a=>{const u=new URL(a.dataset.bfLink,location.href);const p=g().param||g().key;if(a.dataset.bfLink==='where-data-agree.html')u.searchParams.set('group',p);if(fr())u.searchParams.set('lang','fr');a.href=u.href;});}
function render(){
 document.querySelectorAll('[data-i18n]').forEach(e=>{const t=TEXT[e.dataset.i18n];if(t)e.textContent=tr(t[0],t[1]);});
 document.title=tr('Find where barriers may be | GC Equity','Repérer où des obstacles peuvent exister | Équité GC');
 if(!J)return;
 renderGroups();renderViews();renderSources();
}
window._applyLang=render;
new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
function bind(){
 $('bf-journey-csv').addEventListener('click',journeyCsv);
 $('bf-journey-svg').addEventListener('click',journeySvg);
 $('bf-trend-csv').addEventListener('click',trendCsv);
 $('bf-trend-svg').addEventListener('click',()=>saveSvg('barrier-finder-trend-'+(g().param||g().key)+(fr()?'-fr':'')+'.svg',trendSvg(true)));
 $('bf-dept-csv').addEventListener('click',deptCsv);
 $('bf-stage-csv').addEventListener('click',stageCsv);
 $('bf-dept-year').addEventListener('change',e=>{state.year=e.target.value;syncURL();renderDepartments();});
 $('bf-dept-size').addEventListener('change',e=>{state.size=Number(e.target.value)||0;syncURL();renderDepartments();});
 let timer;$('bf-dept-find').addEventListener('input',e=>{clearTimeout(timer);timer=setTimeout(()=>{state.find=e.target.value;renderDepartments();},200);});
 $('bf-dept-below').addEventListener('change',e=>{state.below=e.target.checked;renderDepartments();});
}
async function load(){
 render();
 const get=async p=>{const r=await fetch(new URL(p,location.href),{credentials:'same-origin'});if(!r.ok)throw Error(p+' '+r.status);return r.json();};
 try{[J,T,W,S,P]=await Promise.all(['data/barrier-finder/journey-2024-25.json','data/tbs-departmental-representation-2017-2025.json','data/tbs-women-departmental-2025.json','data/snps-2025-staffing-barrier-stages.json','assets/department-pages.json'].map(get));}
 catch(err){$('bf-loading').textContent=tr('The data could not be loaded. Reload the page to try again. The data files are listed under Sources.','Les données n’ont pas pu être chargées. Rechargez la page pour réessayer. Les fichiers de données sont indiqués sous Sources.');return;}
 for(const o of P.organizations){for(const a of [o.en,...(o.aliases||[])])if(!nameIndex[a])nameIndex[a]=o;}
 const p=new URLSearchParams(location.search);
 const pg=ALIAS[(p.get('group')||'').toLowerCase()];if(pg)state.group=pg;
 if(T.wfa_basis[p.get('year')])state.year=p.get('year');
 const sz=p.has('size')?Number(p.get('size')):NaN;if(SIZES.some(s=>s[0]===sz))state.size=sz;
 $('bf-loading').hidden=true;bind();render();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',load);else load();
})();
