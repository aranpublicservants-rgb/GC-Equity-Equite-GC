/* Hidden facts, drawings for set 5: links between published datasets. Loaded by core.js.
 * Each chart is described in data/hidden-facts/set-5.json (figures.C). Points are [name, x, y, extra], and s is
 * [strength, low, high, p, count, strength with size held constant, strength inside departments].
 * Strength is Spearman's rank correlation. Groups of three use the middle (median) value. */
GCEHiddenFacts.define(5, H => {
'use strict';
const {T,pc,el,mk,line,txt,path,RED,BL,MU,INK,drawing,upd,D}=H,nf=(v,d)=>H.nf(v,d).replace(/^-(0[.,]?0*)$/,'$1');let L=0;
const N=D.names,SPEC=D.C,st={},last={};
// Text is measured off the page, so a long page is not laid out again for every label.
let pen=null;const tw=(t,b)=>{if(!pen){pen=document.createElement('canvas').getContext('2d');pen.f=getComputedStyle(document.body).fontFamily;}pen.font=(b?'700 ':'')+'13px '+pen.f;return pen.measureText(t).width;};
const squeeze=(e,w)=>{e.setAttribute('textLength',w);e.setAttribute('lengthAdjust','spacingAndGlyphs');};
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const nm=i=>N[i][L],p1=v=>nf(v,Math.abs(v)<10&&v%1?1:v%1?1:0);
const val=(v,u)=>v==null?T('Hidden','Masqué'):u==='%'?pc(v,v%1?1:0):u==='pt'?nf(v,v%1?1:0)+T(' points','\u00a0points'):nf(v,v%1?1:0);
const med=a=>{const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;};
const ranks=a=>{const o=a.map((v,i)=>[v,i]).sort((x,y)=>x[0]-y[0]),r=[];for(let i=0;i<o.length;){let j=i;while(j<o.length&&o[j][0]===o[i][0])j++;for(let k=i;k<j;k++)r[o[k][1]]=(i+j-1)/2;i=j;}return r;};
const corr=(a,b)=>{const n=a.length,m=(n-1)/2;let s=0,x=0,y=0;for(let i=0;i<n;i++){const p=a[i]-m,q=b[i]-m;s+=p*q;x+=p*p;y+=q*q;}return s/Math.sqrt(x*y);};
const UN={dept:['departments','ministères'],team:['teams','équipes'],branch:['branches','directions générales'],prov:['provinces, territories and regions','provinces, territoires et régions'],job:['job groups','groupes professionnels'],q:['survey questions','questions du sondage']};
const un=c=>UN[c.k][L];
// Several datasets can share one chart: a group choice and a period slider.
const groups=c=>[...new Set(c.d.map(d=>d.g?d.g[0]:''))];
const pick=(k)=>{const c=SPEC[k],s=st[k],g=c.d.filter(d=>(d.g?d.g[0]:'')===s.g);return g[Math.min(s.i,g.length-1)];};
const X=k=>(pick(k).x||SPEC[k].x)[L],Y=k=>(pick(k).y||SPEC[k].y)[L];
// Equal values are put in a fixed mixed order, so the second measure never decides who lands in which third.
const order=d=>{const n=d.p.length;return d.p.map((p,i)=>[p,(i*7919+13)%(n%7919?n:n+1),i]).sort((a,b)=>a[0][1]-b[0][1]||a[1]-b[1]||a[2]-b[2]).map(q=>q[0]);};
const thirds=d=>{const p=order(d),t=Math.floor(p.length/3);return [p.slice(0,t),p.slice(t,p.length-t),p.slice(p.length-t)];};
const word=s=>s[1]<=0&&s[2]>=0?T('no clear link','aucun lien clair'):Math.abs(s[0])>=.5?T('strong','fort'):Math.abs(s[0])>=.3?T('moderate','modéré'):T('weak','faible');
const VIEWS={dots:['Dots','Points'],thirds:['Three groups','Trois groupes'],pairs:['Highest and lowest','Extrêmes'],map:['Map','Carte'],shuffle:['Shuffle test','Test du hasard']};

function choices(ct,k,list,get,set,label){const g=el(ct,'div',null,'gce-hf-choices');g.setAttribute('role','group');g.setAttribute('aria-label',label);list.forEach(([v,n])=>{const b=el(g,'button',n);b.type='button';b.dataset.k=v;b.setAttribute('aria-pressed',String(get()===v));b.onclick=()=>{set(v);[...g.children].forEach(z=>z.setAttribute('aria-pressed',String(z===b)));};});return g;}
function controls(ct,k){
  const c=SPEC[k],s=st[k],gs=groups(c);
  if(gs.length>1)choices(ct,k,gs.map(g=>[g,(c.d.find(d=>d.g&&d.g[0]===g).g)[L]]),()=>s.g,v=>{s.g=v;s.sh=null;upd(k);const q=drawing(k)?.parentElement.querySelector(`.gce-hf-controls button[data-k="${CSS.escape(v)}"]`);q&&q.focus();},T('Choose the group','Choisir le groupe'));
  if(c.v.length>1)choices(ct,k,c.v.map(v=>[v,VIEWS[v][L]]),()=>s.v,v=>{s.v=v;upd(k,1);if(v==='shuffle')shuffle(k);},T('Choose the view','Choisir la vue'));
  const per=c.d.filter(d=>(d.g?d.g[0]:'')===s.g);
  if(per.length>1){
    const w=el(ct,'div',null,'gce-hf-time'),b=el(w,'button',T('Play','Lecture')),l=el(w,'label'),r=el(w,'input');b.type='button';r.type='range';r.min=0;r.max=per.length-1;r.step=1;r.id='gce-hf-t5-'+k;l.htmlFor=r.id;
    const order=[...per].map((d,i)=>[d,i]).sort((a,z)=>a[0].l[0]<z[0].l[0]?-1:1),pos=()=>order.findIndex(q=>q[1]===s.i),show=()=>{const t=order[pos()][0].l[L];l.textContent=T('Period: ','Période : ')+t;r.value=pos();r.setAttribute('aria-valuetext',t);};
    const go=i=>{s.i=order[i][1];s.sh=null;show();upd(k,1);};r.oninput=()=>{stop(k);b.textContent=T('Play','Lecture');go(+r.value);};
    b.onclick=()=>{if(s.t){stop(k);b.textContent=T('Play','Lecture');return;}let i=-1;b.textContent=T('Stop','Arrêt');const step=()=>{i++;if(i>=order.length||!b.isConnected){stop(k);b.textContent=T('Play','Lecture');return;}go(i);s.t=setTimeout(step,1500);};step();};show();
  }
  if(c.k==='dept'||c.k==='job'||c.k==='q'||c.k==='prov'||c.k==='team'||c.k==='branch'){
    const ids=[...new Set(per.flatMap(d=>d.p.map(p=>p[0])))].sort((a,b)=>nm(a).localeCompare(nm(b)));
    const lab=el(ct,'label',c.k==='job'?T('Find a job group','Trouver un groupe professionnel'):c.k==='q'?T('Find a question','Trouver une question'):c.k==='prov'?T('Find a province or territory','Trouver une province ou un territoire'):T('Find a department','Trouver un ministère'),'gce-hf-pick'),o=el(ct,'select');o.id='gce-hf-f5-'+k;lab.htmlFor=o.id;
    [['',T('None','Aucun')],...ids.map(i=>[i,nm(i)])].forEach(([v,n])=>{const q=el(o,'option',n);q.value=v;q.selected=String(s.h??'')===String(v);});o.onchange=()=>{s.h=o.value===''?null:+o.value;s.e=null;upd(k,1);};
  }
}
const stop=k=>{const s=st[k];clearTimeout(s.t);s.t=0;};
const move=(e,dx,dy,ms=650)=>{if(!calm()&&(Math.abs(dx)>1||Math.abs(dy)>1)&&e.animate)e.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:ms,easing:'ease-out'});};
const from=(k,id,x,y,e)=>{const m=last[k]||(last[k]={}),o=m[id];if(o)move(e,o[0]-x,o[1]-y);m[id]=[x,y];};

