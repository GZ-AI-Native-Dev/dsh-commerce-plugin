import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

SRC = '/root/video-make/krea2-edit/kdenlive-shards/gen/cam_green.png'
DST = '/root/video-make/krea2-edit/kdenlive-shards/gen/camera_gen.png'

im = Image.open(SRC).convert('RGB')
a = np.array(im).astype(np.float32) / 255.0
r, g, b = a[..., 0], a[..., 1], a[..., 2]

# green key: hue window + saturation
green = (g > 0.35) & (g > r * 1.35) & (g > b * 1.35)
body = ~green
body = ndimage.binary_opening(body, np.ones((3, 3)))
body = ndimage.binary_fill_holes(body)

# despill: 压掉边缘绿色溢光
m = np.clip(g - np.maximum(r, b), 0, 1)
r = np.clip(r + m * 0.6, 0, 1)
b = np.clip(b + m * 0.6, 0, 1)

alpha = body.astype(np.float32)
alpha = ndimage.uniform_filter(alpha, 2)
alpha = np.clip((alpha - 0.25) / 0.5, 0, 1)

# 裁到主体
ys, xs = np.nonzero(body)
y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
pad = 6
x0, y0 = max(0, x0 - pad), max(0, y0 - pad)
x1, y1 = min(a.shape[1], x1 + pad), min(a.shape[0], y1 + pad)
box = (x0, y0, x1, y1)

# 镜头：主体内最大暗色连通域
dark = (a[..., 2] < 0.30) & (a[..., 1] < 0.30) & body
lab, n = ndimage.label(dark)
if n:
    sizes = np.bincount(lab.ravel()); sizes[0] = 0
    idx = sizes.argmax()
    lens = lab == idx
    cys, cxs = ndimage.center_of_mass(lens)
    radius = float(np.sqrt(lens.sum() / np.pi))
else:
    cys, cxs, radius = None, None, 0

out = np.dstack([r, g, b, alpha])
img = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8), 'RGBA').crop(box)

# 镜头中心映射到裁剪后的坐标
lc = (cxs - x0, cys - y0) if cxs is not None else None

if lc and radius > 30:
    w, h = img.size
    hole = Image.new('L', (w, h), 0)
    from PIL import ImageDraw
    hd = ImageDraw.Draw(hole)
    rr = radius * 0.86
    hd.ellipse([lc[0] - rr, lc[1] - rr, lc[0] + rr, lc[1] + rr], fill=255)
    hole = hole.filter(ImageFilter.GaussianBlur(2))
    al = img.split()[3]
    al = Image.composite(Image.new('L', (w, h), 0), al, hole)
    img.putalpha(al)
    print('lens hole', lc, round(rr))

img.save(DST)
print('saved', DST, img.size, 'lens abs center', lc, 'radius', round(radius))

# 预览
bg = Image.new('RGBA', img.size, (40, 60, 90, 255))
bg.alpha_composite(img)
bg.convert('RGB').resize((640, int(640 * img.size[1] / img.size[0]))).save('/tmp/opencode/camgen_keyed.jpg', quality=90)