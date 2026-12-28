#!/usr/bin/env python3
"""An invented steel footbridge over the Kamo River in Kyoto, between Sanjo and Shijo, as IFC4X3.

    python scripts/samples/build-kyoto-footbridge.py [out.ifc] [--by-part]     (needs ifcopenshell >= 0.8 and shapely)

Beside it, in <out>-clearance.ifc, the room that has to stay free under it (IfcVirtualElement).

--by-part paints every element in the colour of its IfcBridgePart, for the picture that explains
the parts. Same shapes, ids and places; that file is not published.

WHAT IS MAPPED: the river, its two banks, the stream and the paths beside it, the little park where
the bridge lands and the street on the other side (OpenStreetMap, ODbL); the level of both banks,
of the paths and of the water (GSI Japan, DEM5A laser survey, read at the axis).

WHAT IS NOT: the bridge. Spans, sections, piles, ramps, lamps are typical sizes chosen for a demo.
It is not the design announced and withdrawn in the 1990s, nor any built bridge. Nothing here was
calculated: no loads, no vibration, no flood clearance, no scour, no ground survey.

Frame: x along the bridge towards the east bank, y towards the north, z = 0 at 38.5 m over Tokyo
Peil, the level of the park on the west bank. Same input, same bytes: ids come from names.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ifc_model import Model, offset
from mesh_kit import Kit, _ears
from road_kit import _rnd, masonry

args = [a for a in sys.argv[1:] if not a.startswith('--')]
BY_PART = '--by-part' in sys.argv
OUT = args[0] if args else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/models/kyoto-footbridge/kyoto-footbridge.ifc')

# ── Place ─────────────────────────────────────────────────────────────────────
MID = offset(35.0062, 135.7717, 2.0, 10.6)   # middle of the river span
YAW = -0.0397                                # square to the river
H0 = 38.5

# ── The bridge, metres (assumptions, all of them) ─────────────────────────────
HALF, PIER = 34.0, 16.0                      # 18 + 32 + 18
END_Z, RISE = 1.5, 0.85                      # deck over the park; a parabola that starts at 1 in 20
BOARD, STRING = 0.045, 0.08
EDGE, BULGE = 1.87, 0.95                     # half the deck; the refuges over the piers
D_MID, D_PIER = 0.65, 1.15
GY, BF, TF, TW = 1.15, 0.36, 0.025, 0.014
BEAR, PLINTH = 0.14, 0.10
RAIL_H = 1.4
ENDS = {1: dict(name='East', foot=0.3, left=-2.2, right=2.2, out=37.1), -1: dict(name='West', foot=0.0, left=-3.9, right=2.2, out=36.4)}
WATER, BED = 34.0 - H0, 33.0 - H0            # laser survey beside the water; the bed is an assumption

zt = lambda s: END_Z + RISE * (1 - (s / HALF) ** 2)                  # top of the boards
ts = lambda s: zt(s) - BOARD - STRING                                # top of the steel
depth = lambda s: D_MID + (D_PIER - D_MID) * ((abs(s) / PIER) ** 2 if abs(s) < PIER else ((HALF - abs(s)) / (HALF - PIER)) ** 2)
half = lambda s: EDGE + (BULGE * math.cos(math.pi * (abs(s) - PIER) / 9) ** 2 if abs(abs(s) - PIER) < 4.5 else 0.0)
CAP_TOP = ts(PIER) - depth(PIER) - BEAR - PLINTH
SEAT = ts(33.4) - depth(33.4) - BEAR - PLINTH

MATS = {
    'steel': ('Weathering steel, russet', 'Steel', (.47, .34, .27), 0),
    'steel-dark': ('Painted steel, dark bronze', 'Steel', (.33, .295, .26), 0),
    'galv': ('Galvanised steel', 'Steel', (.52, .53, .53), 0),
    'stainless': ('Stainless steel', 'Steel', (.70, .70, .69), 0),
    'board-a': ('Hardwood board', 'Wood', (.60, .455, .32), 0),
    'board-b': ('Hardwood board, light', 'Wood', (.655, .51, .37), 0),
    'board-c': ('Hardwood board, dark', 'Wood', (.545, .40, .275), 0),
    'handrail': ('Hardwood handrail', 'Wood', (.50, .32, .19), 0),
    'granite-a': ('Granite, grey', 'Stone', (.63, .615, .58), 0),
    'granite-b': ('Granite, light', 'Stone', (.70, .68, .64), 0),
    'granite-c': ('Granite, warm', 'Stone', (.60, .565, .51), 0),
    'mortar': ('Mortar', 'Mortar', (.43, .42, .40), 0),
    'concrete': ('Reinforced concrete, cast in place', 'Concrete', (.62, .61, .585), 0),
    'concrete-pile': ('Reinforced concrete, bored', 'Concrete', (.55, .545, .53), 0),
    'rebar': ('Reinforcing steel', 'Steel', (.47, .30, .21), 0),
    'rubber': ('Elastomer', 'Rubber', (.09, .09, .095), 0),
    'lamp': ('Frosted glass, lit', 'Glass', (1.0, .90, .70), 0),
    'lamp-line': ('Opal strip under the handrail, lit', 'Plastic', (.98, .84, .62), 0),
    'clearance': ('Clearance, not a thing', 'Not a material', (.25, .62, .86), .78),
}
PART_RGB = {'Foundations': (.55, .36, .24), 'West abutment': (.86, .62, .22), 'East abutment': (.86, .62, .22), 'West pier': (.20, .56, .52), 'East pier': (.20, .56, .52), 'Superstructure': (.72, .24, .20), 'Deck': (.25, .42, .70)}

NOTE = ('Demo model by IFC Viewer Online: an invented footbridge at a public place. It is not a project, not the bridge announced and withdrawn in the 1990s, '
        'and not a structural design. River, banks and paths: (c) OpenStreetMap contributors (ODbL). Levels of the banks: GSI Japan, DEM5A.')
m = Model('kyoto-footbridge', 'A footbridge over the Kamo River (demo)', NOTE, place=MID, yaw=YAW, ground=H0, materials=MATS,
          site='River bank between Sanjo and Shijo, Kyoto', facility='Footbridge over the Kamo River (invented)', facility_class='IfcBridge', long_name='Kamo River footbridge, Kyoto (demo)')
E = m.E


def zone6(lat, lon):
    """JGD2011 / Japan Plane Rectangular CS VI (EPSG:6674), east and north: Gauss-Krueger by Krueger's n-series."""
    a, f, k0, p0, l0 = 6378137.0, 1 / 298.257222101, 0.9999, math.radians(36), math.radians(136)
    n = f / (2 - f); A = a / (1 + n) * (1 + n * n / 4 + n ** 4 / 64)
    al = (n / 2 - 2 * n * n / 3 + 5 * n ** 3 / 16, 13 * n * n / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240)
    e = 2 * math.sqrt(n) / (1 + n)
    chi = lambda p: math.sinh(math.atanh(math.sin(p)) - e * math.atanh(e * math.sin(p)))
    t = chi(math.radians(lat)); l = math.radians(lon) - l0
    x, y = math.atan2(t, math.cos(l)), math.atanh(math.sin(l) / math.sqrt(1 + t * t))
    S0 = math.atan(chi(p0)); S0 += sum(c * math.sin(2 * (j + 1) * S0) for j, c in enumerate(al))
    return (k0 * A * (y + sum(c * math.cos(2 * (j + 1) * x) * math.sinh(2 * (j + 1) * y) for j, c in enumerate(al))),
            k0 * A * (x + sum(c * math.sin(2 * (j + 1) * x) * math.cosh(2 * (j + 1) * y) for j, c in enumerate(al)) - S0))


(e0, n0), (e1, n1) = zone6(*MID), zone6(*offset(*MID, 200 * math.cos(YAW), 200 * math.sin(YAW)))


def place_it(model):
    crs, conv = model.f.by_type('IfcProjectedCRS')[0], model.f.by_type('IfcMapConversion')[0]; t = math.atan2(n1 - n0, e1 - e0)
    crs.Name, crs.Description, crs.GeodeticDatum, crs.VerticalDatum = 'EPSG:6674', 'JGD2011 / Japan Plane Rectangular CS VI', 'JGD2011', 'TP (Tokyo Peil)'
    conv.Eastings, conv.Northings, conv.XAxisAbscissa, conv.XAxisOrdinate = round(e0, 3), round(n0, 3), round(math.cos(t), 6), round(math.sin(t), 6)


place_it(m)
KG = E('IfcSIUnit', UnitType='MASSUNIT', Prefix='KILO', Name='GRAM')
m.project.UnitsInContext.Units = tuple(m.project.UnitsInContext.Units) + (KG,)

