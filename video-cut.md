# 样片拆解 → OpenMotion / Hyperframes 复现方案

- **样片**：`/root/video-make/share_3b41e60c856d925f9625260fa5ffd52b.mp4`
  1280×720 / 30fps / 4:38 / 剪映专业版录屏教学（@帧帧爱剪辑）
- **目标**：把这条片子的**剪辑手法**（不是素材）完整搬到我们的 6 条商品素材上，
  用 **Hyperframes / OpenMotion 的原子能力**实现，产出同等质感的成片。
- **本文档包含**：① 样片手法逐条拆解（含参数）② 原子能力映射 ③ 分镜方案 ④ 实现步骤与代码骨架 ⑤ 验收清单（确保样片每个效果都落地）。

---

## 0. 样片结构

| 时间 | 内容 |
|---|---|
| 00:00–00:18 | **成片**（香港街景 vlog：红绿灯 / 跑车 / 单反 / 列车） |
| 00:16–01:06 | 抠像物体 **由小冲入 / 换位飞出** |
| 01:08–01:46 | **线性蒙版 + 旋转** 擦除 |
| 01:46–03:04 | **镜面蒙版开合** 转场（含描边、反转） |
| 03:04–04:12 | **绿幕色度抠图 + 相机 360° 旋转 + 闪白快门** |
| 04:12–04:20 | 收尾 |

成片的本质：**实拍背景 + 抠出的前景物体，物体进出场由关键帧驱动，所有切点卡在音乐节拍上。**

---

## 1. 样片手法拆解（5 个配方 + 1 套节奏）

### 配方 A · 抠像物体「由小冲入」（最主要的入场）

- 时间：00:26–00:46
- 操作：素材对齐节拍 → 后移一个节拍分割 → **自定义抠像**扣出物体 → 播放头到**结尾**打关键帧（缩放 100%、X0 Y0）→ 播放头到**开头**改值（**缩放 27%**、**Y −2491** 拉到屏幕下沿）→ 右键第二个关键帧选 **三次方缓出**
- 曲线：cubic-out（先快后慢，落位稳）
- 观感：物体「啪」地冲进画面再稳稳停住

### 配方 B · 抠像物体「换位飞出」（出场）

- 时间：00:56–01:02
- 结尾打帧（原位）→ 开头缩小 + 改 X/Y 飞向另一方向出画 → 同样三次方缓出
- **要点**：飞出方向必须与下一镜的运动方向一致，否则节奏「顶」

### 配方 C · 线性蒙版 + 旋转关键帧（主体与背景错位擦除）

- 时间：01:08–01:46
- 步骤：开头**定格** → **复制一层** → 上层**抠像**扣出主体 + **单层描边**（白边）→ 上层结尾打帧、开头缩小（三次方缓出）→ **下层**设**线性蒙版** → 蒙版**旋转 180°** 拖到右下角 → 开头打蒙版帧、结尾**顺时针转 90°** → 三次方缓出
- 观感：主体不动，背景像被刀口扫过

### 配方 D · 镜面蒙版「闭合 → 拉开」（最重要的转场）

- 时间：01:46–03:04
- 步骤：上层抠像扣出物体 + 蒙版描边；下层素材**左裁** → 设**镜面蒙版** → **闭合**（宽度 0，成一条缝）打帧 → 下一拍**拉大铺满** → 缝内加**蒙版描边**
- 变体：下一组开头闭合 + 点**反转**，从中间向两边开
- 观感：先看到一条细缝，再瞬间铺满 = 「撕开」

### 配方 E · 绿幕色度抠图 + 相机 3D 旋转 + 闪白快门

- 时间：03:04–04:12
- 步骤：绿幕相机素材 → **色度抠图**吸绿 → 增加**边缘清除 / 强度** → 三帧结构：开头（**旋转 −360°**、缩小、拉出屏下）→ 中间（位置 / 缩放停顿，缩放 49%）→ 结尾（**顺时针 +360°**、放大）→ 三次方缓出 → 新素材定格垫底 → **放大相机框住主体**（取景器构图）→ 衔接处 **闪白 5 帧**
- 观感：相机转两圈飞进来，最后「透过取景器」看下一镜

