---
name: ui-design-principles
description: 任何 UI design 任务（网页、落地页、后台、仪表盘、AI 工作台、单个组件补充或组件库复用）动笔与选型前必须先加载的设计原则。规定「什么时候必须整套使用同一设计系统、什么时候允许从外部组件库单点补充一个组件」，以及复刻取证、原创跨域迁移、token 映射、组件安装闸门、可访问性与验收底线，禁止东拼西凑导致字体、表格、控件不协调。
metadata:
  skill_version: 0.1.0
  owner: xdesign
  tags:
    - ui design
    - design system
    - principles
---

# UI Design 设计原则：成套优先，单点补充有边界

做前端 UI 时，最贵的不是写组件，而是拼错体系：标题用一套字体、表格用另一套密度、按钮和输入框各来自不同库，最后整页显得廉价、混乱。本 skill 是 UI design 模式的最高约束，优先于任何组件来源的推荐。

**先查库、再定策略、后写代码**：任何 UI 任务先按本原则判断「成套场景」还是「单点补充场景」，再用 `ui-component-library` 选能力卡、配方与预检，用 `ui-design-style-library` 选风格与灵感参考。接入组件库时优先使用资料库已核实的**官方 skill / MCP / CLI / registry**（见 `ui-component-library/SKILL.md` 的官方渠道表与 `DESIGN.md` 的「官方 skill / MCP / CLI 接入」），但官方渠道不能成为混用设计系统的理由：strict 场景仍只用主套件与同生态兼容扩展，付费或需登录的官方渠道必须先确认。

## 何时加载

- 新增或改版页面、落地页、定价页、仪表盘、设置页、登录/引导流程、AI 工作台或任何完整 UI 区块。
- 前端只差一个组件，或只想从组件库新增一个「设计感强、高级、实用」的展示/动效组件。
- 选风格、挑组件库、写组件安装/代码方案、做 UI 预检或验收之前。
- 设计插件自身的新功能界面时同样遵循本原则。

## 两种模式与自动路由

UI design 模式内部分为 **复刻模式（replicate）** 与 **创新模式（innovate）**，由 `xdesign_ui_design action=route`（或 `ui-catalog.mjs route`）根据用户需求自动路由，也可用 `mode` 显式指定。任何 UI 需求先过路由，不要跳过路由直接选型或写代码。

以下为升级中的路由契约：

- **先定模式与范围**：明确复刻走 `replicate`；明确原创、「参考但不要复刻」或未要求复刻走 `innovate`；两种肯定意图冲突时，停在 `confirm-mode`，把用户选择回传为 `mode`。两个模式均在缺范围时返回 `confirm-scope`（适用时沿用已有契约范围）；回传 `scope=component | site | both`，不重复询问已确认范围。
- **复刻模式**：`confirm-work` 展示具体作品及理由；`both` 分别确认站级骨架与组件参考。只在用户确认后回传 `workId/workIds` 和同一候选快照的 `selectionKey`；改作品或快照须重确认。`reference-evidence` 返回 `referenceKey` 及样例或指引；提交参考 `evidence` 或同格式实现 `implementation` 时，带回作品 ID 与两个 key。先取得实测再出复刻规格；实现比对的 `verification`（`pass` / `fail` / `unverified`）与方案预检分开。观察到外部控件，不等于允许安装第二套底座。
- **创新模式**：`design-directions` 返回具体作品，宿主从实际用户任务出发，写两条有不同信息架构和创意组件的方向，并提交 `selectedDirection`（`0` 或 `1`）与 `recommendation`。每条方向按「观察 → 任务 → 改造 → 验收」迁移至少两个行业的模式；`both` 时每条都覆盖组件与站点。不以一个作品为骨架；原创组件使用主套件原语与 token，不引入多套基础控件。
- **续作**：创新计划返回 v2 `designContract`；把既有 `contract` 和新增 `pages` 回传，可选 `bindings` 登记已存在的组件、路径与变体。区分 `planned` 和 `bound`，不能把计划中的名称当成真正实现。复用主套件、导航、状态与 token，只规划本次页面，不重复安装或静默改写已有绑定。

