"""The pieces of a block of flats, drawn once and placed many times: walls with their
openings, windows with blinds, balconies, stairs with rails that go on, lifts, lobbies,
corridors, basements and roofs.

Each function gives a `Kit` round its own origin; what looks at somebody looks at -y.
Sizes are what such things usually measure, inside the values of the Spanish building
code for homes (steps 280 x 167 mm, rails 0.95 m, no gap over 100 mm): typical, not a
project. No maker's product was copied and no mark is used.
"""
import json
import math
import os
import random

import mesh_kit
from mesh_kit import Kit

PI = math.pi
_OWN = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'housing-glyphs.json')
_BASE = set(mesh_kit._glyphs)
if os.path.exists(_OWN): mesh_kit._glyphs.update(json.load(open(_OWN)))


def save_letters():
    """Letters the station file has not got, kept beside it so the build needs no font."""
    mine = {k: v for k, v in sorted(mesh_kit._glyphs.items()) if k not in _BASE}
    if mine: json.dump(mine, open(_OWN, 'w'), ensure_ascii=False, separators=(',', ':'))


# ── Walls and plates, with what is cut out of them ────────────────────────────


def cells(x0, y0, x1, y1, holes=()):
    """The rectangle without its holes, as few rectangles, column by column."""
    xs = sorted({x0, x1, *(min(max(h[i], x0), x1) for h in holes for i in (0, 2))})
    out = []
    for a, b in zip(xs, xs[1:]):
        if b - a < 1e-4: continue
        pen = y0
        for h in sorted((h for h in holes if h[0] < b - 1e-5 and h[2] > a + 1e-5), key=lambda h: h[1]):
            if h[1] > pen + 1e-4: out.append((a, pen, b, min(h[1], y1)))
            pen = max(pen, h[3])
        if pen < y1 - 1e-4: out.append((a, pen, b, y1))
    return out


def wall(k, out, inn, rev, x0, x1, z0, z1, t, holes=(), y=0.0, ends=True):
    """A wall along x: outer face at y (seen from -y), inner at y + t, holes (x0, z0, x1, z1) with their reveals."""
    for a, c, b, d in cells(x0, z0, x1, z1, holes):
        if out: k[out].face((a, y, c), (b, y, c), (b, y, d), (a, y, d))
        if inn: k[inn].face((b, y + t, c), (a, y + t, c), (a, y + t, d), (b, y + t, d))
    m = k[rev or inn or out]
    for a, c, b, d in holes:
        m.face((a, y, c), (a, y + t, c), (a, y + t, d), (a, y, d)); m.face((b, y + t, c), (b, y, c), (b, y, d), (b, y + t, d))
        m.face((a, y + t, d), (b, y + t, d), (b, y, d), (a, y, d))
        if c > z0 + .01: m.face((a, y, c), (b, y, c), (b, y + t, c), (a, y + t, c))
    if ends:
        m = k[out or inn]
        m.face((x0, y + t, z0), (x0, y, z0), (x0, y, z1), (x0, y + t, z1)); m.face((x1, y, z0), (x1, y + t, z0), (x1, y + t, z1), (x1, y, z1))
        m.face((x0, y, z1), (x1, y, z1), (x1, y + t, z1), (x0, y + t, z1))
    return k


def wall_y(k, a, b, rev, y0, y1, z0, z1, t, holes=(), x=0.0):
    """The same along y: face `a` at x (seen from -x), face `b` at x + t."""
    w = wall(Kit(), b, a, rev, y0, y1, z0, z1, t, holes)
    return k.merge(w, x + t, 0, 0, PI / 2)


def clad(k, mats, x0, x1, z0, z1, dx, dz, holes=(), y=0.0, gap=.008, shift=0.0, seed=1):
    """Panels with open joints over a face that looks at -y."""
    nz = max(1, round((z1 - z0) / dz)); hz = (z1 - z0) / nz; nx = max(1, round((x1 - x0) / dx)); wx = (x1 - x0) / nx; g = gap / 2
    for j in range(nz):
        c, d = z0 + j * hz + g, z0 + (j + 1) * hz - g; s = shift * wx * (j % 2)
        edge = [x0] + [x0 + i * wx + s for i in range(0 if s else 1, nx)] + [x1]
        for i, (a, b) in enumerate(zip(edge, edge[1:])):
            a, b = a + g, b - g
            cut = [h for h in holes if h[0] < b and h[2] > a and h[1] < d and h[3] > c]
            m = k[mats[mesh_kit._pick(i, j, seed) % len(mats)]]
            for p, q, r, t in (cells(a, c, b, d, cut) if cut else [(a, c, b, d)]):
                if r - p > .01 and t - q > .01: m.face((p, y, q), (r, y, q), (r, y, t), (p, y, t))
    return k


def plate(k, top, bot, side, x0, y0, x1, y1, z0, z1, holes=()):
    """A floor with its holes, and the edges of both."""
    for a, c, b, d in cells(x0, y0, x1, y1, holes):
        if top: k[top].face((a, c, z1), (b, c, z1), (b, d, z1), (a, d, z1))
        if bot: k[bot].face((a, d, z0), (b, d, z0), (b, c, z0), (a, c, z0))
    k.box(side, x0, y0, z0, x1, y1, z1, 'bt')
    m = k[side]
    for a, c, b, d in holes:
        m.face((a, c, z0), (a, c, z1), (a, d, z1), (a, d, z0)); m.face((b, d, z0), (b, d, z1), (b, c, z1), (b, c, z0))
        m.face((b, c, z0), (b, c, z1), (a, c, z1), (a, c, z0)); m.face((a, d, z0), (a, d, z1), (b, d, z1), (b, d, z0))
    return k


def floor(k, mats, x0, y0, x1, y1, dx, dy, z=0.0, holes=(), gap=.004, shift=0.0, seed=1, up=True):
    """Tiles or boards in a rectangle with holes, laid on z."""
    f = clad(Kit(), mats, x0, x1, y0, y1, dx, dy, holes, 0, gap, shift, seed)
    for mat, o in f.m.items():
        me = k[mat]
        for t in o.f: me.f.append(tuple(me.p(o.v[i][0], o.v[i][2], z) for i in (t if up else t[::-1])))
    return k


def bar(k, mat, a, b, r=.02, n=8): return k.tube(mat, [a, b], r, n)


# ── Windows ───────────────────────────────────────────────────────────────────


def window(w, h, frame='alu', blind=0.0, leaves=2, sill='sill', deep=.13, curtain=None, shutter='blind', door=False, box=True):
    """Fills an opening w x h: the frame stands `deep` behind the outer face (y = 0). `blind`: share of the roller shutter that is down."""
    k = Kit(); y = deep; f = .055; m = .03
    k.box(frame, 0, y, 0, f, y + .07, h, 'b').box(frame, w - f, y, 0, w, y + .07, h, 'b').box(frame, f, y, h - f, w - f, y + .07, h, 'we').box(frame, f, y, 0, w - f, y + .07, f * (.5 if door else 1), 'we')
    top = h - f
    if box:                                             # the box of the roller shutter
        k.box(frame, f, y - .005, h - .2, w - f, y + .05, h - f + .001, 'we'); top = h - .2
    n = leaves; lw = (w - 2 * f) / n
    for i in range(n):
        a, b, yy = f + i * lw, f + (i + 1) * lw, y + .02 + (.018 if i % 2 else 0)
        s = .048
        k.box(frame, a, yy, f, a + s, yy + .03, top, 'bt').box(frame, b - s, yy, f, b, yy + .03, top, 'bt').box(frame, a + s, yy, top - s, b - s, yy + .03, top, 'we').box(frame, a + s, yy, f, b - s, yy + .03, f + s * (1.6 if door else 1), 'we')
        k.quad('glass', (a + s, yy + .015, f + s), (b - s, yy + .015, f + s), (b - s, yy + .015, top - s), (a + s, yy + .015, top - s))
    if n > 1: k.box('steel-dark', f + lw - .012, y + .004, h * .42, f + lw + .012, y + .021, h * .42 + .12)
    if curtain:                                         # folds, seen through the glass
        cw = w * (.32 if curtain != 'net' else 1); spans = [(m, m + cw), (w - m - cw, w - m)] if curtain != 'net' else [(m, w - m)]
        for a, b in spans:
            q = max(4, round((b - a) / .09))
            for i in range(q):
                x0, x1 = a + (b - a) * i / q, a + (b - a) * (i + 1) / q; y0, y1 = y + (.14 if i % 2 else .18), y + (.18 if i % 2 else .14)
                k['curtain' if curtain != 'net' else 'net'].face((x0, y0, .03), (x1, y1, .03), (x1, y1, h - .06), (x0, y0, h - .06))
    if blind > 0:
        low = top - (top - f) * blind; q = max(1, round((top - low) / .055)); d = (top - low) / q
        for i in range(q):
            z = low + i * d
            k[shutter].face((f, y - .028, z), (w - f, y - .028, z), (w - f, y - .036, z + d * .8), (f, y - .036, z + d * .8))
            k[shutter].face((f, y - .036, z + d * .8), (w - f, y - .036, z + d * .8), (w - f, y - .02, z + d), (f, y - .02, z + d))
        k.box(frame, f, y - .045, low - .03, w - f, y - .015, low + .005)
    if sill: k.prism(sill, [(-.045, -.045), (y + .002, -.03), (y + .002, .012), (-.045, -.012)], 'x', -.03, w + .03)
    return k


