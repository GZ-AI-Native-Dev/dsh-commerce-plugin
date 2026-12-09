import os
from PIL import Image, ImageDraw, ImageFont

A = '/root/video-make/krea2-edit/multiframe-stack/assets'
S = '/root/video-make/krea2-edit/sticker-relay/assets'
OUT = '/root/video-make/krea2-edit/kdenlive-shards'
SUBS = f'{OUT}/subs'
os.makedirs(SUBS, exist_ok=True)

W, H, FPS = 720, 1280, 30
TOTAL = 20 * FPS
F = lambda t: int(round(t * FPS))

SRC = {'a_serum.mp4': (832, 1108), 'b_tote.mp4': (832, 1108), 'c_grind.mp4': (720, 1280),
       'd_prada.mp4': (720, 1280), 'e_gummy.mp4': (832, 1108), 'f_griddle.mp4': (720, 1280)}

def cover(path):
    w, h = SRC.get(os.path.basename(path), (W, H))
    k = max(W / w, H / h)
    nw, nh = round(w * k), round(h * k)
    return f'{(W - nw)//2} {(H - nh)//2} {nw} {nh} 1'

def ease_out(pairs, steps=6):
    """把「三次方缓出」采样成若干关键帧，交给线性插值也能出缓动"""
    out = []
    for i in range(len(pairs) - 1):
        (t0, v0), (t1, v1) = pairs[i], pairs[i + 1]
        out.append((t0, v0))
        if isinstance(v0, (int, float)) and isinstance(v1, (int, float)) and v1 != v0:
            for s in range(1, steps):
                k = s / steps
                e = 1 - (1 - k) ** 3           # cubic-out
                out.append((t0 + (t1 - t0) * k, round(v0 + (v1 - v0) * e, 4)))
    out.append(pairs[-1][1] if False else pairs[-1])
    return out

def kf_str(pairs):
    return ';'.join(f'{F(t)}={v}' for t, v in pairs)

producers, playlists, tracks, comps = [], [], [], []

def prod(pid, path, length, service='avformat-novalidate'):
    producers.append(f'''  <producer id="{pid}" in="0" out="{length-1}">
    <property name="resource">{path}</property>
    <property name="mlt_service">{service}</property>
    <property name="video_index">0</property>
    <property name="audio_index">-1</property>
    <property name="length">{length}</property>
  </producer>''')

def track_xml(name, entries, filters, geom=None):
    lines = [f'  <playlist id="pl_{name}">']
    for e in entries:
        if e[0] == 'blank':
            lines.append(f'    <blank length="{e[1]}"/>')
        else:
            lines.append(f'    <entry producer="{e[0]}" in="{e[1]}" out="{e[2]}"/>')
    lines += filters
    lines.append('  </playlist>')
    playlists.append('\n'.join(lines))
    idx = len(tracks) + 1
    tracks.append(f'    <track producer="pl_{name}"/>')
    g = f'\n      <property name="geometry">{geom}</property>' if geom else ''
    comps.append(f'''    <transition id="cx_{name}" in="0" out="{TOTAL-1}">
      <property name="mlt_service">composite</property>
      <property name="a_track">0</property>
      <property name="b_track">{idx}</property>
      <property name="distort">0</property>{g}
    </transition>''')

def affine(fid, first, last, rect):
    return f'''    <filter id="{fid}" in="{first}" out="{last}">
      <property name="mlt_service">affine</property>
      <property name="transition.fill">1</property>
      <property name="transition.distort">1</property>
      <property name="transition.rect">{rect}</property>
    </filter>'''

def spot(fid, first, last, px, size_pairs, tilt, edge=0.018):
    return f'''    <filter id="{fid}" in="{first}" out="{last}">
      <property name="mlt_service">frei0r.alphaspot</property>
      <property name="0">0.0</property><property name="1">{px}</property><property name="2">0.5</property>
      <property name="3">{kf_str(ease_out(size_pairs))}</property>
      <property name="4">2.0</property><property name="5">{tilt}</property><property name="6">{edge}</property>
    </filter>'''

