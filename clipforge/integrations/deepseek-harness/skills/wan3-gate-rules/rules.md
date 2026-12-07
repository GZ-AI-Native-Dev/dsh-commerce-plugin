# wan3 闸门规则清单

适用范围：ClipForge 复刻 `motion` 路径的手写稿，以及口播模式（`adMode:'commerce'`，无参考视频）的手写全文。两条路径：

- **手写全文（推荐，P 节）**：你直接按 wan3-pe 五段式写出完整提示词，用 `replicatePrompt` 提交，插件原样提交给 wan3，不编译、不优化、不补任何内容。
- **场景表（旧路径，第 3–5 节）**：手写 `replicateScene`，由插件编译成提示词。编译稿会超过 10000 字符，不再推荐，只为旧任务保留。

口播模式（无参考视频）同样走手写全文：没有原片就没有场景参考帧，`[Image 1]` 人物、`[Image 2]` 商品，场景由你设计后写进 `Scene/lighting EXACTLY:`；第 1、3、4、7 节里凡是「参考片/原片」的规则（抽帧、参考时长、`--reference`、`replicateSceneFrame`）对它不适用。

每条规则写明要求、违反时的报错原文和出处。**出处索引**在文末：改动闸门代码后，如果清单里引用的字面量在源码中找不到了，`test/gate-rules-skill.test.mjs` 会失败，此时更新本清单。

规则按动笔顺序排列：边界 → 台词 → 全文（或旧路径的场景表 → 转场）。写完跑 `preflight.mjs`。

---

## P. 手写全文：`replicatePrompt`（推荐路径）

模型自己按 wan3-pe 五段式把**完整提示词**写出来，插件原样提交：不编译、不优化、不回灌。所以第 5 节的固定条款不再有人替你补，必须自己写进全文；缺了会被闸门拦下，只能改稿。

流程：`bounds` → `script` → 照第 8 节示例写 `prompt.txt` → `preflight.mjs --prompt` PASS → 建任务时给 `replicatePrompt`（全文或 .txt 绝对路径）+ `replicateScript` + `replicateBounds`。

- **P1** 全文 ≤ 10000 字符。违反：`手写提示词 N 字符超过上限 10000`（运行时：`手写提示词长度闸门 FAIL`）。预算：

| 段 | 预算 | 写什么 |
|---|---|---|
| [Core Task] | ≤ 2300 | 人物与服装绑定、商品绑定、场景参考帧绑定、场景与光线、写实/环境光/物理三条固定条款、商品专属物理与道具状态链 |
| [Plot Summary] | 每镜 500–750，且必须是篇幅最大的一段 | 逐镜行：动作细节、机位、台词；FRAMING/CAMERA 以景别开头，并写明什么占满画面 |
| [Audio Style] | ≤ 600 | 原生对口型、语种与语气、不复用原声、只念台词 |
| [Camera & Core Constraints] | ≤ 900 | 开场不新增、镜内机位固定、切点状态锁（只锁物体状态，不锁景别） |
| [Transitions & Cuts] | 每个切点一行，约 150 | 转场类型、切点条件（动作进行中）、台词是否已读完 |
| [Negative Prompts] | ≤ 600 | 排除清单 |

- **P2** [Plot Summary] 必须是篇幅最大的一段，否则 FAIL：`逐镜行（[Plot Summary] N 字符）不是篇幅最大的一段`。镜头少时（4 镜）每行要写到 600 字符左右才压得过固定条款。预算花在动作上，不花在场景、材质形容词和排除清单上；切点两侧的状态已经写在相邻两镜的逐镜行里，切点行不再重复。
- **P3** 逐镜行固定写法，起止时间与 `bounds` 一致：

```
N. Shot N <t0>-<t1> sec: <动作，至少 60 字符>; FRAMING/CAMERA: <景别、机位、构图、表情，至少 10 字符>. The presenter says at a natural pace: "<与 script 逐字一致的台词>"
```

违反：`镜头N 缺逐镜行`、`镜头N 动作描述仅 N 字符`、`镜头N 缺 FRAMING/CAMERA 机位描述`、`镜头N 逐镜行起止时间 … 与分镜边界 … 不一致`。
- **P4** 台词逐字一致：逐镜行引号里的文字就是 `replicateScript` 同一镜的台词。违反：`新商品台词未逐字入剧情段`。台词表里是空串的延续镜，不写引号，写 `Continuation: Continue the same utterance started in Shot N without pausing or restarting`。
- **P5** 逐镜行沿用旧路径的四条写法规则：C4 三段式（起手状态 → 过程 → 收尾状态）、C12 一镜一个主动作、C13 第 k+1 镜的开头用与第 k 镜结尾相同的词写手和道具在哪、C14 画面里有脸就写表情或视线。预检对全文的检查：`个连续动作`（提示）、`逐镜行的开头与上一镜的结尾没有共同的手或道具`（提示）、`画面里有脸，但逐镜行的动作和 FRAMING/CAMERA 都没写表情`（FAIL）。
- **P6** 固定条款的必带清单与第 5 节表格相同（哈苏写实、皮肤、环境光、物理与恒存、开场不新增、机位固定、状态锁、场景参考帧绑定、素材绑定、原生对口型、音频隔离），由你写进全文。第 6 节的运行时闸门扫描整份全文，[Core Task] 和 [Negative Prompts] 里的文字同样受约束。
- **P7** `replicatePrompt` 模式下 `requirements`、`presenter`、`outfitDescription`、`productName`、`productUsageNotes` 都不进提示词，要进画面的内容全部写进全文。`replicateScene` 可以不给；给了只用来做镜头表和衔接核验，不进提示词。台词评审只记录意见，不改词。必须同时给 `replicateScript`，违反：`replicatePrompt 模式须同时提供 replicateScript`。
- **P9** 口播模式的入参：`adMode:'commerce'` + `replicatePrompt` + `replicateScript` + `replicateBounds`，并且必须给 `presenterReferenceId` / `productReferenceId`，否则人物与商品绑不上；`subtitles:true` 按镜头表台词烧中文字幕（生成稿里不写字幕）。成片时长 15–30 秒，分镜末值须等于 `durationSec`，违反：`分镜末值 … 须等于成片时长 …`；手写稿过不了闸直接停报 `手写提示词闸门 FAIL`，不回退。人物图是多视角 turnaround 时写明它是同一个人的多个角度、不得渲染拼版；商品图上的印刷文字逐字抄进全文。样例见 `test/fixtures/written-commerce/`。
- **P8** [Plot Summary] 以外不要出现以数字编号开头的行（`1. `），它会被计为镜头节点，报 `[转场与切点] 只有 N 行有效内容`。
- **P10** 景别节奏：决定成片像不像「一组分镜」的是景别，不是动作写得多细。模型会照 FRAMING/CAMERA 写的景别拍，写得平就拍得平。
  - 相邻两镜的景别必须不同（一近一远），违反：`镜头N 与镜头N-1 景别相同（close-up）：相邻两镜的景别必须一近一远`。景别词写在 FRAMING/CAMERA 开头：`extreme close-up` / `close-up` / `medium close-up` / `medium shot` / `wide`；没写景别词时提示 `的 FRAMING/CAMERA 没写景别`。例如 `脸部大特写 → 手部特写 → 中近景 → 发际特写 → 中近景`，而不是 `中景 → 手部近景 → 手部近景 → 中近景 → 中景`。
  - 全片至少一个特写（`close-up` 或更近），给脸或商品，否则提示 `全片没有特写`。卖点所在的那个动作（效果镜头）要拿到特写；撕、倒、挤这类开包步骤不占两镜。
  - FRAMING/CAMERA 写清「什么占满画面」（脸、发际线、手和包、举到镜头前的包装），只写 `medium shot, centred` 等于没写。
  - 切点写在动作进行中（动作匹配剪辑）或景别明显跳变处，不写在静止姿态上；切点行写出两侧景别。
  - `CUT STATE LOCK` 只锁物体状态。手写全文不要照抄旧编译路径的 `framing and light must not change at a cut`，那句会让模型在切点保持同一景别；也不要写 `each shot ends settled for its cut`，改成 `each shot ends with the hands still moving or on a clear change of shot size`。
  - 逐镜行开头的起手状态句只写手和道具在哪，一两句写完，不要每镜用同一句话开头。

