import os
from PIL import Image, ImageDraw, ImageFont

A = '/root/video-make/krea2-edit/multiframe-stack/assets'
G = '/root/video-make/krea2-edit/kdenlive-shards/gen'
S = '/root/video-make/krea2-edit/sticker-relay/assets'
OUT = '/root/video-make/krea2-edit/kdenlive-shards'
SUBS = f'{OUT}/subs'
os.makedirs(SUBS, exist_ok=True)

W, H, FPS = 720, 1280, 30
TOTAL = 20 * FPS
F = lambda t: int(round(t * FPS))

SRC = {'a_serum.mp4': (832, 1108), 'b_tote.mp4': (832, 1108), 'c_grind.mp4': (720, 1280),
       'd_prada.mp4': (720, 1280), 'e_gummy.mp4': (832, 1108), 'f_griddle.mp4': (720, 1280),
       'bg_street.mp4': (720, 1280), 'bg_city.mp4': (720, 1280)}

def cover(path):
    w, h = SRC.get(os.path.basename(path), (W, H))
    k = max(W / w, H / h)
    nw, nh = round(w * k), round(h * k)
    return f'{(W - nw)//2} {(H - nh)//2} {nw} {nh} 1'

def ease_out(pairs, steps=6):
    out = []
    for i in range(len(pairs) - 1):
        (t0, v0), (t1, v1) = pairs[i], pairs[i + 1]
        out.append((t0, v0))
        if isinstance(v0, (int, float)) and isinstance(v1, (int, float)) and v1 != v0:
            for s in range(1, steps):
                k = s / steps
                e = 1 - (1 - k) ** 3
                out.append((t0 + (t1 - t0) * k, round(v0 + (v1 - v0) * e, 4)))
    out.append(pairs[-1])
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

# ---------- 背景：街景/城市互切（hidden cut），再回到我们的素材 ----------
prod('p_street', f'{G}/bg_street.mp4', 150)
prod('p_city', f'{G}/bg_city.mp4', 150)
# 实拍底：720x1280（bg + griddle 同组）
playlists.append(f'''  <playlist id="pl_bg">
    <entry producer="p_street" in="0" out="29"/>
    <entry producer="p_city" in="0" out="35"/>
    <entry producer="p_street" in="60" out="119"/>
    <entry producer="p_city" in="80" out="259"/>
    <blank length="240"/>
    {affine('af_bg', 0, TOTAL-1, f'0 0 {W} {H} 1')}
  </playlist>''')
# 12-14s：精华（832x1108）
prod('p_serum2', f'{A}/a_serum.mp4', 450)
playlists.append(f'''  <playlist id="pl_ser">
    <blank length="360"/>
    <entry producer="p_serum2" in="222" out="281"/>
    <blank length="180"/>
    {affine('af_ser', 360, 419, cover(f'{A}/a_serum.mp4'))}
  </playlist>''')
tracks.append('    <track producer="pl_ser"/>')
comps.append(f'''    <transition id="cx_ser" in="0" out="{TOTAL-1}">
      <property name="mlt_service">composite</property><property name="a_track">0</property><property name="b_track">1</property>
      <property name="distort">0</property>
    </transition>''')
# 14-20s：煎盘
prod('p_grid', f'{A}/f_griddle.mp4', 220)
playlists.append(f'''  <playlist id="pl_grid">
    <blank length="420"/>
    <entry producer="p_grid" in="15" out="194"/>
    {affine('af_grid', 420, TOTAL-1, f'0 0 {W} {H} 1')}
  </playlist>''')
tracks.append('    <track producer="pl_grid"/>')
comps.append(f'''    <transition id="cx_grid" in="0" out="{TOTAL-1}">
      <property name="mlt_service">composite</property><property name="a_track">0</property><property name="b_track">2</property>
      <property name="distort">0</property>
    </transition>''')

# ---------- 相机（wan3 生成 + 抠像 + 挖镜头孔 + 烘焙动画） ----------
prod('p_cam', f'{G}/cam_gen.webm', 145)
track_xml('cam', [('blank', 0), ('p_cam', 0, 143)], [], f'0 0 {W} {H} 1')

