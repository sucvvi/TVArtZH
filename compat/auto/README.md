# TVArtZH × TVKit 离线配对实验

这个测试版不替代稳定的 **TVArtZH 0.1.3 共存模块**。它将有权使用的本地素材目录自动按 **同一 Apple 作品 ID、同一图位、明确的图像语言** 配对，再生成 Surge 配置。不需要为每部作品手写一条 Surge 规则；但没有获准的全量数据来源时，不会自动扫描 Apple，也不是全库中文封面。

## 测试内容

- **片名图（透明标题 Logo）**：沿用稳定版 5 部作品的已核验官方英文→繁中素材。
- **竖版海报（2:3 的画面与片名一体的正式封面）**：实验收录 1 部《君主計畫》。在 Apple TV 官方[新加坡](https://tv.apple.com/sg/room/apple-tv/edt.item.690d376a-3d01-4c9f-825e-79e3f8ba78ea)及[台湾](https://tv.apple.com/tw/room/apple-tv/edt.item.690d376a-3d01-4c9f-825e-79e3f8ba78ea?l=zh)公开目录，确认同一节目卡片指向相同作品 ID，两边都是 2:3 海报，已核验英文／繁中实际像素。
- 竖版规则只在《君主計畫》**原生详情**中匹配已核验英文资产、已知海报字段及对应 2:3 模板或尺寸。公开网页卡片结构不等于 Apple TV App 原生详情；是否显示要用 App 实测。首页、频道、搜索卡片、背景、播放权利都不在范围内。不把不同图位互换。
- Surge 配置只含 [Body Rewrite](https://manual.nssurge.com/http/body-rewrite.html) 和[静态信息面板](https://manual.nssurge.com/tools/panel.html)。原有 TVKit 响应脚本仍可执行；没有新增脚本、主机、鉴权、远程查询或提交日志。面板不会记录本次是否命中。

## 安装和回退

保留正常工作的 iRingo TVKit。若要试用，停用稳定共存版和普通 TVArtZH，只启用此实验模块，重新打开 Apple TV App 的《君主計畫》详情。若没有新的详情响应、原生图位不出现、图片被 App 缓存、或临时关停了 HTTPS 正文处理，保留原图。停用此模块并恢复稳定共存版即可回退。

Surge 的正文替换需 iOS 5.10.0+／Mac 5.6.0+，信息面板在 iOS 的策略选择页（需符合面板订阅条件）或 Mac 的 Panels 菜单（Mac 5.7.5+）。iOS 响应超过 1 MB、Mac 超过 10 MB 时，Surge 保留原正文。兼容性已通过离线模拟验证，未跑真实 Apple TV App 详情页。

## 批量导入（完全离线）

输入采用本项目规范的 JSON。结构可参考 evidence.json：根对象 schema=1，artwork 是数组，每项包括作品 id、类型、片名、图位、地区、独立的图片语言、证据类型、来源、图像资产 ID 和实际宽高。工具只有本地文件输入，不读取 Apple 帐号、云盘、播放数据、客户端日志，也不发出外部请求。

每条素材的语言必须来自可核验的画面观察，或来自获准数据中明确标注的**图像语言**字段。翻译后的网页标题、不同文件 ID、国别或界面语言本身均不能证明图片为中文；未经确认的语言跳过。不同作品、尺寸/图位不合、同一图位多个素材无法区分、重复匹配造成跨作品串图时也跳过。规则默认只配对 SG 英文和 TW 繁中，并只接受本实验识别的短 Apple CDN 资产 ID；不是 Apple 原始导出的通用解析器。

    node build.cjs --report 已获准素材.json
    node build.cjs --import 已获准素材.json My.TVArtZH.AutoBeta.sgmodule
    node build.cjs --check
    node --test verify.cjs

批次最多 300 条已核验规则；更大的本地目录可以分批，不会静默丢条目。输出新文件，不覆盖既有配置。不应分享未经授权的上游数据或把 Apple 图片打进安装文件。

若之后能依法使用 [Apple TV Feed](https://developer.apple.com/documentation/appletvfeed) 的授权导出，可先在本地转换为此输入格式。Apple 文档区分 portrait poster 和 16:9 coverArt；这版没有直接读取原始 Apple Feed（它的导出为 Parquet，部分资产使用层级 CDN 路径），也不要求用户提供 Apple 凭据。能扩大到多少作品，取决于授权数据和真实 App 的实际字段。不要把准备好的本地自动配对工具理解为目前已有的 Apple 全库自动查询。

开发者可将 TVKIT_RELEASE_DIR 指向官方 TVKit v4.0.0 的响应脚本目录，额外跑真实发布字节在模拟 Surge 环境中的兼容性用例。Apple 公开图片及原始页面不在模块、证据目录或测试包中。
