# Estée Lauder ANR · 时尚模式 15s（无对白 / 无字幕）

用 `clone-estee-lauder-anr-woman` 的同一组角色图与商品图，走 **插件 0.8.37 标准时尚流程**生成；15 秒、9:16、时尚视觉片，无对白、无字幕。

## 输入 `inputs/`

| 文件 | 作用 |
|---|---|
| `character-turnaround.png` | Image 1：目标女模身份、发型与整套穿搭（黑色长侧辫、青色围巾、浅青薄纱长袖、白蕾丝V领马甲、长裙、米色鞋） |
| `product-duo.webp` | Image 2：Estée Lauder Advanced Night Repair 琥珀方瓶、金色瓶盖、白色滴管胶头、透明滴管与标签 |
| `product-usage.webp` | Image 3：仅参考滴管上脸用法与金色精华质地；其模特、+128% 保湿宣称、文字和排版不作参考 |
| `manifest.json` | 输入采用范围与 SHA-256 |

## 场景与脚本 `scene-and-script/`

- `plan.json`：4 段分镜（0-4 / 4-8 / 8-12 / 12-15s），无对白。
- `script.json`：逐镜台词为空（时尚模式无口播）。
- `prompt.txt` / `final-prompt.txt`：编译提示词与实际提交的 wan3-pe 五段式提示词。

## 输出 `outputs/`

- **`fashion-estee-anr-v1.mp4`：最终成片。**
- `wan3-raw-untouched.mp4`：Wan3 原始返回，与成片 SHA-256 相同（无字幕重编码）。
- `fashion-estee-anr-v1.mp4.qc.json`、`visual-review.json`。
- `reproduction.json`、`plan.json`、`compiled-prompt.txt`、`final-prompt.txt`。
- `qc-frames/`、`measurements/`、`plugin-jobs/`。

## 生成与验收

- 模型：`wan3.0-video-prime`，720P、9:16、15s、`audio:true`、`prompt_extend:false`。
- 视频任务 ID：`949a65ce-e8c2-416b-b756-03b12e98fca2`。
- 成片：720×1280、30fps、15.02s；无对白、无字幕、无 BGM；环境声约 -18.3 LUFS。
- 画面：暖木墙/白台面/左窗/浴缸的暖调浴室；琥珀瓶、金盖、白滴管、透明滴管与标签；金色精华拉丝/滴落/上脸。
- 切点：7.27 / 12.57s，3 镜（计划 4 段，S1/S2 合并成一个长镜）。

## 如实报告

- **身份漂移（中等）**：近景右颊出现明显痣，而图1角色设定图没有该痣；近景脸型略不同。图3用法图模特的肤质/痣可能污染了近景。
- 计划 4 段合并成 3 镜，节奏偏慢；瓶身转动、滴管、上脸、收尾节拍都在。
- 未出现 +128% moisture 数值/文字，也未复制图3排版。
- **自加短句（轻）**：ASR 在 0-2s 检测到一句“Thank you.”，但计划为无对白、提示词写 No dialogue；这是模型自加的短句，未配字幕。
- 单次 Wan3 请求，无重试。

## 调用记录

- Wan3 视频生成 **1 次**；插件 0.8.37 标准流程；无字幕，符合本次时尚模式设定。