"""The land four blocks share in Las Tablas (Madrid): pool, paddle courts, playground, gym, pergola, paths, gatehouse and fence.

The pool and the two courts lie on the outlines OpenStreetMap has for them; the levels, the
planting and everything else are invented, with sizes that are usual in Madrid (a fence of
1.2 m round the pool, a shallow end of 0.3 m, courts of 10 x 20 m with 3 m of glass).

Frame: that of build-housing's corridor block, x along its street front, y into the estate;
z = 0 is the ground floor of that block, and the land falls three metres to the far end.
"""
import math
import random

import housing_kit as H
from housing_house import House, plot
from housing_kit import floor, plate, wall
from housing_plans import GROUND
from mesh_kit import Kit, _ears

PI = math.pi
GARDEN = {
    'pave-1': ('Concrete pavers', 'Concrete', (.66, .63, .57), 0), 'pave-2': ('Concrete pavers, light', 'Concrete', (.70, .67, .61), 0), 'pave-3': ('Concrete pavers, dark', 'Concrete', (.61, .58, .53), 0), 'kerb': ('Kerb', 'Concrete', (.72, .70, .66), 0),
    'deck-1': ('Pool paving', 'Ceramic', (.78, .72, .62), 0), 'deck-2': ('Pool paving, light', 'Ceramic', (.81, .75, .66), 0), 'coping-p': ('Pool coping', 'Stone', (.86, .83, .76), 0), 'gres-1': ('Pool mosaic', 'Ceramic', (.42, .68, .76), 0), 'gres-2': ('Pool mosaic, light', 'Ceramic', (.52, .76, .82), 0), 'gres-3': ('Pool mosaic, dark', 'Ceramic', (.10, .30, .48), 0), 'water': ('Pool water', 'Water', (.30, .66, .76), .55),
    'grass-1': ('Lawn', 'Plant', (.35, .47, .22), 0), 'grass-2': ('Lawn, light', 'Plant', (.38, .50, .25), 0), 'grass-3': ('Lawn, dry', 'Plant', (.43, .50, .27), 0), 'leaf-d': ('Leaves, grey', 'Plant', (.46, .54, .42), 0), 'flower': ('Flowers', 'Plant', (.66, .30, .46), 0), 'mulch': ('Bark mulch', 'Wood', (.33, .24, .17), 0),
    'turf': ('Court turf, blue', 'Synthetic turf', (.12, .31, .52), 0), 'turf-2': ('Court turf, seam', 'Synthetic turf', (.13, .33, .55), 0), 'net': ('Net', 'Textile', (.10, .11, .12), .35), 'mesh': ('Welded mesh', 'Steel', (.16, .22, .20), 0),
    'epdm-1': ('Play floor, sand', 'Rubber', (.76, .63, .43), 0), 'epdm-2': ('Play floor, green', 'Rubber', (.38, .55, .36), 0), 'epdm-3': ('Play floor, blue', 'Rubber', (.29, .48, .60), 0), 'play-r': ('Play equipment, red', 'Steel', (.72, .20, .14), 0), 'play-y': ('Play equipment, yellow', 'Steel', (.90, .68, .14), 0), 'hpl': ('Play panel, green', 'HPL', (.36, .58, .30), 0),
    'brick-g': ('Garden brick', 'Brick', (.58, .42, .33), 0), 'brick-g2': ('Garden brick, light', 'Brick', (.63, .47, .37), 0), 'red-white': ('Barrier red', 'Steel', (.72, .12, .10), 0), 'canvas': ('Parasol cloth', 'Textile', (.88, .82, .70), 0),
}
POOL = [(37.38, 49.55), (36.84, 53.03), (39.14, 55.58), (42.12, 55.52), (45.42, 53.9), (45.58, 50.67), (43.45, 48.44), (41.86, 45.62), (42.75, 42.6), (44.67, 40.82), (45.2, 38.37), (43.49, 36.68), (41.32, 36.71), (39.02, 38.91), (37.67, 39.07), (34.8, 36.8), (32.45, 36.34), (29.52, 37.37), (28.33, 39.37), (28.28, 41.46), (29.63, 44.21), (32.14, 44.65), (35.07, 45.16), (37.09, 46.99)]
Z1, Z2, Z3 = -.45, -1.25, -2.05                             # by the houses, round the pool, by the courts


def smooth(ring, n=2):
    """Corners cut, twice: a mapped outline has a point every few metres and a pool has none."""
    for _ in range(n): ring = [q for a, b in zip(ring, ring[1:] + ring[:1]) for q in ((a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75))]
    return ring


def ccw(r): return r if sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(r, r[1:] + r[:1])) > 0 else r[::-1]


def grow(ring, d):
    """The ring moved outwards by d (inwards when negative); counter-clockwise in, counter-clockwise out."""
    out = []
    for a, b, c in zip(ring[-1:] + ring[:-1], ring, ring[1:] + ring[:1]):
        n = lambda p, q: ((q[1] - p[1]) / math.dist(p, q), (p[0] - q[0]) / math.dist(p, q)); u, v = n(a, b), n(b, c); m = (u[0] + v[0], u[1] + v[1]); L = m[0] ** 2 + m[1] ** 2 or 1; s = min(2 * d / L, 2 * abs(d)) if d > 0 else max(2 * d / L, -2 * abs(d)); out.append((b[0] + m[0] * s, b[1] + m[1] * s))
    return out


def clip_out(poly, ring):
    """Convex tile minus a ring, by triangles of what shapely leaves."""
    from shapely.geometry import Polygon
    from shapely import constrained_delaunay_triangles
    g = Polygon(poly).difference(Polygon(ring)); out = []
    for p in getattr(g, 'geoms', [g]):
        if p.is_empty or p.area < 1e-4 or p.geom_type != 'Polygon': continue
        for t in constrained_delaunay_triangles(p).geoms: out.append(ccw([(round(x, 3), round(y, 3)) for x, y in t.exterior.coords[:3]]))
    return out


def paving(k, mats, x0, y0, x1, y1, d, z, rings=(), seed=1, gap=.006, dy=None):
    """Slabs laid in a rectangle, cut round every ring that touches them."""
    nx, ny = max(1, round((x1 - x0) / d)), max(1, round((y1 - y0) / (dy or d))); sx, sy = (x1 - x0) / nx, (y1 - y0) / ny; g = gap / 2
    boxes = [(min(p[0] for p in r), min(p[1] for p in r), max(p[0] for p in r), max(p[1] for p in r)) for r in rings]
    from shapely.geometry import Polygon
    solid = [Polygon(r) for r in rings]
    for j in range(ny):
        for i in range(nx):
            q = [(x0 + i * sx + g, y0 + j * sy + g), (x0 + (i + 1) * sx - g, y0 + j * sy + g), (x0 + (i + 1) * sx - g, y0 + (j + 1) * sy - g), (x0 + i * sx + g, y0 + (j + 1) * sy - g)]
            m = k[mats[H.mesh_kit._pick(i, j, seed) % len(mats)]]; parts = [q]
            for r, b, s in zip(rings, boxes, solid):
                if q[2][0] < b[0] or q[0][0] > b[2] or q[2][1] < b[1] or q[0][1] > b[3]: continue
                if parts and parts[0] is q:
                    if s.contains(Polygon(q)): parts = []; break
                    if not s.intersects(Polygon(q)): continue
                parts = [t for p in parts for t in clip_out(p, r)]
            for p in parts: m.face(*[(x, y, z) for x, y in p])
    return k


