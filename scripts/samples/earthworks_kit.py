"""Digging and filling a hillside, exactly: the ground as flat triangles, pits as planes, and what lies between.

    s = Surface(ground, x0, y0, x1, y1)        # the ground as it is
    cut = s.dig(pit(-5, -9, 5, -5, z=-0.5, slope=1.0))   # what the pit takes OUT OF THE GROUND: never air
    fill = s.fill([rect(-5, -9, 5, -5)], plane(z=2.8))   # what is put back up to a level
    volume(cut); shell(cut)                    # cubic metres, and a closed skin for the file

Every piece is a convex outline with a flat top and a flat bottom, so volumes are sums, not
estimates, and one cube of soil is only ever in one piece: a second pit takes what the first left.
"""
import json
import math

EPS = 1e-7


class Ground:
    """Heights on a square grid; each square is two triangles, split from its lower left to its upper right corner."""
    def __init__(self, path):
        g = json.load(open(path)); self.x0, self.y0, self.d, self.base = g['x0'], g['y0'], g['d'], g['z0']
        self.h = [[c / 100 for c in r] for r in g['cm']]; self.nx, self.ny = len(self.h[0]) - 1, len(self.h) - 1

    def __call__(self, x, y):
        a, b = (x - self.x0) / self.d, (y - self.y0) / self.d; i, j = max(0, min(self.nx - 1, math.floor(a))), max(0, min(self.ny - 1, math.floor(b)))
        f, g, h = a - i, b - j, self.h; q = h[j][i]
        return q + (h[j][i + 1] - q) * f + (h[j + 1][i + 1] - h[j][i + 1]) * g if f >= g else q + (h[j + 1][i + 1] - h[j + 1][i]) * f + (h[j + 1][i] - q) * g

    def triangles(self):
        X, Y, d, h = self.x0, self.y0, self.d, self.h
        for j in range(self.ny):
            for i in range(self.nx):
                a, b, c, e = [(X + p * d, Y + q * d) for p, q in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))]
                sx, sy = (h[j][i + 1] - h[j][i]) / d, (h[j + 1][i + 1] - h[j][i + 1]) / d; yield [a, b, c], (sx, sy, h[j][i] - sx * a[0] - sy * a[1])
                sx, sy = (h[j + 1][i + 1] - h[j + 1][i]) / d, (h[j + 1][i] - h[j][i]) / d; yield [a, c, e], (sx, sy, h[j][i] - sx * a[0] - sy * a[1])


def plane(z=0.0, sx=0.0, sy=0.0, at=(0, 0)): return sx, sy, z - sx * at[0] - sy * at[1]
def z_of(p, q): return p[0] * q[0] + p[1] * q[1] + p[2]
def rect(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
def area(p): return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) / 2


def split(poly, h):
    """The outline on the side where a x + b y + c >= 0, and the rest."""
    v = [h[0] * x + h[1] * y + h[2] for x, y in poly]
    if min(v) >= -EPS: return poly, None
    if max(v) <= EPS: return None, poly
    a, b = [], []
    for (p, u), (q, w) in zip(zip(poly, v), list(zip(poly, v))[1:] + [(poly[0], v[0])]):
        if u >= -EPS: a.append(p)
        if u <= EPS: b.append(p)
        if (u > EPS and w < -EPS) or (u < -EPS and w > EPS): t = u / (u - w); m = (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t); a.append(m); b.append(m)
    ok = lambda p: p if len(p) > 2 and area(p) > 1e-7 else None
    return ok(a), ok(b)


def inside(poly, cell):
    """The part of a convex outline inside a convex cell, and the pieces outside it."""
    out = []
    for (x0, y0), (x1, y1) in zip(cell, cell[1:] + cell[:1]):
        L = math.hypot(x1 - x0, y1 - y0); h = (-(y1 - y0) / L, (x1 - x0) / L, ((y1 - y0) * x0 - (x1 - x0) * y0) / L)
        poly, rest = split(poly, h)
        if rest: out.append(rest)
        if not poly: return None, out
    return poly, out


