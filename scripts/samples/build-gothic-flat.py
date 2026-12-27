#!/usr/bin/env python3
"""A third-floor flat being renovated in Barcelona's Gothic Quarter, as IFC4X3.

    python scripts/samples/build-gothic-flat.py [out.ifc]     (needs ifcopenshell >= 0.8)

MAPPED (OpenStreetMap, ODbL): the outline of the building it stands in (way
667242827) and that it has six storeys. EVERYTHING ELSE IS INVENTED: the flat,
its walls, rooms, finishes and storey heights are typical of a house between
party walls in the old town. No drawing or photograph of the real building was
used, and nobody's home is shown.

Frame: x along the street front, y into the building, z = 0 at the finished
floor of the flat. Same input, same bytes: ids come from names.
"""
import math
import os
import sys
import uuid

import ifcopenshell
import ifcopenshell.guid

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mesh_kit import Kit

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../../public/models/barcelona-flat/gothic-quarter-flat.ifc')

# ── Place: the two corners of the street front, from OpenStreetMap ────────────
KX, KY = 111320 * math.cos(math.radians(41.38)), 111132.0
LAT0, LON0 = 41.3798329, 2.1788203
F1, F2 = (-8.4, -12.7), (0.6, -19.1)
YAW = math.atan2(F2[1] - F1[1], F2[0] - F1[0])
LAT, LON = LAT0 + F1[1] / KY, LON0 + F1[0] / KX
FLOOR = 10.9                                        # ground floor 4.3 m, then 3.3 m a storey: typical
STOREY, H = 3, 3.3                                  # this storey, and floor to floor
W = 11.04
left = lambda y: -0.0342 * y                        # the party walls are not quite square to the street, as mapped
right = lambda y: W - 0.0617 * y
D0, D1 = 0.50, 8.60                                 # inside of the front wall; back wall of the flat
MID, TH = 4.10, 0.28                                # the bearing wall between the party walls


def utm31(lat, lon):
    a, fl, k0 = 6378137.0, 1 / 298.257222101, 0.9996
    e2 = fl * (2 - fl); ep = e2 / (1 - e2); p, l = math.radians(lat), math.radians(lon - 3)
    N = a / math.sqrt(1 - e2 * math.sin(p) ** 2); T = math.tan(p) ** 2; C = ep * math.cos(p) ** 2; A = l * math.cos(p)
    M = a * ((1 - e2 / 4 - 3 * e2**2 / 64 - 5 * e2**3 / 256) * p - (3 * e2 / 8 + 3 * e2**2 / 32 + 45 * e2**3 / 1024) * math.sin(2 * p)
             + (15 * e2**2 / 256 + 45 * e2**3 / 1024) * math.sin(4 * p) - 35 * e2**3 / 3072 * math.sin(6 * p))
    x = k0 * N * (A + (1 - T + C) * A**3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep) * A**5 / 120) + 500000
    y = k0 * (M + N * math.tan(p) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A**4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep) * A**6 / 720))
    return x, y


f = ifcopenshell.file(schema='IFC4X3_ADD2')
NS = uuid.UUID('2b1d6a0e-5c57-4c1e-8f0a-3d1f5b7a4100')
_used = {}


def gid(key):
    n = _used[key] = _used.get(key, 0) + 1
    return ifcopenshell.guid.compress(uuid.uuid5(NS, f'{key}#{n}').hex)


def E(cls, *a, **k): return f.create_entity(cls, *a, **k)


T = 1798156800
_po = E('IfcPersonAndOrganization', E('IfcPerson', FamilyName='IFC Viewer Online demo'), E('IfcOrganization', Name='IFC Viewer Online'))
_app = E('IfcApplication', _po.TheOrganization, '1.0', 'Gothic Quarter flat demo builder (IfcOpenShell)', 'gothic-flat')
OH = E('IfcOwnerHistory', _po, _app, None, 'ADDED', T, _po, _app, T)
P = lambda *c: E('IfcCartesianPoint', tuple(float(x) for x in c))
DIR = lambda *c: E('IfcDirection', tuple(float(x) for x in c))
AX = lambda x=0, y=0, z=0: E('IfcAxis2Placement3D', P(x, y, z), None, None)
units = E('IfcUnitAssignment', [E('IfcSIUnit', UnitType='LENGTHUNIT', Name='METRE'), E('IfcSIUnit', UnitType='AREAUNIT', Name='SQUARE_METRE'),
                                E('IfcSIUnit', UnitType='VOLUMEUNIT', Name='CUBIC_METRE'), E('IfcSIUnit', UnitType='PLANEANGLEUNIT', Name='RADIAN')])
CTX = E('IfcGeometricRepresentationContext', None, 'Model', 3, 1e-5, AX(), DIR(-math.sin(YAW), math.cos(YAW)))
BODY = E('IfcGeometricRepresentationSubContext', 'Body', 'Model', ParentContext=CTX, TargetView='MODEL_VIEW')
NOTE = ('Demo model by IFC Viewer Online. Outline and number of storeys of the building: (c) OpenStreetMap contributors (ODbL). The flat, its rooms, '
        'finishes and every height are invented. Not a survey and not anybody\'s home.')
PROJECT = E('IfcProject', gid('project'), OH, 'Reforma d\'un pis al Barri Gòtic (demo)', NOTE, None, 'Reforma planta 3', 'Demo', [CTX], units)
CRS = E('IfcProjectedCRS', 'EPSG:25831', 'ETRS89 / UTM zone 31N', 'ETRS89', None)
_e, _n = utm31(LAT, LON)
GROUND = 6.0                                        # pavement above sea level, rounded: the map puts it on its own ground
E('IfcMapConversion', CTX, CRS, round(_e, 3), round(_n, 3), GROUND, round(math.cos(YAW), 6), round(math.sin(YAW), 6), 1.0)

