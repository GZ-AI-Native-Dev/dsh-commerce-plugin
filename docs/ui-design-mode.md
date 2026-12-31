# UI Design 模式：资料库与工作流

> 状态：资料库与官方渠道已接入；第 5–6 节说明本次升级的 MCP/CLI 目标契约，不代表旧插件版本已支持全部字段、阶段或参数。
> 适用范围：`xdesign` 插件的 `ui design` 模式，独立于视频 `adMode`。

## 1. 目标

在插件的 `ui design` 模式中内置一套结构化 UI 资料库，让模型能够：

1. 快速了解「当前这套 UI Design 能力能做出哪些高级 UI」；
2. 根据用户需求直接命中能力卡、风格卡和可执行配方；
3. 分开确认、取证、方案预检、宿主实施与实际验收；
4. **保持项目设计系统成套**，不混用互不兼容的字体、表格与基础控件；
5. **仅在确认复刻时以具体作品为基准；创新按任务跨领域迁移**，不默认「高质量参考直接复刻」；
6. 在项目 token 与授权约束内实施。

核心原则：

- **成套优先，单点补充有边界**：涉及字体排版、多个展示数据的表格、表单/基础控件或完整页面时，必须整套使用同一设计系统；只有局部只缺一个组件或新增一个独立展示/动效组件时，才允许从外部组件库补充最多 1 件，并映射项目 token。
- **按功能命名 skill**：拆成 `ui-design-principles`（原则）、`ui-component-library`（组件库与配方）、`ui-design-style-library`（风格与灵感库），各司其职，不堆成一个大杂烩 skill。
- **能力优先，站点其次**：不照搬 31 个站点的目录结构，一级索引按「能做出什么 UI」组织，站点只作为来源注册表被引用。
- **参考不等于授权**：不因 URL 可访问就直接抓取或复用代码、截图、字体或素材；仅对已确认且获准的范围取证，遵守使用条件。复刻映射项目 token 并替换品牌素材；创新迁移任务相关模式，不照搬单一站点。
- **确定性检索，不上向量库（Phase 1）**：JSON + CLI 即可支撑几十张卡片，可离线、可测试、省 token；卡片规模增长后再评估检索增强。
- **外部能力必须过闸门**：每条安装命令、付费源、许可证限制、未验证来源、跨体系混用都要在 preflight 中可检查。
- **官方渠道优先，且如实标注**：14 个组件来源均核实并写入 `official`（官方 skill / MCP / CLI / registry 与可执行命令、文档、授权要求）；没有核实到独立官方 skill 的来源不编造命令，明确记为其实际官方渠道（如 shadcn registry/MCP 或随 MCP 提供）。官方渠道不会突破成套设计系统限制。
- **渐进披露**：模型先读压缩目录，再按需 `show` 单张卡片，避免一次性注入全量资料。

## 2. 用户提供的设计站点清单（31 个）

> 网址于 2026-12-29 逐一访问核实；部分站点对自动请求返回 403/429（反爬），域名本身有效。各站点收费与接入信息以官网最新说明为准。

### 2.1 组件 / 代码类（14 个）

| # | 名称 | 官方网址 | 定位（按用户提供清单） | 复用方式 / 备注 |
|---|------|----------|------------------------|-----------------|
| 1 | shadcn/ui | https://ui.shadcn.com | 免费、CLI、底座 | 标准 shadcn registry；官方 skill `npx skills add shadcn/ui`、MCP `npx shadcn@latest mcp` 与 `npx shadcn@latest add <item>`（文档：https://ui.shadcn.com/docs/mcp） |
| 2 | HeroUI | https://www.heroui.com | 免费、部分 AI、成套组件 | 组件库（React / React Native）；官方 skill `heroui-react`（`npx skills add heroui-inc/heroui`）与 stdio MCP `npx -y @heroui/react-mcp@latest` |
| 3 | Watermelon UI | https://ui.watermelon.sh | 免费、CLI、后台积木 | shadcn 兼容 registry；官方只读 HTTP MCP `https://mcp.watermelon.sh/mcp`，经 shadcn CLI 安装（文档：https://ui.watermelon.sh/cli） |
| 4 | beUI Pro | https://beui.dev | 付费、CLI、整页成品 | 官方 skill `npx skills add starc007/ui-components --skill beui`、HTTP MCP `https://mcp.beui.dev/mcp`、registry `@beui`；免费动效组件 + Pro 高级区块/整页模板授权 |
| 5 | React Bits | https://www.reactbits.dev | 免费、CLI、背景动效 | 官方 skill `npx skills add DavidHDev/react-bits --skill react-bits`；registry `https://reactbits.dev/r/{name}.json`（MCP 可选，经 shadcn MCP） |
| 6 | Magic UI | https://magicui.design | 免费、落地页组合 | 官方 stdio MCP `npx -y @magicuidesign/mcp@latest` 与 shadcn registry `https://magicui.design/r/{name}.json`（`npx shadcn@latest add @magicui/<name>`） |
| 7 | Aceternity UI | https://ui.aceternity.com | 部分付费、MCP、强视觉 | 经 shadcn MCP/registry：`npx shadcn@latest add @aceternity/<name>`（`https://ui.aceternity.com/registry/{name}.json`）；有免费 100+ 组件，All-Access 付费需确认 |
| 8 | Libraries.dev | https://libraries.dev/ | 免费、部分 AI、AI 界面效果 | npm 包（如 border-beam 等，MIT）+ 免费官方 skill `npx skills add Jakubantalik/Libraries.dev`；Pro `npx libraries-dev skill --pro`、Studio、Pro presets 与 3 个端侧模型商用需付费授权，详见第 7 节 |
| 9 | Bencho | https://bencho.dev/ | 免费、微交互 | 免费 MIT blocks 经 shadcn registry `https://bencho.dev/r/{slug}.json`；Pro 提供 HTTP MCP `https://bencho.dev/api/mcp?key=YOUR_KEY` 与随附 skill（`get_skill`/`install_skill`，无独立 `skills add` 命令），使用前须确认付费 |
| 10 | Animate UI | https://animate-ui.com | 免费、CLI、组件动效 | 官方 skill `npx skills add imskyleen/animate-ui`；CLI `npx @animate-ui/cli audit/animate/migrate`；registry `@animate-ui` 经 shadcn CLI |
| 11 | BoardUI | https://www.boardui.com/ | 免费、部分 AI、后台数据 | 官方 skill `npx boardui@latest skill`（或 `npx skills add BoardUI/boardui`）与 MCP `https://www.boardui.com/mcp`；免费组件 + Pro 模板，Pro 需登录并确认付费 |
| 12 | Kokonut UI | https://kokonutui.com | 免费、CLI、AI 产品零件 | shadcn registry `@kokonutui`；官方免费只读 MCP `https://kokonutui.com/mcp` 随附 `kokonutui` skill；Pro 走独立服务器 `https://kokonutui.pro/mcp` 需确认 |
| 13 | Tailark | https://tailark.com | 免费、AI、整页营销模板 | 营销页/落地页整页区块模板；无独立 skill，沿用 shadcn skill/MCP；免费 registry `@tailark-oss`（`https://oss.tailark.com/r/{name}.json`），付费 `@tailark` 需 API key 与订阅确认 |
| 14 | 21st.dev | https://21st.dev | 免费、AI、组件片段 | 社区组件片段平台；官方 skill `https://21st.dev/.well-known/skills/21st/SKILL.md`、MCP `https://21st.dev/api/mcp`（需 OAuth/API key）、CLI `21st`；`npx -y @21st-dev/cli@latest setup` 会登录并改写客户端配置，执行前须确认 |