---


---

## 0. 手写字段去了提示词的哪里（旧编译路径）

| 字段 | 去向 |
|---|---|
| `bounds` | [Plot Summary] 每个镜头节点的时间码 `Shot i t0-t1 sec`；[Transitions & Cuts] 的 `Cut k at X.XXs` |
| 台词第 i 句 | 节点内 `The presenter ([Image 1] face/hair, target-character-image clothing, 语言) says at a natural pace: "…"` |
| 台词为空的延续镜 | 节点内 `Continue the same utterance started in Shot N without pausing or restarting` |
| `scene.environment` | [Core Task] 的 `Scene/lighting EXACTLY: …`，是场景与光线的唯一文字来源 |
| `scene.actions[i]` | 节点开头 `Shot i …: <动作>;`，是每镜提示词预算的大头，按 C4 三段式写；同时作为该镜的「画面」交给台词评审 |
| `scene.framings[i]` | 节点内 `FRAMING/CAMERA: …`，写景别、机位、构图和人物的视线、表情（C14） |
| `scene.physics` | [Core Task]，紧跟固定物理条款 |
| `scene.identityAnchors` | [Core Task] 的 `HARD IDENTITY ANCHORS …`，覆盖模型从角色图自动识别的锚点 |
| `scene.transitions` | [Transitions & Cuts]，每个边界一行 |
| `scene.outfit`、`scene.camera` | **不读取**（见 C10） |
| 入参 `outfitDescription` | [Core Task] 的服装锁定 |
| 入参 `presenter`、`productName` | [Core Task] 的人物描述、商品名 |
| 入参 `requirements` | [Camera & Core Constraints] 末尾，同样受第 6 节正文禁令约束 |

---

## 1. 分镜边界 `bounds`

- **A1** 以 0 开始、严格递增、至少 2 个镜头。违反：`replicateBounds 须以 0 开始、严格递增，至少 2 镜`。
- **A2** 每镜时长 ≥ 1.5 秒。违反：`每镜时长须 ≥1.5s`。
- **A3** 末值与参考片时长相差 ≤ 0.5 秒。违反：`分镜末值 … 须≈参考片时长`。
- **A4** motion 路径一次生成，总长 ≤ 30 秒。违反：`motion 模式（复刻默认，规则24）仅支持 ≤30s 整片一次生成`。

镜头数由动作装得下决定，不照搬原片镜头数。

---

## 2. 口播台词 `script`

- **B1** 两种格式：逐镜字符串数组，或 `{"language","sellingPoints":[],"lines":[{"shot":1,"text":"…"}]}`。条数必须等于镜头数。违反：`台词须为逐镜字符串数组，或 {"lines":[{"shot":1,"text":"…"}]} 形式`、`须逐镜 N 条台词（跨镜连读的延续镜给空串）`。
- **B2** 空串只允许紧跟在有台词的镜头之后（表示这句延续到下一镜）；第 1 镜不能空。违反：`镜头N 空台词只能紧跟有台词的镜头`。
- **B3** **每句的字数只按它所在那一镜的自身时长算**，延续镜不增加预算。
  - 中文：汉字数 ≤ 镜长 × 5 × 1.15（标点不计）。违反：`中文N字>Ds×5字/s×1.15`。
  - 英文：词数 ≤ 镜长 × 2.8 × 1.15。违反：`英文N词>Ds×2.8词/s×1.15`。
  - 同一条规则在三处执行：手写台词闸、整片提示词闸、运行时 gate-video-prompt（`节奏偏快：镜头 …`）。三处的窗口一致，都是本镜时长。
- **B4** 自然节奏是每秒 3 个汉字（英文 2 个词）。上限是「念得完」，不是「念得自然」；贴着上限写会被赶词。想让一句话长一点，加长说话那一镜，而不是把台词拆到下一镜。
- **B5** 台词文本里不要有英文双引号 `"`。节点里的引号内容会被当成台词统计，多出来的引号会算错字数。
- **B6** 逐句评审三项，任一项不过即低于 4 分，会被改写或标记：
  1. 通顺：念出来别扭、语序混乱、句子残缺、书面语或翻译腔、为凑时长填字，都不合格。
  2. 画面一致：句中讲的部位、动作或使用状态必须出现在本镜 `actions` 里；逐字复述画面的名词短语同样不合格，要讲它好在哪。
  3. 得体：符合品类调性与当地口语习惯，不夸张、不油腻，不编造价格、功效或经历。
