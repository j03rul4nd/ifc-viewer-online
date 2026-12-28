"""Shapes of the invented wind turbine (build-wind-turbine.py): blade, hub, nacelle, tower, footing and earthworks.

Metres. Tower shapes stand on z = 0 at the ground with the door towards +x. Nacelle shapes have the
rotor towards +x and z over the ground. A blade has z along its span from the middle of the hub,
x against the wind and y towards its leading edge.
"""
import json
import math
import os

import shapely
from shapely.geometry import Polygon

from mesh_kit import Kit, _pick

HERE = os.path.dirname(os.path.abspath(__file__))
TAU = 2 * math.pi


def smooth(xs, ys):
    """A curve through points that never overshoots (Fritsch-Carlson)."""
    n = len(xs); h = [b - a for a, b in zip(xs, xs[1:])]; d = [(b - a) / q for a, b, q in zip(ys, ys[1:], h)]
    t = [d[0]] + [0.0 if a * b <= 0 else 3 * (p + q) / ((2 * q + p) / a + (q + 2 * p) / b) for a, b, p, q in zip(d, d[1:], h, h[1:])] + [d[-1]]

    def f(x):
        i = max(0, min(n - 2, sum(1 for q in xs[1:-1] if x >= q))); u = (x - xs[i]) / h[i]
        return ys[i] * (1 + 2 * u) * (1 - u) ** 2 + ys[i + 1] * u * u * (3 - 2 * u) + h[i] * (t[i] * u * (1 - u) ** 2 - t[i + 1] * u * u * (1 - u))
    return f


# ── Plane shapes ──────────────────────────────────────────────────────────────
def circle(r, n=64, x=0.0, y=0.0, a0=0.0): return Polygon([(x + r * math.cos(a0 + TAU * i / n), y + r * math.sin(a0 + TAU * i / n)) for i in range(n)])
def box(x0, y0, x1, y1): return Polygon([(x0, y0), (x1, y0), (x1, y1), (x0, y1)])


def triangles(shape):
    out = []
    for p in getattr(shape, 'geoms', [shape]):
        if p.is_empty or p.geom_type != 'Polygon': continue
        for t in shapely.constrained_delaunay_triangles(p).geoms: out.append(list(shapely.geometry.polygon.orient(t).exterior.coords)[:3])
    return out


def plate(k, mat, shape, z0, z1, at=lambda x, y, z: (x, y, z), side=None):
    """A flat shape with its holes, pushed from z0 to z1. `at` turns it (right-handed)."""
    m, s = k[mat], k[side or mat]
    for t in triangles(shape): m.face(*(at(x, y, z1) for x, y in t)); m.face(*(at(x, y, z0) for x, y in t[::-1]))
    for p in getattr(shape, 'geoms', [shape]):
        p = shapely.geometry.polygon.orient(p)
        for ring in [p.exterior, *p.interiors]:
            q = list(ring.coords)
            for (ax, ay), (bx, by) in zip(q, q[1:]): s.face(at(ax, ay, z0), at(bx, by, z0), at(bx, by, z1), at(ax, ay, z1))
    return k


along_x = lambda y, z, x: (x, y, z)              # a shape drawn in (y, z), pushed along x


def turn(k, mat, prof, n=48, cap=''):
    """(x, radius) from back to front, turned round the x axis."""
    m = k[mat]; cs = [(math.cos(TAU * i / n), math.sin(TAU * i / n)) for i in range(n + 1)]
    for (x0, r0), (x1, r1) in zip(prof, prof[1:]):
        for (c0, s0), (c1, s1) in zip(cs, cs[1:]): m.face((x0, r0 * c0, r0 * s0), (x0, r0 * c1, r0 * s1), (x1, r1 * c1, r1 * s1), (x1, r1 * c0, r1 * s0))
    if 'f' in cap: x, r = prof[-1]; m.face(*[(x, r * c, r * s) for c, s in cs[:-1]])
    if 'b' in cap: x, r = prof[0]; m.face(*[(x, r * c, r * s) for c, s in cs[:-1]][::-1])
    return k


def hexes(k, mat, at, r, h):
    """Hexagon heads: (x, y, z, up) with the flat side on z."""
    c = [(r * math.cos(math.pi * i / 3), r * math.sin(math.pi * i / 3)) for i in range(6)]; m = k[mat]
    for x, y, z, up in at:
        a, b = (z, z + h) if up > 0 else (z - h, z)
        m.face(*[(x + p, y + q, b) for p, q in c] if up > 0 else [(x + p, y + q, a) for p, q in c][::-1])
        for (p, q), (s, t) in zip(c, c[1:] + c[:1]): m.face((x + p, y + q, a), (x + s, y + t, a), (x + s, y + t, b), (x + p, y + q, b))
    return k


# ── Blade ─────────────────────────────────────────────────────────────────────
R_TIP, R_ROOT, CONE = 81.5, 1.90, math.radians(1.0)
PREBEND = R_TIP * math.tan(math.radians(2.5)) - R_TIP * math.tan(CONE)     # with the cone, the upper tip stands exactly the radius over the hub at 5 degrees of tilt
_r = (1.9, 4.0, 8.0, 12.0, 17.0, 24.0, 32.0, 42.0, 52.0, 62.0, 70.0, 76.0, 79.0, 80.4, 81.1, 81.5)
chord = smooth(_r, (2.80, 2.82, 3.35, 4.00, 4.35, 4.05, 3.48, 2.85, 2.32, 1.84, 1.46, 1.14, .88, .62, .36, .05))
thick = smooth(_r, (1.0, .985, .71, .49, .365, .29, .25, .22, .20, .185, .18, .18, .18, .18, .18, .18))
twist = smooth(_r, (13.5, 13.5, 13.0, 11.6, 9.4, 6.9, 4.7, 2.8, 1.4, .3, -.4, -.9, -1.1, -1.2, -1.2, -1.2))
_round = smooth((1.9, 4.0, 14.5, 81.5), (1.0, 1.0, 0.0, 0.0))
forward = lambda r: r * math.tan(CONE) + PREBEND * (r / R_TIP) ** 2.4