function strip(g,W,y,s,hist){ // the strength of the link from -1 to 1, with its range
  const x0=14,x1=W-14,x=v=>x0+(v+1)/2*(x1-x0);line(g,x0,y,x1,y,'var(--line)',2);[-1,-.5,0,.5,1].forEach(v=>{line(g,x(v),y-4,x(v),y+4,MU);txt(g,x(v),y+20,nf(v,v%1?1:0),'',v===-1?'start':v===1?'end':'middle',{style:'font-size:12px'});});
  if(!hist)mk(g,'rect',{x:x(s[1]),y:y-4,width:Math.max(3,x(s[2])-x(s[1])),height:8,fill:BL,opacity:.45});
  mk(g,'circle',{cx:x(s[0]),cy:y,r:6.5,fill:RED});return x;
}
const foot=(g,W,y,s)=>{txt(g,14,y,T('Strength of the link, and its likely range','Force du lien et marge probable'),'','start',{style:'font-size:13px'});strip(g,W,y+18,s);return y+46;};
function axis(lo,hi,n=4){const r=(hi-lo)/n||1,m=Math.pow(10,Math.floor(Math.log10(r))),q=[1,2,2.5,5,10].find(z=>z*m>=r)*m,a=[];for(let v=Math.floor(lo/q)*q;v<=hi+q*.999;v+=q)a.push(+v.toFixed(6));return a;}
const lx=(c,v)=>c.log?Math.log10(v):v;

function label(g,W,x,y,t){const e=txt(g,x,y,t,'b','start',{style:'font-size:13px'}),w=Math.min(tw(t,1),W-16);if(tw(t,1)>W-16)squeeze(e,W-16);const X=Math.max(8,Math.min(W-w-8,x-w/2));e.setAttribute('x',X);const r=mk(g,'rect',{x:X-4,y:y-14,width:w+8,height:19,rx:3,fill:'var(--bg)',stroke:'var(--line)'});g.insertBefore(r,e);}
const says=(c,p)=>(c.k==='branch'?nm(p[3])+' · ':'')+nm(p[0])+': '+val(p[1],c.u[0])+T(' and ',' et ')+val(p[2],c.u[1]);

