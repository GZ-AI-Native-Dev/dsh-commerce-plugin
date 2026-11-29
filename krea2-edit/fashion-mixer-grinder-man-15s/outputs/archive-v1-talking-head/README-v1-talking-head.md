# 不锈钢咖啡研磨机 · 时尚模式 15s（中文说明 / 英文口播+英文字幕）

用 `clone-mixer-grinder-v1` 任务的同一组角色图与商品图，走 **插件 0.8.37 标准时尚流程**生成；15 秒、9:16、英文原生口播、英文自动烧录字幕。

## 输入 `inputs/`

| 文件 | 作用 |
|---|---|
| `character-sheet.png` | Image 1：目标男模身份、短黑发、灰T恤、深灰卫裤、灰拖鞋（同一人多视角设定图） |
| `product.png` | Image 2：不锈钢电动咖啡研磨机结构（透明盖、黑把手、不锈钢杯、四叶刀片、镀铬/黑底座）；其 VERSATILE GRINDING 文字、三联食材碗、广告排版不作参考 |
| `manifest.json` | 输入采用范围与 SHA-256 |

## 场景与脚本 `scene-and-script/`

- `plan.json`：4 段分镜（0-4 / 4-8 / 8-12 / 12-15s）。
- `script.json`：逐镜英文台词。
- `subtitles-en.srt`：英文字幕源文件（自动 ASR 对齐后烧录）。
- `prompt.txt` / `final-prompt.txt`：编译提示词与实际提交的 wan3-pe 五段式提示词。

台词：
1. `Fresh coffee starts right here on my counter.`
2. `Just the right beans, straight into the bowl.`
3. `Close the lid, one press — it grinds, then stops.`
4. `Fine, even grounds, ready to brew.`

## 输出 `outputs/`

- **`fashion-mixer-grinder-v1.mp4`：最终成片（含英文字幕）。**
- `wan3-raw-untouched.mp4`：Wan3 原始返回（无字幕）。
- `subtitles-en.srt`、`dialogue-report.json`、`fashion-mixer-grinder-v1.mp4.qc.json`、`visual-review.json`。
- `reproduction.json`、`plan.json`、`compiled-prompt.txt`、`final-prompt.txt`。
- `qc-frames/`：含字幕成片 0.5s 概览接触表。
- `measurements/`：probe / look / cuts 实测。
- `plugin-jobs/`：任务回执、分镜、提示词、字幕源文件。

## 生成与验收

- 模型：`wan3.0-video-prime`，720P、9:16、15s、`audio:true`、`prompt_extend:false`。
- 视频任务 ID：`460a1ac6-66d8-4133-90c8-2119a734fbbf`。
- 成片：720×1280、30fps、15.02s；英文口播 + 自动英文字幕；无 BGM。
- 字幕：Noto Sans CJK SC 9 号、白字黑边、底部居中；0-3.05 / 3.07-7.05 / 7.07-11.05 / 11.07-15.0s。
- 台词闸门：全片顺序比对 **1.00/1.00 PASS**；S2/S3 逐窗归属 0.88/0.89（连续口播跨切点，全片通过）。
- 画面：单人整幅、身份/服装/商品/暖厨房场景一致；研磨机结构、透明盖、黑把手、镀铬底座、四叶刀片与商品图一致。

## 如实报告

- 成片 5 镜（计划 4 段）：4.1-7.6s 之间多了两次倒豆近景微切，叙事连续。
- 背景台面出现白色小碗与橙色香料/咖啡豆，接近商品图“Fine Spices”食材碗；未出现广告字或三联排版，属轻度商品图道具泄漏。
- S3 字幕在 11.05s 收句，ASR 有时把该句延伸到 12s；字幕按本次 ASR chunk 收束，建议人工听一遍句尾。
- 单次 Wan3 请求，用户确认后提交，无重试。

## 调用记录

- Wan3 视频生成 **1 次**（任务 ID 如上）。
- 使用插件 **0.8.37** universal 包标准流程；字幕为本地 ASR + ffmpeg 自动烧录（无额外付费请求）。