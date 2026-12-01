<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

<!-- BEGIN:video-generation-rules -->
# 视频生成流水线强制规则（所有视频生成任务必须遵守）

1. **wan3 提示词必须经 wan3-pe skill 优化**：凡是模型 ID 匹配 `wan3.0-video*`（含 wan3.0-video-prime）的生成任务，提交前必须加载并严格执行 skill `wan3-pe`（规范副本：`/root/.config/opencode/skills/wan3-pe/SKILL.md`，项目原件 `/root/video-make/wan3-pe/SKILL.md`）。产出必须是其五段结构请求体；不得手工模仿结构、不得跳过 skill 直接写提示词。**留痕与优化调用（2026-11-25 审计补）**：提交 prompt 须过 `gate-video-prompt.mjs --wan3pe`（素材绑定采用范围/风格/物理条款闸）；插件路径经 `optimizeWan3Prompt`（Xcoder 按 skill 重整）；根路径 `--pe` 可选同款优化（Xcoder 计费，须规则5同意）；未跑优化调用时须 agent 加载 skill 按其流程撰写并留痕 prompt 文件（本次腕表/午餐盒交付即此模式，审计已如实标注）。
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
7. **连贯成片 + 口播 + 无 BGM + 无字幕（永久，适用于之后所有「复制爆款视频/复刻」任务）**：交付成片必须像 `krea2-edit/clone-unbox-necklace.mp4` 一样连贯——不频繁闪烁、不切换到其他场景；必须包含角色对产品的口播介绍（**新商品利益点台词逐字入提示词 + wan3 `audio:true` 原生对口型**；**禁止混入参考片原声充当口播**，见规则10/17）；**BGM 不再要求（2026-11-26 用户指令「BGM 先不用了，之后的插件中都不要求」，对规则 7/17 及插件一律生效）**：默认不混 BGM，成片只保留 wan3 原生口播与环境声；缺 BGM 不告警、不阻断。仅当用户另行要求时才用本地免费音轨后期混入，仍禁止复用参考片 BGM；不要任何字幕。成片须整片只出现用户指定的目标人物——**「一个人」= 画面仅一个人形**：分屏/多 panel 里即使复制同一人也算两个人形，违反约束（2026-11-24 教训：分屏参考被复刻成同人双 panel 被用户退回）；参考为分屏/多人时**必须降级为单人整幅**（已生成的分屏 raw 可裁单 panel  salvage），只复刻环境/光线/动作节奏/切点，不复刻多人构图；单人任务提示词必须过 `gate-video-prompt.mjs --single-person`（分屏/diptych/双panel 硬 FAIL）。防闪烁双防线必须执行：提示词层单一稳定状态 + 裁剪层 `measure events` 翻面检测（各段在其内部翻面前截断，接缝选内容状态最接近的帧对，保持干净硬切）。
8. **参考内容核验闸门（永久，2026-11-24 误读参考教训）**：写镜头表/提示词前，必须先抽参考片 ≥3 帧（10%/50%/90% 时长）目检确认：① 内容确为本任务商品/场景（文件名不可信，可能被其他任务覆盖）；② 构图（分屏/整幅/特写）；③ 环境（家居/棚拍/户外）与光线冷暖（`measure look` warmth>15 即暖光，禁止凭数值猜「偏冷」）；④ 参考原声口播讲的是哪个商品——**参考是其他商品广告时，其原声不得充当本品口播**（须用户决策：换参考 / TTS 口播走规则5计费确认 / 其他）。镜头表与提示词必须复刻目检到的环境/光线/动作，不得自行改成棚拍灰墙等默认场景；**构图复刻从属于规则7人数约束**（分屏/多人参考 → 单人整幅）。逐段生成时须在提示词锁定跨段连续状态（内容物/盖态/手持姿态/背景陈设），接缝两侧状态一致，禁止各段自带不同状态造成切点跳变。`scripts/clone-ugc-mode.mjs` 已内置 ref-check 抽帧步。
9. **禁调色 + wan3 原质保护（永久，2026-11-25 用户指令"色调不能调/避免wan3质量被破坏"）**：**禁止任何调色滤镜**（eq/colortemperature/curves/vibrance/colorbalance 等）作用于生成视频；交付色调=wan3 原生色调。质量保护：纯视频+音轨用 ffmpeg copy mux/concat；需精确切点时**单次**精编码（crf≤16、preset slow、显式保留 color tags：-color_range tv -colorspace bt709 -color_trc bt709 -color_primaries bt709、同分辨率同fps），禁浏览器捕获渲染纯视频时间线（色漂+二次编码损失）。look 闸改为**与 wan3 原片色调一致**（luma/contrast/saturation/warmth 漂移≤2/2/0.02/2），不再对齐参考片色调；参考 look 仅用于提示词环境描述。级化相关旧闸门（gate-grade 的参考带）废弃。

