![Xdesign](banner.zh.jpg)

在 DeepSeek Harness 里，给一个商品链接、几张商品图或一个公开网页链接，直接生成带货短视频或网页宣传视频。成片为 720P，支持 56 种语言和带字幕输出（网页推广模式无口播与字幕）。

## 广告模式（五种）

| 模式 | 做什么 | 时长 |
| --- | --- | --- |
| 电商口播 | 主播手持商品讲解卖点，原生口型 | 15–30 秒 |
| 时尚广告 | 街头时装构图、材质特写，无口播 | 6–30 秒 |
| 复刻爆款 | 按参考视频的场景、光线和机位，用新的商品和人物重拍 | 6–120 秒 |
| 网页推广 | 给出公开网页链接，完成来源分类与简报、素材采集、3 个创意概念三选一、定时分镜，再由视频生成模型生成宣传视频 | 6–30 秒 |
| 转场 show | 把 2–9 条已有短视频编排成转场合辑，不调用生成模型 | 每条 2–10 秒 |

各模式的成片示例见本页底部的「效果展示」，鼠标悬停即可播放。

## UI Design 模式

插件同时提供独立的 UI Design 资料库与方案工具（与视频模式相互独立，不调用生图/生视频模型）：14 个组件/代码来源、17 个灵感站、16 个 UI 能力、24 张风格卡、10 套复用配方，可检索选型并生成 `DESIGN.md`。先加载 `ui-design-principles`（设计原则与预检闸门），再用 `ui-component-library`（组件、配方与 CLI）和 `ui-design-style-library`（风格与灵感）。从 `xdesign_ui_design action=route` 或 `ui-catalog.mjs route` 开始；`sources / capabilities / search / brief / plan / gate` 保留作查库、通用选型与预检。

升级中的工作流：

1. **确认模式与范围。** 明确的复刻或原创意图自动路由；「参考但不要复刻」走创新，确有冲突时返回 `confirm-mode`。两种模式未指定范围均返回 `confirm-scope`，适用的既有契约可提供已确认范围。
2. **复刻：先确认，后取证。** `confirm-work` 展示具体作品而不是来源目录；`both` 须分别确认站级骨架与组件参考。用户确认后才回传作品 ID 和 `selectionKey`。`reference-evidence` 返回 `referenceKey` 与证据样例或指引，后续带两个 key 提交参考 `evidence` 数组；可追加同格式的 `implementation` 数组，对照每个作品 1440px 和 375px 的同视口、同状态测量。`verification` 的 `pass` / `fail` / `unverified` 与方案预检分开；通过不代表像素或无障碍达标。
3. **创新：让跨领域参考服务于任务。** `design-directions` 返回具体作品，宿主提供两条不同的原创方向、所选索引 `0` 或 `1` 与推荐理由。每条方向从至少两个行业借鉴，并写清观察、任务、改造和验收；`both` 的每条方向都引用组件和站点作品。方案返回 v2 `designContract`；通过 `contract` + `pages` 续作，可用 `bindings` 将规划组件登记为已有路径绑定，沿用主套件、变体与 token，不在续作中安装依赖。

设计原则：完整页面、字体排版、多表格与基础控件走同一设计系统（`strict`）；仅 `extendable` 配方允许最多 1 个标记 `supplement: true` 的外部单件补充，且映射项目 token。参考链接不授予素材或代码的复用权；复刻仅对已确认且获准的设计范围取证，使用项目自有品牌内容，不直接抓取未获许可的素材。工具不会自动爬取、安装浏览器、付费或改写目标项目。CLI 参数及示例见仓库 `docs/ui-design-mode.md`。

组件库同时集成已核实的官方接入渠道（`sources.json` 的 `official` 字段）：shadcn/ui、HeroUI、React Bits、Libraries.dev、Animate UI、BoardUI 有独立官方 skill；beUI、Watermelon、Magic UI、Aceternity、Kokonut、Tailark、21st.dev 提供官方 MCP/CLI/registry；Bencho 与 Kokonut 的 skill 随 MCP 提供；Watermelon、Magic UI、Aceternity、Tailark 未核实到独立官方 skill，沿用 shadcn skill/MCP/registry。`show` / `brief` / `plan` 与生成的 `DESIGN.md` 会列出可执行命令与文档；付费或需登录的官方渠道先展示费用与配置影响并等待确认。17 个灵感站仅 Mobbin 核实到官方 MCP，其余为人工参考入口。

