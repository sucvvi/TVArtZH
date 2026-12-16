#!/usr/bin/env node
'use strict';
const {readFileSync,writeFileSync,existsSync,statSync} = require('node:fs');
const {resolve,join} = require('node:path');
const {match} = require('./match.cjs');
const {generate} = require('./build.cjs');

async function main() {
  const [mode, seedArg, outArg, ...extra] = process.argv.slice(2);
  if(mode!=='--fetch'||extra.length) {
    console.error('Usage: node setup.cjs --fetch [seed.json] [output.sgmodule]');
    process.exitCode=1; return;
  }
  const token=process.env.TMDB_READ_ACCESS_TOKEN;
  if (!token) { console.error('Set TMDB_READ_ACCESS_TOKEN locally first.'); process.exitCode=1; return; }
  const seedPath=seedArg?resolve(seedArg):join(__dirname,'seed.json');
  const outPath=resolve(outArg||'TVArtZH.TVKit.TMDB.local.sgmodule');
  if (!outPath.endsWith('.sgmodule')||existsSync(outPath)) {
    console.error('Choose a new output path ending in .sgmodule.'); process.exitCode=1; return;
  }
  let seed;
  try {
    const input=statSync(seedPath);
    if (!input.isFile()||input.size>1024*1024) throw Error();
    seed=JSON.parse(readFileSync(seedPath,'utf8'));
  }
  catch { console.error('Cannot read the local seed JSON.'); process.exitCode=1; return; }
  let result;
  try { result=await match(seed,{token}); }
  catch { console.error('TMDB lookup failed or the input was invalid. Check the token, local seed, and network.'); process.exitCode=1; return; }
  const count=result.output.mappings.length;
  if (!count) {
    console.error('No unambiguous Chinese poster was selected. No module was written.');
    process.exitCode=2; return;
  }
  try {
    const moduleText=generate(result.output);
    writeFileSync(outPath,moduleText,{flag:'wx',mode:0o600});
  } catch { console.error('Could not generate the module. Keep the existing working Surge configuration.'); process.exitCode=1; return; }
  console.log('TMDB poster mappings: '+count+'. Local Surge module written.');
}
main().catch(()=>{console.error('Setup could not finish.');process.exitCode=1;});
