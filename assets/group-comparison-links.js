/* Shared comparison links for the six equity data hubs.
   No data transformation or source collection; use the canonical dashboard. */
(()=>{'use strict';
 const script=document.currentScript;if(!script?.src)return;
 const base=new URL('../',script.src),path=location.pathname.slice(base.pathname.length).replace(/(?:index\.html|index-fr\.html|fr\.html)$/,'');
 const groups={'women-femmes/':'w','communities/indigenous/':'i','accessibility-inclusion/disability-data.html':'d','racialized-racises/':'v','communities/black/':'b','pride-fierte/':'lgbt'};
 const group=groups[path];if(!group)return;
 const panel=document.createElement('details');panel.id='gce-group-comparison-links';panel.dataset.gceGroup=group;panel.className='gce-context-files';
 const title=document.createElement('summary'),body=document.createElement('div'),intro=document.createElement('p'),list=document.createElement('ul');
 body.className='gce-context-files-body';body.append(intro,list);panel.append(title,body);
 function route(topic,area){
  const u=new URL('index.html',base);u.searchParams.set('lang',document.documentElement.lang.startsWith('fr')?'fr':'en');u.searchParams.set('group',group);
  u.searchParams.set(area==='department'?'orgTopic':'topic',topic);u.hash=area==='department'?'department-data':'equity-data';return u.href;
 }
 function localize(){
  const fr=document.documentElement.lang.startsWith('fr');panel.lang=fr?'fr':'en';
  title.textContent=fr?'Comparer ce groupe dans la fonction publique':'Compare this group across the public service';
  intro.textContent=fr?'Ouvrez les comparaisons du groupe ou choisissez un organisme. Les résultats non publiés restent indiqués comme tels.':'Open group comparisons or choose an organization. Unpublished results remain identified as such.';
  const links=[
   ['experience',fr?'Comparer les résultats des sondages par organisme':'Compare employee survey results by organization',route('experience','public')],
   ['staffing',fr?'Comparer les résultats de dotation':'Compare staffing results',group==='lgbt'&&document.getElementById('staffing')?'#staffing':route('staffing','public')],
   ['organizations',fr?'Choisir un ministère ou un organisme':'Choose a department or agency',route('all','department')],
   ['branches',fr?'Explorer les équipes et directions':'Explore teams and branches',route('branches','department')]
  ];
  list.replaceChildren(...links.map(([key,label,url])=>{const li=document.createElement('li'),a=document.createElement('a');a.textContent=label;a.href=url;li.dataset.topic=key;li.append(a);return li}));
 }
 function mount(){
  const main=document.querySelector('main,[role=main]');if(!main||main.contains(panel))return;
  // Keep original page heading, hero, contents navigation and evidence intact.
  const hero=main.querySelector(':scope > .hero,:scope > header'),heading=main.querySelector(':scope > h1');
  if(hero)hero.after(panel);else if(heading)heading.after(panel);else{const first=main.firstElementChild;if(first)first.after(panel);else main.append(panel)}
 }
 function start(){mount();localize();new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});new MutationObserver(()=>{if(!panel.isConnected)mount()}).observe(document.body,{childList:true,subtree:true});}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
