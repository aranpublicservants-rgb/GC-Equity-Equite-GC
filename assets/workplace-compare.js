/* Read the same 2024 PSES cells as the existing workplace-barriers comparison. */
(()=>{'use strict';
const script=document.currentScript,base=new URL('../',script.src);
const page=location.pathname.slice(base.pathname.length).replace(/index\.html$/,'');
const recourse=page==='recourse/',mount=recourse?document.querySelector('#decisions .wrap'):document.querySelector('#compare');
if(!mount||!['recourse/','duty-to-accommodate/'].includes(page))return;
const panel=mount.querySelector('#compare-workplace-results')||document.createElement('section');
panel.id='compare-workplace-results';panel.className='gce-local-comparison';
if(!panel.isConnected)mount.append(panel);
const source=new URL('barrier-comparisons/pses-2024-organization-source-cells.csv',base);
const lang=()=>document.documentElement.lang.startsWith('fr')?'fr':'en';
const t=(en,fr)=>lang()==='fr'?fr:en;
const el=(type,text)=>{const n=document.createElement(type);if(text!=null)n.textContent=text;return n;};
const state={measure:recourse?'Q72':'Q86',org:['Indigenous Services Canada','Fisheries and Oceans Canada']};
const metrics={
 Q72:['Satisfaction with how workplace racism concerns or complaints are resolved (Q72)','Satisfaction à l’égard du règlement des préoccupations ou plaintes de racisme au travail (Q72)'],
 Q86:['At least one requested accommodation put in place (Q86)','Au moins une mesure d’adaptation demandée a été mise en place (Q86)'],
 Q87:['Satisfied with measures put in place (Q87)','Satisfaction à l’égard des mesures mises en place (Q87)'],
 Q88:['Comfortable requesting accommodation from an immediate supervisor (Q88)','À l’aise de demander une mesure d’adaptation à son supérieur immédiat (Q88)']
};
const title=()=>recourse?t('Compare survey results on racism complaint resolution','Comparer les résultats du sondage sur le règlement des plaintes de racisme'):t('Compare accommodation results side by side','Comparer les résultats d’adaptation côte à côte');
function parse(csv){
 const arr=[];let row=[],field='',quoted=false;
 for(let i=0;i<csv.length;i++){const c=csv[i];if(c==='"'){if(quoted&&csv[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}
 else if(!quoted&&c===','){row.push(field);field='';}
 else if(!quoted&&c==='\n'){row.push(field);field='';arr.push(row);row=[];}
 else if(c!=='\r'||quoted)field+=c;}
 if(field||row.length){row.push(field);arr.push(row);}
 const h=arr.shift();h[0]=h[0].replace(/^\uFEFF/,'');
 return arr.filter(r=>r.length===h.length).map(r=>Object.fromEntries(h.map((x,i)=>[x,r[i]])));
}
const css=el('style','.gce-local-comparison{border-block-start:2px solid #b23844;padding-block:1rem;margin-block:1.3rem;min-width:0;max-width:100%;scroll-margin-block-start:6rem}.gce-local-comparison .gce-local-pick{display:grid;gap:.65rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr))}.gce-local-comparison label{display:grid;min-width:0;gap:.25rem}.gce-local-comparison select{width:100%;min-width:0;font:inherit;padding:.32rem}.gce-local-comparison .gce-local-results{display:grid;gap:.5rem}.gce-local-comparison meter{display:block;width:100%;height:.9rem;accent-color:#2d6099}.gce-local-comparison meter::-webkit-meter-optimum-value{background:#2d6099}.gce-local-comparison meter::-moz-meter-bar{background:#2d6099}.gce-local-comparison .gce-local-row{min-width:0;padding:.55rem;border:1px solid #a8bfd4;border-radius:.4rem}.gce-local-comparison button{font:inherit;margin:.5rem 0;padding:.35rem .55rem;cursor:pointer}');
document.head.append(css);
function render(records){
 panel.replaceChildren(el('h3',title()));
 panel.append(el('p',recourse?t('2024 Public Service Employee Survey. This question was conditional. The results describe survey responses, not complaint counts, case outcomes or filing advice.','Sondage auprès des fonctionnaires fédéraux de 2024. Cette question était conditionnelle. Les résultats ne sont ni des nombres de plaintes, ni des décisions, ni des conseils pour déposer un recours.'):t('2024 Public Service Employee Survey. Choose the same question for both employers. The questions can have different groups of respondents.','Sondage auprès des fonctionnaires fédéraux de 2024. Comparez les deux employeurs sur la même question. Les populations interrogées peuvent différer selon la question.')));
 const controls=el('div');controls.className='gce-local-pick';panel.append(controls);
 const view=el('div');view.className='gce-local-results';view.setAttribute('aria-live','polite');
 const name=r=>t(r.organization,r.organization_fr);
 const select=(label,opts,current,change)=>{
  const lab=el('label',label),s=el('select');lab.append(s);controls.append(lab);
  opts.forEach(([id,label])=>{const o=el('option',label);o.value=id;s.append(o);});s.value=current;
  s.addEventListener('change',()=>{change(s.value);update();});
 };
 if(!recourse)select(t('Survey question','Question du sondage'),Object.keys(metrics).filter(k=>k!=='Q72').map(k=>[k,t(...metrics[k])]),state.measure,v=>{state.measure=v;});
 for(let i=0;i<2;i++)select(t('Organization ','Organisation ')+(i+1),records.map(r=>[r.organization,name(r)]).sort((a,b)=>a[1].localeCompare(b[1],lang())),state.org[i],v=>{state.org[i]=v;});
 panel.append(view);
 const download=el('button',t('Download comparison (CSV)','Télécharger la comparaison (CSV)'));download.type='button';panel.append(download);
 const link=el('a',t('Source data (CSV)','Données sources (CSV)'));link.href=source.href;const p=el('p');p.append(link);panel.append(p);
 const numbers=()=>state.org.map(id=>records.find(r=>r.organization===id)).filter(Boolean);
 function update(){
  view.replaceChildren(el('h4',t(...metrics[state.measure])));
  for(const r of numbers()){
   const raw=r[state.measure],n=r[state.measure+'_n'],missing=raw===''||!Number.isFinite(Number(raw));
   const row=el('div');row.className='gce-local-row';row.append(el('strong',name(r)));
   row.append(el('div',missing?t('Not published','Non publié'):Number(raw).toLocaleString(lang())+t('%',' %')));
   if(!missing){const meter=el('meter');meter.min=0;meter.max=100;meter.value=Number(raw);meter.setAttribute('aria-hidden','true');row.append(meter);}
   if(n)row.append(el('small',t('Published responses (rounded): ','Réponses publiées (nombre arrondi) : ')+n));
   view.append(row);
  }
 }
 download.addEventListener('click',()=>{
  const quote=x=>'"'+String(x??'').replaceAll('"','""')+'"';
  const rows=[[t('Organization','Organisation'),t('Question','Question'),t('Published percent','Pourcentage publié'),t('Published responses (rounded)','Réponses publiées (nombre arrondi)')],...numbers().map(r=>[name(r),state.measure,r[state.measure]==='X'?'':r[state.measure],r[state.measure+'_n']])];
  const a=el('a');a.download='pses-2024-'+state.measure.toLowerCase()+'-'+lang()+'.csv';a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
 });update();
}
fetch(source).then(r=>{if(!r.ok)throw Error();return r.text();}).then(csv=>{
 const rows=parse(csv).filter(r=>r.period==='2024'&&r.organization);
 render(rows);new MutationObserver(()=>render(rows)).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}).catch(()=>{if(panel.hasChildNodes())return;panel.append(el('h3',title()));const a=el('a',t('Open the published comparison tables','Consulter les tableaux comparatifs publiés'));a.href=new URL('barrier-comparisons/?lang='+lang()+'#'+lang()+'-'+(recourse?'q72':'q86'),base).href;panel.append(a);});
})();
