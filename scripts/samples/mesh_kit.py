"""Small solid pieces as triangles, for the station demo: boxes with their edges
taken off, turned and swept shapes, tiled faces, letters with real outlines.

Metres. No IFC here: a `Kit` is a set of meshes by material, and the script that
builds the file turns each into one IfcTriangulatedFaceSet.
"""
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
GLYPHS = os.path.join(HERE, 'station-glyphs.json')   # outlines of the letters used, from Noto Sans CJK JP (SIL OFL 1.1)
FONTS = {'b': '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', 'm': '/usr/share/fonts/opentype/noto/NotoSansCJK-Medium.ttc'}
_glyphs = json.load(open(GLYPHS)) if os.path.exists(GLYPHS) else {}
_new = False


class Mesh:
    def __init__(self): self.v, self.f, self._i = [], [], {}

    def p(self, x, y, z):
        k = (round(x, 4) + 0.0, round(y, 4) + 0.0, round(z, 4) + 0.0)
        if k not in self._i: self._i[k] = len(self.v); self.v.append(k)
        return self._i[k]

    def face(self, *pts):
        """A flat convex face, counter-clockwise from outside."""
        i = [self.p(*q) for q in pts]
        for a, b in zip(i[1:], i[2:]):
            if len({i[0], a, b}) == 3: self.f.append((i[0], a, b))


