#!/usr/bin/env python3
"""Base station of a gondola, as IFC4X3: at El Tarter (Andorra) or Reinswald (South Tyrol).

    python scripts/samples/build-ski-base-station.py [tarter|reinswald] [out.ifc]     (needs ifcopenshell >= 0.8)

WHAT IS MAPPED (OpenStreetMap, ODbL): where the lift starts (PLACES), which way
it leaves, its name, and how many its cabins take.

WHAT IS NOT: everything else. The building is ours and invented: it is NOT the
station that stands there, and no drawing or photograph of that one was used.
Sizes are typical of a gondola with one rope; every element says so in
IFCVO_Provenance.

Frame: the origin is under the drive wheel, on the snow; x along the line, up
the hill; y to its left; z up. The rope is at ROPE and as wide as the wheel,
which is what the map gives a gondola of this kind (lift-types.ts), so the
mapped line runs onto the wheel. Same input, same bytes: ids come from names.
"""
import math
import os
import re
import sys
import uuid

import ifcopenshell
import ifcopenshell.guid

# ── Place: the first two points of the mapped lift ───────────────────────────
PLACES = {
    'tarter': {'file': 'base-station-demo.ifc', 'at': (42.57851, 1.646087, 42.5686127, 1.642872), 'zone': 31, 'ground': 1705.0, 'ns': '0b8f3f1a-52c4-4b0e-8d57-3f1f0a9d5211',
               'way': 'w52110420', 'ref': 'T2', 'name': 'TC10 Tarter', 'axis': 'Axis of lift T2, TC10 Tarter', 'lift': 'lift T2', 'sign': 'TC10 TARTER', 'long': 'Gondola base station, El Tarter', 'site': 'El Tarter, ski base', 'cabin': 10, 'span': 26.96},
    'reinswald': {'file': 'reinswald-gondola-station.ifc', 'at': (46.6881946, 11.420581, 46.6886615, 11.4218846), 'zone': 32, 'ground': 1566.0, 'ns': '6f1f2f0e-3a51-4d53-9b1c-9d1d6f0a7c42',
                  'way': 'w28167475', 'ref': None, 'name': 'Reinswald', 'axis': 'Axis of the gondola Reinswald', 'lift': 'the gondola', 'sign': 'REINSWALD', 'rise': 1.2, 'clear': 0.82, 'long': 'Gondola valley station, Reinswald', 'site': 'Reinswald, valley station of the gondola', 'cabin': 6, 'span': 112.26},
}
ARGS = sys.argv[1:]
KEY = ARGS.pop(0) if ARGS and ARGS[0] in PLACES else 'tarter'
PLACE = PLACES[KEY]
OUT = ARGS[0] if ARGS else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/models/ski', PLACE['file'])
LAT0, LON0, LAT1, LON1 = PLACE['at']
RAISED = PLACE.get('rise', 0)                       # of the deck and all on it over the ground under the wheel: on a slope the front must clear it
H0 = PLACE['ground']                                # rounded down; the map sets the building on its own relief


def utm(lat, lon):
    """ETRS89 / UTM of the zone, to the millimetre (Krueger series)."""
    a, fl, k0 = 6378137.0, 1 / 298.257222101, 0.9996
    n = fl / (2 - fl)
    A = a / (1 + n) * (1 + n ** 2 / 4 + n ** 4 / 64)
    al = (n / 2 - 2 * n ** 2 / 3 + 5 * n ** 3 / 16, 13 * n ** 2 / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240)
    p, dl = math.radians(lat), math.radians(lon - (PLACE['zone'] * 6 - 183))
    s = 2 * math.sqrt(n) / (1 + n)
    t = math.sinh(math.atanh(math.sin(p)) - s * math.atanh(s * math.sin(p)))
    xi, eta = math.atan2(t, math.cos(dl)), math.atanh(math.sin(dl) / math.sqrt(1 + t * t))
    e = eta + sum(q * math.cos(2 * (j + 1) * xi) * math.sinh(2 * (j + 1) * eta) for j, q in enumerate(al))
    m = xi + sum(q * math.sin(2 * (j + 1) * xi) * math.cosh(2 * (j + 1) * eta) for j, q in enumerate(al))
    return 500000 + k0 * A * e, k0 * A * m


E0, N0 = utm(LAT0, LON0)
_e, _n = utm(LAT1, LON1)
_l = math.hypot(_e - E0, _n - N0)
XA, XO = (_e - E0) / _l, (_n - N0) / _l             # the line's direction on the grid


