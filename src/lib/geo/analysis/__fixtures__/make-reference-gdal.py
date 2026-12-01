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
