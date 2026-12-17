/* Shared views of published data. Every mark represents source cells; no aggregation or imputation. */
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root&&root.document&&!root.document.documentElement.dataset.gceVisualEngine){root.GCEquityVisuals=api;api.start(root);}
})(typeof window==='undefined'?null:window,function(){
 'use strict';
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const missing=/^(?:x|\*|9999|suppressed.*|supprime.*|not published.*|non publie.*|not applicable.*|sans objet.*|unavailable.*|non disponible.*|no benchmark.*|aucun.*|n\/a|\.\.)$/i;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 // A period heading may carry a reference date, for example "Year (March 31)" or "Au 31 mars".
 const isPeriod=s=>{const t=norm(s).replace(/\s*\([^)]*\)$/,'');return /^(?:year|annee|exercice|fiscal.?year|survey.?year|surveyr|period|periode|reporting period|reference period|month|mois|date|month_end_date|month_year_e)$/i.test(t)||/^(?:as (?:at|of) march 31|au 31 mars)$/.test(t);};
 const difference=s=>/difference|ecart|percentage.point|points? de pourcentage/.test(norm(s));
 function numeric(v,lang='en',allowNegativeOne=false){
  if(v===null||v===undefined)return null;
  let s=String(v).trim();if(!s||missing.test(norm(s))||(!allowNegativeOne&&s==='-1'))return null;
  s=s.replace(/[\u00a0\u202f\s]/g,'').replace(/%$/,'').replace(/^\$/,'').replace(/\$$/,'').replace(/−/g,'-');
  if(lang.startsWith('fr'))s=s.replace(/,/g,'.');else if(/^-?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(s))s=s.replace(/,/g,'');
  if(!/^-?\d+(?:\.\d+)?$/.test(s))return null;
  const n=Number(s);return Number.isFinite(n)?n:null;
 }
 function missingLabel(v,lang='en'){
  const raw=String(v??'').trim(),fr=lang.startsWith('fr');
  if(/^(?:x|\*|-1)$/i.test(raw)||/suppressed|supprime/.test(norm(raw)))return fr?'Supprimé':'Suppressed';
  if(/^0 (?:respondents?|repondants?) /.test(norm(raw)))return raw;
  if(raw==='9999'||/not applicable|sans objet/.test(norm(raw)))return fr?'Sans objet':'Not applicable';
  if(!raw)return fr?'Non publié':'Not published';
  return raw;
 }
 function metricKind(header,values,lang){
  const h=norm(header),vals=values.filter(v=>String(v??'').trim()&&!missing.test(norm(v)));
  if(isPeriod(h)||/^(?:id|code|question|level\d.*|bycond.*|eelevel\d.*|branch id|unit id|index|rank|rang)$/.test(h)||/\b(?:identifier|identifiant|code|id)\b/.test(h))return null;
  const hasPercent=vals.some(v=>/%/.test(String(v)));
  if(difference(h))return 'points';
  if(hasPercent||/%|percentage|pourcentage|representation|availability|disponibilite|\bwfa\b|\bdpa\b|positive|negative|\bagree\b|mostpos|mostneg|answer[1-7]|reponse.*\(%\)|published result|resultat publie|weighted result|resultat pondere/.test(h))return 'percent';
  if(/ratio|index|indice|disproportionality|score/.test(h)||/^(value|valeur|n|nb|weighted_response|weighted response)$/.test(h))return 'number';
  if(/share|part ponderee|shr_w_resp/.test(h))return 'share';
  if(/salary|salaire|\$/.test(h))return 'money';
  if(/employees|employes|effectif|headcount|population|count|nombre|respondent|repondant|responses|reponses|total_w_resp|weighted total|total pondere|\bftes?\b|\betp\b|full.time equivalents?|equivalents? temps plein|\btotal\b|applicants|postulants|appointments|nominations|hired|embauches/.test(h))return 'count';
  if(/^20\d{2}(?:[-–/]\d{2,4})?(?:\s*\(%\))?$/.test(h)&&vals.some(v=>numeric(v,lang)!==null))return hasPercent?'percent':'number';
  return null;
 }
 function profile(headers,rows,opts={}){
  const lang=opts.lang||'en',raw=opts.rawHeaders||headers,metrics=[],dimensions=[];
  for(let i=0;i<headers.length;i++){
   const values=rows.slice(0,500).map(r=>r[i]);let kind=metricKind(raw[i]||headers[i],values,lang)||metricKind(headers[i],values,lang);
   if(!kind&&opts.allowNumericFallback&&!isPeriod(headers[i])&&!/id|code|question|year|annee|date|period|periode|exercice/.test(norm(headers[i]))&&/appointments|nominations|headcount|population|employees|employes|effectif|executive|cadres/.test(norm(opts.title))&&values.some(v=>numeric(v,lang)!==null))kind='number';
   if(kind&&values.some(v=>numeric(v,lang,difference(headers[i]))!==null)){
    // Bare response counts must never inherit a percent unit from another measure.
    if(/count|rounded responses|reponses arrondies|anscount|respondent base/.test(norm(raw[i]+' '+headers[i])))kind='count';
    if(kind==='percent'&&values.some(v=>{const n=numeric(v,lang);return n!==null&&(n<0||n>100);}))continue;
    metrics.push({index:i,label:String(headers[i]),kind});
   }else if(!/\b(?:id|identifier|identifiant)\b|^level\d|^bycond|^eelevel\d/.test(norm(raw[i]||headers[i]))&&values.some(v=>String(v??'').trim())){
    // Literal numbers are categories only for a documented period or question code.
    if(isPeriod(raw[i]||headers[i])||values.some(v=>numeric(v,lang)===null&&!missing.test(norm(v))))dimensions.push({index:i,label:String(headers[i]),period:isPeriod(raw[i]||headers[i])});
   }
  }
  return {headers,rawHeaders:raw,rows,lang,metrics,dimensions,title:opts.title||'',scope:opts.scope||'table',chart:opts.chart&&typeof opts.chart==='object'?opts.chart:null,sources:(Array.isArray(opts.sources)?opts.sources:opts.sources?[opts.sources]:[]).map(s=>typeof s==='string'?{url:s,label:s}:s)};
 }
 function filteredRows(p,settings={}){
  const m=p.metrics.find(m=>m.index===Number(settings.measure))||p.metrics[0],q=norm(settings.search||'');
  let rows=p.rows.filter(r=>(!q||norm(r.join(' ')).includes(q))&&Object.entries(settings.filters||{}).every(([i,v])=>!v||String(r[Number(i)]??'')===v));
  if(m&&(settings.sort==='high'||settings.sort==='low'))rows=[...rows].sort((a,b)=>{const va=numeric(a[m.index],p.lang,difference(m.label)),vb=numeric(b[m.index],p.lang,difference(m.label));if(va===null)return vb===null?0:1;if(vb===null)return -1;return (va-vb)*(settings.sort==='high'?-1:1);});
  return rows;
 }
 function points(p,settings={}){
  const x=Number(settings.x??p.dimensions[0]?.index??0),m=p.metrics.find(m=>m.index===Number(settings.measure))||p.metrics[0];
  if(!m)return {rows:[],metrics:[],total:0,x};
  const comparison=settings.compare===''||settings.compare==null?null:p.metrics.find(c=>c.index===Number(settings.compare)&&c.index!==m.index&&c.kind===m.kind);
  const metrics=[m,...(comparison?[comparison]:[])];
  let rows=filteredRows(p,settings);
  const uniqueCategories=new Set(rows.map(r=>String(r[x]??''))).size===rows.length;
  const total=rows.length,limit=Math.min(250,Math.max(1,Number(settings.limit)||40));
  rows=rows.slice(0,limit).map((raw,i)=>({label:String(raw[x]??''),raw,index:i,values:metrics.map(m=>numeric(raw[m.index],p.lang,difference(m.label)))}));
  return {rows,metrics,total,x,uniqueCategories};
 }
 function exportFilename(title,lang,extension='csv'){
  const slug=String(title||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60).replace(/-+$/,'');
  const scope=extension==='csv'?(String(lang||'').startsWith('fr')?'lignes-filtrees':'filtered-rows'):(String(lang||'').startsWith('fr')?'graphique':'chart');
  return 'gc-equity-'+(slug?slug+'-':'')+scope+'-'+(String(lang||'').startsWith('fr')?'fr':'en')+'.'+extension;
 }
 function defaultDimension(p){
  const candidates=p.dimensions.filter(d=>!(/\(french\)|\(francais\)|_f$|_fr$/.test(norm(d.label))&&!p.lang.startsWith('fr'))&&!(/\(english\)|\(anglais\)|_e$|_en$/.test(norm(d.label))&&p.lang.startsWith('fr')));
  const changing=candidates.filter(d=>new Set(p.rows.slice(0,1000).map(r=>String(r[d.index]??''))).size>1);
  const active=changing.length?changing:candidates;
  return (active.find(d=>/branch|unit|unite|sector|secteur/.test(norm(d.label)))||active.find(d=>/group|groupe/.test(norm(d.label)))||active.find(d=>d.period)||active[0]||p.dimensions[0])?.index??0;
 }
 function trendAllowed(p,pts){return p.dimensions.some(d=>d.index===pts.x&&d.period)&&pts.rows.length>1&&new Set(pts.rows.map(r=>r.label)).size===pts.rows.length&&pts.rows.every(r=>/^\d{4}(?:[-–/]\d{2,4}|-\d{2}-\d{2})?$/.test(r.label));}
 function completeResponses(p){
  const groups=[/strongly agree|tout a fait d.accord/,/somewhat agree|plutot d.accord/,/neither agree|ni d.accord/,/somewhat disagree|plutot en desaccord/,/strongly disagree|tout a fait en desaccord/];
  const matches=groups.map(re=>p.metrics.find(m=>m.kind==='percent'&&re.test(norm(m.label))));
  if(matches.some(x=>!x))return null;
  return p.rows.length&&p.rows.every(row=>{const ns=matches.map(m=>numeric(row[m.index],p.lang));return ns.every(n=>n!==null&&n>=0&&n<=100)&&Math.abs(ns.reduce((a,b)=>a+b,0)-100)<=1;})?matches:null;
 }
 function pivot(p,pts,column){
  const ci=Number(column);if(!Number.isInteger(ci)||ci===pts.x||!p.dimensions.some(d=>d.index===ci))return null;
  const cells=new Map(),labels=[],columns=[];
  for(const r of pts.rows){const a=r.label,b=String(r.raw[ci]??''),key=JSON.stringify([a,b]);if(cells.has(key))return null;cells.set(key,r);if(!labels.includes(a))labels.push(a);if(!columns.includes(b))columns.push(b);}
  return columns.length>1&&columns.length<=20&&labels.length<=60?{cells,labels,columns}:null;
 }
 function csvText(headers,rows){const quote=v=>{let s=String(v??'');if(/^\s*[=+@]/.test(s)||/^\s*-(?!\d+(?:\.\d+)?$)/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};return '\ufeff'+[headers,...rows].map(r=>r.map(quote).join(',')).join('\r\n');}
 const families=[
 ['representation','Workforce representation','Représentation de l’effectif'],
 ['career','Career progression and staffing','Avancement professionnel et dotation'],
 ['executives','Executive representation','Représentation des cadres'],
 ['experience','Employee experience','Expérience des employés'],
 ['harassment','Harassment and discrimination','Harcèlement et discrimination'],
 ['accommodation','Workplace accommodation','Mesures d’adaptation au travail'],
 ['branches','Teams and branches','Équipes et unités organisationnelles'],
 ['accountability','Commitments and results','Engagements et résultats'],
 ['other','Other published data','Autres données publiées']
 ];
 function chartFamily(title,context=''){
  const rules=[['branches',/\b(?:branch|branches|organizational units?|organisational units?|unites? organisationnelles?|secteurs?)\b/],['accommodation',/accommodat|adaptation|amenagement/],['harassment',/harass|harcelement|discriminat|repri[sz]al|represailles/],['executives',/\b(?:executives?|ex[- ]?0?[1-5]|cadres)\b/],['career',/staffing|dotation|hiring|embauch|recruit|recrut|promot|appointment|nomination|acting|interim|career|carriere|avancement|departures|separations|departs|applicants|postulants/],['accountability',/commitment|engagement|action plan|plan d.action|accountability|reddition|targets?|cibles?|reported results|resultats declares/],['representation',/representation|workforce|effectif|availability|disponibilite|occupational|professionnel/],['experience',/employee experience|experience des employes|pses|saff|survey|sondage|inclusion|belonging|appartenance|mental health|sante mentale|psychological|psychologique/]];
  for(const val of [title,context]){const t=norm(val);for(const [key,re] of rules)if(re.test(t))return key;}
  return 'other';
 }
 function periodColumns(p){
  const cols=p.metrics.filter(m=>/^20\d{2}(?:[-–/]\d{2,4})?(?:\s*\(%\))?$/.test(norm(m.label)));
  if(cols.length<2||cols.some(m=>m.kind!==cols[0].kind))return [];
  const dim=p.dimensions.find(d=>d.index===0&&!d.period);
  if(!dim||p.dimensions.length!==1||new Set(p.rows.map(r=>String(r[0]))).size!==p.rows.length)return [];
  const years=cols.map(c=>c.label.replace(/\s*\(%\)$/,'').trim());
  if(new Set(years).size!==years.length)return [];
  return cols;
 }
 function periodProfile(p,index){
  const cols=periodColumns(p),row=p.rows[index];
  if(!cols.length||!row)return null;
  const fr=p.lang.startsWith('fr'),kind=cols[0].kind,metric=kind==='percent'?(fr?'Résultat publié (%)':'Published result (%)'):kind==='count'?(fr?'Nombre publié':'Published count'):(fr?'Valeur':'Value');
  const title=p.title+' · '+String(row[0]),headers=[fr?'Période':'Period',metric];
  const rows=cols.map(c=>[c.label.replace(/\s*\(%\)$/,'').trim(),row[c.index]]);
  const out=profile(headers,rows,{lang:p.lang,title,scope:p.scope,sources:p.sources});
  if(out.metrics.length!==1||out.metrics[0].kind!==kind)return null;
  return out;
 }
 function representationGap(p){
  const rep=p.metrics.filter(m=>m.kind==='percent'&&/^(?:representation|workforce (?:share|representation)|share of (?:the )?workforce|part de l.effectif|representation de l.effectif|representation au sein de l.effectif)(?:\s*,\s*20\d{2})?(?:\s*\(%\))?$/.test(norm(m.label)));
  const avail=p.metrics.filter(m=>m.kind==='percent'&&/^(?:(?:departmental )?workforce availability|availability|disponibilite(?: de la main-d.oeuvre)?)(?:\s*,\s*20\d{2})?(?:\s*\(%\))?$/.test(norm(m.label)));
  if(rep.length!==1||avail.length!==1||!p.sources.length||!p.dimensions.length)return null;
  const fr=p.lang.startsWith('fr'),headers=[...p.headers,fr?'Écart calculé (points de pourcentage)':'Calculated gap (percentage points)'];
  const rows=p.rows.map(row=>{const a=numeric(row[rep[0].index],p.lang),b=numeric(row[avail[0].index],p.lang);const gap=a===null||b===null||a<0||a>100||b<0||b>100?null:Math.round((a-b)*10000)/10000;return [...row,gap===null?'':String(gap).replace('.',fr?',':'.')];});
  if(!rows.some(row=>row[row.length-1]!==''))return null;
  return profile(headers,rows,{lang:p.lang,title:p.title+' · '+(fr?'Écart de représentation':'Representation gap'),scope:p.scope,sources:p.sources,rawHeaders:[...p.rawHeaders,headers[headers.length-1]]});
 }
 function publicChartSettings(p,state){
  if(!state||typeof state!=='object')return {};
  const out={},metric=i=>p.metrics.find(m=>m.index===Number(i)),dim=i=>p.dimensions.some(d=>d.index===Number(i));
  if(['table','chart','both'].includes(state.view))out.view=state.view;
  if(['bars','dots','heatmap','trend','stacked'].includes(state.kind))out.kind=state.kind;
  if(state.measure!==''&&metric(state.measure))out.measure=Number(state.measure);
  const a=metric(out.measure??p.metrics[0]?.index),b=metric(state.compare);
  if(state.compare!==''&&a&&b&&a.index!==b.index&&a.kind===b.kind)out.compare=b.index;
  else out.compare='';
  if(state.x!==''&&dim(state.x))out.x=Number(state.x);
  if(state.column!==''&&dim(state.column)&&Number(state.column)!==out.x)out.column=Number(state.column);else out.column='';
  if([20,40,100,250].includes(Number(state.limit)))out.limit=Number(state.limit);
  if(['source','high','low'].includes(state.sort))out.sort=state.sort;
  out.filters={};
  for(const [i,value]of Object.entries(state.filters||{}).slice(0,12)){
   if(!dim(i)||Number(i)===out.x||typeof value!=='string'||!value||value.length>160)continue;
   if(p.rows.some(r=>String(r[Number(i)]??'')===value))out.filters[Number(i)]=value;
  }
  return out;
 }
 const api={numeric,missingLabel,metricKind,profile,points,filteredRows,exportFilename,defaultDimension,trendAllowed,completeResponses,pivot,csvText,chartFamily,families,periodColumns,periodProfile,publicChartSettings,representationGap};
 function start(win){
  const doc=win.document,ownScript=doc.currentScript,assetURL=new URL('data-visuals.css?v=20261204-department-reading',ownScript?.src||new URL('assets/',doc.baseURI));
  if(!doc.getElementById('gce-visual-style')){const link=doc.createElement('link');link.id='gce-visual-style';link.rel='stylesheet';link.href=assetURL.href;doc.head.append(link);}
  if(doc.documentElement.dataset.gceVisualEngine)return;doc.documentElement.dataset.gceVisualEngine='1';
  const widgets=new WeakMap(),active=new Set(),pending=new Set(),observed=new WeakSet();let sequence=0,timer,lazy,explorer=null;
  const nearby=n=>{const r=n.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom> -300&&r.top<win.innerHeight+500;};
  const watch=table=>{if(observed.has(table))return;observed.add(table);if(lazy)lazy.observe(table);else enhance(table);};
  const L=(l,en,fr)=>l.startsWith('fr')?fr:en;
  const strip=s=>{const t=doc.createElement('template');t.innerHTML=String(s??'');return t.content.textContent.trim();};
  const language=table=>table.closest('[lang]')?.lang||doc.documentElement.lang||'en';
  const racializedTable=table=>!!table.closest('main[data-gce-reader-hub="racialized"]');
  const rawText=n=>n?.textContent.trim()||'';
  function localText(n,table){
   if(!n||!n.querySelector('.en,.fr')||!n.querySelector('.en[lang],.fr[lang]'))return rawText(n);
   const copy=n.cloneNode(true),other=language(table).startsWith('fr')?'en':'fr';
   copy.querySelectorAll('.'+other).forEach(part=>part.remove());
   return rawText(copy);
  }
  function headerCells(table){return [...(table.tHead?.rows[table.tHead.rows.length-1]?.cells||table.rows[0]?.cells||[])];}
  const surveyPercentMatrix=table=>racializedTable(table)&&['t4','t5'].includes(table.id);
  function visualRows(table,columnCount){
   return [...table.tBodies].flatMap(body=>[...body.rows].filter(row=>{
    if(row.cells.length!==columnCount)return false;
    // A respondent base is a count, not a percentage series. It stays in the original table.
    return !(surveyPercentMatrix(table)&&row.classList.contains('grp')&&
     row.cells[0]?.querySelector('.en[lang]')?.textContent.trim()==='Respondents (Question 1)');
   }));
  }
  function sourceLinks(table){
   const wrap=table.closest('.table-scroll,.gce-table-wrap,.gcw-table-wrap,.tblwrap,.eq-table-scroll,.eq-native-table-wrap,.scroll')||table;let n=wrap.nextElementSibling,out=[];
   for(let i=0;n&&i<7;i++,n=n.nextElementSibling){if(n.matches('h2,h3,h4,table,.table-scroll,.gce-table-wrap'))break;if(n.matches('.source,.gce-source')||n.querySelector('.source,.gce-source'))for(const a of n.querySelectorAll('a[href]'))if(/^https?:/.test(a.href))out.push({url:a.href,label:localText(a,table)});}
   return out;
  }
  function dataFor(table){
   const supplied=table._gceVisualData||win.GCEChartTableData?.(table);
   const heads=supplied?.headers||headerCells(table).map(c=>localText(c,table));
   if(!heads.length)return null;
   const rows=supplied?.rows||visualRows(table,heads.length).map(r=>[...r.cells].map(c=>localText(c,table)));
   const title=supplied?.title||localText(table.caption,table)||table.closest('[aria-label]')?.getAttribute('aria-label')||chartContext(table)||L(language(table),'Published data','Données publiées');
   const pager=table.closest('.dp-data-view,.gce-data-block,.gce-org-source,.gce-added-body,.library,.gce-restored-section,.branch-explorer')?.querySelector('.pager,.gce-pager');
   return profile(heads.map(strip),rows,{...supplied,lang:supplied?.lang||language(table),title,allowNumericFallback:!supplied,scope:supplied?.scope||(pager?'displayed':'table'),sources:supplied?.sources||sourceLinks(table)});
  }
  function node(tag,cls,text){const n=doc.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
  const finite=n=>n!==null&&Number.isFinite(n);
  const colors=['#2D6099','#143759','#507DA9','#254B70','#678CB2'],dashes=['none','10 5','3 4','13 4 3 4','2 3'];
  function heatColor(ratio){
   const pale=[234,243,251],deep=[20,55,89];
   const rgb=pale.map((v,i)=>Math.round(v+(deep[i]-v)*ratio));
   const luminance=rgb.reduce((sum,v,i)=>{const c=v/255;return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);},0);
   return {fill:'rgb('+rgb.join(',')+')',ink:luminance>.179?'#000000':'#ffffff'};
  }
  function decimalsIn(raw,l){const m=String(raw??'').match(/-?\d[\d\s\u00a0\u202f.,]*/);if(!m)return 0;const n=m[0].trim(),d=n.match(l.startsWith('fr')?/,(\d+)$/:/\.(\d+)$/);return d?Math.min(4,d[1].length):0;}
 function formatted(v,kind,l,raw){if(!finite(v))return L(l,'Not published / suppressed','Non publié / supprimé');return v.toLocaleString(l,{minimumFractionDigits:raw==null?0:decimalsIn(raw,l),maximumFractionDigits:4})+(kind==='percent'?(l.startsWith('fr')?' %':'%'):kind==='points'?L(l,' percentage points',' points de pourcentage'):'');}
  function svgPlot(p,pts,state,details){
   const l=p.lang,m=pts.metrics[0],kind=state.kind,stack=kind==='stacked'?completeResponses(p):null,matrix=kind==='heatmap'?pivot(p,pts,state.column):null;
   const metrics=kind==='heatmap'&&!matrix?p.metrics.filter(v=>v.kind===m.kind).slice(0,6):stack||pts.metrics;
   let rows=pts.rows;if(kind==='trend')rows=[...rows].sort((a,b)=>a.label.localeCompare(b.label));
   const legendWide=metrics.some(c=>String(c.label).length>20),legendRows=legendWide?metrics.length:Math.ceil(metrics.length/2),width=1100,left=400,right=100,top=Math.max(95,legendRows*27+50),bottom=50,step=kind==='heatmap'?72:Math.max(78,metrics.length*26+20),height=kind==='trend'?480:top+Math.max(1,matrix?matrix.labels.length:rows.length)*step+bottom;
   const ns=rows.flatMap(r=>metrics.map(c=>numeric(r.raw[c.index],l,difference(c.label)))).filter(finite),min=Math.min(0,...ns),max=m.kind==='percent'?100:Math.max(1,...ns),span=max-min||1,x=v=>left+(v-min)/span*(width-left-right),baseline=x(0);
   const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox',`0 0 ${width} ${height}`);svg.setAttribute('role','group');svg.setAttribute('aria-label',p.title);svg.classList.add('dv-svg');
   let markup='<rect class="dv-plot-paper" width="1100" height="'+height+'" fill="white"/><title>'+esc(p.title)+'</title><desc>'+esc(L(l,'Published cells only. Exact values and source-row details follow the chart.','Cellules publiées seulement. Les valeurs exactes et détails des lignes suivent le graphique.'))+'</desc>';
   const text=(x,y,s,anchor='start',size=17,ink='#142C46',className='dv-plot-label')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-family="system-ui,sans-serif" font-size="'+Math.max(20,size)+'" class="'+className+'" fill="'+ink+'">'+esc(s)+'</text>';
   const label=(s,y)=>{const words=String(s).split(/\s+/),lines=[''];for(const word of words){if((lines[lines.length-1]+' '+word).trim().length>35&&lines.length<3)lines.push(word);else lines[lines.length-1]+=(lines[lines.length-1]?' ':'')+word;}if(lines.join(' ').length>125)lines[lines.length-1]=lines[lines.length-1].slice(0,36)+'…';return lines.slice(0,3).map((s,i)=>text(8,y+i*23,s)).join('');};
   const record=(r,c,value)=>{const fields=p.headers.map((h,i)=>h+': '+String(r.raw[i]??'')).join(' · ');return r.label+' · '+c.label+': '+(finite(value)?formatted(value,c.kind,l,r.raw[c.index]):missingLabel(r.raw[c.index],l))+' · '+fields;};
   const marks=[];
   function mark(r,c,value,body){const id=marks.length,full=record(r,c,value);marks.push(full);return '<g tabindex="0" role="button" data-point="'+id+'" aria-label="'+esc(full)+'"><title>'+esc(full)+'</title>'+body+'</g>';}
   const unitName=c=>c.kind==='percent'?'%':c.kind==='points'?L(l,'points','points'):L(l,'source units','unités sources'),legendText=c=>{const name=String(c.label),short=name.length>80?name.slice(0,79)+'…':name;return legendWide&&/\((%|points)\)\s*$/.test(short)?short:(legendWide?short:name.slice(0,22))+' · '+unitName(c);};const series=metrics.map((c,i)=>{const x=legendWide?8:left+(i%2)*350,y=25+(legendWide?i:Math.floor(i/2))*27;
    const glyph=kind==='heatmap'?'':kind==='trend'?'<line x1="'+x+'" x2="'+(x+28)+'" y1="'+(y-5)+'" y2="'+(y-5)+'" stroke="'+colors[i]+'" stroke-width="4" stroke-dasharray="'+dashes[i]+'"/>':'<rect x="'+x+'" y="'+(y-15)+'" width="22" height="15" fill="'+colors[i]+'"/>';
    return glyph+text(x+(glyph?35:0),y,legendText(c));}).join('');markup+=series;
   if(kind==='heatmap'){
    const columns=matrix?matrix.columns:metrics.map(v=>v.label),labels=matrix?matrix.labels:rows.map(r=>r.label),cellWidth=(width-left-right)/Math.max(1,columns.length);
    columns.forEach((c,i)=>markup+=text(left+i*cellWidth+cellWidth/2,top-20,String(c).slice(0,22),'middle',15));
    labels.forEach((name,ri)=>{const y=top+ri*step;markup+=label(name,y+20);columns.forEach((name,ci)=>{const row=matrix?matrix.cells.get(JSON.stringify([labels[ri],name])):rows[ri],metric=matrix?m:metrics[ci],v=row?numeric(row.raw[metric.index],l,difference(metric.label)):null;const ratio=finite(v)?Math.max(0,Math.min(1,(v-min)/span)):0;const heat=finite(v)?heatColor(ratio):{fill:'#f0f2f5',ink:'#000000'},fill=heat.fill;const body='<rect x="'+(left+ci*cellWidth)+'" y="'+y+'" width="'+(cellWidth-3)+'" height="56" fill="'+fill+'"/>'+text(left+ci*cellWidth+cellWidth/2,y+34,finite(v)?formatted(v,metric.kind,l,row.raw[metric.index]):row?missingLabel(row.raw[metric.index],l):L(l,'Not plotted','Non affiché'),'middle',15,heat.ink,'dv-heat-label');markup+=row?mark(row,metric,v,body):body;});});
    markup+=text(8,height-14,L(l,'Colour indicates numeric magnitude, not a performance rating.','La couleur indique la valeur numérique, sans évaluation du rendement.'), 'start',15);
   }else if(kind==='trend'){
    const y=v=>height-bottom-(v-min)/span*(height-top-bottom),xx=i=>left+i*(width-left-right)/Math.max(1,rows.length-1);
    for(let i=0;i<=4;i++){const v=min+span*i/4;markup+='<line x1="'+left+'" x2="'+(width-right)+'" y1="'+y(v)+'" y2="'+y(v)+'" class="dv-plot-grid" stroke="#D2DCE8"/>'+text(left-12,y(v)+6,formatted(v,m.kind,l),'end',15);}
    metrics.forEach((c,k)=>{let path='';rows.forEach((r,i)=>{const v=numeric(r.raw[c.index],l,difference(c.label));if(!finite(v)){path+='|';return;}path+=(path.endsWith('|')||!path?'M':'L')+xx(i)+','+y(v)+' ';});for(const part of path.split('|').filter(Boolean))markup+='<path d="'+part+'" fill="none" stroke="'+colors[k]+'" stroke-width="3" stroke-dasharray="'+dashes[k]+'"/>';rows.forEach((r,i)=>{const v=numeric(r.raw[c.index],l,difference(c.label));if(finite(v))markup+=mark(r,c,v,'<circle cx="'+xx(i)+'" cy="'+y(v)+'" r="7" fill="'+colors[k]+'"/>'+text(xx(i),y(v)-12,formatted(v,c.kind,l,r.raw[c.index]),'middle',15));});});rows.forEach((r,i)=>markup+=text(xx(i),height-bottom+28,r.label,'middle',15));
   }else if(stack){
    rows.forEach((r,ri)=>{const y=top+ri*step;markup+=label(r.label,y+20);let offset=0;stack.forEach((c,k)=>{const v=numeric(r.raw[c.index],l),x0=left+offset/100*(width-left-right),w=v/100*(width-left-right);markup+=mark(r,c,v,'<rect x="'+x0+'" y="'+y+'" width="'+w+'" height="30" fill="'+colors[k]+'" stroke="#FFFFFF" stroke-width="1"/>');offset+=v;});});
   }else{
    for(let i=0;i<=4;i++){const v=min+span*i/4;markup+='<line x1="'+x(v)+'" x2="'+x(v)+'" y1="'+(top-8)+'" y2="'+(height-bottom)+'" class="dv-plot-grid" stroke="#D2DCE8"/>'+text(x(v),height-bottom+29,formatted(v,m.kind,l),'middle',15);}
    rows.forEach((r,ri)=>{const y=top+ri*step;markup+=label(r.label,y+17);metrics.forEach((c,k)=>{const v=numeric(r.raw[c.index],l,difference(c.label)),yy=y+k*23;let body;if(!finite(v))body=text(left+8,yy+17,missingLabel(r.raw[c.index],l), 'start',15);else if(kind==='dots')body='<line x1="'+baseline+'" x2="'+x(v)+'" y1="'+(yy+10)+'" y2="'+(yy+10)+'" stroke="'+colors[k]+'" stroke-width="2"/><circle cx="'+x(v)+'" cy="'+(yy+10)+'" r="7" fill="'+colors[k]+'"/>'+text(x(v)+(v<0?-12:12),yy+16,formatted(v,c.kind,l,r.raw[c.index]),v<0?'end':'start',15);else body='<rect x="'+Math.min(baseline,x(v))+'" y="'+yy+'" width="'+Math.abs(x(v)-baseline)+'" height="18" fill="'+colors[k]+'"/>'+text(x(v)+(v<0?-10:10),yy+16,formatted(v,c.kind,l,r.raw[c.index]),v<0?'end':'start',15);markup+=mark(r,c,v,body);});});
   }
   const sourceText=p.sources.map(s=>typeof s==='string'?s:s.url).join(' · ');markup+='<metadata>'+esc(JSON.stringify({title:p.title,source:sourceText,measure:m.label,filters:state.filters,plottedRows:rows.length,matchingRows:pts.total}))+'</metadata>';
   svg.innerHTML=markup;
   const select=e=>{const target=e.target.closest('[data-point]');if(!target)return;svg.querySelectorAll('[data-selected]').forEach(n=>n.removeAttribute('data-selected'));target.setAttribute('data-selected','true');details.textContent=marks[Number(target.dataset.point)];details.classList.add('dv-point-selected');};
   svg.addEventListener('focusin',select);svg.addEventListener('click',select);svg.addEventListener('pointerover',select);svg.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(e);}});
   return svg;
  }
  let downloadsPromise=null;
  function loadDownloads(){
   if(win.GCEDownloads?.downloadBlob&&win.GCEDownloads?.copyText)return Promise.resolve(win.GCEDownloads);
   if(!downloadsPromise)downloadsPromise=new Promise(resolve=>{
    const script=doc.createElement('script');
    script.src=new URL('download-helper.js?v=20261216-chart-module',ownScript?.src||new URL('assets/',doc.baseURI)).href;
    script.onload=()=>resolve(win.GCEDownloads?.downloadBlob?win.GCEDownloads:null);
    script.onerror=()=>resolve(null);
    doc.head.append(script);
   });
   return downloadsPromise;
  }
  function fallbackSave(name,blob){
   try{const url=URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download=name;a.hidden=true;doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);return true;}catch{return false;}
  }
  async function save(name,blob,status,lang){
   const helper=await loadDownloads();
   const started=helper?helper.downloadBlob(name,blob):fallbackSave(name,blob);
   if(status)status.textContent=helper?helper.statusText(started?'downloadStarted':'downloadFailed',lang):L(lang,started?'Download started.':'The download could not start. Try copy or print instead.',started?'Téléchargement commencé.':'Le téléchargement n’a pas pu commencer. Essayez plutôt de copier ou d’imprimer.');
   return started;
  }
  async function copyText(text){
   const helper=await loadDownloads();
   if(helper)return helper.copyText(text);
   try{await win.navigator.clipboard.writeText(text);return true;}catch{return false;}
  }
  /* A table may ask for a starting chart (type, categories, heatmap columns, measure, row limit). Only values that fit this table are used. */
  function preferred(state,p){const c=p.chart;if(!c)return;const dim=i=>Number.isInteger(i)&&p.dimensions.some(d=>d.index===i);if(['bars','dots','heatmap'].includes(c.kind))state.kind=c.kind;if(dim(c.x))state.x=c.x;if(dim(c.column)&&c.column!==state.x)state.column=c.column;if(Number.isInteger(c.measure)&&p.metrics.some(m=>m.index===c.measure)){state.measure=c.measure;state.compare='';}if([20,40,100,250].includes(Number(c.limit)))state.limit=Number(c.limit);}
  function makeState(p){
   const primary=p.metrics.find(m=>/representation/.test(norm(m.label)))||p.metrics.find(m=>m.kind==='percent'&&/published result|resultat publie|positive|agree/.test(norm(m.label)))||p.metrics[0];const benchmark=p.metrics.find(m=>m.kind===primary.kind&&m.index!==primary.index&&/availability|disponibilite|\bwfa\b|\bdpa\b|all respondents in this|tous les repondants de/.test(norm(m.label)));
   const state={view:'table',kind:'bars',measure:primary.index,compare:benchmark?.index??'',x:defaultDimension(p),column:'',search:'',limit:40,sort:'source',filters:{}};
   try{/* Tables remain visible until a chart is explicitly requested. */}catch(e){}
   if(doc.getElementById('prefer-tables')?.checked||doc.body.classList.contains('dp-tables-only')||doc.body.classList.contains('prefer-tables'))state.view='table';preferred(state,p);
   return state;
  }
  // Keep dense extracts and reference tables as tables. Open concise, unambiguous
  // charts in the page flow without making readers open a chart or change a filter.
  // A long table that repeats each category (for example one row per question and group) opens on one
  // slice: the first question or population in source order, so each category appears once. Nothing is summed.
  function startingSlice(p,state){
   const fr=p.lang.startsWith('fr'),other=d=>fr?/\(english\)|\(anglais\)|_e$|_en$/.test(norm(d.label)):/\(french\)|\(francais\)|_f$|_fr$/.test(norm(d.label));
   const dims=p.dimensions.filter(d=>!other(d)&&new Set(p.rows.slice(0,1000).map(r=>String(r[d.index]??''))).size>1);
   const fixed=d=>/question|population|measure|mesure|indicator|indicateur|wording|libelle|headline|survey|sondage|year|annee|period|periode/.test(norm(d.label));
   const order=[...dims.filter(d=>!fixed(d)),...dims.filter(fixed)];
   const fits=(x,filters)=>{const pts=points(p,{...state,x,filters,compare:'',limit:250,search:''});return pts.uniqueCategories&&pts.rows.length>=2&&pts.rows.length<=40&&pts.rows.filter(r=>r.values[0]!==null).length>=2&&pts.rows.every(r=>r.values[0]===null||r.values[0]>=0);};
   for(const x of order){
    const rest=order.filter(d=>d!==x).sort((a,b)=>fixed(b)-fixed(a)),first=d=>d.period?p.rows.map(r=>String(r[d.index]??'')).filter(Boolean).sort((u,v)=>u.localeCompare(v,'en',{numeric:true})).pop()||'':String(p.rows[0][d.index]??'');
    for(const d of rest){const f={[d.index]:first(d)};if(fits(x.index,f))return {x:x.index,filters:f};}
    for(const a of rest)for(const b of rest)if(a.index<b.index){const f={[a.index]:first(a),[b.index]:first(b)};if(fits(x.index,f))return {x:x.index,filters:f};}
   }
   return null;
  }
  // Department profiles and every page built on the shared shell open the chart beside its table.
  // Interactive tools that draw their own results keep the View chart control.
  const sharedShell=()=>!!doc.querySelector('script[src*="gc-shared-shell.js"]');
  function departmentReading(table,p,state,older){
   if(!(doc.body.classList.contains('gce-department-standard')||sharedShell())||
      table.closest('details,.dp-data-view,.gce-data-block,.gce-org-source,.library,.branch-explorer,.psx-output,#gce-branch-output,.wda-section,[data-gce-chart-toggle],[data-no-visual]')||
      older?.matches('.dp-bars,.isc-bars,.gce-profile-chart,.evidence-chart')||
      state.kind!=='bars'||p.rows.length<2)return false;
   let pts=points(p,{...state,compare:'',limit:250});
   if(!pts.uniqueCategories&&p.rows.length>2){const slice=startingSlice(p,state);if(slice){state.x=slice.x;state.filters=slice.filters;pts=points(p,{...state,compare:'',limit:250});}}
   if(!pts.uniqueCategories||!pts.rows.every(r=>r.label.trim()&&r.label.length<=230)||pts.rows.filter(r=>r.values[0]!==null).length<2)return false;
   // Start from a published value, not a difference column, when the table has one.
   const first=p.metrics.find(m=>m.index===Number(state.measure));
   if(first?.kind==='points'){const plain=p.metrics.find(m=>m.kind!=='points');if(plain){state.measure=plain.index;state.compare='';}}
   // A published percentage is a better starting view than a respondent count in the same table.
   if(['count','number'].includes(p.metrics.find(m=>m.index===Number(state.measure))?.kind)&&!/representation/.test(norm(p.metrics.find(m=>m.index===Number(state.measure))?.label))){
    const share=p.metrics.find(m=>m.kind==='percent'&&points(p,{...state,measure:m.index,compare:'',limit:250}).rows.filter(r=>r.values[0]!==null).length>=2);
    if(share){state.measure=share.index;state.compare='';}
   }
   // Year columns (for example 2022 and 2024) open as the earliest and latest years side by side.
   const years=periodColumns(p);
   if(years.length>=2&&years.some(m=>m.index===Number(state.measure))){state.measure=years[0].index;state.yearCompare=years[years.length-1].index;}
   // A table with one row per year or period opens as a line chart.
   const n=pts.total;
   if(n>=3&&n<=60&&trendAllowed(p,pts)){state.kind='trend';if(n>40)state.limit=100;return true;}
   return n<=40&&pts.rows.every(r=>r.values[0]===null||r.values[0]>=0);
  }
  function phoneBars(p,pts){
   const l=p.lang,m=pts.metrics[0],v=pts.rows.flatMap(r=>r.values).filter(finite),max=m.kind==='percent'?100:Math.max(1,...v);
   const rows=node('ul','dv-reading-bars');
   for(const row of pts.rows){
    const item=node('li'),label=node('strong','',row.label);item.append(label);
    for(const [i,metric] of pts.metrics.entries()){
     const value=row.values[i],line=node('div','dv-reading-line'),text=node('span','',finite(value)?formatted(value,metric.kind,l,row.raw[metric.index]):missingLabel(row.raw[metric.index],l));
     if(i>0)line.classList.add('dv-reading-comparison');
     if(pts.metrics.length>1)line.append(node('span','dv-reading-measure',metric.label));
     if(finite(value)){const track=node('span','dv-reading-track'),fill=node('span');track.setAttribute('aria-hidden','true');fill.style.width=(value/max*100)+'%';track.append(fill);line.append(track);}
     line.append(text);item.append(line);
    }
    rows.append(item);
   }
   return rows;
  }
  function mount(table,p){
   const host=node('section','dv-widget');host.setAttribute('aria-label',L(p.lang,'Data view options','Options de visualisation'));const wrapper=table.closest('.table-scroll,.gce-table-wrap,.gcw-table-wrap,.tblwrap,.eq-table-scroll,.eq-native-table-wrap,.scroll')||table;const older=wrapper.previousElementSibling;if(older?.matches('.dp-bars,.isc-bars')&&!doc.body.classList.contains('gce-department-standard'))older.hidden=true;wrapper.before(host);
   const state=makeState(p);
   const reading=departmentReading(table,p,state,older);
   if(reading){
    host.classList.add('dv-reading');
    if(!representationGap(p))state.compare='';
    if(state.yearCompare!=null){state.compare=state.yearCompare;delete state.yearCompare;}
    if(!doc.getElementById('prefer-tables')?.checked&&!doc.body.matches('.dp-tables-only,.prefer-tables'))state.view='both';
   }
   const w={table,host,wrapper,state,p,reading,signature:'',controls:null,dirty:false,optionsOpen:false};host._gceSourceTable=table;widgets.set(table,w);active.add(w);if(lazy)lazy.observe(host);build(w);return w;
  }
  function build(w){
   const {host,state,p}=w,l=p.lang;
   const previousFocus=doc.activeElement,focusKey=host.contains(previousFocus)?previousFocus.dataset?.dvAction:null;
   const expanded={advanced:host.querySelector('.dv-advanced')?.open,filters:host.querySelector('.dv-filters')?.open};
   const selection=focusKey==='search-rows'?[previousFocus.selectionStart,previousFocus.selectionEnd,previousFocus.selectionDirection]:null;
   host.replaceChildren();const id='dv-'+(++sequence),toolbar=node('div','dv-toolbar'),group=node('div','dv-views');group.setAttribute('role','group');group.setAttribute('aria-label',L(l,'View this dataset','Afficher ce jeu de données'));
   const views={};for(const mode of ['table','chart','both']){const b=node('button','',L(l,{table:'Table',chart:'Chart',both:'Both'}[mode],{table:'Tableau',chart:'Graphique',both:'Les deux'}[mode]));b.type='button';b.dataset.dvAction='view-'+mode;b.setAttribute('aria-pressed',String(state.view===mode));b.addEventListener('click',()=>{state.view=mode;if(mode!=='table')closeOtherPlots(w);display(w);});group.append(b);views[mode]=b;}
   toolbar.append(group);
   if(!w.central){const open=node('button','dv-open-explorer',L(l,'Open in chart explorer','Ouvrir dans l’explorateur de graphiques'));open.type='button';open.dataset.dvAction='open-explorer';open.addEventListener('click',()=>{mountExplorer();if(explorer){if(!w.reading){w.state.view='table';display(w);}explorer.panel.open=true;refreshExplorer(w.table);explorer.panel.scrollIntoView({block:'start'});explorer.dataset.focus();}});toolbar.append(open);}
   let localOptions=null,localSummary=null;
   if(w.reading){
    localOptions=node('details','dv-reading-options');localOptions.open=!!w.optionsOpen;
    localOptions.addEventListener('toggle',()=>{w.optionsOpen=localOptions.open;});
    const summary=node('summary','',L(l,'Chart options','Options du graphique'));summary.dataset.dvAction='options';localOptions.append(summary,toolbar);
   }else if(w.central)host.append(toolbar);else{
    localOptions=node('details','dv-local-options');localSummary=node('summary','',L(l,'View chart','Afficher le graphique'));localSummary.dataset.dvAction='options';
    localSummary.addEventListener('click',event=>{event.preventDefault();state.view=state.view==='table'?'both':'table';if(state.view!=='table')closeOtherPlots(w);display(w);});
    localOptions.append(localSummary,toolbar);host.append(localOptions);
   }
   const controls=node('div','dv-controls');(w.reading?localOptions:host).append(controls);
   const field=(title,key,options,callback)=>{const lab=node('label','',title),s=node('select');s.id=id+'-'+key;if(key==='measure'||key==='x')s.dataset.dvAction='field-'+key;s.setAttribute('aria-label',title);lab.htmlFor=s.id;for(const [value,label]of options){const o=node('option','',label);o.value=String(value);s.append(o);}s.value=String(state[key]);if(s.value===''){s.selectedIndex=0;state[key]=s.value;}s.addEventListener('change',()=>{state[key]=s.value;callback?callback():render(w);});lab.append(s);controls.append(lab);return s;};
   const measurement=p.metrics.find(m=>m.index===Number(state.measure))||p.metrics[0];state.measure=measurement.index;
   const measures=field(L(l,'Measure','Indicateur'),'measure',p.metrics.map(m=>[m.index,m.label]),()=>{state.compare='';build(w);});
   const compare=field(L(l,'Compare with','Comparer avec'),'compare',[['',L(l,'One measure','Un seul indicateur')],...p.metrics.filter(m=>m.index!==Number(state.measure)&&m.kind===measurement.kind).map(m=>[m.index,m.label])]);
   const x=field(L(l,'Categories / time','Catégories / période'),'x',p.dimensions.map(d=>[d.index,d.label]),()=>{state.filters={};state.column='';build(w);});
   const chart=field(L(l,'Chart type','Type de graphique'),'kind',[['bars',L(l,'Bars','Barres')],['dots',L(l,'Dots','Points')],['heatmap',L(l,'Heatmap','Carte thermique')],['trend',L(l,'Trend over time','Évolution dans le temps')],...(completeResponses(p)?[['stacked',L(l,'Complete response distribution','Répartition complète des réponses')]]:[])]);
   const col=field(L(l,'Heatmap columns','Colonnes de la carte thermique'),'column',[['',L(l,'Comparable measures','Indicateurs comparables')],...p.dimensions.filter(d=>d.index!==Number(state.x)).map(d=>[d.index,d.label])]);
   field(L(l,'Order','Ordre'),'sort',[['source',L(l,'Source order','Ordre de la source')],['high',L(l,'Largest first','Valeurs décroissantes')],['low',L(l,'Smallest first','Valeurs croissantes')]]);
   field(L(l,'Maximum rows to plot','Nombre maximal de lignes'),'limit',[[20,'20'],[40,'40'],[100,'100'],[250,'250']]);
   const searchLabel=node('label','',L(l,'Find chart rows','Rechercher des lignes')),search=node('input');search.type='search';search.dataset.dvAction='search-rows';search.value=state.search;search.addEventListener('input',()=>{state.search=search.value;render(w);});searchLabel.append(search);controls.append(searchLabel);
   const filterPanel=node('details','dv-filters'),summary=node('summary','',L(l,'Filter chart rows','Filtrer les lignes du graphique')),filterBox=node('div','dv-filter-grid');filterPanel.open=!!expanded.filters;summary.dataset.dvAction='filter-options';filterPanel.append(summary,filterBox);controls.append(filterPanel);
   for(const d of p.dimensions.filter(d=>d.index!==Number(state.x))){if(/\(french\)|\(francais\)|_f$|_fr$/.test(norm(d.label))&&!l.startsWith('fr')||/\(english\)|\(anglais\)|_e$|_en$/.test(norm(d.label))&&l.startsWith('fr'))continue;const unique=new Set();for(const row of p.rows){const v=String(row[d.index]??'');if(v)unique.add(v);if(unique.size>300)break;}if(unique.size<2||unique.size>300)continue;const values=[...unique].sort((a,b)=>a.localeCompare(b,l,{numeric:true}));const lab=node('label','',d.label),s=node('select');s.dataset.dvAction='filter-'+d.index+':'+d.label;s.append(new Option(L(l,'All source rows','Toutes les lignes sources'),''));values.forEach(v=>s.append(new Option(v,v)));s.value=state.filters[d.index]||'';s.addEventListener('change',()=>{state.filters[d.index]=s.value;render(w);});lab.append(s);filterBox.append(lab);}
   filterPanel.hidden=!filterBox.children.length;
   const advanced=node('details','dv-advanced'),advancedTitle=node('summary','',L(l,'More chart options','Autres options du graphique')),advancedBox=node('div','dv-extra-grid');advanced.open=!!expanded.advanced;advancedTitle.dataset.dvAction='advanced-options';advanced.append(advancedTitle,advancedBox);for(const field of [...controls.children])if(field===searchLabel||field===filterPanel||field.querySelector('select[id$=\"-sort\"],select[id$=\"-limit\"]'))advancedBox.append(field);controls.append(advanced);
   const note=node('p','dv-note'),figure=node('figure','dv-figure'),caption=node('figcaption','',p.title),frame=node('div','dv-frame'),details=node('output','dv-details',L(l,'Select a mark or focus it with the keyboard for its exact value and source-row details.','Sélectionnez un point ou utilisez le clavier pour consulter sa valeur exacte et sa ligne source.'));details.setAttribute('aria-live','polite');figure.append(caption,frame,details);
   const source=node('p','dv-source');p.sources.forEach((s,i)=>{const u=typeof s==='string'?s:s.url;try{const url=new URL(u,doc.baseURI);if(!['https:','http:'].includes(url.protocol))return;const a=node('a','',s.label&&s.label!==u?s.label:L(l,'Source '+(i+1),'Source '+(i+1)));a.href=url.href;source.append(i?' · ':'',a);}catch(e){}});figure.append(source);if(w.reading){const slice=node('p','dv-note dv-slice');slice.hidden=true;host.append(slice,figure);localOptions.append(note);}else host.append(note,figure);
   const downloads=node('div','dv-downloads'),downloadStatus=node('span','dv-download-status');downloadStatus.setAttribute('role','status');for(const type of ['svg','png']){const label=L(l,'Download chart ('+type.toUpperCase()+')','Télécharger le graphique ('+type.toUpperCase()+')'),b=node('button','',label);b.type='button';b.dataset.dvAction='download-'+type;b.setAttribute('aria-label',label+': '+p.title);b.addEventListener('click',async()=>{const svg=frame.querySelector('svg');if(!svg)return;const copy=doc.createElementNS('http://www.w3.org/2000/svg','svg'),totalHeight=svg.viewBox.baseVal.height+150;copy.setAttribute('xmlns','http://www.w3.org/2000/svg');copy.setAttribute('viewBox','0 0 1100 '+totalHeight);copy.setAttribute('width','1100');copy.setAttribute('height',totalHeight);copy.innerHTML='<rect width=\"1100\" height=\"'+totalHeight+'\" fill=\"white\"/>';const g=doc.createElementNS('http://www.w3.org/2000/svg','g');g.setAttribute('transform','translate(0,70)');for(const child of svg.children)g.append(child.cloneNode(true));copy.append(g);for(const [text,y]of [[p.title.slice(0,130),30],[L(l,'Source data and definitions: ','Données sources et définitions : ')+location.href,svg.viewBox.baseVal.height+112]]){const t=doc.createElementNS('http://www.w3.org/2000/svg','text');t.setAttribute('x','8');t.setAttribute('y',y);t.setAttribute('font-size','18');t.setAttribute('fill','#142C46');t.textContent=text;copy.append(t);}const blob=new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml;charset=utf-8'});if(type==='svg'){await save(exportFilename(p.title,l,'svg'),blob,downloadStatus,l);return;}const url=URL.createObjectURL(blob),image=new Image();try{await new Promise((yes,no)=>{image.onload=yes;image.onerror=no;image.src=url;});const canvas=doc.createElement('canvas');canvas.width=1100;canvas.height=totalHeight;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(png)await save(exportFilename(p.title,l,'png'),png,downloadStatus,l);else throw Error('PNG unavailable');}catch(e){details.textContent=L(l,'Use the SVG download or print this page.','Utilisez le téléchargement SVG ou imprimez cette page.');}finally{URL.revokeObjectURL(url);}});downloads.append(b);}
   const recordsLabel=L(l,'Download filtered rows (CSV)','Télécharger les lignes filtrées (CSV)'),records=node('button','',recordsLabel);records.type='button';records.dataset.dvAction='download-csv';records.setAttribute('aria-label',recordsLabel+': '+w.p.title);records.addEventListener('click',async()=>{await save(exportFilename(w.p.title,l),new Blob([csvText(w.p.headers,filteredRows(w.p,state))],{type:'text/csv;charset=utf-8'}),downloadStatus,l);});
   let formats=null;
   if(w.reading){formats=node('div','dv-reading-formats');formats.append(...downloads.children);localOptions.append(formats);}
   downloads.append(records,downloadStatus);
   host.append(downloads);
   if(w.central){const copyLabel=L(l,'Copy selected evidence','Copier les données sélectionnées'),copy=node('button','',copyLabel),feedback=node('span','dv-copy-status');copy.type='button';copy.dataset.dvAction='copy';copy.setAttribute('aria-label',copyLabel+': '+w.p.title);feedback.setAttribute('role','status');copy.addEventListener('click',async()=>{const data=[w.p.title,...w.p.sources.map(x=>x.label+' '+x.url),csvText(w.p.headers,filteredRows(w.p,state)),L(l,'Missing and suppressed values are not zero.','Les valeurs absentes ou supprimées ne sont pas des zéros.')].join('\n');feedback.textContent=await copyText(data)?L(l,'Evidence copied.','Données copiées.'):L(l,'Clipboard unavailable. Download the filtered rows instead.','Presse-papiers indisponible. Téléchargez plutôt les lignes filtrées.');});downloads.append(copy,feedback);}
   const method=node('p','dv-method',L(l,'Each mark uses a published source row. Groups may overlap; rows are never added or averaged. Question wording, response bases, reporting periods and populations can differ. A higher value is not always better. Missing and suppressed values are not zero.','Chaque point représente une ligne source publiée. Les groupes peuvent se chevaucher; aucune somme ni moyenne des lignes n’est calculée. Les questions, bases, périodes et populations peuvent différer. Une valeur élevée n’est pas toujours préférable. Les valeurs absentes ou supprimées ne sont pas des zéros.'));if(w.reading){localOptions.append(method);host.append(localOptions);}else host.append(method);
   w.controls={views,controls,note,figure,frame,details,downloads,method,formats,compare,col,chart,localOptions,localSummary};display(w);
   // Rebuilding the source widget must not reset a keyboard user's position or move focus from another widget.
   if(focusKey&&doc.activeElement===doc.body){
    const actions=[...host.querySelectorAll('[data-dv-action]')];
    const available=b=>b&&!b.disabled&&b.getClientRects().length>0;
    const target=[actions.find(b=>b.dataset.dvAction===focusKey),actions.find(b=>b.dataset.dvAction==='options'),views[state.view]].find(available);
    target?.focus({preventScroll:true});
    if(target?.dataset.dvAction==='search-rows'&&selection)target.setSelectionRange(...selection);
   }
  }
  function closeOtherPlots(w){
   if(w.reading)return;
   for(const x of active)if(x!==w&&!x.reading&&x.state.view!=='table'){x.state.view='table';display(x);if(x.controls?.localOptions){x.optionsOpen=false;x.controls.localOptions.open=false;}}
   if(!w.central&&explorer?.current&&explorer.current.state.view!=='table'){explorer.current.state.view='table';display(explorer.current);}
  }
  function display(w){const {state,controls:c,wrapper}=w,show=state.view!=='table';if(c.localOptions&&!w.reading){const returnFocus=!show&&c.localOptions.contains(doc.activeElement)&&doc.activeElement!==c.localSummary;c.localOptions.open=show;c.localSummary.textContent=show?L(w.p.lang,'Hide chart','Masquer le graphique'):L(w.p.lang,'View chart','Afficher le graphique');if(returnFocus)c.localSummary.focus();}for(const [view,b]of Object.entries(c.views))b.setAttribute('aria-pressed',String(state.view===view));wrapper.toggleAttribute('data-dv-hidden',state.view==='chart');for(const n of [c.controls,c.note,c.figure,c.method])n.hidden=!show;c.downloads.hidden=false;for(const n of c.downloads.children)n.hidden=!show&&n.dataset?.dvAction!=='download-csv'&&!n.classList.contains('dv-download-status');if(show)render(w);if(c.formats)c.formats.hidden=!show;}
  function render(w){
   const {p,state,controls:c}=w,l=p.lang,pts=points(p,state);c.frame.replaceChildren();c.frame.classList.remove('dv-responsive-bars');c.details.classList.remove('dv-point-selected');c.col.closest('label').hidden=state.kind!=='heatmap';c.compare.closest('label').hidden=state.kind==='stacked'||state.kind==='heatmap';
   const trend=trendAllowed(p,pts);c.chart.querySelector('option[value="trend"]').disabled=!trend;
   let reason='';if(!pts.uniqueCategories&&['bars','dots','stacked'].includes(state.kind))reason=L(l,'Several source rows share this category. Use the table filters or More chart options to select one question, group, period or population per category. No totals or averages are calculated.','Plusieurs lignes partagent cette catégorie. Utilisez les filtres du tableau ou Autres options du graphique pour choisir une question, un groupe, une période ou une population par catégorie. Aucune somme ni moyenne n’est calculée.');if(state.kind==='trend'&&!trend)reason=L(l,'Choose a year or period column with one source row per period. Use the filters to separate groups, questions or populations.','Choisissez une colonne de période avec une ligne par période. Filtrez les groupes, questions ou populations.');
   if(state.kind==='heatmap'&&state.column!==''&&!pivot(p,pts,state.column))reason=L(l,'This selection has repeated cells or too many categories. Filter to one row per category pair; no sum or average is calculated.','Cette sélection contient des cellules répétées ou trop de catégories. Filtrez pour obtenir une ligne par paire; aucune somme ni moyenne n’est calculée.');
   if(state.kind==='heatmap'&&state.column===''&&p.metrics.filter(m=>m.kind===pts.metrics[0]?.kind).length<2)reason=L(l,'Choose a second category for the heatmap columns, or use bars or dots.','Choisissez une deuxième catégorie pour les colonnes, ou utilisez des barres ou des points.');
   if(!pts.rows.length||!pts.rows.some(r=>r.values.some(finite)))reason=L(l,'No published numeric values match these chart filters. Missing or suppressed cells are not plotted as zero.','Aucune valeur numérique publiée ne correspond aux filtres. Les cellules absentes ou supprimées ne sont pas représentées par zéro.');
   c.note.textContent=(p.scope==='displayed'?L(l,'This chart uses the currently displayed table rows. ','Ce graphique utilise les lignes affichées du tableau. '):L(l,'This chart uses matching source rows, including rows beyond the table’s current page. ','Ce graphique utilise les lignes correspondantes, y compris celles au-delà de la page du tableau. '))+L(l,'Plotting ','Affichage de ')+Math.min(pts.rows.length,pts.total).toLocaleString(l)+' / '+pts.total.toLocaleString(l)+L(l,' rows. Refine the filters or change the row limit.',' lignes. Précisez les filtres ou modifiez la limite.');
   const slice=w.reading&&w.host.querySelector('.dv-slice');
   if(slice){const parts=Object.entries(state.filters||{}).filter(([,v])=>v).map(([i,v])=>(p.headers[Number(i)]||'')+(l.startsWith('fr')?'\u202f: ':': ')+v);slice.hidden=!parts.length;slice.textContent=parts.length?L(l,'This chart shows '+parts.join(', ')+'. The table lists every row, and Chart options can show other rows.','Ce graphique présente '+parts.join(', ')+'. Le tableau contient toutes les lignes, et Options du graphique permet d’en afficher d’autres.'):'';}
   if(reason){c.frame.append(node('p','dv-empty',reason));w.host.querySelectorAll('.dv-downloads button,.dv-reading-formats button').forEach(b=>b.disabled=!w.reading||!!b.closest('.dv-reading-formats')||!pts.rows.length);return;}
   w.host.querySelectorAll('.dv-downloads button,.dv-reading-formats button').forEach(b=>b.disabled=false);
   if(w.reading&&state.kind==='bars'&&pts.rows.length<=40&&pts.rows.every(r=>r.values.every(v=>v===null||v>=0))){
    c.frame.append(phoneBars(p,pts));c.frame.classList.add('dv-responsive-bars');
   }else c.frame.classList.remove('dv-responsive-bars');
   c.frame.append(svgPlot(p,pts,state,c.details));
  }
  function inView(table){
   if(!table.isConnected||table.closest('.dv-widget,.dv-explorer,.gcw-dialog,[data-no-visual],[hidden],[aria-hidden="true"]'))return false;
   const lang=table.closest('[lang]')?.lang||doc.documentElement.lang;
   if(lang.slice(0,2)!==doc.documentElement.lang.slice(0,2))return false;
   return !!table.getClientRects().length;
  }
  function chartContext(table,raw=false){
   const section=table.closest('.evidence-chart,section[id],section:has(> h2),section:has(> h3),.gce-data-block,.dp-trend');
   const heading=section?.querySelector(':scope > h2,:scope > h3,:scope > h4');
   return raw?rawText(heading):localText(heading,table);
  }
  function chartKey(table,p){
   const section=table.closest('.evidence-chart,section[id],.gce-data-block,.dp-trend');
   // Keep existing shared chart links stable even though the visible labels are translated.
   const localized=racializedTable(table),supplied=localized&&(table._gceVisualData||win.GCEChartTableData?.(table));
   const rawTitle=localized&&!supplied?(rawText(table.caption)||table.closest('[aria-label]')?.getAttribute('aria-label')||chartContext(table,true)||p.title):p.title;
   const rawHeaders=localized&&!supplied?headerCells(table).map(c=>strip(rawText(c))):p.headers;
   const text=[section?.id||'',table.id||'',chartContext(table,localized),rawTitle,...rawHeaders].join('|');
   let hash=2166136261;for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
   return (hash>>>0).toString(36);
  }
  function chartNotes(table,p){
   const box=node('div','dv-explorer-context');
   const section=table.closest('.evidence-chart,.gce-data-block,section[id],.dp-trend');
   const context=section?.querySelector(':scope > .chart-context,:scope > .gce-explain,:scope > .dp-trend-note');
   if(localText(context,table))box.append(node('p','dv-note',localText(context,table)));
   if(surveyPercentMatrix(table))box.append(node('p','dv-note',L(p.lang,'This chart uses percentages. The response counts are in the original table.','Ce graphique utilise des pourcentages. Les nombres de réponses figurent dans le tableau original.')));
   if(p.sources.length){const line=node('p','dv-source',L(p.lang,'Original source: ','Source originale : '));for(const [i,source] of p.sources.entries()){try{const u=new URL(source.url,doc.baseURI);if(!['https:','http:'].includes(u.protocol))continue;const a=node('a','',source.label&&source.label!==source.url?source.label:u.hostname);a.href=u.href;line.append(i?' · ':'',a);}catch{}}box.append(line);}
   return box;
  }
  function sourceTable(p){
   const wrap=node('div','dv-explorer-table');const tab=node('table');tab.append(node('caption','',p.title));
   const head=tab.createTHead().insertRow();for(const h of p.headers){const th=node('th','',h);th.scope='col';head.append(th);}
   const body=tab.createTBody();
   for(const row of p.rows.slice(0,100)){const tr=body.insertRow();row.forEach((cell,i)=>{const td=node(i===0?'th':'td','',String(cell??''));if(i===0)td.scope='row';tr.append(td);});}
   wrap.append(tab);if(p.rows.length>100)wrap.append(node('p','dv-note',L(p.lang,'Preview: first 100 source rows. Use the original table for full browsing.','Aperçu : 100 premières lignes sources. Consultez le tableau original pour parcourir toutes les lignes.')));return wrap;
  }
  function mountExplorer(){
   if(explorer||!doc.body)return;
   const hubAnchor=doc.querySelector('main[data-gce-reader-hub="racialized"] [data-gce-chart-explorer-anchor]');
   const anchor=hubAnchor||doc.querySelector('#gce-global-shell')||doc.querySelector('main,article');
   if(!anchor)return;
   const panel=node('details','dv-explorer');panel.id='gce-chart-explorer';
   const summary=node('summary','dv-explorer-summary'),body=node('div','dv-explorer-body'),desc=node('p','dv-explorer-desc');
   const controls=node('div','dv-explorer-controls'),familyLabel=node('label'),family=node('select'),datasetLabel=node('label'),dataset=node('select'),refresh=node('button'),status=node('p','dv-explorer-status'),slot=node('div','dv-explorer-slot'),original=node('button','dv-original'),share=node('button','dv-share'),shareStatus=node('p','dv-share-status');
   family.id='gce-chart-family';dataset.id='gce-chart-dataset';familyLabel.htmlFor=family.id;datasetLabel.htmlFor=dataset.id;
   const familyText=node('span'),datasetText=node('span');familyLabel.append(familyText,family);datasetLabel.append(datasetText,dataset);
   refresh.type=original.type=share.type='button';status.setAttribute('role','status');shareStatus.setAttribute('role','status');original.hidden=share.hidden=true;
   controls.append(familyLabel,datasetLabel,refresh);body.append(desc,controls,status,original,share,shareStatus,slot);panel.append(summary,body);
   if(anchor.id==='gce-global-shell'){
    // Place the explorer after the page title so the title is the first content. Keep the old position when no title exists yet.
    const mainEl=doc.querySelector('main,[role="main"]');
    const title=mainEl&&[...mainEl.querySelectorAll('h1')].find(h=>!h.closest('dialog,[hidden],[aria-hidden="true"],.dv-explorer'));
    const target=mainEl?.getAttribute('data-gce-explorer-anchor'),destination=target&&mainEl.querySelector(target),profileTools=mainEl?.querySelector('[data-gce-profile-tools]');
    if(profileTools)profileTools.prepend(panel);
    else if(destination)destination.append(panel);
    else if(title){const block=title.closest('header,.hero,.gce-intro,.gcw-hero,.page-heading')||title;let owner=block.contains(mainEl)?title:block;while(owner.nextElementSibling?.matches('p,.lead,.scope-note,.gce-intro'))owner=owner.nextElementSibling;owner.after(panel);}else anchor.after(panel);
   }else anchor.prepend(panel);
   explorer={panel,summary,desc,familyText,datasetText,family,dataset,refresh,status,slot,original,share,shareStatus,records:[],current:null,selected:null,requested:new URL(win.location.href).searchParams.get('chart'),periodByTable:new WeakMap(),settingsByTable:new WeakMap(),gapByTable:new WeakMap()};
   family.addEventListener('change',()=>{explorer.requested=null;fillDatasets();});dataset.addEventListener('change',()=>{explorer.requested=null;selectDataset();});
   refresh.addEventListener('click',()=>refreshExplorer(explorer.selected));
   original.addEventListener('click',()=>{const t=explorer.selected;if(!t?.isConnected)return;const wrap=t.closest('.table-scroll,.gce-table-wrap,.gcw-table-wrap,.tblwrap,.eq-table-scroll,.eq-native-table-wrap,.scroll')||t;wrap.removeAttribute('data-dv-hidden');const w=widgets.get(t);if(w){w.state.view='table';display(w);}if(!wrap.hasAttribute('tabindex'))wrap.tabIndex=-1;wrap.focus({preventScroll:true});wrap.scrollIntoView({block:'start'});});
   share.addEventListener('click',async()=>{const e=explorer,r=e.records.find(x=>x.table===e.selected);if(!r)return;const current=new URL(win.location.href),u=new URL(current.pathname,current.origin);
    // Keep only public selectors; never share arbitrary search text or unrelated parameters.
    for(const k of ['lang','org','dept','group','topic','view','question','branch','peer'])if(current.searchParams.has(k))u.searchParams.set(k,current.searchParams.get(k));
    u.searchParams.set('chart',r.id);
    const period=slot.querySelector('#gce-chart-period-series');if(period&&period.value!=='all'){const row=r.p.rows[Number(period.value)];if(row&&String(row[0]).length<=160)u.searchParams.set('chartSeries',String(row[0]));}
    if(slot.querySelector('#gce-chart-gap-view')?.value==='gap')u.searchParams.set('chartGap','1');
    if(e.current){const config=JSON.stringify(publicChartSettings(e.current.p,e.current.state));if(config.length<=1200)u.searchParams.set('chartConfig',config);}
    u.hash='gce-chart-explorer';
    if(await copyText(u.href))shareStatus.textContent=L(doc.documentElement.lang,'Chart link copied.','Lien du graphique copié.');else{shareStatus.replaceChildren(node('span','',L(doc.documentElement.lang,'Copy this link: ','Copiez ce lien : ')));const a=node('a','',u.href);a.href=u.href;shareStatus.append(a);}
   });
   panel.addEventListener('toggle',()=>{if(panel.open){if(!explorer.current||!explorer.selected?.isConnected)refreshExplorer(explorer.selected);}else{if(explorer.current&&explorer.selected)explorer.settingsByTable.set(explorer.selected,{title:explorer.current.p.title,settings:publicChartSettings(explorer.current.p,explorer.current.state)});slot.replaceChildren();explorer.current=null;}});
   translateExplorer();if(explorer.requested){panel.open=true;refreshExplorer();}
  }
  function translateExplorer(){
   if(!explorer)return;const e=explorer,l=doc.documentElement.lang||'en';
   e.summary.textContent=L(l,'Explore charts and data','Explorer les graphiques et les données');
   e.desc.textContent=L(l,'Choose a topic and a published table. Each view retains its own source, population and reporting period.','Choisissez un sujet et un tableau publié. Chaque vue conserve sa source, sa population et sa période de référence.');
   e.familyText.textContent=L(l,'Topic','Sujet');e.datasetText.textContent=L(l,'Published table','Tableau publié');e.refresh.textContent=L(l,'Refresh available tables','Actualiser les tableaux disponibles');e.original.textContent=L(l,'Go to original table','Accéder au tableau original');e.share.textContent=L(l,'Share selected chart','Partager le graphique sélectionné');
  }
  function refreshExplorer(preferred=null){
   if(!explorer?.panel.open)return;const e=explorer,l=doc.documentElement.lang||'en';translateExplorer();
   for(const x of active)if(x.state.view!=='table'){x.state.view='table';display(x);}
   const records=[];
   for(const t of doc.querySelectorAll('main table,article table')){
    if(!inView(t))continue;
    const p=dataFor(t);if(!p?.metrics.length||!p.dimensions.length)continue;
    const context=chartContext(t),key=chartFamily(context||p.title,p.title);
    const baseKey=chartKey(t,p),ordinal=records.filter(x=>x.id.split('.')[0]===baseKey).length;records.push({table:t,p,key,id:baseKey+'.'+ordinal,label:[context&&context!==p.title?context:'',p.title].filter(Boolean).join(' · ')});
   }
   e.records=records;
   const legacyTables={'1o92za6.0':'t4','fqvtd5.0':'t5'};
   const requested=e.requested&&(records.find(r=>racializedTable(r.table)&&legacyTables[e.requested]===r.table.id)||records.find(r=>r.id===e.requested));
   if(requested)preferred=requested.table;
   else if(!preferred&&e.selected&&racializedTable(e.selected))preferred=e.selected;
   const old=records.find(r=>r.table===preferred),selectedFamily=old?.key||e.family.value;
   e.family.replaceChildren();for(const [id,en,fr] of families)if(records.some(r=>r.key===id))e.family.append(new Option(L(l,en,fr),id));
   if([...e.family.options].some(o=>o.value===selectedFamily))e.family.value=selectedFamily;
   e.family.disabled=!records.length;
   e.status.textContent=records.length?L(l,records.length+' chartable tables in the current page view.',records.length+' tableaux pouvant être visualisés dans la vue actuelle.'):L(l,'No chartable published table is visible yet. Select a department, open a data section or load a table, then refresh.','Aucun tableau publié pouvant être visualisé n’est encore visible. Choisissez un ministère, ouvrez une section de données ou chargez un tableau, puis actualisez.');
   fillDatasets(preferred);
  }
  function fillDatasets(preferred=null){
   const e=explorer;e.dataset.replaceChildren();
   e.records.filter(r=>r.key===e.family.value).forEach((r,i)=>e.dataset.append(new Option(r.label+' ('+(i+1)+')',String(e.records.indexOf(r)))));
   const index=e.records.findIndex(r=>r.table===preferred);if([...e.dataset.options].some(o=>o.value===String(index)))e.dataset.value=String(index);
   e.dataset.disabled=!e.dataset.options.length;selectDataset();
  }
  function selectDataset(){
   const e=explorer,r=e.dataset.value!==''?e.records[Number(e.dataset.value)]:null;if(e.current&&e.selected){e.settingsByTable.set(e.selected,{title:e.current.p.title,settings:publicChartSettings(e.current.p,e.current.state)});}e.slot.replaceChildren();e.shareStatus.replaceChildren();e.current=null;e.selected=r?.table||null;e.original.hidden=e.share.hidden=!r;
   if(!r)return;
   if(!inView(r.table)){e.status.textContent=L(doc.documentElement.lang,'This table is no longer in the current view. Refresh available tables.','Ce tableau ne figure plus dans la vue actuelle. Actualisez les tableaux disponibles.');e.original.hidden=e.share.hidden=true;return;}
   const p=dataFor(r.table);if(!p?.metrics.length||!p.dimensions.length){e.status.textContent=L(doc.documentElement.lang,'This table has changed. Refresh available tables.','Ce tableau a changé. Actualisez les tableaux disponibles.');return;}
   const host=node('section','dv-widget'),preview=node('div','dv-explorer-preview');host.setAttribute('aria-label',L(p.lang,'Consolidated chart options','Options de graphique regroupées'));
   e.slot.append(chartNotes(r.table,p));
   const period=periodColumns(p),gap=representationGap(p),shared=e.requested===r.id?new URL(win.location.href).searchParams:null;
   let sharedConfig=null;if(shared){try{const raw=shared.get('chartConfig');if(raw&&raw.length<=1200)sharedConfig=JSON.parse(raw);}catch{}}
   function show(profile,trend=false,gapView=false){
    preview.replaceChildren();const wrapper=sourceTable(profile);preview.append(wrapper);
    const state=makeState(profile);state.view='chart';if(gapView){state.measure=profile.headers.length-1;state.compare='';}if(trend){state.kind='trend';state.x=0;state.measure=profile.metrics[0].index;state.compare='';}const saved=e.settingsByTable.get(r.table);const config=sharedConfig||(saved?.title===profile.title?saved.settings:null);if(config)Object.assign(state,publicChartSettings(profile,config));
    const w={table:r.table,host,wrapper,state,p:profile,central:true,controls:null};e.current=w;closeOtherPlots(w);build(w);
   }
   if(gap){const choice=node('label','dv-gap-choice'),select=node('select');select.id='gce-chart-gap-view';choice.htmlFor=select.id;
    choice.append(node('span','',L(p.lang,'Representation view','Vue de la représentation')),select);
    select.append(new Option(L(p.lang,'Published representation and availability','Représentation et disponibilité publiées'),'original'),new Option(L(p.lang,'Calculated representation gap (percentage points)','Écart de représentation calculé (points de pourcentage)'),'gap'));
    e.slot.append(choice);
    const explanation=node('p','dv-note',L(p.lang,'Gap = published representation minus published availability for the same source row. A benchmark is not a target. No headcount is inferred; missing or suppressed values remain missing.','Écart = représentation publiée moins disponibilité publiée pour la même ligne source. Un point de référence n’est pas une cible. Aucun effectif n’est estimé; les valeurs absentes ou supprimées restent absentes.'));
    explanation.hidden=true;e.slot.append(explanation);
    select.addEventListener('change',()=>{sharedConfig=null;const useGap=select.value==='gap';e.gapByTable.set(r.table,useGap);explanation.hidden=!useGap;show(useGap?gap:p,false,useGap);});
    const useGap=shared?shared.get('chartGap')==='1':!!e.gapByTable.get(r.table);select.value=useGap?'gap':'original';explanation.hidden=!useGap;
   }
   if(period.length&&!gap){const choice=node('label','dv-period-choice'),select=node('select');select.id='gce-chart-period-series';choice.htmlFor=select.id;
    choice.append(node('span','',L(p.lang,'View by group or period','Afficher par groupe ou période')),select);
    select.append(new Option(L(p.lang,'Compare groups (published table)','Comparer les groupes (tableau publié)'),'all'));
    p.rows.forEach((row,i)=>{if(periodProfile(p,i))select.append(new Option(L(p.lang,'Trend: ','Évolution : ')+row[0],String(i)));});
    if(select.options.length>1){e.slot.append(choice);select.addEventListener('change',()=>{sharedConfig=null;const selected=select.value==='all'?null:periodProfile(p,Number(select.value));e.periodByTable.set(r.table,selected?String(p.rows[Number(select.value)][0]):null);show(selected||p,!!selected);});}
   }
   e.slot.append(host,preview);const c=e.slot.querySelector('#gce-chart-period-series');let chosen=null;if(c){const label=shared?.get('chartSeries')??e.periodByTable.get(r.table);let i=label!=null?p.rows.findIndex(row=>String(row[0])===label):-1;
   if(i<0&&label!=null&&racializedTable(r.table)&&!(r.table._gceVisualData||win.GCEChartTableData?.(r.table))){
    const rawRows=visualRows(r.table,p.headers.length);
    i=rawRows.findIndex(row=>rawText(row.cells[0])===label);
   }const v=i>=0?String(i):shared?.get('chartPeriod');if(v!=null&&[...c.options].some(o=>o.value===v)){c.value=v;chosen=v==='all'?null:periodProfile(p,Number(v));if(chosen)e.periodByTable.set(r.table,String(p.rows[Number(v)][0]));}}const useGap=gap&&e.slot.querySelector('#gce-chart-gap-view')?.value==='gap';show(useGap?gap:chosen||p,!!chosen&&!useGap,!!useGap);if(shared)e.requested=null;
  }
  function enhance(table){
   if(!table.isConnected||table.closest('.dv-widget,.dv-explorer,.gcw-dialog,.evidence-chart,[data-no-visual]')||table.closest('[data-gce-own-chart]'))return;
   const p=dataFor(table);if(!p)return;let w=widgets.get(table);if(w)w.dirty=false;
   if(!p.metrics.length||!p.dimensions.length){if(w){w.wrapper.removeAttribute('data-dv-hidden');w.host.remove();active.delete(w);widgets.delete(table);}return;}
   if(!explorer&&inView(table))mountExplorer();
   if(!w)w=mount(table,p);else{const changed=w.p.headers.join('|')!==p.headers.join('|')||w.p.lang!==p.lang;w.p=p;if(changed){w.state.filters={};preferred(w.state,p);}build(w);}
  }
  let explorerTimer;const queue=table=>{if(!explorer&&table.closest('main,article')&&inView(table)){const p=dataFor(table);if(p?.metrics.length&&p.dimensions.length)mountExplorer();}if(explorer?.panel.open&&(explorer.selected===table||explorer.requested)){clearTimeout(explorerTimer);explorerTimer=setTimeout(()=>{if(explorer?.panel.open&&(explorer.selected===table||explorer.requested))refreshExplorer(explorer.selected);},250);}pending.add(table);clearTimeout(timer);timer=setTimeout(()=>{for(const t of pending){const w=widgets.get(t);if(w){if(nearby(w.host))enhance(t);else w.dirty=true;}else if(nearby(t))enhance(t);else watch(t);}pending.clear();for(const w of active)if(!w.table.isConnected){w.host.remove();active.delete(w);}},90);};
  api.update=(table,data)=>{if(data)table._gceVisualData=data;queue(table);};api.enhance=enhance;
  function init(){if([...doc.querySelectorAll('main table,article table')].some(t=>{if(!inView(t))return false;const p=dataFor(t);return p?.metrics.length&&p.dimensions.length;}))mountExplorer();if('IntersectionObserver'in win)lazy=new win.IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){const table=e.target._gceSourceTable||e.target,w=widgets.get(table);if(!w||w.dirty)enhance(table);}},{rootMargin:'400px'});doc.querySelectorAll('main table,article table').forEach(watch);const observer=new MutationObserver(changes=>{if(explorer?.panel.open&&((explorer.selected&&!inView(explorer.selected))||((!explorer.records.length||explorer.requested)&&changes.some(c=>!c.target.parentElement?.closest('.dv-explorer')&&!c.target.closest?.('.dv-explorer')&&[...c.addedNodes].some(n=>n.nodeType===1&&(n.matches('table')||n.querySelector?.('table'))))))){clearTimeout(explorerTimer);explorerTimer=setTimeout(()=>{if(explorer?.panel.open)refreshExplorer();},250);}for(const c of changes){const element=c.target.nodeType===1?c.target:c.target.parentElement;if(element?.closest('.dv-widget,.dv-explorer'))continue;const table=element?.closest('table');if(table)queue(table);for(const n of c.addedNodes)if(n.nodeType===1&&!n.closest('.dv-widget,.dv-explorer')){if(n.matches('table'))queue(n);n.querySelectorAll?.('table').forEach(queue);}}});observer.observe(doc.body,{childList:true,subtree:true,characterData:true});new MutationObserver(()=>{for(const w of active)queue(w.table);translateExplorer();if(explorer?.panel.open)refreshExplorer();}).observe(doc.documentElement,{attributes:true,attributeFilter:['lang']});}
  doc.addEventListener('change',event=>{if(event.target.id==='prefer-tables'&&event.target.checked)for(const w of [...active,...(explorer?.current?[explorer.current]:[])]){w.state.view='table';display(w);}});
  if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',init,{once:true});else init();
 }
 api.start=start;return api;
});
