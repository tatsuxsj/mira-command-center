#!/usr/bin/env bash
# Lay out one COLMAP model the way Brush (and Postshot, Nerfstudio) expect it:
#   <out>/images/...      the dataset's image tree (symlink; image names in images.bin include the subfolder)
#   <out>/sparse/0/       cameras.bin images.bin points3D.bin of the chosen model
#
#   tools/brush_dataset.sh capture/splat/exterior2 0 capture/splat/brush/exterior
#
# Then train (Brush built from github.com/ArthurBrussee/brush, binary brush-cli):
#   ~/workspace/tools/brush/target/release/brush-cli capture/splat/brush/exterior \
#       --total-steps 15000 --max-resolution 1200 --export-every 5000 --export-path capture/splat/brush/exterior/out
#   (flag names: check `brush-cli --help`; the CLI is headless, `--with-viewer` opens the window)
set -euo pipefail
DS="${1:?dataset dir}"; MODEL="${2:?sparse model index}"; OUT="${3:?output dir}"
mkdir -p "$OUT/sparse/0"
ln -sfn "$(cd "$DS/images" && pwd)" "$OUT/images"
cp "$DS/colmap/sparse/$MODEL"/{cameras,images,points3D}.bin "$OUT/sparse/0/"
echo "brush dataset at $OUT: $(ls "$OUT/images" | wc -l | tr -d ' ') image groups, model sparse/$MODEL"
