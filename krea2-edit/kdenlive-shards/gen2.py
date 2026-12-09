import os, subprocess
from PIL import Image, ImageDraw, ImageFont

A = '/root/video-make/krea2-edit/multiframe-stack/assets'
S = '/root/video-make/krea2-edit/sticker-relay/assets'
OUT = '/root/video-make/krea2-edit/kdenlive-shards'
SUBS = f'{OUT}/subs'
os.makedirs(SUBS, exist_ok=True)

W, H, FPS = 720, 1280, 30
TOTAL = 20 * FPS
SRC = {'a_serum.mp4': (832, 1108), 'b_tote.mp4': (832, 1108), 'c_grind.mp4': (720, 1280),
       'd_prada.mp4': (720, 1280), 'e_gummy.mp4': (832, 1108), 'f_griddle.mp4': (720, 1280)}

def cover(path):
    w, h = SRC.get(os.path.basename(path), (W, H))
    k = max(W / w, H / h)
    nw, nh = round(w * k), round(h * k)
    return f'{(W - nw)//2} {(H - nh)//2} {nw} {nh} 1'

def kf(pairs):
    return ';'.join(f'{int(round(f))}={v}' for f, v in pairs)

producers, playlists, tracks, comps = [], [], [], []

def prod(pid, path, length, service='avformat-novalidate'):
    producers.append(f'''  <producer id="{pid}" in="0" out="{length-1}">
    <property name="resource">{path}</property>
    <property name="mlt_service">{service}</property>
    <property name="video_index">0</property>
    <property name="audio_index">-1</property>
    <property name="length">{length}</property>
  </producer>''')

def affine(fid, first, last, rect):
    return f'''    <filter id="{fid}" in="{first}" out="{last}">
      <property name="mlt_service">affine</property>
      <property name="transition.fill">1</property>
      <property name="transition.distort">1</property>
      <property name="transition.rect">{rect}</property>
    </filter>'''

def spot(fid, first, last, px, py, size_kf, tilt, edge=0.008):
    return f'''    <filter id="{fid}" in="{first}" out="{last}">
      <property name="mlt_service">frei0r.alphaspot</property>
      <property name="0">0.0</property>
      <property name="1">{px}</property>
      <property name="2">{py}</property>
      <property name="3">{size_kf}</property>
      <property name="4">2.0</property>
      <property name="5">{tilt}</property>
      <property name="6">{edge}</property>
    </filter>'''

def add_track(name, entries, first, last, rect, extra=''):
    """entries: list of (producer_id, in, out) or ('blank', n)"""
    lines = [f'  <playlist id="pl_{name}">']
    for e in entries:
        if e[0] == 'blank':
            lines.append(f'    <blank length="{e[1]}"/>')
        else:
            lines.append(f'    <entry producer="{e[0]}" in="{e[1]}" out="{e[2]}"/>')
    lines.append(affine(f'af_{name}', first, last, rect))
    if extra:
        lines.append(extra)
    lines.append('  </playlist>')
    playlists.append('\n'.join(lines))
    idx = len(tracks) + 1
    tracks.append(f'    <track producer="pl_{name}"/>')
    comps.append(f'''    <transition id="cx_{name}" in="0" out="{TOTAL-1}">
      <property name="mlt_service">composite</property>
      <property name="a_track">0</property>
      <property name="b_track">{idx}</property>
      <property name="distort">0</property>
    </transition>''')

# ---------------- base ----------------
prod('p_serum', f'{A}/a_serum.mp4', 450)
prod('p_serum2', f'{A}/a_serum.mp4', 450)
prod('p_grid', f'{A}/f_griddle.mp4', 220)
playlists.append(f'''  <playlist id="pl_base">
    <entry producer="p_serum" in="90" out="449"/>
    <entry producer="p_serum2" in="222" out="281"/>
    <entry producer="p_grid" in="15" out="194"/>
    {affine('af_base', 0, TOTAL-1, cover(f'{A}/a_serum.mp4'))}
  </playlist>''')