- **B7** 全片整体评审三项，同样 4 分及格：
  1. 逻辑：按顺序连读是一条主线，相邻句有承接或递进，结尾有落点。
  2. 美感：长短句交错、有节奏，全片有一个记得住的表达。
  3. 围绕商品：**全片整体**围绕这件商品。单句可以是承接、情绪反应或与观众互动，不要求句句介绍商品；整段与商品无关的寒暄、抒情才不合格。
- **B8** 禁用套话：刚刚好、超好用、绝了、爱了、yyds、闭眼入、家人们、宝子们、谁懂啊、不允许你还不知道、不踩雷、心情都不一样。同一卖点全片只说一次。
- **B9** 只写已证实的商品事实（外观、材质、用法、使用场景、使用感受）；不编造价格、优惠、功效或经历。台词里提到的服装、道具必须和画面一致。
- **B10** 评审低于 4 分的句子默认由写手模型重写一次，重写稿的密度上限同样按本镜时长算。传入 `replicateScriptReview: 'flag'` 时只记录评审意见，台词逐字保留。手写稿建议用 `'flag'`，由人决定是否修改。
- **B11** 空台词只用于「上一句确实读不完」的延续镜：上一句字数须大于上一镜时长 × 自然速率（中文 3 字/秒）。空台词会被编译成「继续说上一句、嘴持续动」，上一句其实读得完时模型只能自己填词（2026-12-04 黄鱼酥：第 3 镜「来，尝一条！」2 秒读完，第 4 镜留空，成片多出一句台外语）。想要安静的插入镜，就给这一镜写一句短台词，或不要这一镜。转场条目的 `dialogue` 须与台词表一致：句子已读完就写「the Shot N sentence is finished before the cut」，不写「continues across the cut」。违反：`空台词，但上一句`。

---

## 3. 场景表 `scene`（旧编译路径）

- **C1** 必须是 JSON 对象。`environment` ≥ 20 个字符，写明场景、陈设、光线冷暖与曝光水平。违反：`environment 缺失或过短（须写明场景/陈设/光线冷暖与曝光水平）`。
- **C2** `actions` 与 `framings` 都是数组，条数等于镜头数。`actions` 每条 ≥ 10 个字符，`framings` 每条 ≥ 6 个字符。违反：`actions 须为 N 条英文描述（与分镜一一对应，每条≥10 字符）`、`Shot N 缺显式动作描述`、`Shot N 缺镜头远近/机位描述`。
- **C3** 场景描述必须来自本次对原片的抽帧，不沿用旧任务文案；要写出实测的曝光水平（明亮高调或中低调）。固定条款里另有一句中低调的光线描述，场景文字是你唯一能纠正它的地方。
- **C4** `actions[i]` 写一个主动作的完整过程，这是每镜提示词预算的大头，分三段写：
  1. **起手状态**：哪只手握着什么、在哪、道具当前状态。第 2 镜起就是上一个切点的 `incoming`（见 C13）。
  2. **过程**：按发生顺序写握持点、接触点、移动方向、快慢，以及每个阶段看得见的变化（撕口沿哪条线变宽、哪一角先离开、手指何时松开）。写过程，不写结果（`the mask slides out`、`so the snacks slide out` 都只有结果）。对照商品的真实用法写，不照搬原片动作。
  3. **收尾状态**：结束时手和道具在哪、什么状态，就是下一个切点的 `outgoing`。

  一镜只有一个主动作，多个动作拆镜（见 C12）。后面要操作的部件，从首帧起就必须处在可操作的状态（例如要按喷头，瓶盖一开始就已经取下放在台面上）。违反的后果不报错，但成片会出现瞬移或穿模。固定条款原文：`Props that will be used later must already be visible in their resting position from the first frame`。
  教训（2026-12-04 面膜）：第 2 镜只写了一句结果「撕开、倒出、放袋」，成片里袋子沿硬折线对折、面膜卡在折里，动作机械。文末示例 scene.json 的第 2、3 镜是按三段式写的，可以照抄结构。
- **C5** 切点两侧每个物体的状态一致。任何变化只能在镜内以连续动作发生，不能发生在切点上。固定条款原文：`CUT STATE LOCK: the state of every object is identical on both sides of every cut`。
- **C6** `actions` 和 `framings` 里不要出现英文双引号（原因见 B5）。
- **C7** 不写走入、步入、入画、走向台面、建置广角、推近、拉远。首镜直接开拍，人物已在画面里，手里已拿着商品，镜内机位固定。
  - 肯定句里出现 `walks in / walks into / steps in / steps into / enters the frame / enters the shot / approaches the counter / establishing shot` 即 FAIL：`复刻整片禁止无中生有的开场：不得写走入/步入/入画/走向台面/建置广角，参考片没有的走位/建置不得强加`。
  - 含 no / not / never / without / do not / cannot / must not / 禁止 / 不得 / 不要 的句子会被跳过，不算违规。
  - 开场锚点与机位固定句由编译器自动注入（见第 5 节），不用手写。
