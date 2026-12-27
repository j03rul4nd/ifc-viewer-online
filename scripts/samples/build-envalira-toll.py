#!/usr/bin/env python3
"""Toll plaza before the Envalira tunnel (Andorra, 2,000 m), as IFC4X3.

    python scripts/samples/build-envalira-toll.py [out.ifc]

WHAT IS MAPPED (OpenStreetMap, ODbL): the six lanes and where each runs, which way each
goes, its booth, how it takes money, the clearance of 4.3 m. The plaza is laid on them and
on the relief the map draws (envalira-ground.json).

WHAT IS NOT: everything else. Islands, booths, canopy, gantries and signs are ours and
invented, with the usual sizes. It is NOT the toll that stands there, no drawing or
photograph of it was used, and no operator is named.

Frame: x along the road towards the tunnel, y to its left, z up; origin on the line of the booths.
"""
import math
import os
import sys

import road_kit as R
import toll_kit as K
import tunnel_mouth as T
from ifc_model import Model
from mesh_kit import Kit

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../../public/models/envalira/envalira-toll-demo.ifc')
LAT, LON = 42.549, 1.697
UX, UY = math.cos(-1.0368), math.sin(-1.0368)
N, Z = (-63.6, 121.0), (73.5, -104.0)
N2 = (-58.7, 125.8)
# The six lanes as mapped, metres east and north of the origin, from the valley to the tunnel. Lanes 1 to 3 go up, 4 to 6 come down.
WAYS = [
    [N, (-29.0, 49.7), (-17.7, 26.5), (-4.5, 2.3), (4.1, -12.1), (13.3, -28.2), (26.8, -51.3), (41.2, -71.6), Z],
    [N, (-0.1, 4.9), (8.1, -9.5), (22.6, -34.8), (36.0, -56.2), Z],
    [N, (4.5, 7.5), (12.8, -6.6), (30.2, -37.9), (45.6, -63.0), Z],
    [N2, (9.5, 10.9), (18.0, -3.5), (47.9, -56.9), Z],
    [N2, (-43.4, 104.2), (-8.5, 50.3), (7.7, 23.5), (13.7, 13.4), (22.4, -0.9), (31.7, -17.4), (51.8, -55.1), Z],
    [N2, (-26.8, 85.0), (-6.3, 54.9), (18.1, 15.5), (26.3, 1.5), (36.1, -16.1), (54.8, -52.1), Z],
]
PAY = [('card',), ('cash', 'card'), ('cash',), ('cash', 'card'), ('cash', 'card'), ('etc', 'card')]
STATE = ['open', 'open', 'closed', 'open', 'open', 'open']
ground = R.Ground(os.path.join(HERE, 'envalira-ground.json'))
to = lambda p: (p[0] * UX + p[1] * UY, -p[0] * UY + p[1] * UX)
back = lambda x, y: (x * UX - y * UY, x * UY + y * UX)


def along(way):
    p = [to(q) for q in way]
    def raw(x):
        for (x0, y0), (x1, y1) in zip(p, p[1:]):
            if x <= x1 or (x1, y1) == p[-1]: return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return lambda x: sum(raw(max(p[0][0], min(p[-1][0], x + d))) * w for d, w in ((-6, 1), (-3, 2), (0, 3), (3, 2), (6, 1))) / 9


lane = [along(w) for w in WAYS]
X0, X1 = max(to(N)[0], to(N2)[0]) + 0.5, to(Z)[0]
raw = {x: sum(ground(*back(x, y)) for y in (2, 7, 12, 17)) / 4 for x in range(-145, 136, 5)}


def level(x):
    def a(q): i = max(-145, min(130, math.floor(q / 5) * 5)); return raw[i] + (raw[i + 5] - raw[i]) * (q - i) / 5
    return 0.2 + sum(a(max(-144, min(134, x + d))) for d in range(-15, 16, 5)) / 7


