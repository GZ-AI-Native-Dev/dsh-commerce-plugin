---
name: web-promote-image-styles
description: 网页推广（web promote）宣传图/海报的成组风格库：100 张风格卡、10 个设计流派，覆盖 Dribbble 常见的瑞士网格、包豪斯、新粗野主义、波普、孔版印刷、浮世绘、剪纸拼贴、软胶 3D、Y2K、蒸汽波、扁平插画、Bento 等方向。用于需要风格多样、避免重复套路、选择视觉风格、组合 200 字以内生图提示词并生成 brief/negative 时；配合 web-promote-image-physics 做物理逻辑预检。
---

# Web Promote 宣传图风格库

`references/styles.json` 把 Dribbble 上反复出现的设计流派归纳成 100 张可执行风格卡（10 个分组、每组 10 张），`scripts/styles.mjs` 负责筛选、多样选卡、组合独立生图提示词并调用物理逻辑预检。**风格只决定艺术方向；设备正面平视、屏幕等比铺满、接触阴影等硬约束始终由 `web-promote-image-physics` 决定**，两者冲突时以物理规则为准。

## 何时加载

- 为 web promote 制作宣传图、海报、商店详情图，需要选择或切换视觉风格时。
- 用户要求风格多样、像 Dribbble 一样不要千篇一律、连续出多张图时。
- 编写生图/图像编辑提示词前，需要把风格描述压缩进 200 字以内并生成配套 brief、negative 时。
- 用户指定某个流派（如“瑞士国际主义”“新粗野主义”“浮世绘”“Y2K”“Bento”）而需要翻译成可执行提示词时。

## 风格库结构

- 位置：`references/styles.json`（`version: 1`，`groups` 10 组，`styles` 100 张）。
- 每张风格卡字段：`id`、`aliases`、`name`、`zh`、`group`、`tags`、`mood`、`summary`、`palette`（3–5 个 `#RRGGBB` 色值与用途）、`elements`、`typeStyle`、`layout`、`promptStyle`（≤60 字，已避开倾斜/漂浮等禁用词）、`negative`、`fits`、`avoid`。
- 分组：`typographic` 字体与海报、`modernist` 现代主义与极简、`postmodern` 后现代与波普、`print` 版画与印刷、`handmade` 手作与东方、`dimensional` 三维与材质、`digital-retro` 千禧与复古数字、`illustration` 插画与角色、`photo-layout` 摄影与信息版式、`experimental` 实验与装饰。
- 旧台账 slug 可通过 `aliases` 解析，例如 `swiss-typographic-editorial` → `swiss-international`、`ukiyoe-woodblock-print` → `ukiyoe-woodblock`、`art-deco-emerald` → `art-deco`、`1970s-cut-paper-collage` → `papercut-collage`。

## 工作流

1. **选风格**
   - 用户点名风格：直接 `show <id>`，别名也可解析。
   - 未点名：`list --group <group>` / `list --tag <tag>` / `list --q <关键词>` 看候选，按产品气质与 `fits` 选一张。
   - 一次做多张且要求风格多样：用 `pick --count N`，它会优先从不同分组各取一张，再轮转第二张；需要避开上批已用风格时加 `--exclude id1,id2`；需要可复现时加 `--seed`。默认不要把四张图都做成白底棚拍或同一套配色。
2. **组合提示词**
   - 用 `compose` 生成独立提示词（≤200 字）、brief 和 negative；`--device` 与 `--source` 必须符合产品真实使用场景（桌面产品 `desktop-web`、手机远程控制 `remote-phone-control`、移动应用 `mobile-app`；无网站截图的原创插画用 `--source original`）。
   - `--headline` 使用已核实的短文案；`--subject` 写主体内容（如“插件管理界面”）。不要编造页面没有的数据或承诺。
3. **物理预检**
   - `compose` 会自动调用 `../web-promote-image-physics/preflight.mjs`；FAIL 时改提示词、文案或换卡后重跑，不得删断言或绕过。
   - 也可把 `--out` 产出的提示词交给物理 skill 的 CLI 复检。
4. **生成与留痕**
   - 预检 PASS 后再按项目规则确认模型、用途、次数与费用，得到同意后才发起付费生图。
   - 若写入 `promo-ledger.jsonl`，`styleRef` 记录风格卡规范 `id`；`style` 仍可记录兼容 slug。完整提示词可另存同目录 `.txt`。

## CLI

```bash
node <本目录>/scripts/styles.mjs list [--group typographic] [--tag grid] [--q 关键词] [--json]
node <本目录>/scripts/styles.mjs show swiss-international
node <本目录>/scripts/styles.mjs pick --count 4 --seed 20261221 [--exclude art-deco]
node <本目录>/scripts/styles.mjs compose swiss-international \
  --subject "插件管理界面" --headline "ALL YOUR CREATION. ONE VIEW." \
  --device desktop-web --orientation front --source screenshot \
  --out prompt.txt --brief-out brief.json --negative-out negative.txt
node <本目录>/scripts/styles.mjs check
```

组合结果示例（正面、桌面上网、`[Image 1]` 截图来源）：

```text
瑞士国际主义海报，暖白底、黑字与朱红块，12栏网格、左对齐粗黑无衬线大字。正面平视，桌面上的正面显示器，屏幕四边水平垂直，[Image 1] 按原始比例等比铺满屏幕，接触阴影；主体为插件管理界面；标题「ALL YOUR CREATION. ONE VIEW.」。
```

## 风格库维护规则

- 新增卡片必须给出唯一 `id`（小写连字符）、不重复的 `aliases`、10 组之一、3–5 个 `#RRGGBB` 色值、完整 `elements/typeStyle/layout/negative/fits/avoid`。
- `promptStyle` 控制在 60 字以内，且不得含 `angled/tilted/three-quarter/perspective/isometric/diagonal` 或 `倾斜/斜放/斜切/透视/俯视/侧面` 等朝向词，也不得含 `floating/悬浮/漂浮/变形/融化/穿透`、`Dribbble/Behance/showcase`、`SCREEN_CONTENT_RULE` 等占位或长规则词。
- 修改风格库后运行 `styles.mjs check` 与 `test/web-promote-image-styles.test.mjs`；全部风格卡的示例组合必须通过物理预检。
- 本库是对 Dribbble 常见视觉流派的原创归纳，不复制任何 Dribbble 作品、图片或提示词原文。
