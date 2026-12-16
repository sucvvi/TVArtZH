'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const {pair,generate}=require('./build.cjs');
const feed=require('./evidence.json');
const installer=fs.readFileSync(path.join(__dirname,'TVArtZH.TVKit.AutoBeta.sgmodule'),'utf8');
const rows=installer.split('\n').filter(x=>x.startsWith('http-response ')).map(x=>x.split(/\s+/));
const rules=rows.map(([,route,body,r])=>[new RegExp(route),new RegExp(body,'g'),r]);
const result=generate(feed);
const id='umc.cmc.62l8x0ixrhyq3yaqa5y8yo7ew';
const detail='https://uts-api.itunes.apple.com/uts/v3/shows/'+id;
const channel='https://uts-api.itunes.apple.com/uts/v3/canvases/Channels/tvs.sbd.4000';
const host='https://is1-ssl.mzstatic.com/image/thumb/';
const poster=result.pairs.find(p=>p.slot==='portrait');
const logo=result.pairs.find(p=>p.slot==='logo'&&p.id===id);
const cover=host+poster.originalAsset+'/{w}x{h}CA.TVA23C01.{f}';
const detailLogo=host+logo.originalAsset+'/{w}x{h}.{f}';
function rewrite(url,txt){return rules.reduce((a,[route,match,rep])=>route.test(url)?a.replace(match,rep):a,txt)}

test('actual separate beta has six deterministic data-only response rules, honest panel',()=>{
  assert.equal(result.config,installer);
  assert.equal(rows.length,6);
  assert(rows.every(x=>x.length===4&&x[3].startsWith('$1/')));
  assert.deepEqual(installer.match(/^\[[^\]]+\]$/gm),['[Body Rewrite]','[Panel]']);
  assert(!/script-path|http-request|script-name|%APPEND%|\[MITM\]/.test(installer));
  assert.match(installer,/片名图 5 项 · 竖版封面 1 项/);
  assert.match(installer,/不记录命中/);
});

test('real measured SG→TW art IDs with documented card role: exact replacements and no invalid rendering data',()=>{
  const txt=JSON.stringify({data:{content:{
    contentLogo:{template:detailLogo,width:4954,height:1196},
    artwork:{template:cover,width:2000,height:3000},
    poster:{url:cover.replace('{w}x{h}','400x600').replace('{f}','jpg')},
    background:{url:cover},playable:{url:'https://media.example.invalid/untouched'}
  }}},null,2).replaceAll('/','\\/').replace(/\n}$/,' ,\n "serial": 18446744073709551615\n}');
  const expected=txt.replace(logo.originalAsset,logo.localizedAsset)
    .replace(poster.originalAsset,poster.localizedAsset).replace(poster.originalAsset,poster.localizedAsset);
  assert.equal(rewrite(detail+'?locale=zh-Hans-SG',txt),expected);
  assert.equal(JSON.parse(expected).data.content.background.url,cover);
  assert.match(expected,/18446744073709551615/);
});

test('same-role marker/asset requires exact HTTPS TV detail and valid suffix; no homepage or cross-role',()=>{
  const msg=JSON.stringify({artwork:{template:cover}});
  for(const wrong of [channel,detail+'x',detail+'/episodes',detail.replace('https:','http:'),detail.replace('apple.com','apple.com.invalid'),
    detail.replace('/shows/','/movies/'),detail.replace(id,result.pairs.find(x=>x.id!==id).id)]) assert.equal(rewrite(wrong,msg),msg);
  for(const value of [
    {artwork:{template:cover.replace('200x300','400x225').replace('{w}x{h}','400x225').replace('{f}','jpg')}},
    {artwork:{template:cover.replace('CA.TVA23C01','')}},
    {artwork:{template:cover+'?x=abc'}},
    {artwork:{template:cover.replace('is1-ssl.mzstatic.com','example.invalid')}},
    {artwork:{template:cover.replace(poster.originalAsset,'BBBBBBBBBBBBBBBBBBBBBB')}},
    {contentLogo:{template:cover}},
    {poster:{template:detailLogo}},
    {backdrop:{template:cover}},
    {castImage:{template:cover}},
    {playable:{url:cover}},
    {title:cover},
    {description:JSON.stringify({poster:cover})},
    {artwork:{metadata:{person:'fake'},template:cover}},
  ]) { const txt=JSON.stringify(value);assert.equal(rewrite(detail,txt),txt); }
});

