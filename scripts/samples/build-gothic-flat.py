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
from flat_shapes import FLOOR, KX, KY, F1, LAT, LON, MAT, TOP, YAW, finishes, fittings, shell

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../../public/models/barcelona-flat/gothic-quarter-flat.ifc')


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


shell(add)
spaces = []


def space(n, long, x0, y0, x1, y1):
    s = E('IfcSpace', gid('space/' + n), OH, n, None, None, E('IfcLocalPlacement', LEVEL.ObjectPlacement, AX()), None, long, 'ELEMENT', 'INTERNAL'); spaces.append(s)
    E('IfcRelDefinesByProperties', gid('rq/' + n), OH, None, None, [s], E('IfcElementQuantity', gid('q/' + n), OH, 'Qto_SpaceBaseQuantities', None, None,
      [E('IfcQuantityArea', 'NetFloorArea', None, None, round((x1 - x0) * (y1 - y0), 2)), E('IfcQuantityLength', 'Height', None, None, round(TOP - .1, 2))]))


finishes(add, space)
E('IfcRelAggregates', gid('agg/spaces'), OH, None, None, LEVEL, spaces)
fittings(add)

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