def ring_face(k, mat, ring, z, up=True):
    r = ccw(ring)
    for t in _ears(r): k[mat].face(*[(*r[i], z) for i in (t if up else t[::-1])])
    return k


def band(k, mat, a, b, z):
    """The strip between two rings with the same number of corners, the outer one first."""
    n = len(a)
    for i in range(n): j = (i + 1) % n; k[mat].face((*a[i], z), (*a[j], z), (*b[j], z), (*b[i], z))
    return k


def pool_depth(p):
    """Shallow at the west lobe, deep to the east: a floor that slopes 8 %."""
    return min(1.75, max(.55, .55 + (p[0] - 30.5) * .1))


def pool():
    r = ccw(smooth(POOL)); k = Kit(); z = Z2; n = len(r); wl = z - .06
    band(k, 'coping-p', grow(r, .34), r, z + .045); o = grow(r, .34)
    for i in range(n):
        j = (i + 1) % n; a, b = r[i], r[j]
        k['coping-p'].face((*o[i], z - .02), (*o[j], z - .02), (*o[j], z + .045), (*o[i], z + .045)); k['coping-p'].face((*b, z - .0), (*a, z - .0), (*a, z + .045), (*b, z + .045))
        da, db = wl - pool_depth(a), wl - pool_depth(b)
        k['gres-3'].face((*b, wl - .16), (*a, wl - .16), (*a, z), (*b, z)); k['gres-1'].face((*b, db), (*a, da), (*a, wl - .16), (*b, wl - .16))
    from shapely.geometry import Polygon, box
    from shapely import constrained_delaunay_triangles
    P = Polygon(r); x0, y0, x1, y1 = P.bounds; s = .8                 # its floor in panels of mosaic, so the slope shows
    for i in range(int((x1 - x0) / s) + 1):
        for j in range(int((y1 - y0) / s) + 1):
            g = P.intersection(box(x0 + i * s, y0 + j * s, x0 + (i + 1) * s, y0 + (j + 1) * s))
            for q in getattr(g, 'geoms', [g]):
                if q.geom_type != 'Polygon' or q.area < 1e-3: continue
                for t in constrained_delaunay_triangles(q).geoms: k[('gres-1', 'gres-2')[H.mesh_kit._pick(i, j, 4) % 2]].face(*[(x, y, wl - pool_depth((x, y))) for x, y in ccw(list(t.exterior.coords[:3]))])
    return k, ring_face(Kit(), 'water', r, wl)


def ladder():
    """Two rails over the coping, four treads under it: the water is at +y."""
    k = Kit()
    for x in (-.25, .25): k.tube('steel', [(x, -.45, 0), (x, -.45, .62), (x, -.36, .74), (x, -.12, .74), (x, .06, .6), (x, .1, .3), (x, .1, -1.1)], .021, 10)
    for i in range(4): k.box('steel-2', -.24, .06, -.32 - i * .24, .24, .14, -.29 - i * .24)
    return k


def shower():
    k = Kit().box('deck-2', -.7, -.7, .0, .7, .7, .02, 'b').box('steel-dark', -.12, -.12, .02, .12, .12, .024, 'b').soft('steel', -.05, .34, .02, .05, .42, 2.25, .015).tube('steel', [(0, .36, 2.2), (0, .05, 2.2)], .018, 8).lathe('steel', [(.1, 2.16), (.1, 2.18), (.02, 2.2)], 18, 0, .05, 'b')
    return k.tube('steel', [(0, .34, 1.1), (0, .28, 1.1)], .022, 10).tube('steel', [(0, .34, .45), (0, .24, .45), (0, .24, .4)], .014, 8)


def fence(L, h=1.2, mat='paint-dark', step=.105, base=0.0):
    """Steel fence of upright bars, no foothold between 0.15 and 0.9 m."""
    k = Kit(); n = max(1, round(L / 2.4)); w = L / n
    for i in range(n + 1): k.soft(mat, i * w - .03, -.03, base, i * w + .03, .03, h + .04, .006)
    k.box(mat, 0, -.018, .07, L, .018, .105).box(mat, 0, -.018, h - .04, L, .018, h); m = round(L / step)
    for i in range(1, m): x = i * L / m; k.box(mat, x - .007, -.007, .1, x + .007, .007, h - .04, 'bt')
    return k


def gate(w=1.0, h=1.2, mat='paint-dark', open_=0.0):
    k = Kit()
    for x in (0, w + .08): k.soft(mat, x - .04, -.04, 0, x + .04, .04, h + .12, .008)
    L = Kit().box(mat, 0, -.02, .08, w, .02, .12).box(mat, 0, -.02, h - .05, w, .02, h).box(mat, 0, -.02, .08, .04, .02, h).box(mat, w - .04, -.02, .08, w, .02, h); n = round(w / .105)
    for i in range(1, n): x = i * w / n; L.box(mat, x - .007, -.007, .1, x + .007, .007, h - .04, 'bt')
    L.soft('steel-dark', w - .14, -.045, h - .3, w - .02, .045, h - .1, .01, 'z'); return k.merge(L, .04, 0, 0, open_)