- **C8** `physics` 是自由文本，紧跟在固定物理条款之后。用它写清本片的道具状态链和任何「魔术时刻」的物理过程，不要重复固定条款已有的内容（铰链连续旋转、手指不穿透物体等）。
- **C9** `identityAnchors` 用英文写 3–5 个最可辨识的面部特征，只写角色图里真实可见的。给了它，就不再使用模型从角色图自动识别的锚点。
- **C10** `scene.outfit` 和 `scene.camera` **不会被读取**。服装写入参 `outfitDescription`；逐镜机位写在 `framings` 里。把服装写在 `scene.outfit` 里等于没写。
- **C11** `environment` 按本次抽帧逐项写出可见陈设（墙面、门窗、灯、台面、镜子等，不少于 5 项），不写帧里没有的东西。赶时间容易写得笼统，比旧稿丢细节。预检在陈设少于 5 项时提示：`environment 陈设偏少`（只提示，不拦）。
- **C12** 镜长按动作排预算，不只按台词。台词有密度闸，动作没有：台词占满镜长时还排着多个连续动作（撕开、倒出、放袋），模型只能赶在说话的同时把动作瞬完，然后静止到切点，过程看起来机械。一镜一个主动作（C4）；要两个动作，就让台词读完后镜内还留得出动作时间，或拆成两镜。动作写成看得见的过程（握持点、接触点、动作阶段），不写结果（`slides out`）；写之前对照商品的真实用法，湿贴片面膜是捏住一角抽出，不是倒出来。预检在台词按自然语速读完后所剩时间不足 0.5 秒且动作不少于 2 个时提示：`个连续动作`（只提示，不拦；动作数按 then / , and / ; and / before / after / 然后 / 接着 数，逗号后直接换动词的写法数不到，所以是下限）。教训（2026-12-04 面膜）：第 2 镜 3.2 秒，6 个词的台词读完后只剩 0.2 秒，却排了撕开、倒出、放袋三个动作；成片里袋子沿硬折线对折，面膜没有滑出。同一形态在另外两条已生成片里也抽帧确认存在（动作在前 1–1.5 秒赶完后定格），只是结果正确、没人察觉，所以这条提示不代表成片一定出错。
- **C13** 镜间衔接写进镜头自己的 `actions`，不能只写在转场段。切点 k 的 `incoming` 是第 k+1 镜的起手状态，`outgoing` 是第 k 镜的收尾状态，两边的动作文本里都要有。预检按内容词（去停用词、按词干）重合校验，重合不足一半即 FAIL：`镜头N 的动作里没写它的起手状态（切点M 入画：…）`、`镜头N 的动作里没写它的收尾状态（切点M 出画：…）`，报错里列出缺的词。阈值是经验值，手写时直接沿用切点字段里的名词和动词就不会误报。
  教训（2026-12-04 面膜）：切点 1 声明「左手手指到达袋口」，第 1 镜的动作里却只写了左手搭在盒边，没有伸手的过程；衔接只写在转场段，模型只能靠猜补上这段。
- **C14** `framings[i]` 写画面：景别、机位、构图、主体位置，以及人物的视线、表情、情绪。画面里有脸（`face`、`head`、`chest`、`waist` 等）时，`actions[i]` 或 `framings[i]` 至少一处要写到表情或视线，否则 FAIL：`镜头N 画面里有脸，但动作和 framings 都没写表情、情绪或视线`。预算上动作细节占大头、画面占小部分；`framings[i]` 比 `actions[i]` 还长时预检提示：`画面描述（framings）比动作描述还长`（只提示，不拦）。

---

## 4. 转场 `scene.transitions`（旧编译路径）

`transitions` 可以整体省略，省略时由转场模型设计（手写前先加载 `ai-transition-prompts`）。一旦提供，必须逐边界覆盖。

- **D1** 条数 = 镜头数 − 1。违反：`转场数量 X/Y，必须逐边界覆盖`。
- **D2** 第 i 条的 `at` 与 `bounds[i+1]` 相差 ≤ 0.35 秒。违反：`切点N时间 … 未对齐参考边界`。
- **D3** `type` 必须写明转场类型，取值含以下之一（正式术语优先，斜杠后为兼容别名）：`cut` / 硬切 / `clean hard cut`、`match on action` / `cutting on action` / `action match` / 动作匹配、`graphic match` / 图形匹配、`eyeline` / `gaze` / 视线、`natural wipe` / `foreground wipe` / `occlusion` / 遮挡、`whip pan` / 甩镜、`whip zoom` / `crash zoom` / 快速变焦、`push-in` / `dolly in` / 推近、`pull-out` / `dolly out` / 拉远、`smash cut` / 硬切冲击、`fade to black` / `dip to black` / 黑场、`J-cut` / `L-cut` / 声音、`jump cut` / 跳切、`impact` / 撞击、`roll` / 旋转。违反：`切点N缺明确转场类型`。
- **D4** `outgoing`、`incoming`、`continuity`、`condition`、`dialogue` 五个字段各 ≥ 8 个字符。违反：`切点N缺上一镜动作阶段 / 下一镜继续阶段 / 连续性锚点 / 可见切点条件 / 口播跨切点策略`。
- **D5** `condition` 必须写具体的手、道具、视线、遮挡或镜头运动状态。写成 `previous shot action settled`、`same light and product state`、`上一镜头动作稳定帧` 即 FAIL：`切点N条件过于空泛，须写具体手、道具、视线、遮挡或镜头运动状态`。
- **D6** `dialogue` 必须写明不截断音节，内容含 `syllable / phoneme / pause / sentence / dialogue / 音节 / 音素 / 停顿 / 句 / 口播` 之一。违反：`切点N口播策略须明确不截断音节并保持原生同步`。
- **D7** 类型相关的附加要求：
  - `occlusion` / 遮挡：`outgoing`、`incoming`、`condition` 合起来须出现 `full / complete / 全部 / 完全`。违反：`切点N遮挡转场须写明完整覆盖与退出条件`。
  - `whip pan` / 甩镜：同上三字段须出现 `left / right / up / down / 左 / 右 / 上 / 下`。违反：`切点N甩镜须写明一致方向`。
  - `J-cut` / `L-cut` / 声音：须另给 `audio` 字段，≥ 8 个字符。违反：`切点N声音转场须写明跨切点音频`。
  - `crash zoom` / `snap zoom` / `whip zoom` / `push-in` / `dolly in` / `pull-out` / `dolly out` / 变焦 / 推近 / 拉远 / 穿透：`outgoing`、`incoming`、`condition` 合起来必须写明推近或拉远方向（`in / into / out / back / toward / 进 / 出 / 退 / 穿`）。违反：`切点N变焦转场须写明推近或拉远方向`。
- **D8** 进入提示词的格式（每个字段一个短语，转场模型同样要求单字段 ≤ 80 个英文字符）：

  ```
  - Cut k at X.XXs (Shot k+1→Shot k+2): {type}; condition: OUT {outgoing}; IN {incoming}; LOCK {continuity}; CUT {condition}; SPEECH {dialogue}; AUDIO {audio}
  ```

---

## 5. 固定条款：旧编译路径自动注入，手写全文须自己写