# ---------- base ----------
prod('p_serum', f'{A}/a_serum.mp4', 450)
prod('p_tote_bg', f'{A}/b_tote.mp4', 480)
prod('p_gummy_bg', f'{A}/e_gummy.mp4', 450)
prod('p_grid', f'{A}/f_griddle.mp4', 220)

# 主底：精华 0-12s，精华 12-14s
playlists.append(f'''  <playlist id="pl_base">
    <entry producer="p_serum" in="90" out="449"/>
    <entry producer="p_serum" in="222" out="281"/>
    <blank length="180"/>
    {affine('af_base', 0, TOTAL-1, cover(f'{A}/a_serum.mp4'))}
  </playlist>''')

# 开场 0-2s：背景在她身后连换三次（切点藏在主体后面）
playlists.append(f'''  <playlist id="pl_open">
    <entry producer="p_serum" in="240" out="254"/>
    <entry producer="p_tote_bg" in="150" out="164"/>
    <entry producer="p_gummy_bg" in="120" out="149"/>
    <blank length="540"/>
    {affine('af_open', 0, 59, cover(f'{A}/a_serum.mp4'))}
  </playlist>''')
tracks.append('    <track producer="pl_open"/>')
comps.append(f'''    <transition id="cx_open" in="0" out="{TOTAL-1}">
      <property name="mlt_service">composite</property>
      <property name="a_track">0</property><property name="b_track">1</property>
      <property name="distort">0</property>
    </transition>''')

# 煎盘 14-20s
playlists.append(f'''  <playlist id="pl_grid">
    <blank length="420"/>
    <entry producer="p_grid" in="15" out="194"/>
    {affine('af_grid_tr', 420, TOTAL-1, cover(f'{A}/f_griddle.mp4'))}
  </playlist>''')
tracks.append('    <track producer="pl_grid"/>')
comps.append(f'''    <transition id="cx_grid" in="0" out="{TOTAL-1}">
      <property name="mlt_service">composite</property>
      <property name="a_track">0</property><property name="b_track">2</property>
      <property name="distort">0</property>
    </transition>''')

# ---------- 蒙版 shards ----------
SH = [
    ('s1', 'c_grind.mp4', 105, 2.0,  8.8, 0.45, [(2.0, 0.02), (3.4, 0.50)], [(8.5, 0.50), (8.8, 0.02)], 0.36),
    ('s2', 'd_prada.mp4', 120, 3.2, 12.0, 0.50, [(3.2, 0.02), (4.6, 0.46)], [(8.6, 0.46), (9.2, 3.0)], 0.74),
    ('s3', 'b_tote.mp4',  180, 4.4,  8.8, 0.52, [(4.4, 0.02), (5.8, 0.44)], [(8.5, 0.44), (8.8, 0.02)], 0.64),
    ('s4', 'e_gummy.mp4', 150, 14.6, 18.2, 0.55, [(14.6, 0.02), (15.8, 0.48)], [(17.9, 0.48), (18.2, 0.02)], 0.30),
    ('s5', 'd_prada.mp4', 210, 15.6, 18.2, 0.50, [(15.6, 0.02), (16.8, 0.44)], [(17.9, 0.44), (18.2, 0.02)], 0.68),
    ('s6', 'c_grind.mp4', 195, 16.6, 18.2, 0.45, [(16.6, 0.02), (17.7, 0.46)], [(17.9, 0.46), (18.2, 0.02)], 0.40),
]
for name, fn, min_, start, end, px, up, down, tilt in SH:
    pid = f'p_{name}'
    prod(pid, f'{A}/{fn}', 480)
    f0, f1 = F(start), F(end)
    sizes = up + down
    track_xml(name, [('blank', f0), (pid, min_, min_ + (f1 - f0) - 1)],
              [affine(f'af_{name}', f0, f1 - 1, cover(f'{A}/{fn}')),
               spot(f'sp_{name}', f0, f1 - 1, px, sizes, tilt)])

