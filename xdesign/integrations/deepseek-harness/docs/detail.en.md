![Xdesign](banner.en.jpg)

A DeepSeek Harness plugin that turns a product link, a few product images, or a public webpage link into a short sales video or a web promo video. Output is 720P, with 56 languages and optional subtitles (web promote has no narration or subtitles).

## Ad mode (five modes)

| Mode | What it makes | Length |
| --- | --- | --- |
| Talking head | A presenter holds the product and explains its selling points, with native lip sync | 15–30 s |
| Fashion | Street-style fashion framing and material close-ups, no narration | 6–30 s |
| Remake | Retakes a reference video's scene, lighting and camera work with a new product and presenter | 6–120 s |
| Web promote | Analyzes a public webpage's features and visual style, classifies the source and builds a brief, harvests the screenshot and brand assets, selects 1 of 3 creative concepts, writes a timed storyboard, then generates a promo video | 6–30 s |
| Transition show | Arranges 2–9 existing clips into one video with transitions; no generation model is called | 2–10 s per clip |

Finished examples of each mode are in the showcase at the bottom of this page. Rest the pointer on a clip to play it.

## UI Design mode

The plugin also includes a UI Design library and planning tool, separate from video modes and with no image or video model calls. It catalogs 14 component/code sources, 17 inspiration sites, 16 UI capabilities, 24 style cards, and 10 reusable recipes, and can generate `DESIGN.md`. Load `ui-design-principles` first, then `ui-component-library` (components, recipes, and CLI) and `ui-design-style-library` (styles and inspiration). Start with `xdesign_ui_design action=route` or `ui-catalog.mjs route`; use `sources / capabilities / search / brief / plan / gate` for lookup, neutral planning, and preflight.

Workflow contract being implemented:

1. **Resolve mode and scope.** “Use as inspiration, but don't copy” routes to innovation. Conflicting requests for replication and originality return `confirm-mode`. Both modes return `confirm-scope` when scope is missing, unless an applicable existing contract supplies it. Scope can be component, site, or both.
2. **Replicate: confirm, capture, then compare.** `confirm-work` lists specific pages or demos, not directory homepages. For `both`, confirm site structure and component references separately. Echo the work IDs with `selectionKey` only after the user confirms. `reference-evidence` supplies `referenceKey` and a capture schema, example, or guidance. Echo both keys when submitting the `evidence` capture array. Optionally submit an `implementation` array in the same format for comparison at matching 1440px and 375px viewports and states. The `verification` result (`pass`, `fail`, or `unverified`) is separate from preflight and does not certify pixel parity or accessibility.
3. **Innovate: transfer patterns across industries without cloning.** `design-directions` returns concrete references. The host proposes two distinct directions, submits the selected index (`0` or `1`), and explains the recommendation. Each direction uses observations from at least two industries and specifies the task, adaptation, and check; for `both`, each direction includes component and site works. The plan returns a v2 `designContract`. Continue with `contract` and `pages`; optional `bindings` distinguish planned components from actual project paths. Follow-up plans reuse the design system and do not install dependencies.

Typography, multiple data tables, base controls, and complete pages use one design system (`strict`). An `extendable` recipe may add at most one external component marked `supplement: true`, mapped to project tokens. Reference links do not grant reuse rights: capture only within the confirmed, authorized scope, and replace brand content with project-owned material. The route does not directly scrape sites, install browsers, initiate paid actions, or edit the target project. See `docs/ui-design-mode.md` in the repository for the CLI flags and capture examples.

Verified official channels are integrated into the component library (`official` in `sources.json`): shadcn/ui, HeroUI, React Bits, Libraries.dev, Animate UI and BoardUI provide standalone official skills; beUI, Watermelon, Magic UI, Aceternity, Kokonut, Tailark and 21st.dev provide official MCP/CLI/registry channels; Bencho and Kokonut ship their skill through MCP, with no standalone `skills add` command; Watermelon, Magic UI, Aceternity and Tailark have no verified standalone official skill and use shadcn skill/MCP/registry instead. `show`, `brief`, `plan` and generated `DESIGN.md` list executable commands and docs. Explain the cost and configuration impact of paid or login-gated official channels and wait for confirmation before use. Among the 17 inspiration sites, only Mobbin has a verified official MCP; the rest are manual reference sources.

