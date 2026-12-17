/* Public Service Employee Survey page. Shows published cells only; nothing is estimated. */
(function(){
'use strict';
const BASE=new URL('.',document.currentScript.src),ROOT=new URL('../',BASE);
const $=id=>document.getElementById(id);
const fr=()=>document.documentElement.lang.toLowerCase().startsWith('fr');
const T={
title:['Public Service Employee Survey','Sondage auprès des fonctionnaires fédéraux'],
lede:['Published results over time, by employee group, by branch, and by branch and employee group.','Résultats publiés au fil du temps, par groupe d’employés, par direction, et par direction et groupe d’employés.'],
org:['Organization','Organisme'],question:['Survey question','Question du sondage'],measure:['Result shown (2024 sections)','Résultat affiché (sections de 2024)'],
loading:['Loading results…','Chargement des résultats…'],history:['Results over time','Résultats au fil du temps'],group:['Employee group','Groupe d’employés'],
groups:['2024 results by employee group','Résultats de 2024 par groupe d’employés'],family:['Groups shown','Groupes affichés'],
branches:['2024 results by branch','Résultats de 2024 par direction'],sub:['Include smaller units inside each branch','Inclure les unités plus petites de chaque direction'],
bg:['2024 branch results by employee group','Résultats de 2024 par direction et groupe d’employés'],
read:['How to read these results, and sources','Comment lire ces résultats, et sources'],
r1:['Percentages are copied from the Treasury Board of Canada Secretariat open data. Response counts are shown as published.','Les pourcentages sont tirés des données ouvertes du Secrétariat du Conseil du Trésor du Canada. Les nombres de réponses sont indiqués tels que publiés.'],
r2:['“Suppressed” and “Not published” are not zero. This page does not estimate or rebuild them.','« Supprimé » et « Non publié » ne signifient pas zéro. Cette page ne les estime pas et ne les reconstitue pas.'],
r3:['A difference in percentage points describes two published results. It does not show a cause or statistical significance.','Un écart en points de pourcentage décrit deux résultats publiés. Il ne démontre ni une cause ni une signification statistique.'],
r4:['Employee group definitions and some labels changed between survey years. History follows a question only where its wording stayed the same.','Les définitions des groupes et certaines appellations ont changé d’un cycle à l’autre. L’historique ne suit une question que si son libellé est resté le même.'],
r5:['Branch results by employee group are published for fewer organizations and groups than organization results.','Les résultats par direction et par groupe sont publiés pour moins d’organismes et de groupes que les résultats par organisme.'],
src:['2024 Public Service Employee Survey open data','Données ouvertes du Sondage auprès des fonctionnaires fédéraux de 2024'],
srcMethod2020:['Download the original 2020 survey documentation (XLSX)','Télécharger la documentation originale du sondage de 2020 (XLSX)'],
srcMethod:['Read the original 2024 survey questions and response options','Consulter les questions et les choix de réponse du sondage original de 2024'],
organizationComparison:['Compare published organization results for this 2024 question','Comparer les résultats de 2024 publiés par organisme pour cette question'],organizationComparisonNote:['This opens a separate comparison of overall organization results. It does not carry over your employee group, branch or response filters.','Ce lien ouvre une comparaison distincte des résultats globaux par organisme. Elle ne reprend pas vos filtres de groupe d’employés, de direction ou de réponse.'],
more1:['Find an organization’s profile','Trouver le profil d’un organisme'],more2:['Compare barriers','Comparer les obstacles'],
all:['All employees','Tous les employés'],ps:['Public service','Fonction publique'],positive:['Positive answers','Réponses positives'],negative:['Negative answers','Réponses négatives'],
x:['Suppressed','Supprimé'],np:['Not published','Non publié'],year:['Survey year','Année du sondage'],result:['Result (%)','Résultat (%)'],n:['Responses','Réponses'],
psres:['Public service (%)','Fonction publique (%)'],label:['Group as published that year','Groupe tel que publié cette année-là'],
dl:['Download these rows (CSV)','Télécharger ces lignes (CSV)'],grp:['Group','Groupe'],diff:['Difference from all employees (points)','Écart avec tous les employés (points)'],
unit:['Branch or unit','Direction ou unité'],diffo:['Difference from organization (points)','Écart avec l’organisme (points)'],whole:['Whole organization','Ensemble de l’organisme'],
pickorg:['Choose an organization above to see its branches.','Choisissez un organisme ci-dessus pour voir ses directions.'],
nounits:['No branch results are published for this organization.','Aucun résultat par direction n’est publié pour cet organisme.'],
nobg:['No branch results by employee group are published for this organization.','Aucun résultat par direction et par groupe n’est publié pour cet organisme.'],
nohistq:['This question is not followed over time. Questions marked “history” in the question list are.','Cette question n’est pas suivie au fil du temps. Les questions marquées « historique » dans la liste le sont.'],
nohist:['No history is published here for this choice.','Aucun historique n’est publié ici pour ce choix.'],
hist:['history','historique'],failed:['The results could not be loaded. Reload the page to try again.','Impossible de charger les résultats. Rechargez la page pour réessayer.'],
nogroup:['No group results are published for this organization.','Aucun résultat par groupe n’est publié pour cet organisme.'],
f_all:['All groups','Tous les groupes'],f_women:['Women and gender','Femmes et genre'],f_indigenous:['Indigenous peoples','Peuples autochtones'],f_disability:['Persons with disabilities','Personnes en situation de handicap'],f_racialized:['Racialized groups','Groupes racisés'],f_2slgbtqia:['2SLGBTQIA+','2ELGBTQIA+'],f_combined:['Combined groups and leadership','Groupes combinés et direction'],f_exec_neutral:['Executive groups: published neutral responses','Groupes de cadres : réponses neutres publiées'],
gaps:['Biggest gaps','Écarts les plus grands'],
gapsnote:['Groups and branches whose 2024 result is furthest from the result for the whole organization, in percentage points. Check the response count: small counts can swing widely. A gap does not show a cause or statistical significance.','Groupes et directions dont le résultat de 2024 s’éloigne le plus du résultat de l’ensemble de l’organisme, en points de pourcentage. Vérifiez le nombre de réponses : les petits nombres peuvent varier beaucoup. Un écart ne démontre ni une cause ni une signification statistique.'],
who:['Group or branch','Groupe ou direction'],kind:['Type','Genre'],k_group:['Employee group','Groupe d’employés'],k_unit:['Branch, all employees','Direction, tous les employés'],k_both:['Group within a branch','Groupe dans une direction'],
orgres:['Whole organization (%)','Ensemble de l’organisme (%)'],gapcol:['Gap (points)','Écart (points)'],
nogaps:['No gaps can be ranked for this choice because the results are suppressed or not published.','Aucun écart ne peut être classé pour ce choix, car les résultats sont supprimés ou non publiés.'],
shown:['The table shows the 20 largest gaps. The download has every ranked row:','Le tableau montre les 20 écarts les plus grands. Le fichier téléchargé contient toutes les lignes classées :'],
cmp:['Comparison group','Groupe de comparaison'],gap:['Difference between the two groups (points)','Écart entre les deux groupes (points)']};
const t=k=>T[k][fr()?1:0];
const L=(en,f)=>fr()?f:en;
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined&&text!==null)e.textContent=text;if(cls)e.className=cls;return e;};
const isNum=v=>typeof v==='number'&&v!==9999;
const show=v=>v==='X'?t('x'):isNum(v)?String(v):t('np');
const signed=(a,b)=>isNum(a)&&isNum(b)?(a-b>0?'+':'')+(a-b):'–';
const cache={};
function load(path){return cache[path]||(cache[path]=fetch(new URL(path,ROOT)).then(async r=>{if(!r.ok)throw Error(r.status);const b=new Uint8Array(await r.arrayBuffer());
 if(b[0]===0x1f&&b[1]===0x8b)return JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
 return JSON.parse(new TextDecoder().decode(b));}).catch(e=>{delete cache[path];throw e;}));}
