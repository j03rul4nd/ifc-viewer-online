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
import re
import sys
import uuid

import ifcopenshell
import ifcopenshell.guid

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import station_kit as SK
from mesh_kit import Kit, save_glyphs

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
    'tile-line': ('Glazed wall tile, magenta band', 'Ceramic', (0.52, 0.075, 0.29), 0),
    'column': ('Enamelled steel column casing', 'Steel', (0.8, 0.81, 0.81), 0),
    'steel': ('Stainless steel, brushed', 'Steel', (0.68, 0.70, 0.72), 0),
    'dark': ('Painted steel, graphite', 'Steel', (0.16, 0.17, 0.19), 0),
    'rail': ('Rail steel', 'Steel', (0.40, 0.33, 0.28), 0),
    'alu': ('Aluminium reaction plate', 'Aluminium', (0.74, 0.75, 0.76), 0),
    'glass': ('Laminated glass', 'Glass', (0.42, 0.58, 0.6), 0.84),
    'yellow': ('Tactile paving, yellow', 'Ceramic', (0.76, 0.58, 0.15), 0),
    'light': ('LED panel, diffuse', 'Plastic', (1.0, 0.97, 0.88), 0),
    'ceiling': ('Aluminium ceiling panel, white', 'Aluminium', (0.93, 0.93, 0.91), 0),
    'sign': ('Sign face, dark blue', 'Plastic', (0.08, 0.14, 0.30), 0),
    'text': ('Sign lettering, white', 'Plastic', (0.97, 0.97, 0.97), 0),
    'exit': ('Exit sign face, yellow', 'Plastic', (0.98, 0.80, 0.10), 0),
    'ink': ('Sign lettering, black', 'Plastic', (0.08, 0.08, 0.09), 0),
    'screen': ('Display', 'Glass', (0.20, 0.55, 0.80), 0),
    'wood': ('Bench seat, timber', 'Wood', (0.66, 0.46, 0.27), 0),
    'green': ('Gate marker, open', 'Plastic', (0.10, 0.66, 0.38), 0),
    'floor-a': ('Granite floor tile', 'Stone', (0.52, 0.505, 0.47), 0),
    'floor-b': ('Granite floor tile, darker', 'Stone', (0.498, 0.483, 0.45), 0),
    'floor-c': ('Granite floor tile, lighter', 'Stone', (0.54, 0.525, 0.49), 0),
    'floor-d': ('Granite floor tile, way through', 'Stone', (0.43, 0.42, 0.405), 0),
    'edge-a': ('Platform edge stone, rough', 'Stone', (0.4, 0.395, 0.385), 0),
    'edge-b': ('Platform edge stone, rough, darker', 'Stone', (0.385, 0.38, 0.37), 0),
    'grout': ('Joint', 'Mortar', (0.27, 0.265, 0.255), 0),
    'yellow-dot': ('Tactile paving, relief', 'Ceramic', (0.88, 0.71, 0.27), 0),
    'nosing': ('Stair nosing, dark', 'Rubber', (0.20, 0.20, 0.21), 0),
    'riser': ('Stair riser, granite', 'Stone', (0.50, 0.49, 0.465), 0),
    'rubber': ('Rubber, black', 'Rubber', (0.075, 0.075, 0.08), 0),
    'steel-dark': ('Coated steel, dark grey', 'Steel', (0.27, 0.285, 0.30), 0),
    'alu-tray': ('Aluminium, anodised', 'Aluminium', (0.72, 0.725, 0.73), 0),
    'psd': ('Screen door housing, coated', 'Aluminium', (0.62, 0.645, 0.66), 0),
    'panel': ('Enamelled steel panel, light grey', 'Steel', (0.62, 0.64, 0.645), 0),
    'panel-b': ('Enamelled steel panel, grey', 'Steel', (0.565, 0.585, 0.595), 0),
    'plinth': ('Wall foot, dark granite', 'Stone', (0.30, 0.295, 0.29), 0),
    'tile-b': ('Glazed wall tile, off-white, second firing', 'Ceramic', (0.86, 0.85, 0.81), 0),
    'ceiling-b': ('Aluminium ceiling panel, off-white', 'Aluminium', (0.87, 0.87, 0.855), 0),
    'void': ('Shadow behind the lining', 'Paint', (0.12, 0.12, 0.125), 0),
    'seat': ('Moulded seat, blue grey', 'Plastic', (0.27, 0.36, 0.43), 0),
    'rail-warm': ('Handrail, coated, warm grey', 'Plastic', (0.52, 0.42, 0.32), 0),
    'step': ('Escalator step', 'Aluminium', (0.33, 0.335, 0.34), 0),
    'step-riser': ('Escalator riser', 'Aluminium', (0.20, 0.205, 0.21), 0),
    'plate': ('Enamel, white', 'Steel', (0.82, 0.825, 0.82), 0),
    'plate-face': ('Name board, lit face', 'Plastic', (0.95, 0.955, 0.94), 0),
    'ink-soft': ('Print, grey', 'Paint', (0.36, 0.37, 0.39), 0),
    'alarm': ('Fire red', 'Paint', (0.74, 0.09, 0.07), 0),
    'mirror': ('Mirror', 'Glass', (0.60, 0.66, 0.70), 0),
    'lamp-ok': ('Status lamp, green', 'Plastic', (0.20, 0.92, 0.45), 0),
    'led': ('Display letters, amber', 'Plastic', (1.0, 0.66, 0.16), 0),
    'led-g': ('Display letters, green', 'Plastic', (0.45, 0.95, 0.42), 0),
    'display': ('Display, black', 'Glass', (0.03, 0.035, 0.045), 0),
    'vend-a': ('Drinks machine, red', 'Steel', (0.62, 0.11, 0.10), 0),
    'vend-b': ('Drinks machine, blue', 'Steel', (0.12, 0.27, 0.50), 0),
    'vend-lit': ('Drinks machine, lit back', 'Plastic', (0.93, 0.95, 1.0), 0),
    'can-1': ('Can, orange', 'Aluminium', (0.88, 0.45, 0.10), 0),
    'can-2': ('Can, green', 'Aluminium', (0.18, 0.50, 0.27), 0),
    'can-3': ('Can, white', 'Aluminium', (0.90, 0.90, 0.86), 0),
    'can-4': ('Can, blue', 'Aluminium', (0.14, 0.34, 0.64), 0),
    'can-5': ('Can, brown', 'Aluminium', (0.36, 0.20, 0.12), 0),
    'line-dot': ('Lit print, magenta', 'Plastic', (0.6, 0.07, 0.33), 0),
    'car': ('Car body, brushed steel', 'Steel', (0.56, 0.575, 0.585), 0),
    'car-in': ('Car lining, off-white', 'Plastic', (0.80, 0.795, 0.77), 0),
    'car-floor': ('Car floor, grey', 'Rubber', (0.34, 0.345, 0.35), 0),
    'car-dark': ('Car, dark grey', 'Paint', (0.085, 0.09, 0.10), 0),
    'car-under': ('Car underframe', 'Steel', (0.17, 0.17, 0.175), 0),
    'roof-car': ('Car roof', 'Steel', (0.42, 0.43, 0.435), 0),
    'glass-car': ('Car window, tinted', 'Glass', (0.30, 0.38, 0.40), 0.72),
    'strap': ('Hand strap, white', 'Plastic', (0.82, 0.80, 0.74), 0),
    'lamp-red': ('Tail lamp, unlit', 'Plastic', (0.42, 0.05, 0.05), 0),
    'flap': ('Gate flap, clear orange', 'Plastic', (0.86, 0.44, 0.12), 0.25),
    'led-car': ('Car display, amber letters', 'Glass', (0.96, 0.62, 0.17), 0),
    'lamp-front': ('Head lamp', 'Glass', (0.95, 0.96, 0.93), 0),
    'gate-pad': ('Card reader pad, blue', 'Plastic', (0.10, 0.20, 0.42), 0),
    'gate-screen': ('Small screen', 'Glass', (0.30, 0.55, 0.62), 0),
    'tunnel-dark': ('Darkness of the tunnel beyond the model', 'Paint', (0.012, 0.012, 0.014), 0),
    'art-1': ('Advertising picture, sand', 'Paper', (0.93, 0.84, 0.68), 0),
    'art-2': ('Advertising picture, sea', 'Paper', (0.20, 0.45, 0.55), 0),
    'art-3': ('Advertising picture, pine', 'Paper', (0.14, 0.31, 0.29), 0),
    'art-4': ('Advertising picture, coral', 'Paper', (0.90, 0.46, 0.36), 0),
    'art-5': ('Advertising picture, sky', 'Paper', (0.62, 0.78, 0.86), 0),
    'art-6': ('Advertising picture, night', 'Paper', (0.16, 0.18, 0.34), 0),
    'sleeper': ('Precast sleeper', 'Concrete', (0.50, 0.495, 0.48), 0),
    'copper': ('Contact wire', 'Copper', (0.62, 0.36, 0.22), 0),
    'insulator': ('Insulator, brown', 'Ceramic', (0.34, 0.17, 0.11), 0),
    'cable': ('Cable, black', 'Plastic', (0.09, 0.09, 0.10), 0),
    'cable-b': ('Cable, grey', 'Plastic', (0.34, 0.35, 0.37), 0),
    'galv': ('Galvanised steel', 'Steel', (0.52, 0.54, 0.55), 0),
}
STYLE, MATERIAL, assoc = {}, {}, {}
for k, (name, cat, rgb, tr) in MAT.items():
    sh = E('IfcSurfaceStyleRendering', E('IfcColourRgb', None, *rgb), float(tr), None, None, None, None, None, None, 'NOTDEFINED')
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