### 节奏体系（决定成败的另一半）

| 手法 | 作用 |
|---|---|
| 打节拍 2（橙色点） | 生成节拍标记 |
| 所有入点吸附节拍 | 差 1–2 帧就不跟拍 |
| 后移一个节拍分割 | 切点=节拍点，不是素材中点 |
| 变速 0.2X / 0.5X + 智能补帧 | 动作太快就放慢，长度凑整拍 |
| 定格 | 抽单帧当图片，凑长度 / 做「照片」节奏 |
| 每张 3 帧的照片 | 底层铺快闪相册 |
| 复制 / 粘贴属性 | 一组参数复用给下一组，保证节奏一致 |

---

## 2. 原子能力映射（剪映 → Hyperframes / OpenMotion）

| 剪映操作 | 等价原子能力 | 命令 / API | 状态 |
|---|---|---|---|
| 自定义抠像 | 本地 onnx 分割，输出带 alpha 的 WebM/PNG | `hyperframes remove-background <in> -o <out.webm> --json` | ✅ 人像质量高 |
| 色度抠图 | 色键 | `ffmpeg -vf chromakey=0x00FF00:0.12:0.06` 或 CSS `feColorMatrix` | ✅ 需绿幕素材 |
| 抠像 / 蒙版描边 | alpha 膨胀烘焙（白底 + 原图叠加） | `scipy.ndimage.binary_dilation` → 白层 → 合成 → `libvpx-vp9 yuva420p` | ✅ 已实现 |
| 缩放 / 位置 / 旋转关键帧 | GSAP 变换关键帧 | `tl.fromTo(el,{scale,y,x,rotation},{...,ease})` | ✅ 原生 |
| 三次方缓出 | `power3.out` | `ease:'power3.out'` | ✅ 曲线等价 |
| 线性 | `none` | `ease:'none'` | ✅ |
| 线性蒙版 + 旋转 | `clip-path: polygon()` 关键帧 | 半平面多边形随角度变化 | ✅ |
| 镜面蒙版开合 | `clip-path: inset()` 宽度关键帧 | `inset(0 calc(50% - W/2) 0 calc(50% - W/2))` | ✅ |
| 蒙版反转 | `clip-path` + `evenodd` | `polygon(evenodd, ...)` | ✅ |
| 蒙版描边 | `feMorphology` + `feComposite` | SVG filter | ✅ |
| 闪白 5 帧 | 白层透明度 | `tl.to('#flash',{opacity:1,duration:5/30})` 再回落 | ✅ |
| 定格 | 抽帧当图片 | `ffmpeg -frames:v 1` | ✅ |
| 变速 + 智能补帧 | 预处理 | `ffmpeg -vf "setpts=0.2*PTS,minterpolate=fps=30"` | ⚠️ 需预渲染 |
| 打节拍 | onset 检测 | `hyperframes audio <file> --only bpm,beats,downbeats --json` | ✅ |
| 复制属性 | 参数化函数 | 同一组关键帧封装成 `stickerIn(el,t)` | ✅ |

---

## 3. 分镜方案（6 条素材 × 20 秒，覆盖样片全部手法）

- 画幅 720×1280 / 30fps / 19.8s
- 节拍：BGM 120 BPM → **1 拍 = 0.5s**；每镜 **3.0s = 6 拍**
- 每个切点 = 6 的整数倍拍

