# Photoreal pipeline

Photos and clips → camera poses → Gaussian splat → cleanup → alignment → browser. Every
step has a command below. Steps marked **GPU** need a training machine; everything else
runs on the Mac in this repo. See CAPTURE-PLAN.md for which rooms have usable material and
what still needs shooting.

```
capture/<room>/*.jpg,*.mp4
   │  tools/extract_frames.py            frames at 0.8 fps, sharpness + duplicate filter, 1600 px
   ▼
capture/splat/<room>/images/<camera>/    one folder per lens or clip (shared intrinsics)
   │  tools/colmap_pipeline.py           pycolmap: SIFT (CPU) → sequential match → mapper
   ▼
capture/splat/<room>/colmap/sparse/0     cameras.txt images.txt points3D.txt  + points.ply
   │  tools/align_room.py                up / scale / origin into house metres → data/transforms/<room>.json
   ├──▶ tools/points_to_splat.py         SPARSE STAND-IN: every SfM point → one small gaussian
   │                                     public/splats/<room>.ply   (works today, looks like a point cloud)
   │
   │  GPU: Brush · Postshot · Nerfstudio splatfacto · OpenSplat        trained splat
   │  SuperSplat                                                       floater cleanup, crop, export
   ▼
public/splats/<room>.ply | .spz          + rooms.json → rooms[].splat = { file, transform }
   │  Spark (@sparkjsdev/spark) in src/scene/HouseSplat.tsx
   ▼
Photoreal mode: perspective pass scissored into the Home panel, hotspots from device anchors
```

## 1 · Frames

```bash
python3 -m venv tools/.venv && tools/.venv/bin/pip install -r tools/requirements.txt
tools/.venv/bin/python tools/extract_frames.py --out capture/splat/exterior/images \
  capture/exterior/*.mp4 capture/backyard/*.mp4 \
  capture/exterior/*.jpg capture/backyard/*.jpg capture/driveway/*.jpg \
  --fps 0.8 --max-edge 1600 --min-sharpness 10 --dup-threshold 8
```

Clips carry a −90° display matrix; the script applies it so frames come out upright. At 0.8
fps a walking clip yields one frame every ~1 m, which is the overlap COLMAP wants. The
exterior set came to 733 images (681 frames from four clips, 52 stills). Afterwards frames
are moved into one folder per clip and stills into `photo_16mm` / `photo_25mm` so COLMAP
shares intrinsics inside a folder (`--ImageReader.single_camera_per_folder 1`).

Interiors: same command per room folder. Stairwells and hallways should come from slow
video only (CAPTURE-PLAN.md § 4).

## 2 · Poses (COLMAP)

```bash
tools/.venv/bin/python tools/colmap_pipeline.py capture/splat/exterior --fresh
```

pycolmap 3.11 (PyPI wheel, bundled COLMAP, CPU SIFT with FLANN matching). The Homebrew
`colmap` 4.2 binary is also installed and `tools/colmap_pipeline.sh` drives it, but its CPU
matcher aborts inside faiss on this machine (D-029), so the Python path is the working one.

Sequential matching with overlap 20 and quadratic overlap follows the walk; exhaustive
matching is n² and not worth it on CPU above ~300 images. The stills are matched in their
own folder order, so put them after the clips they overlap. Output: `colmap/sparse/<best>`
(binary + TXT), `colmap/points.ply` and `colmap/summary.json` with registered images, points
and mean reprojection error; fewer than 70 % registered means the walk broke and the
dataset should be split at the gap.

If the mapper produces several models (sparse/0, sparse/1 …) the clips did not overlap.
Use the largest, or reshoot the join.

## 3 · Alignment into house metres

```bash
tools/.venv/bin/python tools/align_room.py capture/splat/exterior/colmap/sparse/0 \
  --room driveway --camera-height 1.55 --yaw 0 --write data/transforms/exterior.json
```