MAT = {  # name, category, colour, transparency
    'stone': ('Montjuïc stone and lime mortar', 'Stone', (0.62, 0.55, 0.45), 0), 'plaster': ('Lime plaster, off-white', 'Plaster', (0.84, 0.82, 0.77), 0),
    'plaster-out': ('Lime render, ochre', 'Plaster', (0.70, 0.55, 0.38), 0), 'brick': ('Solid brick, party wall', 'Brick', (0.60, 0.36, 0.26), 0),
    'gyps': ('Plasterboard partition, new', 'Gypsum', (0.90, 0.90, 0.88), 0), 'timber': ('Old pine beam, sanded', 'Wood', (0.46, 0.31, 0.19), 0),
    'vault': ('Brick vault between beams, limewash', 'Brick', (0.80, 0.75, 0.67), 0), 'fill': ('Lime concrete fill', 'Concrete', (0.55, 0.53, 0.50), 0),
    'steel': ('Steel beam, painted', 'Steel', (0.23, 0.24, 0.26), 0), 'iron': ('Wrought iron, black', 'Steel', (0.07, 0.075, 0.08), 0),
    'tile-a': ('Hydraulic tile, cream', 'Cement', (0.76, 0.70, 0.58), 0), 'tile-b': ('Hydraulic tile, brick red', 'Cement', (0.50, 0.24, 0.17), 0),
    'tile-c': ('Hydraulic tile, grey blue', 'Cement', (0.30, 0.37, 0.41), 0), 'oak-a': ('Oak floor board', 'Wood', (0.60, 0.45, 0.30), 0),
    'oak-b': ('Oak floor board, darker', 'Wood', (0.54, 0.40, 0.26), 0), 'oak-c': ('Oak floor board, lighter', 'Wood', (0.65, 0.50, 0.34), 0),
    'stone-bal': ('Balcony slab, stone', 'Stone', (0.66, 0.62, 0.55), 0), 'frame': ('Window frame, painted timber', 'Wood', (0.24, 0.30, 0.25), 0),
    'glass': ('Double glazing', 'Glass', (0.62, 0.74, 0.74), 0.78), 'shutter': ('Louvred shutter, green', 'Wood', (0.16, 0.27, 0.20), 0),
    'door': ('Door, painted white', 'Wood', (0.86, 0.85, 0.82), 0), 'door-old': ('Entrance door, walnut', 'Wood', (0.33, 0.20, 0.12), 0),
    'brass': ('Brass', 'Brass', (0.72, 0.56, 0.28), 0), 'unit': ('Kitchen unit, dark green', 'Wood', (0.17, 0.25, 0.22), 0),
    'top': ('Worktop, pale stone', 'Stone', (0.80, 0.78, 0.74), 0), 'white': ('Sanitary ceramic', 'Ceramic', (0.92, 0.92, 0.91), 0),
    'chrome': ('Chrome', 'Steel', (0.72, 0.74, 0.76), 0), 'hob': ('Glass hob and screens', 'Glass', (0.05, 0.05, 0.06), 0),
    'wall-tile': ('Glazed wall tile, sage', 'Ceramic', (0.55, 0.62, 0.54), 0), 'sofa': ('Linen, sand', 'Textile', (0.68, 0.61, 0.51), 0),
    'cushion': ('Cushion, rust', 'Textile', (0.62, 0.32, 0.20), 0), 'bed': ('Bed linen', 'Textile', (0.87, 0.86, 0.83), 0),
    'rug': ('Wool rug', 'Textile', (0.44, 0.47, 0.45), 0), 'lamp': ('Lamp shade, lit', 'Glass', (1.0, 0.93, 0.80), 0), 'plant': ('Leaves', 'Plant', (0.21, 0.36, 0.17), 0),
    'clay': ('Terracotta', 'Ceramic', (0.64, 0.36, 0.24), 0), 'skirt': ('Skirting, painted', 'Wood', (0.88, 0.87, 0.84), 0),
}
STYLE, MATERIAL = {}, {}
for k, (name, cat, rgb, tr) in MAT.items():
    STYLE[k] = E('IfcSurfaceStyle', name, 'BOTH', [E('IfcSurfaceStyleRendering', E('IfcColourRgb', None, *map(float, rgb)), float(tr), None, None, None, None, None, None, 'NOTDEFINED')])
    MATERIAL[k] = E('IfcMaterial', name, None, cat)

ZERO = E('IfcLocalPlacement', None, AX())
SITE = E('IfcSite', gid('site'), OH, 'Barri Gòtic, Barcelona', None, None, ZERO, None, None, 'ELEMENT', None, None, GROUND)
BUILDING = E('IfcBuilding', gid('building'), OH, 'Casa entre mitgeres (demo)', NOTE, None, E('IfcLocalPlacement', ZERO, AX()), None, 'Edifici d\'habitatges', 'ELEMENT')
LEVEL = E('IfcBuildingStorey', gid('storey'), OH, 'Planta 3', 'Pis 3r 1a, exterior', None, E('IfcLocalPlacement', BUILDING.ObjectPlacement, AX(0, 0, FLOOR)), None, None, 'ELEMENT', FLOOR)
for parent, kid in ((PROJECT, SITE), (SITE, BUILDING), (BUILDING, LEVEL)):
    E('IfcRelAggregates', gid('agg/' + kid.is_a()), OH, None, None, parent, [kid])
els, mats, status = [], {}, {}


