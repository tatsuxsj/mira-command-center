# CAPTURE-PLAN

Status: triage of the 2026-12-11 capture complete. Nothing is splat-trained yet.
Source photos stay read-only in `~/Downloads/house-photos/`. Keepers are copied to `capture/` (gitignored); `capture/manifest.json` has one record per file with room, flags and EXIF; `capture/contact-sheets/` has the per-room sheets and video frame strips used for this triage.

## 1. What was captured

| | |
|---|---|
| Unique files | 167 photos + 17 videos (184). The 180 loose files at the folder root are byte-identical copies of filed ones; 30 photos are filed under two or three rooms (threshold shots). |
| Camera | Samsung Galaxy A35 5G. 80 frames on the 16 mm-eq ultrawide, 87 on the 25 mm-eq main (30 of those at 50 MP). All JPEG, no RAW. |
| Aspect | Every photo and video was shot in the 21.7:10 "full" aspect, held portrait. Each frame is a tall slice roughly 42° wide by 100° tall (ultrawide) or 32° by 72° (main). |
| Exposure | Lights on everywhere, daylight through windows. ISO 32–320 for 95% of frames; closet and toilet-room frames ran to ISO 400–1600 and are soft. |
| Video | HEVC 30 fps. Fourteen clips at 1080×2336 (same tall slice), three at 4K. 26 minutes total; the two backyard clips alone are 11.5 minutes. |
| Lights-off | None. No photo or clip shows any room with its lights off. The dark half-bath clip is a dark wallpapered room with sconces lit. |
| Time span | 09:02 to 12:25, one morning, low winter sun. Exterior shadows move noticeably between the 09:00 and 12:15 sets. |

The single biggest flaw is the tall-slice aspect. Horizontal overlap between neighbouring frames is poor, so Structure-from-Motion will register photo-only rooms weakly. Rooms that also have a video pass are in much better shape.

## 2. Rooms, coverage and verdict

Photo counts include threshold shots filed under the room. "Attempt" means train a first splat now and expect floaters; "ready" means the data is dense enough for a presentable result.

### Main floor (inferred; confirm)

| Room | Photos | Video | Coverage | Verdict |
|---|---|---|---|---|
| main-kitchen (+ pantry arch) | 23 | 137 s + 44 s + 13 s | Island, range alcove, sink wall, fridge wall all covered from 2–3 standpoints; video adds ceiling and close passes. Dining side only from the table end. | **Ready.** First interior room. Train kitchen + dining as one open-plan volume. |
| dining-room | 10 | shares kitchen clip | All frames from the living-room side looking into the kitchen. Window wall and hallway arch barely seen. | Attempt as part of kitchen volume; reshoot the window/arch side. |
| living-room | 16 | 27 s (fireplace orbit) | Fireplace mass excellent (orbit + video). Sofa and window walls from two standpoints only; mirror wall is one frame. | **Attempt.** Expect floaters at the windows. Reshoot for a clean result. |
| entrance-hallway | 13 | 10 s + pass in office-sj clip | Front door, barn door, lantern, doors along both sides. White walls, little texture, long and narrow. | Attempt. Hallways need the slow video pass described below. |
| laundry-room | 0 inside | 11 s pass (stacked washer/dryer) | Only the barn door from the hallway and a glimpse in the office-sj clip. | **Reshoot.** |
| half-bath | 4 | 11 s + 12 s | Pedestal sink, toilet, mirror, sconce; dark wallpaper, mirror shows the photographer. | Attempt (low priority). Small room; mirrors will leave holes. |
| office-sj | 4 | 84 s (starts here, walks to kitchen) | Desk, chair, window, fan from the doorway side; video circles the desk. | Attempt. |
| office-james | 7 | pass in office-sj clip | Bed wall and art from the shared-bath door and the hallway door; nothing from the window side. | Attempt (one-sided). Reshoot orbit for quality. |
| shared-bathroom | 9 | pass | Vanity, tub, cabinet, both doors. Mirrors and glossy tile. Toilet nook frame rejected (ISO 1250). | Attempt (low priority). |
| master-bedroom | 8 (50 MP) | 15 s + 11 s + 27 s | Bed wall, chair corner, dresser wall; 27 s clip walks bedroom → bathroom → closet. | **Attempt, likely good.** |
| master-bathroom | 11 (6 kept) | end of 27 s clip | Vanity, mirrors, shower from two standpoints. All four closet frames rejected (ISO 400–1600, blur). Toilet room one soft frame. | Attempt vanity/shower; **reshoot closet and toilet room.** |

