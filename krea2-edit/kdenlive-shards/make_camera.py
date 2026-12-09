from PIL import Image, ImageDraw, ImageFilter
import math, random

W, H = 1000, 760
S = 2  # supersample
w, h = W * S, H * S
img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

BODY = (34, 35, 38, 255)
BODY_LO = (22, 23, 25, 255)
TOP = (58, 59, 63, 255)
GRIP = (28, 29, 31, 255)

def rr(box, r, fill, outline=None, width=1):
    d.rounded_rectangle([box[0]*S, box[1]*S, box[2]*S, box[3]*S], radius=r*S, fill=fill, outline=outline, width=width*S)

# ---- body ----
rr((90, 200, 930, 640), 40, BODY)
rr((90, 200, 930, 300), 40, TOP)
rr((60, 175, 300, 620), 46, GRIP)              # grip
d.rectangle([300*S, 200*S, 900*S, 640*S], fill=BODY)

# ---- pentaprism hump ----
rr((360, 120, 640, 215), 26, BODY)
rr((392, 96, 608, 150), 18, TOP)

# ---- top dial + shutter ----
rr((690, 130, 800, 205), 30, (44, 45, 48, 255))
d.ellipse([706*S, 145*S, 786*S, 200*S], outline=(80, 81, 86, 255), width=3*S)
rr((600, 150, 676, 205), 16, (70, 71, 76, 255))

# ---- viewfinder / buttons ----
rr((150, 150, 250, 200), 14, (40, 41, 44, 255))
d.ellipse([700*S, 230*S, 780*S, 300*S], fill=(26, 27, 29, 255), outline=(70, 71, 76, 255), width=2*S)
d.ellipse([718*S, 248*S, 762*S, 282*S], fill=(46, 47, 52, 255))

# ---- lens mount ----
cx, cy = 470, 420
R_OUT, R_MID, R_IN, R_GLASS = 168, 150, 128, 118
d.ellipse([(cx-R_OUT)*S, (cy-R_OUT)*S, (cx+R_OUT)*S, (cy+R_OUT)*S], fill=(46, 47, 51, 255), outline=(88, 89, 94, 255), width=3*S)
d.ellipse([(cx-R_MID)*S, (cy-R_MID)*S, (cx+R_MID)*S, (cy+R_MID)*S], fill=(150, 152, 158, 255))
d.ellipse([(cx-R_MID+10)*S, (cy-R_MID+10)*S, (cx+R_MID-10)*S, (cy+R_MID-10)*S], fill=(96, 98, 103, 255))
d.ellipse([(cx-R_IN)*S, (cy-R_IN)*S, (cx+R_IN)*S, (cy+R_IN)*S], fill=(24, 25, 27, 255))
d.ellipse([(cx-R_GLASS)*S, (cy-R_GLASS)*S, (cx+R_GLASS)*S, (cy+R_GLASS)*S], fill=(30, 34, 40, 255), outline=(18, 19, 21, 255), width=2*S)

# lens ring screws + red index
for a in range(0, 360, 45):
    x = cx + math.cos(math.radians(a)) * (R_MID - 5)
    y = cy + math.sin(math.radians(a)) * (R_MID - 5)
    d.ellipse([(x-5)*S, (y-5)*S, (x+5)*S, (y+5)*S], fill=(120, 122, 128, 255))
d.ellipse([(cx-8)*S, (cy-R_OUT+8)*S, (cx+8)*S, (cy-R_OUT+22)*S], fill=(190, 40, 40, 255))

# inner contact pins arc
for a in range(120, 380, 12):
    x = cx + math.cos(math.radians(a)) * (R_IN - 12)
    y = cy + math.sin(math.radians(a)) * (R_IN - 12)
    d.ellipse([(x-3)*S, (y-3)*S, (x+3)*S, (y+3)*S], fill=(150, 150, 156, 255))

# ---- details ----
d.text((760*S, 300*S), "EOS", fill=(200, 200, 206, 255), font_size=44*S)
rr((760, 360, 866, 404), 8, (40, 41, 44, 255))
d.text((772*S, 366*S), "R6", fill=(235, 235, 240, 255), font_size=34*S)
rr((150, 470, 205, 560), 10, (26, 27, 29, 255))
d.ellipse([160*S, 495*S, 195*S, 545*S], fill=(36, 37, 40, 255))

# ---- texture noise on body ----
noise = Image.effect_noise((w, h), 26).convert('L')
body_a = img.split()[3].point(lambda v: 255 if v > 40 else 0)
tex_a = noise.point(lambda v: int(v * 0.10))
tex_a = Image.composite(tex_a, Image.new('L', (w, h), 0), body_a)
tex = Image.new('RGBA', (w, h), (255, 255, 255, 0))
tex.putalpha(tex_a)
img = Image.alpha_composite(img, tex)

# ---- carve the lens hole (transparent) ----
hole = Image.new('L', (w, h), 0)
hd = ImageDraw.Draw(hole)
hd.ellipse([(cx-R_GLASS+6)*S, (cy-R_GLASS+6)*S, (cx+R_GLASS-6)*S, (cy+R_GLASS-6)*S], fill=255)
hole = hole.filter(ImageFilter.GaussianBlur(1.2*S))
a = img.split()[3]
a = Image.composite(Image.new('L', (w, h), 0), a, hole)
img.putalpha(a)

img = img.resize((W, H), Image.LANCZOS)
img.save('/root/video-make/krea2-edit/kdenlive-shards/camera.png')
print('saved', img.size, 'hole center', (cx//S, cy//S), 'r', R_GLASS//S)

# preview on a colour
from PIL import Image as I
bg = I.new('RGBA', (W, H), (40, 90, 140, 255))
bg.alpha_composite(img)
bg.convert('RGB').resize((600, 456)).save('/tmp/opencode/cam_preview.jpg', quality=92)