旧编译路径由编译器固定写入以下内容，并要求 wan3-pe 优化器逐字保留；优化后缺任何一项，代码会自动回灌。手写全文（P 节）没有这一步，每一项都要自己写进全文。

| 内容 | 必须出现的字面量 | 缺失时报错 |
|---|---|---|
| 哈苏中画幅写实 | `Hasselblad medium-format` | `缺哈苏摄影写实风格条款` |
| 皮肤不过滑不过亮 | `pores`、`OVER-SMOOTH OR OVER-BRIGHT` | `缺皮肤不过滑不过亮条款` |
| 环境光不过亮 | `OVER-BRIGHT`、`flood-filled` | `缺环境光不过亮条款` |
| 动作物理 | `hinge pivot`、`remains visible in every` | `缺动作物理自然性条款`、`缺物体恒存条款` |
| 负面词 | `airbrushed skin` | `负面词缺 airbrushed/beauty-filter 类` |
| 原生对口型 | `audio:true` 或 `Native lip-synced` | `缺原生对口型声明` |
| 音频隔离 | `never reuse the original soundtrack`、`reused original soundtrack` | `音频隔离闸门 FAIL（规则17）` |
| 开场不新增、机位固定 | `NO ADDED OPENING` | `复刻整片须写明开场直接按镜头表/参考片开拍、无新增开场` |
| 场景参考图绑定 | `[Image N] is the room set` | `场景参考图须显式绑定为环境` |
| 素材绑定 | [Core Task] 里 ≥ 2 个 `Image N`，人物绑定带 `only` | `wan3-pe: [Core Task] 素材绑定不足`、`wan3-pe: 人物绑定缺采用范围` |
| 转场段 | 每个边界一行 | `转场设计 X/Y 边界缺失`、`[转场与切点] 只有 N 行有效内容` |

- **E1** 手写全文 ≤ 10000 字符（P1）。旧编译路径的编译稿 ≤ 19000 个字符，编译后和优化后各检一次，违反：`Wan3 prompt N字符超过本地安全上限19000（服务端硬上限20000）`。

两处固定条款与「画面里的魔术」相冲突：物理条款写着物体不得凭空出现或消失，负面词含 `teleporting objects`、`disappearing objects`。原片有物品变化、揭幕一类效果时，在 `scene.physics` 里用一句话把这段变化的物理过程写清楚（由什么动作引起、在哪里发生），不要指望它在切点之间自己发生。

---

## 6. 运行时 `gate-video-prompt.mjs --strict --wan3pe --lipsync --single-person`

这一道闸扫描**整份提示词**，所以 `environment`、`actions`、`framings`、`physics`、`requirements` 里的文字都受它约束。

- **F1** 画幅、分辨率、帧率不进任何正文段落：`16:9`、`9:16`、`21:9`、`4:3`、`3:4`、`1:1`、`480P`、`720P`、`1080P`、`N fps`、`N 帧/秒`。违反：`API 参数「…」出现在正文（画幅/分辨率只作 API 参数，不进任何正文段落）`。
- **F2** 整数秒数（`N 秒`、`N sec`、`N seconds`，N 不含小数）只能出现在 [Plot Summary] 的分镜时间戳里。其他段落一律不许。小数秒（`0.5 seconds`）不受限。违反：`API 参数「…」出现在剧情段之外（总时长只作 API 参数；分镜时间戳只允许在剧情段内）`。
- **F3** `旁白`、`voiceover`、`narration` 只允许出现在 [Plot Summary] 的镜头节点里。手写字段里不要用这些词。违反：`口播/旁白未放入剧情段对应节点（须标注说话人与语言）`。
- **F4** 单人任务：正文里不得出现分屏构图词：`split-screen`、`diptych`、`two panels`、`both panels`、`two vertical panels`、`分屏`、`双panel`、`左右两panel`。否定句（`no split-screen`）和负面清单不算违规。违反：`单人任务（--single-person）禁止分屏/diptych/双panel 等多人形构图`、`单人任务禁止分屏/双panel`。
- **F5** 不得写静音生成后混音：`generate silent`、`model stays silent`、`post-production voiceover`、`生成静音`、`混参考原声`、`后期混…口播`、`TTS`、`later mixes`。违反：`--lipsync: 出镜口播必须模型 audio:true 原生生成对口型对白`、`出镜口播必须原生对口型，禁静音+后期混音`。
- **F6** 剧情段必须有绑定说话人的逐字台词（`says: "…"`）。违反：`--lipsync: 剧情段须有绑定说话人的逐字台词`。
- **F7** 行首的编号项（`1. …`）一律被计为镜头节点：`requirements` 接在约束段同一行末尾，写单行不会入计数；一旦以换行开头或含换行，节点数就会超过转场行数，报 `[转场与切点] 只有 N 行有效内容，少于 N+1 个切点边界`。补充要求写成不带编号的单行短句。另：动作描述里的英文双引号内容会被当成台词计字，与台词叠加后按本镜时长判密度（`节奏偏快`），动作里不要加引号。
- **F8** 开场不新增、机位固定、场景参考图绑定，见第 5 节表格。

---

## 7. 任务入参

- **G0** 两条路径二选一：`replicatePrompt`（全文，P 节，≤ 10000 字符）或 `replicateScene`（场景表 JSON，旧路径）。复刻模式下都不给时任务只抽出参考片目检帧并返回 `needsScene`；口播模式下给了 `replicatePrompt` 就不调规划模型、不编译、不精修参考图（P9）。
- **G1** 参考图编号：图 1 角色、图 2 商品；可选服装图编号不得与它们重复。场景参考帧排在全部参考图之后，默认是图 3。
- **G2** 场景参考帧的时间点 `replicateSceneFrame`：0–1 的比例，或大于 1 时视为秒数，缺省 0.5；`false` 关闭。违反：`replicateSceneFrame 须为 0–1 比例或参考片内秒数`。选露出房间最多、人物最少的一帧。
- **G3** 旧编译路径的绑定句由编译器固定写入；手写全文要自己写这两句（`[Image N] is the room set of the reference film`，只复制房间，忽略其中人物与物品），只保留这一到两句。

---

## 8. 示例（能通过预检）

