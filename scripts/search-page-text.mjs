// Read published translations without executing a page or inventing missing text.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
const language=s=>String(s||'').slice(0,2).toLowerCase();
function dictionaries(source){
 const out=[];
 for(const match of source.matchAll(/\b(?:const|let|var)\s+(?:DICT|TEXT|I18N|STRINGS|TXT|TRANSLATIONS)\s*=\s*/g)){
  let end=match.index+match[0].length,start=end,depth=0,quote='',escape=false;
  for(;end<source.length;end++){
   const c=source[end];
   if(quote){if(escape)escape=false;else if(c==='\\')escape=true;else if(c===quote)quote='';continue;}
   if(/['"`]/.test(c)){quote=c;continue;}
   if('([{'.includes(c))depth++;if(')]}'.includes(c))depth--;
   if(c===';'&&depth===0)break;
  }
  try{const value=vm.runInNewContext('('+source.slice(start,end)+')',{NB:'\u00a0'},{timeout:100});if(value&&typeof value==='object')out.push(value);}catch{}
 }
 return out;
}
export function pageReader(load,html,file,root){
 const $=load(html),maps=dictionaries(html),original=language($('html').attr('lang'))||'en';
 for(const node of $('script[src]').toArray()){
  const src=$(node).attr('src');if(!src||/^(?:https?:)?\/\//.test(src))continue;
  const target=path.resolve(path.dirname(file),src.split(/[?#]/)[0]);
  if(!target.startsWith(root+path.sep))continue;
  try{maps.push(...dictionaries(fs.readFileSync(target,'utf8')));}catch{}
 }
 function translation(key,lang){
  for(const m of maps){const v=m[key];const found=Array.isArray(v)?v[lang==='fr'?1:0]:v&&typeof v==='object'?v[lang]:m[lang]?.[key];if(typeof found==='string')return found;}
 }
 function read(node,lang,context=original){
  if(node.type==='text'){
   const text=clean(node.data);if(!text)return '';
   if(lang==='fr'){for(const m of maps)if(typeof m[text]==='string')return m[text];}
   return context===lang?text:'';
  }
  if(node.type!=='tag'&&node.type!=='root')return '';
  if(/^(?:script|style|nav|footer|template|noscript|select|button)$/.test(node.name||''))return '';
  const a=node.attribs||{},classes=(a.class||'').split(/\s+/),declared=language(a.lang)||(/^lang-(en|fr)$/.exec(a.id||'')?.[1])||(classes.includes('fr')?'fr':classes.includes('en')?'en':'');
  if(declared&&declared!==lang)return '';
  context=declared||context;
  const value=a['data-'+lang]??a['data-gce-'+lang]??a['data-label-'+lang]??translation(a['data-i18n']||a['data-i']||a['data-t'],lang);
  if(typeof value==='string')return clean(load(value,null,false).text());
  return clean((node.children||[]).map(n=>read(n,lang,context)).join(' '));
 }
 const title=lang=>read($('h1').first()[0]||$.root()[0],lang);
 const excerpt=(node,lang)=>read(node,lang).slice(0,1500);
 return {$,title,excerpt,original};
}
