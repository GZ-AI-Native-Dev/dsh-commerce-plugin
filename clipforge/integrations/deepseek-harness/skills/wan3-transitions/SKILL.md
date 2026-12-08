---
name: wan3-transitions
description: 为 wan3 设计「模型真的能生成出来」的转场，并先按电影学术语校准名称：graphic match（图形匹配）、eyeline match（视线匹配 / POV）、natural wipe（自然划变 / 前景遮挡）、whip pan（甩镜）、whip zoom（急推变焦）、dolly in·out（推拉）、match on action（动作匹配剪辑）、smash cut（冲击硬切）、cut（硬切）、fade to black（淡出黑场）、split edit（J-cut / L-cut）。产出可直接提交的 transitions[] JSON，并同步把执行条款写进逐镜动作与 framings；同时判定哪些炫酷转场 wan3 做不出来、必须下沉到剪辑层。当用户提到转场、无缝衔接、相似形状转场、视线匹配、甩镜、遮挡转场、让 wan3 生成转场视频时加载。附本地 preflight.mjs，建任务前把转场闸门跑一遍。
metadata:
  skill_version: 0.1.0
  owner: clipforge
  tags:
    - video generation
    - wan3
    - transition
---

# wan3 转场：先想清楚模型靠什么完成它

## 何时加载

- 用户要「转场」「无缝衔接」「相似形状 / 视线匹配 / 甩镜 / 遮挡」这类具体转场。
- 要写 `transitions[]`、`[Transitions & Cuts]` 段，或判断某切点该用哪种转场。
- 要判断一个炫酷转场 wan3 能不能做，还是要落到后期。

## 三条硬事实（决定一切写法）

1. **wan3 没有转场滤镜。** `[Transitions & Cuts]` 是给模型的**指令**，不是一段可执行的合成。转场必须由一个**镜内可见的物理事件**完成：轮廓重合、手/物体/墙把画面完全挡住、镜头甩到运动模糊、曝白、黑场。写不出物理事件的（叠化、溶解、故障撕裂、3D 翻转、墨迹、碎玻璃、幕布）wan3 不会做，只会给你一段糊掉的过渡。
2. **转场只在同一次生成内部发生。** 分开生成的两段之间没有模型，只有剪辑：那里只能硬切或叠化。要「模型生成转场」，就得把前后两镜放进同一条 ≤30s 的请求里。
3. **`type` 是闸门枚举，不是自由命名。** 认的取值见下面的术语表；写 `light flash`、`rack focus`、`glitch`、`dissolve` 会直接 FAIL。

## 术语校验：先确认这是不是电影界的词

每条都核过出处。**「正式」= 电影学/剪辑教材有定义；「俗称」= 行业口头常用但教材不单列；「短视频口语」= 平台造词，电影里没有对应概念。**

| 本 skill 的 type | 中文 | 正式术语 | 定义（出处） | 性质 |
|---|---|---|---|---|
| `graphic match` | 图形匹配 | **graphic match**（match cut 的子类） | 两镜的形状、颜色、运动在构图上相配，常用于跨场转场（Wikipedia: Match cut，引 Yale Film Analysis；Bordwell《Film Art》第 6 章） | 正式 |
| `eyeline match` | 视线匹配 | **eyeline match** | 人物看向画外 → 切到他所看的人或物（Wikipedia: Eyeline match；Mascelli《五 C》) | 正式 |
| （POV） | 视点匹配 | **point-of-view shot / subjective shot** | 这是**镜头类型**，不是转场；只能作为 eyeline match 的落点使用 | 正式（是镜头，不是转场） |
| `natural wipe` | 自然划变 | **natural wipe / foreground wipe** | 由场面内元素完成、而非洗印工艺完成的划变：把人物或物体带到镜头前，完全遮挡或虚化画面（Wikipedia: Film transition §Natural wipe；HowToFilmSchool: Foreground wipe） | 正式 |
| `whip pan` | 甩镜 | **whip pan**（别名 flash pan） | 摇得极快、画面糊成条状，常用作转场（Wikipedia: Whip pan） | 正式 |
| `whip zoom` / `crash zoom` | 急推变焦 | **whip zoom**（crash zoom 重定向至此） | 快速推近或拉远，用来把长焦剪到特写（Wikipedia: Whip zoom）；行业口语另有 crash zoom / snap zoom | 正式 |
| `push-in` / `pull-out` | 推 / 拉 | **dolly in / dolly out**（机位移动） | 与 zoom（焦距变化）是两件事，不能混写 | 正式 |
| `match on action` | 动作匹配剪辑 | **cutting on action / matching on action** | 从一个镜头切到另一个**动作相接**的镜头（Wikipedia: Cutting on action） | 正式 |
| `smash cut` | 冲击硬切 | **smash cut** | 在不预期处猛然切场，两侧场景调性反差大（Wikipedia: Smash cut） | 正式 |
| `cut` | 硬切 | **cut** | 三大基本转场之一：cut / dissolve / wipe（Wikipedia: Cut (transition)） | 正式 |
| `fade to black` | 淡出黑场 | **fade-out / fade-in**（dip to black） | 向空白画面过渡（Wikipedia: Dissolve (filmmaking)） | 正式 |
| `J-cut` / `L-cut` | 声音先行 / 延后 | **split edit**（J、L 是其变体） | J：后场声音先于画面进入；L：前场声音延续到下一镜（Wikipedia: J cut / L cut / Split edit） | 正式 |
| `push-in`（媒介 / 传送门） | 媒介切换 / 传送门 | — | 电影里没有对应转场概念，属于 VFX 与动效口语 `portal transition` | 短视频口语 |
| `roll` | 旋转转场 | camera roll（机位动作） | 有这种运动，但没有把它列为转场类型的教材定义 | 俗称 |
| `impact` | 撞屏 | — | 无教材定义；最接近的正式概念是 `smash cut`（剪辑层）与 `whip zoom`（机位层） | 俗称 |
| （拼贴） | 拼贴 | **split screen** / collage | 分屏是正式术语；「拼贴转场」是平台造词 | 正式（分屏） |

**还有一个统摄性概念必须先知道：invisible cut（隐形剪辑）。** 官方定义是「把剪辑点藏起来，让观众以为是一条长镜头」，藏的手段恰恰就是甩镜、前景遮挡、走进黑暗、运动匹配（Wikipedia: Film transition §Invisible cut；Adobe / StudioBinder 同名条目）。本节里 `natural wipe`、`whip pan`、`match on action`、部分 `push-in` 都属于它的实现手段——**所以它们的验收标准只有一个：观众能不能指出切点在哪。能指出，就是失败。**

**这次校验改掉了三个错名：**

- 原写的 `occlusion wipe` 不是术语 → 正确是 **natural wipe**（`type` 写 `natural wipe` 或 `occlusion` 都过闸）。
- 原写的 `action match` 教材里叫 **cutting on action / match on action**（两种写法都过闸）。
- 原写的 `blackout` 正式说法是 **fade to black**（`type` 写 `fade to black` 也过闸）。

## 选型器：先回答四个问题，再选类型

**不要先选类型再看能不能用，要先看现场条件。** 每次用户说「用转场」，按顺序问：