z0 = ground(0, 0)
half = lambda x: 2.85 + 1.6 * max(0.0, min(1.0, (x - 85) / 40))      # one lane of a slip road, and half of the trunk road at the far end
right, left = (lambda x: lane[0](x) - half(x)), (lambda x: lane[5](x) + half(x))
over = lambda x, y: ground(*back(x, y)) - z0 - level(x)
# Islands: between two lanes, their middle and width; the last two hold the edges.
MID = [(lane[i](0) + lane[i + 1](0)) / 2 for i in range(5)]
WIDE = [1.7, 1.7, 2.9, 1.7, 1.7]
EDGE = [lane[0](0) - 2.5, lane[5](0) + 2.5]

MAT = {**T.MATERIALS, 'booth': ('Sandwich panel, light grey', 'Steel', (.8, .81, .81), 0), 'band': ('Paint, dark green', 'Paint', (.1, .27, .25), 0), 'screen': ('Screen, on', 'Glass', (.3, .55, .75), 0), 'seat': ('Chair, fabric', 'Textile', (.16, .2, .28), 0),
       'coat': ('Jacket, high visibility', 'Textile', (.88, .72, .1), 0), 'lens-off': ('Signal lens, off', 'Glass', (.22, .05, .05), 0), 'grate': ('Grating', 'Steel', (.42, .44, .46), 0), 'slab': ('Concrete slab', 'Concrete', (.6, .595, .575), 0),
       'glass-dark': ('Window, dark behind', 'Glass', (.12, .15, .18), 0), 'beam': ('Steel, painted white', 'Steel', (.82, .83, .83), 0)}
m = Model('envalira-toll', 'Mountain toll plaza (demo)', 'Demo. Invented model on mapped lanes: not the toll that stands there. Lanes, directions, means of payment and clearance from OpenStreetMap (ODbL); relief from the map.',
          place=(LAT, LON), yaw=math.atan2(UY, UX), ground=2040.0, materials=MAT, site='Toll before the tunnel', facility='Toll road, 2,000 m', facility_class='IfcRoad')
road, plaza, roof = m.storey('Carriageways'), m.storey('Toll plaza'), m.storey('Canopy')
plaza.PredefinedType = roof.PredefinedType = 'TOLLPLAZA'; road.PredefinedType = 'CARRIAGEWAY'
P = lambda x, y, z=0.0: (x, y, level(x) + z)


def strip(k, mat, x0, x1, y0, y1, z=0.0, step=4.0):
    f = lambda v: v if callable(v) else (lambda _: v)
    y0, y1 = f(y0), f(y1); xs = R.stations(x0, x1, step)
    for a, b in zip(xs, xs[1:]): k[mat].face(P(a, y0(a), z), P(b, y0(b), z), P(b, y1(b), z), P(a, y1(a), z))


def bar(k, mat, x0, x1, y, prof, step=4.0):
    xs = R.stations(x0, x1, step); area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(prof, prof[1:] + prof[:1])); prof = prof if area > 0 else prof[::-1]
    rings = [[P(x, y(x) + v, h) for v, h in prof] for x in xs]
    for A, B in zip(rings, rings[1:]):
        for j in range(len(A)): i = (j + 1) % len(A); k[mat].face(A[i], A[j], B[j], B[i])
    for tri in R.mesh_kit._ears(prof): k[mat].face(*[rings[0][i] for i in reversed(tri)]); k[mat].face(*[rings[-1][i] for i in tri])


def put(cls, name, where, key, x, y, z=0.0, yaw=0.0, **o): return m.add(cls, name, where, key, x=x, y=y, z=level(x) + z, yaw=yaw, **o)


# ── Ground ────────────────────────────────────────────────────────────────────
SLAB = 17.0
k = Kit()
for a, b in ((X0, -SLAB), (SLAB, X1)): strip(k, 'asphalt', a, b, right, left)
xs = R.stations(X0, X1, 6)
for e, s in ((right, -1), (left, 1)):
    for a, b in zip(xs, xs[1:]): f = [P(a, e(a), -0.6), P(b, e(b), -0.6), P(b, e(b)), P(a, e(a))]; k['asphalt'].face(*(f if s < 0 else f[::-1]))
