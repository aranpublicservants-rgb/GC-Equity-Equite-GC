(() => {
 'use strict';
 const s=document.getElementById('pses-2017-equity');if(!s)return;
 const controls=s.querySelector('[data-p17-controls]'), select=controls.querySelector('select'), tbl=s.querySelector('table');
 const tbody=tbl.tBodies[0], cap=tbl.caption, question=s.querySelector('[data-p17-question]'), state=s.querySelector('[data-p17-status]'), scoped=s.querySelector('[data-p17-download]');
 const all=s.querySelector('[data-p17-complete]'), src=s.querySelector('[data-p17-source]'), doc=s.querySelector('[data-p17-doc]');
 const en={
  heading:'2017 employee survey results by equity group',
  intro:'See what respondents in the federal public service reported in the 2017 Public Service Employee Survey. Choose a question to compare the published results. This is the 2017 survey conducted every three years, not the separate 2017 annual survey.',
  method:'The survey describes what respondents reported. Its figures do not count employees, incidents, complaints or causes. The counts are responses to each question, not exact denominators for the percentages. Groups can overlap. Do not add their results together or compare these results to surveys with different questions or periods.',
  legacy:'The table keeps the group labels used in 2017. The publisher’s question wording and response codes are included.',
  selector:'Survey question', group:'Published survey group', result:'Published result', count:'Responses to the question',
  scoped:'Download this question (CSV, bilingual)', complete:'Download all 24 questions (CSV, bilingual)', source:'Open the Treasury Board survey dataset', doc:'Read the survey coding workbook (XLSX)', unavailable:'This comparison could not be loaded. The complete CSV is still available.',
  conditions:'Work and working conditions',respect:'Respect, fairness and inclusion',barriers:'Harassment, discrimination and well-being',
  agree:'Strongly or somewhat agreed', yes:'Answered yes', suppressed:'Not published'
 };
 const fr={
  heading:'Résultats du sondage de 2017 selon le groupe visé par l’équité',
  intro:'Consultez les réponses des personnes de la fonction publique fédérale au Sondage auprès des fonctionnaires fédéraux de 2017. Choisissez une question pour comparer les résultats publiés. Il s’agit du sondage triennal de 2017, distinct du sondage annuel de la même année.',
  method:'Le sondage décrit les réponses recueillies. Il ne dénombre ni les personnes employées, ni les incidents, ni les plaintes, et n’explique pas leurs causes. Les nombres indiquent les réponses à chaque question, et non les dénominateurs exacts des pourcentages. Les groupes peuvent se chevaucher. N’additionnez pas leurs résultats et ne les comparez pas à ceux de sondages dont les questions ou les périodes diffèrent.',
  legacy:'Le tableau conserve les libellés des groupes utilisés en 2017. Le libellé des questions et les codes de réponse de la source sont inclus.',
  selector:'Question du sondage',group:'Groupe publié dans le sondage',result:'Résultat publié',count:'Réponses à la question',
  scoped:'Télécharger cette question (CSV bilingue)',complete:'Télécharger les 24 questions (CSV bilingue)',source:'Consulter les données du sondage du Conseil du Trésor',doc:'Consulter le classeur des codes du sondage (XLSX)',unavailable:'Cette comparaison n’a pas pu être chargée. Le CSV complet est toujours disponible.',
  conditions:'Travail et conditions de travail',respect:'Respect, équité et inclusion',barriers:'Harcèlement, discrimination et bien-être',
  agree:'Tout à fait ou plutôt d’accord',yes:'Ont répondu oui',suppressed:'Non publié'
 };
 const fam=['M_Q114 = 1','M_Q114 = 2','M_Q114 = 3','M_Q116 = 1','M_Q116 = 2','M_Q117 = 1','M_Q117 = 2','M_Q118 = 1','M_Q118 = 2'];
 const labels=()=> document.documentElement.lang.startsWith('fr')?fr:en;
 const fmt=s=>String(s??'');
 const el=(tag,v)=>{const a=document.createElement(tag);a.textContent=v;return a;};
 const makeCsvCell=v=>'"'+fmt(v).replace(/^[=@\t\r]/,"'$&").replaceAll('"','""')+'"';
 const header=['source_id','survey_year','population_en','population_fr','question_code','question_en','question_fr','demographic_condition','demcode','group_en','group_fr','publisher_field','published_percent','response_count','publication_status'];
 const source='../data/pses-history/pses-2017-equity-gc-0019.json';
 let data,choice='G_Q63',loadFailed=false,downloadOutcome=null;
 const dlStatus=el('span','');dlStatus.setAttribute('role','status');dlStatus.className='gce-download-status';scoped.after(dlStatus);
 const showDownloadStatus=()=>{if(downloadOutcome===null)return;const french=labels()===fr;dlStatus.textContent=window.GCEDownloads?window.GCEDownloads.statusText(downloadOutcome?'downloadStarted':'downloadFailed',french?'fr':'en'):(french?(downloadOutcome?'Téléchargement commencé.':'Le téléchargement n’a pas pu commencer.'):(downloadOutcome?'Download started.':'The download could not start.'));};
 const apply=()=>{
   const l=labels(), french=l===fr, i=french?1:0;
   s.querySelectorAll('[data-p17-text]').forEach(a=>{a.textContent=l[a.dataset.p17Text]});
   src.href=(french?'https://ouvert.canada.ca/data/fr/dataset/':'https://open.canada.ca/data/en/dataset/')+'9322c841-1498-4f18-91c5-3e09235f63ac';
   if(!data){if(loadFailed)state.textContent=l.unavailable;return;}
   const groups=Object.entries(data.buckets).map(([k,qs])=>{
     const group=el('optgroup','');group.label=l[k];
     qs.forEach(q=>{const op=el('option',data.questions[q].titles[i]);op.value=q;group.append(op);});return group;
   });
   select.replaceChildren(...groups);select.value=choice;
   const item=data.questions[choice];question.textContent=item.titles[i];
   cap.textContent=(item.field==='ANSWER1'?l.yes:l.agree)+' (%)';
   scoped.setAttribute('aria-label',l.scoped+': '+item.titles[i]+' · '+cap.textContent);
   showDownloadStatus();
   const nf=new Intl.NumberFormat(french?'fr-CA':'en-CA');
   tbody.replaceChildren(...fam.map(g=>{
     const [v,n]=item.rows[g],tr=el('tr',''), th=el('th',data.groups[g][i+1]);th.scope='row';
     const percent=/^\d+$/.test(v)?nf.format(Number(v))+(french?'\u00a0%':'%'):l.suppressed;
     const count=/^\d+$/.test(n)?nf.format(Number(n)):l.suppressed;
     tr.append(th,el('td',percent),el('td',count));return tr;
   }));
   controls.hidden=tbl.hidden=scoped.hidden=question.hidden=false;
 };
 select.addEventListener('change',()=>{choice=select.value;apply();});
 scoped.addEventListener('click',()=>{
   if(!data)return;
   const item=data.questions[choice];
   const rows=fam.map(k=>{const [v,n]=item.rows[k];return [data.source_id,data.survey_year,'Public Service','Fonction publique',choice,...item.titles,k,...data.groups[k],item.field,/^\d+$/.test(v)?v:'',/^\d+$/.test(n)?n:'',/^\d+$/.test(v)?'published':'not published']});
   const result='\ufeff'+[header,...rows].map(r=>r.map(makeCsvCell).join(',')).join('\r\n')+'\r\n';
   const name='pses-2017-'+choice.toLowerCase()+'.csv';
   let ok=window.GCEDownloads?window.GCEDownloads.downloadText(name,result,'text/csv;charset=utf-8'):undefined;
   if(ok===undefined){const url=URL.createObjectURL(new Blob([result],{type:'text/csv;charset=utf-8'}));const a=el('a','');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);ok=true;}
   downloadOutcome=ok;showDownloadStatus();
 });
 new MutationObserver(apply).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 apply();
 fetch(source).then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(x=>{
   if(x.source_id!=='GC-0019'||x.survey_year!==2017||Object.keys(x.questions).length!==24||Object.keys(x.groups).length!==9)throw Error('Invalid source schema');
   data=x;apply();
 }).catch(()=>{loadFailed=true;apply();});
})();