10. **口播与插件口播模式全对齐（永久，2026-11-24 口型对不上教训）**：复刻/带货片口播必须与插件口播模式同款——① **模型判断卖点**（agent 从商品图/详情提炼，转化为可感知利益点：不说参数说体验、口语化，参照 `src/lib/script-engine/prompts.ts` 创作原则），不另发起付费模型请求；② 角色逐镜台词**逐字写入提示词剧情段**（绑定说话人+语言），语言跟随用户指定（中文/英文/泰文等常见语言均须正常）；③ wan3 `audio:true` **原生对口型**，**禁止静音生成+后期混 TTS/参考原声充当出镜口播**；画外口播仅允许无人出镜镜头；④ **无字幕**；⑤ **零成本台词确认闸门**：付费提交前台词给用户过目（`--script script.json`，缺台词禁止提交）；⑥ 台词密度中文≤5字/s、英文≤2.8词/s、泰文≤3–4音节/s（gate 逐镜头硬校验）；⑦ 交付后本地免费 ASR 强制语检核对台词（`scripts/transcribe-local.mjs`）。提示词须过 `gate-video-prompt.mjs --lipsync --single-person`。BGM 默认不混（2026-11-26 起不再要求，见规则 7）；用户要求时才后期混连续 bed。
11. **节奏闸门（永久，2026-11-24 节奏偏快教训）**：总时长与动作密度默认跟随参考，但用户反馈偏快/偏慢时以用户指定节奏优先；提示词须写动作缓慢自然、单一主动作+停留节拍；口播密度中文≤5字/s、英文≤2.8词/s（gate 逐镜头硬校验），禁止塞词；镜头时长装不下台词时加长镜头或拆句，不得加速口播。**台词完整性优先于切点逐秒对齐**（2026-11-24 腕表截断教训）：裁剪窗必须覆盖整句语音——语音感知起点（silencedetect/ASR 时间戳）+ 扩窗到句尾；**禁止 atempo 变速保窗**（坏口型）；总扩窗漂移≤参考时长15%，超则缩句/重生成；交付前逐窗 ASR 验每句完整（命中率≥0.9，兼容同音字、能拦缺字丢段）。
12. **段尾预演侵入截断（永久，2026-11-24 v3 教训）**：逐段生成时模型常在段尾提前预演下一镜内容（如特写段尾出现下一镜的叠盒），造成接缝内容跳变。装配前必须逐段抽尾帧目检，在侵入帧前截断该段（**视频与音频同截**保口型同步）；截断点句尾完整性用本地免费 ASR（强制语检）验证，不得切掉半句。**多段拼接 concat 的 n 必须等于实际段数**（硬编码段数曾丢末段整条音轨，致"部分视频没有台词"）；拼接后先 probe 音轨总长=各段窗口和，再混 BGM/导出。成片必须执行 `scripts/gate-dialogue.mjs <成片> <script.json> <切点csv>`：逐窗 whisper-small ASR、拼音级命中率≥0.9（兼容同音字/繁简）、音轨总长=窗口和。检查结果不阻断交付；先交付成片，再明确告知用户发现的问题并附质检报告，FAIL 标记为 `delivered_with_issues`。
13. **OpenMotion 复刻服务操作契约（永久，2026-11-24 腕表复刻教训）**：插件 replicate=OpenMotion 分析/工程/渲染 + **wan3 生成视频镜头**（OpenMotion 自身无视频 provider，不得指望其生成真人镜头）。操作契约：① `openmotion_create_project` 的 referenceUrl 只收 http(s)——本地参考片须临时 `python3 -m http.server` serve（端口冲突换端口）；② requestId 幂等但**换输入即 REQUEST_ID_CONFLICT**，重试须新 requestId；③ 工程目录为本地 hyperframes composition，可直接写 index.html+assets（纯硬切须给根元素加 `data-no-timeline`，否则 export lint 报 missing_timeline_registry）；④ `openmotion_export_request` 必传 `versionId`+`expectedRevision`（取自 get_project 当前值），终态为 `completed`（非 done），产物在 `om-data/exports/<jobId>/`；⑤ 视频镜头仍走规则1-12（wan3 闸门/口播/单人/级化/截断），OpenMotion 只负责工程与渲染；⑥ **纯视频+音轨时间线默认 ffmpeg copy mux/concat 直出**（保 wan3 原质，禁调色）；OpenMotion/hyperframes 浏览器渲染仅用于含 GSAP/叠层的合成——实测浏览器捕获再编码引入色漂（sat+0.016/warmth+2.8）与二次编码损失（2026-11-25 教训）；⑦ **参考片内容必须显式写进提示词**（环境/逐镜动作/商品状态锁）：wan3 看不到参考视频，"跟随参考"类空泛表述=模型自由发挥（整片v1灰棚/无开箱/无阳光教训）；整片路径须 --scene json 或插件 vision 抽帧撰写。
14. **哈苏摄影写实 + 动作物理自然（永久，2026-11-25 用户指令"AI感强/1-2s动作不真实"）**：项目生成的**所有**视频（复刻/口播/时尚/展示）提示词必须含哈苏中画幅摄影写实条款（自然皮肤毛孔/次表面散射、80mm f/2.8 有机景深、细胶片颗粒、Hasselblad 自然色彩科学、物理光衰减、真实织物纹理、自然运动模糊；禁塑料蜡感/CG光滑/过锐/渲染感均匀光；**皮肤不得过度光滑明亮**：100% 视图可见毛孔/微纹理、自然肤色不均/微红/瑕疵、哑光缎面肤光、面部曝光随场景光不得提亮磨皮；负面词含 airbrushed/beauty filter/porcelain doll/glossy overbright/overexposed face；**环境光不得过亮**：自然室内曝光对齐参考实测水平（中低调）、方向性窗光+物理衰减、墙面/床品保留阴影纹理、禁洪水光/HDR过亮/ blown highlights；**曝光检查**：raw 同窗 luma 目标为参考 ±15%，超出时写入质检问题并在交付后告知用户（不自动重提）；负面词含 overlit/flood lighting/blown highlights/HDR look）与动作物理条款（盖绕可见铰链连续旋转不脱体、棉纸同手连续形变不瞬移、手指不穿透固体边缘、握持接触点连续、缓起缓停）；负面词含 plastic waxy skin/CG render/detached lid/teleporting/finger clipping。交付后告知动作连续帧检查结果（铰链/握持/接触点）；发现不自然时列为问题，如用户要求重生成再按规则5逐次确认计费。
15. **可选增强 skill：realistic-video-prompting（seedance-prompt，MIT，2026-11-25 引入）**：去AI感七段密度（素材来源身份/设备缺陷参数包/每镜一个不重复非完美事件/一致性锁定句/收束方式/环境元素互证/负面约束关默认审美）作为**增强层映射进 wan3-pe 五段**（角色/地点→Core Task，视觉/摄像→Camera，时间轴→Plot 节点，音频→Audio Style，目标→soul anchor）；**不得替代** wan3-pe/ai-transition-prompts/闸门；音频段"无音乐无旁白"默认须按规则10改为原生对口型口播+环境声列表；引入第三方 skill 须先读内容仅作数据参考。项目副本 `skills/realistic-video-prompting/`。
16. **复制爆款视频固定工作流 = wan3 `reference_video` 全参考（2026-11-25 用户固化指令，默认即此路径）**：原片**直接作为运动参考输入模型**（模型能看见原片），只替换人物/服装/商品。旧「仅参考图+文字回述」路径降级为 `motion`，仅在用户明确要求时选用。**默认分辨率 720P**（`.env` / preferences / submit 三处一致）。
    - **入口**：根管线 `node scripts/clone-ugc-mode.mjs --ref <video> --character <img> --product <img> --script <script.json> --scene <scene.json> [--outfit <img>] [--bounds csv] [--confirm]`（`--mode` 默认 `reference-video`；`--assemble-only` 复用 raw 免费重装配）；插件 `adMode='replicate'` + `replicateMode='reference_video'`（默认）+ 可选 `outfitReferenceId`；纯函数 `replicate-live.mjs` 的 `referenceVideoBudget`/`referenceMediaPlan`/`buildReferenceVideoPrompt`/`lintReferenceVideoPrompt`。
    - **规格与预算硬闸**：原片单段 1–15s、合计 ≤15s、≥16fps、单边 240–4096、≤100MB；**原片时长 + 输出时长 ≤ 30s**。超 15s 须 `--ref-trim start,end` 裁窗，不得静默截断。**参考视频本身计费**，计费时长=原片+输出（同输出时长下约为旧路径 2 倍），提交前须报出计费秒数。
    - **默认剥离原片音轨再上传**（`-an -c:v copy`）。**实测教训**：wan3 `reference_video` 会把原片音轨一并当参考，提示词写 `never reuse the original soundtrack` **拦不住**——第一轮中文台词被原片英文原声覆盖（S2/S3 命中率 0.00，画面却全部合格）。运动参考只需要画面。`--ref-keep-audio` / `replicateRefKeepAudio` 仅为显式豁免。
    - **穿搭锁【目标角色图】（永久，适用于所有复刻任务；2026-11-25 用户明确指令）**：成片服装 = **用户给的目标角色图里的服装**，逐件锁定（上装/外套/衬衫/领带/裤/鞋/配饰的颜色款式材质细节）。**原片服装不作参考、不得复制**；也**不是自由自选**。优先级：`--outfit` 专用服装图 > `--outfit-text`/`outfitDescription` 文字 > **目标角色图里的服装**（`--auto-presenter` / 插件 vision 自动识别，落 `personOutfit`）。提示词须含「the clothing worn in [Video 1] is NOT a reference and must not be copied」。
    - **素材编号按模态独立计数**，顺序即 `media` 数组顺序，映射须显式打印/落盘供客户核对：`[Image 1]`=人物（仅脸/发身份）、`[Image 2]`=服装（可选，仅款式/颜色/材质/领口/肩带/长度）、`[Image N]`=商品（仅结构/材质/颜色/标签）、`[Video 1]`=原片运动参考。无服装图且无用户明确换装文字时，服装逐件跟随目标角色 `[Image 1]`，绝不跟随 `[Video 1]`；商品顺位为 Image 2。
    - **提示词**：`buildReferenceVideoPrompt` 五段式 + `[Transitions & Cuts]`；`[Core Task]` 须含「keep everything from [Video 1] unchanged」+「REPLACE ONLY」+ 逐素材采用范围。**原片为场景/光线/运镜/timing 权威来源**，文字为显式回述（双保险）；**此模式下不得再写「模型看不到参考视频」**（规则13⑦该句仅适用于 `motion` 旧路径）。
    - **参考视频 URL**：视频**不支持 base64**。走官方临时上传（免费）`/uploads?action=getPolicy&model=…` → OSS 表单直传 → `oss://<key>`，提交必带 `X-DashScope-OssResourceResolve: enable`。
    - **参数固定**：`resolution:'720P'`、`ratio:'adaptive'`（保原片画幅）、`audio:true`、`prompt_extend:false`、`duration`=原片时长四舍五入且受预算闸约束。
    - **封装零重编码**：`adaptive` 已保原片比例 → 直接 `-c:v copy`，**不缩放不重编码**（实测强制缩到 720×1280+crf16 引入 luma −2.1/contrast +2.2 漂移，触发原质闸门）。仅当 raw 比例偏离原片 >0.02 才停报，不自动缩放/调色。
    - **先交付后报告**：mux 完成即落到 `--out`，随后运行 `gate-dialogue.mjs` 等本地质检；PASS/FAIL 均保留交付成片。FAIL 时标记 `delivered_with_issues`，附机器可读质检报告并向用户逐项说明，不使用 `REJECTED-` 隔离成片。
    - **台词闸门为拼音音节级**（不是字母级）：`pinyin(...,{type:'array'})` 音节计数匹配，逐窗 ≥0.9。**字母级 `includes` 会让任何含 a–z 的英文听到声假 PASS**（曾误判 0.95）。
    - **vision 核实通道**：`qwen3-vl-plus` + Rickie key 走 **CN** endpoint `dashscope.aliyuncs.com`（intl endpoint 对该 key 返回 401；`CLIPFORGE_VIDEO_API_KEY` 反之只在 intl 有效）。
