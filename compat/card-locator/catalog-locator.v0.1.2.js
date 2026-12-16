/* Read-only Apple TV tab artwork locator. No network, headers, logs, body modification or token. */
(function () {
  'use strict';
  const statusKey = 'TVArtZH.Apple.CatalogLocator.v3';
  const brandRoute = /^https:\/\/uts-api\.itunes\.apple\.com\/uts\/v3\/canvases\/Channels\/tvs\.sbd\.4000\/?(?:\?[^#\r\n]*)?$/;
  const show = 'umc.cmc.62l8x0ixrhyq3yaqa5y8yo7ew';
  const rows = new Set(['uts.shlf.gen.tv-plus-must-see-hits','uts.col.tv-plus-must-see-hits']);
  const walkKeys = ['data','canvas','shelves','sections','items','contents','rows','results'];
  const itemKeys = ['items','contents','cards','lockups','results'];
  const portrait = /^https:\/\/is[0-9]{1,2}-ssl\.mzstatic\.com\/image\/thumb\/([A-Za-z0-9_-]{22})\/(?:\{w\}x\{h\}CA\.TVA23C01\.\{f\}|([1-9][0-9]{1,3})x([1-9][0-9]{1,3})CA\.TVA23C01(?:-[0-9]{1,2})?\.(?:jpg|png|webp))$/;
  const object = o => !!o && typeof o==='object' && !Array.isArray(o);
  const allowed = (x,min,max) => Number.isSafeInteger(x) && x>=min && x<=max;
  function ratio(w,h) {
    return allowed(w,100,6000) && allowed(h,150,9000) && Math.abs(w/h - 2/3) <= 0.015;
  }
  // Walk only explicitly allowed collection containers, in deterministic input order.
  function search(root, keys, keep, bounds) {
    const stack = [[root,0]], hits = [];
    let nodes=0;
    while (stack.length) {
      const [item,depth] = stack.pop();
      if (++nodes>bounds.nodes || depth>bounds.depth) throw Error('limit');
      if (Array.isArray(item)) {
        if (item.length>bounds.width) throw Error('limit');
        for (let i=item.length-1;i>=0;--i) {
          if (item[i] && typeof item[i]==='object') stack.push([item[i],depth+1]);
        }
      } else if (object(item)) {
        if (keep(item)) {
          hits.push(item);
          if (hits.length>1) return hits;
          continue;
        }
        for (const key of keys) if (item[key] && typeof item[key]==='object') stack.push([item[key],depth+1]);
      }
    }
    return hits;
  }
  function locate(body) {
    if (typeof body!=='string'||!body.trim()) return {code:'body_missing'};
    if (body.length>1048576) return {code:'body_limit'};
    let doc;
    try { doc=JSON.parse(body) } catch (_) {return {code:'invalid_json'}}
    if (!object(doc)) return {code:'invalid_root'};
    const row=search(doc,walkKeys,o=>[o.id,o.shelfId,o.collectionId].some(x=>typeof x==='string'&&rows.has(x)),
      {nodes:5000,depth:12,width:350});
    if (!row.length) {
      // Exact known public IDs only; never report values or paths from the response.
      const knownRow=[...rows].some(id=>body.includes(JSON.stringify(id)));
      const knownShow=body.includes(JSON.stringify(show));
      return {code:knownRow?'row_elsewhere':knownShow?'show_elsewhere':'row_missing'};
    }
    if(row.length!==1) return {code:'row_ambiguous'};
    const cards=search(row[0],itemKeys,o=>o.id===show||o.contentId===show,{nodes:500,depth:8,width:180});
    if(!cards.length) return {code:'card_missing'};
    if(cards.length!==1) return {code:'card_ambiguous'};
    if(['id','contentId'].some(k => Object.prototype.hasOwnProperty.call(cards[0],k) && cards[0][k]!==show))
      return {code:'card_ambiguous'};
    const destination = cards[0].segue && cards[0].segue.destination && cards[0].segue.destination.id;
    if(typeof destination==='string' && /^umc\.cmc\.[a-z0-9]{20,32}$/.test(destination) && destination!==show)
      return {code:'card_ambiguous'};
    const art=cards[0].artwork;
    if(!object(art)||!ratio(art.width,art.height)||typeof art.template!=='string'||art.template.length>180||
      /[\r\n]/.test(art.template)) return {code:'portrait_missing'};
    const m=portrait.exec(art.template);
    if(!m || (m[2] && !ratio(Number(m[2]),Number(m[3])))) return {code:'portrait_missing'};
    return {code:'candidate',asset:m[1]};
  }
  try {
    if (typeof $request==='object' && $request && $request.method==='GET' &&
        typeof $request.url==='string' && !/[\r\n]/.test($request.url) && brandRoute.test($request.url)) {
      const queryOffset=$request.url.indexOf('?');
      const isPaged=queryOffset!==-1 && /(?:^|&)nextToken(?:=|&|$)/.test($request.url.slice(queryOffset+1));
      const status=typeof $response==='object' && $response ? $response.status : null;
      let safe={code:'response_missing'};
      if(status===200) {
        try { safe=locate($response.body); } catch(_) { safe={code:'shape_limit'}; }
      } else if(Number.isInteger(status) && status>=100 && status<=599) {
        safe={code:'http_status',http:status};
      }
      try {
        const record=JSON.stringify({route:'apple_tv_tab',at:Date.now(),...safe});
        $persistentStore.write(record,statusKey+(isPaged?'.paged':'.first'));
        if(!isPaged && status===200 && !['body_missing','body_limit','invalid_json','invalid_root'].includes(safe.code)) {
          let old;
          try { old=JSON.parse($persistentStore.read(statusKey+'.evidence')); } catch(_) {}
          if(!old||old.code!=='candidate'||safe.code==='candidate') $persistentStore.write(record,statusKey+'.evidence');
        }
      } catch(_) {}
    }
  } catch (_) {}
  $done({});
})();
