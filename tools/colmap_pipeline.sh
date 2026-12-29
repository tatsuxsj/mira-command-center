#!/usr/bin/env bash
# Structure-from-Motion for one room dataset with COLMAP 4.2 (CPU SIFT; the Homebrew build has no GPU support).
#
#   tools/colmap_pipeline.sh capture/splat/exterior
#
# Expects <dataset>/images/<camera-group>/*.jpg (one folder per lens or clip, so intrinsics are
# shared inside a folder). Produces <dataset>/colmap/{database.db,sparse/0,points.ply,undistorted/}.
# The sparse/0 model + images are what Brush, Postshot, Nerfstudio (ns-process-data --skip-colmap)
# and OpenSplat all accept.
set -euo pipefail
DS="${1:?dataset dir}"
IMG="$DS/images"
OUT="$DS/colmap"
mkdir -p "$OUT/sparse"
THREADS="${THREADS:-$(sysctl -n hw.logicalcpu)}"

echo "== feature extraction ($(find "$IMG" -name '*.jpg' | wc -l | tr -d ' ') images, $THREADS threads)"
colmap feature_extractor \
  --database_path "$OUT/database.db" \
  --image_path "$IMG" \
  --ImageReader.camera_model OPENCV \
  --ImageReader.single_camera_per_folder 1 \
  --FeatureExtraction.num_threads "$THREADS" --FeatureExtraction.use_gpu 0 \
  --FeatureExtraction.max_image_size 1600 \
  --SiftExtraction.max_num_features 6000

echo "== matching"
# Sequential matching follows the walk inside each clip; exhaustive would be n² on CPU.
# Overlap 20 at ~0.8 fps spans ~25 s of walking; quadratic overlap adds longer-range pairs.
# Loop detection is off: COLMAP 4.2's faiss vocab-tree path aborts on this build.
colmap sequential_matcher \
  --database_path "$OUT/database.db" \
  --FeatureMatching.num_threads "$THREADS" --FeatureMatching.use_gpu 0 \
  --SequentialMatching.overlap 20 \
  --SequentialMatching.quadratic_overlap 1 \
  --SequentialMatching.loop_detection 0

echo "== mapping"
colmap mapper \
  --database_path "$OUT/database.db" \
  --image_path "$IMG" \
  --output_path "$OUT/sparse" \
  --Mapper.num_threads "$THREADS" \
  --Mapper.ba_global_function_tolerance 1e-5

echo "== export"
BEST=$(ls -d "$OUT"/sparse/*/ | head -1)
colmap model_converter --input_path "$BEST" --output_path "$OUT/points.ply" --output_type PLY
colmap model_converter --input_path "$BEST" --output_path "$BEST" --output_type TXT
colmap model_analyzer --path "$BEST" 2>&1 | tail -12
echo "== done: $BEST"
