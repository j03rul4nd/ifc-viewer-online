# Ski footage → georeferenced gaussian splat (local GPU PC)

Offline pipeline for the Grandvalira ski twin (E-SKI, Phase 1, tasks T-385b..f). Runs on a Windows PC
with an NVIDIA GPU. Output: a cleaned `.spz` splat plus `georef.json` that places it in EPSG:25831.

```
footage ─ frames.py ─ gps.py ─ sfm.ps1 ─ train.ps1 (+ georef.py) ─ SuperSplat ─ icp_dem.py
          frames      ref_images  COLMAP+GLOMAP   splat.ply + georef.json   .spz      height fix
```

## Install

| Tool | Where | Licence |
|---|---|---|
| Python 3.10+ | python.org | — |
| `pip install numpy pillow pytest` | required | BSD/MIT-style |
| `pip install py360convert` | optional, faster equirect split (built-in numpy fallback) | MIT |
| `pip install pyproj` | optional, EPSG:25831 (built-in UTM 31N series fallback, sub-mm) | MIT |
| `pip install rasterio` | GeoTIFF DEM for `icp_dem.py` | BSD-3 |
| `pip install open3d` | `icp_dem.py --mode rigid` only | MIT |
| `pip install nerfstudio gsplat` (+ CUDA PyTorch first, per nerfstudio docs) | `train.ps1` | Apache-2.0 |
| ffmpeg | gyan.dev builds, add `bin` to PATH | LGPL/GPL binary, used as a tool |
| exiftool | exiftool.org, rename `exiftool(-k).exe` → `exiftool.exe`, add to PATH | Perl Artistic/GPL, tool |
| COLMAP (CUDA build) | github.com/colmap/colmap/releases, add folder to PATH | BSD |
| GLOMAP | github.com/colmap/glomap/releases, add folder to PATH | BSD-3 |
| SuperSplat | superspl.at/editor (browser) | MIT |

**Licences to avoid:** the original Inria `gaussian-splatting` trainer (non-commercial only) and
OpenSplat (AGPL-3.0). Use gsplat / nerfstudio splatfacto (Apache-2.0). Most 360-GS research repos are
non-commercial too.

Check: `python -m pytest scripts/ski/tests -q` (synthetic data, no GPU).

## Runbook — Insta360 X4 (main 3D source)

1. Keep the original `.insv`. In Insta360 Studio export an 8K equirect MP4 (stabilisation + direction
   lock ON). The MP4 has **no GPS**; the `.insv` does.
2. Frames (2 fps walking; or 1 per metre when skiing, using the phone GPX):
   ```powershell
   python frames.py extract clip.mp4 --out work\eq --fps 2
   python frames.py blur work\eq --percentile 15
   python frames.py split work\eq --out work\views --views 8 --fov 90 --size 1600 --nadir-deg 30
   ```
   `split` writes `work\views\masks\` (stick/operator at the nadir ignored by COLMAP).
3. GPS from the `.insv` (start time = first GPS sample unless you pass `--video-start`; fix camera vs
   phone clock with `--clock-offset`, seconds):
   ```powershell
   python gps.py --images work\views --insv VID_...insv --fps 2 --out work\ref_images.txt --utm-out work\ref_images_utm.txt
   ```
   Note the printed local origin (E N H).
4. SfM: `./sfm.ps1 -Images work\views -Work work\sfm -RefImages work\ref_images_utm.txt -Masks work\views\masks`
   (add `-Matcher sequential -VocabTree <vocab.bin>` for loop closure on long clips).
5. Train + georef: `./train.ps1 -Images work\views -Model work\sfm\aligned -Out work\splat -Origin E,N,H -Camera "Insta360 X4" -GpsSource "insv embedded"`
6. Open `work\splat\splat.ply` in SuperSplat: delete sky, floaters, the operator; **do not move or rotate**.
   Export `.spz` (≤ 1 M splats, SH 0–1 for iPhone).
7. Height fix: `python icp_dem.py work\sfm\aligned\points3D.txt --georef work\splat\georef.json --dem dem_25831.tif`
   (prints the vertical shift and RMSE; `--mode rigid` for a full Open3D ICP, `--dry-run` to only report).

## Runbook — iPhone (HEIC/JPEG with GPS)

1. Copy originals by cable/AirDrop (messaging apps strip EXIF) into `work\photos`.
2. `python gps.py --images work\photos --photo-exif --out work\ref_images.txt --utm-out work\ref_images_utm.txt`
3. `./sfm.ps1 -Images work\photos -Work work\sfm -RefImages work\ref_images_utm.txt -Matcher exhaustive -SingleCamera`
   (exhaustive is fine up to ~300 photos; HEIC may need converting to JPEG first if your COLMAP build lacks HEIF).
4. Steps 5–7 as for the X4. Expect ±10 m vertical error from phone GPS → icp_dem.py matters.

## Runbook — DJI Osmo Pocket 3 (no GPS)

1. `python frames.py extract osmo.mp4 --out work\frames --fps 3` then `blur`.
2. Either a phone GPX was recording: `python gps.py --images work\frames --gpx day.gpx --video-start 2026-01-20T10:15:03Z --fps 3 --clock-offset <s>`
   (the 10 s static start filming the phone clock gives the offset), or skip GPS:
3. `./sfm.ps1 -Images work\frames -Work work\sfm -CameraModel OPENCV -SingleCamera` — without
   `-RefImages` the model is not georeferenced; register it with manual control points (pylons, station
   corners) or co-register to an X4/iPhone model of the same place, then write `georef.json` with
   `python georef.py --origin E N H --matrix-file sim3.txt`.

## DEM for icp_dem.py

- GeoTIFF: Copernicus GLO-30 (or a better local DTM) warped to EPSG:25831:
  `gdalwarp -t_srs EPSG:25831 -tr 10 10 -r bilinear in.tif dem_25831.tif`.
- Terrarium PNG tiles: `--terrarium tiles_dir --zoom 14` with `tiles_dir/14/X/Y.png` covering the area.

## georef.json

```json
{ "epsg": 25831, "originENU": [E, N, h], "matrix4x4": [16 numbers, row-major],
  "provenance": { "camera": "...", "gpsSource": "...", "steps": [ ... ] } }
```
`matrix4x4` maps splat-local coordinates to the local East/North/Up frame (metres) whose origin is
`originENU`. `icp_dem.py` pre-multiplies its correction and appends a step to `provenance.steps`.

## Land cover, vegetation and winter ground (T-389)

```powershell
node scripts/ski/landcover-snapshot.mjs   # Overpass: wood/forest/scrub/heath/grassland/bare_rock/scree → scripts/ski/.cache/
python scripts/ski/landcover.py           # + ESA WorldCover 2021 v200 (10 m COG) + Sentinel-2 cloudless 2016 (EOX)
```

Writes `public/models/ski/grandvalira-landcover.{png,json}` (RGB = WorldCover class, OSM cover code, tree share;
~20 m cells) and `grandvalira-ground-winter.jpg` (summer mosaic turned to a snow-season ground, ~10 m). Read by
`src/lib/ski/ski-vegetation.ts` / `ski-ground.ts`. Licences: WorldCover CC BY 4.0, OSM ODbL, S2 cloudless **2016
only** (CC BY 4.0; 2017+ layers are non-commercial). Copernicus HRL Tree Cover Density needs an account, so the tree
share comes from WorldCover. Ecological thresholds live in `VEGETATION_CONFIG` and are approximate.
