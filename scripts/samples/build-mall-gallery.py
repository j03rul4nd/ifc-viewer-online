#!/usr/bin/env python3
"""The shared part of a shopping centre, as IFC4X3: a gallery on two levels round a void, with
its skylight, escalators, lift, toilets and service corridors, and units of measured width.

    python scripts/samples/build-mall-gallery.py [out.ifc]        (needs ifcopenshell >= 0.8)

The shops of build-mall-shops.py stand in its units: same plan (mall_kit.units), no gap and no
overlap. The gallery holds the slabs, the walls between units and nothing in them.

MAPPED (OpenStreetMap, ODbL): the hall it stands in (way 617195113) and the walk that ends at its
west wall; its length is measured between that wall and the opposite one. EVERYTHING ELSE IS
INVENTED: no drawing or photograph of the real centre was used, and it does not look like this inside.

Frame: x along the gallery from the walk, y across it, z = 0 at the ground floor.
"""
import importlib.util
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mall_kit as K
import station_kit as S
from ifc_model import Model
from mesh_kit import Kit

spec = importlib.util.spec_from_file_location('shops', os.path.join(HERE, 'build-mall-shops.py')); shops = importlib.util.module_from_spec(spec); spec.loader.exec_module(shops)
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../../public/models/mall-shops/mall-gallery.ifc')
PI, L, G, T, UP = math.pi, K.LENGTH, K.GALLERY / 2, K.WALL, K.STOREY
CLEAR, SLAB = K.CLEAR, .38                         # under the slab; its thickness; the rest is finish
EDGE, V0, V1 = 4.2, 6.0, 42.6                      # the void: y from -EDGE to EDGE, x from V0 to V1
BRIDGE = (27.6, 31.4)
SY, NY = -G - K.DEEP['S'], G + K.DEEP['N']         # walls of the service corridors
SO, NO = SY - T - K.CORRIDOR, NY + T + K.CORRIDOR  # and their far side
TOP = 2 * UP                                       # the roof deck
MATS = {**K.MATS, 'clay-a': ('Terracotta bar', 'Ceramic', (.50, .335, .255), 0), 'clay-b': ('Terracotta bar, lighter', 'Ceramic', (.56, .39, .30), 0), 'clay-c': ('Terracotta bar, darker', 'Ceramic', (.43, .285, .22), 0), 'clad-base': ('Granite plinth', 'Stone', (.30, .295, .285), 0), 'clad-back': ('Lining behind the bars', 'Aluminium', (.27, .20, .165), 0), 'stone-a': ('Limestone paving 120 x 60', 'Stone', (.62, .59, .53), 0), 'stone-b': ('Limestone paving, lighter', 'Stone', (.655, .625, .565), 0), 'stone-c': ('Limestone paving, veined', 'Stone', (.59, .555, .495), 0), 'band': ('Basalt band', 'Stone', (.235, .23, .225), 0),
        'deck': ('Roof membrane, grey', 'Membrane', (.47, .47, .455), 0), 'step': ('Escalator step, aluminium', 'Aluminium', (.40, .41, .42), 0), 'step-riser': ('Escalator riser', 'Aluminium', (.28, .285, .29), 0), 'yellow-dot': ('Safety yellow', 'Plastic', (.80, .62, .10), 0),
        'void': ('Shadow gap', 'Steel', (.05, .05, .055), 0), 'steel-dark': ('Steel, dark', 'Steel', (.17, .175, .185), 0), 'panel': ('Cladding panel, off-white', 'Aluminium', (.73, .72, .69), 0), 'grout': ('Joint', 'Mortar', (.36, .35, .34), 0), 'white-steel': ('Structural steel, white paint', 'Steel', (.78, .78, .765), 0), 'timber': ('Glued laminated spruce', 'Wood', (.62, .45, .28), 0)}
m = Model('mall-gallery', 'Shopping centre gallery (demo)', 'Demo model by IFC Viewer Online. Outline of the hall and the walk outside: (c) OpenStreetMap contributors (ODbL). The gallery, its units and every figure are invented: the real centre does not look like this inside.',
          shops.CENTRE, shops.YAW, shops.GROUND, MATS, 'La Maquinista, Barcelona', 'Shopping centre gallery (demo)', long_name='Shared areas of a shopping centre')
ST = [m.storey('Ground floor', 0.0), m.storey('First floor', UP), m.storey('Roof', TOP)]
n_ = {}


def put(cls, name, shape, lv, x=0, y=0, z=0, yaw=0.0, ptype=None, build=None, one=False, **more):
    if build: m.shared(shape, build)
    n_[name] = n_.get(name, 0) + 1
    return m.add(cls, name if one else f'{name} {n_[name]}', ST[lv], shape, None, x, y, z, yaw, ptype, **more)


def slab(mat, z0, z1, holes, y0=SO - T, y1=NO + T, x0=0.0, x1=L):
    """A plate the size of the piece, with rectangular holes: strips along x, cut where a hole is."""
    k, ys = Kit(), sorted({y0, y1, *[h[1] for h in holes], *[h[3] for h in holes]})
    for a, b in zip(ys, ys[1:]):
        pen = x0
        for h in sorted(h for h in holes if h[1] < (a + b) / 2 < h[3]):
            if h[0] > pen: k.box(mat, pen, a, z0, h[0], b, z1)
            pen = h[2]
        if pen < x1: k.box(mat, pen, a, z0, x1, b, z1)
    return k


def _swap(k, w): return Kit().merge(k, swap=w)


def _rib():
    """A frame: two rafters of laminated spruce in steel shoes, a tie with its post, bolts where they meet."""
    k = Kit()
    for s in (-1, 1):
        k.prism('timber', [(s * (w - .02), CURB + .02), (s * (w - .02), CURB + .22), (0, CURB + RISE + .12), (0, CURB + RISE - .16)], 'x', -.05, .05)
        k.prism('steel-dark', [(s * w, CURB - .22), (s * w, CURB + .16), (s * (w - .34), CURB + .32), (s * (w - .34), CURB + .10), (s * (w - .10), CURB - .22)], 'x', -.062, .062)
        k.tube('steel', [(0, s * (w - .22), CURB + .1), (0, 0, CURB + .42)], .014, 8)
    k.tube('steel', [(0, 0, CURB + .42), (0, 0, CURB + RISE - .1)], .014, 8); K.oval(k, 'steel-dark', [(.02, CURB + .37), (.05, CURB + .42), (.02, CURB + .47)], n=10)
    return k.box('steel-dark', -.062, -.14, CURB + RISE - .2, .062, .14, CURB + RISE + .06)