const data=n=>load('public-service-employee-survey/data/'+n);
let meta,state={org:'00',q:'Q12',m:'',h:'',family:'all',bg:'Indigenous',sub:false},run=0;
const params=new URLSearchParams(location.search);
for(const k of ['org','q','m','h','family','bg'])if(params.get(k))state[k]=params.get(k);
state.sub=params.get('sub')==='1';
const org=()=>meta.orgs.find(o=>o.id===state.org);
const question=()=>meta.questions.find(q=>q.id===state.q);
const orgName=()=>state.org==='00'?t('ps'):L(org().en,org().fr);
function options(sel,list,value){sel.replaceChildren(...list.map(([v,label])=>{const o=el('option',label);o.value=v;return o;}));sel.value=value;if(sel.selectedIndex<0)sel.selectedIndex=0;return sel.value;}
function measures(q,cell){const list=[];
 // Positive and negative totals are offered only where the publisher labels them (not for yes/no questions).
 if(q.scale&&(!cell||isNum(cell[7])))list.push(['pos',t('positive')]);if(q.scale&&(!cell||isNum(cell[8])))list.push(['neg',t('negative')]);
 (fr()?q.af:q.a).forEach((a,i)=>list.push(['a'+i,a]));return list;}
const index=m=>m==='pos'?7:m==='neg'?8:Number(m.slice(1));
const measureName=()=>{const o=$('measure').selectedOptions[0];return o?o.textContent:'';};
let downloadOutcome=null;
function downloadStatusText(ok){return window.GCEDownloads?window.GCEDownloads.statusText(ok?'downloadStarted':'downloadFailed',fr()?'fr':'en'):L(ok?'Download started.':'The download could not start.',ok?'Téléchargement commencé.':'Le téléchargement n’a pas pu commencer.');}
function csv(name,head,rows,status){const q=v=>{let s=String(v??'');if(/^[=@\t\r]/.test(s)||/^[+-](?![\d.]+$)/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const text='\ufeff'+[head,...rows].map(r=>r.map(q).join(',')).join('\r\n'),file=name+'.csv';
 let ok=window.GCEDownloads?window.GCEDownloads.downloadText(file,text,'text/csv;charset=utf-8'):undefined;
 if(ok===undefined){try{const u=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
  const a=el('a');a.href=u;a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);ok=true;}catch{ok=false;}}
 downloadOutcome={file,ok};if(status)status.textContent=downloadStatusText(ok);}
function table(caption,head,rows,opts){const wrap=el('div',null,'scroll');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',caption);
 const tb=el('table');tb.append(el('caption',caption));const th=el('thead'),hr=el('tr');head.forEach(h=>{const c=el('th',h);c.scope='col';hr.append(c);});th.append(hr);tb.append(th);
 const body=el('tbody');rows.forEach((r,ri)=>{const tr=el('tr',null,opts?.ref?.(ri)?'ref':'');r.forEach((v,i)=>{const c=el(i===0?'th':'td',v);if(i===0)c.scope='row';
  if(i>0&&/^([+-]?\d+|–)$/.test(v))c.className='n';
  if(i===opts?.bar){c.className='barcell';const val=opts.values[ri];if(isNum(val)){const b=el('span',null,'bar');b.style.width=val+'%';b.setAttribute('aria-hidden','true');c.append(b);}}
  tr.append(c);});body.append(tr);});tb.append(body);wrap.append(tb);return wrap;}
function output(host,caption,head,rows,opts,file){const btn=el('button',t('dl'),'gcw-btn');btn.type='button';btn.setAttribute('aria-label',t('dl')+': '+caption);
 const status=el('span',downloadOutcome?.file===file+'.csv'?downloadStatusText(downloadOutcome.ok):'','gce-download-status');status.setAttribute('role','status');
 btn.onclick=()=>csv(file,[L('Organization','Organisme'),L('Question','Question'),L('Measure','Mesure'),...head],rows.map(r=>[orgName(),opts.question,opts.measure,...r]),status);
 host.replaceChildren(table(caption,head,rows,opts),el('p'));host.lastChild.append(btn,' ',status);}
const say=(host,text)=>host.replaceChildren(el('p',text));

async function history(token){
 const host=$('history-out'),ps=await data('history-public-service.json'),o=org(),info=ps.questions[state.q];
 let own=null,grp=null;
 if(state.org!=='00'&&o.history){[own,grp]=await Promise.all([load('assets/department-survey-trends/'+o.history+'.json'),load('assets/department-group-trends/'+o.history+'.json').catch(()=>null)]);}
 if(token!==run)return;
 const names=state.org==='00'?[...new Set(Object.keys(ps.groups).map(k=>k.split('|')[0]))]:(grp?.groups||[]).map(g=>g.group);
 state.h=options($('hgroup'),[['',t('all')],...names.map(n=>[n,fr()?(ps.groupLabels[n]?.fr||n):n])],state.h);
 if(!info)return say(host,t('nohistq'));
 const key=state.h+'|'+state.q;
 const whole=state.h?ps.groups[key]:ps.all[state.q];
 let values=whole,published=ps.groupLabels[state.h]?.published;
 if(state.org!=='00'){const g=state.h?grp?.groups.find(x=>x.group===state.h):null;values=(state.h?g?.rows:own?.rows)?.find(r=>r.q===state.q)?.values;published=g?.published;}
 if(!values||!Object.keys(values).length)return say(host,t('nohist'));
 const years=[...new Set([...Object.keys(values),...Object.keys(whole||{})])].sort();
 const what=info.field==='ANSWER1'?(fr()?question().af:question().a)[0]:info.field==='NEGATIVE'?t('negative'):t('positive');
 const val=(s,y)=>{const c=s?.[y];if(!c)return null;return c[0]===''||c[0]==='9999'?null:isNaN(Number(c[0]))?'X':Number(c[0]);};
 const compare=state.org!=='00';
 const head=[t('year'),t('result'),t('n'),...(compare?[t('psres')]:[]),...(state.h?[t('label')]:[])];
 const rows=years.map(y=>[y,show(val(values,y)),values[y]?.[1]||'–',...(compare?[show(val(whole,y))]:[]),...(state.h?[published?.[y]?.[fr()?1:0]||'–']:[])]);
 const cap=orgName()+' · '+(state.h?(fr()?ps.groupLabels[state.h].fr:state.h):t('all'))+' · '+what+' (%)';
 output(host,cap,head,rows,{question:L(info.en,info.fr),measure:what},'pses-history-'+state.org+'-'+state.q);
 host.prepend(chart(years,years.map(y=>val(values,y)),compare?years.map(y=>val(whole,y)):null,cap),el('p',L(info.en,info.fr),'q'));
}
function chart(years,a,b,label){const NS='http://www.w3.org/2000/svg',s=document.createElementNS(NS,'svg');const W=window.innerWidth<620?400:760;s.setAttribute('viewBox','0 0 '+W+' 270');s.setAttribute('role','img');
 s.setAttribute('aria-label',label+'. '+years.map((y,i)=>y+': '+show(a[i])).join('; '));
 const add=(tag,at,text)=>{const e=document.createElementNS(NS,tag);for(const k in at)e.setAttribute(k,at[k]);if(text!==undefined)e.textContent=text;s.append(e);return e;};
 const x=i=>60+(years.length<2?(W-100)/2:i*(W-90)/(years.length-1)),y=v=>220-v*1.9;
 [0,25,50,75,100].forEach(v=>{add('line',{x1:45,x2:W-20,y1:y(v),y2:y(v),stroke:'currentColor','stroke-opacity':.18});add('text',{x:38,y:y(v)+4,'text-anchor':'end'},v+'%');});
 years.forEach((yr,i)=>add('text',{x:x(i),y:W<600&&years.length>5&&i%2?260:242,'text-anchor':'middle'},yr));
 const line=(vals,colour,dash,labels)=>{let prev=null;vals.forEach((v,i)=>{if(!isNum(v)){prev=null;return;}if(prev!==null)add('line',{x1:x(prev),y1:y(vals[prev]),x2:x(i),y2:y(v),stroke:colour,'stroke-width':2.5,'stroke-dasharray':dash});
  add('circle',{cx:x(i),cy:y(v),r:4,fill:colour});if(labels)add('text',{x:x(i),y:y(v)-9,'text-anchor':'middle'},v+'%');prev=i;});};
 if(b)line(b,'#8a8a8a','6 4',false);line(a,'#3a78b8','',true);
 const box=document.createElement('div');box.append(s);
 if(b)box.append(el('p',L('Solid line: ','Ligne pleine : ')+orgName()+'. '+L('Dashed line: public service.','Ligne pointillée : fonction publique.')));
 return box;}

async function byExecutiveNeutral(token){
 const host=$('groups-out');
 host.setAttribute('data-no-visual','');
 const q=question(), qid=state.q, oid=state.org;
 const error=L('The executive results could not be loaded. Change the selected group and try again.','Impossible de charger les résultats des cadres. Changez de groupe et réessayez.');
 say(host,t('loading'));
 let store;
 try{store=await data('executive-neutral-2024.json');}catch(e){if(token===run)say(host,error);return;}
 if(token!==run)return;
 const groups=[
  L('Racialized executives','Cadres racisés'),
  L('Non-racialized executives','Cadres non racisés')
 ];
 const measure=L('Published neutral or middle response','Réponse neutre ou du milieu selon les résultats publiés');
 const note=L(
  'This table uses the selected organization and question. It shows the publisher’s separate neutral percentage, not the raw percentage for answer option 3. The response control above does not change this table. Response counts are rounded counts of people who answered the question, not counts of neutral answers or exact bases for the percentages. A published 0% can be rounded and does not mean no one chose that answer.',
  'Ce tableau correspond à l’organisme et à la question sélectionnés. Il présente le pourcentage distinct de réponses neutres publié par la source, et non le pourcentage brut du choix de réponse 3. Le choix de réponse ci-dessus ne modifie pas ce tableau. Les nombres indiquent, après arrondissement, combien de personnes ont répondu à la question. Ils ne correspondent ni au nombre de réponses neutres ni aux bases exactes des pourcentages. Une valeur publiée de 0 % peut être arrondie et ne veut pas dire que personne n’a choisi cette réponse.'
 );
 const cells=store.rows[oid]?.[qid], title=L(q.en,q.fr);
 if(!store.questions.includes(qid)){
  say(host,L('The publisher did not define a neutral response for this question.','La source ne définit pas de réponse neutre pour cette question.'));
 }else if(!cells){
  say(host,L('No executive neutral result was published for this organization and question.','Aucun résultat neutre pour les cadres n’a été publié pour cet organisme et cette question.'));
 }else{
  const rows=groups.map((g,i)=>[g,show(cells[i]?.[0]),show(cells[i]?.[1])]);
  const responses=L('Rounded response count','Nombre arrondi de réponses');
  output(host,orgName()+' · '+measure+' (%)',[t('grp'),t('result'),responses],rows,
   {question:title,measure},'pses-2024-executive-neutral-'+oid+'-'+qid);
 }
 const link=el('a',L('Treasury Board source data and documentation','Données et documentation du Conseil du Trésor'));
 link.href=L('https://open.canada.ca/data/en/dataset/','https://ouvert.canada.ca/data/fr/dataset/')+'7f625e97-9d02-4c12-a756-1ddebb50e69f';
 const source=el('p');source.append(link);
 host.prepend(el('p',title,'q'),el('p',note));host.append(source);
}

function byGroup(file,token){
 if(state.family==='exec-neutral')return byExecutiveNeutral(token);
 $('groups-out').removeAttribute('data-no-visual');
 const host=$('groups-out'),m=index(state.m),qi=meta.questions.findIndex(q=>q.id===state.q),total=file.all['']?.[qi]?.[m];
 const list=meta.groups.filter(g=>file.groups[g.id]&&(state.family==='all'||g.family===state.family));
 if(!list.length)return say(host,t('nogroup'));
 const cells=[file.all['']?.[qi],...list.map(g=>file.groups[g.id][qi])],values=cells.map(c=>c?.[m]);
 const names=[t('all'),...list.map(g=>L(g.id,g.fr))];
 const rows=cells.map((c,i)=>[names[i],show(values[i]),c?show(c[9]):'–',i?signed(values[i],total):'–']);
 output(host,orgName()+' · '+measureName()+' (%)',[t('grp'),t('result'),t('n'),t('diff')],rows,{bar:1,values,ref:i=>i===0,question:L(question().en,question().fr),measure:measureName()},'pses-2024-groups-'+state.org+'-'+state.q);
 host.prepend(el('p',L(question().en,question().fr),'q'));
}
// Ranks published results against the whole-organization result for the same question and answer.
const PAIRS=[['Indigenous','Indigenous'],['Woman','Woman'],['Persons with disability','Person with disability'],['Racialized','Racialized'],['Black','Black'],['2SLBGTQIA+','2SLGBTQIA+']];
async function gaps(file,token){
 const host=$('gaps-out'),m=index(state.m),qi=meta.questions.findIndex(q=>q.id===state.q),total=file.all['']?.[qi]?.[m],found=[];
 const add=(who,kind,v,n)=>{if(isNum(v)&&isNum(total))found.push({who,kind,v,n,d:v-total});};
 meta.groups.forEach(g=>{const c=file.groups[g.id]?.[qi];if(c)add(L(g.id,g.fr),t('k_group'),c[m],c[9]);});
 // Unit 999 is the publisher's "I cannot find my organizational unit" answer, not a branch.
 file.units.filter(u=>!u[0].includes('.')&&u[0]!=='999').forEach(u=>{const c=file.all[u[0]]?.[qi];if(c)add(L(u[1],u[2]),t('k_unit'),c[m],c[9]);});
 const bo=state.org==='00'?null:meta.branchOrgs.find(d=>Number(d.id)===Number(state.org));
 if(bo){const rows=await load('data/pses-2024-branches/'+bo.id+'.json.gz');if(token!==run)return;
  const q=meta.branchQuestions.indexOf(state.q),col=state.m==='pos'?10:state.m==='neg'?12:3+m;
  const wanted=new Map(PAIRS.map(([cat,en])=>{const i=meta.branchGroups.findIndex(g=>g.category===cat&&g.en===en);return [i,meta.branchGroups[i]];}));
  const names=new Map(bo.branches.map(b=>[String(b[0]),L(b[1],b[2])]));
  rows.forEach(r=>{const g=wanted.get(r[1]),name=names.get(String(r[0]));if(r[2]===q&&g&&name&&String(r[0])!=='999')add(L(g.en,g.fr)+' · '+name,t('k_both'),r[col],r[15]);});}
 if(!found.length)return say(host,t('nogaps'));
 found.sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)||(b.n||0)-(a.n||0)||a.who.localeCompare(b.who,fr()?'fr':'en'));
 const head=[t('who'),t('kind'),t('result'),t('n'),t('orgres'),t('gapcol')];
 const rows=found.map(f=>[f.who,f.kind,String(f.v),isNum(f.n)?String(f.n):'–',String(total),(f.d>0?'+':'')+f.d]);
 const cap=orgName()+' · '+measureName()+' (%)';
 const info={question:L(question().en,question().fr),measure:measureName()};
 output(host,cap,head,rows,info,'pses-2024-gaps-'+state.org+'-'+state.q);
 // Show the 20 largest on screen; the download keeps every ranked row.
 [...host.querySelectorAll('tbody tr')].slice(20).forEach(tr=>tr.remove());
 if(rows.length>20)host.lastChild.before(el('p',t('shown')+' '+rows.length+'.'));
 host.prepend(el('p',info.question,'q'));
}
function byBranch(file){
 const host=$('branches-out'),m=index(state.m),qi=meta.questions.findIndex(q=>q.id===state.q);
 if(state.org==='00')return say(host,t('pickorg'));
 if(!file.units.length)return say(host,t('nounits'));
 const names=Object.fromEntries(file.units.map(u=>[u[0],L(u[1],u[2])]));
 const list=file.units.filter(u=>state.sub||!u[0].includes('.'));
 const path=k=>k.split('.').map((_,i,a)=>names[a.slice(0,i+1).join('.')]||'').filter(Boolean).join(' › ');
 const total=file.all['']?.[qi]?.[m];
 list.sort((a,b)=>path(a[0]).localeCompare(path(b[0]),fr()?'fr':'en'));
 const cells=[file.all['']?.[qi],...list.map(u=>file.all[u[0]]?.[qi])],values=cells.map(c=>c?.[m]);
 const rows=cells.map((c,i)=>[i?path(list[i-1][0]):t('whole'),show(values[i]),c?show(c[9]):'–',i?signed(values[i],total):'–']);
 output(host,orgName()+' · '+t('all')+' · '+measureName()+' (%)',[t('unit'),t('result'),t('n'),t('diffo')],rows,{bar:1,values,ref:i=>i===0,question:L(question().en,question().fr),measure:measureName()},'pses-2024-branches-'+state.org+'-'+state.q);
 host.prepend(el('p',L(question().en,question().fr),'q'));
 if(state.org==='95')host.prepend(el('p',L('Each row below is a separate small organization.','Chaque ligne ci-dessous est un petit organisme distinct.')));
}
async function branchGroup(file,token){
 const host=$('bg-out'),G=meta.branchGroups;
 const pairs=[['Indigenous','Indigenous','Non-Indigenous'],['Woman','Woman','Not woman'],['Persons with disability','Person with disability','Person without a disability'],['Racialized','Racialized','Non-racialized'],['Black','Black','Not Black'],['2SLBGTQIA+','2SLGBTQIA+','Not 2SLGBTQIA+'],['Executives','Executives','Non Executives'],['Middle Managers','Middle managers','Non-middle managers'],['First official language','French','English']];
 const find=(cat,en)=>G.findIndex(g=>g.category===cat&&g.en===en);
 state.bg=options($('bgroup'),pairs.map(p=>{const g=G[find(p[0],p[1])];return [p[1],L(g.en,g.fr)];}),state.bg);
 if(state.org==='00')return say(host,t('pickorg'));
 const bo=meta.branchOrgs.find(d=>Number(d.id)===Number(state.org));
 if(!bo)return say(host,t('nobg'));
 const rows0=await load('data/pses-2024-branches/'+bo.id+'.json.gz');if(token!==run)return;
 const p=pairs.find(x=>x[1]===state.bg),a=find(p[0],p[1]),b=find(p[0],p[2]),q=meta.branchQuestions.indexOf(state.q);
 // Row layout: unit, group, question, answers 1 to 7, positive, neutral, negative, agree, score, responses.
 const col=state.m==='pos'?10:state.m==='neg'?12:3+index(state.m);
 const map=new Map(rows0.filter(r=>r[2]===q).map(r=>[r[0]+'|'+r[1],r]));
 const names=[L(G[a].en,G[a].fr),L(G[b].en,G[b].fr)],values=[];
 const qi=meta.questions.findIndex(x=>x.id===state.q),m=index(state.m);
 const rows=bo.branches.map(br=>{const x=map.get(br[0]+'|'+a),y=map.get(br[0]+'|'+b),vx=x?.[col],vy=y?.[col];values.push(vx);
  return [L(br[1],br[2]),show(vx),x&&isNum(x[15])?String(x[15]):'–',show(vy),show(file.all[br[0]]?.[qi]?.[m]),signed(vx,vy)];});
 output(host,orgName()+' · '+names[0]+' · '+measureName()+' (%)',[t('unit'),names[0]+' (%)',names[0]+' : '+t('n'),names[1]+' (%)',t('all')+' (%)',t('gap')],rows,{bar:1,values,question:L(question().en,question().fr),measure:measureName()},'pses-2024-branch-groups-'+state.org+'-'+state.q);
 host.prepend(el('p',L(question().en,question().fr),'q'));
}
const languageSwitch=$('lang-switch');
function syncLanguageSwitch(){
 if(!languageSwitch)return;
 const next=fr()?'en':'fr',label=languageSwitch.firstElementChild;
 label.lang=next;label.textContent=L('Français','English');
 languageSwitch.setAttribute('aria-label',L('Lire cette page en français','Read this page in English'));
}
function switchLanguage(){
 const next=fr()?'en':'fr',u=new URL(location.href);
 u.searchParams.set('lang',next);
 try{localStorage.setItem('gcEquityLang',next);}catch{}
 window.history.replaceState(window.history.state,'',u.href);
 document.documentElement.lang=next;
}
function localizeStaticText(){syncLanguageSwitch();document.querySelectorAll('[data-t]').forEach(e=>{e.textContent=t(e.dataset.t);});document.title=t('title')+' | GC Equity';}
function words(){localizeStaticText();
 $('src-data').href=L('https://open.canada.ca/data/en/dataset/','https://ouvert.canada.ca/data/fr/dataset/')+'7f625e97-9d02-4c12-a756-1ddebb50e69f';
 $('src-method').href='../workbook-browser.html?dataset=ds-bc2dcd35f2ed&lang='+L('en','fr');}