test('all earlier logos preserve full JSON spelling and remain scoped to per-content-ID route',()=>{
  for(const pred of result.pairs.filter(x=>x.slot==='logo')){
    const route=detail.replace(id,pred.id);
    const txt=JSON.stringify({titleTreatment:host+pred.originalAsset+'/432x162.png'});
    assert.equal(rewrite(route,txt),txt.replace(pred.originalAsset,pred.localizedAsset));
    assert.equal(rewrite(channel,txt),txt);
  }
});

test('fresh authorized pair auto imports without manually adding a module line',()=>{
  const synthetic='umc.cmc.abcdefgh1234abcdefgh5678';
  const meta={type:'movie',slot:'portrait',id:synthetic,width:400,height:600,proof:'authorized-feed-artwork-language'};
  const sg={...meta,title:'Example',market:'sg',artworkLanguage:'en',asset:'AAAAAAAAAAAAAAAAAAAAAA',sourcePage:'https://tv.apple.com/sg/movie/'+synthetic};
  const tw={...meta,title:'測試作品',market:'tw',artworkLanguage:'zh-Hant-TW',asset:'7BBBBBBBBBBBBBBBBBBBBB',sourcePage:'https://tv.apple.com/tw/movie/'+synthetic};
  const batch={schema:1,artwork:[sg,tw]};
  assert.equal(pair(batch).pairs[0].id,synthetic);
  const cfg=generate(batch).config;
  assert.match(cfg,/movies\/umc\\\.cmc\\\.abcdefgh1234abcdefgh5678/);
  assert.match(cfg,/\$1\/7BBBBBBBBBBBBBBBBBBBBB\$2/);
  const fails=[
    [{...tw,proof:'translated-page-title'}],
    [{...tw,proof:'different-cdn-hash'}],
    [{...tw,artworkLanguage:'en'}],
    [{...tw,width:960,height:540}],
    [{...tw,slot:'coverArt'}],
    [{...tw,id:'umc.cmc.aaaaaaaaaaaaaaaaaaaaaaaa'}],
    [{...tw,sourcePage:tw.sourcePage.replace('tv.apple.com','example.invalid')}],
    [{...tw,asset:sg.asset}],
    [tw,{...tw,asset:'CCCCCCCCCCCCCCCCCCCCCC'}],
    [{...tw,title:'測試作品\n[MITM]'}],
  ];
  for(const x of fails) assert.equal(pair({schema:1,artwork:[sg,...x]}).pairs.length,0);
});

test('official unmodified TVKit release: real JS mocked entry only sees art change', {skip:!process.env.TVKIT_RELEASE_DIR}, async()=>{
  const code=fs.readFileSync(path.join(process.env.TVKIT_RELEASE_DIR,'response.bundle.js'),'utf8');
  assert.equal(crypto.createHash('sha256').update(code).digest('hex'),'23f96dee6f67157ab4b5f71b63daccdd94b4ff4513e29d2b0654b1d2970f5912');
  const run=(url,text)=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('TVKit callback timeout')),2000);
    let net=0;
    vm.runInNewContext(code,{
      $environment:{'surge-version':'6.0.0','surge-build':'9999'},$script:{startTime:Date.now()/1000},
      $argument:'ThirdParty="false"&isWorkaroundSSLPinning="false"&Locale.Default="AUTO"&Storage="Argument"&LogLevel="OFF"',
      $request:{url,method:'GET',headers:{}},$response:{body:text,status:200,headers:{'Content-Type':'application/json'}},
      $persistentStore:{read(){return null},write(){return true}},
      $httpClient:{get(){net++;throw Error('no network')},post(){net++;throw Error('no network')}},
      console:{log(){},info(){},warn(){},error(){}},
      $done(out){clearTimeout(timer);if(net)reject(Error('unexpected network'));else resolve(out.body)}
    },{filename:'official-TVKit-response-v4.0.0.js',timeout:1000});
  });
  const txt=JSON.stringify({data:{content:{id,contentLogo:{template:detailLogo},artwork:{width:2000,height:3000,template:cover},
    rights:{synthetic:true},poster:{url:'https://example.invalid/untouched'}}}});
  assert.equal(await run(detail,rewrite(detail,txt)),(await run(detail,txt)).replace(logo.originalAsset,logo.localizedAsset).replace(poster.originalAsset,poster.localizedAsset));
  assert.equal(await run(channel,rewrite(channel,txt)),await run(channel,txt));
});
