# Apple TV 封面定位 · 只读诊断

用来定位 Apple TV 标签 **Must-See Hits** 一栏里《君主計畫》的竖版封面。它**不换图**，不查 TMDB，不访问第三方接口，只识别已有的 Apple TV 频道响应。网页上已确认的素材与 App 实际展示可以不同，所以候选不是本次成功换图。

1. 暂停 iRingo TVKit、普通 TVArtZH 和其它 TVArtZH 实验版，只安装并启用 [TVArtZH.CardLocator.sgmodule](https://raw.githubusercontent.com/sucvvi/TVArtZH/main/compat/card-locator/TVArtZH.CardLocator.sgmodule)。Surge 对一个响应只执行第一个匹配的脚本；这一步只用于诊断，不代表不能在以后做共存的静态规则。
2. 退出 Apple TV App 再打开，点底部 **Apple TV** 标签，不要进单部剧详情。在 iPhone 的 Surge **策略选择页**打开「Apple TV 封面定位」，刷新卡片。Mac 可在菜单栏的面板子菜单查看。
3. 仅发送卡片的**状态首行与素材 ID**（只有发现明确候选时才有 ID）。若没有候选，只发状态，不需要分享日志、Apple/TMDB 凭据、截图里的其它信息、请求地址或响应内容。
4. 测完即停用诊断模块，恢复原来的 TVKit 及共存版即可。若禁用 TVKit 后列表有变化，诊断结果不能代表原来 TVKit 开启时的版面。

模块只检查之前观察到的 Apple TV 官方频道路径和已核验的栏目标识，不匹配其它栏目请求、任意作品、图片 CDN 或播放请求。它沿用原插件已有的 Apple 目录解密主机，不增加其它主机，不更改 HTTPS 信任，不绕过证书校验。只接受相同卡片上明确的作品 ID 与 2:3 Apple CDN 图位；有歧义时不猜。没有新记录也可能是 App 缓存、原生构造不同、频道响应太大或被其它脚本先处理；不保证原生数据会有公开网页所见的形状。

[Surge 响应脚本顺序](https://manual.nssurge.com/scripting/overview.html) · [Surge 信息面板](https://manual.nssurge.com/tools/panel.html)