def section(r, n=20):
    """The outline of the blade at a radius, counter-clockwise from the tip."""
    c, t, w, b = chord(r), thick(r), max(0.0, min(1.0, _round(r))), math.radians(twist(r)); out = []
    for i in range(2 * n):
        a = TAU * i / (2 * n); x = (1 + math.cos(a)) / 2                     # 0 at the leading edge, 1 at the trailing one
        naca = 5 * (.2969 * math.sqrt(x) - .1260 * x - .3516 * x * x + .2843 * x ** 3 - .1015 * x ** 4) + .012 * x
        half = (w * math.sin(a) / 2 + (1 - w) * math.copysign(naca, math.sin(a)) * (abs(math.sin(a)) > 1e-9)) * t
        camber = (1 - w) * .035 * 4 * x * (1 - x) * (1.3 - .6 * x)
        y, s = (.5 * w + .32 * (1 - w) - x) * c, (half + camber) * c          # leading edge towards +y; the back of the wing away from the wind
        out.append((forward(r) - s * math.cos(b) + y * math.sin(b), y * math.cos(b) + s * math.sin(b), r))
    return out[::-1]


def blade():
    k = Kit(); m = k['blade']
    rs = [1.9, 2.6, 3.3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18.5, 20, 22, 24, 26, 28, 30, 32.5, 35, 38, 41, 44, 47, 50, 53, 56, 59, 62, 65, 68, 71, 74, 76.5, 78.5, 79.8, 80.6, 81.1, 81.35, 81.5]
    S = [section(r) for r in rs]; n = len(S[0])
    for A, B in zip(S, S[1:]):
        for i in range(n): j = (i + 1) % n; m.face(A[i], A[j], B[j], B[i])
    for R, up in ((S[0], False), (S[-1], True)):
        c = tuple(sum(p[q] for p in R) / n for q in range(3))
        for i in range(n): j = (i + 1) % n; m.face(*((c, R[i], R[j]) if up else (c, R[j], R[i])))
    # The saw edge that modern blades have on the outer third of the trailing edge
    e, r = k['serration'], 54.0
    while r < 78.0:
        w = .16; a, b = (max(section(q), key=lambda p: -p[1]) for q in (r, r + w)); L = .11 * chord(r); g = math.radians(twist(r)); tip = ((a[0] + b[0]) / 2 - L * math.sin(g), (a[1] + b[1]) / 2 - L * math.cos(g), r + w / 2)
        a2, b2 = (a[0], a[1] + .02, a[2]), (b[0], b[1] + .02, b[2])
        e.face(a2, b2, tip); e.face(b2, a2, tip); r += w * 1.02
    return k


# ── Hub ───────────────────────────────────────────────────────────────────────
def hub():
    k = Kit(); turn(k, 'cast', [(-1.35, 1.15), (-1.1, 1.45), (-.6, 1.62), (.6, 1.62), (1.1, 1.35), (1.35, .8)], 40, 'fb')
    for i in range(3):
        a = TAU * i / 3; y, z = math.sin(a), math.cos(a); ring = []
        for q in range(32): t = TAU * q / 32; ring.append((1.36 * math.cos(t), 1.36 * math.sin(t)))
        for (p, s), (p2, s2) in zip(ring, ring[1:] + ring[:1]):
            f = lambda u, v, h: (u, v * z + h * y, -v * y + h * z)
            k['cast'].face(f(p, s, .9), f(p2, s2, .9), f(p2, s2, 1.72), f(p, s, 1.72)); k['cast'].face(f(0, 0, 1.72), f(p, s, 1.72), f(p2, s2, 1.72))
    return k


def spinner():
    k = Kit(); P = [(-1.65, 1.98), (-1.45, 2.12), (-.9, 2.22), (.4, 2.2), (1.2, 2.06), (2.0, 1.76), (2.7, 1.32), (3.2, .82), (3.45, .4), (3.55, .02)]
    turn(k, 'white-2', P, 56); turn(k, 'white-2', [(x - .02, max(.01, r - .05)) for x, r in P[::-1]], 56)
    turn(k, 'white-2', [(-1.67, 1.93), (-1.65, 1.98)], 56)
    turn(k, 'dark', [(-1.62, 1.3), (-1.62, 1.95)], 56); turn(k, 'dark', [(-1.60, 1.95), (-1.60, 1.3)], 56)      # back plate, a ring
    return k


def pitch_ring():
    """Round the foot of a blade, in the frame of the blade."""
    k = Kit(); k.lathe('steel', [(1.40, 1.72), (1.56, 1.72), (1.56, 1.88), (1.40, 1.88), (1.40, 1.72)], 48)
    k.lathe('dark', [(1.43, 2.18), (1.62, 2.14), (1.62, 2.24), (1.43, 2.30)], 48)
    return k


# ── Tower ─────────────────────────────────────────────────────────────────────
FLANGE0, TOP = 1.05, 115.60                       # under side of the lowest flange, top of the upper one
JOINTS = (FLANGE0, 14.40, 33.40, 57.40, 85.40, 115.60)
radius = lambda z: 2.15 if z < 14.4 else 2.15 - .53 * (z - 14.4) / (TOP - 14.4)
wall = lambda z: .044 if z < 14.4 else .044 - .025 * (z - 14.4) / (TOP - 14.4)
DOOR = (1.98, 2.35, .47)                          # sill, height, half the width