def add(cls, name, k, state, ptype=None, mat=None, **more):
    items = []
    for m, mesh in sorted(k.m.items()):
        if not mesh.f: continue
        s = E('IfcTriangulatedFaceSet', E('IfcCartesianPointList3D', [tuple(map(float, p)) for p in mesh.v]), None, None, [tuple(i + 1 for i in t) for t in mesh.f])
        E('IfcStyledItem', s, [STYLE[m]]); items.append(s)
    e = E(cls, gid(f'{cls}/{name}'), OH, name, None, None, E('IfcLocalPlacement', LEVEL.ObjectPlacement, AX()),
          E('IfcProductDefinitionShape', None, None, [E('IfcShapeRepresentation', BODY, 'Body', 'Tessellation', items)]), **more)
    if ptype: e.PredefinedType = ptype
    els.append(e); mats.setdefault(mat or max(k.m, key=lambda m: len(k.m[m].f)), []).append(e); status.setdefault((cls, state), []).append(e)
    return e


# ── Walls ─────────────────────────────────────────────────────────────────────
TOP = H - 0.30                                      # underside of the fill; the beams hang below it


def wall_x(k, mat, x0, x1, y0, y1, holes=(), z1=TOP, z0=0.0):
    """A wall along x with openings (x from, x to, sill, head)."""
    pen = x0
    for a, b, lo, hi in sorted(holes):
        k.box(mat, pen, y0, z0, a, y1, z1)
        if lo > z0: k.box(mat, a, y0, z0, b, y1, lo)
        if hi < z1: k.box(mat, a, y0, hi, b, y1, z1)
        pen = b
    k.box(mat, pen, y0, z0, x1, y1, z1); return k


def wall_y(k, mat, y0, y1, x0, x1, holes=(), z1=TOP, z0=0.0):
    pen = y0
    for a, b, lo, hi in sorted(holes):
        k.box(mat, x0, pen, z0, x1, a, z1)
        if lo > z0: k.box(mat, x0, a, z0, x1, b, lo)
        if hi < z1: k.box(mat, x0, a, hi, x1, b, z1)
        pen = b
    k.box(mat, x0, pen, z0, x1, y1, z1); return k


BALC = [(1.35, 2.55), (5.05, 6.25), (8.05, 9.25)]   # the three ways out to the balconies
PATIO = [(5.05, 5.75, 1.15, 2.25), (7.55, 8.75, 0.95, 2.25)]
k = wall_x(Kit(), 'stone', left(0), right(0), 0.06, D0 - 0.03, [(a, b, 0.0, 2.55) for a, b in BALC], z0=-0.02, z1=H - 0.06)
wall_x(k, 'plaster-out', left(0), right(0), 0.0, 0.06, [(a, b, 0.0, 2.55) for a, b in BALC], z0=-0.02, z1=H - 0.06)
wall_x(k, 'plaster', 0.3, right(0) - 0.3, D0 - 0.03, D0, [(a, b, 0.0, 2.55) for a, b in BALC])
for a, b in BALC:                                   # splayed stone surround
    k.box('stone-bal', a - 0.16, -0.03, 0, a, 0.02, 2.55); k.box('stone-bal', b, -0.03, 0, b + 0.16, 0.02, 2.55); k.box('stone-bal', a - 0.22, -0.05, 2.55, b + 0.22, 0.02, 2.78)
add('IfcWall', 'Façana al carrer', k, 'EXISTING', 'SOLIDWALL', 'stone')
for name, x, out in (('Mitgera esquerra', left, 1), ('Mitgera dreta', right, -1)):
    k = Kit(); a = lambda y, d: x(y) + out * d
    k.prism('brick', [(a(D0, 0), D0), (a(D0, .27), D0), (a(D1 + .3, .27), D1 + .3), (a(D1 + .3, 0), D1 + .3)], 'z', -0.02, H - 0.06)
    k.prism('plaster', [(a(D0, .27), D0), (a(D0, .29), D0), (a(D1, .29), D1), (a(D1, .27), D1)], 'z', 0, TOP)
    add('IfcWall', name, k, 'EXISTING', 'SOLIDWALL', 'brick')
HALL_GAP = (4.62, 5.52)
k = wall_y(Kit(), 'brick', D0, D1, MID + 0.02, MID + TH - 0.02, [(3.35, 4.17, 0, 2.08), (*HALL_GAP, 0, 2.35), (6.95, 7.73, 0, 2.08)])
for x0, x1 in ((MID, MID + 0.02), (MID + TH - 0.02, MID + TH)): wall_y(k, 'plaster', D0, D1, x0, x1, [(3.35, 4.17, 0, 2.08), (*HALL_GAP, 0, 2.35), (6.95, 7.73, 0, 2.08)])
add('IfcWall', 'Paret de càrrega central', k, 'EXISTING', 'SOLIDWALL', 'brick')
DOOR = (1.55, 2.45)
k = wall_x(Kit(), 'brick', left(D1) + .29, right(D1) - .29, D1 + .02, D1 + .28, [(*DOOR, 0, 2.15)] + PATIO)
wall_x(k, 'plaster', left(D1) + .29, right(D1) - .29, D1, D1 + .02, [(*DOOR, 0, 2.15)] + PATIO)
add('IfcWall', 'Paret del replà i del pati', k, 'EXISTING', 'SOLIDWALL', 'brick')
k = Kit()                                           # the new opening is carried by a steel beam
for z0, z1, d in ((2.35, 2.362, .1), (2.362, 2.538, .006), (2.538, 2.55, .1)): k.box('steel', MID + TH / 2 - d, HALL_GAP[0] - .25, z0, MID + TH / 2 + d, HALL_GAP[1] + .25, z1)
add('IfcBeam', 'Estintolament HEB 200', k, 'NEW', 'LINTEL')
NEWW = [('Envà vestidor', wall_x(Kit(), 'gyps', left(4.4) + .29, 3.02, 4.36, 4.46), 'NEW'),
        ('Envà passadís', wall_y(Kit(), 'gyps', 4.46, 6.36, 2.92, 3.02, [(5.0, 5.72, 0, 2.08)]), 'NEW'),
        ('Envà rebedor', wall_x(Kit(), 'gyps', left(6.4) + .29, 3.02, 6.36, 6.46), 'NEW'),
        ('Envà sala - bany i dormitori', wall_x(Kit(), 'gyps', MID + TH, right(5.7) - .29, 5.66, 5.78, [(8.95, 9.77, 0, 2.08)]), 'NEW'),
        ('Envà bany - dormitori', wall_y(Kit(), 'gyps', 5.78, D1, 6.62, 6.74), 'NEW')]
