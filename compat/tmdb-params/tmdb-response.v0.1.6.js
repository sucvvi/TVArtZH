/* TVArtZH TMDB 参数实验 0.1.6
 * 此独立响应脚本只匹配一个已核验的 Apple 剧集详情竖版图位。
 * This product uses the TMDB API but is not endorsed or certified by TMDB.
 * Docs: https://github.com/sucvvi/TVArtZH
 */
(function () {
  'use strict';
  const work = '62l8x0ixrhyq3yaqa5y8yo7ew';
  const approvedAppleAsset = 'afkLJErHeKqXgrwKLo_h_Q';
  const imdb = 'tt17220216';
  const approvedTitle = 'monarch: legacy of monsters';
  const api = 'https://api.themoviedb.org/3/';
  const responseURL = new RegExp('^https://uts-api\\.itunes\\.apple\\.com/uts/v3/shows/umc\\.cmc\\.' +
    work + '/?(?:\\?[^#\\r\\n]*)?$');
  const field = String.raw`([{,]\s*\x22(?:artwork|poster|portraitPoster|poster2x3|coverArt2x3|portraitArtwork)\x22\s*:\s*(?:\{\s*(?:\x22[A-Za-z$][A-Za-z0-9_$-]{0,40}\x22\s*:\s*(?:\x22(?:[^\x22\\\x00-\x1F]|\\[^\r\n]){0,192}\x22|-?(?:0|[1-9][0-9]{0,18})(?:\.[0-9]{1,8})?(?:[eE][+-]?[0-9]{1,3})?|true|false|null)\s*,\s*){0,12}\x22(?:template|url|urlTemplate|templateUrl|src)\x22\s*:\s*)?\x22)`;
  const original = String.raw`https:(\\?)/\2/is1-ssl\.mzstatic\.com\2/image\2/thumb\2/`;
  const suffix = String.raw`\2/(?:\{w\}x\{h\}CA\.TVA23C01\.\{f\}|(?:200x300|300x450|400x600|600x900|800x1200)CA\.TVA23C01\.jpg)(?=\x22\s*[,}])`;
  const slot = new RegExp(field + original + approvedAppleAsset + suffix, 'g');
  const bounded = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v);
  const title = v => typeof v === 'string' ? v.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase() : '';
  const firstAir2023 = v => {
    if (typeof v !== 'string' || !/^2023-\d{2}-\d{2}$/.test(v) || v.length !== 10) return false;
    const utc = new Date(v + 'T00:00:00Z');
    return Number.isFinite(+utc) && utc.toISOString().slice(0,10) === v;
  };
  const testedPath = v => typeof v === 'string' && /^\/[A-Za-z0-9_-]{1,100}\.jpg$/.test(v) && !/[\r\n]/.test(v);
  let finished = false;
  function done(body) {
    if (finished) return;
    finished = true;
    if (typeof body === 'string') $done({body});
    else $done({});
  }
  function available() {
    // auto-redirect/auto-cookie first supported in iOS 5.9 and Mac 5.5.
    if (typeof $environment !== 'object' || !$environment) return false;
    const v = $environment['surge-version'];
    if (typeof v !== 'string' || !/^\d+\.\d+(?:\.\d+)?$/.test(v)) return false;
    const [m,n] = v.split('.').map(Number);
    if (m > 5) return true;
    if (m < 5) return false;
    const platform = String($environment.system || '').toLowerCase();
    return (platform === 'ios' || platform === 'ipados') ? n >= 9 :
      (platform === 'macos' || platform === 'mac' || platform === 'darwin') ? n >= 5 : n >= 9;
  }
  function get(token, endpoint, cb) {
    if (finished) return;
    if (!/^(?:find\/tt17220216\?external_source=imdb_id&language=en-US|tv\/[1-9][0-9]{0,15}\/images\?language=zh&include_image_language=zh)$/.test(endpoint)) return done();
    try {
      $httpClient.get({
        url: api + endpoint,
        headers: {'Authorization': 'Bearer ' + token, 'Accept': 'application/json'},
        timeout: 1.8,
        'auto-redirect': false,
        'auto-cookie': false
      }, function (error, response, data) {
        if (finished) return;
        if (error || !response || response.status !== 200 || typeof data !== 'string' || data.length > 2000000) return done();
        try {
          const parsed = JSON.parse(data);
          if (!obj(parsed) || parsed.success === false) return done();
          cb(parsed);
        } catch (_) { done(); }
      });
    } catch (_) { done(); }
  }
  function chooseImage(images, id) {
    if (images.id !== id || !Array.isArray(images.posters) || images.posters.length > 2000) return null;
    const rows = new Map();
    for (const p of images.posters) {
      if (!obj(p) || !testedPath(p.file_path)) continue;
      const prev = rows.get(p.file_path);
      if (prev === null) continue;
      if (prev && (prev.iso_639_1 !== p.iso_639_1 || prev.width !== p.width || prev.height !== p.height))
        rows.set(p.file_path, null);
      else if (!prev) rows.set(p.file_path, p);
    }
    const rating = p => Number.isFinite(p.vote_average) && p.vote_average >= 0 && p.vote_average <= 10 ? p.vote_average : 0;
    const count = p => bounded(p.vote_count, 1, 10000000) ? p.vote_count : 0;
    const score = p => (rating(p)*count(p) + 50) / (count(p) + 10);
    return [...rows.values()].filter(p => p && p.iso_639_1 === 'zh' &&
      bounded(p.width, 500, 8192) && bounded(p.height, 720, 12288) && Math.abs(p.width / p.height - 2/3) <= 0.02)
      .sort((a,b) => score(b)-score(a) || b.width-a.width ||
        (a.file_path < b.file_path ? -1 : a.file_path > b.file_path ? 1 : 0))[0] || null;
  }
  function run() {
    if (typeof $argument !== 'string' || !/^[A-Za-z0-9._~-]{24,2048}$/.test($argument) || /[\r\n]/.test($argument) ||
      !available() || typeof $request !== 'object' || !$request || $request.method !== 'GET' ||
      typeof $request.url !== 'string' || !responseURL.test($request.url) || /[\r\n]/.test($request.url) ||
      typeof $response !== 'object' || !$response || $response.status !== 200 ||
      typeof $response.body !== 'string' || $response.body.length > 1048576) return done();
    const token = $argument;
    const body = $response.body;
    if (!obj(JSON.parse(body))) return done();
    let hit = null, once;
    while ((once = slot.exec(body))) {
      if (hit) return done();
      hit = once;
    }
    if (!hit) return done();
    // Surge clears timers on script completion. No clearTimeout dependency.
    let didFind = false, didImages = false;
    setTimeout(() => done(), 3800);
    get(token, 'find/' + imdb + '?external_source=imdb_id&language=en-US', result => {
      if (didFind) return;
      didFind = true;
      if (!Array.isArray(result.tv_results) || result.tv_results.length !== 1) return done();
      const row = result.tv_results[0];
      if (!obj(row) || !bounded(row.id, 1, Number.MAX_SAFE_INTEGER) ||
          row.adult === true || !firstAir2023(row.first_air_date) ||
          (row.media_type !== undefined && row.media_type !== 'tv') ||
          (title(row.name) !== approvedTitle && title(row.original_name) !== approvedTitle)) return done();
      get(token, 'tv/' + row.id + '/images?language=zh&include_image_language=zh', images => {
        if (didImages) return;
        didImages = true;
        const selected = chooseImage(images, row.id);
        if (!selected) return done();
        const sep = hit[2] + '/';
        const link = 'https:' + sep + sep + ['image.tmdb.org','t','p','w500',selected.file_path.slice(1)].join(sep);
        return done(body.slice(0,hit.index) + hit[1] + link + body.slice(hit.index + hit[0].length));
      });
    });
  }
  try { run(); } catch (_) { done(); }
})();