function dots(g,W,k){
  const c=SPEC[k],s=st[k],d=pick(k),n=d.p.length,h=W<480?300:340,x0=42,x1=W-12,y0=h-34,y1=14,all=c.d.filter(q=>(q.g?q.g[0]:'')===s.g).flatMap(q=>q.p).filter(p=>p[1]!=null&&p[2]!=null);
  const xs=all.map(p=>lx(c,p[1])),ys=all.map(p=>p[2]);let xa=c.log?[300,1000,3000,10000,30000,60000].map(Math.log10):axis(Math.min(...xs),Math.max(...xs)),ya=axis(Math.min(...ys),Math.max(...ys));
  const cut=(a,v)=>{const q=[...v].sort((m,z)=>m-z);return q[Math.min(q.length-1,Math.floor(q.length*a))];};
  if(!c.log){const m=cut(.97,xs);if(Math.max(...xs)>m*1.9&&m>0)xa=axis(Math.min(...xs),m);}{const m=cut(.97,ys);if(Math.max(...ys)>m*1.9&&m>0)ya=axis(Math.min(...ys),m);}
  const X0=xa[0],X1=xa[xa.length-1],Y0=ya[0],Y1=ya[ya.length-1],x=v=>x0+(Math.max(X0,Math.min(X1,lx(c,v)))-X0)/(X1-X0)*(x1-x0),y=v=>y0-(Math.max(Y0,Math.min(Y1,v))-Y0)/(Y1-Y0)*(y0-y1);
  ya.forEach(v=>{line(g,x0,y(v),x1,y(v),v===0?MU:'var(--line)');txt(g,x0-6,y(v)+4,nf(v,v%1?1:0),'','end',{style:'font-size:12px'});});xa.forEach((v,i)=>{const px=x0+(v-X0)/(X1-X0)*(x1-x0);if(c.log&&W<480&&i===xa.length-2)return;txt(g,px,y0+17,c.log?nf(Math.round(Math.pow(10,v)/100)*100):nf(v,v%1?1:0),'',i===xa.length-1?'end':'middle',{style:'font-size:12px'});});
  if(c.diag){const a=Math.max(X0,Y0),b=Math.min(X1,Y1);line(g,x(a),y(a),x(b),y(b),MU,1.5,{'stroke-dasharray':'5 5'});}
  const T3=thirds(d).map(q=>[med(q.map(p=>p[1])),med(q.map(p=>p[2]))]);
  const r=n>400?2.6:n>150?3.4:5,me=[];
  d.p.forEach((p,i)=>{const jx=n>150?((i*37)%11-5)*.32:0,jy=n>150?((i*53)%11-5)*.32:0,px=x(p[1])+jx,py=y(p[2])+jy,hot=s.h===p[0],e=mk(g,'circle',{cx:px,cy:py,r:hot?r+2:r,fill:hot?RED:BL,opacity:hot?1:n>150?.42:s.h!=null?.3:.7});from(k,p[0]+'_'+(p[3]??'')+(n>150?i:''),px,py,e);me.push([px,py,p,i]);if(hot)g.append(e);});
  if(c.k!=='q'){path(g,T3.map(q=>[x(q[0]),y(q[1])]),RED,2.5);T3.forEach(q=>mk(g,'rect',{x:x(q[0])-5,y:y(q[1])-5,width:10,height:10,fill:'var(--bg)',stroke:RED,'stroke-width':2.5}));}
  const near=s.e!=null&&me[s.e]?me[s.e]:s.h!=null?me.find(q=>q[2][0]===s.h):null;
  if(near){mk(g,'circle',{cx:near[0],cy:near[1],r:r+4,fill:'none',stroke:INK,'stroke-width':2});const cn=me.filter(q=>q[2][0]===s.h).length;label(g,W,near[0],near[1]<40?near[1]+28:near[1]-12,s.e==null&&cn>1?nm(s.h)+': '+cn+' '+un(c):says(c,near[2]));}
  g.onclick=e=>{const b=g.getBoundingClientRect(),q=me.map(m=>[Math.hypot(m[0]-(e.clientX-b.left),m[1]-(e.clientY-b.top)),m]).sort((a,z)=>a[0]-z[0])[0];if(q&&q[0]<26){s.e=q[1][3];s.h=n>150?s.h:q[1][2][0];upd(k,1);}};
  let yy=h+2;if(c.k==='q')yy-=20;else{mk(g,'rect',{x:14,y:yy+4,width:10,height:10,fill:'var(--bg)',stroke:RED,'stroke-width':2.5});txt(g,31,yy+13,T('Middle value of each third','Valeur du milieu de chaque tiers'),'','start',{style:'font-size:13px'});}
  if(c.diag){yy+=20;line(g,8,yy+9,26,yy+9,MU,1.5,{'stroke-dasharray':'5 5'});txt(g,31,yy+13,T('Equal on both','Égalité'),'','start',{style:'font-size:13px'});}
  if(d.p.some(p=>p[2]>Y1||lx(c,p[1])>X1)){yy=H.wrap(g,8,yy+34,W-16,FAR(),'',16,{style:'font-size:13px'})-26;}
  return foot(g,W,yy+38,d.s);
}
function three(g,W,k){
  const c=SPEC[k],s=st[k],d=pick(k),t=thirds(d),h=290,y0=h-52,y1=22,ys=d.p.map(p=>p[2]).sort((a,b)=>a-b),n=ys.length,hi=ys[Math.min(n-1,Math.floor(n*.97))],lo=ys[Math.floor(n*.03)],ya=axis(Math.min(lo,ys[0]>=0?0:lo),hi,4),Y0=ya[0],Y1=ya[ya.length-1],y=v=>y0-(Math.max(Y0,Math.min(Y1,v))-Y0)/(Y1-Y0)*(y0-y1),x0=40,cw=(W-x0-6)/3;
  ya.forEach(v=>{line(g,x0,y(v),W-6,y(v),v===0?MU:'var(--line)');txt(g,x0-6,y(v)+4,nf(v,v%1?1:0),'','end',{style:'font-size:12px'});});
  const nms=[T('Lowest third','Tiers inférieur'),T('Middle third','Tiers du milieu'),T('Highest third','Tiers supérieur')],r=n>400?2.3:n>150?3:4.5;
  t.forEach((q,j)=>{const cx=x0+cw*(j+.5),m=med(q.map(p=>p[2])),used={};[...q].sort((a,b)=>a[2]-b[2]).forEach((p,i)=>{const b=Math.round(y(p[2])/(r*1.5)),u=used[b]=(used[b]||0)+1,off=(u%2?1:-1)*Math.floor(u/2)*r*1.9,px=cx+Math.max(-cw/2+8,Math.min(cw/2-8,off)),py=y(p[2]),hot=s.h===p[0],e=mk(g,'circle',{cx:px,cy:py,r:hot?r+2:r,fill:hot?RED:BL,opacity:hot?1:n>150?.4:s.h!=null?.3:.55});from(k,p[0]+'_'+(p[3]??'')+(n>150?d.p.indexOf(p):''),px,py,e);});
    line(g,cx-cw/2+8,y(m),cx+cw/2-8,y(m),RED,3);const o=txt(g,cx,y(m)-8,val(m,c.u[1]),'b','middle',{style:'font-size:17px'});g.append(o);txt(g,cx,h-28,nms[j],'','middle',{style:'font-size:13px'});txt(g,cx,h-11,val(med(q.map(p=>p[1])),c.u[0]),'','middle',{style:'font-size:13px'});});
  let yy=H.wrap(g,14,h+16,W-24,T('Red lines: the middle value for ','Lignes rouges : valeur du milieu pour ')+Y(k)+T('. Under each group: the middle value for ','. Sous chaque groupe : valeur du milieu pour ')+X(k)+'.','',16,{style:'font-size:13px'});
  if(d.p.some(p=>p[2]>Y1))yy=H.wrap(g,14,yy,W-24,FAR(),'',16,{style:'font-size:13px'});
  return foot(g,W,yy+12,d.s);
}
function pairs(g,W,k){
  const c=SPEC[k],s=st[k],d=pick(k),p=order(d).reverse(),m=p.length>18?8:Math.floor(p.length/2),rows=[...p.slice(0,m),null,...p.slice(-m)];if(s.h!=null&&!rows.some(q=>q&&q[0]===s.h)){const f=p.find(q=>q[0]===s.h);f&&rows.splice(m,1,f);}
  const mx=Math.max(...rows.filter(Boolean).map(q=>Math.abs(q[1]))),my=Math.max(...rows.filter(Boolean).map(q=>Math.abs(q[2]))),half=(W-20)/2,bw=half-62;let y=18;
  txt(g,10,y,T('Highest on the first measure','Les plus élevés sur la première mesure'),'b','start',{style:'font-size:13px'});y+=8;
  rows.forEach((q,i)=>{if(!q){y+=22;txt(g,10,y,T('Lowest on the first measure','Les plus bas sur la première mesure'),'b','start',{style:'font-size:13px'});y+=8;return;}
    const hot=s.h===q[0],mid=i===m&&rows.length===2*m+1&&s.h===q[0];if(mid)y+=8;y+=17;const e=txt(g,10,y,nm(q[0]),hot?'b':'','start',{style:'font-size:13px'});if(tw(nm(q[0]),hot)>W-20)squeeze(e,W-20);y+=6;
    const a=Math.max(2,Math.abs(q[1])/mx*bw),b=Math.max(2,Math.abs(q[2])/my*bw),r1=mk(g,'rect',{x:10,y,width:a,height:13,fill:BL,opacity:hot?1:.75}),r2=mk(g,'rect',{x:10+half,y,width:b,height:13,fill:RED,opacity:hot?1:.75});if(!calm()&&r1.animate)[r1,r2].forEach(z=>{z.style.transformBox='fill-box';z.style.transformOrigin='left';z.animate([{transform:'scaleX(.05)'},{transform:'none'}],{duration:500,easing:'ease-out'});});
    txt(g,14+a,y+11,val(q[1],c.u[0]),'','start',{style:'font-size:12px'});txt(g,14+half+b,y+11,val(q[2],c.u[1]),'','start',{style:'font-size:12px'});y+=14;});
  y+=24;mk(g,'rect',{x:10,y:y-10,width:12,height:12,fill:BL});y=H.wrap(g,28,y,W-40,T('First measure: ','Première mesure : ')+X(k),'',16,{style:'font-size:13px'})+2;mk(g,'rect',{x:10,y:y-10,width:12,height:12,fill:RED});y=H.wrap(g,28,y,W-40,T('Second measure: ','Deuxième mesure : ')+Y(k),'',16,{style:'font-size:13px'});
  return foot(g,W,y+14,d.s);
}
const TILE={YT:[0,0],NT:[1,0],NU:[2,0],BC:[0,1],AB:[1,1],SK:[2,1],MB:[3,1],ON:[4,1],QC:[5,1],NL:[6,1],NCR:[4,2],NB:[5,2],PE:[6,2],NS:[6,3]};
function map(g,W,k){
  const c=SPEC[k],s=st[k],d=pick(k),t=Math.min(86,(W-8)/7),ox=(W-t*7)/2,h=Math.max(88,t),mx=Math.max(...d.p.map(p=>p[1])),my=Math.max(...d.p.map(p=>p[2])),same=c.u[0]===c.u[1]&&c.same,cap=same?Math.max(mx,my):0,sc=v=>v;
  d.p.forEach(p=>{const [a,b]=TILE[p[3]],x=ox+a*t,y=6+b*(h+6),hot=s.h===p[0],H0=h-32,r=mk(g,'rect',{x:x+1,y,width:t-3,height:h,rx:3,fill:'none',stroke:hot?INK:'var(--line)','stroke-width':hot?2.5:1});txt(g,x+t/2-1,y+h-5,p[3]==='NCR'?T('NCR','RCN'):L?({NL:'T.-N.-L.',PE:'Î.-P.-É.',NS:'N.-É.',NB:'N.-B.',QC:'Qc',ON:'Ont.',MB:'Man.',SK:'Sask.',AB:'Alb.',BC:'C.-B.',YT:'Yn',NT:'T.N.-O.',NU:'Nt'})[p[3]]:p[3],hot?'b':'','middle',{style:'font-size:11px'});
    [[p[1],same?cap:mx,BL,0],[p[2],same?cap:my,RED,1]].forEach(([v,m,f,j])=>{const bh=Math.max(2,sc(v)/sc(m)*(H0-12)),bx=x+4+j*(t-8)/2,q=mk(g,'rect',{x:bx+1,y:y+h-18-bh,width:(t-8)/2-3,height:bh,fill:f});if(!calm()&&q.animate){q.style.transformBox='fill-box';q.style.transformOrigin='bottom';q.animate([{transform:'scaleY(.05)'},{transform:'none'}],{duration:600,easing:'ease-out'});}txt(g,bx+(t-8)/4,y+h-21-bh,nf(v,0),'','middle',{style:'font-size:11px'});});
    r.style.cursor='pointer';r.setAttribute('pointer-events','all');r.onclick=()=>{s.h=p[0];upd(k,1);};});
  let y=6+4*(h+6)+12;const f=d.p.find(p=>p[0]===s.h);mk(g,'rect',{x:8,y:y-10,width:12,height:12,fill:BL});y=H.wrap(g,26,y,W-36,X(k),'',16,{style:'font-size:13px'})+2;mk(g,'rect',{x:8,y:y-10,width:12,height:12,fill:RED});y=H.wrap(g,26,y,W-36,Y(k),'',16,{style:'font-size:13px'});
  if(f){y=H.wrap(g,8,y+6,W-16,says(c,f),'b',17);}
  return foot(g,W,y+16,d.s);
}
function shuffle(k){ // re-pairs the two columns at random 1,000 times and counts how often chance alone is as strong
  const s=st[k],d=pick(k),a=ranks(d.p.map(p=>p[1])),b=ranks(d.p.map(p=>p[2])),n=a.length,real=corr(a,b),out=[];let seed=(s.seed=(s.seed||11)+7919);const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;};
  const run=m=>{for(let q=0;q<m;q++){for(let i=n-1;i>0;i--){const j=Math.floor(rnd()*(i+1)),t=b[i];b[i]=b[j];b[j]=t;}out.push(corr(a,b));}s.sh={out,real};};
  clearTimeout(s.w);if(calm()){run(1000);upd(k,1);return;}const step=()=>{if(s.v!=='shuffle'||out.length>=1000)return;run(50);upd(k,1);s.w=setTimeout(step,60);};step();
}
function chance(g,W,k){
  const s=st[k],d=pick(k);if(!s.sh){setTimeout(()=>shuffle(k));return 300;}
  const {out,real}=s.sh,x0=14,x1=W-14,x=v=>x0+(v+1)/2*(x1-x0),B=60,bin=Array(B).fill(0);out.forEach(v=>bin[Math.max(0,Math.min(B-1,Math.floor((v+1)/2*B)))]++);const h=230,mx=Math.max(20,...bin),bw=(x1-x0)/B;
  bin.forEach((v,i)=>{if(!v)return;const c=(i+.5)/B*2-1,far=Math.abs(c)>=Math.abs(real);mk(g,'rect',{x:x0+i*bw+.5,y:h-v/mx*170,width:bw-1,height:v/mx*170,fill:far?RED:BL,opacity:.7});});
  line(g,x(real),40,x(real),h,RED,3);const e=txt(g,x(real),30,T('Real link: ','Lien réel : ')+nf(real,2),'b',real>.45?'end':real<-.45?'start':'middle',{style:'font-size:15px'});strip(g,W,h+6,[real,0,0],1);
  txt(g,14,h+48,T('Bars: links from chance. Red: as strong or stronger','Barres : liens dus au hasard. Rouge : aussi forts ou plus'),'','start',{style:'font-size:13px'});
  const b=mk(g,'g',{tabindex:0,role:'button','aria-label':T('Shuffle again','Mélanger de nouveau'),style:'cursor:pointer'});mk(b,'rect',{x:14,y:h+62,width:150,height:36,rx:5,fill:'var(--bg)',stroke:BL});txt(b,89,h+85,T('Shuffle again','Mélanger encore'),'','middle');b.onclick=()=>shuffle(k);b.onkeydown=q=>{if(q.key==='Enter'||q.key===' '){q.preventDefault();shuffle(k);}};
  return h+108;
}
const FAR=()=>T('A few dots at the edge have values too high for this scale. The table has them all.','Quelques points au bord ont des valeurs trop élevées pour cette échelle. Le tableau les contient toutes.');
const DRAW={dots,thirds:three,pairs,map,shuffle:chance};
function sentence(k){
  const c=SPEC[k],s=st[k],d=pick(k),q=d.s,n=nf(q[4]),r=nf(q[0],2);
  if(s.v==='shuffle'){if(!s.sh||s.sh.out.length<1000)return T('Mixing up the pairs at random 1,000 times.','Mélange des paires au hasard, 1 000 fois.');const {out,real}=s.sh,m=out.filter(v=>Math.abs(v)>=Math.abs(real)-1e-9).length;return T(`We mixed up the pairs at random ${nf(out.length)} times. Chance alone gave a link at least this strong ${nf(m)} ${m===1?'time':'times'}. `+(m/out.length<.05?'So this one is hard to explain by chance.':'So this one could be chance.'),`Nous avons mélangé les paires au hasard ${nf(out.length)} fois. Le hasard seul a donné un lien au moins aussi fort ${nf(m)} fois. `+(m/out.length<.05?'Celui-ci s’explique donc mal par le hasard.':'Celui-ci pourrait donc être dû au hasard.'));}
  const [a,,b]=thirds(d),lo=val(med(a.map(p=>p[2])),c.u[1]),hi=val(med(b.map(p=>p[2])),c.u[1]);
  const core=T(`In the third of ${un(c)} where ${X(k)} is lowest, ${Y(k)} is ${lo}. In the third where it is highest, ${hi}. These are middle values.`,`Dans le tiers des ${un(c)} où ${X(k)} est au plus bas, ${Y(k)} est de ${lo}. Dans le tiers où ce chiffre est au plus haut, le résultat est de ${hi}. Ce sont des valeurs du milieu.`);
  const one=s.h!=null&&(s.e!=null?[d.p[s.e]]:d.p.filter(p=>p[0]===s.h)),who=one&&one.length===1&&one[0]?says(c,one[0])+'. ':'';
  return who+(c.k==='q'?'':core+' ')+T(`Strength of the link: ${r} on a scale from -1 to 1 (${word(q)}), across ${n} ${un(c)}.`,`Force du lien : ${r} sur une échelle de -1 à 1 (${word(q)}), pour ${n} ${un(c)}.`);
}
const own={black:/^black/i,racialized:/^racialized/i,indigenous:/^indigenous/i,women:/^women/i,disability:/disabilit/i,'2slgbtqia':/^2SLGBTQIA/};
const prefer=(k,g)=>{const d=own[g]&&SPEC[k].d.find(q=>q.g&&own[g].test(q.g[0]));if(d)st[k].g=d.g[0];};
const cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
function linkChart(k){return {
  prefer:g=>prefer(k,g),
  extra:ct=>controls(ct,k),
  ax:()=>{const c=SPEC[k],v=st[k].v,d=pick(k),p=c.d.filter(q=>(q.g?q.g[0]:'')===st[k].g).length>1?' ('+d.l[L]+')':'';return v==='shuffle'?T('How strong a link does chance alone produce?','Quelle force de lien le hasard seul produit-il?'):v==='dots'?T('Up: ','Vers le haut : ')+Y(k)+'. '+T('Right: ','Vers la droite : ')+X(k)+p:v==='thirds'?cap(Y(k))+T(', in three groups by ',', en trois groupes selon ')+X(k)+p:v==='map'?T('Two measures for each place','Deux mesures pour chaque endroit')+p:T('Two measures side by side','Deux mesures côte à côte')+p;},
  big:()=>sentence(k),draw:(g,W)=>{g.onclick=null;return DRAW[st[k].v](g,W,k);},stop:()=>stop(k),
  tab:()=>{const c=SPEC[k],d=pick(k),q=d.s,t=thirds(d),big=d.p.length>120,rows=[[T('Measure','Mesure'),cap(X(k)),cap(Y(k))]];
    if(!big)[...d.p].sort((a,b)=>b[1]-a[1]).forEach(p=>rows.push([(p[3]!=null&&typeof p[3]==='number'?nm(p[3])+' · ':'')+nm(p[0]),val(p[1],c.u[0]),val(p[2],c.u[1])]));
    [T('Lowest third, middle value','Tiers inférieur, valeur du milieu'),T('Middle third, middle value','Tiers du milieu, valeur du milieu'),T('Highest third, middle value','Tiers supérieur, valeur du milieu')].forEach((n,i)=>rows.push([n,val(med(t[i].map(p=>p[1])),c.u[0]),val(med(t[i].map(p=>p[2])),c.u[1])]));
    rows.push([T('Strength of the link (likely range)','Force du lien (marge probable)'),nf(q[0],2),nf(q[1],2)+T(' to ',' à ')+nf(q[2],2)]);if(q[5]!=null)rows.push([T('Strength with department size held constant','Force du lien à taille de ministère égale'),nf(q[5],2),'']);if(q[6]!=null)rows.push([T('Strength inside departments only','Force du lien à l’intérieur des ministères seulement'),nf(q[6],2),'']);
    if(big)rows.push([T('All rows are in the download','Toutes les lignes sont dans le fichier à télécharger'),nf(d.p.length),'']);return rows;}
};}