17. **复刻口播音频隔离（永久，适用于之后所有「复制爆款视频/复刻」任务；2026-11-25 用户固化指令）**：成片口播必须是**新商品自己的利益点台词**，**绝不复用参考片的台词与 BGM**。五层强制，缺一即 FAIL 停报：
    - **① 台词入词**：新商品台词（模型判卖点→可感知利益点、口语化、指定语言）**逐字**写入 `[Plot Summary]` 各镜时间窗，绑定说话人 `[Image N] face/hair` + 语言；提交前须给用户零成本过目（`--script script.json`）。
    - **② 音频段声明**：`[Audio Style]` 须含 `Native lip-synced <语言> dialogue … (audio:true)` + `no music in generation` + **`never reuse the original soundtrack or original speech of [Video 1]`**。
    - **③ 负面词**：须含 `reused original soundtrack`。
    - **④ 输入端物理隔离（关键层）**：上传的参考视频**必须已剥离音轨**（`-an -c:v copy`）。**实测教训**：仅靠 ②③ 文字禁令拦不住——wan3 `reference_video` 会把原片音轨一并当参考，第一轮中文台词被原片英文原声覆盖（S2/S3 命中率 0.00，画面却全部合格）。`motion` 旧路径同样不得把参考原声混入成片。
    - **⑤ 无参考音频输入**：`media` 数组**不得含 `reference_audio`**（除非用户显式要求音色参考并逐次同意计费）。
    - **BGM**：只用**本地免费音轨**后期混入（`--bgm`，低音量 bed、人声优先、结尾淡出），**禁止复用参考片 BGM**。**BGM 不再要求（2026-11-26，见规则 7）**：默认不混，缺 BGM 不告警不阻断。
    - **代码级闸门**：`replicate-live.mjs` 的 `lintReplicateAudioIsolation({prompt,lines,media,refHasAudio,bgmPath})` 逐层校验，根管线与插件引擎提交前均须调用；FAIL 禁止提交。交付前另过 `gate-dialogue.mjs`（拼音**音节级**逐窗 ≥0.9）确认真的说出新台词。