def _ahu():
    k = Kit().box('galv', -2.4, -1.1, .25, 2.4, 1.1, .35); [k.box('steel-dark', x, y, 0, x + .15, y + .15, .25) for x in (-2.3, 0, 2.15) for y in (-1.05, .9)]
    for i in range(4): x = -2.35 + i * 1.18; k.soft('panel', x, -1.0, .35, x + 1.15, 1.0, 2.0, .03, 'z').box('black', x + .2, -1.02, .7, x + .95, -1.0, 1.7) if i % 2 else k.soft('panel', x, -1.0, .35, x + 1.15, 1.0, 2.0, .03, 'z').box('steel', x + .95, -1.02, 1.0, x + 1.0, -1.0, 1.3)
    for i in range(9): k.box('panel', -1.0 + .02, -1.04, .72 + i * .11, -.22, -1.02, .77 + i * .11)
    for x in (-1.6, 1.7): k.lathe('steel-dark', [(.42, 2.0), (.42, 2.18)], 24, x, 0).lathe('black', [(.40, 2.16), (0, 2.161)], 24, x, 0); [k.tube('steel', [(x, -.4, 2.19), (x, .4, 2.19)], .012, 6), k.tube('steel', [(x - .4, 0, 2.19), (x + .4, 0, 2.19)], .012, 6)]
    return k.box('galv', 2.4, -.4, .7, 3.4, .4, 1.4).box('galv', 2.9, -.4, 0, 3.4, .4, .7)


def end_glass(half):
    """Glass from floor to roof on posts, revolving-free: two pairs of sliding doors with a lobby between, a canopy outside (+x)."""
    k = Kit(); H = CLEAR + UP - .02; c = round(2 * half / 1.9); s = 2 * half / c
    for i in range(c + 1): y = -half + i * s; k.box('white-steel', -.20, y - .035, 0, 0, y + .035, H).box('anthracite', 0, y - .03, 0, .05, y + .03, H)
    zs = [0, 2.75, UP - 1.15, UP, UP + 2.6, H]
    for z0, z1 in zip(zs, zs[1:]):
        k.box('anthracite', -.02, -half, z1 - .04, .05, half, z1 + (.04 if z1 < H else 0))
        for i in range(c):
            y = -half + i * s
            if z0 == 0 and abs(y + s / 2) < 3.0: continue
            k.box('panel' if abs(z0 - (UP - 1.15)) < .01 else 'glass', .005, y + .03, z0 + .04, .025, y + s - .03, z1 - .04)
    return k


def sliding(n=3.0):
    k = Kit(); d = 1.15
    for y in (-n, -.0, n): k.box('anthracite', -.06, y - .06, 0, .06, y + .06, 2.7)
    k.box('anthracite', -.10, -n, 2.42, .10, n, 2.72).box('light', -.08, -n + .3, 2.40, .08, n - .3, 2.42)
    for c in (-n / 2, n / 2):
        for s in (-1, 1): y0, y1 = sorted((c + s * .72, c + s * 1.42)); k.box('glass', -.012, y0 + .04, .1, .012, y1 - .04, 2.36); k.box('anthracite', -.02, y0, .0, .02, y0 + .04, 2.42).box('anthracite', -.02, y1 - .04, 0, .02, y1, 2.42).box('anthracite', -.02, y0, 0, .02, y1, .1); k.box('frost', -.0135, y0 + .04, 1.3, .0135, y1 - .04, 1.42)
    return k


def island(L=4.2, W=1.7, seed=1):
    """A long planter of plywood with a seat all round it."""
    k, r = Kit(), random.Random(seed); ring = lambda e, n=8: [(sx * (L / 2 - W / 2) + (W / 2 + e) * math.cos(a), (W / 2 + e) * math.sin(a)) for sx, a0 in ((1, -PI / 2), (-1, PI / 2)) for a in [a0 + PI * i / n for i in range(n + 1)]]
    k.prism('steel-dark', ring(-.08), 'z', 0, .1, False).prism('panel', ring(0), 'z', .1, .40).prism('timber', ring(.03), 'z', .40, .455).prism('panel', ring(-.46), 'z', .455, .80, False); o, i_ = ring(-.46), ring(-.52)
    for a, b, c, d in zip(o, o[1:] + o[:1], i_[1:] + i_[:1], i_): k.quad('panel', (*a, .80), (*b, .80), (*c, .80), (*d, .80))
    k['soil'].face(*[(*p, .76) for p in i_])
    for t in range(int(L * 11)):
        x, y = r.uniform(-L / 2 + .5, L / 2 - .5), r.uniform(-W / 2 + .55, W / 2 - .55); a, h = r.uniform(0, 6.3), r.uniform(.25, .7); c, s = math.cos(a), math.sin(a); q = [(x, y, .76), (x + c * .12 - s * .07, y + s * .12 + c * .07, .76 + h * .7), (x + c * .3, y + s * .3, .76 + h), (x + c * .12 + s * .07, y + s * .12 - c * .07, .76 + h * .7)]
        mm = r.choice(('leaf', 'leaf', 'leaf-b')); k[mm].face(*q); k[mm].face(*q[::-1])
    for tx in ((-L * .24, L * .24) if L > 3 else (0,)): tree(k, tx, 0, .76, r.uniform(2.9, 3.5), r)
    return k


def tree(k, x, y, z, H, r):
    top = z + H; k.tube('oak-b', [(x, y, z - .05), (x + .03, y + .02, z + H * .35), (x - .02, y + .03, top - .3)], .045, 9)
    tips = []
    for i in range(9): a, t = i * 2.4, .38 + .065 * i; p = (x + .01, y + .02, z + H * t); e = (x + math.cos(a) * (.85 - .06 * i), y + math.sin(a) * (.85 - .06 * i), z + H * t + .55); k.tube('oak-b', [p, e], .016, 5); tips += [e, tuple((p[j] + e[j] * 2) / 3 for j in range(3))]
    for tx, ty, tz in tips:
        for i in range(34):
            a, b, l = r.uniform(0, 6.28), r.uniform(-.5, 1.1), r.uniform(.10, .19); c, s = math.cos(a), math.sin(a); ox, oy, oz = tx + r.gauss(0, .20), ty + r.gauss(0, .20), tz + r.gauss(0, .16); q = [(ox, oy, oz), (ox + c * l * .5 - s * .045, oy + s * l * .5 + c * .045, oz + b * l * .5), (ox + c * l, oy + s * l, oz + b * l * .8), (ox + c * l * .5 + s * .045, oy + s * l * .5 - c * .045, oz + b * l * .5)]
            mm = 'leaf' if r.random() < .6 else 'leaf-b'; k[mm].face(*q); k[mm].face(*q[::-1])


def _bench():
    k = Kit(); [k.box('steel-dark', x, -.2, 0, x + .05, .2, .40) for x in (-.8, .75)]; [k.soft('timber', -.95, -.23 + i * .095, .40, .95, -.15 + i * .095, .44, .008, 'x') for i in range(5)]; return k


def _bins():
    k = Kit()
    for i, c in enumerate(('c-yellow', 'c-sky', 'c-olive')): k.soft('steel', i * .36 - .54, -.17, .04, i * .36 - .20, .17, .92, .03).box(c, i * .36 - .50, -.172, .74, i * .36 - .24, -.17, .82, 'n').box('black', i * .36 - .47, -.173, .60, i * .36 - .27, -.17, .69, 'n')
    return k.box('steel-dark', -.52, -.15, 0, .52, .15, .04)


