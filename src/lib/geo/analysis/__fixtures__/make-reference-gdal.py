"""Dev-time reference for analysis.test.ts, computed with GDAL 3.10.2 itself
(Python bindings, `from osgeo import gdal`). Not bundled, not run by CI.

  python src/lib/geo/analysis/__fixtures__/make-reference-gdal.py

Per site it writes ref-<site>-slope.json, ref-<site>-aspect.json, ref-<site>-misc.json:
  slope/aspect  gdal.DEMProcessing(..., 'slope'|'aspect', alg='Horn', computeEdges=True)
                (= gdaldem slope|aspect -compute_edges), ALL cells; flat aspect -> -1
  bilinear      Band.InterpolateAtPoint(GRIORA_Bilinear) (= gdallocationinfo -r bilinear)
  contours      gdal.ContourGenerateEx interval 1, base 0.5: per level line count + length
  cut/fill      gdal.RasterizeLayer (cell centre) mask, cell values constant
Fixtures: IGN WCS GetCoverage Elevacion25830_5, 64x64 @ 5 m, fetched 2026-11-27:
  sierra-nevada   SUBSET=x(465300,465620)&SUBSET=y(4105500,4105820)
  bilbao-artxanda SUBSET=x(506400,506720)&SUBSET=y(4791500,4791820)
"""
import json, math, os
import numpy as np
from osgeo import gdal, ogr, osr

gdal.UseExceptions()
HERE = os.path.dirname(os.path.abspath(__file__))
SITES = ['sierra-nevada', 'bilbao-artxanda']
POLY = [[52.3, 61.7], [251.9, 80.2], [270.4, 233.6], [140.0, 268.1], [70.6, 190.4]]


def dump(name, obj):
    with open(os.path.join(HERE, name), 'w') as fh:
        json.dump(obj, fh, separators=(',', ':'))


for site in SITES:
    src = gdal.Open(os.path.join(HERE, f'ign-{site}-64.tif'))
    x0, dx, _, ytop, _, ndy = src.GetGeoTransform()
    dy = -ndy
    nx, ny = src.RasterXSize, src.RasterYSize
    ybot = ytop - ny * dy
    z = src.GetRasterBand(1).ReadAsArray().astype(np.float64)

    def dem(kind):
        ds = gdal.DEMProcessing('/vsimem/o.tif', src, kind, alg='Horn', computeEdges=True)
        a = ds.GetRasterBand(1).ReadAsArray().astype(np.float64)
        ds = None
        return a
    slope = dem('slope')
    asp = dem('aspect')
    asp = np.where(asp < 0, -1, asp)
    dump(f'ref-{site}-slope.json', [round(float(v), 2) for v in slope.ravel()])
    dump(f'ref-{site}-aspect.json', [round(float(v), 2) for v in asp.ravel()])

    band = src.GetRasterBand(1)
    rng = np.random.default_rng(7)
    pts = [[round(float(v), 3) for v in rng.uniform(0, nx * dx, 2)] for _ in range(60)]
    bil = []
    for x, y in pts:
        px, py = x / dx, (ytop - (ybot + y)) / dy  # pixel-is-area pixel/line coords
        bil.append(round(band.InterpolateAtPoint(px, py, gdal.GRIORA_Bilinear), 4))

    drv = ogr.GetDriverByName('Memory')
    ods = drv.CreateDataSource('c')
    lyr = ods.CreateLayer('c', geom_type=ogr.wkbLineString)
    lyr.CreateField(ogr.FieldDefn('id', ogr.OFTInteger))
    lyr.CreateField(ogr.FieldDefn('elev', ogr.OFTReal))
    gdal.ContourGenerateEx(band, lyr, options=['LEVEL_INTERVAL=1', 'LEVEL_BASE=0.5', 'ID_FIELD=0', 'ELEV_FIELD=1'])
    levels = {}
    for f in lyr:
        g = f.GetGeometryRef()
        e = f.GetField('elev')
        geoms = [g.GetGeometryRef(k) for k in range(g.GetGeometryCount())] if g.GetGeometryCount() else [g]
        c, l = levels.get(e, (0, 0.0))
        levels[e] = (c + len(geoms), l + sum(x.Length() for x in geoms))
    contours = {('%g' % e): [c, round(l, 3)] for e, (c, l) in sorted(levels.items())}

    mem = gdal.GetDriverByName('MEM').Create('', nx, ny, 1, gdal.GDT_Byte)
    mem.SetGeoTransform(src.GetGeoTransform())
    pds = drv.CreateDataSource('p')
    pl = pds.CreateLayer('p', geom_type=ogr.wkbPolygon)
    ring = ogr.Geometry(ogr.wkbLinearRing)
    for x, y in POLY + [POLY[0]]:
        ring.AddPoint_2D(x0 + x, ybot + y)
    poly = ogr.Geometry(ogr.wkbPolygon); poly.AddGeometry(ring)
    feat = ogr.Feature(pl.GetLayerDefn()); feat.SetGeometry(poly); pl.CreateFeature(feat)
    gdal.RasterizeLayer(mem, [1], pl, burn_values=[1])
    cells = z[mem.GetRasterBand(1).ReadAsArray() == 1]
    plat = float(np.round(cells.min() + 0.4 * (cells.max() - cells.min()), 1))
    dump(f'ref-{site}-misc.json', {
        'gdal': gdal.__version__, 'site': site, 'nx': nx, 'ny': ny, 'dx': dx, 'dy': dy,
        'points': pts, 'bilinear': bil, 'contours': contours,
        'polygon': POLY, 'platformZ': plat,
        'cutM3': round(float(np.sum(np.clip(cells - plat, 0, None)) * dx * dy), 1),
        'fillM3': round(float(np.sum(np.clip(plat - cells, 0, None)) * dx * dy), 1),
    })
    print(site, len(contours), 'levels', sum(c for c, _ in contours.values()), 'lines')


