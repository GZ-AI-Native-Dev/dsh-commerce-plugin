#!/usr/bin/env python3
"""Cut the salient subject out of one frame with rembg and crop it to its alpha box.

usage: sticker.py <frame.jpg> <out.png> [--model u2net]
prints one JSON line: {"bbox":[x,y,w,h],"area":<opaque pixel ratio of the whole frame>}
"""
import argparse
import json

import numpy as np
from PIL import Image
from rembg import new_session, remove


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("frame")
    ap.add_argument("out")
    ap.add_argument("--model", default="u2net")
    a = ap.parse_args()
    img = Image.open(a.frame).convert("RGB")
    W, H = img.size
    cut = np.array(remove(img, session=new_session(a.model), post_process_mask=True))
    alpha = cut[..., 3]
    opaque = alpha > 40
    try:
        from scipy import ndimage

        labels, count = ndimage.label(opaque)
        if count > 1:
            sizes = np.bincount(labels.ravel())
            sizes[0] = 0
            keep = sizes >= sizes.max() * 0.03
            opaque = keep[labels]
    except ImportError:
        pass
    rows = np.nonzero(opaque.any(1))[0]
    cols = np.nonzero(opaque.any(0))[0]
    if not len(rows):
        print(json.dumps({"bbox": [0, 0, 0, 0], "area": 0.0}))
        return
    y0, y1, x0, x1 = rows.min(), rows.max() + 1, cols.min(), cols.max() + 1
    x0, y0 = max(0, x0 - 8), max(0, y0 - 8)
    x1, y1 = min(W, x1 + 8), min(H, y1 + 8)
    cut[~opaque, 3] = 0
    piece = cut[y0:y1, x0:x1]
    Image.fromarray(piece).save(a.out)
    area = float(opaque.sum()) / (W * H)
    print(json.dumps({"bbox": [int(x0), int(y0), int(x1 - x0), int(y1 - y0)], "area": round(area, 4)}))


if __name__ == "__main__":
    main()