# ── The parts of the bridge ───────────────────────────────────────────────────
m.facility.PredefinedType = 'GIRDER'


def part(name, kind, usage, desc):
    p = m.storey(name, 0.0, desc); p.PredefinedType, p.UsageType = kind, usage
    return p


FOUND = part('Foundations', 'FOUNDATION', 'VERTICAL', 'Bored piles and pile caps under the two piers and the two abutments')
ABUT = {-1: part('West abutment', 'ABUTMENT', 'LONGITUDINAL', 'Seat of the west end, its platform, steps and folded ramp in the park'),
        1: part('East abutment', 'ABUTMENT', 'LONGITUDINAL', 'Seat of the east end, its platform, steps and straight ramp along the river wall')}
PIERS = {-1: part('West pier', 'PIER', 'LONGITUDINAL', 'Stem with cutwaters, cap and bearings'), 1: part('East pier', 'PIER', 'LONGITUDINAL', 'Stem with cutwaters, cap and bearings')}
SUPER = part('Superstructure', 'SUPERSTRUCTURE', 'LONGITUDINAL', 'Two haunched steel girders, cross beams, brackets and bracing')
DECK = part('Deck', 'DECK', 'LONGITUDINAL', 'Stringers, boards, railings, joints and lamps')

# ── Quantities and property sets ──────────────────────────────────────────────
STEEL, CONCRETE = 7850.0, 2500.0
V = lambda cls, v: E(cls, v)


def volume(k):
    """Of a kit of closed solids that do not overlap."""
    v = 0.0
    for me in k.m.values():
        for a, b, c in me.f:
            (x1, y1, z1), (x2, y2, z2), (x3, y3, z3) = me.v[a], me.v[b], me.v[c]
            v += x1 * (y2 * z3 - y3 * z2) - y1 * (x2 * z3 - x3 * z2) + z1 * (x2 * y3 - x3 * y2)
    return v / 6


def qto(e, name, **q):
    kinds = {'Length': 'Length', 'Width': 'Length', 'Height': 'Length', 'Depth': 'Length', 'Perimeter': 'Length', 'Weight': 'Weight'}
    out = []
    for k, v in q.items():
        kind = 'Volume' if 'Volume' in k else 'Weight' if 'Weight' in k else 'Area' if 'Area' in k else 'Count' if k == 'Count' else kinds[k]
        out.append(E('IfcQuantity' + kind, k, None, KG if kind == 'Weight' else None, int(v) if kind == 'Count' else round(float(v), 4)))
    s = E('IfcElementQuantity', m.gid('qto/' + e.Name), m.OH, name, None, None, out)
    E('IfcRelDefinesByProperties', m.gid('rel/qto/' + e.Name), m.OH, None, None, [e], s)


COMMON = {}                                     # one property set per class and values, shared by all that have them


def common(e, name, **props):
    COMMON.setdefault((name, tuple(props.items())), []).append(e)


def add(cls, name, where, k, group=None, **more):
    """`group`: (parent, ...) of an aggregate; then the part hangs from it, not from the bridge part."""
    e = m.add(cls, name, where, k, **more)
    if group is not None: m.contained[where].remove(e); group.append(e)
    return e


def whole(cls, name, where, ptype, kids):
    p = E(cls, m.gid(f'{cls}/{name}'), m.OH, name, None, None, E('IfcLocalPlacement', where.ObjectPlacement, m.AX()))
    p.PredefinedType = ptype
    m.contained.setdefault(where, []).append(p); m.everything.append(p); m.by_class.setdefault(cls, []).append(p)
    return p, kids


# ── Shapes along the bridge ───────────────────────────────────────────────────
def steps(a, b, d):
    n = max(1, math.ceil((b - a) / d - 1e-6)); return [a + (b - a) * i / n for i in range(n + 1)]


def loft(k, mat, ss, section):
    """Closed (y, z) outlines at each station, counter-clockwise, joined and capped."""
    me = k[mat]; R = [[(s, y, z) for y, z in section(s)] for s in ss]
    for A, B in zip(R, R[1:]):
        for i in range(len(A)): j = (i + 1) % len(A); me.face(A[i], A[j], B[j], B[i])
    flat = section(ss[0]); tr = _ears(flat)
    for t3 in tr: me.face(*(R[-1][i] for i in t3)); me.face(*(R[0][i] for i in reversed(t3)))
    return k


rect = lambda y0, y1, z0, z1: [(y0, z0), (y1, z0), (y1, z1), (y0, z1)]


def hexa(k, mat, A, B):
    """A block between two quads of matching corners: A is seen clockwise from its own end."""
    me = k[mat]; me.face(*A[::-1]); me.face(*B)
    for i in range(4): j = (i + 1) % 4; me.face(A[i], A[j], B[j], B[i])


def bolt(k, mat, x, y, z, axis, sign, r=0.017, h=0.014):
    """A hexagon head on a face looking along axis."""
    me = k[mat]; c = [(r * math.cos(math.pi * i / 3), r * math.sin(math.pi * i / 3)) for i in range(6)]
    if axis == 'y': at = lambda a, b, o: (x - sign * a, y + sign * o, z + b)
    else: at = lambda a, b, o: (x + a, y + sign * b, z + sign * o)
    me.face(*[at(a, b, h) for a, b in c]); me.face(*[at(a, b, 0) for a, b in c][::-1])
    for (a, b), (p, q) in zip(c, c[1:] + c[:1]): me.face(at(a, b, 0), at(p, q, 0), at(p, q, h), at(a, b, h))


# ── Superstructure ────────────────────────────────────────────────────────────
CUTS = [-33.75, -23.0, -9.0, 9.0, 23.0, 33.75]
FRAMES = [2.0 * i for i in range(-16, 17)] + [-33.4, 33.4]
FRAMES.sort()
steel_kg = 0.0


def steelwork(e, k, qset, length, area=None, **pr):
    global steel_kg
    v = volume(k); steel_kg += v * STEEL
    qto(e, qset, Length=length, **({'CrossSectionArea': area} if area else {}), NetVolume=v, NetWeight=v * STEEL)
    return v


for side, tag in ((1, 'north'), (-1, 'south')):
    for i, (a, b) in enumerate(zip(CUTS, CUTS[1:])):
        k, y, ss = Kit(), side * GY, steps(a + (0.004 if i else 0), b - (0.004 if i < 4 else 0), 0.5)
        loft(k, 'steel', ss, lambda s: rect(y - BF / 2, y + BF / 2, ts(s) - TF, ts(s)))
        loft(k, 'steel', ss, lambda s: rect(y - BF / 2 - .02, y + BF / 2 + .02, ts(s) - depth(s), ts(s) - depth(s) + TF + .005))
        loft(k, 'steel', ss, lambda s: rect(y - TW / 2, y + TW / 2, ts(s) - depth(s) + TF + .005, ts(s) - TF))
        for s in FRAMES:
            if not a < s < b: continue
            twin = (-.09, .09) if abs(abs(s) - PIER) < .1 or abs(s) > 33 else (0,)
            for d in twin:
                for o in (1, -1):
                    lo, hi = y + o * TW / 2, y + o * (BF / 2 - .012)
                    zb, zu = ts(s + d) - depth(s + d) + TF + .005, ts(s + d) - TF
                    k.box('steel', s + d - .007, min(lo, hi), zb, s + d + .007, max(lo, hi), zu)
        g = add('IfcBeam', f'Girder {tag}, segment {i + 1}', SUPER, k, ptype='GIRDER_SEGMENT')
        mid = (a + b) / 2
        steelwork(g, k, 'Qto_BeamBaseQuantities', b - a, 2 * BF * TF + .04 * TF + TW * (depth(mid) - 2 * TF))
        common(g, 'Pset_BeamCommon', Reference='G-HAUNCHED', Status='NEW', Span=32.0 if i == 2 else 18.0, IsExternal=True, LoadBearing=True)
    for s in CUTS[1:-1]:                                                 # bolted splices
        k, b, y = Kit(), Kit(), side * GY
        zl, zh = ts(s) - depth(s) + .07, ts(s) - .06
        for o in (1, -1):
            f0, f1 = sorted((y + o * TW / 2, y + o * (TW / 2 + .012))); k.box('steel', s - .24, f0, zl, s + .24, f1, zh)
            n = max(3, round((zh - zl) / .11))
            for r in range(n):
                for x in (-.18, -.09, .09, .18): bolt(b, 'galv', s + x, y + o * (TW / 2 + .012), zl + .05 + (zh - zl - .1) * r / (n - 1), 'y', o)
        for base, sign in ((ts(s) - depth(s), -1),):
            loft(k, 'steel', steps(s - .32, s + .32, .16), lambda q: rect(y - .19, y + .19, ts(q) - depth(q) - .014, ts(q) - depth(q)))
            for x in (-.26, -.18, -.1, .1, .18, .26):
                for v in (-.13, .13): bolt(b, 'galv', s + x, y + v, ts(s + x) - depth(s + x) - .014, 'z', -1)
        p = add('IfcPlate', f'Splice {tag}, {s:+.0f}', SUPER, k, ptype='SPLICE_PLATE'); v = volume(k); steel_kg += v * STEEL
        qto(p, 'Qto_PlateBaseQuantities', NetVolume=v, NetWeight=v * STEEL); common(p, 'Pset_PlateCommon', Status='NEW', IsExternal=True, LoadBearing=True)
        add('IfcMechanicalFastener', f'Bolts of splice {tag}, {s:+.0f}', SUPER, b, ptype='BOLT', NominalDiameter=.02, NominalLength=.08)