const C={};
Object.keys(SPEC).forEach(k=>{const c=SPEC[k];st[k]={v:c.v0,g:c.d[0].g?c.d[0].g[0]:'',i:c.i0,h:null,e:null,t:0};if(c.v)C[k]=linkChart(k);});

// Branch by branch: each line joins colleagues (grey) to the group (red when higher, blue when lower).
function countChart(k){const S=st[k];S.m=0;const cur=()=>SPEC[k].d.find(d=>d.g[0]===S.g),tally=()=>{const p=cur().p;return [p.filter(q=>q[2]-q[1]>0&&q[2]-q[1]>=S.m).length,p.filter(q=>q[2]===q[1]).length,p.filter(q=>q[1]-q[2]>0&&q[1]-q[2]>=S.m).length,p.length];};
 return {prefer:g=>prefer(k,g),extra:ct=>{if(SPEC[k].d.length>1)choices(ct,k,SPEC[k].d.map(d=>[d.g[0],d.g[L]]),()=>S.g,v=>{S.g=v;S.h=null;upd(k,1);},T('Choose what the chart shows','Choisir ce que montre le graphique'));H.rng(ct,k,v=>T('Count only differences of at least ','Compter seulement les écarts d’au moins ')+v+T(v===1?' point':' points',v===1?' point':' points'),0,20,1,S.m,v=>{S.m=v;});const b=el(ct,'button',T('Reveal one by one','Révéler une à une'));b.type='button';b.onclick=()=>{if(calm())return;S.a=0;const z=()=>{S.a+=Math.ceil(cur().p.length/60);if(S.a>=cur().p.length)S.a=null;upd(k,1);if(S.a!=null)setTimeout(z,45);};z();};},
  ax:()=>T('Each line is a branch. Percent reporting it, colleagues and group','Chaque ligne est une direction générale. Pourcentage l’ayant déclaré, collègues et groupe'),
  big:()=>{const [u,e,w,n]=tally(),x=SPEC[k],at=S.m?T(` by at least ${S.m} points`,` d’au moins ${S.m} points`):'';return (who=>T(`${x.m?cap(x.m[0]):cur().g[0]} is higher for ${who} than for their colleagues in ${u} of ${n} branches${at}. It is lower${at} in ${w} and the same in ${e}.`,`${x.m?cap(x.m[1]):cur().g[1]} : le résultat est plus élevé pour ${who} que pour leurs collègues dans ${u} directions générales sur ${n}${at}. Il est plus bas${at} dans ${w} et égal dans ${e}.`))(x.w?x.w[L]:T(cur().g[0]==='Women'?'women':cur().g[0].replace(/^Racialized/,'racialized'),'les '+cur().g[1].charAt(0).toLowerCase()+cur().g[1].slice(1)));},
  draw(g,W){const p=[...cur().p].sort((a,b)=>(b[2]-b[1])-(a[2]-a[1])||b[2]-a[2]),h=300,x0=34,x1=W-8,mx=Math.max(...p.flatMap(q=>[q[1],q[2]])),ya=axis(0,mx),Y=ya[ya.length-1],y=v=>h-26-v/Y*(h-44),bw=(x1-x0)/p.length;ya.forEach(v=>{line(g,x0,y(v),x1,y(v));txt(g,x0-5,y(v)+4,nf(v),'','end',{style:'font-size:12px'});});
   p.forEach((q,i)=>{if(S.a!=null&&i>S.a)return;const X=x0+(i+.5)*bw,d=q[2]-q[1],on=Math.abs(d)>=S.m,c=d>0?RED:d<0?BL:MU;line(g,X,y(q[1]),X,y(q[2]),c,Math.max(1,Math.min(4,bw*.6)),{opacity:on?.85:.15});mk(g,'circle',{cx:X,cy:y(q[2]),r:Math.max(1.5,Math.min(4,bw*.6)),fill:c,opacity:on?1:.15});if(S.h===i)mk(g,'circle',{cx:X,cy:y(q[2]),r:7,fill:'none',stroke:INK,'stroke-width':2});});
   if(S.h!=null&&p[S.h])label(g,W,x0+(S.h+.5)*bw,16,nm(p[S.h][3])+' · '+nm(p[S.h][0])+': '+pc(p[S.h][2])+T(', colleagues ',', collègues ')+pc(p[S.h][1]));
   g.onclick=e=>{const b=g.getBoundingClientRect(),i=Math.floor((e.clientX-b.left-x0)/bw);if(i>=0&&i<p.length){S.h=i;upd(k,1);}};
   H.lg(g,10,h+4,RED,T('Higher than colleagues','Plus élevé que les collègues'));H.lg(g,10,h+24,BL,T('Lower than colleagues','Plus bas que les collègues'));txt(g,10,h+46,T('Tap a line to see the branch','Touchez une ligne pour voir la direction générale'),'','start',{style:'font-size:13px'});return h+54;},
  tab:()=>{const [u,e,w,n]=tally();return [[T('Branches','Directions générales'),T('Number','Nombre')],[T('Higher for the group','Plus élevé pour le groupe'),nf(u)],[T('The same','Égal'),nf(e)],[T('Lower for the group','Plus bas pour le groupe'),nf(w)],[T('All branches compared','Toutes les directions générales comparées'),nf(n)]];}};}