def dms(v):
    t = round(abs(v) * 3600e6)
    return tuple(int(math.copysign(x, v)) for x in (t // 3600000000, t // 60000000 % 60, t // 1000000 % 60, t % 1000000))


LAT, LON = dms(LAT0), dms(LON0)

f = ifcopenshell.file(schema='IFC4X3_ADD2')
NS = uuid.UUID(PLACE['ns'])
_used = {}


def gid(key):
    n = _used[key] = _used.get(key, 0) + 1
    return ifcopenshell.guid.compress(uuid.uuid5(NS, f'{key}#{n}').hex)


def E(cls, *a, **k):
    return f.create_entity(cls, *a, **k)


STAMP = 1798156800
_org = E('IfcOrganization', Name='IFC Viewer Online')
_per = E('IfcPerson', FamilyName='IFC Viewer Online demo')
_po = E('IfcPersonAndOrganization', _per, _org)
_app = E('IfcApplication', _org, '1.0', 'Gondola station demo builder (IfcOpenShell)', 'ski-base-station')
OH = E('IfcOwnerHistory', _po, _app, None, 'ADDED', STAMP, _po, _app, STAMP)

_pt, _dir = {}, {}


def P(*c):
    c = tuple(round(float(x), 4) + 0.0 for x in c)
    if c not in _pt: _pt[c] = E('IfcCartesianPoint', c)
    return _pt[c]


def D(*c):
    c = tuple(round(float(x), 6) + 0.0 for x in c)
    if c not in _dir: _dir[c] = E('IfcDirection', c)
    return _dir[c]


_ax = {}


def AX(x=0, y=0, z=0, zdir=None, xdir=None):
    k = (P(x, y, z), D(*zdir) if zdir else None, D(*xdir) if xdir else None)
    if k not in _ax: _ax[k] = E('IfcAxis2Placement3D', *k)
    return _ax[k]


units = E('IfcUnitAssignment', [
    E('IfcSIUnit', UnitType='LENGTHUNIT', Name='METRE'), E('IfcSIUnit', UnitType='AREAUNIT', Name='SQUARE_METRE'),
    E('IfcSIUnit', UnitType='VOLUMEUNIT', Name='CUBIC_METRE'), E('IfcSIUnit', UnitType='PLANEANGLEUNIT', Name='RADIAN')])
CTX = E('IfcGeometricRepresentationContext', None, 'Model', 3, 1e-5, AX(), D(round(XO, 9), round(XA, 9)))
BODY = E('IfcGeometricRepresentationSubContext', 'Body', 'Model', ParentContext=CTX, TargetView='MODEL_VIEW')

NOTE = ('Demo model by IFC Viewer Online. Start, direction, name and cabin size of the lift: (c) OpenStreetMap contributors (ODbL). '
        'The building is invented and is not the station that stands there: every dimension and asset value is typical. '
        'Not made from, checked against or approved by the operator.')
PROJECT = E('IfcProject', gid('project'), OH, 'Gondola base station (demo)', NOTE, None, PLACE['long'], 'Demo', [CTX], units)
CRS = E('IfcProjectedCRS', f"EPSG:{25800 + PLACE['zone']}", f"ETRS89 / UTM zone {PLACE['zone']}N", 'ETRS89', None)
E('IfcMapConversion', CTX, CRS, round(E0, 3), round(N0, 3), H0, round(XA, 9), round(XO, 9), 1.0)

# ── Materials ─────────────────────────────────────────────────────────────────
MAT = {
    'concrete': ('Concrete, cast in place', 'Concrete', (0.56, 0.55, 0.53), 0),
    'floor': ('Rubber floor, studded', 'Rubber', (0.24, 0.25, 0.27), 0),
    'larch': ('Larch boards, oiled', 'Wood', (0.44, 0.335, 0.245), 0),
    'larch-dark': ('Larch battens, charred', 'Wood', (0.215, 0.170, 0.135), 0),
    'glulam': ('Glued laminated spruce', 'Wood', (0.66, 0.53, 0.38), 0),
    'roof': ('Standing-seam zinc, graphite', 'Zinc', (0.235, 0.250, 0.265), 0),
    'glass': ('Insulating glass', 'Glass', (0.33, 0.41, 0.45), PLACE.get('clear', 0.58)),
    'steel': ('Galvanised steel', 'Steel', (0.62, 0.65, 0.67), 0),
    'dark': ('Painted steel, graphite', 'Steel', (0.14, 0.16, 0.18), 0),
    'red': ('Painted steel, machine red', 'Steel', (0.52, 0.13, 0.10), 0),
    'yellow': ('Safety yellow', 'Steel', (0.96, 0.74, 0.08), 0),
    'snow': ('Snow, lying', 'Snow', (0.90, 0.925, 0.96), 0),
    'tyre': ('Rubber tyre', 'Rubber', (0.09, 0.09, 0.10), 0),
    'lamp': ('Lamp lens, unlit', 'Plastic', (0.60, 0.62, 0.62), 0),
    'sign': ('Sign face, dark blue', 'Plastic', (0.08, 0.16, 0.30), 0),
    'text': ('Sign lettering, white', 'Plastic', (0.97, 0.97, 0.97), 0),
    'screen': ('Display', 'Glass', (0.16, 0.42, 0.60), 0),
}
STYLE, MATERIAL, assoc = {}, {}, {}
for k, (name, cat, rgb, tr) in MAT.items():
    sh = E('IfcSurfaceStyleShading', E('IfcColourRgb', None, *rgb), float(tr))
    STYLE[k] = E('IfcSurfaceStyle', name, 'BOTH', [sh])
    MATERIAL[k] = E('IfcMaterial', name, None, cat)
    E('IfcMaterialDefinitionRepresentation', None, None,
      [E('IfcStyledRepresentation', CTX, 'Style', 'Material', [E('IfcStyledItem', None, [STYLE[k]])])], MATERIAL[k])

# ── Shapes. An item is a solid in the frame of its element ────────────────────
_rect, _poly = {}, {}
P2 = E('IfcAxis2Placement2D', P(0, 0), D(1, 0))


def styled(item, mat):
    E('IfcStyledItem', item, [STYLE[mat]])
    return item


def box(mat, x0, y0, z0, x1, y1, z1):
    k = (round(x1 - x0, 4), round(y1 - y0, 4))
    if k not in _rect: _rect[k] = E('IfcRectangleProfileDef', 'AREA', None, P2, *k)
    return styled(E('IfcExtrudedAreaSolid', _rect[k], AX((x0 + x1) / 2, (y0 + y1) / 2, z0), D(0, 0, 1), round(z1 - z0, 4)), mat)


def _curve(pts):
    pts = [tuple(round(c, 4) for c in p) for p in pts]
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) < 0: pts = pts[::-1]
    return E('IfcPolyline', [P(*p) for p in pts + pts[:1]])


def _profile(pts, holes=()):
    k = (tuple(pts), tuple(map(tuple, holes)))
    if k not in _poly:
        _poly[k] = E('IfcArbitraryProfileDefWithVoids', 'AREA', None, _curve(pts), [_curve(h) for h in holes]) if holes \
            else E('IfcArbitraryClosedProfileDef', 'AREA', None, _curve(pts))
    return _poly[k]


def slab(mat, pts, z0, z1, holes=()):
    return styled(E('IfcExtrudedAreaSolid', _profile(pts, holes), AX(0, 0, z0), D(0, 0, 1), round(z1 - z0, 4)), mat)


def side(mat, pts, y0, y1):
    """A profile in x/z, pushed along y."""
    return styled(E('IfcExtrudedAreaSolid', _profile(pts), AX(0, y1, 0, (0, -1, 0), (1, 0, 0)), D(0, 0, 1), round(y1 - y0, 4)), mat)


def cross(mat, pts, x0, x1, holes=()):
    """A profile in y/z, pushed along x."""
    return styled(E('IfcExtrudedAreaSolid', _profile(pts, holes), AX(x0, 0, 0, (1, 0, 0), (0, 1, 0)), D(0, 0, 1), round(x1 - x0, 4)), mat)


def rect(x0, y0, x1, y1):
    return ((x0, y0), (x1, y0), (x1, y1), (x0, y1))


_maps, _mats = {}, {}


def shared(key, build):
    """A shape drawn once and placed many times."""
    if key not in _maps:
        items = build()
        _maps[key] = E('IfcRepresentationMap', AX(), E('IfcShapeRepresentation', BODY, 'Body', 'SweptSolid', items))
        _mats[key] = None
    return key


_op = E('IfcCartesianTransformationOperator3D', None, None, P(0, 0, 0), None, None)


def mapped(key, x=0, y=0, z=0, yaw=0.0):
    if (x, y, z, yaw) == (0, 0, 0, 0.0): op = _op
    else:
        c, s = math.cos(yaw), math.sin(yaw)
        op = E('IfcCartesianTransformationOperator3D', D(c, s, 0), D(-s, c, 0), P(x, y, z), 1.0, D(0, 0, 1))
    return E('IfcMappedItem', _maps[key], op)


# ── Elements ──────────────────────────────────────────────────────────────────
ZERO = E('IfcLocalPlacement', None, AX())
contained, by_mat, everything, by_class, SPACES = {}, {}, [], {}, []


def add(cls, name, where, items, mat, x=0, y=0, z=0, yaw=0.0, ptype=None, otype=None, desc=None, tag=None, **more):
    kind = 'MappedRepresentation' if items[0].is_a('IfcMappedItem') else 'SweptSolid'
    rep = E('IfcProductDefinitionShape', None, None, [E('IfcShapeRepresentation', BODY, 'Body', kind, items)])
    # Everything is written from the street down; a storey stands at its own height.
    pl = E('IfcLocalPlacement', where.ObjectPlacement, AX(x, y, z - (getattr(where, 'Elevation', None) or 0.0), *(((0, 0, 1), (math.cos(yaw), math.sin(yaw), 0)) if yaw else ())))
    e = E(cls, gid(f'{cls}/{name}'), OH, name, desc, otype, pl, rep, **more)
    if ptype: e.PredefinedType = ptype
    if tag and hasattr(e, 'Tag'): e.Tag = tag
    contained.setdefault(where, []).append(e)
    by_mat.setdefault(mat, []).append(e)
    by_class.setdefault(cls, []).append(e)
    everything.append(e)
    return e


def agg(parent, kids, key):
    E('IfcRelAggregates', gid('agg/' + key), OH, None, None, parent, kids)


SITE = E('IfcSite', gid('site'), OH, PLACE['site'], None, None, ZERO, None, None, 'ELEMENT', LAT, LON, H0)
STATION = E('IfcBuilding', gid('station'), OH, 'Gondola base station (demo)', NOTE, None, E('IfcLocalPlacement', ZERO, AX(0, 0, RAISED) if RAISED else AX()), None, None, 'ELEMENT')
agg(PROJECT, [SITE], 'site')
agg(SITE, [STATION], 'facilities')


def storey(name, z, desc):
    return E('IfcBuildingStorey', gid('storey/' + name), OH, name, desc, None, E('IfcLocalPlacement', STATION.ObjectPlacement, AX(0, 0, z)), None, None, 'ELEMENT', z)


# ── Sizes, metres (typical) ───────────────────────────────────────────────────
FLOOR, ROPE, R = 1.5, 5.4, 3.1                      # deck, rope, half the way between the two ropes
XB, XF, W = -13.0, 17.0, 8.6                        # back and front of the hall, half its width
PORCH = -15.6
DEEP = -5.0 if not RAISED else -6.4                  # underside of the plinth
RISE, EAVE, OVER = 10.0, 6.6, 9.6                   # underside of the roof: middle, edge, half its width
S0 = storey('Deck', FLOOR, 'Where cabins are boarded; the snow under the drive wheel is 0')
agg(STATION, [S0], 'storeys')
RIBS = [round(XB + 0.2 + i * (XF - XB - 0.4) / 7, 3) for i in range(8)]


def under(y): return round(RISE - (y / OVER) ** 2 * (RISE - EAVE), 3)


def arch(half, lo, hi, n=20):
    """A band that follows the roof, `lo` to `hi` metres from its underside."""
    ys = [round(-half + 2 * half * i / n, 3) for i in range(n + 1)]
    return tuple([(y, under(y) + hi) for y in ys] + [(y, under(y) + lo) for y in reversed(ys)])


def disc(r, n=28, x=0.0, y=0.0):
    return tuple((round(x + r * math.cos(2 * math.pi * i / n), 4), round(y + r * math.sin(2 * math.pi * i / n), 4)) for i in range(n))


def along(mat, pts, y0, y1): return side(mat, tuple(pts), y0, y1)


# ── Ground works, deck, ways up ───────────────────────────────────────────────
add('IfcFooting', 'Plinth', S0, [box('concrete', XB, -W, DEEP, XF, W, FLOOR - 0.04), box('concrete', PORCH, -10.7, DEEP, XB, W, FLOOR - 0.04)], 'concrete', ptype='STRIP_FOOTING')
add('IfcCovering', 'Cabin lane floor', S0, [box('floor', XB, -4.5, FLOOR - 0.04, XF, 4.5, FLOOR)], 'floor', ptype='FLOORING')
add('IfcCovering', 'Deck boards', S0, [box('larch', XB, s * 4.62 if s > 0 else -W, FLOOR - 0.04, XF, W if s > 0 else -4.62, FLOOR) for s in (-1, 1)], 'larch', ptype='FLOORING')
add('IfcCovering', 'Edge marking', S0, [box('yellow', -3.0, min(s * 4.5, s * 4.62), FLOOR - 0.04, XF, max(s * 4.5, s * 4.62), FLOOR + 0.02) for s in (-1, 1)] +
    [box('yellow', XF - 0.12, -4.5, FLOOR, XF, 4.5, FLOOR + 0.02)], 'yellow', ptype='FLOORING')
if not RAISED:
    STEPS = [(PORCH - 0.32 * i, FLOOR - 0.15 * i) for i in range(15)]
    for s, nm in ((1, 'main'),):
        prof = [(PORCH, FLOOR - 0.04)]
        for i in range(14): prof += [(round(PORCH - 0.32 * i, 3), round(FLOOR - 0.15 * (i + 1), 3)), (round(PORCH - 0.32 * (i + 1), 3), round(FLOOR - 0.15 * (i + 1), 3))]
        prof += [(prof[-1][0], -4.6), (PORCH, -4.6)]
        add('IfcStairFlight', 'Stair from the snow front', S0, [along('concrete', prof, -4.2, 4.2)], 'concrete', ptype='STRAIGHT', NumberOfRisers=14, NumberOfTreads=13, RiserHeight=0.15, TreadLength=0.32)
    for y in (-4.35, 0.0, 4.35):
        a, b = STEPS[0], STEPS[14]
        add('IfcRailing', f'Stair handrail {y:+.0f}', S0, [along('steel', ((a[0], a[1] + 0.92), (a[0], a[1] + 0.98), (b[0], b[1] + 0.98), (b[0], b[1] + 0.92)), y - 0.03, y + 0.03)] +
            [box('steel', STEPS[i][0] - 0.16 - 0.025, y - 0.025, STEPS[i][1] - 0.6, STEPS[i][0] - 0.16 + 0.025, y + 0.025, STEPS[i][1] + 0.9) for i in (0, 4, 8, 12)], 'steel', ptype='HANDRAIL')
    add('IfcRampFlight', 'Ramp, 6 %', S0, [along('concrete', ((XB, FLOOR), (XB + 25, 0.0), (XB + 25, -4.6), (XB, -4.6)), -10.7, -9.05)], 'concrete', ptype='STRAIGHT')
    add('IfcRailing', 'Ramp handrail', S0, [along('steel', ((XB, FLOOR + 0.92), (XB, FLOOR + 0.98), (XB + 25, 0.98), (XB + 25, 0.92)), -10.66, -10.6)] +
        [box('steel', XB + i * 2.5 - 0.025, -10.655, FLOOR - 0.06 * i * 2.5 - 0.2, XB + i * 2.5 + 0.025, -10.605, FLOOR - 0.06 * i * 2.5 + 0.93) for i in range(11)], 'steel', ptype='HANDRAIL')
else:
    # On a slope: two flights against the wall down to the village, and a level way on to the snow at the front.
    N, RISER, TREAD = 19, 0.162, 0.30
    X1, X2, X3, Y0, Y1 = PORCH, PORCH - 2.3, PORCH - 4.8, 2.0, 2.0 - 18 * 0.30
    MID = FLOOR - N * RISER; LOW = MID - N * RISER
    add('IfcSlab', 'Stair landing, top', S0, [box('concrete', X2, Y0, DEEP, X1, 4.2, FLOOR)], 'concrete', ptype='LANDING')
    add('IfcSlab', 'Stair landing, middle', S0, [box('concrete', X3, Y1 - 2.3, DEEP, X1, Y1, MID)], 'concrete', ptype='LANDING')
    for nm, x0, x1, y0, way, z0 in (('upper', X2, X1, Y0, -1, FLOOR), ('lower', X3, X2 - 0.2, Y1, 1, MID)):
        prof = [(round(y0, 3), round(z0 - RISER, 3))]
        for i in range(1, N - 1): prof += [(round(y0 + way * TREAD * i, 3), round(z0 - RISER * i, 3)), (round(y0 + way * TREAD * i, 3), round(z0 - RISER * (i + 1), 3))]
        prof += [(round(y0 + way * TREAD * (N - 1), 3), round(z0 - RISER * (N - 1), 3)), (round(y0 + way * TREAD * (N - 1), 3), DEEP), (round(y0, 3), DEEP)]
        add('IfcStairFlight', f'Stair from the village, {nm} flight', S0, [cross('concrete', tuple(prof), x0, x1)], 'concrete', ptype='STRAIGHT', NumberOfRisers=N, NumberOfTreads=N - 1, RiserHeight=RISER, TreadLength=TREAD)
        end = (y0 + way * TREAD * (N - 1), z0 - RISER * (N - 1))
        for side_, x in (('outer', x0 + 0.06), ('inner', x1 - 0.06)):
            if (nm, side_) == ('upper', 'inner'): continue
            add('IfcRailing', f'Stair handrail, {nm} flight, {side_}', S0, [cross('steel', ((y0, z0 + 0.92), (y0, z0 + 0.98), (end[0], end[1] + 0.98), (end[0], end[1] + 0.92)), x - 0.03, x + 0.03)] +
                [box('steel', x - 0.025, y0 + way * TREAD * (i + 0.5) - 0.025, z0 - RISER * (i + 1) - 0.05, x + 0.025, y0 + way * TREAD * (i + 0.5) + 0.025, z0 - RISER * (i + 0.5) + 0.93) for i in (0, 5, 11, 17)], 'steel', ptype='HANDRAIL')
    def guard(name, x0, y0, x1, y1, z, posts):
        """A rail with glass between two points along x or y."""
        t = 0.03
        items = [box('steel', min(x0, x1) - t, min(y0, y1) - t, z + 1.0, max(x0, x1) + t, max(y0, y1) + t, z + 1.06),
                 box('glass', *((x0 - 0.01, min(y0, y1) + 0.05) if x0 == x1 else (min(x0, x1) + 0.05, y0 - 0.01)), z + 0.1, *((x0 + 0.01, max(y0, y1) - 0.05) if x0 == x1 else (max(x0, x1) - 0.05, y0 + 0.01)), z + 0.98)]
        for i in range(posts + 1):
            x, y = x0 + (x1 - x0) * i / posts, y0 + (y1 - y0) * i / posts
            items.append(box('steel', x - 0.025, y - 0.025, z, x + 0.025, y + 0.025, z + 1.0))
        add('IfcRailing', name, S0, items, 'steel', ptype='GUARDRAIL')
    guard('Guard rail, top landing, village side', X2 + 0.06, Y0, X2 + 0.06, 4.2, FLOOR, 2)
    guard('Guard rail, top landing, end', X2 + 0.06, 4.14, X1, 4.14, FLOOR, 2)
    guard('Guard rail over the stair', X1 + 0.04, -4.4, X1 + 0.04, Y0, FLOOR, 5)
    guard('Guard rail, middle landing, village side', X3 + 0.06, Y1 - 2.24, X3 + 0.06, Y1, MID, 2)
    guard('Guard rail, middle landing, end', X3 + 0.06, Y1 - 2.24, X1, Y1 - 2.24, MID, 4)
    add('IfcSlab', 'Level way to the snow', S0, [box('concrete', XB, -10.7, DEEP, XF + 1.4, -9.05, FLOOR)], 'concrete', ptype='FLOOR')
    guard('Guard rail of the level way', XB, -10.62, XF - 1.0, -10.62, FLOOR, 12)
add('IfcRailing', 'Porch guard rail', S0, [box('steel', PORCH, s * 0 + a, FLOOR + 1.0, PORCH + 0.06, b, FLOOR + 1.06) for s, a, b in ((0, -10.7, -4.4), (0, 4.4, W))] +
    [box('glass', PORCH + 0.02, a, FLOOR + 0.1, PORCH + 0.04, b, FLOOR + 0.98) for a, b in ((-10.6, -4.5), (4.5, W - 0.1))] +
    [box('steel', PORCH, -10.7, FLOOR + 1.0, XB, -10.64, FLOOR + 1.06), box('steel', PORCH, W - 0.06, FLOOR + 1.0, XB, W, FLOOR + 1.06)], 'steel', ptype='GUARDRAIL')

# ── Frame and roof ────────────────────────────────────────────────────────────
for i, x in enumerate(RIBS):
    add('IfcBeam', f'Arched rib {i + 1}', S0, [cross('glulam', arch(W + 0.1, -0.52, -0.06), x - 0.14, x + 0.14)], 'glulam', ptype='BEAM')
    for s, nm in ((-1, 'right'), (1, 'left')):
        add('IfcColumn', f'Column {i + 1} {nm}', S0, [box('glulam', x - 0.14, s * (W - 0.23) - 0.23, FLOOR - 0.04, x + 0.14, s * (W - 0.23) + 0.23, under(W) - 0.3), box('steel', x - 0.17, s * (W - 0.26) - 0.27, FLOOR, x + 0.17, s * (W - 0.26) + 0.27, FLOOR + 0.12)],
            'glulam', ptype='COLUMN')
add('IfcCovering', 'Ceiling boards', S0, [cross('larch', arch(OVER + 0.5, -0.06, 0.0), XB - 1.7, XF + 2.3)], 'larch', ptype='CEILING')
add('IfcRoof', 'Curved roof', S0, [cross('roof', arch(OVER + 0.6, 0.0, 0.26), XB - 1.8, XF + 2.4)], 'roof', ptype='BARREL_ROOF')
add('IfcCovering', 'Roof seams', S0, [cross('roof', arch(OVER + 0.6, 0.26, 0.31), x - 0.02, x + 0.02) for x in [XB - 1.6 + 0.85 * i for i in range(40)] if x < XF + 2.3], 'roof', ptype='ROOFING')
add('IfcCovering', 'Snow lying on the roof', S0, [cross('snow', arch(7.0, 0.30, 0.50), XB - 1.45, XF + 2.05), cross('snow', arch(6.6, 0.50, 0.58), XB - 1.25, XF + 1.85)], 'snow', ptype='USERDEFINED', otype='Snow', desc='Dressing for a winter scene: not a measured load')
add('IfcMember', 'Snow guards', S0, [box('steel', XB - 1.6, s * y - 0.03, under(y) + 0.38, XF + 2.2, s * y + 0.03, under(y) + 0.44) for s in (-1, 1) for y in (7.2, 8.6)], 'steel', ptype='USERDEFINED', otype='Snow guard')

# ── Walls ─────────────────────────────────────────────────────────────────────
for s, nm in ((-1, 'right'), (1, 'left')):
    y0, y1 = sorted((s * (W - 0.06), s * (W + 0.08)))
    g0, g1 = sorted((s * (W - 0.01), s * (W + 0.02)))
    for i, (a, b) in enumerate(zip(RIBS, RIBS[1:])):
        a, b = a + (0.14 if i else -0.2), b - (0.14 if i < 6 else -0.2)
        add('IfcWall', f'Board wall {nm} {i + 1}', S0, [box('larch', a, y0, FLOOR - 0.04, b, y1, FLOOR + 1.35)] +
            [box('larch-dark', a + 0.06 + k * 0.21, *sorted((s * (W + 0.08), s * (W + 0.14)))[:1], FLOOR - 0.04, a + 0.11 + k * 0.21, sorted((s * (W + 0.08), s * (W + 0.14)))[1], FLOOR + 1.35) for k in range(int((b - a - 0.06) / 0.21))], 'larch', ptype='SOLIDWALL')
        add('IfcPlate', f'Side glazing {nm} {i + 1}', S0, [box('glass', a, g0, FLOOR + 1.41, b, g1, under(W) - 0.12)], 'glass', ptype='CURTAIN_PANEL')
        mid = (a + b) / 2
        add('IfcMember', f'Side mullions {nm} {i + 1}', S0, [box('dark', a, y0, FLOOR + 1.35, b, y1, FLOOR + 1.41), box('dark', a, y0, FLOOR + 3.4, b, y1, FLOOR + 3.46), box('dark', mid - 0.03, y0, FLOOR + 1.41, mid + 0.03, y1, under(W) - 0.1)],
            'dark', ptype='MULLION')


def gable(ys, z0): return tuple([(y, z0) for y in (ys[-1], ys[0])] + [(y, under(y) - 0.07) for y in ys])


span = lambda a, b, n=16: [round(a + (b - a) * i / n, 3) for i in range(n + 1)]
# Back: glass over the way in. Front: open under a steel portal.
add('IfcPlate', 'Back gable glazing', S0, [cross('glass', gable(span(-W + 0.05, W - 0.05), FLOOR + 3.3), XB, XB + 0.03)] + [box('glass', XB, a, FLOOR + 0.1, XB + 0.03, b, FLOOR + 3.0) for a, b in ((-W + 0.4, -3.1), (3.1, W - 0.4))], 'glass', ptype='CURTAIN_PANEL')
add('IfcMember', 'Back gable mullions', S0, [box('dark', XB - 0.05, y - 0.04, FLOOR + (3.3 if abs(y) < 3 else 0), XB + 0.08, y + 0.04, under(y) - 0.07) for y in (-7.0, -5.0, -3.1, -1.0, 1.0, 3.1, 5.0, 7.0)], 'dark', ptype='MULLION')
add('IfcBeam', 'Entrance lintel', S0, [box('dark', XB - 0.12, -W + 0.1, FLOOR + 3.0, XB + 0.12, W - 0.1, FLOOR + 3.3)], 'dark', ptype='LINTEL')
add('IfcPlate', 'Front gable glazing', S0, [cross('glass', gable(span(-W + 0.05, W - 0.05), 7.35), XF - 0.06, XF - 0.03)], 'glass', ptype='CURTAIN_PANEL')
add('IfcMember', 'Front gable mullions', S0, [box('dark', XF - 0.1, y - 0.04, 7.35, XF + 0.02, y + 0.04, under(y) - 0.07) for y in (-6.0, -3.6, -1.2, 1.2, 3.6, 6.0)], 'dark', ptype='MULLION')
add('IfcBeam', 'Front portal beam', S0, [box('dark', XF - 0.3, -W + 0.1, 6.85, XF + 0.12, W - 0.1, 7.35)], 'dark', ptype='BEAM')
for s, nm in ((-1, 'right'), (1, 'left')):
    a, b = sorted((s * 5.2, s * W))
    add('IfcWall', f'Front cheek {nm}', S0, [box('larch', XF - 0.14, a, FLOOR - 0.04, XF, b, 6.85)] + [box('larch-dark', XF, a + 0.06 + k * 0.21, FLOOR - 0.04, XF + 0.06, a + 0.11 + k * 0.21, 6.85) for k in range(16)], 'larch', ptype='SOLIDWALL')
    c0, c1 = sorted((s * 5.0, s * 5.3))
    add('IfcColumn', f'Front portal post {nm}', S0, [box('dark', XF - 0.3, c0, FLOOR - 0.04, XF + 0.12, c1, 6.85)], 'dark', ptype='COLUMN')

# ── The machine. HAULINGGEAR is IFC's own word for it, and its middle is where the map ties the rope ──
wheel = [slab('dark', disc(R - 0.03, 48), ROPE - 0.15, ROPE + 0.15, [disc(R - 0.3, 48)]), slab('tyre', disc(R - 0.3, 48), ROPE - 0.1, ROPE + 0.1, [disc(R - 0.42, 48)]), slab('red', disc(0.55, 24), ROPE - 0.15, ROPE + 0.15)]
for i in range(8):
    c, s = math.cos(i * math.pi / 4), math.sin(i * math.pi / 4)
    q = lambda u, v: (round(u * c - v * s, 4), round(u * s + v * c, 4))
    wheel.append(slab('red', (q(0.4, -0.13), q(R - 0.35, -0.08), q(R - 0.35, 0.08), q(0.4, 0.13)), ROPE - 0.09, ROPE + 0.09))
WHEEL = add('IfcTransportElement', 'Drive wheel', S0, wheel, 'dark', ptype='HAULINGGEAR', desc='Turns the rope. The map ties the mapped line to the middle of this element.')
add('IfcColumn', 'Drive mast', S0, [slab('steel', disc(0.62, 24), FLOOR - 0.04, FLOOR + 0.3), slab('steel', disc(0.46, 24), FLOOR + 0.3, ROPE - 0.16)], 'steel', ptype='COLUMN')
add('IfcColumn', 'Front mast', S0, [slab('steel', disc(0.5, 24, 12.6), FLOOR - 0.04, FLOOR + 0.3), slab('steel', disc(0.34, 24, 12.6), FLOOR + 0.3, 6.3)], 'steel', ptype='COLUMN')
MOTOR = add('IfcElectricMotor', 'Main drive motor', S0, [cross('red', tuple((round(y, 3), round(z + 6.62, 3)) for y, z in disc(0.42, 20)), 0.75, 2.5), box('dark', 2.5, -0.3, 6.35, 2.75, 0.3, 6.9)], 'red', ptype='INDUCTION')
GEAR = add('IfcMechanicalFastener', 'Gearbox', S0, [slab('steel', disc(0.62, 20), ROPE + 0.17, 6.1), box('steel', -0.7, -0.55, 6.1, 0.75, 0.55, 7.0)], 'steel', ptype='USERDEFINED', otype='Bevel gearbox')
add('IfcBeam', 'Machine frame', S0, [box('dark', -4.4, s * 1.05 - 0.12, 6.3, XF - 0.3, s * 1.05 + 0.12, 6.62) for s in (-1, 1)] + [box('dark', x - 0.1, -3.5, 6.02, x + 0.1, 3.5, 6.3) for x in (-3.6, 0.4, 4.4, 8.4, 12.4, 16.2)], 'dark', ptype='BEAM')
add('IfcMember', 'Machine frame hangers', S0, [box('dark', x - 0.05, s * 1.05 - 0.05, 6.62, x + 0.05, s * 1.05 + 0.05, under(1.05) - 0.4) for x in RIBS[2:] for s in (-1, 1)], 'dark', ptype='USERDEFINED', otype='Hanger')
half_ring = lambda r0, r1, n=24: tuple([(round(-r1 * math.sin(math.pi * i / n), 4), round(r1 * math.cos(math.pi * i / n), 4)) for i in range(n + 1)] + [(round(-r0 * math.sin(math.pi * i / n), 4), round(r0 * math.cos(math.pi * i / n), 4)) for i in range(n, -1, -1)])
add('IfcMember', 'Cabin rail', S0, [box('steel', 0, s * R - 0.08, 5.8, XF + 0.4, s * R + 0.08, 6.02) for s in (-1, 1)] + [slab('steel', half_ring(R - 0.08, R + 0.08), 5.8, 6.02)], 'steel', ptype='USERDEFINED', otype='Cabin rail', desc='Carries the cabins at walking pace while they are off the rope')
TY = [round(1.2 + i * 0.72, 3) for i in range(21)]
for s, nm in ((-1, 'arrival'), (1, 'departure')):
    y = s * (R - 0.36)
    add('IfcConveyorSegment', f'Tyre conveyor, {nm} side', S0, [side('tyre', tuple((round(x + a, 4), round(5.86 + b, 4)) for a, b in disc(0.21, 14)), y - 0.07, y + 0.07) for x in TY] + [box('dark', 0.9, y - s * 0.16 - 0.04, 5.78, 16.0, y - s * 0.16 + 0.04, 5.96)],
        'tyre', ptype='USERDEFINED', otype='Tyre conveyor')

# ── Control room, on the uphill side ──────────────────────────────────────────
C = (7.4, 5.35, 12.6, 8.3)
CZ = FLOOR + 2.55
add('IfcWall', 'Control room walls', S0, [box('larch-dark', C[0], C[1], FLOOR, C[2], C[1] + 0.12, FLOOR + 1.0), box('larch-dark', C[0], C[1], FLOOR, C[0] + 0.12, C[3], CZ), box('larch-dark', C[2] - 0.12, C[1] + 1.1, FLOOR, C[2], C[3], CZ)], 'larch-dark', ptype='PARTITIONING')
add('IfcWindow', 'Control room window', S0, [box('glass', C[0] + 0.12, C[1] + 0.04, FLOOR + 1.0, C[2], C[1] + 0.08, CZ)] + [box('dark', x - 0.03, C[1], FLOOR + 1.0, x + 0.03, C[1] + 0.12, CZ) for x in (9.1, 10.8, C[2] - 0.03)], 'glass', ptype='WINDOW', OverallHeight=1.55, OverallWidth=5.1)
add('IfcSlab', 'Control room roof', S0, [box('larch', C[0] - 0.15, C[1] - 0.25, CZ, C[2] + 0.15, C[3], CZ + 0.14)], 'larch', ptype='ROOF')
add('IfcDoor', 'Control room door', S0, [box('dark', C[2] - 0.08, C[1] + 0.12, FLOOR, C[2] - 0.03, C[1] + 1.1, FLOOR + 2.1)], 'dark', ptype='DOOR', OverallHeight=2.1, OverallWidth=0.98)
add('IfcFurniture', 'Control desk', S0, [box('larch', 7.9, 5.65, FLOOR + 0.72, 12.0, 6.35, FLOOR + 0.78), box('dark', 8.0, 5.7, FLOOR, 8.1, 6.3, FLOOR + 0.72), box('dark', 11.8, 5.7, FLOOR, 11.9, 6.3, FLOOR + 0.72)], 'larch', ptype='DESK')
PANEL = add('IfcUnitaryControlElement', 'Lift control panel', S0, [box('steel', 9.0, 7.85, FLOOR, 11.4, 8.25, FLOOR + 2.0)] + [box('screen', 9.1 + i * 0.8, 7.83, FLOOR + 1.1, 9.65 + i * 0.8, 7.85, FLOOR + 1.5) for i in range(3)], 'steel', ptype='CONTROLPANEL')
add('IfcAudioVisualAppliance', 'Control room screens', S0, [box('screen', 8.6 + i * 1.0, 5.95, FLOOR + 0.85, 9.4 + i * 1.0, 5.98, FLOOR + 1.35) for i in range(3)], 'screen', ptype='DISPLAY')

# ── Entrance: gates, fence, board, state lights ───────────────────────────────
GX = -9.0


def gate():
    return [box('steel', -0.6, -0.09, 0, 0.6, 0.09, 1.02), box('dark', -0.62, -0.1, 1.02, 0.62, 0.1, 1.06), box('screen', -0.58, -0.07, 1.06, -0.3, 0.07, 1.16)] + \
        [box('steel', -0.03, 0.09, z, 0.03, 0.62, z + 0.045) for z in (0.55, 0.85)]


shared('gate', gate)
GATES = [add('IfcDoor', f'Pass gate {i + 1}', S0, [mapped('gate')], 'steel', GX, -2.4 + i * 0.96, FLOOR, ptype='TURNSTILE', OverallHeight=1.06, OverallWidth=0.7) for i in range(5)]
add('IfcRailing', 'Gate line fence', S0, [i for a, b in ((-W + 0.6, -2.6), (2.4, W - 0.6)) for i in (box('steel', GX - 0.03, a, FLOOR + 1.0, GX + 0.03, b, FLOOR + 1.06), box('glass', GX - 0.01, a, FLOOR + 0.1, GX + 0.01, b, FLOOR + 1.0))], 'steel', ptype='GUARDRAIL')
for s, nm in ((-1, 'arrival'), (1, 'departure')):
    add('IfcRailing', f'Queue rail, {nm} side', S0, [box('steel', -6.2, s * 5.6 - 0.025, FLOOR + 0.95, 1.5, s * 5.6 + 0.025, FLOOR + 1.0)] + [box('steel', x - 0.02, s * 5.6 - 0.02, FLOOR, x + 0.02, s * 5.6 + 0.02, FLOOR + 0.95) for x in (-6.2, -3.6, -1.0, 1.5)], 'steel', ptype='GUARDRAIL')
    for i, x in enumerate((-6.6, 2.6)):
        add('IfcFurniture', f'Bench {nm} {i + 1}', S0, [box('larch', x, s * 7.7 - 0.2, FLOOR + 0.42, x + 2.6, s * 7.7 + 0.2, FLOOR + 0.48), box('dark', x + 0.2, s * 7.7 - 0.18, FLOOR, x + 0.28, s * 7.7 + 0.18, FLOOR + 0.42), box('dark', x + 2.3, s * 7.7 - 0.18, FLOOR, x + 2.38, s * 7.7 + 0.18, FLOOR + 0.42)], 'larch', ptype='CHAIR')
add('IfcAudioVisualAppliance', 'State board over the gates', S0, [box('dark', GX - 0.1, -1.9, FLOOR + 2.75, GX + 0.02, 1.9, FLOOR + 3.75), box('screen', GX - 0.12, -1.8, FLOOR + 2.85, GX - 0.1, 1.8, FLOOR + 3.65)] + [box('steel', GX - 0.06, y - 0.02, FLOOR + 3.75, GX - 0.02, y + 0.02, under(y) - 0.1) for y in (-1.6, 1.6)], 'screen', ptype='DISPLAY')


def lamp(name, x, d, y, z, r):
    """A round lamp that looks along x (d = which way), in a dark hood."""
    x0, x1 = sorted((x, x + d * 0.1))
    h0, h1 = sorted((x - d * 0.06, x + d * 0.3))
    ring = tuple((round(y + a, 4), round(z + b, 4)) for a, b in disc(r, 28)); out = tuple((round(y + a, 4), round(z + b, 4)) for a, b in disc(r + 0.09, 28))
    add('IfcMember', f'Hood of {name.lower()}', S0, [cross('dark', out, h0, h1, [ring])], 'dark', ptype='USERDEFINED', otype='Lamp hood')
    return add('IfcSignal', name, S0, [cross('lamp', ring, x0, x1)], 'lamp', ptype='VISUAL', desc='Shows what the lift is doing: bind it to the lift\'s state')


LAMPS = [lamp('Lift state light, slope side', XF + 0.12, 1, 0.0, 8.35, 0.55), lamp('Lift state light, village side', XB - 0.12, -1, 4.6, FLOOR + 3.9, 0.42)]
LAMPS += [add('IfcSignal', 'Lift state light strip, slope side', S0, [box('lamp', XF + 0.12, -4.9, 7.02, XF + 0.17, 4.9, 7.18)], 'lamp', ptype='VISUAL'),
          add('IfcSignal', 'Lift state light strip, village side', S0, [box('lamp', XB - 0.17, -3.0, FLOOR + 3.08, XB - 0.12, 3.0, FLOOR + 3.2)], 'lamp', ptype='VISUAL')]
for i, x in enumerate((a + b) / 2 for a, b in zip(RIBS, RIBS[1:])):
    for s in (-1, 1): add('IfcLightFixture', f'Hall light {i + 1}.{1 if s < 0 else 2}', S0, [box('text', x - 0.7, s * 5.4 - 0.08, under(5.4) - 0.2, x + 0.7, s * 5.4 + 0.08, under(5.4) - 0.1)], 'text', ptype='DIRECTIONSOURCE')

# ── Signs: the mapped name in a dot font, no operator marks ───────────────────
FONT = {'A': '0E11111F111111', 'B': '1E11111E11111E', 'C': '0E11101010110E', 'D': '1E11111111111E', 'E': '1F10101E10101F', 'F': '1F10101E101010', 'G': '0E11101711110F',
        'H': '1111111F111111', 'I': '0E04040404040E', 'K': '11121418141211', 'L': '1010101010101F', 'M': '111B1515111111', 'N': '11191513111111', 'O': '0E11111111110E',
        'P': '1E11111E101010', 'R': '1E11111E141211', 'S': '0F10100E01011E', 'T': '1F040404040404', 'U': '1111111111110E', 'V': '11111111110A04', 'W': '1111111515150A', 'X': '11110A040A1111',
        'Y': '11110A04040404', '0': '0E11131519110E', '1': '040C040404040E', '2': '0E11010204081F', '3': '1F02040201110E', '4': '02060A121F0202', '6': '0608101E11110E',
        '-': '0000001F000000', '>': '10080402040810', '<': '01020408040201', ' ': '00000000000000', '/': '01010204081010'}


def text(s, h, mat, y, flip=False):
    """Letters `h` high centred on x = 0 and z = 0, standing out of a face at `y`."""
    p = h / 7
    x0 = -(len(s) * 6 - 1) * p / 2
    out = []
    for n, ch in enumerate(s):
        rows = [int(FONT[ch][i:i + 2], 16) for i in range(0, 14, 2)]
        left = {(r, c) for r in range(7) for c in range(5) if rows[r] >> (4 - c) & 1}
        while left:                                 # the fewest boxes: runs first along, then down
            r, c = min(left)
            e, d = c, r
            while (r, e) in left: e += 1
            while all((d, k) in left for k in range(c, e)): d += 1
            left -= {(j, k) for j in range(r, d) for k in range(c, e)}
            a, b = x0 + (n * 6 + c) * p, x0 + (n * 6 + e) * p
            if flip: a, b = -b, -a
            z = y + (0.05 if y > 0 else -0.05)
            out.append(box(mat, a, min(y, z), h / 2 - d * p, b, max(y, z), h / 2 - r * p))
    return out


def board(name, s, x, y, z, yaw, h, sub=None):
    """A board that reads towards -y of its own frame."""
    wide = (len(s) * 6 + 5) * h / 7
    low = -h * (1.75 if sub else 0.85)
    items = [box('sign', -wide / 2, 0, low, wide / 2, 0.08, h * 0.85)] + text(s, h, 'text', 0.0)
    if sub:
        k = h * 0.42
        for b in text(sub, k, 'text', 0.0):
            b.Position = AX(b.Position.Location.Coordinates[0], b.Position.Location.Coordinates[1], b.Position.Location.Coordinates[2] - h * 1.12)
            items.append(b)
    add('IfcSign', name, S0, items, 'sign', x, y, z, yaw, 'PICTORAL', desc=f'Reads "{s}". The name is the one mapped in OpenStreetMap; no mark of the operator.')


if not RAISED: board('Lift name, village side', PLACE['sign'], XB - 0.22, -1.2, FLOOR + 4.35, -math.pi / 2, 0.62, 'DEMO MODEL')
if not RAISED: board('Lift name, slope side', PLACE['sign'], XF + 0.2, -4.4, 7.72, math.pi / 2, 0.46)

# ── Reinswald only: what the twin of its scene reads and paints ───────────────
MEASURED = []
if KEY == 'reinswald':
    import json
    import snow_gauge as G
    GROUND = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'reinswald-ground.json')))
    for k, (name, cat, rgb, tr) in G.MATERIALS.items():
        STYLE[k] = E('IfcSurfaceStyle', name, 'BOTH', [E('IfcSurfaceStyleShading', E('IfcColourRgb', None, *rgb), float(tr))])
        MATERIAL[k] = E('IfcMaterial', name, None, cat)

    def mesh(cls, name, kit, x, y, z, yaw, ptype, otype, desc):
        """A part made of triangles (mesh_kit), as `add` puts one made of solids."""
        items = []
        for m, me in sorted(kit.m.items()):
            t = E('IfcTriangulatedFaceSet', E('IfcCartesianPointList3D', me.v), None, None, [tuple(i + 1 for i in q) for q in me.f])
            items.append(styled(t, m))
        e = add(cls, name, S0, items, max(kit.m, key=lambda m: len(kit.m[m].f)), x, y, z, yaw, ptype, otype, desc)
        e.Representation.Representations[0].RepresentationType = 'Tessellation'
        return e

    GX0, GY0, GYAW = GROUND['gauge']
    for cls, name, kit, ptype, otype, desc in G.gauge('valley'):
        e = mesh(cls, name, kit, GX0, GY0, GROUND['gauge_z'], GYAW, ptype, otype, desc)
        if cls == 'IfcSensor': MEASURED.append(e)

    # Wind: cups and a vane over the front of the roof. What it stops in the scene is a simulated day.
    from mesh_kit import Kit
    top = under(0) + 0.24
    k = Kit().lathe('gauge-steel', [(0.04, 0.0), (0.03, 2.1)], 14, 0, 0, 't').lathe('gauge-dark', [(0.16, 0.0), (0.16, 0.05), (0.05, 0.12)], 16, 0, 0, 't')
    k.tube('gauge-steel', [(-0.45, 0, 1.75), (0.45, 0, 1.75)], 0.018, 8).lathe('gauge-dark', [(0.035, 1.75), (0.035, 2.0)], 12, -0.45, 0, 't').lathe('gauge-dark', [(0.035, 1.75), (0.035, 1.98)], 12, 0.45, 0, 't')
    for i in range(3):
        a = 2 * math.pi * i / 3 + 0.4; c, s = math.cos(a), math.sin(a)
        k.tube('gauge-steel', [(-0.45, 0, 2.02), (-0.45 + 0.2 * c, 0.2 * s, 2.02)], 0.008, 6).lathe('gauge-dark', [(0.01, 1.965), (0.05, 1.985), (0.06, 2.02), (0.05, 2.055), (0.01, 2.075)], 12, -0.45 + 0.22 * c, 0.22 * s)
    k.prism('gauge-red', [(0.10, 2.0), (0.38, 2.0), (0.30, 2.16), (0.10, 2.16)], 'y', -0.006, 0.006).tube('gauge-dark', [(0.38, 0, 2.04), (0.80, 0, 2.04)], 0.012, 6)
    WIND = mesh('IfcSensor', 'Wind sensor on the roof', k, XF - 1.2, 0.0, top, 0.0, 'WINDSENSOR', None, 'Cups and vane. In the scene it lights when the simulated day holds the lift for wind: it measures nothing')

    for side_, x, y, z, yaw, h, sub in (('village side', XB - 0.22, -1.2, FLOOR + 4.35, -math.pi / 2, 0.62, 'DEMO MODEL'), ('slope side', XF + 0.2, -4.4, 7.72, math.pi / 2, 0.46, None)):
        wide = 0.80 * h * len(PLACE['sign']) + 0.5
        k = Kit().soft('sign', -wide / 2, 0, -h * (1.35 if sub else 0.8), wide / 2, 0.08, h * 0.8, 0.02, axis='y').text('text', PLACE['sign'], h, 0, -0.012, -h / 2)
        if sub: k.text('text', sub, h * 0.36, 0, -0.012, -h * 1.08)
        mesh('IfcSign', f'Lift name, {side_}', k, x, y, z, yaw, 'PICTORAL', None, f'Reads "{PLACE["sign"]}". The name is the one mapped in OpenStreetMap; no mark of the operator.')
    LAMPS += [add('IfcSignal', f'Gate light {i + 1}', S0, [box('lamp', GX - 0.16, -2.4 + i * 0.96 - 0.16, FLOOR + 1.06, GX + 0.02, -2.4 + i * 0.96 + 0.16, FLOOR + 1.15)], 'lamp', ptype='VISUAL', desc='Green while the lift takes people') for i in range(5)]
    # Light where people walk, on every column and over the porch; the ones of the roof hang too high for it.
    for i, x in enumerate(RIBS):
        for s, nm in ((-1, 'right'), (1, 'left')):
            add('IfcLightFixture', f'Wall light {i + 1} {nm}', S0, [box('text', x - 0.3, min(s * 7.88, s * 8.0), FLOOR + 2.98, x + 0.3, max(s * 7.88, s * 8.0), FLOOR + 3.06), box('dark', x - 0.32, min(s * 7.86, s * 8.14), FLOOR + 3.06, x + 0.32, max(s * 7.86, s * 8.14), FLOOR + 3.12)], 'text', ptype='DIRECTIONSOURCE')
    for i, y in enumerate((-6.5, -2.2, 2.2, 6.5)):
        add('IfcLightFixture', f'Porch light {i + 1}', S0, [box('text', XB - 0.55, y - 0.4, FLOOR + 3.0, XB - 0.43, y + 0.4, FLOOR + 3.05), box('dark', XB - 0.57, y - 0.42, FLOOR + 3.05, XB - 0.12, y + 0.42, FLOOR + 3.11)], 'text', ptype='DIRECTIONSOURCE')
    # The board says in words what its colour is: a state of the simulated day.
    b = Kit().text('text', 'LIFT', 0.30, 0, 0, 0.12).text('text', 'SIMULATED DAY', 0.13, 0, 0, -0.17)
    mesh('IfcSign', 'Words on the state board', b, GX - 0.125, 0.0, FLOOR + 3.22, -math.pi / 2, 'PICTORAL', None, 'Reads "LIFT, SIMULATED DAY": the colour of the board is the state of the lift in the scene')