## Install

1. Open the Plugins page in Harness and click Add plugin.
2. Enter the package address and confirm: `https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/releases/latest/download/dsh-commerce-plugin-universal.tgz`.

The package carries the plugin code and its manifest only; FFmpeg and the image components are downloaded for the current system on first use (about 47–66 MB, checksum-verified and cached afterwards). No manual step is needed.

## Install from the command line

Install the newest version from the plugin source by package name:

```sh
dsh plugin --profile web add dsh-xdesign-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

## Update

- **In Harness**: open this plugin's detail page on the Plugins page and click Update in the Version section at the bottom.
- **From the command line**: run the install command again to move to the newest version:

```sh
dsh plugin --profile web add dsh-xdesign-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

Updating downloads and verifies the new package first, and the plugin keeps working meanwhile. Do not add the same package address again to update: some Harness versions then report that they cannot tell which package the dependency change installed. If you see that message, remove this plugin and add it again, or use the Update button above.

## Use

1. In the Xdesign panel on the left, choose UI Design or Ad mode under Creative direction; in Ad mode, choose the specific mode, language, presenter gender, length and subtitles. After choosing UI Design, describe your page or component request directly in the conversation.
2. Give a product link or a public webpage link (Web promote) in the conversation, or upload product images and a presenter reference image.
3. Before every paid step (image or video generation; Web promote only submits video) the plugin lists the model, purpose and cost, and runs only after you confirm.

Progress is shown in the Production panel on the right. The finished video and its quality report are delivered in the conversation. Background music and subtitles are off by default.

Web promote accepts public webpage links only (private and local addresses are blocked). Its pipeline is URL → source classification/brief → asset harvest → creative concepts (pick 1 of 3) → timed storyboard → video generation: the `xdesign-web-promote` skill judges the product's real usage context and value first, and the plugin captures a live page screenshot plus best-effort brand assets (og:image, logo, icons; the screenshot is always `[Image 1]`). The model proposes 3 original, mechanically distinct video concepts, a deterministic gate selects one, writes a timed storyboard with transitions and cut points, and compiles it into a five-section wan3 prompt for the video model. Product interfaces inside device screens stay upright, readable, and at their true layout proportions and realistic full-viewport scale, filling the screen like a real full-screen app rather than being stretched, zoomed on a fragment, or shrunk into a floating thumbnail. This mode does not use a presenter, narration, subtitles, reference image refinement or image translation; the official pipeline no longer generates promo posters, and only the video submission requires paid-call approval. For standalone promo images/posters, use the `web-promote-image-styles` library (100 style cards across 10 groups, with `pick` for cross-group variety and `compose` for prompts within 200 characters) together with `web-promote-image-physics` preflight.

## Configuration

Fill in the models and endpoints in the Xdesign panel, or write them to the local `.env` file (`XDESIGN_ENV_FILE` selects its path). Model names, endpoints and parameters are all customizable and not tied to one provider. Keys stay on this machine and are never shipped with the plugin. The interface supports 17 common languages (Simplified Chinese, Traditional Chinese, English, Japanese, Korean, Spanish, French, German, Portuguese, Russian, Italian, Arabic, Hindi, Thai, Vietnamese, Indonesian and Turkish), follows the Harness locale by default, and can be switched manually under Interface language in the panel. The plugin detail page follows the selected interface language as well.

| Purpose | Panel fields / environment prefix |
| --- | --- |
| Scripts, review, analysis | `llm*` / `XDESIGN_LLM_*` |
| Image translation | `XDESIGN_TRANSLATION_*` |
| Image generation / reference refinement | `XDESIGN_IMAGE_*` |
| Video | `XDESIGN_VIDEO_*` |

Requirements: Node 22 or newer; Windows x64, macOS (Intel / Apple silicon), Linux x64 / arm64.