['cntd','cntr','cntw'].forEach(k=>{C[k]=countChart(k);});

{const k='within',S=st[k],cur=()=>SPEC[k].d.find(d=>d.g[0]===S.g);
C[k]={extra:ct=>{choices(ct,k,SPEC[k].d.map(d=>[d.g[0],d.g[L]]),()=>S.g,v=>{S.g=v;upd(k,1);},T('Choose what the chart shows','Choisir ce que montre le graphique'));const ids=SPEC[k].d[0].d.map(d=>d[0]).sort((a,b)=>nm(a).localeCompare(nm(b))),l=el(ct,'label',T('Find a department','Trouver un ministère'),'gce-hf-pick'),o=el(ct,'select');o.id='gce-hf-f5-within';l.htmlFor=o.id;[['',T('None','Aucun')],...ids.map(i=>[i,nm(i)])].forEach(([v,n])=>{const q=el(o,'option',n);q.value=v;q.selected=String(S.h??'')===String(v);});o.onchange=()=>{S.h=o.value===''?null:+o.value;upd(k,1);};},
 ax:()=>T('Each row is a department. Each dot is one of its teams','Chaque rangée est un ministère. Chaque point est une de ses équipes'),
 big:()=>{const c=cur(),f=c.d.find(d=>d[0]===S.h);return T(`${c.g[0]}: ${c.w}% of the real difference between teams is inside departments and ${100-c.w}% is between departments (${nf(c.n)} teams, ${c.o} departments).`,`${c.g[1]} : ${c.w}\u00a0% de l’écart réel entre les équipes se trouve à l’intérieur des ministères et ${100-c.w}\u00a0%, entre les ministères (${nf(c.n)} équipes, ${c.o} ministères).`)+(f?' '+T(`${nm(f[0])}: from ${f[1][0]}% to ${f[1][f[1].length-1]}% across ${f[1].length} teams.`,`${nm(f[0])} : de ${f[1][0]}\u00a0% à ${f[1][f[1].length-1]}\u00a0% selon l’équipe (${f[1].length} équipes).`):'');},
 draw(g,W){const c=cur(),R=[...c.d].sort((a,b)=>med(b[1])-med(a[1])),x0=10,x1=W-12,mx=70,x=v=>x0+v/mx*(x1-x0),rh=15;[0,20,40,60].forEach(v=>{line(g,x(v),6,x(v),R.length*rh+10);txt(g,x(v),R.length*rh+26,pc(v),'',v?'middle':'start',{style:'font-size:12px'});});
  R.forEach((r,i)=>{const y=14+i*rh,hot=S.h===r[0];line(g,x(r[1][0]),y,x(r[1][r[1].length-1]),y,hot?RED:'var(--line)',hot?3:2);r[1].forEach((v,j)=>{const e=mk(g,'circle',{cx:x(v),cy:y,r:hot?4.5:3.4,fill:hot?RED:BL,opacity:hot?.9:S.h!=null?.2:.5});from(k,r[0]+'_'+j,x(v),y,e);});line(g,x(med(r[1])),y-6,x(med(r[1])),y+6,INK,2);});
  g.onclick=e=>{const b=g.getBoundingClientRect(),i=Math.round((e.clientY-b.top-14)/rh);if(R[i]){S.h=R[i][0];upd(k,1);}};
  let y=R.length*rh+50;txt(g,10,y,T('Black mark: the middle team','Trait noir : l’équipe du milieu'),'','start',{style:'font-size:13px'});y+=16;const w=(W-20)*c.w/100;mk(g,'rect',{x:10,y,width:w,height:24,fill:RED});mk(g,'rect',{x:10+w,y,width:W-20-w,height:24,fill:BL});txt(g,10,y+42,T('Inside departments ','À l’intérieur des ministères ')+pc(c.w),'','start',{style:'font-size:13px'});txt(g,W-10,y+(W<480?60:42),T('Between departments ','Entre les ministères ')+pc(100-c.w),'','end',{style:'font-size:13px'});return y+(W<480?68:52);},
 tab:()=>[[T('Department','Ministère'),T('Teams','Équipes'),T('Lowest team','Équipe la plus basse'),T('Middle team','Équipe du milieu'),T('Highest team','Équipe la plus haute')],...[...cur().d].sort((a,b)=>med(b[1])-med(a[1])).map(r=>[nm(r[0]),nf(r[1].length),pc(r[1][0]),pc(med(r[1]),med(r[1])%1?1:0),pc(r[1][r[1].length-1])])]};}

