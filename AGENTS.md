<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

<!-- BEGIN:video-generation-rules -->
# 视频生成流水线强制规则（所有视频生成任务必须遵守）

通用原则：**不要引入复刻视频没有的动作、流程、开场和陈设**；付费与不可逆操作逐次确认；能复用现有能力就不自写。

## 1. 提示词与闸门
- wan3（`wan3.0-video*`）提示词必须经 skill `wan3-pe`（项目原件 `wan3-pe/SKILL.md`）产出五段结构请求体；插件经 `optimizeWan3Prompt`，根路径 `--pe` 可选（计费，须用户同意）。提交前过 `gate-video-prompt.mjs --wan3pe`。
- 动笔写任何 wan3 复刻手写稿（`replicateScene`/`replicateScript`/台词）之前，先加载 skill `wan3-gate-rules`（`clipforge/integrations/deepseek-harness/skills/wan3-gate-rules/`，规则在 `rules.md`），与 `wan3-pe`、`ai-transition-prompts` 一起用；建任务前跑它的 `preflight.mjs`（纯本地、不计费），FAIL 只能改稿重跑。闸门规则变更时同步更新 `rules.md`（`test/gate-rules-skill.test.mjs` 钉住出处字面量）。
- 多分镜（≥2 镜）或含场景切换的任务，任何模型都必须经 skill `ai-transition-prompts`（原件 `docs/references/AI分镜转场Skill_独立完整版.txt`），每个切点写明转场类型与切点条件，落入 `[转场与切点]` 段；手写 `transitions` 时也必须先加载 skill。
- 任何视频提交前必须运行 `node scripts/gate-video-prompt.mjs <prompt> [--strict] [--lipsync] [--single-person] [--reference-video] [--scene-image N]`，FAIL 禁止提交；唯一修复方式是改提示词，不得删断言或绕过。
- 所有视频提示词必须含哈苏中画幅写实条款（真实皮肤纹理、有机景深、细颗粒、自然色彩、方向性光与物理衰减、织物纹理、自然运动模糊；皮肤与环境曝光不得过亮）与动作物理条款（铰链连续旋转、握持接触点连续、缓起缓停、手指不穿透物体）；负面词含塑料蜡感皮肤/CG 渲染感/磨皮/过曝/洪水光/脱体/瞬移。
- 可选增强 skill `realistic-video-prompting`（`skills/realistic-video-prompting/`）只作映射进 wan3-pe 五段的增强层，不替代上述 skill 与闸门。
- 提示词预算：场景描述、排除清单、材质形容词不得挤占逐镜动作、物理、台词、机位；接近 19k 时优先压缩场景与重复要求。

## 2. 付费与确认
- 每一次计费请求（生图、编辑、i2v/r2v、换脸、wan3 及其他视频生成）发起前须向用户说明模型、用途、提交次数与预估费用并获同意；失败先读 `message`/`error_message`，重试同样须重新确认。
- 精修图片作为 wan3 `reference_image` 前，必须先把图片与角色映射提交客户确认。
- 台词在付费提交前给用户过目（`--script script.json`，缺台词禁止提交）。