| # | 问题 | 判据 | 结论 |
|---|---|---|---|
| **Q1** | 切点两侧**机位同轴、景别接近**吗？ | 同机位/同高度/同轴，景别差 ≤ 一档 | 是 → `match on action` 可用；否 → **禁用它**（模型切镜是整幅重画，跨轴姿态不守恒，必然退化成硬切） |
| **Q2** | 画面里有没有**能贴到镜头上的东西**？ | 手、前臂、袖子、身体、门、帘、布、路人 | 有 → `natural wipe` 可用；没有 → **不能用**（举在身前的物体在画面里只占几成，永远盖不满） |
| **Q3** | 两镜能否用**同一构图**？ | 同机位、同俯仰、主体同屏幕位置 | 能 → `graphic match` 可用；不能 → 不可用 |
| **Q4** | 这一段**必须人物出镜口播 / 商品细节必须可读**吗？ | 台词要看到嘴、卖点要看清 | 是 → 排除遮挡与俯拍方案，优先 `cut` 或同轴 `match on action` |

### 按素材加分项（商品 / 人物 / 环境）

| 素材特征 | 首选 | 理由 |
|---|---|---|
| 液体、粉末、漩涡、蒸汽、流线 | `graphic match` | 圆形/流线在切点两侧可同位置重合（破壁机漩涡、咖啡注入、倒酒） |
| 长发、手、袖口、围裙 | `natural wipe` | 身体本来就在镜头附近，天然能盖满 |
| 门、帘、走廊、前景植物、路人 | `natural wipe` | 场面内遮挡，物理成立 |
| 镜面、玻璃、水面、镜片 | `graphic match` 或 `natural wipe`（反光盖满） | 见 1B |
| 暗场 / 开灯 / 关灯 / 章节 | `fade to black` | 不依赖任何连续性 |
| 叙事要猛然转折 | `smash cut` | 纯剪辑动作，模型不需要"做效果" |

### 不可用时的替代链

```
跨轴 match on action  →  同轴 match on action  →  natural wipe（有贴镜物）  →  cut
换机位 graphic match  →  natural wipe          →  cut
盖不满的遮挡          →  fade to black         →  cut
```

**默认永远是 `cut`。** 转场是加分项，不是必选项；做不出来就干净硬切，不要用模糊去糊。

## 拆解器：一个转场必须拆成六槽，直接可贴进提示词

模型不懂"match on action"这个词，只懂**两镜各自画什么**。所以每个转场都要写成下面六槽，缺一槽就会退化成硬切：

| 槽 | 写什么 | 反例 |
|---|---|---|
| **TAIL** | 镜 N 收尾的**具体姿态 + 接触点 + 道具状态** | `她放下碗`（太粗，模型自由发挥） |
| **HEAD** | 镜 M 起手的**同一姿态**，名词与动词**逐字复用 TAIL** | `她拿起盖子`（和 TAIL 不同构 → 必然重画） |
| **AXIS** | 机位关系：same axis / same height / cut on the move / new angle | 不写 → 模型默认换一个好看的机位 |
| **OCCLUDER** | 仅 natural wipe：**遮挡物 + 离镜头多近 + 覆盖率 + 持续帧数** | `杯子扫过镜头`（举在身前，盖不满） |
| **EXEMPT** | 要豁免的默认条款（`Fixed camera` / `fast motion` / `no whip`） | 不豁免 → 负面词把动作压回去 |
| **VERIFY** | 抽帧判据：观众能不能指出切点 | 不写 → 无法验收 |

### 硬规则：TAIL 与 HEAD 的用词必须同构

`TAIL` 和 `HEAD` 里描述同一动作的**内容词重合要 ≥ 60%**，否则模型会把两镜当两个独立场景重画。

```
✗ TAIL: hand rising above the lid          HEAD: fingers already touching the lid rim
         （上方 vs 碰到，两个位置 → 必断）

✓ TAIL: right fingers touching the lid rim, thumb on the outer edge, lid flat on the counter
         HEAD: right fingers still touching the lid rim, thumb on the outer edge, lid flat on the counter, hand beginning to lift
         （姿态逐字复用，只改运动动词）
```

### 按类型的拆解要点

| 类型 | TAIL / HEAD 必须共用 | OCCLUDER 必须写 | EXEMPT |
|---|---|---|---|
| `match on action` | 同一只手的指位、道具朝向、身体朝向；**AXIS 必须 same** | — | 该镜 `framings` 写 `camera holds this axis across the cut` |
| `natural wipe` | 遮挡物本体、扫动方向与速度 | **距镜头 10–30cm**、`edge to edge`、`≥2 frames fully covered` | `the specified wipe is intentional and must not be suppressed` |
| `graphic match` | 主体的屏幕位置、直径/高度、朝向 | — | 该镜 `framings` 写死对齐量（如 `subject centred at 45% width`） |
| `fade to black` | 不需要连续性 | — | — |

## 参考实现：真实转场在画面里靠什么成立

看了实拍参考（转场教学片），能读出来的转场只有三种机制，**全都是"两镜的构图关系"，不是"镜内做一个效果"**：

| 机制 | 画面长什么样 | 对两镜的要求 | 我们现行规则的冲突 |
|---|---|---|---|
| **同构图替换** | 圆形洞口 → 同一位置的圆形里换成另一个世界（高尔夫球洞 → 圆形开口） | 两镜**同机位、同景别、主体同位置同大小**，只换内容 | 项目闸门要求「相邻两镜景别一近一远」→ **直接冲突** |
| **连续变焦** | 快速推到脸部极限 → 切 → 从同样极限拉出来（快速变焦转场） | 前镜推到极限、后镜从同一极限起手，速度方向相反 | 「每镜机位固定」+ 负面词 `fast motion` → **被压制** |
| **前景锚定** | 手/身体贴在镜头前占住画面，背景整个换掉，手再移开 | 前景物贴近镜头、占画面 ≥60%，切点落在它没动的时候 | 需要大位移与贴镜，`Fixed camera` 与 `fast motion` 同样压制 |

**结论：转场不是"写一个类型名让模型演"，而是先在分镜层造出上面的构图关系。** 如果这层关系造不出来，任何词都没用，只能硬切。

### 落到 wan3 的判定

- 要 `graphic match`（同构图替换）→ 该切点两侧必须同景别；**与本项目「景别一近一远」闸门互斥，需先决定放开哪条**。
- 要 `whip zoom`（连续变焦）→ 该两镜必须允许镜内变焦，并在 requirements 里豁免 `fast motion` 与固定机位。
- 要 `natural wipe`（前景锚定）→ 前景物要贴镜且占满 ≥60% 画面若干帧，需豁免 `fast motion`。

## 映射表：你想要的效果 → 能过的 type → 模型靠什么完成