def pit(x0, y0, x1, y1, z, slope=None, sides='wesn', reach=9.0):
    """A pit with a flat bottom: outlines and planes. `slope`: rise over run of the sides named (1.0 = 45 degrees); the others are upright."""
    cells = [(rect(x0, y0, x1, y1), plane(z))]
    if not slope: return cells
    r = reach; w, e, s, n = (c in sides for c in 'wesn')
    if w: cells.append(([(x0 - r, y0 - r if s else y0), (x0, y0), (x0, y1), (x0 - r, y1 + r if n else y1)], plane(z, sx=-slope, at=(x0, 0))))
    if e: cells.append(([(x1, y0), (x1 + r, y0 - r if s else y0), (x1 + r, y1 + r if n else y1), (x1, y1)], plane(z, sx=slope, at=(x1, 0))))
    if s: cells.append(([(x0 - r if w else x0, y0 - r), (x1 + r if e else x1, y0 - r), (x1, y0), (x0, y0)], plane(z, sy=-slope, at=(0, y0))))
    if n: cells.append(([(x0, y1), (x1, y1), (x1 + r if e else x1, y1 + r), (x0 - r if w else x0, y1 + r)], plane(z, sy=slope, at=(0, y1))))
    return cells


class Surface:
    """The top of the ground, as it is now: pieces (outline, plane, what it is: 'g' the hillside, 'c' a cut face, 'f' a fill)."""
    def __init__(self, ground, x0, y0, x1, y1):
        self.p = []
        for tri, pl in ground.triangles():
            q, _ = inside(tri, rect(x0, y0, x1, y1))
            if q: self.p.append((q, pl, 'g'))

    def copy(self): s = Surface.__new__(Surface); s.p = list(self.p); return s

    def _work(self, cells, sign, tag, limit=None):
        keep, took = [], []
        for poly, top, t in self.p:
            todo = [poly]
            for cell, pl in cells:
                rest = []
                for q in todo:
                    hit, out = inside(q, cell); rest += out
                    if not hit: continue
                    d = tuple(sign * (a - b) for a, b in zip(top, pl)); yes, no = split(hit, d)
                    if no: keep.append((no, top, t))
                    if yes:
                        if max(d[0] * x + d[1] * y + d[2] for x, y in yes) < 1e-4: keep.append((yes, top, t)); continue
                        took.append((yes, top, pl, t) if sign > 0 else (yes, pl, top, t)); keep.append((yes, pl, tag))
                todo = rest
                if not todo: break
            keep += [(q, top, t) for q in todo]
        self.p = keep; return took

    def dig(self, cells): return self._work(cells, 1, 'c')
    def strip(self, outlines, depth):
        """A layer of one thickness off the top, over a slope as over a flat."""
        took, keep = [], []
        for poly, top, t in self.p:
            todo = [poly]
            for cell in outlines:
                rest = []
                for q in todo:
                    hit, out = inside(q, cell); rest += out
                    if hit: low = (top[0], top[1], top[2] - depth); took.append((hit, top, low, t)); keep.append((hit, low, 'c'))
                todo = rest
            keep += [(q, top, t) for q in todo]
        self.p = keep; return took

    def fill(self, outlines, top): return self._work([(o, top) for o in outlines], -1, 'f')

    def back_to(self, other):
        """Filled up to an earlier surface wherever this one is lower."""
        took, keep = [], self.p
        for poly, top, _ in other.p:
            box = (min(p[0] for p in poly), min(p[1] for p in poly), max(p[0] for p in poly), max(p[1] for p in poly)); nxt = []
            for q, pl, t in keep:
                if t == 'g' or max(p[0] for p in q) <= box[0] or min(p[0] for p in q) >= box[2] or max(p[1] for p in q) <= box[1] or min(p[1] for p in q) >= box[3]: nxt.append((q, pl, t)); continue
                hit, out = inside(q, poly); nxt += [(o, pl, t) for o in out]
                if not hit: continue
                yes, no = split(hit, tuple(a - b for a, b in zip(top, pl)))
                if no: nxt.append((no, pl, t))
                if yes: took.append((yes, top, pl, 'f')); nxt.append((yes, top, 'f'))
            keep = nxt
        self.p = keep; return took

    def at(self, x, y):
        for poly, pl, _ in self.p:
            if all((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) >= -1e-9 for a, b in zip(poly, poly[1:] + poly[:1])): return z_of(pl, (x, y))

    def solid(self, bottom): return [(q, pl, plane(bottom), t) for q, pl, t in self.p]