### 2.2 灵感站（17 个）

| # | 名称 | 官方网址 | 资料库中的用途 |
|---|------|----------|----------------|
| 1 | Mobbin | https://mobbin.com | 真实 App/Web 流程与界面参考；官方提供 MCP（https://mobbin.com/mcp），按需查询，访问或查询不授予复用权 |
| 2 | Nicelydone | https://nicelydone.club | 产品网站与界面灵感，风格卡参考来源 |
| 3 | ScreensDesign | https://screensdesign.com | 移动端与 Web 界面截图参考 |
| 4 | Refero | https://refero.design | 产品界面与交互模式参考 |
| 5 | Land-book | https://land-book.com | 落地页与官网设计参考 |
| 6 | One Page Love | https://onepagelove.com | 单页网站与落地页灵感 |
| 7 | SaaSpo | https://saaspo.com | SaaS 官网与产品页设计参考 |
| 8 | Lapa Ninja | https://www.lapa.ninja | 落地页模板与设计灵感 |
| 9 | Landingfolio | https://www.landingfolio.com | 落地页案例与区块参考 |
| 10 | Curated.design | https://www.curated.design | 精选网页设计案例 |
| 11 | SiteSee | https://sitesee.co | 网站设计案例与风格参考 |
| 12 | Dribbble | https://dribbble.com | 视觉风格、配色与图形语言灵感 |
| 13 | Layers | https://layers.to | 设计师作品与界面风格参考 |
| 14 | Brutalist Websites | https://brutalistwebsites.com | 粗野主义/Brutalist 风格专项参考 |
| 15 | Collect UI | https://collectui.com | 按 UI 组件类型归类的界面灵感 |
| 16 | UI Design Daily | https://www.uidesigndaily.com | 每日 UI 组件与界面练习参考 |
| 17 | Design Spells | https://www.designspells.com | 微交互与细节动效灵感 |

> `access` 仅记录已核实的 `mcp` / `api` / `cli`，其余为 `manual` 人工参考。当前仅 Mobbin 核实到官方 MCP `https://mobbin.com/mcp`；其余 16 个灵感站无已核实的官方 skill/MCP，不编造接入命令。需账号的渠道由用户确认并配置后启用。来源链接不是复用许可，来源目录也不是可选作品。

### 2.3 参考的 GitHub 项目与实现路径

| 项目/机制 | 地址 | 借鉴点 |
|-----------|------|--------|
| shadcn registry 规范 | https://ui.shadcn.com/docs/registry | `registry.json` / `registry-item.json`、`cssVars`、`registryDependencies`、`components.json` 的 `registries` 命名空间 |
| shadcn MCP | https://ui.shadcn.com/docs/mcp | 浏览/搜索/安装组件的一等公民接口 |
| Libraries.dev 仓库与官方 skill | https://github.com/Jakubantalik/Libraries.dev | npm 包 + 官方 skill（`skills/libraries-dev`）的复用方式 |
| design-inspiration-mcp | https://github.com/notsointresting/design-inspiration-mcp | 灵感站聚合 MCP、设计 token 提取、`generate_design_md`、UI 审计工具 |
| design-inspiration-mcp-server | https://github.com/YonasValentin/design-inspiration-mcp-server | 另一套灵感检索 MCP 实现参考 |
| Mobbin MCP | https://mobbin.com/mcp | 已核实的官方灵感检索接口；需确认账号接入，结果仅作参考 |