| 用户说的 | `type` 写 | 模型实际执行的事件 | 常规时长 |
|---|---|---|---|
| 相似形状 / 图形匹配 / match cut | `graphic match` | 同一屏幕位置、同尺寸的轮廓在切点被等值替换（**不是形变**） | 0–0.3s |
| 视线匹配 / 看向再切 | `eyeline match` | 人物先建立画外凝视，再切到该方向的目标 | 0（硬切）+ B 留 0.6s 辨认 |
| 遮挡 / 擦除 / 手挡镜头 | `natural wipe` | 前景横扫**完全盖满**画面 2 帧以上，再露出新场景（**自然划变，不是后期 wipe**） | 0.3–0.6s |
| 甩镜 / 快速摇镜 / 横摇竖摇 | `whip pan` | 机位只转不移，沿同一轴高速旋转（左右=pan，上下=tilt），两侧同向模糊 | 0.15–0.8s |
| 快速变焦 / crash zoom | `whip zoom`（`crash zoom` 亦可） | 镜头焦距在 0.2–0.4s 内急速变化，末帧被局部填满 | 0.2–0.4s |
| 推穿 / 穿进物体 / 穿门 | `push-in`（`dolly in`） | 机位持续推进直到物体、门洞或色块**填满整幅** | 0.3–0.5s |
| 媒介切换 / 屏幕·照片·画框推进 | `push-in` | 容器先入画，推进到容器内部填满整幅 | 0.4–0.8s |
| 物体传送门 / 穿柜门·杯口·门洞 | `push-in` | 门内填满 + 切点前后推进速度一致（四拍） | 1.8–3.3s 合计 |
| 拉远揭示 | `pull-out`（`dolly out`） | 从细节急速拉到全景，切点落在环境刚被看清那一刻 | 0.5–0.8s |
| 撞屏 / hit frame | `impact` | 主体撞向镜头或画面受击，单帧抖 + 局部遮挡完成切换 | 0.1–0.2s |
| 旋转 | `roll` | 机位绕光轴滚转 90–180°，两侧旋转方向与角速度一致 | 0.3–0.5s |
| 动作接动作 / 无缝接续 | `match on action` | 下一镜从上一镜动作的**下一阶段**继续，不重新起手 | 0 |
| 手势 / 挥手 / 捂镜 / 抓镜头 | `natural wipe` | 手掌推向镜头直到全遮，再露出新场景或新装 | 0.4–0.8s |
| 黑场 / 章节 | `fade to black` | 画面淡到 100% 黑再淡起 | 0.3–0.8s |
| 干净硬切 | `cut`（`clean hard cut` 亦可） | 两侧状态完全一致，只换画面 | 0 |
| 冲击硬切 / 猛然切场 | `smash cut` | 在不预期处切，两侧调性反差大 | 0 |
| 声音先入 / 声音延续 | `J-cut` / `L-cut` | 不改画面，只跨切点搬音轨（split edit） | 0.3–1s |
| 光闪白 | ⚠️ `natural wipe` + 全白覆盖 | 单帧全白 | 0.1–0.2s |
| 叠化 / 溶解 / 故障 / 3D 翻转 / 墨迹 / 碎裂 | ❌ 不要写 | 只能后期 | — |

## 三类落地路线，先选路线再写词

| 路线 | 什么时候用 | 代价 |
|---|---|---|
| **A 同段内多镜**（默认） | 前后两镜能在一条 ≤30s 请求里共存 | 最稳，无接缝；转场必须写成镜内物理事件 |
| **B 首尾帧桥接** | 两镜实在不能同条生成 | wan3 的 `first_frame` + `last_frame` **不能与 `reference_image` 同时出现**（`providers/alibaba.ts` 硬校验），桥接段挂不了角色参考图 |
| **C 剪辑层** | 声音 J/L-cut、状态锁硬切 | 不生成，只切；不加叠化 |

## 逐类型配方

每个切点在 `transitions[]` 里必须给全 `outgoing / incoming / continuity / condition / dialogue`（各 ≥8 字符），并且：

- `actionLinkErrors` 会按**词**比对：下一镜的 `action` 里必须出现 `incoming` 的内容词，上一镜的 `action` 里必须出现 `outgoing` 的内容词。所以转场写完，**必须回改逐镜动作句**，不是只写 JSON。
- `condition` 不许写「上一镜头动作稳定帧」这类空话，必须写手、道具、视线、遮挡或镜头运动的具体状态。

### 1. graphic match（图形匹配 / match cut 的一种）

正式定义：两镜的**形状、颜色或运动**在构图上相配，通常用于跨场转场（Bordwell《Film Art》第 6 章把 graphic match 归在 match cut 之下）。所以「相似形状」只是它的一种，不是全部。

前置：两镜有**同位置、同尺寸、同朝向**的相似轮廓，机位与光向接近。

```
type: "graphic match"
outgoing: "circular dinner plate held dead centre, filling 45% of frame width"
incoming: "full moon at the identical centre position and the identical 45% width"
continuity: "same screen centre, same diameter, same camera height and gaze direction"
condition: "the plate outline and the moon outline coincide exactly at the cut while both are held still"
```

失败模式：尺寸差一眼看出（切点跳动）、背景也跟着变（变成换景）、拿椭圆硬凑圆。
修法：先补图把 B 的轮廓对齐 A，再谈切点——不要指望模型在切点做形变。

### 1B. 反射转场（镜面 / 水面 / 玻璃 / 镜片）

反射不是一种新机制，它是 **graphic match + natural wipe** 的组合：镜里镜外靠构图对齐接上，反光盖满时就是 natural wipe。所以 `type` 只在这两类里选。

#### 1B.1 镜面匹配（镜子 / 手机屏 / 水面倒影）

```
type: "graphic match"
outgoing: "she faces the mirror, her reflection centred at 40% of frame width, eyes at the upper third"
incoming: "the same framing continues but now seen from inside the mirror, her reflection in the identical position"
continuity: "same subject position, same eye line, same light direction from the same side"
condition: "the reflection and the real subject occupy exactly the same screen position at the cut"
```

要点：切点两侧**构图必须镜像对称**，不只是"都有个人"。写清楚眼睛在画面的第几分之一、光从哪边来。

#### 1B.2 反光盖满（推近玻璃，反光吃掉画面）

```
type: "natural wipe"
outgoing: "camera pushes into the shop window until the surface reflection completely fills the frame"
incoming: "the reflection clears to reveal the new street already in motion"
continuity: "same push direction, same reflection intensity, same exposure"
condition: "the reflection completely covers the frame for at least two frames, with no interior detail left"
```

这档实际是遮挡，稳定性远高于"镜中世界"那种需要模型理解空间关系的写法。

#### 1B.3 倒影替换（水面 / 地面积水）

```
type: "graphic match"
outgoing: "the puddle reflection holds her silhouette upside down at the centre of frame"
incoming: "the same inverted silhouette continues, but the reflected world is now the new time of day"
continuity: "same silhouette position, same inversion axis, same puddle edge"
condition: "the inverted outline matches at the cut; a ripple crosses the reflection exactly at the seam"
```

用"波纹打散倒影"当遮挡，是这档唯一稳的做法——波纹过镜那一帧天然是全遮。

#### 1B.4 镜片 / 墨镜

```
type: "natural wipe"
outgoing: "camera pushes into the sunglasses lens until the reflected sky completely covers the frame"
incoming: "the sky reflection resolves into the new location"
continuity: "same lens curve distortion, same push speed"
condition: "the lens reflection fully covers the frame for two frames"
```

#### 1B.5 三条必踩的坑

