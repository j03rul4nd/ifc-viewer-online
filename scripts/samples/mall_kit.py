"""Pieces of a shopping centre: shopfronts, fittings, furniture and goods, each a `Kit` round
its own origin (middle of its foot, front to -y), and the plan of the demo centre.

Sizes are the usual ones of the trade: gondola 1.0 x 1.35 m, rail 1.2 m, clothes at 0.72 to
1.5 m, counter 0.92 m, ceiling tile 0.6 m, sprinkler every 3 m. Every name is invented and says
only what is sold; no goods carry a mark.
"""
import json
import math
import os
import random

import mesh_kit
from mesh_kit import Kit

PI, HERE = math.pi, os.path.dirname(os.path.abspath(__file__))
# Letters of the shop signs, kept apart from the station's: outlines from Fira Sans and Noto Serif
# (both OFL 1.1), made once with the fonts and read from here ever after.
GLYPHS = os.path.join(HERE, 'mall-glyphs.json')
_mine = json.load(open(GLYPHS)) if os.path.exists(GLYPHS) else {}
_had = len(_mine)
mesh_kit._glyphs.update(_mine)
mesh_kit.FONTS.update({'h': '/usr/share/fonts/opentype/fira/FiraSans-Heavy.otf', 'l': '/usr/share/fonts/opentype/fira/FiraSans-Light.otf',
                       'r': '/usr/share/fonts/opentype/fira/FiraSans-Medium.otf', 's': '/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'})


def save_glyphs():
    mine = {k: v for k, v in mesh_kit._glyphs.items() if k[0] in 'hlrs'}
    if len(mine) > _had: json.dump(dict(sorted(mine.items())), open(GLYPHS, 'w'), ensure_ascii=False, separators=(',', ':'))


# ── The centre: which unit is where ───────────────────────────────────────────
# Along the gallery from its west end; widths between the middles of the party walls.
WALL, GALLERY, LENGTH = 0.2, 16.0, 48.4
STOREY, CLEAR = 5.4, 4.9                            # floor to floor, and floor to the slab over the unit
DEEP = {'S': 17.0, 'N': 14.2}                       # from the lease line to the wall of the service corridor
CORRIDOR = 2.4
ROWS = {
    ('S', 0): [('B-01', 20.0, 'supermarket'), ('B-02', 8.4, 'pharmacy'), ('B-03', 10.0, 'electronics'), ('B-04', 10.0, 'cafe')],
    ('N', 0): [('B-05', 14.0, 'sport'), (None, 6.4, 'passage'), ('B-06', 14.0, 'clothes'), ('B-07', 7.0, 'hairdresser'), ('B-08', 7.0, 'optician')],
    ('S', 1): [('A-01', 18.4, 'restaurant'), ('A-02', 14.0, 'bookshop'), ('A-03', 16.0, 'shoes')],
    ('N', 1): [('B-05', 14.0, 'sport'), (None, 6.4, 'passage'), ('A-04', 14.0, 'clothes'), ('A-05', 14.0, 'vacant')],
}
SIGNS = {'supermarket': 'EL REBOST', 'pharmacy': 'FARMÀCIA', 'electronics': 'ENDOLL', 'cafe': 'cafè del pati', 'sport': 'CIM', 'clothes': 'FIL I AGULLA',
         'hairdresser': 'tisores', 'optician': 'ÒPTICA', 'restaurant': 'La Brasa', 'bookshop': 'Lletra petita', 'shoes': 'PAS A PAS'}


class Unit:
    """One unit: its measures inside the party walls, where its front left corner is and which way it looks."""

    def __init__(self, number, width, depth, trade, height=CLEAR, corner='', floors=1, sign=None, x=0.0, y=0.0, z=0.0, turn=0.0, seed=1):
        self.number, self.w, self.d, self.trade, self.h, self.corner, self.floors = number, width, depth, trade, height, corner, floors
        self.sign, self.x, self.y, self.z, self.turn, self.seed = sign or SIGNS.get(trade, ''), x, y, z, turn, seed


def units():
    """Every unit of the demo centre, by number."""
    out = {}
    for (side, level), row in ROWS.items():
        x = 0.0
        for number, w, trade in row:
            a, b = x + WALL / 2, x + w - WALL / 2
            if x == 0: a = WALL
            if abs(x + w - LENGTH) < 1e-6: b = LENGTH - WALL
            x += w
            if number is None or number in out: continue
            end = abs(x - LENGTH) < 1e-6
            two = trade == 'sport'
            u = dict(x=b, y=-GALLERY / 2, turn=PI) if side == 'S' else dict(x=a, y=GALLERY / 2, turn=0.0)
            # The end units turn the corner: seen from in front, south has it on its left.
            out[number] = Unit(number, round(b - a, 3), DEEP[side] - 0.2, trade, corner=('L' if side == 'S' else 'R') if end and level == 0 else '', floors=2 if two else 1,
                               z=level * STOREY, seed=7 + len(out) * 13, sign='FIL CURT' if number == 'A-04' else None, **u)
    return out


# ── Materials ─────────────────────────────────────────────────────────────────
MATS = {  # name, category, colour, transparency
    'plaster': ('Plasterboard lining, painted', 'Gypsum', (.80, .79, .76), 0), 'plaster-warm': ('Lining, clay paint', 'Gypsum', (.66, .56, .46), 0), 'plaster-dark': ('Lining, dark paint', 'Gypsum', (.17, .19, .20), 0),
    'plaster-green': ('Lining, sage paint', 'Gypsum', (.44, .52, .45), 0), 'plaster-blue': ('Lining, night blue paint', 'Gypsum', (.13, .20, .30), 0), 'plaster-red': ('Lining, brick red paint', 'Gypsum', (.52, .20, .14), 0),
    'concrete': ('Concrete, fair faced', 'Concrete', (.52, .51, .49), 0), 'screed': ('Levelling screed', 'Concrete', (.44, .43, .41), 0), 'block': ('Blockwork, painted', 'Concrete', (.66, .65, .62), 0),
    'porc-a': ('Porcelain tile 90 x 90, warm grey', 'Ceramic', (.54, .52, .49), 0), 'porc-b': ('Porcelain tile 90 x 90, lighter', 'Ceramic', (.57, .55, .52), 0), 'porc-c': ('Porcelain tile 90 x 90, darker', 'Ceramic', (.51, .49, .465), 0),
    'pale-a': ('Pale stoneware tile', 'Ceramic', (.70, .69, .66), 0), 'pale-b': ('Pale stoneware tile, warmer', 'Ceramic', (.73, .715, .68), 0), 'dark-a': ('Slate tile', 'Ceramic', (.20, .205, .21), 0), 'dark-b': ('Slate tile, lighter', 'Ceramic', (.235, .24, .24), 0),
    'joint': ('Joint, grey grout', 'Mortar', (.34, .33, .32), 0), 'terr-a': ('Terrazzo, cream', 'Stone', (.67, .63, .56), 0), 'terr-b': ('Terrazzo, cream, darker chips', 'Stone', (.645, .605, .535), 0), 'terr-c': ('Terrazzo, dark band', 'Stone', (.32, .31, .30), 0),
    'oak-a': ('Oak board', 'Wood', (.56, .41, .27), 0), 'oak-b': ('Oak board, darker', 'Wood', (.51, .365, .235), 0), 'oak-c': ('Oak board, lighter', 'Wood', (.61, .455, .305), 0), 'walnut': ('Walnut veneer', 'Wood', (.29, .19, .125), 0),
    'ply': ('Birch plywood, oiled', 'Wood', (.70, .57, .41), 0), 'white': ('Lacquered board, off-white', 'Wood', (.83, .82, .79), 0), 'black': ('Steel, black powder coat', 'Steel', (.075, .078, .083), 0),
    'steel': ('Stainless steel, brushed', 'Steel', (.62, .63, .64), 0), 'galv': ('Galvanised steel', 'Steel', (.56, .58, .60), 0), 'chrome': ('Chrome', 'Steel', (.76, .77, .79), 0), 'brass': ('Brass, satin', 'Brass', (.66, .50, .25), 0),
    'anthracite': ('Aluminium, anthracite', 'Aluminium', (.19, .20, .215), 0), 'alu': ('Aluminium, satin', 'Aluminium', (.66, .67, .68), 0), 'glass': ('Laminated glass, clear', 'Glass', (.66, .76, .76), .80), 'glass-edge': ('Glass edge', 'Glass', (.30, .47, .43), .25),
    'mirror': ('Mirror', 'Glass', (.60, .67, .70), 0), 'frost': ('Glass, etched', 'Glass', (.80, .85, .85), .35), 'tile-white': ('Glazed wall tile, white', 'Ceramic', (.82, .82, .79), 0), 'tile-green': ('Glazed wall tile, bottle green', 'Ceramic', (.10, .24, .19), 0),
    'tbar': ('Ceiling grid, white', 'Steel', (.74, .74, .72), 0), 'ctile': ('Ceiling tile, mineral fibre', 'Mineral wool', (.79, .785, .76), 0), 'felt': ('Acoustic felt', 'Textile', (.36, .38, .38), 0), 'light': ('LED panel, diffuse', 'Plastic', (1.0, .95, .84), 0),
    'light-cool': ('LED strip in shelf', 'Plastic', (.93, .97, 1.0), 0), 'sprinkler': ('Sprinkler pipe, red', 'Steel', (.56, .09, .07), 0), 'copper': ('Refrigerant pipe, lagged', 'Rubber', (.10, .10, .11), 0), 'rubber': ('Rubber', 'Rubber', (.085, .085, .09), 0),
    'screen': ('Display, on', 'Glass', (.10, .22, .34), 0), 'screen-b': ('Display, picture', 'Glass', (.32, .46, .50), 0), 'ceramic': ('Sanitary ceramic', 'Ceramic', (.87, .87, .85), 0), 'cream': ('Upholstery, sand', 'Textile', (.64, .56, .45), 0),
    'uph-green': ('Upholstery, moss', 'Textile', (.25, .32, .22), 0), 'uph-rust': ('Upholstery, rust', 'Textile', (.54, .25, .14), 0), 'uph-blue': ('Upholstery, slate blue', 'Textile', (.24, .31, .39), 0), 'uph-black': ('Leather, black', 'Leather', (.11, .105, .10), 0),
    'curtain': ('Curtain, heavy linen', 'Textile', (.45, .37, .30), 0), 'c-navy': ('Goods, navy', 'Goods', (.10, .15, .27), 0), 'c-ecru': ('Goods, ecru', 'Goods', (.76, .70, .59), 0), 'c-rust': ('Goods, rust', 'Goods', (.58, .24, .12), 0),
    'c-olive': ('Goods, olive', 'Goods', (.30, .32, .16), 0), 'c-white': ('Goods, white', 'Goods', (.82, .81, .77), 0), 'c-black': ('Goods, black', 'Goods', (.09, .09, .095), 0), 'c-teal': ('Goods, teal', 'Goods', (.09, .34, .35), 0),
    'c-red': ('Goods, red', 'Goods', (.60, .08, .07), 0), 'c-yellow': ('Goods, yellow', 'Goods', (.78, .56, .10), 0), 'c-green': ('Goods, green', 'Goods', (.20, .42, .14), 0), 'c-orange': ('Goods, orange', 'Goods', (.80, .36, .06), 0), 'c-sky': ('Goods, light blue', 'Goods', (.38, .53, .64), 0),
    'kraft': ('Cardboard', 'Paper', (.58, .43, .28), 0), 'bread': ('Bread', 'Goods', (.60, .35, .14), 0), 'leaf': ('Leaves', 'Plant', (.15, .29, .11), 0), 'leaf-b': ('Leaves, light', 'Plant', (.24, .38, .15), 0), 'clay': ('Planter, clay', 'Ceramic', (.50, .30, .20), 0), 'soil': ('Soil', 'Plant', (.13, .10, .075), 0),
    'sign-green': ('Sign, green', 'Plastic', (.02, .40, .20), 0), 'sign-white': ('Sign, white', 'Plastic', (.92, .92, .90), 0), 'sign-red': ('Sign, red', 'Plastic', (.62, .05, .04), 0), 'fire': ('Fire equipment, red', 'Steel', (.62, .05, .04), 0),
}
CLOTH = ('c-navy', 'c-ecru', 'c-rust', 'c-olive', 'c-white', 'c-black', 'c-teal', 'c-sky')
PACK = ('c-red', 'c-yellow', 'c-green', 'c-orange', 'c-sky', 'c-white', 'c-navy', 'kraft', 'c-teal', 'c-ecru')