{const k='spy',S=st[k];S.y=2026;const COL=[RED,BL,INK,MU,'var(--gold)'],DS=['','7 4','2 4','10 3 2 3',''];
C[k]={extra:ct=>{const b=el(ct,'button',T('Play','Lecture'));b.type='button';H.rng(ct,k,v=>T('Up to ','Jusqu’en ')+v,1989,2026,1,S.y,v=>{stop(k);S.y=v;});b.onclick=()=>{stop(k);S.y=1988;const i=ct.querySelector('input'),z=()=>{S.y++;i.value=S.y;i.previousElementSibling.textContent=T('Up to ','Jusqu’en ')+S.y;S.t=S.y<2026&&b.isConnected?setTimeout(z,calm()?0:130):0;upd(k,1);};z();};},
 ax:()=>T('Racialized share of staff, by year','Part du personnel racisé, par année'),
 big:()=>SPEC[k].d.map(e=>{const p=e[1].filter(q=>q[0]<=(S.t?2026:S.y));return p.length?`${nm(e[0])}${T(': ',' : ')}${pc(p[p.length-1][1],1)} (${p[p.length-1][0]})`:'';}).filter(Boolean).join('. ')+'.',
 draw(g,W){const h=290,x0=36,x1=W-14,x=y=>x0+(y-1989)/37*(x1-x0),y=v=>h-26-v/30*(h-42);[0,10,20,30].forEach(v=>{line(g,x0,y(v),x1,y(v));txt(g,x0-5,y(v)+4,nf(v),'','end',{style:'font-size:12px'});});[1990,2000,2010,2020].forEach(v=>txt(g,x(v),h-8,v,'','middle',{style:'font-size:12px'}));let yy=h+14;
  SPEC[k].d.forEach((e,i)=>{const p=e[1].filter(q=>q[0]<=S.y).map(q=>[x(q[0]),y(q[1])]);if(p.length>1)path(g,p,COL[i],i?2.5:4,DS[i]?{'stroke-dasharray':DS[i]}:{});p.forEach(q=>mk(g,'circle',{cx:q[0],cy:q[1],r:i?2.5:3,fill:COL[i]}));line(g,10,yy-4,34,yy-4,COL[i],i?2.5:4,DS[i]?{'stroke-dasharray':DS[i]}:{});{const q=txt(g,42,yy,nm(e[0]),'','start',{style:'font-size:13px'});if(tw(nm(e[0]))>W-46)squeeze(q,W-46);}yy+=19;});return yy;},stop:()=>stop(k),
 tab:()=>[[T('Employer','Employeur'),T('Year','Année'),T('Racialized share','Part racisée')],...SPEC[k].d.flatMap(e=>e[1].map(q=>[nm(e[0]),String(q[0]),pc(q[1],1)]))]};}
return {charts:C,state:st,lang:v=>{L=v;}};
});
