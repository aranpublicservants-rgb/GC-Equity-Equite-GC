/* Curated entry points into GC Equity. Keep evidence and tools at their canonical URLs. */
(function () {
  'use strict';
  const routes = {
    org: ['Departments and agencies directory','Répertoire des ministères et organismes','organizations.html'],
    comparison: ['Compare organizations','Comparer les organisations','index.html#public-organization-comparison'],
    branches: ['Find a department’s branch or team results','Trouver les résultats par direction ou équipe','branch-equity.html'],
    workforce: ['Public service workforce data','Données sur l’effectif de la fonction publique','index.html?topic=workforce#equity-data'],
    surveys: ['Public Service Employee Survey results','Résultats du Sondage auprès des fonctionnaires fédéraux','index.html?topic=experience#public-survey'],
    staffing: ['Staffing data explorer','Explorateur des données de dotation','staffing.html'],
    snps: ['Staffing and Non-Partisanship Survey','Sondage sur la dotation et l’impartialité politique','staffing.html#st-snps'],
    career: ['Career development tools','Outils de développement de carrière','career-development/','career-development/index-fr.html'],
    executive: ['Compare executive representation by level, 2025','Comparer la représentation des cadres par niveau, 2025','index.html?topic=workforce#public-executives'],
    joblab: ['Equitable hiring and promotion tools','Outils d’embauche et de promotion équitables','systemic-change/decision-tools/?tool=hr-process-toolkit#stages'],
    youth: ['Youth and student employment data','Données sur l’emploi des jeunes et des étudiants','youth-and-students/'],
    pay: ['Compare published salary ranges by group','Comparer les échelles salariales publiées par groupe','index.html?topic=pay#public-salary-bands'],
    women: ['Women in the public service','Femmes dans la fonction publique','women-femmes/'],
    indigenous: ['Indigenous public servants','Fonctionnaires autochtones','communities/indigenous/','communities/indigenous/fr.html'],
    black: ['Black public servants','Fonctionnaires noirs','communities/black/'],
    racialized: ['Racialized','Personnes racisées','racialized-racises/'],
    asian: ['Asian public servants','Fonctionnaires asiatiques','racialized-racises/asian/','racialized-racises/asian/fr.html'],
    filipino: ['Filipino public servants','Fonctionnaires philippins','communities/filipino/'],
    disability: ['Public servants with disabilities','Fonctionnaires en situation de handicap','accessibility-inclusion/disability-data.html'],
    twoSpirit: ['2SLGBTQIA+ public servants','Fonctionnaires 2ELGBTQIA+','pride-fierte/'],
    intersection: ['Women in other designated equity groups','Femmes appartenant à d’autres groupes désignés','women-femmes/#intersections'],
    barriers: ['Compare workplace barriers','Comparer les obstacles au travail','barrier-comparisons/'],
    agree: ['Compare evidence from multiple sources','Comparer les données de plusieurs sources','where-data-agree.html'],
    hazard: ['Racism and discrimination as workplace hazards','Racisme et discrimination comme risques au travail','racism-hazard-prevention/','racism-hazard-prevention/index-fr.html'],
    languages: ['Official languages and equity','Langues officielles et équité','systemic-change/decision-tools/?tool=hr-process-toolkit#language-profile'],
    exits: ['Published departures by equity group, 2024–25','Données publiées sur les départs par groupe visé par l’équité, 2024-2025','index.html?topic=workforce#public-workforce-flow'],
    workforceChange: ['Compare workforce changes across departments','Comparer les variations de l’effectif entre ministères','systemic-change/department-evidence-explorer/?lens=workforce'],
    work: ['Invisible work and recognition','Travail invisible et reconnaissance','systemic-change/invisible-work-project/'],
    accessibility: ['Accessibility and inclusion resources','Ressources sur l’accessibilité et l’inclusion','duty-to-accommodate/#accessibility'],
    dta: ['Duty to accommodate','Obligation de prendre des mesures d’adaptation','duty-to-accommodate/'],
    dtaHelp: ['Get help with accommodation','Obtenir de l’aide pour les mesures d’adaptation','duty-to-accommodate/index.html#employees'],
    dtaData: ['Compare accommodation implementation, 2024 survey','Comparer la mise en œuvre des mesures d’adaptation, sondage de 2024','barrier-comparisons/#en-q86','barrier-comparisons/#fr-q86'],
    recourse: ['Recourse options and filing guidance','Options de recours et renseignements sur le dépôt','recourse/','recourse/?lang=fr'],
    cases: ['Decisions and case examples','Décisions et exemples de cas','recourse/cases/'],
    call: ['Clerk’s Call to Action','Appel à l’action du greffier','call-to-action.html'],
    plans: ['Departmental plans and commitments','Plans et engagements ministériels','departmental-plans-2026-27/'],
    tracker: ['Track departmental commitments','Suivre les engagements ministériels','call-to-action.html#commitments-tracker'],
    change: ['Systemic change tools','Outils de changement systémique','systemic-change/'],
    decisions: ['Check a decision for equity impacts','Vérifier les effets d’une décision sur l’équité','systemic-change/decision-tools/?tool=decision-equity-check'],
    leaders: ['Manager’s equity toolkit','Trousse d’équité pour les gestionnaires','systemic-change/decision-tools/?tool=managers-equity-toolkit'],
    history: ['Federal public service equity history','Histoire de l’équité dans la fonction publique fédérale','equity-history/'],
    networks: ['History of employee networks','Histoire des réseaux d’employés','equity-history/employee-networks/'],
    networkGovernance: ['Changes in network governance','Évolution de la gouvernance des réseaux','equity-history/employee-networks/#governance'],
    files: ['Dataset catalogue','Catalogue des jeux de données','data-catalogue.html'],
    finder: ['Filter datasets by organization, group or survey','Filtrer les jeux de données par organisation, groupe ou sondage','index.html?tool=guide#data-assistant'],
    reports: ['Reports and publications','Rapports et publications','reports.html'],
    library: ['Resource library','Bibliothèque de ressources','website-directory/#community-resources'],
    methods: ['Words we use and how the numbers were worked out','Les mots que nous utilisons et comment les chiffres ont été calculés','sources.html#understand-data'],
    coverage: ['See which data are available','Voir quelles données sont disponibles','data-coverage.html']
  };
  // Each subtopic is one facet of its parent, not a required step. The default
  // shows every subtopic with all its destinations, including guidance and data.
  const topics = [
    ['representation','Workforce representation and pay','Représentation de l’effectif et rémunération',[
      ['workforce','Who works in the public service','Qui travaille dans la fonction publique',['workforce','comparison']],
      ['leadership','Executives and leadership','Cadres et postes de direction',['executive','workforce']],
      ['pay','Pay and salary distributions','Rémunération et répartition salariale',['pay']],
      ['intersection','Intersecting identities','Identités croisées',['intersection']]
    ]],
    ['staffing','Hiring, promotions and careers','Embauche, promotions et carrières',[
      ['hiring','Recruitment and hiring','Recrutement et embauche',['staffing','joblab','youth']],
      ['promotions','Promotions and career progression','Promotions et avancement professionnel',['staffing','executive','career']],
      ['fairness','Fairness in staffing','Équité dans la dotation',['snps','joblab']]
    ]],
    ['harm','Harassment, discrimination and racism','Harcèlement, discrimination et racisme',[
      ['survey','Survey results across the public service','Résultats des sondages dans la fonction publique',['surveys','barriers','agree']],
      ['racism','Racism and systemic discrimination','Racisme et discrimination systémiques',['racialized','black','indigenous','change']],
      ['prevention','Workplace hazards and prevention','Risques au travail et prévention',['hazard']],
      ['responses','Reporting and recourse','Signalement et recours',['recourse','cases']]
    ]],
    ['experience','Employee experience and working conditions','Expérience des employés et conditions de travail',[
      ['climate','Workplace climate, well-being and inclusion','Climat de travail, bien-être et inclusion',['surveys','barriers','accessibility']],
      ['recognition','Recognition and workload','Reconnaissance et charge de travail',['work','surveys']],
      ['language','Language of work','Langue de travail',['languages']],
      ['retention','Departures and workforce changes','Départs et variations de l’effectif',['exits','workforceChange','workforce']]
    ]],
    ['departments','Departments, agencies and teams','Ministères, organismes et équipes',[
      ['profiles','Find an organization profile','Trouver le profil d’une organisation',['org']],
      ['branches','Branch and team survey results','Résultats des sondages par direction et équipe',['branches']],
      ['compare','Compare organizations','Comparer les organisations',['comparison','barriers']],
      ['plans','Departmental plans','Plans ministériels',['plans','tracker']]
    ]],
    ['groups','Equity groups','Groupes visés par l’équité',[
      ['women','Women','Femmes',['women']],
      ['indigenous','Indigenous employees','Employés autochtones',['indigenous']],
      ['racialized','Racialized and Black employees','Employés racisés et noirs',['racialized','black']],
      ['asian','Asian public servants','Fonctionnaires asiatiques',['asian','filipino','racialized']],
      ['disability','Employees with disabilities','Employés en situation de handicap',['disability']],
      ['two-spirit','2SLGBTQIA+ employees','Employés 2ELGBTQIA+',['twoSpirit']],
      ['intersection','Intersecting identities','Identités croisées',['intersection']]
    ]],
    ['access','Accessibility and accommodation','Accessibilité et mesures d’adaptation',[
      ['accessibility','Accessibility barriers and data','Obstacles à l’accessibilité et données',['accessibility','disability']],
      ['requests','Accommodation requests and support','Demandes de mesures d’adaptation et soutien',['dta','dtaHelp']],
      ['delivery','How accommodations are delivered','Mise en œuvre des mesures d’adaptation',['dtaData','surveys']]
    ]],
    ['rights','Workplace rights and recourse','Droits au travail et recours',[
      ['options','Find an option for a workplace problem','Trouver une option pour un problème au travail',['recourse','dtaHelp']],
      ['filing','Grievances, complaints and filing deadlines','Griefs, plaintes et délais de dépôt',['recourse']],
      ['decisions','Read past decisions','Lire des décisions antérieures',['cases']],
      ['safety','Workplace health and safety','Santé et sécurité au travail',['hazard']]
    ]],
    ['accountability','Commitments, accountability and systemic change','Engagements, responsabilisation et changement systémique',[
      ['commitments','Public service commitments and plans','Engagements et plans dans la fonction publique',['call','plans','tracker']],
      ['compare','Identify and compare systemic barriers','Repérer et comparer les obstacles systémiques',['agree','barriers']],
      ['action','Tools for changing policies and practices','Outils pour changer les politiques et les pratiques',['change','decisions','leaders']]
    ]],
    ['history','Equity history and employee networks','Histoire de l’équité et réseaux d’employés',[
      ['timeline','History of federal employment equity','Histoire de l’équité en matière d’emploi au fédéral',['history']],
      ['networks','Employee advocacy and networks','Mobilisation des employés et réseaux',['networks','networkGovernance']]
    ]],
    ['sources','Datasets, reports and methods','Jeux de données, rapports et méthodes',[
      ['datasets','Find or download data','Trouver ou télécharger des données',['files','finder','coverage']],
      ['reports','Reports and resource library','Rapports et bibliothèque de ressources',['reports','library']],
      ['methods','Understand what the data can tell you','Comprendre ce que les données peuvent vous apprendre',['methods','agree']]
    ]]
  ];
  const host = document.getElementById('gce-topic-browser');
  if (!host) return;
  const picker = host.querySelector('[data-topic-picker]');
  const panel = host.querySelector('[data-topic-panel]');
  const heading = panel.querySelector('h3');
  const back = panel.querySelector('[data-topic-back]');
  back.addEventListener('click', () => {
    const topic = picker.querySelector('[aria-pressed=true]');
    if (!topic) return;
    topic.focus({preventScroll:true});
    topic.scrollIntoView({block:'center'});
  });
  const facets = panel.querySelector('[data-topic-facets]');
  const results = panel.querySelector('[data-topic-results]');
  const status = panel.querySelector('[role=status]');
  let selected = '', filter = '';
  const locale = () => document.documentElement.lang.startsWith('fr') ? 'fr' : 'en';
  const say = (en, fr) => locale() === 'fr' ? fr : en;
  const node = (tag, text) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    return el;
  };
  function button(text, key, pressed, activate) {
    const b = node('button', text);
    b.type = 'button';
    b.dataset.choice = key;
    b.setAttribute('aria-pressed', String(pressed));
    b.addEventListener('click', activate);
    return b;
  }
  function link(key) {
    const [en, fr, path, frenchPath] = routes[key];
    const a = node('a', say(en, fr));
    const url = new URL(locale() === 'fr' && frenchPath ? frenchPath : path, document.baseURI);
    url.searchParams.set('lang', locale());
    a.href = url.href;
    return a;
  }
  function renderResults() {
    const topic = topics.find(row => row[0] === selected);
    if (!topic) return;
    facets.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.choice === filter)));
    const shown = topic[3].filter(row => !filter || row[0] === filter);
    results.replaceChildren(...shown.map(([, en, fr, links]) => {
      const section = node('div');
      const list = node('ul');
      for (const key of links) {
        const li = node('li');
        li.append(link(key));
        list.append(li);
      }
      section.append(node('h4', say(en, fr)), list);
      return section;
    }));
    status.textContent = say(shown.length === 1 ? '1 subcategory shown' : shown.length + ' subcategories shown',
      shown.length === 1 ? '1 sous-catégorie affichée' : shown.length + ' sous-catégories affichées');
  }
  function renderPanel(focus) {
    const topic = topics.find(row => row[0] === selected);
    if (!topic) return;
    picker.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.choice === selected)));
    heading.textContent = say(topic[1], topic[2]);
    const choices = [['', 'All in this topic', 'Tout dans ce sujet'], ...topic[3]];
    facets.replaceChildren(...choices.map(([id, en, fr]) => button(say(en, fr), id, id === filter, () => {
      filter = id;
      renderResults();
    })));
    panel.hidden = false;
    renderResults();
    if (focus) {
      heading.focus({preventScroll:true});
      heading.scrollIntoView({block:'start'});
    }
  }
  function render() {
    picker.replaceChildren(...topics.map(([id, en, fr]) => button(say(en, fr), id, id === selected, () => {
      selected = id;
      filter = '';
      renderPanel(true);
    })));
    renderPanel(false);
  }
  render();
  host.querySelector('[data-topic-fallback]').hidden = true;
  new MutationObserver(render).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
})();
