<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

<!-- BEGIN:video-generation-rules -->
# 视频生成流水线强制规则（所有视频生成任务必须遵守）

1. **wan3 提示词必须经 wan3-pe skill 优化**：凡是模型 ID 匹配 `wan3.0-video*`（含 wan3.0-video-prime）的生成任务，提交前必须加载并严格执行 skill `wan3-pe`（规范副本：`/root/.config/opencode/skills/wan3-pe/SKILL.md`，项目原件 `/root/video-make/wan3-pe/SKILL.md`）。产出必须是其五段结构请求体；不得手工模仿结构、不得跳过 skill 直接写提示词。
2. **涉及分镜转场的任何视频模型必须经 ai-transition-prompts skill 优化**：凡是多分镜（≥2 个镜头节点）或含场景切换的视频生成任务，无论用什么模型（wan3、即梦、Veo、Seedance、Wan2.x、Kling 等），提交前必须加载并应用 skill `ai-transition-prompts`（规范副本：`/root/.config/opencode/skills/ai-transition-prompts/SKILL.md`，项目原件 `/root/video-make/AI分镜转场Skill_独立完整版 (1).txt`），为每个切点边界写明转场类型（图形/动作匹配、视线、遮挡、甩镜、声音 J-cut/L-cut、黑场、干净硬切）与切点条件，并落入请求体的 [转场与切点] 段。禁止只写「丝滑、电影级运镜」之类的空泛表述。
3. **提交前必须过提示词闸门**：任何视频提交脚本（test6/ 下及未来新增的生成脚本）在调用 API 前必须先运行 `node scripts/gate-video-prompt.mjs <prompt文件> [--strict]`，FAIL 时禁止提交。`--strict` 用于 wan3 口播广告类任务（要求四段齐全）。闸门失败的唯一修复方式是重新应用对应 skill，不得删除断言或绕过。
4. **精修图片模式的人工确认闸门**：凡启用精修图片模式、且精修后的图片将作为 wan3 输入参考图（`reference_image`）参与生成，精修完成后必须先把这批图（连同其作为图1/图2/…的角色与采用范围）提交客户确认；**未经客户明确确认，禁止直接进行视频生成**。客户确认是付费提交的前置硬闸门，与提示词闸门并列。
5. **计费确认（所有付费 API，逐次同意）**：任何计费 API 请求——包括但不限于生图、图像编辑/精修、图生视频(i2v)、参考生视频(r2v)、视频换脸/换头、wan3 及其他视频生成、以及任何按次/按量计费的模型调用——**每一次**发起前都必须先向用户明确请求并获得同意（说明模型、用途、提交次数与预估费用）；**未经用户明确同意，禁止发起任何付费请求**。一次失败不自动重提，先读 `message`/`error_message` 再决策；重试同样须重新征得同意。
6. **充分利用现有功能，不重复造轮子（全流程）**：动手写任何自定义脚本/实现之前，必须先确认 OpenMotion(hyperframes) 或 clipforge 引擎是否已提供该能力，能用原生就用原生——
   - **参考片分析**：`measure probe`（尺寸/帧率/时长，替代 ffprobe）、`measure cuts`（帧间差切点，替代 ffmpeg scene）、`measure look`（光线/环境指纹 warmth/contrast/saturation）、`audio`（节奏 onset/hits/loudness）、`measure frames`（分析概览图，替代 ffmpeg+PIL 接触表）、`measure face`（人脸检测+likeness，替代 cv2）。
   - **段内翻面/子切换检测**：`hyperframes measure events`（帧间差，翻面=最大幅度 change，给 onset+frames 跨度），**不要**自写 Python 帧差脚本；`measure cuts` 与 ffmpeg scene 分对慢旋转过渡都会漏。
   - **成片质检**：`hyperframes diff`（克隆 vs 参考逐帧 SSIM 保真评分，worst moments/cuts/时长/声画同步）+ `measure look` 对比（光线对齐 Δ）+ `measure frames`（成片视觉图），替代 ffmpeg+PIL 主观接触表。
   - **引擎 `engine.mjs`**：已有 `dataImage`（base64 参考图）、`replicateFidelity`、`sanitizeAuthoredFiles`、切点/冲击/色板实测等，优先复用而非另写。
   - **`scripts/` 既有脚本**：`gate-video-prompt.mjs`、`clone-ugc-mode.mjs` 等，能调用/扩展就不新造。
   现有能力确有缺口（缺参数/缺语义/无法覆盖）时才写自定义实现，且须注明「现有 X 不足因为 Y」。禁止在已有等价能力的情况下重写并行实现（2026-11-24 教训：自写 flipdetect.py 帧差脚本，而 `measure events` 已原生覆盖）。
