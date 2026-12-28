# Xdesign MCP Server

让 **Claude Desktop / Claude Code / Cursor** 等任意 MCP 客户端直接调用 Xdesign 的「一句话成片」能力——一句主题，自动出片。

Drive Xdesign's text-to-video pipeline from any MCP client (Claude Desktop / Claude Code / Cursor). One sentence in, a finished vertical video out.

> 本服务是 Xdesign HTTP API 的薄封装：复用其全部编排（脚本引擎 / 免费素材 / 免费 Edge TTS / FFmpeg 合成）。运行前需先启动一个 Xdesign 实例（`pnpm dev` 或 `pnpm start`）。
> This server is a thin wrapper over Xdesign's HTTP API — start a Xdesign instance first (`pnpm dev` / `pnpm start`).

## 工具 / Tools

| Tool | 说明 | 需要 LLM Key |
|------|------|:---:|
| `xdesign_create_video` | 一句话 → 脚本 → 免费配画面 → 免费配音+字幕 → 合成竖屏成片，返回可下载 mp4 地址 | ✅ |
| `xdesign_ingest_product` | 贴商品链接 → 抓标题/价/图（JSON-LD>OG>Twitter>标题）→ 一键建带货项目下图，带货「链接优先」入口 | — |
| `xdesign_generate_script` | 只生成去商品化旁白分镜脚本（含英文素材检索词） | ✅ |
| `xdesign_search_stock` | 从免费可商用素材库检索画面（keyless Openverse 图片优先） | — |
| `xdesign_list_projects` | 列出 Xdesign 里的项目 | — |
| `xdesign_compose` | 为已有脚本+素材的项目合成出片（免费 Edge TTS）；可开 卡拉OK字幕 / 商品卡 / AI合规标识 / 购买CTA / BGM情绪 / 旁白闪避 等带货增强 | — |
| `xdesign_list_voices` | 列出可用的免费 Edge TTS 多语言音色（中/英/日/韩/西，供 voice 参数选用） | — |
| `xdesign_get_video` | 查询某项目最新合成结果（状态/可下载地址），不重合成；用于轮询异步产物或取回旧视频 | — |
| `xdesign_master` | 默认只读分析真实切点连续性与 EBU R128 响度；显式 apply 后另存两遍响度或去闪烁母版，不覆盖原片 | — |
| `xdesign_transcript_inspect` | 分页读取导入原片的逐词稿、稳定词 ID、当前版本和渲染状态 | — |
| `xdesign_find_clips` | 按原话与目标时长查找片段，返回可试听时间范围和可预演计划；纯本地只读 | — |
| `xdesign_transcript_edit` | 预演或应用文字剪辑计划；默认只返回 diff，确认后才渲染新版本 | — |
| `xdesign_timeline_export` | 把文字剪辑计划导出为 OTIO / EDL / CSV；不写库、不含本机绝对路径 | — |

> 素材（Openverse）与配音（微软 Edge TTS）全程 **免 Key**；只有「生成脚本」需要一个 OpenAI 兼容的 LLM Key。
> Stock footage (Openverse) and voiceover (Edge TTS) are **key-less**; only script generation needs an OpenAI-compatible LLM key.

> **原片剪辑安全流程**：先用 `xdesign_transcript_inspect` 读取 `latestRevision` 与稳定词 ID，再调用 `xdesign_transcript_edit` 预演（`apply:false`）并向用户展示 diff；只有明确确认后才复用同一 `operationId` 以 `apply:true` 执行。重试幂等，版本过期会被拒绝。
> **Safe footage-edit flow**: inspect for `latestRevision` and stable word IDs, dry-run with `apply:false`, show the diff, then reuse the same `operationId` with `apply:true` only after explicit confirmation. Retries are idempotent and stale revisions are rejected.

> **专业交付 / NLE handoff**：把同一完整 plan 传给 `xdesign_timeline_export`；OTIO 保留可编辑 A/V 切片，EDL 用于传统剪辑软件，CSV 用于人工审阅。返回内容只按原文件名重链，不暴露本机绝对路径，也不会触发渲染。

