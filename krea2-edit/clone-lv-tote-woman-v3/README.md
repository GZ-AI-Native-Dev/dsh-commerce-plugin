# LV Tote 复刻 V3（修复 4–5s 提手被放下）

## 本单要解决的问题

V2 成片 `clone-lv-tote-woman/outputs/clone-lv-tote-woman-v2.mp4` 的 **4–5s（镜头 2，展示包内空间）** 目检问题：

- 包体前倾时，靠外侧的卷边提手**向前塌下/被放下**，提手放下的过程明显是 AI 生成的；
- 顺带修复 V2 已记录的两个问题：顶部**凭空出现金色挂锁/锁扣**（商品图没有锁）、镜头 3 **拉成全身广角**导致包变小。

## V3 的修复内容

使用 **ClipForge 官方安装包 `dist/dsh-clipforge-commerce-0.8.43-universal.tgz`（最新 0.8.43）的复刻爆款视频 / `motion` 模式**，整片 16s 单次重生成，保持声画连续。

只改镜头 2 的动作：

- 包体**保持直立**，不再前倾；
- 右手始终握住前侧提手，**两只卷边提手始终竖立**，第二只提手不放下、不松开、不前倒；
- 改为包体绕竖轴**缓慢左右转约 25°**展示容量，再有一下小幅提放；
- 商品顶部为纯帆布开口：**无锁、无挂锁、无锁扣、无金属五金**；
- 镜头 3 保持自拍式中景，**不拉全身广角**。

台词、场景、光线、服装、人物与分镜时间（`[0, 4, 7.5, 11, 15]`）均与 V2 相同。

## 输入 `inputs/`

- `clone-lv-tote-woman/scene-and-script/character-face.png`：Image 1，目标女性脸/发型主身份锚。
- `clone-lv-tote-woman/inputs/character-turnaround.png`：Image 2，同一人三视图，锁定整套穿搭。
- `clone-lv-tote-woman/scene-and-script/product.png`：Image 3，棕色 Giant Monogram 涂层帆布托特包、深棕皮革包边、两只卷边提手、四角小铆钉、纯帆布开口（无锁）。
- `clone-lv-tote-woman/inputs/reference-video.mp4`：原爆款（女性拿紫色吸管杯，**不是托特包**）。`motion` 模式不上传给视频模型，只在本地目检衣柜场景/陈设/暖光/曝光/自拍机位语言。
- `reference-check/`：原片 10%/50%/90% 帧与 `measure look` 记录。

## 参考片目检结论

- 内容：女性在衣柜前展示紫色吸管杯；不是本任务商品，不复用其动作链、内容物、台词或 BGM；
- 场景：浅木色开放衣柜、窗外红白条纹遮阳篷、暖日光；
- 构图：自拍式中景、单人整幅；
- 光线：`measure look` luma 112.1、contrast 66.8、saturation 0.306、warmth 20.1（暖光）。

V3 只继承这些场景/光线/机位语言，商品与人物替换为目标角色和棕色托特包。

## 生成与验收

- 插件模式：`replicate / motion`，单次整片生成。
- 视频模型：`wan3.0-video-prime`；720P、3:4、`audio:true`、`prompt_extend:false`。
- 视频任务 ID：`92dd8a13-2ef8-419e-9a59-b502c67bc5e0`。
- 成片：`outputs/clone-lv-tote-woman-v3.mp4`，832×1108、30fps、16.02s，含原生英文口播；无字幕、无 BGM。
- 提示词：过 `gate-video-prompt.mjs --strict --wan3pe --lipsync --single-person`。
- 台词：英文 4 句，逐窗与全片 recall/precision 均 1.00，PASS（`outputs/dialogue-report.json`）。
- 参考片未上传，不产生参考视频计费；不混入原片原声。

## 验收结论

- **4–5s 提手问题：已修复。** 3.6–7.6s 逐帧检查，两只卷边提手始终竖立，没有放下、松开、前倒或塌下的过程。
- 顶部无金色挂锁/锁扣（商品图无锁）。
- **仍存在（V2 继承）**：镜头 3 末段约 9.8–11.0s 被模型拉成全身广角，包在画面中变小；11.0s 切回自拍近景。本次主要修 4–5s 提手，未能在本次生成中完全消除该广角段；如需处理可再做一次针对镜头 3 的整片重生成（需重新确认计费）。
- 交付为 wan3 原生色调，未调色、未缩放、未重编码。

## 调用记录

供应商未提供可核实单价，费用按供应商回执核对。本单视频提交 1 次；Xcoder1.0 共 3 次响应（商品/角色分析与 wan3-pe 提示词优化）。详见 `outputs/plugin-job.json` 与 `outputs/reproduction.json`。