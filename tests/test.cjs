'use strict';
// No real requests or credentials. Run with node --test tests/test.cjs
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs'),read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8');
const src=new vm.Script(read('TVArtZH.js'));
const base='https://uts-api.itunes.apple.com/uts/v3/';
const url=base+'canvases/Channels/tvs.sbd.4000?caller=wlk&pfm=iphone&sf=143464&v=96&locale=zh-Hans&session=SECRET';
const id='umc.cmc.vtoh0mn0xn7t3c643xqonfzy';
const image=s=>'https://is1-ssl.mzstatic.com/image/thumb/Video123/v4/'+s+'/{w}x{h}{c}.{f}';
function item(s='en') {
  return {id,title:s==='en'?'Ted Lasso':'泰德拉索',type:'Show',releaseDate:'2020-08-14',
    images:{coverArt16X9:{url:image(s),width:1600,height:900},poster:{url:image(s+'p'),width:600,height:900},
    titleTreatment:{url:image(s+'l'),width:800,height:200},brandLogo:image(s+'brand'),background:image(s+'bg')},
    playable:{url:'https://example.com/stream',poster:image('en')},description:'简体中文介绍'};
}
const doc=(...items)=>({data:{canvas:{shelves:[{items}]}}}),get=d=>JSON.parse(d.body).data.canvas.shelves[0].items[0];
function run({input=doc(item()),alternate=doc(item('zh')),args='',storage={},address=url,reply,panel=false,code=200,method='GET',wait=false}={}) {
 const requests=[],logs=[],outputs=[],timers=[],late=[];
 const sandbox={$argument:args,$persistentStore:{read:k=>storage[k],write:(v,k)=>{storage[k]=v;return true;}},
   console:{log:t=>logs.push(t)},$done:o=>outputs.push(o),setTimeout:(f,t)=>timers.push([f,t]),
   $httpClient:{get:(o,cb)=>{
     requests.push(o); const [status,data]=reply?reply(o):[200,alternate];
     const send=()=>cb(null,{status},typeof data==='string'?data:JSON.stringify(data));
     if(wait) late.push(send); else send();
   }}};
 if(!panel) Object.assign(sandbox,{$request:{url:address,method,headers:{Cookie:'SECRET',Authorization:'SECRET'}},
     $response:{status:code,body:typeof input==='string'?input:JSON.stringify(input)}});
 src.runInNewContext(sandbox,{timeout:2000});
 for(const [fn,t] of timers) {assert.ok(t<=2600);fn();}
 late.forEach(fn=>fn());
 assert.equal(outputs.length,1);
 return {out:outputs[0],storage,logs,requests};
}
const unchanged=r=>assert.equal(JSON.stringify(r.out),'{}');
test('模块仅匹配预期页面',()=>{
 const m=read('TVArtZH.local.sgmodule'),re=new RegExp(m.match(/pattern=(.*?), requires-body/)[1]);
 for (const address of [url,base+'shows/'+id,base+'canvases/Roots/watchNow',base+'shelves/uts.col.UpNext']) assert.ok(re.test(address));
 for (const path of ['user/settings','configurations','search','movies/'+id+'/play','favorites','episodes/'+id]) assert.ok(!re.test(base+path));
 assert.ok(!re.test(url.replace('apple.com','apple.com.bad.net'))); assert.equal((m.match(/script-path=TVArtZH\.js/g)||[]).length,2);
});
test('同 ID 横图、竖图、标题图，仅替换目标字段',()=>{
 const r=run(),a=get(r.out),expected=item();
 for(const k of ['coverArt16X9','poster','titleTreatment']) expected.images[k].url=item('zh').images[k].url;
 assert.deepEqual(a,expected);
});
test('不重放授权、会话、原始参数或用户片单',()=>{
 const r=run({address:base+'shelves/uts.col.UpNext?caller=SECRET&v=SECRET&user=SECRET'});
 assert.equal(r.requests.length,1);
 assert.ok(!/SECRET|UpNext/.test(JSON.stringify(r))); assert.match(r.requests[0].url,/sf=143470&locale=zh-Hant/);
 assert.equal(r.requests[0]['auto-cookie'],false);assert.equal(r.requests[0]['auto-redirect'],false);
});
test('超时与迟到回调只完成一次',()=>unchanged(run({wait:true})));
test('错误码、非法 JSON 保留原内容',()=>{
 unchanged(run({input:'<xml>'})); unchanged(run({alternate:'bad'}));
 unchanged(run({reply:()=>[403,{}]})); unchanged(run({code:304})); unchanged(run({method:'POST'}));
});
test('同名不同 ID 不替换',()=>unchanged(run({alternate:doc({...item('zh'),id:'umc.cmc.other'})})));
test('无中文依据、外站、明确英文、比例不符均跳过',()=>{
 const a=item('zh');a.images.poster.url='https://is1.mzstatic.com.fake.org/1.jpg';a.images.titleTreatment.language='en';a.images.coverArt16X9.width=240;
 unchanged(run({alternate:doc(a)})); unchanged(run({alternate:doc({...item('zh'),title:'Ted Lasso'})}));
});
test('保留已标注中文的原图',()=>{
 const x=item(); x.images.poster.locale='zh-Hans';assert.equal(get(run({input:doc(x)}).out).images.poster.url,image('enp'));
});
test('未知结构和播放数据不处理',()=>{
 const r=run({input:{data:{playables:[item()],images:{poster:image('en')}}}});
 unchanged(r);assert.equal(r.requests.length,0);
});
test('收录、离线应用、清理',()=>{
 const r=run({input:doc(item('zh')),args:'mode=learn'});unchanged(r);assert.equal(r.requests.length,0);
 const c=run({storage:r.storage,args:'mode=cache'});assert.equal(c.requests.length,0);assert.equal(get(c.out).images.poster.url,image('zhp'));
 unchanged(run({storage:r.storage,args:'mode=clear'})); unchanged(run({storage:r.storage,args:'mode=cache'}));
});
test('同一页面缓存与目录降频',()=>{
 const r=run(),c=run({storage:r.storage});assert.equal(c.requests.length,0);assert.equal(c.out.body,r.out.body);
 const b=run({alternate:doc()});assert.equal(run({storage:b.storage}).requests.length,0);
});
test('严格保留 64 位数、转义文本、格式、重复链接',()=>{
 const raw=JSON.stringify({...doc(item()),serial:123,txt:'你好" } [ : ,'},null,2).replace('"serial": 123','"serial": 9223372036854775807');
 const r=run({input:raw});
 assert.equal(r.out.body,raw.replace(image('en'),image('zh')).replace(image('enl'),image('zhl')).replace(image('enp'),image('zhp')));
});
test('策略面板显示最后一次命中',()=>{
 assert.match(run({panel:true}).out.content,/等待/);
 const {storage}=run();const r=run({panel:true,storage});assert.equal(r.out.style,'good');assert.match(r.out.content,/替换 3/);
});
test('不同数据层级按 ID 复用且支持模板地址',()=>{
 const x=item(),z=item('zh');x.images.poster={urlTemplate:image('flat')};z.images.poster=image('zht');
 const r=run({input:{data:{content:x}},alternate:{data:{shelf:{items:[z]}}},address:base+'shows/'+id});
 assert.equal(JSON.parse(r.out.body).data.content.images.poster.urlTemplate,image('zht'));
});
const args='mode=auto&token=XXXX.YYYY.ZZZZ&debug=1';
const row={id:97546,original_name:'Ted Lasso',first_air_date:'2020-08-14'};
function tm(rows=[row]) {return o=>o.url.includes('itunes.apple.com')?[503,{}]:o.url.includes('/search/')?[200,{results:rows}]:[200,{
 id:97546,posters:[{file_path:'/foo.jpg',iso_639_1:'zh',width:600,height:900},{file_path:'/english.jpg',iso_639_1:'en',width:600,height:900,vote_count:99}],
 logos:[{file_path:'/logo.svg',iso_639_1:'zh',width:800,height:200}],backdrops:[]}];}
