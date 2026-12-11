(() => {
  "use strict";
  const script = document.currentScript;
  const blocks = [...document.querySelectorAll("[data-hrinfo-workplace]")];
  if (!script || !blocks.length) return;
  const dataUrl = new URL("../data/pses-2024-gc-0080-workplace-climate/workplace-climate.json", script.src);
  const copy = {
    en: {
      question: "Survey question", search: "Find an organization", searchExample: "For example, Indigenous Services Canada",
      org: "Organization", group: "Management level", result: "Agreed with the statement", base: "Rounded responses",
      caption: "Published results by organization and management level",
      showing: (shown, count) => "Showing " + shown + " of " + count + " matching published results.",
      empty: "No published results match this search. Check the organization name or clear the search.",
      more: "Show more rows", filtered: "Download these matching results (CSV)",
      unavailable: "The results did not load. Use the complete comparison CSV below.",
      initial: "Loading survey results…",
    },
    fr: {
      question: "Question du sondage", search: "Trouver un organisme", searchExample: "Par exemple, Services aux Autochtones Canada",
      org: "Organisme", group: "Niveau de gestion", result: "D’accord avec l’énoncé", base: "Réponses arrondies",
      caption: "Résultats publiés par organisme et niveau de gestion",
      showing: (shown, count) => shown + " des " + count + " résultats publiés correspondants sont affichés.",
      empty: "Aucun résultat publié ne correspond à la recherche. Vérifiez le nom de l’organisme ou effacez la recherche.",
      more: "Afficher plus de lignes", filtered: "Télécharger les résultats correspondants (CSV)",
      unavailable: "Les résultats ne se sont pas chargés. Utilisez le fichier CSV complet de la comparaison ci-dessous.",
      initial: "Chargement des résultats du sondage…",
    }
  };
  const normalize = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const add = (parent, tag, text, attrs = {}) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
    parent.append(node);
    return node;
  };
  const fields = "survey_year source_id organization_id organization_en organization_fr group_code group_en group_fr question_code question_en question_fr published_positive_pct published_rounded_responses publisher_source_url".split(" ");
  const field = v => {
    let s = String(v);
    if (/^\s*[=+@]/.test(s) || /^\s*-(?!\d+(?:[.,]\d+)?$)/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const state = { q: "Q24", text: "", limit: 18 };
  const views = new Map();

  function download(dataset, entries, q) {
    const contents = entries.map(([org, role, pct, count]) => [2024, dataset.sourceId, org, ...dataset.organizations[org],
      role, ...dataset.groups[role], state.q, ...q.wording, pct, count, dataset.publisherCsv]);
    const lines = "\ufeff" + [fields, ...contents].map(line => line.map(field).join(",")).join("\r\n") + "\r\n";
    const uri = URL.createObjectURL(new Blob([lines], {type: "text/csv;charset=utf-8"}));
    const link = add(document.body, "a", "", {href: uri, download: "pses-2024-hrinfo-" + state.q.toLowerCase() + ".csv"});
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(uri), 1000);
  }

  function create(block, data) {
    const lang = block.dataset.hrinfoWorkplace, fr = lang === "fr", l = fr ? 1 : 0, words = copy[lang], prefix = block.id;
    const mount = block.querySelector("[data-hrinfo-results]");
    mount.replaceChildren();
    const panel = add(mount, "div", "", {class: "barrier-filter-row"});
    const questionBox = add(panel,"div");
    add(questionBox, "label", words.question, {for: prefix + "-question"});
    const selector = add(questionBox,"select","",{id:prefix + "-question"});
    for (const [code, item] of Object.entries(data.questions)) add(selector, "option", item.name[l] + " (" + code + ")", {value:code});
    const searchBox = add(panel,"div");
    add(searchBox,"label",words.search,{for:prefix + "-organization"});
    const search = add(searchBox,"input","",{id:prefix + "-organization",type:"search",placeholder:words.searchExample,maxlength:"100"});
    const wording = add(mount, "p", "", {id:prefix+"-wording"});
    const status = add(mount,"p","",{role:"status","aria-live":"polite",tabindex:"-1"});
    const scroll = add(mount, "div","",{class:"scroll",tabindex:"0",role:"region","aria-labelledby":prefix+"-caption","data-export-ready":"true"});
    const table = add(scroll, "table","",{id:prefix+"-table","data-gcw-ready":"yes","data-gce-local":"opt-out","data-no-visual":""});
    const caption = add(table,"caption",words.caption,{id:prefix+"-caption"});
    const top = add(add(add(table,"thead"),"tr"),"th",words.org,{scope:"col"});
    for (const cell of [words.group,words.result,words.base]) add(top.parentNode,"th",cell,{scope:"col"});
    const cells = add(table,"tbody");
    const controls = add(mount,"p");
    const exportRows = add(controls,"button",words.filtered,{type:"button"});
    const more = add(controls,"button",words.more,{type:"button","aria-controls":prefix+"-table"});
    selector.addEventListener("change",()=>{state.q=selector.value;state.limit=18; render(data);});
    search.addEventListener("input",()=>{state.text=search.value;state.limit=18; render(data);});
    more.addEventListener("click",()=>{state.limit+=36;render(data);status.focus();});
    exportRows.addEventListener("click",()=>download(data,filtered(data),data.questions[state.q]));
    views.set(block,{fr,l,words,selector,search,wording,status,cells,scroll,caption,exportRows,more});
  }

  function filtered(data) {
    const text=normalize(state.text);
    return data.questions[state.q].rows.filter(([id])=>!text||data.organizations[id].some(name=>normalize(name).includes(text)));
  }

  function render(data) {
    const q = data.questions[state.q], list = filtered(data), shown = list.slice(0,state.limit);
    for (const {fr,l,words,selector,search,wording,status,cells,scroll,caption,exportRows,more} of views.values()) {
      selector.value=state.q;
      if (search.value !== state.text) search.value=state.text;
      wording.textContent=q.wording[l];
      caption.textContent=words.caption+" ("+state.q+")";
      status.textContent=list.length ? words.showing(shown.length,list.length) : words.empty;
      scroll.hidden=!list.length;
      exportRows.disabled=!list.length;
      more.hidden=shown.length>=list.length;
      cells.replaceChildren();
      for (const [org,group,pct,count] of shown) {
        const tr=add(cells,"tr");
        add(tr,"th",data.organizations[org][l],{scope:"row"});
        add(tr,"td",data.groups[group][l]);
        add(tr,"td",pct+(fr?"\u00a0%":"%"));
        add(tr,"td",new Intl.NumberFormat(fr?"fr-CA":"en-CA").format(count));
      }
    }
  }

  for (const block of blocks) {
    const status=block.querySelector("[data-hrinfo-results] [role=status]");
    status.textContent=copy[block.dataset.hrinfoWorkplace].initial;
  }
  fetch(dataUrl,{signal:AbortSignal.timeout(15000)}).then(r=>{
    if (!r.ok) throw Error("Survey data unavailable");
    return r.json();
  }).then(data=>{
    if (data.schema!==1 || data.surveyYear!==2024 || data.sourceId!=="GC-0080" || data.total!==1818 ||
        Object.keys(data.organizations).length!==70 || Object.keys(data.questions).length!==9 ||
        Object.values(data.questions).some(q=>q.rows.length!==202)) throw Error("Survey data did not match the reviewed scope");
    for (const block of blocks) create(block,data);
    render(data);
  }).catch(()=>{
    for (const block of blocks) {
      const mount=block.querySelector("[data-hrinfo-results]");
      mount.replaceChildren();
      add(mount,"p",copy[block.dataset.hrinfoWorkplace].unavailable,{role:"status"});
    }
  });
})();
