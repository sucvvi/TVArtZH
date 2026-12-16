#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const catalogPath = path.join(__dirname, 'catalog.json');
const modulePath = path.join(__dirname, 'TVArtZH.TVKit.sgmodule');
const assetPattern = /^[A-Za-z0-9_-]{22}$/;
const titlePattern = /^[\p{Letter}\p{Number}][\p{Letter}\p{Number}\p{Mark} :：·・&／（）()\-]{0,42}$/u;
const idPattern = /^umc\.cmc\.[a-z0-9]{20,32}$/;

function validateCatalog({version, titles} = {}) {
  if (typeof version !== 'string' || !/^\d{1,2}\.\d{1,2}\.\d{1,2}-compat(?:\.\d{1,3})?$/.test(version)) {
    throw new TypeError('Invalid compatibility release version');
  }
  if (!Array.isArray(titles) || !titles.length || titles.length > 50) {
    throw new TypeError('The compatibility catalog must contain 1-50 verified titles');
  }
  const ids = new Set(), originalAssets = new Set(), localizedAssets = new Set();
  for (const row of titles) {
    if (!row || typeof row.title !== 'string' || !titlePattern.test(row.title) ||
      !['show','movie'].includes(row.type) || typeof row.id !== 'string' || !idPattern.test(row.id) ||
      typeof row.originalAsset !== 'string' || !assetPattern.test(row.originalAsset) ||
      typeof row.localizedAsset !== 'string' || !assetPattern.test(row.localizedAsset) ||
      row.originalAsset === row.localizedAsset) {
      throw new TypeError('Invalid verified title metadata');
    }
    if (ids.has(row.id) || originalAssets.has(row.originalAsset) || localizedAssets.has(row.localizedAsset)) {
      throw new TypeError('Duplicate content ID or art in different title records');
    }
    ids.add(row.id);
    originalAssets.add(row.originalAsset);
    localizedAssets.add(row.localizedAsset);
  }
  for (const id of originalAssets) {
    if (localizedAssets.has(id)) throw new TypeError('Source assets must not also occur as translated outputs');
  }
}

function generate(catalog) {
  validateCatalog(catalog);
  const {version, titles} = catalog;
  const rules = titles.map(row => {
    const pathType = row.type === 'show' ? 'shows' : 'movies';
    const id = row.id.replaceAll('.', '\\.');
    const route = String.raw`^https://uts-api\.itunes\.apple\.com/uts/v3/${pathType}/${id}/?(?:\?[^#\r\n]*)?$`;
    const match = String.raw`([{,]\s*\x22(?:contentLogo|(?:show|movie|series|content|product)?[Tt]itle(?:Treatment|Logo|Art)|[Kk]eyArtLogo)\x22\s*:\s*(?:\{\s*(?:\x22[A-Za-z$][A-Za-z0-9_$-]{0,40}\x22\s*:\s*(?:\x22(?:[^\x22\\\x00-\x1F]|\\[^\r\n]){0,192}\x22|-?(?:0|[1-9][0-9]{0,18})(?:\.[0-9]{1,8})?(?:[eE][+-]?[0-9]{1,3})?|true|false|null)\s*,\s*){0,12}\x22(?:template|url|urlTemplate|templateUrl|src)\x22\s*:\s*)?\x22https:(?:\\?/){2}is[0-9]{1,2}-ssl\.mzstatic\.com\\?/image\\?/thumb\\?/)${row.originalAsset}(\\?/(?:\{w\}x\{h\}(?:\{c\}|bb)?\.\{f\}|[0-9]{2,4}x[0-9]{2,4}(?:bb)?\.(?:png|webp)))(?=\x22\s*[,}])`;
    return `http-response ${route} ${match} $1${row.localizedAsset}$2`;
  });
  const examples = titles.slice(0, 6).map(x => x.title).join(' · ') + (titles.length > 6 ? ' 等' : '');
  const panel = [
    `已核验支持：${titles.length} 部（仅详情片名图）`, examples,
    '本面板不记录实际命中', '是否替换：以 Apple TV 详情页为准'
  ].join('\n');
  return [
    '#!name=Apple TV 中文片名图 · TVKit 共存测试',
    '#!desc=仅替换已核验片目的详情片名图，不抢占 TVKit 响应脚本。信息面板只显示支持范围。',
    `#!version=${version}`,
    '#!homepage=https://github.com/sucvvi/TVArtZH',
    '#!requirement=CORE_VERSION>=20',
    '',
    '[Body Rewrite]',
    ...rules,
    '',
    '[Panel]',
    `TVArtZH.Compat = title=${JSON.stringify('中文片名图 · TVKit 共存 ' + version)},content=${JSON.stringify(panel)},style=info`,
    ''
  ].join('\n');
}
if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && args[0] !== '--check')) {
    console.error('Usage: node build.cjs [--check]');
    process.exitCode = 2;
  } else {
    const output = generate(JSON.parse(fs.readFileSync(catalogPath,'utf8')));
    if (args[0] === '--check') {
      if (fs.readFileSync(modulePath,'utf8') !== output) {
        console.error('Generated compatibility module is out of sync with its catalog');
        process.exitCode = 1;
      }
    } else fs.writeFileSync(modulePath,output);
  }
}
module.exports = {generate, validateCatalog};