边界：`0,3,6,9,12`（参考片 12 秒，4 个镜头，每镜 3 秒；每句台词自然目标 9 个汉字、上限 17 个汉字）。

### 示例 scene.json

```json
{
  "environment": "A bright home kitchen: white cabinets along the back wall, a light wooden counter, a window on the left with soft daylight and greenery outside, a small potted plant at the left end of the counter, bright and airy exposure with no harsh shadows",
  "identityAnchors": "short black bob with wispy strands over the forehead, slim oval face, large dark-brown eyes, soft full lips",
  "physics": "The pouch is sealed in Shot 1, torn open during Shot 2 and empty from Shot 3 on; the clear glass bowl stays in place on the counter; the snacks are rigid and dry",
  "actions": [
    "She is already standing behind the counter with the sealed snack pouch held upright in her right hand at chest height, its printed front square to the lens, the empty clear glass bowl on the counter in front of her and her left hand resting beside the bowl; toward the end of the shot her left fingertips reach the top notch of the pouch and close around it, so the shot ends with her left fingertips gripping the top notch",
    "Her left fingertips are already gripping the top notch of the sealed pouch, which still stands upright in her right hand with its printed front to the lens; she pulls the notch down and across in one slow continuous tear, the tear line opening corner by corner along the top seam, the small foil edge curling up as it separates, until the top edge is fully open and hangs loose in her right hand",
    "The torn pouch is already held open in her right hand, upright, above the clear glass bowl, her left fingertips steadying its base; she tilts it forward over the bowl and the snacks slide out in a loose stream, dropping into the bowl with small bounces as the pouch empties gradually, until it is tilted fully upside down and the last snacks land in the glass bowl",
    "She lifts the empty torn pouch in her right hand up beside her face with its printed front to the lens, the clear glass bowl of snacks on the counter in front of her, her eyes on the lens with a small satisfied smile"
  ],
  "framings": [
    "fixed eye-level medium shot from across the counter, her face and the pouch centred, a friendly smile into the lens",
    "fixed medium close-up of her hands and the top of the pouch at chest level, her chin and eyes at the top of frame, brows slightly raised in concentration",
    "fixed medium close-up from slightly above, her hands, the pouch and the glass bowl centred below her face, her eyes following the falling snacks",
    "fixed eye-level medium shot from across the counter, her face and the pouch centred"
  ],
  "transitions": [
    {
      "at": 3,
      "type": "action match cut",
      "outgoing": "her left fingertips closed around the top notch of the sealed pouch, its printed front still to the lens",
      "incoming": "the same pouch still upright in her right hand, her left fingertips already gripping the top notch as the tear begins",
      "continuity": "same pouch, same right hand holding it, same counter and glass bowl position, same light",
      "condition": "cut on the first frame her left fingertips grip the top notch",
      "dialogue": "the Shot 1 sentence is finished before the cut; the Shot 2 line starts after the cut"
    },
    {
      "at": 6,
      "type": "clean hard cut",
      "outgoing": "the top edge of the pouch fully open and hanging loose in her right hand, the pouch still upright",
      "incoming": "the same torn pouch held open in her right hand, upright, above the glass bowl",
      "continuity": "same torn pouch in the same right hand, same bowl, same counter and light direction",
      "condition": "cut when the torn top edge comes to rest",
      "dialogue": "the Shot 2 sentence ends before the cut; the Shot 3 line starts after the cut"
    },
    {
      "at": 9,
      "type": "clean hard cut",
      "outgoing": "the last snacks land in the glass bowl, the empty pouch tilted fully upside down in her right hand",
      "incoming": "the same empty torn pouch upright in her right hand beside her face, the filled glass bowl on the counter in front of her",
      "continuity": "same torn pouch, same bowl of snacks, same light",
      "condition": "cut when the last snacks have settled in the bowl",
      "dialogue": "the Shot 3 sentence is finished before the cut; the Shot 4 line starts after the cut"
    }
  ]
}
```

### 示例 prompt.txt

手写全文（`replicatePrompt`）的范本，与上面的 scene.json / script.json 是同一单：边界 `0,3,6,9,12`，图 3 是场景参考帧。空壳结构见 `templates/prompt.txt`。

