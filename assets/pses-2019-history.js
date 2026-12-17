/* GC-0040: 2019 PSES published equity-group percentages, one cycle only. */
(() => {
  "use strict";
  const area = document.getElementById("pses-2019-equity");
  const src = document.currentScript?.src;
  if (!area || !src) return;
  const q = selector => area.querySelector(selector);
  const dataUrl = new URL("../data/pses-history/pses-2019-equity-results.json", src);
  const strings = {
    en: {
      heading: "2019 employee survey results by equity group",
      intro: "Choose a group and topic to see what federal public service respondents reported in the 2019 Public Service Employee Survey.",
      method: "The percentages are weighted survey results, not employee counts or numbers of complaints. Each question shows which responses are counted. Groups may overlap. Do not add their results together or treat this single survey as a trend.",
      note: "The source uses its 2019 self-identification categories. Read the original workbook for the group definitions. The workbook does not give a respondent count for each result. A result withheld by the publisher is not zero.",
      group: "Survey group", topic: "Topic", question: "Published question and responses counted",
      result: "Published result", suppressed: "Not published",
      chosen: "Among respondents who reported the experience, more than one option could be selected.",
      export: "Download selected results (CSV)", source: "Download the original Treasury Board workbook (XLSX)",
      dictionary: "Download the original survey method and response codes (XLSX)",
      questionnaire: "Read the 2019 survey questionnaire",
      href: "https://www.canada.ca/en/treasury-board-secretariat/services/innovation/public-service-employee-survey/2019-public-service-employee-survey-pses.html",
      waiting: "Loading published survey results…", fail: "The table could not load. The original workbook is still available below."
    },
    fr: {
      heading: "Résultats du sondage de 2019 par groupe visé par l’équité",
      intro: "Choisissez un groupe et un sujet pour consulter les réponses des fonctionnaires fédéraux au Sondage auprès des fonctionnaires fédéraux de 2019.",
      method: "Les pourcentages sont des résultats pondérés du sondage, et non des nombres de personnes ou de plaintes. Chaque question indique les réponses comptabilisées. Certains groupes se chevauchent. N’additionnez pas leurs résultats et ne déduisez pas une tendance à partir de ce seul sondage.",
      note: "La source utilise les catégories d’auto-identification de 2019. Consultez le classeur d’origine pour connaître les définitions des groupes. Le classeur ne donne pas le nombre de répondants pour chaque résultat. Un résultat non publié n’est pas un zéro.",
      group: "Groupe de répondants", topic: "Sujet", question: "Question publiée et réponses comptabilisées",
      result: "Résultat publié", suppressed: "Non publié",
      chosen: "Les répondants qui ont déclaré cette expérience pouvaient choisir plus d’une option.",
      export: "Télécharger les résultats sélectionnés (CSV)", source: "Télécharger le classeur original du Conseil du Trésor (XLSX)",
      dictionary: "Télécharger la méthode et les codes de réponse d’origine (XLSX)",
      questionnaire: "Lire le questionnaire du sondage de 2019",
      href: "https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/sondage-fonctionnaires-federaux/sondage-fonctionnaires-federaux-2019-sff.html",
      waiting: "Chargement des résultats publiés du sondage…", fail: "Le tableau n’a pas pu être chargé. Le classeur d’origine reste accessible ci-dessous."
    }
  };
  const selectGroup = q("[data-p19-group]");
  const selectTopic = q("[data-p19-topic]");
  const controls = q("[data-p19-controls]");
  const download = q("[data-p19-download]");
  const table = q("table");
  const status = q("[data-p19-status]");
  const srcLink = q("[data-p19-source]");
  const dictLink = q("[data-p19-dictionary]");
  const questionLink = q("[data-p19-questionnaire]");
  const locale = () => document.documentElement.lang.toLowerCase().startsWith("fr") ? "fr" : "en";
  let state = null, failed = false, loading = false, group = 0, topic = 6, result = null, downloadOutcome = null;
  const dlStatus = document.createElement("span");
  dlStatus.setAttribute("role", "status"); dlStatus.className = "gce-download-status"; download.after(dlStatus);
  const showDownloadStatus = () => { if (downloadOutcome === null) return; const lang = locale(); dlStatus.textContent = window.GCEDownloads ? window.GCEDownloads.statusText(downloadOutcome ? "downloadStarted" : "downloadFailed", lang) : (lang === "fr" ? (downloadOutcome ? "Téléchargement commencé." : "Le téléchargement n’a pas pu commencer.") : (downloadOutcome ? "Download started." : "The download could not start.")); };
  const node = (name, value) => Object.assign(document.createElement(name), {textContent: value ?? ""});
  function options(select, items, value) {
    select.replaceChildren(...items.map((name, i) => Object.assign(node("option", name), {value: String(i)})));
    select.value = String(value);
  }
  function render() {
    const lang = locale(), index = lang === "fr" ? 1 : 0, str = strings[lang];
    for (const label of q("div[data-p19-copy]").querySelectorAll("[data-p19-text]"))
      label.textContent = str[label.dataset.p19Text];
    srcLink.textContent = str.source;
    dictLink.textContent = str.dictionary;
    questionLink.textContent = str.questionnaire;
    questionLink.href = str.href;
    status.textContent = state ? "" : failed ? str.fail : loading ? str.waiting : "";
    if (!state) return;
    controls.hidden = table.hidden = download.hidden = false;
    const g = state.groups[group];
    options(selectGroup, state.groups.map(item => item.label[index]), group);
    options(selectTopic, state.topics.map(item => item[index]), topic);
    table.caption.textContent = g.label[index] + " · " + state.topics[topic][index] + " · 2019";
    const [col1,col2] = table.querySelectorAll("thead th");
    col1.textContent = str.question;
    col2.textContent = str.result;
    download.textContent = str.export;
    download.setAttribute("aria-label", str.export + ": " + table.caption.textContent);
    showDownloadStatus();
    result = g.results.filter(([key]) => state.questions[key][4] === topic);
    const number = new Intl.NumberFormat(lang === "fr" ? "fr-CA" : "en-CA", {style:"percent", maximumFractionDigits:0});
    table.tBodies[0].replaceChildren(...result.map(([key, val]) => {
      const question = state.questions[key], tr = node("tr");
      tr.dataset.question = key;
      const title = node("th");
      title.scope = "row";
      title.append(node("span", question[index]), node("small", question[2 + index]));
      if (/^Q(?:60|68)[a-z]$/.test(key)) title.append(node("small", str.chosen));
      tr.append(title, node("td", val === null ? str.suppressed : number.format(val / 100)));
      return tr;
    }));
  }
  const csvLine = fields => fields.map(value => '"' + String(value ?? "").replace(/"/g,'""') + '"').join(",");
  download.addEventListener("click", () => {
    if (!result) return;
    const g = state.groups[group], [enTopic, frTopic] = state.topics[topic];
    const rows = result.map(([key, val, cell]) => {
      const [en, fr, responseEn, responseFr] = state.questions[key];
      return [2019,state.sourceId,state.sourceSha256,state.dictionaryId,state.dictionarySha256,g.sheet,cell,g.sourceLabel,...g.label,enTopic,frTopic,
        key,en,fr,responseEn,responseFr,val,val === null ? "suppressed" : "published"];
    });
    const header = ["survey_year","source_id","source_sha256","method_id","method_sha256","source_sheet","source_cell","source_group_label",
      "group_en","group_fr","topic_en","topic_fr","question_code","question_en","question_fr","responses_counted_en","responses_counted_fr","published_percent","status"];
    const text = "\uFEFF" + [header,...rows].map(csvLine).join("\r\n") + "\r\n";
    const name = "pses-2019-gc-0040-group-" + (group+1) + "-topic-" + (topic+1) + "-" + locale() + ".csv";
    let ok = window.GCEDownloads ? window.GCEDownloads.downloadText(name, text, "text/csv;charset=utf-8") : undefined;
    if (ok === undefined) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([text], {type:"text/csv;charset=utf-8"}));
      a.download = name;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      ok = true;
    }
    downloadOutcome = ok; showDownloadStatus();
  });
  selectGroup.addEventListener("change", () => { group = Number(selectGroup.value); render(); });
  selectTopic.addEventListener("change", () => { topic = Number(selectTopic.value); render(); });
  new MutationObserver(render).observe(document.documentElement, {attributes:true,attributeFilter:["lang"]});
  render();
  async function load() {
    if (loading || state || failed) return;
    loading = true;
    render();
    try {
      const res = await fetch(dataUrl, {credentials:"same-origin"});
      if (!res.ok) throw Error("Unexpected data response");
      const d = await res.json();
      if (d.sourceId !== "GC-0040" || d.cycle !== 2019 || d.groups?.length !== 25 || d.topics?.length !== 8) throw Error("Unexpected dataset");
      state = d;
    } catch (_) {
      failed = true;
    } finally {
      loading = false;
      render();
    }
  }
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); void load(); }
    }, {rootMargin:"500px"});
    observer.observe(area);
    if (location.hash === "#pses-2019-equity") void load();
  } else void load();
})();
