# Estée Lauder ANR · 电商口播 15s（英文口播 + 英文字幕）

用 `clone-estee-lauder-anr-woman` 的同一组角色图与商品图，走 **插件 0.8.37 标准电商口播流程**生成；15 秒、9:16、英文原生口播、英文自动烧录字幕。

## 输入 `inputs/`

| 文件 | 作用 |
|---|---|
| `character-turnaround.png` | Image 1：目标女模身份、发型与整套穿搭（黑色长侧辫、青色围巾、浅青薄纱长袖、白蕾丝V领马甲、长裙、米色鞋） |
| `product-duo.webp` | Image 2：Estée Lauder Advanced Night Repair 琥珀方瓶、金色瓶盖、白色滴管胶头、透明滴管与标签 |
| `product-usage.webp` | Image 3：仅参考滴管上脸用法与金色精华质地；其模特、+128% 保湿宣称、文字和排版不作参考 |
| `manifest.json` | 输入采用范围与 SHA-256 |

## 场景与脚本 `scene-and-script/`

- `plan.json`：3 段分镜（0-5 / 5-10 / 10-15s）。
- `script.json`：逐镜英文台词。
- `subtitles-en.srt`：英文字幕源文件（自动 ASR 对齐后烧录）。
- `prompt.txt` / `final-prompt.txt`：编译提示词与实际提交的 wan3-pe 五段式提示词。

台词：
1. `If your skin feels tired, keep this serum close.`
2. `The gold cap comes off, and the dropper fills with serum.`
3. `I press a few drops on my cheek before sleep.`

## 输出 `outputs/`

- **`commerce-estee-anr-v1.mp4`：最终成片（含英文字幕）。**
- `wan3-raw-untouched.mp4`：Wan3 原始返回（无字幕）。
- `subtitles-en.srt`、`dialogue-report.json`、`commerce-estee-anr-v1.mp4.qc.json`、`visual-review.json`。
- `reproduction.json`、`plan.json`、`compiled-prompt.txt`、`final-prompt.txt`。
- `qc-frames/`、`measurements/`、`plugin-jobs/`。

## 生成与验收

- 模型：`wan3.0-video-prime`，720P、9:16、15s、`audio:true`、`prompt_extend:false`。
- 视频任务 ID：`89218eb3-75ee-49df-b86f-eb9708e3dee2`。
- 成片：720×1280、30fps、15.02s；英文口播 + 自动英文字幕；无 BGM。
- 字幕：Noto Sans CJK SC 9 号、白字黑边、底部居中；0-5 / 5-10 / 10-15s。
- 台词闸门：S1/S2/S3 逐窗 **1.00/1.00**，全片 **1.00/1.00 PASS**。
- 切点：5.10 / 10.90s，3 镜对应计划。

## 如实报告（delivered_with_issues）

- **身份切换（严重）**：约 **11.5s** 起，画面中的脸从图1的亚裔女模切换成图3用法图的模特（肤色更深、卷发、眼周痣），持续到 15s。图3本应只参考滴管上脸与质地；结果其模特身份污染了后段。
- 前 0-11.5s 为目标女模；后 3.5s 换人，属于身份一致性 FAIL。画面仍单人同框，无第二人，但目标人物被替换。
- 台词/字幕/商品/场景本身成立；未出现 +128% 数值宣称，未复制图3排版。
- 单次 Wan3 请求，无重试；身份切换已烘焙进画面，无法后期修复。

如需修复，只能新跑一次（建议不带 `product-usage.webp`，或把用法图裁到只剩滴管/脸颊局部、不露模特脸）；需新的付费请求确认。

## 调用记录

- Wan3 视频生成 **1 次**（任务 ID 如上）；插件 0.8.37 标准流程；英文字幕自动烧录。