/* A passive local display of the Apple TV tab locator's allowlisted record. */
(function () {
  'use strict';
  const title='Apple TV 封面定位 · 0.1.0';
  const key='TVArtZH.Apple.CatalogLocator.v1';
  const idle={title,style:'info',content:'尚无 Apple TV 频道读取记录。\n打开 Apple TV 标签，再刷新卡片。'};
  const labels={
    response_skipped:'频道返回体不可检查',
    shape_limit:'频道层级或列表超过检查范围',
    row_missing:'未找到明确的 Must-See Hits 栏目',
    row_ambiguous:'发现多个相同栏目，未选择',
    card_missing:'栏目里未找到明确的《君主計畫》卡片',
    card_ambiguous:'发现多个对应卡片，未选择',
    portrait_missing:'未找到明确的 2:3 Apple 竖版海报图位',
    candidate:'找到一个同片 2:3 封面候选'
  };
  const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  let result=idle;
  try {
    const raw=$persistentStore.read(key);
    if(typeof raw==='string' && raw.length<=150){
      const x=JSON.parse(raw);
      if(x&&typeof x==='object'&&!Array.isArray(x)&&x.route==='apple_tv_tab'&&has(labels,x.code)&&
        Object.keys(x).every(k=>['route','code','at','asset'].includes(k))&&
        Number.isSafeInteger(x.at)&&x.at>=Date.UTC(2025,0,1)&&x.at<=Date.now()+60000){
        const found=x.code==='candidate'&&typeof x.asset==='string'&&/^[A-Za-z0-9_-]{22}$/.test(x.asset)&&x.asset.length===22;
        if((x.code==='candidate'&&found)||(x.code!=='candidate'&&!has(x,'asset'))){
          const d=new Date(x.at), pad=i=>String(i).padStart(2,'0');
          const clock=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds());
          result={title,style:'info',content:'Apple TV 频道 · '+labels[x.code]+(found?'\n公开素材 ID：'+x.asset:'')+
            '\n最近读取：'+clock+'（设备时间）'};
        }
      }
    }
  } catch (_) {}
  $done(result);
})();