1. **文字与 logo 会被镜像反写。** 商业片里镜面拍商品＝废片，商品标签一定会反。要么避开镜面，要么让反射只拍背景不拍商品。
2. **反射内容必须和实体同步。** 模型常常给镜里一个"看起来像但不是"的人（换脸/换发型），这就是穿帮。写 `same face, same hairstyle, same garment in the reflection`。
3. **入射角=反射角。** 写清 `light from camera left, reflection shows the opposite side of the room`；角度写错，观众立刻觉得假。

#### 1B.6 验收

抽切点两侧帧：反射内容与实体逐项比对（脸、发、衣、道具）、检查文字是否反写、检查反射里出现了实体背后本该没有的东西。

### 2. eyeline match（视线匹配）与 POV shot（主观镜头）

先纠正一个常见混淆：**eyeline match 是转场（剪辑动作），POV 是镜头类型，不是转场。** 中文说的「视点匹配」，在电影术语里是"用 eyeline match 切到 POV 镜头"——转场类型仍然是 eyeline match，只是落点换成了主观镜头。

- **视线匹配**：人物看向画外 → 切到**第三方客观镜**看那个目标。观众知道"她在看什么"。
- **切到 POV**：人物看向画外 → 切到**她自己眼睛看到的画面**（point-of-view shot / subjective shot）。观众变成她。

闸门枚举里两者都归 `eyeline`（或 `gaze`），区别全在 `condition` 与机位写法上。

#### 2.1 视线匹配（客观切目标）

前置：A 里人物的眼睛先看向画外某一高度；B 是那个方向看到的东西。

```
type: "eyeline match"
outgoing: "her eyes lift toward the upper right and the gaze holds off-frame"
incoming: "the target hangs in the upper right of frame at the same height as her gaze"
continuity: "same gaze direction, same screen side, same light direction and weather"
condition: "the upward gaze is already readable for half a beat before the cut; B holds the target still"
```

失败：把眼神方向机械搬到 B 的左右位置，造成空间矛盾；B 一进来就开会切走，观众没认出目标。
注意：这是叙事切点，**不需要轮廓重合**，也不需要模型把人物变成目标。

#### 2.2 切到 POV shot（主观镜头）

前置：切点后必须是**第一人称所见**——机位就在人物眼睛的位置，画面里不能再出现这张脸。

```
type: "eyeline match"
outgoing: "her head turns down toward the open drawer, eyes dropping to it, gaze locked"
incoming: "the camera is now her own point of view looking straight down into the same drawer"
continuity: "same eye height, same head direction, same downward tilt angle, same light"
condition: "the shot after the cut is exactly her viewpoint: eye-level height, her face never in frame, only her hands may enter"
```

三种常见用法：

| 用法 | 切点 | `condition` 里必须写 |
|---|---|---|
| 人物 → 她的所见 | 眼睛落定那一刻 | `eye-level height, her face never in frame` |
| POV → POV（看手机 → 看窗外） | 头部转动的中间 | `same head rotation continues; the horizon stays at eye level` |
| 同视点跨时间（同一机位、时间跳变） | 无动作，纯时间跳 | `identical camera position and height; only light and set change` |

POV 的三条硬约束：

1. **机位 = 眼睛高度**（约 1.5–1.6m），俯仰角跟人物低头/抬头的角度一致——写成 `eye-level` 或 `camera at her eye height, tilted down 25 degrees`。
2. **不出现脸。** 出现脸立刻变成第三人称，视点匹配就废了；手、手臂边缘、衣角可以入画。
3. **焦距像人眼**，别用超广角或长焦——广角会让人物身体比例失真，长焦会把空间压扁，都不像"在看"。

失败模式：切过去还是他拍（最常见）、机位高度不对（像趴着看）、B 镜里露出半张脸、地平线位置与 A 镜视线不平行。

#### 2.3 验收

- A 镜：抽眼神落定那一帧，确认视线方向可读（不是"眼睛在画面里"就行，要看得方向）。
- B 镜：抽首帧，确认**没有人脸**、地平线高度≈眼高、光向与 A 一致。
- 视点匹配额外看：B 镜首帧的透视灭点，要和 A 镜头部朝向对齐；对不上就是机位错了，改 `condition` 里的角度，别靠剪辑修。

### 3. natural wipe（自然划变 / 前景遮挡）

正式定义：**由场面内元素完成、而不是后期工艺完成的划变**——把人物或物体带到镜头前，完全遮挡或虚化画面（Wikipedia: Film transition §Natural wipe；也叫 foreground wipe）。注意别和 `wipe` 混：`wipe` 是后期做的图形划变，wan3 做不了；natural wipe 是实拍遮挡，wan3 能做。

**这一类是所有转场里最可靠、也最贵的一档：全遮挡期间模型可以重建整个场景，所以它是唯一能安全换景、换装、换时间的转场。** 代价是两侧"挡住画面的那个东西"必须是同一个，否则穿帮。

铁律三条：

1. **必须全遮满**，至少 2 帧，边缘到边缘。露一条边就是双层画面。
2. **遮挡物在切点前后是同一个**（同一只手、同一扇门、同一块布），方向与速度一致。
3. **遮挡物必须在切点前就已经入画**，不能凭空出现在镜头前（会判成瞬移）。

#### 3.1 手掌 / 袖子横擦（最常用）

```
type: "natural wipe"
outgoing: "the open palm sweeps left to right and completely covers the lens, edge to edge"
incoming: "the same palm clears frame right, revealing the new scene from behind it"
continuity: "same palm, same sweep direction and speed; the frame is fully covered at the cut"
condition: "at least two consecutive frames are completely blocked by the palm, with nothing of the first scene visible"
```

失败：手停在镜头前（变成定格）、手太小盖不满、扫到一半切走。

#### 3.2 身体擦过（换景最自然）

```
type: "natural wipe"
outgoing: "her shoulder and back fill the frame as she turns past the lens, completely blocking it"
incoming: "her shoulder clears frame left and the new room is revealed behind her"
continuity: "same person, same turn direction; the body fully covers the frame at the cut"
condition: "the back completely covers the frame for two frames, with no background visible"
```

优点：不需要额外道具，人物自己就是遮挡；换景后人物位置天然合理。
失败：擦身太浅（只挡一半）、转头方向反了（切点抖）。

#### 3.3 物体掠过（车、布、箱盖、托盘）

```
type: "natural wipe"
outgoing: "the box lid swings up and completely blocks the lens as it passes"
incoming: "the lid clears to the right, uncovering the new tabletop"
continuity: "same lid, same hinge direction, same swing speed"
condition: "the lid surface fully covers the frame for at least two frames"
```

注意：带铰链的物体必须**绕可见轴连续旋转**（`hinge pivot`），不能飞起来盖镜头。

#### 3.4 门 / 墙 / 走廊转角

```
type: "natural wipe"
outgoing: "the door swings shut across the lens and completely covers the frame"
incoming: "the door swings open again, revealing the corridor beyond"
continuity: "same door, same hinge side, same swing speed and direction"
condition: "the door panel fully covers the lens for at least two frames"
```

#### 3.5 前景虚化擦过（最"电影感"，也最难控）

