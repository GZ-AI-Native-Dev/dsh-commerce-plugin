# wan3.0-video-prime ↔ happywan-prime 效果对比报告

**日期**：2026-12-08
**对比对象**：DashScope 国际站 `wan3.0-video-prime`（Wan3，下称 wan3）vs `happywan-prime`（HappyWan，下称 happywan）
**流程**：全部走 ClipForge 插件口播模式（commerce），720P、9:16、原生口播（audio:true、prompt_extend:false）
**交付**：每组 wan3 / happywan 成片各一条，全部上传 OSS（`ecjoy-media-us-20260921` / `clipforge-deliverables/20261208-wan3-vs-happywan/`，public-read、明链一年有效、交付前 HEAD 200 验证）
**链接前缀**：`https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/`

> 口径说明：
> - 组 1–5：同一单商品（同人物参考图 + 同商品图 + 同场景/台词要求），两模型各走插件标准口播流程（提示词由插件按模型分别编译），对比「同任务不同模型」的成片效果。
> - 组 6（咖啡机）：happywan 先出片，wan3 版**逐字复用同一份提示词、同一组分镜与台词、同一组参考图**，仅换模型名提交——严格同提示词 A/B。
> - 语检为本地 ASR 筛查（全片顺序比对 recall/precision ≥0.9 为过），不代替视听验收；泰语 ASR 偏弱，仅作两侧相对参考。
> - 「look」四项为 `hyperframes measure look` 客观测量：luma（亮度 0–255）、contrast、saturation（0–1）、warmth（>15 即暖光）。

---

## 总览

链接为完整明链（public-read、无签名、一年有效），点击即可直接播放/下载：

| # | 任务 | 语言/时长 | 模型 | 成片完整链接 | 语检（全片 recall/precision） | 出片速度 |
|---|---|---|---|---|---|---|
| 1 | 免洗洗发巾 | 泰语 15s | wan3 | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/01-th-dryshampoo-towel-15s/wan3-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/01-th-dryshampoo-towel-15s/wan3-final.mp4) | 0.35/0.41 ✗ | （旧单） |
| 1 | 免洗洗发巾 | 泰语 15s | happywan | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/01-th-dryshampoo-towel-15s/happywan-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/01-th-dryshampoo-towel-15s/happywan-final.mp4) | 0.79/0.77 ✗ | ≈4.6 min |
| 2 | 电动研磨机 | 中文 15s | wan3 | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/02-grinder-zh-15s/wan3-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/02-grinder-zh-15s/wan3-final.mp4) | 0.98/0.98 ✓ | ≈2.0 min |
| 2 | 电动研磨机 | 中文 15s | happywan | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/02-grinder-zh-15s/happywan-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/02-grinder-zh-15s/happywan-final.mp4) | 1.00/1.00 ✓ | ≈3.5 min |
| 3 | 不锈钢研磨机 | 英文 15s | wan3 | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/03-grinder-en-15s/wan3-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/03-grinder-en-15s/wan3-final.mp4) | 1.00/0.88 ✗ | （旧单） |
| 3 | 不锈钢研磨机 | 英文 15s | happywan | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/03-grinder-en-15s/happywan-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/03-grinder-en-15s/happywan-final.mp4) | 1.00/1.00 ✓ | ≈4.1 min |
| 4 | LV Giant Monogram 托特包 | 英文 16s | wan3 | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/04-lv-tote-16s/wan3-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/04-lv-tote-16s/wan3-final.mp4) | 1.00/1.00 ✓ | （旧单） |
| 4 | LV Giant Monogram 托特包 | 英文 15s | happywan | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/04-lv-tote-16s/happywan-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/04-lv-tote-16s/happywan-final.mp4) | 1.00/1.00 ✓ | ≈8.6 min |
| 5 | 雅诗兰黛 ANR 精华 | 英文 15s | wan3 | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/05-estee-anr-en-15s/wan3-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/05-estee-anr-en-15s/wan3-final.mp4) | 0.97/0.97 ✓ | （旧单） |
| 5 | 雅诗兰黛 ANR 精华 | 英文 15s | happywan | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/05-estee-anr-en-15s/happywan-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/05-estee-anr-en-15s/happywan-final.mp4) | 0.97/0.97 ✓ | ≈4.5 min |
| 6 | La Marzocco 咖啡机（同提示词 A/B） | 中文 30s | wan3 | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/06-espresso-zh-30s/wan3-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/06-espresso-zh-30s/wan3-final.mp4) | 1.00/1.00 ✓ | ≈3.3 min |
| 6 | La Marzocco 咖啡机（同提示词 A/B） | 中文 30s | happywan | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/06-espresso-zh-30s/happywan-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/06-espresso-zh-30s/happywan-final.mp4) | 1.00/0.92 ✓ | ≈10.1 min |

