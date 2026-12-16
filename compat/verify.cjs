'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const test = require('node:test');
const {generate} = require('./build.cjs');
const catalog = require('./catalog.json');
const raw = readFileSync(path.join(__dirname,'TVArtZH.TVKit.sgmodule'),'utf8');
const rules = raw.trimEnd().split('\n').filter(line=>line.startsWith('http-response '))
  .map(x=>x.split(/\s+/)).map(([kind, request, match, replacement, ...extra])=>({
    kind, request: new RegExp(request), body:new RegExp(match,'g'), replacement, extra
  }));
const officialHost = 'https://uts-api.itunes.apple.com/';
const entry = row => officialHost+'uts/v3/'+(row.type==='show'?'shows/':'movies/')+row.id;
const channel = officialHost+'uts/v3/canvases/Channels/tvs.sbd.4000';
const asset = (id,suffix='{w}x{h}.{f}',host='https://is1-ssl.mzstatic.com')=>host+'/image/thumb/'+id+'/'+suffix;
const rewrite = (url,input) => rules.reduce((txt,rule)=>
  rule.request.test(url) ? txt.replace(rule.body,rule.replacement) : txt,input);
const first = catalog.titles[0];
const en = first.originalAsset;
const zh = first.localizedAsset;

test('actual installer is reproducible, response-only and has an honest static panel',()=>{
  assert.equal(raw,generate(catalog));
  assert.equal(rules.length,catalog.titles.length);
  for (const rule of rules){assert.equal(rule.kind,'http-response');assert.equal(rule.extra.length,0)}
  assert.deepEqual(raw.match(/^\[.*\]$/gm),['[Body Rewrite]','[Panel]']);
  assert.match(raw,/^#!requirement=CORE_VERSION>=20$/m);
  assert(!/script-path|http-request|script-name|%APPEND%|%INSERT%|\[MITM\]/.test(raw));
  const panel = raw.split('\n').find(x=>x.startsWith('TVArtZH.Compat = '));
  assert(panel.includes('已核验支持：'+catalog.titles.length+' 部（仅详情片名图）'));
  assert(panel.includes('本面板不记录实际命中'));
  assert(panel.includes('是否替换：以 Apple TV 详情页为准'));
  assert(panel.includes('style=info'));
  assert(panel.includes('\\n'));
  for (const row of catalog.titles.slice(0,6)) assert(panel.includes(row.title));
});

test('each production rule only replaces its own show/movie ID and exact source asset',()=>{
  const missing={type:'show',id:'umc.cmc.unknownsynthetic12345678'};
  for (const row of catalog.titles){
    const msg='{"data":{"contentLogo":{"width":2000,"height":300,"template":"'+asset(row.originalAsset)+
      '"},"poster":"'+asset('unchanged')+'"},"serial":18446744073709551615}';
    for (const target of [...catalog.titles,missing]){
      const url=entry(target);
      const expected=target.id===row.id ? msg.replace(row.originalAsset,row.localizedAsset) : msg;
      for (const ordinary of [url,url+'/',url+'?pfm=iphone&locale=zh-Hans-SG',url+'/?sf=143464',url+'?']){
        assert.equal(rewrite(ordinary,msg),expected,ordinary);
      }
      for (const wrong of [channel,officialHost+'uts/v3/canvases/Roots/watchNow',
        officialHost+'uts/v3/shelves/uts.col.UpNext',url+'/episodes',url+'x',
        url+'#fragment',url+'?sf=143464#fragment',url.replace('https:','http:'),
        url.replace('apple.com','apple.com.bad.example'),url.replace('apple.com','apple.com:443'),
        url.replace('apple.com','apple.com@ex.invalid'),url.replace('/v3/','/v2/'),
        url.replace('/shows/','/episodes/').replace('/movies/','/episodes/'),
        url.replace('/shows/',target.type==='show'?'/movies/':'/shows/').replace('/movies/',target.type==='show'?'/movies/':'/shows/')]){
        assert.equal(rewrite(wrong,msg),msg,wrong);
      }
    }
  }
});

test('bounded metadata and direct title fields preserve raw JSON, suffix and slash spelling',()=>{
  const clip='{"data":{"contentLogo":{"description":"a \\u0022quote","isKeyArt":true,'+
    '"version":null,"aspectRatio":4.142,"released":-1e3,"width":4954,"height":1196,'+
    '"template":"'+asset(en).replaceAll('/','\\/')+'"},' +
    '"media":{"id":18446744073709551615}}}';
  assert.equal(rewrite(entry(first),clip),clip.replace(en,zh));
  for (const name of ['contentLogo','titleTreatment','titleLogo','titleArt','keyArtLogo','showTitleTreatment','movieTitleLogo'])
    for (const suffix of ['{w}x{h}.{f}','{w}x{h}{c}.{f}','216x81.png','432x162.webp','432x162bb.png','{w}x{h}bb.{f}']){
      for (const object of [{[name]:asset(en,suffix)},{[name]:{url:asset(en,suffix)}},{[name]:{template:asset(en,suffix)}},
        {[name]:{urlTemplate:asset(en,suffix)}},{[name]:{templateUrl:asset(en,suffix)}},{[name]:{src:asset(en,suffix)}}]){
        const message=JSON.stringify({data:object},null,2);
        assert.equal(rewrite(entry(first),message),message.replace(en,zh));
      }
    }
});

test('unrecognized title assets, fields, suffixes and unrelated links stay unchanged',()=>{
  for (const obj of [
    {contentLogo:asset(zh)}, {contentLogo:asset('unverified_english_asset')}, {contentLogo:asset(en+'-almost')},
    {contentLogo:asset(en,'432x162.png','https://is1-ssl.mzstatic.com.bad.test')},
    {contentLogo:asset(en,'432x162.png','https://fake.test')}, {contentLogo:asset(en,'432x162.png','http://is1-ssl.mzstatic.com')},
    {contentLogo:asset(en,'432x162.jpg')},{contentLogo:asset(en,'432x162bf.png')},
    {contentLogo:asset(en,'432x162.png')+'?x=secret'},{contentLogo:asset(en,'432x162.png')+'#frag'},
    {title:asset(en)}, {description:'See '+asset(en)}, {video:{url:asset(en)}},
    {description:JSON.stringify({contentLogo:asset(en)})},
    {poster:asset(en)}, {poster:{url:asset(en)}}, {background:{url:asset(en)}},
    {contentLogo:[{url:asset(en)}]}, {contentLogo:{image:{url:asset(en)}}},
    {contentLogo:{meta:{irrelevant:true},url:asset(en)}},
    {contentLogo:{meta:'one'},provider:{url:asset(en)}}, {secondary:{titleArt:asset('another')}},
    {contentLogo:{rights:'unchanged',href:asset(en)}}]){
      const msg=JSON.stringify(obj);
      assert.equal(rewrite(entry(first),msg),msg,msg);
  }
});

test('catalog supplies data only, refuses injection, repeated IDs and asset cascades',()=>{
  function reject(...titles){assert.throws(()=>generate({version:catalog.version,titles}),TypeError)}
  const other={...first,id:'umc.cmc.unknownsynthetic12345678'};
  reject({...first,title:'x\n[MITM]'});
  reject({...first,id:first.id+'/?x'});
  reject({...first,type:'episodes'});
  reject({...first,originalAsset:'https://example.net'});
  reject({...first,localizedAsset:first.originalAsset});
  reject(first,other);
  reject(first,{...other,originalAsset:first.localizedAsset,localizedAsset:'AAAAAAAAAAAAAAAAAAAAAA'});
  assert.throws(()=>generate({...catalog,version:'0.1.3\n[Rule]'}),TypeError);
});

test('actual upstream artifact: rewritten detail passes through unchanged TVKit script (optional)', {skip:!process.env.TVKIT_RELEASE_DIR}, async()=>{
  const root=process.env.TVKIT_RELEASE_DIR;
  const module=readFileSync(path.join(root,'iRingo.TVKit.sgmodule'));
  const official=readFileSync(path.join(root,'response.bundle.js'));
  function digest(bytes){return crypto.createHash('sha256').update(bytes).digest('hex')}
  assert.equal(digest(module),'946a9c6be52e8dd2910af5586dcc168c322021ecd87f899197e4ccc649de0740');
  assert.equal(digest(official),'23f96dee6f67157ab4b5f71b63daccdd94b4ff4513e29d2b0654b1d2970f5912');
  assert.match(module.toString(),/type=http-response[^\n]+response\.bundle\.js/);
  const args='ThirdParty="false"&isWorkaroundSSLPinning="false"&Locale.Default="AUTO"&Storage="Argument"&LogLevel="OFF"';
  const exec=(url,text)=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('TVKit callback not observed')),1000);
    let calls=0;
    try {
      vm.runInNewContext(official.toString(),{
        $environment:{'surge-version':'6.0.0','surge-build':'9999'},$script:{startTime:Date.now()/1000},
        $argument:args,$request:{url,method:'GET',headers:{}},
        $response:{body:text,status:200,headers:{'Content-Type':'application/json'}},
        $persistentStore:{read(){return null},write(){return true}},
        $httpClient:{get(){calls++;throw Error('unexpected network')},post(){calls++;throw Error('unexpected network')}},
        console:{log(){},info(){},warn(){},error(){}},
        $done(out){clearTimeout(timer);if(calls) reject(Error('unexpected network attempt'));else resolve(out)}
      },{filename:'official-TVKit-response-v4.0.0.js',timeout:1000});
    } catch (error) {clearTimeout(timer);reject(error)}
  });
  for (const row of catalog.titles){
    const url=entry(row)+'?locale=zh-Hans-SG';
    const msg=JSON.stringify({data:{content:{id:row.id,contentLogo:{width:4954,height:1196,template:asset(row.originalAsset)},
      images:{poster:asset('unchanged')}}}});
    const input=rewrite(url,msg);
    const after=(await exec(url,input)).body;
    const before=(await exec(url,msg)).body;
    assert.notEqual(input,msg);
    assert.equal(after,before.replace(row.originalAsset,row.localizedAsset));
    assert.deepEqual(JSON.parse(after).data.content.images,JSON.parse(before).data.content.images);
    for (const wrong of [officialHost+'uts/v3/shows/umc.cmc.unverified',channel])
      assert.equal((await exec(wrong,rewrite(wrong,msg))).body,(await exec(wrong,msg)).body);
  }
});
