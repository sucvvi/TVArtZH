'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const test = require('node:test');
const raw = readFileSync(path.join(__dirname, 'TVArtZH.TVKit.sgmodule'), 'utf8');
const use = raw.trimEnd().split('\n').find(line=>line.startsWith('http-response ')).split(/\s+/);
const [kind, requestRule, bodyRule, replacement] = use;
const request = new RegExp(requestRule);
const body = new RegExp(bodyRule, 'g');
const base = 'https://uts-api.itunes.apple.com/uts/v3/shows/';
const id = 'umc.cmc.62l8x0ixrhyq3yaqa5y8yo7ew';
const detail = base + id;
const en = '2Pvq9Q1gy7cxOpfXK1_8Ew';
const zh = 'SASblfltdW4oq8d8w2Rp4w';
const format = '{w}x{h}.{f}';
const asset = (id, f=format, root='https://is1-ssl.mzstatic.com')=>root+'/image/thumb/'+id+'/'+f;
const rewrite = (url, text)=>request.test(url)?text.replace(body, replacement):text;

test('module has one response-only rule, four tokens, and no privileges or scripts',()=>{
  assert.equal(kind, 'http-response');
  assert.equal(use.length,4);
  assert.deepEqual(raw.match(/^\[.*\]$/gm), ['[Body Rewrite]']);
  assert.equal(raw.match(/^http-response /gm).length,1);
  assert.match(raw,/^#!requirement=CORE_VERSION>=20$/m);
  assert(!/script-path|http-request|%APPEND%|%INSERT%|\[MITM\]/.test(raw));
});

test('exact route accepts absent or normal query and optional trailing slash',()=>{
  for (const url of [detail, detail+'/',detail+'?locale=zh-Hans-SG',detail+'/?pfm=iphone&sf=143464',detail+'?']) assert(request.test(url),url);
  for (const url of [base+'umc.cmc.other123', detail+'x',detail+'/episodes',detail+'#one',detail+'?a=b#c',
    detail+'\nx',detail+'\n',detail.replace('v3','v2'),detail.replace('shows','movies'),
    detail.replace('https:','http:'),detail.replace('apple.com','apple.com.invalid'),
    detail.replace('apple.com','apple.com:443'),detail.replace('apple.com','apple.com@fake.test'),
    'https://uts-api.itunes.apple.com/uts/v3/canvases/Channels/tvs.sbd.4000',
    'https://uts-api.itunes.apple.com/uts/v3/canvases/Roots/watchNow',
    'https://uts-api.itunes.apple.com/uts/v3/shelves/uts.col.UpNext']){
    assert(!request.test(url),JSON.stringify(url));
    const txt=JSON.stringify({contentLogo:asset(en)});
    assert.equal(rewrite(url,txt),txt);
  }
});

test('realistic Apple title template, scalar metadata, whitespace, exact byte change',()=>{
  const payload=`{
 "data": {
  "content": {
   "id": "${id}",
   "contentLogo": {
    "description": "scoped field",
    "isKeyArt": true, "version": null, "aspectRatio": 4.142, "released": -1e3,
    "width": 4954, "height": 1196, "template": "${asset(en)}"
   },
   "images": {"coverArt": {"template": "${asset('other')}" }},
   "media": {"id": 18446744073709551615,"url":"https://example.invalid/leave"}
  }
 }
}`;
  assert.equal(rewrite(detail,payload),payload.replace(en,zh));
});

test('allows direct logo values/object URL keys; preserves suffix',()=>{
  for(const name of ['contentLogo','titleTreatment','titleLogo','titleArt','keyArtLogo','showTitleTreatment','movieTitleLogo'])
    for(const suffix of [format,'{w}x{h}{c}.{f}','216x81.png','432x162.webp','432x162bb.png','{w}x{h}bb.{f}']){
      for(const obj of [{[name]:asset(en,suffix)},{[name]:{url:asset(en,suffix)}},{[name]:{template:asset(en,suffix)}},
        {[name]:{urlTemplate:asset(en,suffix)}},{[name]:{templateUrl:asset(en,suffix)}},{[name]:{src:asset(en,suffix)}}]){
        const txt=JSON.stringify({data:obj});
        const out=rewrite(detail,txt);
        assert.equal(out,txt.replace(en,zh));
        assert.deepEqual(JSON.parse(out),JSON.parse(txt.replace(en,zh)));
      }
    }
});

test('keeps JSON-slash escape spelling and never normalizes raw integer tokens',()=>{
  const txt=`{"serial":900719925474099194,"titleTreatment":{"template":"${asset(en).replaceAll('/','\\/')}"},"other":"a\\n"}`;
  assert.equal(rewrite(detail,txt),txt.replace(en,zh));
  assert.match(rewrite(detail,txt),/900719925474099194/);
});

test('not a general substring replacement, leaves other content and domains unchanged',()=>{
  for(const obj of [
    {contentLogo:asset(zh)}, {contentLogo:asset('unverified_english_asset')},{contentLogo:asset(en+'-almost')},
    {contentLogo:asset(en,format,'https://is1-ssl.mzstatic.com.bad.test')},
    {contentLogo:asset(en,format,'https://fake.test')}, {contentLogo:asset(en,format,'http://is1-ssl.mzstatic.com')},
    {contentLogo:asset(en,'432x162.jpg')},{contentLogo:asset(en,'432x162bf.png')},{contentLogo:asset(en,'432x162.png')+'?x=secret'},
    {contentLogo:asset(en,'432x162.png')+'#frag'},
    {title:asset(en)}, {description:'See '+asset(en)}, {video:{url:asset(en)}},
    {description:JSON.stringify({contentLogo:asset(en)})},
    {poster:asset(en)}, {poster:{url:asset(en)}}, {background:{url:asset(en)}},
    {contentLogo:[{url:asset(en)}]}, {contentLogo:{image:{url:asset(en)}}},
    {contentLogo:{meta:{irrelevant:true},url:asset(en)}},
    {contentLogo:{meta:'one'},provider:{url:asset(en)}}, {secondary:{titleArt:asset('another')}},
    {contentLogo:{rights:'unchanged', href:asset(en)}}]){
      const txt=JSON.stringify(obj);
      assert.equal(rewrite(detail,txt),txt,txt);
  }
});

test('publication input is the actual pinned, official TVKit artifact (optional)', {skip:!process.env.TVKIT_RELEASE_DIR}, async()=>{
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
    try {
      vm.runInNewContext(official.toString(),{
        $environment:{'surge-version':'6.0.0','surge-build':'9999'},$script:{startTime:Date.now()/1000},
        $argument:args,$request:{url,method:'GET',headers:{}},$response:{body:text,status:200,headers:{'Content-Type':'application/json'}},
        $persistentStore:{read(){return null},write(){return true}},
        $httpClient:{get(){throw Error('unexpected network')},post(){throw Error('unexpected network')}},
        console:{log(){},info(){},warn(){},error(){}},
        $done(out){clearTimeout(timer);resolve(out)}
      },{filename:'official-TVKit-response-v4.0.0.js',timeout:1000});
    } catch (error) {clearTimeout(timer);reject(error)}
  });
  const doc={data:{content:{id,contentLogo:{width:4954,height:1196,template:asset(en)},images:{poster:asset('unchanged')}}}};
  const txt=JSON.stringify(doc);
  const input=rewrite(detail+'?locale=zh-Hans-SG',txt);
  const result=(await exec(detail+'?locale=zh-Hans-SG',input)).body;
  const baseline=(await exec(detail+'?locale=zh-Hans-SG',txt)).body;
  assert.notEqual(input,txt);
  assert.equal(result,baseline.replace(en,zh));
  assert.deepEqual(JSON.parse(result).data.content.images,doc.data.content.images);
  for(const url of [base+'umc.cmc.unverified', 'https://uts-api.itunes.apple.com/uts/v3/canvases/Channels/tvs.sbd.4000'])
    assert.equal((await exec(url,rewrite(url,txt))).body,(await exec(url,txt)).body);
});
