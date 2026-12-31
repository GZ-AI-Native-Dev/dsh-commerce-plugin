---
name: ui-component-library
description: UI design 模式的组件能力库与复用配方：收录 14 个组件/代码来源（shadcn/ui、HeroUI、Watermelon UI、beUI、React Bits、Magic UI、Aceternity、Libraries.dev、Bencho、Animate UI、BoardUI、Kokonut UI、Tailark、21st.dev）与已核实的官方 skill / MCP / CLI / registry 接入渠道、16 张能力卡、10 份可执行配方；按 primarySource/compatibleSources/systemPolicy 强制成套组件，支持 CLI 与 MCP 渐进式检索、组合 DESIGN.md 与预检。用于判断该用哪套组件、优先用哪个官方渠道、哪些来源可以混用、如何按步骤安装并验收 UI 时。
metadata:
  skill_version: 0.1.0
  owner: xdesign
  tags:
    - ui design
    - component library
    - recipes
    - preflight
---

# UI Component Library：按能力找成套组件与复用配方

这是 UI design 的组件/代码能力库。先按任务找**能力卡**，再拿**复用配方**，配方规定主套件、兼容扩展、步骤、授权闸门与验收标准。使用前必须先加载 `ui-design-principles`：成套场景禁止混用设计系统，只有 `extendable` 场景允许最多 1 个外部单件补充并标记 `supplement:true`。

## 何时加载

- 需要搭建或改版网页/Hero、定价页、营销区块、仪表盘、数据表格、设置表单、登录引导、AI 工作台、背景光效、组件动效或微交互。
- 想知道「这个页面/组件应该用哪套组件库、能不能和别的库混用、哪里需要付费确认」。
- 需要生成 `DESIGN.md` / brief / plan，或在写代码前跑 `mixed-design-system`、付费闸门与 token 预检。

## 资料库结构

目录：`skills/ui-component-library/`

- `references/sources.json`：14 个组件/代码来源（`version: 1`）。字段：`id`、`name`、`url`、`kind`（`components | npm | registry`）、`price`（`free | freemium | paid`）、`license`、`access`（摘要：`cli/mcp/npm/manual`、命令或文档）、`official`（已核实的 `skill` / `mcp` / `cli` / `registry` 官方渠道、可执行命令、文档 URL、授权/付费要求）、`summary`、`strengths`、`caveats`、`verified`、`verifiedAt`。
- `references/capabilities.json`：16 张能力卡。字段：`id`、`title`、`keywords`、`deliverable`、`variants`、`sources`、`recipes`、`styles`、`constraints`。
- `references/recipes/*.json`：10 份配方。关键字段：
  - `primarySource`：主套件，页面必须成套使用；
  - `compatibleSources`：允许混用的同生态扩展（必须含主套件）；
  - `systemPolicy`：`strict`（字体排版/多表格/基础控件，整套同源）或 `extendable`（最多 1 个外部单件补充，步骤须 `supplement: true`）；
  - `systemRule`：给模型看的设计系统约束；
  - `requires`：`stack` 与 `registries`；
  - `steps[]`：`action`、`source`、`ref`、`gate`（`free | confirm | manual`）、可选 `note`/`checks`/`supplement`；
  - `acceptance[]`：验收项；可选 `notes[]`。
- `references/works.json` / `scripts/ui-works.mjs`：具体组件 demo 与站点页面的独立作品索引，可补充宿主归档 `records`，不能用来源目录冒充作品。
- `scripts/ui-catalog.mjs`：加载、检索、路由、选型、组合、校验与 MCP 处理入口。
- `scripts/ui-replica-evidence.mjs`：复刻证据结构校验与同视口、同状态测量比对，不读取截图内容或爬取链接。
- `scripts/preflight.mjs`：方案预检，可独立 CLI 运行；计划通过不等于实现通过。

### 组件/代码来源（14）