# ── The line itself, and the rooms ────────────────────────────────────────────
AXIS = E('IfcAlignment', gid('axis'), OH, PLACE['axis'], f"First span, from the drive wheel to the first mapped tower: OpenStreetMap {PLACE['way']}", None, E('IfcLocalPlacement', SITE.ObjectPlacement, AX(0, 0, RAISED) if RAISED else AX()),
         E('IfcProductDefinitionShape', None, None, [E('IfcShapeRepresentation', CTX, 'Axis', 'Curve3D', [E('IfcPolyline', [P(0, 0, ROPE), P(PLACE['span'], 0, ROPE + 3.0)])])]), 'USERDEFINED')
E('IfcRelContainedInSpatialStructure', gid('in/axis'), OH, None, None, [AXIS], SITE)


def space(name, long, a, h):
    s = E('IfcSpace', gid('space/' + name), OH, name, None, None, E('IfcLocalPlacement', S0.ObjectPlacement, AX()), None, long, 'ELEMENT', 'INTERNAL')
    SPACES.append(s)
    q = E('IfcElementQuantity', gid('qto/' + name), OH, 'Qto_SpaceBaseQuantities', None, None, [E('IfcQuantityArea', 'NetFloorArea', None, None, round(a, 1)), E('IfcQuantityLength', 'Height', None, None, h)])
    E('IfcRelDefinesByProperties', gid('rel/qto/' + name), OH, None, None, [s], q)


