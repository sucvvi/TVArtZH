/* TVArtZH TMDB 诊断面板。仅从本地共享记录读取固定状态，无网络。 */
(function () {
  'use strict';
  const key = 'TVArtZH.TMDB.Diagnostic.v017';
  const title = 'TMDB 海报诊断 · 0.1.7';
  const idle = {title,content:'尚无新详情记录。\n打开《君主計畫》详情，再刷新本卡片。',style:'info'};
  const names = {
    off:['未启用 TMDB 查询','在模块参数设置个人读取令牌，或保持 off。','info'],
    token_invalid:['令牌格式无效','只填 Read Access Token 原值，不加 Bearer。','alert'],
    unsupported_runtime:['当前 Surge 不支持此查询','检查 Surge 版本后重新打开详情。','alert'],
    response_skipped:['详情响应不可处理','没有改图；可能为空、非成功响应或数据格式不同。','info'],
    portrait_missing:['本次详情未看到匹配的竖版图位','没有改图，也没有查询 TMDB。','info'],
    portrait_multiple:['出现多个同样的竖版图位','无法确认应替换哪一张，保留原图。','info'],
    lookup_unavailable:['TMDB 作品查询失败','没有改图；检查连接后重新打开详情。','alert'],
    lookup_http:['TMDB 作品查询失败','没有改图。','alert'],
    lookup_no_match:['TMDB 未找到唯一对应作品','没有改图。','info'],
    images_unavailable:['TMDB 海报查询失败','没有改图；检查连接后重新打开详情。','alert'],
    images_http:['TMDB 海报查询失败','没有改图。','alert'],
    images_no_zh:['没有可用的中文竖版海报','未选用英文或未知语言海报。','info'],
    candidate_written:['已将候选海报地址写入详情','只确认写入；App 是否显示以实际画面为准。','good'],
    lookup_timeout:['TMDB 作品查询超时','没有改图。','alert'],
    images_timeout:['TMDB 海报查询超时','没有改图。','alert']
  };
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  function render() {
    const raw = $persistentStore.read(key);
    if (typeof raw !== 'string' || raw.length>192) return idle;
    const row = JSON.parse(raw);
    if (!row || typeof row!=='object' || Array.isArray(row) ||
        !own(row,'status') || !own(row,'at') ||
        Object.keys(row).some(k => k!=='status' && k!=='at' && k!=='http') ||
        typeof row.status!=='string' || !own(names,row.status) ||
        !Number.isSafeInteger(row.at) || row.at<Date.UTC(2025,0,1) || row.at>Date.now()+60000) return idle;
    const [label,hint,style] = names[row.status];
    const d = new Date(row.at), pad = n => String(n).padStart(2,'0');
    const time = d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+
      ' '+pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds());
    const safeHTTP = (row.status==='lookup_http'||row.status==='images_http') &&
      Number.isSafeInteger(row.http) && row.http>=100 && row.http<=599;
    const http = safeHTTP ? '（HTTP '+row.http+'）' : '';
    const advice = !safeHTTP ? hint :
      row.http===401||row.http===403 ? '检查本地令牌与权限；不要发令牌。' :
      row.http===429 ? '请求频率受限，稍后再试。' : hint;
    return {title,content:label+http+'\n'+advice+'\n最近详情：'+time+'（设备时间）',style};
  }
  let result = idle;
  try { result = render(); } catch (_) {}
  $done(result);
})();
