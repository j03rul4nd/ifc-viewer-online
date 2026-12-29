"""Pieces of a house on a slope: walls with sloping tops, tile roofs, stairs that follow the hill, stone walls, a small pool.

Metres; each function gives a `Kit`. Sizes are usual ones, no maker's product is copied.
"""
import math
import random

import housing_kit as H
from mesh_kit import Kit
from road_kit import masonry

PI = math.pi
RISE = .1667                                                 # of the steps outside, set by the total drop
STONES = ('stone-a', 'stone-b', 'stone-c', 'stone-d')


def _tris(shape):
    from shapely import constrained_delaunay_triangles
    from shapely.geometry.polygon import orient
    for g in getattr(shape, 'geoms', [shape]):
        if g.geom_type != 'Polygon' or g.area < 1e-5: continue
        for t in constrained_delaunay_triangles(g).geoms: yield list(orient(t).exterior.coords)[:3]


def panel(outline, holes, t, out, inn, rev):
    """An upright wall drawn on its outer face: outline and holes in (x, z), seen from -y; `t` thick towards +y."""
    from shapely.geometry import Polygon, box
    from shapely.geometry.polygon import orient
    k = Kit(); p = Polygon(outline)
    for h in holes: p = p.difference(box(*h))
    for q in _tris(p):
        k[out].face(*[(x, 0, z) for x, z in q]); k[inn].face(*[(x, t, z) for x, z in q[::-1]])
    for g in getattr(p, 'geoms', [p]):
        g = orient(g)
        for i, r in enumerate([g.exterior, *g.interiors]):
            c = list(r.coords)
            for a, b in zip(c, c[1:]): k[rev if i else out].face((a[0], t, a[1]), (b[0], t, b[1]), (b[0], 0, b[1]), (a[0], 0, a[1]))
    return k


def no_slivers(k, h=2e-4):
    """Without the triangles thinner than the grid of the points: they have no side to face, and a renderer gives them any."""
    for me in k.m.values():
        def height(f):
            a, b, c = (me.v[i] for i in f); L = max(math.dist(a, b), math.dist(b, c), math.dist(c, a)); u, w = ([q[i] - a[i] for i in range(3)] for q in (b, c))
            return math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / L if L else 0
        me.f = [f for f in me.f if height(f) > h]
    return k


def dressed(outline, holes, t, seed=1, course=.22, block=.46):
    """The same wall faced with rough stone."""
    from shapely.affinity import translate
    from shapely.geometry import Polygon, box
    from shapely.ops import unary_union
    k = panel(outline, holes, t, 'mortar', 'plaster-in', 'stone-b'); P = Polygon(outline); x0, z0, x1, z1 = P.bounds
    cut = translate(unary_union([box(x0 - 1, z0 - 1, x1 + 1, z1 + 1).difference(P), *[box(*h) for h in holes]]), -x0)   # the stones count from the end of the wall
    return masonry(k, x1 - x0, lambda u: z0, lambda u: z1, lambda u, z, o: (x0 + u, -o, z), STONES, 'mortar', course, block, .03, seed, cut.buffer(0) if not cut.is_empty else None, back=False)


