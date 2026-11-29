# 不锈钢咖啡研磨机 · 口播模式 15s（英文口播 + 英文字幕）

用 `clone-mixer-grinder-v1` 任务的同一组角色图与商品图，走 **插件 0.8.37 标准电商口播流程**生成；15 秒、9:16、英文原生口播、英文自动烧录字幕。

## 输入 `inputs/`

| 文件 | 作用 |
|---|---|
| `character-sheet.png` | Image 1：目标男模身份、短黑发、灰T恤、深灰卫裤、灰拖鞋（同一人多视角设定图） |
| `product.png` | Image 2：不锈钢电动咖啡研磨机结构（透明盖、黑把手、不锈钢杯、四叶刀片、镀铬/黑底座）；其 VERSATILE GRINDING 文字、三联食材碗、广告排版不作参考 |
| `manifest.json` | 输入采用范围与 SHA-256 |

## 场景与脚本 `scene-and-script/`

- `plan.json`：3 段分镜（0-5 / 5-10 / 10-15s）。
- `script.json`：逐镜英文台词。
- `subtitles-en.srt`：英文字幕源文件（自动 ASR 对齐后烧录）。
- `prompt.txt` / `final-prompt.txt`：编译提示词与实际提交的 wan3-pe 五段式提示词。

台词：
1. `This one grinder handles coffee, spices, and grains.`
2. `Watch the four-blade cutter turn beans into fresh coffee powder.`
3. `Grab it for fresh ground coffee, spices, or whole grains.`

## 输出 `outputs/`

- **`commerce-mixer-grinder-v1.mp4`：最终成片（含英文字幕）。**
- `wan3-raw-untouched.mp4`：Wan3 原始返回（无字幕）。
- `subtitles-en.srt`、`dialogue-report.json`、`commerce-mixer-grinder-v1.mp4.qc.json`、`visual-review.json`。
- `reproduction.json`、`plan.json`、`compiled-prompt.txt`、`final-prompt.txt`。
- `qc-frames/`：含字幕成片 0.5s 概览接触表。
- `measurements/`：probe / look / cuts 实测。
- `plugin-jobs/`：任务回执、分镜、提示词、字幕源文件。

## 生成与验收

- 模型：`wan3.0-video-prime`，720P、9:16、15s、`audio:true`、`prompt_extend:false`。
- 视频任务 ID：`6fc1a93a-2285-4c0d-9bf6-ef8bf1f5a987`。
- 成片：720×1280、30fps、15.02s；英文口播 + 自动英文字幕；无 BGM。
- 字幕：Noto Sans CJK SC 9 号、白字黑边、底部居中；0-3.51 / 3.53-11.21 / 11.23-14.29s。
- 画面：单人整幅、身份/服装/商品/暖厨房场景一致；研磨机结构、透明盖、黑把手、镀铬底座、四叶刀片与商品图一致。

## 如实报告（delivered_with_issues）

- **S2 口播重复（高）**：音频里 S2 长句出现“turn beans into fresh”重复/额外音节；ASR 全片完整率 1.00、纯净率 **0.88**，低于 0.9。字幕仍显示一次完整句。单次请求不重试，按要求交付并标记。
- 背景台面出现白色小碗与橙色香料/咖啡豆，接近商品图“Fine Spices”食材碗；未出现广告字或三联排版，属轻度道具泄漏。
- S2 台词 11 词/5s（2.2 词/s）本身不超密度；重复更可能来自长句+连续镜头的模型口播。
- 单次 Wan3 请求，用户确认后提交，无重试。

## 调用记录

- Wan3 视频生成 **1 次**（任务 ID 如上）。
- 使用插件 **0.8.37** universal 包标准流程；字幕为本地 ASR + ffmpeg 自动烧录（无额外付费请求）。