> **长素材出短片 / Short clips**：`xdesign_find_clips` 返回实际原话、`sourceRange`、`plan` 与 `latestRevision`；采用后仍走同一预演与版本流程。详见[片段工作台](../docs/transcript-clips.md)。

> **出片后工具**（同为 MCP 工具，交付前把关/变现增强）：连续性与母版 `xdesign_master`（默认只读分析）、发布门禁 `xdesign_gate`（脚本就绪+质检+授权一键体检，`fail` 别交付）、成片质检 `xdesign_qc`、成片速览 `xdesign_contact_sheet`（agent 看图自检）、素材授权 `xdesign_credits`、平台导出 `xdesign_export_platform`、原生感 `xdesign_native_feel`、封面/图文卡/二维码/片尾扫码/译制等——完整清单与交付检查单见 [`skills/xdesign-video/SKILL.md`](../skills/xdesign-video/SKILL.md)。
> **Post-compose tools** (also MCP tools): read-only-first continuity/mastering via `xdesign_master`, release gate `xdesign_gate` (readiness + QC + licensing in one verdict — don't deliver on `fail`), `xdesign_qc`, `xdesign_contact_sheet` (visual self-check), `xdesign_credits`, `xdesign_export_platform`, `xdesign_native_feel`, plus cover/carousel/QR/end-card/dub — full list and the delivery checklist live in [`skills/xdesign-video/SKILL.md`](../skills/xdesign-video/SKILL.md).

平台导出支持固定版本、三种构图、裁切位置与原生图片预览：见[构图与导出说明](../docs/platform-framing.md)。Use `framing`, `preview` and `previewTime` with `xdesign_export_platform`; pin `compositionId` across preview and final exports.


> **成片选项**：`create_video` / `compose` 支持 `voice`（多语言音色，见 `xdesign_list_voices`；`create_video` 不指定则按主题语言自动挑，英文主题→英文音色）、`aspectRatio`（`9:16` 竖屏默认 / `16:9` / `1:1`）、`quality`（`fast` / `standard` / `hd`）、`bgm`（`true` 自动加一段免费 CC 背景音乐，混在旁白下方自动压低；来源 Wikimedia Commons，CC 多需署名）。一个画面都没配到时 `create_video` 会直接返回可操作的提示而非空白片。
> **Output options**: `create_video` / `compose` accept `voice` (multilingual — zh/en/ja/ko/es; `create_video` auto-picks one matching the topic's language when unset, e.g. an English topic gets an English voice), `aspectRatio` (`9:16` default / `16:9` / `1:1`), `quality` (`fast`/`standard`/`hd`) and `bgm` (`true` = add free CC background music, ducked under the voiceover).

> **视频 B-roll**：默认 `footage:"auto"` 现在**逐镜视频优先、配不到再退图片**——**全程免 Key** 就能拿到实拍动态 B-roll（Wikimedia Commons 提供 CC/公共领域视频，取 ≤720p webm 转码）。想更快可传 `footage:"image"`（只图片）；`footage:"video"` 只视频。配了 `XDESIGN_PEXELS_KEY` / `XDESIGN_PIXABAY_KEY` 则再补充 Pexels/Pixabay 高质量视频。
> **Video B-roll**: `footage:"auto"` (default) now picks **video first, falling back to image per shot** — real motion B-roll with **no key at all** (Wikimedia Commons). Pass `footage:"image"` for the fastest path; add `XDESIGN_PEXELS_KEY` / `XDESIGN_PIXABAY_KEY` for extra Pexels/Pixabay footage.

## 环境变量 / Environment

| 变量 | 必需 | 说明 |
|------|:---:|------|
| `XDESIGN_BASE_URL` | — | Xdesign 实例地址，默认 `http://localhost:3000` |
| `XDESIGN_LLM_BASE_URL` | 写脚本时 | OpenAI 兼容接口，如 `https://api.atlascloud.ai/v1` |
| `XDESIGN_LLM_API_KEY` | 写脚本时 | LLM Key |
| `XDESIGN_LLM_MODEL` | 写脚本时 | 模型名，如 `deepseek-ai/deepseek-v4-pro` |
| `XDESIGN_PEXELS_KEY` | — | 配了才用 Pexels 实拍**视频** B-roll（免费申请） |
| `XDESIGN_PIXABAY_KEY` | — | 配了才用 Pixabay 实拍**视频** B-roll（免费申请） |

## 接入 Claude Desktop / Cursor

在 MCP 配置（Claude Desktop: `claude_desktop_config.json`；Cursor: `~/.cursor/mcp.json`）中加入：

```json
{
  "mcpServers": {
    "xdesign": {
      "command": "node",
      "args": ["/绝对路径/xdesign/mcp/xdesign-mcp.mjs"],
      "env": {
        "XDESIGN_BASE_URL": "http://localhost:3000",
        "XDESIGN_LLM_BASE_URL": "https://api.atlascloud.ai/v1",
        "XDESIGN_LLM_API_KEY": "sk-...",
        "XDESIGN_LLM_MODEL": "deepseek-ai/deepseek-v4-pro"
      }
    }
  }
}
```

## 接入 Claude Code

```bash
claude mcp add xdesign -- node /绝对路径/xdesign/mcp/xdesign-mcp.mjs
# 然后在该 MCP 的 env 里补上 XDESIGN_LLM_* （或先 export 再启动）
```

## 无需克隆仓库接入 / Connect without cloning

通过 GitHub Release 中的版本化 MCP 安装包，客户端无需克隆仓库、直接用 `npx` 接入。需要 Node.js 18 或以上；首次运行会下载安装包及依赖，仍需启动一个 Xdesign 实例。

Use the versioned MCP package attached to the GitHub Release with Node.js 18 or later. The first launch downloads the package and its dependencies. A running Xdesign instance is still required.

```json
{
  "mcpServers": {
    "xdesign": {
      "command": "npx",
      "args": ["-y", "--package", "https://github.com/xixihhhh/xdesign/releases/download/v0.9.7/xdesign-mcp-0.1.6.tgz", "xdesign-mcp"],
      "env": {
        "XDESIGN_BASE_URL": "http://localhost:3000",
        "XDESIGN_LLM_BASE_URL": "https://api.atlascloud.ai/v1",
        "XDESIGN_LLM_API_KEY": "sk-...",
        "XDESIGN_LLM_MODEL": "deepseek-ai/deepseek-v4-pro"
      }
    }
  }
}
```

> `XDESIGN_BASE_URL` 指向一个运行中的 Xdesign 实例——最省事是 Docker：
> `docker run -d -p 3000:3000 -v xdesign-data:/data ghcr.io/xixihhhh/xdesign`

## 发布到 npm 与官方 MCP Registry

以下为维护者可选发布流程，需要有效的 npm 发布权限与 MCP Registry 授权。当前可直接使用上面的 GitHub Release 安装包；这些配置文件不代表已在 npm 或 MCP Registry 上架。

`mcp/package.json` 已带归属验证字段 `mcpName: io.github.xixihhhh/xdesign`，`mcp/server.json` 是注册表发布配置模板。先确认 npm 发布成功，再继续注册表发布：

```bash
# 1) 发布 npm 包（在 mcp/ 目录，用你的 npm 账号；registry 校验 npm 包里必须含 mcpName，已就位）
cd mcp && npm publish --access public
#   若 xdesign-mcp 名被占用，把 package.json 的 name 改成 @xixihhhh/xdesign-mcp，并同步 server.json 的 packages[].identifier

# 2) 发布到官方 MCP Registry（registry.modelcontextprotocol.io；brew install mcp-publisher）
cd mcp && mcp-publisher login github && mcp-publisher publish
```

## 试一试 / Try it

启动 Xdesign（`pnpm dev`）后，在客户端里直接说：

> 用 xdesign 做一条关于「在家如何泡手冲咖啡」的竖屏短视频

Agent 会调用 `xdesign_create_video`，几十秒后返回可下载的 mp4 地址。

## 本地直接跑 / Run directly

```bash
pnpm mcp            # = node mcp/xdesign-mcp.mjs（stdio）
```