def stone_wall(L, foot, top, t=.35, seed=1, course=.23, block=.5, cope=.06, both=False):
    """A garden wall along x, its face at y = 0 looking at -y. `foot`, `top`: heights at a length. A coping on it, concrete behind."""
    k = Kit(); n = max(2, math.ceil(L / 1.0)); us = [L * i / n for i in range(n + 1)]
    masonry(k, L, foot, top, lambda u, z, o: (u, -o, z), STONES, 'mortar', course, block, .04, seed)
    if both: masonry(k, L, lambda u: foot(L - u), lambda u: top(L - u), lambda u, z, o: (L - u, t + o, z), STONES, 'mortar', course, block, .04, seed + 5)
    for a, b in zip(us, us[1:]):
        if not both: k['concrete'].face((b, t, foot(b)), (a, t, foot(a)), (a, t, top(a)), (b, t, top(b)))
        k['concrete'].face((a, t, foot(a)), (b, t, foot(b)), (b, 0, foot(b)), (a, 0, foot(a)))
        c = lambda u, y, d: (u, y, top(u) + d)
        k['cope'].face(c(a, -.07, cope), c(b, -.07, cope), c(b, t + .04, cope), c(a, t + .04, cope)); k['cope'].face(c(a, -.07, 0), c(b, -.07, 0), c(b, -.07, cope), c(a, -.07, cope)); k['cope'].face(c(b, t + .04, 0), c(a, t + .04, 0), c(a, t + .04, cope), c(b, t + .04, cope)); k['cope'].face(c(b, -.07, 0), c(a, -.07, 0), c(a, t + .04, 0), c(b, t + .04, 0))
    for u, s in ((0, 1), (L, -1)):
        q = [(u, t, foot(u)), (u, 0, foot(u)), (u, 0, top(u)), (u, t, top(u))]; k['stone-b'].face(*(q if s > 0 else q[::-1]))
        q = [(u, t + .04, top(u)), (u, -.07, top(u)), (u, -.07, top(u) + cope), (u, t + .04, top(u) + cope)]; k['cope'].face(*(q if s > 0 else q[::-1]))
    return k


# ── Roofs ─────────────────────────────────────────────────────────────────────


def tile_strip(run, pitch, w=.25, seed=0):
    """One row of curved clay tiles up a slope along +y: channel below, cover above, each lapped over the next one down."""
    k = Kit(); L = run * math.hypot(1, pitch); n = max(1, round(L / .36)); d = L / n; c, s = 1 / math.hypot(1, pitch), pitch / math.hypot(1, pitch); r = random.Random(seed)
    at = lambda x, l, h: (x, l * c - h * s, l * s + h * c)
    for i in range(n):
        a, b = i * d - .03, (i + 1) * d; m = ('tile-a', 'tile-b2', 'tile-a', 'tile-c')[r.randint(0, 3)]
        for x0, R0, R1, up, h0, h1 in ((w / 2, .088, .074, 1, .062, .038), (0, .074, .086, -1, .075, .062)):
            N = 5 if up > 0 else 3; ang = [PI * j / N for j in range(N + 1)]
            A = [(x0 + R0 * math.cos(q), a, h0 + up * R0 * math.sin(q) * .8) for q in ang]; B = [(x0 + R1 * math.cos(q), b, h1 + up * R1 * math.sin(q) * .8) for q in ang]
            for j in range(N):
                q = [at(*A[j]), at(*B[j]), at(*B[j + 1]), at(*A[j + 1])]; k[m].face(*(q[::-1] if up > 0 else q))
            if up > 0:                                          # the rim one sees from below, with its thickness
                inner = lambda p: (p[0] + (x0 - p[0]) * .16, a, h0 + (p[2] - h0) * .84)
                for p, q in zip(A, A[1:]): k['tile-d'].face(at(*q), at(*inner(q)), at(*inner(p)), at(*p))
    return k