def steady(build):
    """Run a builder whose bars turn over in an upright plane, such as a handrail round its end: the bar keeps one side to the front instead of twisting where it stands on end."""
    plain = Kit.tube

    def tube(k, mat, path, r, n=8, flat=1.0, caps=True):
        if len({round(p[1], 6) for p in path}) > 1 or len(path) < 3: return plain(k, mat, path, r, n, flat, caps)
        m, rings = k[mat], []
        for i, p in enumerate(path):
            a, b = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]; dx, dz = b[0] - a[0], b[2] - a[2]; L = math.hypot(dx, dz) or 1; u = (-dz / L, dx / L); off = math.pi / n
            rings.append([(p[0] + r * flat * math.sin(off + 2 * math.pi * j / n) * u[0], p[1] - r * math.cos(off + 2 * math.pi * j / n), p[2] + r * flat * math.sin(off + 2 * math.pi * j / n) * u[1]) for j in range(n)])
        for A, B in zip(rings, rings[1:]):
            for j in range(n): m.face(A[j], B[j], B[(j + 1) % n], A[(j + 1) % n])
        if caps: m.face(*rings[0]); m.face(*rings[-1][::-1])
        return k
    Kit.tube = tube
    try: return build()
    finally: Kit.tube = plain


# ── Shapes in general ─────────────────────────────────────────────────────────
def wall_x(k, mat, x0, x1, y0, y1, z0, z1, holes=()):
    """A wall along x with openings (from, to, sill, head)."""
    pen = x0
    for a, b, lo, hi in sorted(holes):
        if a > pen: k.box(mat, pen, y0, z0, a, y1, z1)
        if lo > z0: k.box(mat, a, y0, z0, b, y1, lo)
        if hi < z1: k.box(mat, a, y0, hi, b, y1, z1)
        pen = b
    if x1 > pen: k.box(mat, pen, y0, z0, x1, y1, z1)
    return k


def wall_y(k, mat, y0, y1, x0, x1, z0, z1, holes=()):
    pen = y0
    for a, b, lo, hi in sorted(holes):
        if a > pen: k.box(mat, x0, pen, z0, x1, a, z1)
        if lo > z0: k.box(mat, x0, a, z0, x1, b, lo)
        if hi < z1: k.box(mat, x0, a, hi, x1, b, z1)
        pen = b
    if y1 > pen: k.box(mat, x0, pen, z0, x1, y1, z1)
    return k


def oval(k, mat, prof, x=0.0, y=0.0, sy=1.0, n=16, cap='', lean=0.0):
    """Turned, and squashed across: (radius, height) from the bottom up."""
    cs = [(math.cos(2 * PI * i / n), math.sin(2 * PI * i / n)) for i in range(n)]
    ring = lambda r, z: [(x + r * c, y + r * s * sy + lean * z, z) for c, s in cs]
    m = k[mat]
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        a, b = ring(r0, z0), ring(r1, z1)
        for i in range(n): m.face(a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])
    if 't' in cap: m.face(*ring(*prof[-1]))
    if 'b' in cap: m.face(*ring(*prof[0])[::-1])
    return k


def letters(k, mat, s, h, depth, x=0.0, y=0.0, z=0.0, align='c', font='h', side=None, track=0.03):
    """Letters with a thickness, standing on z and read from -y; their back at y."""
    pen, runs = 0.0, []
    for ch in s: g = mesh_kit.glyph(ch, font); runs.append((pen, g)); pen += g['w'] + track
    f = h / 0.70; W = (pen - track) * f; ox = x + {'c': -W / 2, 'l': 0.0, 'r': -W}[align]
    front, edge = k[mat], k[side or mat]
    for at, g in runs:
        v = [(ox + (at + p[0]) * f, z + p[1] * f) for p in g['v']]; seen = {}
        for t in g['t']:
            front.face(*[(v[i][0], y - depth, v[i][1]) for i in t])
            for a, b in zip(t, t[1:] + t[:1]): seen[(a, b)] = 1
        for a, b in seen:                           # the edges with letter on one side only
            if (b, a) not in seen: edge.face((*_xz(v[a], y - depth),), (*_xz(v[a], y),), (*_xz(v[b], y),), (*_xz(v[b], y - depth),))
    return W


def _xz(p, y): return p[0], y, p[1]


def pane(k, x0, x1, z0, z1, y=0.0, t=0.012, mat='glass'):
    """A sheet of glass with its green edge."""
    k.box(mat, x0, y - t / 2, z0, x1, y + t / 2, z1, 'wetb')
    k.box('glass-edge', x0, y - t / 2, z1 - .004, x1, y + t / 2, z1, 'sn'); return k


def rail_box(k, mat, w, d, z0, z1, t=.03):
    """A frame of square tube, w by d."""
    for x in (-w / 2, w / 2 - t):
        for y in (-d / 2, d / 2 - t): k.box(mat, x, y, z0, x + t, y + t, z1, 'b')
    for z in (z1 - t,):
        for y in (-d / 2, d / 2 - t): k.box(mat, -w / 2 + t, y, z, w / 2 - t, y + t, z1, 'we')
        for x in (-w / 2, w / 2 - t): k.box(mat, x, -d / 2 + t, z, x + t, d / 2 - t, z1, 'sn')
    return k


# ── Clothes and shoes ─────────────────────────────────────────────────────────
def garment(k, x, y, z, mat, long=.74, wide=.23, t=.03):
    """One piece on its hanger, seen edge on along x: shoulders at z."""
    if long > .95: ring = [(.06, 0), (wide * .8, -.05), (wide * .72, -.42), (wide, -long), (-wide, -long), (-wide * .72, -.42), (-wide * .8, -.05), (-.06, 0)]     # a dress or a coat
    else: half = [(.06, 0), (wide * .84, -.05), (wide * 1.04, -.60), (wide * .84, -.62), (wide * .74, -.20), (wide * .76, -long)]; ring = half + [(-p, q) for p, q in reversed(half)]     # sleeves down its sides
    k.prism(mat, [(y + p, z + q) for p, q in ring], 'x', x - t / 2, x + t / 2)
    k.box('chrome', x - .0025, y - .0025, z, x + .0025, y + .0025, z + .085, 'bt')


def clothes_rail(L=1.2, seed=1, tiers=1, long=.78):
    k, r = Kit(), random.Random(seed)
    for x in (-L / 2, L / 2): k.tube('black', [(x, -.24, .02), (x, .24, .02)], .014, 8); k.tube('black', [(x, 0, .02), (x, 0, 1.52)], .014, 8)
    for z in ((1.52,) if tiers == 1 else (1.02, 1.9)): k.tube('black', [(-L / 2, 0, z), (L / 2, 0, z)], .013, 8)
    x, run, mat = -L / 2 + .06, 0, 'c-navy'
    while x < L / 2 - .05:
        if run == 0: run, mat, le = r.randint(3, 6), r.choice(CLOTH), long * r.uniform(.9, 1.12)
        garment(k, x, 0, 1.44, mat, le, .22 + r.uniform(-.01, .01), .026); x += .046 + r.uniform(0, .012); run -= 1
    return k


