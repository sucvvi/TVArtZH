# TMDB 中文竖版海报配对（可选，本地生成）

## 用途与边界

`match.cjs` 是给配置构建者使用的本地工具，不是 Surge 运行时脚本。只在显式运行 `--fetch` 时联机向 TMDB 查询，按可靠的原片资料生成本地候选清单。没有查询令牌时，离线验证和模拟测试仍可用。

工具**不能发现 Apple 未知片目对应的原生图片地址**。TMDB 也不能提供这些 Apple 资产 ID。需要准备有权使用、已确认同片同图位的资料。示例 `seed.json` 只含《Monarch: Legacy of Monsters》一部，[首播年份为 2023](https://tv.apple.com/us/info/monarch-legacy-of-monsters)，不是已验证的 TMDB 命中记录。示例内 2:3 英文海报取自 Apple 官方[公开节目卡片](https://tv.apple.com/sg/room/apple-tv/edt.item.690d376a-3d01-4c9f-825e-79e3f8ba78ea)，不代表 iOS、Mac 原生 App 一定返回相同图位。

## 操作

需要 Node.js 20+，无第三方 npm 依赖。以下命令在本文件所在目录运行。

1. 按 `seed.json` 格式准备本地原片资料，先离线检查：
   
   ```sh
   node match.cjs --check seed.json
   node --test match.test.cjs
   ```

2. 如果选择线上配对，按 [TMDB 应用认证](https://developer.themoviedb.org/docs/authentication-application) 申请自己的 **API Read Access Token**。只通过当前本地进程的 `TMDB_READ_ACCESS_TOKEN` 环境变量传入裸令牌（不带 `Bearer`）；不要把它写入聊天、截图、命令参数、仓库、JSON 源资料或公开模块。避免在 shell 历史里明文写密钥。使用本地密码管理器或终端隐藏输入功能，完成后清除变量。
   
   ```sh
   node match.cjs --fetch seed.json mappings.json
   ```

3. 输出只包含生成定向规则所需的受限字段。请先复核候选图片的片名、语言和构图，再交给本目录的模块生成器。候选图片预览地址由 [TMDB 图片地址规则](https://developer.themoviedb.org/docs/image-basics) 拼接为 `https://image.tmdb.org/t/p/w500` 加 `filePath`，无需把令牌加到图片 URL。

退出码：`0` 验证成功，或已生成至少一项候选；`2` 无合格候选，不写文件；`1` 输入、鉴权、限流或网络等失败。目标文件不能已存在，不覆盖原配置。仅输出计数和固定错误提示，不记录片单、令牌、响应正文或完整地址。遇到限流请稍后自行重试。生成的数据文件属于本地资料，不要随意分享或签入版本控制。

## 输入与匹配规则

- `schema: 1`，`works` 为 1–100 条已确认资料。每条要求 `id`（Apple 作品 UMC ID）、`type`（show / movie）、`slot: "portrait"`、`asset`（已核验的 Apple 原始英文海报短资产 ID，22 字符）、`width` 和 `height`（实际像素）、`title`（准确英文或原始标题）、`year`（剧集首播年份或电影初映年份）、`proof: "verified-original-portrait"`（构建者确认此素材已复核）。这个字段是声明，不是自动验证证明。
- 可提供 `imdbId`（tt 前缀）或 `tmdbId`（正整数）。有 IMDb ID 时用 [Find](https://developer.themoviedb.org/reference/find-by-id) 锁定作品；有 TMDB ID 时要求相同 ID。外部 ID 不符不降级猜测。没有两种 ID 时，分别调用[剧集搜索](https://developer.themoviedb.org/reference/search-tv)或[电影搜索](https://developer.themoviedb.org/reference/search-movie)，必须得到唯一的准确作品。标题只归一空白、Unicode 格式与大小写，不按相似度、热度或名称前缀选片；年份、类型必须严格相符。有歧义或多页不完整时跳过。
- 不使用默认 `poster_path`，因为 [TMDB 可能回退至原语言海报](https://developer.themoviedb.org/docs/image-languages)。仅从[剧集图片列表](https://developer.themoviedb.org/reference/tv-series-images)或[电影图片列表](https://developer.themoviedb.org/reference/movie-images)中的 `posters` 选择明确标为 `iso_639_1: "zh"` 的候选，不使用空语言、横图、片名 Logo、剧照或背景。仅选尺寸足够、宽高比接近 2:3、相对路径为单段 JPG 文件名的海报。中文标签不保证区分简繁，也不等于已经 OCR 核实。按平滑评分、分辨率和路径稳定择优；同一图片在多个作品间发生冲突则保留原图。
- 仅请求 `https://api.themoviedb.org/3/`，不跟随重定向。每项最多两次查询。TMDB 会看到查询所需的片名、年份或外部 ID，以及联网客户端的 IP。不会发送 Apple UMC、原图资产、播放记录、会话头、Cookie 或客户端日志。模块生效后，客户端若实际加载远程海报，将直接连接 TMDB 图片 CDN；它可见客户端 IP 与所请求的图片路径。请确保配置使用者知情。

## 关于与致谢

[<img alt="TMDB" width="100" src="https://www.themoviedb.org/assets/2/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg">](https://www.themoviedb.org/)

This product uses the TMDB API but is not endorsed or certified by TMDB.

[TMDB 使用和署名要求](https://developer.themoviedb.org/docs/faq)区分非商业用途与商业授权；公开源码不意味着自动获得图片分发或商业使用许可。商用请另行取得所需授权。若另做界面或分发产品，应在其关于或致谢位置展示获准的 TMDB 标志和声明。
