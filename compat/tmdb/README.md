# TVArtZH × TVKit：TMDB 中文竖版海报

这是自愿启用的个人测试工具。它会把**本地清单中已知的 Apple 作品与海报图位**交给匹配器查找 TMDB 中文竖版海报，再生成一个本地 Surge 模块。不会修改已发布的稳定模块，不需要 Apple Feed 权限。默认清单仅有《君主計畫》一个已核验的 Apple 原竖版素材；这不是全库或首页覆盖。

## Mac：生成与安装

1. 下载本仓库源码，解压，在终端进入 `compat/tmdb`。准备 Node.js 22+，以及自己的 [TMDB API Read Access Token](https://www.themoviedb.org/settings/api)（不是短 API Key）。不要把 token 发给其他人，也不要写进 .sgmodule 或 GitHub。
2. 在 Mac 默认的 zsh 终端运行。第一行会提示粘贴 token，不回显：

   ```zsh
   read -rs 'TVART_TMDB?Paste your TMDB Read Access Token: '; print
   TMDB_READ_ACCESS_TOKEN="$TVART_TMDB" node setup.cjs --fetch
   unset TVART_TMDB
   ```

3. 将生成的 `TVArtZH.TVKit.TMDB.local.sgmodule` 放进 Surge 的配置文件目录，在「模块」中作为[本地模块](https://manual.nssurge.com/profile/module.html#basic-concepts)启用。启用 iRingo TVKit 和这一份本地模块，停用其他 TVArtZH 模块；不启用任何额外解密主机。返回《君主計畫》详情时，只有原生 App 返回已核验的竖版图位才会置换海报；没有合适中文图或无法匹配时不生成替换。要回退，停用本地模块，恢复稳定共存版。

## 匹配边界与更新

- 同一作品、上映或首播年、电影/剧集类型都要对得上。有稳定外部 ID 时优先用它。不唯一、图位不同、没有明确标记为中文的竖版海报，保留原图。TMDB 的 `zh` 标签不区分简体与繁体，也不是逐张 OCR 核验。
- `setup.cjs` 只在你明确运行时向 TMDB 查询必要的片目信息。token 只用于 API 请求，不写进文件；Surge 不定时查询 API、不传 Apple 请求记录。Apple TV 如成功替换，只会向 TMDB 的公开图片 CDN 加载海报，不会读取或发送 token。
- 沿用稳定版在五部 Apple 作品中的官方片名 Logo，只新增经过匹配的 2:3 海报。测试版只处理作品详情，不换首页/频道/搜索封面、背景、简介和播放数据。原生 App 是否使用此图位仍需真机验证。
- 扩展到更多作品时，先补充已核验的 Apple 详情图位和素材标识，结构见 [匹配器说明](MATCHING.md)。然后运行 `node setup.cjs --fetch 自己的清单.json 新模块.sgmodule`。工具不会猜 Apple 图位。不覆盖旧文件；重新生成时可先将旧模块备份。
- [Surge 规则说明](SURGE.md)。官方 [TMDB API 及使用要求](https://developer.themoviedb.org/docs/faq)：非商用按要求署名，商用需另获许可。本仓库不分发 TMDB 海报和令牌。

## 图源 / Credits

[<img alt="TMDB" width="105" src="https://www.themoviedb.org/assets/2/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg">](https://www.themoviedb.org/)

This product uses the TMDB API but is not endorsed or certified by TMDB.
