'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const assert=require('node:assert/strict');
const config=fs.readFileSync(path.join(__dirname,'TVArtZH.TMDB.sgmodule'),'utf8').replace(/\r\n/g,'\n');
const defaultArg=config.match(/^#!arguments=TMDBToken:([^\n]+)$/m)?.[1];
const detail='https://uts-api.itunes.apple.com/uts/v3/shows/umc.cmc.62l8x0ixrhyq3yaqa5y8yo7ew';
const registration=config.split('\n').find(x=>x.startsWith('TVArtZH.TMDB.Portrait = '));
const fields=Object.fromEntries(registration.slice(registration.indexOf(' = ')+3).split(', ').map(x=>{
  const k=x.indexOf('=');
  return [x.slice(0,k),x.slice(k+1)];
}));
test('exact official Surge module parameter and minimum feature set',()=>{
  assert.equal(defaultArg,'off');
  assert.equal(fields.argument,'"{{{TMDBToken}}}"');
  assert.equal(fields.type,'http-response');
  assert.equal(fields['requires-body'],'true');
  assert.equal(fields['max-size'],'1048576');
  assert.equal(fields.timeout,'5');
  assert.match(config,/^#!requirement=CORE_VERSION>=20$/m);
  assert.match(config,/^#!version=0\.1\.6-tmdb-params\.1$/m);
  assert.equal([...config.matchAll(/^\[[^\n]+\]$/gm)].map(m=>m[0]).join(), '[Script],[MITM]');
  assert.match(config,/^\[MITM\]\nhostname = %APPEND% uts-api\.itunes\.apple\.com\n$/m);
  assert.match(fields['script-path'],/^https:\/\/raw\.githubusercontent\.com\/sucvvi\/TVArtZH\/(?:main|[a-f0-9]{40})\/compat\/tmdb-params\/tmdb-response\.v0\.1\.6\.js$/);
  assert.equal(config.split('\n').filter(x=>x.includes('type=http-response')).length,1);
  assert.doesNotMatch(config,/type=http-request|skip-server-cert-verify|^\[(?:Rule|URL Rewrite|Header Rewrite|Body Rewrite)\]/m);
});
test('only the exact movie-series detail registration matches, not homepage or another title',()=>{
  const rx=new RegExp(fields.pattern);
  for(const s of ['', '/', '?pfm=iphone','/?locale=en-US']) assert.ok(rx.test(detail+s));
  for(const u of [detail+'/episodes',detail+'x',detail+'#a',detail.replace('/shows/','/movies/'),
    detail.replace('apple.com','apple.com.invalid'),detail.replace('https:','http:'),
    detail.replace('62l8x0ixrhyq3yaqa5y8yo7ew','1srk2goyh2q2zdxcx605w8vtx'),
    'https://uts-api.itunes.apple.com/uts/v3/canvases/Roots/watchNow'])
    assert.ok(!rx.test(u),u);
});
const runtime=process.env.TVART_RUNTIME_JS||path.join(__dirname,'tmdb-response.v0.1.6.js');
test('installed entry with the default value passes eligible original body without request, storage or log',
  {skip:!fs.existsSync(runtime)},async()=>{
    const state={calls:0,writes:0,logs:0,returned:0};
    const body='{"data":{"artwork":{"width":2000,"height":3000,"template":"https://is1-ssl.mzstatic.com/image/thumb/afkLJErHeKqXgrwKLo_h_Q/400x600CA.TVA23C01.jpg"}}}';
    const result=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('No completion callback')),160);
      const rejected=key=>()=>{state[key]++;throw Error('Unexpected '+key)};
      try{
        vm.runInNewContext(fs.readFileSync(runtime,'utf8'),{
          $argument:fields.argument.slice(1,-1).replace('{{{TMDBToken}}}',defaultArg),
          $environment:{'surge-version':'6.0.0','surge-build':'9999'},
          $request:{url:detail,method:'GET',headers:{}},
          $response:{status:200,headers:{'Content-Type':'application/json'},body},
          $httpClient:{get:rejected('calls'),post:rejected('calls')},
          $persistentStore:{read:rejected('writes'),write:rejected('writes')},
          console:{log:rejected('logs'),warn:rejected('logs'),error:rejected('logs'),info:rejected('logs')},
          setTimeout,clearTimeout,
          $done(out){clearTimeout(timer);state.returned++;resolve(out)}
        },{timeout:150});
      }catch(e){clearTimeout(timer);reject(e)}
    });
    assert.ok(!result||Object.keys(result).length===0||result.body===body);
    assert.deepEqual(state,{calls:0,writes:0,logs:0,returned:1});
  });