def faces(k):
    """A Kit as one triangulated face set for each material."""
    return [styled(E('IfcTriangulatedFaceSet', E('IfcCartesianPointList3D', m.v), None, None, [tuple(i + 1 for i in t) for t in m.f]), mat)
            for mat, m in sorted(k.m.items()) if m.f]


def shared(key, build):
    """A shape drawn once and placed many times: solids, or a Kit."""
    if key not in _maps:
        items = build()
        if isinstance(items, Kit): items = faces(items)
        _maps[key] = E('IfcRepresentationMap', AX(), E('IfcShapeRepresentation', BODY, 'Body', 'Tessellation' if items[0].is_a('IfcTriangulatedFaceSet') else 'SweptSolid', items))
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
    if isinstance(items, Kit): items = faces(items)
    kind = {'IfcMappedItem': 'MappedRepresentation', 'IfcTriangulatedFaceSet': 'Tessellation'}.get(items[0].is_a(), 'SweptSolid')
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
        shared('sleepers', lambda: SK.sleepers(GAUGE)); shared('sleepers-plain', lambda: SK.sleepers(GAUGE, fine=False))
        for k in range(n):
            t = (k * 7.0 + (L - n * 7.0) / 2) / L
            if t < 0 or t + 7.0 / L > 1.0001: continue
            add('IfcTrackElement', f'Track {no}, sleepers {i + 1}.{k + 1}', R_TRACK, [mapped('sleepers' if U0 - 4 < a[0] + (b[0] - a[0]) * t < U1 else 'sleepers-plain')], 'sleeper',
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


def lay(x0, x1, y0, y1, z, mats=('floor-a', 'floor-a', 'floor-b', 'floor-c'), d=0.9, skip=None, up=True, gap=0.006, seed=1, shift=0.0):
    # Tiles over a dark bed that shows in the joints.
    n = max(1, round((y1 - y0) / d))
    rows = [((lambda x, v=y0 + (y1 - y0) * i / n: v), (lambda x, v=y0 + (y1 - y0) * (i + 1) / n: v)) for i in range(n)]
    return Kit().tiles(list(mats), x0, x1, d, rows, z, gap, up, seed, skip, shift)


def lay_round(x0, x1, y0, y1, z, holes, **k):
    # The same round openings (x0, x1, y0, y1): cut into plain rectangles.
    xs = sorted({x0, x1, *(min(max(h[i], x0), x1) for h in holes for i in (0, 1))})
    out = Kit()
    for a, b in zip(xs, xs[1:]):
        if b - a < 0.02: continue
        y = y0
        for h in sorted((h for h in holes if h[0] < b - 1e-6 and h[1] > a + 1e-6), key=lambda h: h[2]):
            if h[2] - y > 0.02: out.merge(lay(a, b, y, h[2], z, **k))
            y = max(y, h[3])
        if y1 - y > 0.02: out.merge(lay(a, b, y, y1, z, **k))
    return out


_holes = [(h[0][0], h[1][0], h[0][1], h[2][1]) for h in wells + lift_holes]
add('IfcCovering', 'Concourse floor, bed', S2, [slab('grout', rect(U0, V0, U1, V1), B2 - 0.03, B2 - 0.003, wells + lift_holes)], 'grout', ptype='FLOORING')
add('IfcCovering', 'Concourse floor', S2, lay_round(U0, U1, V0, V1, B2, _holes), 'floor-a', ptype='FLOORING')

B1_PLAN = ((U0, V0), (U1, V0), (U1, STEP_V), (STEP_U, STEP_V), (STEP_U, B1_EDGE), (BRIDGE[1], B1_EDGE), (BRIDGE[1], V1), (BRIDGE[0], V1), (BRIDGE[0], B1_EDGE), (U0, B1_EDGE))
add('IfcSlab', 'Passage gallery slab', S1, [slab('concrete', B1_PLAN, B1 - 0.45, B1 - 0.03)], 'concrete', ptype='FLOOR')
add('IfcCovering', 'Passage gallery floor, bed', S1, [slab('grout', B1_PLAN, B1 - 0.03, B1 - 0.003)], 'grout', ptype='FLOORING')
_g = lay(U0, STEP_U, V0, B1_EDGE, B1).merge(lay(STEP_U, U1, V0, STEP_V, B1)).merge(lay(BRIDGE[0], BRIDGE[1], B1_EDGE, V1, B1))
add('IfcCovering', 'Passage gallery floor', S1, _g, 'floor-a', ptype='FLOORING')
_hi = ((U0 - WALL, V0 - WALL), (U1 + WALL, V0 - WALL), (U1 + WALL, STEP_V + 0.5), (STEP_U + 0.5, STEP_V + 0.5), (STEP_U + 0.5, V1 + WALL), (U0 - WALL, V1 + WALL))
add('IfcSlab', 'Roof slab', S0, [slab('concrete', _hi, ROOF_B, ROOF_T)], 'concrete', ptype='ROOF')
add('IfcSlab', 'Roof slab under the avenue', S1, [slab('concrete', rect(STEP_U, STEP_V, U1 + WALL, V1 + WALL), LOW_B, LOW_T)], 'concrete', ptype='ROOF')
add('IfcWall', 'Roof step', S1, [box('concrete', STEP_U, STEP_V + 0.5, LOW_T, STEP_U + 0.5, V1 + WALL, ROOF_B), box('concrete', STEP_U, STEP_V, LOW_T, U1 + WALL, STEP_V + 0.5, ROOF_B),
    box('tile', STEP_U - 0.04, STEP_V, LOW_B, STEP_U, V1, ROOF_B), box('tile', STEP_U, STEP_V - 0.04, B1 - 0.45, U1, STEP_V, ROOF_B)], 'concrete', ptype='SOLIDWALL')

R4 = lambda ps: tuple((round(a, 4), round(b, 4)) for a, b in ps)

# Side walls, one element per storey; openings where the passages arrive.
S_OPEN = [(-59.2, -56.2), (-14.1, -11.1), (35.3, 39.3)]
N_OPEN = [(-12.1, -8.9)]


def runs(openings, a=U0 - WALL, b=U1 + WALL):
    x, out = a, []
    for p, q in openings:
        out.append((x, p)); x = q
    return out + [(x, b)]


def lining(k, x0, x1, y, z0, z1, face, lvl, along='x'):
    """A wall lining with its joints: a dark bed, panels standing off it, a foot and the line's band.

    Large enamelled panels beside the tracks, glazed tiles where people walk."""
    if x1 - x0 < 0.05: return
    put = lambda m, a, za, b, zb, o: k.quad(m, *([(a, y + face * o, za), (a, y + face * o, zb), (b, y + face * o, zb), (b, y + face * o, za)][::1 if face > 0 else -1]))
    big = lvl == 'platforms'
    put('void', x0, z0, x1, z1, 0.0)
    foot = 0.9 if big else 0.16
    k.box('plinth', x0, min(y, y + face * 0.022), z0, x1, max(y, y + face * 0.022), z0 + foot, 'b')
    zb = z0 + (3.02 if big else 1.18)
    k.box('tile-line', x0, min(y, y + face * 0.018), zb, x1, max(y, y + face * 0.018), zb + 0.14)
    dx, dz = (1.5, 1.05) if big else (0.6, 0.3)
    n = max(1, round((x1 - x0) / dx)); w = (x1 - x0) / n
    for lo_, hi_ in ((z0 + foot, zb), (zb + 0.14, z1)):
        m = max(1, round((hi_ - lo_) / dz)); q = (hi_ - lo_) / m; g = 0.005 if big else 0.0025
        for i in range(n):
            for j in range(m):
                mat = ('panel', 'panel', 'panel-b')[(i * 7 + j * 3) % 3] if big else ('tile', 'tile', 'tile-b', 'tile')[(i * 5 + j * 11 + i * j) % 4]
                put(mat, x0 + i * w + g, lo_ + j * q + g, x0 + (i + 1) * w - g, lo_ + (j + 1) * q - g, 0.012)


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
        clad = Kit()
        yb = (V0, V0 + 0.05) if face > 0 else (V1 - 0.05, V1)
        for a, b, h in spans: lining(clad, max(a, U0), min(b, U1), yf[1] if face > 0 else yf[0], lo, min(hi, h), face, lvl)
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

for side_, x0, x1 in (('west', TU0 - 0.2, TU0), ('east', TU1, TU1 + 0.2)):
    y0, y1, z0, z1 = BOXT
    add('IfcBuildingElementProxy', f'End of the modelled tunnels, {side_}', R_TUNNEL, [cross('tunnel-dark', circle(at(TRACKS[no], x0), R_OUT), x0, x1) for no in ('1', '4')] +
        [box('tunnel-dark', x0, y0 - 0.5, z0 - 0.6, x1, y1 + 0.5, z1 + 0.6)], 'tunnel-dark', ptype='ELEMENT')

# ── Platforms ─────────────────────────────────────────────────────────────────
MOD = SK.DOOR_PITCH
TRAIN_AT = '2'                                      # where the train of this file stands, its doors and the platform's open
NUM = {('north', 0): '2', ('north', 1): '1', ('south', 0): '4', ('south', 1): '3'}


shared('psd', SK.screen_door); shared('psd-open', lambda: SK.screen_door(open_=True)); shared('tactile', SK.tactile_dots); shared('drain', SK.floor_drain)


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
    add('IfcCovering', f'Platform floor, {nm} island, bed', S3, [slab('grout', pts, B3 - 0.04, B3 - 0.003)], 'grout', ptype='FLOORING')
    L_, H_ = (lambda d, l=lo: (lambda x: at(l, x) + d)), (lambda d, l=hi: (lambda x: at(l, x) - d))
    mix = lambda t: (lambda x: L_(1.105)(x) * (1 - t) + H_(1.105)(x) * t)
    rows = [(mix(i / 11), mix((i + 1) / 11)) for i in range(11)]
    fl = Kit().tiles(['floor-a', 'floor-a', 'floor-b', 'floor-c', 'floor-a'], *PLAT_U, 0.6, rows, B3, 0.005, seed=3 if nm == 'north' else 8)
    for A, B in ((L_, 1), (H_, -1)):
        q = [(A(0.0), A(0.40)), (A(0.40), A(0.795))]
        fl.tiles(['edge-a', 'edge-b', 'edge-a'], *PLAT_U, 0.6, [(a, b) if B > 0 else (b, a) for a, b in q], B3, 0.005, seed=5)
    add('IfcCovering', f'Platform floor, {nm} island', S3, fl, 'floor-a', ptype='FLOORING')
    for i in range(12):
        u = PLAT_U[0] + 4.0 + i * 8.0
        for k, line in enumerate((lo, hi)):
            add('IfcWasteTerminal', f'Platform {NUM[(nm, k)]}, floor drain {i + 1}', S3, [mapped('drain')], 'steel', u, at(line, u) + (0.6 if k == 0 else -0.6), B3, ptype='FLOORTRAP')
    for k, (line, inward) in enumerate(((lo, 1), (hi, -1))):
        n = NUM[(nm, k)]
        # The nose of the platform: a steel angle over the track.
        nose = Kit()
        for (a, va), (b, vb) in zip(line, line[1:]):
            o = -inward * 0.012
            nose.quad('steel', *[(a, va + o, B3 - 0.16), (b, vb + o, B3 - 0.16), (b, vb + o, B3 + 0.002), (a, va + o, B3 + 0.002)][::1 if inward > 0 else -1])
            nose.quad('steel', *[(a, va + o, B3 + 0.002), (b, vb + o, B3 + 0.002), (b, vb + inward * 0.05, B3 + 0.002), (a, va + inward * 0.05, B3 + 0.002)][::1 if inward > 0 else -1])
        add('IfcCovering', f'Platform {n}, edge nosing', S3, nose, 'steel', ptype='MOLDING')
        for i, x, y, yaw in walk(line, MOD, 0.0):
            face = yaw if inward > 0 else yaw + math.pi        # its +y looks at the platform
            if inward < 0: x, y = x + MOD * math.cos(yaw), y + MOD * math.sin(yaw)
            dx, dy = -math.sin(face) * 0.08, math.cos(face) * 0.08
            add('IfcDoor', f'Platform {n}, screen door {i + 1}', S3, [mapped('psd-open' if n == TRAIN_AT else 'psd')], 'steel', x + dx, y + dy, B3, face,
                'GATE', tag=f'PSD-{n}-{i + 1:02d}', OverallHeight=1.35, OverallWidth=2.1)
        inner = [(u, v + inward * 0.95) for u, v in line]
        for i, x, y, yaw in walk(inner, 3.0, 0.3):
            add('IfcCovering', f'Platform {n}, tactile paving {i + 1}', S3, [mapped('tactile')], 'yellow', *((x, y) if inward > 0 else (x + 3.0 * math.cos(yaw), y + 3.0 * math.sin(yaw))), B3, yaw if inward > 0 else yaw + math.pi, 'FLOORING')
    # End fences.
    for end, u in (('west', PLAT_U[0]), ('east', PLAT_U[1])):
        y0, y1 = (lo[0][1], hi[0][1]) if end == 'west' else (lo[-1][1], hi[-1][1])
        x = u + (0.15 if end == 'west' else -0.15)
        add('IfcRailing', f'Platform end fence, {nm} {end}', S3, [box('steel', x - 0.03, y0 + 0.1, B3 + 1.2, x + 0.03, y1 - 0.1, B3 + 1.26),
            box('glass', x - 0.01, y0 + 0.1, B3 + 0.1, x + 0.01, y1 - 0.1, B3 + 1.2)] +
            [box('steel', x - 0.03, y0 + 0.1 + k * (y1 - y0 - 0.26) / 5, B3, x + 0.03, y0 + 0.16 + k * (y1 - y0 - 0.26) / 5, B3 + 1.2) for k in range(6)], 'steel', ptype='GUARDRAIL')

# ── Columns ───────────────────────────────────────────────────────────────────


H3, H2, H1 = B2 - 0.55 - B3, ROOF_B - B2, B1 - 0.45 - B2
CEIL3 = 3.35                                        # clear height over the platforms
shared('col-3', lambda: SK.column(H3, CEIL3)); shared('col-2', lambda: SK.column(H2)); shared('col-2g', lambda: SK.column(H1, H1 - 0.35)); shared('col-2l', lambda: SK.column(LOW_B - B2, LOW_B - B2 - 0.35))
def col_mid():
    k, h = Kit(), B2 - 0.55 - BED
    k.soft('concrete', -0.35, -0.22, 0.35, 0.35, 0.22, h, 0.035).soft('plinth', -0.37, -0.24, 0, 0.37, 0.24, 0.35, 0.03)
    for x in (-0.35, 0.35):
        for y in (-0.22, 0.22): k.box('steel-dark', x - 0.004 if x < 0 else x - 0.05, y - 0.004 if y < 0 else y - 0.05, 0.35, x + 0.05 if x < 0 else x + 0.004, y + 0.05 if y < 0 else y + 0.004, 1.9)
    return k


shared('col-mid', col_mid)
in_well = lambda u, m: any(a - m < u < b + m for a, b, _ in WELLS) or abs(u - LIFT_U) < 1.25 + m
for i in range(14):
    u = -54.0 + i * 8.0
    add('IfcColumn', f'Middle column {i + 1}', S3, [mapped('col-mid')], 'concrete', u, (at(TRACKS['2'], u) + at(TRACKS['3'], u)) / 2, BED, ptype='COLUMN')
    for nm, c in ISLANDS.items():
        if PLAT_U[0] + 1 < u < PLAT_U[1] - 1 and not in_well(u, 1.6):
            add('IfcColumn', f'Platform column {nm} {i + 1}', S3, [mapped('col-3')], 'column', u, c, B3, ptype='COLUMN')
    if not in_well(u, 1.6) and abs(u + 24) > 1.5:
        add('IfcColumn', f'Concourse column north {i + 1}', S2, [mapped('col-2' if u < STEP_U else 'col-2l')], 'column', u, ISLANDS['north'], B2, ptype='COLUMN')
        add('IfcColumn', f'Concourse column south {i + 1}', S2, [mapped('col-2g')], 'column', u, (B1_EDGE if u < STEP_U else STEP_V) - 0.6, B2, ptype='COLUMN')

# ── Stairs, escalators, lifts. Local x goes DOWN from the top edge ────────────
SLOPE = math.tan(math.radians(30))


H23, H12 = B2 - B3, B1 - B2
_run = {}


def way(kind, key, name, where, x, y, z, yaw, h, w=2.0, landing=0.0):
    def build():
        items, _run[key] = SK.stair(h, w, landing, 2.1 if key == 'stair-23' else 0.0) if kind == 'stair' else SK.escalator(h)
        return items
    shared(key, build)
    if kind == 'stair':
        n = round(h / 0.165)
        return add('IfcStairFlight', name, where, [mapped(key)], 'floor-a', x, y, z, yaw, 'STRAIGHT', NumberOfRisers=n, NumberOfTreads=n - 1, RiserHeight=round(h / n, 4), TreadLength=0.28)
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
    """One cabinet of the row: rounded ends, a sloping reader on each side of travel, flaps, lamps, a dark inlay."""
    k = Kit()
    k.soft('steel-dark', -0.93, -0.12, 0, 0.93, 0.12, 0.08, 0.05)
    k.soft('psd', -0.95, -0.14, 0.08, 0.95, 0.14, 0.86, 0.07)
    k.prism('steel', [(-0.95, 0.86), (-0.95, 0.93), (-0.90, 0.955), (-0.52, 1.03), (0.52, 1.03), (0.90, 0.955), (0.95, 0.93), (0.95, 0.86)], 'y', -0.14, 0.14)
    for s in (1, -1):
        slope = lambda t, w, m, o: k.quad(m, *[(s * (0.88 - t0), y, 0.959 + (t0 - 0.02) * 0.1974 + o) for t0, y in ((t[0], -w), (t[1], -w), (t[1], w), (t[0], w))][::-1 if s > 0 else 1])
        slope((0.03, 0.26), 0.10, 'car-dark', 0.002); slope((0.05, 0.24), 0.085, 'gate-pad', 0.004); slope((0.29, 0.35), 0.05, 'gate-screen', 0.003)
        x = s * 0.951
        k.quad('car-dark', *[(x, -0.09, 0.60), (x, 0.09, 0.60), (x, 0.09, 0.82), (x, -0.09, 0.82)][::s])
        if s < 0:                                    # a green arrow towards you: this way is open
            k['green'].face((x - .002, -.05, .72), (x - .002, .05, .72), (x - .002, 0, .66))
            k.quad('green', (x - .002, -.018, .72), (x - .002, -.018, .77), (x - .002, .018, .77), (x - .002, .018, .72))
        else: k.quad('alarm', (x + .002, -.055, .70), (x + .002, .055, .70), (x + .002, .055, .73), (x + .002, -.055, .73))
        for y in (-1, 1):
            k.quad('void', *[(-0.7 * 1, y * 0.1402, 0.30), (0.7, y * 0.1402, 0.30), (0.7, y * 0.1402, 0.31), (-0.7, y * 0.1402, 0.31)][::-y])
            k.quad('tile-line', *[(-0.88, y * 0.1403, 0.80), (0.88, y * 0.1403, 0.80), (0.88, y * 0.1403, 0.825), (-0.88, y * 0.1403, 0.825)][::-y])
    for x in (-0.32, 0.32):
        for y in (-1, 1):
            a, b = sorted((y * 0.14, y * 0.37))
            k.soft('flap', x - 0.012, a, 0.50, x + 0.012, b, 0.84, 0.005, 'y').box('steel-dark', x - 0.03, min(y * .13, y * .155), 0.46, x + 0.03, max(y * .13, y * .155), 0.88)
    return k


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
k, yo = Kit(), V1 - 2.4                              # the staff room: a counter under a framed window, a desk and screens behind it
k.box('concrete', -36.0, yo, B2, -28.0, yo + 0.12, B2 + 1.02).box('concrete', -36.0, yo, B2 + 2.55, -28.0, yo + 0.12, B2 + 3.3).box('ceiling', -36.0, yo, B2 + 3.3, -28.0, V1 - 0.05, B2 + 3.36)
for x in (-36.0, -28.0): k.box('concrete', x - 0.06, yo, B2, x + 0.06, V1 - 0.05, B2 + 3.3)
def _tiles(k, a, b, y, z0, z1):
    n, m = round((b - a) / 0.6), max(1, round((z1 - z0) / 0.3))
    for i in range(n):
        for j in range(m):
            w, q = (b - a) / n, (z1 - z0) / m
            k.quad(('tile', 'tile', 'tile-b')[(i * 5 + j * 7) % 3], (a + i * w + .0025, y, z0 + j * q + .0025), (a + (i + 1) * w - .0025, y, z0 + j * q + .0025), (a + (i + 1) * w - .0025, y, z0 + (j + 1) * q - .0025), (a + i * w + .0025, y, z0 + (j + 1) * q - .0025))
k.quad('grout', (-36.06, yo - .004, B2), (-27.94, yo - .004, B2), (-27.94, yo - .004, B2 + 1.02), (-36.06, yo - .004, B2 + 1.02)).quad('grout', (-36.06, yo - .004, B2 + 2.55), (-27.94, yo - .004, B2 + 2.55), (-27.94, yo - .004, B2 + 3.3), (-36.06, yo - .004, B2 + 3.3))
_tiles(k, -36.06, -27.94, yo - .012, B2 + 0.16, B2 + 1.02); _tiles(k, -36.06, -27.94, yo - .012, B2 + 2.55, B2 + 3.3)
k.box('plinth', -36.06, yo - .02, B2, -27.94, yo, B2 + 0.16).soft('steel', -36.1, yo - 0.28, B2 + 1.02, -27.9, yo + 0.3, B2 + 1.06, 0.012, 'x')
for i in range(6): k.soft('steel-dark', -36.0 + i * 1.6 - 0.03, yo + 0.02, B2 + 1.06, -36.0 + i * 1.6 + 0.03, yo + 0.09, B2 + 2.55, 0.008)
for z in (1.06, 1.90, 2.49): k.box('steel-dark', -36.0, yo + 0.03, B2 + z, -28.0, yo + 0.08, B2 + z + 0.06)
k.box('glass', -36.0, yo + 0.05, B2 + 1.12, -28.0, yo + 0.06, B2 + 2.49)
k.soft('sleeper', -35.4, V1 - 0.95, B2 + 0.70, -28.6, V1 - 0.2, B2 + 0.74, 0.01)
for x in (-35.3, -32.0, -28.7): k.box('steel-dark', x - .03, V1 - 0.9, B2, x + .03, V1 - 0.25, B2 + 0.70)
for i in range(5):
    x = -34.7 + i * 1.25
    k.soft('steel-dark', x - .28, V1 - 0.42, B2 + 0.90, x + .28, V1 - 0.38, B2 + 1.24, .01).box('gate-screen', x - .26, V1 - 0.425, B2 + 0.92, x + .26, V1 - 0.42, B2 + 1.22).box('steel-dark', x - .03, V1 - .40, B2 + .74, x + .03, V1 - .36, B2 + .92)
add('IfcBuildingElementProxy', 'Staff room', S2, k, 'tile', ptype='ELEMENT')
shared('light-car', lambda: Kit().soft('light', 0, -0.10, 0, 4.4, 0.10, 0.03, 0.01, 'x'))
add('IfcLightFixture', 'Staff room light', S2, [mapped('light-car')], 'light', -34.2, V1 - 1.2, B2 + 3.27, ptype='DIRECTIONSOURCE')
add('IfcWall', 'Service rooms partition', S2, [box('tile', 46.0, STEP_V, B2, 46.2, V1 - 0.05, LOW_B), box('tile', 46.0, V0 + 0.05, B2, 46.2, STEP_V, B1 - 0.45)], 'tile', ptype='PARTITIONING')
add('IfcDoor', 'Service rooms door', S2, [box('dark', 45.94, 0.0, B2, 46.0, 1.0, B2 + 2.1)], 'dark', ptype='DOOR', OverallHeight=2.1, OverallWidth=1.0)


# ── On the platforms ──────────────────────────────────────────────────────────
shared('bench', SK.bench); shared('vend-a', lambda: SK.vending('vend-a')); shared('vend-b', lambda: SK.vending('vend-b')); shared('bins', SK.bins)
shared('notice-n', lambda: SK.notice_frame(('西新宿五丁目', '都庁前', '新宿'))); shared('notice-s', lambda: SK.notice_frame(('西新宿五丁目', '都庁前', '新宿西口')))
shared('clock', SK.clock); shared('fire', SK.fire_cabinet); shared('sos', SK.emergency_button); shared('mirror', SK.mirror)
shared('name-plate', lambda: SK.column_name('都庁前', 'Tochomae'))
R90 = math.pi / 2
for nm, c in ISLANDS.items():
    for i, u in enumerate((-43.6, -27.6, -0.8, 13.4, 39.0)):
        for q in (-1, 1): add('IfcFurniture', f'Bench {nm} {i + 1}{"ab"[q > 0]}', S3, [mapped('bench')], 'seat', u, c + q * 0.32, B3, 0.0 if q < 0 else math.pi, ptype='CHAIR')
    for i, (u, y, yaw, key) in enumerate(((-6.55, c - 0.55, -R90, 'vend-a'), (-6.55, c + 0.55, -R90, 'vend-b'), (-25.4, c + 1.95, R90, 'vend-b'), (-25.4, c + 0.88, R90, 'vend-a'))):
        add('IfcElectricAppliance', f'Drinks machine {nm} {i + 1}', S3, [mapped(key)], 'steel', u, y, B3, -yaw, ptype='VENDINGMACHINE')
    for i, u in enumerate((-40.6, -25.4, 15.8)): add('IfcFurniture', f'Bins {nm} {i + 1}', S3, [mapped('bins')], 'steel', u, c - (0.15 if i == 1 else 0.0), B3, R90, ptype='USERDEFINED', otype='Waste bins')
    for i, u in enumerate((-31.6, 7.6, 41.4)): add('IfcSign', f'Timetable and line map {nm} {i + 1}', S3, [mapped('notice-n' if nm == 'north' else 'notice-s')], 'plate', u, c, B3, R90, ptype='PICTORAL')
    for i, u in enumerate((-29.2, 11.6)): add('IfcElectricTimeControl', f'Clock {nm} {i + 1}', S3, [mapped('clock')], 'steel-dark', u, c - (0.45 if i == 0 else 1.7), B3 + 2.80, R90, ptype='TIMECLOCK')
    for i, u in enumerate((-46.6, 36.4)): add('IfcFireSuppressionTerminal', f'Hose cabinet {nm} {i + 1}', S3, [mapped('fire')], 'plate', u, c, B3, -R90, ptype='HOSEREEL')
    for i, (u, y, yaw) in enumerate(((PLAT_U[0] + 0.5, lo_, a_) for lo_, a_ in ((c - 1.9, R90), (c + 1.9, R90)))): add('IfcSign', f'Mirror {nm} west {i + 1}', S3, [mapped('mirror')], 'steel', u, y, B3, yaw, ptype='MIRROR')
    for i in range(14):
        u = -54.0 + i * 8.0
        if not (PLAT_U[0] + 1 < u < PLAT_U[1] - 1) or in_well(u, 1.6): continue
        add('IfcSign', f'Column name plate {nm} {i + 1}', S3, [mapped('name-plate')], 'plate', u, c, B3, 0.0, ptype='PICTORAL')
        if i % 2: add('IfcAlarm', f'Emergency button {nm} {i + 1}', S3, [mapped('sos')], 'exit', u - 0.44, c, B3 + 1.25, -R90, ptype='MANUALPULLBOX')

# ── Ceilings and lights ───────────────────────────────────────────────────────


shared('light-5', lambda: SK.lamp_line(4.96)); shared('light-6', SK.lamp_line); shared('light-tube', SK.tunnel_lamp); shared('downlight', SK.downlight)
shared('speaker', SK.speaker); shared('sprinkler', SK.sprinkler); shared('detector', SK.detector); shared('camera', SK.camera)
z3 = B3 + CEIL3
_open = [(a - 0.35, b + 0.35) for a, b, _ in WELLS] + [(LIFT_U - 1.45, LIFT_U + 1.45)]
_half = [2.45, 2.45, 1.35]


def opened(a, b, dy): return any(a < q1 and b > q0 and abs(dy) < w for (q0, q1), w in zip(_open, _half))


for nm, (lo, hi) in plat.items():
    c = ISLANDS[nm]
    # Metal panels under a dark void, a slot for the lamps over each edge and one in the middle for what hangs.
    Lo, Hi = (lambda d, l=lo: (lambda x: at(l, x) + d)), (lambda d, l=hi: (lambda x: at(l, x) - d))
    con = lambda v: (lambda x: v)
    k = Kit()
    us = sorted({*PLAT_U, *(q for w in _open for q in w)})
    for a_, b_ in zip(us, us[1:]):
        hole = next((w for (q0, q1), w in zip(_open, _half) if abs((a_ + b_) / 2 - (q0 + q1) / 2) < (q1 - q0) / 2), None)
        inner = [(con(c - 1.95), con(c - 1.05)), (con(c - 1.05), con(c - 0.07)), (con(c + 0.07), con(c + 1.05)), (con(c + 1.05), con(c + 1.95))]
        rows = [(Lo(0.02), Lo(0.98)), (Hi(0.98), Hi(0.02))]
        if hole is None: rows += [(Lo(1.42), con(c - 1.95)), (con(c + 1.95), Hi(1.42))] + inner
        else: rows += [(Lo(1.42), con(c - hole)), (con(c + hole), Hi(1.42))]
        k.tiles(['ceiling', 'ceiling', 'ceiling-b'], a_, b_, 1.2, rows, z3, 0.010, up=False, seed=4)
        k.tiles(['void'], a_, b_, 1.2, [(Lo(0.0), con(c - (hole or 0.0))), (con(c + (hole or 0.0)), Hi(0.0))], z3 + 0.11, 0.0, up=False)
        for sg, X in ((1, Lo), (-1, Hi)):            # the sides of the lamp slot
            for d in (0.98, 1.42):
                q = [(a_, X(d)(a_), z3), (b_, X(d)(b_), z3), (b_, X(d)(b_), z3 + 0.10), (a_, X(d)(a_), z3 + 0.10)]
                k.quad('ceiling-b', *(q if (d > 1) == (sg > 0) else q[::-1]))
    for (q0, q1), w in zip(_open, _half):            # the well through the ceiling, lined up to the slab
        top = B2 - 0.55
        for y_, f_ in ((c - w, 1), (c + w, -1)): k.box('panel', q0, min(y_, y_ - f_ * 0.05), z3 - 0.03, q1, max(y_, y_ - f_ * 0.05), top, 't')
        for x_, f_ in ((q0, 1), (q1, -1)): k.box('panel', min(x_, x_ - f_ * 0.05), c - w - 0.05, z3 - 0.03, max(x_, x_ - f_ * 0.05), c + w + 0.05, top, 't')
        for y_ in (c - w, c + w): k.box('steel', q0 - 0.06, y_ - 0.06, z3 - 0.045, q1 + 0.06, y_ + 0.06, z3 - 0.03)
        for x_ in (q0, q1): k.box('steel', x_ - 0.06, c - w - 0.06, z3 - 0.045, x_ + 0.06, c + w + 0.06, z3 - 0.03)
    for X, f_ in ((Lo, 1), (Hi, -1)):                # the edge of the ceiling over the track: a deep fascia with the line's band
        ln = lo if f_ > 0 else hi
        for (a_, va), (b_, vb) in zip(ln, ln[1:]):
            band = lambda m, o, z0, z1: k.quad(m, *[(a_, va - f_ * o, z0), (b_, vb - f_ * o, z0), (b_, vb - f_ * o, z1), (a_, va - f_ * o, z1)][::1 if f_ > 0 else -1])
            band('panel', 0.0, z3 - 0.10, z3 + 0.42); band('tile-line', 0.002, z3 + 0.06, z3 + 0.14)
            k.quad('panel', *[(a_, va, z3 - 0.10), (a_, va + f_ * 0.02, z3 - 0.10), (b_, vb + f_ * 0.02, z3 - 0.10), (b_, vb, z3 - 0.10)][::1 if f_ > 0 else -1])
            k.quad('panel', *[(a_, va + f_ * 0.02, z3 - 0.10), (a_, va + f_ * 0.02, z3), (b_, vb + f_ * 0.02, z3), (b_, vb + f_ * 0.02, z3 - 0.10)][::1 if f_ > 0 else -1])
    add('IfcCovering', f'Platform ceiling, {nm} island', S3, k, 'ceiling', ptype='CEILING')
    for kk, line in enumerate((lo, hi)):
        inw = 1 if kk == 0 else -1
        for i, x, y, yaw in walk([(u, v + inw * 1.20) for u, v in line], 6.0, 0.4):
            add('IfcLightFixture', f'Platform {NUM[(nm, kk)]}, light line {i + 1}', S3, [mapped('light-6')], 'light', x, y, z3 + 0.02, yaw, 'DIRECTIONSOURCE')
    n_ = {'IfcFireSuppressionTerminal': 0, 'IfcAudioVisualAppliance': 0, 'IfcSensor': 0, 'cam': 0, 'IfcLightFixture': 0}
    for i in range(33):
        u = PLAT_U[0] + 1.5 + i * 3.0
        for q in (-1, 1):
            y = c + q * (1.5 if not opened(u - 0.2, u + 0.2, 1.5) else 2.75)
            key, cls, ty, tag_ = ('speaker', 'IfcAudioVisualAppliance', 'SPEAKER', 'Speaker') if i % 4 == 1 else ('detector', 'IfcSensor', 'SMOKESENSOR', 'Smoke detector') if i % 4 == 3 else ('sprinkler', 'IfcFireSuppressionTerminal', 'SPRINKLER', 'Sprinkler')
            n_[cls] += 1; add(cls, f'{tag_} {nm} {n_[cls]}', S3, [mapped(key)], 'steel', u, y, z3, ptype=ty)
        if i % 6 == 2: n_['cam'] += 1; add('IfcAudioVisualAppliance', f'Camera {nm} {n_["cam"]}', S3, [mapped('camera')], 'plate', u + 0.7, c + 2.85, z3, (0.0 if n_['cam'] % 2 else math.pi) - 0.25, ptype='CAMERA')
        if i % 2 == 0 and not opened(u - 0.9, u - 0.5, 0.6):
            for q in (-0.6, 0.6): n_['IfcLightFixture'] += 1; add('IfcLightFixture', f'Downlight {nm} {n_["IfcLightFixture"]}', S3, [mapped('downlight')], 'light', u - 0.7, c + q, z3 - 0.001, ptype='POINTSOURCE')

# ── A train standing at platform 2 ────────────────────────────────────────────
# Six cars: what fits the mapped platform of 99 m. Trains of the line are longer (eight cars).
shared('car-w', lambda: SK.train_car(-1)); shared('car-m', SK.train_car); shared('car-e', lambda: SK.train_car(1))
for i, x, y, yaw in walk(plat['north'][0], SK.CAR_M, 0.0):
    x, y = x + math.sin(yaw) * EDGE, y - math.cos(yaw) * EDGE
    add('IfcVehicle', f'Train at platform 2, car {i + 1}', S3, [mapped('car-w' if i == 0 else 'car-e' if i == 5 else 'car-m')], 'car', x, y, RAIL, yaw, ptype='ROLLINGSTOCK')
    for q in range(3):
        a = 0.55 + q * 5.5
        add('IfcLightFixture', f'Train at platform 2, car {i + 1}, light {q + 1}', S3, [mapped('light-car')], 'light', x + a * math.cos(yaw), y + a * math.sin(yaw), RAIL + 2.93, yaw, 'DIRECTIONSOURCE')

# ── Over and beside the tracks ────────────────────────────────────────────────
soffit = B2 - 0.55
for i in range(14):
    u = -54.0 + i * 8.0
    spans_ = [(V0, V1)]
    for nm, c in ISLANDS.items():
        if in_well(u, 0.35): spans_ = [q for a, b in spans_ for q in ((a, c - 2.6), (c + 2.6, b)) if q[1] - q[0] > 0.3 and q[0] >= a - 1e-6 and q[1] <= b + 1e-6] if any(a < c < b for a, b in spans_) else spans_
    k = Kit()
    for a, b in spans_: k.prism('concrete', [(u - 0.3, soffit + 0.01), (u - 0.3, soffit - 0.44), (u - 0.25, soffit - 0.5), (u + 0.25, soffit - 0.5), (u + 0.3, soffit - 0.44), (u + 0.3, soffit + 0.01)], 'y', a, b)
    add('IfcBeam', f'Concourse beam {i + 1}', S3, k, 'concrete', ptype='BEAM')
shared('conductor', SK.conductor); shared('shelf', SK.cable_shelf)
for no, line in TRACKS.items():
    for i, x, y, yaw in walk(cut(line, U0, U1), 5.0, 0.0):
        add('IfcCableSegment', f'Track {no}, overhead conductor {i + 1}', R_TRACK, [mapped('conductor')], 'alu', x, y, RAIL + 3.72, yaw, ptype='CONTACTWIRESEGMENT')
for nm, y, yaw, sgn in (('north', V1 - 0.03, 0.0, 1), ('south', V0 + 0.03, math.pi, -1)):
    for i in range(29):
        x = U0 + i * 4.0 if sgn > 0 else U0 + (i + 1) * 4.0
        add('IfcCableCarrierSegment', f'Cable shelves, {nm} wall {i + 1}', S3, [mapped('shelf')], 'cable', x, y, B3 + 2.42, yaw, ptype='CABLELADDERSEGMENT')
    k = Kit()
    k.tube('alarm', [(U0, y - sgn * 0.12, B3 + 2.18), (U1, y - sgn * 0.12, B3 + 2.18)], 0.055, 12)
    for i in range(30): k.box('steel-dark', U0 + 1 + i * 4 - 0.02, min(y, y - sgn * 0.19), B3 + 2.11, U0 + 1 + i * 4 + 0.02, max(y, y - sgn * 0.19), B3 + 2.125) if U0 + 1 + i * 4 < U1 else None
    add('IfcPipeSegment', f'Fire main, {nm} wall', S3, k, 'alarm', ptype='RIGIDSEGMENT')
    k = Kit().soft('concrete-dark', U0, min(y, y - sgn * 0.62), BED, U1, max(y, y - sgn * 0.62), RAIL + 0.35, 0.03, 'x')
    k.box('yellow-dot', U0, min(y - sgn * 0.62, y - sgn * 0.56), RAIL + 0.35, U1, max(y - sgn * 0.62, y - sgn * 0.56), RAIL + 0.354, 'b')
    k.tube('steel', [(U0, y - sgn * 0.07, RAIL + 1.25), (U1, y - sgn * 0.07, RAIL + 1.25)], 0.02, 10)
    add('IfcSlab', f'Walkway beside the track, {nm}', S3, k, 'concrete-dark', ptype='USERDEFINED', otype='Walkway')
for a, b, no in (('1', None, '1'), ('4', None, '4'), ('2', '3', '2')):
    k = Kit(); v = (lambda x: (at(TRACKS['2'], x) + at(TRACKS['3'], x)) / 2 + 0.45) if b else (lambda x, n=no: at(TRACKS[n], x) + (1.45 if n == '4' else -1.45))
    w = 0.12
    for q0, q1 in zip(list(range(int(U0), int(U1), 8)), list(range(int(U0) + 8, int(U1) + 1, 8)) + [int(U1)]):
        k.quad('void', (q0, v(q0) - w, BED + .003), (q1, v(q1) - w, BED + .003), (q1, v(q1) + w, BED + .003), (q0, v(q0) + w, BED + .003))
        for j in range(int((q1 - q0) / 0.5)): x = q0 + j * 0.5; k.quad('galv', (x, v(x) - w, BED + .006), (x + .46, v(x) - w, BED + .006), (x + .46, v(x) + w, BED + .006), (x, v(x) + w, BED + .006)) if j % 6 else None
    add('IfcPipeSegment', f'Drain channel, track {a}', R_TRACK, k, 'galv', ptype='GUTTER')

# ── Concourse ceilings ────────────────────────────────────────────────────────
zc = LOW_B - 0.35
add('IfcCovering', 'Concourse ceiling, east', S2, lay(STEP_U + 0.02, U1, STEP_V + 0.02, V1, zc, ('ceiling', 'ceiling', 'ceiling-b'), 1.2, up=False, gap=0.012).merge(
    lay(STEP_U + 0.02, U1, STEP_V + 0.02, V1, zc + 0.08, ('void',), 4.0, up=False, gap=0.0)), 'ceiling', ptype='CEILING')
add('IfcCovering', 'Concourse ceiling, under the gallery', S2, lay(U0, U1, V0, STEP_V, B1 - 0.80, ('ceiling', 'ceiling', 'ceiling-b'), 1.2, up=False, gap=0.012).merge(
    lay(U0, U1, V0, STEP_V, B1 - 0.72, ('void',), 4.0, up=False, gap=0.0)).box('panel', U0, STEP_V, B1 - 0.83, STEP_U, STEP_V + 0.03, B1 - 0.44).box('panel', U0, STEP_V, B1 - 0.83, U1, STEP_V + 0.02, B1 - 0.44), 'ceiling', ptype='CEILING')
add('IfcCovering', 'Gallery ceiling', S1, lay(U0, U1, V0, STEP_V, ROOF_B - 0.28, ('ceiling', 'ceiling', 'ceiling-b'), 1.2, up=False, gap=0.012).merge(
    lay(U0, U1, V0, STEP_V, ROOF_B - 0.2, ('void',), 4.0, up=False, gap=0.0)), 'ceiling', ptype='CEILING')
for i in range(6):                                   # ribs under the high roof
    u = U0 + 6.0 + i * 8.0
    add('IfcBeam', f'Roof beam {i + 1}', S1, Kit().prism('concrete', [(u - 0.3, ROOF_B + 0.01), (u - 0.3, ROOF_B - 0.5), (u - 0.24, ROOF_B - 0.56), (u + 0.24, ROOF_B - 0.56), (u + 0.3, ROOF_B - 0.5), (u + 0.3, ROOF_B + 0.01)], 'y', STEP_V + 0.02, V1), 'concrete', ptype='BEAM')
zh = ROOF_B - 0.40
for i in range(6):                                   # metal rafts between the ribs, a gap round each
    x0, x1 = (U0 + 0.3 if i == 0 else U0 + 6.0 + (i - 1) * 8.0 + 0.5), U0 + 6.0 + i * 8.0 - 0.5
    k = lay(x0, x1, STEP_V + 0.5, V1 - 0.45, zh, ('ceiling', 'ceiling', 'ceiling-b'), 1.2, up=False, gap=0.012)
    k.merge(lay(x0, x1, STEP_V + 0.5, V1 - 0.45, zh + 0.05, ('void',), 8.0, up=False, gap=0.0))
    for a, b, c_, d in ((x0, STEP_V + 0.46, x1, STEP_V + 0.5), (x0, V1 - 0.45, x1, V1 - 0.41), (x0 - 0.04, STEP_V + 0.46, x0, V1 - 0.41), (x1, STEP_V + 0.46, x1 + 0.04, V1 - 0.41)): k.box('alu-tray', a, b, zh - 0.03, c_, d, zh + 0.07)
    add('IfcCovering', f'Hall ceiling raft {i + 1}', S1, k, 'ceiling', ptype='CEILING')
# The way for people who feel their way: bars from the gates to the wells, dots where it turns.
shared('bars', SK.tactile_bars)
for i in range(8): add('IfcCovering', f'Concourse guide paving {i + 1}', S2, [mapped('bars')], 'yellow', GATE_U + 1.2 + i * 3.0 - (0.0), 5.05, B2, ptype='FLOORING')
for i in range(6): add('IfcCovering', f'Concourse guide paving, hall {i + 1}', S2, [mapped('bars')], 'yellow', GATE_U - 1.6 - 3.0 * (i + 1), 5.05, B2, ptype='FLOORING')
for i in range(17):
    u = U0 + 3 + i * 6.6
    for j, y in enumerate((-2.0, 2.2, 12.6)):
        if BRIDGE[0] - 5 < u < BRIDGE[1]: continue
        if u > 41: continue
        add('IfcLightFixture', f'Concourse light {i + 1}.{j + 1}', S2, [mapped('light-5')], 'light', u, y, (ROOF_B - 0.62) if u < STEP_U else LOW_B - 0.352, ptype='DIRECTIONSOURCE')
    if u < 50:
        add('IfcLightFixture', f'Gallery light {i + 1}', S1, [mapped('light-5')], 'light', u, -11.3, ROOF_B - 0.282, ptype='DIRECTIONSOURCE')
        add('IfcLightFixture', f'Under gallery light {i + 1}', S2, [mapped('light-5')], 'light', u, -12.6, B1 - 0.802, ptype='DIRECTIONSOURCE')
for no, y in (('1', 1), ('4', 1), ('2', -1), ('3', 1)):
    for side_, a, b in (('west', TU0, U0 - WALL), ('east', U1 + WALL, TU1)):
        for i in range(int((b - a) / 5)):
            u = a + 2 + i * 5
            dy = 0 if no in '14' else 0.4 * y
            add('IfcLightFixture', f'Tunnel {no} {side_}, light {i + 1}', R_TUNNEL, [mapped('light-tube')], 'light', u, at(TRACKS[no], u) + dy, ZC + (R_IN if no in '14' else BOXT[3] - ZC) - 0.12,
                ptype='POINTSOURCE')

# ── Signs: names of places and plain arrows, no operator marks ────────────────


def sign(name, where, s, x, y, z, yaw=0.0, h=0.22, face='sign', ink='text', hang=0.0, both=True, w=None, jp=None):
    arrows = (s[0] == '<') - (s[-1] == '>')
    words = s.strip('<> ')
    key = f'sign/{s}/{h}/{face}/{hang}/{both}/{w}/{jp}'

    def build():
        W = w or max(len(words) * 0.62 * h, len(jp or '') * 1.1 * h) + (1.5 if arrows else 0.7) * h

        def draw(k, y_, f_, X):
            o = 0.45 * h * arrows
            k.text(ink, words, h * (0.56 if jp else 0.9), X(o), y_, -h * (0.76 if jp else 0.45), f_)
            if jp: k.text(ink, jp, h * 0.74, X(o), y_, h * 0.10, f_)
            if arrows: SK.arrow(k, ink, X(-arrows * (W / 2 - 0.6 * h)), y_, 0, h, -arrows, f_)
        return SK.board(W, h * 2.1, face, draw, hang, both)
    shared(key, build)
    add('IfcSign', name, where, [mapped(key)], face, x, y, z, yaw, 'PICTORAL', desc=f'Reads "{(jp + " ") if jp else ""}{words}". Neutral demo text.')


def platform_sign(a, b, hang):
    """Numbers of the two platforms with an arrow to each and where their trains go (as the mapped tracks run)."""
    TO = {'1': ('新宿 方面', 'for Shinjuku'), '2': ('新宿西口 方面', 'for Shinjuku-nishiguchi'), '3': ('新宿西口 方面', 'for Shinjuku-nishiguchi'), '4': ('西新宿五丁目 方面', 'for Nishi-shinjuku-gochome')}
    W, H = 4.1, 0.44

    def draw(k, y, f_, X):
        for q, no in ((-1, a), (1, b)) if f_ == '-y' else ((-1, b), (1, a)):
            s_ = 1 if f_ == '-y' else 1
            SK.arrow(k, 'text', X(q * 1.86), y, 0, 0.24, q, f_)
            SK.disc(k, 'line-dot', X(q * 1.55), y, 0, 0.155, 32, f_); o = -0.0012 if f_ == '-y' else 0.0012
            k.text('text', no, 0.19, X(q * 1.55), y + o, -0.095, f_)
            al = 'l' if (q < 0) else 'r'
            k.text('text', TO[no][0], 0.115, X(q * 1.33), y, 0.03, f_, al); k.text('text', TO[no][1], 0.062, X(q * 1.33), y, -0.10, f_, al, font='m')
    return SK.board(W, H, 'sign', draw, hang)


def name_board(no):
    """The long board on the wall across the track: this station large, the next one on the side trains go to."""
    NEXT = {'1': ('新宿', 'Shinjuku', 1), '4': ('西新宿五丁目', 'Nishi-shinjuku-gochome', 1)}[no]

    def draw(k, y, f_, X):
        k.box('line-dot', -1.6, y - 0.001, -0.33, 1.6, y, -0.17)
        k.text('ink', '都庁前', 0.30, -0.25, y, 0.08, f_); k.text('ink', 'Tochomae', 0.105, -0.25, y, -0.10, f_, font='m')
        k.text('ink', NEXT[0], 0.12, 1.50, y, 0.13, f_, 'r', font='m'); k.text('ink', NEXT[1], 0.055, 1.50, y, 0.02, f_, 'r', font='m')
        SK.arrow(k, 'plate-face', 1.42, y - 0.002, -0.25, 0.12, 1, f_)
    return SK.board(3.2, 0.72, 'plate-face', draw, both=False)


def departures(no):
    TO = {'1': ('新宿・六本木 方面', 'Shinjuku, Roppongi'), '2': ('新宿西口・飯田橋 方面', 'Shinjuku-nishiguchi, Iidabashi'), '3': ('新宿西口・飯田橋 方面', 'Shinjuku-nishiguchi, Iidabashi'), '4': ('光が丘 方面', 'Hikarigaoka')}[no]

    def draw(k, y, f_, X):
        k.text('led-g', no, 0.17, X(-0.70), y, -0.07, f_)
        k.text('led', TO[0], 0.085, X(-0.52), y, 0.035, f_, 'l'); k.text('led', TO[1], 0.062, X(-0.52), y, -0.115, f_, 'l', font='m')
    return SK.board(1.75, 0.42, 'display', draw, 0.30, lit=0.14)


for nm, c in ISLANDS.items():
    a, b = ('2', '1') if nm == 'north' else ('4', '3')
    shared(f'numbers-{nm}', lambda: platform_sign(b, a, 0.33))
    for i, u in enumerate((-42.0, -26.0, 13.0, 37.6)):
        add('IfcSign', f'Platform numbers {nm} {i + 1}', S3, [mapped(f'numbers-{nm}')], 'sign', u, c, B3 + 2.79, -R90, 'PICTORAL', desc='Platform numbers and the next stations, as the mapped tracks run')
    for q, no in ((-1, a), (1, b)):
        shared(f'departures-{no}', lambda: departures(no))
        for i, u in enumerate((-29.0, 17.2)):
            add('IfcAudioVisualAppliance', f'Departure display, platform {no} {i + 1}', S3, [mapped(f'departures-{no}')], 'display', u, c + q * 2.35, B3 + 2.83, -R90, 'DISPLAY', desc='Shows where trains go; no time is given')
    for i, u in enumerate((-34.0, 0.0, 17.5, 34.4)):
        sign(f'Way out {nm} {i + 1}', S3, 'Exit', u, c, B3 + 2.84, -R90, 0.17, 'exit', 'ink', hang=0.32, jp='出口')
    for i, (wa, wb, _) in enumerate(WELLS):
        sign(f'To platforms {nm} {i + 1}', S2, f'{b} · {a}', wb + 0.1, c, B2 + (2.7 if i == 0 else 2.2), -R90, 0.26, hang=(0.6 if nm == 'south' else 3.7) if i == 0 else 0.3)
for no, y, yaw in (('1', V1 - 0.10, 0.0), ('4', V0 + 0.10, math.pi)):
    shared(f'name-{no}', lambda: name_board(no))
    for i, u in enumerate((-40.0, -12.0, 14.0, 38.0)):
        add('IfcSign', f'Station name, platform {no} wall {i + 1}', S3, [mapped(f'name-{no}')], 'plate-face', u, y, B3 + 1.55, yaw, 'PICTORAL', desc='Reads "都庁前 Tochomae" and the next mapped station')
    for i, u in enumerate((-47.5, -33.0, -27.0, -19.5, -4.5, 3.0, 7.0, 21.5, 28.0, 45.5)):
        shared(f'picture-{i % 5}', lambda: SK.picture(n=i % 5))
        add('IfcSign', f'Picture frame, platform {no} wall {i + 1}', S3, [mapped(f'picture-{i % 5}')], 'art-1', u, y, B3 + 1.18, yaw, 'PICTORAL', desc='A frame for advertising, with an abstract picture')
sign('Ticket gates', S2, 'Ticket gates', GATE_U, 6.2, B2 + 3.0, -R90, 0.24, hang=3.4, jp='改札口')
sign('Exits, unpaid side', S2, 'Exits A3 A4 A6', GATE_U - 6, -2.6, B2 + 2.7, -R90, 0.20, 'exit', 'ink', hang=3.8, jp='出口')
sign('Tickets', S2, 'Tickets', -47.1, V1 - 0.12, B2 + 2.45, 0.0, 0.2, both=False, jp='きっぷうりば')
sign('Staff', S2, 'Station staff', -32.0, V1 - 2.47, B2 + 2.72, 0.0, 0.15, both=False, jp='駅事務室')
sign('Gallery, to A4', S1, '< Exit A4', -52.0, -11.0, B1 + 2.2, R90, 0.2, 'exit', 'ink', hang=0.25)
sign('Gallery, to A3', S1, 'Exit A3 >', 32.0, -11.0, B1 + 2.2, R90, 0.2, 'exit', 'ink', hang=0.25)
sign('Gallery, to A6 lift', S1, 'Lift A6', -10.5, 6.0, B1 + 2.2, 0.0, 0.2, 'exit', 'ink', hang=0.25)
sign('Exit A3, canopy', S0, 'Exit A3', 37.3, AY - 1.02, A3_Z + 2.98, 0.0, 0.3, 'exit', 'ink', both=False)
sign('Exit A6, lift', S0, 'Exit A6', -10.5, 29.75, LIFT_Z + 2.45, math.pi, 0.2, 'exit', 'ink', both=False)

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

# A type for every kind of part: what repeats is one product, and a schedule can count it.
kinds = {}
for e in everything:
    if e.is_a() != 'IfcRoof': kinds.setdefault((e.is_a(), e.PredefinedType, re.sub(r'[\s,]*(\b[\d.]+\b[\s,]*)+', ' ', e.Name).strip()), []).append(e)
for (cls, predefined, name), els in kinds.items():
    kind = E(cls + 'Type', gid(f'type/{cls}/{predefined}/{name}'), OH, name, PredefinedType=predefined or 'NOTDEFINED',
             **{'IfcDoor': {'OperationType': 'NOTDEFINED'}, 'IfcFurniture': {'AssemblyPlace': 'NOTDEFINED'}}.get(cls, {}))
    E('IfcRelDefinesByType', gid(f'rel/type/{cls}/{predefined}/{name}'), OH, None, None, els, kind)

save_glyphs()
f.header.file_name.name = 'tochomae-station.ifc'
f.header.file_name.time_stamp = '2026-12-25T00:00:00'
f.header.file_description.description = ('ViewDefinition [DesignTransferView]',)
f.write(OUT)
print(OUT, f'{os.path.getsize(OUT) / 1e6:.2f} MB', len(everything), 'elements', {k: len(v) for k, v in sorted(by_class.items())})