| id | 名称 | 网址 | 价格 | 定位 |
| --- | --- | --- | --- | --- |
| `shadcn-ui` | shadcn/ui | https://ui.shadcn.com | free | React 源码底座与 registry 标准 |
| `heroui` | HeroUI | https://www.heroui.com | free | 成套 React 组件与主题定制 |
| `watermelon-ui` | Watermelon UI | https://ui.watermelon.sh | free | shadcn 兼容后台/区块 registry |
| `beui` | beUI Pro | https://beui.dev | paid | 动效组件与整页成品（Pro 付费授权） |
| `react-bits` | React Bits | https://www.reactbits.dev | free | 背景/文字/组件动效 |
| `magic-ui` | Magic UI | https://magicui.design | free | shadcn 兼容落地页组合与动效 |
| `aceternity` | Aceternity UI | https://ui.aceternity.com | freemium | 强视觉组件，部分付费 |
| `libraries-dev` | Libraries.dev | https://libraries.dev/ | freemium | MIT 特效 npm 库与官方 skill，Pro/端侧模型付费 |
| `bencho` | Bencho | https://bencho.dev/ | freemium | 手势与微交互组件；免费 blocks + Pro MCP/skill |
| `animate-ui` | Animate UI | https://animate-ui.com | free | React 组件动效库与官方 skill |
| `boardui` | BoardUI | https://www.boardui.com/ | freemium | 仪表盘/数据设计系统；官方 skill + MCP |
| `kokonut-ui` | Kokonut UI | https://kokonutui.com | freemium | AI 产品组件零件；免费 MCP 随附 skill + Pro |
| `tailark` | Tailark | https://tailark.com | freemium | 整页营销模板；免费/付费 shadcn registry |
| `21st-dev` | 21st.dev | https://21st.dev | freemium | 社区组件片段；官方 skill + MCP + CLI |

### 官方渠道优先（2026-12-29 核实）

做组件选型与安装时，**先用主套件/兼容扩展的官方渠道**（`sources.json` 的 `official` 字段，`show <id>`、`brief`、`plan`、`DESIGN.md` 会直接列出可执行命令与文档链接），再退回官网文档或人工参考。官方 skill/MCP 只是同一来源的接入方式，不改变下列成套规则：strict 场景仍只允许 `primarySource` 与 `compatibleSources` 同生态组件，禁止借官方 MCP 之名混入第二套设计系统。安装/调用任何付费、需登录或会改写客户端配置的渠道前，必须先向用户说明来源、用途与费用并获同意。