def tower_section(i, n=72):
    k = Kit(); a, b = JOINTS[i], JOINTS[i + 1]; g = .008; z0, z1 = a + (g if i else 0), b - (g if i < 4 else 0)
    cans = max(1, round((b - a) / 2.9)); zs = [z0 + (z1 - z0) * q / cans for q in range(cans + 1)]; out, inn = k['tower'], k['tower-in']
    zd0, zd1 = DOOR[0], DOOR[0] + DOOR[1]
    if i == 0: zs = sorted(set([z for z in zs if z < zd0 - .3 or z > zd1 + .3] + [zd0, zd1]))
    angles = [TAU * q / n for q in range(n)]
    if i == 0:
        h = math.asin(DOOR[2] / radius(2)); angles = sorted([q for q in angles if min(q, TAU - q) > h + .02] + [h, TAU - h])
    P = lambda r, q, z: (r * math.cos(q), r * math.sin(q), z)
    for u, v in zip(zs, zs[1:]):
        ro, so, ri, si = radius(u), radius(v), radius(u) - wall(u), radius(v) - wall(v)
        for p, q in zip(angles, angles[1:] + [angles[0] + TAU]):
            hole = i == 0 and abs(u - zd0) < 1e-6 and q > TAU
            if hole:
                for s, w in ((p, 1), (q, -1)):
                    f = [P(ro, s, u), P(ri, s, u), P(ri, s, v), P(ro, s, v)]; out.face(*(f if w > 0 else f[::-1]))
                out.face(P(ri, p, v), P(ri, q, v), P(ro, q, v), P(ro, p, v)); out.face(P(ro, p, u), P(ro, q, u), P(ri, q, u), P(ri, p, u)); continue
            out.face(P(ro, p, u), P(ro, q, u), P(so, q, v), P(so, p, v)); inn.face(P(ri, q, u), P(ri, p, u), P(si, p, v), P(si, q, v))
    for z, up in ((zs[0], False), (zs[-1], True)):
        for p, q in zip(angles, angles[1:] + [angles[0] + TAU]):
            f = [P(radius(z), p, z), P(radius(z), q, z), P(radius(z) - wall(z), q, z), P(radius(z) - wall(z), p, z)]; out.face(*(f if up else f[::-1]))
    for z in zs[1:-1]:                                                   # the weld between two rolled plates
        if i == 0 and zd0 - .01 <= z <= zd1 + .01: continue
        r = radius(z); k.lathe('weld', [(r - .001, z - .018), (r + .004, z - .008), (r + .004, z + .008), (r - .001, z + .018)], n)
    return k


def ring_plate(k, mat, r0, r1, z0, z1, n=72): return k.lathe(mat, [(r0, z0), (r1, z0), (r1, z1), (r0, z1), (r0, z0)], n)


def flange(i):
    """The two inner flanges of a joint; at the foot and at the top there is one."""
    k = Kit(); z = JOINTS[i]; r = radius(z)
    if i == 0: return ring_plate(k, 'steel', 1.72, 2.52, z, z + .09)
    if i < 5: ring_plate(k, 'steel', r - .30, r - .012, z - .13, z)
    else: return ring_plate(k, 'steel', r - .30, r + .05, z - .14, z)
    return ring_plate(k, 'steel', r - .30, r - .012, z, z + .13)


BOLTS = (0, 112, 104, 96, 88, 72)


def flange_bolts(i):
    k = Kit(); z, n = JOINTS[i], BOLTS[i]; r = radius(z) - .19; at = [(r * math.cos(TAU * q / n), r * math.sin(TAU * q / n)) for q in range(n)]
    return hexes(k, 'galv', [(x, y, z + .13, 1) for x, y in at] + [(x, y, z - .13, -1) for x, y in at], .042, .05)


def platform(z, hole=True, door=False):
    """A deck of chequer plate with one opening for the ladder and the lift and one for the cables."""
    r = radius(z) - wall(z) - .05; k = Kit(); s = circle(r, 56).difference(box(-.52, .28, .52, 1.44)).difference(box(-.42, -1.50, .42, -1.20))
    plate(k, 'deck', s, -.012, 0, side='steel'); ring_plate(k, 'steel', r - .06, r, -.13, -.012, 56)
    for y in (-1.02, -.35, .2): w = math.sqrt(max(.1, (r - .06) ** 2 - y * y)); k.box('steel', -w, y - .035, -.14, w, y + .035, -.012, 't')
    for a, b in (((-.56, .24), (.56, .24)), ((-.56, .24), (-.56, 1.36)), ((.56, .24), (.56, 1.36))):     # guard round the opening; the lift gate is in the side towards the middle
        for h in (.55, 1.1): k.tube('yellow', [(*a, h), (*b, h)], .02, 6)
        for x, y in (a, b): k.tube('yellow', [(x, y, 0), (x, y, 1.1)], .02, 6)
        k.box('yellow', min(a[0], b[0]) - .004, min(a[1], b[1]) - .004, 0, max(a[0], b[0]) + .004, max(a[1], b[1]) + .004, .12, 'b')
    return k


def ladder(z0, z1):
    k = Kit(); y = 1.40
    for x in (-.21, .21): k.box('alu', x - .012, y - .03, z0, x + .012, y + .03, z1)
    n = int((z1 - z0) / .28)
    for i in range(n): z = z0 + .14 + i * .28; k.tube('alu', [(-.2, y, z), (.2, y, z)], .014, 5, caps=False)
    k.box('galv', -.02, y - .055, z0, .02, y - .03, z1)                                                 # the rail of the fall arrest
    for i in range(1, int((z1 - z0) / 3.9) + 1):
        z = z0 + i * 3.9 - 1.5; r = radius(z) - wall(z)
        for x in (-.21, .21): k.box('galv', x - .02, y + .03, z - .02, x + .02, math.sqrt(r * r - x * x) - .002, z + .02)
    return k