## 3. 资料库与脚本结构

资料以 JSON/Markdown 存放在插件 `skills/`，可离线读取、版本化和校验。按功能拆为三个 skill：

```
xdesign/integrations/deepseek-harness/skills/
  ui-design-principles/
    SKILL.md                              # 设计原则：成套 vs 单点补充、决策表、验收底线
  ui-component-library/
    SKILL.md                              # 14 来源 / 16 能力 / 10 配方；CLI 与 MCP 工作流
    references/
      sources.json                        # 14 个组件/代码来源（含 official 官方 skill/MCP/CLI/registry 渠道）
      capabilities.json                   # 16 张能力卡
      recipes/*.json                      # 10 份可执行配方（含 primarySource/compatibleSources/systemPolicy）
      works.json                          # 具体组件 demo / 站点页面，独立于来源目录
    scripts/
      ui-catalog.mjs                      # route / list / search / show / pick / compose / check + MCP handler
      ui-works.mjs                        # 离线校验和筛选作品记录
      ui-replica-evidence.mjs             # 校验证据结构并离线比对检查点
      preflight.mjs                       # 预检闸门（含 mixed-design-system / 组件安装闸门 / token）
  ui-design-style-library/
    SKILL.md                              # 24 风格卡 / 10 分组 / 17 灵感站
    references/
      styles.json                         # 24 张风格卡
      inspiration-sources.json            # 17 个灵感站来源
xdesign/integrations/deepseek-harness/test/
  ui-design.test.mjs                      # 结构、引用、闸门、CLI、MCP、SKILL/打包回归
```

### 3.1 `sources.json`（组件 / 代码来源，14 条）

一条来源 = 可核验的复用入口，而不是一条书签。实际字段：`id`、`name`、`url`、`kind`、`price`、`license`、`access`、`official`、`summary`、`strengths`、`caveats`、`verified`、`verifiedAt`。

```json
{
  "id": "shadcn-ui",
  "name": "shadcn/ui",
  "url": "https://ui.shadcn.com",
  "kind": "registry",
  "price": "free",
  "license": "MIT",
  "access": {
    "type": "cli",
    "command": "npx shadcn@latest add <item>",
    "mcp": "npx shadcn@latest mcp",
    "docs": "https://ui.shadcn.com/docs/registry",
    "auth": false
  },
  "official": {
    "skill": {
      "name": "shadcn",
      "install": "npx skills add shadcn/ui",
      "docs": "https://ui.shadcn.com/docs/skills"
    },
    "mcp": {
      "transport": "stdio",
      "command": "npx shadcn@latest mcp",
      "setup": "npx shadcn@latest mcp init --client claude",
      "docs": "https://ui.shadcn.com/docs/mcp",
      "auth": false
    },
    "cli": {
      "command": "npx shadcn@latest add <item>",
      "docs": "https://ui.shadcn.com/docs/registry"
    },
    "registry": {
      "docs": "https://ui.shadcn.com/docs/registry"
    }
  },
  "summary": "可复制源码的 React 组件底座，shadcn CLI 与 registry 协议的事实标准。",
  "strengths": ["底座", "表单", "后台", "可复制源码", "主题 CSS 变量"],
  "caveats": [],
  "verified": true,
  "verifiedAt": "2026-12-29"
}
```

字段约束：

- `kind`：组件来源为 `components | npm | registry`，灵感站为 `inspiration`（存于 `inspiration-sources.json`）。
- `price`：`free | freemium | paid | unknown`。
- `access.auth`：来源整体需要账号、密钥或付费订阅时为 `true`；`official` 里每个渠道另有 `auth` / `requiresPaid` / `requires`，preflight 会给出 `official-channel-gate` 提示。
- `official`：仅支持 `skill | mcp | cli | registry`；MCP `transport` 取 `stdio | http | shadcn`（分别要求 `command`、https `url`、`setup`）；所有官方 `url/docs/index` 必须 https。没有核实到的官方渠道不得编造（例如 Watermelon/Magic/Aceternity/Tailark 没有独立官方 skill；Bencho/Kokonut 的 skill 随 MCP 提供）。
- 不得写入未经验证的命令；无法确认时 `access.type = "manual"`。
- 全部 31 个站点均已录入（14 组件 + 17 灵感），`verified` 为 `true` 且有 `verifiedAt`；`validateLibrary` 同时校验 `official` 结构、https 与 MCP transport。

### 3.2 `capabilities.json` — 能力目录（16 张）

按「用户想做出什么」组织，中英双语关键词，供模型一步路由。字段：`id`、`title`、`keywords`、`deliverable`、`variants`、`sources`、`recipes`、`styles`、`constraints`。

已实现 16 张能力卡：

- 营销侧：`landing-hero-bento`、`pricing-table`、`marketing-sections`、`testimonial-wall`、`faq-footer`
- 产品侧：`saas-dashboard-shell`、`data-table-filters`、`settings-form`、`auth-onboarding`
- AI 侧：`ai-chat-workbench`、`ai-prompt-composer`、`ai-empty-loading-states`、`tool-call-timeline`
- 视觉与交互：`background-effects`、`micro-interactions`、`component-motion`

### 3.3 `styles.json` — 风格卡（24 张 / 10 组）

沿用 `web-promote-image-styles` 的卡片形态，把灵感站的「感觉」转成模型可直接使用的设计规格。字段：`id`、`group`、`name`、`nameEn`、`anatomy{layout,type,surface,motion,palette}`、`suitableFor`、`avoid`、`promptFragment`、`refs[]`。

