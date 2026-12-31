---
name: ui-design-style-library
description: UI design 模式的风格库与灵感站资料库：24 张可执行风格卡（10 个分组，含版式、字体气质、表面、动效、配色与提示词片段）和 17 个灵感站（Mobbin、Nicelydone、ScreensDesign、Refero、Land-book、One Page Love、SaaSpo、Lapa Ninja、Landingfolio、Curated.design、SiteSee、Dribbble、Layers、Brutalist Websites、Collect UI、UI Design Daily、Design Spells）。用于选视觉风格、分析已确认作品或跨领域迁移设计模式，并与 ui-component-library 的成套组件方案组合时。
metadata:
  skill_version: 0.1.0
  owner: xdesign
  tags:
    - ui design
    - style library
    - inspiration
---

# UI Design Style Library：选风格、观察作品、迁移设计模式

风格库回答「页面应该长什么气质、版式与字体如何组织、参考去哪里看」；组件库回答「控件必须来自哪一套设计系统」。先遵守 `ui-design-principles`：风格不替代组件系统，完整页面、多表格与字体排版仍须成套。不要见到匹配的参考就直接抓取或照搬：复刻只针对用户确认且获准的作品范围，创新则按用户任务跨领域提取模式。

## 何时加载

- 需要为落地页、官网、定价页、营销区、仪表盘、AI 工作台或单个组件选视觉风格与气质时。
- 想知道某个风格适合/不适合什么产品、如何用英文提示词片段表达、该去哪些灵感站参考时。
- 组件方案已定，需要选 `style` 并生成 `DESIGN.md` / 设计简报时。

## 资料库结构

目录：`skills/ui-design-style-library/`

- `references/styles.json`：`version: 1`，`groups` 10 组、`styles` 24 张。
  - 分组：`editorial` 编辑与排版、`saas-clean` SaaS 清爽、`dark-aurora` 深色科技、`bento` Bento 模块化、`brutalist` 粗野主义、`playful` 活泼与插画、`minimal-mono` 极简单色、`glass` 玻璃拟态、`retro-terminal` 复古与数字、`organic-soft` 有机柔和。
  - 字段：`id`、`group`、`name`、`nameEn`、`anatomy{layout,type,surface,motion,palette}`、`suitableFor`、`avoid`、`promptFragment`、`refs[]`（必须指向灵感来源 id）。
  - 全部 24 个风格 id：`swiss-editorial`、`magazine-mono`、`gallery-whitespace`、`saas-linear-clean`、`enterprise-trust`、`product-led-light`、`dark-aurora`、`deep-space-glow`、`midnight-gradient`、`bento-modern`、`bento-dashboard`、`feature-mosaic`、`neo-brutalist`、`raw-grid-bold`、`playful-candy`、`illustrated-soft`、`minimal-mono`、`quiet-luxury`、`frosted-glass`、`translucent-depth`、`retro-terminal`、`y2k-chrome`、`organic-soft`、`clay-soft`。
- `references/inspiration-sources.json`：`version: 1`，17 个灵感来源。字段：`id`、`name`、`url`、`kind`（`inspiration`）、`price`、`license`、`access`、`summary`、`strengths`、`caveats`、`verified`、`verifiedAt`。保存来源链接、参考说明与已核实渠道。`refs` 引用的是来源，不是可供选定的作品 ID；具体组件和站点作品走 `ui-component-library` 的 `works.json` 或宿主补充的归档记录。

### 灵感站（17）

| id | 名称 | 网址 | 说明 |
| --- | --- | --- | --- |
| `mobbin` | Mobbin | https://mobbin.com | App/Web 流程参考，已核实官方 MCP `https://mobbin.com/mcp`；需账号，非复用许可 |
| `nicelydone` | Nicelydone | https://nicelydone.club | 产品官网与界面灵感 |
| `screensdesign` | ScreensDesign | https://screensdesign.com | 移动端与 Web 界面范式 |
| `refero` | Refero | https://refero.design | 真实交互模式与流程 |
| `land-book` | Land-book | https://land-book.com | 落地页与官网排版 |
| `one-page-love` | One Page Love | https://onepagelove.com | 单页与落地页参考 |
| `saaspo` | SaaSpo | https://saaspo.com | SaaS 官网参考 |
| `lapa-ninja` | Lapa Ninja | https://www.lapa.ninja | 落地页设计参考 |
| `landingfolio` | Landingfolio | https://www.landingfolio.com | 落地页与区块参考 |
| `curated-design` | Curated.design | https://www.curated.design | 精选网页设计参考 |
| `sitesee` | SiteSee | https://sitesee.co | 网站视觉与排版参考 |
| `dribbble` | Dribbble | https://dribbble.com | 界面与视觉灵感 |
| `layers` | Layers | https://layers.to | 产品与视觉设计作品 |
| `brutalist-websites` | Brutalist Websites | https://brutalistwebsites.com | 粗野主义网页参考 |
| `collect-ui` | Collect UI | https://collectui.com | 按组件/场景分类的 UI 灵感 |
| `ui-design-daily` | UI Design Daily | https://www.uidesigndaily.com | 每日 UI 组件练习 |
| `design-spells` | Design Spells | https://www.designspells.com | 细腻的交互与视觉细节 |