def lift():
    """The cabin of the service lift, floor at 0."""
    k = Kit(); x, y0, y1, h = .44, .36, 1.10, 2.15
    k.box('yellow', -x, y0, 0, x, y1, .07); k.box('yellow', -x, y0, h - .12, x, y1, h)
    for a in (-x, x - .05):
        for b in (y0, y1 - .05): k.box('yellow', a, b, .07, a + .05, b + .05, h - .12, 'tb')
    k.box('alu', -x + .05, y1 - .02, .07, x - .05, y1 - .008, h - .12); 
    for a in (-x + .008, x - .02): k.box('alu', a, y0 + .05, .07, a + .012, y1 - .05, 1.15)
    for i in range(9): z = .2 + i * .12; k.box('alu', -x + .05, y0 + .01, z, x - .05, y0 + .022, z + .05)
    k.box('dark', .12, .62, h, .40, .90, h + .28); k.box('red', -.3, y0 - .004, 1.45, -.2, y0 + .03, 1.55)
    return k


def lift_wires(z0, z1):
    k = Kit()
    for x in (-.30, .27): k.tube('galv', [(x, .74, z0), (x, .74, z1)], .009, 5)
    k.box('steel', -.45, .66, z1, .45, .82, z1 + .12); return k


def cable_way(z0, z1):
    """A cable ladder up the wall opposite the ladder."""
    k = Kit(); y = -1.44
    for x in (-.36, .36): k.box('galv', x - .012, y - .03, z0, x + .012, y + .03, z1)
    for i in range(int((z1 - z0) / 1.2) + 1): z = min(z1 - .05, z0 + .1 + i * 1.2); k.box('galv', -.35, y - .012, z - .015, .35, y + .005, z + .015)
    for i in range(1, int((z1 - z0) / 5) + 1):
        z = z0 + i * 5 - 2; r = radius(z) - wall(z)
        for x in (-.36, .36): k.box('galv', x - .02, -math.sqrt(r * r - x * x) + .002, z - .02, x + .02, y - .03, z + .02)
    return k


def cables(z0, z1, xs, r, mat):
    k = Kit()
    for x in xs: k.tube(mat, [(x, -1.40, z0), (x, -1.40, z1)], r, 7)
    return k


def door_leaf(open_=math.radians(78)):
    """The leaf turned open on its hinge at the left, seen from outside; z = 0 at the sill."""
    w, h, t = DOOR[2], DOOR[1], .05; k = Kit(); x0 = 2.09; s = Kit()
    s.soft('tower', 0, -t, .04, 2 * w - .04, 0, h - .04, .10, 'y'); s.soft('cabinet', .05, -.001 - t, .10, 2 * w - .09, .002 - t, h - .10, .08, 'y')
    s.box('dark', 2 * w - .22, 0, 1.02, 2 * w - .10, .05, 1.06); s.box('dark', 2 * w - .22, 0, 1.3, 2 * w - .19, .025, 1.36)
    for i in range(6): s.box('dark', .3, 0, .35 + i * .05, .62, .012, .37 + i * .05)
    a = math.pi / 2 + -open_                                             # closed the leaf lies along +y from the hinge
    return k.merge(s, x0 + .08, -w + .02, 0, yaw=a)


def door_frame():
    k = Kit(); w, h = DOOR[2], DOOR[1]
    def ring_(d, r):
        o = [(-w - d, -d), (w + d, -d), (w + d, h + d), (-w - d, h + d)]; return Polygon(o).buffer(-r).buffer(r, quad_segs=5)
    s = ring_(.11, .24).difference(ring_(-.03, .20)); return plate(k, 'tower', s, 2.0, 2.19, along_x)


def switchgear():
    k = Kit(); x0, x1 = -1.42, -.82
    for i in range(3):
        y = -.72 + i * .48; k.soft('cabinet', x0, y + .004, .08, x1, y + .476, 1.95, .012); k.box('dark', x0 + .02, y + .01, 0, x1 - .02, y + .47, .08)
        k.box('cabinet-2', x1, y + .04, .16, x1 + .012, y + .44, 1.02); k.box('cabinet-2', x1, y + .04, 1.08, x1 + .012, y + .44, 1.86)
        k.box('dark', x1 + .012, y + .15, 1.45, x1 + .02, y + .33, 1.62); k.box('yellow', x1 + .012, y + .19, 1.16, x1 + .016, y + .29, 1.26); k.tube('dark', [(x1 + .012, y + .12, .6), (x1 + .05, y + .12, .6), (x1 + .05, y + .12, .75), (x1 + .012, y + .12, .75)], .012, 6)
    return k


def control_cabinet():
    k = Kit(); k.soft('cabinet', -.32, -.2, .1, .32, .2, 1.9, .012); k.box('dark', -.30, -.18, 0, .30, .18, .1); k.box('cabinet-2', -.29, -.212, .14, .29, -.2, 1.86)
    k.box('screen', -.16, -.218, 1.35, .16, -.212, 1.55); k.box('red', .18, -.225, 1.2, .23, -.212, 1.25); return k


# ── Nacelle (x to the rotor, y left, z over the ground) ───────────────────────
NZ0, NZ1, NX0, NX1 = 115.98, 120.48, -10.4, 3.6


