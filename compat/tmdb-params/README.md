# Apple TV：TMDB 参数直填独立测试

在 Surge 安装模块链接、填自己的 TMDB 读取令牌即可，不需要下载工具或运行命令。本版只测试《君主計畫》详情中的指定竖版海报，不替换首页海报、片名 Logo 或其他作品，也不与 TVKit 叠加使用。

## 安装或更新

- **已经安装参数版**：在 Surge 模块列表直接更新原模块，确认版本是 **0.1.7-tmdb-params.1**；无需新装，不要再次添加同一链接。模块名和 `TMDBToken` 参数名未改；如 Surge 提示，请核对原参数，不要分享令牌。
- **首次安装**：从 URL 安装 [TVArtZH.TMDB.sgmodule](https://raw.githubusercontent.com/sucvvi/TVArtZH/main/compat/tmdb-params/TVArtZH.TMDB.sgmodule)。在本模块参数中将 **TMDBToken** 从 `off` 改为个人 TMDB API **Read Access Token** 原值，不加 `Bearer`。Surge 会保存参数并可能随配置同步，请勿分享参数截图、配置或令牌。
- **试用时**：暂时停用 **iRingo TVKit** 和其他 TVArtZH 版本。Surge 对同一 HTTP 响应只执行第一个匹配的脚本；本模块启用但参数为 `off` 时依然注册该脚本。回退时停用这个模块，再重新启用原 TVKit 与原共存版。稳定共存模块和安装地址不变。

[Surge 模块参数](https://manual.nssurge.com/profile/module.html) · [响应脚本顺序](https://manual.nssurge.com/scripting/overview.html)

## 看诊断面板

1. 更新后重新打开 Apple TV App 的《君主計畫》详情。在 iPhone 的 Surge **策略选择页**找「TMDB 海报诊断 · 0.1.7」，点刷新；Mac 在菜单栏的「面板」子菜单。
2. 看「最近详情」是否更新。若不会更新，本模块没收到新的匹配详情，或还在使用缓存、其它匹配脚本先运行。先确认只启用了这个测试模块，再退出 Apple TV App 后重进详情。
3. **只发卡片里显示的状态和时间**，也可以只截这张卡片。不要发令牌、模块参数、请求日志或响应正文。面板只读本地的状态类别、设备时间和可选的 TMDB HTTP 状态码，不联网，也没有令牌。
4. 「已写入」只表示模块将候选海报地址放入了详情响应，**不代表 App 已接受并显示**。若显示「未看到匹配的竖版图位」，没有发起 TMDB 查询；若提示 TMDB 查找或取图失败，按卡片提示区分鉴权、限流或未找到中文海报。

[Surge 信息面板](https://manual.nssurge.com/tools/panel.html) 在 iOS 上受订阅条件限制；Mac 面板需要 Surge 5.7.5+。面板不可见时，不等于模块的改图功能不可用。

## 数据和范围

- 仅对已核验的同一作品详情和竖版图位尝试换图。默认参数 `off` 不联网；未匹配或失败时保持原响应。中文语言标记不区分简繁，也不是对画面文字的逐字核对。
- 只有个人 TMDB 令牌才会出现在 TMDB API 请求的鉴权头中，不向 TMDB 传递 Apple 请求头、凭据、用户日志或响应正文。脚本不记录令牌；本地诊断不保存图像、片名、URL 或账户。GitHub 模块安装和脚本地址不含令牌。
- 如果 App 加载海报，TMDB CDN 会看到客户端 IP 和图片路径。若 App 不接受地址或下载失败，图片可能不显示；可停用模块 回退。既有 HTTPS 正文处理配置无需加其他主机，不修改账号、地区、代理策略或播放权限。

## 来源与致谢

[<img alt="TMDB" width="100" src="https://www.themoviedb.org/assets/2/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg">](https://www.themoviedb.org/)

This product uses the TMDB API but is not endorsed or certified by TMDB.

请遵守 [TMDB 使用与署名要求](https://developer.themoviedb.org/docs/faq)，符合条件的非商业用法可用开发者 API；商用需另获许可。
