# 玫瑰金 Rolex Day-Date · 庄园 + 宾利 · 时尚 20s（男模 / happywan）

插件 **0.8.81 时尚广告模式**（`adMode: fashion`）+ **happywan-prime**，20 秒、9:16、720P、24fps、无对白/无字幕/无 BGM，原生环境声，一次生成。

## 输入 `inputs/`

| 文件 | 作用 |
|---|---|
| `1-presenter.png` | Image 1：目标男模的身份、发型与整套穿搭（白竖条纹衬衫、白裤、白鞋、银链） |
| `2-product.webp` | Image 2：玫瑰金 Rolex Day-Date 的结构、链带、表圈、表盘、FRIDAY 与日期 8 |
| `3-car.jpg` | Image 3：银色宾利 Flying Spur，仅锁定车的外观与配色，忽略白色影棚背景与棚拍构图 |
| `manifest.json` | 输入顺序、角色与 SHA-256 |

## 分镜 `scene-and-script/`

- `plan-v2.json`：5 镜 × 4s（0-4 / 4-8 / 8-12 / 12-16 / 16-20）。
- `final-prompt-v2.txt`：实际提交的提示词（SHA-256 `1eccc184…35c7f4`，与付费审批回执中的 promptHash 一致）。

镜头：
1. **0–4s 全景**：庄园石墙立面 + 碎石车道 + 银色宾利 + 男模全身，左手搭车顶，人物已在画面，不走进。
2. **4–8s 中景**：同一侧身姿态，肩膀/前臂靠向宾利前翼子板与车身腰线，视线画外。
3. **8–12s 手腕特写**：右手指推起左袖口，玫瑰金表链与香槟盘露出，左腕留在车身腰线。
4. **12–16s 表盘微距**：FRIDAY、日期 8、罗马数字、三角坑纹表圈，手腕极慢转动。
5. **16–20s 收尾**：抬眼看向镜头，腕表停在胸前，干净落点。

转场：action match → graphic match → continuous match → eyeline match；每个切点写了两侧姿态/手/表/光向状态锁。

## 输出 `outputs/`

- **`final.mp4`：最终成片**（与插件返回的 `native.mp4` SHA-256 完全相同，未调色、未重编码）。
- `cover-watch.jpg`：14s 表盘微距封面；`cover-wide.jpg`：1.5s 全景封面。
- `qc.json`、`measurements/`：probe / look / cuts 与关键帧、1fps 接触表。
- `reproduction.json`：模型参数、素材 SHA、提示词 SHA、成片 SHA、质检结论。

## 生成与验收

- 模型：`happywan-prime`，720P、9:16、20s、`audio:true`、`prompt_extend:false`。
- 视频任务 ID：`d241bca8-5e86-42dd-896c-65ace01a2f8e`。
- 成片：720×1280、24fps、20.04s、13.0MB；5 镜，切点 3.750 / 7.833 / 11.667 / 15.708s（计划 4/8/12/16s，偏差 ≤0.33s）。
- look：luma 111.8、contrast 52.5、saturation 0.29、warmth 28.6（暖调）；自然侧逆光，无过曝。
- 内容质检：`noSplitScreen / onePerson / samePersonAcrossShots / presenterIdentityMatches / outfitMatches / productMatches` 全部 PASS。
- 音频：AAC 48k 立体声，mean -33.6 dB、max -3.1 dB；本地 ASR 未检出人声（无对白）。
- 单人整幅、同一张脸/同一套衣服/同一块表贯穿全片。

## 如实记录的小问题

1. **车头小字**：全景里 “New Flying Spur” 字牌与车标很小，不可清晰阅读；车身轮廓、黑色矩阵格栅、黑轮毂、橙色卡钳与银色漆面正确。车是场景道具，不是售卖商品。
2. **表链细节**：微距下表链链节边缘略软，表盘文字（ROLEX / OYSTER PERPETUAL / DAY-DATE / FRIDAY / 8）清晰可读。
3. **环境声偏安静**：mean -33.6 dB，适合无对白时尚片；如需更响的环境声或音乐床，需后期另加（本次未加）。
4. **庄园细节**：石墙与窗洞为模型生成，未逐窗对照真实庄园；整体建筑肌理与光线成立。

## 调用记录

- happywan 视频生成 **1 次**（用户确认后提交，无重试）。
- 规划/评审：deepseek-v4.1-flash 共 4 次（逐图分析、分镜、评审、内容检查）。
- 供应商未提供可核实单价；按国际站 720P 参考价约 $0.14/s，20s ≈ $2.80，最终以回执为准。