def _shell(x):
    w = 2.25 - .28 * max(0.0, (x - 1.0) / 2.6) ** 1.6 - .16 * max(0.0, (-7.5 - x) / 2.9) ** 1.6
    return w, NZ0, NZ1 - .30 * max(0.0, (x - 1.0) / 2.6) ** 1.6 - .12 * max(0.0, (-7.5 - x) / 2.9) ** 1.6


def _rounded(w, z0, z1, r, n=6):
    o = []
    for cy, cz, a0 in ((w - r, z0 + r, -math.pi / 2), (w - r, z1 - r, 0), (-w + r, z1 - r, math.pi / 2), (-w + r, z0 + r, math.pi)):
        for i in range(n + 1): a = a0 + math.pi / 2 * i / n; o.append((cy + r * math.cos(a), cz + r * math.sin(a)))
    return o


def nacelle_shell():
    k = Kit(); xs = [NX0, -9.9, -9.2, -8.4, -7.5, -5, -2.4, 1.0, 1.8, 2.5, 3.1, NX1]; T = .07; low = circle(1.78, 40)
    for d, mat, flip in ((0, 'white', False), (T, 'inside', True)):
        R = []
        for x in xs: w, a, b = _shell(x); R.append([(min(max(x, NX0 + d), NX1 - d), y, z) for y, z in _rounded(w - d, a + d, b - d, .42 - d)])
        m = k[mat]; n = len(R[0])
        for A, B in zip(R, R[1:]):
            for i in range(n - 1):                                       # all but the flat under side
                f = (A[i], A[i + 1], B[i + 1], B[i]); m.face(*(f if not flip else f[::-1]))
        under = Polygon([(p[n - 1][0], p[n - 1][1]) for p in R] + [(p[0][0], p[0][1]) for p in R[::-1]]).buffer(0).difference(low); z = R[0][0][2]
        for t in triangles(under): m.face(*((x, y, z) for x, y in (t if flip else t[::-1])))
        front = Polygon([(p[1], p[2]) for p in R[-1]]).difference(circle(1.45, 40, 0, 117.86)); X = R[-1][0][0]
        for t in triangles(front): m.face(*((X, y, z) for y, z in (t[::-1] if flip else t)))
        back = Polygon([(p[1], p[2]) for p in R[0]]); X = R[0][0][0]
        for t in triangles(back): m.face(*((X, y, z) for y, z in (t if flip else t[::-1])))
    q = list(low.exterior.coords)
    for (ax, ay), (bx, by) in zip(q, q[1:]): k['white'].face((bx, by, NZ0), (ax, ay, NZ0), (ax, ay, NZ0 + T), (bx, by, NZ0 + T))
    q = list(circle(1.45, 40, 0, 117.86).exterior.coords)
    for (ay, az), (by, bz) in zip(q, q[1:]): k['white'].face((NX1, by, bz), (NX1, ay, az), (NX1 - T, ay, az), (NX1 - T, by, bz))
    for x in (-7.5, -4.2, 1.0):                                          # the joints between the panels
        w, a, b = _shell(x); o = _rounded(w + .006, a - .006, b + .006, .42)
        for (y, z), (y2, z2) in zip(o, o[1:]): k['seam'].face((x - .02, y, z), (x - .02, y2, z2), (x + .02, y2, z2), (x + .02, y, z))
    for i in range(14):                                                  # louvres at the back and low on both sides
        z = 117.1 + i * .16; k.box('dark', NX0 - .02, -1.45, z, NX0, 1.45, z + .07, 'e')
    for s in (-1, 1):
        for i in range(6): z = 116.75 + i * .15; y0, y1 = sorted((s * 2.245, s * 2.265)); k.box('dark', -6.9, y0, z, -4.8, y1, z + .07)
    k.soft('white-2', -4.05, -.45, NZ1 - .01, -3.15, .45, NZ1 + .07, .1); return k


def yaw_ring():
    k = Kit(); ring_plate(k, 'steel', 1.34, 1.70, TOP, TOP + .20); ring_plate(k, 'dark', 1.30, 1.74, TOP + .20, NZ0 + .02)
    for i in range(96): a = TAU * i / 96; k.merge(Kit().box('steel', 1.29, -.02, TOP + .03, 1.345, .02, TOP + .18), yaw=a)
    return k


def bedplate():
    k = Kit(); z0, z1 = NZ0 + .10, NZ0 + .55
    plate(k, 'cast', box(-3.0, -1.75, 3.3, 1.75).difference(circle(1.22, 32)), z0, z1)
    for y in (-1.35, 1.15): k.box('cast', -9.6, y, z0, -3.0, y + .20, z1 - .05); k.box('cast', -9.6, y - .1, z1 - .05, -3.0, y + .30, z1)
    for x in (-9.4, -7.2, -5.0): k.box('cast', x, -1.35, z0 + .05, x + .15, 1.35, z1 - .08)
    return k


def bed_floor():
    s = box(-9.9, -2.02, 3.0, 2.02).difference(box(-9.6, -1.5, 3.3, 1.5)); k = plate(Kit(), 'deck', s, NZ0 + .52, NZ0 + .545, side='steel')
    k.merge(plate(Kit(), 'deck', box(-9.9, -1.5, -9.62, 1.5), NZ0 + .52, NZ0 + .545, side='steel')); return k


# The drive train, round the shaft: x along it, 0 at the middle of the rotor.
def main_shaft(): return turn(Kit(), 'steel', [(-1.30, 1.10), (-1.30, 1.28), (-1.52, 1.28), (-1.54, .84), (-2.2, .78), (-4.4, .62), (-5.6, .52), (-5.62, .02)][::-1], 40, 'f')