```
type: "natural wipe"
outgoing: "an out-of-focus foreground shape drifts across the lens until the frame is completely cream"
incoming: "the foreground shape clears, the new scene already in sharp focus"
continuity: "same defocus amount and same drift direction"
condition: "the frame is completely covered by defocus for two frames, edge to edge"
```

失败最多的一档：模型容易只虚一半，出来一片糊。预算紧就用 3.1。

#### 3.6 白闪 / 强光过曝

```
type: "natural wipe"
outgoing: "a hard light burst completely bleaches the frame to pure white for one frame"
incoming: "the white decays and the new scene is already visible underneath"
continuity: "same light direction, same single-frame duration"
condition: "one frame is completely white, edge to edge, with no scene detail left"
```

⚠️ 与 `[Negative Prompts]` 的 `blown highlights` 直接冲突，有概率被压掉。要白闪就把 `condition` 写成"单帧全白"并在 requirements 里显式豁免一次；不确定就换 `fade to black`。

#### 3.7 怎么验收遮挡

切点前后各抽 5 帧（`measure frames`），逐帧看：**有没有任何一帧还能看见前一个场景的像素**。有就是没遮满，改 `outgoing` 的方向或让遮挡物离镜头更近，不要靠加长时长去糊。

### 4. 运镜类转场（whip pan / whip zoom / dolly in·out / impact / roll）

这一类全靠**机位在镜内真的动起来**。它们都跟默认条款直接冲突，必须先豁免，再写转场：

- `[Camera & Core Constraints]` 默认是 `Fixed camera per shot`——要显式开例外：`the camera move is intentional and is the only moving camera in the film`。
- `[Negative Prompts]` 里有 `camera shake, fast motion`——不豁免会被负面词压掉，出来一段「想甩没甩起来 / 变焦变了一半」的片子。在该镜 `framings` 里再写一遍运动，等于双保险。
- 这些运动**只能写在 `framings` 和 `outgoing/incoming` 里**，写进 `action` 会被当成人物动作。

#### 4.1 whip pan / 快速摇镜（横摇 · 上下摇 · 斜摇）

先分清楚两个词，写错模型就理解错：

- **摇镜（pan / tilt）**：机位不动，镜头绕轴转。左右叫 pan，上下叫 tilt。
- **甩镜（whip）**：摇得极快，快到整幅画面拉成方向性运动模糊——**甩是摇的高速档**，不是另一种运动。

| 时长 | 观感 | 模糊程度 |
|---|---|---|
| 0.5–0.8s | 快摇，还能看清掠过的东西 | 轻 |
| 0.25–0.4s | 甩，只剩方向性拖影 | 中 |
| 0.15–0.25s | 硬甩，几乎纯模糊 | 重 |

> **方向别写反。** 机位向右摇，景物是**向左**掠过画面的。写 `camera pans right`，不要同时写 `the background slides right`——模型会当成两件事，出来一段抖。

##### 横摇（pan）

```
type: "whip pan"
outgoing: "camera pans right at full speed, wall and lights streak into horizontal motion blur"
incoming: "the blur continues in the same rightward direction and decelerates to a settled frame"
continuity: "same direction right, same speed at the cut, no reversal at the seam"
condition: "both sides of the cut are blurred in the same rightward direction at roughly equal blur length"
```

##### 上下摇（tilt）

```
type: "whip pan"
outgoing: "camera tilts up fast, the tabletop streaking out of the bottom of frame"
incoming: "the upward tilt continues and settles on the ceiling light"
continuity: "same upward direction, same speed at the cut"
condition: "both sides are blurred vertically upward at the cut, no horizontal component"
```

上下摇最容易翻车的地方：模型会理解成"推近/拉远"。要在 `framings` 里写死 `camera tilts up, no dolly, no zoom`。

##### 斜摇（pan + tilt）

```
type: "whip pan"
outgoing: "camera swings up and right along one diagonal, the corner of the room streaking past"
incoming: "the same diagonal swing continues and settles on the doorway"
continuity: "same diagonal axis, same speed and same settle point"
condition: "the blur direction stays on the same diagonal on both sides of the cut"
```

斜摇是三者里最难稳的：模型经常把斜向拆成"先摇再抬"。预算紧就拆成两次纯横摇/纯上下摇。

##### 摇镜的三条物理约束

1. **摇镜不改机位。** 写 `the camera does not move, only rotates`；一旦同时推拉，就变成"移动+摇"的复合运镜，模型控不住。
2. **速度曲线是"起步—匀速—减速落稳"。** 切点必须落在匀速段（模糊最均匀），不能落在起步或刹车段。
3. **落稳要留 0.2–0.3s。** 甩完立刻切，观众会觉得"没落地"；落稳太长又拖。

##### 验收

抽切点两侧帧：模糊方向是否同向、模糊长度是否接近、有没有横向/垂向混轴。方向反了或混轴，只能重生成——后期修不了运动模糊方向。

#### 4.2 whip zoom / crash zoom（急推变焦）

正式名：**whip zoom**（Wikipedia 把 crash zoom 重定向到 whip zoom）。行业口语还叫 crash zoom / snap zoom，`type` 三种写法都过闸。

```
type: "whip zoom"
outgoing: "camera punches into the cup label, the frame filling with the label texture within 0.25 seconds"
incoming: "the new scene opens already at that same close scale, then eases out to a medium shot"
continuity: "same push-in direction, same final scale, same lens character"
condition: "the zoom reaches full close scale exactly at the cut while motion blur is still present"
```

要点：变焦**必须撞到切点上**（末帧最小/最大），不能在稳住的画面上切——否则就是普通硬切。
拉远同理，写成 `pull-out`：

```
type: "pull-out"
outgoing: "camera rips back from the cup rim, the room rushing into frame"
incoming: "the pull-back continues and settles on the full tabletop"
continuity: "same pull direction, same deceleration curve"
condition: "the room is only just readable at the cut, and the next shot continues the same pull"
```

失败：变焦速度不够（看着像缓慢推镜）、末帧没填满（切点露缝）。

#### 4.3 push-in（推穿）

```
type: "push-in"
outgoing: "camera pushes toward the doorway until the dark opening fills the entire frame"
incoming: "the dark opening still fills the frame, then light grows from its centre"
continuity: "same push direction and speed, frame fully occupied at the cut"
condition: "the opening completely covers the frame for at least two frames"
```

这是最像「无缝穿越」的一档：**填满整幅**就是天然的遮挡，模型不需要理解"转场"，只需要继续推。
失败：只推到一半就切（露边）、填满后还在推（穿模）。

#### 4.4 impact（撞屏 / 冲击）

```
type: "impact"
outgoing: "the box strikes the lens, one frame of hard jolt with the surface filling the frame"
incoming: "the new scene snaps into place from the same jolt, already moving"
continuity: "same impact direction and same single-frame shake"
condition: "one single frame is fully occupied by the striking surface at the peak of the jolt"
```

只能 1–2 帧，多了就是抖屏。失败：变成持续抖动（负面词会判成 camera shake）。

#### 4.5 roll（旋转）

```
type: "roll"
outgoing: "camera rolls clockwise ninety degrees while the hand turns the plate"
incoming: "the roll continues clockwise to a settled level frame in the new scene"
continuity: "same clockwise direction, same rotation speed"
condition: "the horizon angle at the cut matches exactly on both sides"
```

