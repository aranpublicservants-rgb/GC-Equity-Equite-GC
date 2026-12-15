// Pure reader contract. Pass only rows returned by the exact Q2 admission script.
const year = "2026-2027", quarter = "Q2", basis = "partial_fiscal_year_to_date";
const release = "2026-12-02T12:23:35.720916";
const org = "Secretariat of the National Security and Intelligence Committee of Parliamentarians";
const orgFr = "Secrétariat du Comité des parlementaires sur la sécurité nationale et le renseignement";
const national = "Public Service - Total";
const caption = {en:"2026 to 2027, fiscal year to date through Q2 (partial)",fr:"2026 à 2027, cumul de l’exercice au T2 (données partielles)"};
const urlBase = "https://open.canada.ca/data/dataset/26ffad36-ca9b-431c-8f6d-a6df02665e2c/resource/";
const files = {
  inflow:["5456d998-fc83-4871-b6b2-deaff7be5c98/download/inflow.csv",532,7],
  internal_mobility:["347ba6ff-7c58-4775-ba3a-3a4d9e23eb06/download/internal_mob.csv",228,3]
};
const measures = {
  inflow:{en:"Arrivals and moves into organizations",fr:"Arrivées et mouvements vers les organisations"},
  internal_mobility:{en:"Moves within organizations",fr:"Mouvements au sein des organisations"}
};
const header = ["family","coverage_scope","organization_en","organization_fr","measure_en","measure_fr","count","unit","fiscal_year","source_quarter","period_basis","partial","data_cutoff_date","source_release_metadata","source_url"];
function normalize(input) {
  if (!Array.isArray(input) || input.length !== 770) throw Error("Expected 770 admitted rows");
  const buckets = new Map(), keys = new Set();
  for (const x of input) {
    const {family,coverage_scope,organization_en,organization_fr,measure_en,measure_fr,count}=x;
    if (!Object.hasOwn(files,family) || !["organization","nationwide"].includes(coverage_scope) ||
        ![organization_en,organization_fr,measure_en,measure_fr].every(y=>typeof y==="string" && y.trim()) ||
        (organization_en===national)!==(coverage_scope==="nationwide") ||
        / - Average$/u.test(organization_en) || (organization_en===org)!==(organization_fr===orgFr) ||
        x.fiscal_year!==year || x.source_quarter!==quarter || x.period_basis!==basis ||
        x.partial!==true || x.cutoff_date!==null || !Number.isSafeInteger(count) || count<0) throw Error("Scope invalid");
    const key = JSON.stringify([family,coverage_scope,organization_en,organization_fr,measure_en,measure_fr]);
    if (keys.has(key)) throw Error("Duplicate published key");
    keys.add(key);
    const bucket = family+":"+coverage_scope;
    buckets.set(bucket,(buckets.get(bucket)||0)+1);
  }
  for (const [family,[,named,total]] of Object.entries(files)) {
    if (buckets.get(family+":organization")!==named || buckets.get(family+":nationwide")!==total) throw Error("Wrong family or scope totals");
  }
  return input.map(({family,coverage_scope,organization_en,organization_fr,measure_en,measure_fr,count})=>
    ({family,coverage_scope,organization_en,organization_fr,measure_en,measure_fr,count}));
}
function select(rows,{family="inflow",scope="nationwide",organization=null,locale="en"}={}) {
  if (!Object.hasOwn(files,family) || !Object.hasOwn(caption,locale) ||
      !["organization","nationwide"].includes(scope) || (scope==="nationwide" && organization!==null) ||
      (scope==="organization" && typeof organization!=="string")) throw Error("Unsupported reader selection");
  const selected=rows.filter(x=>x.family===family && x.coverage_scope===scope &&
    (scope==="nationwide" || x.organization_en===organization));
  return {caption:caption[locale],measure:measures[family][locale],rows:selected,
    unavailable:selected.length?null:({en:"Not published",fr:"Non publié"})[locale],
    downloadEnabled:selected.length>0};
}
function csv(view) {
  if (!view.downloadEnabled || !view.rows.length) return null;
  const quote = x=>'"'+String(x).replaceAll('"','""')+'"';
  return [header.join(","),...view.rows.map(x=>[
    x.family,x.coverage_scope,x.organization_en,x.organization_fr,x.measure_en,x.measure_fr,x.count,
    "staffing activities / activités de dotation",year,quarter,basis,true,"",release,urlBase+files[x.family][0]
  ].map(quote).join(","))].join("\r\n")+"\r\n";
}


