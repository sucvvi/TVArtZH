# TVArtZH × TVKit 共存测试

[Surge 模块下载](https://raw.githubusercontent.com/sucvvi/TVArtZH/main/compat/TVArtZH.TVKit.sgmodule)

1. 保留并启用现有的 [NSRingo / iRingo TVKit](https://nsringo.github.io/guide/apple-tv.html)，停用原来的「Apple TV 中文封面」普通模块。
2. 在 Surge 的「模块 → 从 URL 安装」添加「Apple TV 中文片名图 · TVKit 共存测试」。无需更改 TVKit 设置，也不需要密钥。
3. 重新打开《MONARCH》详情页，确认确实拉了新详情，再对比顶部片名 Logo。此版本没有普通版的状态卡；看实际图和 Surge 最近请求即可。回退时停用共存模块即可，TVKit 仍保留。

## 范围与限制

- 只对《MONARCH》这部剧的详情响应关联的已核实 Apple 原版英文标题 Logo 做精确替换，使用苹果官方台湾页确有繁中内容的 Logo。不会替换背景、海报、其他影片、简介和播放字段。
- Surge 的 [Body Rewrite](https://manual.nssurge.com/http/body-rewrite.html#interaction-with-scripts) 会先于响应脚本处理；TVKit 仍按自己的方式工作。共存模块没有 JS，没有额外的目录/TMDB 查询，不包含 TVKit 代码，不新增 MITM 主机，不修改账号、代理策略或播放权限。依赖 TVKit 已有的 HTTPS 解密设置。
- 需要 Surge iOS 5.10.0+ 或 macOS 5.6.0+。iOS 超过 1 MB、macOS 超过 10 MB 的响应不被改写。若 Apple 换了原图地址、字段或数据格式，模块会保留原图。
- 已用公开素材和离线样例核对；当前未在 Surge 真机确认两者合用后的界面与图片表现。未打包 Apple 海报或 Logo 原图。
