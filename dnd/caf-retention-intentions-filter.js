(() => {
'use strict';
const specs=[['regular',12],['reserve',14]];
const copies={
 en:{title:'Why some members intended to leave (2019)',component:'Military component',regular:'Regular Force',reserve:'Primary Reserve',both:'Show both original tables',note:'These 2019 surveys asked serving members why they intended to leave. They do not measure actual departures. The components and reasons are reported differently and should not be compared directly. The source does not publish the respondent count, response rate or denominator for these percentages.',status:n=>n+' published reasons shown.'},
 fr:{title:'Pourquoi certains membres comptaient partir (2019)',component:'Composante militaire',regular:'Force régulière',reserve:'Première réserve',both:'Afficher les deux tableaux d’origine',note:'Ces sondages de 2019 demandaient aux membres en service pourquoi ils comptaient partir. Ils ne mesurent pas les départs réels. Les composantes et les motifs sont présentés différemment et ne se comparent pas directement. La source ne publie pas le nombre de répondants, le taux de réponse ni le dénominateur de ces pourcentages.',status:n=>n+' motifs publiés affichés.'}
};
const n=(tag,txt)=>{const a=document.createElement(tag);if(txt!==undefined)a.textContent=txt;return a;};
function mount(lang){
 const t=copies[lang],id='dnd-caf-retention-intentions-'+lang;
 const section=document.getElementById('lang-'+lang)?.querySelector('section[aria-labelledby="'+(lang==='en'?'caf':'fac')+'"]');
 if(!section||document.getElementById(id))return;
 const items=specs.map(([key,count])=>{
  const links=section.querySelectorAll('a[download][href="data/caf/retention-'+key+'-'+lang+'.csv"]');
  if(links.length!==1)return null;
  const d=links[0].closest('details'),tables=d?.querySelectorAll('.table-scroll[data-export-ready="true"][data-no-visual] > table');
  if(!d||tables?.length!==1)return null;
  const tab=tables[0],rows=tab.tBodies[0]?.rows;
  if(tab.tHead?.rows.length!==1||tab.tHead.rows[0].cells.length!==2||tab.tBodies.length!==1||rows?.length!==count||Array.from(rows).some(row=>row.cells.length!==2))return null;
  return {key,count,d,hidden:d.hidden,opened:d.open};
 });
 if(items.some(x=>!x)||items[0].d===items[1].d||items[0].d.parentElement!==items[1].d.parentElement)return;
 const host=n('div'),title=n('h4',t.title);host.id=id;title.id=id+'-title';
 host.setAttribute('role','region');host.setAttribute('aria-labelledby',title.id);
 const label=n('label',t.component+' '),select=n('select');
 for(const [key] of specs){const opt=n('option',t[key]);opt.value=key;select.append(opt);}
 label.append(select);
 const restore=n('input');restore.type='checkbox';restore.id=id+'-both';
 const restoreLabel=n('label',t.both+' ');restoreLabel.htmlFor=restore.id;restoreLabel.append(restore);
 const status=n('p');status.setAttribute('role','status');
 function paint(){
  const all=restore.checked;const current=items.find(x=>x.key===select.value);
  for(const x of items){x.d.hidden=all?x.hidden:x!==current;x.d.open=all?x.opened:x===current;}
  label.hidden=all;status.textContent=all?'':t.status(current.count);
 }
 select.addEventListener('change',paint);restore.addEventListener('change',paint);
 host.append(title,n('p',t.note),label,document.createTextNode(' '),restoreLabel,status);
 const [a,b]=items.map(x=>x.d),first=a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING?a:b;
 first.before(host);paint();
}
const init=()=>Object.keys(copies).forEach(mount);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
