"""Sentinel-2 L2A NDSI snow mask for the ski twin terrain drape.

Searches the Copernicus Data Space Ecosystem (CDSE) STAC catalogue for the
least-cloudy Sentinel-2 L2A scene over a bbox, downloads B03 (green) and B11
(SWIR), computes NDSI = (B03 - B11) / (B03 + B11), thresholds NDSI > 0.4 and
writes a transparent PNG mask plus a bounds JSON for draping on the terrain.

Credentials (free CDSE account) come ONLY from env vars:
    CDSE_USERNAME, CDSE_PASSWORD
Data: Copernicus Sentinel data, free and open (attribution required).

Usage:
    python scripts/ski/ndsi.py --bbox 1.55 42.50 1.80 42.62 \
        --start 2026-12-01 --end 2026-12-31 --out out/grandvalira-snow
Heavy deps (requests, rasterio, Pillow) are imported lazily so the pure
functions can be tested with numpy only.
"""
from __future__ import annotations

import argparse
import json
import os
import sys

import numpy as np

STAC_URL = "https://stac.dataspace.copernicus.eu/v1/search"
TOKEN_URL = (
    "https://identity.dataspace.copernicus.eu/auth/realms/CDSE/"
    "protocol/openid-connect/token"
)
NDSI_THRESHOLD = 0.4


def ndsi(green: np.ndarray, swir: np.ndarray) -> np.ndarray:
    """NDSI per pixel; NaN where green + swir == 0 or inputs are NaN."""
    g = np.asarray(green, dtype=np.float32)
    s = np.asarray(swir, dtype=np.float32)
    den = g + s
    out = np.full(g.shape, np.nan, dtype=np.float32)
    ok = np.isfinite(den) & (den != 0)
    out[ok] = (g[ok] - s[ok]) / den[ok]
    return out


def snow_mask(green: np.ndarray, swir: np.ndarray, threshold: float = NDSI_THRESHOLD) -> np.ndarray:
    """Boolean snow mask: NDSI strictly above threshold (NaN -> False)."""
    n = ndsi(green, swir)
    return np.nan_to_num(n, nan=-1.0) > threshold


def mask_to_rgba(mask: np.ndarray, color=(255, 255, 255), alpha: int = 200) -> np.ndarray:
    """RGBA uint8 image: snow pixels coloured, others fully transparent."""
    h, w = mask.shape
    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    rgba[mask, 0], rgba[mask, 1], rgba[mask, 2] = color
    rgba[mask, 3] = alpha
    return rgba


def bounds_json(west: float, south: float, east: float, north: float, item_id: str, date: str) -> dict:
    return {
        "crs": "EPSG:4326",
        "bounds": [west, south, east, north],
        "source": f"Sentinel-2 L2A {item_id}",
        "date": date,
        "threshold": NDSI_THRESHOLD,
        "attribution": "Contains modified Copernicus Sentinel data",
    }


# ── network / IO (not unit-tested) ─────────────────────────────────────────────

def _token() -> str:
    import requests

    user, pwd = os.environ.get("CDSE_USERNAME"), os.environ.get("CDSE_PASSWORD")
    if not user or not pwd:
        sys.exit("Set CDSE_USERNAME and CDSE_PASSWORD (free Copernicus Data Space account).")
    r = requests.post(
        TOKEN_URL,
        data={"grant_type": "password", "username": user, "password": pwd, "client_id": "cdse-public"},
        timeout=60,
    )
    r.raise_for_status()
    return r.json()["access_token"]


def _search(bbox, start: str, end: str, max_cloud: float) -> dict:
    import requests

    body = {
        "collections": ["sentinel-2-l2a"],
        "bbox": bbox,
        "datetime": f"{start}T00:00:00Z/{end}T23:59:59Z",
        "limit": 50,
    }
    r = requests.post(STAC_URL, json=body, timeout=60)
    r.raise_for_status()
    feats = [
        f for f in r.json().get("features", [])
        if f.get("properties", {}).get("eo:cloud_cover", 100) <= max_cloud
    ]
    if not feats:
        sys.exit("No Sentinel-2 L2A scene under the cloud limit in that window.")
    return min(feats, key=lambda f: f["properties"].get("eo:cloud_cover", 100))


def _asset_href(item: dict, band: str) -> str:
    for key, a in item["assets"].items():
        if key.upper().startswith(band) and (key.endswith("20m") or key.upper() == band):
            return a["href"]
    for key, a in item["assets"].items():
        if band in key.upper():
            return a["href"]
    raise KeyError(band)


def _read_band(href: str, token: str, bbox, shape=None):
    import rasterio
    from rasterio.enums import Resampling
    from rasterio.warp import transform_bounds
    from rasterio.windows import from_bounds

    env = {"GDAL_HTTP_HEADERS": f"Authorization: Bearer {token}"}
    if href.startswith("s3://"):
        env["AWS_S3_ENDPOINT"] = "eodata.dataspace.copernicus.eu"
    with rasterio.Env(**env), rasterio.open(href) as ds:
        b = transform_bounds("EPSG:4326", ds.crs, *bbox)
        win = from_bounds(*b, transform=ds.transform)
        kw = {"out_shape": shape, "resampling": Resampling.bilinear} if shape else {}
        return ds.read(1, window=win, **kw).astype(np.float32)


def main(argv=None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--bbox", nargs=4, type=float, required=True, metavar=("W", "S", "E", "N"))
    p.add_argument("--start", required=True)
    p.add_argument("--end", required=True)
    p.add_argument("--max-cloud", type=float, default=30.0)
    p.add_argument("--out", required=True, help="output path prefix (writes .png and .json)")
    a = p.parse_args(argv)

    from PIL import Image

    token = _token()
    item = _search(a.bbox, a.start, a.end, a.max_cloud)
    swir = _read_band(_asset_href(item, "B11"), token, a.bbox)
    green = _read_band(_asset_href(item, "B03"), token, a.bbox, shape=swir.shape)
    mask = snow_mask(green, swir)
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    Image.fromarray(mask_to_rgba(mask), "RGBA").save(a.out + ".png")
    meta = bounds_json(*a.bbox, item["id"], item["properties"].get("datetime", ""))
    meta["snowFraction"] = float(mask.mean()) if mask.size else 0.0
    with open(a.out + ".json", "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)
    print(f"{item['id']}: snow {meta['snowFraction']:.1%} -> {a.out}.png")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
