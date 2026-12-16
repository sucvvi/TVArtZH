# Apple TV：TMDB 参数直填独立测试

在 Surge 加模块链接、填自己的 TMDB 读取令牌即可，不需要下载工具或运行命令。这个实验版是**独立测试**，不是 TVKit 共存版。当前只试《君主計畫》详情内对应的竖版海报，不替换首页海报、标题 Logo 或其他作品。

## 安装

1. 保留你已有的模块但先停用 **iRingo TVKit** 和其他 TVArtZH 模块（包括共存版）。Surge 对同一响应只执行第一个匹配的脚本；本版即使参数为 `off`，注册的脚本依然可能占用这个位置。
2. 在 Surge 的模块管理中从 URL 安装 [TVArtZH.TMDB.sgmodule](https://raw.githubusercontent.com/sucvvi/TVArtZH/main/compat/tmdb-params/TVArtZH.TMDB.sgmodule)。
3. 编辑本模块参数，将 **TMDBToken** 从 `off` 改为个人 TMDB API **Read Access Token** 的原值，不要加 `Bearer`，不用发给维护者。Surge 会保存这个值，可能随配置同步。请勿分享包含参数的配置或截图。
4. 在已有 Surge HTTPS 正文处理可用的环境中，重新打开 Apple TV App 的《君主計畫》详情。若未出现符合条件的图位，保留原图，不能据此判定 TMDB 不可用。无需新增证书、解密主机或绕过证书限制。
5. 回退时停用这个模块、重新启用原 TVKit 及原来的共存版即可。若想清除令牌，应先把参数改回 `off` 或移除该模块。仅改 `off` 会停止本脚本联网，但不会移除注册，因此不能代替停用模块。

[Surge 模块参数](https://manual.nssurge.com/profile/module.html#parameter-tables-mac-5-5-0) · [仅首个匹配响应脚本执行](https://manual.nssurge.com/scripting/overview.html)

## 数据和范围

- 同一个已核验的 Apple 作品 ID、详情路由、竖版字段、原图资产以及 2:3 裁切格式全部匹配时，才尝试取 TMDB 中文竖版海报。TMDB 语言标记表示中文但不区分简繁，也不是画面文字人工确认。未找到、无权使用、失败或格式不匹配均不扩大范围。
- 令牌仅发送给 TMDB 官方 API；不随 Apple 图片或业务请求转发，脚本不写入日志、储存或遥测。正常加载海报时，TMDB CDN 会看到客户端 IP 与请求的图像路径。模块安装与下载脚本所用 GitHub 不接收令牌。
- 只沿用原模块的 Apple 详情请求主机，不加入 TMDB 解密规则。App **是否显示第三方 CDN 海报仍须真机确认**；若 App 不接受地址或下载失败，图片可能不显示，可以停用模块回退。
- 不更改播放权限、账户地区、代理策略或 Apple 响应的其它字段。模块参数缺失或设为 `off` 时不发起 TMDB 请求。

## 来源与致谢

[<img alt="TMDB" width="100" src="https://www.themoviedb.org/assets/2/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg">](https://www.themoviedb.org/)

This product uses the TMDB API but is not endorsed or certified by TMDB.

请遵守 [TMDB 使用与署名要求](https://developer.themoviedb.org/docs/faq)，免费开发者 API 仅限符合条件的非商业使用，商业使用需另获许可。