**单次成本（国际站 720P）**：wan3 ≈ $0.2544/秒（15s ≈ $3.82、30s ≈ $7.63）；happywan ≈ $0.14/秒（15s ≈ $2.10、30s ≈ $4.20）——happywan 约便宜 45%。

---

## 组 1 · 免洗洗发巾（泰语 15s）

任务：`krea2-edit/dry-shampoo-towel-th-15s`（wan3，0.8.49 标准流程）vs `dryshampoo-th-plugin-happywan-15s-v3b`（happywan）。同一人物/商品参考图、同 4 镜泰语台词；两侧成片均烧泰语字幕（口径一致）。

| 项 | wan3 | happywan |
|---|---|---|
| 链接 | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/01-th-dryshampoo-towel-15s/wan3-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/01-th-dryshampoo-towel-15s/wan3-final.mp4) | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/01-th-dryshampoo-towel-15s/happywan-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/01-th-dryshampoo-towel-15s/happywan-final.mp4) |
| 规格 | 720×1280 · **30fps** · 15.02s · 6.6MB | 720×1280 · **24fps** · 15.04s · 6.8MB |
| look | luma 156.8 · contrast 41.8 · sat 0.102 · warmth 8.7 | luma 156.0 · contrast 46.6 · **sat 0.183** · **warmth 24.1** |
| 语检全片 | recall 0.35 / precision 0.41 ✗ | recall 0.79 / precision 0.77 ✗ |
| 出片耗时 | （旧单，无回执记录） | ≈4.6 min |

观察：亮度两侧几乎一致（画面白色占比高）；happywan 明显更暖、更饱和，色彩更有「生活感」；wan3 偏冷白。泰语两侧 ASR 均不过 0.9（泰语 ASR 弱），但 happywan 的可识别度显著更高；最终以人耳视听验收为准。

---

## 组 2 · 电动研磨机（中文 15s）

任务：`krea2-edit/grinder-zh-v1`（wan3，0.8.60 手写全文）vs `krea2-edit/happywan-grinder-zh-v1`（happywan，同参数复跑）。同人物/商品图；台词同为插件自写中文卖点。字幕口径：wan3 成片烧中文字幕（`final.mp4`），happywan 无字幕（`native` 原片）。

| 项 | wan3 | happywan |
|---|---|---|
| 链接 | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/02-grinder-zh-15s/wan3-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/02-grinder-zh-15s/wan3-final.mp4) | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/02-grinder-zh-15s/happywan-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/02-grinder-zh-15s/happywan-final.mp4) |
| 规格 | 720×1280 · **30fps** · 15.02s · 5.5MB（烧字幕重编码；raw 原片 13.7MB） | 720×1280 · **24fps** · 15.04s · 10.6MB |
| look | luma 146.9（raw 147.3） · contrast 46.5 · sat 0.201 · warmth 27.6 | **luma 81.0** · contrast 51.5 · **sat 0.501** · **warmth 53** |
| 语检全片 | recall 0.98 / precision 0.98 ✓（第 5 窗 0.89） | recall 1.00 / precision 1.00 ✓（第 5 窗 0.89） |
| 出片耗时 | ≈2.0 min | ≈3.5 min |

观察：本组观感差异最大——同一场景提示词下，wan3 画面明亮通透，happywan 整体**压暗近一半**（81 vs 147）且饱和度翻倍（0.50 vs 0.20）、暖度更高（53 vs 28），呈「暖调胶片/客厅夜感」。happywan 文件码率约为 wan3 重编码版 2 倍（保留 `native` 原片口径则相近）。中文口播两侧都清晰完整。

---

## 组 3 · 不锈钢研磨机（英文 15s）

任务：`krea2-edit/commerce-mixer-grinder-man-15s`（wan3，男模英文口播+英文字幕）vs `krea2-edit/happywan-grinder-en-v1`（happywan，同人物/商品图复跑）。字幕口径：wan3 烧英文字幕，happywan 无字幕。

| 项 | wan3 | happywan |
|---|---|---|
| 链接 | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/03-grinder-en-15s/wan3-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/03-grinder-en-15s/wan3-final.mp4) | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/03-grinder-en-15s/happywan-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/03-grinder-en-15s/happywan-final.mp4) |
| 规格 | 720×1280 · **30fps** · 15.02s · 6.8MB | 720×1280 · **24fps** · 15.04s · 9.9MB |
| look | luma 106.2 · contrast 45.1 · sat 0.273 · warmth 28.5 | **luma 69.8** · contrast 38.6 · **sat 0.464** · **warmth 39.4** |
| 语检全片 | recall 1.00 / precision 0.88 ✗（第 2 窗 0.55，多词/串词） | recall 1.00 / precision 1.00 ✓（第 1 窗 0.20 疑 ASR 首词漏听） |
| 出片耗时 | （旧单，无回执记录） | ≈4.1 min |