for x, r in ((X0, 1), (X1, 0)): f = [P(x, right(x), -0.6), P(x, right(x)), P(x, left(x)), P(x, left(x), -0.6)]; k['asphalt'].face(*(f if r else f[::-1]))
pave = m.add('IfcPavement', 'Carriageways of the plaza', road, k, mat='asphalt', ptype='FLEXIBLE', props={'LanesCount': 6})
k = Kit(); n = 7                                                           # concrete where lorries brake and stop, in slabs
for i in range(n):
    a, b = -SLAB + 2 * SLAB * i / n, -SLAB + 2 * SLAB * (i + 1) / n; ys = [right(0)] + MID + [left(0)]
    for c, d in zip(ys, ys[1:]): k['slab'].face(P(a + .015, max(c, right(a)) + .015), P(b - .015, max(c, right(b)) + .015), P(b - .015, min(d, left(b)) - .015), P(a + .015, min(d, left(a)) - .015))
strip(k, 'joint', -SLAB, SLAB, right, left, -0.012)
slab = m.add('IfcPavement', 'Concrete slabs of the toll lanes', plaza, k, mat='slab', ptype='RIGID')

p = Kit(); y = Kit()
strip(p, 'paint', X0, X1, lambda x: right(x) + 0.45, lambda x: right(x) + 0.6, 0.012); strip(p, 'paint', X0, X1, lambda x: left(x) - 0.6, lambda x: left(x) - 0.45, 0.012)
for a, b in ((0, 1), (1, 2), (3, 4), (4, 5)):                              # a line between two lanes wherever both have their width
    mid, gap = (lambda x, a=a, b=b: (lane[a](x) + lane[b](x)) / 2), (lambda x, a=a, b=b: lane[b](x) - lane[a](x)); x = X0
    while x < X1 - 2:
        near = abs(x) < 45
        if gap(x) > 3.1 and not -19 < x < 17: strip(p, 'paint', x, x + (3.0 if near else 2.0), lambda q: mid(q) - 0.06, lambda q: mid(q) + 0.06, 0.012, step=3)
        x += 3.0 if near else 6.0
for i, f in enumerate(lane):
    d = 1 if i < 3 else -1; x = -d * 7.2; w = 1.35                         # stop line, arrows, the number of the lane
    strip(p, 'paint', x - 0.2, x + 0.2, f(x) - w, f(x) + w, 0.012)
    for x in (-d * 27, -d * 50):
        t = [(-1.6, -0.08), (0.6, -0.08), (0.6, -0.32), (1.7, 0.0), (0.6, 0.32), (0.6, 0.08), (-1.6, 0.08)]; q = [P(x + d * a, f(x) + d * b, 0.012) for a, b in t]
        p['paint'].face(q[0], q[1], q[5], q[6]); p['paint'].face(q[2], q[3], q[4])
    n_ = Kit(); n_.text('paint', str(i + 1), 1.6, 0, 0, 0, face='up'); x = -d * 21; p.merge(n_, x, f(x), level(x) + 0.013, yaw=-math.pi / 2 * d)
for i, c in enumerate(MID):                                                # hatching before the island each driver comes at
    for d in ((-1,) if i < 2 else (1,) if i > 2 else (-1, 1)):
        for j in range(5):
            a, w = 20.3 + j * 1.5, WIDE[i] / 2 * (1 - j * 0.17)
            for s in (-1, 1): f = [P(d * a, c + s * w, 0.011), P(d * (a + 0.55), c, 0.011), P(d * (a + 1.1), c, 0.011), P(d * (a + 0.55), c + s * w, 0.011)]; y['paint-yellow'].face(*(f if d * s < 0 else f[::-1]))
for i, f in enumerate(lane):                                               # loops in the slab, cut and sealed
    for x in (-3.4, 3.6):
        for a, b, c, d in ((x, x + .03, -.9, .9), (x + 1.3, x + 1.33, -.9, .9), (x, x + 1.33, -.9, -.87), (x, x + 1.33, .87, .9)): strip(y, 'joint', a, b, f(x) + c, f(x) + d, 0.006)
T.adhere(m, pave, [m.add('IfcSurfaceFeature', 'Lines, arrows and lane numbers', road, p, mat='paint', ptype='LINEMARKING')])
T.adhere(m, slab, [m.add('IfcSurfaceFeature', 'Hatching and detector loops', plaza, y, mat='paint-yellow', ptype='PAVEMENTSURFACEMARKING')])

