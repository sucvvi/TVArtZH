'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const {spawnSync}=require('node:child_process');
const {validate,match,rankedPoster,correctWork}=require('./match.cjs');
const seed=require('./seed.json');
const work=seed.works[0];
const token='test-only-not-a-secret-placeholder';
const tv={id:101, name:work.title,first_air_date:'2023-11-17',adult:false};
const zh={iso_639_1:'zh',width:1000,height:1500,file_path:'/fixture.jpg',vote_average:7,vote_count:12};
const find=rows=>({page:1,total_pages:1,total_results:rows.length,results:rows});
const make=w=>({schema:1,works:[w]});
const mock=(rows,requests=[])=>async (url,opts)=>{
  requests.push({url,opts});
  const value=rows.shift();
  if (!value) throw Error('Unexpected request');
  return value instanceof Response?value:Response.json(value);
};
test('validates before requests; rejects untrusted fields, duplicate identities, bad shapes',async()=>{
  assert.equal(validate(seed).length,1);
  for (const diff of [{id:'wrong'},{asset:work.asset+'\n'},{width:900},{slot:'backdrop'},
     {title:'https://example.invalid'},{type:'person'},{imdbId:'invalid'},{tmdbId:'5'},
     {proof:'assumed-by-name'},{headers:{}},{url:'private'}, {year:18}]) {
    assert.throws(()=>validate(make({...work,...diff})),/SOURCE/);
  }
  assert.throws(()=>validate({...seed,works:[work,work]}),/SOURCE/);
  assert.throws(()=>validate({...seed,logging:true}),/INPUT/);
  let requests=0;
  await assert.rejects(match(seed,{token:'bad',transport:()=>{requests++}}),/TOKEN/);
  assert.equal(requests,0);
});
test('show search sends only exact title/year; zh image query pinned, output scrubbed',async()=>{
  const req=[];
  const res=await match(seed,{token,transport:mock([find([tv]),{id:101,posters:[zh]}],req)});
  assert.deepEqual(res,{output:{schema:1,mappings:[{id:work.id,type:'show',slot:'portrait',
    asset:work.asset,tmdbId:101,filePath:'/fixture.jpg',iso_639_1:'zh',width:1000,height:1500}]},skipped:{}});
  assert.deepEqual(req.map(x=>x.url.pathname),['/3/search/tv','/3/tv/101/images']);
  assert.equal(req[0].url.searchParams.get('query'),work.title);
  assert.equal(req[0].url.searchParams.get('first_air_date_year'),'2023');
  assert.equal(req[1].url.searchParams.get('language'),'zh');
  assert.equal(req[1].url.searchParams.get('include_image_language'),'zh');
  for (const {url,opts} of req) {
    assert.equal(url.origin,'https://api.themoviedb.org');
    for (const secret of [work.asset,work.id,token]) assert(!url.href.includes(secret));
    assert.equal(opts.headers.Authorization,'Bearer '+token);
    assert.equal(opts.redirect,'error'); assert.equal(opts.credentials,'omit');
  }
  assert(!JSON.stringify(res).includes(token));
});
test('exact media type + original title + UTC year required; invalid calendar dates fail',async()=>{
  assert(correctWork(work,{...tv,name:'other',original_name:work.title.toUpperCase()}));
  for (const diff of [{adult:true},{first_air_date:'2022-11-17'},{first_air_date:'2023-02-31'},
    {media_type:'movie'},{name:'Monarch'},{id:0}]) assert(!correctWork(work,{...tv,...diff}));
  const movie={...work,type:'movie'};
  const req=[];
  const r=await match(make(movie),{token,transport:mock([find([{id:4,title:work.title,
    release_date:'2023-06-30'}]),{id:4,posters:[zh]}],req)});
  assert.equal(r.output.mappings[0].type,'movie');
  assert.equal(req[0].url.searchParams.get('primary_release_year'),'2023');
  assert.equal(req[1].url.pathname,'/3/movie/4/images');
});
test('ambiguous identity, more pages, language mismatch and unverified fallbacks are skipped',async()=>{
  for (const rows of [[find([tv,{...tv,id:2}])],[{...find([tv]),total_pages:2}],
    [find([])],[find([{...tv,first_air_date:'2020-01-01',poster_path:'/fallback.jpg'}])],
    [find([tv]),{id:101,posters:[],backdrops:[zh],logos:[zh]}],
    [find([tv]),{id:102,posters:[zh]}],[new Response(null,{status:404})]]) {
    const r=await match(seed,{token,transport:mock(rows)});
    assert.equal(r.output.mappings.length,0);assert.equal(Object.values(r.skipped)[0],1);
  }
});
test('exact IMDb find and known TMDB ID do not weaken title/year checks or fall back to search',async()=>{
  const src={...work,imdbId:'tt1234567',tmdbId:101};
  for(const [input,rows,first,success] of [
    [src,[{tv_results:[tv]},{id:101,posters:[zh]}],'/3/find/tt1234567',1],
    [src,[{tv_results:[{...tv,id:102}]}],'/3/find/tt1234567',0],
    [src,[{movie_results:[tv],tv_results:[]}],'/3/find/tt1234567',0],
    [{...work,tmdbId:101},[tv,{id:101,posters:[zh]}],'/3/tv/101',1],
    [{...work,tmdbId:101},[{...tv,name:'Other'}],'/3/tv/101',0]]) {
    const req=[];const r=await match(make(input),{token,transport:mock(rows,req)});
    assert.equal(req[0].url.pathname,first);assert.equal(r.output.mappings.length,success);
    if (input.imdbId) assert.equal(req[0].url.searchParams.get('external_source'),'imdb_id');
    assert.equal(req.length,success+1);
  }
});
test('language must be zh, not null or zh-CN; no URLs, traversal, undersized or wide posters',()=>{
  for(const item of [{iso_639_1:null},{iso_639_1:'zh-CN'},{iso_639_1:'en'},
    {width:400,height:600},{width:1500,height:1000},{width:1000,height:1900},
    {file_path:'https://example.invalid/file.jpg'},{file_path:'/../f.jpg'},
    {file_path:'/a.jpg?key=bad'},{file_path:'/a.jpg\n'},{file_path:'/a%2Fb.jpg'}])
    assert.equal(rankedPoster({id:1,posters:[{...zh,...item}]},1),null);
  assert.equal(rankedPoster({id:1,posters:[zh,{...zh,iso_639_1:null}]},1),null);
  assert.equal(rankedPoster({id:1,posters:[zh,{...zh,file_path:'/larger.jpg',width:2000,height:3000}]},1).width,2000);
});
test('duplicate resolved TMDB works or identical artwork across titles never collide',async()=>{
  const other={...work,id:'umc.cmc.aaaaaaaaaaaaaaaaaaaaaaaaa',asset:'BBBBBBBBBBBBBBBBBBBBBB'};
  for (const [id,p] of [[101,{...zh,file_path:'/other.jpg'}],[102,zh]]) {
    const r=await match({...seed,works:[work,other]},{token,transport:mock(
      [find([tv]),{id:101,posters:[zh]},find([{...tv,id}]),{id,posters:[p]}])});
    assert.equal(r.output.mappings.length,0);assert.equal(r.skipped.conflict,2);
  }
});
test('auth, throttling, oversized and failed HTTP responses fail closed with no token leakage',async()=>{
  for (const [status,code] of [[401,'AUTH'],[403,'AUTH'],[429,'LIMIT'],[502,'HTTP'],[302,'HTTP'],[200,'RESPONSE']])
    await assert.rejects(match(seed,{token,transport:mock([new Response(token,{status})])}),e=>e.message===code);
  await assert.rejects(match(seed,{token,transport:mock([new Response('{}',{headers:{'content-length':'5000000'}})])}),
    e=>e.message==='RESPONSE');
  await assert.rejects(match(seed,{token,transport:async()=>{throw Error('Bearer '+token)}}),e=>e.message==='NETWORK');
});
test('CLI entry: network disabled by fake transport; no token in stdout/stderr/files; no overwrite',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tvart-fixture-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,'mappings.json'), src=path.join(__dirname,'seed.json');
  const execute=(program,args,credential=token)=>{
    const load='data:text/javascript,'+encodeURIComponent('globalThis.fetch = async (url,opts)=>{'+program+'};');
    const r=spawnSync(process.execPath,['--import',load,path.join(__dirname,'match.cjs'),...args],{
      encoding:'utf8',env:{TMDB_READ_ACCESS_TOKEN:credential}});
    assert(!r.stdout.includes(token));assert(!r.stderr.includes(token));
    return r;
  };
  const bad='throw Error(opts.headers.Authorization)';
  const args=['--fetch',src,file];
  assert.equal(execute(bad,['--check',src]).status,0);
  assert.equal(execute(bad,args,'').status,1);
  assert.equal(execute(bad,args).status,1);
  assert.equal(execute('return new Response(opts.headers.Authorization,{status:401})',args).status,1);
  assert.equal(execute('return Response.json({page:1,total_pages:1,total_results:0,results:[]})',args).status,2);
  assert(!fs.existsSync(file));
  const ok='return Response.json(url.pathname.includes("images")?'+JSON.stringify({id:101,posters:[zh]})+':'+JSON.stringify(find([tv]))+')';
  assert.equal(execute(ok,args).status,0);
  const bytes=fs.readFileSync(file,'utf8');
  assert(!bytes.includes(token));assert.equal(JSON.parse(bytes).mappings.length,1);
  assert.equal(execute(ok,args).status,1);assert.equal(fs.readFileSync(file,'utf8'),bytes);
});