失败：两侧旋转角对不上（切点跳一下）、转完不回正（观众晕）。

### 5. match on action（动作匹配剪辑）

正式定义：**cutting on action / matching on action**——从一个镜头切到另一个动作相接的镜头（Wikipedia: Cutting on action）。教材里不叫 action match。

**这是唯一不需要任何"效果"的转场：观众看不见切点，因为动作在继续。** 所以它的成败全押在两点——**关节姿态对得上**、**下一镜从下一阶段开始**。

前置：同一只手（或同类物体）在做一个连续动作，切点落在两个"阶段"之间。

```
type: "match on action"
outgoing: "right hand lifts the cup to chest height, wrist halfway through the turn"
incoming: "the same hand continues that turn from halfway, cup already at chest height"
continuity: "same hand, same grip, same cup orientation, same body stance"
condition: "the joint pose at the cut is the same pose; only the background changes"
```

#### 5.1 同一人物跨场景（换景不换姿势）

```
type: "match on action"
outgoing: "she is mid-stride, left foot planted, right arm swinging forward past her hip"
incoming: "the same stride phase continues, left foot still planted, right arm still forward"
continuity: "same stride phase, same arm swing, same torso angle and gaze"
condition: "the leg and arm angles match exactly at the cut; only the street changes"
```

失败：步子相位错开（像卡了一下）、手臂换了边（最容易被看出来）。

#### 5.2 同类物体交接（换人、换手、换场景）

不同主体做同一动作时，**不强求外观一致**，只锁轨迹、相位和"被看的位置"：

```
type: "match on action"
outgoing: "the left hand tips the jar and the pour starts, liquid leaving the rim"
incoming: "the pour continues from the same rim angle, the stream already falling"
continuity: "same tip angle, same pour direction, same liquid level"
condition: "the jar tip angle and the pour start point match on both sides of the cut"
```

失败：第二镜重新倾斜一次（动作回退）、液面高度跳变（状态锁破了）。

#### 5.3 局部 → 全景（尺度匹配）

```
type: "match on action"
outgoing: "fingertips press the pump down, the nozzle just starting to travel"
incoming: "the same press continues in a wider shot, the nozzle mid-travel"
continuity: "same press depth, same nozzle travel direction"
condition: "the finger press depth matches at the cut; only the shot size changes"
```

#### 5.4 动作匹配的铁律

1. **不许重新起手。** 下一镜的第一帧必须是"动作进行到一半"，不是"准备开始"。这一条 `actionLinkErrors` 会抓：动作句里没写起手状态就 FAIL。
2. **同一只手、同一个道具、同一个朝向。** 换手、换物、换朝向都要在镜内完成，不能跨切点。
3. **切点落在"阶段交界"，不落在动作中段。** 中段切会看到肌肉和布料相位错位。
4. **不加变速、不加慢动作。** 动作匹配靠相位连续，不靠节奏技巧；一变速相位就断。

#### 5.5 什么时候别用动作匹配

| 动作 | 结论 |
|---|---|
| 转头、抬手、递物、按压、倾倒 | ✅ 首选 |
| 走路（正常步速） | ⚠️ 可试，要锁相位，容易错步 |
| 奔跑、跳跃、旋转、拔刀、翻跟头 | ❌ 步态与相位几乎不可能对齐 → 改 `natural wipe` |
| 液体/烟雾/火焰等流体 | ❌ 时间方向明显，接不上 → 改 `natural wipe` 或 `fade to black` |

#### 5.6 怎么验收

切点前后各抽 3 帧（`measure frames`），把前段尾帧与后段首帧上下叠放、上层 50% 透明度，看**关节位置、道具角度、身体朝向**是否重合。位移和缩放能修构图，修不了反向动作和错手——那就只能重生成。

### 6. fade to black（淡出黑场）

正式定义：**fade-out / fade-in**，向空白画面过渡（Wikipedia: Dissolve）。黑场是 fade-out 到黑的一个特例，不是独立转场类型。

```
type: "fade to black"
outgoing: "the scene falls to full black with no detail left"
incoming: "the new scene rises out of full black"
continuity: "same lens and framing family on both sides"
condition: "at least one frame is 100% black before any of the new scene is visible"
```

用途是章节或时间跳转。**不要**拿黑场去糊一句对白——那是配音问题，不是转场问题。

### 6B. smash cut（冲击硬切）

正式定义：**在不预期的地方猛然切场**，两侧场景调性反差越大越有效（Wikipedia: Smash cut，有时被归为 jump cut 的亚型）。它和 `cut` 的区别不在技术上，而在**时机与反差**：cut 是常规衔接，smash cut 是故意打断观众的预期。

```
type: "smash cut"
outgoing: "she is mid-laugh with her mouth open, both hands up, the room loud"
incoming: "dead silence in a dim empty room, the same chair now empty"
continuity: "no visual continuity is wanted; the harder the contrast the better"
condition: "cut on the loudest frame of the laugh, with no lead-in frame and no fade"
```

要点三条：

1. **砍在情绪峰值上**，早一帧就软，晚一帧就散。
2. **两侧必须反差**：吵→静、亮→暗、喜→悲。同等强度的两场切过去只是普通硬切。
3. **不能有任何过渡**：不加模糊、不加黑场、不加音效渐弱，否则就不叫 smash。

wan3 能做，因为它是纯剪辑动作，不需要模型"做效果"。

### 7. cut（硬切）

正式定义：**cut**，三大基本转场之一（cut / dissolve / wipe），「abrupt, but usually trivial」地从一场到另一场（Wikipedia: Cut (transition)）。

```
type: "cut"
outgoing: "both hands rest on the table, cup seated on its saucer, kitchen light unchanged"
incoming: "the same hands still on the table, the same cup on the same saucer"
continuity: "every object, hand position, framing and light identical on both sides"
condition: "nothing is added, removed, rearranged or swapped at the cut; state changes only inside a shot"
```

这是默认档，也是最能过闸的一档。多数"炫酷"诉求其实该走这里。

### 8. split edit：J-cut / L-cut（声音先行 / 声音延后）

正式定义：**split edit**——音画在不同时刻切换的转场；J-cut 是后场声音先于画面进入，L-cut 是前场声音延续到下一镜（Wikipedia: J cut / L cut / Split edit）。

不改画面转场，只搬音轨：

```
type: "J-cut"
audio: "her next line starts 0.4s before the picture cut, room tone continuous across the seam"
```

闸门要求声音转场必须填 `audio`（≥8 字符）。

### 9. 特效转场：wan3 只有四种算"特效"

先划清边界：**wan3 是摄影生成模型，不是合成器。** 特效转场需要逐帧确定性合成，wan3 给不了；而且 `[Negative Prompts]` 里就有 `flicker` 和 `morphing transition`，你越写"故障/闪烁"，越会被负面词压回去。

#### 9.1 这四种能由 wan3 物理生成

