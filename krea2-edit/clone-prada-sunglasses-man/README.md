# Prada 墨镜 · 爆款复刻（男模 / 暖光 Loft）

插件「复刻爆款视频」任务：`replicate / motion`（规则 24 默认路径）。参考片只在本地目检，**没有上传给视频模型**；演示流程按目标墨镜的真实用法重新设计，不继承原片耳机开盒动作、口型、台词、BGM 与切点。

## 输入 `inputs/`

| 文件 | 作用 |
|---|---|
| `character-turnaround.png` | Image 1：目标男模身份、发型与整套穿搭（同一人的多视角设定图，不是多个人） |
| `product-source.jpg` | Image 2：Prada 黑色椭圆板材墨镜的结构、材质、颜色与镜腿字标 |
| `reference-video.mp4` | 仅供本地目检：Loft 场景、陈设、暖日光、曝光水平、机位语言、整体节奏与总时长；原片耳机动作链/台词/BGM 均不使用 |
| `manifest.json` | 输入采用范围与 SHA-256 |

- 参考片实测：676×900、24fps、15.069s、有音轨；切点 2.875 / 6.167 / 10.5 / 12.0s；look = luma 108.6 / contrast 51.2 / saturation 0.207 / warmth 22.5（暖光）。
- 目检内容：暖调 Loft，混凝土顶+管线、右侧白色置物架与彩色摆件、左侧绿植、米色沙发、深色茶几、黑白地毯；女博主手持粉色/白色 Soundpeats 耳机充电盒开合并讲解。**原片是耳机广告**，因此其原声、动作和口型没有进入新片。

## 场景与台词 `scene-and-script/`

- `scene.json`：目检后手写的五镜墨镜演示（折叠展示 → 展开镜腿 → 戴上 → 佩戴特写 → 取下收尾），含环境、机位、物理约束、跨切点状态锁与四组转场。
- `script.json`：逐镜英文口播原文（模型判断卖点：厚重黑椭圆框、展开顺畅、轻贴脸、烟灰镜片柔光、镜腿 Prada 细节）。
- `bounds.json`：自定边界 `[0, 2.9, 6.2, 10.5, 12.0, 15.069]`；只借参考总时长与整体节奏，不逐秒锁原片切点。
- `prompts/final-prompt.txt`：经 wan3-pe 优化 + 提示词闸门的最终五段式提示词（`--strict --wan3pe --lipsync --single-person` PASS）。

## 输出 `outputs/`

- **`clone-prada-sunglasses-v1.mp4`：最终成片。**
- `wan3-raw-untouched.mp4`：Wan3 原始返回；与成片 **SHA-256 完全相同**（`6fc3d1b5…d0cb`），未调色、未缩放、未重编码。
- `clone-prada-sunglasses-v1.mp4.reproduction.json`：复现留痕（bounds、逐镜台词、素材 SHA、场景、转场、提示词指纹）。
- `clone-prada-sunglasses-v1.mp4.qc.json`、`quality-report.json`、`dialogue-report.json`、`speech-budget.json`：机器质检与台词报告。
- `visual-review.json`：逐镜目检、四组切点相邻帧、镜腿字标特写与问题结论。
- `qc-frames/`：成片概览接触表、切点相邻帧、镜腿字标特写。
- `reference-check/`：参考片 10%/50%/90% 与每约 1.5s 目检帧、参考/成片 probe-look-cuts 实测。
- `plugin-jobs/`：插件任务回执、最终提示词、逐镜脚本、复现留痕与转场复查帧。

## 生成与验收

- 插件：`replicate / motion`，单次整片生成；模型 `wan3.0-video-prime`，720P、3:4、`audio:true`、`prompt_extend:false`，计费 16s（输出时长）。
- 视频任务 ID：`d751a376-2bd6-4b52-9c1c-9882b82a5bac`。
- 成片：832×1108、30fps、16.02s，原生英文口播；无字幕、无 BGM、单人整幅。
- 台词：`gate-dialogue` 五镜逐窗 1.00 / 1.00，全片顺序比对 1.00 / 1.00 PASS。
- 切点：2.900 / 6.167 / **8.467（未规划）** / 10.467 / 11.967s；规划外多出 8.467s 一次景别跳动（戴镜过程中），两侧墨镜均已在脸上，无物体状态跳变。

## 交付问题（如实报告，未重生成）

1. **曝光偏亮**：全局 luma 129.2 vs 参考 108.6（+19%，超出 ±15% 带）。画面没有过曝/HDR/洪水光，皮肤保留毛孔与自然色差；规则 9 禁止调色，因此保持 Wan3 原色交付并在此标注。
2. **镜腿字标错误**：10.5–12.0s 特写里镜腿上的小字是 AI 生成的乱码（近似 “PILIN”），不是正确的 **PRADA** 字标。镜框形状、黑色板材与烟灰镜片本身正确。
3. **多一次切点**：8.467s 的景别跳动不在规划内，属轻微瑕疵；不影响墨镜/服装/身份/光线的连续性。
4. ASR 把 “Smoked lenses” 听成 “Smoke lenses”（同音/连读），其余台词逐字命中；音色与口型仍建议人工听看。

## 调用记录

- Wan3 视频生成只提交 **1 次**（用户预先授权「一次，不要反复发起」），无重试、无二次候选。
- Xcoder1.0 分析/优化共 **3 次**：商品逐字事实 1 次、角色身份/穿搭 1 次、wan3-pe 提示词优化 1 次（15342 completion tokens，未截断）。
- 供应商未提供可核实单价，费用按回执核对。
- 本地运行说明：为让本轮插件源码（0.8.33，`clipforge/integrations/deepseek-harness`）在已安装包上运行，使用了其较新的 `engine.mjs`，并修正了三处纯文本模板瑕疵（`${ID}` 字面量、英文语速提示、服装句衔接）；未改动任何闸门断言或计费策略。