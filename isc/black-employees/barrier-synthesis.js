/* Complementary evidence-reading rules for the existing ISC Black Barrier Finder.
 * No data loading, tracking, free-text entry, source joins, or replacement picker. */
(function () {
  "use strict";
  const copy={
    en:{
      title:"What these sources can tell you together",
      labels:["Survey patterns","Administrative data","Public records","What to check next"],
      publicRecord:["ISC’s public 2024 self-assessment describes recruitment goals and work on inclusion. It records what the department reported, not how many people experienced a barrier or whether it was resolved.","Read ISC’s published commitments and self-assessment","https://www.canada.ca/en/privy-council/corporate/about-call-to-action/self-assessment-forward-direction/5/indigenous-services-canada.html"],
      adminStaffing:["The counts in Hiring and promotions record separate activities. They do not follow the same people from application to hire and cannot give a hiring rate. The workforce snapshot counts employees, not staffing events.","Read the staffing activity definitions","#appointments"],
      adminWorkplace:["The evidence shown here does not give a verified ISC Black subgroup count of complaints or outcomes for these questions. Do not use staffing counts, all-staff complaint totals, or a missing value to confirm or dismiss a survey result."],
      surveyExperience:[
        ["Harassment", "In 2024, 15% of Black ISC respondents answered yes to the harassment question (Q58; 155 responses, rounded). The 2022–23 survey also asked about harassment. These are survey answers, not formal complaint counts.", "Compare 2024 harassment answers", "?mwctopic=harassment&mwcyear=2024#matched-workplace-comparisons", "See the 2022–23 questions and results", "#pses-2022-23-isc"],
        ["Discrimination", "Black and non-Black ISC respondents answered the same question in 2024. Their answers do not represent everyone who works at ISC or explain why the results differ.", "Compare 2024 discrimination answers", "?mwctopic=discrimination&mwcyear=2024#matched-workplace-comparisons"],
        ["Raising concerns about racism", "In 2024, 48% of Black ISC respondents agreed that they would feel safe speaking about workplace racism in their unit without fear of reprisal or harm to their career (Q24; 155 responses, rounded). The question does not measure actual reports or reprisals.", "Compare answers to Q24", "?mwctopic=raise-concerns&mwcyear=2024#matched-workplace-comparisons"],
        ["Confidence using formal recourse", "The 2024 survey asked whether respondents felt they could start a formal process without fear of reprisal. This question did not ask whether they filed a complaint or experienced reprisal.", "Compare 2024 answers on formal recourse", "?mwctopic=formal-recourse-without-fear&mwcyear=2024#matched-workplace-comparisons"]
      ],
      surveyStaffing:[
        ["Reported staffing barriers", "Check the selected question, cycle and weighted base. When shown, the federal result includes ISC. These responses do not measure hires or an individual’s chance of being hired.", "Read the question and weighted bases", "#staffing-survey"]
      ],
      connectionExperience:"Read the survey questions together to decide what to examine next. They cover distinct experiences and are not independent confirmation of an individual case. The self-assessment describes commitments. It does not measure how common complaints are or establish whether barriers were reduced.",
      connectionStaffing:"Both survey and administrative sources can help you ask where to look within staffing. They measure different things and do not show that a reported barrier explains any appointment, promotion or workforce count.",
      nextExperience:["If you are reviewing a workplace issue, note the situation and date in a private place and ask what reporting or support options fit. If you are reviewing an organizational pattern, check the exact question, time period and response base before requesting more detail.","Explore recourse options","../../recourse/?lang=en#finder"],
      nextStaffing:["If you are reviewing a particular staffing process, identify the stage and decision you want explained, and ask what criteria, feedback or recourse options apply. Do not use the survey result or staffing counts to decide an individual outcome.","Explore recourse options","../../recourse/?lang=en#finder"]
    },
    fr:{
      title:"Ce que ces sources permettent de comprendre ensemble",
      labels:["Résultats des sondages","Données administratives","Documents publics","Quoi vérifier ensuite"],
      publicRecord:["Dans son autoévaluation publique de 2024, SAC décrit ses objectifs de recrutement et ses travaux sur l’inclusion. Le document indique ce que le ministère a déclaré, et non le nombre de personnes ayant rencontré un obstacle ni si l’obstacle a été éliminé.","Consulter les engagements et l’autoévaluation de SAC","https://www.canada.ca/fr/conseil-prive/organisation/a-propos-appel-action/autoevaluation-orientations-suivre/5/services-autochtones-canada.html"],
      adminStaffing:["Les nombres dans Embauche et promotions décrivent des activités distinctes. Ils ne suivent pas les mêmes personnes de la candidature à l’embauche et ne donnent pas un taux d’embauche. Les données sur l’effectif comptent les employés, pas les activités de dotation.","Voir les définitions des activités de dotation","#appointments"],
      adminWorkplace:["Les données présentées ici ne fournissent pas de nombre vérifié de plaintes ni de résultats pour le personnel noir de SAC à ces questions. Les nombres liés à la dotation, les totaux de plaintes de tout le personnel et les valeurs manquantes ne permettent ni de confirmer ni d’écarter un résultat du sondage."],
      surveyExperience:[
        ["Harcèlement", "En 2024, 15 % des répondants noirs de SAC ont répondu oui à la question sur le harcèlement (Q58; 155 réponses, nombre arrondi). Le sondage de 2022-2023 posait aussi une question sur le harcèlement. Il s’agit de réponses à un sondage, pas d’un décompte de plaintes officielles.", "Comparer les réponses de 2024 sur le harcèlement", "?mwctopic=harassment&mwcyear=2024#matched-workplace-comparisons", "Voir les questions et les résultats de 2022-2023", "#pses-2022-23-isc"],
        ["Discrimination", "Les répondants noirs et non noirs de SAC ont répondu à la même question en 2024. Leurs réponses ne représentent pas tout le personnel de SAC et n’expliquent pas l’écart entre les résultats.", "Comparer les réponses de 2024 sur la discrimination", "?mwctopic=discrimination&mwcyear=2024#matched-workplace-comparisons"],
        ["Soulever des préoccupations liées au racisme", "En 2024, 48 % des répondants noirs de SAC étaient d’accord avec l’idée qu’ils se sentiraient à l’aise de parler de racisme dans leur unité de travail sans craindre de représailles ou de conséquences pour leur carrière (Q24; 155 réponses, nombre arrondi). La question ne mesure ni les signalements faits ni les représailles subies.", "Comparer les réponses à la Q24", "?mwctopic=raise-concerns&mwcyear=2024#matched-workplace-comparisons"],
        ["Confiance dans l’utilisation d’un recours officiel", "Le sondage de 2024 demandait aux répondants s’ils estimaient pouvoir engager une démarche officielle sans crainte de représailles. Cette question ne demandait pas s’ils avaient déposé une plainte ou subi des représailles.", "Comparer les réponses de 2024 sur les recours officiels", "?mwctopic=formal-recourse-without-fear&mwcyear=2024#matched-workplace-comparisons"]
      ],
      surveyStaffing:[
        ["Obstacles en dotation déclarés", "Vérifiez la question, le cycle et la base pondérée. Lorsqu’un résultat fédéral est affiché, il inclut SAC. Les réponses ne mesurent ni les embauches ni les chances individuelles d’être embauché.", "Voir la question et les bases pondérées", "#staffing-survey"]
      ],
      connectionExperience:"Lisez les questions du sondage ensemble pour choisir quoi examiner ensuite. Elles portent sur des expériences distinctes et ne confirment pas à elles seules un cas individuel. L’autoévaluation décrit des engagements. Elle ne mesure pas la fréquence des plaintes et ne démontre pas que les obstacles ont été réduits.",
      connectionStaffing:"Le sondage et les données administratives peuvent aider à choisir quoi examiner en dotation. Ils portent sur des mesures distinctes. Ils ne montrent pas qu’un obstacle déclaré explique une nomination, une promotion ou un résultat lié à l’effectif.",
      nextExperience:["Pour examiner une situation de travail, notez le contexte et la date dans un endroit privé, puis renseignez-vous sur les options de signalement ou de soutien qui vous conviennent. Pour examiner une tendance à SAC, vérifiez la question, la période et la base avant de demander des précisions.","Explorer les options de recours","../../recourse/?lang=fr#finder"],
      nextStaffing:["Pour examiner un processus de dotation précis, identifiez l’étape et la décision que vous souhaitez faire expliquer, puis demandez quels critères, commentaires ou recours s’appliquent. N’utilisez ni le sondage ni les nombres de dotation pour trancher un cas individuel.","Explorer les options de recours","../../recourse/?lang=fr#finder"]
    }
  };
  function plan(topic,language) {
    const c=copy[language==="fr"?"fr":"en"];
    if (topic==="experience") return {title:c.title,labels:c.labels,connection:c.connectionExperience,
      survey:c.surveyExperience,admin:c.adminWorkplace,record:c.publicRecord,next:c.nextExperience};
    if (topic==="staffing") return {title:c.title,labels:c.labels,connection:c.connectionStaffing,
      survey:c.surveyStaffing,admin:c.adminStaffing,record:c.publicRecord,next:c.nextStaffing};
    return null;
  }
  function init(d) {
    const area=d.querySelector("#isc-black-barrier-finder [data-isc-black-synthesis]");
    const topic=d.getElementById("isc-bf-topic");
    if (!area||!topic||area.dataset.initialized==="1") return null;
    area.dataset.initialized="1";
    const make=(tag,value)=>{const node=d.createElement(tag);node.textContent=value;return node;};
    function link(text,href){const a=make("a",text);a.href=href;return a;}
    function detail(list, tuple){
      list.append(make("p",tuple[0]));
      if(tuple[1]&&tuple[2]){
        const p=make("p","");
        p.append(link(tuple[1],tuple[2]));
        if(tuple[3]&&tuple[4]) p.append(d.createTextNode(" · "),link(tuple[3],tuple[4]));
        list.append(p);
      }
    }
    function render(){
      const p=plan(topic.value,d.documentElement.lang.toLowerCase().startsWith("fr")?"fr":"en");
      if(!p){area.replaceChildren();area.hidden=true;return;}
      const title=make("h3",p.title);title.id="isc-black-synthesis-title";
      const grid=make("div","");grid.className="iss-grid";
      const card=(label)=>{const a=make("section","");a.className="iss-card";a.append(make("h4",label));grid.append(a);return a;};
      const survey=card(p.labels[0]);
      for(const [label,...details] of p.survey){
        survey.append(make("h5",label));detail(survey,details);
      }
      detail(card(p.labels[1]),p.admin);detail(card(p.labels[2]),p.record);
      const next=make("section","");
      next.append(make("h4",p.labels[3]));detail(next,p.next);
      area.setAttribute("aria-labelledby",title.id);
      area.replaceChildren(title,make("p",p.connection),grid,next);
      area.hidden=false;
    }
    topic.addEventListener("change",render);
    if(typeof MutationObserver==="function") new MutationObserver(render).observe(d.documentElement,{attributes:true,attributeFilter:["lang"]});
    render();
    return {render};
  }
  if(typeof module==="object" && module.exports) module.exports={plan,init};
  if(typeof document!=="undefined") init(document);
})();