18. **台词写作按原片口型语音时长给【目标字数】（永久，2026-11-25 S1含混教训；修产出步骤，不是加拦截）**：
    - **缺陷定位**：`reference_video` 是运动参考，**连原片口型运动一起复刻**。原工作流写台词只给「窗长×5」的**字数上限**、没有目标字数 → LLM/agent 自然写短句（5.37s 窗只写 11 字）→ 台词音节数远小于原片口型音节数 → 模型为对齐口型补 ad-lib 填充音，把真台词淹没成含混音。
    - **实测证据**：同一轮里唯一**无口型可参照**的手遮镜头段（S2）台词命中率 **1.00 完全干净**；两个有口型的窗（S1/S3）都被补了额外音节（S1 0.60 FAIL、S3 多出「美丁/它太不难/累巧」填充音）。第一轮原片音轨未剥离时 S1 反而 0.97——有真实语音锚时模型先念完台词再泄漏原声；剥离后只剩口型运动，整段变填充音。
    - **上游修复（产出步骤）**：**剥离原片音轨之前**先用 `silencedetect` 实测每窗语音时长 → `speechBudgetPlan(bounds, silenceSpans, language)` 算出**目标字数** = 原片语音时长 × 写作语速（中文3字/s、英文2词/s），并受窗长硬上限约束。
      - 插件：`linesResp` 的 ask 改为给**目标字数 + 上限**（原文只有上限），并要求逐句落在目标 ±15% 内；未达目标即重写（`budgetErrs`）。
      - 根管线：新增测量步，打印预算表并落 `speech-budget.json`；`--budget-only` 免费只产出预算，工作流变为 **测量 → 按预算写稿 → 生成**。
    - **生成侧配套**：提示词注入 `ANTI_FILLER`（`SPEAK ONLY THE WRITTEN LINE, VERBATIM, ONCE`／禁 ad-lib/填充音节/哼唱/重复含糊／禁为对齐原片口型拉伸或 slur 台词／念完自然闭口或微笑并保持安静／**The written line outranks the reference mouth rhythm**），落 `[Audio Style]` 与 `[Camera & Core Constraints]` 双段。
    - 纯函数：`silenceSpansFromDetect` / `speechSpanInWindow` / `speechBudgetPlan` / `speechBudgetCheck` / `ANTI_FILLER`（`replicate-live.mjs`）。`speechBudgetCheck` 只作写作反馈与兜底，**主修复是上游目标字数**。