def volume(pieces):
    """Outline times mean height, triangle by triangle: exact for flat tops and bottoms."""
    v = 0.0
    for poly, top, bot, *_ in pieces:
        for a, b in zip(poly[1:], poly[2:]): v += area([poly[0], a, b]) * sum(z_of(top, p) - z_of(bot, p) for p in (poly[0], a, b)) / 3
    return v


def plan_area(pieces): return sum(area(p[0]) for p in pieces)


def shell(k, pieces, mats, side, under=None):
    """The closed skin of the pieces. `mats`: material of the top by its tag (or one for all); `side`, `under` of the rest."""
    key = lambda p: (round(p[0], 4), round(p[1], 4)); pts = {}
    for q in pieces:
        for p in q[0]: pts.setdefault((math.floor(p[0]), math.floor(p[1])), {})[key(p)] = key(p)
    def ring(poly):
        """The outline with every corner of a neighbour that lies on its sides: no gaps between the triangles."""
        out = []
        for a, b in zip(poly, poly[1:] + poly[:1]):
            a, b = key(a), key(b)
            if a == b: continue
            L = math.dist(a, b); on = []
            for i in range(math.floor(min(a[0], b[0]) - .01), math.floor(max(a[0], b[0]) + .01) + 1):
                for j in range(math.floor(min(a[1], b[1]) - .01), math.floor(max(a[1], b[1]) + .01) + 1):
                    for c in pts.get((i, j), ()):
                        t = ((c[0] - a[0]) * (b[0] - a[0]) + (c[1] - a[1]) * (b[1] - a[1])) / L
                        if 1e-4 < t < L - 1e-4 and abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / L < 2.5e-4: on.append((t, c))
            out += [a] + [c for _, c in sorted(on)]
        return out
    edges = {}
    for poly, top, bot, *tag in pieces:
        r = ring(poly); n = len(r); mat = mats[tag[0]] if isinstance(mats, dict) else mats
        up = [(*p, z_of(top, p)) for p in r]; low = [(*p, z_of(bot, p)) for p in r]
        # Fanned from a corner that sees every other one at an angle; from the middle when there is none.
        s = next((s for s in range(n) if all(area([r[s], r[(s + i) % n], r[(s + i + 1) % n]]) > 1e-5 for i in range(1, n - 1))), None)
        if s is None and n > 3:
            c = (sum(p[0] for p in r) / n, sum(p[1] for p in r) / n); cu, cl = (*c, z_of(top, c)), (*c, z_of(bot, c))
            for i in range(n): k[mat].face(cu, up[i], up[(i + 1) % n]); k[under or side].face(cl, low[(i + 1) % n], low[i])
        else:
            idx = [((s or 0) + i) % n for i in range(n)]
            for a, b in zip(idx[1:], idx[2:]): k[mat].face(up[idx[0]], up[a], up[b]); k[under or side].face(low[idx[0]], low[b], low[a])
        for i in range(n): edges[r[i], r[(i + 1) % n]] = (up[i], up[(i + 1) % n], low[(i + 1) % n], low[i])
    for (a, b), (ua, ub, lb, la) in edges.items():
        o = edges.get((b, a))
        if o is None: spans = [((ua, ub), (la, lb))]
        else:                                                  # only where one of the two is higher or lower
            spans = [((ua, ub), (o[1], o[0])), ((o[2], o[3]), (la, lb))]
        for (ta, tb), (fa, fb) in spans:
            ga, gb = ta[2] - fa[2], tb[2] - fb[2]
            if max(ga, gb) < 2e-4: continue
            if min(ga, gb) < -2e-4: t = ga / (ga - gb); m = tuple(ta[c] + (tb[c] - ta[c]) * t for c in range(3)); ta, tb, fa, fb = (ta, m, fa, m) if ga > 0 else (m, tb, m, fb)
            k[side].face(fa, fb, tb, ta)
    return k