```text
[Core Task]
Generate a real-photography UGC product-promotion film in ONE continuous generation, single person full-frame. The presenter is the young woman in [Image 1]: lock her face and hair identity ONLY from [Image 1] - short black bob with wispy strands over the forehead, slim oval face, large dark-brown eyes, soft full lips; do not restyle her hair or invent moles. She wears exactly the pale-blue cotton shirt seen in [Image 1], identical in every frame. The product is the snack pouch from [Image 2]: a standing foil pouch with a top notch, its front print copied exactly as shown; lock structure, material, colour and label ONLY from [Image 2]. Do not copy the background of the images. [Image 3] is the room set of the reference film, copied ONLY for the environment; ignore the person, clothing and objects visible in [Image 3]. Scene/lighting EXACTLY: a bright home kitchen with white cabinets along the back wall, a light wooden counter, a window on the left with soft daylight and greenery outside, a small potted plant at the left end of the counter, bright airy exposure with no harsh shadows.
Hasselblad medium-format photographic realism: SKIN MUST NOT BE OVER-SMOOTH OR OVER-BRIGHT - visible pores and micro-texture, natural face exposure matching scene light; organic depth-of-field falloff, fine film grain, natural colour with gentle highlight rolloff, real fabric weave and wrinkles, natural motion blur on moving hands and objects. ENVIRONMENT LIGHT MUST NOT BE OVER-BRIGHT: exposure consistent across shots, directional light with physical falloff, retained shadow detail, no flood-filled bright ambient, no blown highlights. PHYSICS: any hinged part rotates continuously on its visible hinge pivot (never detached or floating); held objects travel with the same hand, fingers never intersect solid edges, grip and contact points stay continuous, slow eased start and stop, one main action per beat; once an object is revealed it remains visible in every subsequent frame until explicitly placed down. The pouch is sealed in Shot 1, torn open during Shot 2 and empty from Shot 3 on; the clear glass bowl stays in place on the counter; the snacks are rigid and dry.

[Plot Summary]
1. Shot 1 0.00-3.00 sec: She is already standing behind the counter with the sealed snack pouch held upright in her right hand at chest height, its printed front square to the lens, the empty clear glass bowl on the counter in front of her and her left hand resting beside the bowl; toward the end of the shot her left fingertips reach the top notch of the pouch and close around it, so the shot ends with her left fingertips gripping the top notch; FRAMING/CAMERA: fixed eye-level medium shot from across the counter, her face and the pouch centred, a friendly smile into the lens. The presenter says at a natural pace: "馋了？先看这包。"
2. Shot 2 3.00-6.00 sec: Her left fingertips are already gripping the top notch of the sealed pouch, which still stands upright in her right hand with its printed front to the lens; she pulls the notch down and across in one slow continuous tear, the tear line opening corner by corner along the top seam, the small foil edge curling up as it separates, until the top edge is fully open and hangs loose in her right hand; FRAMING/CAMERA: fixed medium close-up of her hands and the top of the pouch at chest level, her chin and eyes at the top of frame, brows slightly raised in concentration. The presenter says at a natural pace: "轻轻一撕，香味就出来了。"
3. Shot 3 6.00-9.00 sec: The torn pouch is already held open in her right hand, upright, above the clear glass bowl, her left fingertips steadying its base; she tilts it forward over the bowl and the snacks slide out in a loose stream, dropping into the bowl with small bounces as the pouch empties gradually, until it is tilted fully upside down and the last snacks land in the glass bowl; FRAMING/CAMERA: fixed high-angle close-up of her hands, the top of the pouch and the glass bowl filling the frame, her eyes following the falling snacks. The presenter says at a natural pace: "酥脆掉渣，看着就馋。"
4. Shot 4 9.00-12.00 sec: The empty torn pouch is already upright in her right hand beside her face, the filled clear glass bowl on the counter in front of her; she lifts the pouch a little higher beside her face, its printed front square to the lens, and holds it there with a small satisfied nod; FRAMING/CAMERA: fixed eye-level medium shot from across the counter, her face and the pouch centred, a satisfied smile into the lens. The presenter says at a natural pace: "解馋就选它！"

[Audio Style]
Native lip-synced Chinese dialogue generated by the model (audio:true) across the whole film, continuous over cuts, spoken straight to the lens in a warm conversational tone; natural room tone; no music in generation; voice and room tone only; never reuse the original soundtrack or the original speech of any reference film. SPEAK ONLY THE WRITTEN LINE, VERBATIM, ONCE: no ad-lib, extra words or mumbling to fill the shot; calm unhurried pace, finish each line cleanly, then keep the mouth at rest and stay silent while the hands keep moving.

[Camera & Core Constraints]
Fixed camera per shot, framing follows each FRAMING/CAMERA note; only one person on screen; product stable and undistorted; slow fluid continuous motion with eased starts and stops; each shot ends with the hands still moving or on a clear change of shot size, never on a settled pose; shot size and framing change only at cuts, never inside a shot; dialogue continuity outranks exact cut timing. NO ADDED OPENING: the film opens directly on the framing and position of Shot 1; the presenter is already in frame holding the pouch. No walk-in, step-in, establishing shot, push-in or pull-back; within every shot the camera does not move (fixed distance, fixed height). CUT STATE LOCK: the state of every object is identical on both sides of every cut - hand placement, pouch and bowl state and light must not change at a cut; any change of state happens as a continuous action inside a shot, never across a cut. Props that will be used later must already be visible in their resting position from the first frame.

[Transitions & Cuts]
- Cut 1 at 3.00s (Shot 1→Shot 2): action match cut; cut as her left fingertips close around the top notch, the framing jumping from medium shot to medium close-up; the Shot 1 line finishes before the cut.
- Cut 2 at 6.00s (Shot 2→Shot 3): clean hard cut; cut as the torn top edge falls open, the framing jumping from medium close-up to close-up; the Shot 2 line finishes before the cut.
- Cut 3 at 9.00s (Shot 3→Shot 4): clean hard cut; cut as the last snacks land in the bowl, the framing jumping from close-up to medium shot; the Shot 3 line finishes before the cut.

[Negative Prompts]
second person, split-screen, diptych, two panels, subtitles, watermark, morphing transition, camera shake, fast motion, robotic stiff motion, identity drift, plastic waxy skin, airbrushed skin, beauty filter, overexposed face, overlit environment, flood lighting, blown highlights, CG render look, teleporting objects, disappearing objects, finger clipping, extra fingers, missing fingers, invented packaging text, reused original soundtrack, speech restart at cut, ad-lib, long static hold, frozen waiting pose, re-graded color
```

### 示例 script.json

```json
{
  "language": "zh",
  "sellingPoints": ["酥脆", "解馋"],
  "lines": [
    { "shot": 1, "text": "馋了？先看这包。" },
    { "shot": 2, "text": "轻轻一撕，香味就出来了。" },
    { "shot": 3, "text": "酥脆掉渣，看着就馋。" },
    { "shot": 4, "text": "解馋就选它！" }
  ]
}
```

示例的空壳版本在 `templates/`。

---

## 9. 出处索引

下表把规则钉到闸门源码上。源文件简称：

- `engine`：`native-engine.mjs`（手写场景闸、手写台词闸、任务入参）
- `live`：`replicate-live.mjs`（转场方案闸、密度、整片提示词闸、音频隔离闸、固定条款）
- `gate`：`scripts/gate-video-prompt.mjs`（运行时提示词闸）
- `plan`：`clipforge/src/lib/ugc-plan.ts`（台词写法与评审标准）

「须存在的字面量」列里的每个字面量都必须仍然出现在对应源文件中，否则测试失败。