# ── Contour parity set: line count + length per level, interval 1 and 5, base 0 and 0.5 ──
# ref-contours.json: the IGN tiles (incl. Picos de Europa, whose minimum is a level at
# base 0) and synthetic saddles traced at levels above and below their corner mean.
# Picos: IGN WCS Elevacion25830_5, 64x64, fetched 2026-11-30 by the verifier.
def per_level(band, opts):
    d = ogr.GetDriverByName('Memory').CreateDataSource('c')
    lyr = d.CreateLayer('c', geom_type=ogr.wkbLineString)
    lyr.CreateField(ogr.FieldDefn('elev', ogr.OFTReal))
    gdal.ContourGenerateEx(band, lyr, options=opts + ['ELEV_FIELD=elev'])
    out = {}
    for f in lyr:
        e = '%g' % round(f.GetField('elev'), 3)
        c, l = out.get(e, (0, 0.0))
        out[e] = (c + 1, l + f.GetGeometryRef().Length())
    return {k: [c, round(l, 3)] for k, (c, l) in sorted(out.items(), key=lambda kv: float(kv[0]))}


def mem(z, dx):
    ny, nx = z.shape
    ds = gdal.GetDriverByName('MEM').Create('', nx, ny, 1, gdal.GDT_Float64)
    ds.SetGeoTransform((0, dx, 0, ny * dx, 0, -dx))
    ds.GetRasterBand(1).WriteArray(z)
    return ds


par = {'gdal': gdal.__version__, 'tiles': {}, 'saddles': {}}
for site in ['picos', 'sierra-nevada', 'bilbao-artxanda']:
    tds = gdal.Open(os.path.join(HERE, f'ign-{site}-64.tif'))
    b = tds.GetRasterBand(1)
    par['tiles'][site] = {f'{i}_{bs:g}': per_level(b, [f'LEVEL_INTERVAL={i}', f'LEVEL_BASE={bs}']) for i in (1, 5) for bs in (0, 0.5)}
SADDLES = {
    'diag-peaks': [[0, 0, 0, 0], [0, 0, 10, 0], [0, 10, 0, 0], [0, 0, 0, 0]],
    'ridge': [[0, 0, 0, 0], [0, 9, 1, 0], [0, 2, 8, 0], [0, 0, 0, 0]],
    'pit-peak': [[5, 5, 5, 5], [5, 10, 0, 5], [5, 0, 10, 5], [5, 5, 5, 5]],
    'two-by-two': [[0, 10], [10, 0]],
    'skewed': [[1, 9], [8, 2]],
}
for k, zz in SADDLES.items():
    z = np.array(zz, float)
    sds = mem(z, 1.0)
    b = sds.GetRasterBand(1)
    par['saddles'][k] = {'z': zz, 'levels': {('%g' % lv): per_level(b, [f'FIXED_LEVELS={lv}']).get('%g' % lv, [0, 0]) for lv in (2.5, 3, 4.5, 5.5, 7)}}
dump('ref-contours.json', par)
print('contours', os.path.getsize(os.path.join(HERE, 'ref-contours.json')), 'bytes')


# ── Random-surface contour set (ref-random.json) ─────────────────────────────
# Ten small surfaces from the verifier's 200-case sweep (integer / half-step values,
# ties, plateaus, checkers: the cases where the level equals the grid minimum).
# Surfaces live in random-surfaces.seed.json; GDAL refs are recomputed from them.
seed = json.load(open(os.path.join(HERE, 'random-surfaces.seed.json')))
rnd = {'gdal': gdal.__version__, 'cases': []}
for c in seed:
    z = np.array(c['z'], float).reshape(c['ny'], c['nx'])
    rds = mem(z, 1.0)
    b = rds.GetRasterBand(1)
    vals = np.unique(z)
    fixed = sorted({float(z.min()), float(z.max()), *[float(v) for v in vals[1:-1][::max(1, len(vals) // 4)][:4]]})
    rnd['cases'].append({
        'name': c['name'],
        'c': {f'{i}_{bs:g}': per_level(b, [f'LEVEL_INTERVAL={i}', f'LEVEL_BASE={bs}']) for i in (1, 5) for bs in (0, 0.5)},
        'fixed': {('%r' % lv): per_level(b, [f'FIXED_LEVELS={lv}']).get('%g' % round(lv, 3), [0, 0]) for lv in fixed},
    })
dump('ref-random.json', rnd)
print('random', os.path.getsize(os.path.join(HERE, 'ref-random.json')), 'bytes')