def paddle_court():
    """10 x 20 m: turf with its lines, glass at the ends and corners, mesh between, net, four lamps."""
    k = Kit(); W, L = 10.0, 20.0; F = Kit()
    floor(F, ('turf', 'turf-2'), 0, 0, W, L, 5.0, 4.0, .02, (), .004); F.box('concrete', -.25, -.25, -.4, W + .25, L + .25, .012, 'b')
    for a, b, c, d in ((0, 3.05 - .025, W, 3.05 + .025), (0, 16.95 - .025, W, 16.95 + .025), (W / 2 - .025, 3.05, W / 2 + .025, 16.95)): F.box('line', a, b, .02, c, d, .023, 'b')
    G = Kit(); S = Kit(); post = lambda x, y, h: S.soft('paint-dark', x - .04, y - .04, .0, x + .04, y + .04, h, .008)
    runs = [((x0, y), (x0 + 2, y), 3.0, 'g') for y in (0, L) for x0 in (0, 2, 4, 6, 8)] + [((x, y0), (x, y0 + 2), h, 'g') for x in (0, W) for y0, h in ((0, 3.0), (2, 2.0), (16, 2.0), (18, 3.0))]
    for a, b, h, _ in runs:
        if a[1] == b[1]: G.box('glass-guard', a[0] + .015, a[1] - .006, .05, b[0] - .015, a[1] + .006, h - .02)
        else: G.box('glass-guard', a[0] - .006, a[1] + .015, .05, a[0] + .006, b[1] - .015, h - .02)
        for p in (a, b): post(*p, 4.0 if h == 3.0 else 3.0)
    def mesh(x0, y0, x1, y1, z0, z1):                       # welded mesh: wires every 100 mm, drawn as thin bars
        dx, dy = x1 - x0, y1 - y0; D = math.hypot(dx, dy); n = round(D / .1); q = .0028
        for i in range(n + 1): t = i / n; x, y = x0 + dx * t, y0 + dy * t; S['mesh'].face((x - q * dx / D, y - q * dy / D, z0), (x + q * dx / D, y + q * dy / D, z0), (x + q * dx / D, y + q * dy / D, z1), (x - q * dx / D, y - q * dy / D, z1))
        m = round((z1 - z0) / .1)
        for j in range(m + 1): z = z0 + (z1 - z0) * j / m; S['mesh'].face((x0, y0, z - q), (x1, y1, z - q), (x1, y1, z + q), (x0, y0, z + q))
        S.box('paint-dark', min(x0, x1) - .015, min(y0, y1) - .015, z1 - .03, max(x0, x1) + .015, max(y0, y1) + .015, z1)
    for y in (0, L): mesh(0, y, W, y, 3.0, 4.0)
    for x in (0, W):
        for a, b in ((0, 2), (18, 20)): mesh(x, a, x, b, 3.0, 4.0)
        for a, b in ((2, 4), (16, 18)): mesh(x, a, x, b, 2.0, 3.0)
        for a, b in ((4, 6), (6, 8), (12, 14), (14, 16)): mesh(x, a, x, b, .06, 3.0); post(x, b, 3.0); post(x, a, 3.0)
        mesh(x, 8.0, x, 12.0, 2.1, 3.0); post(x, 8.0, 3.0); post(x, 12.0, 3.0); post(x, 9.0, 2.1) if False else None
    N = Kit()
    for x in (.0, W): N.soft('paint-dark', x - .04, L / 2 - .04, 0, x + .04, L / 2 + .04, 1.05, .01)
    n = 60                                                  # 0.88 m in the middle, 0.92 m at the posts
    for i in range(n): a, b = i / n, (i + 1) / n; z = lambda t: .92 - .04 * math.sin(PI * t); N['net'].face((a * W, L / 2, .02), (b * W, L / 2, .02), (b * W, L / 2, z(b) - .05), (a * W, L / 2, z(a) - .05)); N['line'].face((a * W, L / 2 - .004, z(a) - .05), (b * W, L / 2 - .004, z(b) - .05), (b * W, L / 2 - .004, z(b)), (a * W, L / 2 - .004, z(a))); N['line'].face((b * W, L / 2 + .004, z(b) - .05), (a * W, L / 2 + .004, z(a) - .05), (a * W, L / 2 + .004, z(a)), (b * W, L / 2 + .004, z(b)))
    A = Kit()
    for x, s in ((-.12, 1), (W + .12, -1)):
        for y in (5.0, 15.0): A.tube('paint-dark', [(x, y, -.2), (x, y, 6.0)], .055, 12).tube('paint-dark', [(x, y - .5, 5.95), (x, y + .5, 5.95)], .03, 8); [A.soft('steel-dark', x + s * .02 - .16, y + q - .2, 5.92, x + s * .02 + .16, y + q + .2, 6.02, .02).box('light', x + s * .02 - .13, y + q - .17, 5.912, x + s * .02 + .13, y + q + .17, 5.92, 't') for q in (-.38, .38)]
    return F, G, S, N, A


def swing():
    k = Kit()
    for x in (-1.9, 1.9):
        for y in (-.9, .9): k.tube('wood-c', [(x * 1.05, y, 0), (x, 0, 2.25)], .05, 10)
    k.tube('play-r', [(-2.0, 0, 2.25), (2.0, 0, 2.25)], .045, 12)
    for x, t in ((-.85, 'flat'), (.85, 'cradle')):
        for s in (-.22, .22): k.tube('galva', [(x + s, 0, 2.22), (x + s, .0, .5)], .006, 5)
        if t == 'flat': k.soft('rubber', x - .24, -.09, .45, x + .24, .09, .49, .012, 'x')
        else: k.box('rubber', x - .22, -.18, .42, x + .22, .18, .47).box('rubber', x - .22, .15, .47, x + .22, .18, .75).box('rubber', x - .22, -.18, .62, x + .22, -.15, .75).box('rubber', x - .22, -.18, .62, x - .19, .18, .75).box('rubber', x + .19, -.18, .62, x + .22, .18, .75)
    return k


def play_tower():
    """Platform at 1.2 m with a roof, a slide, steps, a climbing net and a counting panel."""
    k = Kit()
    for x in (-.65, .65):
        for y in (-.65, .65): k.soft('wood-c', x - .05, y - .05, 0, x + .05, y + .05, 2.35, .015)
    for i in range(6): k.box('wood-a', -.68, -.68 + i * .228, 1.17, .68, -.68 + i * .228 + .215, 1.2)
    for a, b in (((-.95, -.95), (.95, -.95)), ((.95, -.95), (.95, .95)), ((.95, .95), (-.95, .95)), ((-.95, .95), (-.95, -.95))): k['play-r'].face((*a, 2.3), (*b, 2.3), (0, 0, 3.05)); k['play-r'].face((*b, 2.29), (*a, 2.29), (0, 0, 3.03))
    k.box('hpl', -.6, .62, 1.3, .6, .645, 1.95).box('hpl', -.6, -.645, 1.3, .6, -.62, 1.95)
    for i in range(3): k.lathe('play-y', [(.0, 0)], 3) if False else k.tube('play-y', [(-.35 + i * .35, .61, 1.62), (-.35 + i * .35, .66, 1.62)], .1, 16)
    n = 12; f = lambda t: (.68 + 2.1 * t, 1.2 - 1.0 * (t if t < .85 else .85 + (t - .85) * .5) ** 1.05)       # the slide to +x
    for i in range(n):
        (x0, z0), (x1, z1) = f(i / n), f((i + 1) / n); k['steel'].face((x0, -.24, z0), (x1, -.24, z1), (x1, .24, z1), (x0, .24, z0)); k['steel-2'].face((x0, .24, z0 - .02), (x1, .24, z1 - .02), (x1, -.24, z1 - .02), (x0, -.24, z0 - .02))
        for y in (-.26, .24): k['play-y'].face((x0, y, z0 - .04), (x1, y, z1 - .04), (x1, y, z1 + .16), (x0, y, z0 + .16)); k['play-y'].face((x1, y + .02, z1 - .04), (x0, y + .02, z0 - .04), (x0, y + .02, z0 + .16), (x1, y + .02, z1 + .16)); k['play-y'].face((x0, y, z0 + .16), (x1, y, z1 + .16), (x1, y + .02, z1 + .16), (x0, y + .02, z0 + .16))
    k.tube('galva', [(2.6, -.2, .2), (2.6, -.2, 0)], .025, 6).tube('galva', [(2.6, .2, .2), (2.6, .2, 0)], .025, 6)
    for i in range(5): z = .24 * (i + 1) - .02; k.box('wood-a', -1.55 + i * .17, -.4, z - .035, -1.3 + i * .17, .4, z)
    for y in (-.42, .42): k.tube('play-r', [(-1.6, y, .1), (-.68, y, 1.25)], .03, 8).tube('play-r', [(-1.55, y, .95), (-.65, y, 2.05)], .02, 8)
    return k


def spring_rider(mat='play-y'):
    k = Kit().tube('steel-dark', [(.085 * math.cos(i * .9), .085 * math.sin(i * .9), .02 + i * .0125) for i in range(28)], .014, 5)
    return k.prism(mat, [(-.42, .42), (.3, .42), (.48, .6), (.42, .82), (.26, .85), (.2, .62), (-.3, .56), (-.46, .7)], 'y', -.03, .03).box(mat, -.2, -.15, .55, .12, .15, .58).tube('steel', [(.24, -.18, .74), (.24, .18, .74)], .014, 8).tube('steel', [(.12, -.2, .4), (.12, .2, .4)], .014, 8)