- 10 个分组：`editorial`、`saas-clean`、`dark-aurora`、`bento`、`brutalist`、`playful`、`minimal-mono`、`glass`、`retro-terminal`、`organic-soft`。
- 24 个风格 id：`swiss-editorial`、`magazine-mono`、`gallery-whitespace`、`saas-linear-clean`、`enterprise-trust`、`product-led-light`、`dark-aurora`、`deep-space-glow`、`midnight-gradient`、`bento-modern`、`bento-dashboard`、`feature-mosaic`、`neo-brutalist`、`raw-grid-bold`、`playful-candy`、`illustrated-soft`、`minimal-mono`、`quiet-luxury`、`frosted-glass`、`translucent-depth`、`retro-terminal`、`y2k-chrome`、`organic-soft`、`clay-soft`。
- 每个风格卡的 `refs` 必须指向 `inspiration-sources.json` 中已存在的灵感站 id（例如 `sitesee`）。
- 风格卡描述可执行的设计约束，不是作品选择、授权或实测记录。复刻的规格来自所选作品的证据，创新用风格卡表达跨领域重组后的方向。

### 3.4 `recipes/*.json` — 复用配方（10 份）

把能力卡落到可执行步骤，每步声明来源与授权闸门。实际字段：`version`、`id`、`title`、`capability`、`systemPolicy`、`primarySource`、`compatibleSources`、`systemRule`、`styles`、`requires{stack,registries}`、`steps[]`、`acceptance[]`，可选 `notes[]`。

```json
{
  "version": 1,
  "id": "landing-ai-saas",
  "title": "AI SaaS 落地页首屏与 Bento 特性区",
  "capability": "landing-hero-bento",
  "systemPolicy": "strict",
  "primarySource": "shadcn-ui",
  "compatibleSources": ["shadcn-ui", "magic-ui", "aceternity", "libraries-dev"],
  "systemRule": "以 shadcn/ui 为主套件；magic-ui / aceternity 属 shadcn registry 兼容扩展，libraries-dev 只作背景/动效层；不混用 HeroUI、BoardUI 等其他成套设计系统。",
  "styles": ["swiss-editorial", "bento-modern", "dark-aurora", "saas-linear-clean"],
  "requires": {
    "stack": ["react", "tailwind", "shadcn"],
    "registries": ["shadcn-ui", "magic-ui", "aceternity"]
  },
  "steps": [
    { "action": "use-official-skill", "source": "shadcn-ui", "ref": "shadcn", "gate": "free", "note": "先安装官方 skill：npx skills add shadcn/ui；组件用 npx shadcn@latest add <item>；需要 MCP 时运行 npx shadcn@latest mcp init --client claude" },
    { "action": "install-registry", "source": "shadcn-ui", "ref": "button, card, badge", "gate": "free", "note": "官方命令 npx shadcn@latest add button card badge" },
    { "action": "install-registry", "source": "magic-ui", "ref": "hero, marquee", "gate": "free", "note": "官方命令 npx shadcn@latest add @magicui/<name>" },
    { "action": "install-registry", "source": "aceternity", "ref": "background-beams（仅免费组件）", "gate": "free", "note": "官方命令 npx shadcn@latest add @aceternity/<name>（仅免费组件；付费项需单独确认）" },
    { "action": "install-npm", "source": "libraries-dev", "ref": "border-beam", "gate": "free", "note": "免费 npm 库；官方 skill 用 npx skills add Jakubantalik/Libraries.dev，Pro skill/tune 需先确认付费" },
    { "action": "scaffold", "ref": "app/(marketing)/page.tsx", "gate": "free" },
    { "action": "map-tokens", "source": "shadcn-ui", "gate": "free", "note": "外部色板映射到项目 CSS 变量，不硬编码第三方色值" },
    { "action": "verify", "gate": "free", "checks": ["contrast", "reduced-motion", "responsive-375", "screenshot"] }
  ],
  "acceptance": ["只使用项目 token", "正文对比度 AA", "375px 移动端不溢出", "prefers-reduced-motion 下无持续动效", "全部基础控件来自同一主套件"]
}
```

已实现 10 份配方：

| 配方 id | 能力 | systemPolicy | 主套件 | 兼容扩展 |
|---------|------|--------------|--------|----------|
| `landing-ai-saas` | `landing-hero-bento` | `strict` | `shadcn-ui` | `shadcn-ui, magic-ui, aceternity, libraries-dev` |
| `pricing-page` | `pricing-table` | `strict` | `shadcn-ui` | `shadcn-ui, watermelon-ui, tailark` |
| `marketing-sections` | `marketing-sections`（共享给 `testimonial-wall` / `faq-footer`） | `strict` | `shadcn-ui` | `shadcn-ui, magic-ui, react-bits, tailark` |
| `dashboard-analytics` | `saas-dashboard-shell` | `strict` | `boardui` | `boardui` |
| `admin-data-table` | `data-table-filters` | `strict` | `shadcn-ui` | `shadcn-ui, watermelon-ui` |
| `settings-account` | `settings-form` | `strict` | `heroui` | `heroui` |
| `auth-onboarding` | `auth-onboarding` | `strict` | `shadcn-ui` | `shadcn-ui, magic-ui` |
| `ai-chat-workbench` | `ai-chat-workbench`（共享给 `ai-prompt-composer` / `ai-empty-loading-states` / `tool-call-timeline`） | `strict` | `shadcn-ui` | `shadcn-ui, kokonut-ui, libraries-dev` |
| `background-effects` | `background-effects` | `extendable` | `react-bits` | `react-bits, libraries-dev, magic-ui, aceternity` |
| `component-motion` | `component-motion`（共享给 `micro-interactions`） | `extendable` | `animate-ui` | `animate-ui, react-bits, magic-ui` |

