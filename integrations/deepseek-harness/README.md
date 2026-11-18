# ClipForge 第一人称口播 · DeepSeek Harness 插件 0.2.0

商品链接 → 抓取当前商品图 → Xcoder 逐图分析 → 固定主播与商品款式 → 时间轴及原文对白 → Xcoder 评审 → 原生有声 UGC → ClipForge 素材质检、合成与交付检查。

口播由视频中的人物直接完成，要求嘴型同步，禁止用 TTS 或后期旁白替代。原片不带字幕、背景音乐或广告贴片。完成后可选追加字幕、配乐，保留人物原声及原片。

## 安装

需要 Node 22+、DeepSeek Harness Cordis 4，以及本仓库这一版 ClipForge 后端（含 `/api/llm/ugc-plan` 与原生音轨合成支持）。插件包不包含后端或 FFmpeg，不能配合未升级后端运行。

```sh
dsh plugin --profile web add -w /绝对路径/dsh-clipforge-commerce-0.2.0.tgz
```

重新加载 profile 后注册 5 个工具：`clipforge_commerce_create`、`status`、`resume`、`postprocess`、`doctor`（后四个同样带 `clipforge_commerce_` 前缀）。

## 配置

- `baseUrl`：本机服务 `http://127.0.0.1:3017`。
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

默认 `dryRun:true`。只有明确开启 `videoGenerationEnabled:true` 后，再显式 resume 已准备任务或 create 的 `dryRun:false` 才生成；本次保持关闭。整片使用同一次原生有声参考生成，不使用产品静物首帧代替主播；没有声音或时长不符时合成报错，禁止退化成幻灯片。

`status` 查看进度。失败云任务禁止自动重提，避免重复计费。旧静物脚本禁止直接恢复为 UGC。done 才返回正式 videoUrl；needs_review 的 previewUrl 仅供人工检查。

## 成片后添加字幕、配乐

调用 `clipforge_commerce_postprocess`，传 `jobId`、`subtitles:true`（可选）以及已上传的 `bgmPath:/api/files/...`（可选）。不再调用视频模型，不调用 TTS，保留原始 composition/video 地址。配乐低音量并在人声时压低。字幕按已审核脚本文字生成，必须与实际口播核对；目前没有逐字语音识别对齐，不能宣称自动字幕逐字精准。

实际人物相似度、商品文字保真、泰语流畅度与口型效果仍需要生成后人工验收；接口与脚本校验不代表实际画面效果已通过。

## 验证

`npm test` 覆盖原生 Cordis 注册/卸载、禁用生成防护、幂等、原生音轨请求、后期不重生成、质量阻断与凭据保护。