def shaft_bearing(foot):
    """The housing of the main bearings; `foot`: how far under the shaft the bed plate lies."""
    k = turn(Kit(), 'cast-2', [(-4.75, .70), (-4.75, 1.02), (-4.45, 1.12), (-2.5, 1.32), (-2.22, 1.30), (-2.22, .84)], 40)
    for x in (-2.9, -4.4):
        k.prism('cast-2', [(-1.55, -foot), (1.55, -foot), (1.35, -.1), (1.0, .35), (-1.0, .35), (-1.35, -.1)], 'x', x - .16, x + .16)
    return k


def gearbox():
    k = turn(Kit(), 'machine', [(-8.15, .55), (-8.15, .86), (-7.55, .92), (-7.5, 1.10), (-6.7, 1.10), (-6.65, 1.30), (-5.85, 1.30), (-5.80, .95), (-5.55, .78), (-5.55, .54)], 40)
    for x, r in ((-6.0, 1.30), (-6.45, 1.30), (-7.0, 1.10), (-7.3, 1.10)): turn(k, 'machine', [(x - .06, r - .01), (x - .06, r + .05), (x + .06, r + .05), (x + .06, r - .01)], 40)
    for s in (-1, 1): y0, y1 = sorted((s * 1.15, s * 1.72)); k.soft('machine', -6.6, y0, -.38, -6.1, y1, .22, .06, 'x'); k.soft('rubber', -6.75, y0 + .1, -.62, -5.95, y1, -.38, .05, 'x')
    return k


def generator():
    k = turn(Kit(), 'gen', [(-10.9, .35), (-10.9, .95), (-10.75, 1.08), (-8.55, 1.08), (-8.42, .95), (-8.16, .80), (-8.16, .5)], 40, 'b')
    for i in range(24): a = TAU * i / 24; c, s = math.cos(a), math.sin(a); k['gen'].face((-10.6, 1.07 * c - .02 * s, 1.07 * s + .02 * c), (-10.6, 1.15 * c, 1.15 * s), (-8.7, 1.15 * c, 1.15 * s), (-8.7, 1.07 * c - .02 * s, 1.07 * s + .02 * c)); k['gen'].face((-8.7, 1.07 * c + .02 * s, 1.07 * s - .02 * c), (-8.7, 1.15 * c, 1.15 * s), (-10.6, 1.15 * c, 1.15 * s), (-10.6, 1.07 * c + .02 * s, 1.07 * s - .02 * c))
    k.soft('dark', -9.9, .92, .25, -9.1, 1.38, .85, .04, 'x'); return k


def cabinets(w, h, d, n, mat='cabinet'):
    k = Kit()
    for i in range(n): x = i * w / n; k.soft(mat, x + .004, 0, 0, x + w / n - .004, d, h, .012); k.box('cabinet-2', x + .05, -.01, .12, x + w / n - .05, 0, h - .1); k.box('dark', x + .1, -.016, h * .7, x + .26, -.01, h * .7 + .1)
    return k


def transformer():
    k = Kit(); k.soft('steel', 0, -.62, 0, 1.5, .62, .14, .03, 'x'); k.box('steel', 0, -.62, 1.50, 1.5, .62, 1.62)
    for x in (.28, .75, 1.22): k.lathe('resin', [(.215, .2), (.225, .24), (.225, 1.40), (.215, 1.44), (.10, 1.44), (.10, .2), (.215, .2)], 24, x=x); k.lathe('steel', [(.1, .14), (.1, 1.5)], 12, x=x)
    return k


def cooler():
    """The radiator over the back of the roof, held in a frame across the wind."""
    k = Kit(); w, z0, h, t = 2.12, NZ1 - .18, 1.75, .34; x = -9.3
    k.box('white-2', x, -w, z0, x + t, -w + .10, z0 + h); k.box('white-2', x, w - .10, z0, x + t, w, z0 + h); k.box('white-2', x, -w + .10, z0 + h - .10, x + t, w - .10, z0 + h); k.box('white-2', x, -w + .10, z0 + .28, x + t, w - .10, z0 + .36)
    for y in (-.71, .71): k.box('white-2', x, y - .04, z0 + .36, x + t, y + .04, z0 + h - .10)
    k.box('dark', x + .15, -w + .10, z0 + .36, x + .19, w - .10, z0 + h - .10)
    for i in range(56): y = -w + .13 + i * (2 * w - .26) / 55; k.box('alu', x + .05, y - .006, z0 + .36, x + .15, y + .006, z0 + h - .10, 'et'); k.box('alu', x + .19, y - .006, z0 + .36, x + .29, y + .006, z0 + h - .10, 'wt')
    for y in (-1.6, 1.6): k.tube('white-2', [(x + t, y, z0 + h - .3), (x + 1.7, y, NZ1 - .02)], .045, 8)
    return k


def sensor_mast(cups):
    """An arm on the roof with a wind vane or a cup anemometer; z = 0 on the roof."""
    k = Kit().tube('galv', [(0, 0, 0), (0, 0, 1.35)], .028, 8).lathe('galv', [(.10, 0), (.10, .02), (.03, .03)], 12)
    k.lathe('dark', [(.035, 1.35), (.05, 1.37), (.05, 1.52), (.02, 1.56)], 12, cap='t')
    if cups:
        for i in range(3):
            a = TAU * i / 3; c, s = math.cos(a), math.sin(a); k.tube('dark', [(0, 0, 1.58), (.17 * c, .17 * s, 1.58)], .007, 5)
            o = Kit().lathe('dark', [(.005, -.05), (.035, -.036), (.05, 0), (.044, 0), (.03, -.03), (.005, -.043)], 10)
            for t in o.m['dark'].f: q = [o.m['dark'].v[j] for j in t]; k['dark'].face(*[(.17 * c + c * x - s * z, .17 * s + s * x + c * z, 1.58 + y) for x, y, z in ((v[0], v[1], v[2]) for v in q)])
        k.lathe('dark', [(.018, 1.55), (.018, 1.60)], 10, cap='t')
    else:
        k.tube('dark', [(.30, 0, 1.60), (-.34, 0, 1.60)], .009, 6); k.box('dark', -.42, -.004, 1.52, -.20, .004, 1.70); k.lathe('dark', [(.018, 1.55), (.018, 1.62)], 10, cap='t')
        k.lathe('dark', [(.004, 1.575), (.022, 1.59), (.022, 1.61), (.004, 1.625)], 8, x=.30)
    return k


