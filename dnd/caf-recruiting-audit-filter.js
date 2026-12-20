(() => {
'use strict';
const COL={recruits:[0,5,6],days:[0,4],ratios:[0,1,2,3]};
const COPY={
 en:{title:'Explore the Auditor General’s military recruiting figures',measure:'Measure',recruits:'Recruits and recruiting targets',days:'Median recruiting time',ratios:'Applications and applications per recruit',all:'Show the full original table',note:'This audit covers April 2022 to March 2025. Applications include people who did not respond, withdrew or were screened out. The ratio is applications per recruit, not the chance of being recruited. The internal target for recruiting time was 100 to 150 days. The total row is not another year. Not published does not mean zero. No employee-group breakdown is published in this table.',years:['2022-23','2023-24','2024-25','Total, April 1, 2022 to March 31, 2025']},
 fr:{title:'Explorer les données de la vérificatrice générale sur le recrutement militaire',measure:'Mesure',recruits:'Personnes recrutées et cibles de recrutement',days:'Durée médiane du recrutement',ratios:'Candidatures et candidatures par recrue',all:'Afficher le tableau original complet',note:'Cet audit couvre la période d’avril 2022 à mars 2025. Les candidatures comprennent celles des personnes qui n’ont pas répondu, se sont retirées ou ont été éliminées à la présélection. Le ratio indique le nombre de candidatures par recrue, et non la probabilité d’être recruté. La cible interne pour la durée du recrutement était de 100 à 150 jours. Le total ne correspond pas à un autre exercice. Non publié ne signifie pas zéro. Le tableau ne fournit aucune ventilation par groupe.',years:['2022-2023','2023-2024','2024-2025','Total, du 1er avril 2022 au 31 mars 2025']}
};
const make=(tag,txt)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n;};
function mount(l){
 const t=COPY[l],id='dnd-caf-recruiting-audit-'+l,root=document.getElementById('lang-'+l)?.querySelector('section[aria-labelledby="'+(l==='en'?'caf':'fac')+'"]');
 if(!root||document.getElementById(id))return;
 const links=root.querySelectorAll('a[download][href="data/caf/oag-recruiting-annual-'+l+'.csv"]');
 if(links.length!==1)return;
 const detail=links[0].closest('details'),wraps=detail?.querySelectorAll('.table-scroll[data-export-ready="true"][data-no-visual]');
 if(wraps?.length!==1)return;
 const wrap=wraps[0],tables=wrap.querySelectorAll(':scope > table');
 if(tables.length!==1)return;
 const table=tables[0],body=table.tBodies[0],header=table.tHead?.rows[0],rows=Array.from(body?.rows??[]);
 if(table.tHead?.rows.length!==1||table.tBodies.length!==1||header.cells.length!==7||rows.length!==4||rows.some((r,i)=>r.cells.length!==7||r.cells[0].tagName!=='TH'||r.cells[0].textContent.trim()!==t.years[i]))return;
 if(rows[3].cells[4].textContent.trim()!==(l==='en'?'Not published':'Non publié'))return;
 const cells=[header,...rows].map(r=>Array.from(r.cells,c=>({c,hidden:c.hidden})));
 const host=make('div'),h=make('h4',t.title);host.id=id;h.id=id+'-heading';host.setAttribute('role','region');host.setAttribute('aria-labelledby',h.id);
 const control=make('select');control.id=id+'-measure';for(const k of Object.keys(COL)){const opt=make('option',t[k]);opt.value=k;control.append(opt);}
 const lbl=make('label',t.measure+' ');lbl.htmlFor=control.id;lbl.append(control);
 const restore=make('input');restore.type='checkbox';restore.id=id+'-all';
 const all=make('label',t.all+' ');all.htmlFor=restore.id;all.append(restore);
 function paint(){const full=restore.checked;const keys=COL[control.value];for(const row of cells)row.forEach(({c,hidden},i)=>c.hidden=hidden||(!full&&!keys.includes(i)));lbl.hidden=full;}
 control.addEventListener('change',paint);restore.addEventListener('change',paint);
 host.append(h,make('p',t.note),lbl,document.createTextNode(' '),all);wrap.before(host);paint();
}
const init=()=>Object.keys(COPY).forEach(mount);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
