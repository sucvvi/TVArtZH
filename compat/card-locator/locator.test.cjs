'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const a=require('node:assert/strict');
const test=require('node:test');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n');
const source=read('catalog-locator.v0.1.0.js'), panel=read('catalog-panel.v0.1.0.js'), config=read('TVArtZH.CardLocator.sgmodule');
const key='TVArtZH.Apple.CatalogLocator.v1';
const req='https://uts-api.itunes.apple.com/uts/v3/canvases/Channels/tvs.sbd.4000';
const id='umc.cmc.62l8x0ixrhyq3yaqa5y8yo7ew', other='umc.cmc.1srk2goyh2q2zdxcx605w8vtx';
const row='uts.shlf.gen.tv-plus-must-see-hits';
const asset='abcdefghijklmnopqrstuv'; // Synthetic. Never retrieved.
const artURL='https://is1-ssl.mzstatic.com/image/thumb/'+asset+'/{w}x{h}CA.TVA23C01.{f}';
const art={template:artURL,width:2000,height:3000};
const card={id,artwork:art};
const shelf=(items=[card],shelfId=row)=>({id:shelfId,items});
const doc=(shelves=[shelf()])=>({data:{canvas:{shelves}}});
const encode=JSON.stringify;
function simulate(body,opts={}) {
  const faults=[], writes=[];
  const forbid=x=>()=>{faults.push(x);throw Error('Unexpected '+x)};
  let done=0,result;
  vm.runInNewContext(source,{
    $request:{method:opts.method||'GET',url:opts.url||req,get headers(){return forbid('request headers')()}},
    $response:{status:opts.status??200,body,get headers(){return forbid('response headers')()}},
    $persistentStore:{write(value,k){a.equal(k,key);writes.push(value);return true},read:forbid('writer read')},
    console:{log:forbid('log'),info:forbid('info'),error:forbid('error'),warn:forbid('warn')},
    $httpClient:{get:forbid('network'),post:forbid('network')},
    get $argument(){return forbid('argument')()},
    $done(o){done++;result=encode(o)}
  },{timeout:160});
  a.equal(done,1);a.equal(result,'{}');a.deepEqual(faults,[]);
  if(!writes.length)return null;
  a.equal(writes.length,1);
  return JSON.parse(writes[0]);
}
function render(value) {
  const faults=[];
  const forbid=x=>()=>{faults.push(x);throw Error('Unexpected '+x)};
  let done=0, result, reads=0;
  vm.runInNewContext(panel,{
    $persistentStore:{read(k){reads++;a.equal(k,key);return value},write:forbid('panel write')},
    console:{log:forbid('log'),info:forbid('info'),error:forbid('error'),warn:forbid('warn')},
    $httpClient:{get:forbid('network'),post:forbid('network')},
    get $argument(){return forbid('argument')()},
    get $request(){return forbid('request')()},
    get $response(){return forbid('response')()},
    $done(o){done++;result=o}
  },{timeout:160});
  a.equal(done,1);a.equal(reads,1);a.deepEqual(faults,[]);
  return result.content;
}
test('actual module installs only exact known Apple TV channel locator and local panel, no credentials or rewrites',()=>{
  const line=config.split('\n').find(x=>x.startsWith('TVArtZH.Catalog.Locator'));
  const rx=new RegExp(line.match(/pattern=([^,]+),/)[1]);
  for(const u of [req,req+'/',req+'?x=1',req+'/?x=1'])a.ok(rx.test(u));
  for(const u of [req+'/other',req+'x',req+'#x',req.replace('https','http'),req.replace('apple.com','apple.com.invalid'),
    req.replace('Channels','Roots'),'https://uts-api.itunes.apple.com/uts/v3/shelves/uts.col.tv-plus-must-see-hits'])
    a.ok(!rx.test(u),u);
  a.equal((config.match(/type=http-response/g)||[]).length,1);
  a.equal((config.match(/type=generic/g)||[]).length,1);
  a.match(config,/^\[MITM\]\nhostname = %APPEND% uts-api\.itunes\.apple\.com\n$/m);
  a.match(config,/script-name=TVArtZH\.Catalog\.Panel,update-interval=1/);
  a.doesNotMatch(config,/argument=|#!arguments|token\s*=|\[Body Rewrite\]|type=http-request|skip-server-cert-verify/);
  for(const n of ['catalog-locator','catalog-panel']){
    a.ok(config.includes('/compat/card-locator/'+n+'.v0.1.0.js'));
  }
});
test('matching candidate comes from the exact shelf and card; stores only public asset, route label and bounded time',()=>{
  const raw=encode(doc());
  for(const body of [raw,raw.replaceAll('/','\\/'),encode(doc([shelf([card],'uts.col.tv-plus-must-see-hits')]))]){
    const x=simulate(body,{url:req+'?private=not-stored'});
    a.deepEqual(Object.keys(x).sort(),['asset','at','code','route']);
    a.deepEqual({...x,at:0},{route:'apple_tv_tab',code:'candidate',asset,at:0});
    a.ok(Math.abs(x.at-Date.now())<3000);
  }
  const r=simulate(encode(doc([shelf([{contentId:id,artwork:{...art,template:artURL.replace('{w}x{h}CA.TVA23C01.{f}','450x676CA.TVA23C01-60.jpg')}}])])));
  a.equal(r.code,'candidate');
});
test('unrelated route, other method and inferred native shelf requests do not write',()=>{
  for(const u of [req+'x',req.replace('apple.com','apple.com.invalid'),
    'https://uts-api.itunes.apple.com/uts/v3/shows/'+id,
    'https://uts-api.itunes.apple.com/uts/v3/shelves/uts.col.tv-plus-must-see-hits'])
    a.equal(simulate(encode(doc()),{url:u}),null);
  a.equal(simulate(encode(doc()),{method:'POST'}),null);
});
test('recognized row even without shape fails closed; no cross-row or conflicting identity association',()=>{
  const cases=[
    ['row_missing',doc([shelf([card],'other')])],
    ['row_ambiguous',doc([shelf(),shelf()])],
    ['card_missing',doc([shelf([{...card,id:other}]),shelf([card],'other')])],
    ['card_ambiguous',doc([shelf([card,card])])],
    ['card_ambiguous',doc([shelf([{...card,contentId:other}])])],
    ['card_ambiguous',doc([shelf([{...card,segue:{destination:{id:other}}}])])],
    ['portrait_missing',doc([shelf([{...card,artwork:undefined,contentLogo:art}])])],
    ['portrait_missing',doc([shelf([{...card,artwork:{...art,width:3000,height:2000}}])])],
    ['portrait_missing',doc([shelf([{...card,artwork:{...art,template:artURL.replace('mzstatic.com','mzstatic.com.invalid')}}])])],
    ['portrait_missing',doc([shelf([{...card,artwork:{...art,template:artURL.replace('CA.TVA23C01','CA.TVA169C01')}}])])],
    ['portrait_missing',doc([shelf([{...card,artwork:{...art,template:artURL+'?secret=never-store'}}])])],
    ['portrait_missing',doc([shelf([{...card,artwork:{...art,template:artURL.replace('{w}x{h}CA.TVA23C01.{f}','600x400CA.TVA23C01.jpg')}}])])],
    ['shape_limit',doc([shelf(Array(181).fill({id:other}))])]
  ];
  for(const [code,body] of cases){
    const x=simulate(encode(body));a.equal(x.code,code);a.ok(!('asset' in x));
  }
  for(const x of [simulate('{'),simulate(encode(doc()),{status:302}),simulate('x'.repeat(1048577))]){
    a.equal(x.code,'response_skipped');a.ok(!('asset' in x));
  }
});
test('separate panel sanitizes all output and rejects injected fields, fake asset, URLs and past/future dates',()=>{
  const state=simulate(encode(doc()));
  const ok=render(encode(state));
  a.ok(ok.includes(asset));a.match(ok,/最近读取/);
  for(const bad of [undefined,'no JSON',encode({...state,asset:'https://example.invalid/token'}),
    encode({...state,extra:'sensitive'}),encode({...state,code:'hasOwnProperty'}),
    encode({...state,at:Date.now()+120000}),encode({...state,at:0}),
    encode({...state,route:'https://example.invalid/private'}),
    encode({...state,code:'row_missing'})]){
    const x=render(bad);a.match(x,/尚无 Apple TV 频道读取记录/);a.doesNotMatch(x,/sensitive|example.invalid|abcdefghijklmnopqrstuv/);
  }
  const skipped=render(encode(simulate(encode(doc([])))));
  a.match(skipped,/未找到明确的 Must-See Hits 栏目/);
  a.doesNotMatch(skipped,/公开素材 ID/);
});