| # | 时间 | 素材 | 主体效果（对应样片配方） |
|---|---|---|---|
| S1 | 0.0–3.0 | a1 精华 | **A 冲入**：抠人从屏下 0.27 倍冲入（0–0.4s，power3.out）；瓶中液滴特写推镜；2.4s 起 **C 线性蒙版** 扫向下一镜 |
| S2 | 3.0–6.0 | a2 托特包 | 双层结构（下层原片 + 上层抠人带白边）；**A** 包体抠像冲入（3.0–3.5s）；5.4s **D 镜面蒙版闭合→拉开** |
| S3 | 6.0–9.0 | a3 风扇 | **B 飞出**：风扇/主体 8.2s 缩小换位飞出；**C** 线性蒙版旋转接下一镜 |
| S4 | 9.0–12.0 | a4 洗发巾 | 抠人海报 + **D 反转**：缝从中间向两边开（9.0–9.5s）；11.4s 第二组开合 |
| S5 | 12.0–15.0 | a5 软糖 | 实拍为主；14.4s **E 取景器框住主体**（图形画框放大）+ **闪白 5 帧**（14.6s） |
| S6 | 15.0–18.0 | a6 手柄 | **B 出场**（17.2s 抠人缩小飞出）；镜头缓推 |
| F | 18.0–19.8 | 合集 | **定格 + 每张 3 帧照片** 快闪相册（18.0–18.6s）→ 6 卡扇形展开 → 标题 |

> 说明：样片 E 里的「绿幕相机」我们没有绿幕素材，用**图形取景器框**替代（同样实现"框住主体"的构图效果），其余手法 1:1。

---

## 4. 实现步骤

### 4.1 素材预处理（一次性）

```bash
# 1) 抠人（3 条需要浮起的素材）
hyperframes remove-background assets/a2.mp4 -o assets/sub2.webm --json
hyperframes remove-background assets/a4.mp4 -o assets/sub4.webm --json
hyperframes remove-background assets/a5.mp4 -o assets/sub5.webm --json

# 2) 白描边烘焙（alpha 膨胀 8px + 原图叠加，输出 yuva420p webm）
python3 tools/outline.py assets/sub2.webm assets/out2.webm

# 3) 定格静帧（配方 C 的「开头定格」）
ffmpeg -ss 3.2 -i assets/a3.mp4 -frames:v 1 assets/still_a3.jpg

# 4) 节拍表
hyperframes audio assets/bgm.mp3 --only bpm,beats,downbeats --json > beats.json
```

### 4.2 分层结构（每镜一个 section）

```html
<section class="shot" id="s2" style="z-index:20">
  <!-- 下层：原片（可被蒙版裁切） -->
  <video class="bg" src="assets/a2.mp4" data-start="2.94" data-media-start="4.60" data-duration="3.1" muted></video>
  <!-- 上层：抠人 + 白描边（配方 C/D 的主体层） -->
  <video class="fg" id="fg2" src="assets/out2.webm" data-start="2.94" data-media-start="0" data-duration="3.0" muted></video>
  <div class="flash" id="flash2"></div>
</section>
```

### 4.3 关键帧骨架（对应五个配方）

```js
const T = gsap.timeline();
const B = 0.5;                       // 1 拍
const out = 'power3.out';            // 三次方缓出
const inn = 'power2.in';

/* A · 由小冲入：0.27 倍 + 屏下 → 1 倍居中 */
function enter(el, t, { dx = 0 } = {}) {
  T.fromTo(el,
    { scale: 0.27, y: 1240, x: dx, rotation: -8 },
    { scale: 1,    y: 0,    x: dx, rotation: 0, duration: 0.42, ease: out }, t);
}

/* B · 换位飞出 */
function exit(el, t, { dx = -620, dy = 260, rot = 14 } = {}) {
  T.to(el, { scale: 0.3, x: dx, y: dy, rotation: rot, duration: 0.4, ease: out }, t);
}

/* C · 线性蒙版旋转（下层） */
function lineMask(el, t, from, to, dur = 0.5) {
  T.fromTo(el, { '--ang': from }, { '--ang': to, duration: dur, ease: out }, t);
}
// CSS: clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%) 旋转后裁半平面

/* D · 镜面蒙版闭合 → 拉开 */
function mirrorOpen(el, t, dur = 0.42, reverse = false) {
  const from = reverse ? 'inset(0 0% 0 0%)' : 'inset(0 50% 0 50%)';
  const to   = reverse ? 'inset(0 50% 0 50%)' : 'inset(0 0% 0 0%)';
  T.fromTo(el, { clipPath: from }, { clipPath: to, duration: dur, ease: out }, t);
}

/* E · 取景器框住主体 + 闪白快门 */
function shutter(t) {
  T.fromTo('#flash', { opacity: 0 }, { opacity: 1, duration: 2/30, ease:'none' }, t);
  T.to('#flash', { opacity: 0, duration: 3/30, ease:'none' }, t + 2/30);
  T.fromTo('#vf', { scale: 1, opacity: 0 }, { scale: 1.9, opacity: 1, duration: 0.3, ease: out }, t - 0.3);
}

/* 节奏：所有 t 都取 6 拍的整数倍 */
const beat = n => n * B;
enter('#fg1', 0);
mirrorOpen('#s2', beat(11));
shutter(beat(29));
```