# ---------------- shards ----------------
SH = [
    ('s1', 'c_grind.mp4', 105, 2.0,  8.6, 0.45, [(2.0,0.02),(3.2,0.50),(8.3,0.50),(8.6,0.02)], 0.36),
    ('s2', 'd_prada.mp4', 120, 3.2, 12.0, 0.50, [(3.2,0.02),(4.4,0.46),(8.6,0.46),(9.1,3.00),(12.0,3.00)], 0.74),
    ('s3', 'b_tote.mp4',  180, 4.4,  8.6, 0.52, [(4.4,0.02),(5.6,0.44),(8.3,0.44),(8.6,0.02)], 0.64),
    ('s4', 'e_gummy.mp4', 150, 14.6, 18.2, 0.55, [(14.6,0.02),(15.8,0.48),(17.9,0.48),(18.2,0.02)], 0.30),
    ('s5', 'd_prada.mp4', 210, 15.6, 18.2, 0.50, [(15.6,0.02),(16.7,0.44),(17.9,0.44),(18.2,0.02)], 0.68),
    ('s6', 'c_grind.mp4', 195, 16.6, 18.2, 0.45, [(16.6,0.02),(17.6,0.46),(17.9,0.46),(18.2,0.02)], 0.40),
]
for name, fn, min_, start, end, px, sizes, tilt in SH:
    pid = f'p_{name}'
    prod(pid, f'{A}/{fn}', 480)
    f0, f1 = int(round(start*FPS)), int(round(end*FPS))
    sizes_kf = kf([(t*FPS - f0, v) for t, v in sizes])
    add_track(name, [('blank', f0), (pid, min_, min_ + (f1-f0) - 1)], f0, f1-1,
              cover(f'{A}/{fn}'), spot(f'sp_{name}', f0, f1-1, px, 0.5, sizes_kf, tilt))

# ---------------- keyed-object fly-ins (抠像主体) ----------------
def sticker(name, webm, start, dur, hold=0.62, side='right'):
    """小型抠像主体：从屏下冲入 → 悬浮停留 → 飞出画面（对应剪映 由小冲入 / 换位飞出）"""
    pid = f'p_{name}'
    prod(pid, webm, 90)
    f0 = int(round(start*FPS))
    total = int(round(dur*FPS))
    f1 = f0 + total
    hw, hh = int(W*hold), int(H*hold)
    hx = (W - hw - 36) if side == 'right' else 36
    hy = int(H - hh - 120)
    sw, sh = int(W*0.34), int(H*0.34)
    sx = int(W/2 - sw/2)
    outx, outy = (W + 80), (int(hy - H*0.5))
    rect = kf([(0, f'{sx} {H+60} {sw} {sh} 1'),
               (0.55*FPS, f'{sx} {int(H*0.34)} {sw} {sh} 1'),
               (1.10*FPS, f'{hx} {hy} {hw} {hh} 1'),
               (total - 0.75*FPS, f'{hx} {hy} {hw} {hh} 1'),
               (total - 0.05*FPS, f'{outx} {outy} {int(hw*0.55)} {int(hh*0.55)} 1')])
    add_track(name, [('blank', f0), (pid, 0, total-1)], f0, f1-1, rect)

sticker('stick1', f'{S}/sub2.webm', 1.5, 2.9, side='left')
sticker('stick2', f'{S}/sub4.webm', 12.3, 2.9, side='right')

# ---------------- subtitles ----------------
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
LINES = [
    ('sub1', '同一天 · 六个场景', 2.3, 4.6),
    ('sub2', '画面一块一块拼进来', 4.7, 8.2),
    ('sub3', '同一帧里同时存在', 8.4, 11.6),
    ('sub4', '抠像主体自己飞进来', 12.4, 15.2),
    ('sub5', '节拍对齐 · 切点不落地', 15.8, 18.0),
    ('sub6', '你 pick 哪个？', 18.4, 19.7),
]
for sid, text, t0, t1 in LINES:
    p = f'{SUBS}/{sid}.png'
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype(FONT, 50)
    tw = d.textlength(text, font=f)
    d.text(((W - tw) / 2, 1044), text, font=f, fill=(255, 255, 255, 255),
           stroke_width=5, stroke_fill=(0, 0, 0, 255))
    im.save(p)
    pid = f'p_{sid}'
    producers.append(f'''  <producer id="{pid}" in="0" out="59">
    <property name="resource">{p}</property>
    <property name="mlt_service">qimage</property>
    <property name="ttl">1</property>
    <property name="length">60</property>
  </producer>''')
    f0, f1 = int(round(t0*FPS)), int(round(t1*FPS))
    add_track(sid, [('blank', f0), (pid, 0, f1-f0-1)], f0, f1-1, f'0 0 {W} {H} 1')

xml = f'''<?xml version="1.0" encoding="utf-8"?>
<mlt LC_NUMERIC="C" version="7.22.0" title="shards2" root="{A}">
  <profile description="vertical 720x1280 30" width="{W}" height="{H}" progressive="1"
           sample_aspect_num="1" sample_aspect_den="1" display_aspect_num="9" display_aspect_den="16"
           frame_rate_num="{FPS}" frame_rate_den="1" colorspace="709"/>
{chr(10).join(producers)}
{chr(10).join(playlists)}
  <tractor id="tractor0" in="0" out="{TOTAL-1}">
    <track producer="pl_base"/>
{chr(10).join(tracks)}
{chr(10).join(comps)}
  </tractor>
</mlt>
'''
open(f'{OUT}/shards2.mlt', 'w').write(xml)
print('ok', len(xml))