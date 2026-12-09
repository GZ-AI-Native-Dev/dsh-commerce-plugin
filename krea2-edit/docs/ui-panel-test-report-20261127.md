# ClipForge 新面板控件实测与修复报告（0.8.35，2026-11-27）

范围：`clipforge/integrations/deepseek-harness/client.js` 新面板（截图同款）。  
约束：**未发起任何付费请求**；下游用 stub engine / stub fetch / 本地 whisper + ffmpeg 验证。  
测试：`node --test test/client.test.mjs test/jobs.test.mjs test/replicate-motion.test.mjs test/transitions.test.mjs` → **64/64 通过**。  
真实字幕链路：用已完成任务的 native 视频跑 `postprocess(subtitles:true)`，本地 ASR + ffmpeg 实际烧录并人工看帧（无付费）。

## 结论

- 面板参数、模式切换、保存/重置、只读禁用、时长范围、复刻固定项：**真实有效**。
- **成片字幕已改为自动烧录**：commerce/fashion 选择字幕后，生成完成自动产出带字幕版本；时间轴用本地 whisper 逐句对齐，字体为 Noto Sans CJK SC 9 号白字黑边，底部居中，已明显小于原来的大字号。复刻模式仍固定无字幕。
- **视频分辨率已改为面板优先**：面板选择覆盖运行环境 `CLIPFORGE_VIDEO_OPTIONS.resolution`；commerce/fashion/replicate 均按面板值提交（默认 720P）。
- 参考图精修/返修：真实控制 `imageRefinement.enabled` 与 `reviewRetries`；开启会产生付费图像编辑（本测试只用 stub）。
- 图片文字翻译/地域：选择真实写入配置；当前环境已配置 `qwen-mt-image-2.0`（DashScope 国际站，key 来自 DASHSCOPE_API_KEY），profile 里保存的是 `off`；面板选 `auto`/`required` 即会启用。`必须翻译` 在服务未配置时直接报错，`自动` 未配置时保留原图。未发起付费翻译请求。

## 控件逐项

| 控件 | 结果 | 说明 |
|---|---|---|
| 广告模式 | ✅ | 三种模式分流、默认时长/字幕、复刻专属行 |
| 广告语言 | ✅ | 写入 job.input，进入脚本/口播/字幕 |
| 主播性别 | ✅（有条件） | 有角色参考图时以图为准；复刻置灰 |
| 广告时长 | ✅ | 电商 15–30、时尚 6–30、复刻 6–120；复刻实际时长跟随参考片 |
| 成片字幕 | ✅ 自动烧录 | commerce/fashion 有口播时生成后自动烧录；复刻固定关闭 |
| 音色与语速 | ✅（commerce/fashion） | 进入口播提示词；复刻置灰 |
| 主播与场景 | ✅（commerce/fashion） | 进入提示词；复刻置灰 |
| 复刻工作流 | ✅ | motion / reference_video |
| 爆款模板 | ✅（需 OpenMotion） | 模板 ID 写入任务；列表需 `/api/templates` |
| 参考视频链接 | ✅ | 与模板二选一 |
| 参考图精修 | ✅（commerce/fashion） | `on` → enabled，触发付费精修；复刻置灰 |
| 生成模式 | ✅ | prepare 只准备；generate+视频开启才提交 |
| 视频模型调用 | ✅ | 关闭不提交；开启可提交（计费） |
| 视频分辨率 | ✅ | 面板覆盖环境固定值；复刻也按面板值；默认 720P |
| 精修返修次数 | ✅（精修开启时） | 写入 `reviewRetries`；复刻置灰 |
| 提示词优化 | ✅ | 关闭跳过 wan3-pe 重整 |
| 创意补充 | ✅ | 进入各模式提示词 |
| 图片文字翻译 | ✅/有条件 | required 缺服务报错；auto 缺服务保留原图；配置后启用 |
| 翻译服务地域 | ✅/有条件 | 翻译启用时生效；复刻置灰 |
| 保存/重新载入 | ✅ | 修订号栅栏、冲突/失败不误报 |

## 本轮修复

1. 时尚时长下拉原来可选 31–120 秒，保存后 `resolveConfig` 直接报错；现限制 6–30。
2. 复刻字幕开关原来可保存 true 但提交强制 false；现置灰、固定关闭、保存层拦截。
3. 复刻无效控件（主播性别、时长、音色、主播与场景、参考图精修、精修返修、图片翻译）置灰并加说明。
4. 成片字幕改为生成后自动烧录；whisper-small 时间戳逐句对齐（失败回退分镜边界）；字号 9、Noto Sans CJK SC、白字黑边、底部居中。
5. 分辨率：`config.mjs` 用面板值覆盖 `video.options.resolution`；复刻提交也使用面板值；默认 720P。
6. 翻译：面板增加状态说明；required 缺服务报错、auto 缺服务保留原图；配置完整时启用。
7. 版本 0.8.34，准备在 `dist/` 打出 universal 包。

## 仍未闭环/需环境配合

- 翻译连接已存在：`.env` 配置了 `qwen-mt-image-2.0` + 国际站端点 + DASHSCOPE key；当前 profile 保存为 `off`。面板选 `auto`/`required` 后会启用；本轮只验证配置映射，未发起真实翻译付费请求。
- 计费闸门：`参考图精修` 与 `视频模型调用` 在 commerce/fashion 打开即视为授权，没有 replicate 那种逐次 `approvalId`；本轮未改计费策略。
- 模板弹窗的异步列表在离线 mock 中无法渲染；模板 ID 下游链路已通过，建议在有 OpenMotion 的 Harness 做一次浏览器 E2E。
- 字幕 ASR 依赖本地 whisper 模型缓存；首次运行需下载模型（免费），失败时回退分镜时间边界，仍会烧字幕。

## 复跑

```bash
cd /root/video-make/clipforge/integrations/deepseek-harness
node --test test/client.test.mjs test/jobs.test.mjs test/replicate-motion.test.mjs test/transitions.test.mjs
```

字幕实测产物：`/root/video-make/test6/jobs/commerce-cream-halter-20261127/final-*.mp4`（本地 ASR 对齐 0–4.05 / 4.07–10.05 / 10.07–15s，9 号字）。

0.8.35 额外修复：universal 包内 `transcribe-local.mjs` 通过 NODE_PATH 使用原生运行时 sharp，避免包内 sharp 平台不匹配导致 ASR 失败、字幕回退分镜时间；已在解包后的 0.8.35 包内重跑 postprocess 验证时间轴仍为 0–4.05 / 4.07–10.05 / 10.07–15s。

包：`/root/video-make/dist/dsh-clipforge-commerce-0.8.35-universal.tgz`（sha256 `a0bf3e5e…18c775`）。