### 4.4 渲染与自检

```bash
hyperframes lint .
hyperframes keyframes . --json          # 确认关键帧数量/曲线
hyperframes keyframes . --selector '#fg2' --shot /tmp/onion.png --samples 9 --layout strip  # 洋葱皮自检轨迹
hyperframes render . -o out.mp4 -q delivery --fps 30
ffmpeg -i out.mp4 -vf blackdetect=d=0.08 -f null -                    # 黑帧
ffmpeg -i out.mp4 -vf freezedetect=n=0.002:d=1.2 -f null -            # 卡帧
```

---

## 5. 验收清单（确保样片效果全部落地）

| 样片效果 | 本方案落点 | 验收方法 |
|---|---|---|
| 抠像主体悬浮于实拍之上 | S2/S4 双层结构（`remove-background` + 白描边） | 抽帧看边缘无白边、无矩形底 |
| 由小冲入（三次方缓出） | S1 0.0 / S2 3.0 / S4 9.0 | 洋葱皮：scale 0.27→1，曲线 cubic-out |
| 换位飞出 | S3 8.2 / S6 17.2 | 出画方向与下一镜一致 |
| 线性蒙版 + 旋转擦除 | S1→S2、S3→S4 | clip-path 角度关键帧 |
| 镜面蒙版闭合→拉开 | S2→S3、S4→S5 | 缝 0 → 全屏，含描边 |
| 蒙版反转 | S4 9.0 | evenodd 取反，从中间开 |
| 绿幕色度抠图 | S5（改图形取景框替代） | 说明差异，构图效果等价 |
| 360° 旋转入场 | S1 0.0 主体旋转 −8°→0（简化）；如需完整 360° 见附注 | 可切换完整两圈版本 |
| 闪白 5 帧快门 | S5 14.6 | 白层 5 帧 |
| 定格 / 逐帧照片 | F 18.0 快闪相册 | 每张 3 帧 |
| 变速 + 智能补帧 | 若某镜动作过快，预处理 0.5X | 成片无卡顿 |
| 卡节拍 | 全部 t = 0.5s 整数倍 | 与 BGM onset 对齐 |

**附注（360° 旋转）**：若要 1:1 复刻样片的「转两圈飞入」，把 `enter()` 换成三帧结构：

```js
T.set(el, { scale: 0.3, y: 1300, rotation: -360 }, t);
T.to(el,  { scale: 0.55, y: 260, rotation: 0,   duration: 0.5, ease: out }, t);
T.to(el,  { scale: 1.0,  y: 0,   rotation: 360, duration: 0.6, ease: out }, t + 0.5);
```

---

## 6. 与样片的差异（诚实说明）

1. **绿幕素材缺失**：样片 E 的相机是色度抠图；我们用图形取景框替代，构图效果一致，抠像手法不同。
2. **商品抠像受限**：样片的红绿灯/汽车是独立物体；我们的商品被手握着、贴着衣服，`remove-background` 对「人」干净、对「商品」不干净（实测 GrabCut 仅托特包可用）。因此主体层用「人 + 手持商品」整体，而非单独抠商品。
3. **素材时长**：样片每镜可长可短；我们的素材 14–16s，按 3s 取段，切点固定为 6 拍。

---

## 7. 执行顺序（给实施者）

