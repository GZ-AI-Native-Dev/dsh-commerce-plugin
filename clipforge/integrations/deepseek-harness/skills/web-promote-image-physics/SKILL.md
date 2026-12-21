---
name: web-promote-image-physics
description: 网页推广（web promote）宣传图/海报生图的物理逻辑与提示词判断。用于编写或修改 web promote 生图提示词、调用生图或图像编辑模型之前，判断设备视角与屏幕内容是否物理自洽、屏幕比例与设备语境是否正确，列出常见易错点并提供本地预检 preflight.mjs；生图提示词独立于其他模式，控制在 200 字以内，避免页面在电脑/手机屏幕里歪斜、透视错乱、键帽漂浮等不符合物理逻辑的结果。
---

# Web Promote 图片物理逻辑判断

生图模型不会自动保持 3D 几何一致：提示词里一句矛盾，或一个“倾斜/透视”词，就会让电脑、屏幕、键盘和页面一起变形。写提示词前先锁定“设备怎么摆、页面怎么呈现”，再用预检脚本拦住易错点。

## 何时加载

- 编写或修改 web promote 宣传图、海报、商店详情图等生图提示词之前；需要挑选风格或保证多张图风格多样时，同时加载风格库 skill `web-promote-image-styles`（100 张风格卡、10 个分组，CLI `styles.mjs` 可 `list/show/pick/compose` 并自动调用本预检）。
- 调用生图模型或图像编辑模型生成 web promote 图片之前。
- 生成流程里有宣传图/海报提示词拼装代码或外部脚本，改动其提示词之后。
- 用户反馈图片里电脑、屏幕、页面歪斜、比例不对、键帽/底座/支架变形、物体漂浮、文字乱、设备不符合常识时。

## 第一步：只选一种物理自洽的方案

同一张图里只能选下面之一，不能把第 1 和第 2 条混在一段话里：

1. **页面正面、平直、可读**（web promote 默认目标）
   - 设备整体必须正面朝向镜头、与镜头平行：机身、边框、屏幕四边水平/垂直、呈规整矩形。
   - 禁止 `angled`、`tilted`、`diagonal`、`three-quarter`、`3/4`、`perspective`、`vary perspective`、俯拍/斜侧等任何让设备旋转或透视的词。
   - 不要写“设备机身可以斜放，但屏幕里的页面必须保持正面平直”。这对真实光学不成立；生图模型只能把 UI 半透视糊在斜屏上，结果就是页面歪斜、像贴纸。
2. **设备斜放/3/4 视角**
   - 屏幕内容、边框、键盘、底座必须共用同一组透视和消失点，UI 作为屏幕显示内容位于屏幕平面内，随屏幕一起透视。
   - 此时禁止要求屏幕内容“正面平直 / upright / front-facing / rectified / never perspective-stretch”。可读性会下降，重要文字优先放在画面外排版。
3. **一定要“斜机身 + 正面平直页面”**
   - 只能后期合成：生图模型只生成背景、设备框和文案，屏幕区域留空或放中性色；再用代码按单应矩阵把真实网页截图合进屏幕。不要让生图模型重绘插件界面。

## 提示词写法：独立、简短、≤200 字

- **独立于其他模式**：生图提示词单独写，不复用视频/口播/复刻的 `SCREEN_CONTENT_RULE`、`SCREEN_PROPORTION_RULE`、五段式模板或长负面清单；不要把多个模式的规则块拼在一起。
- **无网站截图的原创插画**：需要重新构图、不能照搬/编辑网站截图时，用 `--source original`，让模型原创插画/隐喻画面来体现产品功能与优势；不传网站截图作输入图，界面只保留抽象代码、审批勾等可自解释元素，不要求复刻真实网页文字。设备物理规则（正面平视、同一平面、承托/接触阴影、比例）同样适用。
- **硬上限 200 字**（目标 ≤180 字符）：先写设备朝向与屏幕几何，再写页面比例/铺满，最后用一两个短词交代艺术方向、光线和文案。预检默认 `--max-chars 200`，超出即 FAIL。
- **艺术方向可以保留**：背景、材质、光线、排版、配色、道具和选定的原创设计方向都可以写进这一两句里；但艺术方向只负责风格，不得覆盖物理硬约束。若艺术方向描述里出现 `tilted / angled / three-quarter / diagonal / perspective`，front 模式要改成正面构图，或切到 angled 模式并自洽描述屏幕透视；不得原样照抄导致画面歪斜。
- 否定词尽量短，优先放 `--negative` / 模型 `negative_prompt`；不要把一大段 `no ... no ...` 放在正向提示词里。

正面模式示例（≤200 字符）：

```text
Front-facing laptop, straight-on, level rectangular screen. [Image 1] fills screen flat edge to edge native ratio. Sunlit desk, contact shadow, headline "ALL YOUR CREATION." exact. No tilt, no phone.
```