def louvre_leaf(w, h, mat='shutter-green'):
    """A wooden shutter with its slats, hinge at x = 0, flat along x."""
    k = Kit(); s = .06
    k.box(mat, 0, 0, 0, s, .035, h).box(mat, w - s, 0, 0, w, .035, h).box(mat, s, 0, 0, w - s, .035, .1, 'we').box(mat, s, 0, h - .07, w - s, .035, h, 'we').box(mat, s, 0, h * .46, w - s, .035, h * .46 + .07, 'we')
    for lo, hi in ((.1, h * .46), (h * .46 + .07, h - .07)):
        n = max(1, round((hi - lo) / .065)); d = (hi - lo) / n
        for i in range(n):
            z = lo + i * d
            k[mat].face((s, .002, z), (w - s, .002, z), (w - s, .031, z + d * .92), (s, .031, z + d * .92)); k[mat].face((w - s, .033, z), (s, .033, z), (s, .004, z + d * .92), (w - s, .004, z + d * .92))
    return k


def french_window(w, h, open_=0, frame='wood-white'):
    """Two leaves with glazing bars, louvre shutters outside: folded back (0), closed (1) or one half open (2)."""
    k = window(w, h, frame, 0, 2, None, .16, 'net', door=True, box=False)
    for z in (h * .32, h * .62): k.box(frame, .1, .165, z, w - .1, .2, z + .03, 'we')
    lw = w / 2 - .01
    if open_ == 0:                                      # inside the reveal, folded in two against the jambs
        for x, s in ((.02, 1), (w - .02, -1)):
            k.merge(louvre_leaf(.14, h - .08, 'shutter-green'), x, .0 if s > 0 else .14, .04, PI / 2 * s)
    else:
        k.merge(louvre_leaf(lw, h - .08), .005, .05, .04, 0 if open_ == 1 else -.9)
        r = louvre_leaf(lw, h - .08); k.merge(r, w - .005 - lw, .05, .04, 0)
    return k


def awning(w, out=1.0, drop=.55, a='awn-a', b='awn-b'):
    """A drop-arm awning in stripes: its box on the wall (y = 0, z = 0), the cloth out to -y."""
    k = Kit().soft('alu', -w / 2, -.12, -.06, w / 2, 0, .06, .02, 'x'); n = max(2, round(w / .16))
    for i in range(n):
        x0, x1 = -w / 2 + .03 + (w - .06) * i / n, -w / 2 + .03 + (w - .06) * (i + 1) / n; m = k[a if i % 2 else b]
        m.face((x0, -out, -drop), (x1, -out, -drop), (x1, -.06, .03), (x0, -.06, .03)); m.face((x0, -.06, .022), (x1, -.06, .022), (x1, -out, -drop - .008), (x0, -out, -drop - .008))
        m.face((x0, -out, -drop - .17), (x1, -out, -drop - .17), (x1, -out, -drop), (x0, -out, -drop)); m.face((x1, -out + .003, -drop - .17), (x0, -out + .003, -drop - .17), (x0, -out + .003, -drop), (x1, -out + .003, -drop))
    for x in (-w / 2 + .05, w / 2 - .05): k.tube('alu', [(x, -.02, -drop * .9), (x, -out + .02, -drop - .01)], .014, 6)
    return k.tube('alu', [(-w / 2 + .02, -out, -drop), (w / 2 - .02, -out, -drop)], .018, 6)


def split_unit():
    """The outdoor half of an air conditioner: fan, grille, its feet and pipe."""
    k = Kit().soft('plate', -.4, 0, .06, .4, .29, .64, .02, 'z')
    k.lathe('steel-dark', [(.22, 0), (.22, .001)], 24); m = k['steel-dark']; m.v, m.f, m._i = [], [], {}
    c = [(-.12 + .215 * math.cos(2 * PI * i / 22), .35 + .215 * math.sin(2 * PI * i / 22)) for i in range(22)]
    k['steel-dark'].face(*[(x, -.002, z) for x, z in c])
    for r in (.21, .15, .09, .035): k.tube('plate-2', [(-.12 + r * math.cos(2 * PI * i / 16), -.012, .35 + r * math.sin(2 * PI * i / 16)) for i in range(17)], .005, 4, caps=False)
    for a in range(4): k.tube('plate-2', [(-.12 + .21 * math.cos(a * PI / 4), -.012, .35 + .21 * math.sin(a * PI / 4)), (-.12 - .21 * math.cos(a * PI / 4), -.012, .35 - .21 * math.sin(a * PI / 4))], .004, 4)
    for x in (-.32, .32): k.box('rubber', x - .05, .02, 0, x + .05, .27, .06, 'b')
    return k.tube('plate-2', [(.4, .2, .2), (.47, .24, .2), (.47, .27, .5), (.47, .3, .9)], .022, 6)


# ── Balconies ─────────────────────────────────────────────────────────────────


def guard(L, h=1.1, kind='bars', back=False):
    """A guard along x from 0 to L, its face at y = 0: bars, glass, or concrete with a rail."""
    k = Kit()
    if kind == 'iron':                                  # flat bars and rings, as a hundred years ago
        k.box('iron', 0, 0, h - .015, L, .045, h).box('iron', 0, .012, .08, L, .032, .1).box('iron', 0, .012, h - .16, L, .032, h - .145)
        n = max(2, round(L / .115))
        for i in range(n + 1):
            x = .008 + (L - .016) * i / n; k.box('iron', x - .007, .015, 0, x + .007, .029, h - .015, 'bt')
            if i < n: a = L / n; k.tube('iron', [(x + a / 2 + .045 * math.cos(2 * PI * j / 10), .022, h - .08 + .045 * math.sin(2 * PI * j / 10)) for j in range(11)], .005, 4, caps=False)
    elif kind == 'glass':
        n = max(1, round(L / 1.25)); w = L / n
        k.box('alu', 0, -.01, 0, L, .05, .1)
        for i in range(n):
            a, b = i * w + .012, (i + 1) * w - .012; k.box('glass-guard', a, .012, .1, b, .026, h - .04, 'b')
        k.soft('alu', 0, -.005, h - .045, L, .045, h, .01, 'x')
    elif kind == 'bars':
        k.soft('paint-dark', 0, 0, h - .04, L, .05, h, .01, 'x').box('paint-dark', 0, .01, .08, L, .04, .11)
        n = max(2, round(L / .108))
        for i in range(n + 1): x = .008 + (L - .016) * i / n; k.box('paint-dark', x - .008, .017, .11 if i % 12 else 0, x + .008, .033, h - .04, 'bt')
    elif kind == 'jp':                                  # aluminium bars over a concrete upstand, some of them frosted
        k.box('concrete-paint', 0, 0, -.2, L, .12, .32).soft('alu', 0, .03, h - .05, L, .1, h, .015, 'x').box('alu', 0, .045, .4, L, .085, .43)
        n = max(2, round(L / .11))
        for i in range(n + 1): x = .01 + (L - .02) * i / n; k.box('alu', x - .009, .05, .32 if i % 10 == 0 else .43, x + .009, .08, h - .05, 'bt')
    elif kind == 'solid':
        k.box('concrete-paint', 0, 0, -.2, L, .14, h - .14).box('concrete-cap', 0, -.015, h - .14, L, .155, h - .11).tube('alu', [(0, .07, h - .02), (L, .07, h - .02)], .024, 8)
        for i in range(max(2, round(L / 1.6)) + 1): x = .05 + (L - .1) * i / max(2, round(L / 1.6)); k.tube('alu', [(x, .07, h - .11), (x, .07, h - .03)], .014, 6)
    return k


