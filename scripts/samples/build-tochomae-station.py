#!/usr/bin/env python3
"""Tochomae station (Tokyo, Toei Oedo line) under its street, as IFC4X3.

    python scripts/samples/build-tochomae-station.py [out.ifc]     (needs ifcopenshell >= 0.8)

Companion of public/models/tokyo/tochomae-a4-entrance.ifc: the same coordinate
system, height datum and pavement level, so both files open as one place.

WHAT IS MAPPED (OpenStreetMap, ODbL): the four track centre lines, where the
platforms start and end and which way they run, the order of the levels
(platforms -3, concourse -2, passages -1), exits A3 and A6, the lift south of
the station, exit A4.

WHAT IS NOT: every depth, the width of the platforms (OSM draws them as 2 m
strips; here they fill the room between the mapped tracks), the box, columns,
stairs, gates, machines, tunnels and all asset values. Those are typical values
chosen for a demo, and every element says so in IFCVO_Provenance. No drawing of
the operator was used.

Frame: x along the platforms towards the east end, y across towards the north,
z = 0 at the pavement of exit A4. Same input, same bytes: ids come from names.
"""
import math
import os
import sys
import uuid

import ifcopenshell
import ifcopenshell.guid

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    os.path.dirname(os.path.abspath(__file__)), '../../public/models/tokyo/tochomae-station.ifc')

# ── Place ─────────────────────────────────────────────────────────────────────
E0, N0, H0 = -12717.777, -34316.576, 34.58          # OSM station node in EPSG:6677; H0 as in the A4 file
XA, XO = 0.981221, 0.192888                         # platform direction on the grid
LAT, LON = (35, 41, 26, 183400), (139, 41, 34, 130400)

# ── Levels, metres from the pavement (all typical, none surveyed) ─────────────
ROOF_T, ROOF_B = -1.90, -2.38
LOW_T, LOW_B = -6.05, -6.55                         # the roof steps down where the avenue above dips into its own tunnel
STEP_U, STEP_V = -5.5, -9.9                         # east of STEP_U and north of STEP_V
B1 = -4.78                                          # lower landing of the A4 model
B2 = -9.40
B3 = -14.80
RAIL = -15.80
BED = -16.10
BASE_T, BASE_B = -16.55, -17.55
A3_Z, LIFT_Z = 0.9, 0.5                             # pavement at the other exits: difference on the GSI DEM10B, rounded

# ── OSM, in this frame ────────────────────────────────────────────────────────
TRACKS = {
    '1': [(-168.7, 6.9), (-68.6, 11.8), (-1.1, 13.5), (47.8, 13.1), (100.0, 6.9)],     # w662712692
    '2': [(-143.7, 1.6), (-1.7, 2.3), (73.8, 2.4)],                                    # w834672577, w831290450
    '3': [(-142.1, -2.2), (-0.3, -2.0), (74.6, -1.5)],                                 # w834672578, w831290452
    '4': [(-167.4, -6.3), (-68.2, -11.1), (0.2, -12.7), (41.4, -12.5), (79.7, -8.7)],  # w831290454
}
PLAT_U = (-51.0, 48.0)                              # w662663388, w662673098, w662673090, w662673094
U0, U1 = -60.0, 56.0                                # inside of the box
V0, V1 = -15.0, 15.8
WALL = 1.0
TU0, TU1 = -84.0, 73.0                              # ends of the modelled tunnels
ISLANDS = {'north': 7.75, 'south': -7.45}           # middle of each platform
WELLS = [(-20.8, -8.2, 1), (20.9, 33.5, 1)]         # x range of the ways down; the top is at the east end (w662688300, w662685872)
VOIDS = [(-44.0, -16.0), (-5.0, 40.0)]              # concourse open to the roof

f = ifcopenshell.file(schema='IFC4X3_ADD2')
NS = uuid.UUID('6f0f4a52-3a0e-4d6f-9b43-0c7d1f2e2800')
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
_app = E('IfcApplication', _org, '1.0', 'Tochomae station demo builder (IfcOpenShell)', 'tochomae-station')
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
CTX = E('IfcGeometricRepresentationContext', None, 'Model', 3, 1e-5, AX(), D(0.192888, 0.981221))
BODY = E('IfcGeometricRepresentationSubContext', 'Body', 'Model', ParentContext=CTX, TargetView='MODEL_VIEW')

NOTE = ('Demo model by IFC Viewer Online. Track centre lines, platform position, direction and length, order of levels and '
        'exits: (c) OpenStreetMap contributors (ODbL). Every depth, the box, tunnels, stairs, equipment and asset value is a '
        'typical value, not a survey. Not made from, checked against or approved by the operator.')
PROJECT = E('IfcProject', gid('project'), OH, 'Tochomae station under its street (demo)', NOTE, None, 'Tochomae station, Tokyo', 'Demo',
            [CTX], units)
CRS = E('IfcProjectedCRS', 'EPSG:6677', 'JGD2011 / Japan Plane Rectangular CS IX', 'JGD2011', 'TP (Tokyo Peil)')
E('IfcMapConversion', CTX, CRS, E0, N0, H0, XA, XO, 1.0)