| 来源 | 官方 skill | 官方 MCP | 官方 CLI / registry |
| --- | --- | --- | --- |
| shadcn/ui | `npx skills add shadcn/ui`（`shadcn`） | stdio `npx shadcn@latest mcp`；`npx shadcn@latest mcp init --client claude` | `npx shadcn@latest add <item>`（registry 标准） |
| HeroUI | `npx skills add heroui-inc/heroui`（`heroui-react`） | stdio `npx -y @heroui/react-mcp@latest`（Node 22+） | 按官方文档安装 `@heroui/react`；skill 读取 `node_modules/@heroui/react/docs` |
| Watermelon UI | 未核实到独立官方 skill | HTTP `https://mcp.watermelon.sh/mcp`（只读、免费）；`claude mcp add --transport http watermelon https://mcp.watermelon.sh/mcp` | `npx shadcn@latest add https://registry.watermelon.sh/r/<name>.json` |
| beUI Pro | `npx skills add starc007/ui-components --skill beui` | HTTP `https://mcp.beui.dev/mcp`；`claude mcp add --transport http beui https://mcp.beui.dev/mcp` | registry `@beui` / `https://beui.dev/r/<slug>.json`；Pro 内容付费，先确认 |
| React Bits | `npx skills add DavidHDev/react-bits --skill react-bits`；也可下载 `https://reactbits.dev/skills/react-bits/SKILL.md` | 可选：通过 shadcn MCP（`npx shadcn@latest mcp init --client claude`）；官方说明可直接用 registry | `npx shadcn@latest add https://reactbits.dev/r/<name>.json`（`@react-bits`） |
| Magic UI | 未核实到独立官方 skill | stdio `npx -y @magicuidesign/mcp@latest`（Node 22+） | `npx shadcn@latest add @magicui/<name>`；客户端安装 `npx @magicuidesign/cli@latest install <client>` |
| Aceternity UI | 未核实到独立官方 skill | 通过 shadcn MCP（`npx shadcn@latest mcp init --client claude`） | `npx shadcn@latest add @aceternity/<name>`（registry `https://ui.aceternity.com/registry/{name}.json`）；免费 100+，All-Access 付费需确认 |
| Libraries.dev | 免费 `npx skills add Jakubantalik/Libraries.dev`；Pro `npx libraries-dev skill --pro` | 未核实到官方 MCP | npm 包 `border-beam` 等；skill 命令 `libraries reveal/review/apply`，Pro `libraries tune` 与端侧模型商用需付费确认 |
| Bencho | 随 Pro MCP 提供（`get_skill` / `install_skill`，无独立 `skills add`） | HTTP `https://bencho.dev/api/mcp?key=YOUR_KEY`（需 Bencho Pro，€79/年 或 €99 买断） | 免费 blocks：`npx shadcn@latest add https://bencho.dev/r/<slug>.json`（index `https://bencho.dev/r/registry.json`） |
| Animate UI | `npx skills add imskyleen/animate-ui`（支持 Claude/Codex 插件） | 通过 shadcn MCP 使用 `@animate-ui` registry | `npx shadcn@latest add @animate-ui/<name>`；`npx @animate-ui/cli animate/migrate/audit` |
| BoardUI | `npx boardui@latest skill` 或 `npx skills add BoardUI/boardui` | HTTP `https://www.boardui.com/mcp`（Pro 组件需 `npx boardui@latest login <key>`，先确认付费） | 由官方 skill/MCP 指导安装；Pro 模板付费 |
| Kokonut UI | 随官方 MCP 提供（无独立 `skills add`） | HTTP `https://kokonutui.com/mcp`（免费只读）；`claude mcp add --transport http kokonutui https://kokonutui.com/mcp` | `npx shadcn@latest add @kokonutui/<name>`；Pro 服务器 `https://kokonutui.pro/mcp` 需另行确认 |
| Tailark | 无独立 Tailark skill；沿用 shadcn skill/MCP | 通过 shadcn MCP（文档 https://tailark.com/docs/mcp） | 免费 `npx shadcn@latest add @tailark-oss/<name>`（`https://oss.tailark.com/r/{name}.json`）；付费 `@tailark` 需 API key 与订阅确认 |
| 21st.dev | 官方 skill `https://21st.dev/.well-known/skills/21st/SKILL.md`；`npx -y @21st-dev/cli@latest setup` 会写入客户端并登录，先确认 | HTTP `https://21st.dev/api/mcp`（OAuth 或 `x-api-key`；只读 `https://21st.dev/api/mcp/readonly`）；`npx @21st-dev/cli@latest init --client claude` | `21st init` / `21st doctor`；搜索免费，代码解锁/付费内容需确认 |

## 工作流

0. **先路由**：任何 UI 需求先运行 `ui-catalog.mjs route "<用户需求>" --json`（MCP：`xdesign_ui_design action=route`）。按下方升级中的路由契约处理 `confirm-mode`、`confirm-scope`、取证或原创方向；不要用 `compose` 绕过路由。
1. **找能力**：`ui-catalog.mjs list capabilities`（先看 compact 列表）；关键词用 `search <词>`；命中后 `show <capability-id>` 看完整能力卡、相关配方、风格与来源。
   - 例：落地页首屏 → `landing-hero-bento`；定价页 → `pricing-table`；表格 → `data-table-filters`；设置 → `settings-form`；登录 → `auth-onboarding`；AI 工作台 → `ai-chat-workbench`；背景光效 → `background-effects`；微交互/动效 → `micro-interactions` / `component-motion`。
2. **选风格**：用 `ui-design-style-library` 的 24 张风格卡与 17 个灵感站确认版式、字体气质、表面、动效与配色；能力卡 `styles` / `variants` 是默认推荐。
3. **选型与组合**：
   - `ui-catalog.mjs pick <capability> [--style <id>] [--recipe <id>]` 快速确认主套件、兼容扩展、步骤与闸门；
   - `ui-catalog.mjs compose <capability> [--style <id>] [--recipe <id>] [--project project.json] [--out DESIGN.md]` 生成 brief + plan + preflight + DESIGN.md。
   - `--project` 可传 JSON 文件或项目名；`--tokens a,b` 传项目 token；`--hardcoded-colors` 可显式测试硬编码拦截。