## 两条硬规则

### 1. 成套场景：必须整套同一设计系统（`systemPolicy: strict`）

只要 UI 涉及以下任一情况，就是成套场景，**所有组件必须来自同一个 `primarySource` 及其 `compatibleSources` 同生态扩展**：

- 字体与排版体系、全局字号/行高/字重层级；
- 多个展示数据的表格、数据网格、分页与筛选；
- 表单与基础控件（按钮、输入框、下拉、弹窗、标签、导航、菜单、Toast）；
- 仪表盘壳层、设置页、登录/引导、AI 聊天工作台等成片页面。

禁止：同一页面混用 shadcn、HeroUI、BoardUI、beUI 等两套及以上成套设计系统；字体来自 A 库、表格来自 B 库、表单来自 C 库；为了「更炫」在成套页面中临时塞入另一套基础控件。

识别方式：配方 `systemPolicy === 'strict'` 时，`scripts/preflight.mjs` 会拦截任何不在主套件兼容清单内的组件来源，报 `mixed-design-system`。

### 2. 单点补充场景：只缺/只新增一个组件时，允许单件外部补充（`extendable`）

当页面主体已经有明确设计系统，**仅缺一个组件，或只新增一个独立的展示/动效组件**（例如一个高级数据可视化小卡、一个光效背景、一个微交互按钮、一个动效图标组件）时，可以从其他组件库选一件设计感强、高级、实用的组件补充，但必须同时满足：

- 该组件是孤立单件，不取代字体排版、基础控件、表格或导航；
- 所在配方为 `extendable`，且该步骤显式标记 `"supplement": true`；
- 全配方**最多 1 个**外部补充组件；需要两件以上时，改用完整成套方案，不要继续拼；
- 颜色、圆角、描边、字重、间距、动效时长映射到项目 token，与主套件视觉对齐；
- 来源授权明确；付费或需登录的来源先展示费用/授权并等用户确认，不得自动安装或购买。

`preflight.mjs` 对合规单件补充给出提示 `single-component-supplement`；超过 1 件或未标记 `supplement:true` 都按 `mixed-design-system` 拦截。

## 参考边界：不默认「高质量参考直接复刻」

- 只对确认且获准的页面、视口和安全交互取证。不直接抓取未获准页面，不自动爬站、登录、安装浏览器或提交表单。公开 URL、官方渠道与用户确认都不等于代码、字体、截图或品牌素材的复用许可；按来源条件使用并限制取证产物的共享范围。
- 复刻按证据还原选定的版式比例、字体层级、间距、表面与状态变化；将样式映射到项目 token，将 Logo、文案及图片替换为有权使用的项目内容，单列品牌差异。创新从可观察细节迁移模式，不继承某个站点的整套构图。
- 参考与实现都记录 1440px、375px 同视口高度下的截图引用、命名测量和交互样本。交互只在明确观察后才可标为 `noInteraction`；动效只给截图不可验收。工具离线比对提交的检查点，不验证截图存在、像素一致、未覆盖状态或无障碍。

## 决策表

| 场景 | 策略 | 允许来源 |
| --- | --- | --- |
| 整页落地页、定价页、营销页 | `strict` | `primarySource` + `compatibleSources` |
| 仪表盘壳层、指标卡与图表 | `strict` | `primarySource` + `compatibleSources` |
| 单个或多个数据表格 + 筛选/分页 | `strict` | 同一套表格/表单设计系统 |
| 设置/账户表单、登录注册、引导 | `strict` | 同一套表单控件与反馈组件 |
| AI 工作台、聊天、工具调用时间线 | `strict` | 主套件骨架 + 同生态 AI 零件 |
| 局部只缺一个组件 / 新增一个展示或动效组件 | `extendable` | 主套件 + 最多 1 个外部单件（`supplement:true`） |
| 背景光效、微交互、动效补充 | `extendable` | 主效果 1 个 + 同生态扩展，必要时最多 1 个外部单件 |
| 需要参考版式或交互 | 先路由：确认复刻后取证，创新则跨领域迁移 | 具体作品或授权预览；观察参考不改变安装来源 |