def wall_rail(L=2.4, H=2.6, seed=1, back='oak-a'):
    """A bay of a wall: panel, uprights, a rail of clothes, two shelves with folded piles, a line of light."""
    k, r = Kit(), random.Random(seed)
    k.box(back, -L / 2, -.02, .1, L / 2, 0, H, 'n').box('black', -L / 2, -.03, 0, L / 2, 0, .1, 'nb')
    for x in (-L / 2 + .02, 0, L / 2 - .02): k.box('black', x - .012, -.045, .1, x + .012, -.02, H, 'nb')
    for a in (-L / 2, 0):
        high = r.random() < .5; z = 1.72 if high else 1.95
        k.tube('black', [(a + .04, -.3, z), (a + L / 2 - .04, -.3, z)], .012, 8)
        for x in (a + .05, a + L / 2 - .05): k.box('black', x - .006, -.31, z - .012, x + .006, -.045, z + .012)
        x, run, mat = a + .1, 0, 'c-ecru'
        while x < a + L / 2 - .08:
            if run == 0: run, mat, le = r.randint(4, 7), r.choice(CLOTH), r.uniform(.68, 1.1)
            garment(k, x, -.3, z - .08, mat, le, .21, .026); x += .05 + r.uniform(0, .014); run -= 1
        k.box('black', a + .03, -.36, z + .16, a + L / 2 - .03, -.045, z + .18); k.box('light', a + .05, -.34, z + .152, a + L / 2 - .05, -.31, z + .16, 't')
        for i in range(3): pile(k, a + .22 + i * (L / 2 - .4) / 2, -.2, z + .18, r.choice(CLOTH), r.randint(3, 5))
        if high: k.box('black', a + .03, -.36, .34, a + L / 2 - .03, -.045, .36); [pile(k, a + .24 + i * .36, -.2, .36, r.choice(CLOTH), r.randint(3, 6)) for i in range(int((L / 2 - .2) / .36))]
    return k


def pile(k, x, y, z, mat, n=4, w=.27, d=.30):
    for i in range(n): j = ((i * 7) % 3 - 1) * .004; k.soft(mat, x - w / 2 + j, y - d / 2, z + i * .034, x + w / 2 + j, y + d / 2, z + i * .034 + .032, .012, 'y')
    return k


def goods_table(L=1.6, D=.9, seed=1, top='oak-c', z=.78, goods='piles'):
    k, r = rail_box(Kit(), 'black', L, D, 0, z - .04), random.Random(seed)
    k.soft(top, -L / 2 - .02, -D / 2 - .02, z - .04, L / 2 + .02, D / 2 + .02, z, .008, 'x'); k.box(top, -L / 2 + .03, -D / 2 + .03, .24, L / 2 - .03, D / 2 - .03, .265)
    n = int(L / .36)
    for i in range(n):
        for j in (-1, 1):
            x, y = -L / 2 + (i + .5) * L / n, j * D * .24
            if goods == 'piles': pile(k, x, y, z, r.choice(CLOTH), r.randint(2, 6))
            elif goods == 'books': book_pile(k, x, y, z, r)
        if i % 2 == 0 and goods == 'piles': pile(k, -L / 2 + (i + .5) * L / n, 0, .265, r.choice(CLOTH), 5)
    return k


def mannequin(top='c-ecru', legs='c-navy', pose=1, dress=False):
    """A figure without a face, dressed."""
    k, n = Kit(), 14
    k.lathe('steel', [(.17, 0), (.17, .008)], 24, cap='t').box('steel', -.006, .10, .008, .006, .112, .5)
    if dress: oval(k, legs, [(.25, .45), (.20, .75), (.145, 1.02), (.13, 1.08)], sy=.72, n=n)
    for s in (-1, 1):
        a, f = s * .085, s * pose * .045
        k.tube('white' if dress else legs, [(a * 1.15, f - .02, .06), (a * 1.1, f, .48), (a, 0, .92)], .055 if not dress else .042, 10)
        k.soft('c-black', a * 1.15 - .045, f - .17, .008, a * 1.15 + .045, f + .07, .075, .02)
        k.tube(top, [(s * .185, .0, 1.40), (s * .235, .03 * pose * s, 1.16), (s * .215, -.09 - .04 * pose * s, .95)], .038, 8)
        oval(k, 'white', [(.02, .84), (.032, .88), (.028, .95)], s * .215, -.10 - .04 * pose * s, n=8)
    if not dress: oval(k, legs, [(.15, .86), (.165, .95), (.14, 1.04)], sy=.72, n=n)
    oval(k, top, [(.17, .92), (.145, 1.08), (.175, 1.28), (.19, 1.39), (.13, 1.455), (.055, 1.48)], sy=.62, n=n)
    oval(k, 'white', [(.045, 1.46), (.045, 1.54), (.07, 1.58), (.092, 1.66), (.085, 1.74), (.045, 1.795), (.0, 1.805)], sy=1.12, n=n); return k


def fitting_room(W=1.1, D=1.35, H=2.3, open_=False):
    """One cubicle: the wall on its left, the pole, the curtain, mirror, stool, hook and lamp. The last wall comes with the row."""
    k = Kit().box('white', -.02, 0, 0, .02, D, H, 'b').box('black', .02, .0, H - .05, W - .02, .04, H)
    a, b = (.05, .32) if open_ else (.05, W - .05)
    n = 14; pts = [(a + (b - a) * i / n, .03 + (.028 if i % 2 else -.028)) for i in range(n + 1)]
    for p, q in zip(pts, pts[1:]): k.quad('curtain', (*p, .06), (*q, .06), (*q, H - .06), (*p, H - .06)); k.quad('curtain', (*q, .06), (*p, .06), (*p, H - .06), (*q, H - .06))
    k.box('mirror', .22, D - .02, .15, W - .22, D - .004, 2.05).box('light', .16, D - .03, .2, .185, D - .004, 2.0).box('light', W - .185, D - .03, .2, W - .16, D - .004, 2.0)
    k.soft('cream', W - .48, D - .42, .40, W - .06, D - .06, .48, .03); k.box('black', W - .45, D - .39, 0, W - .09, D - .09, .40)
    k.tube('brass', [(.02, .7, 1.7), (.09, .7, 1.7), (.09, .7, 1.75)], .008, 6); return k


def shoe(k, x, y, z, mat, sole='c-white', left=False, yaw=0.0):
    """27 cm, toe to -y."""
    s = Kit()
    s.prism(sole, [(-.040, -.13), (.0, -.15), (.040, -.13), (.044, -.05), (.034, .05), (.036, .125), (-.036, .125), (-.034, .05), (-.044, -.05)], 'z', 0, .024)
    s.prism(mat, [(-.145, .024), (.122, .024), (.126, .105), (.06, .098), (.0, .082), (-.07, .052), (-.13, .045)], 'x', -.034, .034)
    k.merge(s, x, y, z, yaw)


def shoe_wall(L=2.4, H=2.4, seed=1, back='plaster-warm'):
    """A back panel with lit shelves, a single shoe every 30 cm, toes out."""
    k, r = Kit(), random.Random(seed)
    k.box(back, -L / 2, -.04, .12, L / 2, 0, H, 'n').box('black', -L / 2, -.05, 0, L / 2, 0, .12, 'nb')
    for i, z in enumerate((.45, .85, 1.22, 1.58, 1.94)):
        k.box('ply', -L / 2 + .04, -.33, z, L / 2 - .04, -.04, z + .02); k.box('light', -L / 2 + .06, -.06, z - .008, L / 2 - .06, -.045, z, 't')
        n = int((L - .1) / .27); mat = r.choice(CLOTH)
        for j in range(n):
            if j % 4 == 0: mat = r.choice(CLOTH + ('c-red', 'c-orange'))
            shoe(k, -L / 2 + (j + .5) * L / n, -.17, z + .02, mat, 'c-white' if r.random() < .6 else 'c-black', yaw=r.uniform(-.25, .25))
    return k


def try_bench(L=1.8, mat='uph-rust'):
    k = Kit()
    for x in (-L / 2 + .2, L / 2 - .26): k.box('black', x, -.22, 0, x + .06, .22, .36)
    k.soft('ply', -L / 2, -.27, .36, L / 2, .27, .39, .01, 'x'); n = round(L / .6)
    for i in range(n): k.soft(mat, -L / 2 + i * L / n + .01, -.26, .39, -L / 2 + (i + 1) * L / n - .01, .26, .47, .03, 'x')
    k.prism('mirror', [(-.10, 0), (-.40, .0), (-.38, .36), (-.36, .36)], 'x', -.25, .25) if L > 2.5 else None
    return k


# ── Shelves with goods ────────────────────────────────────────────────────────
def facings(k, r, x0, x1, y, z, room, deep=.22, tins=.3, step=(.06, .13)):
    """Goods along a shelf, fronts flush at y: packs of one kind side by side."""
    x = x0
    while x < x1 - .05:
        w, h, mat = r.uniform(*step), room * r.uniform(.55, .92), r.choice(PACK); n = r.randint(2, 4); round_ = r.random() < tins
        for _ in range(n):
            if x + w > x1: break
            if round_: k.lathe(mat, [(w * .46, z), (w * .46, z + h * .8), (w * .2, z + h * .88), (w * .2, z + h)], 7, x + w / 2, y + w / 2, 't')
            else: k.box(mat, x + .003, y, z, x + w - .003, y + deep, z + h, 'nb')
            x += w
        x += .008
    return k


def gondola(L=1.0, H=1.6, D=.45, seed=1, both=True, tone='white', tins=.3, end=False):
    """Shelving 1 m a bay: a back panel, a base, five shelves with a price strip, goods on both faces."""
    k, r = Kit(), random.Random(seed)
    k.box(tone, -L / 2, -.015, .0, L / 2, .015, H)
    for s in ((1, -1) if both else (1,)):
        f = Kit(); f.box(tone, -L / 2, -D, 0, L / 2, -.015, .14, 'nb')
        zs = [.14] + [.14 + (H - .2) * i / 4 for i in range(1, 4)] + [H - .02]
        for i, z in enumerate(zs[:-1]):
            d = D if i == 0 else D - .08
            if i: f.box(tone, -L / 2 + .01, -d, z - .018, L / 2 - .01, -.015, z, 'n')
            f.box('sign-white', -L / 2 + .01, -d - .008, z - .032, L / 2 - .01, -d, z + .004, 'n')
            facings(f, r, -L / 2 + .02, L / 2 - .02, -d + .015, z, zs[i + 1] - z - .03, d - .08, tins)
        k.merge(f, 0, 0, 0, 0 if s == 1 else PI)
    return k