# ── Islands, booths, machines, barriers ───────────────────────────────────────
for key, build in (('booth', K.booth), ('bar-box', K.barrier_box), ('arm', K.boom), ('arm-up', lambda: K.boom(up=1.35)), ('machine', K.machine), ('bollard', K.bollard), ('tl', K.traffic_light), ('camera', R.camera)): m.shared(key, build)
for i, (c, w) in enumerate(zip(MID, WIDE)):
    put('IfcKerb', f'Island {i + 1}', plaza, m.shared(f'island{w}', lambda: K.island(-14.0, 14.0, w)), 0, c)
    for d in ((-1,) if i < 2 else (1,) if i > 2 else (-1, 1)):
        cush = m.shared(f'cushion{w}', lambda: R.crash_cushion(3.0, min(1.1, w * 0.62))); put('IfcImpactProtectionDevice', f'Crash cushion, island {i + 1}, {"valley" if d < 0 else "tunnel"} side', plaza, cush, d * 16.9, c, yaw=0 if d < 0 else math.pi, ptype='CRASHCUSHION')
    for x in (-11.6, 11.6):
        for q in ((0,) if w < 2 else (-0.8, 0.8)): put('IfcMember', f'Bollard, island {i + 1}, {"valley" if x < 0 else "tunnel"} side{"" if not q else " right" if q < 0 else " left"}', plaza, 'bollard', x, c + q, K.ISLAND_H, ptype='POST')
for i, c in enumerate(EDGE): put('IfcKerb', f'Edge island, {"right" if i == 0 else "left"}', plaza, m.shared('edge-island', lambda: K.island(-10.0, 10.0, 0.9)), 0, c)
for i, f in enumerate(lane):
    d, c, w = (1, MID[i], WIDE[i]) if i < 3 else (-1, MID[i - 1], WIDE[i - 1]); near = c - d * (w / 2 - 0.3); H = K.ISLAND_H; turn = 0 if d > 0 else math.pi; n = i + 1
    # The driver sits on the left: the booth looks at the lane from there.
    by = c - d * (w / 2 - 0.85) if w > 2 else c
    put('IfcElementAssembly', f'Booth of lane {n}', plaza, 'booth', 0, by, H, yaw=turn, ptype='NOTDEFINED', otype='Toll booth for one person', props={'Lane': n, 'Payment': ', '.join(PAY[i])})
    put('IfcElectricAppliance', f'Pay column of lane {n}', plaza, 'machine', -d * 3.6, by - d * 0.1, H, yaw=turn, ptype='VENDINGMACHINE')
    bx = d * 3.4; put('IfcDoor', f'Barrier of lane {n}', plaza, 'arm' if STATE[i] == 'closed' or i in (1, 4) else 'arm-up', bx + d * 0.25, near, H + 0.82, yaw=turn, ptype='BOOM_BARRIER', props={'Lane': n})
    put('IfcFurniture', f'Barrier housing of lane {n}', plaza, 'bar-box', bx, near + d * 0.02, H, yaw=turn, ptype='TECHNICALCABINET')
    put('IfcSignal', f'Traffic light of lane {n}', plaza, 'tl', d * 5.4, near, H, yaw=-math.pi / 2 * d, ptype='VISUAL')
    put('IfcAudioVisualAppliance', f'Camera of lane {n}', roof, 'camera', d * 6.6, c, 5.25, yaw=math.pi if d > 0 else 0.0, ptype='CAMERA')
    m.space(f'Booth {n}', f'Toll booth, lane {n}', plaza, 2.5 * 1.15, 2.4)

# ── The canopy ────────────────────────────────────────────────────────────────
CL, Y0, Y1, AX = 5.45, EDGE[0] - 1.1, EDGE[1] + 1.1, 4.7                   # clear height, its two sides, the two lines of columns
L0 = level(0)                                                              # the roof is level, the road is not
COLS = [EDGE[0], MID[1], MID[3], EDGE[1]]