21. **整体复刻达成 + 逐秒精确放宽 + 口播连贯优先（永久大原则，适用于之后所有「复制爆款视频/复刻」任务；2026-11-25 用户指令）**：
    - **最高优先级：画面流畅 + 口播自然**：完整、连续、符合物理的商品动作与自然清晰的口播，高于逐切点复刻和原始镜头数量。禁止为了迎合原片微短硬切而截断动作、重置肢体/握持、赶词、重起音、含混或牺牲人物/商品稳定性。
    - **必须达成的整体复刻**：场景/光线/陈设、关键叙事镜头及其顺序、景别与机位语言、关键转场类型、整体节奏与总时长、商品真实用法、单人整幅、穿搭锁目标角色图。这些是硬要求。原片镜头总数不是硬要求。
    - **语义拓扑取代逐切点硬锁**：Hyperframes 检出的切点先区分关键切点与弱微切点。明显景别/构图变化、独立叙事功能和完整动作阶段的关键切点保留；会形成 <1.2s 动作窗、截断完整动作/音节、迫使肢体或商品状态重置的弱微切点必须合并。不得任意压成少量等长镜头，不得改变关键镜头顺序，也不得新造无依据切点。`reproduction.json` 必须同时记录 sourceBounds、keptCuts、mergedCuts、逐切点 change 与决策理由。
    - **放宽的部分**：**逐镜时间码只作近似，不要求逐秒/逐帧精确对齐**。切点可以比原片略早或略晚，不必让某个画面精确出现在某一秒。
    - **口播连贯优先**：台词必须完整、从容念完，允许自然跨切点连读；**绝不为了卡切点而赶词、含糊、截断或丢句**。提示词须含 `ACTION COMPLETENESS AND DIALOGUE CONTINUITY OUTRANK EXACT CUT TIMING AND RAW SHOT COUNT`，并明确 `per-shot timing is approximate, not frame-exact`；同时保留 `Overall replication of [Video 1] is required`（整体复刻仍是硬要求）。
    - **口型不采纳原片**：`Reference motion adoption EXCLUDES lips, tongue and jaw articulation` —— 唇/舌/颌只按写定台词重新生成原生同步音素，避免原片口型音节数与新台词不符导致 ad-lib 填充音。
    - **口型预算改为「短窗建议 + 全片硬判据」**：窗长 <2s 的逐窗字数只作建议（允许与相邻镜连读）；**全片台词总量须贴合原片语音总量 ±20%，且不得超全片密度上限**。这样既给口播留空间，又保证整体复刻量级不跑偏。
    - **台词闸门以全片顺序比对为主判据**：逐窗归属只作诊断。连续口播跨切点时，逐窗会错位甚至把静音窗幻觉成文字（实测 whisper 在静音段输出「字幕by…」）；全片 recall/precision 均 ≥0.9 即通过，逐窗错位记为 attribution 提示而非 FAIL。
    - 与规则11「台词完整性优先于切点逐秒对齐」同源，本条将其确立为复刻任务的默认大原则。
