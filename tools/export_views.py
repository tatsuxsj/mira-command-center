#!/usr/bin/env python3
"""
Representative capture viewpoints for a reconstruction, in house metres, for the Photoreal
camera. A trained splat looks right from where the photos were taken and like fog from
anywhere else, so the viewer starts at these poses and orbits from them.

  python tools/export_views.py capture/splat/exterior/colmap/sparse/1 --transform data/transforms/front.json \
      --count 6 --write data/views/front.json

Picks `count` cameras spread evenly along the capture order; each view is the camera position
and the point 6 m ahead along its optical axis, both in house metres.
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np


def qvec2rotmat(q):
    w, x, y, z = q
    return np.array([
        [1 - 2 * y * y - 2 * z * z, 2 * x * y - 2 * z * w, 2 * x * z + 2 * y * w],
        [2 * x * y + 2 * z * w, 1 - 2 * x * x - 2 * z * z, 2 * y * z - 2 * x * w],
        [2 * x * z - 2 * y * w, 2 * y * z + 2 * x * w, 1 - 2 * x * x - 2 * y * y],
    ])


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("sparse")
    ap.add_argument("--transform", required=True)
    ap.add_argument("--count", type=int, default=6)
    ap.add_argument("--ahead", type=float, default=6.0, help="metres ahead of the camera for the look-at point")
    ap.add_argument("--write")
    args = ap.parse_args()

    M = np.array(json.load(open(args.transform))["transform"], dtype=np.float64).reshape(4, 4).T
    R_h = M[:3, :3]
    t_h = M[:3, 3]
    s = float(np.cbrt(abs(np.linalg.det(R_h))))

    lines = [l for l in (Path(args.sparse) / "images.txt").read_text().splitlines() if l and not l.startswith("#")]
    cams = []
    for i in range(0, len(lines), 2):
        p = lines[i].split()
        q = [float(x) for x in p[1:5]]
        t = np.array([float(x) for x in p[5:8]])
        name = p[9]
        R = qvec2rotmat(q)
        c = -R.T @ t
        fwd = R.T @ np.array([0, 0, 1.0])  # camera looks down +z in COLMAP
        cams.append((name, c, fwd))
    cams.sort(key=lambda x: x[0])
    idx = np.linspace(0, len(cams) - 1, args.count).round().astype(int)
    views = []
    for i in idx:
        name, c, fwd = cams[i]
        pos = R_h @ c + t_h
        look = R_h @ (c + fwd * (args.ahead / s)) + t_h
        views.append({"image": name, "position": [round(float(v), 3) for v in pos], "lookAt": [round(float(v), 3) for v in look]})
    out = {"source": str(args.sparse), "cameras": len(cams), "views": views}
    print(json.dumps({"cameras": len(cams), "views": [(v["image"], v["position"]) for v in views]}, indent=1))
    if args.write:
        Path(args.write).parent.mkdir(parents=True, exist_ok=True)
        Path(args.write).write_text(json.dumps(out, indent=1))
        print("wrote", args.write)
    return 0


if __name__ == "__main__":
    sys.exit(main())
