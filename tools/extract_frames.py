#!/usr/bin/env python3
"""
Extract training frames from capture videos for Gaussian-splat reconstruction.

  python tools/extract_frames.py --out capture/splat/exterior/images \
      capture/exterior/*.mp4 capture/backyard/*.mp4 --fps 2 --max-edge 1600 --min-sharpness 12

- honours the clip's rotation metadata (phone clips are stored sideways)
- samples at --fps frames per second of video
- drops frames whose Laplacian-variance sharpness is below --min-sharpness
- drops near-duplicates of the previous kept frame (difference hash)
- resizes so the long edge is --max-edge px (COLMAP and training want ~1.6k, not 4k)
- writes <clipstem>_<index>.jpg and a frames.json manifest beside the images

Also copies still photos given on the command line (jpg) through the same resize so one
folder holds the whole dataset.
"""
import argparse
import json
import sys
from pathlib import Path

import av  # PyAV
from PIL import Image, ImageFilter, ImageOps


def sharpness(img: Image.Image) -> float:
    g = img.convert("L").resize((480, int(480 * img.height / img.width)))
    edges = g.filter(ImageFilter.FIND_EDGES)
    hist = edges.histogram()
    n = sum(hist)
    mean = sum(i * c for i, c in enumerate(hist)) / n
    var = sum(((i - mean) ** 2) * c for i, c in enumerate(hist)) / n
    return var ** 0.5


def dhash(img: Image.Image) -> int:
    g = img.convert("L").resize((9, 8))
    px = list(g.getdata())
    bits = 0
    for r in range(8):
        for c in range(8):
            bits = (bits << 1) | (1 if px[r * 9 + c] > px[r * 9 + c + 1] else 0)
    return bits


def hamming(a: int, b: int) -> int:
    return bin(a ^ b).count("1")


def fit(img: Image.Image, max_edge: int) -> Image.Image:
    w, h = img.size
    s = max_edge / max(w, h)
    if s >= 1:
        return img
    return img.resize((round(w * s), round(h * s)), Image.LANCZOS)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("inputs", nargs="+")
    ap.add_argument("--out", required=True)
    ap.add_argument("--fps", type=float, default=2.0)
    ap.add_argument("--max-edge", type=int, default=1600)
    ap.add_argument("--min-sharpness", type=float, default=12.0)
    ap.add_argument("--dup-threshold", type=int, default=6, help="dhash distance below which a frame is a duplicate")
    args = ap.parse_args()

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    manifest = []
    kept = dropped_blur = dropped_dup = 0

    for src in args.inputs:
        p = Path(src)
        if p.suffix.lower() in (".jpg", ".jpeg", ".png"):
            img = ImageOps.exif_transpose(Image.open(p))
            img = fit(img, args.max_edge)
            name = f"{p.stem}.jpg"
            img.save(out / name, quality=92)
            manifest.append({"file": name, "source": str(p), "kind": "photo", "sharpness": round(sharpness(img), 1)})
            kept += 1
            continue

        container = av.open(str(p))
        stream = container.streams.video[0]
        stream.thread_type = "AUTO"
        rotation = 0
        try:
            rotation = int(stream.side_data.get("DISPLAYMATRIX", 0) or 0)  # type: ignore[attr-defined]
        except Exception:
            pass
        # PyAV >= 14 exposes frame.rotation; fall back to the stream display matrix
        step = 1.0 / args.fps
        next_t = 0.0
        last_hash = None
        idx = 0
        for frame in container.decode(stream):
            t = float(frame.time or 0)
            if t + 1e-6 < next_t:
                continue
            next_t = t + step
            img = frame.to_image()
            rot = getattr(frame, "rotation", None)
            rot = rot if rot is not None else rotation
            if rot:
                img = img.rotate(rot, expand=True)  # PIL rotates counter-clockwise; display matrix is clockwise-negative
            img = fit(img, args.max_edge)
            sh = sharpness(img)
            if sh < args.min_sharpness:
                dropped_blur += 1
                continue
            hsh = dhash(img)
            if last_hash is not None and hamming(hsh, last_hash) < args.dup_threshold:
                dropped_dup += 1
                continue
            last_hash = hsh
            name = f"{p.stem}_{idx:04d}.jpg"
            img.save(out / name, quality=92)
            manifest.append({"file": name, "source": str(p), "kind": "frame", "t": round(t, 2), "sharpness": round(sh, 1)})
            kept += 1
            idx += 1
        container.close()

    (out / "frames.json").write_text(json.dumps(manifest, indent=1))
    print(f"kept {kept}  dropped blur {dropped_blur}  dropped dup {dropped_dup}  → {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
