<p align="center">
  <img src="docs/icon.png" width="76" alt="Commerce Ads plugin icon">
</p>

# Commerce Ads

English | [中文](README.md)

[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek-Harness%20plugin-4D6BFE?style=flat-square)](https://github.com/GZ-AI-Native-Dev/dsh-plugin)
[![Version](https://img.shields.io/badge/version-0.8.88-2EA44F?style=flat-square)](https://github.com/GZ-AI-Native-Dev/dsh-plugin/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)](LICENSE)
[![Platform](https://img.shields.io/badge/Windows%20%7C%20macOS%20%7C%20Linux-x64%20%2F%20arm64-555?style=flat-square)](#other)
[![Languages](https://img.shields.io/badge/languages-56-8957E5?style=flat-square)](#other)

**Inside DeepSeek Harness, turn a product link or a few product photos into a short sales video.** Four modes, 56 languages, 720P output. Every paid call is confirmed first, and the finished video plus its QC report are delivered right in the chat.

<p align="center"><img src="docs/banner-en.jpg" width="1000" alt="Commerce Ads: a DeepSeek Harness plugin that turns a product link into a sales video"></p>

<p align="center">
  <b><a href="#inside-harness">Interface</a></b> ·
  <b><a href="#showcase">Showcase</a></b> ·
  <b><a href="#install">Install</a></b> ·
  <b><a href="#four-modes">Four modes</a></b> ·
  <b><a href="#usage">Usage</a></b> ·
  <b><a href="#configuration">Configuration</a></b> ·
  <b><a href="#architecture">Architecture</a></b>
</p>

---

## Architecture

<p align="center"><a href="docs/architecture.png"><img src="docs/architecture.png" width="1080" alt="Commerce Ads plugin production architecture: four modes, nine-stage pipeline, project memory and hard gates"></a></p>

<p align="center"><sub>Click to enlarge · diagram labels are in Chinese · editable source: <code>docs/architecture.svg</code> (needs Ma Shan Zheng / LXGW WenKai installed)</sub></p>

- **Nine stages, one path.** Analyze → script → judge panel → keyframes → motion → voice → compose → QC → release gate. Every stage reruns alone, an interrupted run resumes from its checkpoint, and a paid cloud task is never submitted twice.
- **Project memory shared across stages.** Creative intent, the visual bible, the shot contract and person/product/scene anchors compile into every prompt; scripts, assets, tasks and renders form one version record.
- **Hard gates across the chain.** Pre-spend confirmation (model / purpose / cost) → prompt validation → QC → delivery in chat. Nothing runs unconfirmed, and a failure means rewriting the prompt, not skipping the gate.

## Inside Harness

<p align="center"><img src="docs/plugin-ui.png" width="1000" alt="Commerce Ads plugin UI: creation settings on the left, durations, recent jobs and render preset on the right"></p>

<p align="center"><sub>The interface is rendered from the plugin's own components; sample job data is for illustration only</sub></p>

Once installed, the plugin lives in Harness's own sidebar — no separate web app:

- **The 「电商广告」 panel on the left**: pick a mode, language, presenter gender, duration and captions.
- **The chat**: paste a product link, or upload product photos, a presenter reference and reference videos.
- **「制作进度」 on the right**: live task progress. Before any paid generation, the plugin lists the model, purpose and cost.

Finished videos, QC reports and download links are delivered in the conversation. Background music and captions are off by default.

## Showcase

> These are the same clips as the plugin page's own showcase. Click a cover to open the video.

### Talking head

A presenter holds the product and explains its selling points, with native lip sync. 15–30 s.

<table>
  <tr>
    <td align="center" width="33%"><a href="https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/blob/main/showcase/talking-espresso.mp4"><img src="docs/showcase/talking-espresso.jpg" width="220" alt="Espresso machine talking-head sample"></a><br><sub>Espresso machine · 30 s</sub></td>
    <td align="center" width="33%"><a href="https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/blob/main/showcase/talking-towel.mp4"><img src="docs/showcase/talking-towel.jpg" width="220" alt="No-rinse towel talking-head sample"></a><br><sub>No-rinse towel · 15 s · captions</sub></td>
    <td align="center" width="33%"><a href="https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/blob/main/showcase/talking-tote.mp4"><img src="docs/showcase/talking-tote.jpg" width="220" alt="Clear drink tote talking-head sample"></a><br><sub>Clear drink tote · 15 s · captions</sub></td>
  </tr>
</table>

### Remake

Retakes a reference video's scene, lighting and camera work with a new product and presenter.

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/showcase/lv-original.jpg" width="180" alt="Reference clip"></td>
    <td align="center" width="25%"><a href="https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/blob/main/showcase/lv-remake.mp4"><img src="docs/showcase/lv-remake.jpg" width="180" alt="Remade clip"></a><br><sub>Reference → remake</sub></td>
    <td align="center" width="25%"><img src="docs/showcase/fish-original.jpg" width="180" alt="Reference clip"></td>
    <td align="center" width="25%"><a href="https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/blob/main/showcase/fish-remake.mp4"><img src="docs/showcase/fish-remake.jpg" width="180" alt="Remade clip"></a><br><sub>Reference → remake</sub></td>
  </tr>
</table>

### Fashion

Street-style fashion framing and material close-ups, no narration. 6–30 s.

<table>
  <tr>
    <td align="center" width="50%"><a href="https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/blob/main/showcase/fashion-watch.mp4"><img src="docs/showcase/fashion-watch.jpg" width="220" alt="Rose-gold watch fashion sample"></a><br><sub>Rose-gold watch · 20 s · manor and car exterior</sub></td>
    <td align="center" width="50%"><a href="https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/blob/main/showcase/fashion-halter.mp4"><img src="docs/showcase/fashion-halter.jpg" width="220" alt="White halter dress fashion sample"></a><br><sub>White halter dress · street-fashion framing</sub></td>
  </tr>
</table>

### Transition show

Arranges 2–9 existing clips into one video with transitions or picture-in-picture, 2–10 s per clip. **No generation model is called** — only local arrangement and compositing.

## Install

### In Harness (recommended)

1. Open the **Plugins** page and click **Add plugin**.
2. Enter the install repository address `https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin` and confirm.
3. The 「电商广告」 entry appears in the sidebar. Open it, pick a mode and start.

FFmpeg and the image components ship inside the installed files — one set each for Windows x64, macOS Intel / Apple silicon, Linux x64 / arm64 — so nothing is downloaded on first use.

<details>
<summary><b>Install or update from the command line</b></summary>

Install the newest version from the plugin source by package name (`dsh-clipforge-commerce` is this package's technical identifier):

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/plugins/registry
```

Run the same command again to update. Do not re-add the same package address to update: some Harness versions report "cannot determine which package was installed"; uninstall and reinstall, or use the **Update** button at the bottom of the plugin page.

</details>

## Four modes

| Mode | What it makes | Length |
| --- | --- | --- |
| **Talking head** | A presenter holds the product and explains its selling points, with native lip sync | 15–30 s |
| **Fashion** | Street-style fashion framing and material close-ups, no narration | 6–30 s |
| **Remake** | Retakes a reference video's scene, lighting and camera work with a new product and presenter | 6–120 s |
| **Transition show** | Arranges 2–9 existing clips into one video with transitions; no generation model is called | 2–10 s per clip |

## Usage

1. In the 「电商广告」 panel, pick a mode, language, presenter gender, duration and captions.
2. In the chat, provide a product link, or upload product photos and a presenter reference.
3. Before every paid generation (image or video), the plugin lists the model, purpose and cost — nothing runs until you confirm.
4. Follow progress in 「制作进度」 on the right; the video and QC report arrive in the conversation.

> 720P by default, 56 languages, optional burned-in captions. No background music or captions unless you ask for them.

## Configuration

Fill in the model and endpoint settings in the 「电商广告」 panel, or write them to a local `.env` (`CLIPFORGE_ENV_FILE` selects another path). Model names, endpoints and parameters are all configurable and not tied to one provider. **Keys stay on your machine and are never shipped with the plugin.**

| Purpose | Panel fields / env prefix |
| --- | --- |
| Script, review, analysis | `llm*` / `CLIPFORGE_LLM_*` |
| Image translation | `CLIPFORGE_TRANSLATION_*` |
| Reference-image refinement | `CLIPFORGE_IMAGE_*` |
| Video | `CLIPFORGE_VIDEO_*` |

## Update

- **In Harness**: open the plugin's detail page and click **Update** in the **Version** section at the bottom.
- **Command line**: run the install command again to move to the latest version.

An update downloads and verifies the new package (components and runtimes for every platform) while the old version keeps working, then switches over.

## Other

- **Self-improving experience pool**: customer feedback becomes writing constraints, so similar products automatically avoid known problems. QC defects are logged automatically; a defect reported in chat via `clipforge_commerce_rsi capture` is injected into planning, scriptwriting and prompt compilation (constraint block + negative list), so later jobs avoid it without manual work.
- **Runtime**: Node 22 or newer; Windows x64, macOS (Intel / Apple silicon), Linux x64 / arm64. FFmpeg and the image components are bundled.
- **Release notes**: see [GitHub Releases](https://github.com/GZ-AI-Native-Dev/dsh-plugin/releases); the full log lives in `clipforge/integrations/deepseek-harness/HISTORY.md`.

## License

[MIT](LICENSE) © 2026 GZ-AI-Native-Dev

The plugin is released under MIT; the `clipforge/` and `openmotion/` modules in this repository keep their own licenses.

---

<sub>Keywords: DeepSeek Harness plugin · commerce ads · talking head · fashion ad · viral remake · transition show · product-to-video · multilingual voiceover · AI ad video · dsh plugin</sub>