space('Hall', 'Boarding hall', (XF - XB) * 2 * W, 6.0)
space('Control room', 'Operator', (C[2] - C[0]) * (C[3] - C[1]), 2.55)
agg(S0, SPACES, 'spaces')

# ── Containment, materials, properties ────────────────────────────────────────
for where, els in contained.items():
    E('IfcRelContainedInSpatialStructure', gid('in/' + where.Name), OH, None, None, els, where)
for m, els in by_mat.items():
    E('IfcRelAssociatesMaterial', gid('mat/' + m), OH, None, None, els, MATERIAL[m])


def val(v):
    if isinstance(v, bool): return E('IfcBoolean', v)
    if isinstance(v, float): return E('IfcReal', v)
    if isinstance(v, int): return E('IfcInteger', v)
    return E('IfcLabel', v)


def pset(name, objs, props, key=None):
    ps = E('IfcPropertySet', gid(f'pset/{name}/{key}'), OH, name, None, [
        E('IfcPropertySingleValue', k, None, v if hasattr(v, 'is_a') else val(v), None) for k, v in props.items()])
    E('IfcRelDefinesByProperties', gid(f'rel/{name}/{key}'), OH, None, None, objs, ps)


DEMO = 'Demo value, not from the operator'
pset('IFCVO_Provenance', everything, {'DataStatus': 'DEMO', 'PlanPosition': f"Start and direction of the lift mapped in OpenStreetMap (ODbL), {PLACE['way']}; the building is invented",
                                      'Dimensions': 'Typical of a gondola with one rope', 'OperatorDrawingUsed': False, 'Notice': 'Not a survey and not the real station: do not take dimensions off this model'})