# ---------- 蒙版 shards ----------
SH = [
    ('s1', 'c_grind.mp4', 105, 4.4,  9.0, 0.45, [(4.4, 0.02), (5.6, 0.50)], [(8.6, 0.50), (9.0, 0.02)], 0.36),
    ('s2', 'd_prada.mp4', 120, 5.6, 12.0, 0.50, [(5.6, 0.02), (6.8, 0.46)], [(8.6, 0.46), (9.2, 3.0)], 0.74),
    ('s3', 'b_tote.mp4',  180, 6.8,  9.0, 0.52, [(6.8, 0.02), (8.0, 0.44)], [(8.6, 0.44), (9.0, 0.02)], 0.64),
    ('s4', 'e_gummy.mp4', 150, 14.6, 18.2, 0.55, [(14.6, 0.02), (15.8, 0.48)], [(17.9, 0.48), (18.2, 0.02)], 0.30),
    ('s5', 'd_prada.mp4', 210, 15.6, 18.2, 0.50, [(15.6, 0.02), (16.8, 0.44)], [(17.9, 0.44), (18.2, 0.02)], 0.68),
    ('s6', 'c_grind.mp4', 195, 16.6, 18.2, 0.45, [(16.6, 0.02), (17.7, 0.46)], [(17.9, 0.46), (18.2, 0.02)], 0.40),
]
for name, fn, min_, start, end, px, up, down, tilt in SH:
    pid = f'p_{name}'
    prod(pid, f'{A}/{fn}', 480)
    f0, f1 = F(start), F(end)
    track_xml(name, [('blank', f0), (pid, min_, min_ + (f1 - f0) - 1)],
              [affine(f'af_{name}', f0, f1 - 1, cover(f'{A}/{fn}')),
               spot(f'sp_{name}', f0, f1 - 1, px, up + down, tilt)])

# ---------- 抠像人物（带白描边） ----------
def sticker(name, webm, start, dur, hold=0.60, side='right'):
    pid = f'p_{name}'
    prod(pid, webm, 90)
    f0, total = F(start), F(dur)
    hw, hh = int(W * hold), int(H * hold)
    hx = (W - hw - 30) if side == 'right' else 30
    hy = int(H * 0.16)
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

sticker('stick1', f'{S}/sticker2.webm', 12.0, 2.9, side='left')

# ---------- 闪白 ----------
flash_png = f'{OUT}/subs/flash.png'
Image.new('RGBA', (W, H), (255, 255, 255, 255)).save(flash_png)
producers.append(f'''  <producer id="p_flash" in="0" out="59">
    <property name="resource">{flash_png}</property><property name="mlt_service">qimage</property>
    <property name="ttl">1</property><property name="length">60</property>
  </producer>''')
hits = [F(4.05), F(12.0), F(18.25)]
lines, cur = [], 0
for h in hits:
    lines.append(f'    <blank length="{h - cur}"/>')
    lines.append(f'    <entry producer="p_flash" in="0" out="4"/>')
    cur = h + 5
playlists.append('  <playlist id="pl_flash">\n' + '\n'.join(lines) + f'''
    {affine('af_flash', 0, TOTAL-1, '0 0 720 1280 0.7')}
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
    ('sub1', '同一个夜晚 · 两座城市', 1.2, 3.4),
    ('sub2', '相机转一圈', 1.8, 2.6),
    ('sub3', '镜头框住主体', 3.6, 4.0),
    ('sub4', '画面一块一块拼进来', 4.8, 8.4),
    ('sub5', '同一帧里同时存在', 8.6, 11.7),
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
    producers.append(f'''  <producer id="{sid}" in="0" out="59">
    <property name="resource">{p}</property><property name="mlt_service">qimage</property>
    <property name="ttl">1</property><property name="length">60</property>
  </producer>''')
    f0, f1 = F(t0), F(t1)
    track_xml(sid, [('blank', f0), (sid, 0, f1 - f0 - 1)], [], f'0 0 {W} {H} 1')

xml = f'''<?xml version="1.0" encoding="utf-8"?>
<mlt LC_NUMERIC="C" version="7.22.0" title="wan3-shards" root="{A}">
  <profile description="vertical 720x1280 30" width="{W}" height="{H}" progressive="1"
           sample_aspect_num="1" sample_aspect_den="1" display_aspect_num="9" display_aspect_den="16"
           frame_rate_num="{FPS}" frame_rate_den="1" colorspace="709"/>
{chr(10).join(producers)}
{chr(10).join(playlists)}
  <tractor id="tractor0" in="0" out="{TOTAL-1}">
    <track producer="pl_bg"/>
{chr(10).join(tracks)}
{chr(10).join(comps)}
  </tractor>
</mlt>
'''
open(f'{OUT}/shards4.mlt', 'w').write(xml)
open(f'{OUT}/wan3-shards.kdenlive', 'w').write(xml)
print('ok', len(xml))