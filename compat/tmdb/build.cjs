#!/usr/bin/env node
'use strict';
// This tool is an offline compiler; no network, API credentials or Surge script required.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const VERSION = '0.1.5-tmdb-beta.1';
const BASE = path.join(__dirname, '..', 'TVArtZH.TVKit.sgmodule');
const BASE_HASH = 'b50a2fec9cc430f13a7fbc1d33a88a619239917fe3b598ef387bc789ef5f0a44';
const NOTICE = 'This product uses the TMDB API but is not endorsed or certified by TMDB.';
const MAX_ROWS = 300;
const fields = ['id','type','slot','asset','tmdbId','filePath','iso_639_1','width','height'];
function assert(ok, code) {
  if (!ok) throw new Error(code);
}
function plain(obj, keys) {
  return obj && Object.getPrototypeOf(obj) === Object.prototype &&
    Object.keys(obj).length === keys.length && keys.every(k => Object.hasOwn(obj,k));
}
function stable() {
  const bytes = fs.readFileSync(BASE);
  // Also support checkouts with Git's CRLF conversion, but never import unverified directives.
  const config = bytes.toString('utf8').replace(/\r\n/g,'\n');
  assert(createHash('sha256').update(config).digest('hex')===BASE_HASH,
    'Unexpected stable module. Use the matching repository revision.');
  const rules = config.split('\n').filter(x => x.startsWith('http-response '));
  assert(rules.length===5,'Unexpected stable rule count');
  return {rules,config};
}
function rowsFor(doc, base) {
  assert(plain(doc,['schema','mappings']) && doc.schema===1 && Array.isArray(doc.mappings) &&
    doc.mappings.length>=1 && doc.mappings.length<=MAX_ROWS, 'Expected 1–300 reviewed mappings (schema 1)');
  const works = new Set(), sources = new Set(), media = new Set(), posters = new Set();
  for (const row of doc.mappings) {
    assert(plain(row,fields) && typeof row.id==='string' && /^umc\.cmc\.[a-z0-9]{20,32}$/.test(row.id) &&
      ['show','movie'].includes(row.type) && row.slot==='portrait' &&
      typeof row.asset==='string' && /^[A-Za-z0-9_-]{22}$/.test(row.asset) &&
      Number.isSafeInteger(row.tmdbId) && row.tmdbId>0 &&
      typeof row.filePath==='string' && /^\/[A-Za-z0-9_-]{1,100}\.jpg$/.test(row.filePath) &&
      row.iso_639_1==='zh' && Number.isInteger(row.width) && row.width>=500 && row.width<=8192 &&
      Number.isInteger(row.height) && row.height>=720 && row.height<=12288 &&
      Math.abs(row.width/row.height - 2/3)<=0.02, 'Invalid portrait mapping');
    const owner = row.type+':'+row.tmdbId;
    assert(!works.has(row.id) && !sources.has(row.asset) && !media.has(owner) && !posters.has(row.filePath),
      'Ambiguous mapping: duplicate work, source, target or poster');
    assert(!base.config.includes(row.asset),'A title asset cannot also be a portrait');
    works.add(row.id); sources.add(row.asset); media.add(owner); posters.add(row.filePath);
  }
  return [...doc.mappings].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
}
// Restrict a match to a full JSON string value under a portrait slot, optionally
// nested in one object, allowing bounded scalar metadata before its URL field.
const prefix = String.raw`([{,]\s*\x22(?:artwork|poster|portraitPoster|poster2x3|coverArt2x3|portraitArtwork)\x22\s*:\s*(?:\{\s*(?:\x22[A-Za-z$][A-Za-z0-9_$-]{0,40}\x22\s*:\s*(?:\x22(?:[^\x22\\\x00-\x1F]|\\[^\r\n]){0,192}\x22|-?(?:0|[1-9][0-9]{0,18})(?:\.[0-9]{1,8})?(?:[eE][+-]?[0-9]{1,3})?|true|false|null)\s*,\s*){0,12}\x22(?:template|url|urlTemplate|templateUrl|src)\x22\s*:\s*)?\x22)`;
// Group 2 captures only the optional slash escape; $2/ avoids ambiguity for digit-leading file names.
const apple = String.raw`https:(\\?)/\2/is1-ssl\.mzstatic\.com\2/image\2/thumb\2/`;
const suffix = String.raw`\2/(?:\{w\}x\{h\}CA\.TVA23C01\.\{f\}|(?:200x300|300x450|400x600|600x900|800x1200)CA\.TVA23C01\.jpg)(?=\x22\s*[,}])`;
function line(row) {
  const type = row.type==='show'?'shows':'movies';
  const route = '^https://uts-api\\.itunes\\.apple\\.com/uts/v3/'+type+'/'+
    row.id.replaceAll('.', '\\.')+'/?(?:\\?[^#\\r\\n]*)?$';
  const value = '$1https:$2/$2/image.tmdb.org$2/t$2/p$2/w500$2/'+row.filePath.slice(1);
  return ['http-response',route,prefix+apple+row.asset+suffix,value].join(' ');
}
function generate(doc) {
  const base = stable();
  const rows = rowsFor(doc,base);
  const panel = ['已收录：5 条 Apple 片名图 · '+rows.length+' 条 TMDB 中文竖版海报',
    '仅详情页；未统计命中。请求图片会访问 image.tmdb.org。',NOTICE].join('\n');
  return [
    '#!name=Apple TV 中文竖版海报 · TMDB 共存实验',
    '#!desc=仅本地生成的指定详情图位。图片由 TMDB 提供。'+NOTICE,
    '#!version='+VERSION,
    '#!homepage=https://github.com/sucvvi/TVArtZH',
    '#!requirement=CORE_VERSION>=20',
    '', '[Body Rewrite]', ...base.rules,...rows.map(line),
    '', '[Panel]', 'TVArtZH.TMDB = title="中文海报 · '+VERSION+'",content='+JSON.stringify(panel)+',style=info',''
  ].join('\n');
}
function main(args) {
  assert(args.length===2 && args[0].endsWith('.json') && args[1].endsWith('.sgmodule'),
    'Usage: node build.cjs reviewed-mappings.json My.TVArtZH.TMDB.sgmodule');
  const stat=fs.statSync(args[0]);
  assert(stat.isFile() && stat.size<=1024*1024,'Invalid mapping file');
  let doc;
  try { doc = JSON.parse(fs.readFileSync(args[0],'utf8')); }
  catch { throw new Error('Invalid JSON mapping document'); }
  const output = generate(doc);
  fs.writeFileSync(args[1],output,{flag:'wx',mode:0o600});
  console.log('Local module created: 5 Apple title rules and '+doc.mappings.length+' TMDB poster rules.');
}
if (require.main===module) {
  try { main(process.argv.slice(2)); }
  catch (err) {
    console.error(err.code==='EEXIST' ? 'Output already exists. Choose a new path.' :
      err.code ? 'Local file unavailable; check paths and permissions.' : err.message);
    process.exitCode=1;
  }
}
module.exports={generate};
