from PIL import Image, ImageDraw, ImageFont

W, H = 2200, 1900
BG = (247, 245, 242)
INK = (38, 36, 34)
GREY = (122, 118, 113)
PURPLE = (122, 79, 134)
LINE = (219, 214, 208)
CARD = (255, 255, 255)

FONT_B = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
FONT_R = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"

def f(size, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT_R, size, index=2)

img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)

d.text((48, 38), "BARE ANATOMY 洗发膏 · 15s 中文口播分镜", font=f(50, True), fill=INK)
d.text((50, 104), "9:16 竖屏 · 单人整幅 · 原生对口型 · 无字幕 · 无 BGM · 哈苏中画幅写实", font=f(23), fill=GREY)
d.line([(48, 144), (W - 48, 144)], fill=PURPLE, width=3)

shots = [
    dict(no="01", t="0.0–3.0s", name="包装特写",
         subject="紫色洗发水瓶 + 发膜罐并排静置；瓶在后、罐在前偏右，右侧留白。",
         lens="85mm 微距，f/2.8；平视略低机位。",
         move="固定机位，缓慢推近 3%。",
         cut="硬切；声音提前 0.3s 带入下一镜的水声。",
         line="毛躁打结？试试这罐洗发膏。",
         sfx="室内底噪、瓶身轻碰台面的闷响。"),
    dict(no="02", t="3.0–6.0s", name="膏体质地",
         subject="手指从开盖的罐中挖起珍珠白膏体，拉起柔和尖峰，膏体绵密不滴落。",
         lens="100mm 微距，f/4；45° 俯拍。",
         move="焦点从指尖缓慢转到膏体尖峰。",
         cut="动作匹配：手指方向顺势切到湿发。",
         line="手指一挖，膏体细腻好推开。",
         sfx="膏体黏稠的轻微“啵”声。"),
    dict(no="03", t="6.0–10.0s", name="揉搓泡沫",
         subject="湿发上覆盖绵密泡沫，双手指腹揉搓发丝；双眼微闭、表情放松。",
         lens="50mm，f/2.8；正面略侧，胸口以上。",
         move="手持轻晃，跟随揉搓节奏轻微起伏。",
         cut="泡沫形态匹配，切到冲净后的发丝。",
         line="揉开就是绵密泡沫，冲完顺滑。",
         sfx="细密泡沫声、持续水流声。"),
    dict(no="04", t="10.0–12.5s", name="蓬松柔顺",
         subject="头发已吹干，深棕长发蓬松丰盈、发根有空气感，发丝顺滑亮泽；她侧身用手托起发丝展示蓬松度。",
         lens="85mm，f/2.8；侧前方中景，发丝透光。",
         move="轻微横移，跟随手部托起发丝。",
         cut="视线/动作匹配，切到正面持瓶。",
         line="头发亮得像做了护理。",
         sfx="水珠滴落、发丝摩擦的细声。"),
    dict(no="05", t="12.5–15.0s", name="持瓶收尾",
         subject="正面半身，双手在胸前持洗发水瓶，微笑直视镜头，姿态自然。",
         lens="50mm，f/2.8；平视，半身。",
         move="轻微后拉，留出收尾呼吸感。",
         cut="定格 0.5s 后淡出。",
         line="柔顺有光泽，一罐就够了。",
         sfx="环境声自然收尾，无音乐。"),
]

frames = [
    "frames/f1-package.png",
    "frames/f2-texture.png",
    "frames/f3-lather.png",
    "frames/f4-shine.png",
    "frames/f5-presenter.png",
]

y = 168
ROWH = 310
THUMB_W, THUMB_H = 166, 295
COL1, COL2, COL3 = 250, 900, 1440
COL1_W, COL2_W, COL3_W = 620, 510, 700

def wrap(text, font, width):
    lines, cur = [], ""
    for ch in text:
        if ch == "\n":
            lines.append(cur); cur = ""; continue
        if d.textlength(cur + ch, font=font) <= width or ch in "。，、；：！？）》”":
            cur += ch
        else:
            lines.append(cur); cur = ch
    if cur:
        lines.append(cur)
    return lines

def para(x, yy, caption, body, body_w):
    d.text((x, yy), caption, font=f(17, True), fill=PURPLE)
    ty = yy + 24
    for ln in wrap(body, f(21), body_w):
        d.text((x, ty), ln, font=f(21), fill=INK)
        ty += 29
    return ty

for i, s in enumerate(shots):
    thumb = Image.open(frames[i]).convert("RGB").resize((THUMB_W, THUMB_H), Image.LANCZOS)
    mask = Image.new("L", (THUMB_W, THUMB_H), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, THUMB_W - 1, THUMB_H - 1], radius=10, fill=255)
    img.paste(thumb, (48, y + 12), mask)
    d.rounded_rectangle([48, y + 12, 48 + THUMB_W - 1, y + 12 + THUMB_H - 1], radius=10, outline=LINE, width=2)

    d.text((COL1, y), f"{s['no']}  {s['t']}", font=f(27, True), fill=INK)
    d.text((COL1 + 210, y + 2), s["name"], font=f(23, True), fill=PURPLE)

    yy = y + 46
    para(COL1, yy, "主体 / 动作", s["subject"], COL1_W)
    para(COL2, yy, "镜头 / 运镜", s["lens"] + " " + s["move"], COL2_W)
    para(COL3, yy, "切换 / 台词 / 音效", f"切换：{s['cut']}\n台词：{s['line']}\n音效：{s['sfx']}", COL3_W)

    d.line([(48, y + ROWH - 8), (W - 48, y + ROWH - 8)], fill=LINE, width=1)
    y += ROWH

foot = [
    ("核心空间布局", "浅色浴室 + 右侧自然窗光；浅灰大理石台面。产品占画面左/中，人物在右，保留干净负空间。"),
    ("视线关系", "前两镜商品为绝对主体；3–4 镜人物闭眼或侧脸，不看镜头；第 5 镜直视镜头建立信任。"),
    ("动线与机位", "静物固定 → 手部俯拍 → 头部平视 → 侧后跟拍 → 正面半身；机位由台面高度升到眼平。"),
    ("光影与色彩", "右侧窗光柔和衰减；主色紫 + 暖橘 + 米白；中低调曝光，肤色自然不磨皮；细胶片颗粒。"),
]
bx, by, bw, bh, gap = 48, 1736, 508, 126, 24
for i, (cap, body) in enumerate(foot):
    x = bx + i * (bw + gap)
    d.rounded_rectangle([x, by, x + bw, by + bh], radius=10, fill=CARD, outline=LINE, width=1)
    d.text((x + 18, by + 14), cap, font=f(19, True), fill=PURPLE)
    ty = by + 42
    for ln in wrap(body, f(18), bw - 36):
        d.text((x + 18, ty), ln, font=f(18), fill=INK)
        ty += 25

out = "storyboard-board.png"
img.save(out, optimize=True)
print(out, img.size)