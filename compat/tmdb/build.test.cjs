'use strict';
const test=require('node:test');
const a=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const vm=require('node:vm');
const {spawnSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const {generate}=require('./build.cjs');
// All TMDB IDs and file names below are synthetic. Tests never contact TMDB.
const one={type:'show',slot:'portrait',id:'umc.cmc.62l8x0ixrhyq3yaqa5y8yo7ew',
  asset:'afkLJErHeKqXgrwKLo_h_Q',tmdbId:1234,iso_639_1:'zh',
  filePath:'/123dummy_Poster.jpg',width:1000,height:1500};
const two={...one,type:'movie',id:'umc.cmc.'+'a'.repeat(25),asset:'b'.repeat(22),
  tmdbId:4567,filePath:'/secondDummy-Poster.jpg'};
const doc=(...mappings)=>({schema:1,mappings});
const output=generate(doc(one,two));
const parseRules=s=>s.split('\n').filter(x=>x.startsWith('http-response '));
const rules=parseRules(output).map(line=>{
  const fields=line.split(' ');
  a.equal(fields.length,4);
  return [new RegExp(fields[1]),new RegExp(fields[2],'g'),fields[3]];
});
const rewrite=(url,str)=>rules.reduce((s,[u,r,t])=>u.test(url)?s.replace(r,t):s,str);
const route=row=>'https://uts-api.itunes.apple.com/uts/v3/'+(row.type==='show'?'shows':'movies')+'/'+row.id;
const url=row=>'https://is1-ssl.mzstatic.com/image/thumb/'+row.asset+'/400x600CA.TVA23C01.jpg';
const target=row=>'https://image.tmdb.org/t/p/w500'+row.filePath;
const body=row=>JSON.stringify({data:{artwork:{width:2000,height:3000,template:url(row)},playback:url(row),background:url(row)}});
test('integrated module contains all five stable rules verbatim, no new hooks or credentials',()=>{
  const stable=fs.readFileSync(path.join(__dirname,'..','TVArtZH.TVKit.sgmodule'),'utf8').replace(/\r\n/g,'\n');
  a.deepEqual(parseRules(output).slice(0,5),parseRules(stable));
  a.equal(rules.length,7);
  a.deepEqual(output.match(/^\[.*\]$/gm),['[Body Rewrite]','[Panel]']);
  a.doesNotMatch(output,/api\.themoviedb|Bearer|TMDB_TOKEN|script-path|script-name|^\[MITM\]|^http-request/m);
  a.match(output,/not endorsed or certified by TMDB/);
  a.equal(output,generate(doc(two,one)));
});
test('only genuine 2:3 portrait URLs are swapped; exact media identity and byte preservation',()=>{
  for (const row of [one,two]) {
    const original=url(row);
    for (const key of ['poster','portraitPoster','artwork','poster2x3','portraitArtwork','coverArt2x3']) {
      for (const src of [original,original.replace('400x600CA.TVA23C01.jpg','{w}x{h}CA.TVA23C01.{f}')]) {
        for (const slash of ['/', '\\/']) {
          const fmt=x=>x.replaceAll('/',slash);
          const raw='{"'+key+'":{"width":2000,"height":3000,"template":"'+fmt(src)+'"},"serial":18446744073709551615,"playback":"'+fmt(src)+'"}';
          const value=raw.replace(fmt(src),fmt(target(row)));
          for (const s of ['', '/', '?locale=zh-Hans-SG', '/?page=2']) {
            a.equal(rewrite(route(row)+s,raw),value);
            a.equal(rewrite(route(row)+s,value),value);
          }
        }
      }
    }
  }
});
test('homepage, wrong media, unknown image, logo, query, insecure URL and non-portrait left alone',()=>{
  const req=route(one), original=body(one);
  for (const bad of [route(two),req.replace('/shows/','/movies/'),req.replace('apple.com','apple.com.invalid'),
    req.replace('https:','http:'),req+'/episodes',req+'x',req+'#fragment',
    'https://uts-api.itunes.apple.com/uts/v3/canvases/Roots/watchNow',
    'https://uts-api.itunes.apple.com/uts/v3/canvases/Channels/tvs.sbd.4000']){
    a.equal(rewrite(bad,original),original);
  }
  for (const bad of [original.replace('artwork','contentLogo'),original.replace('artwork','titleArt'),
    original.replace('artwork','coverArt'),original.replace('artwork','backdrop'),
    original.replace('400x600','600x400'),original.replace('400x600CA.TVA23C01.jpg','{w}x{h}.{f}'),
    original.replace('is1-ssl.mzstatic.com','is1-ssl.mzstatic.com.invalid'),
    original.replace('https:','http:'),original.replace('.jpg"','.jpg?tracking=1"'),
    original.replace('afkLJ','zzzzz'),original.replace('TVA23C01','TVA169C01'),
    original.replace('template','action'),JSON.stringify({title:original})]) {
    a.equal(rewrite(req,bad),bad);
  }
});
test('unknown fields, unsafe inputs, ambiguous media, unverified aspect or language fail closed',()=>{
  for (const patch of [{type:'tv'},{type:'show\n[Script]'},{iso_639_1:null},{iso_639_1:'en'},{token:'private'},
    {tmdbId:0},{id:'umc.cmc.bad'},{asset:'2Pvq9Q1gy7cxOpfXK1_8Ew'},{slot:'logo'},{width:450,height:675},
    {height:1000},{filePath:'/file.jpg?token=fake'},{filePath:'//bad.jpg'},{filePath:'/bad.jpg\n[Script]'},
    {filePath:'/../untrusted.jpg'},{filePath:'/bad.jpg#fragment'},{filePath:'https://example.org/bad.jpg'}])
    a.throws(()=>generate(doc({...one,...patch})));
  for (const patch of [{id:one.id},{asset:one.asset},{filePath:one.filePath},{type:'show',tmdbId:one.tmdbId}])
    a.throws(()=>generate(doc(one,{...two,...patch})));
  a.throws(()=>generate({...doc(one),privateData:'bad'}));
  a.throws(()=>generate(doc()));
  a.throws(()=>generate(doc(...Array(301).fill(one))));
});
test('CLI creates once and never duplicates private information from rejected input',t=>{
  const dest=fs.mkdtempSync(path.join(os.tmpdir(),'tv-art-tmdb-'));
  t.after(()=>fs.rmSync(dest,{recursive:true,force:true}));
  const src=path.join(dest,'reviewed.json'),out=path.join(dest,'output.sgmodule');
  const run=()=>spawnSync(process.execPath,[path.join(__dirname,'build.cjs'),src,out],{encoding:'utf8'});
  fs.writeFileSync(src,JSON.stringify(doc({...one,token:'REDACT_TEST_SECRET'})));
  const failed=run();
  a.notEqual(failed.status,0);a.doesNotMatch(failed.stdout+failed.stderr,/REDACT_TEST_SECRET/);a.ok(!fs.existsSync(out));
  fs.writeFileSync(src,JSON.stringify(doc(one,two)));a.equal(run().status,0);
  a.equal(fs.readFileSync(out,'utf8'),output);a.notEqual(run().status,0);a.equal(fs.readFileSync(out,'utf8'),output);
});
test('optional unmodified TVKit v4.0.0 JS: mocked entry sees only the intended poster edit',
  {skip:!process.env.TVKIT_RELEASE_DIR},async()=>{
    const source=fs.readFileSync(path.join(process.env.TVKIT_RELEASE_DIR,'response.bundle.js'));
    a.equal(createHash('sha256').update(source).digest('hex'),'23f96dee6f67157ab4b5f71b63daccdd94b4ff4513e29d2b0654b1d2970f5912');
    const run=(url,text)=>new Promise((resolve,reject)=>{
      let external=0;
      const stop=()=>{external++; throw Error('Unexpected network request')};
      const timer=setTimeout(()=>reject(Error('Missing TVKit callback')),1500);
      try {
        vm.runInNewContext(source.toString(),{
          $environment:{'surge-version':'6.0.0','surge-build':'9999'},$script:{startTime:Date.now()/1000},
          $argument:'ThirdParty="false"&Locale.Default="AUTO"&Storage="Argument"&LogLevel="OFF"',
          $request:{url,method:'GET',headers:{}},
          $response:{body:text,status:200,headers:{'Content-Type':'application/json'}},
          $persistentStore:{read(){return null},write(){return true}},$httpClient:{get:stop,post:stop},
          console:{log(){},info(){},warn(){},error(){}},
          $done(out){clearTimeout(timer);if(external)reject(Error('External call'));else resolve(out.body)}
        },{timeout:1000});
      } catch(e) {clearTimeout(timer);reject(e)}
    });
    for(const row of [one,two]){
      const page=route(row)+'?locale=zh-Hans-SG',raw=body(row);
      const before=await run(page,raw),after=await run(page,rewrite(page,raw));
      a.notEqual(before,after);
      a.equal(after,before.replace(url(row),target(row)));
    }
  });
