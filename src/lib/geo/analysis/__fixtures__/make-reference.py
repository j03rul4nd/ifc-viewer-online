"""Dev-time reference for analysis.test.ts (not bundled, not run by CI).

GDAL (gdaldem / gdal_contour / gdallocationinfo) is not installable on the dev
machine, so the reference is an INDEPENDENT numpy implementation of the same
documented algorithms, reading the IGN GeoTIFFs with tifffile (not our reader):
  slope/aspect  Horn 3x3 exactly as gdaldem (GDALHornSlope / aspect formula),
                interior cells only (edges are not compared)
  bilinear      gdallocationinfo -r bilinear semantics (pixel centres at +0.5)
  cut/fill      gdal_rasterize semantics (cell centre inside polygon), cell
                values constant, volumes = sum((z - p) * cell area)

  python make-reference.py   (writes ref-<site>.json next to this file)
Fixtures: IGN WCS GetCoverage Elevacion25830_5, 64x64 @ 5 m, fetched 2026-11-27:
  sierra-nevada  SUBSET=x(465300,465620)&SUBSET=y(4105500,4105820)
  bilbao-artxanda SUBSET=x(506400,506720)&SUBSET=y(4791500,4791820)
"""
import json, math, os, sys
import numpy as np
import tifffile

HERE = os.path.dirname(os.path.abspath(__file__))
SITES = ['sierra-nevada', 'bilbao-artxanda']


def horn(z, dx, dy):
    a, b, c = z[:-2, :-2], z[:-2, 1:-1], z[:-2, 2:]
    d, f = z[1:-1, :-2], z[1:-1, 2:]
    g, h, i = z[2:, :-2], z[2:, 1:-1], z[2:, 2:]
    x = ((c + 2 * f + i) - (a + 2 * d + g)) / (8 * dx)
    y = ((g + 2 * h + i) - (a + 2 * b + c)) / (8 * dy)
    slope = np.degrees(np.arctan(np.sqrt(x * x + y * y)))
    asp = np.degrees(np.arctan2(y, -x))  # gdaldem, then to compass
    asp = np.where(asp > 90, 450 - asp, 90 - asp)
    asp = np.where(asp >= 360, asp - 360, asp)
    asp = np.where((x == 0) & (y == 0), -1, asp)
    return slope, asp


def bilinear(z, px, py):
    ny, nx = z.shape
    px = min(max(px, 0), nx - 1); py = min(max(py, 0), ny - 1)
    x0, y0 = int(math.floor(px)), int(math.floor(py))
    x1, y1 = min(x0 + 1, nx - 1), min(y0 + 1, ny - 1)
    fx, fy = px - x0, py - y0
    top = z[y0, x0] * (1 - fx) + z[y0, x1] * fx
    bot = z[y1, x0] * (1 - fx) + z[y1, x1] * fx
    return float(top * (1 - fy) + bot * fy)


def inside(poly, x, y):
    r = False
    n = len(poly)
    for k in range(n):
        xa, ya = poly[k]; xb, yb = poly[k - 1]
        if (ya > y) != (yb > y) and x < (xb - xa) * (y - ya) / (yb - ya) + xa:
            r = not r
    return r


for site in SITES:
    t = tifffile.TiffFile(os.path.join(HERE, f'ign-{site}-64.tif'))
    p = t.pages[0]
    z = p.asarray().astype(np.float64)
    dx, dy = p.tags['ModelPixelScaleTag'].value[:2]
    ny, nx = z.shape
    slope, asp = horn(z, dx, dy)
    rng = np.random.default_rng(7)
    pts = [[round(float(v), 3) for v in rng.uniform(0, nx * dx, 2)] for _ in range(60)]
    prof = [bilinear(z, x / dx - 0.5, ny - 0.5 - y / dy) for x, y in pts]
    poly = [[52.3, 61.7], [251.9, 80.2], [270.4, 233.6], [140.0, 268.1], [70.6, 190.4]]
    cells = []
    for j in range(ny):
        for i in range(nx):
            if inside(poly, (i + 0.5) * dx, (ny - j - 0.5) * dy):
                cells.append(z[j, i])
    cells = np.array(cells)
    plat = float(np.round(cells.min() + 0.4 * (cells.max() - cells.min()), 1))
    cut = float(np.sum(np.clip(cells - plat, 0, None)) * dx * dy)
    fill = float(np.sum(np.clip(plat - cells, 0, None)) * dx * dy)
    out = {
        'site': site, 'nx': nx, 'ny': ny, 'dx': dx, 'dy': dy,
        'slopeInterior': [round(float(v), 2) for v in slope.ravel()],
        'aspectInterior': [round(float(v), 2) for v in asp.ravel()],
        'points': [[round(x, 3), round(y, 3)] for x, y in pts], 'bilinear': [round(v, 4) for v in prof],
        'polygon': poly, 'platformZ': plat, 'cutM3': round(cut, 1), 'fillM3': round(fill, 1),
    }
    with open(os.path.join(HERE, f'ref-{site}.json'), 'w') as fh:
        json.dump(out, fh, separators=(',', ':'))
    print(site, 'slope max', slope.max(), 'cut', cut, 'fill', fill, 'plat', plat)