7. **连贯成片 + 口播 + BGM + 无字幕（永久，适用于之后所有「复制爆款视频/复刻」任务）**：交付成片必须像 `krea2-edit/clone-unbox-necklace.mp4` 一样连贯——不频繁闪烁、不切换到其他场景；必须包含角色对产品的口播介绍（无声视频混入参考原声满足口播 + BGM）；必须有 BGM；不要任何字幕。成片须整片只出现用户指定的目标人物——**「一个人」= 画面仅一个人形**：分屏/多 panel 里即使复制同一人也算两个人形，违反约束（2026-11-24 教训：分屏参考被复刻成同人双 panel 被用户退回）；参考为分屏/多人时**必须降级为单人整幅**（已生成的分屏 raw 可裁单 panel  salvage），只复刻环境/光线/动作节奏/切点，不复刻多人构图；单人任务提示词必须过 `gate-video-prompt.mjs --single-person`（分屏/diptych/双panel 硬 FAIL）。防闪烁双防线必须执行：提示词层单一稳定状态 + 裁剪层 `measure events` 翻面检测（各段在其内部翻面前截断，接缝选内容状态最接近的帧对，保持干净硬切）。
8. **参考内容核验闸门（永久，2026-11-24 误读参考教训）**：写镜头表/提示词前，必须先抽参考片 ≥3 帧（10%/50%/90% 时长）目检确认：① 内容确为本任务商品/场景（文件名不可信，可能被其他任务覆盖）；② 构图（分屏/整幅/特写）；③ 环境（家居/棚拍/户外）与光线冷暖（`measure look` warmth>15 即暖光，禁止凭数值猜「偏冷」）；④ 参考原声口播讲的是哪个商品——**参考是其他商品广告时，其原声不得充当本品口播**（须用户决策：换参考 / TTS 口播走规则5计费确认 / 其他）。镜头表与提示词必须复刻目检到的环境/光线/动作，不得自行改成棚拍灰墙等默认场景；**构图复刻从属于规则7人数约束**（分屏/多人参考 → 单人整幅）。逐段生成时须在提示词锁定跨段连续状态（内容物/盖态/手持姿态/背景陈设），接缝两侧状态一致，禁止各段自带不同状态造成切点跳变。`scripts/clone-ugc-mode.mjs` 已内置 ref-check 抽帧步。
9. **调色增益上限 + 观感闸门（永久，2026-11-24 过增益毁画面教训）**：任何级化/调色 `eq` 增益上限 **contrast≤2.5、saturation≤4.0**，禁用 `vibrance`（放大平坦面 chroma 噪声成色斑）；逐段 brightness 归一 luma 后再上对比/饱和。装配前必须跑 `node scripts/gate-grade.mjs "<grade-vf>" <graded.mp4> <ref.mp4>`（增益上限 + look 带硬 FAIL），并逐对目检其抽出的同时间点帧对：肤色自然、渐变平滑无条带、高光不削、暗部有纹理、无霓虹色。**指标在带内 ≠ 观感合格**；观感不合格或指标超带时降增益/接受轻微偏差重调，禁止用极端增益硬凑指标（contrast=3.0+saturation=4.5 曾把干净 raw 毁成压黑/橙皮/条带/霓虹）。**级化表必须按当批 raw 的 `measure look` 重新定标**（先测 raw 原生 luma/contrast/saturation/warmth 再选增益），禁止跨批复用旧级化表（2026-11-24 二次教训：冷灰棚拍 raw 的表套到暖家居 raw 上饱和/暖度过冲，被 gate-grade 拦截）。
10. **口播与插件口播模式全对齐（永久，2026-11-24 口型对不上教训）**：复刻/带货片口播必须与插件口播模式同款——① **模型判断卖点**（agent 从商品图/详情提炼，转化为可感知利益点：不说参数说体验、口语化，参照 `src/lib/script-engine/prompts.ts` 创作原则），不另发起付费模型请求；② 角色逐镜台词**逐字写入提示词剧情段**（绑定说话人+语言），语言跟随用户指定（中文/英文/泰文等常见语言均须正常）；③ wan3 `audio:true` **原生对口型**，**禁止静音生成+后期混 TTS/参考原声充当出镜口播**；画外口播仅允许无人出镜镜头；④ **无字幕**；⑤ **零成本台词确认闸门**：付费提交前台词给用户过目（`--script script.json`，缺台词禁止提交）；⑥ 台词密度中文≤5字/s、英文≤2.8词/s、泰文≤3–4音节/s（gate 逐镜头硬校验）；⑦ 交付后本地免费 ASR 强制语检核对台词（`scripts/transcribe-local.mjs`）。提示词须过 `gate-video-prompt.mjs --lipsync --single-person`。BGM 仍后期混连续 bed（不影响口型）。
11. **节奏闸门（永久，2026-11-24 节奏偏快教训）**：总时长与动作密度默认跟随参考，但用户反馈偏快/偏慢时以用户指定节奏优先；提示词须写动作缓慢自然、单一主动作+停留节拍；口播密度中文≤5字/s、英文≤2.8词/s（gate 逐镜头硬校验），禁止塞词；镜头时长装不下台词时加长镜头或拆句，不得加速口播。
12. **段尾预演侵入截断（永久，2026-11-24 v3 教训）**：逐段生成时模型常在段尾提前预演下一镜内容（如特写段尾出现下一镜的叠盒），造成接缝内容跳变。装配前必须逐段抽尾帧目检，在侵入帧前截断该段（**视频与音频同截**保口型同步）；截断点句尾完整性用本地免费 ASR（强制语检）验证，不得切掉半句。
13. **OpenMotion 复刻服务操作契约（永久，2026-11-24 腕表复刻教训）**：插件 replicate=OpenMotion 分析/工程/渲染 + **wan3 生成视频镜头**（OpenMotion 自身无视频 provider，不得指望其生成真人镜头）。操作契约：① `openmotion_create_project` 的 referenceUrl 只收 http(s)——本地参考片须临时 `python3 -m http.server` serve（端口冲突换端口）；② requestId 幂等但**换输入即 REQUEST_ID_CONFLICT**，重试须新 requestId；③ 工程目录为本地 hyperframes composition，可直接写 index.html+assets（纯硬切须给根元素加 `data-no-timeline`，否则 export lint 报 missing_timeline_registry）；④ `openmotion_export_request` 必传 `versionId`+`expectedRevision`（取自 get_project 当前值），终态为 `completed`（非 done），产物在 `om-data/exports/<jobId>/`；⑤ 视频镜头仍走规则1-12（wan3 闸门/口播/单人/级化/截断），OpenMotion 只负责工程与渲染。
<!-- END:video-generation-rules -->
