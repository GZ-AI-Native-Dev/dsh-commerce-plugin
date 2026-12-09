import os, math, shutil, subprocess
from PIL import Image

OUT = '/root/video-make/krea2-edit/kdenlive-shards'
CAM = Image.open(f'{OUT}/gen/camera_gen.png').convert('RGBA')
W, H, FPS, DUR = 720, 1280, 30, 4.8
N = int(DUR * FPS)
LC = (291, 284)     # lens centre in the source image
LR = 200            # lens hole radius

def ease_out(k):
    return 1 - (1 - k) ** 3

seq = f'{OUT}/camseq'
shutil.rmtree(seq, ignore_errors=True); os.makedirs(seq)

for i in range(N):
    p = f'{seq}/{i:04d}.png'
    import os.path as _op
    if _op.exists(p):
        continue
    t = i / FPS
    if t < 0.55:
        k = ease_out(t / 0.55)
        scale = 0.10 + (0.34 - 0.10) * k
        cy = H * 1.10 + (H * 0.62 - H * 1.10) * k
        cx = W * 0.5
        rot = -10 + 10 * k
    elif t < 1.05:
        k = ease_out((t - 0.55) / 0.50)
        scale = 0.34 + (0.60 - 0.34) * k
        cy = H * 0.62 + (H * 0.50 - H * 0.62) * k
        cx = W * 0.5
        rot = 0
    elif t < 1.45:
        k = (t - 1.05) / 0.40
        scale = 0.60
        cy, cx = H * 0.50, W * 0.5
        rot = 360 * k                      # 顺时针转一圈
    else:
        k = ease_out((t - 1.45) / 0.35)
        s0, s1 = 0.60, W / (2 * LR)        # 让镜头圆环正好框满画面
        scale = s0 + (s1 - s0) * k
        cy = H * 0.50 + (H * 0.5 - (H * 0.5 - LC[1] * s1 + 640 - 640)) * 0  # 保持下方计算
        cx = W * 0.5
        rot = 360

    sw, sh = int(CAM.width * scale), int(CAM.height * scale)
    im = CAM.resize((sw, sh), Image.LANCZOS)
    if abs(rot % 360) > 0.5:
        im = im.rotate(-rot, resample=Image.BICUBIC, expand=False)
    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    if t < 4.0:
        px = int(cx - sw / 2)
        py = int(cy - sh / 2)
    else:
        # 镜头中心对准画面中心
        px = int(W / 2 - LC[0] * scale)
        py = int(H / 2 - LC[1] * scale)
    canvas.alpha_composite(im, (px, py)) if (px >= 0 and py >= 0) else None
    if px < 0 or py < 0:
        canvas.alpha_composite(im, (0, 0)) if False else None
        # 手工处理负偏移
        src = im
        ox, oy = -px, -py
        if ox < src.width and oy < src.height:
            crop = src.crop((ox, oy, min(src.width, ox + W), min(src.height, oy + H)))
            canvas.paste(crop, (0, 0), crop)
    canvas.save(p)

subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '30', '-i', f'{seq}/%04d.png',
                '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '4M',
                '-auto-alt-ref', '0', '-g', '1', '-row-mt', '1', f'{OUT}/gen/cam_gen.webm'], check=True)
print('ok', os.path.getsize(f'{OUT}/gen/cam_gen.webm') // 1024, 'KB', N, 'frames')