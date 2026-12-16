/* A passive local display of the Apple TV tab locator's allowlisted record. */
(function () {
  'use strict';
  const title='Apple TV 封面定位 · 0.1.2';
  const key='TVArtZH.Apple.CatalogLocator.v3';
  const idle={title,style:'info',content:'尚无 Apple TV 频道读取记录。\n打开 Apple TV 标签，再刷新卡片。'};
  const labels={
    response_missing:'没有可读的响应状态',
    http_status:'未返回 200',
    body_missing:'HTTP 200，脚本未读到正文',
    body_limit:'正文超过本脚本检查上限',
    invalid_json:'正文不是有效 JSON',
    invalid_root:'JSON 顶层不是对象',
    shape_limit:'频道层级或列表超过检查范围',
    row_missing:'未找到明确的 Must-See Hits 栏目',
    row_elsewhere:'有目标栏目标识，但结构未匹配',
    show_elsewhere:'有目标作品标识，但未匹配到目标栏目',
    row_ambiguous:'发现多个相同栏目，未选择',
    card_missing:'栏目里未找到明确的《君主計畫》卡片',
    card_ambiguous:'发现多个对应卡片，未选择',
    portrait_missing:'未找到明确的 2:3 Apple 竖版海报图位',
    candidate:'找到一个同片 2:3 封面候选'
  };
  const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  function line(kind,label) {
    const raw=$persistentStore.read(key+'.'+kind);
    if(typeof raw!=='string'||raw.length>150) return label+'：尚无读取记录';
    const x=JSON.parse(raw);
    if(!x||typeof x!=='object'||Array.isArray(x)||x.route!=='apple_tv_tab'||!has(labels,x.code)||
      !Object.keys(x).every(k=>['route','code','at','asset','http'].includes(k))||
      !Number.isSafeInteger(x.at)||x.at<Date.UTC(2025,0,1)||x.at>Date.now()+60000)
      return label+'：尚无有效记录';
    const asset=x.code==='candidate'&&typeof x.asset==='string'&&/^[A-Za-z0-9_-]{22}$/.test(x.asset);
    const http=x.code==='http_status'&&Number.isInteger(x.http)&&x.http>=100&&x.http<=599&&x.http!==200;
    if((x.code==='candidate'?!asset:has(x,'asset'))||(x.code==='http_status'?!http:has(x,'http')))
      return label+'：尚无有效记录';
    const d=new Date(x.at), pad=i=>String(i).padStart(2,'0');
    const clock=pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds());
    const day=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
    return label+' '+day+' '+clock+'：'+(http?'HTTP '+x.http:labels[x.code])+(asset?'\n公开素材 ID：'+x.asset:'');
  }
  const section=(key,label)=>{try{return line(key,label)}catch(_){return label+'：尚无有效记录'}};
  let refreshed=false;
  try { refreshed=$persistentStore.read(key+'.refreshed')==='1'; } catch(_) {}
  const main=section('first','最新首页');
  const evidence=section('evidence','可用首页');
  const page=section('paged','频道翻页');
  const selected=evidence.includes('尚无')?main:evidence;
  $done({...idle,content:selected+'\n'+page+'\n'+(refreshed?'已发出一次首页刷新':'未发出首页刷新')});
})();
