#!/usr/bin/env python3
"""
Structure-from-Motion for one room dataset with pycolmap (bundled COLMAP, CPU SIFT).

  tools/.venv/bin/python tools/colmap_pipeline.py capture/splat/exterior [--overlap 20] [--fresh]

Expects <dataset>/images/<camera-group>/*.jpg; one folder per lens or clip so intrinsics are
shared inside a folder. Produces <dataset>/colmap/{database.db, sparse/0 (bin+txt), points.ply}.

Why pycolmap and not the Homebrew `colmap` binary: COLMAP 4.2's CPU matcher aborts inside
faiss on this machine (see DECISIONS.md). pycolmap 3.11 matches with FLANN and works.
"""
import argparse
import json
import sys
import time
from pathlib import Path

import pycolmap


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("dataset")
    ap.add_argument("--overlap", type=int, default=20)
    ap.add_argument("--max-image-size", type=int, default=1600)
    ap.add_argument("--max-features", type=int, default=6000)
    ap.add_argument("--fresh", action="store_true", help="delete an existing database first")
    ap.add_argument("--matcher", choices=["sequential", "exhaustive"], default="sequential", help="exhaustive links stills to clips and clip to clip; n² pairs, fine up to ~500 images on CPU")
    ap.add_argument("--single-camera-per-folder", action="store_true", default=True)
    ap.add_argument("--one-camera", action="store_true", help="treat every image as the same camera (one lens, one zoom)")
    args = ap.parse_args()

    ds = Path(args.dataset)
    images = ds / "images"
    out = ds / "colmap"
    out.mkdir(parents=True, exist_ok=True)
    db = out / "database.db"
    if args.fresh and db.exists():
        db.unlink()
    sparse = out / "sparse"
    sparse.mkdir(exist_ok=True)
    n_images = len(list(images.rglob("*.jpg")))
    t0 = time.time()
    log = lambda *a: print(f"[{time.time() - t0:7.1f}s]", *a, flush=True)

    log(f"features: {n_images} images")
    pycolmap.extract_features(
        database_path=str(db),
        image_path=str(images),
        camera_mode=pycolmap.CameraMode.SINGLE if args.one_camera else pycolmap.CameraMode.PER_FOLDER,
        camera_model="OPENCV",
        reader_options=pycolmap.ImageReaderOptions(),
        sift_options=pycolmap.SiftExtractionOptions(max_image_size=args.max_image_size, max_num_features=args.max_features),
        device=pycolmap.Device.cpu,
    )

    if args.matcher == "exhaustive":
        log("matching: exhaustive")
        pycolmap.match_exhaustive(database_path=str(db), device=pycolmap.Device.cpu)
    else:
        log(f"matching: sequential, overlap {args.overlap}, quadratic")
        pycolmap.match_sequential(
            database_path=str(db),
            matching_options=pycolmap.SequentialMatchingOptions(overlap=args.overlap, quadratic_overlap=True, loop_detection=False),
            device=pycolmap.Device.cpu,
        )

    log("mapping")
    opts = pycolmap.IncrementalPipelineOptions()
    opts.ba_global_function_tolerance = 1e-5
    recs = pycolmap.incremental_mapping(database_path=str(db), image_path=str(images), output_path=str(sparse), options=opts)
    if not recs:
        log("no reconstruction produced")
        return 1
    # the dict keys do not match the sparse/<n> folder names pycolmap writes, so every model is
    # re-read from disk and written out as text next to its own binary files
    per_dir = {d.name: pycolmap.Reconstruction(str(d)) for d in sorted(sparse.iterdir()) if d.is_dir()}
    for name, rec in per_dir.items():
        rec.write_text(str(sparse / name))
        rec.export_PLY(str(out / f"points-{name}.ply"))
    best_i, best = max(per_dir.items(), key=lambda kv: kv[1].num_reg_images())
    log(f"models: {len(per_dir)}; best = sparse/{best_i}: {best.num_reg_images()}/{n_images} images, {best.num_points3D()} points, mean reproj err {best.compute_mean_reprojection_error():.2f}px")
    best.export_PLY(str(out / "points.ply"))
    summary = {
        "images": n_images,
        "registered": best.num_reg_images(),
        "points": best.num_points3D(),
        "mean_reprojection_error_px": round(best.compute_mean_reprojection_error(), 3),
        "mean_track_length": round(best.compute_mean_track_length(), 2),
        "models": {k: v.num_reg_images() for k, v in per_dir.items()},
        "best": f"sparse/{best_i}",
        "seconds": round(time.time() - t0),
    }
    (out / "summary.json").write_text(json.dumps(summary, indent=1))
    log("done", json.dumps(summary))
    return 0


if __name__ == "__main__":
    sys.exit(main())
