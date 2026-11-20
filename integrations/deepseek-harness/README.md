# ClipForge 电商 / 时尚广告 · DeepSeek Harness 插件 0.6.0

商品链接 → 抓取当前商品图（含 TikTok Security Check 反爬的 cookie 会话穿透）→ Xcoder 逐图分析 → 固定主播与商品款式 → 单一近景时间轴及原文对白 → Xcoder 评审 → 原生有声 UGC → ClipForge 密集质检（身份逐帧稳定 + 握持连续 + 物理/自然规律：动作自然速度、无悬空、链条肩带平滑垂坠、身体转身不突变）、合成与交付检查。

口播由视频中的人物直接完成，要求嘴型同步，禁止用 TTS 或后期旁白替代。成片默认烧录 creator-yellow 原生字幕，无背景音乐、无广告贴片；`postprocess` 可重烧或调整字幕、追加配乐，保留人物原声及原片。

## 安装（自包含）

需要 Node 22+、DeepSeek Harness Cordis 4，以及系统 PATH 里的 `ffmpeg`/`ffprobe`（合成与抽帧用）。**插件包已内置 ClipForge 后端**（`.next` standalone + 依赖 + 迁移 SQL）：配置的 `baseUrl` 不可达时，插件自动在空闲端口启动内置后端，数据落在 `~/.dsh/clipforge-backend/data`，无需另装或另起服务。

```sh
dsh plugin --profile web add -w /绝对路径/dsh-clipforge-commerce-0.6.0.tgz
```

重新加载 profile 后注册 5 个工具：`clipforge_commerce_create`、`status`、`resume`、`postprocess`、`doctor`（后四个同样带 `clipforge_commerce_` 前缀）。`doctor` 会报告后端是 existing 还是 bundled 自动拉起、ffmpeg 是否可用、模型是否可用。

## 配置

配置台的 **广告模式** 可选择 **电商广告**（`commerce`，默认）或 **时尚广告**（`fashion`）。保存配置后，新建任务使用所选模式；已准备任务恢复时保持原模式。单次 `create` 可用 `adMode` 覆盖配置，环境变量为 `CLIPFORGE_AD_MODE`。

时尚模式参考街头时装影像：自然光和建筑肌理、克制表演、全身与材质细节、同构图匹配剪辑、前景手势与镜头互动。根据当前商品设计一个视觉趣味点，不套用口播、痛点话术或催单结尾。默认无对白、无旁白、无字幕，可生成节奏配乐与动作音效；支持6–30秒，默认15秒。只使用真实商品款式，参考图编号保持上传顺序。用户的本地参考视频用于风格提炼，不会伪装成已上传的 Video N 引用。

两种模式都输出官方 Wan 3.0 结构：精简总述和参考引用 → `Shot N (00:00-00:03)` → `Style and mood` → `Negative prompt list`。每镜2–5秒、时间连续；逐图分析保存在 plan 中，不灌入最终提示词。规范：https://www.alibabacloud.com/help/en/model-studio/wan3-video-generation-prompt-guide

- `baseUrl`：ClipForge 后端，默认 `http://127.0.0.1:3000`。不可达时自动用内置后端拉起（见安装），无需手填端口。
- `xcoderBaseUrl`：`https://xmodels.ai/api/coder/v1`；`xcoderModel`：`Xmodel-LLM-coder1.0`。
- `envFile`：默认 `~/.dsh/.env`，`apiKeyEnv`：`XMODELS_API_KEY`。
- `videoProvider`：`alibaba`；`videoModel`：`wan3.0-video-prime`。
- `videoBaseUrl`：`https://dashscope-intl.aliyuncs.com/api/v1`，只使用国际端点。
- `videoEnvFile`：私有凭据文件；`videoApiKeyEnv`：`CLIPFORGE_VIDEO_API_KEY`。
- `videoOptionsJson`：`{"resolution":"720P","audioEnabled":true}`。
- `videoGenerationEnabled`：默认 **false**，create/resume 都不能提交视频模型请求。
- `jobsDir`：任务记录存储目录。

密钥文件只读取变量，不执行；建议权限 600，包内不包含密钥。所有分析、脚本、评审 LLM 使用 Xcoder；关闭 Wan 自动提示词扩写。

## 准备与生成

`create` 必须传 `url`、唯一 `requestId`，可选 `durationSec`（15–30，默认30）、`language`（默认th-TH）、`requirements`、`packagingLock`。

`presenterReferenceId` 是抓取图集的 1 起始编号，锁定这张图中的人物脸、头发、服装与配饰；`productReferenceId` 默认同一张图，锁定她展示的颜色和花纹款式。编号以当前任务图集为准，不能把聊天图片编号当成图集编号。没有选参考人物时才使用默认人设。

例如 Wrangler 本次图集：`presenterReferenceId:3, productReferenceId:3`，锁定米色打结衬衫、蓝色牛仔裤女孩和她佩戴的豹纹包。返回逐图清单、完整时间段、泰语台词、人物商品硬锁以及可下载的 prompt/plan。

默认 `dryRun:true`。只有明确开启 `videoGenerationEnabled:true` 后，再显式 resume 已准备任务或 create 的 `dryRun:false` 才生成；本次保持关闭。整片使用同一次参考生成。电商口播必须带原生声音；时尚无对白脚本允许无音轨，显式对白仍要求原生声音。时长不符时合成报错。

`status` 查看进度。失败云任务禁止自动重提，避免重复计费。旧静物脚本禁止直接恢复为 UGC。done 才返回正式 videoUrl；needs_review 的 previewUrl 仅供人工检查。

## 成片后添加字幕、配乐

电商成片默认已烧录 creator-yellow 原生字幕（无需额外操作）。`clipforge_commerce_postprocess` 用于重烧或调整字幕、追加已上传的 `bgmPath:/api/files/...` 配乐：传 `jobId`、`subtitles`（布尔，默认沿用已烧录）以及可选 `bgmPath`。不再调用视频模型，不调用 TTS，保留原始 composition/video 地址。配乐低音量并在人声时压低。字幕按已审核脚本文字生成，必须与实际口播核对；目前没有逐字语音识别对齐，不能宣称自动字幕逐字精准。

实际人物相似度、商品文字保真、泰语流畅度与口型效果仍需要生成后人工验收；接口与脚本校验不代表实际画面效果已通过。

## 验证

`npm test` 覆盖原生 Cordis 注册/卸载、禁用生成防护、幂等、原生音轨请求、后期不重生成、质量阻断与凭据保护。

## 从源码打包

在仓库根目录运行 `pnpm build`、`node scripts/bundle-commerce-plugin.mjs`，然后在 `integrations/deepseek-harness` 运行 `npm ci`、`npm test`、`npm pack`。此脚本保留 Node ABI，不使用 Electron 的 standalone 打包脚本。打包目录不含本地凭据、用户数据或参考视频。
