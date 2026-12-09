import os, subprocess, math

A = '/root/video-make/krea2-edit/multiframe-stack/assets'
W, H, FPS = 720, 1280, 30
DUR = 20.0
TOTAL = int(DUR * FPS)

def kf(pairs):
    return ';'.join(f'{int(f)}={v}' for f, v in pairs)

def producer(pid, path, length):
    return f'''  <producer id="{pid}" in="0" out="{length-1}">
    <property name="resource">{path}</property>
    <property name="mlt_service">avformat-novalidate</property>
    <property name="video_index">0</property>
    <property name="audio_index">-1</property>
    <property name="length">{length}</property>
  </producer>'''

SRC = {'a_serum.mp4': (832, 1108), 'b_tote.mp4': (832, 1108), 'c_grind.mp4': (720, 1280),
       'd_prada.mp4': (720, 1280), 'e_gummy.mp4': (832, 1108), 'f_griddle.mp4': (720, 1280)}

def cover_rect(path):
    import os
    w, h = SRC.get(os.path.basename(path), (W, H))
    k = max(W / w, H / h)
    nw, nh = round(w * k), round(h * k)
    return f'{(W - nw) // 2} {(H - nh) // 2} {nw} {nh} 1'

def affine(fid, first, last, path=None):
    rect = cover_rect(path) if path else f'0 0 {W} {H} 1'
    return f'''    <filter id="{fid}" in="{first}" out="{last}">
      <property name="mlt_service">affine</property>
      <property name="transition.fill">1</property>
      <property name="transition.distort">1</property>
      <property name="transition.rect">{rect}</property>
      <property name="transition.halign">center</property>
      <property name="transition.valign">middle</property>
    </filter>'''

def spot(fid, first, last, px, py, sizex_kf, sizey, tilt, edge=0.008):
    return f'''    <filter id="{fid}" in="{first}" out="{last}">
      <property name="mlt_service">frei0r.alphaspot</property>
      <property name="0">0.0</property>
      <property name="1">{px}</property>
      <property name="2">{py}</property>
      <property name="3">{sizex_kf}</property>
      <property name="4">{sizey}</property>
      <property name="5">{tilt}</property>
      <property name="6">{edge}</property>
    </filter>'''

# ---------- base track ----------
base = []
# serum 0-12s  (media 3.0s -> frame 90)
base.append(('p_serum', f'{A}/a_serum.mp4', 450, 90, 90 + 359))
# serum2 12-14s (media 7.4s -> frame 222)
base.append(('p_serum2', f'{A}/a_serum.mp4', 450, 222, 222 + 59))
# griddle 14-20s (media 0.5s -> frame 15)
base.append(('p_grid', f'{A}/f_griddle.mp4', 220, 15, 15 + 179))

producers = []
playlists = []
tracks = []
comps = []

# base playlist
base_entries = []
cur = 0
for pid, path, length, i0, i1 in base:
    producers.append(producer(pid, path, length))
    gap = 0
    base_entries.append(f'    <entry producer="{pid}" in="{i0}" out="{i1}"/>')
# base: 三个片段各自铺满（cover），所以拆成三条 playlist 不方便，改成对整条 base 用 fill=1 的通用 affine
playlists.append('  <playlist id="pl_base">\n' + '\n'.join(base_entries) + '\n' + affine('aff_base', 0, TOTAL - 1, f'{A}/a_serum.mp4') + '\n  </playlist>')

# ---------- shards ----------
# (id, path, media_in, start, end, px, py, sizes, tilt)
SH = [
    ('tote',   'b_tote.mp4',  120, 1.5,  8.3, 0.52, 0.50, [(1.5,0.02),(3.0,0.52),(8.0,0.52),(8.3,0.02)], 0.64),
    ('grind',  'c_grind.mp4', 105, 2.7,  8.3, 0.45, 0.50, [(2.7,0.02),(4.2,0.46),(7.9,0.46),(8.3,0.02)], 0.36),
    ('prada',  'd_prada.mp4', 120, 3.9, 12.0, 0.50, 0.50, [(3.9,0.02),(5.4,0.44),(8.2,0.44),(8.8,3.00),(12.0,3.00)], 0.74),
    ('gummy2', 'e_gummy.mp4', 150, 14.5, 18.0, 0.55, 0.50, [(14.5,0.02),(15.8,0.48),(17.2,0.48),(18.0,0.02)], 0.30),
    ('prada2', 'd_prada.mp4', 210, 15.5, 18.0, 0.50, 0.50, [(15.5,0.02),(16.7,0.44),(17.2,0.44),(18.0,0.02)], 0.68),
    ('grind2', 'c_grind.mp4', 195, 16.5, 18.0, 0.45, 0.50, [(16.5,0.02),(17.5,0.46),(17.8,0.46),(18.0,0.02)], 0.40),
]

for i, (sid, fn, min_, start, end, px, py, sizes, tilt) in enumerate(SH):
    pid = f'p_{sid}'
    producers.append(producer(pid, f'{A}/{fn}', 480))
    f0, f1 = int(round(start * FPS)), int(round(end * FPS))
    plen = f1 - f0
    sizes_kf = kf([(int(round(t * FPS)) - f0, v) for t, v in sizes])
    pl = [f'  <playlist id="pl_{sid}">']
    if f0 > 0:
        pl.append(f'    <blank length="{f0}"/>')
    pl.append(f'    <entry producer="{pid}" in="{min_}" out="{min_ + plen - 1}"/>')
    pl.append(affine(f'af_{sid}', f0, f1 - 1, f'{A}/{fn}'))
    pl.append(spot(f'sp_{sid}', f0, f1 - 1, px, py, sizes_kf, 2.0, tilt))
    pl.append('  </playlist>')
    playlists.append('\n'.join(pl))
    tracks.append(f'    <track producer="pl_{sid}"/>')
    comps.append(f'''    <transition id="cx_{sid}" in="0" out="{TOTAL-1}">
      <property name="mlt_service">composite</property>
      <property name="a_track">0</property>
      <property name="b_track">{i+1}</property>
      <property name="distort">0</property>
    </transition>''')

# ---------- titles ----------
def pango(pid, text, size, colour, length):
    return f'''  <producer id="{pid}" in="0" out="{length-1}">
    <property name="mlt_service">pango</property>
    <property name="resource">{text}</property>
    <property name="family">Noto Sans CJK SC</property>
    <property name="size">{size}</property>
    <property name="weight">700</property>
    <property name="fgcolour">{colour}</property>
    <property name="bgcolour">#00000000</property>
    <property name="halign">left</property>
    <property name="valign">top</property>
    <property name="geometry">0%/0%:{W}x{H}</property>
  </producer>'''






xml = f'''<?xml version="1.0" encoding="utf-8"?>
<mlt LC_NUMERIC="C" version="7.22.0" title="shards" root="{A}">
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

open('/root/video-make/krea2-edit/kdenlive-shards/shards.mlt', 'w').write(xml)
print('written', len(xml))