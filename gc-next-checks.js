/* GC Equity: "What else to check" helper.
 * Suggests related checks for the topic a visitor picked. It only points to
 * existing sources and questions. It makes no findings and no new figures. */
(function (root) {
  'use strict';
  var RULES = [
    {
      topic: 'hiring',
      label: { en: 'Hiring', fr: 'Embauche' },
      checks: [
        {
          id: 'hiring-to-promotion',
          title: { en: 'Who is promoted after being hired?', fr: 'Qui est promu après avoir été embauché?' },
          why: { en: 'A fair hiring result can still leave a group behind after the first appointment.', fr: 'Une embauche équitable peut tout de même laisser un groupe en arrière après la première nomination.' },
          question: { en: 'For the same group, how do promotion rates compare with hiring rates in this department?', fr: 'Pour le même groupe, comment les taux de promotion se comparent-ils aux taux d\'embauche dans ce ministère?' },
          sources: ['Staffing data (Public Service Commission)'],
          breakdowns: ['classification', 'term or indeterminate status'],
          gap: { en: 'Promotion tables may be totals only. Check whether the group is shown.', fr: 'Les tableaux de promotion peuvent ne présenter que des totaux. Vérifiez si le groupe apparaît.' }
        },
        {
          id: 'hiring-to-acting',
          title: { en: 'Who gets acting assignments?', fr: 'Qui obtient des affectations intérimaires?' },
          why: { en: 'Acting roles often lead to later promotions, and they are not always counted as hiring.', fr: 'Les affectations intérimaires mènent souvent à des promotions et ne sont pas toujours comptées comme embauches.' },
          question: { en: 'How often does this group receive acting assignments compared with its share of employees?', fr: 'À quelle fréquence ce groupe obtient-il des affectations intérimaires par rapport à sa part des employés?' },
          sources: ['Acting appointments data (Public Service Commission)'],
          breakdowns: ['language', 'region'],
          gap: { en: 'The published acting study covers the whole public service, not individual departments. Say so when comparing.', fr: 'L\'étude publiée sur les nominations intérimaires porte sur l\'ensemble de la fonction publique, et non sur les ministères. Précisez-le lorsque vous comparez.' }
        },
        {
          id: 'hiring-to-wait',
          title: { en: 'How long do people wait in a pool?', fr: 'Combien de temps les gens attendent-ils dans un bassin?' },
          why: { en: 'A process can look fair at the end but take much longer for some groups.', fr: 'Un processus peut sembler équitable à la fin, mais durer beaucoup plus longtemps pour certains groupes.' },
          question: { en: 'Is the time from application to appointment different for this group?', fr: 'Le délai entre la demande et la nomination est-il différent pour ce groupe?' },
          sources: ['Staffing data (Public Service Commission)'],
          breakdowns: ['region', 'classification'],
          gap: { en: 'Time-to-appointment figures may not be published by group. Say so when they are missing.', fr: 'Les délais jusqu\'à la nomination ne sont peut-être pas publiés par groupe. Indiquez-le lorsqu\'ils manquent.' }
        },
        {
          id: 'hiring-fairness-survey',
          title: { en: 'Do employees think hiring is fair?', fr: 'Les employés croient-ils que l\'embauche est équitable?' },
          why: { en: 'Appointment numbers do not show how employees experience the process.', fr: 'Les chiffres de nomination ne montrent pas comment les employés vivent le processus.' },
          question: { en: 'How do survey answers on fairness differ for this group, and does that match the appointment data?', fr: 'Comment les réponses au sondage sur l\'équité diffèrent-elles pour ce groupe, et cela correspond-il aux données de nomination?' },
          sources: ['Staffing and Non-Partisanship Survey (2025)'],
          breakdowns: ['group', 'department'],
          gap: { en: 'Survey results are based on respondents\' experiences, not every employee. Check the response count before comparing.', fr: 'Les résultats du sondage reflètent l\'expérience des répondants, pas de chaque employé. Vérifiez le nombre de réponses avant de comparer.' }
        }
      ]
    },
    {
      topic: 'promotion',
      label: { en: 'Promotion', fr: 'Promotion' },
      checks: [
        {
          id: 'promotion-to-hiring',
          title: { en: 'Is this group being hired into the department at all?', fr: 'Ce groupe est-il embauché dans le ministère?' },
          why: { en: 'Low promotion rates can reflect a small starting group, not a barrier after hiring.', fr: 'De faibles taux de promotion peuvent refléter un petit groupe de départ, et non un obstacle après l\'embauche.' },
          question: { en: 'What is this group\'s share of hires, compared with its share of employees?', fr: 'Quelle est la part de ce groupe parmi les embauches, comparée à sa part des employés?' },
          sources: ['Appointments by employment equity group (Public Service Commission)'],
          breakdowns: ['classification'],
          gap: { en: 'Compare shares within the same year and definition only. The published table gives shares, not counts.', fr: 'Comparez les parts seulement pour la même année et la même définition. Le tableau publié donne des parts, non des effectifs.' }
        },
        {
          id: 'promotion-to-experience',
          title: { en: 'Do employees who were promoted report different experiences?', fr: 'Les employés promus signalent-ils des expériences différentes?' },
          why: { en: 'Promotion numbers alone do not show whether the process felt fair.', fr: 'Les chiffres de promotion seuls ne montrent pas si le processus a semblé équitable.' },
          question: { en: 'How do this group\'s answers on career progression compare with the wider public service?', fr: 'Comment les réponses de ce groupe sur l\'avancement se comparent-elles à celles de l\'ensemble de la fonction publique?' },
          sources: ['Public Service Employee Survey (PSES)'],
          breakdowns: ['group', 'department'],
          gap: { en: 'PSES results may be suppressed for small groups. Show "suppressed" rather than zero.', fr: 'Les résultats du SAFP peuvent être supprimés pour les petits groupes. Affichez « supprimé » plutôt que zéro.' }
        }
      ]
    },
    {
      topic: 'retention',
      label: { en: 'Staying and leaving', fr: 'Rester et partir' },
      checks: [
        {
          id: 'retention-after-start',
          title: { en: 'Who leaves the public service, and at what share?', fr: 'Qui quitte la fonction publique, et dans quelle proportion?' },
          why: { en: 'Hiring numbers show who joins, not who leaves.', fr: 'Les chiffres d\'embauche montrent qui arrive, non qui part.' },
          question: { en: 'Is this group\'s share of separations higher or lower than its share of employees?', fr: 'La part de ce groupe parmi les départs est-elle plus élevée ou plus basse que sa part des employés?' },
          sources: ['Separation trends for employment equity groups (Public Service Commission)'],
          breakdowns: ['term or indeterminate status', 'region'],
          gap: { en: 'Separation studies cover specific periods and may not include every group. Check the study period before comparing.', fr: 'Les études sur les départs portent sur des périodes précises et peuvent ne pas inclure chaque groupe. Vérifiez la période de l\'étude avant de comparer.' }
        }
      ]
    }
  ];

  function pick(obj, lang) { return obj && obj[lang] ? obj[lang] : (obj && obj.en) || ''; }

  // Returns the checks for a topic, in the given language, without any new findings.
  function suggest(topic, lang) {
    var rule = RULES.filter(function (r) { return r.topic === topic; })[0];
    if (!rule) return [];
    lang = lang === 'fr' ? 'fr' : 'en';
    return rule.checks.map(function (c) {
      return {
        id: c.id,
        title: pick(c.title, lang),
        why: pick(c.why, lang),
        question: pick(c.question, lang),
        sources: c.sources.slice(),
        breakdowns: c.breakdowns.slice(),
        gap: pick(c.gap, lang)
      };
    });
  }

  // Official dataset pages for each source name used above.
  var SOURCE_LINKS = {
    'Staffing data (Public Service Commission)': 'https://open.canada.ca/data/en/dataset/2fe6b7f1-fbfe-4aaf-808f-b977d40d44db',
    'Acting appointments data (Public Service Commission)': 'https://open.canada.ca/data/en/dataset/ef04a7a8-b871-4d2d-99fd-454c16e0047c',
    'Staffing and Non-Partisanship Survey (2025)': 'https://open.canada.ca/data/en/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22',
    'Public Service Employee Survey (PSES)': 'https://open.canada.ca/data/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
    'Appointments by employment equity group (Public Service Commission)': 'https://open.canada.ca/data/en/dataset/6857a6e6-4e50-4b0e-ba8c-3ad890fa2f2a',
    'Separation trends for employment equity groups (Public Service Commission)': 'https://open.canada.ca/data/en/dataset/4aa9018b-ffe2-49ad-812d-847ee883eee7'
  };

  // Display names in French for each source and breakdown. The English key is the lookup key.
  var SOURCE_NAMES = {
    'Staffing data (Public Service Commission)': { en: 'Staffing data (Public Service Commission)', fr: 'Données sur la dotation (Commission de la fonction publique)' },
    'Acting appointments data (Public Service Commission)': { en: 'Acting appointments data (Public Service Commission)', fr: 'Données sur les nominations intérimaires (Commission de la fonction publique)' },
    'Staffing and Non-Partisanship Survey (2025)': { en: 'Staffing and Non-Partisanship Survey (2025)', fr: 'Sondage sur la dotation et l’impartialité politique (SDIP, 2025)' },
    'Public Service Employee Survey (PSES)': { en: 'Public Service Employee Survey (PSES)', fr: 'Sondage auprès des fonctionnaires fédéraux (SAFF)' },
    'Appointments by employment equity group (Public Service Commission)': { en: 'Appointments by employment equity group (Public Service Commission)', fr: 'Nominations par groupe d’équité en matière d’emploi (Commission de la fonction publique)' },
    'Separation trends for employment equity groups (Public Service Commission)': { en: 'Separation trends for employment equity groups (Public Service Commission)', fr: 'Tendances des départs pour les groupes d’équité en matière d’emploi (Commission de la fonction publique)' }
  };
  var BREAKDOWN_NAMES = {
    'classification': { en: 'classification', fr: 'classification' },
    'term or indeterminate status': { en: 'term or indeterminate status', fr: 'statut déterminé ou indéterminé' },
    'language': { en: 'language', fr: 'langue' },
    'region': { en: 'region', fr: 'région' },
    'group': { en: 'group', fr: 'groupe' },
    'department': { en: 'department', fr: 'ministère' }
  };

  var api = { RULES: RULES, suggest: suggest, SOURCE_LINKS: SOURCE_LINKS, SOURCE_NAMES: SOURCE_NAMES, BREAKDOWN_NAMES: BREAKDOWN_NAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.GCNextChecks = api;
}(typeof window !== 'undefined' ? window : globalThis));
