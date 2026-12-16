'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const a = require('node:assert/strict');
const cfg = fs.readFileSync(path.join(__dirname,'TVArtZH.TMDB.sgmodule'),'utf8').replace(/\r\n/g,'\n');
const script = fs.readFileSync(path.join(__dirname,'tmdb-panel.v0.1.7.js'),'utf8');
const key = 'TVArtZH.TMDB.Diagnostic.v017';
const valid = 'https://uts-api.itunes.apple.com/uts/v3/shows/umc.cmc.62l8x0ixrhyq3yaqa5y8yo7ew';
const now = Date.now()-5000;
const fn = keys => Object.fromEntries(keys.map(x=>[x,()=>{throw Error('Unexpected access to '+x)}]));
function reg(name) {
  return Object.fromEntries(cfg.split('\n').find(x=>x.startsWith(name+' = ')).split(' = ')[1].split(', ').map(p=>{
    const i=p.indexOf('=');
    return [p.slice(0,i),p.slice(i+1)];
  }));
}
function read(value) {
  let result,calls=0, reads=0, faults=[];
  const forbid=name=>()=>{faults.push(name);throw Error('Unexpected '+name)};
  vm.runInNewContext(script,{
    $persistentStore:{read(k){reads++; a.equal(k,key); if(value===null)throw Error('storage unavailable'); return value},
      write:forbid('store write')},
    $httpClient:{get:forbid('get'),post:forbid('post')},
    console:{log:forbid('log'),error:forbid('error'),warn:forbid('warn')},
    get $argument(){faults.push('argument');throw Error('Never read a module argument')},
    get $request(){faults.push('request');throw Error('Never read a request')},
    get $response(){faults.push('response');throw Error('Never read a response')},
    $done(out){result=out;calls++}
  },{timeout:120});
  a.equal(calls,1);a.equal(reads,1);a.deepEqual(faults,[]);
  return result;
}
test('same name, defaults, argument, exact response route, host and one separate token-free generic',()=>{
  const reply = reg('TVArtZH.TMDB.Portrait'), panel = reg('TVArtZH.TMDB.Status');
  a.match(cfg,/^#!name=Apple TV 中文竖版海报 · TMDB 独立测试$/m);
  a.match(cfg,/^#!version=0\.1\.7-tmdb-params\.1$/m);
  a.match(cfg,/^#!arguments=TMDBToken:off$/m);
  a.match(cfg,/^#!requirement=CORE_VERSION>=20$/m);
  a.equal(reply.type,'http-response');
  a.equal(reply.argument,'"{{{TMDBToken}}}"');
  a.equal(reply['requires-body'],'true');
  a.equal(reply['max-size'],'1048576');
  a.equal(reply.timeout,'5');
  a.equal(panel.type,'generic');
  a.ok(!Object.hasOwn(panel,'argument'));
  a.match(reply['script-path'],/^https:\/\/raw\.githubusercontent\.com\/sucvvi\/TVArtZH\/(?:main|[a-f0-9]{40})\/compat\/tmdb-params\/tmdb-response\.v0\.1\.7\.js$/);
  a.match(panel['script-path'],/^https:\/\/raw\.githubusercontent\.com\/sucvvi\/TVArtZH\/(?:main|[a-f0-9]{40})\/compat\/tmdb-params\/tmdb-panel\.v0\.1\.7\.js$/);
  a.match(cfg,/^\[Panel\]\nTVArtZH\.TMDB\.Diagnostic = title="[^"\n]+",content="[^"\n]+\\n[^"\n]+",style=info,script-name=TVArtZH\.TMDB\.Status,update-interval=1$/m);
  a.match(cfg,/^\[MITM\]\nhostname = %APPEND% uts-api\.itunes\.apple\.com\n$/m);
  a.equal((cfg.match(/type=http-response/g)||[]).length,1);
  a.doesNotMatch(cfg,/type=http-request|skip-server-cert-verify|^\[(?:Rule|URL Rewrite|Header Rewrite|Body Rewrite)\]/m);
  const route=new RegExp(reply.pattern);
  for(const url of [valid,valid+'/',valid+'?foo=1'])a.ok(route.test(url));
  for(const url of [valid+'/episodes',valid+'x',valid+'#a',valid.replace('/shows/','/movies/'),valid.replace('apple.com','apple.com.invalid'),valid.replace('https:','http:'),valid.replace('62l8x0ixrhyq3yaqa5y8yo7ew','1srk2goyh2q2zdxcx605w8vtx'),'https://uts-api.itunes.apple.com/uts/v3/canvases/Roots/watchNow'])
    a.ok(!route.test(url),url);
});
test('no storage, bad JSON, bad schema, date, inherited property, or unapproved payload renders idle',()=>{
  for(const x of [null,undefined,'','{}','["candidate_written"]','true','invalid','a'.repeat(193),
    JSON.stringify({status:'__proto__',at:now}),JSON.stringify({status:'toString',at:now}),
    JSON.stringify({status:'Fake generic secret token?',at:now}),JSON.stringify({status:'off',at:now,token:'secret'}),
    JSON.stringify({status:'off',at:'recent'}),JSON.stringify({status:'off',at:1}),
    JSON.stringify({status:'off',at:Date.now()+120000}),JSON.stringify({status:'off'})]){
    const out=read(x);
    a.match(out.content,/尚无新详情记录/);a.doesNotMatch(out.content,/secret|设备时间/);
  }
});
test('all known statuses have a bounded fixed description, timestamp, and honest success wording',()=>{
  for(const status of ['off','token_invalid','unsupported_runtime','response_skipped','portrait_missing',
     'portrait_multiple','lookup_unavailable','lookup_http','lookup_no_match','images_unavailable',
     'images_http','images_no_zh','candidate_written','lookup_timeout','images_timeout']){
     const out=read(JSON.stringify({status,at:now}));
     a.match(out.content,/最近详情：\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}（设备时间）/);
     if(status!=='off') a.doesNotMatch(out.content,new RegExp(status));
     if(status==='candidate_written'){
       a.match(out.content,/只确认写入；App 是否显示以实际画面为准/);
       a.equal(out.style,'good');
     }else a.notEqual(out.style,'good');
  }
});
test('only HTTP failure codes in 100-599 can be rendered, never credential strings',()=>{
  a.match(read(JSON.stringify({status:'lookup_http',at:now,http:401})).content,/HTTP 401.*\n检查本地令牌/);
  a.match(read(JSON.stringify({status:'images_http',at:now,http:429})).content,/HTTP 429.*\n请求频率受限/);
  for(const row of [{status:'images_http',http:'token_secret'},{status:'images_http',http:600},{status:'images_http',http:401.5},{status:'off',http:401}]){
    a.doesNotMatch(read(JSON.stringify({...row,at:now})).content,/HTTP|token_secret/);
  }
});
const runtime=process.env.TVART_RUNTIME_JS||path.join(__dirname,'tmdb-response.v0.1.7.js');
test('runtime off entry writes only diagnostic enum/time, passes through, and renders in actual panel',
  {skip:!fs.existsSync(runtime)},()=>{
    const store=new Map();let n=0;
    const noNetwork=fn(['get','post']);
    vm.runInNewContext(fs.readFileSync(runtime,'utf8'),{
      $argument:reg('TVArtZH.TMDB.Portrait').argument.slice(1,-1).replace('{{{TMDBToken}}}','off'),
      $environment:{system:'iOS','surge-version':'5.10.0'},
      $request:{url:valid,method:'GET',headers:{Authorization:'apple-do-not-save'}},
      $response:{status:200,body:'{"test":"body-do-not-save"}',headers:{}},
      $httpClient:noNetwork,
      $persistentStore:{write(v,k){a.equal(k,key);store.set(k,v);return true}},
      console:fn(['log','error','warn']),setTimeout,clearTimeout,
      $done(out){n++;a.ok(!out||Object.keys(out).length===0);}
    },{timeout:120});
    a.equal(n,1);
    const raw=store.get(key);
    a.doesNotMatch(raw,/apple-do-not-save|body-do-not-save/i);
    a.deepEqual(Object.keys(JSON.parse(raw)).sort(),['at','status']);
    a.match(read(raw).content,/未启用 TMDB 查询/);
  });