def column():
    k = Kit(); k.lathe('beam', [(0.2, 0.02), (0.2, CL - 0.95)], 24); k.soft('galv', -0.32, -0.32, 0, 0.32, 0.32, 0.035, 0.03)
    for a in range(4): t = math.pi / 4 + a * math.pi / 2; k.lathe('galv', [(0.022, 0.035), (0.022, 0.085)], 8, 0.26 * math.cos(t), 0.26 * math.sin(t), cap='t')
    for i in range(4): k.lathe('yellow' if i % 2 == 0 else 'black', [(0.206, 0.25 + i * 0.25), (0.206, 0.5 + i * 0.25)], 24)
    for s in (-1, 1): k.tube('beam', [(0, 0, CL - 1.25), (0, s * 1.55, CL - 0.08)], 0.09, 12)
    k.lathe('beam', [(0.2, CL - 0.95), (0.12, CL - 0.6), (0.12, CL)], 20); return k


m.shared('column', column)
for i, c in enumerate(COLS):
    for x in (-AX, AX): m.add('IfcColumn', f'Canopy column {i + 1}{"A" if x < 0 else "B"}', roof, 'column', x=x, y=c, z=L0 + K.ISLAND_H - 0.02, ptype='COLUMN')
k = Kit(); B = L0 + CL + 0.18
for x in (-AX, AX): k.box('beam', x - 0.13, Y0 + 0.5, B + 0.04, x + 0.13, Y1 - 0.5, B + 0.5); k.box('beam', x - 0.2, Y0 + 0.5, B, x + 0.2, Y1 - 0.5, B + 0.04); k.box('beam', x - 0.2, Y0 + 0.5, B + 0.5, x + 0.2, Y1 - 0.5, B + 0.54)
m.add('IfcBeam', 'Main girders', roof, k, mat='beam', ptype='GIRDER_SEGMENT')
XE = 8.4; n = 17; m.shared('purlin', lambda: Kit().box('beam', -XE + 0.3, -0.07, 0, XE - 0.3, 0.07, 0.014).box('beam', -XE + 0.3, -0.006, 0.014, XE - 0.3, 0.006, 0.226).box('beam', -XE + 0.3, -0.07, 0.226, XE - 0.3, 0.07, 0.24))
for i in range(n + 1): m.add('IfcBeam', f'Purlin {i + 1}', roof, 'purlin', x=0, y=Y0 + 0.55 + (Y1 - Y0 - 1.1) * i / n, z=B + 0.54, ptype='JOIST')
TOP = B + 0.8
m.shared('board', lambda: Kit().box('timber', -XE + 0.26, 0.012, 0, XE - 0.26, 0.248, 0.022))
for i in range(int((Y1 - Y0 - 0.5) / 0.26)): m.add('IfcCovering', f'Soffit board {i + 1}', roof, 'board', x=0, y=Y0 + 0.25 + i * 0.26, z=B + 0.785, ptype='CEILING')
k = Kit(); RISE = 0.55; E0 = TOP + 0.1                                     # two slopes to throw the snow, a seam every half metre
for s in (-1, 1): f = [(0, Y0, E0 + RISE), (s * XE, Y0, E0), (s * XE, Y1, E0), (0, Y1, E0 + RISE)]; k['roof'].face(*(f if s > 0 else f[::-1]))
for y_, r in ((Y0, 0), (Y1, 1)): f = [(-XE, y_, E0), (XE, y_, E0), (0, y_, E0 + RISE)]; k['roof'].face(*(f if not r else f[::-1]))
for i in range(int((Y1 - Y0) / 0.5) + 1):
    y_ = Y0 + i * 0.5
    for s in (-1, 1):
        A = lambda v, h: (0, v, E0 + RISE + h); D = lambda v, h: (s * XE, v, E0 + h); w = y_ + 0.03
        for f in ([A(y_, 0), D(y_, 0), D(y_, .05), A(y_, .05)], [A(w, .05), D(w, .05), D(w, 0), A(w, 0)], [A(y_, .05), D(y_, .05), D(w, .05), A(w, .05)]): k['roof'].face(*(f if s > 0 else f[::-1]))