for n, k, s in NEWW: add('IfcWall', n, k, s, 'PARTITIONING', 'gyps')
k = Kit()                                           # tiles of the bathroom, 7.5 x 15 cm with joints
for i in range(14):
    for j in range(29):
        x0 = MID + TH + .01 + i * .157
        if x0 + .15 > 6.62: continue
        if not (4.9 < x0 + .1 < 5.85 and 1.05 < j * .078 + .04 < 2.33): k.box('wall-tile', x0, D1 - .012, .02 + j * .078, x0 + .151, D1 - .002, .02 + j * .078 + .072, 'nb')
        k.box('wall-tile', x0, 5.782, .02 + j * .078, x0 + .151, 5.792, .02 + j * .078 + .072, 'sb')
add('IfcCovering', 'Enrajolat del bany', k, 'NEW', 'CLADDING')

# ── What the flat opens onto: the light well and the landing with the stair ────
WELL = (4.75, 9.1, D1 + .28, D1 + 2.5); LAND = (0.15, 3.75, D1 + .28, D1 + 4.7)
k = Kit(); x0, x1, y0, y1 = WELL
k.box('plaster', x0 - .15, y0, -.02, x0, y1 + .15, H - .06); k.box('plaster', x1, y0, -.02, x1 + .15, y1 + .15, H - .06); k.box('plaster', x0, y1, -.02, x1, y1 + .15, H - .06)
for x in (x0 + .22, x0 + .42): k.tube('clay', [(x, y1 - .08, -.02), (x, y1 - .08, H - .06)], .05, 12)
add('IfcWall', 'Pati de llums', k, 'EXISTING', 'SOLIDWALL', 'plaster')
k = Kit(); x0, x1, y0, y1 = LAND
k.box('plaster', x0, y0, -.02, x0 + .15, y1, H - .06); k.box('plaster', x1 - .15, y0, -.02, x1, y1, H - .06); k.box('plaster', x0 + .15, y1 - .15, -.02, x1 - .15, y1, H - .06)
add('IfcWall', "Caixa d'escala", k, 'EXISTING', 'SOLIDWALL', 'plaster')
add('IfcSlab', 'Replà', Kit().box('tile-a', x0 + .15, y0, -.2, x1 - .15, y0 + 1.35, 0.0), 'EXISTING', 'LANDING')
k = Kit(); mx = (x0 + x1) / 2; n = 9; rise, go = H / 18, .27
for i in range(n):
    y = y0 + 1.35 + i * go
    k.soft('stone-bal', mx + .06, y, i * rise, x1 - .15, y + go + .02, (i + 1) * rise, .012, 'x'); k.soft('stone-bal', x0 + .15, y, -(i + 1) * rise - .04, mx - .06, y + go + .02, -(i + 1) * rise, .012, 'x')
add('IfcStairFlight', "Tram d'escala", k, 'EXISTING', 'STRAIGHT')
k = Kit()
for i in range(n + 1): k.tube('iron', [(mx + .03, y0 + 1.4 + i * go, i * rise), (mx + .03, y0 + 1.4 + i * go, i * rise + .95)], .009, 6)
k.tube('door-old', [(mx + .03, y0 + 1.4, .95), (mx + .03, y0 + 1.4 + n * go, n * rise + .95)], .024, 10)
add('IfcRailing', "Barana de l'escala", k, 'EXISTING', 'HANDRAIL')

# ── Floor and ceiling ─────────────────────────────────────────────────────────
OUTL = [(left(D0) + .02, D0), (right(D0) - .02, D0), (right(D1) - .02, D1 + .28), (left(D1) + .02, D1 + .28)]
add('IfcSlab', 'Forjat planta 3', Kit().prism('fill', OUTL, 'z', -0.22, -0.02), 'EXISTING', 'FLOOR')
add('IfcSlab', 'Forjat planta 4', Kit().prism('fill', OUTL, 'z', H - 0.19, H - 0.06), 'EXISTING', 'FLOOR')
n, y = 0, D0 + 0.34
ys = []
while y < D1 - 0.1: ys.append(y); y += 0.62
for i, y in enumerate(ys):
    for lo, hi, side in ((left(y) + .15, MID + .12, 'esquerra'), (MID + TH - .12, right(y) - .15, 'dreta')):
        add('IfcBeam', f'Biga de fusta {side} {i + 1}', Kit().soft('timber', lo, y - .065, TOP - 0.10, hi, y + .065, H - 0.15, .012, 'x'), 'EXISTING', 'JOIST')
k = Kit()
for a, b in zip([D0 - .28] + ys, ys + [D1 + .28]):
    lo, hi = max(a + .06, D0), min(b - .06, D1); m, r = (lo + hi) / 2, (hi - lo) / 2
    arc = [(m + r * math.cos(math.pi * t / 10), H - 0.29 + 0.10 * math.sin(math.pi * t / 10)) for t in range(11)]
    for x0, x1 in ((left(m) + .29, MID), (MID + TH, right(m) - .29)): k.prism('vault', arc + [(lo, H - .17), (hi, H - .17)], 'x', x0, x1)
add('IfcCovering', 'Revoltons', k, 'EXISTING', 'CEILING')