4. **过闸门**：`preflight.mjs --capability <id> [--style <id>] [--recipe <id>] [--json]`。
   - 错误含：能力/风格/配方缺失、配方与能力不匹配、`primary-source-missing`、`source-unknown`、`source-unverified`、`mixed-design-system`、`paid-source-unconfirmed`、`hardcoded-colors`。
   - 提示（notes）含：`freemium-scope`、`paid-confirm-required`、`single-component-supplement`、`style-unlisted`、`reduced-motion-missing` 等。FAIL 只能改配方/改方案，不能删断言或绕过。
5. **实施**：
   - 先按 `sources.json` 的 `official`（或 `DESIGN.md` 的「官方 skill / MCP / CLI 接入」）使用对应官方 skill/MCP/registry 安装主套件与兼容扩展；不要凭记忆猜命令，也不要用非官方镜像替代。
   - `strict`：所有基础控件、排版、表格、表单、导航来自 `primarySource` / `compatibleSources`；不引第二套系统。
   - `extendable`：如只缺/只新增一个独立组件，最多 1 个外部单件作补充，步骤有 `supplement:true`，并映射项目 token；不替换基础控件与排版表格。
   - 付费或需授权的来源/官方渠道：先向用户说明来源、组件、用途、数量与费用并获明确同意后再安装、登录或购买；不得自动安装付费项，也不得自动执行会登录/改写客户端配置的 setup 命令。
   - 不从灵感链接直接抓取页面或取得复用权。复刻仅对已确认且获准的作品范围取证，映射项目 token、替换品牌内容；创新跨行业重组有用模式。仅观察外部组件时，用项目原语重建，不安装另一套基础控件。
6. **验收**：按配方 `acceptance` 与能力 `constraints` 核对；宿主在可用浏览器中检查 375px、键盘、对比度、空/加载/错误态、`prefers-reduced-motion` 并保存截图。复刻测量比对不替代这些检查；没有实际跑过的检查标为未验证。

### 路由契约（升级中）

- **共用**：明确复刻或原创意图自动路由；「参考但不要复刻」走创新，意图冲突走 `confirm-mode`。两种模式缺范围均走 `confirm-scope`（适用时沿用既有契约范围）。回传 `scope=component | site | both`；没有合适作品时补充 `records`，不拿目录首页代替。
- **复刻**：`confirm-work` 返回具体候选与 `selectionKey`，仅在用户确认后回传 key 和 `workId/workIds`；`both` 分别确认站级骨架与组件作品。阶段 `reference-evidence` 返回 `referenceKey` 与 schema、示例或指引。提交 `evidence`（数组）时带两个 key 和所选 ID；改范围、候选快照或作品后须重新确认。每件作品提供 1440px 和 375px 的捕获：`workId`、确认的 `url`、`viewport`、`screenshot` 引用、命名 `measurements`，加 `interactions` 或有依据的 `noInteraction`。实现 `implementation` 用同一数组格式及同一个参考 URL；提交后在 `verification` 阶段读取 `pass` / `fail` / `unverified`，别把 `preflight.ok` 当成视觉验收。
- **创新**：`design-directions` 返回按任务匹配的具体参考。宿主提交 `directions`（恰好两项 `{name,structure,signature,tradeoff,transfers:[{workId,observation,task,adaptation,check}]}`）、`selectedDirection: 0 | 1` 与 `recommendation`。每条方向覆盖至少两个行业；`both` 时，每条都引用组件和站点作品。写出不同的信息结构与有用的原创组件，而非套同一布局换配色。`stage=plan` 返回 v2 `designContract`。
- **续作**：传入 `contract` + `pages`（名称字符串或 `{id,name,capability}`，仅全站或两者范围可加页面）；`bindings` 可登记项目已有组件，如 `{"buttons":{"id":"Button","path":"src/ui/button.tsx","variants":["primary","secondary"],"source":"shadcn-ui"}}`（`source` 必须匹配主套件）。`planned` 不代表存在，只有实际路径才登记为 `bound`；不改写既有绑定，不安装依赖，只为新增页面规划复用与预检。

