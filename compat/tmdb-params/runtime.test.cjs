'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'tmdb-response.v0.1.6.js'),'utf8');
const script=new vm.Script(code);
const token='mock-only-never-send-a-real-token';
const id='62l8x0ixrhyq3yaqa5y8yo7ew';
const asset='afkLJErHeKqXgrwKLo_h_Q';
const route='https://uts-api.itunes.apple.com/uts/v3/shows/umc.cmc.'+id;
const url='https://is1-ssl.mzstatic.com/image/thumb/'+asset+'/400x600CA.TVA23C01.jpg';
const final='https://image.tmdb.org/t/p/w500/2TestChinesePoster.jpg';
const body=JSON.stringify({data:{artwork:{width:2000,height:3000,template:url},
  contentLogo:url,background:url,playback:url,entitlement:'unmodified'},serial:'64bit-keep'})
  .replace('"64bit-keep"','18446744073709551615');
const img={file_path:'/2TestChinesePoster.jpg',iso_639_1:'zh',width:1000,height:1500,vote_average:8,vote_count:12};
const imdb={id:1234,media_type:'tv',name:'Monarch: Legacy of Monsters',first_air_date:'2023-11-17',adult:false};
const find={tv_results:[imdb]};
const images={id:1234,posters:[img]};
function simulate({arg=token,request={url:route,method:'GET'},response={status:200,body,headers:{account:'DO_NOT_SEND'}},
  env={system:'iOS','surge-version':'5.20.0'}, replies=[find,images], get, finishTimeout=false}={}){
  const requests=[], outputs=[], timers=[], callbacks=[];
  const ctx={
    $argument:arg,$request:request,$response:response,$environment:env,
    $done(out){outputs.push(JSON.parse(JSON.stringify(out)))},
    $httpClient:{get(o,cb){
      requests.push(JSON.parse(JSON.stringify(o)));callbacks.push(cb);
      if (get) return get(o,cb);
      const r=replies.shift();
      if (r instanceof Error) throw r;
      if (r === 'defer') return;
      if (r && Object.hasOwn(r,'error')) return cb(r.error,r.res,r.raw);
      if (r && Object.hasOwn(r,'status')) return cb(null,{status:r.status},r.raw);
      return cb(null,{status:200},typeof r==='string'?r:JSON.stringify(r));
    }},
    $persistentStore:{write(){throw Error('must not write storage')},read(){throw Error('must not read storage')}},
    $notification:{post(){throw Error('must not notify')}},
    console:{log(){throw Error('must not log')},error(){throw Error('must not log')}},
    setTimeout(fn,ms){timers.push({fn,ms})}
  };
  script.runInNewContext(ctx,{timeout:600});
  if(finishTimeout) for(const t of timers) t.fn();
  return {requests,outputs,timers,callbacks};
}
const esc=x=>x.replace(/\//g,'\\/');
test('default/malformed raw argument never connects; no script epoch side effects',()=>{
  for(const arg of ['off','','undefined','TMDBToken='+token,'Bearer '+token,token+'\n',
       token+';bad','⼶'.repeat(35),42,null]){
    const r=simulate({arg});assert.equal(r.requests.length,0);assert.deepEqual(r.outputs,[{}]);assert(!r.timers.length);
  }
});
test('wrong request scope, method, status, source role or untrusted variant never queries',()=>{
  for(const [request,response] of [
    [{url:route.replace('/shows/','/movies/'),method:'GET'}],
    [{url:route.replace('apple.com','apple.com.evil.test'),method:'GET'}],
    [{url:route.replace(id,'1srk2goyh2q2zdxcx605w8vtx'),method:'GET'}],
    [{url:route+'/episodes',method:'GET'}],[{url:route+'\n',method:'GET'}],[{url:route+'#frag',method:'GET'}],
    [{url:route,method:'POST'}],[undefined,{status:206,body}],
    ...['coverArt','titleLogo','background','logo'].map(k=>[undefined,{status:200,body:JSON.stringify({[k]:url})}]),
    ...['host.is1-ssl.mzstatic.com','is1-ssl.mzstatic.com.evil.test','is2-ssl.mzstatic.com'].map(
      h=>[undefined,{status:200,body:body.replaceAll('is1-ssl.mzstatic.com',h)}]),
    [undefined,{status:200,body:body.replaceAll('400x600CA.TVA23C01.jpg','600x400CA.TVA23C01.jpg')}],
    [undefined,{status:200,body:body.replaceAll('400x600CA.TVA23C01.jpg','400x600.jpg')}],
    [undefined,{status:200,body:body.replaceAll(asset,'totally-unknown')}],
    [undefined,{status:200,body:body+'trash'}],[undefined,{status:200,body:body+' '.repeat(1048576)}],
    [undefined,{status:200,body:JSON.stringify({artwork:url,poster:url})}]
  ]) {
    const r=simulate({request,response});assert.equal(r.requests.length,0);assert.deepEqual(r.outputs,[{}]);
  }
});
test('older runtimes without redirect/cookie controls fail closed',()=>{
  for(const env of [{system:'iOS','surge-version':'5.8.0'},{system:'macOS','surge-version':'5.4.9'},
    {'surge-version':'bad'},null]) {
    const r=simulate({env});assert.equal(r.requests.length,0);assert.deepEqual(r.outputs,[{}]);
  }
});
test('exact verified detail redirects one portrait URL, remaining bytes and status untouched',()=>{
  for(const escaped of [false,true]) {
    const local=escaped?esc(body):body;
    const variant=escaped?{tv_results:[{...imdb,first_air_date:'2023-11-16'}]}:find;
    const r=simulate({replies:[variant,images],request:{url:route+'/?locale=SECRET_ACCOUNT_FIELD',method:'GET',headers:{secret:'TEST_SECRET'}},
      response:{status:200,body:local},finishTimeout:true});
    assert.equal(r.outputs.length,1);
    assert.deepEqual(r.outputs,[{body:local.replace(escaped?esc(url):url,escaped?esc(final):final)}]);
    assert.equal(r.requests.length,2);
    assert.equal(r.timers[0].ms,3800);
    assert.deepEqual(r.requests.map(x=>x.url),[
      'https://api.themoviedb.org/3/find/tt17220216?external_source=imdb_id&language=en-US',
      'https://api.themoviedb.org/3/tv/1234/images?language=zh&include_image_language=zh']);
    for (const o of r.requests) {
      assert.deepEqual(Object.keys(o).sort(),['auto-cookie','auto-redirect','headers','timeout','url']);
      assert.deepEqual(o.headers,{Authorization:'Bearer '+token,Accept:'application/json'});
      assert.equal(o['auto-redirect'],false);assert.equal(o['auto-cookie'],false);assert.equal(o.timeout,1.8);
      assert(!o.url.includes(asset));assert(!o.url.includes(id));assert(!o.url.includes(token));
      assert(!JSON.stringify(o).includes('SECRET_ACCOUNT_FIELD'));assert(!JSON.stringify(o).includes('TEST_SECRET'));
    }
    assert(!JSON.stringify(r.outputs).includes(token));
    assert.equal(JSON.parse(r.outputs[0].body).data.background,url);
    assert.equal(JSON.parse(r.outputs[0].body).data.playback,url);
  }
});
test('strict IMDb identity and unique result; no fallback lookup',()=>{
  for(const fixture of [{tv_results:[]},{tv_results:[imdb,imdb]},{movie_results:[imdb]},
    {tv_results:[{...imdb,first_air_date:'2023-02-31'}]},
    {tv_results:[{...imdb,first_air_date:'2024-01-01'}]},
    {tv_results:[{...imdb,name:'Other'}]},{tv_results:[{...imdb,id:1e16}]},
    {tv_results:[{...imdb,adult:true}]},{tv_results:[{...imdb,media_type:'movie'}]},
    {status:401,raw:token},{status:302,raw:token},{status:429,raw:token},
    {error:'Bearer '+token},{status:200,raw:'y'.repeat(2000001)},new Error('no network')]) {
    const r=simulate({replies:[fixture]});assert.equal(r.requests.length,1);assert.deepEqual(r.outputs,[{}]);
  }
});
test('foreign, mislabeled, risky paths, conflicts and wrong poster shape leave exact Apple response unchanged',()=>{
  for (const fixture of [{id:124,posters:[img]},{id:1234,logos:[img],backdrops:[img]},
    {id:1234,posters:[img,{...img,iso_639_1:null}]},
    ...[{iso_639_1:null},{iso_639_1:'en'},{iso_639_1:'zh-CN'},{width:400,height:600},
      {width:1500,height:1000},{file_path:'/a.jpg\n'},{file_path:'/a.jpg?secret'},
      {file_path:'/../root.jpg'},{file_path:'https://remote.example/evil.jpg'},{width:600,height:1200}]
      .map(diff=>({id:1234,posters:[{...img,...diff}]})),{status:403,raw:token},'invalid-json']) {
    const r=simulate({replies:[find,fixture]});assert.equal(r.requests.length,2);assert.deepEqual(r.outputs,[{}]);
  }
});
test('watchdog and delayed/duplicate callbacks complete once, no late request after timeout',()=>{
  const r=simulate({replies:['defer'],finishTimeout:true});
  r.callbacks[0](null,{status:200},JSON.stringify(find));
  assert.deepEqual(r.outputs,[{}]);assert.equal(r.requests.length,1);
  const s=simulate({replies:[find,'defer'],finishTimeout:true});
  s.callbacks[1](null,{status:200},JSON.stringify(images));
  assert.deepEqual(s.outputs,[{}]);assert.equal(s.requests.length,2);
  const p=simulate({replies:[find,images]});
  p.callbacks[0](null,{status:200},JSON.stringify(find));
  p.callbacks[1](null,{status:200},JSON.stringify(images));
  p.timers[0].fn();
  assert.equal(p.outputs.length,1);assert.equal(p.requests.length,2);
});
