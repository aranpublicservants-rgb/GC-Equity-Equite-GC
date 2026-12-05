(() => {
  'use strict';
  const block = document.querySelector('[data-rac-subgroups-2025]');
  if (!block) return;
  const organizations = [["Employment and Social Development Canada","Emploi et Développement social Canada"],["National Defence","Défense nationale"],["Correctional Service Canada","Service correctionnel Canada"],["Public Services and Procurement Canada","Services publics et Approvisionnement Canada"],["Canada Border Services Agency","Agence des services frontaliers du Canada"],["Fisheries and Oceans Canada","Pêches et Océans Canada"],["Immigration, Refugees and Citizenship Canada","Immigration, Réfugiés et Citoyenneté Canada"],["Royal Canadian Mounted Police","Gendarmerie royale du Canada"],["Health Canada","Santé Canada"],["Shared Services Canada","Services partagés Canada"],["Indigenous Services Canada","Services aux Autochtones Canada"],["Environment and Climate Change Canada","Environnement et Changement climatique Canada"],["Global Affairs Canada","Affaires mondiales Canada"],["Statistics Canada","Statistique Canada"],["Transport Canada","Transports Canada"],["Innovation, Science and Economic Development Canada","Innovation, Sciences et Développement économique Canada"],["Natural Resources Canada","Ressources naturelles Canada"],["Department of Justice Canada","Ministère de la Justice Canada"],["Agriculture and Agri-Food Canada","Agriculture et Agroalimentaire Canada"],["Veterans Affairs Canada","Anciens Combattants Canada"],["Public Health Agency of Canada","Agence de la santé publique du Canada"],["Immigration and Refugee Board of Canada","Commission de l’immigration et du statut de réfugié du Canada"],["Treasury Board of Canada Secretariat","Secrétariat du Conseil du Trésor du Canada"],["Canadian Heritage","Patrimoine canadien"],["Crown-Indigenous Relations and Northern Affairs Canada","Relations Couronne-Autochtones et Affaires du Nord Canada"],["Public Safety Canada","Sécurité publique Canada"],["Housing, Infrastructure and Communities Canada","Logement, Infrastructures et Collectivités Canada"],["Elections Canada","Élections Canada"],["Public Prosecution Service of Canada","Service des poursuites pénales du Canada"],["Privy Council Office","Bureau du Conseil privé"],["Library and Archives Canada","Bibliothèque et Archives Canada"],["Department of Finance Canada","Ministère des Finances Canada"],["Canadian Space Agency","Agence spatiale canadienne"],["Courts Administration Service","Service administratif des tribunaux judiciaires"],["Public Service Commission of Canada","Commission de la fonction publique du Canada"],["Canadian Radio-television and Telecommunications Commission","Conseil de la radiodiffusion et des télécommunications canadiennes"],["Administrative Tribunals Support Service of Canada","Service canadien d’appui aux tribunaux administratifs"],["Canada School of Public Service","École de la fonction publique du Canada"],["Atlantic Canada Opportunities Agency","Agence de promotion économique du Canada atlantique"],["Impact Assessment Agency of Canada","Agence d’évaluation d’impact du Canada"],["Western Economic Diversification Canada","Diversification de l’économie de l’Ouest Canada"],["Canadian Grain Commission","Commission canadienne des grains"],["Parole Board of Canada","Commission des libérations conditionnelles du Canada"],["Women and Gender Equality Canada","Femmes et Égalité des genres Canada"],["Canada Economic Development for Quebec Regions","Développement économique Canada pour les régions du Québec"],["Canadian Transportation Agency","Office des transports du Canada"],["Offices of the Information and Privacy Commissioners of Canada","Commissariats à l’information et à la protection de la vie privée du Canada"],["Canadian Human Rights Commission","Commission canadienne des droits de la personne"],["Federal Economic Development Agency for Southern Ontario","Agence fédérale de développement économique pour le Sud de l’Ontario"],["Registrar of the Supreme Court of Canada","Registraire de la Cour suprême du Canada"],["Transportation Safety Board of Canada","Bureau de la sécurité des transports du Canada"],["Office of the Commissioner of Official Languages","Commissariat aux langues officielles"],["Office of the Governor General’s Secretary","Bureau du secrétaire du gouverneur général"],["Veterans Review and Appeal Board","Tribunal des anciens combattants (révision et appel)"],["Canadian Northern Economic Development Agency","Agence canadienne de développement économique du Nord"],["Federal Economic Development Agency for Northern Ontario","Agence fédérale de développement économique pour le Nord de l’Ontario"],["Civilian Review and Complaints Commission for the RCMP","Commission civile d’examen et de traitement des plaintes relatives à la Gendarmerie royale du Canada"],["Canadian Dairy Commission","Commission canadienne du lait"],["Patented Medicine Prices Review Board Canada","Conseil d’examen du prix des médicaments brevetés Canada"],["Office of the Commissioner for Federal Judicial Affairs Canada","Commissariat à la magistrature fédérale Canada"],["Accessibility Standards Canada","Normes d’accessibilité Canada"],["Military Grievances External Review Committee","Comité externe d’examen des griefs militaires"],["Canadian Intergovernmental Conference Secretariat","Secrétariat des conférences intergouvernementales canadiennes"],["Office of the Public Sector Integrity Commissioner of Canada","Commissariat à l’intégrité du secteur public du Canada"],["Office of the Commissioner of Lobbying of Canada","Commissariat au lobbying du Canada"],["International Joint Commission","Commission mixte internationale"],["Military Police Complaints Commission of Canada","Commission d’examen des plaintes concernant la police militaire du Canada"],["RCMP External Review Committee","Comité externe d’examen de la GRC"],["Copyright Board Canada","Commission du droit d’auteur Canada"],["Secretariat of the National Security and Intelligence Committee of Parliamentarians","Secrétariat du Comité des parlementaires sur la sécurité nationale et le renseignement"],["Law Commission of Canada","Commission du droit du Canada"],["Total","Total"]];
  const header = ["Department or agency","All employees","Black (%)","Chinese (%)","South Asian or East Indian (%)","Non-White West Asian, North African or Arab (%)","Person of mixed origin (%)","Filipino (%)","Non-White Latin American (%)","Southeast Asian (%)","Korean (%)","Japanese (%)","Other visible minority group (%)","Members of visible minorities (%)"];
  const sha = '898e56b833fd3b84c0a75b318ed2e909b45bb3c03fc0ce114ca6dfa087f7f259';
  const path = 'data/csv/visible-minority-subgroups-by-department-2025.csv';
  const format = new Intl.NumberFormat('en-CA');
  const total = ['Core public administration, published total', 'Administration publique centrale, total publié'];
  const failure = ['Organization selection is unavailable. The published total and CSV are still available below.', 'La sélection par organisme n’est pas disponible. Le total publié et le CSV demeurent accessibles ci-dessous.'];
  const suppressed = ['Not published','Non publié'];
  const select = block.querySelector('select');
  const controls = block.querySelector('[data-racsd-controls]');
  const status = block.querySelector('[data-racsd-status]');
  const native = block.querySelector('#racsd-export-2025');
  if (!select || !controls || !status || !native) return;
  const enfr = () => document.documentElement.lang.toLowerCase().startsWith('fr') ? 1 : 0;
  const slots = {};
  ['scope','base','overall',...Array.from({length:11},(_,i)=>'share-'+i)].forEach(k => {
    slots[k] = ['en','fr'].map(l=>block.querySelector('[data-racsd-25="'+k+'-'+l+'"]'));
  });
  if (Object.values(slots).some(a=>a.some(x=>!x))) return;

  function parse(text) {
    // RFC 4180 quotes and doubled quotes, UTF-8 BOM, and CRLF or LF. Empty fields stay empty.
    const data = text.replace(/^\uFEFF/,'');
    const rows = [];
    let row = [], s = '', quoted = false, closed = false;
    const field = () => { row.push(s); s = ''; closed = false; };
    const record = () => { field(); rows.push(row); row = []; };
    for (let i=0; i<data.length; i++) {
      const c=data[i];
      if (quoted) {
        if (c === '"') {
          if (data[i+1] === '"') { s+='"'; i++; }
          else { quoted=false; closed=true; }
        } else s+=c;
      } else if (c === ',') field();
      else if (c === '\r' || c === '\n') {
        if (c === '\r') {
          if (data[i+1] !== '\n') throw Error('Invalid line ending');
          i++;
        }
        record();
      } else if (closed) throw Error('Invalid quoted field');
      else if (c === '"') {
        if (s) throw Error('Invalid open quote');
        quoted = true;
      } else s += c;
    }
    if (quoted) throw Error('Unterminated quote');
    if (s || row.length || closed) record();
    return rows;
  }

  function verifiedRows(text) {
    const rows = parse(text), fields = rows.shift();
    if (!fields || fields.length !== header.length || !header.every((h,i)=>h===fields[i]) || rows.length !== organizations.length) throw Error('Unsupported source shape');
    rows.forEach((r,i)=>{
      if (r.length !== 14 || r[0] !== organizations[i][0] || !/^(0|[1-9]\d*)$/.test(r[1]) || r.slice(2).some(v=>v!=='' && (!/^\d{1,3}\.\d$/.test(v) || Number(v)>100))) throw Error('Unsupported organization row');
    });
    return rows;
  }

  const shade = (slot, values) => { slots[slot].forEach((node,i)=>{node.textContent=values[i]}); };
  const pct = v => v==='' ? suppressed : [v+'%',v.replace('.',',')+'\u00a0%'];
  let failed=false, rows, lastSelection;
  function localStatus() {
    if (failed) status.textContent = failure[enfr()];
    else if (lastSelection) status.textContent = (enfr() ? 'Données affichées : ' : 'Showing results: ') + lastSelection[enfr()];
  }
  function show(i) {
    const r=rows[i];
    if(!r) return;
    lastSelection=i===rows.length-1 ? total : organizations[i];
    shade('scope',lastSelection);
    const base=format.format(Number(r[1]));
    shade('base',[base,base.replaceAll(',','\u00a0')]);
    for(let j=0;j<11;j++) shade('share-'+j,pct(r[j+2]));
    shade('overall',pct(r[13]));
    localStatus();
  }
  function addOptions() {
    const index = Array.from({length:rows.length-1},(_,i)=>i);
    index.sort((a,b)=>organizations[a][enfr()].localeCompare(organizations[b][enfr()],enfr()?'fr-CA':'en-CA'));
    index.unshift(rows.length-1);
    const f=document.createDocumentFragment();
    for(const i of index) {
      const o=document.createElement('option');
      const pair=i===rows.length-1 ? total : organizations[i];
      o.value=String(i);
      o.dataset.en=pair[0];o.dataset.fr=pair[1];o.textContent=pair[enfr()];
      f.append(o);
    }
    select.replaceChildren(f);
    select.value=String(rows.length-1);
  }
  document.addEventListener('langchange',localStatus);
  async function activate() {
    try {
      if(native.getAttribute('href')!==path || !globalThis.crypto?.subtle) throw Error('Untestable bytes');
      const expected=new URL(path,document.baseURI);
      if(expected.origin!==location.origin) throw Error('Unexpected origin');
      const r=await fetch(expected.href,{credentials:'same-origin',redirect:'error'});
      if(!r.ok) throw Error('Unavailable source');
      const bytes=await r.arrayBuffer();
      const hex=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
      if(hex!==sha) throw Error('Changed source');
      rows=verifiedRows(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
      addOptions();
      select.addEventListener('change',()=>show(Number(select.value)));
      controls.hidden=false;
    } catch (_) {
      failed=true;localStatus();
    }
  }
  activate();
})();