def balcony_things(n, w=2.6, d=1.2):
    """What people put out there: another set for every n."""
    r = random.Random(700 + n); k = Kit(); x = .35
    for thing in r.sample(('table', 'plants', 'dry', 'plants', 'bike', 'store', 'chair', 'plants'), 3):
        if x > w - .5: break
        if thing == 'table':
            k.lathe('steel', [(.18, 0), (.18, .015), (.02, .03), (.02, .68)], 14, x + .3, d * .5).lathe('wood-a', [(.31, .68), (.31, .705)], 20, x + .3, d * .5, 'tb'); k.merge(chair('paint-a' if n % 2 else 'wood-b'), x + .95, d * .5, 0, -PI / 2); x += 1.4
        elif thing == 'chair': k.merge(chair('wood-a'), x + .25, d * .55, 0, r.uniform(-.8, .8)); x += .7
        elif thing == 'plants':
            for i in range(r.randint(2, 4)): k.merge(pot(r.randint(0, 3)), x, r.uniform(.2, .4), 0, i); x += r.uniform(.27, .4)
        elif thing == 'dry': k.merge(airer(r.randint(0, 9)), x + .5, d * .52); x += 1.15
        elif thing == 'bike': k.merge(bicycle('paint-a' if n % 3 else 'paint-b'), x + .75, d * .72, 0, .05); x += 1.7
        else: k.soft('plate-2', x, d - .5, 0, x + .75, d - .1, .85, .02); x += .95
    return k


def chair(mat='wood-a'):
    k = Kit().soft(mat, -.21, -.21, .42, .21, .21, .45, .02)
    for x in (-.18, .18):
        for y in (-.18, .18): k.tube('steel', [(x, y, 0), (x * .95, y * .95, .42)], .011, 6)
        k.tube('steel', [(x, .19, .42), (x, .25, .82)], .011, 6)
    return k.box(mat, -.2, .225, .62, .2, .25, .82)


def pot(n=0):
    r = random.Random(40 + n); s = (.11, .14, .17, .12)[n % 4]; h = (.2, .26, .3, .22)[n % 4]
    k = Kit().lathe('clay' if n % 2 else 'plate-2', [(s * .72, 0), (s, h), (s, h + .02), (s * .88, h + .02), (s * .86, h - .02)], 14); k['soil'].face(*[(s * .86 * math.cos(2 * PI * i / 10), s * .86 * math.sin(2 * PI * i / 10), h - .02) for i in range(10)])
    return leaves(k, 0, 0, h + .12 + n * .05, s * 1.6, .18 + n * .06, 34, r, .11)


def leaves(k, x, y, z, rx, rz, n, r, size=.12, mats=('leaf-a', 'leaf-b', 'leaf-c')):
    """A crown of leaf cards round a point: denser at the skin, darker below."""
    for i in range(n):
        a, b, q = r.uniform(0, 2 * PI), math.asin(r.uniform(-.85, 1)), r.uniform(.6, 1) ** .5
        px, py, pz = x + rx * q * math.cos(a) * math.cos(b), y + rx * q * math.sin(a) * math.cos(b), z + rz * q * math.sin(b)
        n1 = (math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b)); t = r.uniform(0, PI); s = size * r.uniform(.7, 1.3)
        u = (-math.sin(a), math.cos(a), 0); v = (n1[1] * u[2] - n1[2] * u[1], n1[2] * u[0] - n1[0] * u[2], n1[0] * u[1] - n1[1] * u[0])
        e = [math.cos(t) * u[j] + math.sin(t) * v[j] for j in range(3)]; g = [-math.sin(t) * u[j] + math.cos(t) * v[j] + .35 * n1[j] for j in range(3)]
        p = lambda c, d: (px + s * (c * e[0] + d * g[0]), py + s * (c * e[1] + d * g[1]), pz + s * (c * e[2] + d * g[2]))
        m = k[mats[2 if b < -.1 else r.randint(0, 1)]]; m.face(p(-.5, -.6), p(.5, -.6), p(.6, .3), p(0, .8)); m.face(p(-.5, -.6), p(0, .8), p(-.6, .3))
        m.face(p(0, .8), p(.6, .3), p(.5, -.6), p(-.5, -.6)); m.face(p(-.6, .3), p(0, .8), p(-.5, -.6))
    return k


def airer(n=0):
    r = random.Random(n); k = Kit()
    for y in (-.25, .25):
        for x in (-.5, .5): k.tube('steel', [(x, y, 0), (x, -y, .9)], .008, 5)
    for i in range(6): y = -.25 + i * .1; k.tube('steel', [(-.5, y, .9), (.5, y, .9)], .004, 4)
    return cloth(k, r, -.45, .45, (-.25, .15), .9)


def cloth(k, r, x0, x1, ys, z):
    """Washing on a line: shirts, towels, sheets, hung with a little slack."""
    for y in ys:
        x = x0
        while x < x1 - .15:
            w, h, m = r.uniform(.18, .5), r.uniform(.3, .75), r.choice(('cloth-a', 'cloth-b', 'cloth-c', 'cloth-d')); w = min(w, x1 - x)
            q = [(x, 0), (x + w * .33, .012), (x + w * .66, -.012), (x + w, 0)]
            for (a, d), (b, e) in zip(q, q[1:]):
                k[m].face((a, y + d - .012, z - h), (b, y + e - .012, z - h), (b, y - .002, z), (a, y - .002, z)); k[m].face((b, y + e + .012, z - h), (a, y + d + .012, z - h), (a, y + .002, z), (b, y + .002, z))
            x += w + r.uniform(.03, .16)
    return k


# ── Stairs ────────────────────────────────────────────────────────────────────


def stair_run(n, going): return (n - 1) * going


def flight(n, rise, going, w, tread='terrazzo', riser='terrazzo-2', soffit='ceil', edge='plaster', slab=.15, open_side='x'):
    """n risers up towards +y from (0, 0, 0): treads with a nosing and an anti-slip strip, risers set back, a sloped slab below."""
    k = Kit(); run = stair_run(n, going); nose = .022
    for i in range(n):
        y, z = i * going, i * rise
        k[riser].face((0, y, z), (w, y, z), (w, y, z + rise - .03), (0, y, z + rise - .03))
        if i == n - 1: break
        t = z + rise
        k.box(tread, 0, y - nose, t - .03, w, y + going, t, 'n'); k.box('strip', .06, y + .012, t, w - .06, y + .05, t + .0025, 'b')
        for x, s in ((0, 0), (w, 1)):                    # skirting that climbs with the steps
            pass
    # The nosing of the last step belongs to the landing it arrives at.
    k.box(tread, 0, run - nose, n * rise - .03, w, run + .05, n * rise, 'n')
    a = math.atan2(rise, going); d = slab / math.cos(a)
    low = lambda y: (y / going) * rise - d                 # underside, parallel to the pitch
    y0 = max(0.0, d * going / rise - 0.0) if d < 0 else 0.0
    k[soffit].face((0, run + going, low(run + going)), (w, run + going, low(run + going)), (w, 0, low(0)), (0, 0, low(0)))
    for x, s in ((0.0, -1), (w, 1)):                       # its sides, step by step
        for i in range(n):
            ya, yb = i * going, (i + 1) * going if i < n - 1 else run + going; zt = (i + 1) * rise if i < n - 1 else n * rise
            q = [(x, ya, low(ya)), (x, yb, low(yb)), (x, yb, zt - .03), (x, ya, zt - .03)]; k[edge].face(*(q if s > 0 else q[::-1]))
    return k


def dogleg(H, n, going, w, gap, land):
    """One storey of a stair in two flights: up on the right, back on the left. Depth and the paths of its rails."""
    a = n // 2; rise = H / n; run = stair_run(a, going)
    return {'rise': rise, 'a': a, 'run': run, 'mid': land + run, 'depth': 2 * land + run, 'width': 2 * w + gap, 'zmid': a * rise}


def well_rail(H, n, going, w, gap, land, mat='rail', post='rail-bar', h=.95, last=False, first=False):
    """The rail round the well, one storey of it: it never stops, so the next storey takes it up where this one leaves it."""
    s = dogleg(H, n, going, w, gap, land); k = Kit(); xr, xl = w + gap - .04, w + .04; y0, y1 = land, s['mid']; zm = s['zmid']; r = s['rise']
    # Height of the nosing line at a place on each flight.
    up = lambda y: r + (y - y0) / going * r
    back = lambda y: zm + r + (y1 - y) / going * r
    turn = lambda yc, z, sg: [((xr + xl) / 2 + (xr - xl) / 2 * math.cos(t), yc + sg * (xr - xl) / 2 * math.sin(t) * 1.2, z) for t in [i * PI / 6 for i in range(1, 6)]]
    path = [(xr, y0 - .16, h), (xr, y0 - .02, r * .8 + h - .02), (xr, y1 - going, up(y1 - going) + h), (xr, y1 + .04, zm + h)] + turn(y1 + .06, zm + h, 1) + [(xl, y1 + .04, zm + h), (xl, y1 - .02, zm + r * .8 + h - .02), (xl, y0 + going, back(y0 + going) + h), (xl, y0 - .04, H + h)]
    path += turn(y0 - .06, H + h, -1)[::-1] if not last else []
    if last: path += [(xl, y0 - .14, H + h)]
    k.tube(mat, path, .024, 10)
    if first: k.tube(mat, [(xr, y0 - .16, h), (xr, y0 - .2, h - .02), (xr, y0 - .21, h - .08), (xr, y0 - .21, 0)], .024, 10)
    low = lambda pts, dz: [(x, y, z - h + dz) for x, y, z in pts]
    m = max(2, round((y1 - y0 - going) / .105))
    for i in range(m + 1):
        y = y0 + .03 + (y1 - y0 - going - .03) * i / m; step = lambda y: (math.floor((y - y0) / going + 1e-6) + 1) * r
        k.box(post, xr - .007, y - .007, step(y), xr + .007, y + .007, up(y) + h - .02, 'bt')
        yy = y1 - .03 - (y1 - y0 - going - .03) * i / m; st = zm + (math.floor((y1 - yy) / going + 1e-6) + 1) * r
        k.box(post, xl - .007, yy - .007, st, xl + .007, yy + .007, back(yy) + h - .02, 'bt')
    for yc, z, sg in ((y1 + .06, zm, 1), (y0 - .06, H, -1)):
        if yc < y0 and last: continue
        for x, y, _ in turn(yc, z, sg)[::2]: k.box(post, x - .007, y - .007, z - .1, x + .007, y + .007, z + h - .02, 'bt')
    return k


