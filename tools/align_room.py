#!/usr/bin/env python3
"""
Coarse alignment of a COLMAP reconstruction into house metres (rooms.json frame: metres,
x right, y toward the rear, z up, origin at the front door).

  python tools/align_room.py capture/splat/exterior/colmap/sparse/0 --room exterior \
      --camera-height 1.55 --yaw 0 --write data/transforms/exterior.json

Estimates
  up      normal of the dominant plane in the point cloud (RANSAC), signed toward the cameras.
          The ground is the largest plane in a walk-around capture; the phone's own tilt is
          not trusted (it biased the first attempt by ~8°). Falls back to camera up if the
          plane holds under 25 % of the points.
  scale   so the median camera height above that plane is --camera-height metres
  ground  the fitted plane
  origin  camera centroid placed at the room centre from rooms.json, shifted so the
          lowest points sit at the room's floor elevation
  yaw     --yaw degrees about z; refine by eye in the app, then re-run with the new value

Writes a 16-number column-major 4x4 (three.js Matrix4.fromArray order). Then:
  python tools/points_to_splat.py <sparse>/points3D.txt public/splats/<room>.ply --transform <json>
and point rooms.json → rooms[].splat = { "file": "<room>.ply", "transform": [...] }.
For a trained splat (Brush/Postshot/Nerfstudio export), apply the same JSON with SuperSplat
or pass it to the loader as-is: the transform is a property of the reconstruction, not the file.
"""
import argparse
import json
import math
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


def read_images(path: Path):
    centers, ups = [], []
    lines = [l for l in path.read_text().splitlines() if l and not l.startswith("#")]
    for i in range(0, len(lines), 2):
        p = lines[i].split()
        q = [float(v) for v in p[1:5]]
        t = np.array([float(v) for v in p[5:8]])
        R = qvec2rotmat(q)  # world → camera
        c = -R.T @ t
        up = R.T @ np.array([0.0, -1.0, 0.0])  # camera -y is image up
        centers.append(c)
        ups.append(up)
    return np.array(centers), np.array(ups)


def read_points(path: Path, min_track=3):
    pts = []
    for line in path.read_text().splitlines():
        if not line or line.startswith("#"):
            continue
        p = line.split()
        if (len(p) - 8) // 2 < min_track:
            continue
        pts.append([float(p[1]), float(p[2]), float(p[3])])
    return np.array(pts)


def ransac_plane(pts, iters=600, rel_thresh=0.01, seed=0):
    """Dominant plane. Returns (normal, d, inlier_fraction) with normal·p + d = 0."""
    if len(pts) < 50:
        return np.array([0, 0, 1.0]), 0.0, 0.0
    rng = np.random.default_rng(seed)
    extent = np.percentile(pts, 95, axis=0) - np.percentile(pts, 5, axis=0)
    thresh = rel_thresh * float(np.max(extent))
    best = (None, 0.0, 0)
    n = len(pts)
    for _ in range(iters):
        i = rng.choice(n, 3, replace=False)
        a, b, c = pts[i]
        nrm = np.cross(b - a, c - a)
        norm = np.linalg.norm(nrm)
        if norm < 1e-9:
            continue
        nrm /= norm
        d = -float(nrm @ a)
        inl = int(np.sum(np.abs(pts @ nrm + d) < thresh))
        if inl > best[2]:
            best = (nrm, d, inl)
    nrm, d, inl = best
    # refine with least squares on the inliers
    mask = np.abs(pts @ nrm + d) < thresh
    q = pts[mask]
    centroid = q.mean(axis=0)
    _, _, vt = np.linalg.svd(q - centroid, full_matrices=False)
    nrm = vt[2]
    d = -float(nrm @ centroid)
    return nrm, d, inl / n