def hydraulic(x0, y0, x1, y1, border=1):
    """20 cm tiles: a field with a star made of small pieces, and a plain border."""
    k, s = Kit(), 0.2; nx, ny = max(1, round((x1 - x0) / s)), max(1, round((y1 - y0) / s)); sx, sy = (x1 - x0) / nx, (y1 - y0) / ny
    for i in range(nx):
        for j in range(ny):
            a, b, c, d = x0 + i * sx + .0015, y0 + j * sy + .0015, x0 + (i + 1) * sx - .0015, y0 + (j + 1) * sy - .0015; mx, my = (a + c) / 2, (b + d) / 2
            q = lambda m, *p: k[m].face(*[(u, v, 0.0) for u, v in p])
            if min(i, j, nx - 1 - i, ny - 1 - j) < border: q('tile-c', (a, b), (c, b), (c, d), (a, d)); continue
            e = 'tile-b' if (i + j) % 2 else 'tile-c'
            q('tile-a', (mx, b), (c, my), (mx, d), (a, my))
            for p0, p1, p2 in (((a, b), (mx, b), (a, my)), ((c, b), (c, my), (mx, b)), ((c, d), (mx, d), (c, my)), ((a, d), (a, my), (mx, d))): q(e, p0, p1, p2)
    return k


def boards(x0, y0, x1, y1):
    return Kit().tiles(('oak-a', 'oak-b', 'oak-c', 'oak-a'), x0, x1, 1.15, [((lambda x, y=y: y), (lambda x, y=y: min(y + .14, y1))) for y in [y0 + i * .14 for i in range(math.ceil((y1 - y0) / .14))]], 0.0, gap=.002, shift=.45)


ROOMS = {  # name: long name, x0, y0, x1, y1, finish, category
    'Sala i cuina': ('Sala-menjador-cuina', MID + TH, D0, right(3) - .29, 5.66, 'tile'), 'Dormitori 1': ('Dormitori principal', left(2.5) + .29, D0, MID, 4.36, 'oak'),
    'Vestidor': ('Vestidor i bugaderia', left(5) + .29, 4.46, 2.92, 6.36, 'oak'), 'Passadís': ('Passadís', 3.02, 4.36, MID, 6.46, 'oak'),
    'Rebedor': ('Rebedor', left(7.5) + .29, 6.46, MID, D1, 'tile'), 'Bany': ('Bany', MID + TH, 5.78, 6.62, D1, 'tile'), 'Dormitori 2': ('Dormitori 2, al pati', 6.74, 5.78, right(7) - .29, D1, 'oak'),
}
spaces = []
for n, (long, x0, y0, x1, y1, fin) in ROOMS.items():
    add('IfcCovering', f'Paviment {n.lower()}', hydraulic(x0, y0, x1, y1, 1 if n != 'Bany' else 0) if fin == 'tile' else boards(x0, y0, x1, y1), 'EXISTING' if n in ('Sala i cuina', 'Rebedor') else 'NEW', 'FLOORING',
        'tile-a' if fin == 'tile' else 'oak-a')
    s = E('IfcSpace', gid('space/' + n), OH, n, None, None, E('IfcLocalPlacement', LEVEL.ObjectPlacement, AX()), None, long, 'ELEMENT', 'INTERNAL'); spaces.append(s)
    E('IfcRelDefinesByProperties', gid('rq/' + n), OH, None, None, [s], E('IfcElementQuantity', gid('q/' + n), OH, 'Qto_SpaceBaseQuantities', None, None,
      [E('IfcQuantityArea', 'NetFloorArea', None, None, round((x1 - x0) * (y1 - y0), 2)), E('IfcQuantityLength', 'Height', None, None, round(TOP - .1, 2))]))
E('IfcRelAggregates', gid('agg/spaces'), OH, None, None, LEVEL, spaces)

# ── Doors and windows ─────────────────────────────────────────────────────────


def leaf(k, mat, w, h, t=.045):
    """A leaf from x = 0 to w, y = 0 to t, with two sunk panels each side."""
    st = .11; k.box(mat, 0, 0, 0, st, t, h); k.box(mat, w - st, 0, 0, w, t, h)
    for z0, z1 in ((0, .2), (.95, 1.08), (h - .12, h)): k.box(mat, st, 0, z0, w - st, t, z1)
    for z0, z1 in ((.2, .95), (1.08, h - .12)): k.box(mat, st, .012, z0, w - st, t - .012, z1)
    for y, d in ((-.05, 1), (t + .012, 1)): k.soft('brass', w - .17, y, 1.0, w - .05, y + .038, 1.018, .008, 'x')
    return k


def door(name, x, y, w, h, wall, along, mat='door', open_=1.25, side=1, state='NEW'):
    k = Kit(); j = Kit(); d = wall / 2 + .012
    for a, b in ((-.06, .012), (w - .012, w + .06)): j.box(mat, a, -d, 0, b, d, h + .06)
    j.box(mat, .012, -d, h - .012, w - .012, d, h + .06)
    k.merge(j); lv = leaf(Kit(), mat, w - .03, h - .02); k.merge(lv, .015, side * .02, .005, side * open_)
    e = Kit().merge(k, x, y, 0, math.pi / 2 if along == 'y' else 0)
    add('IfcDoor', name, e, state, 'DOOR', mat, OverallHeight=float(h), OverallWidth=float(w))


door('Porta dormitori 1', MID + TH / 2, 3.35, .82, 2.08, TH, 'y', side=1)
door('Porta bany', MID + TH / 2, 6.95, .78, 2.08, TH, 'y', side=-1, open_=1.2)
door('Porta vestidor', 2.97, 5.0, .72, 2.08, .1, 'y', side=1, open_=1.3)
door('Porta dormitori 2', 8.95, 5.72, .82, 2.08, .12, 'x', side=1, open_=1.35)
door('Porta d\'entrada', DOOR[0], D1 + .14, .9, 2.15, .28, 'x', 'door-old', open_=0.0, state='EXISTING')