| 规则 | 源 | 须存在的字面量 |
|---|---|---|
| A1 | engine | `replicateBounds 须以 0 开始、严格递增，至少 2 镜` |
| A2 | engine | `每镜时长须 ≥1.5s` |
| A3 | engine | `须≈参考片时长` |
| A4 | engine | `仅支持 ≤30s 整片一次生成` |
| B1 | engine | `台词须为逐镜字符串数组`、`条台词（跨镜连读的延续镜给空串）` |
| B2 | engine | `空台词只能紧跟有台词的镜头` |
| B3 | live | `×5字/s×1.15`、`×2.8词/s×1.15` |
| B3 | engine | `bounds[i+1]-bounds[i],p.language` |
| B3 | gate | `节奏偏快：镜头` |
| B5 | gate | `const quotes = [...n.matchAll(/["“]([^"”]+)["”]/g)].map(m => m[1]).join('');` |
| B6 | plan | `台词评审标准：逐句评审，另评全片整体。每句按三项打 1–5 分`、`画面一致：句中讲的部位、动作或使用状态须在本镜画面里出现` |
| B7 | plan | `全片整体分（overall.score）任一不过即低于 4 分`、`围绕商品：全片整体围绕这件商品` |
| B8 | plan | `刚刚好、超好用、绝了、爱了、yyds、闭眼入、家人们`、`同一卖点全片只说一次` |
| B9 | plan | `只写已证实的商品事实` |
| B10 | engine | `replicateScriptReview==='flag'` |
| B11 | live | `Continue the same utterance started in Shot`、`lips keep articulating the ongoing sentence` |
| B11 | skill | `空台词，但上一句` |
| C1 | engine | `environment 缺失或过短（须写明场景/陈设/光线冷暖与曝光水平）` |
| C11 | skill | `environment 陈设偏少` |
| C12 | skill | `个连续动作`、`MIN_ACTION_SEC = 0.5` |
| C13 | live | `没写它的起手状态`、`没写它的收尾状态` |
| C14 | live | `画面里有脸，但动作和 framings 都没写表情`、`画面描述（framings）比动作描述还长` |
| P1 | live | `WAN3_PROMPT_LEAN_LIMIT=10000`、`字符超过上限` |
| P1 | engine | `手写提示词长度闸门 FAIL` |
| P2 | skill | `不是篇幅最大的一段` |
| P3 | live | `缺逐镜行`、`动作描述仅`、`缺 FRAMING/CAMERA 机位描述`、`与分镜边界` |
| P4 | live | `新商品台词未逐字入剧情段` |
| P5 | skill | `没有共同的手或道具`、`画面里有脸，但逐镜行的动作和 FRAMING/CAMERA 都没写表情`、`逐镜行的开头与上一镜的结尾` |
| P7 | engine | `replicatePrompt 模式须同时提供 replicateScript` |
| C2 | engine | `条英文描述（与分镜一一对应，每条≥${min} 字符）` |
| C2 | live | `缺显式动作描述`、`缺镜头远近/机位描述` |
| C4 | live | `Props that will be used later must already be visible in their resting position from the first frame` |
| C5 | live | `CUT STATE LOCK: the state of every object is identical on both sides of every cut` |
| C7 | gate | `复刻整片禁止无中生有的开场：不得写走入/步入/入画/走向台面/建置广角` |
| C10 | engine | `const outfit=p.outfitDescription||` |
| C9 | live | `HARD IDENTITY ANCHORS reproduced visibly` |
| P6 | live | `缺哈苏摄影写实风格条款`、`OVER-SMOOTH OR OVER-BRIGHT`、`remains visible in every` |
| P6 | engine | `written:writtenPrompt!=null` |
| D1 | live | `转场数量`、`必须逐边界覆盖` |
| D2 | live | `未对齐参考边界` |
| D3 | live | `缺明确转场类型` |
| D4 | live | `口播跨切点策略` |
| D5 | live | `条件过于空泛，须写具体手、道具、视线、遮挡或镜头运动状态` |
| D6 | live | `口播策略须明确不截断音节并保持原生同步` |
| D7 | live | `遮挡转场须写明完整覆盖与退出条件`、`甩镜须写明一致方向`、`声音转场须写明跨切点音频`、`变焦转场须写明推近或拉远方向` |
| D8 | live | `OUT ${t.outgoing}; IN ${t.incoming}; LOCK ${t.continuity}; CUT ${t.condition}; SPEECH ${t.dialogue}` |
| E1 | live | `WAN3_PROMPT_SAFE_LIMIT=19000`、`字符超过本地安全上限` |
| E | live | `缺哈苏摄影写实风格条款`、`缺皮肤不过滑不过亮条款`、`缺环境光不过亮条款`、`缺动作物理自然性条款`、`缺物体恒存条款`、`负面词缺 airbrushed/beauty-filter 类`、`缺原生对口型声明`、`never reuse the original soundtrack`、`reused original soundtrack` |
| E | engine | `音频隔离闸门 FAIL（规则17）` |
| E | live | `NO ADDED OPENING: the film opens directly`、`[Image ${n}] is the room set of the reference film` |
| F1 | gate | `出现在正文（画幅/分辨率只作 API 参数，不进任何正文段落）` |
| F2 | gate | `出现在剧情段之外（总时长只作 API 参数；分镜时间戳只允许在剧情段内）` |
| F3 | gate | `口播/旁白未放入剧情段对应节点` |
| F4 | live | `单人任务禁止分屏/双panel` |
| F4 | gate | `禁止分屏/diptych/双panel 等多人形构图` |
| F5 | live | `出镜口播必须原生对口型`、`生成静音|generate silent|model stays silent|后期混.*口播|TTS` |
| F5 | gate | `post-production voiceover|生成静音|混参考原声|后期混.*口播|later mixes`、`出镜口播必须模型 audio:true 原生生成对口型对白` |
| F6 | gate | `剧情段须有绑定说话人的逐字台词` |
| F7 | gate | `分镜时间戳不完整`、`const numberedNodes = text.match(/^\s*\d+[.、]\s+.+$/gm) || [];` |
| F8 | gate | `复刻整片须写明开场直接按镜头表/参考片开拍、无新增开场`、`复刻整片须写明机位固定`、`场景参考图须显式绑定为环境` |
| E | gate | `[转场与切点] 只有`、`必须有转场设计：输出 [转场与切点] 段或逐镜内联转场标记`、`素材绑定不足`、`人物绑定缺采用范围` |
| G1 | engine | `复刻需要独立的目标角色图与商品图` |
| P9 | engine | `手写提示词闸门 FAIL：`、`须等于成片时长`、`replicatePrompt 模式须同时提供 replicateBounds` |
| P10 | skill | `景别相同`、`相邻两镜的景别必须一近一远`、`全片没有特写`、`没写景别` |
| P10 | live | `framing and light must not change at a cut` |
| G2 | engine | `replicateSceneFrame 须为 0–1 比例或参考片内秒数` |
