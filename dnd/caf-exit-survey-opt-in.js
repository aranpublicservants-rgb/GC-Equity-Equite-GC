(() => {
'use strict';
const cfg={
 en:{heading:'Chart: reasons for voluntarily leaving (2013–2017)',control:'Show the chart',note:'Reasons reported by members who were voluntarily leaving. The percentages do not add to 100%. The publisher does not give respondent counts, a response rate or a denominator. This is not a measure of all departures or of intentions to leave.',heads:['Reason','Percentage']},
 fr:{heading:'Graphique : motifs de départ volontaire (2013 à 2017)',control:'Afficher le graphique',note:'Motifs déclarés par les militaires qui quittaient volontairement les FAC. Les pourcentages ne totalisent pas 100 %. La source ne fournit ni le nombre de répondants, ni le taux de réponse, ni le dénominateur. Ces chiffres ne mesurent ni l’ensemble des départs ni les intentions de départ.',heads:['Motif','Pourcentage']}
};
const n=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
function mount(lang){
 const c=cfg[lang],id='dnd-caf-exit-chart-'+lang;
 const root=document.getElementById('lang-'+lang)?.querySelector('section[aria-labelledby="'+(lang==='en'?'caf':'fac')+'"]');
 if(!root||document.getElementById(id))return;
 const links=root.querySelectorAll('a[download][href="data/caf/exit-'+lang+'.csv"]');
 if(links.length!==1)return;
 const detail=links[0].closest('details'),tables=detail?.querySelectorAll('.table-scroll[data-no-visual][data-export-ready="true"] > table');
 if(tables?.length!==1)return;
 const table=tables[0],heads=Array.from(table.tHead?.rows[0]?.cells??[]).map(x=>x.textContent.trim()),rows=Array.from(table.tBodies[0]?.rows??[]);
 if(table.tHead?.rows.length!==1||table.tBodies.length!==1||heads.length!==2||heads.some((x,i)=>x!==c.heads[i])||rows.length!==14)return;
 const labels=new Set();
 const data=rows.map(r=>{
  if(r.cells.length!==2||r.cells[0].getAttribute('scope')!=='row')return null;
  const reason=r.cells[0].textContent.trim(),pct=r.cells[1].textContent.trim();
  if(!reason||labels.has(reason)||!/^\d{1,3}([.,]\d+)?\s*%$/.test(pct))return null;
  const val=Number(pct.replace(',','.').replace(/\s*%$/,''));
  if(val<0||val>100)return null;
  labels.add(reason);return {reason,pct,val};
 });
 if(data.some(x=>!x))return;
 const wrap=n('div');wrap.id=id;
 const select=n('input');select.type='checkbox';select.id=id+'-toggle';
 const label=n('label',c.control+' ');label.htmlFor=select.id;label.append(select);
 const figure=n('figure');figure.id=id+'-figure';figure.hidden=true;figure.style.marginInline='0';
 const title=n('figcaption',c.heading);title.id=id+'-caption';figure.setAttribute('aria-labelledby',title.id);
 const note=n('p',c.note);note.id=id+'-note';figure.setAttribute('aria-describedby',note.id);
 select.setAttribute('aria-controls',figure.id);
 const items=n('ul');items.style.paddingInlineStart='1.5rem';
 for(const {reason,pct,val} of data){
  const li=n('li',reason+' · '+pct),track=n('div'),bar=n('div');
  track.setAttribute('aria-hidden','true');track.style.cssText='block-size:.3rem;margin-block:.15rem .5rem;border:1px solid currentColor;max-inline-size:36rem;';
  bar.style.cssText='block-size:100%;background:currentColor;';bar.style.inlineSize=val+'%';
  track.append(bar);li.append(track);items.append(li);
 }
 figure.append(title,note,items);wrap.append(label,figure);
 select.addEventListener('change',()=>{figure.hidden=!select.checked;});
 table.parentElement.before(wrap);
}
const init=()=>Object.keys(cfg).forEach(mount);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
