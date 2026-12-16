#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const VERSION='0.1.4-auto-beta.1';
const MAX=300;
const ID=/^umc\.cmc\.[a-z0-9]{20,32}$/;
const ASSET=/^[A-Za-z0-9_-]{22}$/;
const TEXT=/^[\p{L}\p{N}][\p{L}\p{N}\p{M} ·・&：:／（）()-]{0,54}$/u;
const PAGE_SEGMENT=/^(?:[\w.-]|%[0-9A-Fa-f]{2}){1,1200}$/;
const ORIGIN='https://tv.apple.com';
const KEY={
  logo: String.raw`(?:contentLogo|(?:show|movie|series|content|product)?[Tt]itle(?:Treatment|Logo|Art)|[Kk]eyArtLogo)`,
  portrait: String.raw`(?:artwork|poster|portraitPoster|poster2x3|coverArt2x3|portraitArtwork)`,
};
const FORMAT={
  logo: String.raw`(?:\{w\}x\{h\}(?:\{c\}|bb)?\.\{f\}|[0-9]{2,4}x[0-9]{2,4}(?:bb)?\.(?:png|webp))`,
  portrait: String.raw`(?:\{w\}x\{h\}CA\.TVA23C01\.\{f\}|(?:200x300|300x450|400x600|600x900|800x1200)CA\.TVA23C01\.jpg)`,
};
const PROOF=new Set(['visible-pixels-reviewed','authorized-feed-artwork-language']);
const catalogPath=path.join(__dirname,'evidence.json');
const modulePath=path.join(__dirname,'TVArtZH.TVKit.AutoBeta.sgmodule');

function publicPage(value,market,id,slot,type) {
  if(typeof value!=='string'||value.length>1600) return false;
  let u;
  try { u=new URL(value); } catch { return false; }
  if(u.origin!==ORIGIN||u.hash||u.username||u.password||u.port) return false;
  if(u.search && (market!=='tw'||u.search!=='?l=zh')) return false;
  const [,where,kind,...parts]=u.pathname.split('/');
  if(where!==market || parts.length<1 || parts.length>2 || parts.some(p=>!PAGE_SEGMENT.test(p)||p==='.'||p==='..'||/%(?:2f|5c|23|3f|25)/i.test(p))) return false;
  if(kind===type && parts.at(-1)===id) return true;
  return slot==='portrait' && kind==='room' && /^edt\.item\.[0-9a-f-]{36}$/.test(parts.at(-1));
}

function normalize(row) {
  if(!row||Object.getPrototypeOf(row)!==Object.prototype) throw Error('invalid artwork record');
  const {title,type,id,slot,market,asset,artworkLanguage,proof,sourcePage,width,height}=row;
  if(!['show','movie'].includes(type)||typeof id!=='string'||!ID.test(id)||!Object.hasOwn(KEY,slot)||
    !['sg','tw'].includes(market)||typeof title!=='string'||!TEXT.test(title)||
    typeof asset!=='string'||!ASSET.test(asset)||!PROOF.has(proof)||
    typeof artworkLanguage!=='string'||!(market==='sg'?/^en(?:-[A-Z]{2})?$/.test(artworkLanguage):/^zh-Hant(?:-TW)?$/.test(artworkLanguage))||
    !publicPage(sourcePage,market,id,slot,type)||
    !Number.isInteger(width)||width<32||width>8192||!Number.isInteger(height)||height<24||height>8192||
    (slot==='portrait'?Math.abs(width/height-2/3)>0.035:width/height<1.05))
    throw Error('artwork slot, source or language evidence missing or incompatible');
  return {title,type,id,slot,market,asset,artworkLanguage,proof,sourcePage,width,height};
}

function pair(feed) {
  if(!feed||feed.schema!==1||!Array.isArray(feed.artwork)||feed.artwork.length>6000) throw Error('invalid authorized feed');
  const groups=new Map(), reject=Object.create(null), pairs=[];
  const skip=k=>{reject[k]=(reject[k]||0)+1};
  for(const r of feed.artwork){
    let row;
    try { row=normalize(r); } catch {skip('invalid-evidence');continue}
    const k=row.type+'|'+row.id+'|'+row.slot;
    if(!groups.has(k)) groups.set(k,{sg:new Map(),tw:new Map()});
    // Duplicate identical rows collapse; conflicting dimensions for one asset/market make this key untrustworthy.
    const bucket=groups.get(k)[row.market];
    const prior=bucket.get(row.asset);
    if(prior && (prior.width!==row.width||prior.height!==row.height)) bucket.set(['ambiguous'],null);
    else if(!prior) bucket.set(row.asset,row);
  }
  for(const g of groups.values()){
    if(!g.sg.size||!g.tw.size){skip('no-pair');continue}
    if(g.sg.size!==1||g.tw.size!==1){skip('ambiguous-slot');continue}
    const a=g.sg.values().next().value,b=g.tw.values().next().value;
    if(a.asset===b.asset){skip('same-artwork');continue}
    if(a.slot==='logo' && Math.abs((b.width/b.height)/(a.width/a.height)-1)>0.48){skip('layout-unverified');continue}
    pairs.push({...b,originalAsset:a.asset,localizedAsset:b.asset});
  }
  const locales=new Set(pairs.map(x=>x.localizedAsset));
  const owners=new Map();
  for (const p of pairs) {
    for(const a of [p.originalAsset,p.localizedAsset]){
      const owner=owners.get(a);
      if(owner) owner.add(p.id+'|'+p.slot); else owners.set(a,new Set([p.id+'|'+p.slot]));
    }
  }
  const verified=pairs.filter(x=>{
    if(locales.has(x.originalAsset)||owners.get(x.originalAsset).size>1||owners.get(x.localizedAsset).size>1){
      skip('asset-conflict');return false;
    }
    return true;
  });
  verified.sort((a,b)=>(a.id+'|'+a.slot).localeCompare(b.id+'|'+b.slot,'en'));
  return {pairs:verified,rejected:reject};
}