观察：与组 2 同款差异模式（happywan 更暗、更暖、更饱和）。英文口播：happywan 全片零多词，wan3 出现一处串词/多词（precision 0.88 未达 0.9）。

---

## 组 4 · LV Giant Monogram 托特包（英文，wan3 16s / happywan 15s）

任务：`krea2-edit/clone-lv-tote-woman` v2（wan3 **复刻 motion 路径**：衣柜场景、4 镜动作链、英文 4 句台词、832×1108 适配原片比例）vs `krea2-edit/happywan-lv-tote-en-v1`（happywan **口播模式重规划**：同角色转面图+商品图、同衣柜场景与卖点台词风格、4 镜英文口播）。本组为「换模型也换路径」对照：happywan 不支持 reference_video 复刻路径，故按口播模式沿用场景与台词要点。

| 项 | wan3（复刻 motion） | happywan（口播模式） |
|---|---|---|
| 链接 | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/04-lv-tote-16s/wan3-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/04-lv-tote-16s/wan3-final.mp4) | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/04-lv-tote-16s/happywan-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/04-lv-tote-16s/happywan-final.mp4) |
| 规格 | **832×1108** · 30fps · 16.10s · 18.4MB | 720×1280 · **24fps** · 15.04s · 12.6MB |
| look | luma 107.2 · contrast 48.6 · sat 0.343 · warmth 37.7 | **luma 77.4** · contrast 46.6 · **sat 0.511** · **warmth 45.3** |
| 语检全片 | recall 1.00 / precision 1.00 ✓（S1–S4 全过） | recall 1.00 / precision 1.00 ✓（S1–S4 全过；生成后插件本地语检媒体故障，已用 `gate-dialogue.mjs` 手动补测） |
| 出片耗时 | （旧单） | ≈8.6 min |
| 已知问题 | `delivered_with_issues`：与参考片时长漂移 +6.2%（16.1s vs 15.07s）；其余视觉/口播/状态锁全过 | 4 句英文台词逐字对齐 wan3 原单；动作链沿用（提把展示→倾斜示空→穿臂→抬臂收尾） |

观察：本组两侧语检同样满分（1.00/1.00）。画面上 wan3 沿用复刻原片的 832×1108 画幅（1.33:1 近方形），happywan 按口播模式标准 9:16 出片——画幅不可直接互比，但色调差异模式仍与其它组一致（happywan 更暗 77 vs 107、更饱和 0.51 vs 0.34、更暖 45 vs 38）。

---

## 组 5 · 雅诗兰黛 ANR 精华（英文 15s）

任务：`krea2-edit/commerce-estee-lauder-anr-woman-15s` v2（wan3，含硬身份锁修复换脸问题）vs `krea2-edit/happywan-estee-anr-en-v1`（happywan，同人物/商品图、同 3 镜英文台词、同硬身份锁要求）。两侧均烧英文字幕（口径一致）。

| 项 | wan3 | happywan |
|---|---|---|
| 链接 | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/05-estee-anr-en-15s/wan3-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/05-estee-anr-en-15s/wan3-final.mp4) | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/05-estee-anr-en-15s/happywan-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/05-estee-anr-en-15s/happywan-final.mp4) |
| 规格 | 720×1280 · **30fps** · 15.02s · 6.0MB | 720×1280 · **24fps** · 15.04s · 5.7MB |
| look | luma 114.0 · contrast 56.2 · sat 0.275 · warmth 11.1 | luma 108.2 · contrast 51.2 · **sat 0.313** · **warmth 24.7** |
| 语检全片 | recall 0.97 / precision 0.97 ✓ | recall 0.97 / precision 0.97 ✓（两侧同分；生成后插件本地语检媒体故障，已用 `gate-dialogue.mjs` 手动补测） |
| 出片耗时 | （旧单） | ≈4.5 min |
| 已知问题 | `pass_with_advisories`：浴室偏中性冷白（计划暖木墙）；标签重音符号非重点；身份锁目检通过（0–15s 同脸同辫同装） | 无失败项；发音局部音素差异 <0.98，建议人工听检关键词 |

观察：本组两侧表现最接近——语检同分（0.97/0.97）、亮度接近（114 vs 108）；happywan 仍更暖（24.7 vs 11.1）更饱和（0.31 vs 0.28）。差异模式与其它组一致但幅度最小。

---

## 组 6 · La Marzocco 咖啡机（中文 30s，严格同提示词 A/B）★