def sash(k, w, z0, z1, rails):
    s = .058; k.box('frame', 0, 0, z0, s, .05, z1); k.box('frame', w - s, 0, z0, w, .05, z1); k.box('frame', s, 0, z0, w - s, .05, z0 + s); k.box('frame', s, 0, z1 - s, w - s, .05, z1)
    for z in rails: k.box('frame', s, .01, z - .014, w - s, .04, z + .014)
    k.box('glass', s, .02, z0 + s, w - s, .03, z1 - s); return k


for i, (a, b) in enumerate(BALC):
    k, w = Kit(), b - a
    for x0, x1 in ((a, a + .05), (b - .05, b)): k.box('frame', x0, .30, 0, x1, .38, 2.55)
    k.box('frame', a + .05, .30, 2.49, b - .05, .38, 2.55); k.box('frame', a + .05, .30, 0, b - .05, .38, .025)
    half = (w - .1) / 2; op = .0 if i != 1 else 1.35
    k.merge(sash(Kit(), half, .03, 2.48, (.55, 1.2, 1.85)), a + .05, .315, 0, op)
    r = sash(Kit(), half, .03, 2.48, (.55, 1.2, 1.85)); m = Kit()
    for mt, o in r.m.items():
        for t in o.f: m[mt].face(*[(half - o.v[j][0] - half, o.v[j][1], o.v[j][2]) for j in reversed(t)])
    k.merge(m, b - .05, .315, 0, -op)
    add('IfcWindow', f'Balconera {i + 1}', k, 'NEW', 'WINDOW', 'frame', OverallHeight=2.55, OverallWidth=round(w, 3))
    k = Kit()                                       # louvred shutters folded back in the depth of the wall
    for x0, x1 in ((a + .005, a + .04), (b - .04, b - .005)):
        k.box('shutter', x0, .02, .03, x1, .07, 2.5); k.box('shutter', x0, .24, .03, x1, .29, 2.5)
        for j in range(30): k.box('shutter', x0 + .008, .07, .09 + j * .08, x1 - .008, .24, .09 + j * .08 + .045)
    add('IfcShadingDevice', f'Persiana de llibret {i + 1}', k, 'EXISTING', 'SHUTTER')
    k = Kit().soft('stone-bal', a - .28, -.62, -.14, b + .28, 0.0, -.03, .02, 'x')
    for x in (a - .1, b + .02): k.prism('stone-bal', [(-.42, -.14), (0, -.14), (0, -.42), (-.12, -.36)], 'x', x, x + .08)
    add('IfcSlab', f'Llosana {i + 1}', k, 'EXISTING', 'FLOOR')
    k = Kit(); x0, x1, y0 = a - .24, b + .24, -.58
    for z in (.02, 1.0): k.box('iron', x0, y0, z, x1, y0 + .035, z + .014); k.box('iron', x0, y0, z, x0 + .035, 0, z + .014); k.box('iron', x1 - .035, y0, z, x1, 0, z + .014)
    q = round((x1 - x0) / .105)
    for j in range(q + 1):
        x = x0 + .0175 + j * (x1 - x0 - .035) / q; k.tube('iron', [(x, y0 + .0175, -.03), (x, y0 + .0175, 1.01)], .0075, 6)
        if j % 2: k.lathe('iron', [(.0075, .47), (.018, .5), (.0075, .53)], 8, x, y0 + .0175)
    for j in range(1, 6):
        for x in (x0 + .0175, x1 - .0175): k.tube('iron', [(x, y0 + j * .097, -.03), (x, y0 + j * .097, 1.01)], .0075, 6)
    add('IfcRailing', f'Barana de ferro {i + 1}', k, 'EXISTING', 'BALUSTRADE')
for i, (a, b, lo, hi) in enumerate(PATIO):
    k = Kit(); k.merge(sash(Kit(), (b - a) / (1 if i == 0 else 2), 0, hi - lo, ()), a, D1 + .12, lo)
    if i: k.merge(sash(Kit(), (b - a) / 2, 0, hi - lo, ()), (a + b) / 2, D1 + .12, lo)
    k.box('stone-bal', a - .04, D1 - .03, lo - .03, b + .04, D1 + .12, lo)
    add('IfcWindow', f'Finestra al pati {i + 1}', k, 'NEW', 'WINDOW', 'frame', OverallHeight=round(hi - lo, 3), OverallWidth=round(b - a, 3))

# ── Fittings and furniture ────────────────────────────────────────────────────
X1 = right(4) - .29
k = Kit()                                           # kitchen along the right party wall and the back partition
for j in range(4):
    y0 = 3.02 + j * .64; k.box('unit', X1 - .60, y0, .10, X1 - .02, y0 + .64, .86); k.box('unit', X1 - .622, y0 + .004, .11, X1 - .60, y0 + .636, .85); k.soft('brass', X1 - .645, y0 + .22, .78, X1 - .622, y0 + .42, .795, .005, 'y')
k.box('steel', X1 - .55, 3.02, 0, X1 - .02, 5.58, .10); k.soft('top', X1 - .65, 2.98, .86, X1 - .01, 5.62, .90, .006, 'y')
k.box('hob', X1 - .55, 3.75, .90, X1 - .08, 4.35, .908); k.box('chrome', X1 - .52, 4.75, .901, X1 - .14, 5.35, .904)
k.tube('chrome', [(X1 - .1, 5.05, .9), (X1 - .1, 5.05, 1.2), (X1 - .16, 5.05, 1.27), (X1 - .28, 5.05, 1.24)], .013, 10)
for j in range(2): k.box('unit', X1 - .36, 4.45 + j * .57, 1.45, X1 - .02, 5.02 + j * .57, 2.15); k.box('unit', X1 - .38, 4.455 + j * .57, 1.455, X1 - .36, 5.015 + j * .57, 2.145)
k.prism('chrome', [(X1 - .5, 1.6), (X1 - .02, 1.6), (X1 - .02, 2.3), (X1 - .28, 2.3), (X1 - .28, 1.85)], 'y', 3.75, 4.35)
for i in range(11):
    for j in range(8): k.box('wall-tile', X1 - .012, 3.02 + i * .235, .905 + j * .078, X1 - .003, 3.02 + i * .235 + .229, .905 + j * .078 + .072, 'eb')