pset('IFCVO_Lift', [WHEEL, STATION], {'DataStatus': 'DEMO', 'OsmWay': PLACE['way'], **({'OsmRef': PLACE['ref']} if PLACE['ref'] else {}), 'OsmName': PLACE['name'], 'End': 'first', 'CabinPlaces': PLACE['cabin'], 'RopeHeightOverSnow_m': ROPE, 'RopeGauge_m': 2 * R,
                                      'RopeSpeed_mps': 6.0, 'Note': 'Name, number and cabin size mapped in OpenStreetMap; heights and speed typical'})
for key, objs, props in (('motor', [MOTOR], {'RatedPower_kW': 520.0, 'Condition': 'Good (demo)', 'NextInspection': '2027-05-10 (demo)'}),
                         ('gear', [GEAR], {'Condition': 'Good (demo)', 'OilChange': '2027-05-10 (demo)'}),
                         ('wheel', [WHEEL], {'Diameter_m': 2 * R, 'LinerWear_pct': 18.0, 'NextInspection': '2027-05-10 (demo)'}),
                         ('gate', GATES, {'Condition': 'Good (demo)', 'PassesPerHour': 900}), ('lamp', LAMPS, {'StateFrom': f"The state of {PLACE['lift']} in the connected source"})):
    pset('IFCVO_AssetDemo', objs, {'DataStatus': DEMO, **props}, key)