def totem():
    """Where each shop is: the plan's own list, a level above the other."""
    k = Kit().soft('steel-dark', -.42, -.06, 0, .42, .06, 2.1, .02)
    for f in (0, PI):
        q = Kit().box('sign-white', -.37, -.064, .30, .37, -.06, 1.80, 'n').box('c-teal', -.37, -.066, 1.86, .37, -.06, 2.04, 'n'); K.letters(q, 'sign-white', 'directori', .08, .002, 0, -.066, 1.915, font='r'); z = 1.72
        for lv, name in ((1, 'planta 1'), (0, 'planta baixa')):
            K.letters(q, 'c-teal', name, .05, .001, -.33, -.064, z - .05, 'l', 'r'); z -= .11
            for n, v in sorted(UNITS.items()):
                if v.z == lv * UP and v.trade != 'vacant': K.letters(q, 'c-black', n, .034, .001, -.33, -.064, z - .03, 'l', 'r'); K.letters(q, 'c-black', v.sign, .034, .001, -.17, -.064, z - .03, 'l', 'r'); z -= .068
            z -= .05
        k.merge(q, 0, 0, 0, f)
    return k


def rings():
    """Three rings of light hung in the void."""
    k = Kit()
    for r, z, x in ((1.5, 0, 0), (1.05, -.75, .5), (.7, .7, -.45)):
        n = 40; c = [(math.cos(2 * PI * i / n), math.sin(2 * PI * i / n)) for i in range(n + 1)]
        for (a, b), (d, e) in zip(c, c[1:]):
            P = lambda q, u, v, h: (x + q * u, q * v, z + h); R = r - .05
            k.quad('light', P(R, a, b, 0), P(R, d, e, 0), P(r, d, e, 0), P(r, a, b, 0))
            k.quad('brass', P(r, a, b, 0), P(r, d, e, 0), P(r, d, e, .09), P(r, a, b, .09)); k.quad('brass', P(R, d, e, 0), P(R, a, b, 0), P(R, a, b, .09), P(R, d, e, .09)); k.quad('brass', P(R, a, b, .09), P(r, a, b, .09), P(r, d, e, .09), P(R, d, e, .09)); k.quad('light', P(r, a, b, -.001), P(R, a, b, -.001), P(R, d, e, -.001), P(r, d, e, -.001))
        for i in range(3): a = 2 * PI * i / 3; k.tube('steel', [(x + (r - .02) * math.cos(a), (r - .02) * math.sin(a), z + .09), (x * .4, 0, 3.6)], .003, 4)
    return k


UNITS = K.units()
sport = UNITS['B-05']
# The inner stair of the shop on two floors comes up through the slab: as its builder has it.
sx = sport.w / 2; y0 = 4.0; run = 14 * .28; STAIR = (sport.x + sx - 1.15, G + y0 - .1, sport.x + sx + 1.15, G + y0 + run * 2 + 1.4 + .15)
VOIDS = [(V0, -EDGE, BRIDGE[0], EDGE), (BRIDGE[1], -EDGE, V1, EDGE)]
SKY = (V0 - .6, -EDGE - .3, V1 + .6, EDGE + .3)

# ── Structure ─────────────────────────────────────────────────────────────────
put('IfcSlab', 'Ground slab', slab('concrete', -.42, -.09, []), 0, ptype='BASESLAB', one=True)
# The ground falls half a metre along the hall: the walls go down on a beam, so that no side of it hangs in the air.
k = Kit(); [k.box('concrete', x0, y0, -1.3, x1, y1, -.09) for x0, y0, x1, y1 in ((0, SO - T, L, SO - T + .4), (0, NO + T - .4, L, NO + T), (0, SO - T + .4, .4, NO + T - .4), (L - .4, SO - T + .4, L, NO + T - .4))]
put('IfcFooting', 'Ground beam', k, 0, ptype='STRIP_FOOTING', one=True)
put('IfcSlab', 'First floor slab', slab('concrete', CLEAR - UP, CLEAR - UP + SLAB, VOIDS + [STAIR]), 1, ptype='FLOOR', one=True)
put('IfcSlab', 'Roof slab', slab('concrete', CLEAR + UP - TOP, CLEAR + UP - TOP + .30, [SKY]), 2, ptype='ROOF', one=True)
put('IfcCovering', 'Roof insulation and membrane', slab('deck', CLEAR + UP - TOP + .30, 0, [SKY]), 2, ptype='ROOFING', one=True)
COLS = [x for x in (.55, 8.2, 16.2, 24.2, 32.6, 40.4, L - .55)]
for lv in (0, 1):
    for x in COLS:
        for s in (-1, 1): put('IfcColumn', 'Gallery column', f'col', lv, x, s * (EDGE + .42), 0, ptype='COLUMN', build=lambda: Kit().lathe('steel', [(.235, 0), (.235, .12), (.215, .125)], 32).lathe('white-steel', [(.21, .125), (.21, 2.6), (.205, 2.605), (.205, 2.62), (.21, 2.625), (.21, CLEAR)], 32))
    k = Kit()
    for s in (-1, 1): y = s * (EDGE + .42); k.box('concrete', 0, y - .18, CLEAR - .34, L, y + .18, CLEAR)
    put('IfcBeam', 'Edge beams of the void', k, lv, ptype='BEAM')

def _corridor_window():
    k = Kit().box('glass', .05, -.01, .05, 1.55, .01, 1.15)
    for x0, z0, x1, z1 in ((0, 0, 1.6, .05), (0, 1.15, 1.6, 1.2), (0, .05, .05, 1.15), (1.55, .05, 1.6, 1.15), (.78, .05, .82, 1.15)): k.box('anthracite', x0, -.05, z0, x1, .05, z1)
    return k