def wall_rail(L, rise, lift=.95, mat='rail'):
    """A handrail on a wall: along +y, climbing `rise`, its ends turned to the wall (x = 0, the rail at +x)."""
    k = Kit(); s = rise / L if L else 0
    k.tube(mat, [(.0, -.05, lift - .05 * s), (.06, -.04, lift - .04 * s), (.06, 0, lift), (.06, L, lift + rise), (.06, L + .04, lift + rise + .04 * s), (0, L + .05, lift + rise + .05 * s)], .02, 8)
    for i in range(max(2, round(L / 1.1))):
        y = .15 + (L - .3) * i / max(1, round(L / 1.1) - 1); k.tube('steel', [(0, y, lift + y * s - .07), (.05, y, lift + y * s - .07), (.06, y, lift + y * s - .015)], .007, 5)
    return k


# ── Lift ──────────────────────────────────────────────────────────────────────


def lift_front(label='1', h=2.1, w=.9, wall_h=2.45):
    """Steel surround, two leaves that slide one behind the other, sill, plate with button and level."""
    k = Kit(); j = .12
    k.soft('steel', -w / 2 - j, -.03, 0, -w / 2, .12, h + j, .008).soft('steel', w / 2, -.03, 0, w / 2 + j, .12, h + j, .008).box('steel', -w / 2, -.03, h, w / 2, .12, h + j, 'we')
    k.box('steel-2', -w / 2, .055, .01, .02, .075, h, 'b').box('steel-2', 0, .035, .01, w / 2, .055, h, 'b').box('steel-dark', -.006, .03, .01, 0, .055, h, 'b').box('steel-dark', -w / 2, -.03, 0, w / 2, .13, .012, 'b')
    for i in range(3): k.box('steel-dark', -w / 2, .0 + i * .03, .012, w / 2, .008 + i * .03, .0135, 'b')
    k.soft('steel', w / 2 + .22, -.018, .92, w / 2 + .34, 0, 1.24, .01, 'y').lathe('plate', [(.0, 0)], 3); k.m.pop('plate', None)
    k.tube('light-soft', [(w / 2 + .28, -.017, 1.03), (w / 2 + .28, -.026, 1.03)], .022, 14); k.text('ink', label, .05, w / 2 + .28, -.0185, 1.14)
    k.soft('steel-dark', -.17, -.045, h + .015, .17, -.03, h + .105, .01, 'y'); k.text('lamp-red', label, .055, .05, -.046, h + .032)
    k['lamp-red'].face((-.1, -.046, h + .035), (-.04, -.046, h + .035), (-.07, -.046, h + .085))
    return k