def beacon():
    """The body of the red light for aircraft; the lens is a lamp of its own."""
    return Kit().lathe('dark', [(.17, 0), (.17, .05), (.13, .07), (.13, .12)], 20, cap='bt').lathe('steel', [(.135, .44), (.135, .47), (.05, .50)], 20, cap='bt')


def beacon_lens(): return Kit().lathe('beacon', [(.12, .12), (.125, .16), (.125, .40), (.12, .44)], 20, cap='bt')


def service_crane():
    k = Kit().box('yellow', -8.6, -.09, NZ1 - .36, 1.6, .09, NZ1 - .18); k.box('dark', -3.0, -.16, NZ1 - .62, -2.45, .16, NZ1 - .36)
    k.tube('galv', [(-2.72, 0, NZ1 - .62), (-2.72, 0, NZ1 - .95)], .012, 6); k.box('red', -2.78, -.05, NZ1 - 1.1, -2.66, .05, NZ1 - .95)
    for x in (-8.3, -5.0, -1.8, 1.2): k.box('steel', x, -.05, NZ1 - .18, x + .1, .05, NZ1 - .075)
    return k


def yaw_motor(): return Kit().lathe('gen', [(.17, NZ0 + .55), (.17, NZ0 + .80), (.13, NZ0 + .82), (.13, NZ0 + 1.25), (.11, NZ0 + 1.30)], 16, cap='t').box('dark', .10, -.07, NZ0 + .95, .19, .07, NZ0 + 1.12)


# ── Footing ───────────────────────────────────────────────────────────────────
F_TOP, F_BASE, F_R, F_EDGE, P_R = 1.0, -2.45, 12.0, .60, 2.95        # the pedestal stands clear of the slope on every side: 0.6 m or more


def footing(): return Kit().lathe('concrete', [(F_R, F_BASE), (F_R, F_BASE + F_EDGE), (P_R + .15, -.50), (P_R, -.42), (P_R, F_TOP - .03), (P_R - .03, F_TOP)], 72, cap='tb')


def ring_bar(k, r, z, d, n=60):
    c = [(r + d / 2 * math.cos(TAU * q / 5), z + d / 2 * math.sin(TAU * q / 5)) for q in range(5)]; return k.lathe('rebar', c + c[:1], n)


def rebar(kind):
    """Only some of the bars: the picture of a cage and not its design."""
    k = Kit(); top = lambda r: -.50 + (F_BASE + F_EDGE + .50) * (r - P_R) / (F_R - P_R) - .09
    if kind == 'radial-low':
        for i in range(72): a = TAU * i / 72; c, s = math.cos(a), math.sin(a); r = .9 if i % 2 == 0 else 3.4; z = F_BASE + .10; k.tube('rebar', [(r * c, r * s, z), (11.85 * c, 11.85 * s, z), (11.85 * c, 11.85 * s, z + .38)], .016, 5)
    if kind == 'radial-high':
        for i in range(72): a = TAU * (i + .5) / 72; c, s = math.cos(a), math.sin(a); r = .9 if i % 2 == 0 else 3.4; k.tube('rebar', [(r * c, r * s, top(max(r, P_R))), (P_R * c, P_R * s, top(P_R)), (11.8 * c, 11.8 * s, top(11.8))] if r < P_R else [(r * c, r * s, top(r)), (11.8 * c, 11.8 * s, top(11.8))], .016, 5)
    if kind == 'rings-low':
        for i in range(15): ring_bar(k, 1.4 + i * .74, F_BASE + .135, .028)
    if kind == 'rings-high':
        for i in range(12): r = 3.3 + i * .76; ring_bar(k, r, top(r) + .035, .028)
    if kind == 'pedestal':
        for i in range(48): a = TAU * i / 48; c, s = math.cos(a), math.sin(a); k.tube('rebar', [(2.84 * c, 2.84 * s, F_BASE + .16), (2.84 * c, 2.84 * s, F_TOP - .08)], .014, 5)
        for i in range(15): ring_bar(k, 2.86, F_BASE + .5 + i * .19, .018)
    return k


ANCHORS = [(r, TAU * (i + o) / 64) for r, o in ((1.90, .25), (2.38, .25)) for i in range(64)]


def anchor():
    """One bolt of the cage: from the plate deep in the concrete up through the flange of the tower."""
    k = Kit().tube('galv', [(0, 0, -2.02), (0, 0, FLANGE0 + .32)], .021, 6)
    hexes(k, 'galv', [(0, 0, JOINTS[0] + .10, 1), (0, 0, -1.93, 1), (0, 0, -2.0, -1)], .036, .034); return k.lathe('galv', [(.05, FLANGE0 + .09), (.05, FLANGE0 + .10)], 10, cap='t')