def book_pile(k, x, y, z, r, n=None):
    for i in range(n or r.randint(2, 6)):
        w, d, h, j = r.uniform(.13, .17), r.uniform(.19, .24), r.uniform(.016, .034), r.uniform(-.008, .008)
        k.box('c-white', x - w / 2 + j + .004, y - d / 2 + .004, z + .002, x + w / 2 + j - .003, y + d / 2 - .004, z + h - .002, 'tb'); m = r.choice(PACK + CLOTH)
        k.box(m, x - w / 2 + j, y - d / 2, z, x + w / 2 + j, y + d / 2, z + .002, 'b'); k.box(m, x - w / 2 + j, y - d / 2, z + h - .002, x + w / 2 + j, y + d / 2, z + h, 'b'); z += h


def bookcase(L=1.0, H=2.5, D=.3, seed=1, tone='oak-a', plinth=.1):
    k, r = Kit(), random.Random(seed)
    k.box('oak-b', -L / 2, -.015, 0, L / 2, 0, H, 'n')
    for x in (-L / 2, L / 2 - .025): k.box(tone, x, -D, 0, x + .025, -.015, H, 'nb')
    k.box(tone, -L / 2 + .025, -D + .02, 0, L / 2 - .025, -D + .035, plinth, 'nb')
    n = max(3, round((H - plinth) / .34)); s = (H - plinth - .025) / n
    for i in range(n + 1): z = plinth + i * s; k.box(tone, -L / 2 + .025, -D, z, L / 2 - .025, -.015, z + .025, 'n')
    for i in range(n):
        z, x = plinth + i * s + .025, -L / 2 + .035
        while x < L / 2 - .06:
            if r.random() < .06:                    # one shown with its cover, or a gap
                w = .15; k.box(r.choice(PACK), x + .01, -D + .05, z, x + w, -D + .07, z + .23, 'nb'); x += w + .02; continue
            w, h, d = r.uniform(.016, .046), min(s - .05, r.uniform(.19, .27)), r.uniform(.15, .20)
            k.box(r.choice(PACK + CLOTH), x, -D + .05, z, min(x + w - .001, L / 2 - .03), -D + .05 + d, z + h, 'nb'); x += w
    return k


def rack(L=1.2, D=.5, H=2.4, seed=1):
    """Stockroom racking: angle posts, boards, boxes."""
    k, r = Kit(), random.Random(seed)
    for x in (-L / 2, L / 2 - .035):
        for y in (-D, -.035): k.box('galv', x, y, 0, x + .035, y + .035, H, 'b')
    for i in range(5):
        z = .12 + i * (H - .3) / 4; k.box('galv', -L / 2, -D, z - .03, L / 2, -.0, z); x = -L / 2 + .04
        while x < L / 2 - .2 and i < 5:
            w, h = r.uniform(.24, .42), r.uniform(.2, .4)
            if x + w > L / 2 - .03: break
            if r.random() < .85: k.box(r.choice(('kraft', 'kraft', 'c-white', 'c-ecru')), x, -D + .04, z, x + w, -.06, z + h, 'b'); k.box('c-ecru', x + w / 2 - .025, -D + .038, z + h * .1, x + w / 2 + .025, -D + .04, z + h, 'n')
            x += w + .02
    return k


# ── Counters, tables, seats ───────────────────────────────────────────────────
def counter(L=1.8, D=.7, H=.95, front='oak-a', top='pale-a', till=True, slats=False):
    k = Kit().box('black', -L / 2 + .04, -D / 2 + .05, 0, L / 2 - .04, D / 2, .09, 'b').box(front, -L / 2, -D / 2, .09, L / 2, D / 2 - .06, H - .04)
    k.soft(top, -L / 2 - .02, -D / 2 - .03, H - .04, L / 2 + .02, D / 2, H, .008, 'x')
    if slats:
        n = int(L / .06)
        for i in range(n): k.box('walnut' if front != 'walnut' else 'oak-b', -L / 2 + (i + .25) * L / n, -D / 2 - .018, .11, -L / 2 + (i + .75) * L / n, -D / 2, H - .05, 'n')
    for z in (.3, .55): k.box('black', -L / 2 + .06, D / 2 - .062, z, L / 2 - .06, D / 2 - .058, z + .01)
    if till: k.merge(till_kit(), L * .22, .02, H)
    return k


def till_kit():
    """Screen to the shop assistant, card reader to the customer, drawer, scanner."""
    k = Kit().soft('black', -.2, -.08, 0, .2, .28, .09, .01).tube('black', [(0, .1, .09), (0, .12, .24)], .018, 8)
    k.prism('black', [(.10, .22), (.12, .21), (.22, .47), (.20, .48)], 'x', -.17, .17); k.quad('screen', (.155, .1225, .222), (-.155, .1225, .222), (-.155, .2165, .462), (.155, .2165, .462))
    k.tube('black', [(-.33, -.12, 0), (-.33, -.12, .10)], .012, 6); k.prism('black', [(-.17, .08), (-.075, .13), (-.085, .15), (-.18, .10)], 'x', -.375, -.285)
    k.quad('screen-b', (-.365, -.172, .092), (-.295, -.172, .092), (-.295, -.12, .1195), (-.365, -.12, .1195)); return k


def chair(seat='ply', legs='black'):
    k = Kit().prism(seat, [(-.20, -.21), (.20, -.21), (.21, .16), (.17, .20), (-.17, .20), (-.21, .16)], 'z', .445, .465)
    for x in (-1, 1): k.tube(legs, [(x * .20, -.21, 0), (x * .165, -.17, .445)], .011, 6); k.tube(legs, [(x * .20, .24, 0), (x * .17, .18, .445), (x * .175, .225, .80)], .011, 6)
    pts = [(.20 * math.sin(a), .245 - .055 * abs(math.sin(a)) ** 3) for a in [-1.35 + 2.7 * i / 8 for i in range(9)]]
    for p, q in zip(pts, pts[1:]): k.quad(seat, (*p, .62), (*q, .62), (*q, .83), (*p, .83)); k.quad(seat, (q[0], q[1] - .012, .62), (p[0], p[1] - .012, .62), (p[0], p[1] - .012, .83), (q[0], q[1] - .012, .83)); k.quad(seat, (p[0], p[1] - .012, .83), (*p, .83), (*q, .83), (q[0], q[1] - .012, .83))
    return k


def stool(h=.68, seat='walnut'):
    k = Kit().lathe('black', [(.20, 0), (.20, .012), (.03, .03)], 24, cap='').lathe('black', [(.022, .03), (.022, h - .03)], 10)
    k.lathe('chrome', [(.15, .23), (.158, .235), (.158, .25), (.15, .255)], 24); k.box('chrome', -.15, -.006, .236, .15, .006, .248)
    k.lathe(seat, [(.15, h - .035), (.175, h - .02), (.175, h - .005), (.165, h)], 24, cap='tb'); return k