m.add('IfcRoof', 'Standing seam roof', roof, k, mat='roof', ptype='GABLE_ROOF')
k = Kit()
for s in (-1, 1): k.box('band', s * XE - (0.06 if s > 0 else 0), Y0, B + 0.42, s * XE + (0.06 if s < 0 else 0), Y1, TOP + 0.16); k.box('galv', s * (XE + 0.09) - 0.09, Y0, TOP + 0.02, s * (XE + 0.09) + 0.09, Y1, TOP + 0.14)
for y_ in (Y0, Y1): k.box('band', -XE + 0.06, y_ - 0.03, B + 0.42, XE - 0.06, y_ + 0.03, TOP + 0.12)
m.add('IfcCovering', 'Fascia and gutters', roof, k, mat='band', ptype='CLADDING')
k = Kit()
for s in (-1, 1):
    for h in (0.12, 0.24): k.tube('galv', [(s * (XE - 0.7), Y0 + 0.3, TOP + 0.15 + h), (s * (XE - 0.7), Y1 - 0.3, TOP + 0.15 + h)], 0.02, 6)
    for j in range(24): y_ = Y0 + 0.4 + (Y1 - Y0 - 0.8) * j / 23; k.box('galv', s * (XE - 0.7) - 0.02, y_ - 0.02, TOP + 0.12, s * (XE - 0.7) + 0.02, y_ + 0.02, TOP + 0.42)
m.add('IfcRailing', 'Snow guards', roof, k, mat='galv', ptype='USERDEFINED', otype='Snow guard')
m.shared('downlight', lambda: Kit().soft('dark', -0.6, -0.11, 0.0, 0.6, 0.11, 0.05, 0.03).box('lamp', -0.55, -0.08, -0.008, 0.55, 0.08, 0.0, skip='t'))


def gauge():
    k = Kit()
    for j in range(6): k.box('red' if j % 2 == 0 else 'white', -0.05, -1.5 + j * 0.5, -0.05, 0.05, -1.0 + j * 0.5, 0.05)
    for y_ in (-1.2, 1.2): k.tube('galv', [(0, y_, 0.05), (0, y_, 1.28)], 0.012, 6)
    return k


m.shared('gauge', gauge)
for i, f in enumerate(lane):
    for x in (-6.4, -2.2, 2.2, 6.4): m.add('IfcLightFixture', f'Canopy lamp, lane {i + 1}, {x}', roof, 'downlight', x=x, y=f(0), z=B + 0.735, ptype='DIRECTIONSOURCE')
    # What hangs at the edge each driver comes at: the lane's sign, and a bar for the height.
    d = 1 if i < 3 else -1; key = m.shared(f'board{i}', lambda: K.lane_board(i + 1, PAY[i], STATE[i]))
    m.add('IfcSign', f'Sign over lane {i + 1}', roof, key, x=-d * (XE + 0.32), y=f(0) + d * 0.35, z=B + 0.12, yaw=-math.pi / 2 * d, ptype='PICTORAL', props={'Lane': i + 1, 'Payment': ', '.join(PAY[i]), 'State': STATE[i] + ' (example)'})
    x = -d * (XE - 0.6); m.add('IfcMember', f'Height gauge 4.3 m, lane {i + 1}', roof, 'gauge', x=x, y=f(0), z=level(x) + 4.35, ptype='MEMBER', props={'ClearHeightM': 4.3})


# ── Before and after: gantries, barriers, lamps, poles ────────────────────────
def lane_guide(text, w=3.1):
    k = R.plate('sign-blue', w, 1.5, t=0.1, r=0.08); k.text('white', text, 0.34 if len(text) < 9 else 0.29, 0, -0.012, 0.97); R.down_arrow(k, 'white', 0, -0.012, 0.47, 0.7, 0.5); return k