def rotation_to(a, b):
    """Rotation matrix taking unit vector a to unit vector b."""
    a = a / np.linalg.norm(a)
    b = b / np.linalg.norm(b)
    v = np.cross(a, b)
    c = float(np.dot(a, b))
    if np.linalg.norm(v) < 1e-9:
        return np.eye(3) if c > 0 else -np.eye(3)
    vx = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + vx + vx @ vx * (1 / (1 + c))


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("sparse", help="COLMAP sparse model dir with images.txt and points3D.txt")
    ap.add_argument("--room", required=True)
    ap.add_argument("--rooms-json", default="data/rooms.json")
    ap.add_argument("--camera-height", type=float, default=1.55)
    ap.add_argument("--yaw", type=float, default=0.0, help="degrees about z, applied last")
    ap.add_argument("--write", help="output transform JSON")
    args = ap.parse_args()

    sp = Path(args.sparse)
    centers, ups = read_images(sp / "images.txt")
    pts = read_points(sp / "points3D.txt")
    rooms = json.load(open(args.rooms_json))
    room = next(r for r in rooms["rooms"] if r["id"] == args.room)
    floor_z = rooms["levels"][room["floor"]]["elevation"]
    cx = room["origin"][0] + np.mean([p[0] for p in room["footprint"]])
    cy = room["origin"][1] + np.mean([p[1] for p in room["footprint"]])

    cam_up = ups.mean(axis=0)
    cam_up /= np.linalg.norm(cam_up)
    # Ground = the largest plane whose normal is within 35° of the cameras' up. A close walk
    # along a facade makes the wall the dominant plane; this rejects it. Up to three planes
    # are peeled off in order of size.
    remaining = pts
    nrm, d, frac = np.array([0, 0, 1.0]), 0.0, 0.0
    extent = float(np.max(np.percentile(pts, 95, axis=0) - np.percentile(pts, 5, axis=0)))
    for _ in range(3):
        n_i, d_i, f_i = ransac_plane(remaining)
        if f_i == 0.0:
            break
        f_total = f_i * len(remaining) / len(pts)
        ang = math.degrees(math.acos(min(1.0, abs(float(n_i @ cam_up)))))
        if ang <= 35:
            nrm, d, frac = n_i, d_i, f_total
            break
        remaining = remaining[np.abs(remaining @ n_i + d_i) >= 0.01 * extent]
    if frac >= 0.25:
        # sign the normal toward the cameras (they are above the ground)
        if np.median(centers @ nrm + d) < 0:
            nrm, d = -nrm, -d
        up = nrm
        method = f"ground plane ({frac:.0%} of points within 1 % of extent)"
    else:
        up = cam_up
        method = f"camera up (plane held only {frac:.0%})"
    tilt = math.degrees(math.acos(float(np.clip(up @ cam_up, -1, 1))))
    R_up = rotation_to(up, np.array([0, 0, 1.0]))
    pts_u = pts @ R_up.T
    cams_u = centers @ R_up.T

    if frac >= 0.25:
        thresh = 0.01 * float(np.max(np.percentile(pts, 95, axis=0) - np.percentile(pts, 5, axis=0)))
        ground = float(np.median(pts_u[np.abs(pts @ nrm + d) < thresh][:, 2]))  # plane inliers, rotated frame
    else:
        ground = float(np.percentile(pts_u[:, 2], 5))
    cam_h = np.median(cams_u[:, 2]) - ground
    scale = args.camera_height / cam_h

    yaw = math.radians(args.yaw)
    R_yaw = np.array([[math.cos(yaw), -math.sin(yaw), 0], [math.sin(yaw), math.cos(yaw), 0], [0, 0, 1]])
    R = R_yaw @ R_up
    cams_r = (centers @ R.T) * scale
    centroid = cams_r.mean(axis=0)
    t = np.array([cx - centroid[0], cy - centroid[1], floor_z - ground * scale])

    M = np.eye(4)
    M[:3, :3] = R * scale
    M[:3, 3] = t
    col_major = M.T.reshape(-1).tolist()
    report = {
        "room": args.room,
        "cameras": int(len(centers)),
        "points": int(len(pts)),
        "scale": float(scale),
        "camera_height_colmap_units": float(cam_h),
        "up_method": method,
        "tilt_vs_camera_up_deg": round(tilt, 1),
        "yaw_deg": args.yaw,
        "transform": col_major,
    }
    print(json.dumps({k: v for k, v in report.items() if k != "transform"}, indent=1))
    if args.write:
        Path(args.write).parent.mkdir(parents=True, exist_ok=True)
        Path(args.write).write_text(json.dumps(report, indent=1))
        print("wrote", args.write)
    return 0


if __name__ == "__main__":
    sys.exit(main())