function syncOrganizationComparison(){
 const box=$('pses-organization-comparison'),a=$('pses-organization-comparison-link');
 if(!box||!a)return;
 const supported=/^Q(?:72|86|87|88)$/.test(state.q)&&meta.questions.some(q=>q.id===state.q);
 box.hidden=!supported;
 if(!supported){a.removeAttribute('href');return;}
 const lang=fr()?'fr':'en';
 a.href='../barrier-comparisons/?lang='+lang+'#'+lang+'-'+state.q.toLowerCase();
}
async function render(){
 const token=++run;words();syncOrganizationComparison();
 try{
  const hist=(await data('history-public-service.json')).questions;
  state.org=options($('org'),[['00',t('ps')],...meta.orgs.filter(o=>o.id!=='00').map(o=>[o.id,L(o.en,o.fr)]).sort((a,b)=>a[1].localeCompare(b[1],fr()?'fr':'en'))],state.org);
  state.q=options($('question'),meta.questions.map(q=>[q.id,L(q.en,q.fr).replace(/^Question /,'')+(hist[q.id]?' ['+t('hist')+']':'')]),state.q);
  options($('family'),['all','women','indigenous','disability','racialized','2slgbtqia','combined','exec-neutral'].map(f=>[f,t('f_'+f.replace('-','_'))]),state.family);
  const file=await data('org-'+state.org+'.json.gz');if(token!==run)return;
  const qi=meta.questions.findIndex(q=>q.id===state.q),list=measures(question(),file.all['']?.[qi]);
  state.m=options($('measure'),list,list.some(x=>x[0]===state.m)?state.m:list[0][0]);
  $('sub').checked=state.sub;
  byBranch(file);await Promise.all([byGroup(file,token),gaps(file,token),history(token),branchGroup(file,token)]);
  if(token!==run)return;
  $('status').textContent='';
  const u=new URL(location.href);for(const k of ['org','q','m','h','family','bg'])state[k]?u.searchParams.set(k,state[k]):u.searchParams.delete(k);
  state.sub?u.searchParams.set('sub','1'):u.searchParams.delete('sub');window.history.replaceState(null,'',u);
 }catch(e){console.error(e);if(token===run){$('status').textContent=t('failed');for(const id of ['gaps-out','history-out','groups-out','branches-out','bg-out'])$(id).replaceChildren();}}
}
for(const [id,key] of [['org','org'],['question','q'],['measure','m'],['hgroup','h'],['family','family'],['bgroup','bg']])$(id).addEventListener('change',e=>{state[key]=e.target.value;if(key==='q')state.m='';$('status').textContent=t('loading');render();});
$('sub').addEventListener('change',e=>{state.sub=e.target.checked;render();});
let lang=document.documentElement.lang;
new MutationObserver(()=>{if(document.documentElement.lang!==lang){lang=document.documentElement.lang;if(meta)render();else localizeStaticText();}}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
if(languageSwitch){languageSwitch.addEventListener('click',switchLanguage);languageSwitch.hidden=false;}
localizeStaticText();
data('meta.json').then(m=>{meta=m;render();}).catch(()=>{const status=$('status');status.dataset.t='failed';status.textContent=t('failed');});
})();