# ── Ground works ──────────────────────────────────────────────────────────────
class Ground:
    """The ground as the map draws it, metres over the foot of the turbine."""
    def __init__(self): g = json.load(open(os.path.join(HERE, 'turbine-ground.json'))); self.g, self.x0, self.y0, self.d = g['cm'], g['x0'], g['y0'], g['d']; self.place, self.z0 = (g['lat'], g['lon']), g['z0']

    def __call__(self, x, y):
        a, b = (x - self.x0) / self.d, (y - self.y0) / self.d; i, j = (max(0, min(len(q) - 2, math.floor(v))) for v, q in ((a, self.g[0]), (b, self.g))); u, v = a - i, b - j; g = self.g
        return ((g[j][i] * (1 - u) + g[j][i + 1] * u) * (1 - v) + (g[j + 1][i] * (1 - u) + g[j + 1][i + 1] * u) * v) / 100


def mesh(k, shape, step, top, bottom, mat, side=None, flip=False):
    """A body between two heights over a plane shape, closed. Triangles no larger than `step`; several materials are strewn over the top. Returns its volume."""
    tops = (mat,) if isinstance(mat, str) else mat; side = side or tops[0]
    x0, y0, x1, y1 = shape.bounds; T, key = [], lambda p: (round(p[0], 3), round(p[1], 3))
    i0, i1, j0, j1 = math.floor(x0 / step), math.ceil(x1 / step), math.floor(y0 / step), math.ceil(y1 / step); P = shapely.prepared.prep(shape)
    for j in range(j0, j1):
        for i in range(i0, i1):
            c = box(i * step, j * step, (i + 1) * step, (j + 1) * step)
            if P.contains(c): q = [(i * step, j * step), ((i + 1) * step, j * step), ((i + 1) * step, (j + 1) * step), (i * step, (j + 1) * step)]; T += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
            elif P.intersects(c): T += triangles(shape.intersection(c))
    T = [[key(p) for p in t] for t in T]; T = [t for t in T if len(set(t)) == 3 and abs((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0])) > 1e-5]
    up = {p: top(*p) for t in T for p in t}; lo = {p: min(bottom(*p), up[p] - .02) for p in up}; edge = {}; vol = 0.0
    for t in T:
        k[tops[_pick(round(sum(p[0] for p in t) * 2), round(sum(p[1] for p in t) * 2), 5) % len(tops)]].face(*((*p, up[p]) for p in t)); k[side].face(*((*p, lo[p]) for p in t[::-1]))
        vol += abs((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0])) / 2 * sum(up[p] - lo[p] for p in t) / 3
        for a, b in zip(t, t[1:] + t[:1]): edge[(a, b)] = edge.get((a, b), 0) + 1
    for (a, b), n in edge.items():
        if (b, a) not in edge: k[side].face((*a, lo[a]), (*b, lo[b]), (*b, up[b]), (*a, up[a]))
    return vol


# ── For scale ─────────────────────────────────────────────────────────────────
def person(h=1.75):
    """Somebody in a yellow jacket and a white helmet, standing, looking along +x."""
    k = Kit(); q = h / 1.75
    for y in (-.10, .10):
        k.lathe('trousers', [(.050, .07), (.060, .30), (.068, .48), (.085, .82), (.08, .90)], 12, x=0, y=y, cap='tb'); k.soft('boots', -.09, y - .05, 0, .17, y + .05, .09, .03)
    R = lambda z, a, b, n=16: [(a * math.cos(TAU * i / n), b * math.sin(TAU * i / n), z) for i in range(n)]
    S = [R(.84, .12, .17), R(1.05, .125, .175), R(1.30, .13, .215), R(1.42, .11, .20), R(1.47, .06, .09)]; m = k['jacket']
    for A, B in zip(S, S[1:]):
        for i in range(16): j = (i + 1) % 16; m.face(A[i], A[j], B[j], B[i])
    m.face(*S[-1]); m.face(*S[0][::-1])
    for z in (1.02, 1.16): k.lathe('band', [(0.01, z), (.01, z + .001)], 3); [k['band'].face((1.02 * a[0], 1.02 * a[1], a[2]), (1.02 * b[0], 1.02 * b[1], b[2]), (1.02 * b[0], 1.02 * b[1], b[2] + .05), (1.02 * a[0], 1.02 * a[1], a[2] + .05)) for A in (R(z, .13, .185),) for a, b in zip(A, A[1:] + A[:1])]
    for y in (-1, 1): k.tube('jacket', [(0, y * .215, 1.38), (.01, y * .265, 1.14), (.07, y * .255, .92)], .047, 8); k.lathe('skin', [(.02, .82), (.04, .85), (.035, .92)], 8, x=.08, y=y * .255, cap='tb')
    k.lathe('skin', [(.05, 1.45), (.055, 1.52), (.082, 1.56), (.092, 1.62), (.092, 1.66)], 14); k.lathe('band', [(.125, 1.645), (.125, 1.66), (.112, 1.70), (.08, 1.735), (.02, 1.75)], 16, cap='tb')
    for me in k.m.values(): me.v = [tuple(round(c * q, 4) for c in p) for p in me.v]
    return k


def old_blade(r=19.5):
    """A blade of the same family, shorter and wider for its length."""
    q = r / R_TIP; k = Kit(); m = k['blade']; S = [[(x * q, y * q * 1.45, z * q) for x, y, z in section(s)] for s in (3.6, 6, 8, 10, 12, 14, 17, 20, 25, 32, 40, 50, 60, 70, 77, 80, 81.2, 81.5)]; n = len(S[0])
    for A, B in zip(S, S[1:]):
        for i in range(n): j = (i + 1) % n; m.face(A[i], A[j], B[j], B[i])
    m.face(*S[0][::-1]); m.face(*S[-1]); return k