1. 定 BGM → `hyperframes audio` 出节拍表 → 写死 0.5s 网格
2. 预处理：3 条抠像 + 描边烘焙 + 定格静帧
3. 按第 3 节分镜搭 6 个 section（每镜：下层原片 / 上层抠人 / 白描边 / flash 层）
4. 用 4.3 的 5 个函数打关键帧，所有 `t` 取拍点
5. `hyperframes keyframes --shot <png> --layout strip` 逐个自检主体运动轨迹
6. 渲染 → 黑帧 / 卡帧 / 抽帧目检 → 交付
---

## 8. 专题：多个画面「渐进出现在同一帧」是怎么做的

> 对应样片 **10–12 秒**（黑蒸汽机车 + 橙色货运列车 + 红白电车 + 紫色列车 依次叠进同一帧）

### 8.1 现象

同一时刻画面里同时存在 **4 个不同镜头的画面**，边界是一条**笔直的、会转动的切线**；
每个新画面不是淡入，而是「从一条缝/一条边里长出来」，先后相差约半拍到一拍。

### 8.2 机制（四步，缺一不可）

1. **每个画面各占一条图层轨道**，时间上**全部重叠**（同一时刻都在播放）；
2. 每条轨道加一个**线性 / 镜面蒙版**——本质是**一条可旋转的直线边界**；
3. 给这条边界打**关键帧**：初始把该层遮到几乎 0（边界推到画面外或闭合成缝），
   然后用关键帧把边界**扫过 / 转开**到另一侧 → 这一层「长」出来；
4. 每层**错开半个/一个节拍**入场 → 观感就是「一个接一个地出现在同一帧里」。

因为上层已经把画面盖满，新层出现时是**从旧画面里挤出来**，而不是盖上去，
所以看起来像「多个空间同时存在」，而不是「切换」。

### 8.3 剪映里的具体步骤（对得上教学的两段）

**A. 单边扫入（线性蒙版）— 01:08–01:46**
1. 新素材放上层轨道，与下一镜时间重叠；
2. 画面 → 蒙版 → **线性蒙版**；
3. 蒙版**旋转 180°**，把边界拖到**右下方画面外**（此时该层完全不可见）；
4. 在**开头**给「蒙版位置/旋转」打**关键帧**；
5. 指针移到**下一个节拍**，把蒙版**顺时针转 90°**（边界扫过画面）→ 该层逐渐铺满；
6. 右键第二个关键帧 → **三次方缓出**；
7. **复制属性 → 粘贴属性**给下一条素材，改一下蒙版位置即可复用同一套节奏。

**B. 从中间裂开（镜面蒙版）— 01:46–03:04**
1. 画面 → 蒙版 → **镜面蒙版**（两条平行边，中间一条缝）；
2. **闭合**（缝宽 0）→ 打关键帧；
3. 下一个节拍把缝**拉大铺满**；
4. 下一组勾**反转**，则变成「从整屏裂成中间一条缝」的反向动作；
5. 需要边界醒目时加**蒙版描边**（单层描边，数值调小）。

**C. 让它们叠起来**
- 同一条时间轴上叠 3–5 条轨道，入点依次后移 **0.5–1 拍**；
- 每条的蒙版关键帧时长一致（0.4–0.7s）、缓动一致（三次方缓出）；
- 最上层再放**抠像主体**（红绿灯 / 相机 / 汽车），压在所有画面之上。

### 8.4 关键参数

| 参数 | 取值 | 说明 |
|---|---|---|
| 错拍间隔 | 0.5s（1 拍 @120BPM） | 太快糊成一团，太慢像切换 |
| 单层揭开时长 | 0.4–0.7s | 与错拍间隔错开，保证总有 1–2 层在动 |
| 缓动 | 三次方缓出 | 边界「扫进来」后减速停住 |
| 边界角度 | 每层 +15°~+30° 递增 | 避免多条边界平行，画面才像「切开的」 |
| 层级 | 后入场的层在上 | 新画面压旧画面 |
| 描边 | 0–2px，按需 | 边界要清晰时加，加多了会脏 |