# ── Materials ─────────────────────────────────────────────────────────────────
MAT = {
    'concrete': ('Concrete, cast in place', 'Concrete', (0.66, 0.65, 0.62), 0),
    'concrete-dark': ('Concrete, track bed', 'Concrete', (0.42, 0.42, 0.41), 0),
    'segment-a': ('Precast tunnel segment', 'Concrete', (0.60, 0.61, 0.61), 0),
    'segment-b': ('Precast tunnel segment, key', 'Concrete', (0.50, 0.52, 0.53), 0),
    'floor': ('Granite floor, light', 'Stone', (0.80, 0.78, 0.73), 0),
    'floor-line': ('Granite floor, dark band', 'Stone', (0.46, 0.45, 0.44), 0),
    'tile': ('Glazed wall tile, off-white', 'Ceramic', (0.90, 0.89, 0.85), 0),
    'tile-line': ('Glazed wall tile, magenta band', 'Ceramic', (0.72, 0.10, 0.36), 0),
    'column': ('Enamelled steel column casing', 'Steel', (0.86, 0.87, 0.87), 0),
    'steel': ('Stainless steel, brushed', 'Steel', (0.68, 0.70, 0.72), 0),
    'dark': ('Painted steel, graphite', 'Steel', (0.16, 0.17, 0.19), 0),
    'rail': ('Rail steel', 'Steel', (0.40, 0.33, 0.28), 0),
    'alu': ('Aluminium reaction plate', 'Aluminium', (0.74, 0.75, 0.76), 0),
    'glass': ('Laminated glass', 'Glass', (0.68, 0.84, 0.88), 0.68),
    'yellow': ('Tactile paving, yellow', 'Ceramic', (0.96, 0.76, 0.08), 0),
    'light': ('LED panel, diffuse', 'Plastic', (1.0, 0.97, 0.88), 0),
    'ceiling': ('Aluminium ceiling panel, white', 'Aluminium', (0.93, 0.93, 0.91), 0),
    'sign': ('Sign face, dark blue', 'Plastic', (0.08, 0.14, 0.30), 0),
    'text': ('Sign lettering, white', 'Plastic', (0.97, 0.97, 0.97), 0),
    'exit': ('Exit sign face, yellow', 'Plastic', (0.98, 0.80, 0.10), 0),
    'ink': ('Sign lettering, black', 'Plastic', (0.08, 0.08, 0.09), 0),
    'screen': ('Display', 'Glass', (0.20, 0.55, 0.80), 0),
    'wood': ('Bench seat, timber', 'Wood', (0.66, 0.46, 0.27), 0),
    'earth': ('Backfill, compacted', 'Soil', (0.47, 0.37, 0.27), 0),
    'green': ('Gate marker, open', 'Plastic', (0.10, 0.66, 0.38), 0),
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


SITE = E('IfcSite', gid('site'), OH, 'Tochomae, Nishi-Shinjuku', None, None, ZERO, None, None, 'ELEMENT', LAT, LON, H0)
STATION = E('IfcBuilding', gid('station'), OH, 'Tochomae station', NOTE, None, E('IfcLocalPlacement', ZERO, AX()), None, None, 'ELEMENT')
RAILWAY = E('IfcRailway', gid('railway'), OH, 'Oedo line at Tochomae', 'Tracks and running tunnels beside the station', None,
            E('IfcLocalPlacement', ZERO, AX()), None, None, 'ELEMENT')
agg(PROJECT, [SITE], 'site')
agg(SITE, [STATION, RAILWAY], 'facilities')


def storey(name, z, desc):
    return E('IfcBuildingStorey', gid('storey/' + name), OH, name, desc, None, E('IfcLocalPlacement', STATION.ObjectPlacement, AX(0, 0, z)), None, None, 'ELEMENT', z)


S0 = storey('Street', 0.0, 'Pavement level of exit A4')
S1 = storey('B1 Passages', B1, 'OSM level -1; depth is a typical value')
S2 = storey('B2 Concourse', B2, 'OSM level -2; depth is a typical value')
S3 = storey('B3 Platforms', B3, 'OSM level -3; depth is a typical value')
agg(STATION, [S3, S2, S1, S0], 'storeys')


def part(name, kind):
    return E('IfcRailwayPart', gid('part/' + name), OH, name, None, None, E('IfcLocalPlacement', RAILWAY.ObjectPlacement, AX()), None, None,
             'ELEMENT', 'LONGITUDINAL', kind)


R_TRACK, R_TUNNEL = part('Tracks', 'PLAINTRACK'), part('Running tunnels', 'SUBSTRUCTURE')
agg(RAILWAY, [R_TRACK, R_TUNNEL], 'parts')

# ── Lines ─────────────────────────────────────────────────────────────────────


def at(line, u):
    for (a, b), (c, d) in zip(line, line[1:]):
        if a <= u <= c: return b + (d - b) * (u - a) / (c - a)
    raise ValueError(u)


def cut(line, u0, u1, off=0.0):
    return [(u0, at(line, u0) + off)] + [(u, v + off) for u, v in line if u0 < u < u1] + [(u1, at(line, u1) + off)]


EDGE = 1.36                                         # track axis to platform edge: a narrow linear-motor train, typical
plat = {
    'north': (cut(TRACKS['2'], *PLAT_U, EDGE), cut(TRACKS['1'], *PLAT_U, -EDGE)),
    'south': (cut(TRACKS['4'], *PLAT_U, EDGE), cut(TRACKS['3'], *PLAT_U, -EDGE)),
}

# ── Tracks ────────────────────────────────────────────────────────────────────
GAUGE = 1.435
RP = ((-0.065, 0), (0.065, 0), (0.065, 0.02), (0.012, 0.035), (0.012, 0.125), (0.034, 0.135), (0.034, 0.17), (-0.034, 0.17), (-0.034, 0.135),
      (-0.012, 0.125), (-0.012, 0.035), (-0.065, 0.02))


def sleepers():
    out = []
    for i in range(10):
        x = (i + 0.5) * 0.7
        out += [box('concrete', x - 0.13, -1.1, -0.33, x + 0.13, 1.1, -0.17)]
        for s in (-1, 1): out.append(box('dark', x - 0.09, s * GAUGE / 2 - 0.14, -0.17, x + 0.09, s * GAUGE / 2 + 0.14, -0.155))
    return out


for no, line in TRACKS.items():
    pts = cut(line, TU0, TU1)
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        L, yaw = math.dist(a, b), math.atan2(b[1] - a[1], b[0] - a[0])
        for s, nm in ((1, 'left'), (-1, 'right')):
            y = s * (GAUGE / 2 + 0.034)
            add('IfcRail', f'Track {no}, {nm} rail, length {i + 1}', R_TRACK, [cross('rail', tuple((round(y + p[0], 4), p[1]) for p in RP), 0, L)],
                'rail', *a, RAIL - 0.17, yaw, 'RAIL')
        add('IfcPlate', f'Track {no}, reaction plate, length {i + 1}', R_TRACK, [box('alu', 0, -0.18, -0.05, L, 0.18, -0.01)], 'alu', *a, RAIL, yaw,
            'USERDEFINED', 'Linear motor reaction plate')
        n = max(1, round(L / 7.0))
        shared('sleepers', sleepers)
        for k in range(n):
            t = (k * 7.0 + (L - n * 7.0) / 2) / L
            if t < 0 or t + 7.0 / L > 1.0001: continue
            add('IfcTrackElement', f'Track {no}, sleepers {i + 1}.{k + 1}', R_TRACK, [mapped('sleepers')], 'concrete',
                a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, RAIL, yaw, 'SLEEPER')
add('IfcSlab', 'Track bed', R_TRACK, [box('concrete-dark', U0, V0, BASE_T, U1, V1, BED)], 'concrete-dark', ptype='TRACKSLAB')

# ── Box ───────────────────────────────────────────────────────────────────────
OUT4 = rect(U0 - WALL, V0 - WALL, U1 + WALL, V1 + WALL)
WELL_HALF = 2.25
wells = [rect(a, c - WELL_HALF, b, c + WELL_HALF) for a, b, _ in WELLS for c in ISLANDS.values()]
LIFT_U = 4.0
lift_holes = [rect(LIFT_U - 1.25, c - 1.15, LIFT_U + 1.25, c + 1.15) for c in ISLANDS.values()]
DOWN = (-44.0, -32.0)                               # stairs from B1 to B2
B1_EDGE = -7.6                                      # the gallery runs south of this
BRIDGE = (-14.0, -7.0)

add('IfcSlab', 'Base slab', S3, [slab('concrete', OUT4, BASE_B, BASE_T)], 'concrete', ptype='BASESLAB')
add('IfcSlab', 'Concourse slab', S2, [slab('concrete', rect(U0, V0, U1, V1), B2 - 0.55, B2 - 0.03, wells + lift_holes)], 'concrete', ptype='FLOOR')
add('IfcCovering', 'Concourse floor', S2, [slab('floor', rect(U0, V0, U1, V1), B2 - 0.03, B2, wells + lift_holes)], 'floor', ptype='FLOORING')
B1_PLAN = ((U0, V0), (U1, V0), (U1, STEP_V), (STEP_U, STEP_V), (STEP_U, B1_EDGE), (BRIDGE[1], B1_EDGE), (BRIDGE[1], V1), (BRIDGE[0], V1), (BRIDGE[0], B1_EDGE), (U0, B1_EDGE))
add('IfcSlab', 'Passage gallery slab', S1, [slab('concrete', B1_PLAN, B1 - 0.45, B1 - 0.03)], 'concrete', ptype='FLOOR')
add('IfcCovering', 'Passage gallery floor', S1, [slab('floor', B1_PLAN, B1 - 0.03, B1)], 'floor', ptype='FLOORING')
_hi = ((U0 - WALL, V0 - WALL), (U1 + WALL, V0 - WALL), (U1 + WALL, STEP_V + 0.5), (STEP_U + 0.5, STEP_V + 0.5), (STEP_U + 0.5, V1 + WALL), (U0 - WALL, V1 + WALL))
add('IfcSlab', 'Roof slab', S0, [slab('concrete', _hi, ROOF_B, ROOF_T)], 'concrete', ptype='ROOF')
add('IfcSlab', 'Roof slab under the avenue', S1, [slab('concrete', rect(STEP_U, STEP_V, U1 + WALL, V1 + WALL), LOW_B, LOW_T)], 'concrete', ptype='ROOF')
add('IfcWall', 'Roof step', S1, [box('concrete', STEP_U, STEP_V + 0.5, LOW_T, STEP_U + 0.5, V1 + WALL, ROOF_B), box('concrete', STEP_U, STEP_V, LOW_T, U1 + WALL, STEP_V + 0.5, ROOF_B),
    box('tile', STEP_U - 0.04, STEP_V, LOW_B, STEP_U, V1, ROOF_B), box('tile', STEP_U, STEP_V - 0.04, B1 - 0.45, U1, STEP_V, ROOF_B)], 'concrete', ptype='SOLIDWALL')

# Earth over the roof, so that a cut shows ground between the street and the station. Its top follows the
# pavement (GSI DEM10B) and, over the north side, the dip of the carriageway as the map draws it,
# a metre lower: nearer, the map takes the earth for the floor of the road and gives way to it.
COVER = 0.75                                        # under what the map takes for a floor at the street


def pavement(u): return 0.14 + 0.0067 * (u + 60) - COVER


DIP = [(-16.0, 0.1), (-12.0, -0.33), (-6.0, -0.77), (0.0, -1.2), (12.0, -2.19), (24.0, -3.27), (36.0, -4.35), (42.0, -5.25), (48.0, -4.54), (57.0, -3.7)]
_step, _w, _e = STEP_U + 0.5, U0 - WALL, U1 + WALL
_low = [(_e, LOW_T), (_step, LOW_T), (_step, ROOF_T), (_w, ROOF_T)]
_flat = [(_w, pavement(_w)), (_e, pavement(_e))]
R4 = lambda ps: tuple((round(a, 4), round(b, 4)) for a, b in ps)
add('IfcEarthworksFill', 'Earth over the roof', S0, [
    side('earth', R4(_flat + [(_e, ROOF_T), (_w, ROOF_T)]), V0 - WALL, STEP_V + 0.5), side('earth', R4(_flat + _low), STEP_V + 0.5, -0.9),
    side('earth', R4([(_w, pavement(_w)), (-17.0, pavement(-17.0))] + [(u, max(z - 1.0, (ROOF_T if u < STEP_U else LOW_T) + 0.02)) for u, z in DIP] + _low), -0.9, 7.9), side('earth', R4(_flat + _low), 7.9, V1 + WALL)],
    'earth', ptype='BACKFILL', desc='Typical cover, not a borehole or a survey')

# Side walls, one element per storey; openings where the passages arrive.
S_OPEN = [(-59.2, -56.2), (-14.1, -11.1), (35.3, 39.3)]
N_OPEN = [(-12.1, -8.9)]


def runs(openings, a=U0 - WALL, b=U1 + WALL):
    x, out = a, []
    for p, q in openings:
        out.append((x, p)); x = q
    return out + [(x, b)]


for nm, y0, y1, face, opens in (('South', V0 - WALL, V0, 1, S_OPEN), ('North', V1, V1 + WALL, -1, N_OPEN)):
    yf = (V0, V0 + 0.04) if face > 0 else (V1 - 0.04, V1)
    for st, z0, z1, op, lvl in ((S3, BASE_T, B2 - 0.55, [], 'platforms'), (S2, B2 - 0.55, B1 - 0.45, [], 'concourse'), (S1, B1 - 0.45, ROOF_B, opens, 'passages')):
        east = STEP_U + 0.5 if nm == 'North' and lvl == 'passages' else U1 + WALL
        low = nm == 'North' and lvl == 'concourse'
        spans = [(a, b, z1) for a, b in runs(op, b=east)] if not low else [(U0 - WALL, STEP_U, z1), (STEP_U, U1 + WALL, LOW_B)]
        items = [box('concrete', a, y0, z0, b, y1, h) for a, b, h in spans]
        items += [box('concrete', a, y0, z0, b, y1, B1) for a, b in op]
        add('IfcWall', f'{nm} wall, {lvl}', st, items, 'concrete', ptype='SOLIDWALL')
        lo = {'platforms': B3 - 0.9, 'concourse': B2, 'passages': B1}[lvl]
        hi = min(z1, lo + (4.0 if lvl == 'platforms' else 3.9))
        if lvl == 'passages': hi = ROOF_B
        clad = [box('tile', max(a, U0), yf[0], lo, min(b, U1), yf[1], min(hi, h)) for a, b, h in spans]
        yb = (V0, V0 + 0.05) if face > 0 else (V1 - 0.05, V1)
        zb = lo + (2.2 if lvl == 'platforms' else 1.1)
        clad += [box('tile-line', max(a, U0), yb[0], zb, min(b, U1), yb[1], zb + 0.18) for a, b, h in spans]
        add('IfcCovering', f'{nm} wall tiles, {lvl}', st, clad, 'tile', ptype='CLADDING')

# End walls, with the mouths of the tunnels.
R_IN, R_OUT, ZC = 2.45, 2.72, RAIL + 1.72


def circle(y, r, n=36):
    return tuple((round(y + r * math.cos(2 * math.pi * i / n), 4), round(ZC + r * math.sin(2 * math.pi * i / n), 4)) for i in range(n))


BOXT = (-4.15, 4.45, BASE_T, RAIL + 4.3)            # the two middle tracks share a cut-and-cover tunnel
for nm, x0, u in (('West', U0 - WALL, U0 - WALL / 2), ('East', U1, U1 + WALL / 2)):
    holes = [circle(at(TRACKS['1'], u), R_IN + 0.02), circle(at(TRACKS['4'], u), R_IN + 0.02), rect(BOXT[0], BOXT[2] + 0.01, BOXT[1], BOXT[3])]
    face = rect(V0, BASE_T, V1, ROOF_B) if nm == 'West' else ((V0, BASE_T), (V1, BASE_T), (V1, LOW_B), (STEP_V, LOW_B), (STEP_V, ROOF_B), (V0, ROOF_B))
    add('IfcWall', f'{nm} end wall', S3, [cross('concrete', face, x0, x0 + WALL, holes)], 'concrete', ptype='SOLIDWALL')

# ── Tunnels ───────────────────────────────────────────────────────────────────
RING = 1.2


def ring(phase):
    """Six segments with a joint between them; the joints turn from ring to ring."""
    def build():
        out, a = [], phase
        for i, deg in enumerate((68, 68, 68, 68, 68, 20)):
            a0, a1 = math.radians(a + 0.35), math.radians(a + deg - 0.35)
            n = 7 if deg > 30 else 3
            arc = [a0 + (a1 - a0) * k / (n - 1) for k in range(n)]
            pts = [(round(R_IN * math.cos(t), 4), round(R_IN * math.sin(t), 4)) for t in arc] + \
                  [(round(R_OUT * math.cos(t), 4), round(R_OUT * math.sin(t), 4)) for t in reversed(arc)]
            out.append(cross('segment-b' if deg < 30 else 'segment-a', tuple(pts), 0.01, RING - 0.01))
            a += deg
        return out
    return build


shared('ring-a', ring(56)); shared('ring-b', ring(90))
for no in ('1', '4'):
    for side_, a, b in (('west', TU0, U0 - WALL), ('east', U1 + WALL, TU1)):
        n = int((b - a) / RING)
        for i in range(n):
            u = (b - (i + 1) * RING) if side_ == 'west' else a + i * RING
            y0, y1 = at(TRACKS[no], u), at(TRACKS[no], u + RING)
            add('IfcPlate', f'Tunnel {no} {side_}, ring {i + 1}', R_TUNNEL, [mapped('ring-a' if i % 2 else 'ring-b')], 'segment-a', u, y0, ZC,
                math.atan2(y1 - y0, RING), 'USERDEFINED', 'Tunnel lining ring', tag=f'T{no}{side_[0].upper()}-{i + 1:03d}')
        add('IfcSlab', f'Tunnel {no} {side_}, invert', R_TUNNEL, [cross('concrete-dark', tuple(
            (round(R_IN * math.cos(t), 4), round(R_IN * math.sin(t), 4)) for t in [math.radians(218 + 104 * k / 12) for k in range(13)]) +
            ((1.40, BED - ZC), (-1.40, BED - ZC)), 0, math.dist((a, at(TRACKS[no], a)), (b, at(TRACKS[no], b))))], 'concrete-dark',
            a, at(TRACKS[no], a), ZC, math.atan2(at(TRACKS[no], b) - at(TRACKS[no], a), b - a), 'TRACKSLAB')
for side_, a, b in (('west', TU0, U0 - WALL), ('east', U1 + WALL, TU1)):
    y0, y1, z0, z1 = BOXT
    add('IfcWall', f'Tunnel 2 and 3 {side_}, lining', R_TUNNEL, [
        box('concrete', a, y0 - 0.5, z0 - 0.6, b, y0, z1 + 0.6), box('concrete', a, y1, z0 - 0.6, b, y1 + 0.5, z1 + 0.6),
        box('concrete', a, y0, z1, b, y1, z1 + 0.6), box('concrete', a, y0, z0 - 0.6, b, y1, z0), box('concrete-dark', a, y0, z0, b, y1, BED)],
        'concrete', ptype='SOLIDWALL')

# ── Platforms ─────────────────────────────────────────────────────────────────
MOD = 3.6
NUM = {('north', 0): '2', ('north', 1): '1', ('south', 0): '4', ('south', 1): '3'}


def psd_door():
    out = [box('steel', 0, 0, 0, 0.75, 0.22, 1.35), box('steel', MOD - 0.75, 0, 0, MOD, 0.22, 1.35), box('tile-line', 0, -0.005, 1.12, 0.75, 0.225, 1.2),
           box('tile-line', MOD - 0.75, -0.005, 1.12, MOD, 0.225, 1.2)]
    for a, b in ((0.76, 1.79), (1.81, 2.84)):
        out += [box('steel', a, 0.08, 0.04, b, 0.14, 0.42), box('glass', a + 0.05, 0.10, 0.42, b - 0.05, 0.12, 1.24), box('steel', a, 0.08, 1.24, b, 0.14, 1.32),
                box('steel', a, 0.08, 0.42, a + 0.05, 0.14, 1.24), box('steel', b - 0.05, 0.08, 0.42, b, 0.14, 1.24)]
    return out


def tactile():
    out = [box('yellow', 0, -0.15, 0, 3.0, 0.15, 0.006)]
    for i in range(10):
        for j in range(3): out.append(box('yellow', i * 0.3 + 0.12, -0.13 + j * 0.1, 0.006, i * 0.3 + 0.18, -0.07 + j * 0.1, 0.012))
    return out


shared('psd', psd_door); shared('tactile', tactile)


def walk(line, step, inset=0.0):
    """Places every `step` metres along a line: x, y, heading."""
    total = sum(math.dist(a, b) for a, b in zip(line, line[1:]))
    n = int((total - 2 * inset) / step + 1e-6)
    s = (total - n * step) / 2

    def pos(d):
        for a, b in zip(line, line[1:]):
            L = math.dist(a, b)
            if d <= L + 1e-9: return a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L
            d -= L
        return line[-1]
    for i in range(n):
        p, q = pos(s + i * step), pos(s + (i + 1) * step)
        yield i, p[0], p[1], math.atan2(q[1] - p[1], q[0] - p[0])


for nm, (lo, hi) in plat.items():
    pts = tuple(lo + hi[::-1])
    add('IfcSlab', f'Platform, {nm} island', S3, [slab('concrete', pts, BASE_T, B3 - 0.04)], 'concrete', ptype='FLOOR')
    add('IfcCovering', f'Platform floor, {nm} island', S3, [slab('floor', pts, B3 - 0.04, B3)], 'floor', ptype='FLOORING')
    for k, (line, inward) in enumerate(((lo, 1), (hi, -1))):
        n = NUM[(nm, k)]
        kerb = [(u, v + inward * 0.35) for u, v in line]
        add('IfcCovering', f'Platform {n}, edge band', S3, [slab('floor-line', tuple(line + kerb[::-1]), B3, B3 + 0.004)], 'floor-line', ptype='FLOORING')
        for i, x, y, yaw in walk(line, MOD, 0.6):
            dx, dy = -math.sin(yaw) * 0.08, math.cos(yaw) * 0.08
            off = 0 if inward > 0 else -(0.08 * 2 + 0.22)
            add('IfcDoor', f'Platform {n}, screen door {i + 1}', S3, [mapped('psd')], 'steel', x + dx - math.sin(yaw) * off, y + dy + math.cos(yaw) * off, B3, yaw,
                'GATE', tag=f'PSD-{n}-{i + 1:02d}', OverallHeight=1.35, OverallWidth=2.1)
        inner = [(u, v + inward * 0.95) for u, v in line]
        for i, x, y, yaw in walk(inner, 3.0, 0.3):
            add('IfcCovering', f'Platform {n}, tactile paving {i + 1}', S3, [mapped('tactile')], 'yellow', x, y, B3, yaw, 'FLOORING')
    # End fences.
    for end, u in (('west', PLAT_U[0]), ('east', PLAT_U[1])):
        y0, y1 = (lo[0][1], hi[0][1]) if end == 'west' else (lo[-1][1], hi[-1][1])
        x = u + (0.15 if end == 'west' else -0.15)
        add('IfcRailing', f'Platform end fence, {nm} {end}', S3, [box('steel', x - 0.03, y0 + 0.1, B3 + 1.2, x + 0.03, y1 - 0.1, B3 + 1.26),
            box('glass', x - 0.01, y0 + 0.1, B3 + 0.1, x + 0.01, y1 - 0.1, B3 + 1.2)] +
            [box('steel', x - 0.03, y0 + 0.1 + k * (y1 - y0 - 0.26) / 5, B3, x + 0.03, y0 + 0.16 + k * (y1 - y0 - 0.26) / 5, B3 + 1.2) for k in range(6)], 'steel', ptype='GUARDRAIL')

# ── Columns ───────────────────────────────────────────────────────────────────


def column(h, w=0.7):
    r = w / 2
    pts = tuple((round(r * math.cos(2 * math.pi * i / 16), 4), round(r * math.sin(2 * math.pi * i / 16), 4)) for i in range(16))
    ring_ = tuple((round((r + 0.02) * math.cos(2 * math.pi * i / 16), 4), round((r + 0.02) * math.sin(2 * math.pi * i / 16), 4)) for i in range(16))
    return lambda: [slab('column', pts, 0, h), slab('dark', ring_, 0, 0.16), slab('tile-line', ring_, 2.35, 2.5)]


H3, H2, H1 = B2 - 0.55 - B3, ROOF_B - B2, B1 - 0.45 - B2
shared('col-3', column(H3)); shared('col-2', column(H2)); shared('col-2g', column(H1)); shared('col-2l', column(LOW_B - B2))
shared('col-mid', lambda: [box('concrete', -0.35, -0.22, 0, 0.35, 0.22, B2 - 0.55 - BED)])
in_well = lambda u, m: any(a - m < u < b + m for a, b, _ in WELLS) or abs(u - LIFT_U) < 1.25 + m
for i in range(14):
    u = -54.0 + i * 8.0
    add('IfcColumn', f'Middle column {i + 1}', S3, [mapped('col-mid')], 'concrete', u, (at(TRACKS['2'], u) + at(TRACKS['3'], u)) / 2, BED, ptype='COLUMN')
    for nm, c in ISLANDS.items():
        if PLAT_U[0] + 1 < u < PLAT_U[1] - 1 and not in_well(u, 0.8):
            add('IfcColumn', f'Platform column {nm} {i + 1}', S3, [mapped('col-3')], 'column', u, c, B3, ptype='COLUMN')
    if not in_well(u, 0.8) and abs(u + 24) > 1.5:
        add('IfcColumn', f'Concourse column north {i + 1}', S2, [mapped('col-2' if u < STEP_U else 'col-2l')], 'column', u, ISLANDS['north'], B2, ptype='COLUMN')
        add('IfcColumn', f'Concourse column south {i + 1}', S2, [mapped('col-2g')], 'column', u, (B1_EDGE if u < STEP_U else STEP_V) - 0.6, B2, ptype='COLUMN')

# ── Stairs, escalators, lifts. Local x goes DOWN from the top edge ────────────
SLOPE = math.tan(math.radians(30))


def stair(h, w, landing=0.0):
    """One solid of steps, an underside parallel to them, walls of glass with a rail."""
    n = round(h / 0.165)
    r, g = h / n, 0.28
    half = n // 2 if landing else n + 1
    top = [(0.0, 0.0)]
    x = z = 0.0
    for i in range(n):
        z -= r
        top += [(x, z)]
        x += g + (landing if i == half - 1 else 0)
        if i < n - 1: top += [(x, z)]
    run = x - g
    pts = [(round(a, 4), round(b, 4)) for a, b in top] + [(round(run, 4), round(-h - 0.02, 4)), (round(run - 0.35, 4), round(-h - 0.02, 4))]
    if landing:
        xl = half * g
        pts += [(round(xl + landing + 0.15, 4), round(-half * r - 0.35, 4)), (round(xl - 0.1, 4), round(-half * r - 0.35, 4))]
    pts += [(0.0, -0.4)]
    line = [(-0.3, 0.0), (0.0, 0.0)] + ([(half * g, -half * r), (half * g + landing, -half * r)] if landing else []) + [(run, -h), (run + 0.3, -h)]
    items = [side('floor', tuple(pts), 0, w)]
    for y0 in (0.0, w - 0.05):
        items += [side('glass', tuple((round(a, 4), round(b + 0.12, 4)) for a, b in line) + tuple((round(a, 4), round(b + 0.92, 4)) for a, b in reversed(line)), y0 + 0.015, y0 + 0.035)]
        items += [side('steel', tuple((round(a, 4), round(b + 0.92, 4)) for a, b in line) + tuple((round(a, 4), round(b + 0.98, 4)) for a, b in reversed(line)), y0, y0 + 0.05)]
    return items, run


def escalator(h, comb=1.2):
    run = h / SLOPE
    X = comb * 2 + run
    n = round(h / 0.2)
    teeth = [(0.0, 0.0), (comb, 0.0)]
    for i in range(n):
        teeth += [(round(comb + (i + 0.5) * run / n, 4), round(-i * h / n, 4)), (round(comb + (i + 0.5) * run / n, 4), round(-(i + 1) * h / n, 4))]
    teeth += [(round(X, 4), -h)]
    low = lambda d: [(X, -h - d), (comb + run, -h - d), (comb, -d), (0.0, -d)]
    items = [side('dark', R4(teeth + low(0.3)), 0.3, 1.3), side('steel', R4([(0, 0.02), (comb, 0.02), (comb + run, -h + 0.02), (X, -h + 0.02)] + low(0.55)), 0.0, 0.28),
             side('steel', R4([(0, 0.02), (comb, 0.02), (comb + run, -h + 0.02), (X, -h + 0.02)] + low(0.55)), 1.32, 1.6),
             side('steel', R4([(0, -0.31), (comb, -0.31), (comb + run, -h - 0.31), (X, -h - 0.31)] + low(0.55)), 0.28, 1.32)]
    for y in (0.13, 1.45):
        items += [side('glass', R4([(0.1, 0.02), (comb, 0.02), (comb + run, -h + 0.02), (X - 0.1, -h + 0.02), (X - 0.1, -h + 0.86), (comb + run, -h + 0.86), (comb, 0.86), (0.1, 0.86)]), y, y + 0.02),
                  side('dark', R4([(0, 0.86), (comb, 0.86), (comb + run, -h + 0.86), (X, -h + 0.86), (X, -h + 0.95), (comb + run, -h + 0.95), (comb, 0.95), (0, 0.95)]), y - 0.03, y + 0.05)]
    for i in range(n):
        x = comb + (i + 0.5) * run / n
        items.append(box('yellow', x - 0.03, 0.3, -i * h / n, x, 1.3, -i * h / n + 0.004))
    return items, X


H23, H12 = B2 - B3, B1 - B2
_run = {}


def way(kind, key, name, where, x, y, z, yaw, h, w=2.0, landing=0.0):
    def build():
        items, _run[key] = stair(h, w, landing) if kind == 'stair' else escalator(h)
        return items
    shared(key, build)
    if kind == 'stair':
        n = round(h / 0.165)
        return add('IfcStairFlight', name, where, [mapped(key)], 'floor', x, y, z, yaw, 'STRAIGHT', NumberOfRisers=n, NumberOfTreads=n - 1, RiserHeight=round(h / n, 4), TreadLength=0.28)
    return add('IfcTransportElement', name, where, [mapped(key)], 'steel', x, y, z, yaw, 'ESCALATOR')


def glass_rail(name, where, pts, z):
    items = []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if abs(x1 - x0) > abs(y1 - y0): b = lambda m, w, a, c: box(m, min(x0, x1), y0 - w, z + a, max(x0, x1), y0 + w, z + c)
        else: b = lambda m, w, a, c: box(m, x0 - w, min(y0, y1), z + a, x0 + w, max(y0, y1), z + c)
        items += [b('glass', 0.01, 0.06, 1.05), b('steel', 0.03, 1.05, 1.11), b('steel', 0.03, 0.0, 0.06)]
    return add('IfcRailing', name, where, items, 'steel', ptype='GUARDRAIL')


for w_i, (a, b, _) in enumerate(WELLS):
    for nm, c in ISLANDS.items():
        # Top at the east end of the well (yaw pi: local x runs west).
        way('stair', 'stair-23', f'Stair to platform {nm} {w_i + 1}', S3, b, c + 0.15, B2, math.pi, H23, 2.0, 1.2)
        way('escalator', 'esc-23', f'Escalator to platform {nm} {w_i + 1}', S3, b, c + 2.05, B2, math.pi, H23)
        glass_rail(f'Well balustrade {nm} {w_i + 1}', S2, [(b, c - 2.25), (a, c - 2.25), (a, c + 2.25), (b, c + 2.25)], B2)
# Gallery to concourse, and its balustrades.
way('stair', 'stair-12', 'Stair to concourse', S2, DOWN[0], B1_EDGE + 0.1, B1, 0.0, H12, 2.0, 1.2)
way('escalator', 'esc-12', 'Escalator to concourse 1', S2, DOWN[0], B1_EDGE + 2.3, B1, 0.0, H12)
add('IfcSlab', 'Stair head landing', S1, [box('concrete', DOWN[0] - 3.0, B1_EDGE, B1 - 0.45, DOWN[0], B1_EDGE + 4.0, B1 - 0.03),
    box('floor', DOWN[0] - 3.0, B1_EDGE, B1 - 0.03, DOWN[0], B1_EDGE + 4.0, B1)], 'floor', ptype='LANDING')
ge = B1_EDGE - 0.08
add('IfcWall', 'Gallery end wall', S1, [box('tile', 39.9, V0 + 0.05, B1, 40.2, STEP_V - 0.05, ROOF_B)], 'tile', ptype='PARTITIONING')
glass_rail('Gallery balustrade 1', S1, [(U0, ge), (DOWN[0] - 3.0, ge)], B1)
glass_rail('Stair head balustrade', S1, [(DOWN[0] - 2.95, ge), (DOWN[0] - 2.95, B1_EDGE + 3.95), (DOWN[0], B1_EDGE + 3.95)], B1)
glass_rail('Gallery balustrade 2', S1, [(DOWN[0], ge), (BRIDGE[0] + 0.08, ge), (BRIDGE[0] + 0.08, V1 - 0.1)], B1)
glass_rail('Gallery balustrade 3', S1, [(BRIDGE[1] - 0.08, V1 - 0.1), (BRIDGE[1] - 0.08, ge), (STEP_U - 0.05, ge)], B1)


def lift(h, above):  # `above`: how far the shaft goes on over the upper floor
    """Shaft of glass from the lower floor up, a car at the bottom, doors facing -x."""
    def build():
        t = h + above
        out = [box('steel', sx * 1.1 - 0.06, sy * 1.0 - 0.06, 0, sx * 1.1 + 0.06, sy * 1.0 + 0.06, t) for sx in (-1, 1) for sy in (-1, 1)]
        out += [box('glass', -1.04, s * 1.0 - 0.015, 0.1, 1.04, s * 1.0 + 0.015, t) for s in (-1, 1)] + [box('glass', 1.085, -0.94, 0.1, 1.115, 0.94, t)]
        for z in (0, h): out += [box('glass', -1.115, -0.94, z + 2.2, -1.085, 0.94, min(t, z + (h if z == 0 else above))),
                                 box('steel', -1.13, -0.6, z + 0.02, -1.07, 0.6, z + 2.12), box('dark', -1.14, -0.01, z + 0.02, -1.06, 0.01, z + 2.12)]
        out += [box('steel', -1.2, -1.1, t, 1.2, 1.1, t + 0.18), box('ceiling', -0.95, -0.9, 0.05, 0.95, 0.9, 0.12), box('ceiling', -0.95, -0.9, 2.3, 0.95, 0.9, 2.4),
                box('light', -0.5, -0.4, 2.28, 0.5, 0.4, 2.3), box('steel', -0.95, 0.86, 0.12, 0.95, 0.9, 1.0), box('steel', 0.91, -0.9, 0.12, 0.95, 0.9, 1.0)]
        return out
    return build


shared('lift-23', lift(H23, 2.55)); shared('lift-01', lift(LIFT_Z - B1, 2.7))
for nm, c in ISLANDS.items():
    add('IfcTransportElement', f'Lift concourse to platform {nm}', S3, [mapped('lift-23')], 'steel', LIFT_U, c, B3, ptype='ELEVATOR')

# ── Passages and exits ────────────────────────────────────────────────────────


def passage(name, x0, y0, x1, y1, along, z=B1, h=2.6, ends=()):
    """A concrete tube: floor, roof, two walls lined with tile and a line of light."""
    t, c = 0.35, []
    X0, X1, Y0, Y1 = (x0, x1, y0 - t, y1 + t) if along == 'x' else (x0 - t, x1 + t, y0, y1)
    add('IfcSlab', f'{name}, floor', S1, [box('concrete', X0, Y0, z - 0.45, X1, Y1, z - 0.03), box('floor', x0, y0, z - 0.03, x1, y1, z)], 'floor', ptype='FLOOR')
    add('IfcSlab', f'{name}, roof', S1, [box('concrete', X0, Y0, z + h, X1, Y1, z + h + 0.35)], 'concrete', ptype='ROOF')
    walls = [(X0, Y0, X1, y0), (X0, y1, X1, Y1)] if along == 'x' else [(X0, Y0, x0, Y1), (x1, Y0, X1, Y1)]
    items = []
    for i, (a, b, d, e) in enumerate(walls):
        items.append(box('concrete', a, b, z, d, e, z + h))
        if along == 'x': f0, f1, l0, l1 = (y0, y0 + 0.03, y0, y0 + 0.04) if i == 0 else (y1 - 0.03, y1, y1 - 0.04, y1)
        else: f0, f1, l0, l1 = (x0, x0 + 0.03, x0, x0 + 0.04) if i == 0 else (x1 - 0.03, x1, x1 - 0.04, x1)
        for m, p, q, za, zb in (('tile', f0, f1, z, z + h), ('tile-line', l0, l1, z + 1.1, z + 1.28)):
            items.append(box(m, x0, p, za, x1, q, zb) if along == 'x' else box(m, p, y0, za, q, y1, zb))
    for (a, b, d, e) in ends: items.append(box('concrete', a, b, z, d, e, z + h))
    add('IfcWall', f'{name}, walls', S1, items, 'concrete', ptype='SOLIDWALL')
    L = (x1 - x0) if along == 'x' else (y1 - y0)
    n = max(1, int(L / 3))
    for i in range(n):
        p = (i + 0.5) * L / n
        m = [box('light', -0.6, -0.12, -0.05, 0.6, 0.12, 0)] if along == 'x' else [box('light', -0.12, -0.6, -0.05, 0.12, 0.6, 0)]
        add('IfcLightFixture', f'{name}, light {i + 1}', S1, m, 'light', x0 + p if along == 'x' else (x0 + x1) / 2, (y0 + y1) / 2 if along == 'x' else y0 + p, z + h, ptype='DIRECTIONSOURCE')


# A4: from the lower landing of the exit's own model to the west end of the gallery.
passage('Passage to exit A4', -94.6, -23.4, -56.2, -20.3, 'x', h=2.6, ends=[(-56.2, -23.75, -55.85, -19.95)])
passage('Passage to exit A4, link', -59.2, -20.3 + 0.35, -56.2, V0 - WALL, 'y', h=2.6)
# The mapped lift south of the station, and A6 north of it.
passage('Passage to south lift', -14.1, -23.8, -11.1, V0 - WALL, 'y', ends=[(-14.45, -24.15, -10.75, -23.8)])
add('IfcTransportElement', 'Lift to the street, south', S1, [mapped(shared('lift-01', None))], 'steel', -12.6, -22.6, B1, -math.pi / 2, 'ELEVATOR')
passage('Passage to exit A6', -12.1, V1 + WALL, -8.9, 29.8, 'y', ends=[(-12.45, 29.8, -8.55, 30.15)])
add('IfcTransportElement', 'Lift to the street, exit A6', S1, [mapped('lift-01')], 'steel', -10.5, 28.5, B1, math.pi / 2, 'ELEVATOR')

# A3: stair and escalator from the mapped mouth straight into the gallery.
AX0, AX1, AY = 35.3, 39.3, -27.6
way('stair', 'stair-01', 'Exit A3, stair', S0, AX0 + 2.15, AY, A3_Z, math.pi / 2, A3_Z - B1, 2.0, 1.2)
way('escalator', 'esc-01', 'Exit A3, escalator', S0, AX1 - 0.12, AY, A3_Z, math.pi / 2, A3_Z - B1)
t = 0.35
well_y1 = -20.4
add('IfcWall', 'Exit A3, side walls', S0, [box('concrete', AX0 - t, AY - 0.2, B1 - 0.45, AX0, V0 - WALL, A3_Z - 0.3), box('concrete', AX1, AY - 0.2, B1 - 0.45, AX1 + t, V0 - WALL, A3_Z - 0.3),
    box('concrete', AX0, AY - 0.2, B1 - 0.45, AX1, AY, A3_Z - 0.6), box('tile', AX0, AY, B1, AX0 + 0.03, V0 - WALL, A3_Z - 0.35), box('tile', AX1 - 0.03, AY, B1, AX1, V0 - WALL, A3_Z - 0.35),
    box('column', AX0 - t, AY - 0.2, A3_Z - 0.3, AX0, well_y1 + t, A3_Z + 0.95), box('column', AX1, AY - 0.2, A3_Z - 0.3, AX1 + t, well_y1 + t, A3_Z + 0.95), box('column', AX0, well_y1, A3_Z - 0.3, AX1, well_y1 + t, A3_Z + 0.95)],
    'concrete', ptype='SOLIDWALL')
add('IfcSlab', 'Exit A3, lower floor', S1, [box('concrete', AX0, AY, B1 - 0.45, AX1, V0 - WALL, B1 - 0.03), box('floor', AX0, AY, B1 - 0.03, AX1, V0 - WALL, B1)], 'floor', ptype='FLOOR')
add('IfcSlab', 'Exit A3, roof under the pavement', S1, [box('concrete', AX0, well_y1, -1.1, AX1, V0 - WALL, -0.75)], 'concrete', ptype='ROOF')
add('IfcSlab', 'Exit A3, threshold', S0, [box('floor', AX0 - t, AY - 1.8, A3_Z - 0.25, AX1 + t, AY, A3_Z), box('yellow', AX0 + 0.2, AY - 0.7, A3_Z, AX1 - 0.2, AY - 0.4, A3_Z + 0.01)], 'floor', ptype='LANDING')
posts = [(x, y) for x in (AX0 - 0.17, AX1 + 0.17) for y in (AY, -24.0, well_y1 + 0.17)]
add('IfcRoof', 'Exit A3, glass canopy', S0, [box('steel', x - 0.06, y - 0.06, 0.95, x + 0.06, y + 0.06, 2.9) for x, y in posts] +
    [box('dark', AX0 - 0.5, y - 0.05, 2.9, AX1 + 0.5, y + 0.05, 3.05) for y in (AY - 0.9, AY, -24.0, well_y1 + 0.17)] +
    [box('dark', x - 0.05, AY - 0.95, 2.9, x + 0.05, well_y1 + 0.4, 3.05) for x in (AX0 - 0.45, AX1 + 0.45)] +
    [box('glass', AX0 - 0.5, AY - 0.95, 3.05, AX1 + 0.5, well_y1 + 0.45, 3.08), box('glass', AX0 - 0.18, AY, 0.95, AX0 - 0.16, well_y1 + 0.17, 2.9),
     box('glass', AX1 + 0.16, AY, 0.95, AX1 + 0.18, well_y1 + 0.17, 2.9), box('light', AX0 + 0.6, -24.2, 2.86, AX1 - 0.6, -23.8, 2.9)], 'steel', z=A3_Z, ptype='FLAT_ROOF')

# ── Concourse equipment ───────────────────────────────────────────────────────
GATE_U = -25.0


def gate():
    return [box('steel', -0.95, -0.14, 0, 0.95, 0.14, 0.98), box('dark', -0.95, -0.14, 0.98, 0.95, 0.14, 1.03), box('screen', -0.80, -0.10, 1.03, -0.5, 0.10, 1.045),
            box('green', -0.96, -0.08, 0.72, -0.95, 0.08, 0.84), box('green', 0.95, -0.08, 0.72, 0.96, 0.08, 0.84), box('glass', 0.30, 0.14, 0.42, 0.34, 0.42, 0.92),
            box('glass', 0.30, -0.42, 0.42, 0.34, -0.14, 0.92)]


shared('gate', gate)
gate_y = [2.0 + i * 0.95 for i in range(10)]
for i, y in enumerate(gate_y):
    add('IfcDoor', f'Ticket gate {i + 1}', S2, [mapped('gate')], 'steel', GATE_U, y, B2, ptype='TURNSTILE', tag=f'AG-{i + 1:02d}', OverallHeight=1.03, OverallWidth=0.67)
glass_rail('Paid area fence, south', S2, [(GATE_U, V0 + 0.05), (GATE_U, gate_y[0] - 0.55)], B2)
glass_rail('Paid area fence, north', S2, [(GATE_U, gate_y[-1] + 0.55), (GATE_U, V1 - 0.05)], B2)


def machine():
    return [box('steel', -0.45, -0.7, 0, 0.45, 0, 1.95), box('sign', -0.45, -0.72, 1.62, 0.45, -0.7, 1.95), box('screen', -0.26, -0.72, 1.05, 0.26, -0.7, 1.42),
            box('dark', -0.33, -0.74, 0.86, 0.33, -0.7, 0.98), box('dark', -0.2, -0.71, 0.4, 0.2, -0.7, 0.6)]


shared('machine', machine)
for i in range(6):
    add('IfcElectricAppliance', f'Ticket machine {i + 1}', S2, [mapped('machine')], 'steel', -50.0 + i * 1.15, V1 - 0.06, B2, ptype='VENDINGMACHINE', tag=f'TVM-{i + 1:02d}')
add('IfcBuildingElementProxy', 'Staff window', S2, [box('tile', -36.0, V1 - 2.4, B2, -28.0, V1 - 0.06, B2 + 1.05), box('steel', -36.05, V1 - 2.45, B2 + 1.05, -27.95, V1 - 0.06, B2 + 1.1),
    box('glass', -36.0, V1 - 2.4, B2 + 1.1, -28.0, V1 - 2.37, B2 + 2.5), box('tile', -36.0, V1 - 2.4, B2 + 2.5, -28.0, V1 - 0.06, B2 + 2.9)], 'tile', ptype='ELEMENT')
add('IfcWall', 'Service rooms partition', S2, [box('tile', 46.0, STEP_V, B2, 46.2, V1 - 0.05, LOW_B), box('tile', 46.0, V0 + 0.05, B2, 46.2, STEP_V, B1 - 0.45)], 'tile', ptype='PARTITIONING')
add('IfcDoor', 'Service rooms door', S2, [box('dark', 45.94, 0.0, B2, 46.0, 1.0, B2 + 2.1)], 'dark', ptype='DOOR', OverallHeight=2.1, OverallWidth=1.0)


def bench():
    return [box('wood', -0.9, -0.22, 0.40, 0.9, 0.22, 0.45)] + [box('steel', x - 0.03, -0.18, 0, x + 0.03, 0.18, 0.40) for x in (-0.7, 0.7)]


shared('bench', bench)
for nm, c in ISLANDS.items():
    for i, u in enumerate((-42.0, -34.0, -2.0, 10.0, 16.0, 42.0)):
        add('IfcFurniture', f'Bench {nm} {i + 1}', S3, [mapped('bench')], 'wood', u, c, B3, ptype='CHAIR')

# ── Ceilings and lights ───────────────────────────────────────────────────────


def light(L, w=0.16):
    return lambda: [box('light', 0, -w / 2, 0, L, w / 2, 0.05), box('steel', 0, -w / 2 - 0.03, 0.05, L, w / 2 + 0.03, 0.10)]


shared('light-5', light(5.0)); shared('light-tube', light(1.2, 0.1))
z3 = B3 + 3.35
for nm, (lo, hi) in plat.items():
    for k, line in enumerate((lo, hi)):
        inw = 1 if k == 0 else -1
        for i, x, y, yaw in walk([(u, v + inw * 1.25) for u, v in line], 6.0, 0.4):
            add('IfcLightFixture', f'Platform {NUM[(nm, k)]}, light line {i + 1}', S3, [mapped('light-5', 0.5, 0, 0)], 'light', x, y, z3, yaw, 'DIRECTIONSOURCE')
        # A ceiling blade over each edge, clear of the wells.
        a_, b_ = [(u, v + inw * 0.2) for u, v in line], [(u, v + inw * 1.75) for u, v in line]
        add('IfcCovering', f'Platform {NUM[(nm, k)]}, ceiling', S3, [slab('ceiling', tuple(a_ + b_[::-1]), z3 + 0.10, z3 + 0.14)], 'ceiling', ptype='CEILING')
for i in range(17):
    u = U0 + 3 + i * 6.6
    for j, y in enumerate((-2.0, 2.2, 12.6)):
        if BRIDGE[0] - 5 < u < BRIDGE[1]: continue
        if u > 41: continue
        add('IfcLightFixture', f'Concourse light {i + 1}.{j + 1}', S2, [mapped('light-5')], 'light', u, y, (ROOF_B - 0.45) if u < STEP_U else LOW_B - 0.12, ptype='DIRECTIONSOURCE')
    if u < 50:
        add('IfcLightFixture', f'Gallery light {i + 1}', S1, [mapped('light-5')], 'light', u, -11.3, ROOF_B - 0.12, ptype='DIRECTIONSOURCE')
        add('IfcLightFixture', f'Under gallery light {i + 1}', S2, [mapped('light-5')], 'light', u, -12.6, B1 - 0.57, ptype='DIRECTIONSOURCE')
for no, y in (('1', 1), ('4', 1), ('2', -1), ('3', 1)):
    for side_, a, b in (('west', TU0, U0 - WALL), ('east', U1 + WALL, TU1)):
        for i in range(int((b - a) / 5)):
            u = a + 2 + i * 5
            dy = 0 if no in '14' else 0.4 * y
            add('IfcLightFixture', f'Tunnel {no} {side_}, light {i + 1}', R_TUNNEL, [mapped('light-tube')], 'light', u, at(TRACKS[no], u) + dy, ZC + (R_IN if no in '14' else BOXT[3] - ZC) - 0.12,
                ptype='POINTSOURCE')

# ── Signs: neutral words in a dot font, no operator marks ─────────────────────
FONT = {'A': '0E11111F111111', 'B': '1E11111E11111E', 'C': '0E11101010110E', 'D': '1E11111111111E', 'E': '1F10101E10101F', 'F': '1F10101E101010', 'G': '0E11101711110F',
        'H': '1111111F111111', 'I': '0E04040404040E', 'K': '11121418141211', 'L': '1010101010101F', 'M': '111B1515111111', 'N': '11191513111111', 'O': '0E11111111110E',
        'P': '1E11111E101010', 'R': '1E11111E141211', 'S': '0F10100E01011E', 'T': '1F040404040404', 'U': '1111111111110E', 'V': '11111111110A04', 'X': '11110A040A1111',
        'Y': '11110A04040404', '0': '0E11131519110E', '1': '040C040404040E', '2': '0E11010204081F', '3': '1F02040201110E', '4': '02060A121F0202', '6': '0608101E11110E',
        '-': '0000001F000000', '>': '10080402040810', '<': '01020408040201', ' ': '00000000000000', '/': '01010204081010'}


def text(s, h, mat, y, flip=False):
    """Letters `h` high centred on x = 0 and z = 0, standing out of a face at `y`."""
    p = h / 7
    x0 = -(len(s) * 6 - 1) * p / 2
    out = []
    for n, ch in enumerate(s):
        rows = [int(FONT[ch][i:i + 2], 16) for i in range(0, 14, 2)]
        for r, bits in enumerate(rows):
            c = 0
            while c < 5:
                if bits >> (4 - c) & 1:
                    e = c
                    while e < 5 and bits >> (4 - e) & 1: e += 1
                    a, b = x0 + (n * 6 + c) * p, x0 + (n * 6 + e) * p
                    if flip: a, b = -b, -a
                    out.append(box(mat, a, min(y, y + (0.006 if y > 0 else -0.006)), h / 2 - (r + 1) * p, b, max(y, y + (0.006 if y > 0 else -0.006)), h / 2 - r * p))
                    c = e
                else: c += 1
    return out


def sign(name, where, s, x, y, z, yaw=0.0, h=0.22, face='sign', ink='text', hang=0.0, both=True, w=None):
    key = f'sign/{s}/{h}/{face}/{hang}/{both}/{w}'

    def build():
        W = w or (len(s) * 6 + 5) * h / 7
        out = [box(face, -W / 2, -0.05, -h * 0.95, W / 2, 0.05, h * 0.95)] + text(s, h, ink, -0.05)
        if both: out += text(s, h, ink, 0.05, True)
        if hang: out += [box('dark', q * W * 0.4 - 0.015, -0.015, h * 0.95, q * W * 0.4 + 0.015, 0.015, h * 0.95 + hang) for q in (-1, 1)]
        return out
    shared(key, build)
    add('IfcSign', name, where, [mapped(key)], face, x, y, z, yaw, 'PICTORAL', desc=f'Reads "{s}". Neutral demo text.')


R90 = math.pi / 2
for nm, c in ISLANDS.items():
    a, b = ('2', '1') if nm == 'north' else ('4', '3')
    for i, u in enumerate((-46.0, -26.0, 13.0, 39.0)):
        sign(f'Platform numbers {nm} {i + 1}', S3, f'< {b}   {a} >', u, c, B3 + 2.75, -R90, 0.26, hang=1.75)
    for i, u in enumerate((-28.6, 0.0, 17.5, 37.0)):
        sign(f'Way out {nm} {i + 1}', S3, 'EXIT', u, c, B3 + 2.75, -R90, 0.24, 'exit', 'ink', hang=1.75)
    for i, (wa, wb, _) in enumerate(WELLS):
        sign(f'To platforms {nm} {i + 1}', S2, f'{b} - {a}', wb + 0.1, c, B2 + (2.7 if i == 0 else 2.2), -R90, 0.34, hang=(0.6 if nm == 'south' else 3.8) if i == 0 else 0.3)
for i, u in enumerate((-40.0, -12.0, 14.0, 36.0)):
    sign(f'Station name, north wall {i + 1}', S3, 'TOCHOMAE', u, V1 - 0.10, B3 + 1.9, 0.0, 0.34, 'tile', 'ink', both=False)
    sign(f'Station name, south wall {i + 1}', S3, 'TOCHOMAE', u, V0 + 0.10, B3 + 1.9, math.pi, 0.34, 'tile', 'ink', both=False)
sign('Ticket gates', S2, 'TICKET GATES', GATE_U, 6.3, B2 + 2.7, -R90, 0.36, hang=3.8)
sign('Exits, unpaid side', S2, 'EXIT A3 A4 A6', GATE_U - 6, 1.2, B2 + 2.7, -R90, 0.28, 'exit', 'ink', hang=3.8)
sign('Tickets', S2, 'TICKETS', -47.1, V1 - 0.12, B2 + 2.35, 0.0, 0.26, both=False)
sign('Staff', S2, 'STAFF', -32.0, V1 - 2.47, B2 + 2.7, 0.0, 0.2, both=False)
sign('Gallery, to A4', S1, '< EXIT A4', -52.0, -11.0, B1 + 2.2, R90, 0.2, 'exit', 'ink', hang=0.25)
sign('Gallery, to A3', S1, 'EXIT A3 >', 32.0, -11.0, B1 + 2.2, R90, 0.2, 'exit', 'ink', hang=0.25)
sign('Gallery, to A6 lift', S1, 'LIFT A6', -10.5, 6.0, B1 + 2.2, 0.0, 0.2, 'exit', 'ink', hang=0.25)
sign('Exit A3, canopy', S0, 'EXIT A3', 37.3, AY - 1.02, A3_Z + 2.98, 0.0, 0.3, 'exit', 'ink', both=False)
sign('Exit A6, lift', S0, 'EXIT A6', -10.5, 29.75, LIFT_Z + 2.45, math.pi, 0.2, 'exit', 'ink', both=False)

# ── Spaces: rooms with a name and a net area, kept without a body so nothing hides the inside ──


def space(name, long, where, area, h, kind='INTERNAL'):
    s = E('IfcSpace', gid('space/' + name), OH, name, None, None, E('IfcLocalPlacement', where.ObjectPlacement, AX()), None, long, 'ELEMENT', kind)
    SPACES.append((where, s))
    q = E('IfcElementQuantity', gid('qto/' + name), OH, 'Qto_SpaceBaseQuantities', None, None,
          [E('IfcQuantityArea', 'NetFloorArea', None, None, round(area, 1)), E('IfcQuantityLength', 'Height', None, None, round(h, 2))])
    E('IfcRelDefinesByProperties', gid('rel/qto/' + name), OH, None, None, [s], q)
    return s


area = lambda p: abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1]))) / 2
for nm, (lo, hi) in plat.items(): space(f'Platform {nm}', f'Platforms {"1 and 2" if nm == "north" else "3 and 4"}', S3, area(lo + hi[::-1]), 3.35)
space('Concourse, unpaid', 'Ticket hall', S2, (GATE_U - U0) * (V1 - V0), ROOF_B - B2)
space('Concourse, paid', 'Concourse', S2, (46 - GATE_U) * (V1 - V0) - 4 * 12.6 * 4.5, LOW_B - B2)
space('Gallery', 'Passage gallery', S1, area(list(B1_PLAN)), ROOF_B - B1)
space('Passage A4', 'Passage to exit A4', S1, 38.4 * 3.1, 2.6)
for st in (S1, S2, S3): agg(st, [s for w, s in SPACES if w is st], 'spaces/' + st.Name)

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
tracks_ = [e for e in everything if e.is_a() in ('IfcRail', 'IfcTrackElement') or 'reaction' in e.Name]
plats_ = [e for e in everything if e.Name.startswith('Platform') and e.is_a() in ('IfcSlab', 'IfcCovering', 'IfcDoor')]
exits_ = [e for e in everything if 'A3' in e.Name or 'A6' in e.Name or 'A4' in e.Name or 'south lift' in e.Name or 'the street, south' in e.Name]
ids = {e.id() for e in tracks_ + plats_ + exits_}
rest_ = [e for e in everything if e.id() not in ids]
exits_ = [e for e in exits_ if e.id() not in {x.id() for x in tracks_ + plats_}]
for key, objs, plan in (('tracks', tracks_, 'Centre line mapped in OpenStreetMap (ODbL)'),
                        ('platforms', plats_, 'Position, direction and length mapped in OpenStreetMap (ODbL); width typical'),
                        ('exits', exits_, 'Street end mapped in OpenStreetMap (ODbL); shape typical'), ('rest', rest_, 'Typical, not mapped')):
    pset('IFCVO_Provenance', objs, {'DataStatus': 'DEMO', 'PlanPosition': plan, 'Depth': 'Typical value; OpenStreetMap maps no depth',
                                    'OperatorDrawingUsed': False, 'Notice': 'Not a survey: do not take dimensions off this model'}, key)
