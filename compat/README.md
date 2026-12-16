# TVArtZH × TVKit 共存版 0.1.3-compat

[Surge 模块下载](https://raw.githubusercontent.com/sucvvi/TVArtZH/main/compat/TVArtZH.TVKit.sgmodule)

- 已装共存版：在 Surge 模块列表中更新，不用重装。
- 首次使用：保留 [iRingo TVKit](https://nsringo.github.io/guide/apple-tv.html)，停用普通版 TVArtZH，从 URL 安装共存版。
- 更新后重新进入 Apple TV 的剧集详情，查看顶部片名图。回退可停用共存模块，不影响 TVKit。

## 官方繁中片名图

| 剧集 | Apple TV 台湾详情 |
| --- | --- |
| Monarch: Legacy of Monsters | [君主計畫](https://tv.apple.com/tw/show/umc.cmc.62l8x0ixrhyq3yaqa5y8yo7ew) |
| Hijack | [劫持驚魂錄](https://tv.apple.com/tw/show/umc.cmc.1dg08zn0g3zx52hs8npoj5qe3) |
| Severance | [人生切割術](https://tv.apple.com/tw/show/umc.cmc.1srk2goyh2q2zdxcx605w8vtx) |
| The Studio | [片廠風雲](https://tv.apple.com/tw/show/umc.cmc.7518algxc4lsoobtsx30dqb52) |
| Slow Horses | [外放特務組](https://tv.apple.com/tw/show/umc.cmc.2szz3fdt71tl1ulnbp8utgq5o) |

这只处理详情页顶部的片名 Logo，不改海报、背景、片库和播放权限。只有在同一部剧的详情响应中发现已核验的原图地址和片名字段才替换，否则保留原图。不向 Apple 目录接口或 TMDB 发请求，也不添加脚本、代理规则或 HTTPS 解密主机。

## Surge 信息面板

面板「中文片名图 · TVKit 共存」显示完整版本号和已核验支持的片目，在 [iOS 的策略选择页或 Mac 菜单栏的面板子菜单](https://manual.nssurge.com/tools/panel.html)查看。它不读取请求记录，不能报告实际命中；以 Apple TV 详情页显示为准。iOS 的面板显示受 Surge 订阅状态限制，Mac 面板需要 Surge 5.7.5+。

[Body Rewrite](https://manual.nssurge.com/http/body-rewrite.html#interaction-with-scripts) 先于 TVKit 的响应脚本运行，依赖现有 TVKit 的 HTTPS 解密配置。正文改写至少需要 Surge iOS 5.10.0 或 Mac 5.6.0，iOS 处理上限 1 MB，Mac 10 MB。

旧共存版《君主計畫》已有用户真机反馈；本版新增片目经过官方图源核验和离线共存测试，未在真机上逐片确认。本仓库不打包 Apple 图片或 TVKit 文件。

## 开发和验证

```sh
node compat/build.cjs --check
node --test compat/verify.cjs
```

`compat/catalog.json` 是生成规则和面板的同一数据源。修改后用 `node compat/build.cjs` 重新生成。可通过 `TVKIT_RELEASE_DIR` 指向本地官方 TVKit v4.0.0 Surge 发布文件目录，运行额外的共存测试；测试会校验对应文件哈希。