test('可选 TMDB 同名同年，中文图与 SVG 转 PNG，无令牌泄露',()=>{
 const r=run({args,reply:tm()});const a=get(r.out);
 assert.match(a.images.poster.url,/w780\/foo\.jpg$/);assert.match(a.images.titleTreatment.url,/w500\/logo\.png$/);
 assert.equal(a.images.coverArt16X9.url,image('en'));
 assert.equal(r.requests.length,3);
 for(const q of r.requests) assert.equal(!!q.headers.Authorization,q.url.startsWith('https://api.themoviedb.org/'));
 assert.ok(!JSON.stringify([r.storage,r.logs,r.out]).includes('XXXX'));
});
test('TMDB 不猜测同名、多结果、年份不匹配',()=>{
 unchanged(run({args,reply:tm([row,row])}));unchanged(run({args,reply:tm([{...row,first_air_date:'2022'}])}));
 unchanged(run({args,reply:tm([{...row,original_name:'Not this'}])}));
});
test('未填写令牌不请求第三方，未知页面直通',()=>{
 const r=run({args:'token=off'});assert.equal(r.requests.length,1);assert.match(r.requests[0].url,/itunes\.apple\.com/);
 const q=run({address:base+'user/settings'});unchanged(q);assert.equal(q.requests.length,0);
});
test('内容节点与父级卡片分离、重复引用去重',()=>{
 const x=item(),z=item('zh');
 const input={data:{items:[{content:{id,title:x.title},images:x.images},{id,content:x}]}};
 const r=run({input,alternate:{data:{items:[{content:{id,title:z.title},images:z.images}]}}});
 const d=JSON.parse(r.out.body);
 assert.equal(d.data.items[0].images.poster.url,image('zhp'));assert.equal(d.data.items[1].content.images.poster.url,image('zhp'));
 assert.match(r.logs.join(),/替换 6/);
});
test('小型压力测试 · 240 张卡片',()=>{
 const pack=s=>doc(...Array.from({length:240},(_,i)=>({...item(s),id:id+i,notes:'a'.repeat(4600)})));
 const r=run({input:pack('en'),alternate:pack('zh')});
 assert.equal(JSON.parse(r.out.body).data.canvas.shelves[0].items[239].images.poster.url,image('zhp'));
 assert.match(r.logs.join(),/替换 720/);
});
test('手动收录不会被后续自动请求覆盖',()=>{
 const {storage}=run({input:doc(item('learned')),args:'mode=learn'});
 const r=run({input:doc(item(),{...item(),id:id+'b'}),storage});assert.equal(get(r.out).images.poster.url,image('learnedp'));
});
