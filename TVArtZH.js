// Apple TV 中文封面 0.1.0-beta | Surge iOS / Mac | independent experiment
// Optional TMDB: This product uses the TMDB API but is not endorsed or certified by TMDB.
(function () {
  'use strict';
  const prefix = 'TVArtZH01', ver = '0.1.0 β', started = Date.now();
  const deadline = 2600, day = 86400000;
  let finished = false;
  function done(x) { if (!finished) { finished = true; $done(x || {}); } }
  function read(k, d) {
    try { return JSON.parse($persistentStore.read(prefix + k)) || d; } catch (_) { return d; }
  }
  function save(k, x) {
    try { return $persistentStore.write(JSON.stringify(x), prefix + k); } catch (_) { return false; }
  }
  if (typeof $request === 'undefined' || !$request || typeof $response === 'undefined' || !$response) {
    const last = read('Status', null);
    return done({title:'中文封面 ' + ver, style:last && last.n ? 'good':'info',
      content:last ? last.time + ' · ' + last.page + '\n' + last.note + (last.hit ? '\n上次替换 ' + last.hit : '') :
      '等待 Apple TV 内容页\n若一直未命中，请检查响应脚本顺序'});
  }
  const opt = {};
  String(typeof $argument === 'string' ? $argument : '').replace(/(?:^|&)(mode|token|debug)=([^&]*)/g,
    (_,k,v) => { opt[k] = v; return _; });
  const mode = /^(learn|cache|clear)$/.test(opt.mode) ? opt.mode : 'auto';
  const token = (mode === 'auto' || mode === 'cache') && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(opt.token || '') ? opt.token : '';
  const req = String($request.url || '').match(/^https:\/\/uts-api\.itunes\.apple\.com\/uts\/v3\/(canvases\/(?:[Rr]oots\/(?:watchNow|tahoma_watchnow)|[Cc]hannels\/tvs\.sbd\.4000)|shelves\/[A-Za-z0-9._-]+|(?:shows|movies)\/umc\.cmc\.[A-Za-z0-9_-]+)\/?(?:\?([^#]*))?$/);
  if (!req || ($request.method && $request.method !== 'GET') || !$response.body ||
    ($response.status && Number($response.status) !== 200)) return done();
  const path = req[1], query = req[2] || '';
  const page = path.includes('Channels/') ? 'Apple TV' : path.startsWith('canvases/') ? '主页' :
    path.startsWith('shelves/') ? '栏目' : '详情';
  function report(note, n) {
    const time = new Date().toTimeString().slice(0,8);
    const hit = n ? time + ' ' + page + ' ' + n + ' 个图位' : read('Status',{}).hit;
    save('Status',{time,page,n:n||0,note,hit});
    console.log('[TVArtZH ' + ver + '] ' + page + ' ' + note);
  }
  const isID = x => typeof x === 'string' && /^umc\.cmc\.[a-z0-9_-]{3,96}$/i.test(x);
  const han = x => typeof x === 'string' && /[\u3400-\u9fff]/.test(x);
  const appleURL = x => typeof x === 'string' && x.length < 1100 &&
    /^https:\/\/(?:[a-z0-9-]+\.)+mzstatic\.com\/[a-z0-9_./%{}:+!@~=-]+$/i.test(x);
  const tmURL = x => /^https:\/\/image\.tmdb\.org\/t\/p\/(?:w500|w780|w1280)\/[a-z0-9_-]+\.(?:jpg|png)$/i.test(x);
  const excluded = /^(?:playable|playables|videos?|backgroundVideo|assets?|offers?|metrics|tracking|actions?|person|persons|cast|credits|providers?|trailers?|links?|inAppPurchase|userInfo|badges?|playback|audio|subtitles?|episodes?)$/i;
  function year(x) {
    if (typeof x === 'number' && x > 100000000) x = new Date(x < 1e11 ? x*1000 : x).getUTCFullYear();
    const m = String(x || '').match(/^((?:19|20)\d\d)(?:$|[-T])/);
    return m ? m[1] : '';
  }
  function typeOf(o) {
    const t = String(o.type || o.contentType || o.kind || '').toLowerCase();
    return /^(show|tvshow|series|tvseries|tv)$/.test(t) ? 'tv' :
      /^(movie|film|featurefilm)$/.test(t) ? 'movie' : '';
  }
  function slot(k,v) {
    if (!/^[a-z][a-z0-9_-]{0,79}$/i.test(k) || /brand|network|channel|studio|provider|badge|icon|person|avatar|rating|episode|sports|background|still|team|league|cast|unbranded|textless/i.test(k)) return '';
    if (/^(?:show|movie|series|content|product)?(?:title(?:treatment|art|logo)|logo|keyartlogo)/i.test(k)) return 'logos';
    if (!/coverart|poster|keyart|shelfimage|boxart|portrait|landscape|billboard|banner|hero|artwork|packshot/i.test(k)) return '';
    const ratio = Number(v.width)/Number(v.height);
    if (ratio>0 && Number.isFinite(ratio)) return ratio<0.9 ? 'posters' : ratio>1.28 ? 'backdrops' : 'other';
    return /portrait|poster|2x3|3x4/i.test(k) ? 'posters' : /16x9|landscape|banner|wide/i.test(k) ? 'backdrops':'other';
  }
  // Each binding refers to an existing artwork field. Never replace the containing item.
  function scan(root) {
    const index = new Map(), keys = new Set();
    let count = 0;
    const stack = [[root,0,'']];
    while (stack.length && ++count <= 45000) {
      const [o,d,implied] = stack.pop();
      if (!o || typeof o !== 'object' || d > 22) continue;
      if (Array.isArray(o)) { for(let j=Math.min(o.length,1500)-1;j>=0;j--) stack.push([o[j],d+1,'']); continue; }
      const content = o.content && typeof o.content==='object' ? o.content : {};
      const id = [o.id,o.contentId,o.canonicalId,o.umcId,o.appleTVId,o.showId,o.movieId,
        content.id,content.canonicalId,content.contentId,implied].find(isID);
      const imgs = o.images || o.artwork || (id && content.images);
      if (imgs && typeof imgs === 'object' && opt.debug==='1') {
        for (const k of Object.keys(imgs)) if (keys.size < 16 && /^[A-Za-z][A-Za-z0-9_-]{0,48}$/.test(k)) keys.add(k);
      }
      if (id && imgs && typeof imgs==='object' && !/episode|person|channel|sport|brand|trailer/i.test(String(o.type || o.contentType || '') + ' ' + String(content.type || content.contentType || ''))) {
        const item = index.get(id) || {id, type:'', title:'', y:'', cn:false, fields:[]};
        item.type = item.type || typeOf(o) || typeOf(content);
        const title = [o.title,o.name,o.originalTitle,content.title,content.name].find(v=>typeof v==='string' && v.length<=120);
        item.title = item.title || title || '';
        item.cn = item.cn || han(title);
        item.y = item.y || year(o.releaseYear || o.year || o.firstReleaseDate || o.releaseDate || content.releaseYear || content.releaseDate);
        for(const k of Object.keys(imgs)) {
          const img=imgs[k];
          if (!img) continue;
          const kind = slot(k,img);
          if (!kind) continue;
          const prop = typeof img === 'string' ? k : ['url','urlTemplate','templateUrl','src'].find(p=>appleURL(img[p]));
          const obj = typeof img === 'string' ? imgs : img;
          if (!prop || !appleURL(obj[prop])) continue;
          const lang=String(img.locale || img.language || img.languageCode || '').toLowerCase();
          const ratio=Number(img.width)/Number(img.height);
          item.fields.push({obj,prop,k,kind,lang,ratio:ratio>0 && Number.isFinite(ratio) ? ratio : 0});
        }
        if (item.fields.length && index.size<700) index.set(id,item);
      }
      for(const k of Object.keys(o)) {
        if (excluded.test(k) || /^(images|artwork)$/.test(k) || !o[k] || typeof o[k]!=='object') continue;
        stack.push([o[k],d+1,isID(k)?k:'']);
      }
    }
    return {index,keys};
  }
  const isZH = l=>/^(?:zh|yue|cmn)(?:$|[-_])/.test(l);
  function collect(src) {
    const result = {};
    for(const item of src.values()) {
      const art = {};
      for(const f of item.fields) {
        if (f.lang && !isZH(f.lang)) continue;
        if (!f.lang && !item.cn && mode!=='learn') continue;
        art[f.k]={u:f.obj[f.prop],r:f.ratio};
      }
      if (Object.keys(art).length) result[item.id]=art;
    }
    return result;
  }
  function fetchJSON(url, headers, cb) {
    let closed=false;
    function once(value,state) { if (closed || finished) return; closed=true; cb(value,state); }
    try {
      $httpClient.get({url, headers, timeout:2, 'auto-redirect':false,'auto-cookie':false},
        (err,r,body)=>{
          if (err || !r || +r.status!==200) return once(null, r && Number(r.status) ? String(Number(r.status)) : '网络异常');
          let val;
          try { if (typeof body==='string' && body.length<8500000) val=JSON.parse(body); } catch (_) {}
          once(val || null,val ? '正常':'无数据');
        });
    } catch (_) { once(null,'请求失败'); }
  }
  function param(k,pattern,fallback) {
    const m = query.match(new RegExp('(?:^|&)'+k+'=([^&]*)'));
    return m && pattern.test(m[1]) ? m[1] : fallback;
  }
  // Anonymous regional catalog only. Never replay a URL, headers, or individual watchlist.
  function alternate() {
    let target = path;
    if (path.startsWith('shelves/')) target = 'canvases/Channels/tvs.sbd.4000';
    const caller = param('caller',/^(wlk|js)$/,'wlk');
    const pfm = param('pfm',/^(iphone|ipad|appletv|desktop|web)$/,'iphone');
    const version = param('v',/^\d{1,4}$/,'96');
    return 'https://uts-api.itunes.apple.com/uts/v3/'+target+'?caller='+caller+
      '&pfm='+pfm+'&v='+version+'&sf=143470&locale=zh-Hant';
  }
  function norm(v) { return String(v||'').toLowerCase().replace(/[\s.:'’!?,·《》&-]/g,''); }
  function choose(rows, item) {
    if (!Array.isArray(rows)) return null;
    const valid=rows.filter(r=>r && Number.isSafeInteger(r.id) && r.id>0 &&
      year(item.type==='tv' ? r.first_air_date : r.release_date)===item.y &&
      [r.name,r.title,r.original_name,r.original_title].some(t=>t && norm(t)===norm(item.title)));
    return valid.length===1 ? valid[0].id:null;
  }
  function tmArt(data) {
    const out={};
    for (const kind of ['posters','backdrops','logos']) {
      const imgs=Array.isArray(data[kind]) ? data[kind] : [];
      const good=imgs.filter(a=>a && a.iso_639_1==='zh' && Number(a.width)>0 && Number(a.height)>0 &&
        /^\/[a-zA-Z0-9_-]+\.(?:png|jpg|svg)$/.test(a.file_path) && (kind==='logos' ? /\.(?:png|svg)$/.test(a.file_path) : !/\.svg$/.test(a.file_path)));
      good.sort((a,b)=>(b.vote_count||0)-(a.vote_count||0)||b.width-a.width);
      const a=good[0];
      if (a) out[kind]={u:'https://image.tmdb.org/t/p/'+({logos:'w500',posters:'w780',backdrops:'w1280'})[kind]+a.file_path.replace(/\.svg$/,'.png'),r:a.width/a.height};
    }
    return out;
  }
  const key='Cache', now=Date.now();
  let db=read(key,{}), dirty=false;
  function put(id,art,tm) {
    if (!isID(id)) return;
    const rec = db[id] || {};
    if (!tm && mode==='auto' && rec.learned>now) return;
    if (mode==='learn') rec.learned=now+3*day;
    if (tm) { rec.tm=art; rec.tmUntil=now+(Object.keys(art).length?7*day:6*3600000); }
    else { rec.art=Object.assign({},rec.until>now?rec.art:{},art); rec.until=now+3*day; }
    rec.at=now; db[id]=rec; dirty=true;
  }
  function store() {
    if (!dirty) return;
    const saved={}, merged=read(key,{});
    for (const id of Object.keys(db)) if (db[id].at===now) merged[id]=db[id];
    let budget=780000;
    for (const id of Object.keys(merged).filter(isID).sort((a,b)=>merged[b].at-merged[a].at).slice(0,350)) {
      const rec=merged[id];
      if (!(rec.until>now || rec.tmUntil>now)) continue;
      budget-=JSON.stringify(rec).length+id.length+5;
      if (budget<0) break;
      saved[id]=rec;
    }
    save(key,saved);
  }
  // Replace only targeted JSON string tokens. Re-serializing the document
  // would round 64-bit identifiers and rewrite unrelated playback metadata.
  function patch(raw, doc, edits, count) {
    const tokens=/"(?:[^"\\]|\\.)*"|[{}\[\],:]|[^\s{}\[\],:"]+/g;
    const stack=[], fragments=[];
    let m, start=0, changed=0;
    while ((m=tokens.exec(raw))) {
      const t=m[0], parent=stack[stack.length-1];
      if (t==='}' || t===']') { stack.pop(); continue; }
      if (t===',') { if (parent.array) parent.key++; else parent.expectKey=true; continue; }
      if (t===':') continue;
      if (parent && parent.expectKey) { parent.key=JSON.parse(t); parent.expectKey=false; continue; }
      if (t==='{' || t==='[') {
        const v=parent?parent.obj[parent.key]:doc;
        if (!v || typeof v!=='object') throw Error('invalid path');
        stack.push({obj:v,array:t==='[',key:0,expectKey:t==='{'});
      } else if (parent && t[0]==='"' && edits.has(parent.obj)) {
        const e=edits.get(parent.obj).get(parent.key);
        if (e && JSON.parse(t)===e.orig) {
          fragments.push(raw.slice(start,m.index),JSON.stringify(e.u));
          start=tokens.lastIndex; changed++;
        }
      }
    }
    if (changed!==count) throw Error('ambiguous image path');
    fragments.push(raw.slice(start));
    return fragments.join('');
  }
  function apply(index) {
    const edits=new WeakMap();
    let n=0, tn=0;
    for(const it of index.values()) {
      const rec=db[it.id];
      if (!rec) continue;
      for(const f of it.fields) {
        if (isZH(f.lang) || (edits.has(f.obj) && edits.get(f.obj).has(f.prop))) continue;
        const orig = f.obj[f.prop];
        const a=rec.until>now && rec.art && rec.art[f.k];
        const b=token && rec.tmUntil>now && rec.tm && rec.tm[f.kind];
        const ok=(x,tol)=>x && (!x.r || !f.ratio || Math.abs(x.r/f.ratio-1)<tol);
        const tol = f.kind==='logos' ? 0.55 : 0.17;
        const isTM = ok(b,tol) && tmURL(b.u);
        const u=isTM?b.u : ok(a,tol) && appleURL(a.u) ? a.u : '';
        if (!u || u===orig) continue;
        if (!edits.has(f.obj)) edits.set(f.obj,new Map());
        edits.get(f.obj).set(f.prop,{orig,u}); n++; if (isTM) tn++;
      }
    }
    return {n, tn, edits};
  }
  function run() {
    if (mode==='clear') {
      save(key,{}); save('Status',{}); save('Throttle',{}); report('已清理，请切回 auto'); return done();
    }
    let doc;
    try { doc=JSON.parse($response.body); } catch (_) { report('未识别 JSON，已保留原内容'); return done(); }
    const result=scan(doc), index=result.index;
    if (opt.debug==='1') console.log('[TVArtZH] images 字段 '+Array.from(result.keys).join(','));
    if (!index.size) { report(opt.debug==='1'?'未识别图位 · 字段 '+result.keys.size:'未识别图位 · 可开 debug'); return done(); }
    if (mode==='learn') {
      const arts=collect(index);
      for (const id of Object.keys(arts)) put(id,arts[id],false);
      store(); report('收录 '+Object.keys(arts).length+' 部候选 · 未改图'); return done();
    }
    let reason = mode==='cache' ? '本地' : '缓存', tmState='';
    function complete() {
      if (finished) return;
      try {
        store();
        const {n,tn,edits}=apply(index);
        const output=n ? {body:patch($response.body,doc,edits,n)} : {};
        const note='识别 '+index.size+' 部 · 替换 '+n+' 图位'+(tn?'（TMDB '+tn+'）':'')+'\n'+reason+tmState;
        report(note,n);
        done(output);
      } catch (_) { report("处理失败，保留原内容"); done(); }
    }
    if (mode==='cache') return complete();
    const pending=[];
    const needed=Array.from(index.values()).some(it=>!(db[it.id] && db[it.id].until>now));
    const catalog=alternate(), throttle=read('Throttle',{});
    const group=path.startsWith('canvases/') && /oots/.test(path) ? 'root' :
      /^(shows|movies)/.test(path) ? '' : 'channel';
    const recent=group && throttle[group]>now;
    if (recent) reason='目录短时缓存';
    if (needed && !recent && !(param('sf',/^\d{6}$/,'')==='143470' && /^zh-Hant/.test(param('locale',/^[a-zA-Z_-]+$/,'')))) {
      reason='苹果目录等待中';
      pending.push(next=>fetchJSON(catalog,{'Accept':'application/json','Accept-Language':'zh-TW,zh;q=0.9'},(data,state)=>{
        try {
          if (group) { const times=read('Throttle',{}); times[group]=Date.now()+(data?180000:45000); save('Throttle',times); }
          const art = data ? collect(scan(data).index):{};
          for (const id of Object.keys(art)) put(id,art[id],false);
          reason=data?'台区候选 '+Object.keys(art).length+' 部':'苹果目录 '+state;
        } catch (_) { reason='苹果目录格式不匹配'; }
        next();
      }));
    }
    if (token) {
      const jobs=Array.from(index.values()).filter(it=>it.type && it.title && norm(it.title) && it.y &&
        !(db[it.id] && db[it.id].tmUntil>now)).slice(0,2);
      const auth={Authorization:'Bearer '+token,Accept:'application/json'};
      for (const it of jobs) pending.push(next=>{
        const base='https://api.themoviedb.org/3/';
        const search=base+'search/'+it.type+'?language=zh-CN&query='+encodeURIComponent(it.title)+
          (it.type==='tv'?'&first_air_date_year=':'&primary_release_year=')+it.y;
        fetchJSON(search,auth,(r,s)=>{
          if (!r || !Array.isArray(r.results)) { tmState=' · TMDB '+s; return next(); }
          const id=choose(r.results,it);
          if (!id) { put(it.id,{},true); return next(); }
          if (Date.now()-started>deadline-250) return next();
          fetchJSON(base+it.type+'/'+id+'/images?include_image_language=zh',auth,(imgs,state)=>{
            if (imgs && +imgs.id===id) put(it.id,tmArt(imgs),true);
            else tmState=' · TMDB '+state;
            next();
          });
        });
      });
      if (!jobs.length) tmState=' · TMDB 无新匹配任务';
    } else if (opt.token && opt.token!=='off') tmState=' · 令牌格式有误';
    let left=pending.length;
    if (!left) return complete();
    setTimeout(()=>{if(!finished){reason='到时使用已有结果';complete();}},Math.max(1,deadline-(Date.now()-started)));
    pending.forEach(job=>job(()=>{if (--left===0) complete();}));
  }
  try { run(); } catch (_) { done(); }
})();