路由不会自动爬站、安装浏览器、提交表单、付费或写目标项目；由宿主使用获准的页面或本地预览取证。证据结构与命令示例见仓库 `docs/ui-design-mode.md`。

## CLI 速查

```bash
# route 参数为升级目标契约；--json 用于读取阶段、key 与结果
node <本目录>/scripts/ui-catalog.mjs route "<用户需求>" [--mode replicate|innovate] [--scope component|site|both]
  [--records records.json] [--work-id id[,id]] [--selection-key KEY] [--reference-key KEY]
  [--evidence evidence.json] [--implementation implementation.json]
  [--directions directions.json] [--selected-direction 0|1] [--recommendation "理由"]
  [--pages a,b] [--contract design-contract.json] [--bindings bindings.json]
  [--contract-out next-contract.json] [--out DESIGN.md]
  [--capability id] [--style id] [--recipe id] [--project project.json] [--json]
node <本目录>/scripts/ui-catalog.mjs list capabilities [--q 关键词] [--json]
node <本目录>/scripts/ui-catalog.mjs list styles [--group editorial] [--json]
node <本目录>/scripts/ui-catalog.mjs list sources [--kind registry] [--price free] [--json]
node <本目录>/scripts/ui-catalog.mjs list recipes [--capability landing-hero-bento] [--json]
node <本目录>/scripts/ui-catalog.mjs search "表格 筛选" --json
node <本目录>/scripts/ui-catalog.mjs show landing-ai-saas
node <本目录>/scripts/ui-catalog.mjs pick data-table-filters --style enterprise-trust --json
node <本目录>/scripts/ui-catalog.mjs compose data-table-filters --style enterprise-trust --out DESIGN.md --json
node <本目录>/scripts/preflight.mjs --capability data-table-filters --style enterprise-trust --json
node <本目录>/scripts/ui-catalog.mjs check
```

## MCP 工具

插件注册 `xdesign_ui_design`，与视频 `adMode` 相互独立，不触发生图/生视频计费。action：

- `route`：按 `request` 进入上面的复刻取证或原创方向流程，续作用 `contract` 和 `pages`（可选 `bindings`）；
- `sources`：列表（可按 `kind`/`price`/`q` 过滤）或传 `id` 看单个来源与关联；
- `capabilities`：列表或传 `id` 看能力卡 + 配方 + 风格 + 来源；
- `search`：`q` 关键词跨能力/风格/来源/配方检索；
- `brief`：按 `capability` + `style` + `recipe` 生成中性简报与预检；
- `plan`：生成通用选型方案（brief + plan + preflight + `designMd`），不预设复刻；需要模式专属方案时走 `route`；
- `gate`：传 `capability` 做选型预检，不传则校验整个资料库。

## 维护规则

- 新增来源：更新 `references/sources.json`（`verified: true` 与 `verifiedAt`、`url` https、明确价格与授权、已核实的 `official` 官方 skill/MCP/CLI/registry 命令与 https 文档），再更新能力卡/配方；没有核实到的官方 skill 不要编造，注明使用哪个上游官方渠道。
- `official` 字段校验：渠道仅支持 `skill` / `mcp` / `cli` / `registry`；MCP `transport` 为 `stdio | http | shadcn`，分别需命令、https URL 或 setup；所有官方 URL 必须 https；付费/需登录项写 `requiresPaid` / `auth` / `requires`，preflight 会提示 `official-channel-gate`。
- 新增/修改配方后必须跑 `ui-catalog.mjs check`；要求 `version: 1`、小写连字符 id、`primarySource` 在 `compatibleSources` 内、`systemPolicy` 合法、`strict` 配方不得有 `supplement:true`、`extendable` 外部补充最多 1 个，且全部配方通过 `preflight.mjs`。
- 禁止把外部单件补充泛化成「随便混用」：需要多件补充时，应另建兼容成套方案或换主套件。
- 修改后跑 `test/ui-design.test.mjs` 与插件整体测试；付费/授权信息以官网最新说明为准。