def gym(kind=0):
    """Outdoor machines: a walker, a press bench, bars."""
    k = Kit()
    if kind == 0:
        for x in (-.5, .5): k.tube('paint-a', [(x, 0, 0), (x, 0, 1.45)], .045, 10); k.tube('steel', [(x * .55, 0, 1.2), (x * .55, .15, .25)], .025, 8).soft('steel-dark', x * .55 - .08, -.02, .22, x * .55 + .08, .34, .26, .01)
        k.tube('paint-a', [(-.5, 0, 1.2), (.5, 0, 1.2)], .035, 10).tube('steel', [(-.5, 0, 1.4), (.5, 0, 1.4)], .02, 8)
    elif kind == 1:
        for x, h in ((-1.0, 2.2), (0, 2.2), (1.0, 1.7)): k.tube('paint-a', [(x, 0, 0), (x, 0, h)], .045, 10)
        return k.tube('steel', [(-1.0, 0, 2.15), (0, 0, 2.15)], .02, 8).tube('steel', [(0, 0, 1.65), (1.0, 0, 1.65)], .02, 8)
    else: k.tube('paint-a', [(0, .4, 0), (0, .4, 1.5)], .05, 10).soft('steel-dark', -.2, -.35, .42, .2, .1, .47, .015).soft('steel-dark', -.2, .1, .5, .2, .15, 1.1, .015, 'y').tube('paint-a', [(0, -.1, .42), (0, .35, .3)], .03, 8).tube('steel', [(-.35, -.05, .95), (-.3, .3, 1.15), (.3, .3, 1.15), (.35, -.05, .95)], .018, 8)
    return k


def pergola(L=7.2, W=4.2, h=2.6):
    k = Kit(); n = 3
    for i in range(n + 1):
        for y in (0, W): x = i * L / n; k.soft('wood-c', x - .07, y - .07, .06, x + .07, y + .07, h, .012).box('galva', x - .08, y - .08, 0, x + .08, y + .08, .07)
    for y in (0, W): k.soft('wood-a', -.35, y - .05, h, L + .35, y + .05, h + .2, .01, 'x')
    for i in range(19): x = -.2 + i * (L + .4) / 18; k.soft('wood-c', x - .025, -.4, h + .2, x + .025, W + .4, h + .34, .006, 'y')
    r = random.Random(77)                                    # a climber over one side
    for i in range(7): H.leaves(k, .5 + i * L / 7, W - .3 + r.uniform(-.3, .3), h + .35, .8, .14, 60, r, .2)
    for i in range(2): x = i * L; H.leaves(k, x, W, 1.4, .22, 1.1, 60, r, .17)
    return k


def barbecue():
    k = Kit().box('brick-g', 0, 0, 0, 1.8, .7, .85, 'b').box('kerb', -.04, -.04, .85, 1.84, .74, .92).box('ink', .5, .08, .92, 1.3, .6, .925, 'b')
    for i in range(14): x = .52 + i * .058; k.tube('steel', [(x, .06, 1.02), (x, .62, 1.02)], .006, 5)
    return k.box('brick-g2', .4, .62, .92, 1.4, .85, 2.0).box('brick-g2', .4, .08, 1.65, .5, .62, 2.0).box('brick-g2', 1.3, .08, 1.65, 1.4, .62, 2.0).box('brick-g2', .4, .02, 1.65, 1.4, .1, 2.0).box('brick-g', .65, .3, 2.0, 1.15, .75, 2.9).box('kerb', .58, .22, 2.9, 1.22, .82, 2.97)


def picnic(L=1.9):
    k = Kit()
    for i in range(5): k.soft('wood-a', -L / 2, -.37 + i * .15, .72, L / 2, -.37 + i * .15 + .135, .76, .01, 'x')
    for y in (-.75, .61):
        for j in range(2): k.soft('wood-a', -L / 2, y + j * .15 - .07, .42, L / 2, y + j * .15 + .065, .46, .01, 'x')
    for x in (-L / 2 + .3, L / 2 - .3): k.soft('wood-b', x - .035, -.78, .34, x + .035, .78, .42, .01, 'y'); k.tube('wood-b', [(x, -.6, 0), (x, -.25, .72)], .045, 4).tube('wood-b', [(x, .6, 0), (x, .25, .72)], .045, 4)
    return k


def lounger():
    k = Kit()
    for y in (-.28, .28): k.tube('alu', [(-.95, y, .32), (.35, y, .32), (.95, y, .68)], .018, 8)
    for x in (-.8, .3): k.tube('alu', [(x, -.28, .32), (x, -.28, 0)], .016, 6).tube('alu', [(x, .28, .32), (x, .28, 0)], .016, 6)
    k['cloth-a'].face((-.95, -.26, .335), (.35, -.26, .335), (.35, .26, .335), (-.95, .26, .335)); k['cloth-a'].face((.35, -.26, .335), (.95, -.26, .695), (.95, .26, .695), (.35, .26, .335)); k['cloth-a'].face((-.95, .26, .33), (.35, .26, .33), (.35, -.26, .33), (-.95, -.26, .33)); k['cloth-a'].face((.35, .26, .33), (.95, .26, .69), (.95, -.26, .69), (.35, -.26, .33)); return k


def parasol():
    k = Kit().lathe('concrete', [(.28, 0), (.28, .06), (.05, .09)], 18).tube('alu', [(0, 0, .05), (0, 0, 2.45)], .022, 10); n = 8; c = [(1.35 * math.cos(2 * PI * i / n), 1.35 * math.sin(2 * PI * i / n)) for i in range(n + 1)]
    for a, b in zip(c, c[1:]): k['canvas'].face((*a, 2.05), (*b, 2.05), (0, 0, 2.5)); k['canvas'].face((*b, 2.045), (*a, 2.045), (0, 0, 2.49)); k['canvas'].face((*a, 1.93), (*b, 1.93), (*b, 2.05), (*a, 2.05)); k['canvas'].face((b[0] * .995, b[1] * .995, 1.93), (a[0] * .995, a[1] * .995, 1.93), (a[0] * .995, a[1] * .995, 2.05), (b[0] * .995, b[1] * .995, 2.05)); k.tube('alu', [(0, 0, 1.8), (a[0] * .6, a[1] * .6, 2.24)], .008, 4)
    return k


def lifeguard_chair():
    k = Kit()
    for x in (-.35, .35):
        for y in (-.4, .4): k.tube('wood-c', [(x * 1.3, y * 1.3, 0), (x, y, 1.6)], .035, 8)
    k.soft('wood-a', -.38, -.4, 1.6, .38, .35, 1.65, .01).soft('wood-a', -.38, .33, 1.65, .38, .38, 2.25, .01)
    for i in range(4): k.box('wood-a', -.42, -.5 + i * .02 - .04, .32 + i * .32, .42, -.5 + i * .02 + .04, .36 + i * .32)
    return k.tube('play-r', [(.45 + .28 * math.cos(2 * PI * i / 18), .1, 1.1 + .28 * math.sin(2 * PI * i / 18)) for i in range(19)], .05, 8)


