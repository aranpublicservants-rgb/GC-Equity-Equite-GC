/* Shared, local plain-language research pointers. No query leaves the browser. */
(function(root){
'use strict';
const topics=[
  {
    "key": "promotion",
    "re": "passed over|overlooked for promotion|no promotion|not promoted|never promoted|keep getting passed|ignore[e]? pour une promotion|jamais de promotion|aucune promotion|refus de promotion|toujours ignore",
    "en": "Promotion and acting opportunities",
    "fr": "Promotion et possibilités d’intérim",
    "desc": "Check promotions, acting appointments and survey answers about career opportunities. These measures do not explain an individual decision.",
    "descFr": "Examinez les promotions, les intérims et les réponses aux sondages sur les possibilités de carrière. Ces mesures n’expliquent pas une décision individuelle.",
    "links": [
      [
        "staffing.html",
        "Staffing data",
        "Données de dotation"
      ],
      [
        "career-development/",
        "Career development",
        "Perfectionnement professionnel",
        "career-development/index-fr.html"
      ],
      [
        "where-data-agree.html",
        "Compare sources",
        "Comparer les sources"
      ]
    ]
  },
  {
    "key": "accommodation",
    "re": "accommodation delay|wait(?:ed|ing)? (?:a )?long time for accommodation|wait(?:ing)? for (?:an? )?accommodation|delai.*adaptation|attendu.*mesure d adaptation|attente.*adaptation",
    "en": "Accommodation delays and unmet needs",
    "fr": "Délais et besoins non satisfaits en matière d’adaptation",
    "desc": "Check reported accommodation experiences and whether wait times are published. A completed accommodation does not tell you how long it took.",
    "descFr": "Examinez les expériences déclarées et vérifiez si les délais sont publiés. Une mesure d’adaptation accordée n’indique pas combien de temps il a fallu pour l’obtenir.",
    "links": [
      [
        "barrier-comparisons/#en-q86",
        "Accommodation survey results",
        "Résultats du sondage sur les mesures d’adaptation",
        "barrier-comparisons/#fr-q86"
      ],
      [
        "duty-to-accommodate/",
        "Accommodation guidance",
        "Renseignements sur les mesures d’adaptation"
      ],
      [
        "data-coverage.html",
        "Check data coverage",
        "Vérifier la couverture des données"
      ]
    ]
  },
  {
    "key": "fairness",
    "re": "staffing (?:is not fair|is unfair|bias|fairness)|hiring bias|unfair (?:hiring|staffing)|dotation n est pas juste|dotation.*inequitable|prejuges.*dotation|biais.*embauche",
    "en": "Fairness and barriers in staffing",
    "fr": "Équité et obstacles en matière de dotation",
    "desc": "Read staffing survey responses alongside appointments and employee experiences. An appointment share is not a chance of selection.",
    "descFr": "Lisez les réponses au sondage sur la dotation avec les nominations et les expériences des employés. La part des nominations ne représente pas la probabilité de sélection d’une personne.",
    "links": [
      [
        "staffing.html#st-snps",
        "Staffing survey results",
        "Résultats du sondage sur la dotation"
      ],
      [
        "staffing.html",
        "Staffing data",
        "Données de dotation"
      ],
      [
        "where-data-agree.html",
        "Compare sources",
        "Comparer les sources"
      ]
    ]
  },
  {
    "key": "harassment",
    "re": "harassed|discriminated|disrespected|harassment|discrimination|harcele[e]?|harcelement|discrimine[e]?|manque de respect",
    "en": "Harassment, discrimination and respect",
    "fr": "Harcèlement, discrimination et respect",
    "desc": "Check what survey respondents reported and whether follow-up results are available. These are not findings about a personal case.",
    "descFr": "Examinez ce que les répondants ont déclaré et si des résultats de suivi sont disponibles. Il ne s’agit pas de constats sur un cas individuel.",
    "links": [
      [
        "barrier-comparisons/",
        "Compare workplace barriers",
        "Comparer les obstacles au travail"
      ],
      [
        "index.html?topic=experience#public-survey",
        "Employee survey results",
        "Résultats du Sondage auprès des fonctionnaires fédéraux"
      ],
      [
        "recourse/",
        "Workplace support and recourse",
        "Soutien et recours au travail",
        "recourse/?lang=fr"
      ]
    ]
  },
  {
    "key": "language",
    "re": "language test|second language|\\bsle\\b|\\bbbb\\b|\\bcbc\\b|test de langue|langue seconde|evaluation de langue|\\bels\\b",
    "en": "Official languages and career access",
    "fr": "Langues officielles et accès aux possibilités de carrière",
    "desc": "Check language requirements, training access and promotion evidence. A language test result alone does not establish a barrier.",
    "descFr": "Examinez les exigences linguistiques, l’accès à la formation et les données sur les promotions. Un résultat de test linguistique ne suffit pas à établir un obstacle.",
    "links": [
      [
        "systemic-change/decision-tools/?tool=hr-process-toolkit#language-profile",
        "Official languages and equity",
        "Langues officielles et équité"
      ],
      [
        "staffing.html",
        "Staffing data",
        "Données de dotation"
      ],
      [
        "career-development/",
        "Career development",
        "Perfectionnement professionnel",
        "career-development/index-fr.html"
      ]
    ]
  },
  {
    "key": "stability",
    "re": "term job|casual job|no stability|contract keeps ending|emploi a duree determinee|emploi occasionnel|contrat.*termin|emploi.*instable|precarite",
    "en": "Job stability and employment tenure",
    "fr": "Stabilité d’emploi et durée d’emploi",
    "desc": "Check the type of employment, region and departures where breakdowns are published. Separate totals do not establish an intersection.",
    "descFr": "Examinez le type d’emploi, la région et les départs lorsque les ventilations sont publiées. Des totaux distincts ne permettent pas d’établir un croisement.",
    "links": [
      [
        "index.html?topic=workforce#equity-data",
        "Workforce evidence",
        "Données sur l’effectif"
      ],
      [
        "index.html?topic=workforce#public-workforce-flow",
        "Published departures",
        "Départs publiés"
      ],
      [
        "data-coverage.html",
        "Check data coverage",
        "Vérifier la couverture des données"
      ]
    ]
  },
  {
    "key": "retention",
    "re": "\\bquit\\b|thinking of leaving|\\bretention\\b|\\bturnover\\b|\\bdepartures?\\b|songe a quitter|pense a quitter|maintien en poste|roulement|\\bdeparts?\\b",
    "en": "Departures and retention",
    "fr": "Départs et maintien en poste",
    "desc": "Compare published departures with survey experiences and intentions to leave. These measures do not necessarily cover the same people.",
    "descFr": "Comparez les départs publiés aux expériences et aux intentions de quitter déclarées dans les sondages. Ces mesures ne couvrent pas nécessairement les mêmes personnes.",
    "links": [
      [
        "index.html?topic=workforce#public-workforce-flow",
        "Published departures",
        "Départs publiés"
      ],
      [
        "index.html?topic=experience#public-survey",
        "Employee survey results",
        "Résultats du Sondage auprès des fonctionnaires fédéraux"
      ],
      [
        "where-data-agree.html",
        "Compare sources",
        "Comparer les sources"
      ]
    ]
  },
  {
    "key": "leadership",
    "re": "no one like me in leadership|no representation in management|representation.*leadership|representation.*management|personne comme moi.*direction|representation.*cadres|representation.*gestion",
    "en": "Representation in leadership",
    "fr": "Représentation aux postes de direction",
    "desc": "Check representation by executive level, promotion and acting appointments. Overall representation can hide gaps at particular levels.",
    "descFr": "Examinez la représentation par niveau de cadre, les promotions et les intérims. La représentation globale peut masquer des écarts à certains niveaux.",
    "links": [
      [
        "index.html?topic=workforce#public-executives",
        "Executive representation",
        "Représentation des cadres"
      ],
      [
        "staffing.html",
        "Staffing data",
        "Données de dotation"
      ],
      [
        "where-data-agree.html",
        "Compare sources",
        "Comparer les sources"
      ]
    ]
  }
];
const norm=function normalize(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim()};
const match=q=>topics.filter(c=>new RegExp(c.re).test(norm(q))).slice(0,2);
function url(path,base,fr){const u=new URL(path,base);u.searchParams.set('lang',fr?'fr':'en');return u.href;}
function pointers(q,base,fr){return match(q).flatMap(c=>c.links.map(([path,en,f,fpath])=>({url:url(fr&&fpath?fpath:path,base,fr),en,fr:f,text:c.desc,textFr:c.descFr,guide:true})));}
function render(target,q,base,fr,allow=true){
 target.replaceChildren();target.hidden=true;if(!allow||!norm(q))return;
 const hits=match(q);if(!hits.length)return;
 const make=(tag,txt)=>{const n=document.createElement(tag);if(txt)n.textContent=txt;return n;};
 target.append(make('h3',fr?'Autres pistes à examiner':'Other evidence to check'));
 target.append(make('p',fr?'Ces liens offrent des pistes générales, et non des résultats concernant une situation individuelle. Vérifiez le groupe, la période et la source sur chaque page.':'These are general research pointers, not results about an individual case. Check the group, period and source on each page.'));
 for(const c of hits){const p=make('p');p.append(make('strong',fr?c.fr:c.en),document.createTextNode(' : '+(fr?c.descFr:c.desc)));target.append(p);const list=make('ul');for(const [path,en,f,fpath] of c.links){const li=make('li'),a=make('a',fr?f:en);a.href=url(fr&&fpath?fpath:path,base,fr);li.append(a);list.append(li);}target.append(list);}
 target.hidden=false;
}
root.GCEPlainSearch={match,pointers,render};
})(typeof globalThis!=='undefined'?globalThis:this);