### 3.5 运行时产物：项目级 `DESIGN.md`

不属于静态资料库，由 `ui-catalog.mjs compose <capability> --style <style> [--project project.json] --out DESIGN.md` 生成：

- 选型（能力/风格/配方/主套件/兼容扩展/成套策略）；
- 设计原则（成套优先、单点补充边界、token 映射、可访问性）；
- 风格解剖（layout/type/surface/motion/palette 与 promptFragment）；
- 执行步骤（每步来源、gate、checks、官方命令备注）；
- 来源授权清单；
- 官方 skill / MCP / CLI 接入（逐来源列出安装/初始化命令、文档链接、付费/登录要求）；
- 中性的灵感参考与来源说明；只有 `route` 的模式专属方案追加复刻证据规格或原创方向与契约；
- 待执行的验收项与方案预检提示/错误。

## 4. 设计原则与成套闸门（核心）

设计原则全文见 `skills/ui-design-principles/SKILL.md`；本模式的所有入口（MCP、CLI、`DESIGN.md`）都遵循同一规则。

### 4.1 两条硬规则

1. **成套场景（`systemPolicy: strict`）**：只要涉及字体与排版体系、多个展示数据的表格、表单/基础控件、仪表盘壳层、设置/登录/AI 工作台等成片页面，所有组件必须来自同一 `primarySource` 及其 `compatibleSources` 同生态扩展。禁止混用 shadcn / HeroUI / BoardUI / beUI 等两套及以上成套设计系统。
2. **单点补充场景（`systemPolicy: extendable`）**：当页面主体已有明确设计系统，仅缺一个组件或只新增一个独立展示/动效组件时，可从其他组件库选一件设计感强、高级、实用的组件补充，但必须满足：
   - 孤立单件，不取代字体排版、基础控件、表格或导航；
   - 步骤显式标记 `"supplement": true`；
   - 全配方最多 1 个外部补充组件（超过 1 个时改用完整成套方案）；
   - 颜色、圆角、描边、字重、间距、动效时长映射项目 token。

### 4.2 观察参考与安装组件是两件事

- 只在确认的复刻范围内，以取证支持的版式、网格、留白、字体层级、表面与动效为规格；把色板、字体、圆角、阴影与动效时长映射到项目 token，将 Logo、文案、图片与业务内容换为项目自有内容，并明确标出预期差异。
- 不兼容的组件作品只能作视觉参考，以本项目主套件重建；不得据此安装第二套基础控件。创新也用同一套 primitives 和 token 实现原创组件。
- 作品公开可见、来源已核实或用户选定作品，都不授予复制、安装或再分发的权利。只有在符合来源使用条件并取得所需许可时才采集或复用；不绕过登录、付费或访问限制。

### 4.3 预检错误码

`preflight.mjs` / `ui-catalog.mjs compose` / `xdesign_ui_design action=gate` 会拦截：

| 错误码 | 含义 |
|--------|------|
| `capability-missing` / `style-missing` / `recipe-missing` | 缺少选型 |
| `recipe-capability-mismatch` | 配方与所选能力不匹配 |
| `primary-source-missing` | 配方未声明主套件 |
| `source-unknown` | 引用了不存在的来源 |
| `source-unverified` | 来源未核实，不得进入安装计划 |
| `mixed-design-system` | strict 混入非兼容组件；extendable 未标 `supplement:true` 或外部补充超过 1 个 |
| `paid-source-unconfirmed` | 付费/需授权来源或官方付费渠道的 `gate` 不是 `confirm` |
| `hardcoded-colors` | 项目存在硬编码色值，需先映射 token |
| `acceptance-missing` | 配方缺少验收标准 |
| `system-policy-invalid` | `systemPolicy` 不是 `strict / extendable` |

提示（notes）包括：`freemium-scope`、`paid-confirm-required`、`official-channel-gate`、`single-component-supplement`、`style-unlisted`、`reduced-motion-missing`、`recipe-unlisted`、`project-tokens-empty`。

## 5. 插件集成方式

### 5.1 MCP 工具 `xdesign_ui_design`

工具在 `jobs.mjs` 的 `toolDefinitions` 注册，与视频 `adMode` 相互独立。路由只读取资料与宿主提交的结构化数据，不自动爬取、安装浏览器或依赖、登录、提交表单、付费、发布或改写目标项目。

| action | 作用 | 返回内容 |
|--------|------|----------|
| `route` | 根据需求推进复刻或创新，或按既有契约续作 | `confirm-mode` / `confirm-scope`，随后走第 6 节对应流程 |
| `sources` | 查询/筛选来源，或传 `id` 看明细 | 精简列表（可按 `kind`、`price`、`q` 过滤）或单条来源 + 关联 |
| `capabilities` | 列出能力目录，或传 `id` 看明细 | 紧凑列表，或能力卡 + 关联配方/风格/来源 |
| `search` | 按需求检索 | 匹配的能力卡/风格卡/来源/配方 |
| `brief` | 生成通用选型简报，不预设复刻 | 能力 + 风格 + 来源 + 设计系统约束 + preflight |
| `plan` | 生成通用选型方案 | brief + plan + preflight + `designMd` |
| `gate` | 运行 preflight | 传 `capability` 做选型预检；不传则校验整个资料库 |