def gatehouse():
    """Cabin of the caretaker, 3.0 x 2.4 m: glazed on three sides, a flat roof with a wide edge. Its front looks at -x."""
    k = Kit(); W, D, h = 3.0, 2.4, 2.55
    plate(k, 'pave-2', None, 'kerb', -.1, -.1, W + .1, D + .1, -.4, .0)
    for L, x, y, yaw, ho in ((D, 0, D, -PI / 2, [(.35, .95, D - .35, 2.2)]), (W, 0, 0, 0, [(.35, .95, 1.5, 2.2), (1.85, 0, 2.7, 2.1)]), (W, W, D, PI, [(.9, .95, 2.6, 2.2)]), (D, W, 0, PI / 2, [])):
        q = wall(Kit(), 'brick-g', 'plaster', 'frame', 0, L, 0, h, .16, ho, .02); H.clad(q, ('brick-g', 'brick-g2', 'brick-g'), 0, L, 0, h, .25, .07, ho, 0, .01, .5, 2)
        for a, b, c, d in ho: q.merge(H.window(c - a, d - b, 'frame', 0, 2, 'sill', .06, box=False), a, 0, b) if b > .1 else q.merge(H.door(.8, 2.05, 'door-steel', style='steel', frame='frame'), (a + c) / 2, 0)
        k.merge(q, x, y, 0, yaw)
    k.box('coping', -.55, -.35, h, W + .3, D + .35, h + .2).box('gravel' if False else 'coping', -.45, -.25, h + .2, W + .2, D + .25, h + .22).box('light', .6, .6, h - .03, 2.2, .75, h - .001, 't').soft('wood-a', .25, .3, .7, .85, D - .3, .74, .01)
    return k.merge(H.chair('steel-dark'), 1.3, 1.2, 0, PI / 2)


def barrier(L=3.6):
    """The arm of the vehicle gate: housing at 0, the arm along +x with its red bands, a post at the end."""
    k = Kit().soft('paint-dark', -.16, -.16, 0, .16, .16, 1.02, .02).box('lamp-amber', -.05, -.05, 1.02, .05, .05, 1.1).soft('plate', .1, -.03, .84, L, .03, .93, .01, 'x')
    for i in range(4): x = .5 + i * .85; k.soft('red-white', x, -.033, .837, x + .4, .033, .933, .01, 'x')
    return k.soft('paint-dark', L - .06, -.05, 0, L + .06, .05, .82, .01).soft('plate-2', -.7, -.1, 0, -.5, .1, 1.15, .02).box('screen', -.69, -.105, .9, -.51, -.1, 1.05, 'n')


def steps(n, rise, going, w):
    """Garden steps down towards +y, from z = 0, with cheek walls and a rail each side."""
    k = Kit(); L = n * going
    for i in range(1, n): z = -i * rise; k.soft('pave-2', 0, (i - 1) * going - .02, z - .06, w, i * going + .02, z, .01, 'x').box('pave-3', 0, (i - 1) * going, -n * rise - .3, w, i * going, z - .06, 'tb').box('strip', .05, i * going - .04, z, w - .05, i * going, z + .003, 'b')
    k.box('pave-3', 0, -.02, -rise, w, 0, 0, 'n')
    for x in (-.2, w): k.prism('kerb', [(-.05, .12), (.1, .12), (L, -n * rise + .12), (L, -n * rise - .3), (-.05, -n * rise - .3)], 'x', x, x + .2)
    for x in (-.1, w + .1):
        k.tube('steel', [(x, -.3, .95), (x, 0, .95), (x, L, .95 - n * rise), (x, L + .3, .95 - n * rise)], .021, 8).tube('steel', [(x, -.3, .7), (x, 0, .7), (x, L, .7 - n * rise), (x, L + .3, .7 - n * rise)], .016, 8)
        for y, z in ((0, .1), (L, .1 - n * rise)): k.tube('steel', [(x, y, z), (x, y, z + .85)], .021, 8)
    return k


def slope(L, drop, w):
    """A ramp of L metres down towards +x with kerbs and double rails."""
    k = Kit(); z = lambda x: -drop * x / L; k.prism('pave-1', [(0, 0), (L, -drop), (L, -drop - .4), (0, -drop - .4)], 'y', 0, w); n = round(L / .3)
    for i in range(n): x = i * L / n; k['pave-3'].face((x, .1, z(x) + .003), (x + .05, .1, z(x + .05) + .003), (x + .05, w - .1, z(x + .05) + .003), (x, w - .1, z(x) + .003))
    for y in (-.12, w): k.prism('kerb', [(0, .1), (L, .1 - drop), (L, -drop - .4), (0, -drop - .4)], 'y', y, y + .12)
    for y in (-.06, w + .06):
        for h, r in ((.95, .021), (.7, .016)): k.tube('steel', [(-.3, y, h), (0, y, h), (L, y, h - drop), (L + .3, y, h - drop)], r, 8)
        for i in range(5): x = i * L / 4; k.tube('steel', [(x, y, z(x) + .1), (x, y, z(x) + .95)], .018, 6)
    return k