class Kit:
    def __init__(self): self.m = {}

    def __getitem__(self, mat):
        if mat not in self.m: self.m[mat] = Mesh()
        return self.m[mat]

    def merge(self, other, x=0, y=0, z=0, yaw=0.0, swap=None):
        c, s = math.cos(yaw), math.sin(yaw)
        for mat, o in other.m.items():
            me = self[(swap or {}).get(mat, mat)]
            for t in o.f: me.f.append(tuple(me.p(o.v[i][0] * c - o.v[i][1] * s + x, o.v[i][0] * s + o.v[i][1] * c + y, o.v[i][2] + z) for i in t))
        return self

    # ── Boxes ────────────────────────────────────────────────────────────────
    def box(self, mat, x0, y0, z0, x1, y1, z1, skip=''):
        """`skip`: faces nobody can see, of -x +x -y +y -z +z as  w e s n b t."""
        m = self[mat]
        if 'b' not in skip: m.face((x0, y0, z0), (x0, y1, z0), (x1, y1, z0), (x1, y0, z0))
        if 't' not in skip: m.face((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1))
        if 's' not in skip: m.face((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1))
        if 'n' not in skip: m.face((x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1))
        if 'w' not in skip: m.face((x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1))
        if 'e' not in skip: m.face((x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1))
        return self

    def soft(self, mat, x0, y0, z0, x1, y1, z1, r=0.012, axis='z'):
        """A box with the four edges along `axis` taken off."""
        R = min(r, (x1 - x0) / 2.01, (y1 - y0) / 2.01, (z1 - z0) / 2.01)
        ring = lambda a0, b0, a1, b1: [(a0 + R, b0), (a1 - R, b0), (a1, b0 + R), (a1, b1 - R), (a1 - R, b1), (a0 + R, b1), (a0, b1 - R), (a0, b0 + R)]
        if axis == 'z': return self.prism(mat, ring(x0, y0, x1, y1), 'z', z0, z1)
        if axis == 'x': return self.prism(mat, ring(y0, z0, y1, z1), 'x', x0, x1)
        return self.prism(mat, ring(x0, z0, x1, z1), 'y', y0, y1)

    def prism(self, mat, pts, axis, a, b, caps=True):
        """An outline pushed along an axis: (x, y) up z, (y, z) along x, (x, z) along y."""
        m = self[mat]
        if sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:] + pts[:1])) < 0: pts = pts[::-1]
        at = {'z': lambda p, t: (p[0], p[1], t), 'x': lambda p, t: (t, p[0], p[1]), 'y': lambda p, t: (p[0], t, p[1])}[axis]
        flip = axis == 'y'
        put = lambda *q: m.face(*(q[::-1] if flip else q))
        for p, q in zip(pts, pts[1:] + pts[:1]): put(at(p, a), at(q, a), at(q, b), at(p, b))
        if caps:
            for tri in _ears(pts): put(*(at(pts[i], b) for i in tri)); put(*(at(pts[i], a) for i in reversed(tri)))
        return self

    # ── Turned and swept ─────────────────────────────────────────────────────
    def lathe(self, mat, prof, n=32, x=0, y=0, cap=''):
        """(radius, height) from the bottom up."""
        m = self[mat]
        cs = [(math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n)) for i in range(n + 1)]
        for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
            for (c0, s0), (c1, s1) in zip(cs, cs[1:]): m.face((x + r0 * c0, y + r0 * s0, z0), (x + r0 * c1, y + r0 * s1, z0), (x + r1 * c1, y + r1 * s1, z1), (x + r1 * c0, y + r1 * s0, z1))
        if 't' in cap: m.face(*[(x + prof[-1][0] * c, y + prof[-1][0] * s, prof[-1][1]) for c, s in cs[:-1]])
        if 'b' in cap: m.face(*[(x + prof[0][0] * c, y + prof[0][0] * s, prof[0][1]) for c, s in cs[:-1]][::-1])
        return self

    def tube(self, mat, path, r, n=8, flat=1.0, caps=True):
        """A round bar along a path of points; `flat` squashes it across (a handrail belt)."""
        m, rings = self[mat], []
        for i, p in enumerate(path):
            a, b = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
            d = [b[k] - a[k] for k in range(3)]; L = math.hypot(*d) or 1; d = [c / L for c in d]
            up = (0, 0, 1) if abs(d[2]) < 0.95 else (1, 0, 0)
            sx = (d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]); L = math.hypot(*sx); sx = [c / L for c in sx]
            u = (sx[1] * d[2] - sx[2] * d[1], sx[2] * d[0] - sx[0] * d[2], sx[0] * d[1] - sx[1] * d[0])
            off = math.pi / n
            rings.append([tuple(p[k] + r * (math.cos(off + 2 * math.pi * j / n) * sx[k] + flat * math.sin(off + 2 * math.pi * j / n) * u[k]) for k in range(3)) for j in range(n)])
        for A, B in zip(rings, rings[1:]):
            for j in range(n): m.face(A[j], B[j], B[(j + 1) % n], A[(j + 1) % n])
        if caps: m.face(*rings[0]); m.face(*rings[-1][::-1])
        return self

    # ── Faces ────────────────────────────────────────────────────────────────
    def quad(self, mat, a, b, c, d): self[mat].face(a, b, c, d); return self

    def tiles(self, mats, x0, x1, dx, rows, z, gap=0.005, up=True, seed=1, skip=None, shift=0.0):
        """Tiles from x0 to x1 in rows between lines y = f(x). `mats` is what a tile is made of, picked by its place."""
        n = max(1, round((x1 - x0) / dx)); w = (x1 - x0) / n; g = gap / 2
        for r, (lo, hi) in enumerate(rows):
            s = (shift * w if r % 2 else 0.0)
            edges = [x0] + [x0 + i * w + s for i in range(0 if s else 1, n)] + [x1]
            for i, (a, b) in enumerate(zip(edges, edges[1:])):
                if b - a < 0.02 or (skip and skip(a, b, (lo(a) + hi(a)) / 2)): continue
                m = self[mats[_pick(i, r, seed) % len(mats)]]
                q = [(a + g, lo(a + g) + g, z), (b - g, lo(b - g) + g, z), (b - g, hi(b - g) - g, z), (a + g, hi(a + g) - g, z)]
                m.face(*(q if up else q[::-1]))
        return self

    # ── Letters ──────────────────────────────────────────────────────────────
    def text(self, mat, s, h, x=0.0, y=0.0, z=0.0, face='-y', align='c', font='b', track=0.0):
        """Flat letters `h` high (capitals), standing on z, read from `face`: -y, +y or up."""
        m, pen, runs = self[mat], 0.0, []
        for ch in s:
            g = glyph(ch, font); runs.append((pen, g)); pen += g['w'] + track
        k = h / 0.733; W = (pen - track) * k
        ox = {'c': -W / 2, 'l': 0.0, 'r': -W}[align]
        for at_, g in runs:
            pts = g['v']
            for t in g['t']:
                q = [(ox + (at_ + pts[i][0]) * k, pts[i][1] * k) for i in t]
                if face == '-y': m.face(*[(x + a, y, z + b) for a, b in q])
                elif face == '+y': m.face(*[(x - a, y, z + b) for a, b in q])
                else: m.face(*[(x + a, y + b, z) for a, b in q])
        return self