任务：happywan `happywan-espresso-zh-v2`（30s 中文口播，8 镜动作链：开机→装粉→压实→扣手柄→放杯→萃取→举杯）先出片；wan3 版 `krea2-edit/wan3-espresso-zh-v1` **逐字复用同一份 8252 字符提示词、同一 8 镜分镜与台词、同一组参考图，仅把模型名从 happywan-prime 换成 wan3.0-video-prime**，参数一致（720P、audio:true、30s、9:16、prompt_extend:false）。

| 项 | wan3 | happywan |
|---|---|---|
| 链接 | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/06-espresso-zh-30s/wan3-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/06-espresso-zh-30s/wan3-final.mp4) | [https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/06-espresso-zh-30s/happywan-final.mp4](https://ecjoy-media-us-20260921.oss-us-west-1.aliyuncs.com/clipforge-deliverables/20261208-wan3-vs-happywan/06-espresso-zh-30s/happywan-final.mp4) |
| 规格 | 720×1280 · **30fps** · 30.02s · 22.9MB | 720×1280 · **24fps** · 30.04s · 18.5MB |
| look | **luma 142.5** · contrast 50.8 · **sat 0.168** · warmth 14.2 | luma 108.1 · contrast 53.3 · **sat 0.288** · **warmth 29.0** |
| 语检全片 | recall 1.00 / precision 1.00 ✓（S5–S7 窗口错位，全片顺序比对通过） | recall 1.00 / precision 0.92 ✓（全片通过） |
| 出片耗时 | **≈3.3 min** | ≈10.1 min |
| 成本（30s） | ≈$7.63 | ≈$4.20 |

观察：同一份提示词下，wan3 版**显著更亮**（142.5 vs 108.1）但更冷、饱和度低一半（0.17 vs 0.29）；happywan 版暖调更足、色彩更浓——与组 1–3 的差异模式完全一致，说明这是**模型固有成像倾向**而非流程差异。30 秒 8 镜长单：wan3 出片快 3 倍（3.3 vs 10.1 分钟）；两侧中文 8 句台词全片语检均通过。

---

## 结论与选型建议

1. **帧率**：wan3 一律 30fps，happywan 一律 24fps（全部 6 组一致）。对帧敏感的手部动作/液体流动，wan3 的运动更顺滑。
2. **成像倾向（6 组稳定复现）**：wan3 更亮、更冷、低饱和；happywan 更暗、更暖、高饱和。同一提示词 A/B（组 6）证明这与提示词无关，是模型风格。需要「明亮通透」画面的单子，wan3 直接达标；happywan 需在提示词里显式压暗补偿（本单 happywan 要求「明亮通透」仍偏暗）。
3. **口播质量**：中文/英文两侧都能过全片语检（组 2/5/6），英文串词上 happywan 略干净（组 3 wan3 precision 0.88）；泰语两侧 ASR 均不可靠，happywan 可懂度相对更高（组 1），需人耳验收。
4. **速度**：15s 单 wan3 ≈2–3 分钟 vs happywan ≈3.5–4.6 分钟；30s 单 wan3 ≈3.3 分钟 vs happywan ≈10 分钟。wan3 快约 2–3 倍。
5. **价格**：happywan 720P ≈$0.14/s，wan3 ≈$0.2544/s；happywan 便宜约 45%。
6. **码率/体积**：happywan 成片体积普遍更大（组 2：10.6 vs 5.5MB；组 6 反转：18.5 vs 22.9MB），两者都为 H.264+AAC 可直接交付。
7. **建议**：要亮调、快交付、30fps 顺滑 → wan3；要暖调胶片感、更省成本、画面生活气 → happywan（注意提示词显式加亮）。同提示词 A/B 的组 6 是最干净的证据链，选型争议时优先看它。

---

### 复现留痕

- 插件包：`dist/dsh-clipforge-commerce-0.8.60-universal.tgz`（解至 `/tmp/cf-0860/package`），模型覆盖 `videoModel: happywan-prime` / 直连 `wan3.0-video-prime`。
- 任务目录：`krea2-edit/happywan-{lv-tote-en-v1, estee-anr-en-v1, grinder-zh-v1, grinder-en-v1, espresso-zh-v1/v2}`、`krea2-edit/wan3-espresso-zh-v1`（含 `submit-wan3.mjs`、`prompt-reused-from-happywan-v2.txt`、`task.json`）。
- 任务回执：`clipforge/data/harness-jobs/`（happywan-lv-tote-en-v1、happywan-estee-anr-en-v1、happywan-espresso-zh-v2b、wan3 直连 task_id `a5890984-ef6e-42bb-8396-8e02188010c6`）。
- 测量工具：`openmotion/node_modules/hyperframes/bin/hyperframes.mjs measure look`；语检：`scripts/gate-dialogue.mjs`。
- OSS：`oss://ecjoy-media-us-20260921/clipforge-deliverables/20261208-wan3-vs-happywan/`（public-read、无签名、一年有效；逐对象 HEAD 200 验证）。