def cross(h, tf=.014):
    def build():
        k = Kit(); w = GY - TW / 2
        k.box('steel', -.09, -w, -tf - .03, .09, w, -.03); k.box('steel', -.09, -w, -h, .09, w, -h + tf); k.box('steel', -.005, -w, -h + tf, .005, w, -tf - .03)
        if h > .6:
            for y in (-.5, .5): k.box('steel', -.08, y - .006, -h + tf, -.005, y + .006, -tf - .03); k.box('steel', .005, y - .006, -h + tf, .08, y + .006, -tf - .03)
        return k
    return build


for s in FRAMES:
    pier = abs(abs(s) - PIER) < .1; key = 'cross-deep' if pier else 'cross'; h = .92 if pier else .36
    kit = cross(h)(); e = add('IfcBeam', f'Cross beam {s:+.1f}', SUPER, m.shared(key, cross(h)), x=s, z=ts(s), ptype='DIAPHRAGM')
    steelwork(e, kit, 'Qto_BeamBaseQuantities', 2 * GY)
    common(e, 'Pset_BeamCommon', Reference='CB-DEEP' if pier else 'CB', Status='NEW', Span=2 * GY, IsExternal=True, LoadBearing=True)
    for o, tag in ((1, 'north'), (-1, 'south')):
        k = Kit(); y0, y1 = GY + TW / 2, half(s) - .03; z = ts(s)
        P = lambda *p: [(o * y, q) for y, q in p][::o]
        k.prism('steel', P((y0, z - .36), (y1, z - .13), (y1, z - .012), (y0, z - .012)), 'x', s - .006, s + .006)
        k.prism('steel', P((y0, z - .012), (y1, z - .012), (y1, z), (y0 + BF / 2, z), (y0 + BF / 2, z - .001), (y0, z - .001)), 'x', s - .05, s + .05)
        k.prism('steel', P((y0, z - .372), (y1, z - .142), (y1, z - .13), (y0, z - .36)), 'x', s - .05, s + .05)
        e = add('IfcMember', f'Bracket {tag} {s:+.1f}', SUPER, k, ptype='MEMBER'); steelwork(e, k, 'Qto_MemberBaseQuantities', y1 - y0)
        common(e, 'Pset_MemberCommon', Reference='BR', Status='NEW', IsExternal=True, LoadBearing=True)

for i, a in enumerate(range(-32, 32, 4)):
    k = Kit(); b = a + 4; w = GY - .06
    for o in (1, -1): k.tube('steel', [(a + .12, -o * w, ts(a + .12) - .42 + (.0 if o > 0 else .085)), (b - .12, o * w, ts(b - .12) - .42 + (.0 if o > 0 else .085))], .036, n=10)
    e = add('IfcMember', f'Wind bracing {i + 1}', SUPER, k, ptype='BRACE'); steelwork(e, k, 'Qto_MemberBaseQuantities', 2 * math.hypot(3.76, 2 * w))
    common(e, 'Pset_MemberCommon', Reference='WB', Status='NEW', IsExternal=True, LoadBearing=True)

for i, (a, b) in enumerate(zip(CUTS, CUTS[1:])):
    for o, tag in ((1, 'north'), (-1, 'south')):
        k = Kit(); ss = steps(a, b, .5)
        put = lambda s, y0, y1, z0, z1: rect(*sorted((o * y0, o * y1)), z0, z1)
        loft(k, 'steel-dark', ss, lambda s: put(s, half(s) - .018, half(s), zt(s) - .27, zt(s) + .035))
        loft(k, 'steel-dark', ss, lambda s: put(s, half(s) - .10, half(s) - .018, zt(s) - .27, zt(s) - .255))
        e = add('IfcBeam', f'Edge beam {tag} {i + 1}', SUPER, k, ptype='EDGEBEAM'); steelwork(e, k, 'Qto_BeamBaseQuantities', b - a, .0068)
        common(e, 'Pset_BeamCommon', Reference='EB', Status='NEW', Span=2.0, IsExternal=True, LoadBearing=True)

# ── Deck ──────────────────────────────────────────────────────────────────────
lines = [(y, a, b, i) for i, (a, b) in enumerate(zip(CUTS, CUTS[1:])) for y in (-1.6, -.96, -.32, .32, .96, 1.6)]
lines += [(o * 2.2, c - 2.6, c + 2.6, 0) for c in (-PIER, PIER) for o in (-1, 1)]
for n, (y, a, b, i) in enumerate(lines):
    k = Kit(); loft(k, 'galv', steps(a, b, 1.0), lambda s: rect(y - .03, y + .03, zt(s) - BOARD - .012, zt(s) - BOARD))
    loft(k, 'galv', steps(a, b, 1.0), lambda s: rect(y - .008, y + .008, zt(s) - BOARD - STRING, zt(s) - BOARD - .012))
    e = add('IfcMember', f'Stringer {n + 1}', DECK, k, ptype='STRINGER'); steelwork(e, k, 'Qto_MemberBaseQuantities', b - a, .00181)
    common(e, 'Pset_MemberCommon', Reference='STR', Status='NEW', Span=2.0, IsExternal=True, LoadBearing=True)

N_PANEL, N_BOARD, D0 = 34, 13, 33.70
pw = 2 * D0 / N_PANEL; bw = pw / N_BOARD
deck_m2 = 0.0
for p in range(N_PANEL):
    k, area = Kit(), 0.0
    for j in range(N_BOARD):
        a = -D0 + p * pw + j * bw + .004; b = a + bw - .008; c = min(half(a), half(b)) - .024; w = .005
        q = _rnd(p, j, 5); mat = 'board-a' if q < .5 else 'board-b' if q < .78 else 'board-c'
        k.prism(mat, [(a, zt(a) - BOARD), (b, zt(b) - BOARD), (b, zt(b) - w), (b - w, zt(b)), (a + w, zt(a)), (a, zt(a) - w)], 'y', -c, c)
        area += 2 * c * bw
    e = add('IfcSlab', f'Deck panel {p + 1}', DECK, k, ptype='WEARING'); deck_m2 += area
    qto(e, 'Qto_SlabBaseQuantities', Width=BOARD, Length=pw, GrossArea=area, NetVolume=volume(k))
    common(e, 'Pset_SlabCommon', Reference='BOARDS-145x45', Status='NEW', Combustible=True, IsExternal=True, LoadBearing=False)


