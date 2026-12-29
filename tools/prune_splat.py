#!/usr/bin/env python3
"""
Clean a trained Gaussian-splat PLY for the browser: drop sky floaters and near-invisible
gaussians, optionally strip higher-order spherical harmonics, keep the file in the
reconstruction frame (rooms.json carries the alignment).

  python tools/prune_splat.py capture/splat/brush/front_exports/export_12000.ply public/splats/front.ply \
      --transform data/transforms/front.json --max-size 1.5 --min-opacity 0.04 --zmax 9 --radius 40

Filters (metres, converted to reconstruction units through the transform's scale):
  --max-size      largest axis of a gaussian; sky and fog splats are metres across
  --min-opacity   after sigmoid
  --zmax/--zmin   height above the ground plane of the aligned frame
  --radius        plan distance from the house centre of the aligned frame
  --keep-sh       keep f_rest_* (view-dependent colour); default strips to SH0 (RGB), ~4× smaller
"""
import argparse
import json
import sys

import numpy as np
from plyfile import PlyData, PlyElement


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("dst")
    ap.add_argument("--transform", help="alignment JSON (align_room.py); needed for metre-based filters")
    ap.add_argument("--max-size", type=float, default=1.5)
    ap.add_argument("--min-opacity", type=float, default=0.04)
    ap.add_argument("--zmin", type=float, default=-1.5)
    ap.add_argument("--zmax", type=float, default=9.0)
    ap.add_argument("--radius", type=float, default=40.0)
    ap.add_argument("--keep-sh", action="store_true")
    ap.add_argument("--max-aspect", type=float, default=0, help="drop needle gaussians whose longest/shortest axis exceeds this (0 = off); single-direction walks grow streaks")
    ap.add_argument("--max-count", type=int, default=0, help="after filtering, keep only the N most opaque gaussians (0 = all)")
    args = ap.parse_args()

    ply = PlyData.read(args.src)
    v = ply["vertex"].data
    n0 = len(v)
    xyz = np.stack([v["x"], v["y"], v["z"]], 1).astype(np.float64)
    scales = np.exp(np.stack([v["scale_0"], v["scale_1"], v["scale_2"]], 1).astype(np.float64))
    opacity = 1 / (1 + np.exp(-v["opacity"].astype(np.float64)))

    units_per_m = 1.0
    keep = np.ones(n0, dtype=bool)
    if args.transform:
        M = np.array(json.load(open(args.transform))["transform"], dtype=np.float64).reshape(4, 4).T
        units_per_m = float(np.cbrt(abs(np.linalg.det(M[:3, :3]))))
        hom = np.concatenate([xyz, np.ones((n0, 1))], 1)
        house = (hom @ M.T)[:, :3]
        keep &= (house[:, 2] >= args.zmin) & (house[:, 2] <= args.zmax)
        cx, cy = 10.0, 7.5
        keep &= np.hypot(house[:, 0] - cx, house[:, 1] - cy) <= args.radius
    keep &= scales.max(axis=1) * units_per_m <= args.max_size
    keep &= opacity >= args.min_opacity
    if args.max_aspect:
        keep &= scales.max(axis=1) / np.maximum(scales.min(axis=1), 1e-6) <= args.max_aspect
    if args.max_count and keep.sum() > args.max_count:
        idx = np.flatnonzero(keep)
        order = np.argsort(-opacity[idx])[: args.max_count]
        keep = np.zeros(n0, dtype=bool)
        keep[idx[order]] = True

    names = [p.name for p in ply["vertex"].properties]
    if not args.keep_sh:
        names = [n for n in names if not n.startswith("f_rest_")]
    out = np.zeros(int(keep.sum()), dtype=[(n, "f4") for n in names])
    for n in names:
        out[n] = v[n][keep]
    PlyData([PlyElement.describe(out, "vertex")], text=False, byte_order="<").write(args.dst)
    import os

    print(f"{n0:,} → {int(keep.sum()):,} gaussians ({keep.mean():.0%} kept), {len(names)} props, {os.path.getsize(args.dst) / 1e6:.0f} MB → {args.dst}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
