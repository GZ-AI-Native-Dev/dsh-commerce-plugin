#!/usr/bin/env python3
"""Slice an RGBA cutout into irregular shards (wobbly Voronoi) for shatter transitions.

usage: slice_shards.py assets/lantern-sticker.png --out assets/shards/sticker --per 8 --seed 7
writes <out>_<i>.png, <out>.json and <out>.html (ready-to-paste <img> tags)
"""
import argparse
import json
import math
import os

import numpy as np
from PIL import Image
from scipy import ndimage

REF_AREA = 49420


def kmeans(points, k, rng, iters=12):
    seeds = [points[rng.integers(len(points))]]
    while len(seeds) < k:
        d = np.min(((points[:, None, :] - np.array(seeds)[None, :, :]) ** 2).sum(-1), axis=1)
        seeds.append(points[rng.choice(len(points), p=d / d.sum())])
    seeds = np.array(seeds, dtype=np.float32)
    for _ in range(iters):
        d = ((points[:, None, :] - seeds[None, :, :]) ** 2).sum(-1)
        lab = d.argmin(1)
        for s in range(k):
            m = lab == s
            if m.any():
                seeds[s] = points[m].mean(0)
    return seeds


def warp(rng, shape, amp, freq=0.012):
    y, x = np.mgrid[0 : shape[0], 0 : shape[1]].astype(np.float32)
    out = np.zeros(shape, np.float32)
    for _ in range(4):
        fx, fy = rng.uniform(-freq, freq, 2)
        out += np.sin(2 * np.pi * (fx * x + fy * y) + rng.uniform(0, 2 * np.pi))
    return out / 4 * amp


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input")
    ap.add_argument("--out", required=True, help="output prefix")
    ap.add_argument("--per", type=int, default=8, help="shard count for a sticker-sized object")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--tag", default="shard")
    a = ap.parse_args()

    img = Image.open(a.input).convert("RGBA")
    arr = np.array(img)
    H, W = arr.shape[:2]
    alpha = arr[..., 3].astype(np.float32)
    mask = alpha > 40
    lab, n = ndimage.label(mask)
    rng = np.random.default_rng(a.seed)
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)

    shards, tags = [], []
    idx = 0
    for c in sorted(range(1, n + 1), key=lambda i: (-np.nonzero(lab == i)[0].min(), -np.nonzero(lab == i)[1].min())):
        comp = lab == c
        if comp.sum() < 2000:
            continue
        ys, xs = np.nonzero(comp)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        k = int(min(14, max(3, round(a.per * (comp.sum() / REF_AREA) ** 0.3))))
        pts = np.stack([xs, ys], 1).astype(np.float32)
        sub = pts[rng.choice(len(pts), min(len(pts), 6000), replace=False)]
        seeds = kmeans(sub, k, rng)
        amp = 0.07 * max(x1 - x0, y1 - y0)
        wx = warp(rng, (H, W), amp)[y0:y1, x0:x1]
        wy = warp(rng, (H, W), amp)[y0:y1, x0:x1]
        gy, gx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        d = (gx + wx)[..., None] - seeds[:, 0][None, None, :]
        e = (gy + wy)[..., None] - seeds[:, 1][None, None, :]
        region = (d * d + e * e).argmin(2) + 1
        for s in range(1, k + 1):
            m = (region == s) & comp[y0:y1, x0:x1]
            if m.sum() < 150:
                continue
            sh = np.zeros((H, W), np.float32)
            sh[y0:y1, x0:x1] = ndimage.gaussian_filter(m.astype(np.float32), 0.6)
            sy, sx = np.nonzero(sh > 0.25)
            if len(sx) == 0:
                continue
            bx0, by0, bx1, by1 = sx.min(), sy.min(), sx.max() + 1, sy.max() + 1
            out = arr[by0:by1, bx0:bx1].copy()
            out[..., 3] = np.clip(out[..., 3] * sh[by0:by1, bx0:bx1], 0, 255).astype(np.uint8)
            name = f"{os.path.basename(a.out)}_{idx}.png"
            Image.fromarray(out).save(os.path.join(os.path.dirname(os.path.abspath(a.out)), name), optimize=True)
            shards.append({"file": name, "x": int(bx0), "y": int(by0), "w": int(bx1 - bx0), "h": int(by1 - by0), "cx": float(sx.mean()), "cy": float(sy.mean())})
            tags.append(f'<img src="{a.out}_{idx}.png" width="{bx1 - bx0}" height="{by1 - by0}" style="left:{bx0}px;top:{by0}px" data-cx="{sx.mean():.0f}" data-cy="{sy.mean():.0f}" alt="" />')
            idx += 1

    cx = sum(s["cx"] * s["w"] * s["h"] for s in shards) / sum(s["w"] * s["h"] for s in shards)
    cy = sum(s["cy"] * s["w"] * s["h"] for s in shards) / sum(s["w"] * s["h"] for s in shards)
    with open(a.out + ".json", "w") as f:
        json.dump({"image": [W, H], "origin": [round(cx), round(cy)], "shards": shards}, f, indent=1)
    with open(a.out + ".html", "w") as f:
        f.write("\n".join(tags) + "\n")
    print(f"{idx} shards -> {a.out}_*.png  origin=({cx:.0f},{cy:.0f})")


if __name__ == "__main__":
    main()