add('IfcFurniture', 'Mobles de cuina', k, 'NEW')
k = Kit()                                           # island
k.box('unit', 6.9, 3.35, .08, 8.5, 4.05, .86); k.soft('top', 6.75, 3.1, .86, 8.55, 4.1, .90, .008, 'x')
for j in range(3):
    x = 7.1 + j * .52; k.lathe('door-old', [(.17, .64), (.18, .66), (.175, .68)], 20, x, 2.88, 'tb')
    for c, s in ((1, 1), (1, -1), (-1, 1), (-1, -1)): k.tube('iron', [(x + .15 * c, 2.88 + .15 * s, 0), (x + .09 * c, 2.88 + .09 * s, .64)], .009, 6)
add('IfcFurniture', 'Illa i tamborets', k, 'NEW')


def sofa(k, x, y, w=2.2, d=.92):
    k.soft('sofa', x, y, .12, x + w, y + d, .40, .05, 'x'); k.soft('sofa', x, y + d - .24, .40, x + w, y + d, .82, .07, 'x')
    for a in (x, x + w - .2): k.soft('sofa', a, y, .12, a + .2, y + d, .60, .06, 'y')
    for j in range(2): k.soft('sofa', x + .21 + j * (w - .42) / 2, y + .02, .40, x + .2 + (j + 1) * (w - .42) / 2, y + d - .24, .52, .04, 'x')
    for a, m in ((x + .26, 'cushion'), (x + w - .7, 'rug')): k.soft(m, a, y + d - .40, .52, a + .44, y + d - .26, .90, .05, 'z')
    for a in (x + .08, x + w - .12):
        for b in (y + .06, y + d - .1): k.box('door-old', a, b, 0, a + .04, b + .04, .12)


k = Kit(); sofa(k, 4.75, 1.95, 2.0); add('IfcFurniture', 'Sofà', Kit().merge(k), 'NEW')
add('IfcFurniture', 'Catifa', Kit().box('rug', 4.7, .72, 0.0, 6.9, 1.9, .012), 'NEW')
k = Kit().lathe('door-old', [(.42, .34), (.43, .355), (.43, .375), (.42, .39)], 32, 5.75, 1.32, 'tb').tube('iron', [(5.75, 1.32, .01), (5.75, 1.32, .34)], .03, 12).lathe('iron', [(.24, .012), (.24, .024), (.03, .04)], 24, 5.75, 1.32)
add('IfcFurniture', 'Taula baixa', k, 'NEW')
k = Kit().soft('door-old', 8.0, .95, .71, 9.75, 1.85, .745, .01, 'x')
for x in (8.1, 9.6):
    for y in (1.05, 1.7): k.box('door-old', x, y, 0, x + .05, y + .05, .71)
for x, y, s in ((8.25, .62, 1), (9.0, .62, 1), (8.25, 1.75, -1), (9.0, 1.75, -1)):
    k.soft('door-old', x, y, .44, x + .42, y + .42, .465, .01); b = y if s > 0 else y + .39
    k.soft('door-old', x + .02, b, .62, x + .40, b + .025, .84, .008, 'x')
    for a in (x + .02, x + .37):
        for c in (y + .02, y + .37): k.tube('door-old', [(a + .015, c + .015, 0), (a + .015, c + .015, .84 if c == (y + .02 if s > 0 else y + .37) else .44)], .014, 8)
add('IfcFurniture', 'Taula i cadires', k, 'NEW')


def bed(x, y, w, l):
    k = Kit().box('door-old', x, y, .10, x + w, y + l, .28).soft('bed', x + .02, y + .02, .28, x + w - .02, y + l - .02, .50, .05, 'y').soft('door-old', x - .03, y + l, 0, x + w + .03, y + l + .05, 1.05, .01, 'x')
    k.soft('rug', x + .0, y + .01, .30, x + w, y + l * .55, .515, .05, 'y')
    n = 2 if w > 1.2 else 1
    for j in range(n): k.soft('bed', x + .08 + j * w / n, y + l - .50, .50, x + w / n - .08 + j * w / n, y + l - .08, .62, .05, 'x')
    return k


