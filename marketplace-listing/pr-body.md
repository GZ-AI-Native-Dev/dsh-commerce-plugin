- [x] I added **one file** at `data/plugins/GZ-AI-Native-Dev__dsh-plugin.yml` — that single file is the whole submission.
- [x] The repo's `package.json` declares **`dsh.bundle`** (`dsh.bundle.patch: ./cordis.patch.yml`) alongside `cordis.patch.yml` at the root.
- [x] The repo is more than **1 day old** — created 2026-11-18.
- [x] `category: tools` — a commerce-video production toolkit (panel, generation, assembly, QC).
- [x] Description states what the plugin does, no superlatives; the four mode names match the plugin's own `docs/detail.en.md`.
- [x] The repo has the `dsh-plugin` topic.

The plugin turns a product link or product images into a short sales video inside DeepSeek Harness, in four modes: talking head (native lip sync), fashion ad, reference-video remake, and a transition show that stitches 2–9 existing clips without calling a generation model. Every paid generation step lists model, purpose and cost and waits for confirmation. A test suite ships in the repo (`node --test test/*.test.mjs`).

The repository is the plugin's development tree; the runtime carries per-platform FFmpeg and image components (hundreds of MB, five platforms) that cannot ship in git, so installation runs from the prebuilt universal package attached to each GitHub Release — the `tarball` field points at the version-free asset name (`releases/latest/download/dsh-commerce-plugin-universal.tgz`), which stays valid across releases. The package installs with FFmpeg and all components bundled, so nothing downloads on first use.

Install to review: `dsh plugin --profile <profile> add https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/releases/latest/download/dsh-commerce-plugin-universal.tgz`, or via the market's one-click install.
