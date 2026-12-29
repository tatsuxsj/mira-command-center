#!/usr/bin/env python3
"""
Turn a COLMAP sparse point cloud (points.ply, or points3D.txt) into a 3D-Gaussian-Splatting
PLY that any splat renderer loads: each point becomes one small isotropic gaussian.

This is the STAND-IN that proves the renderer, alignment and hotspot path before a trained
splat exists. It is sparse by nature (tens of thousands of points, not millions) and is
labelled as such in the UI through the splat count.

  python tools/points_to_splat.py capture/splat/exterior/colmap/points.ply public/splats/exterior.ply \
      --transform data/transforms/exterior.json --radius 0.04 --min-track 3
"""
import argparse
import json
import math
import struct
import sys
from pathlib import Path

import numpy as np
from plyfile import PlyData, PlyElement

SH_C0 = 0.28209479177387814


def read_colmap_ply(path: Path):
    ply = PlyData.read(str(path))
    v = ply["vertex"].data
    xyz = np.stack([v["x"], v["y"], v["z"]], axis=1).astype(np.float64)
    rgb = np.stack([v["red"], v["green"], v["blue"]], axis=1).astype(np.float64) / 255.0
    return xyz, rgb, None


def read_points3d_txt(path: Path, min_track: int):
    xyz, rgb, err = [], [], []
    for line in path.read_text().splitlines():
        if not line or line.startswith("#"):
            continue
        parts = line.split()
        track_len = (len(parts) - 8) // 2
        if track_len < min_track:
            continue
        xyz.append([float(parts[1]), float(parts[2]), float(parts[3])])
        rgb.append([int(parts[4]) / 255, int(parts[5]) / 255, int(parts[6]) / 255])
        err.append(float(parts[7]))
    return np.array(xyz), np.array(rgb), np.array(err)


def write_gaussian_ply(path: Path, xyz, rgb, scale_log, opacity_logit):
    n = len(xyz)
    dtype = [("x", "f4"), ("y", "f4"), ("z", "f4"), ("nx", "f4"), ("ny", "f4"), ("nz", "f4"),
             ("f_dc_0", "f4"), ("f_dc_1", "f4"), ("f_dc_2", "f4"), ("opacity", "f4"),
             ("scale_0", "f4"), ("scale_1", "f4"), ("scale_2", "f4"),
             ("rot_0", "f4"), ("rot_1", "f4"), ("rot_2", "f4"), ("rot_3", "f4")]
    arr = np.zeros(n, dtype=dtype)
    arr["x"], arr["y"], arr["z"] = xyz[:, 0], xyz[:, 1], xyz[:, 2]
    dc = (rgb - 0.5) / SH_C0
    arr["f_dc_0"], arr["f_dc_1"], arr["f_dc_2"] = dc[:, 0], dc[:, 1], dc[:, 2]
    arr["opacity"] = opacity_logit
    arr["scale_0"] = arr["scale_1"] = arr["scale_2"] = scale_log
    arr["rot_0"] = 1.0
    PlyData([PlyElement.describe(arr, "vertex")], text=False, byte_order="<").write(str(path))


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("dst")
    ap.add_argument("--transform", help="alignment JSON from align_room.py; by default only its scale is used, to size the gaussians in metres, and the points stay in the reconstruction frame because the renderer applies rooms.json's transform")
    ap.add_argument("--bake", action="store_true", help="also apply the transform to the points (then rooms.json must hold the identity)")
    ap.add_argument("--radius", type=float, default=0.04, help="gaussian radius in output units (metres)")
    ap.add_argument("--opacity", type=float, default=0.85)
    ap.add_argument("--min-track", type=int, default=3, help="points3D.txt only: minimum track length")
    ap.add_argument("--max-error", type=float, default=2.0, help="points3D.txt only: drop points with reprojection error above")
    args = ap.parse_args()

    src = Path(args.src)
    if src.suffix == ".txt":
        xyz, rgb, err = read_points3d_txt(src, args.min_track)
        keep = err <= args.max_error
        xyz, rgb = xyz[keep], rgb[keep]
    else:
        xyz, rgb, _ = read_colmap_ply(src)

    s = 1.0
    if args.transform:
        m = np.array(json.load(open(args.transform))["transform"], dtype=np.float64).reshape(4, 4).T  # column-major → row-major
        s = np.cbrt(abs(np.linalg.det(m[:3, :3])))  # units per metre
        if args.bake:
            hom = np.concatenate([xyz, np.ones((len(xyz), 1))], axis=1)
            xyz = (hom @ m.T)[:, :3]

    # trim outliers: keep points within 3 MAD of the centroid per axis
    med = np.median(xyz, axis=0)
    mad = np.median(np.abs(xyz - med), axis=0) + 1e-9
    keep = np.all(np.abs(xyz - med) < 6 * mad, axis=1)
    xyz, rgb = xyz[keep], rgb[keep]

    # radius is given in metres; without --bake the file stays in reconstruction units
    scale_log = math.log(args.radius if args.bake else args.radius / s)
    opacity_logit = math.log(args.opacity / (1 - args.opacity))
    Path(args.dst).parent.mkdir(parents=True, exist_ok=True)
    write_gaussian_ply(Path(args.dst), xyz, rgb, scale_log, opacity_logit)
    print(f"wrote {len(xyz)} gaussians (radius {args.radius} m, {'baked' if args.bake else 'reconstruction frame'}, scale ×{s:.3f}) → {args.dst}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