## 3. 复刻任务
- **继承**：场景/陈设、光线冷暖与曝光水平、景别与机位语言、转场类型、整体节奏与总时长、单人整幅。
- **不继承**：原片动作链、演示步骤、内容物、分镜时间点与镜头数、原片台词与 BGM、原片嘴形与语速。演示流程按目标商品真实用法重新设计，每步物理成立，镜头数与时长以动作装得下为准。
- **不新增**：原片没有的走位、建置开场、推拉、陈设、道具不得强加。第 1 镜直接按原片开场景别与站位开拍，手里已持有商品；每镜内机位固定。提示词写 `no walk-in / no establishing shot / camera does not move`（由 `NO_ADDED_OPENING` 常量注入）。
- **人数**：整片只出现目标人物，分屏/多 panel 算违规；分屏/多人参考必须降级为单人整幅。
- **穿搭锁**：服装逐件来自目标角色图（`--outfit` 专用图 > `--outfit-text` 文字 > 角色图自动识别）；原片服装不作参考。
- **参考核验**：写镜头表前抽原片 ≥3 帧（10%/50%/90%）目检内容、构图、环境、光线（`measure look` warmth>15 即暖光）；参考原声讲的是其他商品时不得充当本品口播。场景描述必须来自本次抽帧，不得沿用旧任务文案；`manifest.json` 记录抽帧时间点与 look 实测值。
- **场景参考帧**：ffmpeg 抽原片一帧作为 `[Image 末]`，提示词 ≤2 句绑定「只复制房间，忽略其中人物与物品」（`SCENE_IMAGE_BINDING`）。根管线缺省 50% 处（`--scene-image <img>` / `--scene-at <0–1|秒>` / `--no-scene-image`）；插件 `replicateSceneFrame`（0–1 或秒）。选露出房间最多、人物最少的帧。
- **素材映射**：`[Image 1]`=人物（脸/发/服装）、`[Image 2]`=商品（有服装图时顺延）、`[Video 1]`=原片（仅 reference_video）；映射须打印/落盘供核对。
- **状态锁**：切点两侧每个物体状态一致，任何变化只能在镜内以连续动作发生；道具首帧状态与状态链逐镜写死，未使用道具全程不动；换装/换物须镜内可见完成或完全遮挡切点。
- **口播**：新商品利益点台词（模型判卖点、口语化、用户指定语言）逐字写入对应镜头并绑定说话人；wan3 `audio:true` 原生对口型，禁止静音生成后混 TTS 或参考原声；无字幕；台词提到的服装/道具必须与画面一致；密度中文 ≤5 字/s、英文 ≤2.8 词/s；台词完整性优先于切点对齐，不赶词、不截句、不变速。
- **音频隔离**：不复用参考片台词与 BGM；`reference_video` 上传前必须剥离音轨（`-an -c:v copy`），`media` 不含 `reference_audio`，`[Audio Style]` 声明 `never reuse the original soundtrack`，负面词含 `reused original soundtrack`；`lintReplicateAudioIsolation` 提交前校验。
- **默认路径 `motion`**（参考图+文字）：根管线 `scripts/clone-ugc-mode.mjs --mode motion --bounds <csv>`；插件 `replicateMode:'motion'` 两步走——① 未给 `replicateScene` 时只抽参考帧返回 `needsScene`；② 目检后手写 `replicateScene`（environment/actions/framings/physics/camera/identityAnchors/transitions）+ `replicateBounds` + `replicateScript`。不让视觉模型自动规划动作。≤30s 一次生成。
- **防闪烁**：提示词层单一稳定状态；拆段时用 `measure events` 做翻面检测，在段内翻面前截断，接缝选状态最接近的帧对，干净硬切。
- **段尾截断**：逐段生成须抽尾帧目检，在预演下一镜的侵入帧前截断，视频与音频同截，句尾完整；concat 的 n 必须等于实际段数。

## 4. `reference_video` 路径（仅用户显式要求同款商品保留原片动作时）
- 原片 1–15s、≥16fps、单边 240–4096、≤100MB；原片时长+输出 ≤30s，超出用 `--ref-trim`；原片本身计费，提交前报计费秒数。
- 视频不支持 base64：走官方临时上传 `/uploads?action=getPolicy&model=…` → OSS 直传 → `oss://<key>`，提交带 `X-DashScope-OssResourceResolve: enable`。
- 参数固定：`resolution:'720P'`、`ratio:'adaptive'`、`audio:true`、`prompt_extend:false`。
- 提示词走 `buildReferenceVideoPrompt` 五段式 + `[Transitions & Cuts]`；原片是场景/光线/运镜/timing 权威。`lintSourceActionTopology` 拦截「喂原片的同时又用文字写另一套动作」及删除开箱必需道具的指令。
- 封装 `-c:v copy`，不缩放不重编码；比例偏离原片 >0.02 才停报。

## 5. 画质、口型预算与后期
- 禁止任何调色；交付色调 = wan3 原生色调。纯视频+音轨用 ffmpeg copy mux/concat；需精确切点时单次精编码（crf≤16、preset slow、保留 bt709 tags、同分辨率同 fps）；禁止浏览器捕获渲染纯视频时间线。
- raw 同窗 luma 对齐参考 ±15%，超出写入质检并告知用户，不自动重提。
- `reference_video` 复刻原片口型时，按原片语音时长算目标字数（`speechBudgetPlan`，中文 3 字/s、英文 2 词/s），并注入 `ANTI_FILLER`；`motion` 路径不受原片口型约束，只按本单窗长与密度上限校验。
- 默认无 BGM、无字幕；用户要求 BGM 时只用本地免费音轨低音量后期混入。