COLMAP's frame is arbitrary. The script estimates up from the camera orientations (phone
held portrait), sets scale so the median camera height above the 5th-percentile ground is
1.55 m, drops the camera centroid on the room centre from rooms.json and the ground on the
room's floor elevation. Yaw is a parameter: look at the result in Photoreal mode against
the hotspots, pick the angle, re-run. The transform is written as a column-major 4×4 for
`THREE.Matrix4.fromArray`, which is what `rooms[].splat.transform` holds.

Refining anchors: in Photoreal mode, shift-click a point on the splat. The hit is reported
in the badge, the console and the clipboard as `{ room, anchor }` in room-local metres,
ready to paste into `rooms.json` → `devices[].anchor`. The same tool checks alignment: shift-
click a doorway or a wall corner and compare with the schematic's footprint.

Multi-room: align each room's reconstruction separately, then nudge with the same yaw/offset
arguments until adjoining doorways meet. A shared origin falls out because every room is
aligned to the same rooms.json frame.

## 4 · Stand-in splat (no GPU)

```bash
tools/.venv/bin/python tools/points_to_splat.py capture/splat/exterior/colmap/sparse/0/points3D.txt \
  public/splats/exterior.ply --transform data/transforms/exterior.json --radius 0.05 --min-track 3
```

Writes a standard 3DGS PLY where each SfM point is a small isotropic gaussian, in the
reconstruction's own frame; the renderer applies `rooms[].splat.transform`, so a trained
file from the same COLMAP model drops in without conversion. (`--bake` applies the transform
to the points instead, for viewers that cannot; rooms.json must then hold the identity.) It
loads in Spark like any trained splat, so the renderer, alignment, scissored camera pass and hotspot
anchors are all exercised before training. The UI labels anything under 200 k splats
"sparse stand-in".

## 5 · Training (**GPU**, run on the training machine)

The Mac has no CUDA; Nerfstudio's gsplat and Postshot need it. Options, best first for this
project:

**Brush** (Rust, wgpu on Metal; this is what ran on the M4, see § Results)
```bash
brew install rust                                   # 1.88+
git clone --depth 1 https://github.com/ArthurBrussee/brush ~/workspace/tools/brush
(cd ~/workspace/tools/brush && cargo build --release -p brush-cli)     # ~10 min
tools/brush_dataset.sh capture/splat/exterior 1 capture/splat/brush/front   # images/ + sparse/0 layout
~/workspace/tools/brush/target/release/brush-cli capture/splat/brush/front \
    --total-train-iters 12000 --max-resolution 1200 --export-every 4000
# → capture/splat/brush/front_exports/export_NNNNN.ply, in the COLMAP frame
```
About 8 steps/s on an M4 at 1200 px: 12 000 steps in 25 minutes for 141 frames. The export
keeps SH degree 3 and every floater; run it through `tools/prune_splat.py` (below) before
serving. The alignment JSON from § 3 applies unchanged.

Quality note from the first run: with default growth the front model reached 5 M gaussians
by step 12 000 and grew needle-shaped splats along the walking direction, which read as
streaks from any viewpoint off the camera path. The 4 000-step export (1.2 M) was coherent.
For a single-pass walk, cap growth: `--max-splats 1200000 --growth-stop-iter 5000` and let
the remaining steps refine; `--max-aspect 6` in the pruner removes the needles that remain.

**Postshot** (Windows, NVIDIA): File → Import → the COLMAP folder; Splat3 profile, 30 k
steps; Export → PLY. Same frame, same alignment JSON.

**Nerfstudio** (Linux/NVIDIA):
```bash
ns-process-data images --data capture/splat/exterior/images --output-dir ns/exterior --skip-colmap \
  --colmap-model-path capture/splat/exterior/colmap/sparse/0
ns-train splatfacto-big --data ns/exterior --max-num-iterations 30000
ns-export gaussian-splat --load-config outputs/.../config.yml --output-dir ns/exterior/export
```
Nerfstudio re-centres and re-scales the scene (`dataparser_transforms.json`); apply its
inverse before the § 3 transform, or re-run `align_room.py` on the exported model.