def garden():
    place, yaw = plot(40.5075, -3.6695, (219.93, -48.12), (276.31, -99.11)); X, Y = 76.0, 110.6
    h = House('housing-garden', 'Shared garden of a closed estate (demo)', place, yaw, GROUND['corridor'], GARDEN, 'Closed estate in Las Tablas, Madrid', 30, X, Y, 31); m, r = h.m, h.r
    A, B, C = m.storey('Terrace by the houses', Z1), m.storey('Pool level', Z2), m.storey('Court level', Z3)
    x0, x1 = 10.95, 64.6; E1, E2 = 33.4, 64.0                # where one level gives way to the next
    ring = grow(ccw(smooth(POOL)), .34); fx0, fx1, fy0, fy1 = 25.2, 49.2, 34.3, 61.0
    CT = [(26.32, 70.45), (37.48, 70.27)]                    # the two courts, at their mapped corners
    beds, lawns = [], []
    # ── Ground: pavers on the walks, lawns, beds with shrubs ──
    PA = ('pave-1', 'pave-2', 'pave-1', 'pave-3')
    def walk(lv, a, b, c, d, seed, s=.5, mats=PA): h.put('IfcSlab', 'Paved walk', lv, paving(Kit().box('kerb', a, b, -.35, c, d, -.006, 'b'), mats, a, b, c, d, s, 0.0, (), seed, .008), ptype='PAVING', mat=mats[0], props={'SlipClass': 'Class 3', 'AreaM2': round((c - a) * (d - b))})
    def lawn(lv, a, b, c, d, seed, holes=()):
        k = Kit().box('kerb', a, b, -.35, c, d, .05, 'tb'); paving(k, ('grass-1', 'grass-2', 'grass-1', 'grass-3', 'grass-1'), a + .08, b + .08, c - .08, d - .08, 1.5, .045, holes, seed, 0.0)
        for p, q, u, v in ((a, b, c, b + .08), (a, d - .08, c, d), (a, b + .08, a + .08, d - .08), (c - .08, b + .08, c, d - .08)): k.box('kerb', p, q, .04, u, v, .06, 'b')
        h.put('IfcGeographicElement', 'Lawn', lv, k, mat='grass-1', props={'AreaM2': round((c - a) * (d - b))}); lawns.append((lv, a, b, c, d))
    def bed(lv, a, b, c, d, seed, dense=1.0):
        h.put('IfcGeographicElement', 'Planting bed', lv, Kit().box('kerb', a, b, -.35, c, d, .08, 'b').box('mulch', a + .08, b + .08, .08, c - .08, d - .08, .1, 'b'), mat='mulch'); g = random.Random(seed); n = max(2, round((c - a) * (d - b) * .8 * dense))
        for i in range(n): q = g.randint(0, 5); h.put('IfcGeographicElement', 'Shrub', lv, f'shrub/{q}', lambda: H.shrub(q), x=g.uniform(a + .4, c - .4), y=g.uniform(b + .4, d - .4), z=.08, yaw=g.uniform(0, 6))
    def tree(lv, x, y): q = r.randint(0, 3); h.put('IfcGeographicElement', 'Tree', lv, f'tree/{q}', lambda: H.tree(q, (5.6, 6.6, 7.4, 6.0)[q], (1.7, 2.0, 2.3, 1.9)[q]), x=x, y=y, z=.04, yaw=r.uniform(0, 6))
    def hedge(lv, x, y, L, yw=0.0):
        n = max(1, round(L / 2)); [h.put('IfcGeographicElement', 'Hedge', lv, f'hedge/{(i + int(x)) % 3}', lambda: H.hedge(2.0, 1.1, .55, 11 + (i + int(x)) % 3), x=x + i * 2 * math.cos(yw), y=y + i * 2 * math.sin(yw), yaw=yw) for i in range(n)]
    # What lies under and between the pieces of each level, so that no gap shows the sky.
    for lv, a, b, c, d, holes in ((A, .1, 14.3, X - .1, E1 - .3, ()), (B, x0, E1 - .3, x1, E2 - .3, (POOL,)), (C, x0, E2 - .3, x1, 95.0, ())):
        k = Kit().box('mulch', a, b, -.5, c, d, -.03, 'tb'); paving(k, ('mulch',), a, b, c, d, 8.0, -.03, [grow(ccw(smooth(q)), .2) for q in holes], 1, 0.0); h.put('IfcSlab', 'Ground of the level', lv, k, ptype='PAVING', mat='mulch')
    # Level 1: the street entrance on the west gap, a walk along the block and its private yards.
    walk(A, .1, 21.2, X - .1, 25.4, 1); walk(A, 34.6, 25.4, 39.0, E1 - .3, 2); walk(A, 25.0, 14.3, 31.2, 21.2, 5)
    for a, c, s in ((.1, 24.9, 3), (31.3, X - .1, 4)):
        hedge(A, a + .3, 20.8, c - a - .6); k = Kit(); n = round((c - a) / 6.65); w = (c - a) / n
        paving(k.box('kerb', a, 14.3, -.35, c, 20.4, -.006, 'b'), ('deck-1', 'deck-2'), a, 14.3, c, 17.2, .6, 0.0, (), s, .006); paving(k, ('grass-1', 'grass-2', 'grass-3'), a, 17.2, c, 20.4, 1.5, .01, (), s, 0); h.put('IfcSlab', 'Private yards of the ground floor', A, k, ptype='PAVING', mat='deck-1')
        for i in range(n + 1): h.put('IfcRailing', 'Screen between yards', A, 'yard-screen', lambda: Kit().merge(slat_screen(4.4, 1.8)), x=a + min(max(i * w, .06), c - a - .06), y=14.35, yaw=PI / 2, ptype='FENCE' if False else 'NOTDEFINED')
        for i in range(n):
            q = r.randint(0, 7)
            if r.random() < .75: h.put('IfcFurniture', 'Things in a yard', A, f'ythings/{q}', lambda: H.balcony_things(q, 3.6, 1.6), x=a + i * w + .8, y=14.9, ptype='NOTDEFINED')
    lawn(A, 11.0, 25.5, 34.4, E1 - .35, 21); lawn(A, 39.2, 25.5, 64.6, E1 - .35, 22)
    bed(A, .2, 25.6, 10.8, 31.6, 41, .7); bed(A, 64.9, 25.6, X - .2, 31.6, 42, .7)
    for x, y in ((14.5, 29), (20.5, 28), (27, 29.6), (44, 28.4), (51, 29.4), (59, 28.2), (4.5, 28.6), (71, 28.8)): tree(A, x, y)
    # A retaining edge, steps and a ramp to the pool level.
    def edge(lv, y, z_up, z_dn, gaps):
        k = Kit()
        for a, c in gaps: k.box('brick-g', a, y - .3, z_dn - z_up - .4, c, y, .06, 'b').box('kerb', a - .02, y - .34, .06, c + .02, y + .04, .14)
        h.put('IfcWall', 'Retaining wall', lv, k, ptype='RETAININGWALL', mat='brick-g')
        for a, c in gaps:
            if z_up - z_dn > .55: h.put('IfcRailing', 'Guard on the retaining wall', lv, f'edge/{round(c - a, 1)}', lambda: H.guard(c - a - .1, .95, 'bars'), x=a + .05, y=y - .2, z=.14, ptype='GUARDRAIL')
    dz = Z1 - Z2
    edge(A, E1, Z1, Z2, ((x0, 14.0), (24.4, 34.4), (38.9, x1))); h.put('IfcStair', 'Garden steps', A, 'gsteps', lambda: steps(5, dz / 5, .36, 4.0), x=34.65, y=E1 - .3, ptype='STRAIGHT_RUN_STAIR', props={'Riser_mm': 160, 'Going_mm': 360})
    h.put('IfcRamp', 'Garden ramp', A, 'gramp', lambda: slope(10.2, dz, 1.6), x=14.1, y=E1 - .15, ptype='STRAIGHT_RUN_RAMP', props={'Slope_percent': 7.8, 'ClearWidth_m': 1.6}); walk(A, 10.95, E1 - .3, 14.05, E1 + 1.5, 6)
    # Level 2: pool inside its fence, playground to the west, gym and pergola to the east.
    walk(B, x0, 35.1, 24.9, 37.0, 7); walk(B, 21.6, 37.0, 24.9, 63.6, 8); walk(B, 49.5, 34.6, 52.4, 63.6, 9); walk(B, 24.9, 61.3, 49.5, 63.6, 10); walk(B, 24.9, 33.45, 49.5, 34.0, 14) if False else None
    k = Kit(); paving(k.box('kerb', fx0 - .3, 33.45, -.35, fx1 + .3, fy1 + .3, -.02, 'tb'), ('deck-1', 'deck-2', 'deck-1'), fx0 - .3, 33.45, fx1 + .3, fy1 + .3, .6, 0.0, [ring], 11, .006); h.put('IfcSlab', 'Paving round the pool', B, k, ptype='PAVING', mat='deck-1', props={'SlipClass': 'Class 3'})
    body, water = pool(); up = lambda q: Kit().merge(q, 0, 0, -Z2)
    h.put('IfcTank', 'Shared pool', B, up(body), ptype='BASIN', mat='gres-1', props={'WaterAreaM2': 142, 'DepthMin_m': .55, 'DepthMax_m': 1.75, 'Fence_m': 1.2}); h.put('IfcFlowTreatmentDevice' if False else 'IfcVirtualElement' if False else 'IfcCovering', 'Pool water', B, up(water), ptype='TOPPING', mat='water')
    R = ccw(smooth(POOL))
    def on_edge(px, py): i = min(range(len(R)), key=lambda i: math.dist(R[i], (px, py))); a, b = R[i - 1], R[(i + 1) % len(R)]; t = math.atan2(b[1] - a[1], b[0] - a[0]); return R[i][0], R[i][1], t
    for px, py in ((28.3, 40.5), (45.4, 38.6), (45.6, 52.0), (37.0, 52.0)): x, y, t = on_edge(px, py); h.put('IfcStair', 'Pool ladder', B, 'ladder', ladder, x=x, y=y, z=.045, yaw=t, ptype='LADDER')
    for i, (px, py) in enumerate(((26.7, 35.7), (47.8, 58.6))): h.put('IfcSanitaryTerminal', 'Pool shower', B, 'shower', shower, x=px, y=py, yaw=(0 if i else PI / 2), ptype='SHOWER')
    for i, (x, y, w) in enumerate(((27.3, 48.2, .2), (29.3, 48.6, .1), (31.6, 48.0, -.1), (33.7, 48.8, .15), (28, 52.2, .1), (30.4, 52.6, -.2), (32.8, 53, 0), (47.6, 43.0, 1.6), (47.6, 45.2, 1.5), (47.5, 47.6, 1.65), (29.0, 57.6, 1.5), (31.6, 57.8, 1.6), (34.2, 57.6, 1.5), (41.0, 58.2, 1.6), (43.4, 58.2, 1.5))):
        h.put('IfcFurniture', 'Lounger', B, 'lounger', lounger, x=x, y=y, yaw=w, ptype='NOTDEFINED')
        if i % 3 == 0: h.put('IfcFurniture', 'Parasol', B, 'parasol', parasol, x=x + 1.1, y=y + .9, ptype='NOTDEFINED')
    h.put('IfcFurniture', "Lifeguard's chair", B, 'guard-chair', lifeguard_chair, x=35.0, y=48.6, yaw=2.0, ptype='CHAIR')
    k = Kit().soft('plate', -.45, -.02, 0, .45, .02, 1.1, .02, 'y')      # the rules of the pool, as marks without words
    for i in range(4): k.tube('sign-b' if i % 2 else 'red', [(-.25 + (i % 2) * .5, -.021, .8 - (i // 2) * .45), (-.25 + (i % 2) * .5, -.024, .8 - (i // 2) * .45)], .15, 20)
    h.put('IfcFurniture', 'Pool rules', B, k, x=38.4, y=fy0 + .12, z=.6 if False else .08, ptype='NOTDEFINED')
    gate_x = 36.2
    for a, c, y in ((fx0, gate_x, fy0), (gate_x + 1.08, fx1, fy0), (fx0, fx1, fy1)): h.put('IfcRailing', 'Fence of the pool', B, f'fence/{round(c - a, 2)}', lambda: fence(c - a), x=a, y=y, ptype='FENCE', props={'Height_m': 1.2})
    for x in (fx0, fx1): h.put('IfcRailing', 'Fence of the pool', B, 'fence/side', lambda: fence(fy1 - fy0), x=x, y=fy0, yaw=PI / 2, ptype='FENCE')
    h.put('IfcDoor', 'Gate of the pool', B, 'gate/pool', lambda: gate(open_=.5), x=gate_x, y=fy0, ptype='GATE')
    lawn(B, 11.0, 37.2, 21.5, 43.6, 23); px0, py0, px1, py1 = 11.2, 44.4, 21.2, 60.4
    k = Kit().box('kerb', px0 - .15, py0 - .15, -.35, px1 + .15, py1 + .15, -.004, 'b'); blobs = [[(cx + a * math.cos(2 * PI * i / 32), cy + b * math.sin(2 * PI * i / 32)) for i in range(32)] for cx, cy, a, b in ((14.0, 48.2, 2.2, 2.6), (18.0, 55.6, 2.4, 3.2))]
    paving(k, ('epdm-1',), px0, py0, px1, py1, 2.0, .0, blobs, 1, 0); ring_face(k, 'epdm-2', blobs[0], .0); ring_face(k, 'epdm-3', blobs[1], .0); h.put('IfcSlab', 'Safe floor of the playground', B, k, ptype='PAVING', mat='epdm-1', props={'FallHeight_m': 1.5})
    h.put('IfcFurniture', 'Play tower with slide', B, 'tower', play_tower, x=14.0, y=48.2, yaw=.25, ptype='NOTDEFINED'); h.put('IfcFurniture', 'Swings', B, 'swing', swing, x=17.2, y=55.6, yaw=PI / 2, ptype='NOTDEFINED')
    for i, (x, y) in enumerate(((19.4, 47.0), (19.0, 49.4))): c = ('play-y', 'play-r')[i]; h.put('IfcFurniture', 'Spring rider', B, 'rider/' + c, lambda: spring_rider(c), x=x, y=y, yaw=.6 + i, ptype='NOTDEFINED')
    for x, y, yw in ((12.0, 53.0, PI / 2), (12.0, 57.6, PI / 2)): h.put('IfcFurniture', 'Garden bench', B, 'gbench', lambda: garden_bench(), x=x - .3, y=y, yaw=yw, ptype='NOTDEFINED')
    for a, c, y in ((px0 - .2, px1 + .2, py0 - .25), (px0 - .2, px1 + .2, py1 + .25)): h.put('IfcRailing', 'Low fence of the playground', B, 'fence/play', lambda: fence(px1 - px0 + .4, .8, 'hpl'), x=a, y=y, ptype='FENCE')
    h.put('IfcRailing', 'Low fence of the playground', B, 'fence/play2', lambda: fence(6.4, .8, 'hpl'), x=px1 + .2, y=py0 - .25, yaw=PI / 2, ptype='FENCE'); h.put('IfcRailing', 'Low fence of the playground', B, 'fence/play3', lambda: fence(8.9, .8, 'hpl'), x=px1 + .2, y=51.75, yaw=PI / 2, ptype='FENCE'); h.put('IfcDoor', 'Gate of the playground', B, 'gate/play', lambda: gate(1.1, .8, 'hpl', .35), x=px1 + .2, y=50.6, yaw=PI / 2, ptype='GATE')
    lawn(B, 52.6, 34.6, x1, 40.0, 24); walk(B, 52.4, 40.2, x1, 49.2, 12); h.put('IfcShadingDevice', 'Pergola with a climber', B, 'pergola', pergola, x=54.6, y=42.2, ptype='NOTDEFINED')
    for x in (56.4, 60.0): h.put('IfcFurniture', 'Table with benches', B, 'picnic', picnic, x=x, y=44.4, yaw=PI / 2, ptype='TABLE')
    h.put('IfcFurniture', 'Barbecue', B, 'bbq', barbecue, x=63.9, y=41.4, yaw=PI / 2, ptype='NOTDEFINED')
    k = Kit().box('kerb', 52.7, 49.8, -.35, 60.2, 56.4, -.004, 'b'); paving(k, ('epdm-3', 'epdm-3', 'epdm-3'), 52.7, 49.8, 60.2, 56.4, 2, 0, (), 2, 0); h.put('IfcSlab', 'Floor of the gym spot', B, k, ptype='PAVING', mat='epdm-3')
    for i, (x, y) in enumerate(((54.2, 51.4), (56.6, 54.6), (58.8, 51.6), (54.4, 54.8))): h.put('IfcFurniture', 'Outdoor gym', B, f'gym/{i % 3}', lambda: gym(i % 3), x=x, y=y, yaw=i * .8, ptype='NOTDEFINED')
    lawn(B, 60.4, 49.4, x1, 63.6, 25); lawn(B, 52.6, 56.8, 60.2, 63.6, 26); bed(B, 11.0, 60.9, 21.4, 63.6, 43, .8)
    for x, y in ((13.5, 40.5), (18.6, 39.6), (55.5, 37.2), (61.6, 37.6), (62.5, 53), (62.4, 60.5), (55.6, 60.4), (26.8, 59.4), (47.6, 36.2), (12.4, 62.2)): tree(B, x, y)
    # Level 3: the courts and the lawn at the far end.
    dz2 = Z2 - Z3; edge(B, E2, Z2, Z3, ((x0, 21.7), (24.8, 53.0), (63.0 + .3, x1))); h.put('IfcStair', 'Garden steps', B, 'gsteps2', lambda: steps(5, dz2 / 5, .36, 2.7), x=21.9, y=E2 - .3, ptype='STRAIGHT_RUN_STAIR'); h.put('IfcRamp', 'Garden ramp', B, 'gramp', None, x=53.0, y=E2 - .15, ptype='STRAIGHT_RUN_RAMP')
    walk(C, x0, 66.0, x1, 69.4, 13); walk(C, 21.6, 69.4, 25.4, 92.6, 15); walk(C, 48.4, 69.4, 51.2, 92.6, 16); walk(C, 11.0, 92.6, x1, 95.0, 17)
    names = ('Turf and lines', 'Glass', 'Mesh and frame', 'Net', 'Lamps')
    for ci, (cx, cy) in enumerate(CT):
        for nm, (cls, pt), i in zip(names, (('IfcSlab', 'PAVING'), ('IfcPlate', 'SHEET'), ('IfcRailing', 'FENCE'), ('IfcFurniture', 'NOTDEFINED'), ('IfcLightFixture', 'DIRECTIONSOURCE')), range(5)):
            h.put(cls, f'Paddle court {ci + 1}: {nm.lower()}', C, f'court/{i}', lambda: paddle_court()[i], x=cx, y=cy, yaw=-.006, ptype=pt, props={'Length_m': 20.0, 'Width_m': 10.0} if i == 0 else None)
    walk(C, 25.4, 69.4, 48.4, 70.0, 18) ; walk(C, 25.4, 91.0, 48.4, 92.6, 19)
    lawn(C, 11.0, 69.6, 21.4, 92.4, 27); lawn(C, 51.4, 69.6, x1, 92.4, 28)
    for x, y in ((14, 73.4), (19, 79.0), (13.6, 85), (18.2, 90), (54.6, 72.8), (61, 77), (56, 83), (62, 89.4)): tree(C, x, y)
    for x, y, yw in ((23.0, 74.5, PI / 2), (23.0, 85.5, PI / 2), (50.4, 80.0, -PI / 2)): h.put('IfcFurniture', 'Garden bench', C, 'gbench', lambda: garden_bench(), x=x - .9 if yw > 0 else x + .4, y=y, yaw=yw, ptype='NOTDEFINED')
    # ── Lights, bins, bicycles ──
    for lv, pts in ((A, [(8, 25.7), (20, 25.7), (33.9, 26.0), (39.7, 26.0), (52, 25.7), (66, 25.7)]), (B, [(21.9, 42.0), (24.6, 50.0), (21.9, 58.0), (49.8, 40.0), (52.1, 48.0), (49.8, 57.0)]), (C, [(21.9, 71.0), (25.0, 80.0), (21.9, 89.0), (48.7, 72.0), (50.9, 88.0)])):
        for i, (x, y) in enumerate(pts): (h.put('IfcLightFixture', 'Lamp post', lv, 'post', H.lamp_post, x=x, y=y, ptype='POINTSOURCE') if i % 3 == 1 else h.put('IfcLightFixture', 'Path light', lv, 'plight', H.path_light, x=x, y=y, ptype='POINTSOURCE'))
    for lv, x, y in ((A, 33.6, 21.6), (B, 21.95, 49.0), (B, 52.0, 42.0), (C, 25.0, 68.9)): h.put('IfcFurniture', 'Litter bin', lv, 'litter', H.litter_bin, x=x, y=y, ptype='NOTDEFINED')
    h.put('IfcFurniture', 'Bicycle stands', A, 'rack', H.bike_rack, x=41.0, y=26.4 - 1.6, ptype='NOTDEFINED') if False else None
    # ── The way in: gatehouse, foot gate, barrier for the ambulance and the movers; fence on the street lines ──
    h.put('IfcBuildingElementProxy', 'Gatehouse', A, 'gatehouse', gatehouse, x=1.6, y=26.2, ptype='NOTDEFINED'); m.space('Gatehouse', 'Cabin of the caretaker', A, 6.2, 2.5)
    h.put('IfcDoor', 'Vehicle barrier', A, 'barrier', barrier, x=.7, y=21.4, yaw=PI / 2, ptype='BOOM_BARRIER')
    FH = 1.9; P = lambda a, b, x, nm: h.put('IfcRailing', nm, A, f'per/{round(b - a, 2)}', lambda: fence(b - a, FH, 'paint-dark', .11, -1.2), x=x, y=a, yaw=PI / 2, ptype='FENCE')
    P(14.4, 21.1, .12, 'Fence to the street'); P(26.9, 31.8, .12, 'Fence to the street'); P(14.4, 21.1, X - .12, 'Fence to the street'); P(24.2, 31.8, X - .12, 'Fence to the street')
    h.put('IfcDoor', 'Street gate for people', A, 'gate/street', lambda: gate(1.25, FH, 'paint-dark', .7), x=.12, y=25.5, yaw=PI / 2, ptype='GATE')
    for i in range(2): h.put('IfcDoor', 'Emergency gate', A, 'gate/em', lambda: gate(1.4, FH), x=X - .12, y=21.15 + i * 1.5, yaw=PI / 2, ptype='GATE')
    FAR = m.storey('Far fence', Z3 - .5)
    for x in (.1, X - .4): h.put('IfcRailing', 'Fence to the street', FAR, 'per/far', lambda: fence(17.8, 2.3, 'paint-dark', .11, -1.6), x=x, y=93.0, yaw=PI / 2, ptype='FENCE')
    for n, long, lv, ar in (('Pool', 'Pool and its deck', B, 640), ('Playground', 'Playground', B, 160), ('Pergola', 'Pergola and barbecue', B, 110), ('Gym', 'Outdoor gym', B, 50), ('Court 1', 'Paddle court', C, 200), ('Court 2', 'Paddle court', C, 200)): m.space(n, long, lv, ar, 3.0, 'EXTERNAL')
    m.pset('IFCVO_Community', [m.facility], {'DataStatus': 'DEMO', 'SharedBy': '4 blocks', 'PoolOutline': 'OpenStreetMap way 1527265668', 'CourtOutlines': 'OpenStreetMap ways 1527265667 and 1527265666'}, 'community')
    h.write('community-garden-las-tablas.ifc')


def slat_screen(L, hh):
    k = Kit()
    for i in range(round(hh / .12)): k.box('wood-b' if i % 3 == 0 else 'wood-a', 0, -.012, .06 + i * .12, L, .012, .06 + i * .12 + .1)
    for i in range(4): x = i * (L - .06) / 3; k.box('steel-dark', x, -.035, 0, x + .06, -.012, hh + .04)
    return k


def garden_bench():
    k = Kit()
    for i in range(4): k.soft('wood-a', -.9, -.23 + i * .115, .42, .9, -.23 + i * .115 + .1, .46, .012, 'x')
    for i in range(3): k.soft('wood-a', -.9, .24 + i * .035, .55 + i * .12, .9, .27 + i * .035, .55 + i * .12 + .1, .01, 'x')
    for x in (-.65, .65): k.tube('steel-dark', [(x, -.2, 0), (x, -.2, .4), (x, .22, .4), (x, .33, .9)], .022, 8).tube('steel-dark', [(x, .22, .4), (x, .26, 0)], .022, 8)
    return k