## 安装

1. 打开 Harness 的「插件」页，点「添加插件」。
2. 输入安装包地址并确认：`https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/releases/latest/download/dsh-commerce-plugin-universal.tgz`。

安装包只含插件代码与清单；FFmpeg 和图片处理组件按当前系统在首次使用时下载并校验（约 47–66 MB，之后复用缓存），不需要手动安装。

## 使用命令行安装

按包名从插件源安装最新版本：

```sh
dsh plugin --profile web add dsh-xdesign-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

## 更新

- **在 Harness 里**：打开「插件」页本插件的详情页，在底部「版本」一栏点「更新」。
- **用命令行**：再运行一次安装命令，就会换成最新版本：

```sh
dsh plugin --profile web add dsh-xdesign-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

更新时会先下载并校验新版本的安装包，期间可以照常使用。不要重复添加同一个安装包地址来更新：部分版本的 Harness 会报「无法从依赖变更中确定安装了哪一个包」；遇到这个提示，先卸载本插件再重新安装，或改用上面的「更新」按钮。

## 使用

1. 在左侧「Xdesign」的「创作方向」里选择「UI 设计」或「广告模式」；广告模式下再选择具体模式、语言、主播性别、时长和字幕。选择 UI 设计后，直接在对话中描述页面或组件需求即可。
2. 在对话里提供商品链接或公开网页链接（网页推广模式），或上传商品图和人物参考图。
3. 每一笔付费生成（生图、视频；网页推广仅有视频生成）开始前都会先列出模型、用途和费用，确认后才执行。

任务进度在右侧「制作进度」里查看，成片和质检报告在对话中交付。默认不加背景音乐和字幕。

网页推广模式只接受公开网页链接（不会抓取内网或本机地址），流程为 URL → 来源分类/简报 → 素材采集 → 创意概念（3 选 1）→ 定时分镜 → 视频生成：通过 `xdesign-web-promote` skill 先判断产品真实使用场景与价值，采集目标网页实时截图与网站品牌素材（截图固定为 `[Image 1]`），由模型提出 3 个原创且机制差异明显的视频概念并经闸门择优 1 个，写成带转场与切点的定时分镜，最后编译成 wan3 五段式提示词交给视频生成模型。界面内的产品画面保持正向可读、原始布局比例和真实全视口尺度，像真实整屏应用一样铺满设备屏幕，不拉伸、不局部放大或缩成悬浮小图。该模式不使用主播、口播、字幕、参考图精修或图片翻译；官方任务流不再生成宣传海报，仅视频生成提交前需逐笔确认付费。另行制作宣传图/海报时，使用 `web-promote-image-styles` 风格库（100 张风格卡、10 个分组，`pick` 保证多样、`compose` 生成 200 字以内提示词）并配合 `web-promote-image-physics` 预检。

## 配置

在「Xdesign」面板填写模型和接口信息，或写入本机 `.env`（`XDESIGN_ENV_FILE` 可指定路径）。模型名称、接口地址和参数都可以自定义，不绑定某一家服务商。密钥只保存在本机，不随插件分发。界面支持简体中文、繁體中文、English、日本語、한국어、Español、Français、Deutsch、Português、Русский、Italiano、العربية、हिन्दी、ไทย、Tiếng Việt、Bahasa Indonesia、Türkçe 共 17 种常用语言，默认跟随 Harness 语言，也可以在面板的「界面语言」里手动切换；插件详情页也会随所选界面语言切换。

| 用途 | 面板字段 / 环境变量前缀 |
| --- | --- |
| 脚本、审核、分析 | `llm*` / `XDESIGN_LLM_*` |
| 图片翻译 | `XDESIGN_TRANSLATION_*` |
| 图片生成 / 参考图精修 | `XDESIGN_IMAGE_*` |
| 视频 | `XDESIGN_VIDEO_*` |

运行环境：Node 22 及以上；Windows x64、macOS（Intel / Apple 芯片）、Linux x64 / arm64。
