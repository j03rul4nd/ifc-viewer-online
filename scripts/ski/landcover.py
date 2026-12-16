"""Step 2 of the Grandvalira land-cover snapshot (see landcover-snapshot.mjs).

Burns OSM land-cover polygons and ESA WorldCover 2021 v200 (10 m) into one small
RGB class raster on a plain lon/lat grid over the resort box, plus an optional
winter ground texture derived from Sentinel-2 cloudless 2016 by EOX:

  R  ESA WorldCover class (10 tree, 20 shrub, 30 grass, 60 bare, 70 snow/ice, 80 water, ...), majority per cell
  G  OSM cover code (0 none, 1 wood/forest, 2 scrub, 3 heath, 4 grassland, 5 bare_rock, 6 scree)
  B  tree-cover fraction 0-255: share of WorldCover tree pixels in a ~50 m window (density proxy;
     the Copernicus HRL Tree Cover Density needs an account, so it is not used)

Usage (pip install numpy pillow rasterio):
  python scripts/ski/landcover.py [--cell 20] [--no-s2]

Licences: WorldCover CC BY 4.0 ("© ESA WorldCover project / Contains modified Copernicus Sentinel
data (2021) processed by ESA WorldCover consortium"); OSM ODbL 1.0; Sentinel-2 cloudless 2016 by
EOX IT Services GmbH, CC BY 4.0 (only the 2016 layer -- 2017+ layers are non-commercial).
"""
from __future__ import annotations

import argparse
import io
import json
import math
import os
import urllib.request

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OSM = os.path.join(ROOT, "scripts", "ski", ".cache", "grandvalira-landcover-osm.geojson")
OUT = os.path.join(ROOT, "public", "models", "ski")
BBOX = (1.55, 42.48, 1.80, 42.60)  # west, south, east, north
WORLDCOVER = "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N42E000_Map.tif"
# The un-suffixed s2cloudless layer is the 2016 mosaic (CC BY 4.0). Never switch to a -20xx layer.
S2_TILE = "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg"
UA = "ifc-viewer-online-build"
OSM_CODES = {"wood": 1, "scrub": 2, "heath": 3, "grassland": 4, "bare_rock": 5, "scree": 6}


def grid(cell_m: float):
    w, s, e, n = BBOX
    lat0 = math.radians((s + n) / 2)
    cols = int(round((e - w) * 111320 * math.cos(lat0) / cell_m))
    rows = int(round((n - s) * 111320 / cell_m))
    return cols, rows


def worldcover(cols: int, rows: int):
    import rasterio
    from rasterio.windows import from_bounds

    with rasterio.open("/vsicurl/" + WORLDCOVER) as src:
        win = from_bounds(*BBOX, transform=src.transform)
        hi = src.read(1, window=win)  # native 10 m (8.33e-5 deg)
    # Majority class per output cell and tree share in a wider window.
    cls = np.zeros((rows, cols), np.uint8)
    # Box-count each class at output resolution; keep the most frequent.
    best = np.zeros((rows, cols), np.float32)
    tree = None
    for v in np.unique(hi):
        m = (hi == v).astype(np.float32)
        c = box_resample(m, rows, cols)
        upd = c > best
        cls[upd] = v
        best[upd] = c[upd]
        if v == 10:
            tree = c
    if tree is None:
        tree = np.zeros((rows, cols), np.float32)
    # ~50 m smoothing of the tree share (density proxy).
    k = 1
    pad = np.pad(tree, k, mode="edge")
    acc = np.zeros_like(tree)
    for dy in range(-k, k + 1):
        for dx in range(-k, k + 1):
            acc += pad[k + dy: k + dy + rows, k + dx: k + dx + cols]
    frac = acc / (2 * k + 1) ** 2
    return cls, (frac * 255).round().astype(np.uint8)