## 6. 质检与交付
- 先交付后报告：PASS/FAIL 均保留成片，FAIL 标 `delivered_with_issues` 并附机器可读报告，不用 `REJECTED-` 隔离。
- **坏点必入 RSI 经验池（闭环强制）**：交付质检 issues 与用户反馈的任何 bad case（物理规律不符、漂浮/morph、AI 感、肢体不协调、光线、音乐、字幕、道具状态、人物一致性、口型台词等）必须当场记录。**用户对任何生成视频的负面反馈一律先入池再处理，不以“是否已确认 bad case”为门槛**——包括观感、节奏、表演/表情、文案台词、画质、字幕、音乐、构图、商品呈现等，逐条 `rsi capture`（同一条可在确认后补 `fix`/`lessonId` 或升格）——插件任务用 `clipforge_commerce_rsi` 工具 `action=capture`（`symptom` 中文症状 + `fix` 可直接注入提示词的英文约束 + `tags`/`keywords`/`categories` 供检索），本机 CLI 用 `node clipforge/integrations/deepseek-harness/cli.mjs rsi capture --job ID --symptom "…" --fix "…" [--tags a,b] [--category 品类]`；教训已注入仍复发时带 `lessonId` 记 `recurred`。交付带 `finished_with_issues` 的质检坏点会自动落台账（`rsi report` 的 `pending`），向用户报告问题后须把确认的坏点升格为教训。写脚本、写台词、手写 `replicatePrompt` 之前先 `rsi report`：模型写稿与提示词编译会自动注入命中教训（含负面词），手写稿必须人工把相关教训逐条落实进全文；`graduate` 条目（count≥2 且 ≥2 任务）按发布流程升格为闸门规则。
- 成片执行 `scripts/gate-dialogue.mjs <成片> <script.json> <切点csv>`：拼音音节级逐窗 ≥0.9，全片顺序比对 recall/precision ≥0.9 为主判据（逐窗错位仅诊断），音轨总长 = 窗口和；交付后 `scripts/transcribe-local.mjs` 强制语检。ASR 是筛查，不代替视听验收。
- 告知用户动作连续性检查结果（铰链/握持/接触点）；不自然处列为问题，用户要求才按第 2 节确认重生。
- 每次交付保存 `reproduction.json`：素材 SHA-256、模型参数、分镜、台词、预算、提示词指纹；无 seed 时不声称可复现。离线测试不等于画质验收。
- **交付物 OSS 一年有效期**：成片/素材上传 `ecjoy-media-us-20260921` 的 `clipforge-deliverables/` 前缀后，必须显式设对象 ACL `public-read`（`ossutil64 set-acl oss://ecjoy-media-us-20260921/clipforge-deliverables/ public-read -r -f -e oss-us-west-1.aliyuncs.com`），明链无签名、无过期时间，保证自交付起**至少一年**可访问；不得给该前缀配置一年内过期删除的生命周期规则；确需签名链接时有效期 ≥365 天（禁止用小时/天级短签名链接交付）；交付前对链接做 HEAD 验证（非 200 不得交付）。

## 7. 工具复用
写自定义脚本前先确认 OpenMotion(hyperframes)/clipforge 已有能力：`measure probe/cuts/look/frames/face/events`、`audio`、`diff`、`engine.mjs` 的 `dataImage`/`replicateFidelity`/`sanitizeAuthoredFiles`、`scripts/` 既有闸门与脚本。确有缺口才自写，并注明「现有 X 不足因为 Y」。

## 8. OpenMotion 操作契约
- `openmotion_create_project` 的 referenceUrl 只收 http(s)，本地文件临时 `python3 -m http.server`；requestId 幂等但换输入即冲突，重试须新 id。
- 工程目录可直写 index.html+assets，纯硬切须给根元素加 `data-no-timeline`。
- `openmotion_export_request` 必传 `versionId`+`expectedRevision`，终态 `completed`，产物在 `om-data/exports/<jobId>/`；视频镜头仍走 wan3 规则，OpenMotion 只负责工程与渲染。

## 9. 插件打包
- `scripts/gate-video-prompt.mjs` 随包放在 `runtime/`，其加载 `replicate-live.mjs` 的路径须兼容源码与插件两种布局。
- 安装包只保留最近 3 个版本（`dist/` 与 OSS `plugins/` 下的 `.tgz`、`.sha256`、`*-validation.json`），除非用户要求保留更多。
<!-- END:video-generation-rules -->