def _pick(i, r, seed):
    n = (i * 73856093) ^ (r * 19349663) ^ (seed * 83492791)
    n = (n ^ (n >> 13)) * 1274126177 & 0xffffffff
    return (n ^ (n >> 16)) & 0xffff


def _ears(pts):
    """Triangles of a simple outline, counter-clockwise."""
    idx, out = list(range(len(pts))), []
    area = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    while len(idx) > 3:
        for k in range(len(idx)):
            i, j, l = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            a, b, c = pts[i], pts[j], pts[l]
            s = area(a, b, c)
            if s < -1e-12: continue
            if s > 1e-12 and any(area(a, b, pts[q]) > -1e-12 and area(b, c, pts[q]) > -1e-12 and area(c, a, pts[q]) > -1e-12 and pts[q] not in (a, b, c) for q in idx if q not in (i, j, l)): continue
            if s > 1e-12: out.append((i, j, l))
            idx.pop(k); break
        else: idx.pop(0)
    if len(idx) == 3: out.append(tuple(idx))
    return out


def glyph(ch, font='b'):
    """Triangles of one letter, 1 = the em. Made once with the font and kept in the repository, so the build needs no font."""
    global _new
    key = f'{font}{ch}'
    if key in _glyphs: return _glyphs[key]
    from fontTools.ttLib import TTFont
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    import shapely
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    if font not in _open: _open[font] = TTFont(FONTS[font], fontNumber=0)
    ft = _open[font]; gs, em = ft.getGlyphSet(), ft['head'].unitsPerEm
    name = ft.getBestCmap()[ord(ch)]; pen = DecomposingRecordingPen(gs); gs[name].draw(pen)
    rings, cur = [], []
    for op, a in pen.value:
        if op == 'moveTo': cur = [a[0]]
        elif op == 'lineTo': cur.append(a[0])
        elif op == 'curveTo':
            p0, (p1, p2, p3) = cur[-1], a
            for t in (0.25, 0.5, 0.75, 1.0): u = 1 - t; cur.append(tuple(u ** 3 * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t ** 3 * p3[k] for k in (0, 1)))
        elif op in ('closePath', 'endPath') and len(cur) > 2: rings.append(cur)
    shape = Polygon()
    for r in sorted((Polygon(r).buffer(0) for r in rings), key=lambda p: -p.area): shape = shape.symmetric_difference(r) if shape.contains(r.representative_point()) else unary_union([shape, r])
    shape = shape.simplify(em * 0.0015)
    v, ix, tris = [], {}, []
    for poly in getattr(shape, 'geoms', [shape]):
        if poly.is_empty: continue
        for t in shapely.constrained_delaunay_triangles(poly).geoms:
            c = list(shapely.geometry.polygon.orient(t).exterior.coords)[:3]; tri = []
            for q in c:
                q = (round(q[0] / em, 4), round(q[1] / em, 4))
                if q not in ix: ix[q] = len(v); v.append(q)
                tri.append(ix[q])
            tris.append(tri)
    _glyphs[key] = {'w': round(gs[name].width / em, 4), 'v': v, 't': tris}; _new = True
    return _glyphs[key]


_open = {}


def save_glyphs():
    if _new: json.dump(dict(sorted(_glyphs.items())), open(GLYPHS, 'w'), ensure_ascii=False, separators=(',', ':'))
