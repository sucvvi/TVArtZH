# Surge 共存规则

`setup.cjs` 通过 `build.cjs` 生成本地模块。维护者也可以用 `node build.cjs reviewed-mappings.json new.sgmodule` 编译已核验的映射；JSON 由 [匹配器](MATCHING.md)生成。不会覆盖现有模块，也不会在生成时联系第三方。

模块保留可与 TVKit 共存的五条 Apple 片名规则。新增规则只在同一 Apple 作品、同一详情请求、已知 2:3 图位和原素材 ID 全部一致时替换 URL。未知素材、布局、首页、搜索、背景或播放字段保持原样；面板显示规则条数，不显示实际替换次数。

Surge 使用 [Body Rewrite](https://manual.nssurge.com/http/body-rewrite.html#interaction-with-scripts)，先改海报字段，再由 TVKit 运行自己的响应脚本。没有新增响应脚本、域名解密设置、策略、账户或内容权限改动。照片地址指向 `image.tmdb.org`；客户端可能向该域名实际加载海报，令牌不会随模块发布。

Surge iOS 5.10+／Mac 5.6+ 支持正文替换，iOS 超过 1 MB、Mac 超过 10 MB 的响应不处理。Mac 静态面板需要 5.7.5+。同一时间只启用一个 TVArtZH 版本。测试用例包含原版 TVKit v4.0.0 脚本的模拟执行，并非 Apple TV App 真机测试；可在确认图片无法正常显示时停用本地模块，恢复原共存版。
