/* Optional locator only: one natural homepage GET without cache validators; no replay or data capture. */
(function () {
  'use strict';
  const brandRoute = /^https:\/\/uts-api\.itunes\.apple\.com\/uts\/v3\/canvases\/Channels\/tvs\.sbd\.4000\/?(?:\?[^#\r\n]*)?$/;
  const key='TVArtZH.Apple.CatalogLocator.v3';
  function saw304(k) {
    try {
      const item=JSON.parse($persistentStore.read(k));
      return item&&item.route==='apple_tv_tab'&&item.code==='http_status'&&item.http===304 &&
        Number.isSafeInteger(item.at)&&Date.now()-item.at>=0&&Date.now()-item.at<86400000;
    } catch(_) { return false; }
  }
  let out={};
  try {
    if(typeof $request==='object' && $request && $request.method==='GET' &&
       typeof $request.url==='string' && !/[\r\n]/.test($request.url) && brandRoute.test($request.url)) {
      const i=$request.url.indexOf('?');
      const paged=i!==-1&&/(?:^|&)nextToken(?:=|&|$)/.test($request.url.slice(i+1));
      const h=$request.headers;
      if(!paged && Array.isArray(h) && h.every(x=>x&&typeof x.field==='string'&&typeof x.value==='string') &&
         $persistentStore.read(key+'.refreshed')!=='1' && !$persistentStore.read(key+'.evidence') &&
         (saw304(key+'.first')||saw304('TVArtZH.Apple.CatalogLocator.v2.first'))) {
        const keep=h.filter(x=>!/^(?:if-none-match|if-modified-since)$/i.test(x.field));
        if(keep.length!==h.length && $persistentStore.write('1',key+'.refreshed')===true) out={headers:keep};
      }
    }
  } catch(_) {}
  $done(out);
})();
