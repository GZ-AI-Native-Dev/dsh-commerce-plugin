![Commerce Ads](banner.en.jpg)

A DeepSeek Harness plugin that turns a product link or a few product images into a short sales video. Output is 720P, with 56 languages and optional subtitles.

## Four modes

| Mode | What it makes | Length |
| --- | --- | --- |
| Talking head | A presenter holds the product and explains its selling points, with native lip sync | 15–30 s |
| Fashion | Street-style fashion framing and material close-ups, no narration | 6–30 s |
| Remake | Retakes a reference video's scene, lighting and camera work with a new product and presenter | 6–120 s |
| Transition show | Arranges 2–9 existing clips into one video with transitions; no generation model is called | 2–10 s per clip |

Finished examples of each mode are in the showcase at the bottom of this page. Rest the pointer on a clip to play it.

## Install

1. Open the Plugins page in Harness and click Add plugin.
2. Enter the package address and confirm: `https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/releases/latest/download/dsh-commerce-plugin-universal.tgz`.

The package carries the plugin code and its manifest only; FFmpeg and the image components are downloaded for the current system on first use (about 47–66 MB, checksum-verified and cached afterwards). No manual step is needed.

## Install from the command line

Install the newest version from the plugin source by package name:

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

## Update

- **In Harness**: open this plugin's detail page on the Plugins page and click Update in the Version section at the bottom.
- **From the command line**: run the install command again to move to the newest version:

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

Updating downloads and verifies the new package first, and the plugin keeps working meanwhile. Do not add the same package address again to update: some Harness versions then report that they cannot tell which package the dependency change installed. If you see that message, remove this plugin and add it again, or use the Update button above.

## Use

1. In the Commerce Ads panel on the left, choose the mode, language, presenter gender, length and subtitles.
2. Give a product link in the conversation, or upload product images and a presenter reference image.
3. Before every paid step (image or video generation) the plugin lists the model, purpose and cost, and runs only after you confirm.

Progress is shown in the Production panel on the right. The finished video and its quality report are delivered in the conversation. Background music and subtitles are off by default.

## Configuration

Fill in the models and endpoints in the Commerce Ads panel, or write them to the local `.env` file (`CLIPFORGE_ENV_FILE` selects its path). Model names, endpoints and parameters are all customizable and not tied to one provider. Keys stay on this machine and are never shipped with the plugin. The interface supports 17 common languages (Simplified Chinese, Traditional Chinese, English, Japanese, Korean, Spanish, French, German, Portuguese, Russian, Italian, Arabic, Hindi, Thai, Vietnamese, Indonesian and Turkish), follows the Harness locale by default, and can be switched manually under Interface language in the panel. The plugin detail page follows the selected interface language as well.

| Purpose | Panel fields / environment prefix |
| --- | --- |
| Scripts, review, analysis | `llm*` / `CLIPFORGE_LLM_*` |
| Image translation | `CLIPFORGE_TRANSLATION_*` |
| Reference image refinement | `CLIPFORGE_IMAGE_*` |
| Video | `CLIPFORGE_VIDEO_*` |

Requirements: Node 22 or newer; Windows x64, macOS (Intel / Apple silicon), Linux x64 / arm64.