function rule(row) {
  const id=row.id.replaceAll('.','\\.');
  const route='^https://uts-api\\.itunes\\.apple\\.com/uts/v3/'+(row.type==='show'?'shows':'movies')+'/'+id+'/?(?:\\?[^#\\r\\n]*)?$';
  const head=String.raw`([{,]\s*\x22${KEY[row.slot]}\x22\s*:\s*(?:\{\s*(?:\x22[A-Za-z$][A-Za-z0-9_$-]{0,40}\x22\s*:\s*(?:\x22(?:[^\x22\\\x00-\x1F]|\\[^\r\n]){0,192}\x22|-?(?:0|[1-9][0-9]{0,18})(?:\.[0-9]{1,8})?(?:[eE][+-]?[0-9]{1,3})?|true|false|null)\s*,\s*){0,12}\x22(?:template|url|urlTemplate|templateUrl|src)\x22\s*:\s*)?\x22https:(?:\\?/){2}is[0-9]{1,2}-ssl\.mzstatic\.com\\?/image\\?/thumb\\?)/`;
  const tail=String.raw`(\\?/${FORMAT[row.slot]})(?=\x22\s*[,}])`;
  return 'http-response '+route+' '+head+row.originalAsset+tail+' $1/'+row.localizedAsset+'$2';
}

function generate(feed) {
  const {pairs,rejected}=pair(feed);
  if(!pairs.length||pairs.length>MAX) throw Error('need 1-'+MAX+' unambiguous rule pairs; split a larger authorized feed into batches');
  const nLogo=pairs.filter(x=>x.slot==='logo').length;
  const nPoster=pairs.length-nLogo;
  const panel=['已核验规则：片名图 '+nLogo+' 项 · 竖版封面 '+nPoster+' 项',
    '只测试已收录作品详情；首页/频道不在范围内',
    '不记录命中；以 Apple TV 实际展示为准'].join('\n');
  const config=[
    '#!name=Apple TV 官方中文图 · TVKit 离线配对测试',
    '#!desc=对离线核验的同片同图位应用官方繁中素材，不改地区与播放权限。',
    '#!version='+VERSION,
    '#!homepage=https://github.com/sucvvi/TVArtZH',
    '#!requirement=CORE_VERSION>=20',
    '','[Body Rewrite]',...pairs.map(rule),'','[Panel]',
    'TVArtZH.OfflineBeta = title='+JSON.stringify('中文图 · 共存实验 '+VERSION)+',content='+JSON.stringify(panel)+',style=info',''
  ].join('\n');
  return {config,pairs,rejected};
}

function main(){
  const args=process.argv.slice(2);
  if(args.length===0||args.length===1&&args[0]==='--check'){
    const {config}=generate(JSON.parse(fs.readFileSync(catalogPath,'utf8')));
    if(args[0]==='--check'){
      if(config!==fs.readFileSync(modulePath,'utf8')) throw Error('beta module out of sync');
    } else fs.writeFileSync(modulePath,config);
  } else if(args[0]==='--report'&&args.length===2){
    const {pairs,rejected}=pair(JSON.parse(fs.readFileSync(args[1],'utf8')));
    console.log(JSON.stringify({pairs:pairs.length,rejected},null,2));
  } else if(args[0]==='--import'&&args.length===3){
    const {config,pairs,rejected}=generate(JSON.parse(fs.readFileSync(args[1],'utf8')));
    if(!args[2].endsWith('.sgmodule')) throw Error('destination must use .sgmodule');
    fs.writeFileSync(args[2],config,{flag:'wx'});
    console.log(JSON.stringify({pairs:pairs.length,rejected},null,2));
  } else throw Error('run: node build.cjs [--check | --report feed.json | --import feed.json output.sgmodule]');
}
if(require.main===module){
  try{main()}catch(e){console.error(e.message);process.exitCode=1}
}
module.exports={generate,normalize,pair,publicPage};