> 视频 `adMode` 仍是 `commerce | fashion | replicate | show | promote`；UI Design 不新增视频枚举值，也不调用生图/生视频模型。

### 5.2 CLI

脚本位于 `xdesign/integrations/deepseek-harness/skills/ui-component-library/scripts/`。`route` 参数为升级目标接口；用 `--json` 读取阶段、key 和验收结果。下列为参数速查，方括号表示可选项：

```text
node ui-catalog.mjs route "<用户需求>" [--mode replicate|innovate] [--scope component|site|both]
  [--records records.json] [--work-id id[,id]] [--selection-key KEY] [--reference-key KEY]
  [--evidence evidence.json] [--implementation implementation.json]
  [--directions directions.json] [--selected-direction 0|1] [--recommendation "理由"]
  [--pages a,b] [--contract design-contract.json] [--bindings bindings.json]
  [--contract-out next-contract.json] [--out DESIGN.md]
  [--capability id] [--style id] [--recipe id] [--project project.json] [--json]
node ui-catalog.mjs list capabilities|styles|sources|recipes [--q 关键词] [--json]
node ui-catalog.mjs search <关键词> [--json]
node ui-catalog.mjs show <id> [--json]
node ui-catalog.mjs pick <capability> [--style id] [--recipe id] [--json]
node ui-catalog.mjs compose <capability> [--style id] [--recipe id] [--project project.json]
  [--tokens a,b] [--hardcoded-colors a,b] [--out DESIGN.md] [--json]
node ui-catalog.mjs check [--json]
node preflight.mjs --capability <id> [--style id] [--recipe id] [--project project.json] [--json]
```

`--records`、`--evidence`、`--implementation`、`--directions` 读取 JSON 数组文件；`--bindings`、`--contract` 读取 JSON 对象文件。`--pages` 是逗号分隔的页面名（如 `--pages '设置,调用日志'`）；需显式提供页面 ID 与能力时用 MCP 的对象数组。`--contract-out` 将返回的 `designContract` 写入显式 JSON 路径，`--out` 将方案的 `designMd` 写入显式路径；确认与取证阶段不会凭空生成交付物。`xdesign ui ...` 顶层子命令仍待接线。

### 5.3 面板

Phase 2 计划在 `client.js` 增加 `UI Design` 入口：只做需求输入、简报/计划展示、闸门结果与确认按钮；独立于视频任务状态机。

### 5.4 打包与文档

- `xdesign/integrations/deepseek-harness/package.json` 的 `files` 已包含 `"skills"`，三个新 skill 目录随包输出，无需额外白名单项。
- 设计/方案文档：`docs/ui-design-mode.md`（本文）、`README.md`、`docs/detail.zh.md`、`docs/detail.en.md` 已包含 UI Design / 官方渠道说明。

## 6. 模型工作流

### 6.1 先确认模式与范围，再检索作品