def lift_car(w=1.1, d=1.4, h=2.15):
    """The cabin: origin at the middle of its sill, the inside towards +y."""
    k = Kit(); a = w / 2
    k.box('rubber', -a, .15, -.12, a, .15 + d, 0).box('steel', -a, .15, h, a, .15 + d, h + .1); wall_y(k, 'steel-dark', 'steel-2', None, .15, .15 + d, 0, h, .03, x=-a); wall_y(k, 'steel-2', 'steel-dark', None, .15, .15 + d, 0, h, .03, x=a - .03)
    wall(k, 'steel-2', 'steel-dark', None, -a, a, 0, h, .03, y=.12 + d); k.box('mirror', -a + .1, .115 + d, .9, a - .1, .12 + d, h - .1, 'n')
    k.tube('steel', [(-a + .1, .08 + d, .9), (a - .1, .08 + d, .9)], .018, 8).box('light', -a + .15, .3, h - .012, a - .15, d, h - .002, 't').soft('steel-dark', a - .045, .4, .85, a - .03, .62, 1.75, .004, 'x')
    for i in range(8): k.tube('light-soft', [(a - .044, .46 + (i % 2) * .09, 1.0 + (i // 2) * .1), (a - .052, .46 + (i % 2) * .09, 1.0 + (i // 2) * .1)], .017, 10)
    return k


# ── Doors ─────────────────────────────────────────────────────────────────────


def door(w=.825, h=2.05, mat='door-oak', frame='door-oak', style='panel', open_=0.0, t=.14, glass=False):
    """A door in its lining, origin at the middle of the sill on the side it is seen from (y = 0); `open_` radians inwards."""
    k = Kit(); a = w / 2; j = .07
    for x0, x1 in ((-a - j, -a), (a, a + j)): k.box(frame, x0, -.015, 0, x1, t + .015, h + j, 'b')
    k.box(frame, -a, -.015, h, a, t + .015, h + j, 'we')
    for x0, x1 in ((-a - j - .01, -a + .012), (a - .012, a + j + .01)): pass
    L = Kit()                                             # the leaf, hinge at its left
    if glass:
        L.box(mat, 0, 0, 0, .09, .045, h).box(mat, w - .09, 0, 0, w, .045, h).box(mat, .09, 0, 0, w - .09, .045, .12, 'we').box(mat, .09, 0, h - .09, w - .09, .045, h, 'we').box('glass', .09, .018, .12, w - .09, .028, h - .09, 'wetb')
    else:
        L.box(mat, .003, 0, .008, w - .003, .045, h - .004)
        if style == 'panel':
            for z0, z1 in ((.18, .92), (1.08, h - .18)):
                for x0, x1, a0, a1 in ((.13, w - .13, z0, z0 + .02), (.13, w - .13, z1 - .02, z1), (.13, .15, z0 + .02, z1 - .02), (w - .15, w - .13, z0 + .02, z1 - .02)): L.box(mat + '-2' if mat == 'door-oak' else mat, x0, -.009, a0, x1, 0, a1, 'n').box(mat, x0, .045, a0, x1, .053, a1, 's')
        elif style == 'lines':
            for i in range(1, 5): L.box('groove', .1, -.0008, h * i / 5, w - .1, 0, h * i / 5 + .008, 'n')
        elif style == 'steel':
            L.box('steel', .02, -.004, .02, w - .02, 0, .22, 'n').box('steel-dark', w * .3, -.012, 1.02, w * .7, 0, 1.07, 'n')
        L.tube('steel-dark', [(w / 2, -.0055, 1.5), (w / 2, 0, 1.5)], .014, 10)
    for y0, s in ((0, -1), (.045, 1)):
        L.tube('steel', [(w - .07, y0, 1.02), (w - .07, y0 + s * .05, 1.02), (w - .19, y0 + s * .05, 1.02)], .010, 8); L.soft('steel', w - .092, min(y0, y0 + s * .008), .94, w - .048, max(y0, y0 + s * .008), 1.12, .008, 'y')
    k.merge(L, -a, .05, 0, open_)
    return k


def door_plate(number, mat='steel'):
    """Number of the home and its bell, beside the door: origin at the edge of the lining."""
    return Kit().soft(mat, .03, -.008, 1.5, .18, 0, 1.62, .008, 'y').text('ink', number, .055, .105, -.0088, 1.532).soft('plate', .06, -.014, 1.24, .14, 0, 1.36, .012, 'y').tube('steel', [(.1, -.013, 1.3), (.1, -.02, 1.3)], .015, 10)


def portal(w=2.6, h=2.6, number='12', frame='steel-dark', leaf=1.0):
    """The way in from the street: a glazed steel front, one leaf with its long pull, the entry phone on the fixed side."""
    k = Kit(); a = w / 2; f = .06; x1 = -a + .35 + leaf
    for x in (-a, -a + .35 - f, x1, a - f): k.box(frame, x, .1, 0, x + f, .18, h, 'b')
    k.box(frame, -a, .1, h - f, a, .18, h).box(frame, -a, .1, 2.15, a, .18, 2.15 + f).box(frame, x1, .1, 0, a, .18, .18).box(frame, -a, .1, 0, -a + .3, .18, .18)
    for x0, x9, z0, z1 in ((-a + f, a - f, 2.15 + f, h - f), (-a + f, -a + .35 - f, .18, 2.15), (x1 + f, a - f, .18, 2.15)): k.quad('glass', (x0, .14, z0), (x9, .14, z0), (x9, .14, z1), (x0, .14, z1))
    L = Kit().box(frame, 0, 0, .01, .07, .05, 2.14).box(frame, leaf - .07, 0, .01, leaf, .05, 2.14).box(frame, .07, 0, .01, leaf - .07, .05, .16, 'we').box(frame, .07, 0, 2.06, leaf - .07, .05, 2.14, 'we')
    L.quad('glass', (.07, .025, .16), (leaf - .07, .025, .16), (leaf - .07, .025, 2.06), (.07, .025, 2.06)); L.tube('steel', [(leaf - .13, -.07, .75), (leaf - .13, -.07, 1.75)], .017, 10)
    for z in (.85, 1.65): L.tube('steel', [(leaf - .13, -.07, z), (leaf - .1, 0, z)], .009, 6)
    k.merge(L, -a + .35, .115, 0, .0); k.text('steel', number, .24, a - .5, .098, 2.26)
    p = x1 + f + .28; k.soft('steel', p - .13, .06, 1.12, p + .13, .1, 1.66, .012, 'y').box('steel-dark', p - .09, .056, 1.5, p + .09, .06, 1.62, 'n')
    for i in range(12): k.tube('light-soft' if i % 5 == 1 else 'plate-2', [(p - .05 + (i % 2) * .1, .06, 1.18 + (i // 2) * .05), (p - .05 + (i % 2) * .1, .052, 1.18 + (i // 2) * .05)], .014, 8)
    return k


def canopy(w=3.2, d=1.3, mat='steel-dark'):
    """A thin roof over the door, hung from two rods, a lamp in its soffit."""
    k = Kit().prism(mat, [(-d, .0), (-d, .09), (0, .16), (0, -.02)], 'x', -w / 2, w / 2).box('wood-a', -w / 2 + .05, -d + .05, -.026, w / 2 - .05, -.01, -.015, 't')
    for x in (-w / 2 + .25, w / 2 - .25): k.tube('steel', [(x, -d + .2, .1), (x, 0, .85)], .012, 8).lathe('steel', [(.05, 0), (.05, .001)], 10); 
    for x in (-w * .28, 0, w * .28): k['light'].face(*[(x + .06 * math.cos(-2 * PI * i / 14), -d * .55 + .06 * math.sin(-2 * PI * i / 14), -.028) for i in range(14)])
    return k


def up_and_over(w=3.0, h=2.3, up=0.0):
    """A sectional garage door; `up`: share of it that is open."""
    k = Kit(); n = 5; d = h / n; z0 = h * up
    for x in (-w / 2 - .08, w / 2): k.box('steel-dark', x, 0, 0, x + .08, .14, h + .1, 'b')
    k.box('steel-dark', -w / 2 - .08, 0, h, w / 2 + .08, .14, h + .25)
    for i in range(n):
        a, b = z0 + i * d, z0 + (i + 1) * d - .01
        if b > h: break
        for r in range(4): z = a + r * (b - a) / 4; k['gate'].face((-w / 2, .05, z), (w / 2, .05, z), (w / 2, .05, z + (b - a) / 4 - .015), (-w / 2, .05, z + (b - a) / 4 - .015)); k['groove'].face((-w / 2, .055, z + (b - a) / 4 - .015), (w / 2, .055, z + (b - a) / 4 - .015), (w / 2, .055, z + (b - a) / 4), (-w / 2, .055, z + (b - a) / 4))
        k['gate'].face((w / 2, .09, a), (-w / 2, .09, a), (-w / 2, .09, b), (w / 2, .09, b))
    k.tube('lamp-amber', [(w / 2 + .3, .05, h - .1), (w / 2 + .3, .05, h + .05)], .05, 12)
    return k


# ── Lobby and corridor ────────────────────────────────────────────────────────


def letterboxes(cols, rows, w=.26, h=.14, mat='steel-2'):
    k = Kit(); W, H0 = cols * w, .75
    k.soft('steel-dark', -W / 2 - .03, .0, H0 - .03, W / 2 + .03, .3, H0 + rows * h + .03, .008, 'y')
    for i in range(cols):
        for j in range(rows):
            x, z = -W / 2 + i * w, H0 + j * h
            k.box(mat, x + .004, -.012, z + .004, x + w - .004, 0, z + h - .004, 'n').box('groove', x + .04, -.0128, z + h - .036, x + w - .04, -.012, z + h - .024, 'n').box('plate', x + .05, -.0128, z + .05, x + .13, -.012, z + .072, 'n').box('steel-dark', x + w - .055, -.016, z + .05, x + w - .035, -.012, z + .07, 'n')
    return k


def parcel_lockers(cols=4, mat='locker'):
    """Lockers for parcels, with a screen in the middle column."""
    k = Kit(); w = .45; W = cols * w; r = random.Random(cols)
    k.soft('steel-dark', -W / 2 - .02, 0, 0, W / 2 + .02, .55, 2.0, .01)
    for i in range(cols):
        x, z = -W / 2 + i * w, .08
        if i == cols // 2:
            k.box('plate', x + .005, -.015, .08, x + w - .005, 0, 1.94, 'n').box('steel-dark', x + .08, -.02, 1.18, x + w - .08, -.015, 1.5, 'n').box('screen', x + .1, -.0205, 1.2, x + w - .1, -.02, 1.48, 'n').box('steel-dark', x + .1, -.018, 1.0, x + w - .1, -.015, 1.08, 'n'); continue
        while z < 1.9:
            h = min(r.choice((.15, .23, .31, .46)), 1.94 - z)
            if h > .08: k.box(mat, x + .005, -.015, z + .004, x + w - .005, 0, z + h - .004, 'n').box('groove', x + w - .06, -.0158, z + h / 2 - .02, x + w - .035, -.015, z + h / 2 + .02, 'n')
            z += h
    return k


def bench(L=1.6, wood='wood-a'):
    k = Kit()
    for i in range(4): k.soft(wood, -L / 2, -.21 + i * .108, .41, L / 2, -.21 + i * .108 + .095, .45, .012, 'x')
    for x in (-L / 2 + .25, L / 2 - .25): k.box('steel-dark', x - .03, -.19, 0, x + .03, .19, .41).box('steel-dark', x - .04, -.2, 0, x + .04, .2, .012, 'b')
    return k


def mirror_panel(w=1.4, h=2.0): return Kit().soft('steel-dark', -w / 2, -.02, .3, w / 2, 0, .3 + h, .01, 'y').quad('mirror', (-w / 2 + .03, -.021, .33), (w / 2 - .03, -.021, .33), (w / 2 - .03, -.021, .27 + h), (-w / 2 + .03, -.021, .27 + h))


def slat_wall(L, h, mats=('wood-a', 'wood-b', 'wood-c')):
    """Upright battens over a dark felt."""
    k = Kit().box('felt', 0, -.012, 0, L, 0, h, 'n'); n = round(L / .055)
    for i in range(n): x = (i + .5) * L / n; k.box(mats[mesh_kit._pick(i, 3, 5) % 3], x - .017, -.045, .01, x + .017, -.012, h, 'nb')
    return k


def notice_board(): return Kit().soft('alu', -.45, -.03, 1.15, .45, 0, 1.85, .012, 'y').box('felt', -.42, -.032, 1.18, .42, -.03, 1.82, 'n').box('plate', -.36, -.034, 1.42, -.15, -.032, 1.72, 'n').box('paper-b', -.1, -.034, 1.36, .11, -.032, 1.66, 'n').box('plate', .16, -.034, 1.5, .37, -.032, 1.79, 'n').box('paper-c', .17, -.034, 1.22, .36, -.032, 1.45, 'n')


def cupboards(n=3, w=.6, h=2.1, mat='cup', signs=True):
    """Doors of the riser cupboards, one per service, louvred top and bottom."""
    k = Kit()
    for i in range(n):
        x = i * w; k.box(mat, x + .004, -.02, .06, x + w - .004, 0, h, 'nb')
        for z in (.12, h - .2):
            for j in range(5): k.box('groove', x + .1, -.0208, z + j * .022, x + w - .1, -.02, z + j * .022 + .010, 'n')
        k.tube('steel', [(x + w - .07, -.02, 1.05), (x + w - .07, -.028, 1.05)], .016, 10)
        if signs:                                       # a yellow triangle with a flash: electricity, by its shape alone
            if i == 0: k['sign-y'].face((x + w / 2 - .07, -.0215, 1.5), (x + w / 2 + .07, -.0215, 1.5), (x + w / 2, -.0215, 1.62)); k['ink'].face((x + w / 2 - .012, -.022, 1.52), (x + w / 2 + .012, -.022, 1.55), (x + w / 2, -.022, 1.59))
            else: k.box('sign-b' if i == 1 else 'plate', x + w / 2 - .06, -.0215, 1.5, x + w / 2 + .06, -.02, 1.58, 'n')
    return k


def extinguisher():
    """6 kg, on its bracket, with the red square over it."""
    k = Kit().lathe('red', [(.07, .0), (.075, .02), (.075, .4), (.055, .46), (.03, .49)], 18, 0, -.1, 'b').lathe('steel-dark', [(.022, .49), (.022, .53)], 10, 0, -.1)
    k.box('steel-dark', -.02, -.17, .53, .02, -.06, .55).box('steel-dark', -.02, -.18, .57, .02, -.05, .585).tube('rubber', [(.02, -.1, .51), (.09, -.12, .45), (.095, -.12, .2)], .009, 6).box('plate', -.05, -.176, .15, .05, -.1755, .3, 'n').box('steel', -.03, -.03, .3, .03, 0, .34)
    out = Kit().merge(k, 0, 0, .75); out.box('red', -.11, -.006, 1.62, .11, 0, 1.84, 'n').box('plate', -.035, -.0065, 1.66, .035, -.006, 1.78, 'n'); return out


def dry_riser():
    """The glazed cupboard of the firemen's pipe."""
    k = Kit().soft('red', -.28, -.04, .9, .28, .1, 1.3, .01, 'y').quad('glass', (-.24, -.041, .94), (.24, -.041, .94), (.24, -.041, 1.26), (-.24, -.041, 1.26))
    for x in (-.1, .1): k.tube('steel', [(x, -.03, 1.08), (x, .05, 1.08)], .04, 14)
    return k.box('plate', -.1, -.042, .955, .1, -.041, 1.0, 'n')


def exit_lamp(d=0, w=.32):
    """Emergency lamp with a green sign: a running way out, drawn with an arrow."""
    k = Kit().soft('plate', -w / 2, -.055, 0, w / 2, 0, .16, .015, 'x').box('exit', -w / 2 + .015, -.0565, .012, w / 2 - .015, -.055, .148, 'n')
    s = 1 if d >= 0 else -1
    q = [(-.03, .055), (.05, .055), (.05, .03), (.11, .08), (.05, .13), (.05, .105), (-.03, .105)]
    k['plate'].face(*[(x * s, -.057, z) for x, z in (q[0], q[1], q[5], q[6])][::s]); k['plate'].face(*[(x * s, -.057, z) for x, z in (q[2], q[3], q[4])][::s])
    return k.box('plate', -.1 * s if s > 0 else .06, -.0575, .04, -.06 * s if s > 0 else .1, -.057, .12, 'n')


def ceiling_lamp(r=.16): return Kit().lathe('light', [(0, -.06), (r * .8, -.055), (r, -.03), (r, 0)], 20).lathe('plate', [(r + .001, -.02), (r + .02, -.02), (r + .02, 0)], 20)


def line_lamp(L=1.2): return Kit().soft('alu', 0, -.04, -.045, L, .04, 0, .01, 'x').box('light', .02, -.03, -.0465, L - .02, .03, -.045, 't')


def light_switch(): return Kit().soft('plate', -.04, -.01, -.04, .04, 0, .04, .006, 'y').box('light-soft', -.02, -.0125, -.02, .02, -.01, .02, 'n')


def floor_number(s, h=.42): return Kit().text('number', s, h, 0, -.004, 0)


def mat_door(n=0): return Kit().box(('felt', 'mat-a', 'mat-b')[n % 3], -.35, -.52, 0, .35, -.04, .014, 'b')


def corridor_plant(n=0):
    k = Kit().soft('plate-2' if n % 2 else 'clay', -.17, -.17, 0, .17, .17, .36, .03); r = random.Random(90 + n)
    for i in range(5): a = r.uniform(0, 6.3); k.tube('bark', [(0, 0, .3), (.09 * math.cos(a), .09 * math.sin(a), .75 + .1 * i)], .008, 5)
    return leaves(k, 0, 0, .95, .3, .42, 70, r, .17)


# ── Basement and shared rooms ─────────────────────────────────────────────────


def car(paint='car-a', kind=0):
    """A parked car of no maker: length along x, 4.2 m, or 3.7 m for the small one."""
    L, H = ((4.2, 1.46), (3.7, 1.5), (4.35, 1.62))[kind % 3]; W = 1.76; k = Kit(); a = L / 2
    low = [(-a, .38), (-a + .06, .22), (a - .08, .2), (a, .36), (a - .02, .62), (a - .16, .78), (a - .95, .93), (-a + .55, .97), (-a + .06, .93), (-a - .02, .7)]
    k.prism(paint, low, 'y', -W / 2, W / 2)
    roof = [(a - 1.05, .92), (a - 1.75, H - .05), (a - 2.0, H), (-a + .95, H), (-a + .55, H - .1), (-a + .15, .95)]
    inset = lambda y, s: [(x, y, z) for x, z in roof]
    g = W / 2 - .06; t = W / 2 - .2
    P = lambda i, s: (roof[i][0], s * (g if roof[i][1] < 1.0 else t), roof[i][1])
    n = len(roof)
    for s in (1, -1): q = [P(i, s) for i in range(n)]; k['car-glass'].face(*(q if s > 0 else q[::-1]))
    for i in range(n - 1):
        m = paint if roof[i][1] >= H - .11 and roof[i + 1][1] >= H - .11 else 'car-glass'; k[m].face(P(i, -1), P(i, 1), P(i + 1, 1), P(i + 1, -1)) if False else k[m].face(P(i, -1), P(i + 1, -1), P(i + 1, 1), P(i, 1)) if False else k[m].face(P(i + 1, -1), P(i, -1), P(i, 1), P(i + 1, 1))
    for s in (1, -1): x = -a + 1.55; k.tube(paint, [(x, s * g, .95), (x - .02, s * t, H - .02)], .035, 6).tube(paint, [(a - 1.08, s * g, .93), (a - 1.9, s * t, H - .02)], .03, 6)
    for x in (-a + .78, a - .82):
        for s in (1, -1):
            k.tube('rubber', [(x, s * (W / 2 - .2), .31), (x, s * (W / 2 + .012), .31)], .31, 20); k.tube('steel-2', [(x, s * (W / 2 + .01), .31), (x, s * (W / 2 + .02), .31)], .2, 14)
    for s in (1, -1): k.box('light-soft', a - .13, s * .62 - .16, .62, a - .02, s * .62 + .16, .73).box('lamp-red', -a - .015, s * .68 - .13, .74, -a + .05, s * .68 + .13, .88)
    return k.box('plate', a - .025, -.26, .36, a + .004, .26, .47).box('plate', -a - .024, -.26, .55, -a, .26, .66)


def bicycle(mat='paint-a'):
    """Wheels at x -0.52 and 0.52, standing up."""
    k = Kit(); r = .33
    for x in (-.52, .52):
        k.tube('rubber', [(x + r * math.cos(2 * PI * i / 20), 0, r + r * math.sin(2 * PI * i / 20)) for i in range(21)], .018, 5, caps=False)
        for i in range(5): c, s = math.cos(i * PI / 5) * r, math.sin(i * PI / 5) * r; k.tube('steel', [(x - c, 0, r - s), (x + c, 0, r + s)], .003, 3, caps=False)
    A, B, C, D, E_ = (-.52, 0, r), (-.08, 0, .28), (-.2, 0, .74), (.36, 0, .72), (.52, 0, r)
    for p, q in ((A, B), (A, C), (B, C), (C, D), (B, D), (D, E_)): k.tube(mat, [p, q], .015, 6)
    k.tube(mat, [D, (.33, 0, .9)], .013, 6).tube('steel-dark', [(.4, -.24, .93), (.33, -.1, .92), (.33, .1, .92), (.4, .24, .93)], .012, 6).tube('steel', [C, (-.23, 0, .86)], .012, 6)
    return k.soft('rubber', -.36, -.07, .86, -.09, .07, .91, .02, 'x').tube('steel-dark', [(-.08, -.03, .28), (-.08, .03, .28)], .09, 14)


def bike_rack(n=5):
    k = Kit()
    for i in range(n): x = i * .75; k.tube('steel', [(x, -.35, 0), (x, -.35, .72), (x, -.28, .8), (x, .28, .8), (x, .35, .72), (x, .35, 0)], .022, 8)
    return k


def wheelie_bin(lid='can-y'):
    k = Kit(); w, d, h = .58, .7, 1.0
    b = [(-w / 2 + .05, -d / 2 + .1), (w / 2 - .05, -d / 2 + .1), (w / 2 - .05, d / 2 - .04), (-w / 2 + .05, d / 2 - .04)]; t = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    for i in range(4): j = (i + 1) % 4; k['can'].face((*b[i], .06), (*b[j], .06), (*t[j], h), (*t[i], h))
    k.prism(lid, [(-d / 2 - .04, h), (-d / 2 - .03, h + .04), (0, h + .09), (d / 2, h + .07), (d / 2, h)], 'x', -w / 2 - .02, w / 2 + .02)
    for x in (-w / 2 + .02, w / 2 - .06): k.tube('rubber', [(x, d / 2 - .06, .1), (x + .04, d / 2 - .06, .1)], .1, 14)
    return k.tube('can', [(-w / 2 + .08, d / 2 + .06, h - .03), (w / 2 - .08, d / 2 + .06, h - .03)], .016, 6)


def pillar(h, w=.4, band=True):
    k = Kit().soft('concrete', -w / 2, -w / 2, 0, w / 2, w / 2, h, .025)
    if band:
        for i in range(4): k.soft('sign-y' if i % 2 == 0 else 'ink', -w / 2 - .004, -w / 2 - .004, .15 + i * .22, w / 2 + .004, w / 2 + .004, .37 + i * .22, .025)
    return k


def bay_lines(w=2.4, d=4.6, n=1, number=None):
    """The two lines and the wheel stop of a bay, and its number: the drive is at y = 0."""
    k = Kit()
    for i in range(n + 1): k.box('line', i * w - .05, 0, 0, i * w + .05, d, .003, 'b')
    for i in range(n): k.prism('rubber', [(d - .55, 0), (d - .52, .1), (d - .43, .1), (d - .4, 0)], 'x', i * w + .4, (i + 1) * w - .4)
    if number is not None:
        for i in range(n): k.text('line', str(number + i), .3, (i + .5) * w, .35, .004, 'up')
    return k


def duct(L, w=.5, h=.3):
    k = Kit().box('galva', 0, -w / 2, 0, L, w / 2, h)
    for i in range(1, max(2, round(L / 1.2))): x = i * L / max(2, round(L / 1.2)); k.box('galva-2', x - .02, -w / 2 - .02, -.02, x + .02, w / 2 + .02, h + .02)
    for i in range(max(1, round(L / 4))): x = (i + .5) * L / max(1, round(L / 4)); k.box('groove', x - .25, -w / 2 - .003, .06, x + .25, w / 2 + .003, h - .06, 'nstb'); k.box('groove', x - .25, -.16, -.004, x + .25, .16, 0, 't')
    return k


def washer(): return Kit().soft('plate', -.3, 0, 0, .3, .6, .85, .02).box('plate-2', -.29, -.004, .72, .29, 0, .84, 'n').tube('steel', [(0, 0, .42), (0, -.025, .42)], .18, 24).tube('car-glass', [(0, -.02, .42), (0, -.03, .42)], .135, 20)


# ── Roof ──────────────────────────────────────────────────────────────────────


def solar_table(n=4, w=1.13, d=1.75, tilt=.35):
    """n modules on one frame, looking at -y."""
    k = Kit(); c, s = math.cos(tilt), math.sin(tilt); L = n * w
    at = lambda x, v, o=0.0: (x, v * c - o * s, .22 + v * s + o * c)
    for i in range(n):
        a, b = i * w + .008, (i + 1) * w - .008
        k['alu'].face(at(a, 0, .035), at(b, 0, .035), at(b, d, .035), at(a, d, .035)); k['plate-2'].face(at(a, d), at(b, d), at(b, 0), at(a, 0))
        for p, q in ((at(a, 0), at(b, 0)), (at(b, 0), at(b, d)), (at(b, d), at(a, d)), (at(a, d), at(a, 0))): u = lambda r: (r[0], r[1] - .035 * s, r[2] + .035 * c); k['alu'].face(p, q, u(q), u(p))
        for x in range(6):
            for y in range(5):
                x0, x1, y0, y1 = a + .02 + x * (w - .056) / 6, a + .02 + (x + 1) * (w - .056) / 6 - .006, .02 + y * (d - .04) / 5, .02 + (y + 1) * (d - .04) / 5 - .006; k['pv'].face(at(x0, y0, .037), at(x1, y0, .037), at(x1, y1, .037), at(x0, y1, .037))
    for x in (.3, L / 2, L - .3): k.tube('galva', [(x, .15 * c, 0), at(x, .15)], .02, 6).tube('galva', [(x, d * c - .15, 0), at(x, d - .15)], .02, 6).box('concrete', x - .15, -.05, 0, x + .15, .35, .1, 'b').box('concrete', x - .15, d * c - .35, 0, x + .15, d * c + .05, .1, 'b')
    return k


def heat_pump():
    k = Kit().soft('plate', -.55, -.2, .12, .55, .2, 1.45, .02)
    for z in (.45, 1.05):
        k['steel-dark'].face(*[(-.1 + .27 * math.cos(2 * PI * i / 20), -.202, z + .27 * math.sin(2 * PI * i / 20)) for i in range(20)])
        for r in (.26, .18, .1): k.tube('plate-2', [(-.1 + r * math.cos(2 * PI * i / 14), -.21, z + r * math.sin(2 * PI * i / 14)) for i in range(15)], .006, 4, caps=False)
    for x in (-.45, .45): k.box('rubber', x - .06, -.25, 0, x + .06, .25, .12)
    return k


def shunt(n=2, h=1.2):
    """Brick stack of the kitchens and bathrooms, with its slab hat."""
    k = Kit(); w = .4 * n; k.box('stucco-2', -w / 2, -.25, 0, w / 2, .25, h, 'b').box('sill', -w / 2 - .08, -.33, h + .2, w / 2 + .08, .33, h + .27)
    for i in range(n + 1):
        for y in (-.2, .2): x = -w / 2 + .06 + (w - .12) * i / n; k.box('stucco-2', x - .05, y - .05, h, x + .05, y + .05, h + .2, 'tb')
    return k.box('ink', -w / 2 + .05, -.2, h, w / 2 - .05, .2, h + .003, 'b')


def clothes_lines(L=4.0, W=1.8, seed=3):
    k = Kit()
    for x in (0, L): k.tube('galva', [(x, 0, 0), (x, 0, 1.85)], .024, 8).tube('galva', [(x, -W / 2, 1.85), (x, W / 2, 1.85)], .018, 8)
    ys = [-W / 2 + .1 + i * (W - .2) / 3 for i in range(4)]
    for y in ys: k.tube('plate', [(0, y, 1.85), (L / 2, y, 1.8), (L, y, 1.85)], .003, 3, caps=False)
    return cloth(k, random.Random(seed), .3, L - .4, ys[::2], 1.82)


def aerial():
    k = Kit().tube('galva', [(0, 0, 0), (0, 0, 3.2)], .022, 8)
    for z, n in ((3.0, 9), (2.5, 6)):
        k.tube('alu', [(-.6, 0, z), (.6, 0, z)], .01, 5)
        for i in range(n): x = -.55 + 1.1 * i / (n - 1); l = .28 - .012 * i; k.tube('alu', [(x, -l, z), (x, l, z)], .005, 4)
    return k


# ── Inside a flat ─────────────────────────────────────────────────────────────


def flat_inside(w, d, beds=1, n=0, H=2.6, floor_mats=('oak-a', 'oak-b', 'oak-c'), jp=False, corner=False):
    """The inside of a flat w x d: its door at the middle of y = 0 (`corner`: at its right end), windows on y = d. Walls, floors, kitchen, bathroom, some furniture."""
    k = Kit(); t = .1; r = random.Random(n); P = 'plaster-in'
    bw, bd = 1.75, 2.35; hall = w / 2 + .75               # bathroom left of the hall, kitchen right of it
    floor(k, floor_mats, 0, 0, w, d, 1.25, .2, .012, [(0, 0, bw, bd)], .003, .5, n + 3); floor(k, ('bath-a', 'bath-b'), 0, 0, bw, bd, .3, .3, .012, (), .004)
    wall_y(k, 'bath-c', P, 'door-white', 0, bd, 0, H, t, [(1.4, 0, 2.15, 2.05)], bw); wall(k, 'bath-c', P, None, 0, bw + t, 0, H, t, y=bd)
    if beds == 1: sx = w * .52
    else: sx = w * (.36 if beds == 2 else .3)
    # Bedrooms on the facade, each with its door to the hall.
    xs = [0, sx] if beds == 1 else [0, sx, sx * 2]
    dy = max(bd + t + .02, d - 3.5)
    if xs[-1] > .5 and d - bd > 2:
        wall(k, P, P, 'door-white', 0, xs[-1], 0, H, t, [(xs[i + 1] - 1.0, 0, xs[i + 1] - .25, 2.05) for i in range(len(xs) - 1)], dy)
        for x in xs[1:]: wall_y(k, P, P, None, dy, d, 0, H, t, x=x - t)
    for i in range(len(xs) - 1):                          # a bed, its table, a wardrobe
        a, b = xs[i], xs[i + 1] - t; c = (a + b) / 2 - .1; bw2 = 1.4 if i == 0 else .9
        if jp and i == 0:
            floor(k, ('tatami', 'tatami-2'), a, dy + t, b, d, .9, 1.8, .03, (), .012, .5); k.soft('cloth-a', c - .5, d - 2.3, .03, c + .5, d - .4, .13, .03); continue
        k.soft('wood-a', c - bw2 / 2, d - 2.35, .1, c + bw2 / 2, d - .4, .3, .02).soft(('cloth-a', 'cloth-b', 'cloth-c')[(n + i) % 3], c - bw2 / 2 + .02, d - 2.33, .3, c + bw2 / 2 - .02, d - .42, .5, .05).soft('plate', c - bw2 / 2 + .1, d - 2.3, .5, c + bw2 / 2 - .1, d - 1.95, .6, .05)
        k.soft('door-white', b - .62, dy + t + .02, 0, b - .02, min(dy + 1.6, d - .4), 2.2, .01)
    x0 = xs[-1]                                           # the living room beside them
    m = (x0 + w) / 2
    k.soft(('sofa-a', 'sofa-b', 'sofa-c')[n % 3], w - .95, d - 2.7, .08, w - .06, d - .7, .42, .06).soft(('sofa-a', 'sofa-b', 'sofa-c')[n % 3], w - .28, d - 2.7, .42, w - .06, d - .7, .8, .05).soft('wood-b', x0 + .08, d - 2.4, 0, x0 + .48, d - .9, .42, .01).box('car-glass', x0 + .1, d - 2.25, .55, x0 + .15, d - 1.05, 1.2)
    k.box(('mat-a', 'mat-b', 'felt')[n % 3], m - .75, d - 2.4, .012, m + .55, d - 1.0, .02, 'b').lathe('wood-a', [(.38, .36), (.38, .39)], 20, m - .1, d - 1.7, 'tb').lathe('steel-dark', [(.2, .0), (.02, .02), (.02, .36)], 14, m - .1, d - 1.7)
    # Kitchen along the right wall: base units, worktop, sink, hob, wall units, fridge.
    kl = min(3.0, d - 3.3) - (.6 if corner else 0); y0 = .75 + (1.2 if corner else 0)
    k.box('kitchen', w - .6, y0, .1, w - .02, y0 + kl, .86, 'be').box('worktop', w - .63, y0, .86, w - .02, y0 + kl, .9).box('kitchen', w - .36, y0, 1.45, w - .02, y0 + kl - .1, 2.15, 'e').box('bath-c', w - .025, y0, .9, w - .02, y0 + kl, 1.45, 'e').soft('steel-2', w - .64, y0 - .64, 0, w - .02, y0 - .02, 1.95, .02)
    for i in range(max(1, round(kl / .6))): y = y0 + (i + 1) * .6; k.box('groove', w - .6015, y - .003, .12, w - .6, y + .003, .84, 'e').box('groove', w - .3615, y - .003, 1.46, w - .36, y + .003, 2.14, 'e')
    k.box('ink', w - .55, y0 + .3, .901, w - .1, y0 + .88, .905, 'b').box('steel-2', w - .5, y0 + 1.3, .9, w - .12, y0 + 1.75, .904, 'b').tube('steel', [(w - .1, y0 + 1.5, .9), (w - .1, y0 + 1.5, 1.15), (w - .28, y0 + 1.5, 1.15)], .012, 6)
    tx = x0 + (w - .7 - x0) * .5 if beds > 1 else w * .7
    if d > 6: k.soft('wood-c', tx - .4, bd + .3, .7, tx + .4, bd + 1.5, .74, .02); [k.tube('wood-c', [(tx + a, bd + b, 0), (tx + a, bd + b, .7)], .025, 6) for a in (-.33, .33) for b in (.4, 1.4)]; [k.merge(chair(), tx + s * .62, bd + .9 + o, 0, -s * PI / 2) for s in (-1, 1) for o in (-.3, .3)]
    # Bathroom: shower tray and screen, basin, toilet, mirror.
    k.box('plate', .02, .02, .0, .95, 1.0, .05, 'b').box('glass-guard', .95, .02, .05, .958, 1.0, 1.95, 'b').soft('plate', .02, 1.1, .1, .42, 1.5, .4, .05).soft('plate', .02, 1.12, .4, .2, 1.48, .78, .04).soft('wood-a', .02, 1.68, .35, .48, 2.3, .78, .02).soft('plate', .02, 1.66, .78, .5, 2.32, .88, .03).quad('mirror', (.012, 2.3, 1.1), (.012, 1.7, 1.1), (.012, 1.7, 1.9), (.012, 2.3, 1.9))
    return k


# ── Shared land ───────────────────────────────────────────────────────────────


def tree(n=0, h=6.0, r=1.9):
    """A garden tree: trunk, forks, and crowns of leaf cards round each."""
    q = random.Random(300 + n); k = Kit(); z = h * .38
    k.tube('bark', [(0, 0, 0), (.03, .02, z * .5), (.0, .05, z)], .1, 8)
    for i in range(6):
        a = i * PI / 3 + q.uniform(-.3, .3); e = (r * .55 * math.cos(a), r * .55 * math.sin(a), h * q.uniform(.6, .8)); k.tube('bark', [(0, .05, z), (e[0] * .5, e[1] * .5, (z + e[2]) / 2 + .1), e], .045, 5, caps=False)
        leaves(k, e[0], e[1], e[2], r * .55, h * .16, 60, q, .34)
    return leaves(k, 0, 0, h * .86, r * .7, h * .16, 80, q, .34)


def hedge(L=2.0, h=1.1, w=.55, seed=1):
    r = random.Random(seed); k = Kit().box('leaf-c', 0, -w / 2 + .1, 0, L, w / 2 - .1, h - .1, 'b'); n = round(L * 70)
    for i in range(n):
        s = r.choice('snt'); x = r.uniform(0, L); z = r.uniform(.05, h); y = r.uniform(-w / 2, w / 2); q = r.uniform(.1, .17); a = r.uniform(-.6, .6); m = k[('leaf-a', 'leaf-b', 'leaf-b', 'leaf-c')[r.randint(0, 3)]]
        if s == 't': z = h + r.uniform(-.08, .03); m.face((x - q, y - q * .7, z), (x + q * .8, y - q * .5, z + .02), (x + q, y + q * .6, z - .02), (x - q * .7, y + q * .8, z + .01))
        else:
            y = -w / 2 if s == 's' else w / 2; o = r.uniform(-.05, .03) * (1 if s == 's' else -1); c = [(x - q, y + o, z - q * .7), (x + q * .8, y + o + .02, z - q * .5), (x + q, y + o, z + q * .6), (x - q * .7, y + o - .02, z + q * .8)]; m.face(*(c if s == 's' else c[::-1]))
    return k


def shrub(n=0):
    r = random.Random(500 + n); k = Kit(); return leaves(k, 0, 0, .35, .5, .42, 90, r, .17, (('leaf-a', 'leaf-b', 'leaf-c'), ('leaf-d', 'leaf-a', 'leaf-c'), ('flower', 'leaf-b', 'leaf-c'))[n % 3])


def path_light(): return Kit().tube('steel-dark', [(0, 0, 0), (0, 0, .82)], .045, 12).lathe('light', [(.044, .82), (.044, .93)], 12).lathe('steel-dark', [(.06, .93), (.06, .96), (0, .97)], 14).box('steel-dark', -.08, -.08, 0, .08, .08, .012, 'b')


def lamp_post(h=3.6): return Kit().tube('steel-dark', [(0, 0, 0), (0, 0, h)], .045, 12).lathe('steel-dark', [(.11, 0), (.11, .02), (.05, .06)], 14).lathe('light', [(.05, h - .02), (.2, h + .04), (.2, h + .06)], 20).lathe('steel-dark', [(.21, h + .06), (.22, h + .09), (.05, h + .13), (0, h + .13)], 20)


def litter_bin(): return Kit().lathe('steel-dark', [(.19, .06), (.2, .74), (.2, .78), (.17, .78), (.17, .5)], 20, cap='b').lathe('steel-dark', [(.12, 0), (.12, .06)], 14)
