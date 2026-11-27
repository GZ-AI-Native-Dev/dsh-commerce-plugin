# Estée Lauder ANR 爆款复刻任务

## 输入 `inputs/`

- `character-turnaround.png`：Image 1，目标人物、发型与整套穿搭；多视图只代表同一个人。
- `product-duo.webp`：Image 2，精华瓶结构、琥珀玻璃、金色瓶盖、滴管与包装标签。
- `product-usage.webp`：Image 3，仅补充滴管上脸用法和精华质地，不带入其人物、广告字或数值宣称。
- `reference-video.mp4`：只用于本地目检浴室场景、陈设、曝光和机位语言；motion 模式未把参考片上传给视频模型。
- `manifest.json`：输入采用范围与 SHA-256。

## 场景与台词 `scene-and-script/`

- `scene.json`：目检后手写的五镜精华演示、物理约束、跨切点状态锁和转场。
- `script.json`：逐镜英文口播原文。
- `bounds.json`：自定边界 `[0, 3.4, 6.4, 10.4, 13.0, 15.069]`。
- `prompts/final-prompt.txt`：通过 `strict + wan3pe + lipsync + single-person` 闸门的最终提示词。

## 输出 `outputs/`

- **`clone-estee-lauder-anr-v1.mp4`：最终成片。**
- `wan3-raw-untouched.mp4`：Wan3 原始返回；与最终成片 SHA-256 完全相同，未调色、缩放或重编码。
- `final-prompt.txt`、`clone-estee-lauder-anr-v1.mp4.reproduction.json`：提示词与复现留痕。
- `quality-report.json`、`dialogue-report.json`、`speech-budget.json`：机器质检与台词报告。
- `visual-review.json`：概览帧、滴管动作帧条及四组切点帧的 Agent 目检结论。
- `qc-frames/`、`qc-dropper-motion/`：成片视觉检查图。
- `reference-check/`：参考片目检帧与实测记录。
- `plugin-jobs/`：插件任务回执、原始素材规范化结果及中间文件。

## 生成与验收

- 插件模式：`replicate / motion`，单次整片生成。
- 视频模型：`wan3.0-video-prime`；720P、3:4、`audio:true`、`prompt_extend:false`。
- 视频任务 ID：`a207b56b-65f9-498d-9e22-81d1084f7358`。
- 成片：832×1108、30fps、16 秒画面，含原生英文口播；无字幕、无 BGM。
- 英文 ASR：35/35 词，整片完整率与纯净率均为 1.0，五镜均通过。
- 插件质检与本地视觉抽检均通过；目检范围及限制见 `outputs/visual-review.json`。

## 调用记录

供应商未提供可核实单价，费用应按供应商回执核对。Wan3 视频生成只提交了 **1 次**。Xcoder1.0 在整个两步工作流中共有 **5 次响应**：首次参考任务商品分析 1 次，新任务商品分析 1 次、角色分析 1 次，以及提示词优化 2 次；第一次提示词优化因 8192 输出 token 上限截断，恢复后第二次成功。完整逐次用量保存在两个插件任务回执中。