1. 先加载 `ui-design-principles`，再用原始需求 `request` 调用 `xdesign_ui_design action=route` 或 `ui-catalog.mjs route`。明确复刻走 `replicate`；明确原创、「参考但不要复刻」或未要求复刻走 `innovate`。两种肯定意图冲突时，`stage=confirm-mode`，展示选项并回传用户选的 `mode`，不要自行猜测。
2. 两个模式缺范围均返回 `stage=confirm-scope`，等待选定 `scope=component | site | both`；若需求已明确确认范围，直接传入。续作时可沿用适用的既有契约范围；范围变更时重新确认。
3. 作品索引 `skills/ui-component-library/references/works.json` 与 14 个组件来源、17 个灵感来源分开。举例：[shadcn/ui Data Table](https://ui.shadcn.com/docs/components/base/data-table)（`shadcn-data-table`，`component`，`shadcn-ui`）和 [GOV.UK Search](https://www.gov.uk/search/all)（`gov-uk-search`，`site`，`gov-uk`）是具体作品；组件库或灵感站目录不是作品。展示作品链接、来源、与任务相关的细节和匹配理由。无匹配时说明 `need-works`，可由宿主补充已归档 `records`，而不是自动爬取或把未收录 URL 当成已知作品。补充条目使用唯一小写连字符 `id`、`name`、具体公开 HTTPS `url`、`scope`（条目仅 `component` 或 `site`）、已知 `sourceId`、`industry` 及非空 `tasks`、`patterns` 数组。

### 6.2 复刻：确认作品、取证、实施后比对

| 阶段 | 宿主如何推进 |
| --- | --- |
| `confirm-work` | 把候选作品展示给用户；`both` 分别选定站级骨架与至少一个组件覆盖作品。**只有用户确认后**才回传 `workId` 或 `workIds` 和该次返回的 `selectionKey`；不将 key 本身当成授权。 |
| `reference-evidence` | 取得绑定所选作品的 `referenceKey` 和证据 schema、示例或取证指引。以同一 `request`、范围、候选上下文和作品 ID 提交 `evidence` 捕获数组，并同时带回 `selectionKey` 与 `referenceKey`。更换范围、候选快照或作品时重确认，不能沿用旧 key 或证据。 |
| `plan` | 参考证据完整且预检通过后才按证据生成复刻规格、验收矩阵与 `designMd`；列出品牌替换等预期差异。宿主另行实施，按原视口和状态采集实现证据。 |
| `verification` | 保留两把 key、作品 ID 和参考 `evidence`，追加同格式 `implementation` 数组。读取 `verification.status`：`pass` 为所提交的检查点在容差内，`fail` 为发现实测差异，`unverified` 为缺失或不可比。`preflight.ok` 和参考证据结构通过均不等于实现验收。 |

**取证边界。** 仅在授权页面或可信本地预览取证。已有 OpenMotion 环境可复用 `web-clone` 的 `recon-site.mjs` / `visual-diff.mjs` 做截图、测量和辅助比对；动效时序仍需 CSS/Web Animations 实测或逐帧采样，不用截图或视觉差异分数代替。没有 OpenMotion 也可提交宿主采集的数组；独立 `ui-replica-evidence.mjs capture --authorized-local-preview --manifest <manifest.json> --out <new-directory>` 仅面向可信、非敏感的回环预览，使用已安装的 Playwright/Chromium，不自动安装。预览不可访问、浏览器不可用或只有静态截图时，明确标为未验证，不伪造观测，不用 `noInteraction` 掩盖缺测。

**捕获格式。** 一件作品在 1440 与 375 CSS px 各一条；实现应匹配参考的高度、主题、缩放和状态。两边的 `url` 都写所确认的作品 URL，不写实现站地址。`screenshot` 为非内联产物引用；`measurements` 按逻辑目标命名，至少一个有效 `x/y/width/height` 框。按范围记录布局、文字层级、描边/阴影、间距和折叠换行，数值字段仅提交 schema 支持的指标，其余用截图和人工备注。逐条记录已声明的安全交互：`name`、`trigger:{type,target}`（`scroll` 加 `deltaY`，`key` 加 `key`）、`durationMs`、带符号的 `delayMs`、CSS `easing`、`reducedMotion`（`reduced` / `unchanged`；无时序时可 `not-applicable`）和 `samples:{start,intermediate,end}`。三帧都含 `atMs`、同名目标与指标的 `measurements`；从 0 开始，在活动区间内取中间样本，结束样本在动作完成后，并至少观测到一个值变化。明确观察了范围内没有相关交互时，才用 `noInteraction:{observed:true,note:"…"}` 替代 `interactions`。

可选 `appearance` 记录相同逻辑目标的计算样式（如 `fontWeight`、`borderRadius`、`boxShadow`、`gridTemplateColumns`），仅提交需对齐的属性；品牌替换单列，不为实现侧伪造匹配样式。缺少参考中已记录的对应实现属性会标为未验证。

下例是假数据，只演示 `evidence.json` 的数组形状；不是对该网页的实测，也不代表其移动版没有交互。`implementation.json` 使用同形状、同作品身份与视口，替换为独立取得的实现截图及数值：

```json
[
  {
    "workId": "shadcn-accordion",
    "url": "https://ui.shadcn.com/docs/components/base/accordion",
    "viewport": {"width": 1440, "height": 900},
    "screenshot": "captures/ref-desktop.png",
    "measurements": {"accordion": {"x": 440, "y": 160, "width": 560, "height": 180}},
    "interactions": [{
      "name": "expand-details",
      "trigger": {"type": "key", "target": "details-trigger", "key": "Enter"},
      "durationMs": 200, "delayMs": 0, "easing": "ease-out", "reducedMotion": "reduced",
      "samples": {
        "start": {"atMs": 0, "measurements": {"details": {"height": 0}}},
        "intermediate": {"atMs": 100, "measurements": {"details": {"height": 48}}},
        "end": {"atMs": 240, "measurements": {"details": {"height": 64}}}
      }
    }]
  },
  {
    "workId": "shadcn-accordion",
    "url": "https://ui.shadcn.com/docs/components/base/accordion",
    "viewport": {"width": 375, "height": 812},
    "screenshot": "captures/ref-mobile.png",
    "measurements": {"accordion": {"x": 16, "y": 144, "width": 343, "height": 180}},
    "noInteraction": {"observed": true, "note": "示例：该视口已观察的范围仅包括静态标题与分隔线。"}
  }
]
```

离线比对只看提交的检查点，例如布局 ±4px、字体大小与行高 ±1px、时长 ±40ms、延迟 ±30ms；报告列出实际值、预期值与偏差。它不会打开截图、检验像素一致性、核实未观测状态或代替无障碍检查。布局验收也应人工核对品牌差异，不要求整页像素相同。

### 6.3 创新：由宿主提出两条跨领域方向

`stage=design-directions` 返回 `research.references`，是按发现、对比、筛选、排错、阅读等用户任务匹配的具体作品，而非待照搬的模板。宿主在允许的范围内观察作品，提交恰好两项 `directions`；每项含 `name`、`structure`（信息架构与导航）、`signature`（解决实际任务的创意组件）、`tradeoff`（收益与成本）以及 `transfers`。每条迁移的 `workId` 必须在候选中，写清 `observation` → `task` → `adaptation` → `check`。每个方向都引用至少两个行业；`scope=both` 时，每个方向都覆盖组件及站点。两条方向须在架构和创意组件上有实质差异，不是换套配色。提交 `selectedDirection: 0 | 1` 和非空的推荐理由 `recommendation`；只有确需用户决定取舍时才请其选方向。

例如，为调用日志做「筛选近期错误」，若候选包含 `shadcn-data-table` 和 `gov-uk-search`，可从表格的筛选、排序和列可见性，以及公共服务检索的日期/主题维度提取模式。方向一是「日志列表优先」，用可清除的筛选条快速缩小结果（验收：改时间范围后，错误类别保持选中）；方向二是「按排错问题导航」，先选错误类型再用仅显示受影响字段的对照抽屉（验收：关闭抽屉后恢复原行焦点）。两条均需写出两份对应的迁移记录；前者有利于熟练用户扫表，后者减少新用户的选项负担，但会增加一步导航。原创组件用同一套基础控件与 token 实现。

### 6.4 保存并沿用 v2 设计契约

创新 `stage=plan` 返回 `designContract`（`schemaVersion: 2`）和页面蓝图；契约记录主套件及兼容来源、组件 ID、实际绑定及变体、token 名称、布局与导航、动效和状态、稳定页面 ID、验收和续作约束。续作将返回对象作为 `contract` 回传，配 `pages`（页面名称字符串或 `{id,name,capability}`）；组件范围不能追加页面。只规划新增页面并复用现有实现，不重复安装，不用新页面的默认配方重选主套件；冲突明报，不能静默替换主套件、token 或已有绑定。

可选 `bindings` 是角色名到项目实际组件的映射。例如主套件为 `shadcn-ui` 时：

```json
{
  "buttons": {
    "id": "Button",
    "path": "src/ui/button.tsx",
    "variants": ["primary", "secondary"],
    "source": "shadcn-ui"
  }
}
```

`planned` 只表示计划，不能声称组件已存在；宿主核对真实路径和变体后才登记为 `bound`。只有工程中确有这些绑定时才提交此类记录。

```bash
node ui-catalog.mjs route '新增调用日志与设置页' --mode innovate --scope both \
  --contract design-contract.json --pages '调用日志,设置' --bindings bindings.json \
  --contract-out next-contract.json --out DESIGN.md --json
```

实施由宿主执行。按 `officialChannels` / `DESIGN.md` 核对接入方式，付费、登录或改写客户端配置先确认；实际浏览器验收单独检查 375px、键盘与焦点、对比度、空/加载/错误态及 `prefers-reduced-motion`。未执行的检查标为未验证。

## 7. 组件安装闸门与项目约束

| 场景 | 闸门策略 |
|------|----------|
| 付费/订阅组件（beUI Pro、Aceternity 付费项、BoardUI Pro、21st 付费项等） | `price=paid` 或 `access.auth=true` 时禁止自动安装，步骤 `gate` 必须为 `confirm`，展示价格/授权说明并等待用户确认 |
| 官方渠道付费/登录项 | Bencho Pro MCP/skill（€79/年 或 €99 买断）、Libraries Pro skill/tune 与端侧模型商用、beUI Pro、BoardUI Pro 登录 `npx boardui@latest login <key>`、Kokonut Pro MCP、Tailark `@tailark` API key、21st.dev OAuth/CLI setup 均需先确认；`official-channel-gate` 提示不得被忽略 |
| Libraries.dev 端侧模型 | npm 库与免费 skill 是 MIT；3 个端侧模型（Magnetic UI、Voice position、Mood recognition）仅个人/非商用免费，商用需 Pro（≤10k MAU）或 Business（≤50k MAU） |
| Libraries.dev Pro | 截至 2026-12-29 官网信息：Pro $9/月、$90/年、Lifetime $149；Business $29/月、$290/年；以官网为准 |
| 灵感站素材 | 公开链接只作参考，不授予复用或分发权；仅对已获准范围取证，使用自有或有许可的项目内容 |
| 未验证来源 | `verified=false` 的来源不得出现在安装计划中；不要把未核实的链接、命令或浏览行为当作已验证结果 |
| 项目一致性 | 外部组件色板/字体必须映射到项目 token；禁止调色式硬编码；保留 `prefers-reduced-motion` 降级 |

## 8. 进度与后续

- **目录与选型基线**：三个 skill、31 个来源（14 组件 + 17 灵感）、16 张能力卡、24 张风格卡（10 组）、10 份配方、官方渠道与设计系统预检。灵感站中仅 Mobbin 有已核实的官方 MCP。
- **本次升级**：具体作品检索、复刻证据与比对、跨领域原创方向、v2 设计契约与续作、MCP/CLI 参数一致性。第 5–6 节描述目标契约，不是对已发布版本的可用性承诺。
- **尚待接线**：面板、`xdesign ui` 顶层命令、目标项目自动扫描，以及按需灵感站适配器。后续根据真实项目结果扩充作品和配方；不把自动爬站或浏览器安装当作默认流程。

## 9. 待验证的验收项

以下是升级验证计划，不是测试通过记录：

- 通过 `test/ui-design.test.mjs`、`test/plugin.test.mjs` 和 `test/ui-replica-evidence.test.mjs` 检查模式与范围、双范围选定、目录不冒充作品、候选或作品变化重确认、缺证据不通过，及 MCP/CLI 读写一致性；确认视频枚举不变。
- 检查创新的跨行业作品引用和两条方向约束、无默认复刻话术；检查 v2 续作不换系统、不覆盖绑定、不复跑安装步骤。保留目录 schema、成套、付费、token 和打包检查。
- 在可信本地预览实测 1440px 与 375px 的布局、状态和正常/减少动态效果；故意改错布局参数及动效时序，检查报告能定位偏差。没有可用浏览器则标为未验收，不能用结构校验、样例或方案 `PASS` 充数。

## 10. 交付边界

工具返回计划、`DESIGN.md`、适用的设计契约、预检和提交证据的比对结果；仅 CLI 显式指定产物输出路径时写入这些文件。实现、实际浏览器验收与授权后的外部操作由宿主另行进行，不直接修改目标项目。