| 效果 | 机制 | 写法 |
|---|---|---|
| 烟雾 / 蒸汽 / 粉尘 盖满 | 真实介质遮挡 | `natural wipe` + `steam fills the lens completely for two frames` |
| 水花 / 雨幕 / 泼水 | 真实介质遮挡 | `natural wipe` + `the splash completely covers the frame` |
| 布料 / 纸片 / 花瓣 掠镜 | 前景物体遮挡 | `natural wipe` + 单一方向掠过 |
| 火花 / 短促爆闪 | 过曝 + 遮挡 | `natural wipe`（单帧全白）或 `impact` |

共同点：**都是"真实物质挡住镜头"**，模型懂这个；它不懂"故障美学"。

#### 9.2 这些一律后期，不要写进 wan3

故障撕裂 / RGB 分离 / 扫描线 / CRT 关机 / 墨迹晕开 / 水彩 / 碎玻璃 / 碎片喷射 / 3D 翻转翻页 / 网点半调 / 速度线 / HUD 边框 / VS 撞屏 / 粒子光斑。

写进去的结果不是"没效果"，是"画面糊掉 + 触发负面词 + 两端素材被污染"。

#### 9.3 要炫酷就走混合路线

| 路线 | 分工 | 成本 |
|---|---|---|
| A 纯 wan3 | 物理介质遮挡（9.1 那四种） | 一次生成，最便宜 |
| B wan3 + 后期叠 3–8 帧 | wan3 只保证两端构图/光/色调对齐，特效由 Remotion/ffmpeg 在切点叠 0.1–0.25s | 多一道渲染，但可控 |
| C 全后期 | 片头字卡、章节页、纯图形段落 | 与 wan3 无关 |

B 路的关键前提：**两端素材的亮度、色温、对比必须接近**，否则特效叠上去像贴纸。先用 `measure look` 量两端，warmth 差 >15 或 luma 差 >15% 就先调素材，别急着叠特效。

能直接用的后期特效库：`s17-motion-art`（106 个逐帧确定特效，其中 23 个转场）、`Ashad001/remotion-transitions`（6 个 `TransitionPresentation`）。

#### 9.4 一句话判据

问自己：**这个转场需要"画面被某种真实物质挡住"吗？** 是 → wan3 能做；不是（需要像素被撕裂、变形、重组）→ 后期。

### 10. 媒介切换转场（实拍 → 屏幕 / 照片 / 画框 / 漫画）

媒介切换的本质不是"换风格"，而是**画面里出现一个承载下一场景的容器，然后机位推进容器内部**。只要按这个物理模型写，wan3 就能做；一旦要求"整幅画面变成 VHS / 变成漫画 / 变成游戏 UI"，就做不到。

#### 10.1 能做的：容器推进（四步缺一不可）

1. 容器先入画（手机、相框、显示器、窗、镜子、门洞）
2. 容器里的内容**在切点前已经可见**，让观众知道要看进去
3. 机位推进直到容器内部**填满整幅**
4. 切点落在填满那一刻，出来就是新场景

```
type: "push-in"
outgoing: "camera pushes toward the phone screen until the photo on it completely fills the frame"
incoming: "the photo fills the frame, then gains motion and depth as the new scene"
continuity: "same push direction, same final scale; the photo content is identical on both sides"
condition: "the screen content completely covers the frame for two frames before it starts to move"
```

| 容器 | 可用性 | 注意 |
|---|---|---|
| 手机屏 | ✅ | 屏上不能有需要可读的文字/UI，模型会写乱 |
| 相片 / 拍立得 | ✅ | 照片内容必须静止，进入后再"活"起来 |
| 画框 / 海报 | ✅ | 同上 |
| 窗户 / 门洞 | ✅ | 最稳，天然是透视通道 |
| 镜子 | ✅ | 走 1B 反射，注意镜像文字 |
| 显示器 / 电视 | ⚠️ | UI 更难，尽量只拍画面不拍界面 |

#### 10.2 一律后期的：整幅介质改变

VHS / 8mm 胶片 / 监控画质 / 扫描线 / 漫画网点 / 动画描边 / 游戏 HUD / 报纸印刷 / 老电视关机。

原因有三条，任何一条都足够否掉：

1. 这是**全局调色 + 合成**，不是摄影；
2. 本项目**禁止任何调色**（交付色调必须是 wan3 原生）；
3. 负面词里有 `flicker`、`CG render look`、`re-graded color`，写了也会被压回去。

要做，就按 9.3 的 B 路：wan3 只出两端素材，介质效果由后期叠。

#### 10.3 商业片的额外风险

媒介切换里只要出现**商品、logo、价格、二维码**，一律不要放进容器内——推近之后这些必糊，而且会被模型重写成不存在的文字。需要"屏里显示商品页"的镜头，用后期贴真实截图，不要让模型生成。

#### 10.4 验收

- 抽容器入画帧：内容是否已经可读（观众能不能预期要进去）。
- 抽切点帧：容器内部是否 100% 填满，边缘有没有露出原场景。
- 抽切点后首帧：透视是否延续（推进方向一致），有没有突然变成正视图。

### 11. 拼贴转场（多格 / 撕纸 / 照片墙 / 翻页）

**先说结论：合成式拼贴在 wan3 里是禁区，不是"难做"，是会被闸门直接判 FAIL。**

#### 11.1 为什么做不了

| 原因 | 具体 |
|---|---|
| 硬闸门 | 拼贴必然让同一帧出现多个画面 → `split-screen / diptych / two panels / 分屏`，`lintReplicatePrompt` 直接报「单人任务禁止分屏/双panel」，`buildSingleGenPrompt` 也写死了 `NO split-screen, NO diptych` |
| 机制 | 拼贴是**排版与合成**：多个时间切片、多张静帧、遮罩、边缘处理，需要逐帧确定性 |
| 结果 | 让模型"拼"出来，只会得到一块糊掉的画面 + 触发 `morphing transition` / `flicker` 负面词 |

#### 11.2 能做的"实物版"——把拼贴降级成遮挡

拼贴的观感可以靠**真实实物**骗过去，因为实物遮挡是 wan3 的强项：

| 想要 | 降级写法 | `type` |
|---|---|---|
| 撕纸/撕海报转场 | 手真的撕开一张纸，纸边掠过镜头，露出背后 | `natural wipe` |
| 翻页/翻杂志 | 手翻一页，纸面扫过镜头直到全遮 | `natural wipe` |
| 照片飞散 | 一把照片被抛起，飘过镜头盖满画面 | `natural wipe` |
| 照片墙推近 | 机位推进到墙上某张照片，直到照片填满 | `push-in` |
| 拍立得甩入 | 一张拍立得甩到镜头前，挡住画面 | `natural wipe` |

```
type: "natural wipe"
outgoing: "her hand tears the poster downward, the torn paper sweeping across and completely covering the lens"
incoming: "the torn paper clears the bottom of frame, revealing the new street behind the wall"
continuity: "same tear direction, same paper edge, continuous hand travel"
condition: "the paper completely covers the frame for at least two frames, with no wall visible"
```

关键：**实物只有一件、方向只有一个、遮挡必须盖满**。一旦要求"三张照片同时飞"或"撕成四格"，就退回合成，只能后期。

#### 11.3 真要做拼贴：wan3 出素材，后期拼

这是唯一正确分工，也是竖屏短剧的实际做法：

