#!/usr/bin/env python3
"""片头卡片堆叠：用现有素材帧做出「相片一张张飞入、叠压、最后一张放大接管画面」。
输入 post/cards/src*.png，输出 post/intro/f%04d.png（720x1280, 30fps, 3.2s）。
"""
import glob
import math
import os

from PIL import Image, ImageDraw, ImageFilter

W, H = 720, 1280
FPS = 30
DUR = 3.2
N = int(FPS * DUR)
OUT = os.path.join(os.path.dirname(__file__), "intro")
os.makedirs(OUT, exist_ok=True)
for f in glob.glob(os.path.join(OUT, "*.png")):
    os.remove(f)

srcs = sorted(glob.glob(os.path.join(os.path.dirname(__file__), "cards", "src*.png")))
assert len(srcs) >= 5, srcs

CARD_W, CARD_H = 430, 640
BORDER = 12

# 每张卡的落点：中心偏移 + 旋转角
LAND = [(-95, -300, -8), (75, -170, 6), (-45, -40, -3), (95, 95, 8), (-75, 210, -5), (35, 320, 3)]
APPEAR = [0.18, 0.52, 0.86, 1.20, 1.54, 1.88]  # 飞入起始时刻
FLY = 0.30  # 飞行时长


def load_card(path):
    im = Image.open(path).convert("RGB")
    # 居中裁成 2:3
    tw, th = CARD_W, CARD_H
    r = max(tw / im.width, th / im.height)
    im = im.resize((int(im.width * r) + 1, int(im.height * r) + 1), Image.LANCZOS)
    left = (im.width - tw) // 2
    top = (im.height - th) // 2
    im = im.crop((left, top, left + tw, top + th))
    card = Image.new("RGBA", (tw + BORDER * 2, th + BORDER * 2), (250, 250, 248, 255))
    card.paste(im, (BORDER, BORDER))
    mask = Image.new("L", card.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, card.size[0] - 1, card.size[1] - 1], radius=10, fill=255)
    card.putalpha(mask)
    return card


cards = [load_card(p) for p in srcs]

bg_src = Image.open(srcs[0]).convert("RGB").resize((W, H), Image.LANCZOS)
bg = bg_src.filter(ImageFilter.GaussianBlur(28))
bg = Image.blend(bg, Image.new("RGB", (W, H), (24, 22, 20)), 0.45)


def shadow_layer(card):
    pad = 28
    sh = Image.new("RGBA", (card.width + pad * 2, card.height + pad * 2), (0, 0, 0, 0))
    black = Image.new("RGBA", card.size, (0, 0, 0, 120))
    black.putalpha(card.getchannel("A").point(lambda a: int(a * 0.5)))
    sh.paste(black, (pad, pad), black)
    return sh.filter(ImageFilter.GaussianBlur(12)), pad


def ease_out(x):
    return 1 - (1 - x) ** 3


for frame in range(N):
    t = frame / FPS
    canvas = bg.copy().convert("RGBA")

    placed = []
    for i, card in enumerate(cards):
        start = APPEAR[i]
        p = (t - start) / FLY
        if p <= 0:
            continue
        p = min(1.0, p)
        e = ease_out(p)
        lx, ly, rot_target = LAND[i]
        # 从画面外右下飞入
        sx, sy = lx + 360 * (1 - e), ly + 520 * (1 - e)
        rot = rot_target + 26 * (1 - e)
        scale = 0.86 + 0.14 * e

        w = int(card.width * scale)
        h = int(card.height * scale)
        c = card.resize((w, h), Image.LANCZOS).rotate(rot, expand=True, resample=Image.BICUBIC)
        sh, pad = shadow_layer(c)
        sh = sh.rotate(rot, expand=True, resample=Image.BICUBIC)

        cx, cy = W / 2 + sx, H / 2 + sy
        canvas.alpha_composite(sh, (int(cx - sh.width / 2), int(cy - sh.height / 2)))
        canvas.alpha_composite(c, (int(cx - c.width / 2), int(cy - c.height / 2)))
        placed.append((i, cx, cy))

    # 最后一张卡放大接管画面（2.72s → 3.2s）
    if t >= 2.72:
        k = min(1.0, (t - 2.72) / 0.48)
        k = ease_out(k)
        target = max(W / (cards[-1].width * 0.90), H / (cards[-1].height * 0.90))
        scale = 1.0 + (target / 0.90 - 1.0) * k
        card = cards[-1]
        w, h = int(card.width * scale), int(card.height * scale)
        c = card.resize((w, h), Image.LANCZOS)
        lx, ly, rot = LAND[-1]
        cx = W / 2 + lx * (1 - k)
        cy = H / 2 + ly * (1 - k)
        canvas.alpha_composite(c, (int(cx - w / 2), int(cy - h / 2)))

    canvas.convert("RGB").save(os.path.join(OUT, f"f{frame:04d}.png"))

print(f"rendered {N} frames -> {OUT}")