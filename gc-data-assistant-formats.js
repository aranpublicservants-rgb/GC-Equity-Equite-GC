/* Exact catalogue links to the existing readers for file formats other than CSV. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.GCEAssistantFormats=api;
})(typeof window!=='undefined'?window:this,()=>{
 'use strict';
 const workbooks=new Map([
  ['ds-5b4757afec7a','tbs-executives-wfa-2019/tbs-executives-distribution-wfa-estimates-2019.xlsx'],
  ['ds-8c2fbbde9b54','pses-2020/pses2020-diversity-inclusion-tables.xlsx'],
  ['ds-1c020b4d211c','pses-2019/pses2019-diversity-inclusion-tables.xlsx'],
  ['ds-6946d84d8d25','pses-2022-2023/pses2022-23-results-tables.xlsx'],
  ['ds-ac3f91d90de9','pses-2024/pses2024-ee-results-tables.xlsx'],
  ['ds-bc2dcd35f2ed','pses-2024/pses2024-supporting-documentation.xlsx']
 ]);
 const dfo=new Map([
  ['ds-e7c7373927a9',{id:'pses-2024-branches',path:'dfo/../data/pses-2024-branches/5.json.gz'}],
  ['ds-af5bf9fe46d3',{id:'source-a2e4ddf5f38c',path:'dfo/data/source-a2e4ddf5f38c.dict.json.gz.b64'}]
 ]);
 function workbook(entry){
  const relative=workbooks.get(entry?.id);
  return !!relative&&entry.path==='data/open-canada-2026-11/'+relative&&entry.kind==='source'&&entry.scopes?.length===1&&entry.scopes[0]==='public'&&Number.isSafeInteger(entry.bytes)&&entry.bytes>0&&entry.bytes<=10000000;
 }
 function route(entry,lang){
  const l=lang==='fr'?'fr':'en';
  if(workbook(entry))return {kind:'workbook',path:'workbook-browser.html?lang='+l+'&dataset='+entry.id};
  const match=dfo.get(entry?.id);
  if(match&&entry.path===match.path&&entry.organizationScope==='Fisheries and Oceans Canada')return {kind:'dfo',path:'dfo/?lang='+l+'&dataset='+match.id+'#'+(l==='fr'?'bibliotheque':'data-library')};
  return null;
 }
 return {workbook,route};
});
