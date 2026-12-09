#!/usr/bin/env python3
"""Build sticker PNGs (cropped to content) + manifest from rembg cutouts.

Each entry: name -> (cutout png in 720x1280 composition space, optional polygon to union into alpha,
optional source frame whose colours are used where the cutout has no colour).
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

CUT = "/tmp/vidanalyze/stitch/cut"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
ITEMS = {
    "anr": (f"{CUT}/anr.png", None),
    "lv": (f"{CUT}/lv_new.png", [(28, 950), (648, 950), (652, 1280), (24, 1280)], f"{CUT}/lv_frame.png"),
    "fan": (f"{CUT}/fan4.png", None),
    "towel": (f"{CUT}/towel_f.png", None),
    "gummy": (f"{CUT}/gummy3.png", None),
    "pad": (f"{CUT}/pad_f.png", None),
}

manifest = {}
for name, spec in ITEMS.items():
    src, poly = spec[0], spec[1]
    im = Image.open(src).convert("RGBA")
    if len(spec) > 2:
        im = Image.open(spec[2]).convert("RGBA")
        im.putalpha(Image.open(src).getchannel("A"))
    a = np.array(im.getchannel("A")).astype(np.float32)
    if poly:
        m = Image.new("L", im.size, 0)
        ImageDraw.Draw(m).polygon(poly, fill=255)
        a = np.maximum(a, ndimage.gaussian_filter(np.array(m, np.float32), 1.5))
    solid = a > 40
    lab, n = ndimage.label(solid)
    sizes = ndimage.sum(solid, lab, range(1, n + 1))
    keep = np.zeros_like(solid)
    for i, sz in enumerate(sizes, 1):
        if sz >= sizes.max() * 0.03:
            keep |= lab == i
    a = a * ndimage.gaussian_filter(keep.astype(np.float32), 0.8)
    arr = np.array(im)
    arr[..., 3] = np.clip(a, 0, 255).astype(np.uint8)
    im = Image.fromarray(arr)
    x0, y0, x1, y1 = im.getchannel("A").point(lambda v: 255 if v > 30 else 0).getbbox()
    pad = 8
    box = (max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad))
    stk = im.crop(box)
    stk.save(os.path.join(OUT, f"stk_{name}.png"), optimize=True)
    manifest[name] = {"x": box[0], "y": box[1], "w": stk.width, "h": stk.height}
    print(name, manifest[name])
json.dump(manifest, open(os.path.join(OUT, "stickers.json"), "w"), indent=1)