1. wan3 按**单镜单人单幅**生成 4–8 条素材（每条约 2–3s，机位/光/服装锁死）。
2. 后期按拍点做分格、飞入、撕纸遮罩——用 `s17-motion-art`（106 个逐帧确定特效）或 HyperFrames/Remotion。
3. 拼贴段落**不进 wan3 提示词**，一行都别写。

代价是多一道渲染，但拼贴本来就是"剪辑语法"，不是"生成语法"。

#### 11.4 验收

- 走 11.2：抽全遮帧，确认纸/照片盖满且只有一件实物。
- 走 11.3：检查每条素材的机位、光向、服装是否一致——拼贴会把差异放大十倍，两条素材亮度差 10% 就看得出来。

### 12. 物体传送门（杯口 / 门洞 / 柜门 / 屏幕 / 锁孔）

传送门是 10.1「容器推进」的加强版。区别只有一点：**10.1 是"推近到填满然后硬切"，传送门要做到"穿过去"的连续感。**

#### 12.1 四拍结构（缺一拍就不像传送门）

| 拍 | 画面 | 时长 |
|---|---|---|
| 1 看见门 | 门（杯口/门洞/柜门）在画面中央完整闭合，门内内容**已经可见** | 0.6–1.2s |
| 2 推进 | 机位匀速前进，门外场景向四周溃退 | 0.6–1.0s |
| 3 填满 | 门内内容占满整幅，门外一点不剩 | 0.2–0.3s |
| 4 穿出 | 切点后**同速度继续前进**，再减速落稳 | 0.4–0.8s |

第 4 拍是决定性的：切完如果机位停住，观众看到的是"换了个景"；只有速度延续，才是"穿过去了"。

```
type: "push-in"
outgoing: "camera glides forward into the open wardrobe until the hanging coats completely fill the frame"
incoming: "the same forward glide continues through the coats and decelerates into the snowfield beyond"
continuity: "same forward speed, same lens, same horizon height through the passage"
condition: "the coat interior completely covers the frame for two frames, and the forward speed is identical on both sides"
```

#### 12.2 五类门与可用性

| 门 | 可用性 | 关键约束 |
|---|---|---|
| 门洞 / 走廊 / 隧道 | ✅ 最稳 | 天然透视通道，边界清晰 |
| 柜门 / 冰箱 / 洗衣机 | ✅ | 门必须先**开着**且内部内容可见 |
| 杯口 / 瓶口 / 碗口 | ✅ | 适合"微观入口"，但要写清内部是什么 |
| 屏幕 / 相框 / 镜子 | ⚠️ | 走 10 媒介切换；镜面注意反写 |
| 锁孔 / 钥匙孔 | ⚠️ | 边缘太窄，模型容易做成"黑圈" |
| 水洼 / 水面 | ⚠️ | 走 1B.3 倒影，靠波纹遮挡 |

#### 12.3 三个致命细节

1. **门的边界必须闭合。** 写 `the doorway edge is fully visible and closed on all four sides`；漏一条边，推进时就会露出原场景，穿帮。
2. **推进速度前后一致。** 切点前后必须是同一档速度；写 `identical forward speed on both sides of the cut`，并让第 4 拍减速而不是急停。
3. **门内内容必须提前可见。** 第 1 拍就要让观众看清"里面是什么"，否则穿过去是惊喜，不是转场——观众只会觉得跳了。

#### 12.4 不要做的

- 门"长出来"/凭空出现（判瞬移）
- 门在推进中变形或翻面
- 一帧里开两扇门（等于分屏，闸门 FAIL）
- 穿过去之后空间关系不成立（从衣柜穿到雪原可以，从茶杯穿到卧室要给出理由）

#### 12.5 验收

抽四拍各一帧：门的边界是否完整、门内内容是否可读、切点是否 100% 填满、切点前后位移量是否一致（用相邻帧位移估算，速度差超过 20% 就会看出"顿一下"）。

## 写作顺序（照这个顺序，一次过）

1. 定 `bounds`：`0, t1, t2, …, 总时长`，切点数 = bounds.length − 2。
2. 逐切点选 `type`（先查上面的映射表），写 `transitions[]` 五个字段。
3. **回改逐镜 `action`**：开头写 `incoming` 的状态，结尾写 `outgoing` 的状态。有脸入画的镜，动作或 `framings` 里必须写表情/视线。
4. **回改 `framings`**：甩镜、遮挡、推近这类镜头运动只能写在这里；没写模型就不知道要动。
5. 跑 `preflight.mjs`，PASS 再建任务。
6. 提示词全文再过 `gate-video-prompt.mjs (<prompt> --strict --wan3pe)`。

## 预检

```bash
node <本目录>/preflight.mjs --bounds 0,4,8.5 --transitions transitions.json \
  [--actions actions.json] [--framings framings.json] [--prompt prompt.txt] [--language zh-CN]
```

覆盖：`transitionPlanErrors`（数量/时间对齐/类型枚举/字段长度/遮挡完整覆盖/甩镜方向/变焦方向/声音 audio）、`actionLinkErrors`（逐镜动作是否写了入画出画状态、有脸是否写表情）、`wan3PromptLengthErrors`。

## 反例：这些别让 wan3 做

| 想要 | 结论 | 改成 |
|---|---|---|
| 叠化 / 溶解 / crossfade（dissolve） | ❌ 两段 AI 素材叠化必出双影 | `cut`，或 `natural wipe` |
| 后期 wipe（图形划变 / 星战那种） | ❌ 那是合成，不是摄影；别和 natural wipe 混 | 后期；镜头内改用 `natural wipe` |
| 故障 / 撕裂 / 闪烁 / RGB 分离 | ❌ 负面词里就有 `flicker`，模型会压掉 | 后期（Remotion / ffmpeg） |
| 3D 翻转 / 旋转 / 门板翻页 | ❌ 模型会糊成形变 | `natural wipe` 或 `whip pan` |
| 墨迹 / 碎玻璃 / 幕布 / 网点 | ❌ 属于图形动效，不是摄影 | 后期，或片头字卡 |
| 拼贴 / 分屏 / 多格 / 四宫格 | ❌ 硬闸门：`split-screen / diptych` 直接 FAIL | 后期拼；或降级成 11.2 的实物遮挡 |
| 白色闪光 | ⚠️ 与 `blown highlights` 负面词冲突 | 优先 `fade to black`；确实要白闪就写单帧全白并接受有概率被压 |
| 拉焦 / rack focus | ⚠️ 不是切点类型 | 写成镜内运镜（`framings`），切点另选 `cut` |

## 交付自查

- [ ] 每个边界一个 `type`，且都在枚举里。
- [ ] 遮挡写了 `full`/`complete`；甩镜写了方向；变焦写了推近/拉远；声音填了 `audio`。
- [ ] 每个 `condition` 都能在画面里被肉眼判定，没有「动作稳定帧」这类空话。
- [ ] 逐镜 `action` 里能找到 `incoming` / `outgoing` 的内容词。
- [ ] 甩镜 / 遮挡已豁免 `Fixed camera` 与 `camera shake, fast motion`。
- [ ] `preflight.mjs` PASS，`gate-video-prompt.mjs --strict --wan3pe` PASS。