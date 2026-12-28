#!/usr/bin/env python3
"""An invented modern wind turbine beside the old ones of the Sierra del Perdon, Navarre, as IFC4X3.

    python scripts/samples/build-wind-turbine.py [out.ifc]     (needs ifcopenshell >= 0.8 and shapely >= 2.1)

Beside it, in two small files of their own: <out>-old-size.ifc, a turbine of the size of the old ones
(hub 40 m, rotor 39 m) to stand next to the new one in a drawing, and <out>-person.ifc, a person for scale.

WHAT IS MAPPED: the ridge, the road, the stream and the old turbines round it (OpenStreetMap, ODbL) and the
ground, read from the map of the viewer (turbine-ground.json; Instituto Geografico Nacional, CC BY 4.0).

WHAT IS NOT: the turbine and all that belongs to it. Rotor, hub height and rated power are of the size of
turbines sold today, of no maker and no model; every other measure is an assumption for a demo. Nobody plans
it there. Nothing was calculated: no wind, no loads, no fatigue, no soil, no grid, no distances to roads.

Frame: x east, y north, z = 0 on the ground at the middle of the tower. Same input, same bytes.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import turbine_kit as t
from ifc_model import FACILITY, Model
from mesh_kit import Kit
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import nearest_points, unary_union

FACILITY['IfcFacility'] = ('IfcFacilityPartCommon', None)           # the part of a facility that is no bridge, road or railway
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/models/wind-turbine/wind-turbine-navarre.ifc')
G = t.Ground(); PLACE, H0 = G.place, G.z0

HUB, RADIUS, TILT, OVERHANG = 118.0, t.R_TIP, math.radians(5), 5.4
MW = 6.8
FACE = math.radians(210)                          # looks at 240 degrees of the compass, as the map turns the old ones. Not wind data
DOOR = math.radians(-20)

MATS = {
    'tower': ('Coated steel, light grey', 'Steel', (.80, .81, .80), 0),
    'tower-in': ('Coated steel, white', 'Steel', (.86, .86, .84), 0),
    'weld': ('Weld, coated', 'Steel', (.74, .75, .745), 0),
    'steel': ('Steel', 'Steel', (.47, .48, .49), 0),
    'galv': ('Galvanised steel', 'Steel', (.60, .61, .61), 0),
    'alu': ('Aluminium', 'Aluminium', (.72, .73, .74), 0),
    'deck': ('Chequer plate', 'Aluminium', (.56, .57, .58), 0),
    'yellow': ('Safety yellow', 'Steel', (.93, .73, .12), 0),
    'red': ('Signal red', 'Plastic', (.75, .12, .10), 0),
    'blade': ('Glass fibre and epoxy, light grey', 'Glass fibre reinforced plastic', (.86, .87, .865), 0),
    'serration': ('Trailing edge serration', 'Plastic', (.62, .63, .63), 0),
    'white': ('Nacelle panel, light grey', 'Glass fibre reinforced plastic', (.84, .85, .845), 0),
    'white-2': ('Panel, light grey', 'Glass fibre reinforced plastic', (.79, .80, .795), 0),
    'inside': ('Inside of the panels', 'Glass fibre reinforced plastic', (.80, .79, .75), 0),
    'seam': ('Panel joint', 'Rubber', (.60, .61, .61), 0),
    'dark': ('Dark grey', 'Plastic', (.17, .18, .19), 0),
    'rubber': ('Rubber', 'Rubber', (.10, .10, .105), 0),
    'cast': ('Cast iron, coated', 'Cast iron', (.62, .63, .62), 0),
    'cast-2': ('Cast iron, coated blue', 'Cast iron', (.30, .43, .55), 0),
    'machine': ('Machine, coated grey blue', 'Steel', (.44, .52, .58), 0),
    'gen': ('Generator, coated green', 'Steel', (.32, .49, .42), 0),
    'resin': ('Cast resin', 'Resin', (.58, .24, .17), 0),
    'cabinet': ('Cabinet, light grey', 'Steel', (.78, .78, .75), 0),
    'cabinet-2': ('Cabinet door', 'Steel', (.70, .71, .69), 0),
    'screen': ('Screen', 'Glass', (.10, .22, .30), 0),
    'power': ('Cable, 30 kV', 'Copper', (.62, .13, .11), 0),
    'control': ('Cable, control and fibre', 'Copper', (.14, .17, .22), 0),
    'duct': ('Duct, polyethylene', 'Plastic', (.72, .30, .13), 0),
    'beacon': ('Red lens, lit', 'Glass', (1.0, .10, .06), 0),
    'lamp': ('Lamp, lit', 'Glass', (1.0, .95, .84), 0),
    'concrete': ('Reinforced concrete, cast in place', 'Concrete', (.66, .65, .62), 0),
    'lean': ('Lean concrete', 'Concrete', (.56, .55, .51), 0),
    'grout': ('Grout', 'Mortar', (.50, .50, .48), 0),
    'rebar': ('Reinforcing steel', 'Steel', (.52, .30, .19), 0),
    'gravel': ('Crushed stone, compacted', 'Stone', (.60, .565, .50), 0),
    'gravel-2': ('Crushed stone, compacted, light', 'Stone', (.612, .577, .512), 0),
    'gravel-3': ('Crushed stone, compacted, dark', 'Stone', (.59, .555, .49), 0),
    'soil': ('Fill, stony soil', 'Soil', (.47, .40, .30), 0),
    'slope': ('Topsoil, sown', 'Soil', (.42, .415, .325), 0),
    'slope-2': ('Topsoil, sown, dry', 'Soil', (.435, .425, .335), 0),
    'slope-3': ('Topsoil, sown, green', 'Soil', (.405, .41, .315), 0),
}
NOTE = ('Demo model by IFC Viewer Online: an invented wind turbine at a public place. It is not a project, nobody plans it there, it copies no maker, and it is not for building. '
        'Ground: Instituto Geografico Nacional (Spain), CC BY 4.0, as the map of the viewer draws it. Road, stream and old turbines round it: (c) OpenStreetMap contributors (ODbL).')
m = Model('wind-turbine-navarre', 'A modern wind turbine (demo)', NOTE, place=PLACE, yaw=0.0, ground=H0, materials=MATS, zone=30,
          site='Sierra del Perdon, Navarre', facility='Wind turbine (invented)', facility_class='IfcFacility', long_name='Modern wind turbine, Sierra del Perdon, Navarre (demo)')
E = m.E
m.facility.ObjectType, m.facility.LongName = 'WINDTURBINE', 'Invented wind turbine, 6.8 MW, rotor 163 m, hub 118 m'
V = lambda cls, v: E(cls, v)
KG = E('IfcSIUnit', UnitType='MASSUNIT', Prefix='KILO', Name='GRAM'); WATT = E('IfcSIUnit', UnitType='POWERUNIT', Name='WATT')
m.project.UnitsInContext.Units = tuple(m.project.UnitsInContext.Units) + (KG, WATT)


def part(name, kind, usage, desc, otype=None):
    p = m.storey(name, 0.0, desc); p.PredefinedType, p.UsageType, p.ObjectType = kind, usage, otype; return p


FOUND = part('Foundation', 'SUBSTRUCTURE', 'VERTICAL', 'Round footing under the grass, with the cage of anchor bolts that holds the tower')
TOWER = part('Tower', 'ABOVEGROUND', 'VERTICAL', 'Five steel sections, bolted, with ladder, lift, platforms and cables inside')
NACELLE = part('Nacelle', 'ABOVEGROUND', 'VERTICAL', 'The machine room at the top: shaft, gearbox, generator, converter and transformer')
ROTOR = part('Rotor', 'ABOVEGROUND', 'VERTICAL', 'Hub and three blades')
SITE = part('Crane pad and access', 'USERDEFINED', 'LATERAL', 'Levelled ground for the crane, and the track that brings the parts', 'SITEWORKS')

STEEL, DEG = 7850.0, 180 / math.pi


def volume(k):
    """Of closed solids that do not overlap."""
    v = 0.0
    for me in k.m.values():
        for a, b, c in me.f:
            (x1, y1, z1), (x2, y2, z2), (x3, y3, z3) = me.v[a], me.v[b], me.v[c]
            v += x1 * (y2 * z3 - y3 * z2) - y1 * (x2 * z3 - x3 * z2) + z1 * (x2 * y3 - x3 * y2)
    return v / 6


def qto(e, name, **q):
    out = []
    for k, v in q.items():
        kind = next((c for c in ('Volume', 'Weight', 'Area', 'Count') if c in k), 'Length')
        out.append(E('IfcQuantity' + kind, k, None, KG if kind == 'Weight' else None, int(v) if kind == 'Count' else round(float(v), 4)))
    s = E('IfcElementQuantity', m.gid('qto/' + e.Name), m.OH, name, None, None, out)
    E('IfcRelDefinesByProperties', m.gid('rel/qto/' + e.Name), m.OH, None, None, [e], s)


COMMON = {}


def common(e, name, **props): COMMON.setdefault((name, tuple(props.items())), []).append(e); return e


def add(cls, name, where, k, group=None, **more):
    e = m.add(cls, name, where, k, **more)
    if group is not None: m.contained[where].remove(e); group.append(e)
    return e


def whole(cls, name, where, ptype, otype=None):
    p = E(cls, m.gid(f'{cls}/{name}'), m.OH, name, None, otype, E('IfcLocalPlacement', where.ObjectPlacement, m.AX())); p.PredefinedType = ptype
    m.contained.setdefault(where, []).append(p); m.everything.append(p); m.by_class.setdefault(cls, []).append(p); return p, []


def shaft_frame(az=0.0):
    """Origin at the middle of the rotor; x along the shaft against the wind, z along a blade turned by `az`."""
    ct, st, cf, sf = math.cos(TILT), math.sin(TILT), math.cos(FACE), math.sin(FACE); turn = lambda x, y, z: (x * cf - y * sf, x * sf + y * cf, z)
    X, Z, Y = (ct, 0, st), (-st, 0, ct), (0, 1, 0); B = tuple(math.cos(az) * p + math.sin(az) * q for p, q in zip(Z, Y))
    return turn(OVERHANG, 0, HUB), turn(*B), turn(*X)


def tilted(e, where, az=0.0):
    o, z, x = shaft_frame(az); e.ObjectPlacement = E('IfcLocalPlacement', where.ObjectPlacement, E('IfcAxis2Placement3D', m.P(*o), m.D(*z), m.D(*x))); return e


# ── Foundation ────────────────────────────────────────────────────────────────
k = t.footing(); FOOT_M3 = volume(k)
e = add('IfcFooting', 'Round footing', FOUND, k, ptype='PAD_FOOTING', desc='24 m wide and 3.45 m high with its pedestal, which stands 1 m over the ground at the middle of the tower')
qto(e, 'Qto_FootingBaseQuantities', Length=2 * t.F_R, Width=2 * t.F_R, Height=t.F_TOP - t.F_BASE, GrossVolume=FOOT_M3); common(e, 'Pset_FootingCommon', Reference='FT-24', Status='NEW', LoadBearing=True)
e = add('IfcSlab', 'Lean concrete under the footing', FOUND, Kit().lathe('lean', [(t.F_R + .3, t.F_BASE - .10), (t.F_R + .3, t.F_BASE)], 72, cap='tb'), ptype='USERDEFINED', otype='BLINDING')
for kind, name, n, L, d in (('radial-low', 'Radial bars, lower layer', 72, 9.7, .032), ('radial-high', 'Radial bars, upper layer', 72, 9.6, .032), ('rings-low', 'Ring bars, lower layer', 15, 41.3, .028), ('rings-high', 'Ring bars, upper layer', 12, 47.0, .028), ('pedestal', 'Cage of the pedestal', 60, 5.7, .028)):
    e = add('IfcReinforcingBar', name, FOUND, t.rebar(kind), ptype='RING' if 'Ring' in name else 'MAIN', NominalDiameter=d, BarSurface='TEXTURED', desc='Only some of the bars are drawn: a hint and not the reinforcement of a design')
    qto(e, 'Qto_ReinforcingElementBaseQuantities', Count=n)
k = t.ring_plate(Kit(), 'steel', 1.72, 2.56, -1.99, -1.93); e = add('IfcPlate', 'Anchor plate in the concrete', FOUND, k, ptype='BASE_PLATE'); v = volume(k)
qto(e, 'Qto_PlateBaseQuantities', NetVolume=v, NetWeight=v * STEEL); common(e, 'Pset_PlateCommon', Status='NEW', LoadBearing=True)
add('IfcFastener', 'Grout under the tower', FOUND, t.ring_plate(Kit(), 'grout', 1.68, 2.56, t.F_TOP, t.JOINTS[0]), ptype='MORTAR')
m.shared('anchor', t.anchor)
for i, (r, a) in enumerate(t.ANCHORS): add('IfcMechanicalFastener', f'Anchor bolt {i + 1}', FOUND, 'anchor', x=r * math.cos(a), y=r * math.sin(a), ptype='ANCHORBOLT', NominalDiameter=.042, NominalLength=round(2.34 + t.FLANGE0, 2))
for i, (a, z) in enumerate(((-.16, -1.25), (0, -1.25), (.16, -1.25), (0, -1.02))):
    A = math.radians(20) + 0; c, s = math.cos(A), math.sin(A); P = lambda u, w: (u * c - w * s, u * s + w * c); w = a * 2.2
    path = [(*P(-.9, w), t.F_TOP + .45), (*P(-.9, w), -.55), (*P(-.6, w), z + .15), (*P(-.2, w), z), (*P(13.5, w), z - .15)]
    e = add('IfcCableCarrierSegment', f'Duct through the footing {i + 1}', FOUND, Kit().tube('duct', path, .10 if i < 3 else .06, 12, caps=False), ptype='CONDUITSEGMENT')
    qto(e, 'Qto_CableCarrierSegmentBaseQuantities', Length=sum(math.dist(p, q) for p, q in zip(path, path[1:])))
    add('IfcCableSegment', f'{"Cable to the substation" if i < 3 else "Fibre to the substation"} {i + 1}', FOUND, Kit().tube('power' if i < 3 else 'control', [(*path[0][:2], 1.95), *path[1:]], .045 if i < 3 else .02, 8), ptype='CABLESEGMENT', desc='Cut off 13.5 m from the tower: where it goes is not part of this model')

# ── Tower ─────────────────────────────────────────────────────────────────────
mast, kids = whole('IfcElementAssembly', 'Tower of five sections', TOWER, 'MAST'); TOWER_KG = 0.0
for i in range(5):
    k = t.tower_section(i); v = volume(k); TOWER_KG += v * STEEL; L = t.JOINTS[i + 1] - t.JOINTS[i]
    e = add('IfcColumn', f'Tower section {i + 1}', TOWER, k, kids, yaw=DOOR, ptype='USERDEFINED', otype='TOWERSECTION')
    qto(e, 'Qto_ColumnBaseQuantities', Length=L, NetVolume=v, NetWeight=v * STEEL); common(e, 'Pset_ColumnCommon', Reference=f'TS-{i + 1}', Status='NEW', IsExternal=True, LoadBearing=True)
    m.pset('IFCVO_TowerSection', [e], {'DiameterAtFoot': V('IfcPositiveLengthMeasure', round(2 * t.radius(t.JOINTS[i]), 3)), 'DiameterAtTop': V('IfcPositiveLengthMeasure', round(2 * t.radius(t.JOINTS[i + 1]), 3)), 'PlateThickness': 'Assumed, 44 mm at the foot to 19 mm at the top'}, e.Name)
for i in range(6):
    k = t.flange(i); v = volume(k); TOWER_KG += v * STEEL
    e = add('IfcPlate', ('Foot flange', 'Joint 1 flanges', 'Joint 2 flanges', 'Joint 3 flanges', 'Joint 4 flanges', 'Top flange')[i], TOWER, k, kids, ptype='FLANGE_PLATE')
    qto(e, 'Qto_PlateBaseQuantities', NetVolume=v, NetWeight=v * STEEL); common(e, 'Pset_PlateCommon', Status='NEW', IsExternal=False, LoadBearing=True)
    if 0 < i < 5: e = add('IfcMechanicalFastener', f'Bolts of joint {i}', TOWER, t.flange_bolts(i), kids, ptype='BOLT', NominalDiameter=.048, NominalLength=.36); qto(e, 'IFCVO_Quantities', Count=t.BOLTS[i])
m.agg(mast, kids)

e = add('IfcMember', 'Door frame', TOWER, t.door_frame(), yaw=DOOR, ptype='USERDEFINED', otype='DOORFRAME', z=0); e.ObjectPlacement = E('IfcLocalPlacement', TOWER.ObjectPlacement, m.AX(0, 0, t.DOOR[0], DOOR)); common(e, 'Pset_MemberCommon', Status='NEW', IsExternal=True, LoadBearing=True)
door = add('IfcDoor', 'Tower door', TOWER, t.door_leaf(), z=t.DOOR[0], yaw=DOOR, ptype='DOOR', OverallHeight=t.DOOR[1], OverallWidth=2 * t.DOOR[2]); door.OperationType = 'SINGLE_SWING_LEFT'
common(door, 'Pset_DoorCommon', Reference='TD-94', Status='NEW', IsExternal=True, FireExit=True, HandicapAccessible=False); qto(door, 'Qto_DoorBaseQuantities', Height=t.DOOR[1], Width=2 * t.DOOR[2], Area=2 * t.DOOR[1] * t.DOOR[2])

# Steps to the door: along x in the frame of the door, from the landing out
apron_z = lambda x, y: max(G(x + a, y + b) for a, b in ((0, 0), (.6, 0), (-.6, 0), (0, .6), (0, -.6))) + .16   # clear of the grass between two points of the relief too
SILL, N, GOING, XL0, XL1 = t.DOOR[0] - .02, 10, .26, 2.34, 3.55
XF = XL1 + (N - 1) * GOING; foot_z = apron_z(XF * math.cos(DOOR), XF * math.sin(DOOR)); RISE = (SILL - foot_z) / N
stair, sk = whole('IfcStair', 'Steps to the door', TOWER, 'STRAIGHT_RUN_STAIR')
def grating(k, x0, x1, z, w=.5):
    k.box('galv', x0, -w, z - .035, x0 + .015, w, z); k.box('galv', x1 - .015, -w, z - .035, x1, w, z)
    n = round(2 * w / .05)
    for i in range(n + 1): y = -w + i * (2 * w - .006) / n; k.box('galv', x0, y, z - .035, x1, y + .006, z)
    for i in range(1, max(2, round((x1 - x0) / .11))): x = x0 + i * (x1 - x0) / max(2, round((x1 - x0) / .11)); k.box('galv', x, -w, z - .008, x + .006, w, z)
    return k
k = Kit(); 
for i in range(N - 1): grating(k, XL1 + i * GOING, XL1 + (i + 1) * GOING + .02, SILL - (i + 1) * RISE)
for y in (-.52, .50): k.prism('galv', [(XL1, SILL - .24), (XL1, SILL), (XF + .10, foot_z + .06), (XF + .10, foot_z - .12), (XF - .1, foot_z - .12)], 'y', y, y + .02)
e = add('IfcStairFlight', 'Flight of steps to the door', TOWER, k, sk, yaw=DOOR, ptype='STRAIGHT', NumberOfRisers=N, NumberOfTreads=N - 1, RiserHeight=round(RISE, 4), TreadLength=GOING)
pr = dict(Reference='STEEL-STEPS', Status='NEW', NumberOfRiser=V('IfcCountMeasure', N), NumberOfTreads=V('IfcCountMeasure', N - 1), RiserHeight=round(RISE, 4), TreadLength=GOING)
common(e, 'Pset_StairFlightCommon', **pr); common(stair, 'Pset_StairCommon', **pr, IsExternal=True, LoadBearing=True, HandicapAccessible=False)
k = grating(Kit(), XL0, XL1, SILL)
for y in (-.52, .50): k.box('galv', XL0, y, SILL - .18, XL1, y + .02, SILL)
for x in (XL0 + .12, XL1 - .09):
    for y in (-.50, .43): zf = apron_z(*(x * math.cos(DOOR) - y * math.sin(DOOR), x * math.sin(DOOR) + y * math.cos(DOOR))) if x > 2.9 else t.F_TOP; k.box('galv', x, y, zf - .05, x + .07, y + .07, SILL - .04); k.box('steel', x - .06, y - .06, zf - .06, x + .13, y + .13, zf + .015)
e = add('IfcSlab', 'Landing at the door', TOWER, k, sk, yaw=DOOR, ptype='LANDING'); common(e, 'Pset_SlabCommon', Reference='GRATING', Status='NEW', IsExternal=True, LoadBearing=True)
for y, tag in ((-.51, 'right'), (.51, 'left')):
    k = Kit(); a = (XL0 + .04, y); 
    for h in (.55, 1.05): k.tube('galv', [(XL0 + .04, y, SILL + h), (XL1, y, SILL + h), (XF + .05, y, foot_z + RISE + h - .02)], .021, 8)
    for x, z in ((XL0 + .04, SILL), (XL1 - .02, SILL), ((XL1 + XF) / 2, (SILL + foot_z + RISE) / 2), (XF + .03, foot_z + .16)): k.tube('galv', [(x, y, z - .12), (x, y, z + 1.05)], .021, 8)
    e = add('IfcRailing', f'Handrail, {tag}', TOWER, k, sk, yaw=DOOR, ptype='GUARDRAIL'); common(e, 'Pset_RailingCommon', Reference='RAIL-105', Status='NEW', Height=1.05, IsExternal=True)
m.agg(stair, sk)

DECKS = (2.0, 13.2, 32.2, 56.2, 84.2, 113.6)
for i, z in enumerate(DECKS):
    k = t.platform(z); e = add('IfcSlab', 'Entry platform' if i == 0 else 'Platform under the nacelle' if i == 5 else f'Platform under joint {i}', TOWER, k, z=z, yaw=DOOR, ptype='FLOOR')
    common(e, 'Pset_SlabCommon', Reference='DECK', Status='NEW', IsExternal=False, LoadBearing=True); r = t.radius(z) - t.wall(z) - .05; qto(e, 'Qto_SlabBaseQuantities', NetArea=math.pi * r * r - 1.04 * 1.16 - .84 * .3)
    lamp = add('IfcLightFixture', f'Lamp over platform {i + 1}', TOWER, m.shared('bulkhead', lambda: Kit().soft('dark', -.17, -.05, 0, .17, 0, .13, .02, 'y').soft('lamp', -.15, -.075, .015, .15, -.05, .115, .015, 'y')), yaw=DOOR + math.radians(215), ptype='POINTSOURCE', mat='lamp')
    zl = min(z + 2.35, 115.2); rl = t.radius(zl) - t.wall(zl) - .02; A = DOOR + math.radians(215) + math.pi / 2; lamp.ObjectPlacement = E('IfcLocalPlacement', TOWER.ObjectPlacement, m.AX(rl * math.cos(A), rl * math.sin(A), zl, A - math.pi / 2))
for i in range(5):
    a, b = (t.F_TOP + .06, *DECKS[1:])[i], DECKS[i + 1] if i < 4 else 115.4; L = b - a
    e = add('IfcStair', f'Ladder {i + 1}', TOWER, t.ladder(a, b), yaw=DOOR, ptype='LADDER'); common(e, 'Pset_StairCommon', Reference='LADDER', Status='NEW', IsExternal=False, HandicapAccessible=False)
    e = add('IfcCableCarrierSegment', f'Cable ladder {i + 1}', TOWER, t.cable_way(max(a, 2.1), b), yaw=DOOR, ptype='CABLELADDERSEGMENT'); qto(e, 'Qto_CableCarrierSegmentBaseQuantities', Length=b - max(a, 2.1))
for i, x in enumerate((-.22, -.08, .06)): e = add('IfcCableSegment', f'Power cable down the tower {i + 1}', TOWER, t.cables(1.95, 115.6, (x,), .036, 'power'), yaw=DOOR, ptype='CABLESEGMENT'); qto(e, 'Qto_CableSegmentBaseQuantities', Length=113.65)
e = add('IfcCableSegment', 'Control and fibre cables down the tower', TOWER, t.cables(1.95, 115.6, (.18, .24, .29), .014, 'control'), yaw=DOOR, ptype='CABLESEGMENT'); qto(e, 'Qto_CableSegmentBaseQuantities', Length=113.65)
e = add('IfcTransportElement', 'Service lift', TOWER, t.lift(), z=2.02, yaw=DOOR, ptype='ELEVATOR', desc='Cabin for two people, parked at the entry'); common(e, 'Pset_TransportElementCommon', Reference='SERVICE-LIFT', Status='NEW', CapacityPeople=V('IfcCountMeasure', 2))
add('IfcDiscreteAccessory', 'Wires of the lift', TOWER, t.lift_wires(4.17, 115.0), yaw=DOOR, ptype='USERDEFINED', otype='LIFTWIRE')
e = add('IfcElectricDistributionBoard', 'Switchgear, 30 kV', TOWER, t.switchgear(), z=2.0, yaw=DOOR, ptype='SWITCHBOARD')
e = add('IfcUnitaryControlElement', 'Control cabinet at the foot', TOWER, t.control_cabinet(), x=1.05 * math.cos(DOOR - .95) + 0, y=1.05 * math.sin(DOOR - .95), z=2.0, yaw=DOOR - .95 - math.pi / 2, ptype='CONTROLPANEL')

# ── Nacelle ───────────────────────────────────────────────────────────────────
nput = lambda cls, name, k, **kw: add(cls, name, NACELLE, k, yaw=FACE, **kw)
e = nput('IfcCovering', 'Housing of the nacelle', t.nacelle_shell(), ptype='CLADDING', desc='14 m long, 4.5 m wide and 4.5 m high'); common(e, 'Pset_CoveringCommon', Reference='HOUSING', Status='NEW', IsExternal=True)
nput('IfcBearing', 'Yaw bearing', t.yaw_ring(), ptype='USERDEFINED', otype='YAWBEARING')
e = nput('IfcMember', 'Bed plate', t.bedplate(), ptype='USERDEFINED', otype='BEDPLATE'); common(e, 'Pset_MemberCommon', Reference='BEDPLATE', Status='NEW', IsExternal=False, LoadBearing=True)
e = nput('IfcSlab', 'Floor of the nacelle', t.bed_floor(), ptype='FLOOR'); common(e, 'Pset_SlabCommon', Reference='DECK', Status='NEW', IsExternal=False, LoadBearing=False)
e = tilted(add('IfcMember', 'Main shaft', NACELLE, t.main_shaft(), ptype='USERDEFINED', otype='MAINSHAFT'), NACELLE); common(e, 'Pset_MemberCommon', Reference='SHAFT', Status='NEW', IsExternal=False, LoadBearing=True)
tilted(add('IfcBearing', 'Main bearings', NACELLE, t.shaft_bearing(1.88), ptype='USERDEFINED', otype='MAINBEARING'), NACELLE)
tilted(add('IfcMotorConnection', 'Gearbox', NACELLE, t.gearbox(), ptype='USERDEFINED', otype='GEARBOX'), NACELLE)
gen = tilted(add('IfcElectricGenerator', 'Generator', NACELLE, t.generator(), ptype='USERDEFINED', otype='WINDTURBINE GENERATOR'), NACELLE)
m.pset('Pset_ElectricGeneratorTypeCommon', [gen], {'MaximumPowerOutput': V('IfcPowerMeasure', MW * 1e6)}, 'generator')
FL = t.NZ0 + .545
nput('IfcTransformer', 'Converter', t.cabinets(3.4, 2.0, .6, 5), x=0, y=0, ptype='FREQUENCY').ObjectPlacement = E('IfcLocalPlacement', NACELLE.ObjectPlacement, m.AX(*(lambda x, y: (x * math.cos(FACE) - y * math.sin(FACE), x * math.sin(FACE) + y * math.cos(FACE)))(-9.75, 1.42), FL, FACE))
at = lambda x, y: (x * math.cos(FACE) - y * math.sin(FACE), x * math.sin(FACE) + y * math.cos(FACE))
x, y = at(-6.1, -1.60); trafo = add('IfcTransformer', 'Transformer to 30 kV', NACELLE, t.transformer(), x=x, y=y, z=FL, yaw=FACE, ptype='VOLTAGE')
m.pset('Pset_TransformerTypeCommon', [trafo], {'SecondaryVoltage': V('IfcElectricVoltageMeasure', 30000.0), 'PrimaryVoltage': V('IfcElectricVoltageMeasure', 690.0), 'MaximumApparentPower': V('IfcPowerMeasure', 7.6e6)}, 'transformer')
x, y = at(-2.9, 1.75); add('IfcUnitaryControlElement', 'Control cabinet in the nacelle', NACELLE, t.control_cabinet(), x=x, y=y, z=FL, yaw=FACE, ptype='CONTROLPANEL')
nput('IfcHeatExchanger', 'Cooler on the roof', t.cooler(), ptype='USERDEFINED', otype='RADIATOR')
nput('IfcTransportElement', 'Service crane', t.service_crane(), ptype='LIFTINGGEAR')
m.shared('yaw-motor', t.yaw_motor)
for i in range(6): a = math.radians((38, 90, 142, 218, 270, 322)[i]); x, y = at(1.05 * math.cos(a), 1.05 * math.sin(a)); add('IfcElectricMotor', f'Yaw drive {i + 1}', NACELLE, 'yaw-motor', x=x, y=y, yaw=FACE + a, ptype='INDUCTION')
ROOF = t.NZ1 - .08
for i, y0 in enumerate((-1.15, 1.15)):
    x, y = at(-7.05, y0); add('IfcSensor', ('Wind vane', 'Anemometer')[i], NACELLE, t.sensor_mast(i == 1), x=x, y=y, z=t.NZ1 - .01, yaw=FACE, ptype='WINDSENSOR')
    x, y = at(-6.0, y0 * 1.35); e = add('IfcAlarm', f'Red light for aircraft {i + 1}', NACELLE, m.shared('beacon', t.beacon), x=x, y=y, z=t.NZ1 - .01, ptype='LIGHT', desc='At night a red light on the highest fixed point tells aircraft about the obstacle')
    add('IfcLightFixture', f'Red lens of the light for aircraft {i + 1}', NACELLE, m.shared('beacon-lens', t.beacon_lens), x=x, y=y, z=t.NZ1 - .01, ptype='POINTSOURCE')

# ── Rotor ─────────────────────────────────────────────────────────────────────
rotor, kids = whole('IfcElementAssembly', 'Rotor of three blades', ROTOR, 'USERDEFINED', 'ROTOR')
e = tilted(add('IfcMember', 'Hub', ROTOR, t.hub(), kids, ptype='USERDEFINED', otype='HUB'), ROTOR); common(e, 'Pset_MemberCommon', Reference='HUB', Status='NEW', IsExternal=False, LoadBearing=True)
e = tilted(add('IfcCovering', 'Spinner', ROTOR, t.spinner(), kids, ptype='CLADDING'), ROTOR); common(e, 'Pset_CoveringCommon', Reference='SPINNER', Status='NEW', IsExternal=True)
m.shared('blade', t.blade); m.shared('pitch', t.pitch_ring)
for i in range(3):
    az = math.tau * i / 3
    e = tilted(add('IfcMember', f'Blade {i + 1}', ROTOR, 'blade', kids, ptype='USERDEFINED', otype='ROTORBLADE'), ROTOR, az); qto(e, 'Qto_MemberBaseQuantities', Length=RADIUS - t.R_ROOT); common(e, 'Pset_MemberCommon', Reference='BLADE-79.6', Status='NEW', IsExternal=True, LoadBearing=True)
    m.pset('IFCVO_Blade', [e], {'Length': V('IfcPositiveLengthMeasure', round(RADIUS - t.R_ROOT, 2)), 'RootDiameter': V('IfcPositiveLengthMeasure', 2.8), 'WidestChord': V('IfcPositiveLengthMeasure', 4.35), 'Twist': V('IfcPlaneAngleMeasure', round(math.radians(t.twist(1.9) - t.twist(81)), 4)), 'PrebendAtTip': V('IfcLengthMeasure', round(t.PREBEND, 2)), 'Inside': 'Not drawn: only the outer shape'}, e.Name)
    tilted(add('IfcBearing', f'Pitch bearing {i + 1}', ROTOR, 'pitch', kids, ptype='USERDEFINED', otype='PITCHBEARING'), ROTOR, az)
m.agg(rotor, kids)

# ── Crane pad, access track and the fill under them: nothing is dug, all of it lies on the slope ──────────
A = math.radians(-17); u = (math.cos(A), math.sin(A)); PC, PL, PW, Z0, FALL, UP = (29.0, -14.2), 40.0, 18.0, 2.35, .017, .125
PAD = affinity.translate(affinity.rotate(t.box(-PL / 2, -PW / 2, PL / 2, PW / 2), math.degrees(A), origin=(0, 0)), *PC)
W_, EE = ((PC[0] + d * PL / 2 * u[0], PC[1] + d * PL / 2 * u[1]) for d in (-1, 1))
bez = lambda P, n: [tuple(sum(math.comb(3, j) * (1 - q) ** (3 - j) * q ** j * P[j][d] for j in range(4)) for d in (0, 1)) for q in (i / n for i in range(n + 1))]
LINE = LineString([W_, EE, *bez([EE, (EE[0] + 16, EE[1] - .8), (97, -22.6), (121.5, -12.48)], 30)[1:]])
ROAD = LineString([(-6.4, 27.1), (14.1, 20.8), (92.1, -3.0), (243.5, -52.0)]); ROAD_W = 4.05
STREAM = LineString([(116, -29), (74, -36), (13, -61)])
END = LINE.length


def grade(s):
    """Height along the pad and the track: a fall of 1.7 % on the pad, then up to the road."""
    q = s - PL
    if q <= 0: return Z0 + FALL * s
    return Z0 + FALL * PL + (FALL * q + (UP - FALL) * q * q / 16 if q < 8 else FALL * 8 + (UP - FALL) * 4 + UP * (q - 8))


TRACK = LineString([LINE.interpolate(s) for s in [PL - 2 + i for i in range(int(END - PL + 2))] + [END]]).buffer(2.5, cap_style='flat', quad_segs=6)
at_road = ROAD.project(LINE.interpolate(END)); BELL = Polygon([LINE.interpolate(END - 15).coords[0], *(ROAD.interpolate(at_road + d).coords[0] for d in (-10, 9))]).buffer(.6)
PAVED = unary_union([PAD, TRACK, BELL]).buffer(5, quad_segs=5).buffer(-5, quad_segs=5).buffer(-.6).buffer(.6, quad_segs=3).difference(ROAD.buffer(ROAD_W, cap_style='flat')).simplify(.02)
PAVED = max(PAVED.geoms, key=lambda p: p.area) if PAVED.geom_type == 'MultiPolygon' else PAVED
EDGE = PAVED.exterior


def level(x, y):
    """Top of the crushed stone, never under the grass. By the road it comes onto the road."""
    p = Point(x, y); s = LINE.project(p); q = max(0.0, min(1.0, (13 - ROAD.distance(p)) / 5)) if s > PL + 40 else 0.0; q = q * q * (3 - 2 * q); g = max(G(x + a, y + b) for a, b in ((0, 0), (.8, 0), (-.8, 0), (0, .8), (0, -.8))) + .12
    return max(grade(s) * (1 - q) + g * q, g)


def bank(x, y):
    """The side of the fill, 1 in 1.25; once under the grass it goes down steeply, so that the foot is one clean line."""
    p = Point(x, y); q = nearest_points(EDGE, p)[0]; z, g = level(q.x, q.y) - p.distance(q) / 1.25, G(x, y); return z if z > g else g + 4 * (z - g)


# The map gives its grass away to whatever of a file lies within 0.6 m of it, and draws a kerb there. So the pad and the
# body of the fill stay well over the slope, and the thin sown layer that runs out into it is ground and not a building part.
T_, CLEAR = .30, .85
thin = lambda x, y: level(x, y) - T_ < G(x, y) + CLEAR

def cells(test, d=.5, reach=18):
    """A plane shape of small squares where the test holds, with the corners taken off."""
    x0, y0, x1, y1 = PAVED.buffer(reach).bounds; out = []
    for j in range(math.floor(y0 / d), math.ceil(y1 / d)):
        run = None
        for i in range(math.floor(x0 / d), math.ceil(x1 / d) + 1):
            x, y = (i + .5) * d, (j + .5) * d; ok = PAVED.distance(Point(x, y)) < reach and test(x, y)
            if ok and run is None: run = i
            if not ok and run is not None: out.append(t.box(run * d - .02, j * d - .02, i * d + .02, (j + 1) * d + .02)); run = None
    return unary_union(out).buffer(.8).buffer(-1.0).buffer(.5)


big = lambda q, a: unary_union([p.simplify(.06) for p in getattr(q, 'geoms', [q]) if p.area > a])
inside = lambda x, y: PAVED.contains(Point(x, y))
SOD = .15
body = lambda x, y: level(x, y) - T_ if inside(x, y) else bank(x, y) - SOD
fill = big(cells(lambda x, y: not inside(x, y) and bank(x, y) > G(x, y) - .7).difference(PAVED).difference(ROAD.buffer(ROAD_W + .3, cap_style='flat')), 6)
core = big(cells(lambda x, y: body(x, y) > G(x, y) + CLEAR), 6); core_in, core_out = core.intersection(PAVED), core.intersection(fill)
stone = ('gravel', 'gravel-2', 'gravel-3'); low = big(cells(lambda x, y: inside(x, y) and level(x, y) < G(x, y) + CLEAR), 6).intersection(PAVED); high = PAVED.difference(low); high = max(high.geoms, key=lambda p: p.area) if high.geom_type == 'MultiPolygon' else high; low = PAVED.difference(high)
k = Kit(); PAVE_M3 = t.mesh(k, high, 2.0, level, lambda x, y: min(level(x, y) - T_, G(x, y) - .25) if thin(x, y) else level(x, y) - T_, stone, 'gravel')
pave = add('IfcPavement', 'Crane pad and access track', SITE, k, ptype='FLEXIBLE', mat='gravel', desc='Crushed stone. The pad is 40 by 18 m, the track 5 m wide'); common(pave, 'Pset_PavementCommon', Reference='STONE-30', Status='NEW', NominalThickness=V('IfcNonNegativeLengthMeasure', T_))
qto(pave, 'Qto_PavementBaseQuantities', GrossArea=high.area, GrossVolume=PAVE_M3)
k = Kit(); t.mesh(k, low, 1.0, level, lambda x, y: min(level(x, y), G(x, y)) - .3, stone, 'gravel')
add('IfcGeographicElement', 'Crushed stone where the track meets the road', SITE, k, ptype='USERDEFINED', otype='CRUSHED STONE', mat='gravel')
k = Kit(); CORE_M3 = t.mesh(k, core_in, 2.0, lambda x, y: level(x, y) - T_, lambda x, y: G(x, y) - .3, 'soil') + t.mesh(k, core_out, 1.0, lambda x, y: bank(x, y) - SOD, lambda x, y: G(x, y) - .3, 'soil')
e = add('IfcEarthworksFill', 'Fill under the pad and the track', SITE, k, ptype='EMBANKMENT', desc='Banks of 1 in 1.25'); qto(e, 'IFCVO_Quantities', NetVolume=CORE_M3)
k = Kit(); t.mesh(k, fill, 1.0, lambda x, y: bank(x, y) - .02, lambda x, y: bank(x, y) - SOD if bank(x, y) - SOD > G(x, y) + CLEAR else min(G(x, y), bank(x, y)) - .3, ('slope', 'slope-2', 'slope-3'), 'soil')
add('IfcGeographicElement', 'Sown topsoil on the banks', SITE, k, ptype='TERRAIN', mat='slope')
# Crushed stone round the foot of the tower, on the slope as it is, and a way to the pad
ring = t.circle(5.3, 48).union(affinity.rotate(t.box(0, -1.6, 14, 1.6), math.degrees(DOOR), origin=(0, 0))).difference(t.circle(t.P_R + .02, 72)).difference(PAVED.buffer(-.05))
ring = max(ring.geoms, key=lambda p: p.area) if ring.geom_type == 'MultiPolygon' else ring


def walk(x, y): d = max(0.0, min(1.0, PAVED.distance(Point(x, y)) / 4)); d = d * d * (3 - 2 * d); return apron_z(x, y) * d + max(level(x, y), apron_z(x, y)) * (1 - d)


def under(x, y):
    """Down to the concrete near the tower and not into it: a cut then shows stone there, and no gap."""
    r = math.hypot(x, y)
    if r < 5.35: return -.41 - .533 * (r - t.P_R) if r < t.P_R + .15 else -.49 + (t.F_BASE + t.F_EDGE + .50) * (r - t.P_R - .15) / (t.F_R - t.P_R - .15)
    return min(walk(x, y), G(x, y)) - .25


for side, y0, y1 in (('north', 0, 20), ('south', -20, 0)):                # two bodies: each is one outline where a plane cuts them
    k = Kit(); t.mesh(k, ring.intersection(affinity.rotate(t.box(-20, y0, 30, y1), math.degrees(DOOR), origin=(0, 0))), 1.0, walk, under, ('gravel', 'gravel-2', 'gravel-3'), 'gravel')
    add('IfcGeographicElement', f'Crushed stone round the tower, {side} half', SITE, k, ptype='USERDEFINED', otype='CRUSHED STONE', mat='gravel')

# ── Properties of the whole ───────────────────────────────────────────────────
L_ = lambda v: V('IfcPositiveLengthMeasure', v)
m.pset('IFCVO_WindTurbine', [m.facility], {'HubHeight': L_(HUB), 'RotorDiameter': L_(2 * RADIUS), 'TipHeight': L_(HUB + RADIUS), 'SweptArea': V('IfcAreaMeasure', round(math.pi * RADIUS ** 2, 1)), 'RatedPower': V('IfcPowerMeasure', MW * 1e6),
       'NumberOfBlades': 3, 'BladeLength': L_(round(RADIUS - t.R_ROOT, 2)), 'ShaftTilt': V('IfcPlaneAngleMeasure', round(TILT, 5)), 'TowerDiameterAtFoot': L_(2 * t.radius(0)), 'TowerDiameterAtTop': L_(round(2 * t.radius(t.TOP), 2)),
       'Facing': 'South-west by west (240 degrees), as the map turns the old ones: not wind data', 'Assumed': 'All measures. Hub, rotor and rated power are of the size of turbines sold today'}, 'facility')
m.pset('IFCVO_NotChecked', [m.facility], {'Wind': 'No wind data, no energy yield', 'Structure': 'No loads, no fatigue, no soil survey', 'Reinforcement': 'Only a hint: some bars of an assumed cage', 'Distances': 'No check against the road, the old turbines, houses or protected ground', 'Track': 'Slope and curves not checked against any transport', 'Grid': 'No connection designed'}, 'facility')
for (name, props), els in COMMON.items():
    props = dict(props); st = props.pop('Status', None); props = {k_: E('IfcIdentifier', v) if k_ == 'Reference' else v for k_, v in props.items()}
    val = lambda v: v if hasattr(v, 'is_a') else V('IfcBoolean', v) if isinstance(v, bool) else V('IfcPositiveLengthMeasure', v)
    ps = [E('IfcPropertySingleValue', k_, None, val(v), None) for k_, v in props.items()]
    if st: ps.append(E('IfcPropertyEnumeratedValue', 'Status', None, [V('IfcLabel', st)], None))
    key = f'{name}/{els[0].Name}'; s = E('IfcPropertySet', m.gid('pset/' + key), m.OH, name, None, ps); E('IfcRelDefinesByProperties', m.gid('rel/' + key), m.OH, None, None, els, s)

PROV = {'Invented': 'The whole turbine, its foundation, the crane pad and the track. No maker, no model, no project', 'NotForBuilding': 'No calculation of any kind behind it',
        'GroundFrom': 'Instituto Geografico Nacional (Spain), CC BY 4.0, as the map of the viewer draws it', 'Mapped': 'Road, stream and old turbines round it: OpenStreetMap contributors (ODbL)'}


def write(model, out):
    model.write(out, PROV)
    for rel in model.f.by_type('IfcRelDefinesByType'):                   # a kind of our own has its name on the type as well
        kind = rel.RelatingType
        if getattr(kind, 'PredefinedType', None) == 'USERDEFINED': kind.ElementType = rel.RelatedObjects[0].ObjectType
    model.f.write(out)


write(m, OUT)
c = m.f.by_type('IfcMapConversion')[0]
print(f'position {c.Eastings} {c.Northings} {c.OrthogonalHeight}, footing {FOOT_M3:.0f} m3, tower steel {TOWER_KG / 1000:.0f} t, pad and track {PAVED.area:.0f} m2, track {END - PL:.0f} m, end {grade(END):.2f} against {G(*LINE.coords[-1]):.2f}, fill {CORE_M3:.0f} m3, foot of the fill {fill.distance(STREAM):.1f} m from the stream, steps {RISE:.3f}')

# ── Beside it, for scale: a turbine of the size of the old ones and a person ─────────────────
PEOPLE = {'jacket': ('Jacket', 'Textile', (.90, .70, .10), 0), 'trousers': ('Trousers', 'Textile', (.16, .20, .30), 0), 'boots': ('Boots', 'Leather', (.12, .10, .09), 0), 'skin': ('Skin', 'Skin', (.72, .53, .42), 0), 'band': ('White', 'Plastic', (.93, .93, .91), 0)}


def beside(key, title, long_name, name, otype):
    x = Model(key, title, 'For scale only, invented. ' + NOTE, place=PLACE, yaw=0.0, ground=H0, materials={**{q: MATS[q] for q in ('tower', 'blade', 'white', 'dark', 'steel', 'concrete')}, **PEOPLE}, zone=30,
              site='Sierra del Perdon, Navarre', facility=name, facility_class='IfcFacility', long_name=long_name)
    x.facility.ObjectType = otype; p = x.storey('For scale', 0.0, 'Drawn only to compare sizes'); p.PredefinedType, p.UsageType = 'ABOVEGROUND', 'VERTICAL'; return x, p


R_OLD, H_OLD, ASIDE = 19.5, 40.0, 112.0
px, py = ASIDE * math.cos(FACE + math.pi / 2), ASIDE * math.sin(FACE + math.pi / 2)     # in the plane of the new rotor, clear of it
b, w = beside('wind-turbine-old-size', 'A wind turbine of the size of the old ones (demo)', 'Turbine of the nineteen nineties, for scale (demo)', 'Turbine of the size of the old ones (for scale)', 'WINDTURBINE')
b.add('IfcFooting', 'Top of the footing', w, Kit().lathe('concrete', [(1.7, -.4), (1.7, .12)], 40, cap='tb'), x=px, y=py, ptype='PAD_FOOTING')
b.add('IfcColumn', 'Tower', w, Kit().lathe('tower', [(1.10, .12), (1.10, 2.0), (.65, H_OLD - .95)], 48, cap='tb').box('dark', 1.06, -.36, .9, 1.115, .36, 2.8), x=px, y=py, yaw=FACE + 2.2, ptype='COLUMN')
b.add('IfcCovering', 'Housing of the nacelle', w, t.turn(Kit(), 'white', [(-4.6, .02), (-4.6, .80), (-4.3, .98), (.6, .98), (1.0, .75), (1.0, .02)], 28), x=px, y=py, z=H_OLD, yaw=FACE, ptype='CLADDING')
fx, fy = px + 1.75 * math.cos(FACE), py + 1.75 * math.sin(FACE)
b.add('IfcMember', 'Hub', w, t.turn(Kit(), 'white', [(-.75, .02), (-.75, .62), (.2, .78), (.75, .55), (1.05, .02)], 28), x=fx, y=fy, z=H_OLD, yaw=FACE, ptype='USERDEFINED', otype='HUB')
b.shared('old-blade', t.old_blade)
for i in range(3):
    az = math.tau * i / 3; e = b.add('IfcMember', f'Blade {i + 1}', w, 'old-blade', ptype='USERDEFINED', otype='ROTORBLADE')
    e.ObjectPlacement = b.E('IfcLocalPlacement', w.ObjectPlacement, b.E('IfcAxis2Placement3D', b.P(fx, fy, H_OLD), b.D(-math.sin(az) * math.sin(FACE), math.sin(az) * math.cos(FACE), math.cos(az)), b.D(math.cos(FACE), math.sin(FACE), 0)))
b.pset('IFCVO_WindTurbine', [b.facility], {'HubHeight': b.E('IfcPositiveLengthMeasure', H_OLD), 'RotorDiameter': b.E('IfcPositiveLengthMeasure', 2 * R_OLD), 'TipHeight': b.E('IfcPositiveLengthMeasure', H_OLD + R_OLD), 'SweptArea': b.E('IfcAreaMeasure', round(math.pi * R_OLD ** 2, 1)), 'RatedPower': b.E('IfcPowerMeasure', 5e5)}, 'facility')
write(b, OUT.replace('-navarre.ifc', '-old-size.ifc'))
b, w = beside('wind-turbine-person', 'A person 1.75 m tall, for scale (demo)', 'A person, for scale (demo)', 'A person (for scale)', None)
at = lambda x, y: (x * math.cos(DOOR) - y * math.sin(DOOR), x * math.sin(DOOR) + y * math.cos(DOOR)); x, y = at(7.4, -1.0)
b.add('IfcBuildingElementProxy', 'A person 1.75 m tall', w, t.person(), x=x, y=y, z=walk(x, y), yaw=DOOR + math.radians(150), ptype='USERDEFINED', otype='SCALE FIGURE')
write(b, OUT.replace('-navarre.ifc', '-person.ifc'))