# ── Walls between units, corridors, the outer skin ────────────────────────────
for (side, lv), row in K.ROWS.items():
    s, lease, back = (-1, -G, SY) if side == 'S' else (1, G, NY); a, b = min(lease, back), max(lease, back); x = 0
    for i, (number, w, trade) in enumerate(row):
        if i == 0: put('IfcWall', 'End wall', Kit().box('block', 0, a, 0, T, b, CLEAR), lv, ptype='SOLIDWALL')
        else: put('IfcWall', 'Party wall between units', Kit().box('block', x - T / 2, a, 0, x + T / 2, b, CLEAR), lv, ptype='SOLIDWALL')
        x += w
    corner = lv == 0                                # the end units show themselves to the street: glass there, not a wall
    front = min(6.2, abs(back - lease)); e0, e1 = (lease + s * front, back) if corner else (lease, back)
    k = Kit().box('block', L - T, min(e0, e1), 0, L, max(e0, e1), CLEAR)
    if corner: k.box('panel', L - T, min(lease, lease + s * front), 3.95, L, max(lease, lease + s * front), CLEAR)
    put('IfcWall', 'End wall', k, lv, ptype='SOLIDWALL')
    # The wall of the service corridor with a door for every unit, and the corridor's far wall.
    holes, x = [], 0
    for number, w, trade in row:
        u = UNITS.get(number); x += w
        if u and trade != 'vacant' and not (trade == 'sport' and lv):
            d = u.w - 1.55; at = u.x + d if side == 'N' else u.x - d - 1.0; holes.append((at - .06, at + 1.06, 0, 2.16))
        elif trade == 'passage': holes.append((x - w + .35, x - w + 1.75, 0, 2.3))
        elif trade == 'vacant': holes.append((x - 1.7, x - .7, 0, 2.1)); put('IfcDoor', 'Door of the empty unit', 'steeldoor', lv, x - 1.7, back + s * T / 2, 0, ptype='DOOR', build=lambda: K.door(1.0, 2.1, steel=True, wall=.2), OverallHeight=2.1, OverallWidth=1.0)
    y0, y1 = (back - T, back) if s < 0 else (back, back + T)
    put('IfcWall', f'Wall of the service corridor, {side.lower()}', K.wall_x(Kit(), 'block', 0, L, y0, y1, 0, CLEAR, holes), lv, ptype='SOLIDWALL')
    far = SO - T if s < 0 else NO; put('IfcWall', f'Far wall of the service corridor, {side.lower()}', Kit().box('block', 0, far, 0, L, far + T, CLEAR), lv, ptype='SOLIDWALL')
    c0, c1 = (SO, SY - T) if s < 0 else (NY + T, NO)
    for x, face in ((0.0, 1), (L - T, -1)):
        put('IfcWall', 'End of the service corridor', K.wall_y(Kit(), 'block', c0, c1, x, x + T, 0, CLEAR, [(c0 + .4, c0 + 2.0, 1.0 if lv else 0, 2.2)]), lv, ptype='SOLIDWALL')
        if lv: put('IfcWindow', 'Window of the service corridor', 'corwindow', lv, x + T / 2, c0 + .4, 1.0, PI / 2, 'WINDOW', _corridor_window, OverallHeight=1.2, OverallWidth=1.6)
        else: put('IfcDoor', 'Door of the service corridor', 'steelpair', lv, x + T / 2, c0 + .4, 0, PI / 2, 'DOOR', lambda: Kit().merge(K.door(.8, 2.2, steel=True, wall=.2)).merge(K.door(.8, 2.2, steel=True, wall=.2), .8), OverallHeight=2.2, OverallWidth=1.6)
    k = Kit().box('concrete', T, c0, -.09, L - T, c1, 0); [k.box('yellow-dot', T, y, .0, L - T, y + .08, .002, 'b') for y in (c0 + .12, c1 - .20)]; put('IfcCovering', 'Service corridor floor', k, lv, ptype='FLOORING')
    k = Kit(); [k.soft('steel', T, y - .02, z, L - T, y + .02, z + .16, .012, 'x') for y in ((far + T + .03) if s < 0 else (far - .03),) for z in (.25, .85)]; put('IfcRailing', 'Trolley guard', k, lv, ptype='GUARDRAIL')
    for i in range(12): put('IfcLightFixture', 'Corridor lamp', 'corlamp', lv, 2.2 + i * 4, (c0 + c1) / 2, 3.2, ptype='DIRECTIONSOURCE', build=lambda: K.linear(1.5, 'white'))
    duct = Kit().merge(K.square_duct(L - 1, .7, .45), .5, (c0 + c1) / 2 - .5, CLEAR - .5); put('IfcDuctSegment', 'Main duct', duct, lv, ptype='RIGIDSEGMENT'); put('IfcCableCarrierSegment', 'Main cable tray', K.cable_tray(L - 1, .4), lv, .5, (c0 + c1) / 2 + .6, CLEAR - .6, ptype='CABLETRAYSEGMENT')
    m.space(f'{side}{lv} service', 'Service corridor', ST[lv], (L - 2 * T) * (c1 - c0), CLEAR)

# ── Floors and ceilings of the gallery ────────────────────────────────────────
line = lambda y: (lambda x: y)
for lv in (0, 1):
    k = Kit(); base = slab('grout', -.045, -.012, VOIDS if lv else [], -G, G); k.merge(base); band = .45
    skip = (lambda a, b, y: abs(y) < EDGE + .02 and ((V0 - .02 < b and a < BRIDGE[0] + .02) or (BRIDGE[1] - .02 < b and a < V1 + .02))) if lv else None
    rows = lambda y0, y1: [(line(y0 + i * (y1 - y0) / max(1, round((y1 - y0) / .6))), line(y0 + (i + 1) * (y1 - y0) / max(1, round((y1 - y0) / .6)))) for i in range(max(1, round((y1 - y0) / .6)))]
    stone = ('stone-a', 'stone-b', 'stone-a', 'stone-c')
    if lv:
        for a, b in ((-G + band, -EDGE - .10), (EDGE + .10, G - band)): k.tiles(stone, 0, L, 1.2, rows(a, b), 0, .005, shift=.5, seed=2)
        for a, b in ((0, V0 - .10), (BRIDGE[0] + .10, BRIDGE[1] - .10), (V1 + .10, L)): k.tiles(stone, a, b, 1.2, rows(-EDGE - .10, EDGE + .10), 0, .005, shift=.5, seed=3)
    else: k.tiles(stone, 0, L, 1.2, rows(-G + band, G - band), 0, .005, shift=.5, seed=2)
    for y in (-G, G - band): k.tiles(('band',), 0, L, .9, [(line(y), line(y + band))], 0, .005)
    put('IfcCovering', 'Gallery paving', k, lv, ptype='FLOORING')
    # Ceiling: a flat plaster soffit with a lit slot along the shops and round lamps between.
    z = 4.25 if lv == 0 else 4.3; k = Kit(); hole = VOIDS if lv == 0 else [SKY]
    k.merge(slab('plaster', z, z + .025, [(h[0] - .30 * (lv == 0), h[1] - .30 * (lv == 0), h[2] + .30 * (lv == 0), h[3] + .30 * (lv == 0)) for h in hole], -G + .22, G - .22, .1, L - .1))
    for s in (-1, 1): a = s * (G - .22); k.box('light', .3, min(a, a + s * .10), z + .05, L - .3, max(a, a + s * .10), z + .06).box('plaster', .1, min(a + s * .1, a + s * .22), z - .0, L - .1, max(a + s * .1, a + s * .22), z + .3)
    put('IfcCovering', 'Gallery ceiling', k, lv, ptype='CEILING')
    for i in range(24):
        x = 1.2 + i * 2.0
        for s in (-1, 1): put('IfcLightFixture', 'Gallery downlight', 'gdown', lv, x, s * 6.1, z, ptype='DIRECTIONSOURCE', build=lambda: K.downlight(.095))
        if i % 3 == 1:
            for s in (-1, 1): put('IfcAirTerminal', 'Slot diffuser', 'slot', lv, x + 1, s * 5.3, z, ptype='DIFFUSER', build=lambda: Kit().box('white', -.75, -.07, -.005, .75, .07, .0).box('black', -.72, -.045, -.007, .72, -.01, -.005).box('black', -.72, .01, -.007, .72, .045, -.005)); put('IfcFireSuppressionTerminal', 'Gallery sprinkler', 'gspr', lv, x + 1, s * 7.0, z + .004, ptype='SPRINKLER', build=K.sprinkler_head)
        if i % 6 == 2:
            for s in (-1, 1): put('IfcSensor', 'Gallery smoke detector', 'gdet', lv, x + .6, s * 6.6, z, ptype='SMOKESENSOR', build=K.detector); put('IfcAudioVisualAppliance', 'Gallery loudspeaker', 'gspk', lv, x + .2, s * 6.6, z, ptype='SPEAKER', build=lambda: _swap(S.speaker(), {'alu-tray': 'white'}))