// Append after the verified detached Q2 selection contract in a single scoped module.
async function mountQ2(root,{path,digest,locale="en"}){
  if(!root || !/^data\/psc\/[a-z0-9-]+\.json$/u.test(path) || !/^[a-f0-9]{64}$/u.test(digest)) throw Error("Q2 requires an exact approved artifact path and digest");
  const copy={
    en:{
      title:"Staffing activities through the second quarter",intro:"See arrivals and moves into organizations separately from moves within an organization. The figures cover organizations subject to the Public Service Employment Act. The Public Service Commission publishes the federal total directly. It is not calculated by adding the organization figures.",
      familyLabel:"Type of staffing activity",orgLabel:"Organization",total:"Federal public service total",download:"Download these results (CSV)",
      sources:"Sources and limits",scope:"These are activities, not counts of people. Arrivals and moves into organizations include movement from other organizations. Moves within an organization include promotions, lateral or downward moves, and acting appointments of at least four months.",
      limits:"The source lists December 2, 2026 as the update date. The counts cover the fiscal year to date through Q2, not the full year. The exact data extraction date was not published. Publisher averages and percentage changes are not shown.",
      method:"PSC staffing dashboard methodology",raw:"Full publisher source file",activity:"Staffing activity",count:"Number of activities",loading:"Loading the published counts.",error:"The verified table is temporarily unavailable. Use the publisher source links below.",ready:n=>n+" published results."
    },
    fr:{
      title:"Activités de dotation jusqu’au deuxième trimestre",intro:"Consultez séparément les arrivées et les mouvements vers les organisations, et les mouvements au sein d’une organisation. Les chiffres couvrent les organisations assujetties à la Loi sur l’emploi dans la fonction publique. La Commission de la fonction publique publie directement le total fédéral. Il ne correspond pas à une somme calculée à partir des chiffres des organisations.",
      familyLabel:"Type d’activité de dotation",orgLabel:"Organisation",total:"Total de la fonction publique fédérale",download:"Télécharger ces résultats (CSV)",
      sources:"Sources et limites",scope:"Il s’agit d’activités, et non du nombre de personnes. Les arrivées et les mouvements vers les organisations comprennent des mouvements en provenance d’autres organisations. Les mouvements au sein d’une organisation comprennent les promotions, les déplacements latéraux ou régressifs et les nominations intérimaires d’au moins quatre mois.",
      limits:"La date de mise à jour indiquée par la source est le 2 décembre 2026. Les résultats couvrent le cumul de l’exercice au T2, et non l’exercice complet. La date exacte d’extraction des données n’a pas été publiée. Les moyennes et les variations en pourcentage publiées ne sont pas affichées.",
      method:"Méthodologie du tableau de bord de la CFP",raw:"Fichier source complet",activity:"Activité de dotation",count:"Nombre d’activités",loading:"Chargement des résultats publiés.",error:"Le tableau vérifié est temporairement indisponible. Utilisez les liens vers les sources ci-dessous.",ready:n=>n+" résultats publiés."
    }
  };
  let lang=locale==="fr"?"fr":"en", rows=null, failed=false;
  const get=k=>root.querySelector('[data-q2="'+k+'"]');
  const family=root.querySelector("#psc-q2-family"), employer=root.querySelector("#psc-q2-organization");
  const make=(tag,value)=>{const el=root.ownerDocument.createElement(tag);if(value!==undefined)el.textContent=value;return el;};
  function addOption(select,value,label){const opt=make("option",label);opt.value=value;select.append(opt);}
  function setupText(){
    const c=copy[lang];root.lang=lang;
    for(const k of ["title","intro","familyLabel","orgLabel","download","sources","scope","limits","method","raw"])get(k).textContent=c[k];
    get("period").textContent=caption[lang];get("status").textContent=failed?c.error:rows?"":c.loading;
    get("method").href=lang==="en"?"https://www.canada.ca/en/public-service-commission/services/publications/staffing-dashboard.html":"https://www.canada.ca/fr/commission-fonction-publique/services/publications/tableau-de-bord-dotation.html";
  }
  function options(){
    const f=family.value||"inflow", o=employer.value;family.replaceChildren();employer.replaceChildren();
    for(const [key,label] of Object.entries(measures))addOption(family,key,label[lang]);
    family.value=f;addOption(employer,"",copy[lang].total);
    const names=new Map(rows.filter(x=>x.coverage_scope==="organization").map(x=>[x.organization_en,x["organization_"+lang]]));
    for(const [key,label] of [...names].sort((a,b)=>a[1].localeCompare(b[1],lang==="fr"?"fr-CA":"en-CA")))addOption(employer,key,label);
    if(names.has(o))employer.value=o;
  }
  const selection=()=>select(rows,{family:family.value,scope:employer.value?"organization":"nationwide",organization:employer.value||null,locale:lang});
  function render(){
    get("raw").href=urlBase+files[family.value||"inflow"][0];
    if(!rows)return;
    const v=selection(), c=copy[lang], output=get("results");
    output.replaceChildren();get("download").disabled=!v.downloadEnabled;
    get("status").textContent=v.unavailable||c.ready(v.rows.length);
    if(v.unavailable)return;
    const table=make("table"), cap=make("caption",v.measure+" · "+employer.selectedOptions[0].textContent+" · "+v.caption);
    const head=make("thead"), header=make("tr"), body=make("tbody");
    for(const title of [c.activity,c.count]){const th=make("th",title);th.scope="col";header.append(th);}
    head.append(header);table.append(cap,head,body);
    for(const x of v.rows){const tr=make("tr"), label=make("th",x["measure_"+lang]);label.scope="row";tr.append(label,make("td",new Intl.NumberFormat(lang==="fr"?"fr-CA":"en-CA").format(x.count)));body.append(tr);}
    output.append(table);
  }
  const download=get("download");
  download.onclick=()=>{
    const v=selection(), data=csv(v);if(data===null)return;
    const url=URL.createObjectURL(new Blob(["\uFEFF",data],{type:"text/csv;charset=utf-8"}));
    const a=make("a");a.href=url;a.download="psc-2026-27-q2-"+family.value+".csv";a.hidden=true;root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  setupText();render();
  try{
    const u=new URL(path,document.baseURI);
    if(u.origin!==location.origin)throw Error("Cross-origin data denied");
    const response=await fetch(u,{credentials:"same-origin",redirect:"error"});
    if(!response.ok)throw Error("Scoped data unavailable");
    const bytes=await response.arrayBuffer();
    if(bytes.byteLength>500000)throw Error("Unexpected scoped data size");
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
    if(hash!==digest)throw Error("Q2 payload changed");
    rows=normalize(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes)));
    options();get("controls").hidden=false;family.addEventListener("change",render);employer.addEventListener("change",render);render();
  }catch(error){failed=true;rows=null;get("controls").hidden=true;setupText();}
  return (locale)=>{lang=locale==="fr"?"fr":"en";setupText();if(rows)options();render();};
}


const language=()=>document.documentElement.lang.startsWith("fr")?"fr":"en";
const onLanguage=await mountQ2(document.getElementById("psc-dashboard-2026-27-q2"),{
 path:"data/psc/psc-dashboard-2026-27-q2.json",digest:"33fb33ec3f913096f9e8b5fa660b1c42fb9d8b944cd76816f53d35bccf054ece",locale:language()
});
new MutationObserver(()=>onLanguage(language())).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
onLanguage(language());