## 通用底线

1. **Token 优先**：颜色、圆角、间距、字号、阴影、动效时长映射到项目 CSS 变量/主题 token；不硬编码第三方色板或散落色值。预检会拦截 `project.hardcodedColors`。
2. **风格与组件分工**：风格卡（`ui-design-style-library`）描述版式、字体气质、表面、动效与配色；组件库（`ui-component-library`）决定控件成套来源。风格不替代组件系统。
3. **组件安装闸门**：免费来源只用免费部分；freemium 付费项与付费/需登录来源必须 `gate: "confirm"`，向用户说明来源、用途与费用并获同意后再安装或调用。官方 MCP/skill/CLI 中的付费或需登录项（例如 Bencho Pro MCP/skill、beUI Pro、Libraries Pro、BoardUI Pro、21st.dev 登录、Tailark `@tailark`）同样逐项确认，不因来源标为 freemium 就自动调用。
4. **可访问性与状态完整**：对比度达 WCAG AA；键盘可达、焦点可见；错误/空/加载/禁用状态完整；尊重 `prefers-reduced-motion`；375px 移动端不横向溢出。
5. **不编造**：客户 Logo、评价、数据、合规说明未确认时用占位并标注。无法访问或测量时，标为未验证，不虚构捕获或 `noInteraction`。
6. **交付前验证**：实现后由宿主跑构建/类型检查、在浏览器查看关键页面并截图；按 `acceptance` 逐条核对，列出未实际执行的项。交付说明写清主套件与外部单件补充的理由。

## 工作流

```bash
# 0. 自动路由复刻/创新模式并推进确认
node <skills>/ui-component-library/scripts/ui-catalog.mjs route "<用户需求>" --json

# 1. 查能力、配方与成套策略（先看 compact list）
node <skills>/ui-component-library/scripts/ui-catalog.mjs list capabilities
node <skills>/ui-component-library/scripts/ui-catalog.mjs show <capability-id>

# 2. 选风格（风格卡 + 灵感参考）
node <skills>/ui-component-library/scripts/ui-catalog.mjs list styles --group saas-clean

# 3. 组合方案与 DESIGN.md，并过闸门
node <skills>/ui-component-library/scripts/ui-catalog.mjs compose <capability-id> --style <style-id> --project project.json --out DESIGN.md

# 4. 单独复检
node <skills>/ui-component-library/scripts/preflight.mjs --capability <id> --style <id> --json
```

任何 `mixed-design-system`、`paid-source-unconfirmed`、`source-unverified`、`hardcoded-colors` 错误都必须在动手前修复；不能删断言或绕过预检。

## 本插件自身体现

- 新功能按职责拆成三个功能命名的 skill：`ui-design-principles`（原则）、`ui-component-library`（组件库与配方）、`ui-design-style-library`（风格与灵感库），不堆在一个大杂烩 skill 里。
- 索引、配方、风格卡统一 `version: 1` 与小写连字符 id，组件来源只放组件库、灵感来源只放风格库，交叉引用必须通过校验。
- 官方渠道统一写入来源卡的 `official` 字段并经 `validateLibrary` 校验；`DESIGN.md`、`show`、`brief`、`plan` 直接给出官方 skill/MCP/CLI/registry 命令与付费提示，不另设一份会漂移的渠道清单。
- 插件产出的 `DESIGN.md`、brief、plan 与 MCP 工具返回使用同一套字段与成套策略，不在不同入口给出互相矛盾的组件建议。
- 插件自身新增界面也遵守本原则：优先复用项目现有组件与 token，不在一个面板里混用多套基础控件体系。