def shed(x0, x1, y0, z0, run, pitch, t=.26, joists=True, over=.9):
    """A roof plane rising towards -y from its low edge at (y0, z0 underside): insulated deck, boarded soffit, rafter tails, fascias."""
    k = Kit(); z = lambda y: z0 + (y0 - y) * pitch; y1 = y0 - run
    k.prism('roof-deck', [(y0, z(y0) + .05), (y1 + .03, z(y1) + .05), (y1 + .03, z(y1) + t), (y0, z(y0) + t)], 'x', x0 + .03, x1 - .03)
    n = round((x1 - x0) / .16)                                  # the soffit, board by board
    for i in range(n): a, b = x0 + (x1 - x0) * i / n + .003, x0 + (x1 - x0) * (i + 1) / n - .003; k[('timber', 'timber-2', 'timber-3')[(i * 7 + i // 3) % 3]].face((a, y1, z(y1) + .045), (a, y0, z(y0) + .045), (b, y0, z(y0) + .045), (b, y1, z(y1) + .045))
    k.prism('timber-2', [(y1, z(y1) + .02), (y1 + .04, z(y1) + .02), (y1 + .04, z(y1) + t + .03), (y1, z(y1) + t + .03)], 'x', x0, x1)
    for a in (x0, x1 - .04): k.prism('timber-2', [(y0, z(y0) + .02), (y1, z(y1) + .02), (y1, z(y1) + t + .03), (y0, z(y0) + t + .03)], 'x', a, a + .04)
    if joists:
        m = round((x1 - x0) / .75)
        for i in range(m + 1): x = x0 + .1 + (x1 - x0 - .2) * i / m; k.prism('timber', [(y1 + .1, z(y1) - .02), (y1 + .1, z(y1) + .045), (y1 + over, z(y1 + over) + .045), (y1 + over, z(y1 + over) - .09)], 'x', x - .04, x + .04)
    return k


def grating(L, w):
    """Galvanised planks across a gap, w wide along y, with slots for the air."""
    k = Kit(); n = round(L / .24)
    for i in range(n):
        x0, x1 = L * i / n, L * (i + 1) / n - .006; k.box('galva', x0, 0, -.05, x1, w, 0)
        for j in range(6):
            for u in (.055, .115, .175): k['groove'].face((x0 + u, .06 + j * .12, .001), (x0 + u + .016, .06 + j * .12, .001), (x0 + u + .016, .14 + j * .12, .001), (x0 + u, .14 + j * .12, .001))
    return k


# ── Stairs outside ────────────────────────────────────────────────────────────


def hill_stair(prof, w, foot, seed=1):
    """Steps down along -y from (0, 0): `prof` = [(risers, going, landing after)], heights from z = 0. A solid stair on stone cheeks that go down to `foot(y)`."""
    k = Kit(); y, z = 0.0, 0.0; tops = []
    rise = RISE
    for n, g, land in prof:
        for i in range(n):
            z -= rise; d = g if i < n - 1 else max(g, land); tops.append((y, y - d, z)); y -= d
    for a, b, z in tops:
        k.soft('step', -.0, b - .025, z - .05, w, a, z, .008, 'x'); k.box('step-2', .02, b, z - .22, w - .02, b + .01, z - .05, 'tb')
    for a, b, z in tops:                                       # the solid under them, step by step
        fa, fb = (min(foot(y_), z - .3) for y_ in (a, b)); k.prism('concrete', [(a, z - .05), (b, z - .05), (b, fb), (a, fa)], 'x', .02, w - .02)
    return k, tops


def rail_along(tops, x, h=.95, mat='paint-dark'):
    """A handrail over the steps, on posts."""
    k = Kit(); p = [(x, tops[0][0] + .1, h)] + [(x, a - .1, z + h) for a, b, z in tops[::3]] + [(x, tops[-1][1] + .1, tops[-1][2] + h)]
    k.tube(mat, p, .02, 8)
    for a, b, z in tops[::4] + tops[-1:]: k.tube(mat, [(x, (a + b) / 2, z - .02), (x, (a + b) / 2, z + h)], .013, 6)
    k.tube(mat, [(q[0], q[1], q[2] - .45) for q in p], .009, 6)
    return k


# ── Water ─────────────────────────────────────────────────────────────────────


def pool(L, W, depth, t=.2):
    """A small rectangular pool, inside L x W, water level just under a flat coping; its shell stands on its own floor."""
    D = -depth; m = Kit(); g = ('gres-1', 'gres-2')
    H.floor(m, g, 0, 0, L, W, .5, .5, D + .001, (), .006)
    for ln, x, y, yaw in ((L, L, 0, PI), (L, 0, W, 0), (W, 0, 0, PI / 2), (W, L, W, -PI / 2)):
        q = H.clad(Kit(), g, 0, ln, D, -.03, .5, .25, (), 0, .006); m.merge(q, x, y, 0, yaw)
    k = Kit().merge(m)
    k.box('concrete', -t, -t, D - t, L + t, 0, -.05, 't').box('concrete', -t, W, D - t, L + t, W + t, -.05, 't').box('concrete', -t, 0, D - t, 0, W, -.05, 't').box('concrete', L, 0, D - t, L + t, W, -.05, 't').box('concrete', 0, 0, D - t, L, W, D, 't')
    for a, b, c, d in ((-.35, -.35, L + .35, 0), (-.35, W, L + .35, W + .35), (-.35, 0, 0, W), (L, 0, L + .35, W)):
        n = max(1, round(max(c - a, d - b) / .6))
        for i in range(n): k.soft('cope', *((a + (c - a) * i / n + .003, b, -.05, a + (c - a) * (i + 1) / n - .003, d) if c - a > d - b else (a, b + (d - b) * i / n + .003, -.05, c, b + (d - b) * (i + 1) / n - .003)), .012, .008)
    return k, Kit().quad('water', (0, 0, -.1), (L, 0, -.1), (L, W, -.1), (0, W, -.1))


# ── Plants ────────────────────────────────────────────────────────────────────


def olive(n=0, h=3.6):
    r = random.Random(900 + n); k = Kit(); z = h * .34
    for q in range(3): a = q * 2.1 + r.uniform(-.3, .3); e = (.75 * math.cos(a), .75 * math.sin(a), h * .66); k.tube('bark', [(.05 * math.cos(a), .05 * math.sin(a), 0), (.12 * math.cos(a), .1 * math.sin(a), z * .6), (.35 * math.cos(a), .35 * math.sin(a), z * 1.25), e], .085, 7, caps=False); H.leaves(k, *e, 1.0, h * .2, 210, r, .15, ('leaf-o', 'leaf-o2', 'leaf-c2'))
    return H.leaves(k, 0, 0, h * .78, 1.0, h * .2, 200, r, .15, ('leaf-o', 'leaf-o2', 'leaf-c2'))


def cypress(n=0, h=6.0):
    r = random.Random(950 + n); k = Kit().tube('bark', [(0, 0, 0), (0, 0, h * .3)], .07, 7)
    for i in range(11): t = i / 10; H.leaves(k, 0, 0, .5 + t * (h - .7), .46 * math.sin(PI * min(1, .25 + .75 * (1 - t))) ** .8 + .04, h * .075, 70, r, .16, ('leaf-y', 'leaf-y2', 'leaf-c2'))
    return k


def lavender(n=0):
    r = random.Random(980 + n); k = Kit(); H.leaves(k, 0, 0, .2, .3, .2, 46, r, .12, ('leaf-o', 'leaf-o2', 'leaf-c2'))
    for i in range(34): a, q = r.uniform(0, 2 * PI), r.uniform(.05, .3); x, y = q * math.cos(a), q * math.sin(a); z = r.uniform(.46, .62); k.tube('lavender', [(x * 1.2, y * 1.2, z - .16), (x * 1.32, y * 1.32, z)], .017, 4)
    return k


def climber(L, seed=1, mats=('bougain', 'leaf-a', 'leaf-c')):
    """Bougainvillea along x over an edge: a mat on top and tails hanging at -y."""
    r = random.Random(seed); k = Kit()
    for i in range(max(2, round(L / .55))): x = (i + .5) * .55; H.leaves(k, x, 0, .1, .42, .2, 60, r, .13, mats); H.leaves(k, x + r.uniform(-.2, .2), -.12, -.3 - r.uniform(0, .45), .3, .4, 42, r, .12, mats)
    return k
