# TVArtZH · Apple TV 中文封面

由 [酥脆（@sucvvi）](https://github.com/sucvvi) 维护的独立 Surge 模块。它尝试为 Apple TV 的首页、栏目与影片详情换用匹配的中文封面或片名 Logo。找不到同一影片、同一图位的候选时保留原图。本项目不是 Apple、Surge 或 iRingo 的官方项目，也不包含 TVKit 源码。

## 安装

在 **Surge → 模块 → 从 URL 安装** 粘贴 [TVArtZH.sgmodule](https://raw.githubusercontent.com/sucvvi/TVArtZH/main/TVArtZH.sgmodule)，保留默认参数。模块仅匹配 Apple TV 的内容目录响应；需在自己的 Surge 环境中启用相应脚本和 HTTPS 解密。只使用并信任自己管理的 Surge 证书。打开 Apple TV 内容页后，可到 Surge 策略页查看「中文封面」的识别和替换数量。

- 默认 `auto`：对已经核验的影片详情优先查 Apple TV 台湾公开网页的**片名 Logo**；其它影片仍尝试匿名目录。网页中文片名不等于图中文字也是中文，未核验同片同图位时会保留原图，不更改账户地区或播放权限。
- `learn`：仅从当前页面记录候选，不改图；`cache`：只用本地记录；`clear`：清空本模块缓存，用后切回 `auto`。
- 已启用 [iRingo TVKit](https://nsringo.github.io/guide/apple-tv.html) 时，如果两个模块匹配同一响应，Surge 只运行第一条启用的规则；封面规则优先可能使 TVKit 在相同页面的改写不生效。遇到异常请停用 TVArtZH 对照测试。

### 可选 TMDB 查询

默认 `TMDBToken=off`，不访问 TMDB。只有自行填入读取令牌后才会尝试向 TMDB 查询影片标题、类型和年份；匹配到合适素材时，TMDB 候选可能优先。不要把令牌放入公开配置、订阅地址或问题反馈；模块参数也可能随 Surge 配置同步。使用该功能需遵守 [TMDB API 条款及署名要求](https://developer.themoviedb.org/docs/faq)，商用需另获许可。

[<img alt="TMDB" width="105" src="https://www.themoviedb.org/assets/2/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg">](https://www.themoviedb.org/)

This product uses the TMDB API but is not endorsed or certified by TMDB.

## 与 iRingo TVKit 共用（测试版）

使用 TVKit 的用户可改装 [TVArtZH.TVKit.sgmodule](https://raw.githubusercontent.com/sucvvi/TVArtZH/main/compat/TVArtZH.TVKit.sgmodule)。**保留 TVKit、停用普通 TVArtZH，只加这个共存模块**。两版不是同时启用的。共存版 0.1.3-compat 收录 5 部已核验的 Apple 官方繁中详情片名图，并新增独立 Surge 信息面板。面板仅显示版本和支持范围，不统计实际替换；共存版不查询苹果目录或 TMDB。已安装共存版的用户直接更新，无需新装。详见[共存说明和片目](compat/README.md)。

## 验证范围

**0.1.2 Beta**。已验证 [《君主計畫》台湾公开详情](https://tv.apple.com/tw/show/umc.cmc.62l8x0ixrhyq3yaqa5y8yo7ew) 的同片中文片名 Logo。只有详情响应里的明确同类片名图位且比例适合时才替换；背景、海报或其他片名不由这条官网路径替换。其它片遇到目录 HTTP 400 会明确给出未核验原因。尚未在 iPhone、Mac Surge 或 Apple TV 盒子上实机验证实际换图；本仓库不分发 Apple 或 TMDB 海报文件。

0.1.2 扩展《君主計畫》详情的主体片名图识别：已核验的指定英文图可以从主体 images、artwork 或 contentLogo.template（即使图片语言标签误写为中文）单独替换；不扫描相关影片、动作或播放数据。策略页的「片名图来源」只列固定来源和已知字段，不包含原始 URL、密钥或请求内容。如果没有可确认的主体图位，仍会保留原图并显示原因。

建议使用支持禁用自动 Cookie 和跳转的 [Surge iOS 5.9.0+ / Mac 5.5.0+](https://manual.nssurge.com/scripting/api.html)。所有官网访问仅走公开页面，不发送原请求或凭据；这部已核验详情查询最长等待 4.2 秒，其他页面仍最多 2.6 秒，超时保留未匹配图片。

```sh
node --check TVArtZH.js
node --test tests/test.cjs
```

本地开发时，可把 `TVArtZH.local.sgmodule` 和 `TVArtZH.js` 放在同一个 Surge 配置目录。远程安装应使用上方的 HTTPS 地址，不必单独下载脚本。