pset('Pset_WallCommon', [e for e in by_class['IfcWall'] if 'Control' not in e.Name], {'IsExternal': E('IfcBoolean', True), 'LoadBearing': E('IfcBoolean', False), 'Reference': E('IfcIdentifier', 'DEMO')})
pset('Pset_ColumnCommon', by_class['IfcColumn'], {'LoadBearing': E('IfcBoolean', True), 'Reference': E('IfcIdentifier', 'DEMO')})
pset('Pset_BeamCommon', by_class['IfcBeam'], {'LoadBearing': E('IfcBoolean', True), 'Reference': E('IfcIdentifier', 'DEMO')})
pset('Pset_RoofCommon', by_class['IfcRoof'], {'IsExternal': E('IfcBoolean', True), 'Reference': E('IfcIdentifier', 'DEMO')})

if KEY == 'reinswald':
    I, L = (lambda c, v: E(c, v)), (lambda v: E('IfcLabel', v))
    REF = lambda v: {'Reference': I('IfcIdentifier', v), 'Status': L('NEW')}
    for name, props in G.psets(E, 'valley', *GROUND['valley_point']): pset(name, MEASURED, props, 'valley')
    pset('Pset_ElectricMotorTypeCommon', [MOTOR], {**REF('M-01'), 'MaximumPowerOutput': I('IfcPowerMeasure', 520000.0), 'ElectricMotorEfficiency': I('IfcPositiveRatioMeasure', 0.96), 'StartCurrentFactor': 1.5,
                                                   'MotorEnclosureType': L('TOTALLYENCLOSEDFANCOOLED'), 'FrameSize': L('IEC 400'), 'IsGuarded': True, 'HasPartWinding': False})
    pset('Pset_ElectricalDeviceCommon', [MOTOR], {'RatedVoltage': I('IfcElectricVoltageMeasure', 690.0), 'NominalFrequencyRange': I('IfcFrequencyMeasure', 50.0), 'PowerFactor': I('IfcNormalisedRatioMeasure', 0.88), 'NumberOfPoles': I('IfcCountMeasure', 4),
                                                  'HasProtectiveEarth': True, 'IP_Code': L('IP55'), 'Power': I('IfcPowerMeasure', 520000.0)})
    pset('Pset_TransportElementCommon', [WHEEL], {**REF('W-01'), 'FireExit': False})
    pset('Pset_SensorTypeCommon', [WIND], REF('WIND-01'), 'wind')
    pset('Pset_SensorTypeWindSensor', [WIND], {'WindSensorType': L('CUP'), 'SetPointSpeed': I('IfcLinearVelocityMeasure', 16.7), 'DataCollectionType': L('NOTKNOWN')})
    pset('Pset_DoorCommon', GATES, {**REF('GATE'), 'IsExternal': False, 'FireExit': False, 'HasDrive': True, 'SelfClosing': True, 'HandicapAccessible': False})
    pset('Pset_DoorTypeTurnstile', GATES, {'IsBidirectional': False, 'TurnstileType': L('THREEPOLEROTARYBRAKE'), 'NarrowChannelWidth': I('IfcPositiveLengthMeasure', 0.7)})
    pset('Pset_AudioVisualApplianceTypeCommon', by_class['IfcAudioVisualAppliance'], REF('SCREEN'))