def table(w=.7, d=.7, h=.74, top='walnut', round_=False, laid=0):
    k = Kit().lathe('black', [(.22, 0), (.22, .012), (.035, .03)], 24).lathe('black', [(.028, .03), (.028, h - .03)], 12)
    if round_: k.lathe(top, [(w / 2 - .012, h - .03), (w / 2, h - .02), (w / 2, h - .006), (w / 2 - .006, h)], 36, cap='tb')
    else: k.soft(top, -w / 2, -d / 2, h - .03, w / 2, d / 2, h, .03, 'z')
    k.box('black', -w * .3, -.03, h - .045, w * .3, .03, h - .03)
    if laid:
        for i in range(laid):
            a = PI / 2 + PI * 2 * i / laid if laid < 4 else None
            x, y = (0, (-1) ** i * d * .28) if laid == 2 else ((-1) ** (i // 2) * w * .24, (-1) ** i * d * .29)
            k.lathe('c-white', [(.07, h), (.125, h + .012), (.12, h + .014), (.07, h + .005)], 20, x, y, 't'); s = 1 if y > 0 else -1
            for e in (-.155, .155): k.box('steel', x + e - .008, y - .09, h, x + e + .008, y + .09, h + .003, 'b')
            k.lathe('glass', [(.028, h), (.034, h + .10)], 12, x + .12, y - s * .13); k.box('c-ecru', x - .2, y - .04, h, x - .165, y + .06, h + .01, 'b')
        k.lathe('c-white', [(.022, h), (.025, h + .07), (.012, h + .08)], 10, -.02, 0, 't'); k.lathe('leaf-b', [(.012, h + .07), (.04, h + .13), (.0, h + .19)], 7, -.02, 0)
    else: k.lathe('c-white', [(.02, h), (.028, h + .05)], 10, w * .16, .02, 't')
    return k


def banquette(L=2.0, mat='uph-green'):
    k = Kit().box('walnut', -L / 2, -.42, .08, L / 2, .06, .36).box('black', -L / 2 + .02, -.36, 0, L / 2 - .02, .06, .08)
    n = max(1, round(L / .55))
    for i in range(n):
        a, b = -L / 2 + i * L / n + .006, -L / 2 + (i + 1) * L / n - .006
        k.soft(mat, a, -.46, .36, b, -.04, .47, .035, 'x'); k.prism(mat, [(-.07, .47), (-.01, 1.02), (.05, 1.02), (.06, .47)], 'x', a, b)
    k.soft('walnut', -L / 2, -.02, 1.02, L / 2, .06, 1.05, .008, 'x'); return k


def armchair(mat='uph-rust'):
    k = Kit().soft(mat, -.36, -.38, .16, .36, .34, .42, .05, 'x').soft(mat, -.38, .20, .16, .38, .42, .84, .07, 'x')
    for s in (-1, 1): k.soft(mat, min(s * .38, s * .27), -.38, .16, max(s * .38, s * .27), .30, .58, .05, 'y'); [k.tube('walnut', [(s * .30, y, 0), (s * .28, y * .95, .17)], .018, 8) for y in (-.31, .33)]
    return k.soft('c-ecru', -.2, .06, .43, .2, .22, .78, .05, 'x')


def planter(h=.5, r=.24, tall=1.5, seed=1, mat='clay'):
    k, g = Kit(), random.Random(seed)
    k.lathe(mat, [(r * .75, 0), (r, h * .9), (r * 1.04, h * .9), (r * 1.04, h), (r * .92, h), (r * .92, h - .05)], 24).lathe('soil', [(r * .92, h - .06), (.0, h - .04)], 16)
    for i in range(26):
        a, u, z = i * 2.4 + g.uniform(-.3, .3), g.uniform(.5, 1), h + (tall - h) * (.35 + .65 * i / 26); c, s, w = math.cos(a), math.sin(a), .07 * tall
        q = [(0, 0, h - .05), (r * u * c * .8 - s * w, r * u * s * .8 + c * w, z * .82), (r * 1.7 * u * c, r * 1.7 * u * s, z), (r * u * c * .8 + s * w, r * u * s * .8 - c * w, z * .82)]
        m = 'leaf' if i % 3 else 'leaf-b'; k[m].face(*q); k[m].face(*q[::-1])
    return k


# ── Lamps, ceilings, services ─────────────────────────────────────────────────
def spot():
    """A track spotlight, leaning."""
    k = Kit().box('black', -.03, -.016, -.03, .03, .016, 0).tube('black', [(0, 0, -.03), (0, 0, -.09)], .007, 6)
    k.tube('black', [(0, .05, -.075), (0, -.055, -.145)], .033, 14); k.tube('light', [(0, -.0555, -.1455), (0, -.057, -.1465)], .028, 14); return k


def downlight(r=.075):
    k = Kit().lathe('white', [(r + .016, 0), (r + .012, -.007), (r, -.002)], 24).lathe('black', [(r, -.002), (r * .72, .05)], 24)
    k['light'].face(*[(r * .74 * math.cos(2 * PI * i / 20), r * .74 * math.sin(2 * PI * i / 20), .045) for i in range(20)][::-1]); return k


def linear(L=1.5, mat='black'):
    k = Kit().box(mat, -L / 2, -.035, 0, L / 2, .035, .06).box('light', -L / 2 + .02, -.026, -.006, L / 2 - .02, .026, 0, 't')
    for x in (-L * .4, L * .4): k.tube('steel', [(x, 0, .06), (x, 0, 1.0)], .0025, 4)
    return k


def panel_light(a=.595):
    return Kit().box('tbar', -a / 2, -a / 2, -.004, a / 2, a / 2, .03).box('light', -a / 2 + .02, -a / 2 + .02, -.008, a / 2 - .02, a / 2 - .02, -.004, 't')


def pendant(kind='bell', mat='black', drop=1.2):
    k = Kit().tube('black', [(0, 0, .2), (0, 0, drop)], .004, 5)
    if kind == 'bell': k.lathe(mat, [(.17, 0), (.165, .02), (.13, .12), (.045, .19), (.03, .24)], 28).lathe('c-white', [(.03, .22), (.12, .11), (.158, .02), (.168, 0)], 28); oval(k, 'light', [(.0, .04), (.045, .07), (.05, .1), (.02, .15)], n=14)
    elif kind == 'globe': oval(k, 'light', [(round(.148 * math.sin(math.pi * i / 10), 4), round(.123 - .123 * math.cos(math.pi * i / 10), 4)) for i in range(10)] + [(.03, .245)], n=24); k.lathe('brass', [(.035, .235), (.035, .29), (.01, .3)], 14)
    else: k.lathe(mat, [(.25, .06), (.25, .22), (.0, .23)], 32).lathe('light', [(0, .07), (.235, .068)][::-1], 32)
    return k


def diffuser(a=.595):
    """A square ceiling outlet with four rings."""
    k = Kit()
    for i in range(4): r = a / 2 - i * .062; k.box('tbar', -r, -r, -.006 - i * .003, r, -r + .028, -.002, ''); k.box('tbar', -r, r - .028, -.006 - i * .003, r, r, -.002); k.box('tbar', -r, -r + .028, -.006 - i * .003, -r + .028, r - .028, -.002); k.box('tbar', r - .028, -r + .028, -.006 - i * .003, r, r - .028, -.002)
    return k.box('black', -a / 2 + .02, -a / 2 + .02, 0, a / 2 - .02, a / 2 - .02, .01)


def round_duct(L, r=.2, mat='galv'):
    """A spiral duct along x from 0 to L, a joint every 1.5 m, grilles under it."""
    k = Kit(); n = max(1, round(L / 1.5)); k.tube(mat, [(0, 0, 0), (L, 0, 0)], r, 20)
    for i in range(n + 1): x = min(max(i * L / n, .02), L - .02); k.tube(mat, [(x - .02, 0, 0), (x + .02, 0, 0)], r + .012, 20)
    for i in range(n):
        x = (i + .5) * L / n; k.box('white', x - .22, -.07, -r - .012, x + .22, .07, -r + .02); [k.box('black', x - .2, -.055 + j * .028, -r - .014, x + .2, -.043 + j * .028, -r - .012, 't') for j in range(4)]
    for i in range(n + 1):
        x = min(max(i * L / n, .1), L - .1)
        for y in (-r - .015, r + .015): k.tube('steel', [(x, y, 0), (x, y, r + .5)], .003, 4)
    return k


def square_duct(L, w=.5, h=.3):
    k = Kit().box('galv', 0, -w / 2, -h / 2, L, w / 2, h / 2); n = max(1, round(L / 1.2))
    for i in range(n + 1): x = min(max(i * L / n, .015), L - .015); k.box('galv', x - .015, -w / 2 - .02, -h / 2 - .02, x + .015, w / 2 + .02, h / 2 + .02)
    return k


def cable_tray(L, w=.2):
    k = Kit()
    for y in (-w / 2, w / 2): k.box('galv', 0, y - .003, 0, L, y + .003, .055)
    for i in range(max(2, round(L / .3))): x = (i + .5) * .3; k.box('galv', min(x, L - .02), -w / 2, 0, min(x + .02, L), w / 2, .006) if x < L else None
    for y, m in ((-.06, 'black'), (-.03, 'black'), (.0, 'c-sky'), (.03, 'black')): k.tube(m, [(0, y, .018), (L, y, .018)], .011, 5)
    return k


def sprinkler_head():
    k = Kit().lathe('sprinkler', [(.014, .0), (.014, .10)], 8).lathe('white', [(.032, 0), (.03, -.008), (.014, -.01)][::-1], 16).lathe('chrome', [(.005, -.04), (.005, -.005)], 6)
    return k.lathe('chrome', [(.018, -.043), (.018, -.04)], 14, cap='tb')


def detector(): return Kit().lathe('white', [(.03, -.05), (.048, -.035), (.05, -.012), (.055, 0)], 20, cap='b')


def fan_coil(w=1.1, d=.7, h=.28):
    k = Kit().soft('galv', -w / 2, -d / 2, 0, w / 2, d / 2, h, .01, 'x').box('black', -w / 2 + .06, -d / 2 - .1, .05, w / 2 - .06, -d / 2, h - .04)
    for y in (.1, .2): k.tube('copper', [(w / 2, y, .1), (w / 2 + .3, y, .1), (w / 2 + .3, y, .6)], .02, 8)
    for x in (-w / 2 + .05, w / 2 - .05): k.tube('steel', [(x, 0, h), (x, 0, h + .55)], .005, 5)
    return k


def exit_sign():
    """The running figure and an arrow, lit; hangs from z = 0.2."""
    k = Kit().box('sign-green', -.17, -.022, 0, .17, .022, .17)
    for f in (-1, 1):
        y, m = f * .0235, k['sign-white']; q = lambda *p: m.face(*[(-x * f, y, z) for x, z in (p if f > 0 else p)][::1 if f > 0 else 1])
        q((-.03, .06), (.0, .05), (.03, .10), (.0, .11)); q((-.09, .03), (-.07, .02), (-.02, .06), (-.03, .075)); q((.0, .03), (.02, .03), (.01, .07), (-.015, .065)); q((.03, .115), (.055, .115), (.055, .14), (.03, .14))
        q((.08, .075), (.11, .075), (.11, .095), (.08, .095)); q((.11, .06), (.14, .085), (.14, .086), (.11, .11))
    return k.box('white', -.12, -.012, .17, .12, .012, .2)


def extinguisher():
    k = Kit().lathe('fire', [(.07, .0), (.075, .02), (.075, .40), (.05, .46), (.02, .48)], 18, 0, -.09, 'b').box('black', -.02, -.13, .48, .02, -.05, .53)
    k.tube('rubber', [(.02, -.09, .5), (.10, -.10, .42), (.10, -.10, .12)], .011, 6); return k.box('sign-red', -.1, -.006, .72, .1, 0, .92, 'n').box('sign-white', -.03, -.008, .76, .03, -.006, .88, 'n')


# ── Doors ─────────────────────────────────────────────────────────────────────
def door(w=.9, h=2.1, mat='white', open_=0.0, wall=.12, steel=False, eye=False):
    """Frame and leaf, hinges at x = 0, the wall centred on y = 0."""
    k, t, y = Kit(), .05, wall / 2 + .012; f = 'anthracite' if steel else mat
    for x0, x1 in ((-.05, .0), (w, w + .05)): k.box(f, x0, -y, 0, x1, y, h + .05, 'b')
    k.box(f, 0, -y, h, w, y, h + .05, 'we')
    l = Kit().box('galv' if steel else mat, .004, 0, .008, w - .004, t, h - .004)
    if eye: l.box('glass', w * .5 - .1, -.003, 1.25, w * .5 + .1, t + .003, 1.85)
    if steel: l.box('steel', .06, -.05, 1.0, w - .06, -.015, 1.04); [l.box('steel', x, -.05, .99, x + .05, 0, 1.05) for x in (.06, w - .11)]; l.box('steel', .004, t, .008, w - .004, t + .002, .25)
    else:
        for yy in (-.045, t + .012): l.soft('steel', w - .17, yy, 1.0, w - .05, yy + .033, 1.02, .008, 'x')
    return k.merge(l, 0, -t / 2, 0, open_)


def wc():
    k = Kit().soft('ceramic', -.19, .0, .38, .19, .17, .82, .03); oval(k, 'ceramic', [(.10, 0), (.12, .18), (.18, .34), (.19, .40), (.185, .42)], 0, -.20, 1.3, 24, 't')
    return k.soft('ceramic', -.17, -.12, .30, .17, .02, .415, .04).box('chrome', -.02, .06, .82, .02, .1, .828)


def basin(w=.5):
    k = Kit().soft('ceramic', -w / 2, -.38, .74, w / 2, 0, .87, .05).box('joint', -w / 2 + .07, -.32, .871, w / 2 - .07, -.12, .873, 'b').tube('chrome', [(0, -.05, .87), (0, -.05, .98), (0, -.18, .97)], .012, 8)
    return k.tube('chrome', [(0, -.2, .74), (0, -.2, .5), (0, 0, .5)], .018, 8).box('mirror', -w / 2, -.012, 1.12, w / 2, 0, 1.8, 'n')


# ── Café, restaurant ──────────────────────────────────────────────────────────
def coffee_machine():
    k = Kit().soft('steel', -.42, -.24, .08, .42, .24, .5, .04, 'x').box('black', -.40, -.36, .0, .40, .22, .08).box('steel', -.38, -.35, .08, .38, -.24, .085)
    for x in (-.2, .2): k.lathe('chrome', [(.035, .30), (.035, .36)], 16, x, -.27, 'tb').tube('black', [(x, -.29, .31), (x, -.45, .29)], .014, 8)
    for x in (-.39, .39): k.tube('chrome', [(x, -.25, .4), (x, -.32, .36), (x, -.33, .14)], .007, 6)
    for i in range(5): [k.lathe('c-white', [(.028, .5), (.036, .55)], 10, -.33 + i * .15, y, 't') for y in (-.1, .07)]
    return k


def pastry_case(L=1.6):
    """A counter with glass: three shelves, trays of pastry, light at the top."""
    k, r = Kit().box('black', -L / 2, -.34, 0, L / 2, .34, .1, 'b').box('tile-green', -L / 2, -.36, .1, L / 2, .36, .62), random.Random(5)
    for z in (.62, .86, 1.08): k.box('steel' if z < .7 else 'glass', -L / 2 + .02, -.30 + (z - .62) * .2, z, L / 2 - .02, .30, z + .012)
    pane(k, -L / 2, L / 2, .62, 1.30, -.35); k.box('glass', -L / 2, -.35, .62, -L / 2 + .01, .34, 1.30).box('glass', L / 2 - .01, -.35, .62, L / 2, .34, 1.30).box('steel', -L / 2, -.36, 1.30, L / 2, .34, 1.325).box('light', -L / 2 + .05, -.33, 1.292, L / 2 - .05, -.29, 1.30, 't')
    for z in (.632, .872, 1.092):
        n = int(L / .2)
        for i in range(n):
            x, m = -L / 2 + (i + .5) * L / n, r.choice(('bread', 'bread', 'c-ecru', 'c-rust', 'c-yellow'))
            for y in (-.12, .02, .16): k.soft(m, x - .055, y - .045, z, x + .055, y + .045, z + .05, .022, 'x') if m != 'c-yellow' else k.lathe(m, [(.05, z), (.055, z + .03), (.03, z + .05)], 10, x, y, 't')
    return k


def back_bar(L=2.4, tiles='tile-white', seed=3):
    """Worktop, tiled wall, two shelves of cups and bottles."""
    k, r = Kit().box('black', -L / 2, -.55, 0, L / 2, -.05, .1, 'b').box('walnut', -L / 2, -.6, .1, L / 2, 0, .88).soft('steel', -L / 2, -.63, .88, L / 2, 0, .92, .006, 'x'), random.Random(seed)
    for i in range(1, round(L / .6)): x = -L / 2 + i * .6; k.box('black', x - .002, -.602, .12, x + .002, -.6, .86, 'n')
    nx, nz = int(L / .155), 9
    for i in range(nx):
        for j in range(nz): x, z = -L / 2 + i * L / nx, .93 + j * .16; k.box(tiles, x + .002, -.012, z + .002, x + L / nx - .002, 0, z + .156, 'nb')
    for z in (1.5, 1.85):
        k.box('walnut', -L / 2 + .1, -.26, z, L / 2 - .1, -.012, z + .03); x = -L / 2 + .18; k.box('light', -L / 2 + .12, -.05, z - .008, L / 2 - .12, -.03, z, 't')
        while x < L / 2 - .15:
            if r.random() < .5: k.lathe(r.choice(('c-green', 'c-rust', 'c-teal', 'c-yellow')), [(.036, z + .03), (.036, z + .2), (.013, z + .25), (.013, z + .3)], 10, x, -.14, 't')
            else: [k.lathe('c-white', [(.03, z + .03 + q * .045), (.04, z + .075 + q * .045)], 10, x, -.14, 't') for q in range(3)]
            x += .105
    return k


def cooking_range(w=.8, kind='hob'):
    k = Kit().box('steel', -w / 2, -.85, .15, w / 2, 0, .88).box('black', -w / 2 + .05, -.853, .22, w / 2 - .05, -.85, .72, 'n').tube('chrome', [(-w / 2 + .08, -.89, .76), (w / 2 - .08, -.89, .76)], .012, 8)
    for x in (-w / 2 + .05, w / 2 - .09):
        for y in (-.8, -.1): k.box('steel', x, y, 0, x + .04, y + .04, .15, 'b')
    k.box('black', -w / 2 + .02, -.83, .88, w / 2 - .02, -.05, .90)
    if kind == 'hob':
        for x in (-w / 4, w / 4):
            for y in (-.62, -.25): k.lathe('steel', [(.10, .90), (.10, .925), (.08, .925)], 16, x, y); k.lathe('steel', [(.12, .925), (.125, 1.06), (.12, 1.06)], 18, x, y) if (x < 0) == (y < -.4) else None
        for i in range(4): k.box('chrome', -w / 2 + .12 + i * .16, -.875, .80, -w / 2 + .15 + i * .16, -.85, .83)
    elif kind == 'grill':
        for i in range(int(w / .035)): k.box('steel', -w / 2 + .03 + i * .035, -.80, .90, -w / 2 + .043 + i * .035, -.10, .925)
        for x, y in ((-.15, -.5), (.1, -.3), (.18, -.6)): k.soft('c-rust', x - .07, y - .05, .925, x + .07, y + .05, .95, .02)
    return k.box('steel', -w / 2, -.04, .88, w / 2, 0, 1.15)


def hood(L=2.4, D=1.1, up=1.6):
    """An extraction hood with its filters, its lamps, and the duct that goes up."""
    k = Kit()
    k.prism('steel', [(-D, 0), (0, 0), (0, .45), (-D * .55, .45), (-D, .1)], 'x', -L / 2, L / 2)
    for i in range(round(L / .5)): x = -L / 2 + (i + .5) * L / round(L / .5); k.box('galv', x - .22, -D + .15, -.012, x + .22, -.15, -.004); [k.box('black', x - .2, -D + .2 + j * .1, -.014, x + .2, -D + .24 + j * .1, -.012, 't') for j in range(int((D - .4) / .1))]
    k.box('light', -L / 2 + .2, -D + .06, -.01, L / 2 - .2, -D + .11, 0, 't')
    k.box('galv', -.3, -.55, .45, .3, -.1, up); [k.box('galv', -.32, -.57, z, .32, -.08, z + .03) for z in (.5, 1.0, up - .05)]
    return k


def worktable(L=1.6, seed=1, sink=False):
    k, r = rail_box(Kit(), 'steel', L, .7, 0, .86), random.Random(seed)
    k.box('steel', -L / 2, -.35, .86, L / 2, .35, .90).box('steel', -L / 2 + .03, -.32, .22, L / 2 - .03, .32, .24)
    if sink: k.box('black', -.25, -.22, .901, .25, .22, .903, 'b').tube('chrome', [(0, .28, .9), (0, .28, 1.25), (0, .02, 1.22), (0, .02, 1.12)], .014, 8)
    else:
        for i in range(int(L / .35)): x = -L / 2 + .2 + i * .35; k.lathe(r.choice(('c-white', 'steel', 'c-ecru')), [(.07, .90), (.11, .96)], 14, x, r.uniform(-.12, .12), 't')
    for i in range(int(L / .4)): k.lathe('steel', [(.13, .24), (.13, .42)], 14, -L / 2 + .25 + i * .4, 0, 't')
    return k


def tall_fridge(w=.7, glass=False):
    k = Kit().box('steel', -w / 2, -.72, .12, w / 2, 0, 2.05).box('black', -w / 2 + .03, -.68, 0, w / 2 - .03, -.04, .12)
    k.box('glass' if glass else 'steel', -w / 2 + .01, -.76, .14, w / 2 - .01, -.722, 2.0); k.tube('chrome', [(w / 2 - .07, -.80, .8), (w / 2 - .07, -.80, 1.5)], .012, 8); return k


# ── Supermarket ───────────────────────────────────────────────────────────────
def chiller(L=1.25, H=2.05, seed=1, doors=True, goods='dairy'):
    """A wall cabinet: insulated back, lit canopy, five shelves, glass doors."""
    k, r = Kit(), random.Random(seed)
    k.box('white', -L / 2, -.06, .0, L / 2, 0, H, 'nb').box('white', -L / 2, -.82, .0, L / 2, -.06, .32, 'nb').box('white', -L / 2, -.80, H - .2, L / 2, -.06, H, 'n').box('anthracite', -L / 2, -.825, .0, L / 2, -.82, .12, 'n')
    k.box('light-cool', -L / 2 + .04, -.76, H - .208, L / 2 - .04, -.70, H - .2, 't')
    for i in range(5):
        z = .33 + i * .30; d = .72 if i == 0 else .58
        if i: k.box('alu', -L / 2 + .01, -d, z - .02, L / 2 - .01, -.06, z)
        k.box('sign-white', -L / 2 + .01, -d - .006, z - .03, L / 2 - .01, -d, z + .005, 'n'); facings(k, r, -L / 2 + .03, L / 2 - .03, -d + .02, z, .27, .4, .5, (.055, .10))
    if doors:
        for s in (0, 1):
            a, b = -L / 2 + s * L / 2 + .005, -L / 2 + (s + 1) * L / 2 - .005; k.box('glass', a + .02, -.808, .34, b - .02, -.80, H - .2)
            k.box('anthracite', a, -.812, .32, a + .02, -.796, H - .19).box('anthracite', b - .02, -.812, .32, b, -.796, H - .19).box('anthracite', a, -.812, .32, b, -.796, .34).box('anthracite', a, -.812, H - .21, b, -.796, H - .19)
            x = b - .06 if s == 0 else a + .06; k.tube('chrome', [(x, -.84, 1.0), (x, -.84, 1.5)], .010, 6)
    return k


def freezer(L=2.5, D=1.5, seed=1):
    """An island: a white body, curved glass lids, boxes inside."""
    k, r = Kit().box('white', -L / 2, -D / 2, .1, L / 2, D / 2, .55).box('anthracite', -L / 2 + .03, -D / 2 + .03, 0, L / 2 - .03, D / 2 - .03, .1), random.Random(seed)
    for a, b, c, d in ((-L / 2, -D / 2, L / 2, -D / 2 + .06), (-L / 2, D / 2 - .06, L / 2, D / 2), (-L / 2, -D / 2, -L / 2 + .06, D / 2), (L / 2 - .06, -D / 2, L / 2, D / 2), (-L / 2, -.03, L / 2, .03)): k.box('white', a, b, .55, c, d, .84)
    for i in range(int((L - .2) / .2)):
        for j in range(3):
            for s in (-1, 1): a, b = sorted((s * (.08 + .19 * j), s * (.26 + .19 * j))); k.box(r.choice(PACK), -L / 2 + .09 + i * .2, a, .55, -L / 2 + .27 + i * .2, b, .55 + r.uniform(.1, .2), 'b')
    for s in (-1, 1):
        arc = [(s * (D / 2 - .03 - (D / 2 - .06) * t), .84 + .10 * math.sin(PI * .5 * t)) for t in (0, .33, .66, 1)]
        for p, q in zip(arc, arc[1:]): k.quad('glass', (-L / 2 + .03, *p), (L / 2 - .03, *p), (L / 2 - .03, *q), (-L / 2 + .03, *q))
    k.box('alu', -L / 2, -.03, .92, L / 2, .03, .95); return k


def crate_bench(L=1.2, seed=1):
    """Fruit and vegetables: sloping crates on a wooden stand, both sides."""
    k, r = Kit(), random.Random(seed); k.box('oak-b', -L / 2, -.75, .06, L / 2, .75, .40)
    k.prism('oak-a', [(-.75, .40), (.75, .40), (.75, .60), (.04, .98), (-.04, .98), (-.75, .60)], 'x', -L / 2, L / 2)
    for s in (-1, 1):
        for i in range(round(L / .4)):
            for j in range(2):
                a, m = -L / 2 + i * .4, r.choice(('c-red', 'c-orange', 'c-green', 'c-yellow', 'leaf-b', 'c-rust')); y0 = .08 + j * .34; slope = lambda y: .98 - (abs(y) - .04) * .535
                for u, v in (((a + .01, y0), (a + .39, y0 + .02)), ((a + .01, y0 + .30), (a + .39, y0 + .32)), ((a + .01, y0), (a + .03, y0 + .32)), ((a + .37, y0), (a + .39, y0 + .32))): lo, hi = sorted((s * u[1], s * v[1])); k.box('ply', u[0], lo, slope(v[1]) - .02, v[0], hi, slope(u[1]) + .09)
                for p in range(5):
                    for q in range(4): x, y = a + .055 + p * .07 + (q % 2) * .02, y0 + .055 + q * .068; z = slope(y) + .04 + r.uniform(0, .02); k.lathe(m, [(.02, z - .02), (.036, z + .012), (.026, z + .042), (0, z + .05)], 6, x, s * y)
    return k


def checkout():
    """Belt, scanner, till, a chair for the cashier and the place to pack."""
    k = Kit().box('white', -.28, -1.6, .08, .28, 1.2, .80).box('anthracite', -.26, -1.58, 0, .26, 1.18, .08, 'b').box('steel', -.30, -1.62, .80, .30, 1.22, .86)
    k.box('rubber', -.22, -1.55, .86, .22, -.2, .865, 'b').box('black', -.16, -.12, .862, .16, .2, .866, 'b').box('steel', -.24, .3, .862, .24, 1.15, .866, 'b')
    k.box('white', .28, -.5, .08, .82, .5, .72).box('steel', .28, -.52, .72, .84, .52, .75).merge(till_kit(), .56, .0, .75, -PI / 2)
    for i, (m, h) in enumerate((('c-red', .2), ('c-yellow', .12), ('c-green', .26), ('c-white', .22))): k.soft(m, -.15 + (i % 2) * .16, -1.3 + i * .25, .865, -.04 + (i % 2) * .16, -1.16 + i * .25, .865 + h, .01)
    k.tube('anthracite', [(.25, 1.0, .86), (.25, 1.0, 2.05)], .02, 10).box('light', .10, .95, 2.05, .40, 1.05, 2.3); return k


def trolley_line(n=7):
    k = Kit()
    for i in range(n):
        y = i * .22; fr = [(-.27, y - .45, .95), (-.24, y + .3, .55), (.24, y + .3, .55), (.27, y - .45, .95)]
        for z0, z1 in ((.52, .55), (.95, .98)):
            for a, b in (((-.27, y - .45), (-.27 if z0 > .9 else -.22, y + .35)), ((.27, y - .45), (.27 if z0 > .9 else .22, y + .35))): k.tube('chrome', [(*a, z0), (*b, z0)], .009, 5)
        for j in range(8): x = -.24 + j * .0685; k.tube('chrome', [(x, y + .35, .52), (x, y + .35, .95)], .003, 4)
        for x in (-.24, .24): k.tube('chrome', [(x, y - .5, 1.02), (x, y - .4, .5), (x * .9, y + .35, .14)], .012, 6); k.lathe('rubber', [(.05, 0), (.05, .03)], 8, x, y + .33, 'tb')
        k.tube('c-red', [(-.26, y - .52, 1.03), (.26, y - .52, 1.03)], .016, 8)
    return k


# ── Pharmacy, optician, electronics, hairdresser ──────────────────────────────
def cross_sign(h=.62):
    """The green cross of a pharmacy, on a bracket out from the wall."""
    k, a = Kit(), h / 6; ring = [(-a, -3 * a), (a, -3 * a), (a, -a), (3 * a, -a), (3 * a, a), (a, a), (a, 3 * a), (-a, 3 * a), (-a, a), (-3 * a, a), (-3 * a, -a), (-a, -a)]
    k.prism('sign-green', [(p[0] - .5, p[1]) for p in ring], 'x', -.07, .07)
    for f in (-1, 1): [k.box('sign-white', f * .0705 - .001, -.5 + p - .012, q - .012, f * .0705 + .001, -.5 + p + .012, q + .012) for p in (-.2, -.1, 0, .1, .2) for q in (-.2, -.1, 0, .1, .2) if min(abs(p), abs(q)) < a and max(abs(p), abs(q)) < 3 * a - .02]
    return k.box('anthracite', -.02, -.2, -.03, .02, 0, .03)


def drawers(L=1.2, H=2.3):
    """The wall of drawers behind a pharmacy counter."""
    k = Kit().box('white', -L / 2, -.5, .0, L / 2, 0, H, 'n'); nx, nz = round(L / .3), round((H - .2) / .19)
    for i in range(nx):
        for j in range(nz):
            x, z = -L / 2 + i * L / nx, .1 + j * (H - .15) / nz; k.box('ply' if j > nz - 5 else 'white', x + .004, -.518, z + .004, x + L / nx - .004, -.5, z + (H - .15) / nz - .004, 'n').box('steel', x + .08, -.53, z + .1, x + .22, -.518, z + .112)
    return k


def picking_robot(L=3.0, D=1.5, H=2.6):
    """The machine that fetches the boxes: a glazed cabinet, its shelves and its arm."""
    k, r = Kit(), random.Random(9); k.box('white', -L / 2, -D, 0, L / 2, -D + .06, .5).box('white', -L / 2, -D, H - .25, L / 2, 0, H).box('white', -L / 2, -.06, .0, L / 2, 0, H - .25).box('white', -L / 2, -D + .06, 0, -L / 2 + .06, -.06, H - .25).box('white', L / 2 - .06, -D + .06, 0, L / 2, -.06, H - .25)
    k.box('glass', -L / 2 + .06, -D + .02, .5, L / 2 - .06, -D + .035, H - .25); k.box('alu', -L / 2, -D + .7, .12, L / 2, -D + .74, .2)
    for i in range(8): z = .2 + i * .26; k.box('alu', -L / 2 + .06, -.45, z, L / 2 - .06, -.06, z + .012); facings(k, r, -L / 2 + .1, L / 2 - .1, -.43, z + .012, .14, .3, 0, (.06, .12))
    return k.box('anthracite', .3, -D + .66, .2, .42, -D + .78, H - .3).box('c-orange', .22, -D + .6, 1.2, .5, -D + .95, 1.4)


def frame_wall(L=1.8, H=2.2, back='walnut'):
    """Spectacles on lit rails, five rows."""
    k = Kit().box(back, -L / 2, -.03, .1, L / 2, 0, H, 'n').box('black', -L / 2, -.035, 0, L / 2, 0, .1, 'n').box('white', -L / 2, -.40, .1, L / 2, -.03, .62); n = int(L / .2); r = random.Random(4)
    for j in range(1, 3): k.box('black', -L / 2 + j * L / 3 - .002, -.402, .12, -L / 2 + j * L / 3 + .002, -.4, .6, 'n')
    for j in range(6):
        z = .84 + j * .21; k.box('glass', -L / 2 + .03, -.16, z - .008, L / 2 - .03, -.03, z, ''); k.box('light', -L / 2 + .04, -.045, z - .016, L / 2 - .04, -.03, z - .008, 't')
        for i in range(n): glasses(k, -L / 2 + (i + .5) * L / n, -.12, z, r.choice(('c-black', 'c-rust', 'c-navy', 'brass', 'c-teal', 'chrome')))
    return k


def glasses(k, x, y, z, m):
    for s in (-1, 1):
        c = x + s * .034; a0, a1, z0, z1, t = c - .026, c + .026, z + .004, z + .044, .004
        k.box(m, a0, y - .004, z0, a1, y, z0 + t).box(m, a0, y - .004, z1 - t, a1, y, z1).box(m, a0, y - .004, z0 + t, a0 + t, y, z1 - t).box(m, a1 - t, y - .004, z0 + t, a1, y, z1 - t).box('glass', a0 + t, y - .003, z0 + t, a1 - t, y - .001, z1 - t)
        k.box(m, x + s * .062 - .002, y, z1 - .012, x + s * .062 + .002, y + .11, z1 - .006)
    k.box(m, x - .008, y - .004, z + .03, x + .008, y, z + .035)


def eye_unit():
    """Chair, column, the arm with the lens head and its lamp."""
    k = Kit().lathe('white', [(.30, 0), (.30, .05), (.06, .08)], 28).lathe('chrome', [(.05, .08), (.05, .42)], 14).soft('uph-black', -.26, -.28, .42, .26, .24, .54, .05, 'x').soft('uph-black', -.24, .2, .5, .24, .32, 1.15, .05, 'x').soft('uph-black', -.12, .2, 1.2, .12, .3, 1.38, .04, 'x')
    k.box('white', .55, -.1, 0, .85, .5, .8).tube('white', [(.7, .3, .8), (.7, .3, 1.75), (.7, -.35, 1.75), (.12, -.4, 1.72)], .028, 10).soft('black', -.16, -.46, 1.18, .16, -.38, 1.42, .03, 'y').tube('white', [(0, -.42, 1.42), (.05, -.41, 1.73)], .015, 8)
    for s in (-1, 1): k.tube('chrome', [(s * .065, -.47, 1.29), (s * .065, -.455, 1.29)], .05, 16)
    return k


def device_table(L=2.6, D=.95, seed=1, kind='phones'):
    """An oak bench with things to try, each on its stand with its lead."""
    k, r = Kit().soft('oak-c', -L / 2, -D / 2, .82, L / 2, D / 2, .90, .01, 'x'), random.Random(seed)
    for x in (-L / 2 + .06, L / 2 - .16): k.box('oak-a', x, -D / 2 + .06, 0, x + .10, D / 2 - .06, .82, 'bt')
    k.box('oak-a', -L / 2 + .16, -.03, .35, L / 2 - .16, .03, .43)
    n = {'phones': int(L / .3), 'laptops': int(L / .55), 'tablets': int(L / .42)}[kind]
    for i in range(n):
        for s in (-1, 1):
            x, d = -L / 2 + (i + .5) * L / n, Kit()
            if kind == 'phones': d.lathe('white', [(.045, 0), (.04, .015), (.012, .02), (.012, .07)], 14, cap=''); d.prism('c-black', [(-.028, .055), (-.022, .05), (.026, .19), (.020, .195)], 'x', -.036, .036); d.quad(r.choice(('screen', 'screen-b')), (-.033, -.0265, .062), (.033, -.0265, .062), (.033, .0195, .189), (-.033, .0195, .189))
            elif kind == 'tablets': d.prism('steel', [(-.07, 0), (.07, 0), (.06, .10)], 'x', -.05, .05); d.prism('c-black', [(-.09, .02), (-.085, .012), (.06, .17), (.055, .178)], 'x', -.12, .12); d.quad('screen-b', (-.11, -.084, .0275), (.11, -.084, .0275), (.11, .05, .1735), (-.11, .05, .1735))
            else: d.soft('alu', -.16, -.11, 0, .16, .11, .014, .006); d.box('c-black', -.14, -.02, .014, .14, .08, .015, 'b'); d.prism('alu', [(.105, .012), (.112, .012), (.185, .21), (.178, .212)], 'x', -.16, .16); d.quad(r.choice(('screen', 'screen-b')), (-.15, .1075, .022), (.15, .1075, .022), (.15, .1745, .203), (-.15, .1745, .203))
            k.merge(d, x, s * D * .25, .90, 0 if s < 0 else PI)
    return k


def screen_panel(w=1.4, h=.8, mat='screen'): return Kit().soft('black', -w / 2, -.05, 0, w / 2, -.005, h, .008, 'y').box(mat, -w / 2 + .012, -.053, .02, w / 2 - .012, -.05, h - .012, 'n')


def hook_wall(L=1.2, H=2.2, seed=1):
    """A slotted panel of small packs on hooks: cases, leads, chargers."""
    k, r = Kit().box('white', -L / 2, -.03, .1, L / 2, 0, H, 'n').box('black', -L / 2, -.4, 0, L / 2, 0, .1, 'n').box('white', -L / 2, -.4, .1, L / 2, -.03, .5), random.Random(seed)
    for j in range(5):
        z = .62 + j * .32; mat = r.choice(PACK)
        for i in range(int(L / .13)):
            x = -L / 2 + .07 + i * .13
            if i % 3 == 0: mat = r.choice(PACK + ('c-black', 'c-white'))
            k.box(mat, x - .048, -.24, z, x + .048, -.05, z + .2, 'nb').box('chrome', x - .003, -.28, z + .225, x + .003, -.03, z + .23)
    return k


def styling_station(w=1.25, both=False):
    """Mirror with its light, shelf with bottles, hair dryer, foot rest."""
    k, r = Kit(), random.Random(2)
    k.soft('walnut', -.42, -.045, .72, .42, 0, 2.12, .02, 'y').box('mirror', -.36, -.05, .78, .36, -.045, 2.06, 'n')
    for s in (-1, 1): k.box('light', s * .40 - .012, -.052, .85, s * .40 + .012, -.045, 2.0, 'n')
    k.soft('walnut', -.5, -.32, .70, .5, 0, .74, .008, 'x'); [k.lathe(r.choice(('c-white', 'c-teal', 'c-black', 'c-ecru')), [(.024, .74), (.024, .87), (.01, .89), (.01, .92)], 10, -.4 + i * .07, -.08, 't') for i in range(4)]
    k.tube('black', [(.34, -.2, .82), (.34, -.34, .82)], .032, 12).tube('black', [(.34, -.24, .82), (.36, -.22, .70)], .014, 8); return k.box('steel', -.2, -.42, .10, .2, -.06, .13)


def salon_chair(mat='uph-black'):
    k = Kit().lathe('chrome', [(.28, 0), (.28, .02), (.05, .05)], 28).lathe('chrome', [(.04, .05), (.04, .40)], 14).soft(mat, -.26, -.27, .40, .26, .24, .53, .05, 'x').soft(mat, -.25, .20, .52, .25, .30, .92, .05, 'x')
    for s in (-1, 1): k.tube('chrome', [(s * .28, .2, .48), (s * .28, .2, .70), (s * .28, -.2, .70), (s * .28, -.2, .48)], .014, 8).soft(mat, s * .28 - .03, -.2, .70, s * .28 + .03, .18, .73, .015, 'y')
    return k.box('chrome', -.18, -.45, .16, .18, -.38, .19).tube('chrome', [(0, -.4, .17), (0, -.1, .4)], .016, 8)


def wash_unit(mat='uph-black'):
    k = Kit().box('anthracite', -.32, .0, 0, .32, .45, .72).soft('ceramic', -.3, -.02, .72, .3, .46, .94, .08).box('black', -.21, .08, .941, .21, .38, .943, 'b').tube('chrome', [(.2, .4, .94), (.2, .4, 1.08), (.08, .3, 1.06)], .012, 8)
    return k.soft(mat, -.27, -.72, .34, .27, -.12, .48, .05, 'x').prism(mat, [(-.2, .48), (-.08, .46), (.02, .86), (-.08, .9)], 'x', -.27, .27).box('anthracite', -.2, -.6, 0, .2, 0, .34)


def balls(L=1.2, seed=1):
    k, r = rail_box(Kit(), 'black', L, .45, 0, 1.9), random.Random(seed)
    for z in (.3, .8, 1.3):
        for y in (-.2, .19): k.box('black', -L / 2, y, z, L / 2, y + .02, z + .03)
        for i in range(int(L / .26)): m = r.choice(('c-orange', 'c-white', 'c-yellow', 'c-sky', 'c-red')); R = .115; oval(k, m, [(R * math.sin(PI * q / 7), z + .1 - R * math.cos(PI * q / 7)) for q in range(8)], -L / 2 + .15 + i * .26, 0, n=12)
    return k


def treadmill():
    k = Kit().soft('black', -.36, -.85, .05, .36, .85, .18, .03, 'x').box('rubber', -.25, -.8, .181, .25, .78, .184, 'b')
    for s in (-1, 1): k.tube('steel', [(s * .33, -.6, .15), (s * .33, -.72, 1.05), (s * .33, -.2, .95)], .02, 8)
    return k.prism('black', [(-.78, 1.0), (-.66, 1.0), (-.72, 1.3), (-.76, 1.3)], 'x', -.36, .36)


def tent():
    k = Kit(); n = 10
    for i in range(n):
        for j in range(4):
            P = lambda i, j: (1.0 * math.cos(2 * PI * i / n) * math.cos(j * PI / 8), .75 * math.sin(2 * PI * i / n) * math.cos(j * PI / 8), 1.05 * math.sin(j * PI / 8))
            if i in (7,) and j < 2: continue
            for q in ((P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)),): k['c-orange' if (i + j) % 5 else 'c-ecru'].face(*q); k['c-orange'].face(*q[::-1])
    return k