### Downstairs, walkout level at the rear (inferred)

| Room | Photos | Video | Coverage | Verdict |
|---|---|---|---|---|
| downstairs-stairwell | 6 (3 are kitchen-side arch) | 116 s (descends stairs, then entertainment room, hallway, kitchenette) | Two frames up the stairs from the bottom, lantern landing; the clip is the real coverage. | **Attempt** from clip frames. Stairwells need the vertical video pass below. |
| entertainment-room | 12 (7 distinct; 5 near-dups) | clip t=18–55 s | Sofa wall, desk corner, fan from three standpoints. | Attempt, probably fine with clip frames. |
| downstairs-kitchen | 7 | clip t=62–113 s | Appliance close-ups (sink, range, microwave, fridge, washer). Room geometry mostly from the clip. | Attempt. |
| downstairs-hallway | 0 | 13 s | Doors and lantern only. | **Reshoot.** |
| downstairs-bedroom | 0 | 0 | Empty folder. | **Reshoot.** |
| downstairs-bathroom | 0 | 0 | Empty folder. | **Reshoot.** |

### Exterior

| Area | Photos | Video | Coverage | Verdict |
|---|---|---|---|---|
| exterior (front, both sides) | 41 | 242 s walk + 9 s porch soffit | Front façade from street and walk, porch, both side walls, utility fixtures on the side wall; 6 frames shot from inside a car with the dash in frame (mask). Shadows differ 09:00 vs 12:15. | **Ready.** |
| backyard (rear two-storey wall, fence, deck) | 11 | 290 s + 400 s | Two long slow orbits of the rear and side. | **Ready.** |
| driveway | 7 | shares exterior clip | Gravel drive and house corner. | Fold into exterior. |

### Devices photographed (for hotspot anchors)

Smart dimmer remote beside a two-gang switch, a round PIR motion sensor, a smoke detector (all downstairs, 09:55). Kitchen: three island pendants, dining chandelier, range-hood light, under-cabinet LED, two arch sconces. Hallway: two lantern pendants. Living: fan light, two table lamps. Master: two bedside lamps, floor lamp, two vanity sconces. Offices and entertainment room: fan lights. Half-bath and shared bath: sconces. Exterior: porch lantern, side-wall fixtures. Entity ids get mapped once the Home Assistant adapter is connected.

## 3. Quality flags

Full per-file flags are in `capture/manifest.json`. Summary:

- **Rejected (7, not copied):** master-bathroom 122443, 122448, 122452, 122456 (closet, ISO 400–1600, blur); master-bathroom 122415 (soft, partial); shared-bathroom 121708 (ISO 1250, soft); laundry-room 095408 (door-edge close-up).
- **Weak, kept with low weight:** 6 exterior frames shot from the car (100921–100937, mask the dash); stairwell 094646 and living 093225 (blank wall, mirror); door close-ups 122506, 122509, 122536, 093604; half-bath 122017 (ISO 1000) and 121853 (photographer in mirror).
- **Near-duplicates (5):** entertainment-room 095145/095146 (keep 095147), 095051/095053 (keep 095054), backyard 104332 (keep 104335). Harmless for training, add nothing.
- **Splat-hostile surfaces present:** mirrors (all bathrooms, living-room wall), glass shower, glossy quartz counters, windows with bright exterior. Expect holes or floaters there; mask mirrors in the frame set when possible.

## 4. Splat now vs reshoot

**Train now (milestone 5 targets, in order):**
1. Exterior + backyard + driveway as one outdoor scene (photos + frames from three clips). Best data in the set.
2. Kitchen + dining open plan (23 photos + three clips).
3. Master bedroom (+ bathroom vanity via the 27 s clip).
4. Downstairs chain (stairwell, entertainment room, kitchenette) from the 116 s clip plus photos.
5. Living room, offices, half-bath, shared bath: attempt, judge, then reshoot the ones that fail.

**Reshoot list (exact):**