m.shared('antenna', K.antenna)
mid34 = lambda x: (lane[2](x) + lane[3](x)) / 2
WORDS = ['TARGETA', 'EFECTIU', 'EFECTIU', 'EFECTIU', 'EFECTIU', 'TARGETA']
for d, x, a, b in ((1, -44.0, lambda q: right(q) - 0.9, mid34), (-1, 42.0, mid34, lambda q: left(q) + 0.9)):
    w = b(x) - a(x); name = 'before the toll, going up' if d > 0 else 'before the toll, coming down'
    m.add('IfcMember', f'Gantry {name}', plaza, K.gantry(w), mat='galv', x=x, y=a(x), z=level(x), ptype='MEMBER', otype='Square truss')
    for i in ((0, 1, 2) if d > 0 else (3, 4, 5)):
        y_ = lane[i](x); m.add('IfcSign', f'Guide sign, lane {i + 1}', plaza, m.shared(f'guide{WORDS[i]}', lambda: lane_guide(WORDS[i])), x=x - d * 0.5, y=y_, z=level(x) + 5.35, yaw=-math.pi / 2 * d, ptype='PICTORAL')
        m.add('IfcCommunicationsAppliance', f'Tag reader, lane {i + 1}', plaza, 'antenna', x=x + d * 0.3, y=y_, z=level(x) + 5.35, yaw=0 if d > 0 else math.pi, ptype='ANTENNA')
k = Kit(); bar(k, 'concrete', X0 + 1, -21, mid34, R.JERSEY)
end = next(x for x in range(22, 127) if lane[3](x) - lane[2](x) < 4.2); bar(k, 'concrete', 21, end, mid34, R.JERSEY)
m.add('IfcRailing', 'Concrete barrier between the two ways', road, k, mat='concrete', ptype='GUARDRAIL')
m.shared('rail', R.guard_rail); m.shared('pole', R.snow_pole)
for e, sgn, name in ((right, 1, 'valley'), (left, -1, 'hill')):
    x, i = X0 + 4, 0
    while x < X1 - 6:
        if not -11 < x < 7.5 and not (sgn < 0 and x > 82):
            i += 1; y0_, y1_ = e(x) - sgn * 0.25, e(x + 4) - sgn * 0.25; q = (x, y0_, level(x)) if sgn > 0 else (x + 4, y1_, level(x + 4)); m.add('IfcRailing', f'Guard rail, {name} side, bay {i}', road, 'rail', x=q[0], y=q[1], z=q[2], yaw=math.atan2(y1_ - y0_, 4) + (0 if sgn > 0 else math.pi), ptype='GUARDRAIL')
        x += 4
    for i, x in enumerate(range(-130, 122, 14)):
        if abs(x) > 12 and not (sgn < 0 and x > 82): put('IfcSign', f'Snow pole, {name} side {i + 1}', road, 'pole', x, e(x) - sgn * 0.75, -0.2, ptype='MARKER')
m.shared('mast', lambda: R.light_mast(11.0, (0,)))
for x in (-105, -74, -36, 34, 72): put('IfcLightFixture', f'Lamp post on the valley side {x}', road, 'mast', x, right(x) - 1.1, 0, yaw=math.pi / 2, ptype='POINTSOURCE'); put('IfcLightFixture', f'Lamp post on the hill side {x}', road, 'mast', x, left(x) + 1.1, 0, yaw=-math.pi / 2, ptype='POINTSOURCE')

# ── The slope on the hill side: a wall where it comes down to the road, and the drain at its foot ──
W0, W1 = 84.0, X1 - 0.4; face = lambda x: left(x) + 0.75; hh = {x: max(0.7, max(over(min(134, x), left(min(X1, x)) + q) for q in (1.5, 2.5, 4.0)) + 0.6) for x in range(80, 132)}
top = lambda x: sum(hh[max(80, min(131, round(x) + d))] for d in range(-3, 4)) / 7


class Straight: pt = staticmethod(P)                                       # the wall is drawn by the sweep of the tunnel: here its axis is x itself


T.side_wall(m, Straight, W0, W1, 1, face, top, road, 'Retaining wall, hill side', seed=41)
k = Kit(); strip(k, 'concrete', W0, W1, left, lambda x: face(x) + 0.05, 0.02); m.add('IfcPavement', 'Verge at the foot of the wall', road, k, mat='concrete', ptype='RIGID')
k = Kit(); strip(k, 'dark', X0 + 1, X1 - 1, lambda x: left(x) - 0.3, lambda x: left(x) - 0.15, 0.008); x = X0 + 1
while x < X1 - 1: strip(k, 'galv', x, x + 0.05, lambda q: left(q) - 0.32, lambda q: left(q) - 0.13, 0.012); x += 1.0
m.add('IfcPipeSegment', 'Channel drain along the hill side', road, k, mat='dark', ptype='GUTTER')

