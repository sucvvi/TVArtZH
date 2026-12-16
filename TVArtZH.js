// Apple TV 中文封面 0.1.2-beta | Surge iOS / Mac | independent experiment
// Optional TMDB: This product uses the TMDB API but is not endorsed or certified by TMDB.
(function () {
  'use strict';
  const prefix = 'TVArtZH01', ver = '0.1.2 β', started = Date.now();
  const day = 86400000;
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
  // Require the public page, the explicitly title-art UI slot, and visually verified asset identity.
  // A Chinese page title, alt text, or locale does not prove that an image contains Chinese text.
  const verified = {
    'umc.cmc.62l8x0ixrhyq3yaqa5y8yo7ew': {
      kind:'show', slug:'%E5%90%9B%E4%B8%BB%E8%A8%88%E7%95%AB%E7%A5%9E%E7%A5%95%E7%B5%84%E7%B9%94%E8%88%87%E6%80%AA%E7%8D%B8%E4%B9%8B%E8%AC%8E',
      asset:'SASblfltdW4oq8d8w2Rp4w', english:'2Pvq9Q1gy7cxOpfXK1_8Ew', englishRatio:432/104, width:432, height:162, ratio:390/162
    }
  };
  const detail=/^(shows|movies)\/(umc\.cmc\.[A-Za-z0-9_-]+)$/.exec(path);
  const webKind=detail && (detail[1]==='shows' ? 'show':'movie');
  const knownPage=detail && verified[detail[2]]?.kind===webKind;
  const deadline=knownPage ? 4200 : 2600;
  const titleSlot=f=>f.kind==='logos' && /^(?:(?:show|movie|series|content|product))?(?:title(?:treatment|logo|art)|keyartlogo)$/i.test(f.k);
  const titleCacheKey='@verifiedOfficialTitle';
  const safeArtKeys=['titleTreatment','titleLogo','titleArt','contentLogo','keyArtLogo','logo','coverArt','coverArt16X9','keyArt','poster','hero','background','shelfImage','artwork','tileArt'];
  const urlProps=['url','urlTemplate','templateUrl','template','src'];
  const blockedArtKey=/background|backdrop|poster|cover|banner|hero|landscape|portrait|motion|avatar|badge|still|cast|video|brand|channel|provider|related|recommend|episode|textless|playable|trailer|assets|rights/i;
  const pictureObj=o=>!!(o && typeof o==='object' && !Array.isArray(o));
  function exactEnglish(it,value) {
    const pin=verified[it.id];
    const asset=typeof value==='string' && value.match(/^https:\/\/is[0-9]{1,2}-ssl\.mzstatic\.com\/image\/thumb\/([A-Za-z0-9_-]+)\/(?:\{w\}x\{h\}|\d{2,4}x\d{2,4})(?:\{c\}|bb|bf)?\.(?:\{f\}|png|webp)$/);
    return !!(pin && asset && asset[1]===pin.english);
  }
  function exactChinese(it,value) {
    const pin=verified[it.id];
    const asset=typeof value==='string' && value.match(/^https:\/\/is[0-9]{1,2}-ssl\.mzstatic\.com\/image\/thumb\/([A-Za-z0-9_-]+)\/(\d{2,4})x(\d{2,4})\.png$/);
    return !!(pin && asset && asset[1]===pin.asset && +asset[2]===pin.width && +asset[3]===pin.height);
  }
  function publicSlot(it,f) {
    return knownPage && detail[2]===it.id && !!f.webOwned &&
      (f.webExact || titleSlot(f) && !isZH(f.lang));
  }
  function webArt(rec,f) {
    return rec && rec.until>now && rec.art && ((f.webExact && rec.art[titleCacheKey]) || rec.art[f.k]);
  }
  // Never search arbitrary parts of the reply for the logo. Only top-level primary detail objects,
  // explicit same-title hero lockups and their image-valued fields carry ownership here.
  function bindDetailArt(doc,index) {
    if (!knownPage || mode==='learn' || !pictureObj(doc)) return '';
    const id=detail[2], pin=verified[id], owned=new Map(), detected=new Set();
    let unknown=0, blocks=0, exact=0;
    const rows=[doc,doc.data,doc.content,doc.detail,doc.show];
    if (pictureObj(doc.data)) rows.push(doc.data.content,doc.data.show,doc.data.detail,doc.data.hero,doc.data.item,doc.data.canvas,doc.data[id],doc.data.content?.[id],doc.data.contents?.[id]);
    for (const group of [doc.data?.shelves,doc.data?.canvas?.shelves]) {
      if (!Array.isArray(group)) continue;
      for (const shelf of group.slice(0,12)) {
        if (!pictureObj(shelf) || !/^(?:SuperheroLockup|SuperheroShelf|HeroLockup|HeroShelf)$/i.test(String(shelf.itemKind || shelf.$type || '')) ||
          !Array.isArray(shelf.items) || shelf.items.length!==1) continue;
        const hero=shelf.items[0];
        if (hero && /^(?:SuperheroLockup|HeroLockup)$/i.test(String(hero.$kind||hero.kind||''))) rows.push(hero);
      }
    }
    const seen=new Set();
    const scanOwner=(node)=>{
      if (!pictureObj(node) || seen.has(node)) return;
      seen.add(node);
      const ids=[node.id,node.contentId,node.canonicalId,node.umcId,node.appleTVId,node.showId,node.movieId,node.content?.id,node.content?.contentId].filter(isID);
      if (ids.some(x=>x!==id) || /episode|person|channel|sport|brand|trailer|related|recommend/i.test(String(node.type || node.contentType || ''))) return;
      if (node.images || node.artwork || node.contentLogo) blocks++;
      function add(obj,prop,k,category,media) {
        const value=obj[prop];
        const art=exactEnglish({id},value);
        if (!art && (!ids.includes(id) || !titleSlot({k,kind:'logos'}))) return;
        if (!appleURL(value)) return;
        // New unknown slot names and the explicit sibling only participate with the verified English asset.
        if (!art && (category==='contentLogo' || category==='artwork:direct')) return;
        const width=Number(media?.width),height=Number(media?.height),r=width/height;
        let entries=owned.get(obj);
        if (!entries) { entries=new Map(); owned.set(obj,entries); }
        if (entries.has(prop)) return;
        entries.set(prop,{obj,prop,k,kind:'logos',lang:String(media?.locale || media?.language || media?.languageCode || '').toLowerCase(),
          ratio:Number.isFinite(r) && r>0 ? r : (art ? pin.englishRatio : 0),webOwned:true,webExact:art});
        if (art) exact++;
        if (art || titleSlot({k,kind:'logos'})) {
          const label=category==='contentLogo' ? 'contentLogo' : category==='artwork:direct' ? 'artwork' : category+'.'+(safeArtKeys.includes(k)?k:'其他图键');
          detected.add(label+'.'+(urlProps.includes(prop)?prop:'直接图片值'));
        }
      }
      function take(container,key,category) {
        const image=container[key];
        if (typeof image==='string') add(container,key,key,category,null);
        else if (pictureObj(image)) {
          const mediaID=[image.id,image.contentId,image.canonicalId].filter(isID);
          if (mediaID.some(x=>x!==id)) return;
          const prop=urlProps.find(p=>exactEnglish({id},image[p])) || urlProps.find(p=>appleURL(image[p]));
          if (prop) add(image,prop,key,category,image);
        }
      }
      if(Object.prototype.hasOwnProperty.call(node,'contentLogo')) take(node,'contentLogo','contentLogo');
      for (const name of ['images','artwork']) {
        const map=node[name];
        if (!pictureObj(map)) continue;
        if (name==='artwork' && urlProps.some(p=>exactEnglish({id},map[p]))) take(node,'artwork','artwork:direct');
        for (const key of Object.keys(map).slice(0,80)) {
          if (!/^[A-Za-z][A-Za-z0-9_-]{0,55}$/.test(key) || blockedArtKey.test(key)) continue;
          if (!safeArtKeys.includes(key)) unknown++;
          take(map,key,name);
        }
      }
    };
    rows.forEach(scanOwner);
    const fields=Array.from(owned.values()).flatMap(group=>Array.from(group.values()));
    if (fields.length) {
      const item=index.get(id) || {id,type:'',title:'',y:'',cn:false,fields:[]};
      for (const f of fields) {
        const prior=item.fields.find(x=>x.obj===f.obj && x.prop===f.prop);
        if (prior) Object.assign(prior,f);
        else item.fields.push(f);
      }
      index.set(id,item);
    }
    const fieldNames=Array.from(detected).slice(0,5);
    return fieldNames.length ? '片名图来源 '+fieldNames.join('、')+'（已核验英文素材 '+exact+'）'
      : '片名图诊断：主体图块 '+blocks+'，其他图键 '+unknown+'，未匹配已核验英文素材';
  }
  function publicURL(value, kind, id, needsSlug) {
    if (typeof value!=='string' || value.length>700) return false;
    const head='https://tv.apple.com/tw/'+kind+'/';
    if (!value.startsWith(head)) return false;
    const tail=value.slice(head.length).replace(/\/$/,'').split('/');
    const slug=tail.length===2 && /^(?:[A-Za-z0-9_-]|%[A-Fa-f0-9]{2}){1,220}$/.test(tail[0]) && !/%(?:2e|2f|5c|23|3f|25)/i.test(tail[0]);
    return tail[tail.length-1]===id && (slug || !needsSlug && tail.length===1);
  }
  function htmlAttr(tag, key) {
    const match=tag.match(new RegExp('\\s'+key+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')','i'));
    return match ? (match[1] ?? match[2]) : '';
  }
  function titleMarkup(html) {
    const marker=/<div\b[^>]*\sdata-testid=(?:"content-title"|'content-title')[^>]*>/gi;
    const start=marker.exec(html);
    if (!start || marker.exec(html)) return '';
    const tail=html.slice(start.index+start[0].length,start.index+12000);
    const divs=/<\/?div\b[^>]*>/gi;
    let m, depth=1;
    while((m=divs.exec(tail))) {
      if (m[0][1]==='/') { if (--depth===0) return tail.slice(0,m.index); }
      else depth++;
    }
    return '';
  }
  function publicArt(html, kind, item) {
    const head=html.slice(0,Math.min(html.length,130000));
    const canonical=(head.match(/<link\b[^>]*>/gi)||[]).filter(tag=>htmlAttr(tag,'rel')==='canonical');
    if (canonical.length!==1 || !publicURL(htmlAttr(canonical[0],'href'),kind,item.id,true)) return {reason:'苹果官网详情身份不匹配，保留原图'};
    const block=titleMarkup(html);
    if (!block || !han((block.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)||[])[1])) return {reason:'苹果官网无可核验的中文片名图，保留原图'};
    const pin=verified[item.id];
    if (!pin) return {reason:'苹果官网有中文片名，图片语种未核验，保留原图'};
    const pictures=block.match(/<picture\b[^>]*>[\s\S]*?<\/picture>/gi)||[];
    if (pictures.length!==1) return {reason:'苹果官网有中文片名，图位不明确，保留原图'};
    const candidates=new Set();
    for (const source of pictures[0].match(/<source\b[^>]*>/gi)||[]) {
      if (htmlAttr(source,'type')!=='image/png') continue;
      for (const src of htmlAttr(source,'srcset').split(',')) {
        const value=src.trim().split(/\s+/)[0];
        if (exactChinese(item,value)) candidates.add(value);
      }
    }
    if (candidates.size!==1) return {reason:'苹果官网片名图已变更或缺失，保留原图'};
    const art={}, u=candidates.values().next().value;
    for (const f of item.fields) {
      if (publicSlot(item,f) && (!f.ratio || Math.abs(pin.ratio/f.ratio-1)<0.45)) art[f.webExact ? titleCacheKey : f.k]={u,r:pin.ratio,p:true};
    }
    return Object.keys(art).length ? {art,reason:'苹果官网：已核验同片中文片名图'}
      : {reason:'苹果官网有中文片名图，但当前图位或比例不符，保留原图'};
  }
  function publicDetail(kind,item,cb) {
    const pin=verified[item.id];
    const target='https://tv.apple.com/tw/'+kind+'/' +(pin ? pin.slug+'/' : '')+item.id;
    function visit(url, redirected) {
      if (finished) return;
      if (Date.now()-started>deadline-180) return cb({reason:'苹果官网查询时间不足，保留原图'});
      let called=false;
      const once=(err,r,body)=>{
        if (called || finished) return; called=true;
        const status=r&&Number(r.status);
        if (!err && [301,302,307,308].includes(status) && !redirected) {
          const headers=r.headers||{};
          const location=headers[Object.keys(headers).find(k=>k.toLowerCase()==='location')];
          if (publicURL(location,kind,item.id,true) && location!==url) return visit(location,true);
          return cb({reason:'苹果官网跳转不符合当前影片，保留原图'});
        }
        if (err || status!==200 || typeof body!=='string' || body.length>1500000)
          return cb({reason:'苹果官网暂不可用，保留原图'});
        let result;
        try { result=publicArt(body,kind,item); }
        catch (_) { result={reason:'苹果官网图位无法验证，保留原图'}; }
        cb(result);
      };
      try {
        $httpClient.get({url,headers:{Accept:'text/html','Accept-Language':'zh-TW,zh;q=0.9'},timeout:2,
          'auto-redirect':false,'auto-cookie':false},once);
      } catch(_) { once(true); }
    }
    visit(target,false);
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
        const a=webArt(rec,f);
        if ((isZH(f.lang) && !(a && a.p && publicSlot(it,f))) || (edits.has(f.obj) && edits.get(f.obj).has(f.prop))) continue;
        const orig = f.obj[f.prop];
        const b=token && rec.tmUntil>now && rec.tm && rec.tm[f.kind];
        const ok=(x,tol)=>x && (!x.r || !f.ratio || Math.abs(x.r/f.ratio-1)<tol);
        const tol = f.kind==='logos' ? 0.55 : 0.17;
        const isTM = !f.webExact && !isZH(f.lang) && ok(b,tol) && tmURL(b.u);
        const appleOK=ok(a,tol) && appleURL(a.u) && (!a.p || publicSlot(it,f) && exactChinese(it,a.u));
        const u=isTM?b.u : appleOK && (!f.webExact || a.p) ? a.u : '';
        if (!u || u===orig) continue;
        if (!edits.has(f.obj)) edits.set(f.obj,new Map());
        edits.get(f.obj).set(f.prop,{orig,u}); n++; if (isTM) tn++;
      }
    }
    return {n, tn, edits};
  }
  function run() {
    if (mode==='clear') {
      save(key,{}); save('Status',{}); save('Throttle',{}); save('WebThrottle',{}); report('已清理，请切回 auto'); return done();
    }
    let doc;
    try { doc=JSON.parse($response.body); } catch (_) { report('未识别 JSON，已保留原内容'); return done(); }
    const result=scan(doc), index=result.index;
    const diag=bindDetailArt(doc,index);
    if (opt.debug==='1' && !diag) {
      const names=Array.from(result.keys).filter(k=>safeArtKeys.includes(k));
      console.log('[TVArtZH] 图位字段 '+names.join(',')+'；其他字段 '+(result.keys.size-names.length));
    }
    if (!index.size) { report(diag || (opt.debug==='1'?'未识别图位 · 字段 '+result.keys.size:'未识别图位 · 可开 debug')); return done(); }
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
        const note='识别 '+index.size+' 部 · 替换 '+n+' 图位'+(tn?'（TMDB '+tn+'）':'')+'\n'+reason+tmState+(diag?'\n'+diag:'');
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
    const owner=detail && index.get(detail[2]);
    const siteEnabled=knownPage && owner;
    function lookupWeb(next) {
      if (!owner || !owner.fields.some(f=>publicSlot(owner,f))) {
        reason+=' · 当前详情无明确的待替换片名图'; return next();
      }
      const times=read('WebThrottle',{});
      if (times[owner.id]>Date.now()) { reason+=' · 官网短时缓存，保留现有结果'; return next(); }
      const valid=Object.keys(times).filter(x=>isID(x) && times[x]>Date.now()).sort((a,b)=>times[b]-times[a]).slice(0,60);
      const seen=Object.fromEntries(valid.map(x=>[x,times[x]]));
      seen[owner.id]=Date.now()+90000; save('WebThrottle',seen);
      reason+=' · 正在核验苹果官网';
      publicDetail(webKind,owner,result=>{
        if (result.art) put(owner.id,result.art,false);
        reason=reason.replace(' · 正在核验苹果官网','')+' · '+result.reason;
        next();
      });
    }
    if (siteEnabled) {
      const rec=db[owner.id];
      const cached=rec && rec.until>now && rec.art && owner.fields.some(f=>publicSlot(owner,f) && webArt(rec,f)?.p);
      if (!cached) pending.push(lookupWeb);
    }
    if (!knownPage && needed && !recent && !(param('sf',/^\d{6}$/,'')==='143470' && /^zh-Hant/.test(param('locale',/^[a-zA-Z_-]+$/,'')))) {
      reason='苹果目录等待中';
      pending.push(next=>fetchJSON(catalog,{'Accept':'application/json','Accept-Language':'zh-TW,zh;q=0.9'},(data,state)=>{
        try {
          if (group) { const times=read('Throttle',{}); times[group]=Date.now()+(data?180000:45000); save('Throttle',times); }
          const art = data ? collect(scan(data).index):{};
          for (const id of Object.keys(art)) put(id,art[id],false);
          reason=data?'台区候选 '+Object.keys(art).length+' 部':'苹果目录 '+state;
        } catch (_) { reason='苹果目录格式不匹配'; }
        if(state==='400' && owner) reason='苹果目录 HTTP 400 · 尚无该片的官网中文图位验证，保留未匹配原图';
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
    setTimeout(()=>{if(!finished){reason+=' · 到时使用已有结果';complete();}},Math.max(1,deadline-(Date.now()-started)));
    pending.forEach(job=>job(()=>{if (--left===0) complete();}));
  }
  try { run(); } catch (_) { done(); }
})();