**Scaniverse / Polycam** (phone, for reshoots): capture in-app, export PLY/SPZ, then align
with `align_room.py --yaw` by eye since there is no COLMAP model. Scaniverse's SPZ loads in
Spark directly.

## 5b · Prune and viewpoints (no GPU)

```bash
tools/.venv/bin/python tools/prune_splat.py capture/splat/brush/front_exports/export_12000.ply public/splats/front.ply \
    --transform data/transforms/front.json --max-size 1.5 --min-opacity 0.04 --zmax 9 --radius 40
tools/.venv/bin/python tools/export_views.py capture/splat/exterior/colmap/sparse/1 \
    --transform data/transforms/front.json --count 6 --write data/views/front.json
```

`prune_splat.py` drops sky and fog gaussians (anything over 1.5 m across, under 4 % opacity,
above 9 m or far from the house) and strips the view-dependent SH bands, which cut the first
export from 293 MB to 58 MB with 84 % of the gaussians kept. `export_views.py` picks capture
poses spread along the walk and writes them in house metres; copied into
`rooms[].splat.views`, they are where the Photoreal camera starts and what "next view"
cycles through. A splat looks right from where it was photographed and like fog from
anywhere else, so the viewer never starts from an invented angle.

## 6 · Cleanup

Open the trained PLY in SuperSplat (https://superspl.at/editor), delete floaters and sky
with the sphere/box selection, crop to the lot, export **compressed PLY** or **SPZ**
(5–10× smaller). Save to `public/splats/<room>.ply|spz` and keep the file name in
rooms.json. Lights-off counterparts, when they exist, go in as `<room>-off.spz` for the
cross-fade (CAPTURE-PLAN.md § 4); until then Photoreal uses emissive glow at light anchors.

## 7 · Browser

`src/scene/HouseSplat.tsx` loads every `rooms[].splat`, applies the transform, and renders
with Spark in a second pass: perspective camera, scissored to the Home panel's scene slot,
drawn after the orthographic main scene. Hotspots are `rooms[].devices[].anchor` (room-local
metres) projected through that camera into `scene/anchors.ts`; the panel draws them as DOM
buttons that call the Home adapter. Frame the whole set from the loaded splats' bounds, or a
room from its footprint. `splat.status` in the store drives the placeholder, loading and
badge states.

### Google Photorealistic 3D Tiles, evaluated

What it offers: a textured mesh of the whole neighbourhood streamed as 3D Tiles, loadable
with `3d-tiles-renderer` (`GoogleCloudAuthPlugin`) into the same three.js scene and
perspective pass as the splat. It would give the exterior context the splat cannot: the
street, neighbours, terrain.

Costs and constraints: a Google Maps Platform key with billing (Map Tiles API, priced per
root-tile request; a single-house view is a few thousand requests a day of orbit), mandatory
on-screen attribution, textures at roughly 0.5–1 m with smeared facades at house scale,
no control over the time of day or season, and the tiles are georeferenced so the house
needs a lat/long and heading to register against rooms.json. Rendering both at once means
masking the tiles where the splat is, or they z-fight through it.

Decision (D-030): defer. For a single house the splat carries the exterior; tiles add
neighbourhood context at the cost of a billed API, attribution in the HUD and a lower
quality band around the one thing the user looks at. Revisit if a "street" or "route home"
scene is wanted for the Vehicle widget, where the neighbourhood is the subject.

## Status

| Step | Exterior | Interiors |
|---|---|---|
| Frames | 733 images in `capture/splat/exterior/images` (681 clip frames, 52 stills) | not run |
| COLMAP | 6 models; two usable (below), 953 s on the M4 CPU | not run |
| Alignment | `data/transforms/backyard.json`, `data/transforms/front.json` | – |
| Stand-in splat | `public/splats/backyard.ply` (98 048), `public/splats/front.ply` (54 628), reconstruction frame, 0.1 m gaussians | – |
| Trained splat | **both trained with Brush on the M4**: backyard 273 frames → `public/splats/backyard.ply`; front 141 frames → `public/splats/front.ply`; each pruned to 500 k gaussians, 28 MB | – |
| Viewpoints | `data/views/front.json`, `data/views/backyard.json` → rooms.json | – |
| Hotspots | backyard light, driveway light (anchors unrefined) | – |

### Trained splats (2026-12-29)

| Model | Frames | Steps | Export | Served | What it shows |
|---|---|---|---|---|---|
| backyard | 273 | 12 000, `--max-splats 1500000` | 1.5 M, 354 MB | 0.5 M, 28 MB | deck stairs and railing, leaf-covered yard, stepping-stone path along the fence, rear wall base (`docs/screens/m5-photoreal-backyard*.png`) |
| front v1 | 141 | 12 000, default growth | 5.0 M, 1.2 GB | superseded | siding, windows, utility box, gravel; needle streaks off the camera path |
| front v2 | 141 | 12 000, `--max-splats 1200000 --growth-stop-iter 5000` | 1.2 M, 283 MB | not served | capped growth still produced needles along the walk: 53 % of gaussians failed the aspect filter. The wall is seen from one straight pass of thin, motion-blurred frames, and no training setting fixes that |
| **front, served** | 141 | **4 000 (v1 export)** | 1.24 M, 293 MB | 0.5 M, 28 MB | the most coherent of the three: siding, windows, utility box, gravel. Early stop before over-densification |

Photoreal starts each model at a capture viewpoint (`rooms[].splat.views`) and cycles them
with "next view". Off-path angles still show thin coverage: these are single walking passes,
not orbits. The backyard, walked twice from different lines, trains clean; the side wall,
walked once at arm's length, keeps streaks whatever the growth settings. That is the capture
lesson for the street facade pass: two passes at different distances, slower, phone level.

### Results of the 2026-12-28 exterior run (sparse)

| Model | Source | Registered | Points | Reproj. error | What it is |
|---|---|---|---|---|---|
| sparse/0 | both backyard clips (103045, 103545) | 273 of 502 frames | 99 049 | 0.40 px | the lawn and patio: 90 % of points lie within one plane, z −0.1…0.1 m after alignment. No wall, no rear facade |
| sparse/1 | front clip (102459) | 141 of 172 frames | 59 811 | 0.52 px | driveway and front ground, z −0.7…0.8 m. Low features only |
| sparse/2–5 | fragments of the same clips | 37, 12, 10, 2 | – | – | discarded |
| stills | 52 photos, two lenses | 0 | – | – | **none registered**: different intrinsics from the clips and too few overlapping frames to seed their own model |
| clip 123040 | 7 frames | 0 | – | – | too short |

Alignment: ground-plane RANSAC gives up; the phone's own orientation was off by
14.6° (backyard) and 8.3° (front), which is why the first attempt looked tilted.
Scale from a 1.55 m median camera height: ×1.11 and ×1.80 COLMAP units per metre.
Yaw and plan offset are still the defaults (camera centroid on the room centre); refine with
`--yaw` once a wall or the driveway edge is identifiable in the splat.

**What this says about the capture.** The sparse clouds under-represent what the frames hold:
the front clip walks along the side of the house with the siding, windows and porch in view,
but SIFT finds nothing stable on white siding, so the point cloud shows gravel and trim.
Training does not have that limit; the Brush run on the same poses reconstructs the wall,
windows and utility box (docs/screens/m5-photoreal.png). The ground registered best because
it is textured and continuous. For a facade splat the reshoot in
CAPTURE-PLAN.md § 4 stands, with two additions: hold the phone level at the facade (not
down at the path), and shoot the stills with the same lens as the video, or not at all.
Scaniverse on-device would sidestep all of this for the exterior.