# ── The control room, on the hill side beyond the service lane ────────────────
cx, cy = -34.0, left(-34) + 9.5; cz = max(ground(*back(cx + a, cy + b)) for a in (-5, 5) for b in (-2.6, 2.6)) - z0 + 0.12
hut = m.add_facility('Toll control room', 'IfcBuilding', 'Invented'); g0 = m.storey('Ground floor', cz, facility=hut)


def hut_walls():
    k = Kit(); W, D, H = 5.0, 2.7, 3.0
    for u, v, L_, yaw in ((-W, -D, 2 * W, 0), (W, D, 2 * W, math.pi), (W, -D, 2 * D, math.pi / 2), (-W, D, 2 * D, -math.pi / 2)):
        t = Kit(); R.masonry(t, L_, lambda _: -0.8, lambda _: 0.95, lambda a, z, o: (a, -o, z), T.STONES, seed=int(u * 3 + v) + 50, course=0.34, block=0.8, proud=0.035); t.box('render', 0, 0.02, 0.95, L_, 0.3, H, skip='b'); k.merge(t, u, v, 0, yaw=yaw)
    return k


m.add('IfcWall', 'Outer walls: stone to the sill, render above', g0, hut_walls(), mat='render', x=cx, y=cy, ptype='SOLIDWALL')
k = Kit().box('concrete', -5.2, -2.9, -0.8, 5.2, 2.9, 0.0); m.add('IfcSlab', 'Floor slab', g0, k, x=cx, y=cy, ptype='BASESLAB')
k = Kit(); k.prism('roof', [(-3.6, 2.9), (0, 4.6), (3.6, 2.9), (3.6, 3.12), (0, 4.84), (-3.6, 3.12)], 'x', -5.7, 5.7); k.prism('timber', [(-3.0, 2.95), (3.0, 2.95), (0, 4.55)], 'x', -5.0, 5.0); m.add('IfcRoof', 'Pitched roof', g0, k, mat='roof', x=cx, y=cy, ptype='GABLE_ROOF')
for i, u in enumerate((-3.6, -1.4, 2.6)): k = Kit(); k.box('dark', -0.75, -0.05, 0, 0.75, 0.02, 1.3); k.box('glass-dark', -0.69, -0.06, 0.06, -0.02, -0.05, 1.24); k.box('glass-dark', 0.02, -0.06, 0.06, 0.69, -0.05, 1.24); k.box('coping', -0.85, -0.12, -0.07, 0.85, 0.02, 0.0); m.add('IfcWindow', f'Window {i + 1}', g0, k, mat='dark', x=cx + u, y=cy - 2.7, z=1.1, ptype='WINDOW', OverallHeight=1.3, OverallWidth=1.5)
k = Kit(); k.box('band', -0.5, -0.06, 0, 0.5, 0.02, 2.1); k.box('steel', 0.32, -0.12, 1.0, 0.4, -0.06, 1.04); k.box('galv', -0.9, -1.2, 2.3, 0.9, 0.02, 2.36); k.box('concrete', -0.8, -1.2, -0.3, 0.8, 0, 0.0); m.add('IfcDoor', 'Door of the control room', g0, k, mat='band', x=cx + 0.75, y=cy - 2.7, ptype='DOOR', OverallHeight=2.1, OverallWidth=1.0)
m.space('Control room', 'Control room of the toll', g0, 9.4 * 4.8, 2.9)

R.save_glyphs()
m.write(OUT, provenance={'Mapped': 'OpenStreetMap ways of ref CG-2a and nodes barrier=toll_booth (ODbL): six lanes, direction, payment, clearance 4.3 m', 'Invented': 'Islands, booths, canopy, gantries, signs, walls; usual sizes', 'Relief': 'Terrain tiles as the map draws them'})