def box_resample(m: np.ndarray, rows: int, cols: int) -> np.ndarray:
    """Mean of m over each output cell (integral image)."""
    ii = np.pad(m.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    ye = np.round(np.linspace(0, m.shape[0], rows + 1)).astype(int)
    xe = np.round(np.linspace(0, m.shape[1], cols + 1)).astype(int)
    y0, y1 = ye[:-1, None], ye[1:, None]
    x0, x1 = xe[None, :-1], xe[None, 1:]
    s = ii[y1, x1] - ii[y0, x1] - ii[y1, x0] + ii[y0, x0]
    return s / np.maximum(1, (y1 - y0) * (x1 - x0))


def join_ways(ways):
    """Chain open member ways into closed rings by shared end points."""
    ways = [list(map(tuple, w)) for w in ways if len(w) >= 2]
    rings = []
    while ways:
        cur = ways.pop(0)
        changed = True
        while cur[0] != cur[-1] and changed:
            changed = False
            for i, w in enumerate(ways):
                if w[0] == cur[-1]:
                    cur += w[1:]
                elif w[-1] == cur[-1]:
                    cur += w[::-1][1:]
                elif w[-1] == cur[0]:
                    cur = w[:-1] + cur
                elif w[0] == cur[0]:
                    cur = w[::-1][:-1] + cur
                else:
                    continue
                ways.pop(i)
                changed = True
                break
        if len(cur) >= 4:
            rings.append(cur)
    return rings


def osm_raster(cols: int, rows: int):
    from rasterio.features import rasterize
    from rasterio.transform import from_bounds

    tr = from_bounds(*BBOX, cols, rows)
    with open(OSM, encoding="utf-8") as f:
        fc = json.load(f)
    out = np.zeros((rows, cols), np.uint8)
    # Paint broad covers first and specific ones last (rock/scree over grass, wood over scrub).
    order = ["grassland", "heath", "scrub", "wood", "scree", "bare_rock"]
    feats = sorted(fc["features"], key=lambda f: order.index(f["properties"]["cover"]))
    for f in feats:
        code = OSM_CODES[f["properties"]["cover"]]
        g = f["geometry"]
        if g["type"] == "Polygon":
            outers, inners = [g["coordinates"][0]], []
        else:
            outers, inners = join_ways(g["coordinates"]), join_ways(g.get("inner", []))
        if not outers:
            continue
        shp = [({"type": "Polygon", "coordinates": [r]}, 1) for r in outers]
        m = rasterize(shp, out_shape=(rows, cols), transform=tr, fill=0, dtype="uint8", merge_alg=__import__("rasterio").enums.MergeAlg.add) % 2
        if inners:
            h = rasterize([({"type": "Polygon", "coordinates": [r]}, 1) for r in inners], out_shape=(rows, cols), transform=tr, fill=0, dtype="uint8")
            m[h > 0] = 0
        out[m > 0] = code
    return out


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def s2_mosaic(z: int, cols: int, rows: int) -> np.ndarray:
    """Sentinel-2 cloudless 2016 tiles (Web Mercator) resampled to the lon/lat grid."""
    w, s, e, n = BBOX
    N = 2 ** z

    def tx(lon):
        return (lon + 180) / 360 * N

    def ty(lat):
        r = math.radians(lat)
        return (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * N

    x0, x1 = int(tx(w)), int(tx(e))
    y0, y1 = int(ty(n)), int(ty(s))
    big = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256, 3), np.uint8)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            im = Image.open(io.BytesIO(fetch(S2_TILE.format(z=z, y=y, x=x)))).convert("RGB")
            big[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = np.asarray(im)
    lons = w + (np.arange(cols) + 0.5) / cols * (e - w)
    lats = n - (np.arange(rows) + 0.5) / rows * (n - s)
    px = ((np.array([tx(v) for v in lons]) - x0) * 256).astype(int).clip(0, big.shape[1] - 1)
    py = ((np.array([ty(v) for v in lats]) - y0) * 256).astype(int).clip(0, big.shape[0] - 1)
    return big[py[:, None], px[None, :]]


def winter(s2: np.ndarray, wc: np.ndarray, osm: np.ndarray, tree: np.ndarray) -> np.ndarray:
    """Turn the summer mosaic into a snow-season ground: forest keeps its dark canopy tone,
    rock keeps some of its grey, everything else goes to snow with the mosaic's texture."""
    rows, cols = wc.shape
    s = s2.astype(np.float32) / 255
    lum = s.mean(axis=2, keepdims=True)
    # Snow: bluish white, modulated a little by the mosaic's luminance for texture.
    snow = np.array([0.93, 0.95, 0.98], np.float32) * (0.9 + 0.25 * (lum - lum.mean()))
    t = (tree.astype(np.float32) / 255)[..., None]
    # Evergreen canopy, a little desaturated, with snow caught in gaps and crowns.
    rng = np.random.default_rng(7)
    speck = (rng.random((rows, cols, 1)) < 0.10).astype(np.float32)
    forest = np.clip((s * 0.75 + lum * 0.25) * 0.85, 0, 1) * (1 - 0.35 * speck) + snow * 0.35 * speck
    out = snow * (1 - t * 0.9) + forest * (t * 0.9)
    rock = ((wc == 60) | (osm == 5) | (osm == 6))[..., None]
    out = np.where(rock, out * 0.55 + lum * 0.45 * np.array([1.0, 0.98, 0.95], np.float32), out)
    water = (wc == 80)[..., None]  # frozen lakes: flat snow
    out = np.where(water, np.array([0.9, 0.93, 0.97], np.float32), out)
    return (np.clip(out, 0, 1) * 255).astype(np.uint8)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cell", type=float, default=20)
    ap.add_argument("--no-s2", action="store_true")
    a = ap.parse_args()
    cols, rows = grid(a.cell)
    wc, tree = worldcover(cols, rows)
    osm = osm_raster(cols, rows)
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray(np.dstack([wc, osm, tree])).save(os.path.join(OUT, "grandvalira-landcover.png"), optimize=True)
    meta = {
        "bounds": list(BBOX), "crs": "EPSG:4326", "width": cols, "height": rows, "cellM": a.cell,
        "image": "grandvalira-landcover.png",
        "channels": {"r": "ESA WorldCover 2021 v200 class", "g": "OSM cover (1 wood, 2 scrub, 3 heath, 4 grassland, 5 bare_rock, 6 scree)", "b": "tree fraction x255"},
        "attribution": "© ESA WorldCover project 2021 (CC BY 4.0)",
    }
    if not a.no_s2:
        # Ground texture at twice the class grid (~10 m, the mosaic's own resolution).
        up = lambda a: np.kron(a, np.ones((2, 2), a.dtype))
        s2 = s2_mosaic(14, cols * 2, rows * 2)
        smooth = np.asarray(Image.fromarray(tree).resize((cols * 2, rows * 2), Image.BILINEAR))  # no 20 m blocks in the canopy
        Image.fromarray(winter(s2, up(wc), up(osm), smooth)).save(os.path.join(OUT, "grandvalira-ground-winter.jpg"), quality=82, optimize=True)
        meta["ground"] = "grandvalira-ground-winter.jpg"
        meta["groundAttribution"] = "Sentinel-2 cloudless 2016 by EOX (CC BY 4.0), contains modified Copernicus Sentinel data"
    with open(os.path.join(OUT, "grandvalira-landcover.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    vals, counts = np.unique(wc, return_counts=True)
    print(cols, rows, dict(zip(vals.tolist(), counts.tolist())), "osm", np.bincount(osm.ravel(), minlength=7).tolist())


if __name__ == "__main__":
    main()