# The rim of the void: a white band with a line of light under it, the glass in its shoe, a round rail.
for i, (a, _, b, _) in enumerate(VOIDS):
    k = Kit(); lo, hi = 4.25 - UP - .03, .02
    for s in (-1, 1): y = s * EDGE; k.prism('panel', [(y + s * .30, lo), (y + s * .02, lo), (y - s * .10, lo + .10), (y - s * .10, hi), (y + s * .10, hi), (y + s * .10, hi - .02), (y - s * .0, hi - .02), (y, lo + .14), (y + s * .30, lo + .06)], 'x', a, b); k.box('light', a + .1, min(y + s * .14, y + s * .20), lo - .004, b - .1, max(y + s * .14, y + s * .20), lo)
    for x, s in ((a, -1), (b, 1)): k.box('panel', min(x, x - s * .10), -EDGE, lo + .08, max(x, x - s * .10), EDGE, hi)
    put('IfcCovering', 'Rim of the void', k, 1, ptype='CLADDING')
ESC = (V0 + .0, 1.9)                                 # the escalators leave the west landing between these
for i, (a, _, b, _) in enumerate(VOIDS):
    k = Kit(); runs = [((a + .02, s * (EDGE - .03)), (b - .02, s * (EDGE - .03))) for s in (-1, 1)]
    if i == 0: runs += [((a + .03, -EDGE + .03), (a + .03, -ESC[1])), ((a + .03, ESC[1]), (a + .03, EDGE - .03)), ((b - .03, -EDGE + .03), (b - .03, EDGE - .03))]
    else: runs += [((a + .03, -EDGE + .03), (a + .03, -1.35)), ((a + .03, 1.35), (a + .03, EDGE - .03)), ((b - .03, -EDGE + .03), (b - .03, EDGE - .03))]
    for (x0, y0), (x1, y1) in runs:
        l = math.hypot(x1 - x0, y1 - y0); t = math.atan2(y1 - y0, x1 - x0); q = Kit(); c = max(1, round(l / 1.5))
        q.box('steel', 0, -.035, -.06, l, .035, .10); [K.pane(q, j * l / c + .006, (j + 1) * l / c - .006, .06, 1.02, 0, .021) for j in range(c)]; q.tube('steel', [(0, 0, 1.06), (l, 0, 1.06)], .024, 12); q.box('steel', 0, -.012, 1.018, l, .012, 1.045); k.merge(q, x0, y0, 0, t)
    put('IfcRailing', 'Glass balustrade', k, 1, ptype='BALUSTRADE')

# ── Up and down ───────────────────────────────────────────────────────────────
esc, X = K.steady(lambda: S.escalator(UP)); m.shared('escalator', lambda: esc)
for i, y in enumerate((-1.75, .15)): put('IfcTransportElement', 'Escalator', 'escalator', 1, V0 - .35, y, 0, ptype='ESCALATOR', desc='Up' if i else 'Down', props={'Rise_m': UP, 'Angle_deg': 30, 'StepWidth_m': 1.0, 'Speed_m_s': .5})
LX, LY = BRIDGE[1] + 1.32, 0.0                       # the lift opens onto the bridge
k = Kit(); w, H = 1.15, TOP - 1.2
for sx_ in (-1, 1):
    for s in (-1, 1): k.box('white-steel', sx_ * w - .06, s * w - .06, -.5, sx_ * w + .06, s * w + .06, H)
for z in (2.45, UP - .55, UP - .02, UP + 2.45, H - .12): [k.box('white-steel', -w, s * w - .05, z, w, s * w + .05, z + .12) for s in (-1, 1)]; [k.box('white-steel', s * w - .05, -w, z, s * w + .05, w, z + .12) for s in (-1, 1)]
for s in (-1, 1): [k.box('glass', -w + .06, s * w - .01, a, w - .06, s * w + .01, b) for a, b in ((.02, 2.45), (2.57, UP - .55), (UP + .1, UP + 2.45), (UP + 2.57, H - .12))]
[k.box('glass', w - .01, -w + .06, a, w + .01, w - .06, b) for a, b in ((.02, 2.45), (2.57, UP - .55), (UP + .1, UP + 2.45), (UP + 2.57, H - .12))]; [k.box('glass', -w - .01, -w + .06, a, -w + .01, w - .06, b) for a, b in ((2.57, UP - .55), (UP + 2.57, H - .12))]
k.box('panel', -w - .08, -w - .08, H, w + .08, w + .08, H + .18)
put('IfcBuildingElementProxy', 'Lift shaft of glass and steel', k, 0, LX, LY, one=True)
k = Kit()
for z in (0, UP):
    for s in (-1, 1): k.box('glass', -w - .03, min(s * .03, s * .52), z + .02, -w - .01, max(s * .03, s * .52), z + 2.3).box('steel', -w - .05, min(s * .54, s * 1.09), z, -w + .02, max(s * .54, s * 1.09), z + 2.45)
    k.box('steel', -w - .05, -.54, z + 2.3, -w + .02, .54, z + 2.45).box('light', -w - .055, -.12, z + 2.34, -w - .05, .12, z + 2.41).box('steel-dark', -w - .06, .72, z + 1.0, -w - .05, .82, z + 1.25)
put('IfcDoor', 'Lift doors', k, 0, LX, LY, one=True, ptype='DOOR', OverallHeight=2.3, OverallWidth=1.04)
k = Kit().box('steel', -.95, -.95, 0, .95, .95, .06).box('steel', -.95, -.95, 2.3, .95, .95, 2.42).box('light', -.7, -.7, 2.29, .7, .7, 2.3).box('glass', .92, -.93, .06, .95, .93, 2.3)
for s in (-1, 1): k.box('glass', -.95, s * .94 - .01, .06, .95, s * .94 + .01, 2.3).tube('steel', [(-.8, s * .88, .92), (.8, s * .88, .92)], .02, 10)
put('IfcTransportElement', 'Panoramic lift', k, 0, LX, LY, .02, ptype='ELEVATOR', one=True, props={'CapacityPeople': 13, 'Load_kg': 1000, 'Stops': 2, 'DoorWidth_m': 1.04})

# ── The skylight ──────────────────────────────────────────────────────────────
x0, x1, w = SKY[0], SKY[2], SKY[3]; CURB, RISE = .55, 2.1; bays = 15; d = (x1 - x0) / bays
k = Kit()
for s in (-1, 1): k.box('white-steel', x0 - .2, min(s * w, s * (w + .2)), -.62, x1 + .2, max(s * w, s * (w + .2)), CURB); k.box('galv', x0 - .24, min(s * (w - .02), s * (w + .30)), CURB, x1 + .24, max(s * (w - .02), s * (w + .30)), CURB + .05)
for x in (x0 - .2, x1): k.box('white-steel', x, -w, -.62, x + .2, w, CURB)
put('IfcWall', 'Curb of the skylight', k, 2, ptype='PARAPET', one=True)
m.shared('rib', lambda: _rib())


