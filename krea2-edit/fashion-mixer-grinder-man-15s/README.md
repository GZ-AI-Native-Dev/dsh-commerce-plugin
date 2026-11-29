# 不锈钢咖啡研磨机 · 时尚模式 15s（v2 真时尚版 / 无口播 / 无字幕）

> 本文件夹的 `outputs/fashion-mixer-grinder-v1.mp4` 已替换为 **真时尚模式 v2**（名字不变）。v1 那条口播/UGC 风格的版本已归档到 `outputs/archive-v1-talking-head/`。

用 `clone-mixer-grinder-v1` 任务的同一组角色图与商品图，走 **插件 0.8.37 标准时尚流程**生成；15 秒、9:16、无对白、无字幕、无 BGM。

## 输入 `inputs/`

| 文件 | 作用 |
|---|---|
| `character-sheet.png` | Image 1：目标男模身份、短黑发、灰T恤、深灰卫裤、灰拖鞋 |
| `product.png` | Image 2：不锈钢电动咖啡研磨机（透明盖、黑把手、不锈钢杯、四叶刀片、镀铬/黑底座）；其广告字、三联食材碗、排版不作参考 |
| `manifest.json` | 输入范围与 SHA-256 |

## 场景与脚本 `scene-and-script/`

- `plan.json`：5 段分镜（0-3 / 3-6 / 6-9 / 9-12 / 12-15s），无对白。
- `script.json`：逐镜台词为空。
- `prompt.txt` / `final-prompt.txt`：编译提示词与实际提交提示词（明确 No dialogue/no voiceover，负面含 talking/lip sync/voiceover）。

## 输出 `outputs/`

- **`fashion-mixer-grinder-v1.mp4`：最终成片（真时尚版，无字幕）。**
- `wan3-raw-untouched.mp4`：Wan3 原始返回，与成片 SHA-256 相同（未重编码）。
- `fashion-mixer-grinder-v1.mp4.qc.json`、`visual-review.json`。
- `reproduction.json`、`plan.json`、`compiled-prompt.txt`、`final-prompt.txt`。
- `qc-frames/`、`measurements/`、`plugin-jobs/`。
- `archive-v1-talking-head/`：旧口播/字幕版及旧文档。

## 生成与验收

- 模型：`wan3.0-video-prime`，720P、9:16、15s、`audio:true`、`prompt_extend:false`。
- 视频任务 ID：`b2d07087-44b2-4d05-82d4-13997df41cd1`。
- 成片：720×1280、30fps、15.02s；无对白、无字幕、无 BGM；环境声/豆子声/机械声，-15.9 LUFS。
- 切点：3.60 / 5.93 / 8.93 / 11.23s，5 镜对应计划。
- 画面：木桌倒豆→合盖→按键研磨→开盖展示咖啡粉；人物不对镜头讲话，无 UGC 自拍构图。

## 如实报告

- **收尾叠影（中等）**：约 13.5-14.5s 出现人物与研磨机半透明重叠/双重曝光，14.9s 落到干净机身特写；影响收尾干净度。
- 台面出现白色小碗与咖啡豆/香料，接近商品图三联食材道具；无广告字/排版。
- ASR 在近静音段会幻觉出 “Thank you.”；把 0-2.35s 完全静音后仍会输出，属于 whisper 静音幻觉，不是脚本台词。成片无字幕、无口播。
- 单次 v2 Wan3 请求，无重试。

## 调用记录

- Wan3 视频生成 **1 次**（v2 任务 ID 如上）；插件 0.8.37 标准时尚流程。