## 工作流

0. **先路由模式**：`ui-catalog.mjs route "<用户需求>"` / `xdesign_ui_design action=route`。按 `ui-component-library` 的升级契约处理意图冲突（`confirm-mode`）与两种模式的缺失范围（`confirm-scope`，适用时复用已有契约范围）。
1. **选风格**：
   - 用户点名：`show <style-id>`。
   - 未点名：`list styles --group <group>` 或 `--q <关键词>` 看候选，按产品类型、`suitableFor`、`avoid` 选择；AI 生成类页面优先看 `dark-aurora` / `minimal-mono` / `bento-dashboard` 等，企业/表格类优先 `enterprise-trust` / `saas-linear-clean`。
2. **读风格解剖**：`anatomy` 的 layout/type/surface/motion/palette 描述版式节奏、字体层级、表面与动效；可把 `promptFragment` 写入简报，避开 `avoid` 场景。风格卡不是动效实测，也不是作品候选。
3. **按模式使用参考**：
   - **复刻**：`confirm-work` 之后只观察用户确认且有权查看的具体页面或 demo，再在 `reference-evidence` 记录 1440px / 375px 的同状态截图、测量与交互时序。只给截图不能验证动效；替换品牌内容、映射项目 token，并把预期差异单列。
   - **创新**：从 `design-directions` 返回的具体参考中按发现、阅读、对比、筛选或排错任务提取观察。写两条信息架构和创意组件明显不同的方向，每条引用至少两个行业；`both` 时每条都覆盖组件和站点。以「观察 → 任务 → 重组 → 可操作验收」编写 `transfers`，不照搬站级骨架；选定方向随 v2 `designContract` 延续。
   - **接入边界**：`show <style-id>` 的 `refs` 只给来源名称和 URL。仅 Mobbin 核实到官方 MCP（`https://mobbin.com/mcp`，需账号与确认）；其余 16 个来源为人工参考入口，不编造接入命令。公开链接和账号访问均不授予代码或素材复用权；不自动爬站、安装浏览器或付费。官方组件渠道统一见 `ui-component-library`。
4. **与组件库组合**：
   ```bash
   node <组件库>/scripts/ui-catalog.mjs compose <capability-id> --style <style-id> --out DESIGN.md
   ```
   生成的 brief/plan/DESIGN.md 会同时包含风格解剖、成套组件来源、步骤与验收；之后按 `ui-design-principles` 实施并验收。

## CLI 速查

```bash
# 风格与灵感均通过组件库目录 CLI 访问（同一份资料库，避免两套索引）
node <skills>/ui-component-library/scripts/ui-catalog.mjs list styles [--group editorial] [--q 关键词] [--json]
node <skills>/ui-component-library/scripts/ui-catalog.mjs show swiss-editorial --json
node <skills>/ui-component-library/scripts/ui-catalog.mjs list sources --kind inspiration --json
node <skills>/ui-component-library/scripts/ui-catalog.mjs show mobbin --json
node <skills>/ui-component-library/scripts/ui-catalog.mjs check
```

MCP 工具 `xdesign_ui_design` 的 `search` / `sources`（`kind=inspiration`）/ `capabilities` 同样可检索风格与灵感站。

## 维护规则

- 新增风格卡：唯一小写连字符 `id`、10 组之一、完整 `anatomy` 五字段、`suitableFor/avoid/promptFragment/refs`，`refs` 必须引用存在的灵感来源。
- 新增灵感站：写入 `inspiration-sources.json`，给出 https 官网、`kind: "inspiration"`、价格与来源信息、`verified` 与 `verifiedAt`；如存在反爬限制写入 `caveats`。只有核实到官方渠道时才写入 `access`/`official`，不要为灵感站编造 skill 或 MCP。
- 修改后运行 `ui-catalog.mjs check` 与 `test/ui-design.test.mjs`；检查引用完整性、分组使用与预检。
- 标清作品级观察、风格推断和实测证据，不把风格卡或来源首页当成作品。通用 brief、plan 和 `DESIGN.md` 保持模式中立；只有确认的复刻方案才写针对该作品的还原规格。