斜放模式示例（≤200 字符）：

```text
Three-quarter laptop on warm desk; screen plane, bezel and UI share one perspective, [Image 1] follows screen plane, native ratio. Headline "LINK IN." exactly. Contact shadow, no phone.
```

## 常见易错点（预检逐条检查）

1. **朝向矛盾**：同一提示词里同时正向要求斜放/透视，又要求屏幕内容正向平直；或 front 模式出现 `angled/tilted/diagonal/three-quarter/perspective`；或 angled 模式仍写 `upright/front-facing/rectified`。
2. **缺少正面约束**：front 模式没有写 `straight-on / front-facing / parallel to the camera / 正面平视`，或没有写水平/垂直/矩形对齐。
3. **风格词诱导斜放**：`vary perspective`、`own perspective`、`Dribbble/Behance showcase`、`tilted browser window`、`three-quarter mockup` 等会让模型默认画 3/4 斜放的电脑。
4. **设备语境错误**：`desktop-web` 出现手机/手机壳；`remote-phone-control` 缺少手机或缺少后方电脑；`mobile-app` 没有手机或以电脑为主。
5. **屏幕比例/尺度错误**：把截图拉伸、压扁、非等比缩放、放大局部 UI、缩成悬浮小图，或不要求 `native aspect ratio / uniform scale / edge to edge / 比例 / 等比 / 铺满`。
6. **设备几何不成立**：屏幕、边框、键盘、转轴、底座消失点不一致；键帽漂浮或错位；显示器支架/笔记本转轴角度不成立。
7. **漂浮与假物理**：正向出现 `floating / levitating / hovering / morphing / melting / penetrating / curved screen / bent screen`；物体没有承托和接触阴影。
8. **否定词堆在正向提示词里**：长串 `no ... no ...` 放在正向提示词中，模型对否定遵从度弱，还挤占几何约束；应使用 `negative_prompt`（若模型支持），正向只写要什么。
9. **提示词过长/拼接其他模式**：出现视频模式长规则块、五段式标题或重复长句；生图提示词必须独立重写并控制在 200 字以内。
10. **缺少来源绑定**：未写明目标网页截图/页面（`[Image 1]`、reference image、screenshot）作为界面来源；无网站截图、改用原创插画时须显式使用 `--source original`，不得一边说原创一边要求复刻网页截图；未提供 `--brief` 时至少确认文案与画面一致。
11. **艺术方向字段与朝向冲突**：`--brief` 里的 `styleNotes / composition / keyVisual` 等出现倾斜/透视词，front 模式直接照抄就会把设备和页面画斜；需改成正面构图或切 angled 自洽方案（艺术方向本身可保留）。

## 工作流

1. 判断 `deviceContext` 与 `orientation`：
   - 默认 `device=desktop-web`、`orientation=front`。
   - 桌面网页/插件不用手机；手机远程控制电脑用 `remote-phone-control`；移动应用用 `mobile-app`。
2. 按上面的方案写独立简短提示词（≤200 字）：先设备朝向与屏幕几何，再页面比例/铺满，再简短艺术方向、光线、文案。
3. 生图前运行预检，FAIL 只改提示词，不得删断言或绕过：

```bash
node <本目录>/preflight.mjs --prompt prompt.txt \
  --device desktop-web --orientation front \
  [--source screenshot|original] [--negative negative.txt] [--brief brief.json] [--max-chars 200] [--json]
# 也可用 --text "..." 直接传文本；--prompt - 读 stdin；--source original 用于无网站截图输入的原创插画
```

4. 预检 PASS 后再发起计费生图；失败先读报错改稿，重复生成同样需要用户确认费用。
5. 生图后目检并逐项核对：
   - 正面模式：屏幕四边是否与边框平行、水平/垂直；UI 文字是否横平竖直；比例是否与原始截图一致；有没有被透视成梯形。
   - 斜放模式：屏幕、边框、键盘、底座是否共用同一透视；键帽是否错位漂浮；转轴/支架是否连续成立。
   - 设备语境：桌面产品是否混入手机；远程控制是否手机+电脑同框；是否多出无关设备。
   - 物理：物体是否被承托、有接触阴影；有无漂浮、穿透、融化、变形；艺术方向保留的同时是否仍符合物理逻辑。
   - 发现坏点按项目约定记录 RSI（`rsi capture` 或插件 RSI 工具 `action=capture`），再改提示词重生成。

## 预检覆盖

`preflight.mjs` 纯本地、不调用任何模型、不计费。检查分组：`物理逻辑/朝向`、`屏幕比例`、`设备语境`、`物理逻辑/物体`、`文案`、`提示词结构`；同时检查 `--brief` 的艺术方向字段与文案 headline。输出 PASS/FAIL、字符与词数、逐条错误和提示；存在错误时退出码为 1。
