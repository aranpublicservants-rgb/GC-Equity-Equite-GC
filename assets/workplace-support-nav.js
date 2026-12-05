/* Related-page links for the workplace rights and support pages of GC Equity.
   Navigation and contextual source links only: no storage or network requests. */
(function () {
  'use strict';
  var script = document.currentScript;
  if (!script) return;
  var root = new URL('../', script.src);
  var pages = [
    {path: 'duty-to-accommodate/', en: 'Accessibility and accommodation', fr: 'Accessibilité et mesures d’adaptation', query: true},
    {path: 'recourse/', en: 'Recourse, complaints and deadlines', fr: 'Recours, plaintes et délais', query: true},
    {path: 'racism-hazard-prevention/', en: 'Racism and discrimination as workplace hazards', fr: 'Le racisme et la discrimination comme risques au travail', frFile: 'index-fr.html'},
    {path: 'career-development/', en: 'Career development', fr: 'Perfectionnement professionnel', frFile: 'index-fr.html?lang=fr'},
    {path: 'youth-and-students/', en: 'Youth and students', fr: 'Jeunes et étudiants', query: true},
    {path: 'systemic-change/', en: 'Systemic change tools', fr: 'Outils de changement systémique', query: true}
  ];
  var label = {en: 'Workplace rights and support', fr: 'Droits et soutien au travail'};
  // Point readers to the original GC Equity views, not copies or new estimates.
  var evidence = {
    'career-development/': {
      target: '#mobility',
      intro: ['Compare what applicants reported with what the staffing records show. The two sources cover different populations and cannot establish why an individual decision was made.', 'Comparez ce que les personnes candidates ont déclaré aux données administratives sur la dotation. Les deux sources couvrent des populations différentes et n’expliquent pas une décision individuelle.'],
      links: [
        ['explorer.html#snps', '2025 staffing survey: bias, assessment and accommodation', 'Sondage de 2025 sur la dotation : préjugés, évaluation et mesures d’adaptation', 'Compare reported experiences by employee group.', 'Comparez les expériences déclarées selon le groupe.'],
        ['staffing.html#applicants', 'Applicants and appointments by employment equity group', 'Candidatures et nominations selon le groupe visé par l’équité en matière d’emploi', 'Compare shares at application and appointment. The records do not follow the same people from one stage to the next.', 'Comparez les proportions aux étapes de la candidature et de la nomination. Les données ne suivent pas les mêmes personnes d’une étape à l’autre.'],
        ['explorer.html#flows', 'Hiring, promotions and departures', 'Embauches, promotions et départs', 'Compare changes over time. Promotion share is not the same as an individual promotion rate.', 'Comparez les changements au fil du temps. La part des promotions n’est pas un taux de promotion individuel.'],
        ['reports.html#psc-five-year-update-2024', 'Public Service Commission study on promotion rates', 'Étude de la Commission de la fonction publique sur les taux de promotion', 'Read the study for direct estimates and its definition of who was eligible for analysis.', 'Consultez l’étude pour connaître les estimations directes et les critères d’inclusion dans l’analyse.']
      ]
    },
    'duty-to-accommodate/': {
      target: '#group-evidence',
      intro: ['Compare accommodation experience in the workplace with accommodation during a staffing process. Use each source’s own respondents and reporting rules.', 'Comparez les expériences liées aux mesures d’adaptation en milieu de travail et dans les processus de dotation. Respectez la population répondante et les règles de publication de chaque source.'],
      links: [
        ['accessibility-inclusion/disability-data.html#intersections', 'Employee survey results for people with disabilities, including intersections', 'Résultats du sondage auprès des personnes en situation de handicap, y compris les données intersectionnelles', 'Check the experiences of disability and intersecting groups where results were published.', 'Examinez les expériences liées au handicap et aux identités croisées lorsque les résultats sont publiés.'],
        ['explorer.html#snps', '2025 staffing survey: accommodation in staffing', 'Sondage de 2025 sur la dotation : mesures d’adaptation pendant la dotation', 'Use the staffing survey to examine reported accommodation during assessment, separately from workplace accommodation.', 'Examinez les mesures d’adaptation déclarées pendant l’évaluation, séparément de celles en milieu de travail.']
      ]
    },
    'racism-hazard-prevention/': {
      target: '#evidence',
      intro: ['Use more than one source. Survey percentages and administrative counts of reported occurrences measure different things. Neither is a count of every incident.', 'Utilisez plusieurs sources. Les pourcentages du sondage et les dénombrements administratifs des incidents signalés mesurent des choses différentes. Aucun ne dénombre tous les incidents.'],
      links: [
        ['explorer.html#demo', 'Employee survey results by demographic group', 'Résultats du sondage auprès des fonctionnaires fédéraux selon le groupe démographique', 'Compare published harassment and discrimination results across groups.', 'Comparez les résultats publiés sur le harcèlement et la discrimination entre les groupes.'],
        ['explorer.html#intersect', '2024 employee survey intersectional results', 'Résultats intersectionnels du sondage de 2024 auprès des fonctionnaires fédéraux', 'Look at published results when identities overlap. Do not infer missing or suppressed values.', 'Examinez les résultats publiés pour les identités croisées. Ne déduisez pas les valeurs manquantes ou supprimées.'],
        ['explorer.html#snps', '2025 staffing survey: reported bias and barriers', 'Sondage de 2025 sur la dotation : préjugés et obstacles déclarés', 'Examine reported barriers in staffing separately from workplace harassment and violence.', 'Examinez les obstacles déclarés en dotation séparément du harcèlement et de la violence en milieu de travail.']
      ]
    },
    'recourse/': {
      target: '#decisions',
      intro: ['These surveys can flag patterns for further review. They are not filing advice, do not determine an individual case, and do not measure how often a remedy is granted.', 'Ces sondages peuvent signaler des tendances à examiner. Ils ne donnent pas de conseils sur le dépôt d’un recours, ne tranchent pas un cas individuel et ne mesurent pas la fréquence à laquelle une réparation est accordée.'],
      links: [
        ['explorer.html#pses', 'Employee survey: harassment, discrimination and reporting', 'Sondage auprès des fonctionnaires fédéraux : harcèlement, discrimination et signalement', 'Check the question and who was asked before comparing answers, especially questions asked only after a reported experience.', 'Vérifiez la question et la population interrogée avant de comparer les réponses, surtout pour les questions posées seulement après une expérience déclarée.'],
        ['explorer.html#snps', '2025 staffing survey: perceived bias and barriers', 'Sondage de 2025 sur la dotation : préjugés et obstacles perçus', 'Use the survey to identify staffing issues to investigate. Responses are not findings on complaints.', 'Utilisez le sondage pour repérer des enjeux de dotation à examiner. Les réponses ne sont pas des conclusions sur des plaintes.']
      ]
    }
  };
  var nav, sourcePanel;

  function lang() {
    return (document.documentElement.lang || 'en').slice(0, 2) === 'fr' ? 'fr' : 'en';
  }
  function href(page, l) {
    var u = new URL(page.path, root);
    if (l === 'fr' && page.frFile) return new URL(page.frFile, u).href;
    if (page.query) u.searchParams.set('lang', l);
    return u.href;
  }
  function current(page) {
    return location.pathname.indexOf(new URL(page.path, root).pathname) === 0;
  }
  function render() {
    var l = lang();
    if (!nav) {
      nav = document.createElement('nav');
      nav.id = 'gce-workplace-support';
      nav.className = 'gce-workplace-support';
    }
    nav.setAttribute('aria-label', label[l]);
    nav.setAttribute('lang', l);
    nav.textContent = '';
    var title = document.createElement('p');
    title.className = 'gce-workplace-support-title';
    title.textContent = label[l];
    nav.appendChild(title);
    var list = document.createElement('ul');
    pages.forEach(function (page) {
      var item = document.createElement('li');
      var a = document.createElement('a');
      a.href = href(page, l);
      a.textContent = page[l];
      if (current(page)) a.setAttribute('aria-current', 'page');
      item.appendChild(a);
      list.appendChild(item);
    });
    nav.appendChild(list);
    place();
    renderEvidence(l);
  }
  function renderEvidence(l) {
    var route = location.pathname.slice(root.pathname.length);
    route = route.replace(/index(?:-fr)?\.html$/, '');
    var entry = Object.prototype.hasOwnProperty.call(evidence, route) && evidence[route];
    var target = entry && document.querySelector(entry.target);
    if (!target) return;
    if (!sourcePanel) {
      sourcePanel = document.createElement('section');
      sourcePanel.id = 'gce-contextual-evidence';
      sourcePanel.className = 'gce-contextual-evidence';
      sourcePanel.setAttribute('aria-labelledby', 'gce-contextual-evidence-title');
    }
    if (!sourcePanel.isConnected) target.appendChild(sourcePanel);
    if (sourcePanel.lang === l) return;
    sourcePanel.lang = l;
    sourcePanel.textContent = '';
    var ix = l === 'fr' ? 1 : 0;
    var heading = document.createElement('h3');
    heading.id = 'gce-contextual-evidence-title';
    heading.textContent = ['Data to check for barriers', 'Données pour repérer les obstacles'][ix];
    sourcePanel.appendChild(heading);
    var description = document.createElement('p');
    description.textContent = entry.intro[ix];
    sourcePanel.appendChild(description);
    var list = document.createElement('ul');
    entry.links.forEach(function (item) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      var url = new URL(item[0], root);
      url.searchParams.set('lang', l);
      a.href = url.href;
      a.textContent = item[1 + ix];
      li.appendChild(a);
      li.appendChild(document.createTextNode('. ' + item[3 + ix]));
      list.appendChild(li);
    });
    sourcePanel.appendChild(list);
  }
  function place() {
    if (nav.isConnected) return;
    var footers = Array.prototype.filter.call(document.querySelectorAll('footer'), function (f) {
      return !f.closest('main') && !f.closest('#gce-global-shell');
    });
    var target = footers[footers.length - 1];
    if (target && target.parentNode) target.parentNode.insertBefore(nav, target);
    else document.body.appendChild(nav);
  }
  function style() {
    if (document.getElementById('gce-workplace-support-style')) return;
    var s = document.createElement('style');
    s.id = 'gce-workplace-support-style';
    s.textContent = '.gce-workplace-support{box-sizing:border-box;max-width:1120px;margin:2rem auto 1rem;padding:1rem 1.25rem;border-top:3px solid #2D6099;font:1rem/1.5 system-ui,-apple-system,"Segoe UI",Arial,sans-serif}' +
      '.gce-workplace-support-title{font-weight:700;margin:0 0 .5rem}' +
      '.gce-workplace-support ul{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:.5rem .75rem}' +
      '.gce-workplace-support li{margin:0}' +
      '.gce-workplace-support a{display:inline-flex;align-items:center;min-height:44px;padding:.35rem .75rem;border:1px solid currentColor;border-radius:.4rem;text-decoration:underline;overflow-wrap:anywhere}' +
      '.gce-workplace-support a[aria-current="page"]{font-weight:700;text-decoration:none;border-width:2px}' +
      '.gce-workplace-support a:focus-visible{outline:3px solid currentColor;outline-offset:3px}' +
      '.gce-contextual-evidence{margin-block:1.25rem;padding:1rem;border:1px solid currentColor;border-radius:.4rem}' +
      '.gce-contextual-evidence h3{margin-block-start:0}' +
      '.gce-contextual-evidence li{margin:.4rem 0;overflow-wrap:anywhere}' +
      '@media print{.gce-workplace-support{display:none}}';
    document.head.appendChild(s);
  }
  function start() {
    style();
    render();
    new MutationObserver(render).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
    var pending = false;
    new MutationObserver(function () {
      if (pending || (nav.isConnected && (!sourcePanel || sourcePanel.isConnected))) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; place(); renderEvidence(lang()); });
    }).observe(document.body, {childList: true, subtree: true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true});
  else start();
})();

/* Topic sites use their own local view of the same published survey cells. */
(()=>{
 const script=document.currentScript;
 if(!script?.src)return;
 const root=new URL('../',script.src),page=location.pathname.slice(root.pathname.length).replace(/index\.html$/,'');
 if(!['duty-to-accommodate/','recourse/'].includes(page))return;
 const local=document.createElement('script');local.src=new URL('workplace-compare.js?v=2',script.src).href;document.head.append(local);
})();