### 8.5 Hyperframes 实现（等价原子能力）

```html
<!-- 5 个画面同帧共存：各自一条图层，时间全部重叠 -->
<div class="stack">
  <video class="layer" id="l1" src="assets/train1.mp4" data-start="10.0" data-media-start="0" data-duration="2.4" muted></video>
  <video class="layer" id="l2" src="assets/train2.mp4" data-start="10.5" data-media-start="0" data-duration="1.9" muted></video>
  <video class="layer" id="l3" src="assets/train3.mp4" data-start="11.0" data-media-start="0" data-duration="1.4" muted></video>
  <video class="layer" id="l4" src="assets/train4.mp4" data-start="11.5" data-media-start="0" data-duration="0.9" muted></video>
  <div class="edge" id="edge3"></div>   <!-- 蒙版描边：一条跟着边界走的白线 -->
</div>
```

```css
.stack{ position:absolute; inset:0; overflow:hidden; }
.layer{ position:absolute; inset:0; width:100%; height:100%; object-fit:cover;
        /* 默认用 CSS 变量驱动边界位置，GSAP 只改数字 */
        clip-path: polygon(0 0, var(--edge, 0%) 0, var(--edge, 0%) 100%, 0 100%); }
.edge{ position:absolute; top:0; bottom:0; width:2px; background:#fff;
       transform-origin:0 50%; opacity:0; }
```

```js
/* 单边扫入：每层错 0.5s，边界从左扫到右；角度逐层递增 */
const layers = [
  { id:'#l1', t:10.0, ang: 90 },
  { id:'#l2', t:10.5, ang:105 },
  { id:'#l3', t:11.0, ang:120 },
  { id:'#l4', t:11.5, ang:135 },
];
layers.forEach((L, i) => {
  // 用 rotate + inset 做「可旋转的直线边界」：
  // 外层旋转角度，内层 inset 控制揭开宽度
  gsap.set(L.id, { rotation: L.ang - 90, transformOrigin: '50% 50%' });
  tl.fromTo(L.id,
    { '--edge': '-6%' },                       // 完全遮住
    { '--edge': '106%', duration: 0.7, ease: 'power3.out' },  // 扫满
    L.t);
});

/* 镜面蒙版（从中间裂开）等价写法 */
function mirrorOpen(el, t, dur = 0.45, reverse = false) {
  const closed = 'inset(0 50% 0 50%)', open = 'inset(0 0% 0 0%)';
  tl.fromTo(el, { clipPath: reverse ? open : closed },
                { clipPath: reverse ? closed : open, duration: dur, ease: 'power3.out' }, t);
}

/* 蒙版描边：一条白线跟着边界走（与 clip 同一条关键帧曲线） */
tl.fromTo('#edge3', { '--edge': '-6%', opacity: 0.9 },
                   { '--edge': '106%', duration: 0.7, ease: 'power3.out' }, 11.0);
tl.to('#edge3', { opacity: 0, duration: 0.15 }, 11.7);
```

> 若需要「斜切」边界，把每层包在一个 `div` 里给它 `rotate(θ)`，内层再做 `clip-path: inset()`；
> 旋转外层 = 边界角度，内层 inset = 揭开进度，两者可独立打关键帧，这就是剪映「线性蒙版」的可旋转直线。

### 8.6 用我们现有素材的版本

我们的 6 条是室内胸像，做「同帧多画面」有两个可用变体：

| 变体 | 做法 | 观感 |
|---|---|---|
| **同帧多产品** | 6 条素材各取一段，5 条叠在同一帧，每条用线性蒙版错拍扫入 | 像「货架同时陈列」，适合合集收尾 |
| **主体 + 背景错位** | 下层原片 + 上层抠人（带白描边），下层用线性蒙版旋转扫过 | 样片 C 配方的等价物，最稳 |

注意：我们素材机位相近，5 层如果都全屏会显得「重影」，建议**每层加一点错位/缩放**（如 1.0 / 1.06 / 1.12），或做成**分栏**（左半 / 右半 / 中间）再叠加，边界才有意义。