# A type for every kind of part: what repeats is one product, and a schedule can count it.
kinds = {}
for e in everything:
    if e.is_a() != 'IfcRoof': kinds.setdefault((e.is_a(), e.PredefinedType, re.sub(r'[\s,]*(\b[\d.]+\b[\s,]*)+', ' ', e.Name).strip()), []).append(e)
for (cls, predefined, name), els in kinds.items():
    kind = E(cls + 'Type', gid(f'type/{cls}/{predefined}/{name}'), OH, name, PredefinedType=predefined or 'NOTDEFINED',
             **({'ElementType': els[0].ObjectType} if KEY != 'tarter' and els[0].ObjectType else {}), **({'PartitioningType': 'NOTDEFINED'} if KEY != 'tarter' and cls == 'IfcWindow' else {}),
             **{'IfcDoor': {'OperationType': 'NOTDEFINED'}, 'IfcFurniture': {'AssemblyPlace': 'NOTDEFINED'}}.get(cls, {}))
    E('IfcRelDefinesByType', gid(f'rel/type/{cls}/{predefined}/{name}'), OH, None, None, els, kind)

f.header.file_name.name = PLACE['file']
f.header.file_name.time_stamp = '2026-12-25T00:00:00'
f.header.file_description.description = ('ViewDefinition [DesignTransferView]',)
f.write(OUT)
print(OUT, f'{os.path.getsize(OUT) / 1e6:.2f} MB', len(everything), 'elements', {k: len(v) for k, v in sorted(by_class.items())})