for i in range(bays + 1): put('IfcMember', 'Skylight frame', 'rib', 2, min(max(x0 + i * d, x0 + .06), x1 - .06), 0, 0, ptype='RAFTER')
k = Kit()
for q in range(5):                                   # purlins, the ridge, the caps over the glass
    for s in ((-1, 1) if q < 4 else (1,)): t = q / 4; y, z = s * w * (1 - t), CURB + .22 + (RISE - .1) * t; k.box('white-steel', x0, y - .035, z, x1, y + .035, z + .07)
put('IfcMember', 'Skylight purlins', k, 2, ptype='PURLIN', one=True); k = Kit()
for i in range(bays):
    a, b = x0 + i * d + .02, x0 + (i + 1) * d - .02
    for s in (-1, 1):
        for q in range(2):
            t0, t1 = q / 2 + .004, (q + 1) / 2 - .004; P = lambda x, t, e: (x, s * (w + .1) * (1 - t), CURB + .30 + (RISE - .1) * t + e); o = [P(a, t0, 0), P(b, t0, 0), P(b, t1, 0), P(a, t1, 0)]; u = [P(a, t0, .03), P(b, t0, .03), P(b, t1, .03), P(a, t1, .03)]
            k.quad('glass', *(o if s > 0 else o[::-1])); k.quad('glass', *(u[::-1] if s > 0 else u))
put('IfcPlate', 'Skylight glass', k, 2, ptype='CURTAIN_PANEL', one=True); k = Kit()
for i in range(bays + 1):
    x = x0 + i * d
    for s in (-1, 1): k.prism('white-steel', [(s * (w + .12), CURB + .32), (s * (w + .12), CURB + .37), (0, CURB + .37 + RISE - .1), (0, CURB + .32 + RISE - .1)], 'x', x - .03, x + .03)
k.box('white-steel', x0 - .1, -.16, CURB + RISE + .24, x1 + .1, .16, CURB + RISE + .30)
for x in (x0, x1): k.prism('glass', [(-w, CURB), (w, CURB), (0, CURB + RISE + .2)], 'x', x - .01, x + .01)
put('IfcMember', 'Skylight glazing bars', k, 2, ptype='MULLION', one=True)
k = Kit()                                           # the roof's edge, and machines on it
for q in ((0, SO - T, L, SO - T + .2), (0, NO + T - .2, L, NO + T), (0, SO - T + .2, .2, NO + T - .2), (L - .2, SO - T + .2, L, NO + T - .2)): k.box('panel', q[0], q[1], -.1, q[2], q[3], .75).box('galv', q[0] - .03, q[1] - .03, .75, q[2] + .03, q[3] + .03, .80)
put('IfcWall', 'Roof parapet', k, 2, ptype='PARAPET', one=True)


for x, y in ((8, 14.5), (17, 14.5), (30, 14.5), (40, 14.5), (9, -15), (20, -15), (33, -15)): put('IfcUnitaryEquipment', 'Air handling unit on the roof', 'ahu', 2, x, y, 0, 0 if y > 0 else PI, 'AIRHANDLER', _ahu)
k = Kit()
for y in (11.3, -11.3): k.tube('copper', [(2, y, .25), (L - 2, y, .25)], .05, 8).tube('copper', [(2, y + .16, .25), (L - 2, y + .16, .25)], .05, 8); [k.box('concrete', x, y - .15, 0, x + .12, y + .32, .2) for x in range(3, 46, 3)]
put('IfcPipeSegment', 'Refrigerant lines', k, 2, ptype='RIGIDSEGMENT', one=True)
k = Kit(); [k.box('concrete', x - .24, y - .24, .0, x + .24, y + .24, .045) for y in (10.2, -10.2) for x in [2 + i * .6 for i in range(74)]]; put('IfcCovering', 'Walkway slabs', k, 2, ptype='ROOFING', one=True)