# ── Railings ──────────────────────────────────────────────────────────────────
class Way:
    """A polyline in space by its length; the outside is on the left of its way."""
    def __init__(self, pts):
        self.p = pts; self.t = [0.0]
        for a, b in zip(pts, pts[1:]): self.t.append(self.t[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
        self.L = self.t[-1]

    def at(self, t):
        t = min(max(t, 0), self.L); i = next((j for j in range(len(self.t) - 1) if t <= self.t[j + 1] + 1e-9), len(self.t) - 2)
        a, b, d = self.p[i], self.p[i + 1], self.t[i + 1] - self.t[i] or 1; q = (t - self.t[i]) / d
        return [a[c] + (b[c] - a[c]) * q for c in range(3)], ((b[0] - a[0]) / d, (b[1] - a[1]) / d)

    def block(self, k, mat, t0, t1, in0, in1, h0, h1):
        """Along t0..t1, from in0 to in1 across (left is +), h0..h1 over the line."""
        def c(t, o, h): (x, y, z), (dx, dy) = self.at(t); return (x - dy * o, y + dx * o, z + h)
        A = [c(t0, in0, h0), c(t0, in0, h1), c(t0, in1, h1), c(t0, in1, h0)]; B = [c(t1, in0, h0), c(t1, in0, h1), c(t1, in1, h1), c(t1, in1, h0)]
        hexa(k, mat, A[::-1], B[::-1]) if in0 < in1 else hexa(k, mat, A, B)

    def line(self, o, h, d=.5, a=0.0, b=None):
        b = self.L if b is None else b; out = []
        ts_ = sorted({round(t, 5) for t in steps(a, b, d) + [q for q in self.t if a < q < b]})
        for t in ts_: (x, y, z), (dx, dy) = self.at(t); out.append((x - dy * o, y + dx * o, z + h))
        return out


def guard(way, posts, h=RAIL_H, hand=.9, slats=True, inside=-1):
    """Posts of two flats, slats between, a flat top rail and a wooden handrail on the walkers' side."""
    k = Kit(); w = way
    for t in posts:
        for d in (-.021, .021): w.block(k, 'steel-dark', t + d - .006, t + d + .006, -.03, .03, 0, h - .02)
        w.block(k, 'steel-dark', t - .015, t + .015, -.022, .022, h * .45, h * .45 + .06)
        w.block(k, 'steel-dark', t - .07, t + .07, -.05, .05, 0, .012)
        if inside: w.block(k, 'stainless', t - .008, t + .008, *((inside * .10, -.03) if inside < 0 else (.03, .10)), hand - .055, hand - .04); w.block(k, 'stainless', t - .008, t + .008, *sorted((inside * .108, inside * .092)), hand - .055, hand - .02)
    k.tube('steel-dark', w.line(0, h - .01), .036, n=8, flat=.32)
    if slats:
        for a, b in zip(posts, posts[1:]):
            w.block(k, 'steel-dark', a + .027, b - .027, -.014, .014, .085, .10); w.block(k, 'steel-dark', a + .027, b - .027, -.014, .014, h - .10, h - .085)
            n = max(1, round((b - a) / .115))
            for i in range(1, n): t = a + (b - a) * i / n; w.block(k, 'steel-dark', t - .004, t + .004, -.013, .013, .10, h - .10)
    else:
        for z in (.3, .6): k.tube('steel-dark', w.line(0, z), .012, n=6)
    if inside: k.tube('handrail', w.line(inside * .10, hand), .024, n=12)
    return k


def railing(name, where, way, posts, h=RAIL_H, group=None, yaw=0.0, slats=True, hand=.9, ptype='GUARDRAIL', inside=-1):
    e = add('IfcRailing', name, where, guard(way, posts, h, hand, slats, inside), group, yaw=yaw, ptype=ptype, mat='steel-dark')
    qto(e, 'Qto_RailingBaseQuantities', Length=way.L); common(e, 'Pset_RailingCommon', Reference='RAIL-SLATS' if slats else 'RAIL-BARS', Status='NEW', Height=h, IsExternal=True)
    return e


BAY = [-34.0, -30.0, -26.0, -22.0, -18.0, -14.0, -10.0, -6.0, -2.0, 2.0, 6.0, 10.0, 14.0, 18.0, 22.0, 26.0, 30.0, 34.0]
for o, tag in ((1, 'north'), (-1, 'south')):
    for i, (a, b) in enumerate(zip(BAY, BAY[1:])):
        ss = steps(a, b, .25 if abs(abs(a + b) / 2 - PIER) < 6.5 else 1.0)
        ss = [max(-33.9, min(33.9, s)) for s in ss]
        w = Way([(s, o * (half(s) - .07), zt(s)) for s in ss])           # west to east: the left is north
        mids = min(range(len(ss)), key=lambda q: abs(ss[q] - (a + b) / 2))
        posts = ([.06] if i == 0 else [0.0]) + [w.t[mids]] + ([w.L - .06] if i == len(BAY) - 2 else [])
        k = guard(w, posts + ([w.L] if i < len(BAY) - 2 else []), inside=-o)
        e = add('IfcRailing', f'Railing {tag} {i + 1}', DECK, k, ptype='GUARDRAIL', mat='steel-dark')
        qto(e, 'Qto_RailingBaseQuantities', Length=w.L); common(e, 'Pset_RailingCommon', Reference='RAIL-SLATS', Status='NEW', Height=RAIL_H, IsExternal=True)
        k = Kit(); k.tube('lamp-line', w.line(-o * .10, .9 - .03, a=.12, b=w.L - .12), .009, n=6)
        e = add('IfcLightFixture', f'Light line {tag} {i + 1}', DECK, k, ptype='DIRECTIONSOURCE', mat='lamp-line')
        common(e, 'Pset_LightFixtureTypeCommon', Reference='LED-LINE', Status='NEW', LightFixtureMountingType='SURFACE', LightFixturePlacingType='OTHER')


def lantern(H=4.0):
    """A slender post and a square paper-lantern shape, not after any product."""
    k = Kit()
    k.lathe('steel-dark', [(.001, -.30), (.05, -.30), (.05, .02), (.042, .06), (.036, 1.2), (.028, H - .52), (.05, H - .50), (.05, H - .48), (.001, H - .48)], n=20)
    k.box('steel-dark', -.05, -.02, -.24, .05, .09, -.2); k.box('steel-dark', -.05, -.02, -.10, .05, .09, -.06)
    a, z0, z1 = .125, H - .48, H - .02
    k.soft('lamp', -a + .012, -a + .012, z0 + .02, a - .012, a - .012, z1 - .012, r=.02)
    for x in (-a, a - .016):
        for y in (-a, a - .016): k.box('steel-dark', x, y, z0, x + .016, y + .016, z1)
    k.box('steel-dark', -a, -a, z0, a, a, z0 + .02); k.box('steel-dark', -a - .02, -a - .02, z1 - .012, a + .02, a + .02, z1 + .012)
    for t3 in (-.04, .04):                                              # the thin bars of a paper lantern
        for q in (-a + .004, a - .012): k.box('steel-dark', t3 - .004, q, z0 + .02, t3 + .004, q + .008, z1 - .012); k.box('steel-dark', q, t3 - .004, z0 + .02, q + .008, t3 + .004, z1 - .012)
    k.prism('steel-dark', [(-a, z1 + .012), (a, z1 + .012), (.03, z1 + .07), (-.03, z1 + .07)], 'y', -a, a)
    return k


for i, s in enumerate((-28, -20, -8, -4, 4, 8, 20, 28)):
    o = 1 if i % 2 else -1
    e = add('IfcLightFixture', f'Lantern {i + 1}', DECK, m.shared('lantern', lantern), x=s, y=o * (half(s) + .09), z=zt(s) - .02, yaw=math.pi if o > 0 else 0.0, ptype='POINTSOURCE', mat='steel-dark')
    common(e, 'Pset_LightFixtureTypeCommon', Reference='LANTERN', Status='NEW', NumberOfSources=V('IfcCountMeasure', 1), TotalWattage=V('IfcPowerMeasure', 18.0), LightFixtureMountingType='POLE_TOP', LightFixturePlacingType='POLE')


def bench():
    k = Kit()
    for x in (-.75, .75): k.box('steel-dark', x - .03, -.19, 0, x + .03, -.13, .40); k.box('steel-dark', x - .03, .13, 0, x + .03, .19, .40); k.box('steel-dark', x - .03, -.19, .37, x + .03, .19, .40)
    for i in range(4): k.soft('handrail', -.95, -.205 + i * .105, .40, .95, -.205 + i * .105 + .095, .445, r=.008, axis='x')
    return k


for sx, a in ((-1, 'west'), (1, 'east')):
    for o, tag in ((1, 'north'), (-1, 'south')):
        s = sx * PIER; add('IfcFurniture', f'Bench {a} {tag}', DECK, m.shared('bench', bench), x=s, y=o * (half(s) - .50), z=zt(s), otype='BENCH', mat='handrail')


def comb():
    """Two plates with fingers that pass each other over the gap."""
    k = Kit(); w = EDGE - .03; n = 36; d = 2 * w / n
    k.box('stainless', 33.72, -w, -.03, 33.90, w, 0); k.box('stainless', 34.06, -w, -.03, 34.28, w, 0)
    for i in range(n):
        y = -w + i * d
        if i % 2: k.box('stainless', 33.90, y + .004, -.03, 34.03, y + d - .004, -.002)
        else: k.box('stainless', 33.93, y + .004, -.03, 34.06, y + d - .004, -.002)
    k.box('rubber', 33.80, -w, -.12, 34.2, w, -.10)
    return k


for o in (-1, 1):
    e = add('IfcDiscreteAccessory', f'{ENDS[o]["name"]} expansion joint', DECK, m.shared('comb', comb), z=END_Z + .004, yaw=0 if o > 0 else math.pi, ptype='EXPANSION_JOINT_DEVICE', mat='stainless')
    m.pset('IFCVO_ExpansionJoint', [e], {'Kind': 'Finger plate', 'DrawnGap': V('IfcPositiveLengthMeasure', .03), 'Movement': 'Not calculated'}, e.Name)

# ── Bearings ──────────────────────────────────────────────────────────────────
def bearing():
    k = Kit()
    k.box('galv', -.25, -.21, 0, .25, .21, .02); k.box('galv', -.23, -.20, .118, .23, .20, .14)
    for i in range(4):
        z = .02 + i * .0245; k.soft('rubber', -.17, -.17, z, .17, .17, z + .0195, r=.01)
        if i < 3: k.box('galv', -.176, -.176, z + .0195, .176, .176, z + .0245)
    k.box('rubber', -.17, -.17, .1129, .17, .17, .118)
    for x in (-.21, .21):
        for y in (-.17, .17): bolt(k, 'galv', x, y, .02, 'z', 1, r=.018)
    return k


for s, where, tag in ((-33.4, ABUT[-1], 'west abutment'), (-PIER, PIERS[-1], 'west pier'), (PIER, PIERS[1], 'east pier'), (33.4, ABUT[1], 'east abutment')):
    for o, side in ((1, 'north'), (-1, 'south')):
        e = add('IfcBearing', f'Bearing {tag}, {side}', where, m.shared('bearing', bearing), x=s, y=o * GY, z=ts(s) - depth(s) - BEAR, ptype='ELASTOMERIC', mat='rubber')
        common(e, 'Pset_BearingCommon', DisplacementAccommodated=V('IfcBoolean', tag != 'west pier'), RotationAccommodated=V('IfcBoolean', True))

# ── Piers ─────────────────────────────────────────────────────────────────────
STEM_FOOT, STEM_TOP = -6.3, CAP_TOP - .42


def boat(L, T, n=7):
    """The plan of a pier: straight sides and pointed ends up and down the river (y)."""
    nose, r = T * .95, []
    for i in range(n + 1): q = i / n; r.append((T / 2 * (1 - q ** 1.7) + .035 * q, L / 2 - nose + nose * q))
    ring = r + [(-x, y) for x, y in reversed(r)]
    return ring + [(-x, -y) for x, y in ring]


def stack(k, rings, tone):
    """Outlines one over another: (z, outline). `tone(i, y)` names the stone of a face."""
    for j, ((z0, A), (z1, B)) in enumerate(zip(rings, rings[1:])):
        for i in range(len(A)):
            q = (i + 1) % len(A); k[tone(j, (A[i][1] + A[q][1]) / 2)].face((*A[i], z0), (*A[q], z0), (*B[q], z1), (*B[i], z1))
    for (z, R), up in ((rings[0], False), (rings[-1], True)):
        for t3 in _ears(R): k[tone(0, 0)].face(*[(*R[i], z) for i in (t3 if up else t3[::-1])])
    return k


def stem():
    k = Kit(); n = 9; H = STEM_TOP - STEM_FOOT; R = []
    size = lambda z: (4.7 - 1.15 * (z - STEM_FOOT) / H, 1.35 - .42 * (z - STEM_FOOT) / H)
    for i in range(n):                                                  # courses 0.7 m high with a joint between; no ledge a map could take for a floor
        z0, z1 = STEM_FOOT + H * i / n, STEM_FOOT + H * (i + 1) / n
        for z, d in ((z0, .016), (z0 + .012, .016), (z0 + .03, 0), (z1 - .06, 0), (z1 - .010, .016)):
            L, T = size(z); R.append((z, boat(L - 2 * d, T - 2 * d)))
    L, T = size(STEM_TOP); R.append((STEM_TOP, boat(L - .032, T - .032)))
    return stack(k, R, lambda j, y: ('granite-a', 'granite-c', 'granite-b')[(j // 5 * 7 + (y > 0)) % 3] if abs(y) > 1.05 else 'concrete')


def cap():
    k = Kit(); a, b = STEM_TOP, CAP_TOP
    stack(k, [(a, boat(3.55 - .0, .93)), (a + .10, boat(3.85, 1.16)), (a + .14, boat(3.95, 1.22)), (b - .03, boat(3.95, 1.22)), (b, boat(3.89, 1.16))], lambda j, y: 'granite-b')
    for y in (-GY, GY): k.soft('concrete', -.32, y - .27, b, .32, y + .27, b + PLINTH, r=.02)
    return k


CAPB, CAPT = -7.7, -6.3


def pile(r, L):
    def build():
        k = Kit(); k.lathe('concrete-pile', [(r, -L), (r, 0)], n=28, cap='tb'); return k
    return build


def bars(r, L, n):
    def build():
        k = Kit()
        for i in range(n): a = 2 * math.pi * i / n; k.tube('rebar', [(r * math.cos(a), r * math.sin(a), -L + .1), (r * math.cos(a), r * math.sin(a), .7)], .016, n=6)
        return k
    return build


def rings(r, L, d=.3):
    def build():
        k = Kit(); n = 20
        for j in range(int((L - .3) / d)):
            z = -L + .2 + j * d; P = [(math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n)) for i in range(n)]; c = [(r + .008, z - .005), (r + .016, z + .008), (r, z + .008)]
            for (x0, y0), (x1, y1) in zip(P, P[1:] + P[:1]):
                for (ra, za), (rb, zb) in zip(c, c[1:] + c[:1]): k['rebar'].face((ra * x0, ra * y0, za), (ra * x1, ra * y1, za), (rb * x1, rb * y1, zb), (rb * x0, rb * y0, zb))
        return k
    return build


# The length of the piles is assumed: there is no ground survey.
pile_m, conc_m3 = 0.0, 0.0


def piles(tag, at, r, L, z, n):
    global pile_m, conc_m3
    key = f'{int(r * 2000)}-{L:g}'; kit = pile(r, L)()
    for i, (x, y) in enumerate(at):
        e = add('IfcPile', f'Pile {tag} {i + 1}', FOUND, m.shared('pile-' + key, pile(r, L)), x=x, y=y, z=z, ptype='BORED', ConstructionType='CAST_IN_PLACE')
        v = volume(kit); pile_m += L; conc_m3 += v
        qto(e, 'Qto_PileBaseQuantities', Length=L, CrossSectionArea=math.pi * r * r, GrossVolume=math.pi * r * r * L); common(e, 'Pset_PileCommon', Reference=f'BORED-{key}', Status='NEW', LoadBearing=True)
        c = add('IfcReinforcingBar', f'Main bars of pile {tag} {i + 1}', FOUND, m.shared('bars-' + key, bars(r - .11, L, n)), x=x, y=y, z=z, ptype='MAIN', SteelGrade='SD345', NominalDiameter=.032, BarLength=round(L + .6, 3), BarSurface='TEXTURED')
        qto(c, 'Qto_ReinforcingElementBaseQuantities', Count=n, Length=n * (L + .6), Weight=n * (L + .6) * 6.23)
        add('IfcReinforcingBar', f'Hoops of pile {tag} {i + 1}', FOUND, m.shared('hoops-' + key, rings(r - .11, L)), x=x, y=y, z=z, ptype='RING', SteelGrade='SD345', NominalDiameter=.016, BarSurface='TEXTURED')


def conc(e, k, qset, **q):
    global conc_m3
    v = volume(k); conc_m3 += v; qto(e, qset, **q, NetVolume=v)


for o, tag in ((-1, 'west pier'), (1, 'east pier')):
    x = o * PIER; w = PIERS[o]
    k = stem(); e = add('IfcColumn', f'Stem, {tag}', w, m.shared('stem', stem), x=x, ptype='PIERSTEM', mat='concrete'); conc(e, k, 'Qto_ColumnBaseQuantities', Length=STEM_TOP - STEM_FOOT)
    common(e, 'Pset_ColumnCommon', Reference='STEM-CUTWATER', Status='NEW', IsExternal=True, LoadBearing=True)
    k = cap(); e = add('IfcBeam', f'Cap, {tag}', w, m.shared('pier-cap', cap), x=x, ptype='PIERCAP', mat='concrete'); conc(e, k, 'Qto_BeamBaseQuantities', Length=3.95)
    common(e, 'Pset_BeamCommon', Reference='PIERCAP', Status='NEW', IsExternal=True, LoadBearing=True)
    block = lambda: Kit().soft('concrete', -2.3, -3.6, CAPB, 2.3, 3.6, CAPT, r=.06)
    e = add('IfcFooting', f'Pile cap, {tag}', FOUND, m.shared('footing', block), x=x, ptype='PILE_CAP'); conc(e, block(), 'Qto_FootingBaseQuantities', Length=7.2, Width=4.6, Height=CAPT - CAPB)
    common(e, 'Pset_FootingCommon', Reference='PC-PIER', Status='NEW', LoadBearing=True)
    piles(tag, [(x + a, b) for a in (-1.4, 1.4) for b in (-2.6, 0, 2.6)], .5, 13.0, CAPB, 14)


# ── Abutments: u out from the middle of the bridge, v to the left of the way out. The west one is turned half round ──
STONE = ('granite-a', 'granite-b', 'granite-c', 'granite-a')
SOIL = -1.2                                      # how deep the faced walls go under the ground of the bank


def faced(k, L, foot, top, put, seed): masonry(k, L, foot, top, put, STONE, course=.36, block=.78, proud=.03, seed=seed)


def paving(k, u0, v0, u1, v1, z, t=.06, a=.6, b=.45):
    nu, nv = max(1, round((u1 - u0) / a)), max(1, round((v1 - v0) / b)); du, dv = (u1 - u0) / nu, (v1 - v0) / nv
    for i in range(nu):
        for j in range(nv): k.soft(STONE[int(_rnd(i, j, 3) * 4)], u0 + i * du + .003, v0 + j * dv + .003, z - t, u0 + (i + 1) * du - .003, v0 + (j + 1) * dv - .003, z, r=.006)
    return k


def abutment(o):
    global conc_m3
    c = ENDS[o]; name, foot, v0, v1 = c['name'], c['foot'], c['left'], c['right']; X = c['out']; w = ABUT[o]; yaw = 0 if o > 0 else math.pi
    put = lambda cls, n, k, group=None, **kw: add(cls, f'{name} {n}', w, k, group, yaw=yaw, **kw)

    def wall(n, k, L, W, H):
        e = put('IfcWall', n, k, ptype='RETAININGWALL', mat='concrete'); g = L * W * H; conc_add(g)
        qto(e, 'Qto_WallBaseQuantities', Length=L, Width=W, Height=H, GrossVolume=g); common(e, 'Pset_WallCommon', Reference='ABUTMENT', Status='NEW', IsExternal=True, LoadBearing=True, Combustible=False)
        return e

    B = -5.0
    k = Kit(); k.box('concrete', 32.9, v0, B, 34.3, v1, SEAT); k.box('concrete', 33.96, v0, SEAT, 34.3, v1, END_Z - .14, skip='b')
    for y in (-GY, GY): k.soft('concrete', 33.08, y - .27, SEAT, 33.72, y + .27, SEAT + PLINTH, r=.02)
    faced(k, v1 - v0, lambda q: B + .9, lambda q: SEAT - .02, lambda q, z, d: (32.9 - d, v1 - q, z), 11 + o)
    for y0, y1 in ((v0, -EDGE - .03), (EDGE + .03, v1)):                # cheeks that hide the shelf of the bearings
        k.box('concrete', 32.9, y0, SEAT, 34.3, y1, END_Z - .12, skip='b'); k.soft('granite-b', 32.85, y0 - .04, END_Z - .12, 34.3, y1 + .04, END_Z, r=.02)
        faced(k, y1 - y0, lambda q: SEAT, lambda q: END_Z - .12, lambda q, z, d: (32.9 - d, y1 - q, z), 13 + o)
    wall('abutment wall', k, v1 - v0, 1.4, SEAT - B)
    for tag, y0, y1, f in (('wing wall, left', v1 - .4, v1, 1), ('wing wall, right', v0, v0 + .4, -1)):
        k = Kit(); k.box('concrete', 34.3, y0, B, X, y1, END_Z - .06)
        if f > 0: faced(k, X - 32.9, lambda q: B + .9, lambda q: END_Z - .12 if q > X - 34.3 else END_Z - .06, lambda q, z, d: (X - q, v1 + d, z), 21 + o)
        elif o > 0: faced(k, 1.4, lambda q: B + .9, lambda q: END_Z - .12, lambda q, z, d: (32.9 + q, v0 - d, z), 25 + o)
        else: faced(k, X - 32.9, lambda q: B + .9, lambda q: END_Z - .12 if q < 1.4 else END_Z - .06, lambda q, z, d: (32.9 + q, v0 - d, z), 25 + o)
        wall(tag, k, X - 34.3, .4, END_Z - .06 - B)
    k = Kit(); k.box('concrete', X - .35, v0 + .4, -1.0, X, v1 - .4, END_Z - .31); wall('end wall', k, v1 - v0 - .8, .35, END_Z - .31 + 1.0)

    k = Kit(); k.box('concrete', 34.3, v0 + .4, END_Z - .31, X, v1 - .4, END_Z - .06)
    e = put('IfcSlab', 'approach slab', k, ptype='APPROACH_SLAB'); conc(e, k, 'Qto_SlabBaseQuantities', Width=.25, Length=X - 34.3, GrossArea=(X - 34.3) * (v1 - v0 - .8)); common(e, 'Pset_SlabCommon', Reference='APPROACH', Status='NEW', Combustible=False, IsExternal=True, LoadBearing=True)
    e = put('IfcSlab', 'platform paving', paving(Kit(), 34.3, v0, X, v1, END_Z), ptype='PAVING'); qto(e, 'Qto_SlabBaseQuantities', Width=.06, GrossArea=(X - 34.3) * (v1 - v0)); common(e, 'Pset_SlabCommon', Reference='GRANITE-60', Status='NEW', Combustible=False, IsExternal=True, LoadBearing=False)

    # Pile cap and piles belong to the foundations.
    k = Kit().soft('concrete', 32.4, v0 - .5, B - 1.2, X + .3, v1 + .5, B, r=.05)
    e = add('IfcFooting', f'Pile cap, {name.lower()} abutment', FOUND, k, yaw=yaw, ptype='PILE_CAP'); conc(e, k, 'Qto_FootingBaseQuantities', Length=v1 - v0 + 1, Width=X - 32.1, Height=1.2)
    common(e, 'Pset_FootingCommon', Reference='PC-ABUTMENT', Status='NEW', LoadBearing=True)
    piles(f'{name.lower()} abutment', [(o * u, o * v) for u in (33.3, X - .6) for v in (v0 + .2, v1 - .2)], .4, 12.0, B - 1.2, 12)

    # Steps
    n = round((END_Z - foot) / .15); run = .32; end = X + (n - 1) * run
    st, kids = whole('IfcStair', f'{name} steps', w, 'STRAIGHT_RUN_STAIR', [])
    k = Kit(); hw = 1.75
    for i in range(n - 1): z = END_Z - .15 * (i + 1); k.soft(STONE[i % 4], X + i * run - (.0 if i == 0 else .03), -hw, z - .15, X + (i + 1) * run, hw, z, r=.012, axis='y')
    k.prism('concrete', [(X, foot - .6), (end, foot - .6), (end, foot), (X, END_Z - .3)], 'y', -hw, hw)
    for a, b in ((-hw - .25, -hw), (hw, hw + .25)):
        k.prism('granite-b', [(X, foot - .6), (end + .35, foot - .6), (end + .35, foot + .12), (end + .10, foot + .12), (X, END_Z)], 'y', a, b)
    f = put('IfcStairFlight', 'flight of steps', k, kids, ptype='STRAIGHT', mat='granite-a', NumberOfRisers=n, NumberOfTreads=n - 1, RiserHeight=.15, TreadLength=run)
    qto(f, 'Qto_StairFlightBaseQuantities', Length=end - X, GrossVolume=volume(k))
    pr = dict(Reference='STEPS', Status='NEW', NumberOfRiser=V('IfcCountMeasure', n), NumberOfTreads=V('IfcCountMeasure', n - 1), RiserHeight=.15, TreadLength=run)
    common(f, 'Pset_StairFlightCommon', **pr); common(st, 'Pset_StairCommon', **pr, HandicapAccessible=False, HasNonSkidSurface=True, IsExternal=True, LoadBearing=True)
    for q, tag in ((hw + .125, 'left'), (-hw - .125, 'right')):
        way = Way([(X + .05, q, END_Z), (end + .10, q, foot + .12), (end + .30, q, foot + .12)] if q > 0 else [(end + .30, q, foot + .12), (end + .10, q, foot + .12), (X + .05, q, END_Z)])
        r = way.L; P = [.03, r / 2, r - .03]
        add('IfcRailing', f'{name} steps handrail, {tag}', w, guard(way, P, 1.0, .85, False, -1), kids, yaw=yaw, ptype='HANDRAIL', mat='steel-dark'); qto(kids[-1], 'Qto_RailingBaseQuantities', Length=r); common(kids[-1], 'Pset_RailingCommon', Reference='HANDRAIL', Status='NEW', Height=1.0, IsExternal=True)
    m.agg(st, kids)
    e = put('IfcSlab', 'foot paving', Kit().merge(paving(Kit(), end, -2.0, end + (1.8 if o < 0 else .9), 2.0, foot)).merge(Kit().box('concrete', end + .36, -1.99, foot - .5, end + (1.79 if o < 0 else .89), 1.99, foot - .06)), ptype='PAVING'); common(e, 'Pset_SlabCommon', Reference='GRANITE-60', Status='NEW', Combustible=False, IsExternal=True, LoadBearing=False)

    # Ramp: 1 in 12, a landing every 0.75 m of height at most
    rp, kids = whole('IfcRamp', f'{name} ramp', w, 'HALF_TURN_RAMP' if o < 0 else 'STRAIGHT_RUN_RAMP', [])
    slope = math.atan(1 / 12); low = foot - .6

    def leg(n, pts, across, z0, z1, L, width, sides):
        """`pts(t, q)`: the plan of a point t along and q across. sides: the edges with a kerb and a stone face."""
        k = Kit(); me = k['concrete']; zz = lambda t: z0 + (z1 - z0) * t / L; W = width
        c = lambda t, q, z: (*pts(t, q), z)
        A, D = [c(0, 0, low), c(0, W, low), c(0, W, z0), c(0, 0, z0)], [c(L, 0, low), c(L, W, low), c(L, W, z1), c(L, 0, z1)]
        hexa(k, 'concrete', A if across else A[::-1], D if across else D[::-1])
        for i in range(int(L / .9)):                                    # grooves that shed water and hold a shoe
            t0 = .45 + i * .9; f4 = [c(t0, .13, zz(t0) + .004), c(t0 + .05, .13, zz(t0 + .05) + .004), c(t0 + .05, W - .13, zz(t0 + .05) + .004), c(t0, W - .13, zz(t0) + .004)]
            k['mortar'].face(*(f4 if across else f4[::-1]))
        for q0, q1 in ((0, .12), (W - .12, W)):
            A = [c(0, q0, z0), c(0, q1, z0), c(0, q1, z0 + .10), c(0, q0, z0 + .10)]; D = [c(L, q0, z1), c(L, q1, z1), c(L, q1, z1 + .10), c(L, q0, z1 + .10)]
            hexa(k, 'granite-b', A if across else A[::-1], D if across else D[::-1])
        for q, back in sides:
            face = lambda u, z, d: (*pts(L - u if back else u, q + (d if q > 0 else -d)), z)
            faced(k, L, lambda u: low + .1, lambda u: zz(L - u if back else u) - .01, face, 31 + int(10 * abs(q)) + o)
        e = put('IfcRampFlight', n, k, kids, ptype='STRAIGHT', mat='concrete'); g = W * L * ((z0 + z1) / 2 - low); conc_add(g)
        qto(e, 'Qto_RampFlightBaseQuantities', Length=math.hypot(L, z1 - z0), Width=W, GrossArea=W * L, GrossVolume=g)
        common(e, 'Pset_RampFlightCommon', Reference='RAMP-1-12', Status='NEW', ClearWidth=V('IfcPositiveLengthMeasure', W - .24), Slope=V('IfcPlaneAngleMeasure', round(slope, 5)))

    def rail(n, pts, d=1.8):
        way = Way(pts); N = max(1, round(way.L / d)); P = [.05 + (way.L - .1) * i / N for i in range(N + 1)]
        # Corners get a post of their own.
        P = sorted(set([p for p in P if all(abs(p - q) > .4 for q in way.t[1:-1])] + list(way.t[1:-1])))
        add('IfcRailing', f'{name} {n}', w, guard(way, P, 1.1, .85, True, -1), kids, yaw=yaw, ptype='GUARDRAIL', mat='steel-dark'); qto(kids[-1], 'Qto_RailingBaseQuantities', Length=way.L)
        common(kids[-1], 'Pset_RailingCommon', Reference='RAIL-SLATS-110', Status='NEW', Height=1.1, IsExternal=True)

    def landing(n, u0, q0, u1, q1, z, faces):
        k = Kit(); k.box('concrete', u0, q0, low, u1, q1, z - .06); k.merge(paving(Kit(), u0, q0, u1, q1, z))
        for f1 in faces: f1(k)
        e = put('IfcSlab', n, k, kids, ptype='LANDING', mat='concrete'); g = (u1 - u0) * (q1 - q0) * (z - low); conc_add(g); qto(e, 'Qto_SlabBaseQuantities', Width=z - low, Length=u1 - u0, GrossArea=(u1 - u0) * (q1 - q0), GrossVolume=g)
        common(e, 'Pset_SlabCommon', Reference='LANDING', Status='NEW', Combustible=False, IsExternal=True, LoadBearing=True)

    W = 1.65
    if o < 0:                                                            # folded, in the park
        L = 9.0; zm = (END_Z + foot) / 2; a, b = -2.2 - W, -2.2 - 2 * W - .1
        leg('ramp, upper leg', lambda t, q: (X + t, a + q), True, END_Z, zm, L, W, [(W, True)])
        landing('ramp landing', X + L, b, X + L + 1.6, a + W, zm, [
            lambda k: faced(k, a + W - b, lambda u: low + .1, lambda u: zm - .07, lambda u, z, d: (X + L + 1.6 + d, b + u, z), 41),
            lambda k: faced(k, 1.6, lambda u: low + .1, lambda u: zm - .07, lambda u, z, d: (X + L + u, b - d, z), 42),
            lambda k: faced(k, 1.6, lambda u: low + .1, lambda u: zm - .07, lambda u, z, d: (X + L + 1.6 - u, a + W + d, z), 43)])
        leg('ramp, lower leg', lambda t, q: (X + L - t, b + W - q), True, zm, foot, L, W, [(W, True)])
        e = .06
        rail('ramp railing, inner', [(X + .05, a + W - e, END_Z + .1), (X + L, a + W - e, zm + .1), (X + L + 1.6 - e, a + W - e, zm), (X + L + 1.6 - e, b + e, zm), (X + L, b + e, zm + .1), (X, b + e, foot + .1)][::-1])
        rail('ramp railing, middle', [(X + .05, a + e, END_Z + .1), (X + L - .05, a + e, zm + .1)])
        rail('platform railing', [(34.35, v0 + .1, END_Z), (X - .05, v0 + .1, END_Z)])
        rail('platform railing, front', [(34.35, -EDGE - .05, END_Z), (34.35, v0 + .1, END_Z)], d=.9)
        put('IfcSlab', 'ramp foot paving', paving(Kit(), X - 1.6, b, X, b + W, foot + .0).merge(Kit().box('concrete', X - 1.59, b + .01, foot - .5, X, b + W - .01, foot - .06)), ptype='PAVING')
    else:                                                                # straight, down the river along its wall
        L = 7.2; zm = (END_Z + foot) / 2; a = X - W; y = v0
        leg('ramp, upper leg', lambda t, q: (a + q, y - t), True, END_Z, zm, L, W, [(0, False), (W, True)])
        landing('ramp landing', a, y - L - 1.6, a + W, y - L, zm, [
            lambda k: faced(k, 1.6, lambda u: low + .1, lambda u: zm - .07, lambda u, z, d: (a - d, y - L - u, z), 44),
            lambda k: faced(k, 1.6, lambda u: low + .1, lambda u: zm - .07, lambda u, z, d: (a + W + d, y - L - 1.6 + u, z), 45)])
        y2 = y - L - 1.6
        leg('ramp, lower leg', lambda t, q: (a + q, y2 - t), True, zm, foot, L, W, [(0, False), (W, True)])
        e = .06
        for tag, q in (('river side', a + e), ('street side', a + W - e)):
            P = [(q, y - .05, END_Z + .1), (q, y - L, zm + .1), (q, y2, zm + .1), (q, y2 - L, foot + .1)]
            rail(f'ramp railing, {tag}', P[::-1] if tag == 'river side' else P)
        put('IfcSlab', 'ramp foot paving', paving(Kit(), a, y2 - L - 1.6, a + W + 1.2, y2 - L, foot).merge(Kit().box('concrete', a + .01, y2 - L - 1.59, foot - .5, a + W + 1.19, y2 - L, foot - .06)), ptype='PAVING')
    rail('platform railing, side', [(X - .05, v1 - .1, END_Z), (34.05, v1 - .1, END_Z)])
    m.agg(rp, kids)
    common(rp, 'Pset_RampCommon', Reference='RAMP-1-12', Status='NEW', RequiredSlope=V('IfcPlaneAngleMeasure', round(slope, 5)), HandicapAccessible=False, HasNonSkidSurface=True, IsExternal=True, LoadBearing=True)


def conc_add(v):
    global conc_m3
    conc_m3 += v


for o in (-1, 1): abutment(o)

# ── What is said about the whole ──────────────────────────────────────────────
MEASURE = {'Span': 'IfcPositiveLengthMeasure', 'Height': 'IfcPositiveLengthMeasure', 'RiserHeight': 'IfcPositiveLengthMeasure', 'TreadLength': 'IfcPositiveLengthMeasure', 'Reference': 'IfcIdentifier'}
ENUM = {}


def enum(prop, val, values):
    """A value out of the list the standard gives for it."""
    if prop not in ENUM: ENUM[prop] = E('IfcPropertyEnumeration', 'PEnum_' + prop, [V('IfcLabel', v) for v in values], None)
    return E('IfcPropertyEnumeratedValue', prop, None, [V('IfcLabel', val)], ENUM[prop])


LISTS = {'Status': ['NEW', 'EXISTING', 'DEMOLISH', 'TEMPORARY', 'OTHER', 'NOTKNOWN', 'UNSET'],
         'LightFixtureMountingType': ['CABLESPANNED', 'FREESTANDING', 'POLE_SIDE', 'POLE_TOP', 'RECESSED', 'SURFACE', 'SUSPENDED', 'TRACKMOUNTED', 'OTHER', 'NOTKNOWN', 'UNSET'],
         'LightFixturePlacingType': ['CEILING', 'FLOOR', 'FURNITURE', 'POLE', 'WALL', 'OTHER', 'NOTKNOWN', 'UNSET']}
seen = {}
for (name, props), els in COMMON.items():
    # The same words may come with new measure entities: one set for equal values.
    key = (name, tuple((p, v.wrappedValue if hasattr(v, 'is_a') else v) for p, v in props))
    seen.setdefault(key, (props, []))[1].extend(els)
for n, ((name, _), (props, els)) in enumerate(seen.items()):
    ps = []
    for p, v in props:
        if p in LISTS: ps.append(enum(p, v, LISTS[p])); continue
        if not hasattr(v, 'is_a'): v = V(MEASURE.get(p) or ('IfcBoolean' if isinstance(v, bool) else 'IfcLabel'), v)
        ps.append(E('IfcPropertySingleValue', p, None, v, None))
    s = E('IfcPropertySet', m.gid(f'pset/{name}/{n}'), m.OH, name, None, ps)
    E('IfcRelDefinesByProperties', m.gid(f'rel/{name}/{n}'), m.OH, None, None, els, s)

s = E('IfcPropertySet', m.gid('pset/bridge'), m.OH, 'Pset_BridgeCommon', None, [enum('StructureIndicator', 'HOMOGENEOUS', ['COMPOSITE', 'COATED', 'HOMOGENEOUS'])])
E('IfcRelDefinesByProperties', m.gid('rel/bridge'), m.OH, None, None, [m.facility], s)
Lm = lambda v: V('IfcPositiveLengthMeasure', round(v, 3))
m.pset('IFCVO_Footbridge', [m.facility], {
    'Length': Lm(2 * HALF), 'SpanWest': Lm(18.0), 'SpanRiver': Lm(32.0), 'SpanEast': Lm(18.0), 'ClearWidth': Lm(3.5), 'WidthAtRefuges': Lm(2 * (EDGE + BULGE)),
    'GirderDepthAtMidspan': Lm(D_MID), 'GirderDepthAtPier': Lm(D_PIER), 'SteepestSlopeOfDeck': '1 in 20', 'RampSlope': '1 in 12', 'RailingHeight': Lm(RAIL_H),
    'DeckArea': V('IfcAreaMeasure', round(deck_m2, 1)), 'StructuralSteel': V('IfcMassMeasure', round(steel_kg)), 'Concrete': V('IfcVolumeMeasure', round(conc_m3, 1)), 'PileLength': Lm(pile_m)}, 'bridge')
m.pset('IFCVO_NotChecked', [m.facility], {'Loads': 'Not calculated', 'Vibration': 'Not calculated', 'FloodClearance': 'Rule for this river not found, not checked', 'Scour': 'Not calculated', 'Ground': 'No survey; pile lengths are assumed',
                                       'JapaneseRules': 'Railing height, ramps and widths not checked', 'RailwayAndCanal': 'Mapped under the street to the east; their depth is not known'}, 'bridge')

if BY_PART:                                                              # the same shapes in the colour of their part
    for f_, rgb in PART_RGB.items():
        MATS[f_] = f_; m.style[f_] = E('IfcSurfaceStyle', f_, 'BOTH', [E('IfcSurfaceStyleRendering', E('IfcColourRgb', None, *map(float, rgb)), 0.0, None, None, None, None, None, None, 'NOTDEFINED')])
    owner = {}
    for w, els in m.contained.items():
        for e in els: owner[e.id()] = w.Name
    for rel in m.f.by_type('IfcRelAggregates'):
        if rel.RelatingObject.id() in owner:
            for e in rel.RelatedObjects: owner[e.id()] = owner[rel.RelatingObject.id()]
    painted = {}
    for st in m.f.by_type('IfcStyledItem'): painted[st.Item.id()] = st
    for e in m.everything:
        if not e.Representation: continue
        rep = e.Representation.Representations[0]; items = []
        for it in rep.Items:
            if it.is_a('IfcMappedItem'): items += it.MappingSource.MappedRepresentation.Items
            else: items.append(it)
        # Shared shapes only ever serve parts of one colour, but for the bearings: they take their pier's.
        for it in items: painted[it.id()].Styles = [m.style[owner[e.id()]]]

m.write(OUT, {'Invented': 'The whole bridge: form, sizes, levels of the deck, foundations, equipment', 'Mapped': 'River, banks, paths, park and street: OpenStreetMap contributors (ODbL)',
              'LevelsFrom': 'GSI Japan, DEM5A laser survey, read at the axis of the bridge', 'NotAStructuralDesign': 'No load, vibration, flood, scour or ground check'})
print(f'position {e0:.3f} {n0:.3f}, {deck_m2:.1f} m2 of deck, {steel_kg / 1000:.1f} t of steel, {conc_m3:.1f} m3 of concrete, {pile_m:.0f} m of piles, cap top {CAP_TOP:.3f}, seat {SEAT:.3f}, midspan soffit {ts(0) - D_MID:.3f}')

# ── Room for the water and the paths: volumes nobody builds, in a file of their own ──────────
# The viewer draws them like anything else, and they would hide the bridge they measure.
if BY_PART: sys.exit()
bridge = m
m = Model('kyoto-footbridge-clearance', 'Clearances under a footbridge over the Kamo River (demo)', NOTE, place=MID, yaw=YAW, ground=H0, materials={'clearance': MATS['clearance']},
          site='River bank between Sanjo and Shijo, Kyoto', facility='Footbridge over the Kamo River (invented)', facility_class='IfcBridge', long_name='Clearances under the footbridge (demo)')
E = m.E; m.facility.PredefinedType = 'GIRDER'; place_it(m)
ROOM = part('Superstructure', 'SUPERSTRUCTURE', 'LONGITUDINAL', 'What has to stay free under it')

def under(s): return ts(s) - depth(s) - .05
k = Kit(); loft(k, 'clearance', steps(-13.4, 13.4, .5), lambda s: rect(-half(0), half(0), WATER, under(s)))
A = add('IfcVirtualElement', 'Clearance of the water', ROOM, k, ptype='CLEARANCE', desc='From the water level of the laser survey to the girders. A measure of this model, not a flood level')
k = Kit().box('clearance', -23.7, -EDGE, 35.7 - H0, -21.3, EDGE, 35.7 - H0 + 3.0)
B_ = add('IfcVirtualElement', 'Clearance of the west river path', ROOM, k, ptype='CLEARANCE', desc='2.4 m wide and 3 m high over the mapped path')
k = Kit().box('clearance', 30.5, -EDGE, 35.4 - H0, 32.6, EDGE, 35.4 - H0 + 3.0)
C_ = add('IfcVirtualElement', 'Clearance of the east river path', ROOM, k, ptype='CLEARANCE', desc='2.1 m wide and 3 m high over the mapped path')
m.pset('IFCVO_Clearance', [A], {'Lower': 'Water level read beside the river, GSI DEM5A', 'LowerElevation': V('IfcLengthMeasure', 34.0), 'HeightAtMidspan': V('IfcPositiveLengthMeasure', round(under(0) - WATER, 2)), 'FloodLevel': 'Not known, not checked'}, 'water')
m.pset('IFCVO_Clearance', [B_, C_], {'Lower': 'River path, GSI DEM5A', 'Height': V('IfcPositiveLengthMeasure', 3.0), 'FloodLevel': 'Not known, not checked'}, 'paths')
m.by_mat.clear()                                                         # nobody buys a clearance: it has a colour and no material
m.write(OUT.replace('.ifc', '-clearance.ifc'), {'Invented': 'The whole bridge and the room under it', 'Mapped': 'River and paths: OpenStreetMap contributors (ODbL)', 'LevelsFrom': 'GSI Japan, DEM5A laser survey, read at the axis of the bridge'})