22. **跨切点内容状态锁（永久，2026-11-25 AORAN 4–5s 跳变教训；规则8 在 reference_video 路径的落实）**：切点两侧**每个物体的状态必须完全一致**——容器内容物、食物摆放、道具位置、盘子位置、手的落点、机位高度、构图与光线。**任何状态变化只能在镜头内部以连续动作呈现，绝不允许发生在切点上**。
    - **实测反面案例**：为规避「短时间内摆不完食材」，把 S1 写成空锅、S2 写成「食物已在锅中」→ 切点处空锅瞬间变满锅成品，vision 判 severity **high**，用户直接指出「4-5s 画面不连贯」。
    - **正确做法**：让内容物**从第一帧就处于最终状态**（食物开场已在锅中），后续镜头只做「翻面/夹取/装盘」这类单一连续动作；后面要用的道具（夹子/盘子）**自首帧起就在其静置位置可见**，取用时有连续伸手过程。
    - **代码级**：`replicate-live.mjs` 的 `CUT_STATE_LOCK` 常量注入 `[Camera & Core Constraints]`，`lintReferenceVideoPrompt` 断言其存在；scene 的 `transitions[].condition` 须显式写明「切点两侧内容物/道具/机位一致，无新增/移除/重排」。
    - 与规则12「段尾预演侵入截断」互补：规则12 管拆段拼接的接缝，本条管整片生成内部各镜之间的切点。
23. **v1 类提示词零容忍闸（永久，2026-11-26 腕表 v1 教训：开箱原片被规划文本改写成「删包装 + 戴表」→ 切点瞬移；用户指令「之后提示词不得再出现 V1 这种情况」）**：v2 那些保护句「在场」还不够——v1 与 v2 的差别不在模板，而在规划文本本身同时写了「Remove every source … package, tissue and branded box」「guides the bracelet around the left wrist」。提示词正文不得残留与 `SOURCE ACTION TOPOLOGY LOCK` 冲突的指令。
    - **代码级**：`replicate-live.mjs` 的 `lintSourceActionTopology(prompt)`，已并入 `lintReferenceVideoPrompt`（插件引擎与根管线提交前自动执行）；独立闸门 `node scripts/gate-video-prompt.mjs <prompt> --reference-video`（提示词含 `[Video N]` 时自动启用）。
    - **拦截五类**：① 删除开箱交互必需的包装/道具（package/box/carton/tissue/tray/pillow/lid，未带 specific/old/brand/product 限定词）；② 把原片动作「改写/翻译」成目标商品用法（`translate the source … into …` / `physically correct use`）；③ 让镜头表/文字压过原片动作（`override that source action`）；④ 旧版宣传锁（商品本体每镜必须可见）；⑤ 镜头动作里的佩戴/涂抹/饮食/烹饪/操作类动作在「Explicit source action topology」里无依据。
    - **FAIL 的修复方式**：改规划文本使其与参考片目检一致（保留包装、按原片动作写镜头），不得删除断言或绕过。
    - **如实认知**：电煎锅 v5–v8 含同样的旧模板句 ②③④ 而画面合格——模板句只是风险因素，致命的是 ①⑤；两类都拦。文本闸只保证「提示词里没有 v1 类指令且镜头动作有拓扑依据」，**不等于保证生成质量**（无 seed；拓扑是否如实回述原片仍靠规则8 目检与规划 `action_topology_preserved` 校验）。
24. **复刻不保留原片动作链（永久最高原则，2026-11-26 用户指令「复刻爆款视频 之后都不应该保留原片动作链」；冲突时优先于规则 13⑦/16/21/22/23 中的动作拓扑部分）**：
    - **原因**：换了商品后卖点与演示步骤都不同；直接照原片动作细节写提示词，会让商品做出不符合自身物理的演示（如不锈钢研磨机照透明破壁机倒果昔），画面违反物理、不自然。
    - **从原片复刻的（仍为硬要求）**：场景/陈设/光线冷暖与曝光水平、景别与机位语言、转场类型、整体节奏与总时长、单人整幅、穿搭锁目标角色图（规则 7/8/9/14 原样适用）。
    - **不复刻的**：原片动作链、演示步骤、逐镜动作、商品内容物、分镜时间点与镜头数量、原片台词与 BGM。演示流程必须按**目标商品自身的真实用法**重新设计，每步物理成立（重物不单手乱晃、盖子在位才运转、不透明容器不得「看见内部」、结果用可拍的方式展示），镜头数量与时长以动作装得下为准，不迎合原片微短切。
    - **嘴形与语速同样不约束（2026-11-26 用户补充：「不能根据原视频的动作步骤、嘴形等对于目标商品不适用的标准去约束新的视频」）**：新视频的口型只由新台词驱动，不参考原片口型；规则 18「按原片语音时长给目标字数」与逐窗 `speechBudgetPlan` **不适用于复刻**（那只在原片口型被复刻时才有意义）；台词长度只按本单自定镜头窗长与密度上限（中文 ≤5 字/s、英文 ≤2.8 词/s）校验。判断口径：原片中凡是由旧商品决定的（动作、内容物、嘴形、语速、每段说多少字、切点在哪一秒）都不继承；只有与商品无关的（场景、光线、机位语言、总时长、单人整幅、穿搭锁）才继承。
    - **路径**：原片作为 `reference_video` 运动参考输入时模型会照搬其动作，与文字冲突（即 v1 类错位），故复刻默认走「参考图 + 文字」路径（根管线 `--mode motion`，`--bounds` 自定分镜，`scene.json` 只写 environment/actions/framings/transitions）。原片仅由 agent 目检（规则 8 抽帧 + `measure look`）后转写成场景/机位文字。
    - **提示词**：不得出现 `SOURCE ACTION TOPOLOGY LOCK`、「Explicit source action topology: S1…」、「keep everything from [Video 1] unchanged」或任何逐镜复述原片动作的句子；台词按目标商品卖点重写（规则 10/17）。
    - **规则 23 的适用性**：类 ②③⑤（改写原片动作、文字压过原片动作、镜头动作无原片依据）在复刻任务中不再适用；类 ①④ 仍适用于非复刻的「同款商品换人」任务。v1 的真正教训按本条重新表述：**问题不是改写了动作，而是把原片视频喂给模型的同时又用文字写了另一套动作**。
    - **插件侧已改造（dsh-clipforge-commerce 0.8.32，2026-11-26 用户确认须与 V1 任务一致）**：`replicateMode` 默认 `motion`，两步走——① 未给 `replicateScene` 时任务只抽参考片目检帧（`refCheckFrames`）并返回 `needsScene`，不写稿/不规划/不提交；② 调用方**目检后手写** `replicateScene`（V1 同款 `scene.json`：environment/actions/framings/physics/camera/identityAnchors/transitions）+ `replicateBounds`（自定分镜）+ `replicateScript`（V1 同款 `script.json`，缺省才由脚本模型按手写画面写稿）。**不让视觉模型自动规划动作**（用户：「像V1这样的目检后自定边界，更加能够适应各种各样的商品」）。提示词走与根管线同一个 `buildSingleGenPrompt`，不含拓扑锁与 `[Video N]`。`reference_video` 仅用户显式要求同款商品保留原片动作时选用。motion 仅支持 ≤30s 一次生成，超限停报。离线回归 `test/replicate-motion.test.mjs`（桩模型）；写稿质量与成片画质仍须真实素材逐次费用确认后验收。
