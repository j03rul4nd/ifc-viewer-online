#!/usr/bin/env python3
"""A narrow brick house with a basement beside a canal in Delft, and all its drains, as IFC4X3.

    python scripts/samples/build-canal-house.py [out.ifc]     (needs ifcopenshell >= 0.8)

The question it is made for: which of its drains fall to the public sewer by themselves?
The ground floor and the bathroom above do. The basement lies under the bottom of the
sewer: its water goes to a pit, and a pump lifts it over the level of the street first.

REAL: the level and the line of the sewer in the street, from the public register of urban
water (Stedelijk Water, Stichting RIONED, by PDOK, CC0), read on 28 December 2026, and the
level of the ground (AHN, CC0). INVENTED: the house and every pipe in it. None stands there
and none is planned. Usual sizes, NOT CALCULATED: not a drainage design.

Frame: x along the front, y into the house, z = 0 on the ground floor. Same input, same bytes.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import housing_kit as H
import mesh_kit
from housing_kit import PI, clad, floor, plate, wall, wall_y
from flat_shapes import bed, sofa
from ifc_model import Model, offset
from mesh_kit import Kit

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../../public/models/canal-house/canal-house-drains.ifc')
NOTE = ('Demo model by IFC Viewer Online. The sewer of the street, its line and its levels: Stedelijk Water, Stichting RIONED / PDOK (CC0). Ground level: AHN (CC0). '
        'The house and its drains are invented: none stands there and none is planned. Usual sizes, not calculated, not a drainage design.')

# ── The place, and the sewer it has in front (register, 28 December 2026) ──────
C_LAT, C_LON = 52.01384053333334, 4.356162183333333                     # the middle of a street car park
SEWER = {'name': 'x02448', 'a': (-24.35, 17.82, -1.70), 'b': (-4.98, -21.29, -1.45), 'd': .400}   # east, north of it, invert (m NAP)
STREET, FLOOR = .30, .60                                                 # m NAP: the street, and z = 0
_L = math.hypot(SEWER['b'][0] - SEWER['a'][0], SEWER['b'][1] - SEWER['a'][1])
UX = ((SEWER['b'][0] - SEWER['a'][0]) / _L, (SEWER['b'][1] - SEWER['a'][1]) / _L)       # x of the house runs with the sewer
UY = (-UX[1], UX[0])
AWAY = 10.5                                                              # from the sewer's axis to the front
_foot = -(SEWER['a'][0] * UX[0] + SEWER['a'][1] * UX[1]) + 1.0           # along the sewer to the middle of the house
E0, N0 = (SEWER['a'][i] + UX[i] * _foot + UY[i] * AWAY for i in (0, 1))
YAW = math.atan2(UX[1], UX[0])
LAT, LON = offset(C_LAT, C_LON, E0, N0)


def sewer(x):
    """Invert of the public sewer in front of x, as z of the house."""
    return SEWER['a'][2] + (SEWER['b'][2] - SEWER['a'][2]) * (_foot + x) / _L - FLOOR


MAT = {
    'brick-a': ('Brick, red', 'Brick', (.47, .24, .17), 0), 'brick-b': ('Brick, brown', 'Brick', (.41, .22, .16), 0), 'brick-c': ('Brick, orange', 'Brick', (.55, .30, .20), 0), 'mortar': ('Lime mortar', 'Mortar', (.70, .66, .58), 0),
    'stone': ('Bentheim sandstone', 'Stone', (.80, .75, .63), 0), 'hard': ('Blue limestone', 'Stone', (.36, .38, .40), 0), 'plaster': ('Plaster, white', 'Plaster', (.90, .89, .85), 0), 'plaster-2': ('Plaster of the ceiling', 'Plaster', (.93, .93, .90), 0),
    'wood-white': ('Window frame, white', 'Wood', (.92, .91, .86), 0), 'green': ('Door, canal green', 'Wood', (.07, .20, .15), 0), 'steel': ('Steel', 'Steel', (.70, .72, .74), 0), 'steel-dark': ('Steel, dark', 'Steel', (.16, .17, .18), 0),
    'glass': ('Glass', 'Glass', (.62, .74, .76), .68), 'pan-a': ('Clay pantile', 'Ceramic', (.66, .32, .20), 0), 'pan-b': ('Clay pantile, dark', 'Ceramic', (.56, .27, .17), 0), 'pan-c': ('Clay pantile, light', 'Ceramic', (.73, .39, .25), 0), 'lead': ('Lead', 'Lead', (.45, .47, .49), 0),
    'oak-a': ('Oak board', 'Wood', (.66, .50, .33), 0), 'oak-b': ('Oak board, dark', 'Wood', (.58, .43, .28), 0), 'oak-c': ('Oak board, light', 'Wood', (.72, .56, .38), 0), 'concrete': ('Watertight concrete', 'Concrete', (.60, .60, .58), 0),
    'tile-a': ('Floor tile, grey', 'Ceramic', (.62, .63, .62), 0), 'tile-b': ('Floor tile, light grey', 'Ceramic', (.70, .71, .69), 0), 'delft': ('Wall tile, white', 'Ceramic', (.90, .92, .92), 0), 'delft-b': ('Wall tile, blue', 'Ceramic', (.36, .50, .70), 0),
    'white': ('Sanitary ware', 'Ceramic', (.95, .95, .94), 0), 'chrome': ('Chrome', 'Steel', (.78, .80, .82), 0), 'unit': ('Kitchen unit', 'Wood', (.24, .32, .38), 0), 'top': ('Worktop', 'Stone', (.86, .85, .81), 0), 'plate': ('White enamel', 'Steel', (.90, .90, .89), 0), 'plate-2': ('Grey enamel', 'Steel', (.70, .71, .72), 0), 'car-glass': ('Dark glass', 'Glass', (.10, .12, .14), 0),
    'sofa': ('Sofa, blue grey', 'Textile', (.36, .45, .52), 0), 'cushion': ('Cushion, ochre', 'Textile', (.80, .60, .28), 0), 'rug': ('Wool, warm grey', 'Textile', (.72, .66, .58), 0), 'bed': ('Bed linen', 'Textile', (.93, .92, .89), 0), 'door-old': ('Furniture oak', 'Wood', (.55, .41, .27), 0),
    'waste': ('Waste pipe, falls by itself', 'PVC', (.20, .62, .36), 0), 'pumped': ('Waste pipe of the basement', 'PVC', (.86, .33, .20), 0), 'press': ('Pressure pipe', 'PE', (.90, .55, .12), 0), 'rain': ('Rainwater pipe', 'PVC', (.18, .46, .82), 0),
    'pit': ('Pit, polyethylene', 'PE', (.24, .25, .27), 0), 'pump': ('Pump', 'Cast iron', (.13, .32, .55), 0), 'valve': ('Valve', 'Brass', (.78, .62, .25), 0), 'zinc': ('Zinc', 'Zinc', (.60, .63, .65), 0), 'cable': ('Cable', 'Copper', (.12, .12, .12), 0),
}
BRICK, PAN, OAK, TILE = ('brick-a', 'brick-b', 'brick-a', 'brick-c'), ('pan-a', 'pan-b', 'pan-a', 'pan-c'), ('oak-a', 'oak-b', 'oak-c'), ('tile-a', 'tile-b')

m = Model('canal-house', 'House by a canal and its drains (demo)', NOTE, (LAT, LON), YAW, FLOOR, MAT, 'Voorstraat, Delft', 'House with a basement (demo)', long_name='Drains of a house against the public sewer')
m.f.by_type('IfcProjectedCRS')[0].VerticalDatum = 'NAP'

X, D, T, TB = 3.2, 11.0, .32, .30                                        # half the front, depth, brick wall, concrete wall
ZB, Z1, Z2, ZE, ZR = -2.60, 3.15, 6.00, 6.90, 10.10                      # basement, first floor, attic, eaves, ridge
B = m.storey('Basement', ZB, 'Floor at %.2f m NAP' % (ZB + FLOOR)); G = m.storey('Ground floor', 0.0, 'Floor at %.2f m NAP' % FLOOR)
F1 = m.storey('First floor', Z1); A = m.storey('Attic', Z2); LEVEL = {id(B): ZB, id(G): 0.0, id(F1): Z1, id(A): Z2}
STREET_Z = STREET - FLOOR


def put(cls, name, lv, k, ptype=None, mat=None, **more):
    """A piece drawn in the frame of the house, hung on its storey."""
    return m.add(cls, name, lv, k, mat, z=-LEVEL[id(lv)], ptype=ptype, **more)


# ── The shell ─────────────────────────────────────────────────────────────────
def brick(k, x0, x1, z0, z1, holes=(), y=0.0, seed=1): return clad(k, BRICK, x0, x1, z0, z1, .22, .065, holes, y - .004, .010, .5, seed)


WINS = [(-.95, .85, .05, 2.75), (1.25, .85, .05, 2.75)]                  # ground floor: left edge, width, sill, head
DOOR = (-2.75, 1.05, -.0, 2.75)
UPPER = [(-2.65, .95), (-.475, .95), (1.70, .95)]
front = [(a, c, a + w, d) for a, w, c, d in WINS] + [(DOOR[0], 0.0, DOOR[0] + DOOR[1], DOOR[3])]
high = [(a, Z1 + .55, a + w, Z1 + 2.45) for a, w in UPPER]
STEPS = [(X, ZE + .55), (2.55, ZE + 1.25), (1.9, ZE + 1.95), (1.25, ZE + 2.65), (.6, ZE + 3.45)]     # half width, top
k = Kit(); low = STREET_Z - .25
wall(k, 'mortar', 'plaster', 'plaster', -X, X, low, STEPS[0][1], T, front + high, ends=False)
brick(k, -X, X, low, STEPS[0][1], front + high)
top = STEPS[0][1]; attic = (-.45, Z2 + .75, .45, Z2 + 2.15)
for i, (a, z) in enumerate(STEPS[1:]):
    hole = [(attic[0], max(top, attic[1]), attic[2], min(z, attic[3]))] if attic[1] < z and attic[3] > top else []
    wall(k, 'mortar', 'plaster', 'plaster', -a, a, top, z, T, hole); brick(k, -a, a, top, z, hole, seed=3 + i); top = z
for a, z in STEPS:
    for s in (-1, 1): p, q = s * (a + .05), s * max(0, a - .68); k.box('stone', min(p, q), -.06, z, max(p, q), T + .03, z + .07)
for s in (-1, 1): k.box('mortar', min(s * X, s * (X - .001)), 0, low, max(s * X, s * (X - .001)), T, STEPS[0][1])
for z in (Z1 - .12, Z1 + 2.62, ZE + .30): k.box('stone', -X - .02, -.05, z, X + .02, 0, z + .11, 'n')                     # bands
for a, c, b, d in front + high + [attic]: k.box('stone', a - .10, -.035, d, b + .10, 0, d + .20, 'n').prism('stone', [((a + b) / 2 - .09, d - .0), ((a + b) / 2 + .09, d - .0), ((a + b) / 2 + .13, d + .27), ((a + b) / 2 - .13, d + .27)], 'y', -.06, -.03)
put('IfcWall', 'Street front, stepped gable', G, k, 'SOLIDWALL', 'brick-a')
back = [(-2.4, .02, .3, 2.55), (1.2, 1.05, 2.7, 2.45)]; back_up = [(-2.3, Z1 + .8, -1.2, Z1 + 2.4), (1.0, Z1 + 1.2, 2.2, Z1 + 2.4)]
k = Kit(); w = wall(Kit(), 'mortar', 'plaster', 'plaster', -X, X, low, ZE, T, [(-b, c, -a, d) for a, c, b, d in back + back_up]); brick(w, -X, X, low, ZE, [(-b, c, -a, d) for a, c, b, d in back + back_up], seed=9)
k.merge(w, 0, D, 0, PI)
def gable(k, y, face):                                                   # the triangle under the roof
    pts = [(-X, y, ZE), (X, y, ZE), (0, y, ZR)]; k['mortar' if face < 0 else 'plaster'].face(*(pts if face < 0 else pts[::-1]))
g = Kit(); gable(g, 0, -1); gable(g, T, 1)
n = int((ZR - ZE) / .065)
for j in range(n):
    z0, z1 = ZE + j * .065, ZE + (j + 1) * .065; a = X * (1 - (z1 - ZE) / (ZR - ZE))
    if a > .15: brick(g, -a, a, z0, z1, seed=20 + j)
k.merge(g, 0, D, 0, PI); put('IfcWall', 'Garden wall', G, k, 'SOLIDWALL', 'brick-a')
for s, name in ((-1, 'left'), (1, 'right')):
    w = wall(Kit(), 'mortar', 'plaster', None, 0, D - 2 * T, low, ZE, T, ends=False); brick(w, -T, D - T, low, ZE, seed=30 + s)
    k = Kit().merge(w, X, T, 0, PI / 2) if s > 0 else Kit().merge(w, -X, D - T, 0, -PI / 2)
    put('IfcWall', f'Side wall, {name}', G, k, 'SOLIDWALL', 'brick-a')

# Windows with small panes, the door with its light, and the stoop
def sashes(w, h, rows=4, cols=2):
    k = H.window(w, h, 'wood-white', leaves=1, sill='hard', box=False, deep=.10)
    for i in range(1, cols): k.box('wood-white', w * i / cols - .012, .128, .06, w * i / cols + .012, .15, h - .06, 'bt')
    for j in range(1, rows): t = .028 if j * 2 == rows else .012; k.box('wood-white', .06, .126, h * j / rows - t, w - .06, .152, h * j / rows + t, 'we')
    return k
n = 0
for lv, holes, rows in ((G, front[:2], 4), (F1, high, 4), (A, [attic], 3)):
    for a, c, b, d in holes: n += 1; put('IfcWindow', f'Window {n}', lv, Kit().merge(sashes(b - a, d - c, rows), a, 0, c), 'WINDOW', 'wood-white', OverallHeight=round(d - c, 3), OverallWidth=round(b - a, 3))
for lv, holes in ((G, back), (F1, back_up)):
    for a, c, b, d in holes:
        n += 1; put('IfcWindow', f'Window {n}', lv, Kit().merge(H.window(b - a, d - c, 'wood-white', leaves=2, sill='hard', box=False, deep=.10, door=c < .1), b, D, c, PI), 'WINDOW', 'wood-white', OverallHeight=round(d - c, 3), OverallWidth=round(b - a, 3))
a, w = DOOR[0], DOOR[1]
k = Kit()
for x0, x1 in ((a, a + .08), (a + w - .08, a + w)): k.box('wood-white', x0, .10, 0, x1, .20, 2.75)
k.box('wood-white', a + .08, .10, 2.12, a + w - .08, .20, 2.20).box('wood-white', a + .08, .10, 2.67, a + w - .08, .20, 2.75).box('green', a + .08, .13, .01, a + w - .08, .18, 2.12)
k.box('glass', a + .08, .145, 2.20, a + w - .08, .155, 2.67)
for z0, z1 in ((.18, .85), (1.0, 1.95)): k.box('green', a + .2, .115, z0, a + w - .2, .13, z1, 'n')
k.tube('valve', [(a + w - .16, .13, 1.0), (a + w - .16, .07, 1.0)], .012, 8).lathe('valve', [(.03, .985), (.034, 1.0), (.03, 1.015)], 14, a + w - .16, .07, 'tb')
put('IfcDoor', 'Front door', G, k, 'DOOR', 'green', OverallHeight=2.75, OverallWidth=w)
k = Kit()
for i in range(2): k.soft('hard', a - .15, -.95 + i * .32, STREET_Z + i * .15, a + w + .15, -.002, STREET_Z + (i + 1) * .15, .012, 'x')
put('IfcSlab', 'Stoop', G, k, 'LANDING', 'hard')
k = Kit()
for x in (a - .12, a + w + .12):
    k.tube('steel-dark', [(x, -.60, STREET_Z + .15), (x, -.60, .85)], .014, 8).tube('steel-dark', [(x, -.60, .85), (x, .0, .95)], .016, 8).lathe('valve', [(.001, .85), (.03, .88), (.001, .915)], 14, x, -.60)
put('IfcRailing', 'Rails of the stoop', G, k, 'HANDRAIL', 'steel-dark')

# Roof
k = Kit(); rise, run = ZR - ZE, X + .12; L = math.hypot(rise * run / X, run); nr, nc = round(L / .30), round((D - T) / .21)
for s in (-1, 1):
    P = lambda u, v, h=0.0: (s * (run * (1 - v)) + s * h * rise / math.hypot(rise, X), T + u, ZE - .12 * rise / X + v * rise * run / X + h * X / math.hypot(rise, X))
    for j in range(nr):
        for i in range(nc):
            me = k[PAN[mesh_kit._pick(i, j, 5 + s) % 4]]; u0, du = i * (D - T + .10) / nc, (D - T + .10) / nc; v0, v1 = j / nr, (j + 1.12) / nr
            prof = ((0, .035), (.25, .055), (.5, .03), (.8, .0), (1, .035))
            for (p, a0), (q, a1) in zip(prof, prof[1:]):
                f = [P(u0 + p * du, v0, a0 + .03), P(u0 + q * du, v0, a1 + .03), P(u0 + q * du, min(v1, 1), a1), P(u0 + p * du, min(v1, 1), a0)]; me.face(*(f if s > 0 else f[::-1]))
    f = [P(0, 0, -.02), P(D - T + .10, 0, -.02), P(D - T + .10, 1, -.02), P(0, 1, -.02)]; k['oak-b'].face(*(f if s < 0 else f[::-1]))
    f = [P(0, 0, -.16), P(D - T, 0, -.16), P(D - T, 1, -.16), P(0, 1, -.16)]; k['plaster-2'].face(*(f if s < 0 else f[::-1]))
for i in range(27): k.tube(PAN[i % 4], [(0, T + i * .40, ZR + .13), (0, T + i * .40 + .42, ZR + .15)], .11, 10)
put('IfcRoof', 'Pantile roof', A, k, 'GABLE_ROOF', 'pan-a')
k = Kit().box('brick-a', .9, 7.6, ZE + 1.4, 1.75, 8.3, ZR + 1.1, 'b').box('stone', .84, 7.54, ZR + 1.1, 1.81, 8.36, ZR + 1.18)
for x in (1.12, 1.52): k.lathe('pan-a', [(.10, ZR + 1.18), (.085, ZR + 1.5), (.10, ZR + 1.52)], 18, x, 7.95)
put('IfcChimney', 'Chimney', A, k, None, 'brick-a')

# Floors, basement box and stairs
HOLE = (-2.88, 4.2, -1.95, 7.6)
IN = (-X + T, T, X - T, D - T)
for lv, z, name, t in ((G, 0.0, 'Ground floor slab', .28), (F1, Z1, 'First floor', .26), (A, Z2, 'Attic floor', .22)):
    k = plate(Kit(), 'mortar', 'plaster-2', 'concrete', *IN, z - t, z - .015, [HOLE]); put('IfcSlab', name, lv, k, 'FLOOR', 'concrete')
WC, BATH = (.95, 4.9, IN[2], 6.35), (.35, 4.4, IN[2], 7.1)
k = floor(Kit(), OAK, *IN, .16, 1.9, 0.0, [HOLE, WC], .003, .5, 2); put('IfcCovering', 'Oak floor, ground floor', G, k, 'FLOORING', 'oak-a')
k = floor(Kit(), OAK, *IN, .16, 1.9, Z1, [HOLE, BATH], .003, .5, 3); put('IfcCovering', 'Oak floor, first floor', F1, k, 'FLOORING', 'oak-a')
k = floor(Kit(), OAK, *IN, .16, 1.9, Z2, [HOLE], .003, .5, 4); put('IfcCovering', 'Oak floor, attic', A, k, 'FLOORING', 'oak-a')
SUMP = (1.55, 1.15)                                                      # middle of the pit
pit = (SUMP[0] - .36, SUMP[1] - .36, SUMP[0] + .36, SUMP[1] + .36)
k = plate(Kit(), 'concrete', 'concrete', 'concrete', -X, 0, X, D, ZB - .30, ZB - .012, [pit]); put('IfcSlab', 'Basement slab', B, k, 'BASESLAB', 'concrete')
k = floor(Kit(), TILE, -X + TB, TB, X - TB, D - TB, .30, .30, ZB, [pit], .004, 0, 5); put('IfcCovering', 'Basement tiles', B, k, 'FLOORING', 'tile-a')
k = Kit(); wall(k, 'concrete', 'plaster', None, -X, X, ZB - .30, low, TB, ends=False); put('IfcWall', 'Basement wall, street', B, k, 'SOLIDWALL', 'concrete')
k = Kit().merge(wall(Kit(), 'concrete', 'plaster', None, -X, X, ZB - .30, low, TB, ends=False), 0, D, 0, PI); put('IfcWall', 'Basement wall, garden', B, k, 'SOLIDWALL', 'concrete')
for s, name in ((-1, 'left'), (1, 'right')):
    w = wall(Kit(), 'concrete', 'plaster', None, 0, D, ZB - .30, low, TB, ends=False); k = Kit().merge(w, X, 0, 0, PI / 2) if s > 0 else Kit().merge(w, -X, D, 0, -PI / 2)
    put('IfcWall', f'Basement wall, {name}', B, k, 'SOLIDWALL', 'concrete')
def stairs(z0, z1, n):
    f = Kit(); r, g_, w = (z1 - z0) / n, 3.3 / (n - 1), .90
    for i in range(n - 1): f.box('oak-b', 0, i * g_ - .02, (i + 1) * r - .035, w, (i + 1) * g_, (i + 1) * r).box('wood-white', .02, i * g_, i * r, w - .02, i * g_ + .015, (i + 1) * r - .035)
    for x in (-.03, w): f.prism('wood-white', [(0, -.02), (3.3, z1 - z0 - r - .1), (3.3, z1 - z0 - .02), (3.1, z1 - z0 - .02), (0, .22)], 'x', x, x + .03)
    return f
for lv, z0, z1, n, name in ((B, ZB, 0.0, 14, 'Stair to the basement'), (G, 0.0, Z1, 17, 'Stair to the first floor'), (F1, Z1, Z2, 16, 'Stair to the attic')):
    put('IfcStairFlight', name, lv, Kit().merge(stairs(z0, z1, n), HOLE[0] + .02, HOLE[1] + .03, z0), 'STRAIGHT', 'oak-b')
for lv, z, name in ((G, 0.0, 'Rail, ground floor'), (F1, Z1, 'Rail, first floor'), (A, Z2, 'Rail, attic')):
    k = Kit(); x, y0, y1 = HOLE[2] + .03, HOLE[1], HOLE[3]
    k.tube('oak-b', [(x, y0, z + .95), (x, y1, z + .95)], .024, 10)
    for i in range(33): k.tube('wood-white', [(x, y0 + i * (y1 - y0) / 32, z), (x, y0 + i * (y1 - y0) / 32, z + .94)], .011, 6)
    put('IfcRailing', name, lv, k, 'GUARDRAIL', 'oak-b')

# Partitions of the wet rooms
def room(lv, name, r, z, h, door_at, seed):
    x0, y0, x1, y1 = r; k = Kit(); d = (door_at, 0, door_at + .78, 2.08)
    wall(k, 'plaster', 'delft', 'wood-white', x0 - .09, x1, z, z + h, .09, y=y0 - .09); k.merge(wall(Kit(), 'plaster', 'delft', 'wood-white', -x1, -x0 + .09, z, z + h, .09), 0, y1 + .09, 0, PI)
    k.merge(wall(Kit(), 'plaster', 'delft', 'wood-white', -(y1 + .09), -(y0 - .09), z, z + h, .09, [(-(d[2]), z, -d[0], z + d[3])], ends=False), x0 - .09, 0, 0, -PI / 2)
    put('IfcWall', f'Partitions, {name}', lv, k, 'PARTITIONING', 'plaster')
    q = floor(Kit(), TILE, x0, y0, x1, y1, .20, .20, z, (), .004, 0, seed); put('IfcCovering', f'Tiles, {name}', lv, q, 'FLOORING', 'tile-a')
    k = Kit().merge(H.door(.70, 2.02, 'wood-white', 'wood-white', 'panel', 1.2, .09), x0 - .09, d[0] + .39, z, -PI / 2); put('IfcDoor', f'Door, {name}', lv, k, 'DOOR', 'wood-white', OverallHeight=2.02, OverallWidth=.70)
room(G, 'toilet', WC, 0.0, 2.85, 5.2, 6); room(F1, 'bathroom', BATH, Z1, 2.6, 4.6, 7)
SHOWER_B = (.95, 7.6, X - TB, 10.7); room(B, 'basement shower room', SHOWER_B, ZB, 2.3, 9.6, 8)
for a, b, c, lv, z in (('0.1', 'Toilet', WC, G, 0), ('1.1', 'Bathroom', BATH, F1, Z1), ('-1.1', 'Basement shower room', SHOWER_B, B, ZB)): m.space(a, b, lv, (c[2] - c[0]) * (c[3] - c[1]), 2.4)
m.space('0.2', 'Kitchen and living room', G, 38.0, 2.87); m.space('-1.2', 'Laundry and pump', B, 30.0, 2.3); m.space('1.2', 'Bedrooms', F1, 36.0, 2.6)


# ── Things that drain ────────────────────────────────────────────────────────
def toilet(): return Kit().soft('white', -.19, -.20, .36, .19, 0, .86, .03).lathe('white', [(.10, 0), (.12, .20), (.18, .35), (.195, .40), (.185, .42)], 28, 0, -.42, 't').soft('white', -.17, -.44, .28, .17, -.18, .42, .03).soft('plate-2', -.10, -.206, .72, .10, -.199, .78, .01, 'y')
def basin(): return Kit().soft('oak-a', -.40, -.46, .42, .40, 0, .78, .01, 'x').soft('white', -.42, -.48, .78, .42, 0, .88, .05).box('car-glass', -.36, -.42, .8805, .36, -.10, .8815, 'b').tube('chrome', [(0, -.06, .88), (0, -.06, 1.05), (0, -.19, 1.04)], .013, 10).box('glass', -.40, -.012, 1.10, .40, -.002, 1.95)
def tray(w=.9, d=.9): return Kit().soft('white', -w / 2, -d, 0, w / 2, 0, .035, .02).lathe('chrome', [(.045, .036), (.045, .038)], 18, 0, -d / 2, 't').tube('chrome', [(0, -.03, 1.0), (0, -.03, 2.05), (0, -.30, 2.08)], .012, 10).lathe('chrome', [(.11, 2.05), (.11, 2.065)], 24, 0, -.30, 'tb').box('glass', w / 2 - .01, -d, .035, w / 2, 0, 1.95)
def bath():
    k = Kit().soft('white', -.85, -.75, 0, .85, 0, .54, .06); k.box('delft', -.74, -.65, .5405, .74, -.10, .5415, 'b'); return k.tube('chrome', [(-.6, -.05, .54), (-.6, -.05, .75), (-.6, -.20, .74)], .014, 10)
def term(name, lv, k, ptype, x, y, z, yaw=0.0, cls='IfcSanitaryTerminal'): return put(cls, name, lv, Kit().merge(k, x, y, z, yaw), ptype)
WX = IN[2]                                                               # the right wall, where the pipes are
T_G = term('Toilet, ground floor', G, toilet(), 'TOILETPAN', WX, 5.75, 0, -PI / 2)
S_G = term('Hand basin, ground floor', G, Kit().merge(basin(), 0, 0, 0), 'WASHHANDBASIN', 1.55, WC[1] + .01, 0, PI)
T_1 = term('Toilet, first floor', F1, toilet(), 'TOILETPAN', WX, 5.10, Z1, -PI / 2)
S_1 = term('Basin, first floor', F1, basin(), 'WASHHANDBASIN', 1.0, BATH[3], Z1, 0)
B_1 = term('Bath', F1, bath(), 'BATH', WX - .86, BATH[3], Z1, 0)
D_1 = term('Shower, first floor', F1, tray(), 'SHOWER', .82, BATH[1] + .0, Z1, PI)
D_B = term('Shower, basement', B, tray(), 'SHOWER', 1.45, SHOWER_B[3], ZB, 0)
T_B = term('Toilet, basement', B, toilet(), 'TOILETPAN', X - TB, 8.45, ZB, -PI / 2)
S_B = term('Basin, basement', B, basin(), 'WASHHANDBASIN', 2.35, SHOWER_B[3], ZB, 0)
k = Kit()                                                                # kitchen along the right wall, at the garden
for j in range(5): y = 7.45 + j * .63; k.box('unit', WX - .60, y, .10, WX - .02, y + .63, .86).box('unit', WX - .622, y + .004, .11, WX - .60, y + .626, .85).soft('valve', WX - .645, y + .20, .78, WX - .622, y + .43, .792, .005, 'y')
k.soft('top', WX - .64, 7.42, .86, WX - .005, 10.63, .90, .006, 'y').box('car-glass', WX - .55, 8.2, .90, WX - .08, 8.8, .908)
put('IfcFurniture', 'Kitchen units', G, k, None, 'unit')
k = Kit().box('chrome', WX - .54, 9.35, .9005, WX - .12, 9.95, .9035).box('plate-2', WX - .50, 9.39, .9036, WX - .16, 9.91, .904).tube('chrome', [(WX - .08, 9.65, .90), (WX - .08, 9.65, 1.2), (WX - .15, 9.65, 1.28), (WX - .27, 9.65, 1.24)], .013, 10)
K_G = put('IfcSanitaryTerminal', 'Kitchen sink', G, k, 'SINK')
W_B = term('Washing machine', B, H.washer(), 'WASHINGMACHINE', X - TB - .62, 3.6, ZB, -PI / 2, 'IfcElectricAppliance')
k = Kit().lathe('chrome', [(.09, ZB + .001), (.09, ZB + .004)], 24, .2, 4.4, 't'); 
for i in range(5): k.box('car-glass', .2 - .06, 4.4 - .052 + i * .023, ZB + .0045, .2 + .06, 4.4 - .044 + i * .023, ZB + .005, 'b')
FD = put('IfcWasteTerminal', 'Floor drain, basement', B, k, 'FLOORWASTE')

# Furniture, for the size of the rooms
def thing(name, lv, k, x=0.0, y=0.0, z=0.0, yaw=0.0): return put('IfcFurniture', name, lv, Kit().merge(k, x, y, z, yaw), None)


k = Kit(); sofa(k, 0, 0); thing('Sofa', G, k, IN[2] - .05, 1.55, 0, PI / 2)
thing('Rug', G, Kit().box('rug', .15, 1.7, .001, 1.75, 3.6, .012, 'b')); k = Kit().soft('door-old', .55, 2.25, .34, 1.25, 3.1, .38, .01)
for a in (.6, 1.17):
    for b in (2.3, 3.02): k.box('door-old', a, b, 0, a + .035, b + .035, .34)
thing('Low table', G, k)
k = Kit().soft('door-old', .2, 8.0, .72, 1.0, 9.8, .76, .01)
for a in (.24, .92):
    for b in (8.05, 9.7): k.box('door-old', a, b, 0, a + .045, b + .045, .72)
thing('Table', G, k)
for i, (a, b, t) in enumerate(((-.05, 8.5, PI / 2), (-.05, 9.3, PI / 2), (1.25, 8.5, -PI / 2), (1.25, 9.3, -PI / 2))): thing(f'Chair {i + 1}', G, H.chair('door-old'), a, b, 0, t)
thing('Double bed', F1, bed(0, 0, 1.6, 2.05), IN[2] - .10, .95, Z1, PI / 2); thing('Bed', F1, bed(0, 0, .95, 2.05), IN[2] - .10, 8.2, Z1, PI / 2)
thing('Wardrobe', F1, Kit().soft('wood-white', 1.35, 3.55, Z1, 2.75, 4.12, Z1 + 2.15, .01))
k = Kit()
for j in range(4): k.box('steel', 1.75, 4.55 + j * 0, ZB + .3 + j * .5, 2.85, 5.0, ZB + .33 + j * .5)
for a in (1.76, 2.81):
    for b in (4.56, 4.96): k.box('steel', a, b, ZB, a + .03, b + .03, ZB + 1.9)
for i, (a, z, c) in enumerate(((1.85, .33, 'unit'), (2.3, .33, 'rug'), (1.9, .83, 'cushion'), (2.35, .83, 'unit'), (2.05, 1.33, 'rug'))): k.soft(c, a, 4.6, ZB + z, a + .38, 4.93, ZB + z + .28, .01)
thing('Shelf with boxes', B, k)

# ── Drains ────────────────────────────────────────────────────────────────────
GRAV, PUMPED, RAIN = [T_G, S_G, T_1, S_1, B_1, D_1, K_G], [D_B, T_B, S_B, W_B, FD], []
E = m.E


def pipe(name, lv, pts, d, group, mat, invert=None, fall=None, cls='IfcPipeSegment', ptype='RIGIDSEGMENT'):
    """`pts`: the INSIDE BOTTOM of the pipe where it lies, its axis where it stands."""
    k = Kit(); up = d / 2 if invert is not None else 0.0
    k.tube(mat, [(x, y, z + up) for x, y, z in pts], d / 2 + .004, 14); e = put(cls, name, lv, k, ptype)
    props = {'NominalDiameter_mm': int(round(d * 1000))}
    if invert is not None:
        a, b = pts[0][2] + FLOOR, pts[-1][2] + FLOOR; run = sum(math.dist(p[:2], q[:2]) for p, q in zip(pts, pts[1:]))
        props.update({'InvertStart_m_NAP': round(a, 3), 'InvertEnd_m_NAP': round(b, 3), 'Length_m': round(run, 2)})
        m.pset('Pset_PipeSegmentOccurrence', [e], {'Gradient': E('IfcPositiveRatioMeasure', round((a - b) / run, 5)), 'InvertElevation': E('IfcLengthMeasure', round(b, 3))}, name)
    m.pset('IFCVO_Drain', [e], props, name); group.append(e); return e


def drop(p, q, by=.01): return (*q, p[2] - by * math.dist(p[:2], q))     # the next bottom, `by` metres in a metre


def bend(name, lv, x, y, z, d, group, mat): e = put('IfcPipeFitting', name, lv, Kit().merge(Kit().lathe(mat, [(.0, -d * .62), (d * .44, -d * .44), (d * .62, 0), (d * .44, d * .44), (.0, d * .62)], 16), x, y, z), 'JUNCTION'); group.append(e)


SX, SY = 2.62, 6.72                                                      # the soil stack
Z0 = -.42                                                                # bottom of the collector under the ground floor, at the stack
a0 = (SX, SY, Z0); a1 = drop(a0, (SX, .62)); STD = .125
zt = ZE + (X - SX) * (ZR - ZE) / X                                       # the tiles over the stack
pipe('Soil stack and its vent', F1, [(SX, SY, Z0 + .05), (SX, SY, zt + .75)], .110, GRAV, 'waste')
pipe('Collector under the ground floor', B, [a0, a1], STD, GRAV, 'waste', 1)
pipe('Kitchen drain', B, [(SX, 9.65, Z0 + .10), (SX, SY, Z0 + .10 - .0125 * (9.65 - SY))], .075, GRAV, 'waste', 1)
pipe('Kitchen drop', G, [(WX - .33, 9.65, .55), (WX - .33, 9.65, .12), (SX, 9.65, .10), (SX, 9.65, Z0 + .12)], .050, GRAV, 'waste')
pipe('Toilet drop, ground floor', G, [(WX - .16, 5.75, .18), (SX, 5.75, .02), (SX, 5.75, Z0 + .12)], .110, GRAV, 'waste')
pipe('Basin drain, ground floor', G, [(1.55, WC[1] + .12, .50), (1.55, WC[1] + .12, -.16), (SX, WC[1] + .12, -.19), (SX, WC[1] + .12, Z0 + .12)], .050, GRAV, 'waste')
zf = Z1 - .15
pipe('Bathroom branch', F1, [(SX, 5.10, zf), (SX, SY, zf - .02)], .110, GRAV, 'waste', 1)
pipe('Toilet drop, first floor', F1, [(WX - .16, 5.10, Z1 + .18), (SX, 5.10, Z1 + .02), (SX, 5.10, zf + .06)], .110, GRAV, 'waste')
pipe('Shower drain, first floor', F1, [(.82, 4.85, Z1 + .0), (.82, 4.85, zf + .07), (SX, 5.3, zf + .055)], .050, GRAV, 'waste')
pipe('Basin drain, first floor', F1, [(1.0, 6.85, Z1 + .60), (1.0, 6.85, zf + .07), (SX, SY + .02, zf + .055)], .050, GRAV, 'waste')
pipe('Bath drain', F1, [(1.45, 6.72, Z1 + .05), (1.45, 6.72, zf + .10), (SX, SY, zf + .085)], .050, GRAV, 'waste')
OUT_Z = -1.12                                                            # bottom of the pipe where it leaves the house
c0 = (SX, .62, OUT_Z); JX = SX; crown = sewer(JX) + SEWER['d']
pipe('Drop inside the front wall', B, [(SX, .62, a1[2] + .06), (SX, .62, OUT_Z + .06)], STD, GRAV, 'waste')
c1 = drop(c0, (SX, -1.35)); c2 = drop(c1, (SX, -AWAY))
pipe('Drain through the wall', B, [c0, c1], STD, GRAV, 'waste', 1); pipe('House connection to the sewer', B, [c1, c2], STD, GRAV, 'waste', 1)
pipe('Drop onto the crown of the sewer', B, [(SX, -AWAY, c2[2] + .06), (SX, -AWAY, crown)], STD, GRAV, 'waste')
for n_, (x, y, z) in enumerate(((SX, SY, Z0 + .06), (SX, .62, a1[2] + .06), (SX, .62, OUT_Z + .06), (SX, -AWAY, c2[2] + .06), (SX, SY, zf + .04), (SX, 5.10, zf + .05), (SX, 9.65, Z0 + .13), (SX, 5.75, Z0 + .05))): bend(f'Junction {n_ + 1}', B if z < 0 else F1, x, y, z, .15 if n_ < 6 else .11, GRAV, 'waste')
def chamber(name, x, y, zt, zb, r, group, mat='pit'):
    k = Kit().lathe(mat, [(r, zb), (r, zt - .05)], 24, x, y, 'b').lathe(mat, [(r - .012, zt - .05), (r - .012, zb + .01)], 24, x, y).lathe('steel-dark', [(r + .03, zt - .05), (r + .03, zt + .004)], 24, x, y, 'tb'); e = put('IfcDistributionChamberElement', name, B, k, 'INSPECTIONCHAMBER'); group.append(e); return e
chamber('Inspection chamber', SX, -1.35, STREET_Z, c1[2] - .05, .16, GRAV)

# The basement: everything falls to the pit
u0 = (2.35, 10.35, ZB - .52); u1 = drop(u0, (2.35, SUMP[1] + .9), .0125); u2 = drop(u1, (SUMP[0], SUMP[1] + .28), .0125)
pipe('Collector under the basement slab', B, [u0, u1, u2], .110, PUMPED, 'pumped', 1)
pipe('Toilet drop, basement', B, [(X - TB - .16, 8.45, ZB + .18), (2.35, 8.45, ZB + .02), (2.35, 8.45, u0[2] + .04)], .110, PUMPED, 'pumped')
pipe('Shower drain, basement', B, [(1.45, 10.25, ZB), (1.45, 10.25, u0[2] + .10), (2.35, 10.2, u0[2] + .07)], .050, PUMPED, 'pumped')
pipe('Basin drain, basement', B, [(2.35, 10.45, ZB + .50), (2.35, 10.45, u0[2] + .06), (2.35, 10.3, u0[2] + .055)], .050, PUMPED, 'pumped')
pipe('Washing machine drain', B, [(X - TB - .05, 3.98, ZB + .75), (X - TB - .05, 3.98, ZB - .30), (2.35, 3.98, ZB - .46)], .050, PUMPED, 'pumped')
pipe('Floor drain pipe', B, [(.2, 4.4, ZB), (.2, 4.4, ZB - .36), (2.35, 4.1, ZB - .43)], .075, PUMPED, 'pumped')
PB = ZB - 1.25
k = Kit().lathe('pit', [(.33, PB), (.33, ZB - .02)], 32, *SUMP, 'b').lathe('pit', [(.315, ZB - .02), (.315, PB + .015)], 32, *SUMP).lathe('pit', [(.0, PB + .015), (.315, PB + .015)][::-1], 32, *SUMP)
SP = put('IfcDistributionChamberElement', 'Pump pit', B, k, 'SUMP'); PUMPED.append(SP)
m.pset('IFCVO_Drain', [SP], {'Bottom_m_NAP': round(PB + FLOOR, 3), 'InletInvert_m_NAP': round(u2[2] + FLOOR, 3)}, 'pit')
k = Kit().lathe('steel', [(.36, ZB - .004), (.36, ZB + .006)], 32, *SUMP, 't').soft('steel-dark', SUMP[0] - .06, SUMP[1] - .01, ZB + .006, SUMP[0] + .06, SUMP[1] + .01, ZB + .022, .004, 'x'); put('IfcCovering', 'Cover of the pump pit', B, k, 'FLOORING', 'steel')
px, py = SUMP[0] - .08, SUMP[1] - .05
k = Kit().lathe('pump', [(.10, PB + .05), (.135, PB + .07), (.135, PB + .16), (.10, PB + .19), (.095, PB + .40), (.06, PB + .44)], 26, px, py, 'tb')
for i in range(10): t = i * PI / 5; k.box('pump', px + .093 * math.cos(t) - .004, py + .093 * math.sin(t) - .004, PB + .2, px + .11 * math.cos(t) + .004, py + .11 * math.sin(t) + .004, PB + .39)
PU = put('IfcPump', 'Pump', B, k, 'SUBMERSIBLEPUMP'); PUMPED.append(PU)
k = Kit().tube('cable', [(px, py, PB + .44), (px + .04, py + .05, PB + .8), (px + .02, py - .1, ZB - .1)], .007, 6).lathe('pumped', [(.001, PB + .52), (.045, PB + .56), (.045, PB + .62), (.001, PB + .66)], 18, px + .24, py + .05); fl = put('IfcSensor', 'Float switch', B, k, 'LEVELSENSOR', 'pumped'); PUMPED.append(fl)
LOOP = STREET_Z + .55                                                    # over the street: the water of a full sewer stops short of it
QX, QY = 2.80, 1.30                                                       # up along the right wall, and down again nearer the street
path = [(px, py + .11, PB + .12), (px, QY, PB + .12), (px, QY, ZB + .10), (QX, QY, ZB + .10), (QX, QY, LOOP), (QX, .85, LOOP), (QX, .85, Z0 + .16), (SX, .85, Z0 + .10)]
pipe('Pressure pipe, over the level of the street', B, path, .050, PUMPED, 'press')
for nme, zz, c in (('Non-return valve', ZB + .75, 'CHECK'), ('Shut-off valve', ZB + 1.05, 'ISOLATING')):
    k = Kit().lathe('valve', [(.03, zz - .08), (.045, zz - .04), (.045, zz + .04), (.03, zz + .08)], 18, QX, QY, 'tb'); 
    if c == 'ISOLATING': k.tube('steel', [(QX, QY, zz), (QX - .08, QY, zz)], .008, 8).soft('steel-dark', QX - .095, QY - .07, zz - .01, QX - .08, QY + .07, zz + .01, .005, 'y')
    e = put('IfcValve', nme, B, k, c); PUMPED.append(e)

# Rain: two gutters, two downpipes, one pipe to the street
k = Kit()
for s in (-1, 1): 
    y0, y1, x = .02, D + .10, s * (X + .17); q = [(-.075, .10), (-.075, .0), (-.045, -.045), (.045, -.045), (.075, .0), (.075, .10), (.067, .10), (.067, .0), (.04, -.037), (-.04, -.037), (-.067, .0), (-.067, .10)]
    for (a, b), (c, d) in zip(q, q[1:]): f = [(x + a, y0, ZE - .20 + b), (x + a, y1, ZE - .20 + b), (x + c, y1, ZE - .20 + d), (x + c, y0, ZE - .20 + d)]; k['zinc'].face(*f)
gut = put('IfcPipeSegment', 'Zinc gutters', A, k, 'GUTTER'); RAIN.append(gut)
RY, RZ = -.55, -1.00
pipe('Downpipe, left', G, [(-X - .17, .55, ZE - .25), (-X - .17, .55, RZ + .06)], .080, RAIN, 'rain'); pipe('Downpipe, right', G, [(X + .17, .55, ZE - .25), (X + .17, .55, RZ - .02)], .080, RAIN, 'rain')
RX = 1.35
r0 = (-X - .17, .55, RZ); r1 = drop(r0, (-X - .17, RY)); r2 = drop(r1, (RX, RY)); pipe('Rain drain, left', B, [r0, r1, r2], .110, RAIN, 'rain', 1)
s0 = (X + .17, .55, RZ - .01); s1 = drop(s0, (X + .17, RY)); s2 = (RX, RY, r2[2]); pipe('Rain drain, right', B, [s0, s1, s2], .110, RAIN, 'rain', 1)
r3 = drop(r2, (RX, -1.35)); r4 = drop(r3, (RX, -AWAY)); pipe('Rain drain to the boundary', B, [r2, r3], .110, RAIN, 'rain', 1); pipe('Rain connection to the sewer', B, [r3, r4], .110, RAIN, 'rain', 1)
pipe('Drop of the rain drain onto the sewer', B, [(RX, -AWAY, r4[2] + .055), (RX, -AWAY, sewer(RX) + SEWER['d'])], .110, RAIN, 'rain')
chamber('Rain chamber', RX, -1.35, STREET_Z, r3[2] - .05, .16, RAIN)

# ── Systems ───────────────────────────────────────────────────────────────────
for name, kind, els in (('Waste water that falls to the sewer by itself', 'WASTEWATER', GRAV), ('Waste water of the basement, lifted by a pump', 'SEWAGE', PUMPED), ('Rainwater', 'RAINWATER', RAIN)):
    s = E('IfcDistributionSystem', m.gid('system/' + kind), m.OH, name, None, None, name, kind); E('IfcRelAssignsToGroup', m.gid('rel/system/' + kind), m.OH, None, None, els, None, s)
LEVELS = {
    'sewer_invert': round(sewer(SX) + FLOOR, 2), 'sewer_crown': round(crown + FLOOR, 2), 'house_out': round(c0[2] + FLOOR, 2), 'house_at_sewer': round(c2[2] + FLOOR, 2),
    'over_crown': round(c2[2] - crown, 2), 'over_invert': round(c2[2] - sewer(SX), 2), 'basement_floor': round(ZB + FLOOR, 2), 'basement_inlet': round(u2[2] + FLOOR, 2), 'under_invert': round(sewer(SX) - u2[2], 2), 'loop': round(LOOP + FLOOR, 2), 'street': STREET}


# ── The scene: this file, and the sewers of the street as the register serves them today ──
WFS = 'https://service.pdok.nl/rioned/beheerstedelijkwater/wfs/v1_0?service=WFS&version=2.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:4326&count=1000&bbox=52.0112,4.3535,52.0162,4.3600,urn:ogc:def:crs:EPSG::4326&typeNames=beheerstedelijkwater:'
KINDS = (('GemengdRiool', 'Waste and rain together', '#b4562c'), ('Hemelwaterriool', 'Rain only', '#2f7fe0'), ('Drain', 'Drain of the ground water', '#2aa06a'))


def look(color):
    return {'point': {'symbol': {'kind': 'primitive', 'shape': 'cylinder'}, 'color': color, 'size': 1, 'shaft': {'widthField': 'breedtePut', 'depthField': 'hoogtePut', 'unitM': .001, 'topField': 'maaiveldhoogte'}},
            'line': {'color': color, 'widthM': .5, 'tube': {'widthField': 'breedteLeiding', 'heightField': 'hoogteLeiding', 'unitM': .001, 'startField': 'bobBeginpuntLeiding', 'endField': 'bobEindpuntLeiding'}}}


def layer(name, kind, groups, color):
    return {'name': name, 'source': {'type': 'url', 'url': WFS + kind, 'format': 'geojson'}, 'fetchUrl': WFS + kind, 'heightMode': 'relative', 'visible': True,
            'layerStyle': {'groups': [{'id': k, 'name': n, 'match': 'all', 'filters': [{'field': 'type', 'op': 'contains', 'value': k}], 'style': look(c)} for k, n, c in groups], 'fallback': look(color)},
            'attribution': 'Stedelijk Water, Stichting RIONED / PDOK (CC0)'}


def at(x, y, z): return [round(x, 2), round(z, 2), round(-y, 2)]             # the viewer has y up


def step(title, text, eye, to, ground=None, cut=None):
    s = {'title': title, 'text': text, 'camera': {'position': at(*eye), 'target': at(*to)}}
    if ground: s['ground'] = ground
    if cut: s['section'] = {'point': at(*cut[0]), 'normal': at(*cut[1])}
    return s


TOUR = [                                                                # title and text of each step, in the ten languages of the site
    ({"en": "A house by a canal", "es": "Una casa junto a un canal", "ca": "Una casa al costat d’un canal", "fr": "Une maison au bord d’un canal", "de": "Ein Haus an einer Gracht", "it": "Una casa su un canale", "pt": "Uma casa junto a um canal", "ja": "運河沿いの家", "zh": "运河边的房子", "th": "บ้านริมคลอง"},
     {"en": "A narrow brick house with a basement, as an IFC 4.3 file, on a car park in Delft. The house is invented. The sewer under the street is real.", "es": "Una casa estrecha de ladrillo con sótano, en un archivo IFC 4.3, sobre un aparcamiento de Delft. La casa es inventada. El alcantarillado de la calle es real.", "ca": "Una casa estreta de maó amb soterrani, en un fitxer IFC 4.3, sobre un aparcament de Delft. La casa és inventada. El clavegueram del carrer és real.", "fr": "Une maison étroite en brique avec sous-sol, dans un fichier IFC 4.3, sur un parking de Delft. La maison est inventée. L’égout de la rue est réel.", "de": "Ein schmales Backsteinhaus mit Keller als IFC-4.3-Datei, auf einem Parkplatz in Delft. Das Haus ist erfunden. Der Kanal unter der Straße ist echt.", "it": "Una casa stretta in mattoni con cantina, in un file IFC 4.3, su un parcheggio di Delft. La casa è inventata. La fognatura della strada è reale.", "pt": "Uma casa estreita de tijolo com cave, num ficheiro IFC 4.3, num parque de estacionamento de Delft. A casa é inventada. O esgoto da rua é real.", "ja": "地下室のある細長いれんが造りの家。IFC 4.3のファイルを、デルフトの駐車場に置きました。家は架空ですが、道路の下水道は本物です。", "zh": "一栋带地下室的窄砖房，IFC 4.3 文件，放在代尔夫特的一处停车场上。房子是虚构的，街道下的下水道是真实的。", "th": "บ้านอิฐหลังแคบมีชั้นใต้ดิน เป็นไฟล์ IFC 4.3 วางบนลานจอดรถในเดลฟต์ ตัวบ้านสมมติขึ้น แต่ท่อระบายน้ำใต้ถนนเป็นของจริง"}),
    ({"en": "The real sewer under the street", "es": "El alcantarillado real bajo la calle", "ca": "El clavegueram real sota el carrer", "fr": "Le vrai égout sous la rue", "de": "Der echte Kanal unter der Straße", "it": "La vera fognatura sotto la strada", "pt": "O esgoto real sob a rua", "ja": "道路の下の本物の下水道", "zh": "街道下真实的下水道", "th": "ท่อระบายน้ำจริงใต้ถนน"},
     {"en": "The ground turns to glass. Pipes and manholes come from the Dutch register of urban water when the scene opens, each with its own width and level.", "es": "El suelo se vuelve cristal. Los tubos y los pozos llegan del registro holandés de aguas urbanas al abrir la escena, cada uno con su ancho y su cota.", "ca": "El terra es torna vidre. Els tubs i els pous arriben del registre holandès d’aigües urbanes en obrir l’escena, cadascun amb la seva amplada i la seva cota.", "fr": "Le sol devient du verre. Tuyaux et regards arrivent du registre néerlandais des eaux urbaines à l’ouverture de la scène, chacun avec sa largeur et sa cote.", "de": "Der Boden wird zu Glas. Rohre und Schächte kommen beim Öffnen der Szene aus dem niederländischen Register, jedes mit seiner Breite und Höhe.", "it": "Il suolo diventa vetro. Tubi e pozzetti arrivano dal registro olandese delle acque urbane all’apertura della scena, ognuno con la sua larghezza e la sua quota.", "pt": "O chão torna-se vidro. Os tubos e as caixas chegam do registo neerlandês de águas urbanas ao abrir a cena, cada um com a sua largura e a sua cota.", "ja": "地面がガラスになります。管とマンホールは、シーンを開くときにオランダの都市水道台帳から届きます。どれも自分の幅と高さを持っています。", "zh": "地面变成玻璃。打开场景时，管道和检查井从荷兰城市水务登记库读取，各有自己的宽度和标高。", "th": "พื้นดินกลายเป็นกระจก ท่อและบ่อพักมาจากทะเบียนน้ำในเมืองของเนเธอร์แลนด์เมื่อเปิดฉาก แต่ละชิ้นมีความกว้างและระดับของตัวเอง"}),
    ({"en": "The ground floor drains by itself", "es": "La planta baja desagua sola", "ca": "La planta baixa desguassa sola", "fr": "Le rez-de-chaussée s’écoule seul", "de": "Das Erdgeschoss entwässert von selbst", "it": "Il piano terra scarica da solo", "pt": "O rés do chão escoa sozinho", "ja": "1階は自然に流れる", "zh": "一层可以自流排水", "th": "ชั้นล่างระบายน้ำได้เอง"},
     {"en": "The green pipe falls one centimetre per metre and reaches the street 49 cm above the top of the sewer. It needs no pump.", "es": "El tubo verde baja un centímetro por metro y llega a la calle 49 cm por encima del colector. No necesita bomba.", "ca": "El tub verd baixa un centímetre per metre i arriba al carrer 49 cm per sobre del col·lector. No li cal bomba.", "fr": "Le tuyau vert descend d’un centimètre par mètre et arrive dans la rue 49 cm au-dessus de l’égout. Pas besoin de pompe.", "de": "Das grüne Rohr fällt einen Zentimeter pro Meter und kommt 49 cm über dem Scheitel des Kanals an. Es braucht keine Pumpe.", "it": "Il tubo verde scende di un centimetro al metro e arriva in strada 49 cm sopra la fognatura. Non serve una pompa.", "pt": "O tubo verde desce um centímetro por metro e chega à rua 49 cm acima do coletor. Não precisa de bomba.", "ja": "緑の管は1メートルごとに1センチ下がり、下水管の上端より49 cm高い位置で道路に届きます。ポンプは要りません。", "zh": "绿色管道每米下降一厘米，到达街道时比下水道顶部高 49 厘米。不需要水泵。", "th": "ท่อสีเขียวลาดลงหนึ่งเซนติเมตรต่อเมตร ไปถึงถนนที่ระดับสูงกว่าหลังท่อสาธารณะ 49 ซม. ไม่ต้องใช้ปั๊ม"}),
    ({"en": "The basement lies too low", "es": "El sótano está demasiado bajo", "ca": "El soterrani és massa avall", "fr": "Le sous-sol est trop bas", "de": "Der Keller liegt zu tief", "it": "La cantina è troppo in basso", "pt": "A cave está demasiado baixa", "ja": "地下室は低すぎる", "zh": "地下室太低", "th": "ชั้นใต้ดินอยู่ต่ำเกินไป"},
     {"en": "Its drain, in red, ends 1.11 m below the bottom of the sewer. The water gathers in a pit, and a pump first lifts it above the level of the street.", "es": "Su desagüe, en rojo, acaba 1,11 m por debajo del fondo del colector. El agua se junta en un pozo y una bomba la sube primero por encima del nivel de la calle.", "ca": "El seu desguàs, en vermell, acaba 1,11 m per sota del fons del col·lector. L’aigua s’ajunta en un pou i una bomba la puja primer per sobre del nivell del carrer.", "fr": "Son évacuation, en rouge, finit 1,11 m sous le fond de l’égout. L’eau se rassemble dans une fosse, et une pompe la remonte d’abord au-dessus du niveau de la rue.", "de": "Sein Abfluss, in Rot, endet 1,11 m unter der Sohle des Kanals. Das Wasser sammelt sich in einem Schacht, und eine Pumpe hebt es erst über die Höhe der Straße.", "it": "Il suo scarico, in rosso, finisce 1,11 m sotto il fondo della fognatura. L’acqua si raccoglie in un pozzetto e una pompa la solleva prima sopra il livello della strada.", "pt": "O seu esgoto, a vermelho, acaba 1,11 m abaixo do fundo do coletor. A água junta-se num poço e uma bomba eleva-a primeiro acima do nível da rua.", "ja": "赤い排水管の終点は、下水管の底より1.11 m低い位置です。水はピットに集まり、ポンプがまず道路より高い所まで持ち上げます。", "zh": "红色排水管的末端比下水道管底低 1.11 米。水先汇集到集水坑，再由水泵提升到高于街道的位置。", "th": "ท่อสีแดงสิ้นสุดต่ำกว่าก้นท่อสาธารณะ 1.11 ม. น้ำรวมลงในบ่อ แล้วปั๊มยกขึ้นให้สูงกว่าระดับถนนก่อน"}),
    ({"en": "Rain stays apart", "es": "La lluvia va aparte", "ca": "La pluja va a part", "fr": "La pluie reste à part", "de": "Regen bleibt getrennt", "it": "La pioggia va a parte", "pt": "A chuva vai à parte", "ja": "雨水は別に", "zh": "雨水单独走", "th": "น้ำฝนแยกต่างหาก"},
     {"en": "Blue is rain. The register shows a single sewer in this street, so both pipes end in it. Kept apart, they are ready for the day it gets a second one.", "es": "Lo azul es lluvia. El registro muestra un solo colector en esta calle, así que los dos tubos acaban en él. Separados, están listos para el día en que haya otro.", "ca": "El blau és pluja. El registre mostra un sol col·lector en aquest carrer, i els dos tubs hi acaben. Separats, estan a punt per al dia que n’hi hagi un altre.", "fr": "Le bleu, c’est la pluie. Le registre montre un seul égout dans cette rue : les deux tuyaux y finissent. Séparés, ils sont prêts pour le jour où il y en aura un second.", "de": "Blau ist Regen. Das Register zeigt in dieser Straße nur einen Kanal, also enden beide Rohre darin. Getrennt sind sie bereit, falls ein zweiter kommt.", "it": "Il blu è pioggia. Il registro mostra una sola fognatura in questa strada, quindi i due tubi finiscono lì. Separati, sono pronti per il giorno in cui ce ne sarà una seconda.", "pt": "O azul é chuva. O registo mostra um só coletor nesta rua, por isso os dois tubos acabam nele. Separados, estão prontos para o dia em que houver outro.", "ja": "青は雨水です。台帳によるとこの通りの下水管は1本だけなので、2本ともそこに入ります。分けておけば、雨水管ができた日にすぐつなげます。", "zh": "蓝色是雨水。登记库显示这条街只有一条下水道，所以两根管都接入其中。分开布置，将来有第二条时就能直接改接。", "th": "สีน้ำเงินคือน้ำฝน ทะเบียนแสดงท่อสาธารณะเพียงเส้นเดียวในถนนนี้ ทั้งสองท่อจึงไปลงที่เดียวกัน เมื่อแยกไว้ก็พร้อมสำหรับวันที่มีเส้นที่สอง"}),
    ({"en": "Ask the whole district", "es": "Pregunta a todo el barrio", "ca": "Pregunta a tot el barri", "fr": "Interrogez tout le quartier", "de": "Frag das ganze Viertel", "it": "Interroga tutto il quartiere", "pt": "Pergunte a todo o bairro", "ja": "町全体に聞いてみる", "zh": "查看整个街区", "th": "ดูได้ทั้งย่าน"},
     {"en": "Click a pipe or a manhole to read its size, level and material. Not every town writes the levels down: Delft does for nearly all, Utrecht and Leiden for none we saw.", "es": "Pulsa un tubo o un pozo y lee su medida, su cota y su material. No todas las ciudades apuntan las cotas: Delft casi todas; en Utrecht y Leiden no vimos ninguna.", "ca": "Prem un tub o un pou i llegeix-ne la mida, la cota i el material. No totes les ciutats apunten les cotes: Delft gairebé totes; a Utrecht i Leiden no en vam veure cap.", "fr": "Cliquez sur un tuyau ou un regard pour lire sa taille, sa cote et son matériau. Toutes les villes ne notent pas les cotes : Delft presque toutes, Utrecht et Leyde aucune de celles que nous avons vues.", "de": "Klick auf ein Rohr oder einen Schacht und lies Größe, Höhe und Material. Nicht jede Stadt trägt die Höhen ein: Delft fast alle, in Utrecht und Leiden sahen wir keine.", "it": "Clicca un tubo o un pozzetto per leggere misura, quota e materiale. Non tutte le città scrivono le quote: Delft quasi tutte, a Utrecht e Leida non ne abbiamo viste.", "pt": "Clique num tubo ou numa caixa para ler a medida, a cota e o material. Nem todas as cidades registam as cotas: Delft quase todas; em Utrecht e Leiden não vimos nenhuma.", "ja": "管やマンホールをクリックすると、大きさ、高さ、材質が読めます。高さをすべての町が書いているわけではありません。デルフトはほぼ全部、ユトレヒトとライデンでは見つかりませんでした。", "zh": "点击管道或检查井，查看尺寸、标高和材料。并非每个城市都填写标高：代尔夫特几乎全有，乌得勒支和莱顿我们一个也没看到。", "th": "คลิกท่อหรือบ่อพักเพื่ออ่านขนาด ระดับ และวัสดุ ไม่ใช่ทุกเมืองจะบันทึกระดับไว้ เดลฟต์มีเกือบทั้งหมด ส่วนอูเทรคต์และไลเดนเราไม่พบเลย"}),
]
HALF = ((1.30, 0, 0), (1, 0, 0))                                         # the house cut along its depth, over the pit
SCENE = {
    'meta': {'title': 'A house by a canal and the sewer of its street (demo)', 'description': 'An IFC of a house with a basement and all its drains, over the real public sewers of Delft with their pipes and pits at their own levels.',
             'license': 'CC BY 4.0 (this scene document and its model). Sewers: Stedelijk Water, Stichting RIONED / PDOK (CC0). Buildings, streets and names: © OpenStreetMap contributors (ODbL).',
             'tags': ['sewer', 'WFS', 'drainage', 'basement', 'IFC4X3', 'demo'], 'place': {'name': 'Voorstraat, Delft', 'lat': round(LAT, 6), 'lon': round(LON, 6)}, 'createdAt': '2026-12-28T00:00:00Z',
             'notes': ['The house and its drains are invented. None stands there and none is planned.', 'The sewers are asked to the public register when the scene opens. Sizes and levels are as the municipality wrote them; a pipe without levels is drawn flat on the street.', 'Usual sizes, not calculated: this is not a drainage design.']},
    'models': [{'url': '/models/canal-house/canal-house-drains.ifc', 'name': 'canal-house-drains.ifc'}],
    'layers': [layer('Public sewers', 'BeheerLeiding', KINDS, '#8a8f98'), layer('Manholes', 'BeheerPut', (), '#59616b')],
    'view': {'map': 'terrain,buildings', 'finish': 'file', 'solar': '2026-06-13T11:30', 'camera': {'position': at(9.5, -9.5, 1.9), 'target': at(-.4, 0, 3.4)}},
    'story': {'steps': [
        step(*TOUR[0], (9.5, -9.5, 1.9), (-.4, 0, 3.4)),
        step(*TOUR[1], (-13, -23, 9), (2.5, -3, 0), 'xray'),
        step(*TOUR[2], (-18, -.8, 2.6), (2.6, -.8, .2), 'xray', HALF),
        step(*TOUR[3], (-6.2, 1.2, -3.2), (1.6, 1.9, -2.95), 'xray', HALF),
        step(*TOUR[4], (9.5, -6.5, 2.6), (1.2, -3, -.9), 'cut'),
        step(*TOUR[5], (-45, -48, 34), (4, 4, -4), 'xray')]}}


if __name__ == '__main__':
    print(LEVELS, 'origin', round(LAT, 7), round(LON, 7), 'yaw', round(math.degrees(YAW), 2)); m.write(OUT, {'Sewer': f"Pipe {SEWER['name']}, Stedelijk Water (RIONED / PDOK, CC0), read on 2026-12-28"})
    from renovation_kit import write_scene
    write_scene('delft-canal-house', SCENE)