| Room | Frames | Path | Lighting | Tool |
|---|---|---|---|---|
| laundry-room | 60 photos or 90 s video | Stand in the doorway, then step in. Pan the washer/dryer wall, shelves, sink, floor at two heights. | Lights on | Scaniverse splat capture |
| downstairs-bedroom | 120 photos or 2.5 min video | Wall-hugging loop looking inward at chest height, second loop at head height, then a centre loop looking outward. Pause at each lamp. | Lights on | Scaniverse |
| downstairs-bathroom | 60 photos or 90 s video | Doorway, then one slow turn inside at two heights. Angle away from the mirror. | Lights on | Scaniverse |
| downstairs-hallway | 2 min video | Walk the hallway slowly both directions, camera level, then once again looking 30° down for the floor. Open every door so SfM can see into rooms. | Lights on | Plain video (landscape, 4:3) |
| master closet + toilet room | 50 photos each | Doorway, then one slow turn at two heights. Brace against the frame, 1/60 s or faster. | Lights on, plus a work light if needed | Plain photos (main lens) |
| dining-room (window side) | 60 photos | Stand at the kitchen island and the hallway arch; cover the window wall and the arch from both. | Lights on | Plain photos |
| living-room (full) | 150 photos or 3 min video | Perimeter loop looking inward at chest height, repeat at head height, centre loop looking outward; 10 close frames of each lamp. | Lights on, blinds closed | Scaniverse |
| office-james | 100 photos or 2 min video | Same two-height loop; include the window side. | Lights on | Scaniverse |
| entrance-hallway | 2 passes of video, 90 s each | Front door to kitchen and back, slowly, phone level; second pass with every door open. | Lights on | Plain video |
| downstairs-stairwell | 2 min video | Top to bottom at walking pace divided by three, phone pointing forward and 20° down; stop two seconds on each landing; come back up the same way. Then one pass holding the phone high pointing down the well. | Lights on | Plain video (or Scaniverse; LiDAR not required) |
| pantry | 40 photos | Open the door, one turn inside. | Lights on | Plain photos |
| lights-off pairs (kitchen, living, master first) | repeat each room's path with lights off | Immediately after the lights-on pass, same path, same speed, exposure compensated +1 EV. Register both sets jointly against the lights-on poses; cross-fade needs the two splats in one frame. | Lights off, daylight only | Plain video |

**Camera settings for every reshoot:** switch the camera to 4:3 full-sensor aspect, hold the phone landscape, use the main 25 mm lens for medium and large rooms and the 16 mm ultrawide only for closets and bathrooms. Pro mode: lock white balance, ISO 100–200, shutter 1/60 s or faster, no HDR, no night mode. Move 20–30 cm or turn 15° between frames so neighbours overlap 60–70%. Keep yourself out of mirrors. Video: 4K 30 fps, slow and smooth, no fast pans; frames will be extracted at 2–3 fps and filtered for sharpness.

**Why the app choice:** Scaniverse (Niantic) runs on this Android phone, trains the splat on-device, exports PLY and SPZ for free, and its capture mode is effectively a guided video pass, which is what rooms and stairwells need. Polycam also runs on Android and has a splat mode with better cleanup but exports only on a paid plan. Luma's cloud takes uploaded video from any device and is a fine fallback for the big exterior clips. Plain photos and video stay the right choice where we want control over frame selection and joint registration (hallways, stairwell, lights-off pairs).


### 4a. Exterior: what the first reconstruction found (2026-12-28)

COLMAP on the exterior clips registered the side path and the backyard but none of the 52
stills (docs/PIPELINE.md § Results). Trained with Brush on those poses, the clips do yield
photoreal splats of what they walked past: the side of the house with its siding, windows and
utility box, and the backyard with the deck stairs and the stepping-stone path. What is still
missing is the **street facade and the porch as a whole**: the stills that show them did not
link to the clips. The reshoot for that pass:

- walk two loops around the house at ~3 m and ~8 m from the walls, phone **level** and aimed
  at the facade, landscape 4:3, 60–70 % overlap, 1 frame per step; plus one loop of the
  roofline tilted up
- video at 30 fps, slow, or Scaniverse on-device which handles the registration itself
- no mixed lenses: one lens for the whole exterior
- lights-on at dusk and the same loop lights-off, if the lights-off cross-fade is wanted outside

## 5. How each media type is used