# ---------- 抠像主体（带白描边）+ 由小冲入 / 换位飞出 ----------
def sticker(name, webm, start, dur, hold=0.60, side='right'):
    pid = f'p_{name}'
    prod(pid, webm, 90)
    f0, total = F(start), F(dur)
    hw, hh = int(W * hold), int(H * hold)
    hx = (W - hw - 30) if side == 'right' else 30
    hy = int(H * 0.18)
    sw, sh = int(W * 0.30), int(H * 0.30)
    sx = int(W / 2 - sw / 2)
    sw, sh = int(W * 0.46), int(H * 0.46)
    sx = int(W / 2 - sw / 2)
    geom = ';'.join([
        f'0={sx} {int(H * 0.62)} {sw} {sh} 1',
        f'{F(0.30)}={sx} {int(H * 0.46)} {sw} {sh} 1',
        f'{F(0.75)}={hx} {hy} {hw} {hh} 1',
        f'{total - F(0.55)}={hx} {hy} {hw} {hh} 1',
        f'{total - 1}={W + 90} {hy - 120} {int(hw * 0.5)} {int(hh * 0.5)} 1',
    ])
    track_xml(name, [('blank', f0), (pid, 0, total - 1)], [], geom)

sticker('stick1', f'{S}/sticker2.webm', 0.0, 2.9, side='left')


# ---------- 相机：由小冲入 → 镜头框住主体 → 快门闪白 ----------
CAMW = f'{OUT}/cam.webm'
producers.append(f'''  <producer id="p_cam" in="0" out="59">
    <property name="resource">{CAMW}</property>
    <property name="mlt_service">avformat-novalidate</property>
    <property name="video_index">0</property><property name="audio_index">-1</property>
    <property name="length">54</property>
  </producer>''')
c0, c1 = F(12.2), F(14.0)
track_xml('cam', [('blank', c0), ('p_cam', 0, c1-c0-1)], [], f'0 0 {W} {H} 1')

# ---------- 闪白（闪白 5 帧） ----------
flash_png = f'{OUT}/subs/flash.png'
Image.new('RGBA', (W, H), (255, 255, 255, 255)).save(flash_png)
producers.append(f'''  <producer id="p_flash" in="0" out="59">
    <property name="resource">{flash_png}</property>
    <property name="mlt_service">qimage</property><property name="ttl">1</property>
    <property name="length">60</property>
  </producer>''')
hits = [F(8.95), F(12.0), F(13.95), F(18.25)]
lines = []
cur = 0
for h in hits:
    lines.append(f'    <blank length="{h - cur}"/>')
    lines.append(f'    <entry producer="p_flash" in="0" out="4"/>')
    cur = h + 5
playlists.append('  <playlist id="pl_flash">\n' + '\n'.join(lines) + f'''
    {affine('af_flash', 0, TOTAL-1, '0 0 720 1280 0.75')}
  </playlist>''')
tracks.append('    <track producer="pl_flash"/>')
comps.append(f'''    <transition id="cx_flash" in="0" out="{TOTAL-1}">
      <property name="mlt_service">composite</property>
      <property name="a_track">0</property><property name="b_track">{len(tracks)}</property>
      <property name="distort">0</property>
    </transition>''')

# ---------- 字幕 ----------
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
LINES = [
    ('sub1', '同一天 · 六个场景', 2.4, 4.6),
    ('sub2', '画面一块一块拼进来', 4.7, 8.3),
    ('sub3', '同一帧里同时存在', 8.5, 11.7),
    ('sub4', '抠像主体自己飞进来', 12.4, 15.2),
    ('sub5', '节拍对齐 · 切点不落地', 15.9, 18.0),
    ('sub6', '你 pick 哪个？', 18.4, 19.7),
]
for i, (sid, text, t0, t1) in enumerate(LINES):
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
    <property name="resource">{p}</property><property name="mlt_service">qimage</property>
    <property name="ttl">1</property><property name="length">60</property>
  </producer>''')
    f0, f1 = F(t0), F(t1)
    track_xml(sid, [('blank', f0), (pid, 0, f1 - f0 - 1)], [], f'0 0 {W} {H} 1')

xml = f'''<?xml version="1.0" encoding="utf-8"?>
<mlt LC_NUMERIC="C" version="7.22.0" title="kdenlive-shards" root="{A}">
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
open(f'{OUT}/shards3.mlt', 'w').write(xml)
open(f'{OUT}/kdenlive-shards.kdenlive', 'w').write(xml)
print('ok', len(xml))