# ── The two ends ──────────────────────────────────────────────────────────────
# What the street sees beside the glass: slabs of stone up to the first floor, bars of terracotta over them.
def _skin(out, y0, y1, open_, windows):
    """One side of an end, from the glass outwards; `out` is -1 or 1 along x, `open_` the shop window at the corner."""
    k, face = Kit(), lambda d0, d1: sorted((out * d0, out * d1))
    def slabs(mats, a, b, z0, z1, dy, dz, d):
        n, r = max(1, round((b - a) / dy)), max(1, round((z1 - z0) / dz)); w, h = (b - a) / n, (z1 - z0) / r; x0, x1 = face(.012, d)
        for i in range(n):
            for q in range(r): k.box(mats[(i * 7 + q * 3 + i * q) % len(mats)], x0, a + i * w + .004, z0 + q * h + .004, x1, a + (i + 1) * w - .004, z0 + (q + 1) * h - .004)
    def round_(a, b, z0, z1, holes, draw):
        """The wall in upright strips, each cut over and under the openings it meets."""
        ys = sorted({a, b, *[v for h in holes for v in h[:2] if a < v < b]})
        for p, q in zip(ys, ys[1:]):
            at, z = (p + q) / 2, z0
            for h in sorted((h for h in holes if h[0] < at < h[1]), key=lambda h: h[2]):
                if h[2] > z + .02: draw(p, q, z, min(h[2], z1))
                z = max(z, h[3])
            if z < z1 - .02: draw(p, q, z, z1)
    x0, x1 = face(.0, .012); low, high = open_ + [h for h in windows if h[3] < UP], [h for h in windows if h[3] > UP]
    round_(y0, y1, 0, UP - .3, low, lambda p, q, a, b: k.box('void', x0, p, a, x1, q, b)); round_(y0, y1, UP - .3, TOP, high, lambda p, q, a, b: k.box('clad-back', x0, p, a, x1, q, b))
    round_(y0, y1, 0, .42, low, lambda p, q, a, b: slabs(('clad-base',), p, q, a, b, 1.2, .42, .06))
    round_(y0, y1, .42, UP - .3, low, lambda p, q, a, b: slabs(('stone-a', 'stone-b', 'stone-c'), p, q, a, b, 1.2, .62, .05))
    b0, b1 = face(0, .14); k.box('steel-dark', b0, y0, UP - .3, b1, y1, UP - .12)
    n = round((y1 - y0) / .24); step = (y1 - y0) / n; f0, f1 = face(.03, .13)
    for i in range(n):
        y, z = y0 + (i + .5) * step, UP - .12
        for h in [h for h in high if h[0] - .03 < y < h[1] + .03] + [(0, 0, TOP - .08, 0)]:
            k.box(('clay-a', 'clay-b', 'clay-a', 'clay-c')[(i * 5 + i // 3) % 4], f0, y - .035, z, f1, y + .035, h[2]); z = h[3]
    for h in high:
        w0, w1 = face(0, .16)
        for a, b, c, d in ((h[0] - .05, h[1] + .05, h[2] - .05, h[2]), (h[0] - .05, h[1] + .05, h[3], h[3] + .05), (h[0] - .05, h[0], h[2], h[3]), (h[1], h[1] + .05, h[2], h[3])): k.box('steel-dark', w0, a, c, w1, b, d)
    return k


for name, x, out, glass_ in (('east', L, 1, G), ('west', 0.0, -1, 5.6)):
    for s, c0, c1, end in ((-1, SO, SY - T, SO - T), (1, NY + T, NO, NO + T)):
        a, b = sorted((s * glass_, end)); win = [(c0 + .4, c0 + 2.0, 0, 2.2), (c0 + .4, c0 + 2.0, UP + 1.0, UP + 2.2)]
        shop = [tuple(sorted((s * G, s * (G + min(6.2, (SY if s < 0 else NY) * s - G))))) + (0, 3.95)] if out > 0 else []
        put('IfcCovering', f'Cladding of the {name} end, {"south" if s < 0 else "north"}', _skin(out, a, b, shop, win), 0, x, 0, 0, ptype='CLADDING', one=True)



for name, x, turn, half in (('east, to the street', L, 0.0, G - .1), ('west, to the walk', 0.0, PI, 5.6)):
    put('IfcCurtainWall', f'Glass end {name}', end_glass(half), 0, x - (.06 if turn == 0 else -.06), 0, 0, turn, one=True); put('IfcDoor', f'Sliding doors {name}', 'sliding', 0, x - (.06 if turn == 0 else -.06), 0, 0, turn, 'DOOR', sliding, one=True, OverallHeight=2.4, OverallWidth=6.0); put('IfcDoor', f'Inner sliding doors {name}', 'sliding', 0, x + (-3.1 if turn == 0 else 3.1), 0, 0, turn, 'DOOR', one=True, OverallHeight=2.4, OverallWidth=6.0)
    s = -1 if turn == 0 else 1; k = Kit(); a, b = sorted((x + s * .1, x + s * 3.1))
    for y in (-3.05, 3.05): k.box('glass', a, y - .01, .08, b, y + .01, 2.7).box('anthracite', a, y - .03, 0, b, y + .03, .08).box('anthracite', a, y - .03, 2.66, b, y + .03, 2.74)
    k.box('panel', a, -3.1, 2.74, b, 3.1, 2.86); put('IfcCurtainWall', f'Lobby {name}', k, 0, one=True)
    k = Kit().box('rubber', a + .2, -2.7, .001, b - .2, 2.7, .008, 'b'); [k.box('alu', a + .2, -2.7 + i * .09, .008, b - .2, -2.68 + i * .09, .011, 'b') for i in range(60)]; put('IfcCovering', f'Entrance matting {name}', k, 0, ptype='FLOORING', one=True)
    if turn:
        k = Kit(); [k.box('panel', T if s > 0 else x, min(q * 5.6, q * (G)), 0, .3, max(q * 5.6, q * G), CLEAR + UP - .02) for q in (-1, 1)]; put('IfcWall', 'West front, solid sides', k, 0, ptype='SOLIDWALL', one=True)
    k = Kit().soft('panel', 0, -4.6, 3.0, 2.3, 4.6, 3.22, .06, 'y').box('light', .4, -4.2, 2.995, .5, 4.2, 3.0).box('light', 1.6, -4.2, 2.995, 1.7, 4.2, 3.0); [k.tube('steel', [(.02, y, 4.6), (1.9, y, 3.22)], .02, 10) for y in (-3.8, 0, 3.8)]
    put('IfcBuildingElementProxy', f'Canopy {name}', k, 0, x, 0, 0, turn, one=True)
    k = Kit(); K.letters(k, 'sign-white', 'galeria', .62, .08, 0, 0, 0, font='h', side='light'); put('IfcSign', f'Letters over the doors {name}', Kit().merge(k, 0, 0, 0, PI / 2), 0, x + (.05 if turn == 0 else -.05), 0, UP - .92, turn, 'PICTORAL', one=True)
m.space('Gallery 0', 'Gallery, ground floor', ST[0], L * 2 * G, 4.25); m.space('Gallery 1', 'Gallery, first floor', ST[1], L * 2 * G - sum((h[2] - h[0]) * (h[3] - h[1]) for h in VOIDS), 4.3)

# ── Toilets and the way out behind ────────────────────────────────────────────
PX = 14.0 + T / 2; PW = 6.4 - T
for lv in (0, 1):
    a, b, y0, y1 = PX, PX + PW, G, NY; c = a + 2.0; tile = ('tile-green', 'tile-white')[lv]
    k = Kit().box('plaster-dark', a, y0, 3.0, b, y0 + .12, CLEAR).box(tile, c, y0, 0, b, y0 + .12, 3.0); put('IfcWall', 'Front of the toilets', k, lv, ptype='PARTITIONING')
    put('IfcWall', 'Wall of the passage', K.wall_y(Kit(), 'plaster', y0 + .12, y1, c, c + .12, 0, CLEAR, [(y0 + 1.0, y0 + 1.95, 0, 2.2), (y0 + 5.2, y0 + 6.15, 0, 2.2), (y0 + 9.6, y0 + 10.6, 0, 2.2)]), lv, ptype='PARTITIONING')
    for y in (y0 + 1.0, y0 + 5.2, y0 + 9.6): put('IfcDoor', 'Toilet door', 'wcdoor', lv, c + .06, y, 0, PI / 2, 'DOOR', lambda: K.door(.95, 2.15, 'walnut', 0, .12), OverallHeight=2.15, OverallWidth=.95)
    k = Kit(); [k.box('plaster', c + .12, y, 0, b, y + .1, CLEAR) for y in (y0 + 4.4, y0 + 8.9, y0 + 11.9)]; put('IfcWall', 'Walls between toilets', k, lv, ptype='PARTITIONING')
    k = Kit().box('joint', a, y0, -.045, b, y1, -.004); k.tiles(('dark-a', 'dark-b'), a, b, .6, [(line(y0 + i * .6), line(y0 + (i + 1) * .6)) for i in range(int((y1 - y0) / .6))], 0, .005); put('IfcCovering', 'Floor of the passage and toilets', k, lv, ptype='FLOORING')
    k = Kit().box('ctile', a, y0 + .12, 2.9, c, y1, 2.92).box('ctile', c + .12, y0 + .12, 2.7, b, y1, 2.72); put('IfcCovering', 'Ceiling of the passage and toilets', k, lv, ptype='CEILING')
    for y in (1.2, 3.6, 6, 8.4, 10.8, 13): put('IfcLightFixture', 'Passage lamp', 'gdown', lv, (a + c) / 2, y0 + y, 2.9, ptype='DIRECTIONSOURCE')
    for y in (1.2, 3.2, 5.8, 7.8, 10.4, 13): put('IfcLightFixture', 'Toilet lamp', 'gdown', lv, (c + b) / 2, y0 + y, 2.7, ptype='DIRECTIONSOURCE')
    for y0_, n in ((y0 + .12, 3), (y0 + 4.5, 2)):
        for i in range(n):
            y = y0_ + .05 + i * 1.02; k = Kit().box('white', b - 1.5, y + .98, .15, b, y + 1.0, 2.05).box('white', b - 1.5, y, .15, b - 1.48, y + .12, 2.05).box('white', b - 1.5, y + .78, .15, b - 1.48, y + 1.0, 2.05).box('c-teal', b - 1.52, y + .13, .15, b - 1.50, y + .77, 2.05); put('IfcWall', 'Toilet cubicle', k, lv, ptype='PARTITIONING'); put('IfcSanitaryTerminal', 'Toilet', 'wc', lv, b - .19, y + .5, 0, -PI / 2, 'TOILETPAN', K.wc)
        for i in range(3): put('IfcSanitaryTerminal', 'Wash basin', 'basin', lv, c + .14, y0_ + 2.3 + i * .62, 0, PI / 2, 'WASHHANDBASIN', K.basin) if n == 3 or i < 2 else None
    for i in range(3): put('IfcSanitaryTerminal', 'Urinal', 'urinal', lv, b - .02, y0 + 6.95 + i * .68, .0, -PI / 2, 'URINAL', lambda: Kit().soft('ceramic', -.17, -.30, .55, .17, 0, 1.15, .06).box('joint', -.11, -.302, .72, .11, -.3, 1.05, 'n'))
    put('IfcSanitaryTerminal', 'Toilet', 'wc', lv, b - .19, y0 + 9.9, 0, -PI / 2, 'TOILETPAN'); put('IfcSanitaryTerminal', 'Wash basin', 'basin', lv, c + 1.9, y0 + 11.88, 0, 0, 'WASHHANDBASIN'); k = Kit(); [k.tube('steel', [(b, q, .75), (b - .75, q, .75), (b - .75, q, .85), (b, q, .85)], .017, 8) for q in (y0 + 9.5, y0 + 10.35)]; put('IfcRailing', 'Grab bars', k, lv, ptype='HANDRAIL')
    g = Kit()
    for i, s in enumerate(('WC',)): K.letters(g, 'sign-white', s, .42, .02, c + 1.0, y0, 1.7, font='h')
    [K.oval(g, 'sign-white', [(0, 1.98), (.055, 2.0), (.055, 2.08), (0, 2.1)], x, y0 - .012, .3, 14) for x in (c + 2.3, c + 2.8)]; [g.box('sign-white', x - .07, y0 - .02, 1.70, x + .07, y0, 1.96) for x in (c + 2.3, c + 2.8)]
    put('IfcSign', 'Toilet sign', g, lv, ptype='PICTORAL'); put('IfcSign', 'Way out sign', 'exit', lv, a + 1.0, y0 + .4, 2.7, ptype='PICTORAL', build=K.exit_sign)
    put('IfcDoor', 'Fire door to the service corridor', 'firedoor', lv, 14.35, y1 + T / 2, 0, ptype='DOOR', build=lambda: Kit().merge(K.door(.7, 2.3, steel=True, wall=.2)).merge(K.door(.7, 2.3, steel=True, wall=.2), .7), OverallHeight=2.3, OverallWidth=1.4)
    m.space(f'WC {lv}', 'Toilets', ST[lv], 4.1 * 12, 2.7); m.space(f'Passage {lv}', 'Escape passage', ST[lv], 2 * 14, 2.9)

# ── The empty unit, behind its hoarding ───────────────────────────────────────
u = UNITS['A-05']; k = Kit(); q, c = u.w, round(u.w / 1.22)
for i in range(c): x = u.x + i * q / c; k.box('c-teal' if i % 5 < 3 else 'c-ecru', x + .003, G + .02, .02, x + q / c - .003, G + .045, 3.4)
for i in range(c + 1): x = min(u.x + i * q / c, u.x + q - .05); k.box('ply', x, G + .045, 0, x + .05, G + .12, 3.4)
k.box('plaster-dark', u.x, G + .04, 3.4, u.x + q, G + .14, CLEAR); K.letters(k, 'sign-white', 'local disponible', .42, .004, u.x + 4.5, G + .02, 1.75, font='r'); K.letters(k, 'sign-white', f'{u.number} - {u.w * u.d:.0f} m2', .24, .004, u.x + 4.5, G + .02, 1.25, font='l')
put('IfcWall', 'Hoarding of the empty unit', k, 1, ptype='MOVABLE', one=True); put('IfcSlab', 'Screed of the empty unit', Kit().box('screed', u.x, G, -.09, u.x + u.w, NY, 0), 1, ptype='FLOOR', one=True)

# ── What stands in the gallery ────────────────────────────────────────────────


for i, (x, L_) in enumerate(((21.0, 5.2), (38.2, 4.6))): put('IfcFurniture', 'Planter with seat', f'island{i}', 0, x, 0, 0, 0, 'SOFA', lambda i=i, L_=L_: island(L_, 1.9, 3 + i))
for lv in (0, 1):
    for x, y in (((10.5, 6.4), (30, -6.4), (44.5, 6.2)) if lv == 0 else ((3.0, 0.0), (45.4, 0.0), (12, -6.3), (37, 6.3))):
        put('IfcFurniture', 'Gallery bench', 'gbench', lv, x, y - (.55 if abs(y) > 1 and y > 0 else -.55 if y else 0), 0, PI / 2 if y == 0 else 0, 'SOFA', lambda: _bench()) if lv else None
        put('IfcFurniture', 'Litter bins', 'gbin', lv, x + 1.6, y + (.8 if y == 0 else 0), 0, 0 if y < 0 else PI, 'NOTDEFINED', lambda: _bins())


put('IfcSign', 'Directory', 'totem', 0, 5.6, 4.6, 0, PI / 2, 'PICTORAL', totem); put('IfcSign', 'Directory', 'totem', 1, 4.6, -5.3, 0, PI / 2, 'PICTORAL'); put('IfcSign', 'Directory', 'totem', 0, 44.0, -4.8, 0, PI / 2, 'PICTORAL')


for x in (13.5, 21.5, 38.2): put('IfcLightFixture', 'Rings of light', 'rings', 1, x, 0, 1.9 if x > 14 else 2.6, ptype='POINTSOURCE', build=rings)

m.pset('IFCVO_Centre', [m.facility], {'DataStatus': 'DEMO', 'UnitsInThisPiece': len(UNITS), 'LetArea_m2': round(sum(v.w * v.d * v.floors for v in UNITS.values()), 1), 'GalleryLength_m': L, 'GalleryWidth_m': 2 * G, 'FloorToFloor_m': UP}, 'centre')
for n, v in UNITS.items(): m.pset(f'IFCVO_Unit_{n}', [ST[0 if v.z < 1 else 1]], {'DataStatus': 'DEMO', 'UnitNumber': n, 'Trade': v.trade, 'Width_m': v.w, 'Depth_m': round(v.d, 2), 'ClearHeight_m': v.h, 'Floors': v.floors, 'LetArea_m2': round(v.w * v.d * v.floors, 1)}, n)
K.save_glyphs()
m.write(OUT, {'Buildings': 'OpenStreetMap contributors, ODbL'})