- **JPEG photos:** training frames as-is. 50 MP frames downscaled to 4080 px long edge; the rest used at native size.
- **Video:** dense frame extraction with `tools/extract_frames.py` (2–3 fps, Laplacian-variance sharpness filter, drop the softest 30%), then the same COLMAP pass as photos. Sequential matcher on video frames, exhaustive on photos.
- **RAW:** none present. If a future capture produces RAW, develop to 16-bit TIFF with fixed white balance for cleaner training frames.

## 6. Pipeline

> Superseded in detail by [docs/PIPELINE.md](docs/PIPELINE.md), which has the working commands and the tool scripts under `tools/`. The outline below is kept for the reshoot context.

Each step lists the tool, the command or setting, and whether it runs here or on your machine. Steps marked **you** need a GPU, the phone or an account, so I write the instructions and stop.

1. **Frame extraction** (here). `tools/extract_frames.py capture/main-kitchen/*.mp4 --fps 2.5 --keep 0.7 --out work/kitchen/frames`. Applies the clip's rotation metadata, writes JPEGs, writes `frames.json` with timestamps and sharpness.
2. **Frame set assembly** (here). Per scene folder `work/<scene>/images/` with photos plus extracted frames, masks in `work/<scene>/masks/` for mirrors and the car dash (white = keep).
3. **Pose estimation** (here, CPU, slow but fine). COLMAP via Nerfstudio: `ns-process-data images --data work/<scene>/images --output-dir work/<scene>/ns --matching-method sequential --sfm-tool colmap --camera-type opencv --num-downscales 2`. Photos and video frames from the same lens share one camera model; the 16 mm and 25 mm sets become two cameras (`--use-sfm-depth` off).
4. **Training** (**you**, GPU). Options in order of effort:
   - Scaniverse on the phone: zero setup, result in minutes, export SPZ. Use for the reshoots.
   - Nerfstudio splatfacto on a rented NVIDIA box (RunPod/Lambda, 24 GB): `ns-train splatfacto-big --data work/<scene>/ns --pipeline.model.cull-alpha-thresh 0.005 --max-num-iterations 30000`, then `ns-export gaussian-splat --load-config outputs/<scene>/splatfacto/<run>/config.yml --output-dir export/<scene>`.
   - Postshot on a Windows NVIDIA machine: import `work/<scene>/images`, profile "Splat3 MCMC", 30k steps, export PLY.
   - Local on this Mac: Brush or OpenSplat (Metal) for small scenes; slower, lower quality ceiling.
5. **Cleanup** (here, browser). SuperSplat editor: load PLY, delete floaters with the sphere/box select, crop to the room shell, export compressed PLY and SPZ.
6. **Alignment and scale** (here). SuperSplat multi-scene or CloudCompare: align each room splat to the kitchen scene's frame using shared doorways; set scale from a measured door height (2.03 m) and counter height (0.91 m); record each room's transform in `data/house/rooms.json`.
7. **Browser load** (here). Spark (`@sparkjsdev/spark`) in the always-mounted react-three-fiber canvas, lazy-loaded; SPZ per room, streamed on demand.
8. **Hotspot anchors** (here). A pick tool in the Photoreal view projects splat means to screen, snaps to the nearest within 20 px, writes world xyz to `rooms.json` under the device.
9. **Entity mapping** (here, then **you** for ids). Each anchor gets a Home Assistant entity id; the mock adapter ships with placeholder ids.
10. **Exterior tiles** (evaluate in milestone 5). Google Photorealistic 3D Tiles through `3d-tiles-renderer` with a Map Tiles API key, clipped out inside the house footprint so our splat wins; attribution overlay required.

## 7a. Floor assignment, resolved

The listing for 643 Gillette Ave SW (FMLS 7870159) settles the open question: one storey
with a finished daylight walkout basement. Master suite, both offices, the shared bath, the
half bath and the laundry are on the main floor; the entertainment room, kitchenette, lower
bedroom and lower bath are below the rear of the house. rooms.json follows this (D-044).

## 7. Open questions for you

- Floor assignment: I read the master suite, both offices, half-bath and laundry as main floor from the 84 s walking clip; the sloped ceilings in the master and office-james could instead mean an upper floor. Confirm.
- The house number on the porch and the street views of neighbours are in the exterior set; say if those should be excluded from any splat you might share.
