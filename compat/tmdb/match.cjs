#!/usr/bin/env node
'use strict';
/**
 * Opt-in TMDB lookup used at build time only. No Surge runtime, telemetry,
 * Apple requests, redirects or dynamic request hosts. Node.js 20+.
 */
const fs = require('node:fs');
const {setTimeout: sleep} = require('node:timers/promises');

const MAX_WORKS = 100;
const ID = /^umc\.cmc\.[a-z0-9]{20,32}$/;
const ASSET = /^[A-Za-z0-9_-]{22}$/;
const IMAGE = /^\/[A-Za-z0-9_-]{1,100}\.jpg$/;
const IMDB = /^tt[0-9]{7,10}$/;
const VALID_TITLE = /^[\p{L}\p{M}\p{N}\p{Zs}·・\-–—:：'’“”"&+!?？！，,.。()（）《》/ …]{1,150}$/u;
const API = 'https://api.themoviedb.org/3/';
const FIELDS = new Set(['id','type','slot','asset','title','year','width','height','proof','imdbId','tmdbId']);
const pos = n => Number.isSafeInteger(n) && n > 0;
const record = x => x && typeof x === 'object' && !Array.isArray(x);
const text = x => typeof x === 'string' ? x.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase() : '';
const exact = (re,v) => typeof v === 'string' && re.test(v) && !/[\r\n]/.test(v);
function portrait(w,h,minWidth=200) {
  return pos(w) && pos(h) && w>=minWidth && w<=8192 && h<=12288 && Math.abs(w/h-2/3)<=0.02;
}
function validate(seed) {
  if (!record(seed) || seed.schema!==1 || Object.keys(seed).some(k=>!['schema','works'].includes(k))
      || !Array.isArray(seed.works) || seed.works.length<1 || seed.works.length>MAX_WORKS)
    throw Error('INPUT');
  const ids = new Set(), assets = new Set();
  for (const w of seed.works) {
    if (!record(w) || Object.keys(w).some(k=>!FIELDS.has(k)) ||
        !exact(ID,w.id) || !['show','movie'].includes(w.type) || w.slot!=='portrait' ||
        !exact(ASSET,w.asset) || !exact(VALID_TITLE,w.title) || !/[\p{L}\p{N}]/u.test(w.title) ||
        /(?:https?:|www\.|bearer\s|umc\.cmc\.)/i.test(w.title) ||
        !Number.isInteger(w.year) || w.year<1880 || w.year>new Date().getUTCFullYear()+3 ||
        w.proof!=='verified-original-portrait' || !portrait(w.width,w.height) ||
        (Object.hasOwn(w,'imdbId') && !exact(IMDB,w.imdbId)) ||
        (Object.hasOwn(w,'tmdbId') && !pos(w.tmdbId)) || ids.has(w.id) || assets.has(w.asset))
      throw Error('SOURCE');
    ids.add(w.id);assets.add(w.asset);
  }
  return seed.works;
}
function correctWork(w,r) {
  if (!record(r) || !pos(r.id) || r.adult===true || (w.tmdbId!==undefined && w.tmdbId!==r.id)) return false;
  const tv=w.type==='show';
  if (Object.hasOwn(r,'media_type') && r.media_type!==(tv?'tv':'movie')) return false;
  const date=r[tv?'first_air_date':'release_date'];
  if (!exact(/^\d{4}-\d{2}-\d{2}$/,date) || date.slice(0,4)!==String(w.year)) return false;
  const d = new Date(date+'T00:00:00Z');
  if (!Number.isFinite(+d) || d.toISOString().slice(0,10)!==date) return false;
  return [r[tv?'name':'title'],r[tv?'original_name':'original_title']].some(v=>text(v)===text(w.title));
}
function rankedPoster(images,id) {
  if (!record(images) || images.id!==id || !Array.isArray(images.posters)) return null;
  const paths = new Map();
  for (const p of images.posters) {
    if (!record(p) || !exact(IMAGE,p.file_path)) continue;
    const prev=paths.get(p.file_path);
    if (prev===null) continue;
    if (prev && (prev.iso_639_1!==p.iso_639_1 || prev.width!==p.width || prev.height!==p.height))
      paths.set(p.file_path,null);
    else if (!prev) paths.set(p.file_path,p);
  }
  const count=p=>Number.isSafeInteger(p.vote_count)&&p.vote_count>0?p.vote_count:0;
  const rating=p=>Number.isFinite(p.vote_average)&&p.vote_average>=0&&p.vote_average<=10?p.vote_average:0;
  const score=p=>(rating(p)*count(p)+5*10)/(count(p)+10);
  return [...paths.values()].filter(p=>p && p.iso_639_1==='zh' && portrait(p.width,p.height,500))
    .sort((a,b)=>score(b)-score(a) || b.width-a.width || a.file_path.localeCompare(b.file_path,'en'))[0] || null;
}

function api(token,transport=globalThis.fetch) {
  if (!exact(/^[A-Za-z0-9._~-]{24,2048}$/,token)) throw Error('TOKEN');
  let last = 0;
  return async (path,query={}) => {
    // Private helper. Paths below are constructed from fixed endpoints + validated IDs.
    const url = new URL(path,API);
    if (url.origin!=='https://api.themoviedb.org' || !url.pathname.startsWith('/3/')) throw Error('ROUTE');
    for (const [k,v] of Object.entries(query)) url.searchParams.set(k,String(v));
    if (transport===globalThis.fetch) await sleep(Math.max(0,last+300-Date.now()));
    last=Date.now();
    let response;
    try {
      response=await transport(url,{method:'GET',headers:{Accept:'application/json',Authorization:'Bearer '+token},
        redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(9000)});
    } catch { throw Error('NETWORK'); }
    if (response.status===404) return null;
    if (response.status===401 || response.status===403) throw Error('AUTH');
    if (response.status===429) throw Error('LIMIT');
    if (response.status!==200) throw Error('HTTP');
    try {
      const max=4*1024*1024;
      if (Number(response.headers.get('content-length'))>max) throw Error();
      const chunks=[]; let bytes=0;
      for await (const chunk of response.body) {
        bytes+=chunk.byteLength;
        if (bytes>max) throw Error();
        chunks.push(chunk);
      }
      const json=JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!record(json) || json.success===false) throw Error();
      return json;
    } catch { throw Error('RESPONSE'); }
  };
}
async function identify(w,get) {
  const tv=w.type==='show', kind=tv?'tv':'movie';
  let rows;
  if (w.imdbId) {
    const hit=await get('find/'+w.imdbId,{external_source:'imdb_id',language:'en-US'});
    rows=hit?.[tv?'tv_results':'movie_results'];
    if (!Array.isArray(rows) || rows.length!==1) return null;
  } else if (w.tmdbId) {
    rows=[await get(kind+'/'+w.tmdbId,{language:'en-US'})];
  } else {
    const query={query:w.title,language:'en-US',include_adult:false,page:1,
                 [tv?'first_air_date_year':'primary_release_year']:w.year};
    const hit=await get('search/'+kind,query);
    if (!hit || !Array.isArray(hit.results) || hit.page!==1 || hit.total_pages!==1 ||
        hit.total_results!==hit.results.length) return null;
    rows=hit.results;
  }
  const candidates=rows.filter(r=>correctWork(w,r));
  return candidates.length===1 ? candidates[0].id : null;
}
async function match(seed,{token,transport}={}) {
  const works=validate(seed);
  const get=api(token,transport);
  const skipped={}; const skip=k=>{skipped[k]=(skipped[k]||0)+1};
  const found=[]; const counts=new Map(), paths=new Map();
  for (const w of works) {
    const tmdbId=await identify(w,get);
    if (!tmdbId) {skip('identity');continue}
    const media=w.type==='show'?'tv':'movie';
    const key=media+'/'+tmdbId;
    counts.set(key,(counts.get(key)||0)+1);
    const p=rankedPoster(await get(key+'/images',{language:'zh',include_image_language:'zh'}),tmdbId);
    if (!p) {skip('noChinesePoster');continue}
    paths.set(p.file_path,(paths.get(p.file_path)||0)+1);
    found.push({id:w.id,type:w.type,slot:'portrait',asset:w.asset,tmdbId,filePath:p.file_path,
      iso_639_1:'zh',width:p.width,height:p.height});
  }
  const mappings=found.filter(m=>{
    if (counts.get((m.type==='show'?'tv':'movie')+'/'+m.tmdbId)!==1 || paths.get(m.filePath)!==1) {
      skip('conflict');return false;
    }
    return true;
  });
  return {output:{schema:1,mappings},skipped};
}
const errors={
  USAGE:'Use --check source.json or --fetch source.json output.json.',
  INPUT:'Invalid input; use a local schema 1 work list (1-100 items).',
  SOURCE:'Invalid or duplicate source; see MATCHING.md.',
  TOKEN:'Set TMDB_READ_ACCESS_TOKEN in the local environment. Do not paste it in chat or command arguments.',
  OUTPUT:'Choose a new writable .json output file; no overwrite is allowed.',
  NETWORK:'TMDB request failed or timed out. No output written.',
  AUTH:'TMDB authentication failed. Check local Read Access Token.',
  LIMIT:'TMDB rate limit. Retry later.',
  HTTP:'TMDB returned an unexpected HTTP status.',
  RESPONSE:'Invalid or oversized TMDB response.'
};
async function main(args) {
  const [op,input,dest]=args;
  if (!(op==='--check' && args.length===2 || op==='--fetch' && args.length===3)) throw Error('USAGE');
  let seed;
  try {
    const stat=fs.statSync(input);
    if (!stat.isFile() || stat.size>1024*1024) throw Error();
    seed=JSON.parse(fs.readFileSync(input,'utf8'));
  } catch {throw Error('INPUT')}
  const works=validate(seed);
  if (op==='--check') {console.log(JSON.stringify({validated:works.length,requests:0}));return}
  if (!dest.endsWith('.json') || fs.existsSync(dest)) throw Error('OUTPUT');
  const {output,skipped}=await match(seed,{token:process.env.TMDB_READ_ACCESS_TOKEN});
  if (output.mappings.length===0) process.exitCode=2;
  else {
    try {fs.writeFileSync(dest,JSON.stringify(output,null,2)+'\n',{flag:'wx',mode:0o600})}
    catch {throw Error('OUTPUT')}
  }
  console.log(JSON.stringify({matched:output.mappings.length,skipped}));
}
if (require.main===module) main(process.argv.slice(2)).catch(e=>{
  console.error(Object.hasOwn(errors,e.message)?errors[e.message]:'Matching failed safely.');
  process.exitCode=1;
});
module.exports={validate,match,correctWork,rankedPoster};