25. **复刻/口播整片禁止无中生有的开场与陈设（永久，2026-11-30 开场走位教训）**：参考片第一个镜头就是最终景别与站位，模型却会自行加「走入／建置广角再推近」，与参考片不符，用户明确不接受。
    - **首帧即终帧**：第 1 镜必须显式写「首帧已经站在该机位/该站位、手里已持有该商品」，并写 `no walk-in / no step-in / no establishing shot / camera does not move`。不写这些，模型默认会给 UGC 加建置开场。
    - **机位固定**：每镜内不推拉、不摇移、不露大腿与脚；参考片是胸上就保持胸上。
    - **陈设只认参考帧**：以本次 ffmpeg 抽帧为准，参考帧里没有的家具/五金/道具不得出现；参考帧里确实存在的（如左缘浴缸沿与镀铬龙头）不得被误判为「模型新增」，须在 scene 里照实写、并在目检报告里区分「参考已有／模型新增」。客户明确要求去掉参考原有的陈设时，单独记为「客户指定偏离」。
    - **代码闸门**：`gate-video-prompt.mjs` 已新增复刻整片检查（首帧锚点、禁走位/建置、机位固定、场景图「仅环境」绑定并要求忽略其中人物与物品），FAIL 禁止提交。

26. **场景必须来自本次抽帧，禁止沿用旧任务文案（永久，2026-11-30 木纹浴室教训）**：
    - 写 `environment` 前必须对本次参考片抽 ≥3 帧（10%/50%/90%）+ 必要时补逐段中点帧，逐项记录墙地台面材质与颜色、窗、门与把手、五金、灯具、色温与曝光；**不得从上一单的 `scene.json` 复制**，每个任务独立写，并在 `inputs/manifest.json` 记录抽帧时间点与 `measure look` 实测值。
    - 使用场景静帧作为附加参考时：ffmpeg 直接抽帧即可，提示词用**一到两句**绑定「[Image N] 是场景，只复制房间，忽略其中人物与物品」，不堆大段排除清单；场景绑定句不得超过 2 句，避免挤占动作/物理预算。
    - **已实现为默认行为（2026-12-01）**：根管线 `clone-ugc-mode.mjs` 整片路径缺省 ffmpeg 抽参考片 50% 处一帧作 `[Image 末]=场景`（`--scene-image <img>` 指定文件、`--scene-at <0–1|秒>` 指定时间点、`--no-scene-image` 关闭）；插件 `replicateSceneFrame`（0–1 比例或秒，缺省 0.5）同样自动抽帧排在全部参考图之后。目检后应选**露出房间最多、人物与原商品最少**的帧（UGC 自拍原片 50% 处常被人物占满）。绑定句由 `buildSingleGenPrompt` 固定生成（`SCENE_IMAGE_BINDING`），`gate-video-prompt.mjs --scene-image N` 硬校验；闸门不再把 `[Image 3]` 写死当场景（商品排到图3时不再误报）。

27. **道具首帧状态与全程盖态必须逐项写死（永久，2026-11-30 双瓶盖态教训）**：
    - 每个道具在第 1 镜的初始状态（盖好／开封／在台面／在手中）必须写明；未使用的陪衬件要写「全程不打开、不触碰、不移位、盖态不变」。
    - 使用件的状态链逐镜写死（盖好→旋开→敞口+滴管在手→旋紧），并写「任何镜头不得出现『瓶已盖好但滴管还在手里』」。
    - 角色运动写成连续路径（站位与重心→转体→伸手→抓握点→抬起高度→结束姿态），一镜一个主动作；不得只写「拿起／放下」。

