# 奶油色挂脖两件套 · 口播模式 15s（英文口播 + 英文字幕）

插件「电商口播」任务（`adMode: commerce`）：图1锁人物，图2锁服装，15 秒、9:16，**英文原生口播 + 英文烧录字幕**，一次 Wan3 生成。

## 输入 `inputs/`

| 文件 | 作用 |
|---|---|
| `character-turnaround.png` | Image 1：目标女模的脸、发型、肤色与身材；**原青色围巾/白色蕾丝马甲/薄荷绿长裙不参与成片服装** |
| `product-source.webp` | Image 2：奶油色/象牙白挂脖两件套的款式、结构与面料；**其模特、姿势、花园背景和 T-Chic 水印不作参考** |
| `manifest.json` | 输入采用范围与 SHA-256 |

## 脚本与字幕 `scene-and-script/`

- `plan.json`：3 段分镜（0-5 / 5-10 / 10-15s）。
- `script.json`：逐镜英文台词。
- `subtitles-en.srt`：英文字幕（按实际语音时间 0-4 / 4-10 / 10-15s）。
- `prompt.txt` / `final-prompt.txt`：编译提示词与实际提交的优化提示词。

台词：
1. 0-5s：`This cream halter set is what I'm wearing today.`
2. 5-10s：`The high waist is softly ruched, and the ruffles move when I step.`
3. 10-15s：`Smooth matte jersey, lettuce hems — no lace, no sheer.`

> 脚本在提交前做过三处人工修正：计划模型把人物误读成“brown long curly hair”，已改为“long black hair in a side braid”；开头句缩短；结尾 CTA“Tap to see it”删除，使 15 秒节奏自然（32 词，2.13 词/秒）。

## 输出 `outputs/`

- **`commerce-cream-halter-v1.mp4`：最终成片（含英文字幕）。**
- `wan3-raw-untouched.mp4`：Wan3 原始返回（无字幕），`3880b0b1…aa00cc`。
- `subtitles-en.srt`：英文字幕源文件。
- `dialogue-report.json`、`commerce-cream-halter-v1.mp4.qc.json`、`visual-review.json`：台词与画面质检。
- `reproduction.json`、`plan.json`、`compiled-prompt.txt`、`final-prompt.txt`：复现留痕。
- `qc-frames/`：含字幕成片的 0.5s 概览接触表。
- `measurements/`：probe / look / cuts 实测。
- `plugin-jobs/`：任务回执、分镜、提示词、字幕源文件。

## 生成与验收

- 模型：`wan3.0-video-prime`，720P、9:16、15s、`audio:true`、`prompt_extend:false`。
- 视频任务 ID：`40dd3656-c32b-4461-85a6-1af2ed6c3130`。
- 成片：720×1280、30fps、15.02s；英文口播 + 英文字幕；无 BGM。
- 字幕：白色黑边、底部居中、2-3 行；S1/S2 不遮脸，S3 在产品细节上作画外口播。
- 台词闸门：全片顺序比对 1.00 / 1.00 PASS；S1/S2 逐窗 1.00，S3 0.78（ASR 把 “matte” 听成 “Matt”、“sheer” 听成 “shear”，全片仍通过）。
- 切点：3.533 / 10.233s；三镜。计划 3 段是 0-5/5-10/10-15，但模型把开场压缩到 3.53s，字幕按实际语音时间对齐。
- 成片为烧字幕重编码（libx264 crf16 preset slow，音频 copy，无调色）；raw 无字幕原片另存。

## 如实报告的问题

1. **曝光偏亮（中等）**：原生 luma 136.2，白色卧室+白衣使画面高调，开场近景脸颊高光偏强；未过曝到死白、毛孔仍可见，但高于自然中低调。规则 9 禁止调色，保持 Wan3 原色。
2. **S3 是画外口播**：最后 5 秒是扭结/荷叶边/面料特写，没有人脸，台词为画外音；S1/S2 为原生对口型。
3. **字幕时机**：插件自带 compose 用分镜计划边界（0-5/5-10/10-15），与实际生成语音/切点不符；因此改用本地 ASR 时间戳（0-4/4-10/10-15）烧字幕。S1 字幕在画面切到全身后仍延续约 0.47s，是跟随语音而非切点。
4. **计划模型发型误读**：已在提交前修正为黑色侧辫，成片发型正确。

## 调用记录

- Wan3 视频生成 **1 次**（用户确认后提交，无重试）。
- Xcoder1.0 共 **5 次**：逐图分析 1 次、UGC 分镜草稿 1 次、评审/修正 2 次、wan3-pe 提示词优化 1 次。
- 字幕烧录与 ASR 均为本地免费处理，无额外 API 费用。
- 供应商未提供可核实单价，费用按回执核对。