pset('IFCVO_StationLevels', [STATION], {'DataStatus': 'DEMO', 'StreetLevel': 0.0, 'PassageLevel': B1, 'ConcourseLevel': B2, 'PlatformLevel': B3, 'TopOfRail': RAIL,
                                        'Depths': 'Typical values below the pavement of exit A4, metres'})
for cls, prefix, props in (('IfcTransportElement', 'transport', {'Condition': 'Good (demo)', 'NextInspection': '2027-03-31 (demo)', 'EnergyPerDay_kWh': 38.0}),
                           ('IfcDoor', 'door', {'Condition': 'Good (demo)', 'CyclesPerDay': 640}), ('IfcLightFixture', 'light', {'Power_W': 42.0, 'ColourTemperature_K': 4000}),
                           ('IfcElectricAppliance', 'machine', {'Condition': 'Good (demo)', 'PaymentTypes': 'Cash, card (demo)'})):
    pset('IFCVO_AssetDemo', by_class[cls], {'DataStatus': DEMO, **props}, prefix)
walls_ = [e for e in by_class['IfcWall'] if 'Service' not in e.Name and 'Gallery' not in e.Name]
pset('Pset_WallCommon', walls_, {'IsExternal': E('IfcBoolean', True), 'LoadBearing': E('IfcBoolean', True), 'Reference': E('IfcIdentifier', 'DEMO')})
pset('Pset_ColumnCommon', by_class['IfcColumn'], {'LoadBearing': E('IfcBoolean', True), 'Reference': E('IfcIdentifier', 'DEMO')})
pset('Pset_SlabCommon', by_class['IfcSlab'], {'LoadBearing': E('IfcBoolean', True), 'Reference': E('IfcIdentifier', 'DEMO')})
pset('Pset_StairFlightCommon', by_class['IfcStairFlight'], {'Reference': E('IfcIdentifier', 'DEMO'), 'HandicapAccessible': E('IfcBoolean', False)})

f.header.file_name.name = 'tochomae-station.ifc'
f.header.file_name.time_stamp = '2026-12-25T00:00:00'
f.header.file_description.description = ('ViewDefinition [DesignTransferView]',)
f.write(OUT)
print(OUT, f'{os.path.getsize(OUT) / 1e6:.2f} MB', len(everything), 'elements', {k: len(v) for k, v in sorted(by_class.items())})