28. **转场必须真正应用 ai-transition-prompts skill（永久，2026-11-30 绕过教训）**：调用方传了手写 `transitions` 时，插件会**跳过** skill 设计、只做格式校验。要 skill 设计就不要传 `transitions`，让引擎走 skill 调用（回执里应能看到那次模型调用）；手写时必须先显式加载 skill，逐边界写「上一镜动作阶段→下一镜接续阶段 + 可见切点条件 + 口播不截断」，不得只写「干净硬切」。

29. **提示词预算优先级（永久，2026-11-30 v2 挤压教训）**：场景描述、排除清单、材质形容词不得挤占动作与物理条款。提示词接近 19k 安全上限时，优先压缩场景与重复要求，保留逐镜动作、盖态、机位、口播与物理。每次提交前核对最终提示词是否包含：首帧锚点、机位固定、道具初始状态、场景图「仅环境」绑定（前两项与场景绑定已由 gate 硬校验）。

30. **台词与画面必须一致；换装/换物不得靠“瞬间完成”（永久，2026-11-30 白 T 试穿教训）**：
    - 写台词前先定死画面里的服装与道具：台词提到的东西（如“配牛仔裤”）必须就是画面里穿的（米白阔腿裤 ≠ 牛仔裤）。服装/道具一改，台词同步改。
    - 换装、换戴、换物必须**镜内可见完成**（真实的套头/穿上/取下动作）或**完全遮挡切点**（遮挡物无缝隙盖满画面，切点两侧同一物体）；不得出现 0.2s 内从“手里拿着”变成“已经穿着”的瞬移式换装。
    - 若模型把换装压缩成瞬移，按缺陷记录并重生成，不得用“试穿类视频都这样”解释放过。

<!-- END:video-generation-rules -->

## 当前插件复刻入口固定（2026-11-26 随规则 24 更新；取代 2026-11-25 的 reference_video 固定入口）

所有插件「复刻爆款视频」默认 `motion`（参考图+文字），**与根管线 V1 任务同一做法（2026-11-26 用户确认）**：任务先抽参考片目检帧并返回 `needsScene`；调用方目检后手写场景、演示流程、分镜边界与逐镜台词（`replicateScene` / `replicateBounds` / `replicateScript`，可传 V1 的 `scene.json`/`script.json`）。原片只提供场景、陈设、光线冷暖与曝光、景别与机位语言、总时长；不复刻原片动作链、内容物、嘴形与语速、切点与镜头数，也不由视觉模型自动规划动作。`reference_video` 全参考仅在用户明确要求同款商品保留原片动作时显式选用（原片 1–15s、原片+输出 ≤30s，原片计费，默认剥离原声）。角色和穿搭逐件来自目标角色图，商品来自目标商品图。默认无 BGM（不告警不阻断），无字幕，单人整幅。默认使用用户原图，精修任务另行执行费用确认与图片确认。付费请求逐次确认，离线测试不得表述为实际生成画质验收。打包注意：`scripts/gate-video-prompt.mjs` 随包放在 `runtime/`，其加载 `replicate-live.mjs` 的路径须同时兼容源码布局与插件布局（`existsSync` 候选路径；0.8.32 首包只按源码路径加载，致安装后 `reference_video` 提示词闸门必然 FAIL，须在打包前确认已修复）。

## 复刻口播自然度与复现留痕（2026-11-25 本地回归）

- 已认可画面须保留为视觉基准；每次准备保存素材 SHA-256、模型参数、分镜、台词、预算及最终提示词指纹（`reproduction.json`）。缺历史回执/seed 时标注重建方案，不能声称逐字节复现或保证随机生成结果一致。
- 原片有 BGM 时 `silencedetect` 只能测非静音时长，不能冒充说话时长。优先复用免费本地 ASR 时间戳，按每窗重叠语音时间写目标字数，落目标 ±15%；没有语音时明确标为估计。参考运动只采用场景/镜头/身体动作，嘴唇、舌与下颌发音运动由新台词驱动。
- 台词检查必须顺序敏感，完整率和纯净率均 ≥0.9，拦截额外填词、重复、错序。高覆盖率不能抵消额外含混音节。ASR 是筛查，不能代替最终听感、自然语速与口型视听验收。
- 本地修复/测试通过不等于生成问题已被证明解决；用户未同意付费时只准备草案与测试，不生成、不自动重试。

## 安装包版本保留（永久，2026-11-30 用户指令）

插件安装包默认只保留最近三个版本：`dist/dsh-clipforge-commerce-*-universal.tgz` 以及 OSS `plugins/` 下的同名包。每次发布新版本后，按语义版本排序保留最新 3 个 `.tgz`，同步清理更旧版本的 `.tgz`、`.sha256` 与 `*-validation.json`；除非用户明确要求保留更多。OSS 上传同样只保留最新 3 个安装包。
