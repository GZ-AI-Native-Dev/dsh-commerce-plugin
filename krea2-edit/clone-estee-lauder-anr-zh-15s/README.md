# Estée Lauder ANR 15s 中文复刻任务（插件 0.8.43 · 复刻/motion）

## v2（当前交付，替代 v1）

v1 的场景没复刻上：motion 模式不上传原片，场景全靠我写的 `environment`，而那段文字沿用了上一单的「木纹墙 + 浴缸」描述——模型就照着画了。

v2 的做法：
- `inputs/scene-plate-9.4s.jpg`：ffmpeg 抽原片 9.4s 静帧，人脸与旧香水/面霜模糊后作为 **[Image 3]「仅环境」参考**传入；
- 场景文字按静帧逐项重写，并显式排除浴缸/龙头/花洒/马桶/洗手盆/木纹墙/木门；
- 5 镜拆分，旋盖单独一镜（修 v1 的瓶盖/滴管重复）；
- 机位要求锁死胸上近景、不推拉、不露脚。

- **成片：`outputs/clone-estee-lauder-anr-zh-15s-v2.mp4`**（15.0s / 832×1108 / 30fps，SHA-256 `732df34…`）
- 台词：5 句全部命中、顺序正确，全片完整率/纯净率 1.00。
- 场景：白墙白顶 + 三筒灯 + 白框小窗 + 浅米色砖 + 白门黑合页 + 白台面，均与原片一致；静帧的人物/睡袍/旧商品未串入。
- **遗留问题**：未使用的第二瓶盖态不稳定（0.5–2s 透明小盖 → 4.5–12.1s 敞口 → 13s 后金色环+白色滴管球）；首镜仍有轻微推近、前景区瓶身偏大。详见 `outputs/visual-review-v2.json`。

## v1（已由 v2 取代）

## 输入 `inputs/`

- `character-turnaround.png`：Image 1，目标人物、发型与整套穿搭（多视图=同一个人）。
- `product-duo.webp`：Image 2，两瓶小棕瓶的结构、琥珀玻璃、金色环、白色滴管球与标签。
- `reference-14.9s.mp4`：原片前 14.9s（流复制）。只用于本地目检浴室场景/陈设/光线与机位语言；motion 模式**未上传**给视频模型。
- `manifest.json`：采用范围、SHA-256 与实测数据。

## 场景与台词 `scene-and-script/`

- `scene.json`：目检后手写的四镜精华演示、物理约束、跨切点状态锁与转场。
- `script.json`：逐镜中文口播原文。
- `bounds.json`：自定边界 `[0, 3.5, 7.0, 10.6, 15.0]`。

## 输出 `outputs/`

- **`clone-estee-lauder-anr-zh-15s-v1.mp4`：成片（15.0s 画面 / 15.02s 音轨，832×1108，30fps，中文原生口播）。**
- `wan3-raw-untouched.mp4`：Wan3 原始返回，与成片 SHA-256 完全相同（未调色、未缩放、未重编码）。
- `final-prompt.txt`、`*.reproduction.json`：提交提示词与复现留痕。
- `quality-report.json`、`dialogue-report.json`、`speech-budget.json`、`visual-review.json`：质检与目检结论。
- `qc-frames/`、`transition-review/`：抽检帧与三处切点的前后帧。
- `plugin-jobs/estee-anr-zh-15s-motion-20261130c/`：插件任务回执相关文件。

## 生成与验收

- 模式：插件「复刻爆款视频 / motion」（规则 24）：原片只提供场景、陈设、光线、景别机位语言、总时长；演示流程按小棕瓶真实用法重写，不继承原片动作链、内容物、嘴型、语速与切点。
- 模型：`wan3.0-video-prime`；720P、3:4（跟随原片画幅）、`audio:true`、`prompt_extend:false`、15 秒；单次整片生成。
- 视频任务 ID：`19f911da-cbfc-48ea-b360-826ac3409533`。
- 提示词闸门：`gate-video-prompt.mjs --strict --wan3pe --lipsync --single-person` PASS；台词语检 `gate-dialogue.mjs` 全片完整率/纯净率 1.00 PASS。
- **已知问题（已如实保留成片）**：
  1. 第 3 镜内 8.8–9.6s：放下的瓶子在滴管仍握在手里时已呈盖好状态，随后散落的滴管消失，出现「两瓶+一支滴管=三个瓶盖」的物理连续性错误。
  2. 第 1 镜开场比计划更宽（全身/脚入画），并在镜内推近到胸上，与「固定胸上中近景」的计划及原片机位语言有偏差。
- 色调用 Wan3 原片，未调色；raw 与成片字节一致。

## 插件修复（本次顺带修掉，未改版本号）

0.8.43 复刻/motion 偶发失败：wan3-pe 优化器把 `[Transitions & Cuts]` 放到 `[Negative Prompts]` 之后时，原有的「约束段补回」正则会一路吞到转场段，整段删掉负向清单（实测 0 切点 + 缺负面词），并把搬进约束段的物理条款一起删除。

已在 `native-engine.mjs`（源码）与已安装的 `engine.mjs` 中修复：
- 优化后先把转场段移回负向段之前；
- 约束段/转场段按「下一段标题」截取，不再跨段吞内容；
- 约束段补回后，若物理条款缺失，按本商品 `physics` 补回，不再回落到「打包盒/棉纸」通用兜底词；
- 顺带修正 `buildSingleGenPrompt` 里未插值的 `${ID}` 字面量（源码 `replicate-live.mjs` 同步修正）。

未重新打包 tgz，安装包版本仍为 0.8.43；需正式发布时再重建 universal 包。

## 调用记录

- Wan3 视频生成：**1 次**（15 秒），付费前经用户明确同意，插件审批记录 `video:fbca7656…`。
- 文本模型（Xcoder1.0）：3 次响应（商品事实、角色设定、wan3-pe 优化），非付费审批项。
- 供应商未提供可核实单价，费用以供应商回执为准。