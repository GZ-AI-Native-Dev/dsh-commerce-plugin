# Estée Lauder ANR · 口播 v2（修复身份切换，英文口播+英文字幕）

> 本文件夹的当前交付版为 **v2**；v1（后段身份切换）已归档到 `outputs/archive-v1-identity-switch/`。完整 v2 工作副本在 `../commerce-estee-lauder-anr-woman-15s-v2/`。

v1 的后段换人已修复。v2 去掉 `product-usage.webp`（用法图里是另一位模特），只保留角色图 + 商品图，并加入硬身份锁与身份切换负面词。15 秒、9:16、英文原生口播、英文自动烧录字幕。

## 输入 `inputs/`

| 文件 | 作用 |
|---|---|
| `character-turnaround.png` | Image 1：目标女模身份、黑色长侧辫、青色围巾、浅青薄纱长袖、白蕾丝V领马甲、长裙、米色鞋 |
| `product-duo.webp` | Image 2：Estée Lauder ANR 琥珀方瓶、金盖、白滴管、透明滴管与标签 |
| `manifest.json` | 输入范围与 SHA-256；**v2 不使用 product-usage.webp** |

## 场景与脚本 `scene-and-script/`

- `plan.json`：3 段分镜（0-5 / 5-10 / 10-15s）。
- `script.json`：逐镜英文台词。
- `subtitles-en.srt`：英文字幕源文件（自动 ASR 对齐后烧录）。
- `prompt.txt` / `final-prompt.txt`：编译提示词与实际提交提示词（含硬身份锁）。

台词：
1. `Tired skin? I start my night with this one serum.`
2. `This is the Estée Lauder bottle, gold cap, white dropper, clear pipette.`
3. `I press it to my cheek, and that's my real routine.`

## 输出 `outputs/`

- **`commerce-estee-anr-v2.mp4`：最终成片（含英文字幕）。**
- `wan3-raw-untouched.mp4`：Wan3 原始返回（无字幕）。
- `subtitles-en.srt`、`dialogue-report.json`、`commerce-estee-anr-v2.mp4.qc.json`、`visual-review.json`。
- `reproduction.json`、`plan.json`、`compiled-prompt.txt`、`final-prompt.txt`。
- `qc-frames/`、`measurements/`、`plugin-jobs/`。

## 生成与验收

- 模型：`wan3.0-video-prime`，720P、9:16、15s、`audio:true`、`prompt_extend:false`。
- 视频任务 ID：`96e24648-1d78-4637-b36c-cc2aa38e1c9f`。
- 成片：720×1280、30fps、15.02s；英文口播 + 自动英文字幕；无 BGM。
- 字幕：Noto Sans CJK SC 9 号、白字黑边、底部居中；0-4.25 / 4.27-10.05 / 10.07-15.0s。
- 台词闸门：S1 1.00、S2 0.92、S3 1.00；全片 **0.97/0.97 PASS**（Estée 读音有轻微音素差异）。
- 身份：0-15s 同一张脸、同一黑侧辫、同一肤色/服装；**无后段换人**。
- 画面：明亮浴室、白台面、左窗、镜面/浴缸；琥珀瓶/金盖/白滴管/标签；滴管上脸涂抹。
- 切点：4.60 / 9.97s，3 镜对应计划。

## 如实报告

- 浴室光偏中性/冷白，暖木墙只剩局部；与计划“暖调木墙”略有差距。
- 标签可读为 ESTEE LAUDER / Advanced Night Repair；未出现图3 +128% 文字或排版。
- 单次 v2 Wan3 请求，无重试。

## 调用记录

- Wan3 视频生成 **1 次**（v2 任务 ID 如上）；插件 0.8.37 标准流程；字幕自动烧录。