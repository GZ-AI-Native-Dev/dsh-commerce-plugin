#!/usr/bin/env python3
"""Cut the salient object out of one video frame with rembg.

usage: cutout.py <video> <seconds> <out.png> [--crop x0,y0,x1,y1] [--model u2net]
"""
import argparse
import subprocess
import sys
import tempfile

from PIL import Image
from rembg import new_session, remove


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("t", type=float)
    ap.add_argument("out")
    ap.add_argument("--crop", help="x0,y0,x1,y1 in source pixels; run matting on the crop only")
    ap.add_argument("--model", default="u2net")
    a = ap.parse_args()
    with tempfile.NamedTemporaryFile(suffix=".png") as tmp:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(a.t), "-i", a.video, "-frames:v", "1", tmp.name], check=True)
        img = Image.open(tmp.name).convert("RGB")
    box = tuple(int(v) for v in a.crop.split(",")) if a.crop else None
    work = img.crop(box) if box else img
    cut = remove(work, session=new_session(a.model), post_process_mask=True)
    if box:
        full = Image.new("RGBA", img.size, (0, 0, 0, 0))
        full.paste(cut, box[:2])
        cut = full
    cut.save(a.out)
    bbox = cut.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()
    print(a.out, cut.size, "bbox", bbox)


if __name__ == "__main__":
    sys.exit(main())
