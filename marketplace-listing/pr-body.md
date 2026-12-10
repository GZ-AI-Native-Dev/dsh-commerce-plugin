- [x] I added **one file** at `data/plugins/GZ-AI-Native-Dev__dsh-commerce-plugin.yml` — that single file is the whole submission.
- [x] The repo's `package.json` declares **`dsh.bundle`** (`dsh.bundle.patch: ./cordis.patch.yml`, plus `dsh.client` for the web panel).
- [ ] The repo is more than **1 day old** — created 2026-12-10T01:37:04Z. I will open this PR after that timestamp clears the age gate.
- [x] `category: tools` — a commerce-video production toolkit (panel, generation, assembly, QC), not a single-purpose visual capability.
- [x] Description states what the plugin does, no superlatives; the four mode names match the plugin's own `docs/detail.en.md`.
- [x] The repo has the `dsh-plugin` topic.

The plugin turns a product link or product images into a short sales video inside DeepSeek Harness, in four modes: talking head (native lip sync), fashion ad, reference-video remake, and a transition show that stitches 2–9 existing clips without calling a generation model. FFmpeg and the image components ship inside the installed files for all five platforms (macOS Intel / Apple silicon, Windows x64, Linux x64 / arm64), so nothing downloads on first use. Every paid generation step lists model, purpose and cost and waits for confirmation. A test suite ships in the repo (`node --test test/*.test.mjs`).

Install to review: `dsh plugin --profile <profile> add https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin`, or via the in-app Plugins → Add plugin.