add('IfcFurniture', 'Llit doble', bed(1.15, 2.2, 1.6, 2.05), 'NEW'); add('IfcFurniture', 'Llit individual', bed(right(7) - 1.25, 6.45, .9, 2.0), 'NEW')
k = Kit()
for j in range(4): k.box('door', left(5) + .30, 4.48 + j * .46, .06, left(5) + .90, 4.93 + j * .46, 2.35); k.soft('brass', left(5) + .90, 4.86 + j * .46, 1.0, left(5) + .915, 4.875 + j * .46, 1.25, .004)
add('IfcFurniture', 'Armari del vestidor', k, 'NEW')
k = Kit().box('door-old', 6.76, 6.0, .72, 7.31, 7.2, .75)
for y in (6.03, 7.13): k.box('door-old', 6.79, y, 0, 7.28, y + .04, .72)
k.box('hob', 6.80, 6.35, .80, 6.815, 6.9, 1.12); add('IfcFurniture', 'Escriptori', k, 'NEW')
k = Kit(); x = MID + TH                             # bathroom
k.soft('white', x + .05, 5.80, .0, x + 1.75, 6.60, .02, .01); k.box('glass', x + 1.05, 6.60, .02, x + 1.75, 6.61, 2.0)
k.tube('chrome', [(x + .06, 6.2, 1.0), (x + .06, 6.2, 2.1), (x + .3, 6.2, 2.14)], .011, 8).lathe('chrome', [(.11, 2.11), (.11, 2.125)], 24, x + .32, 6.2, 'tb')
add('IfcSanitaryTerminal', 'Plat de dutxa', k, 'NEW', 'SHOWER', 'white')
k = Kit().soft('door-old', 5.95, 7.35, .45, 6.6, 8.35, .80, .01, 'y').soft('white', 6.0, 7.55, .80, 6.5, 8.15, .92, .06).box('hob', 6.602, 7.4, 1.1, 6.612, 8.3, 1.9)
k.tube('chrome', [(6.55, 7.85, .80), (6.55, 7.85, 1.08), (6.42, 7.85, 1.06)], .012, 8); add('IfcSanitaryTerminal', 'Lavabo', k, 'NEW', 'WASHHANDBASIN', 'white')
k = Kit().soft('white', 5.02, 8.36, .38, 5.42, 8.58, .84, .03).lathe('white', [(.10, .0), (.13, .2), (.19, .36), (.2, .41), (.19, .43)], 28, 5.22, 8.12, 't').soft('white', 5.04, 8.1, .30, 5.40, 8.4, .43, .05)
add('IfcSanitaryTerminal', 'Vàter', k, 'NEW', 'TOILETPAN', 'white')
for n, x, y, z in (('sala', 5.75, 1.6, 2.15), ('taula', 8.87, 1.4, 1.75), ('illa 1', 7.2, 3.6, 1.8), ('illa 2', 8.1, 3.6, 1.8), ('dormitori 1', 1.95, 2.2, 2.2), ('dormitori 2', 8.2, 7.2, 2.2), ('rebedor', 2.1, 7.5, 2.2), ('passadís', 3.55, 5.4, 2.3), ('bany', 5.4, 7.2, 2.35)):
    k = Kit().tube('iron', [(x, y, z + .16), (x, y, TOP - .11)], .004, 5).lathe('iron', [(.045, z + .13), (.03, z + .165)], 16, x, y, 't').lathe('lamp', [(.13, z), (.16, z + .05), (.12, z + .11), (.045, z + .14)], 28, x, y, 'b')
    add('IfcLightFixture', f'Llum {n}', k, 'NEW', 'POINTSOURCE', 'lamp')
for i, (x, y, s) in enumerate(((1.12, -.35, 1), (6.42, -.4, .8), (7.88, -.38, 1), (10.05, .85, 1.7))):
    k = Kit().lathe('clay', [(.09 * s, 0), (.13 * s, .22 * s), (.14 * s, .22 * s), (.14 * s, .25 * s)], 20, x, y, 'b'); z = -.03 if y < 0 else 0
    for j in range(22):
        a, r, h = j * 2.4, (.05 + .012 * j) * s, (.55 - .013 * j) * s; c, d = math.cos(a), math.sin(a); u, v = -d * .035 * s, c * .035 * s
        for sg in (1, -1): k['plant'].face(*[(x + p, y + q, .24 * s + t) for p, q, t in ((0, 0, 0), (r * c * .6 + u, r * d * .6 + v, h * .7), (r * c * 1.3, r * d * 1.3, h), (r * c * .6 - u, r * d * .6 - v, h * .7))][::sg])
    add('IfcFurniture', f'Test amb planta {i + 1}', Kit().merge(k, 0, 0, z), 'NEW')

# ── Data ──────────────────────────────────────────────────────────────────────
E('IfcRelContainedInSpatialStructure', gid('in'), OH, None, None, els, LEVEL)
for m, l in mats.items(): E('IfcRelAssociatesMaterial', gid('mat/' + m), OH, None, None, l, MATERIAL[m])


def pset(name, objs, props, key):
    E('IfcRelDefinesByProperties', gid(f'rel/{name}/{key}'), OH, None, None, objs, E('IfcPropertySet', gid(f'pset/{name}/{key}'), OH, name, None, props))


V = lambda n, v: E('IfcPropertySingleValue', n, None, E('IfcBoolean', v) if isinstance(v, bool) else E('IfcReal', v) if isinstance(v, float) else E('IfcInteger', v) if isinstance(v, int) else E('IfcLabel', v), None)
COMMON = {'IfcWall': 'Wall', 'IfcSlab': 'Slab', 'IfcBeam': 'Beam', 'IfcDoor': 'Door', 'IfcWindow': 'Window', 'IfcCovering': 'Covering', 'IfcRailing': 'Railing', 'IfcShadingDevice': 'ShadingDevice',
          'IfcStairFlight': 'StairFlight', 'IfcSanitaryTerminal': None, 'IfcLightFixture': 'LightFixtureType', 'IfcFurniture': None}
for (cls, state), l in status.items():
    st = E('IfcPropertyEnumeratedValue', 'Status', None, [E('IfcLabel', state)], None)
    if COMMON[cls]: pset(f'Pset_{COMMON[cls]}Common' if cls != 'IfcLightFixture' else 'Pset_LightFixtureTypeCommon', l, [st] + ([V('LoadBearing', True)] if cls == 'IfcBeam' else []), f'{cls}/{state}')
pset('IFCVO_Provenance', [BUILDING], [V('DataStatus', 'DEMO'), V('Outline', 'OpenStreetMap way 667242827 (ODbL)'), V('Storeys', 6), V('Interior', 'Invented; not a survey of any home')], 'b')
pset('Pset_BuildingCommon', [BUILDING], [V('NumberOfStoreys', 6)], 'b')
f.header.file_name.name = 'gothic-quarter-flat.ifc'; f.header.file_name.time_stamp = '2026-12-25T00:00:00'; f.header.file_description.description = ('ViewDefinition [DesignTransferView]',)
f.write(OUT)
print(os.path.basename(OUT), f'{os.path.getsize(OUT) / 1e6:.2f} MB', len(els), 'elements', sum(len(i.CoordIndex) for i in f.by_type('IfcTriangulatedFaceSet')), 'triangles', round(_e, 1), round(_n, 1), 'yaw', round(math.degrees(YAW), 1))
