"""Pieces of a mountain road: an axis to sweep along, stone walls, tunnel lining, signs,
barriers, booths, fans. Built from the solids of mesh_kit; no IFC here.

Sizes are the usual ones for each thing. Metres.
"""
import json
import math
import os

import mesh_kit
from mesh_kit import Kit

HERE = os.path.dirname(os.path.abspath(__file__))
# Letters this kit needs and the station has not: kept in a file of its own, so the build needs no font.
GLYPHS = os.path.join(HERE, 'road-glyphs.json')
_station = set(mesh_kit._glyphs)
if os.path.exists(GLYPHS): mesh_kit._glyphs.update({k: v for k, v in json.load(open(GLYPHS)).items() if k not in _station})


def save_glyphs():
    if mesh_kit._new: json.dump({k: v for k, v in sorted(mesh_kit._glyphs.items()) if k not in _station}, open(GLYPHS, 'w'), ensure_ascii=False, separators=(',', ':'))


# ── Where things run ──────────────────────────────────────────────────────────
class Axis:
    """A mapped polyline as a smooth line in plan, walked by metres. `points`: metres east and north."""
    def __init__(self, points, soften=5.0):
        raw = []
        for (x0, y0), (x1, y1) in zip(points, points[1:]):
            L = math.hypot(x1 - x0, y1 - y0); n = max(1, round(L))
            raw += [(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n) for k in range(n)]
        raw.append(points[-1])
        w = [math.exp(-(k / soften) ** 2 / 2) for k in range(-15, 16)] if soften else [1.0]
        r, W = len(w) // 2, sum(w)
        at = lambda i: raw[i] if 0 <= i < len(raw) else tuple(2 * raw[0 if i < 0 else -1][k] - raw[-i if i < 0 else 2 * len(raw) - 2 - i][k] for k in (0, 1))
        self.p = [tuple(sum(w[j + r] * at(i + j)[k] for j in range(-r, r + 1)) / W for k in (0, 1)) for i in range(len(raw))]
        self.s = [0.0]
        for a, b in zip(self.p, self.p[1:]): self.s.append(self.s[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
        self.length = self.s[-1]
        self.o, self.yaw = self.p[0], math.atan2(self.p[3][1] - self.p[0][1], self.p[3][0] - self.p[0][0])

    def _i(self, s):
        lo, hi = 0, len(self.s) - 2
        while lo < hi:
            m = (lo + hi + 1) // 2
            if self.s[m] <= s: lo = m
            else: hi = m - 1
        return lo

    def heading(self, s):
        """In the frame of the model: 0 along its x."""
        d = lambda q: (lambda i: math.atan2(self.p[i + 1][1] - self.p[i][1], self.p[i + 1][0] - self.p[i][0]))(self._i(q))
        a, b = d(max(0, s - 1.5)), d(min(self.length, s + 1.5))
        return (a + b) / 2 - self.yaw if abs(a - b) < 3 else a - self.yaw

    def world(self, s, y=0.0):
        """Metres east and north of the map's reference point."""
        i = self._i(s); k = (s - self.s[i]) / (self.s[i + 1] - self.s[i]); a, b = self.p[i], self.p[i + 1]
        h = self.heading(s) + self.yaw
        return a[0] + (b[0] - a[0]) * k - math.sin(h) * y, a[1] + (b[1] - a[1]) * k + math.cos(h) * y

    def at(self, s, y=0.0):
        """In the frame of the model."""
        x, n = self.world(s, y); x -= self.o[0]; n -= self.o[1]; c, q = math.cos(self.yaw), math.sin(self.yaw)
        return x * c + n * q, -x * q + n * c


class Ground:
    """The relief the map draws, read once and kept: heights on grids, metres."""
    def __init__(self, path): self.grids = json.load(open(path))['grids']

    def __call__(self, x, y):
        for g in self.grids:
            i, j = (x - g['x0']) / g['d'], (y - g['y0']) / g['d']; a, b = math.floor(i), math.floor(j); h = g['dm']
            if a < 0 or b < 0 or b + 1 >= len(h) or a + 1 >= len(h[0]): continue
            f, k = i - a, j - b
            return ((h[b][a] * (1 - f) + h[b][a + 1] * f) * (1 - k) + (h[b + 1][a] * (1 - f) + h[b + 1][a + 1] * f) * k) / 10
        raise ValueError(f'no ground at {x}, {y}')


def stations(a, b, step):
    n = max(1, math.ceil((b - a) / step - 1e-6)); return [a + (b - a) * i / n for i in range(n + 1)]


class Sweep:
    """Draws along an axis: (s, y, z) with z over the road's own level at s.

    `beside`: metres to the left, for the second tube of a pair. `skew`: (s, degrees): there the
    hill meets the road at a slant, and what stands across it turns that much, straight again in 20 m.
    """
    def __init__(self, axis, level, beside=0.0, skew=None): self.axis, self.level, self.beside, self.skew = axis, level, beside, skew

    def pt(self, s, y, z=0.0):
        q = s
        if self.skew: q = s + y * math.tan(math.radians(self.skew[1])) * max(0.0, 1.0 - abs(s - self.skew[0]) / 20.0)
        x, n = self.axis.at(q, y + self.beside); return x, n, self.level(s) + z

    def strip(self, k, mat, a, b, y0, y1, z0=0.0, z1=None, step=5.0):
        """A ribbon seen from above: y0 the right edge, y1 the left. Edges may be functions of s."""
        f = lambda v: v if callable(v) else (lambda _: v)
        y0, y1, z0 = f(y0), f(y1), f(z0); z1 = z0 if z1 is None else f(z1); ss = stations(a, b, step)
        for s, t in zip(ss, ss[1:]): k[mat].face(self.pt(s, y0(s), z0(s)), self.pt(t, y0(t), z0(t)), self.pt(t, y1(t), z1(t)), self.pt(s, y1(s), z1(s)))
        return k

    def bar(self, k, mat, a, b, prof, step=5.0, caps=True):
        """A closed outline (y, z), counter-clockwise looking back along the axis, pushed along it."""
        ss = stations(a, b, step); m = k[mat]; rings = [[self.pt(s, y, z) for y, z in prof] for s in ss]
        if sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(prof, prof[1:] + prof[:1])) < 0: rings = [r[::-1] for r in rings]; prof = prof[::-1]
        for A, B in zip(rings, rings[1:]):
            for j in range(len(A)): i = (j + 1) % len(A); m.face(A[i], A[j], B[j], B[i])
        if caps:
            for tri in mesh_kit._ears(prof): m.face(*[rings[0][i] for i in reversed(tri)]); m.face(*[rings[-1][i] for i in tri])
        return k

    def dashes(self, k, mat, a, b, y, w, on, off, z=0.012):
        s = a
        while s < b: self.strip(k, mat, s, min(b, s + on), y - w / 2, y + w / 2, z, step=4); s += on + off
        return k


# ── Stone ─────────────────────────────────────────────────────────────────────
def _rnd(*n):
    h = 2166136261
    for v in n: h = ((h ^ (int(v) & 0xffffffff)) * 16777619) & 0xffffffff
    h ^= h >> 13; h = (h * 1274126177) & 0xffffffff
    return ((h ^ (h >> 16)) & 0xffff) / 65535


def masonry(k, L, foot, top, put, tones, mortar='mortar', course=0.42, block=0.95, proud=0.045, seed=1, cut=None, back=True):
    """A wall of squared stone, `L` long. `foot`, `top`: heights at a length. `put(u, z, out)`: to the model.
    `cut`: a shapely area (u, z) nobody builds in. Stones are proud of their joints, each of a tone of its own."""
    from shapely.geometry import Polygon, box
    from shapely import constrained_delaunay_triangles
    from shapely.geometry.polygon import orient
    lo, hi = min(foot(L * i / 40) for i in range(41)), max(top(L * i / 40) for i in range(41))
    n = max(2, math.ceil(L / 1.5)); us = [L * i / n for i in range(n + 1)]
    outline = Polygon([(u, foot(u)) for u in us] + [(u, top(u)) for u in reversed(us)])
    if cut is not None: outline = outline.difference(cut)

    def flat(area, mat, out):
        for g in getattr(area, 'geoms', [area]):
            if g.is_empty or g.area < 1e-4 or g.geom_type != 'Polygon': continue
            for t in constrained_delaunay_triangles(g).geoms: k[mat].face(*[put(u, z, out) for u, z in list(orient(t).exterior.coords)[:3]])
    if back: flat(outline, mortar, 0.0)
    z, r, j = math.floor(lo / course) * course, 0, 0.022
    inner = outline.buffer(-0.01)
    while z < hi:
        h = course * (0.8 + 0.4 * _rnd(seed, r)); u, i = -block * _rnd(seed, r, 7), 0
        while u < L:
            w = block * (0.6 + 0.85 * _rnd(seed, r, i, 3)); q = box(u + j, z + j, u + w - j, z + h - j)
            if q.intersects(inner):
                whole = inner.contains(q); q = q if whole else q.intersection(inner); mat = tones[int(_rnd(seed, r, i, 9) * len(tones)) % len(tones)]
                out = proud * (0.55 + 0.6 * _rnd(seed, r, i, 5))
                if whole:
                    a, b, c, d = u + j, z + j, u + w - j, z + h - j; e = min(0.03, proud * 0.6)
                    F = [(a + e, b + e), (c - e, b + e), (c - e, d - e), (a + e, d - e)]; B = [(a, b), (c, b), (c, d), (a, d)]
                    k[mat].face(*[put(p, v, out) for p, v in F])
                    for m in range(4): k[mat].face(put(*B[m], 0), put(*B[(m + 1) % 4], 0), put(*F[(m + 1) % 4], out), put(*F[m], out))
                else: flat(q, mat, out)
            u += w; i += 1
        z += h; r += 1
    return k


# ── Signs and signals ─────────────────────────────────────────────────────────
def plate(mat, w, h, back='galv', t=0.03, r=0.06):
    """A sign facing -y, its foot at z 0 and its middle at x 0."""
    k = Kit(); k.soft(back, -w / 2, 0, 0, w / 2, t, h, r=r, axis='y')
    pts = lambda e: [(-w / 2 + r, e), (w / 2 - r, e), (w / 2 - e, r), (w / 2 - e, h - r), (w / 2 - r, h - e), (-w / 2 + r, h - e), (-w / 2 + e, h - r), (-w / 2 + e, r)]
    k[mat].face(*[(x, -0.004, z) for x, z in pts(0.02)]); return k


def ring(k, mat, x, y, z, r0, r1, n=32, face='-y'):
    s = 1 if face == '-y' else -1
    for i in range(n):
        a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        q = [(x + s * r * math.cos(t), y, z + r * math.sin(t)) for r, t in ((r1, a), (r1, b), (r0, b), (r0, a))]
        k[mat].face(*q) if r0 > 0 else k[mat].face(*q[:2], (x, y, z))
    return k


def round_sign(text, r=0.45, rim='red', inside='white', ink='black', size=None):
    k = Kit(); k.prism('galv', [(r * math.cos(2 * math.pi * i / 32), r + r * math.sin(2 * math.pi * i / 32)) for i in range(32)], 'y', 0, 0.03)
    ring(k, rim, 0, -0.004, r, r * 0.78, r * 0.99); ring(k, inside, 0, -0.004, r, 0, r * 0.78)
    h = size or r * 0.62; k.text(ink, text, h, 0, -0.008, r - h / 2); return k


def cross(k, mat, x, y, z, r, w):
    for s in (1, -1):
        d, n = (0.7071 * s, 0.7071), (-0.7071, 0.7071 * s)
        p = [(d[0] * a * r + n[0] * b * w / 2, d[1] * a * r + n[1] * b * w / 2) for a, b in ((-1, -s), (1, -s), (1, s), (-1, s))]
        q = [(x + a, y, z + b) for a, b in p]
        k[mat].face(*(q if (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]) > 0 else q[::-1]))
    return k


def down_arrow(k, mat, x, y, z, h, w):
    a, b = 0.17 * w, h * 0.48
    k[mat].face((x - a, y, z - h / 2 + b), (x + a, y, z - h / 2 + b), (x + a, y, z + h / 2), (x - a, y, z + h / 2))
    k[mat].face((x, y, z - h / 2), (x + w / 2, y, z - h / 2 + b), (x - w / 2, y, z - h / 2 + b)); return k


def lane_signal(state='open', a=0.7):
    """One lamp box over a lane, facing -y: a green arrow or a red cross. Foot at z 0."""
    k = Kit(); k.soft('signal-box', -a / 2, 0, 0, a / 2, 0.16, a, r=0.03, axis='y')
    k.box('signal-box', -a / 2, -0.12, a - 0.02, a / 2, 0.0, a); k.box('signal-box', -a / 2, -0.1, 0.05, -a / 2 + 0.015, 0, a); k.box('signal-box', a / 2 - 0.015, -0.1, 0.05, a / 2, 0, a)
    cross(k, 'lamp-red', 0, -0.006, a / 2, a * 0.36, a * 0.12) if state == 'closed' else down_arrow(k, 'lamp-green', 0, -0.006, a / 2, a * 0.72, a * 0.6)
    return k


def person(k, mat, x, y, z, h, run=True):
    """The running figure of an emergency way out, `h` high, facing -y, going to the right."""
    q = lambda *p: k[mat].face(*[(x + a * h, y, z + b * h) for a, b in p])
    ring(k, mat, x + 0.12 * h, y, z + 0.9 * h, 0, 0.085 * h, 14)
    q((-0.1, 0.42), (0.06, 0.38), (0.16, 0.72), (0.0, 0.78))                          # body
    q((0.1, 0.7), (0.3, 0.56), (0.34, 0.62), (0.14, 0.78)); q((-0.24, 0.52), (0.0, 0.66), (0.0, 0.76), (-0.28, 0.6))
    q((-0.02, 0.38), (0.08, 0.38), (0.24, 0.2), (0.16, 0.16)); q((0.15, 0.17), (0.2, 0.0), (0.28, 0.02), (0.24, 0.21))
    q((-0.12, 0.42), (-0.22, 0.2), (-0.14, 0.18), (0.0, 0.4)); q((-0.22, 0.2), (-0.42, 0.14), (-0.4, 0.07), (-0.14, 0.13)); return k


def way_out(left, right):
    """Green plate on a tunnel wall with the way and the metres to it both ways. Faces -y, middle at 0."""
    k = plate('green-lit', 1.5, 0.5); person(k, 'white', 0, -0.009, 0.07, 0.36)
    for s, t in ((-1, left), (1, right)):
        k.text('white', t, 0.13, s * 0.42, -0.009, 0.18)
        a = s * 0.66; k['white'].face(*([(a, -0.009, 0.16), (a + 0.06, -0.009, 0.25), (a, -0.009, 0.34)] if s > 0 else [(a, -0.009, 0.16), (a, -0.009, 0.34), (a - 0.06, -0.009, 0.25)]))
    return k


# ── Roadside ──────────────────────────────────────────────────────────────────
JERSEY = [(-0.3, 0), (0.3, 0), (0.3, 0.08), (0.17, 0.33), (0.1, 0.9), (-0.1, 0.9), (-0.17, 0.33), (-0.3, 0.08)]


def snow_pole(h=2.6):
    k = Kit(); n = 7
    for i in range(n): k.lathe('pole-red' if i % 2 else 'white', [(0.034, h * i / n), (0.034, h * (i + 1) / n)], 10, cap='t' if i == n - 1 else '')
    k.box('lamp-amber', -0.03, -0.045, h - 0.5, 0.03, -0.034, h - 0.38); return k


def light_mast(h=12.0, arms=(0,), reach=1.8):
    k = Kit(); k.lathe('galv', [(0.2, 0), (0.2, 0.03), (0.12, 0.05), (0.11, 1.0), (0.055, h)], 14, cap='t'); k.soft('galv', -0.06, -0.13, 0.6, 0.06, -0.1, 1.1, 0.02)
    k.soft('concrete', -0.35, -0.35, -0.4, 0.35, 0.35, 0.02, 0.05)
    for a in arms:
        c, s = math.cos(a), math.sin(a)
        k.tube('galv', [(0, 0, h - 0.6), (c * 0.5, s * 0.5, h - 0.1), (c * reach, s * reach, h)], 0.035, 8)
        h_ = Kit(); h_.soft('dark', reach - 0.35, -0.16, h - 0.03, reach + 0.45, 0.16, h + 0.06, 0.05); h_.box('lamp', reach - 0.28, -0.12, h - 0.04, reach + 0.38, 0.12, h - 0.03, skip='t'); k.merge(h_, yaw=a)
    return k


def guard_rail(L=4.0):
    """A bay of W-beam on posts, traffic on its +y side."""
    k = Kit(); w = [(-0.02, 0.44), (0.045, 0.49), (0.045, 0.55), (-0.02, 0.6), (0.045, 0.65), (0.045, 0.71), (-0.02, 0.76), (-0.035, 0.76), (0.02, 0.71), (0.02, 0.65), (-0.035, 0.6), (0.02, 0.55), (0.02, 0.49), (-0.035, 0.44)]
    k.prism('galv', [(y, z) for y, z in w], 'x', 0, L)
    for x in (L * 0.25, L * 0.75): k.box('galv', x - 0.03, -0.17, -0.5, x + 0.03, -0.12, 0.72); k.box('galv', x - 0.04, -0.12, 0.54, x + 0.04, -0.03, 0.66)
    k.box('lamp-amber', L * 0.5 - 0.05, 0.02, 0.57, L * 0.5 + 0.05, 0.03, 0.63); return k


def rock_fence(L=6.0, h=2.2):
    """A bay of net on posts that keeps stones and snow off the road."""
    k = Kit(); k.box('galv', -0.05, -0.06, -0.2, 0.05, 0.06, h)
    for z in (0.15, h * 0.5, h - 0.08): k.tube('galv', [(0, 0, z), (L, 0, z)], 0.012, 4, caps=False)
    n = round(L / 0.5)
    for i in range(n):
        x = L * i / n
        for s in (0, 1): k.tube('galv', [(x + (L / n) * 0, 0, 0.15 if s else h - 0.08), (min(L, x + L / n * 2), 0, h - 0.08 if s else 0.15)], 0.006, 3, caps=False) if i % 2 == 0 else None
    return k


def camera():
    k = Kit(); k.tube('white', [(0, 0, 0), (0, 0, -0.18)], 0.02, 8); b = Kit(); b.soft('white', -0.18, -0.055, -0.3, 0.2, 0.055, -0.19, 0.02, axis='x'); b.box('dark', 0.2, -0.04, -0.285, 0.205, 0.04, -0.205); b.box('white', -0.1, -0.065, -0.19, 0.27, 0.065, -0.182); return k.merge(b)


def crash_cushion(L=3.0, w=0.95):
    """Drums in a steel frame before an island; the nose is at x 0, the island at x L."""
    k = Kit(); n = 4; d = L / n
    for i in range(n):
        ww = w * (0.72 + 0.28 * i / (n - 1)); x = d * i
        k.soft('yellow' if i % 2 == 0 else 'dark', x + 0.02, -ww / 2, 0.08, x + d - 0.03, ww / 2, 0.86, 0.1); k.box('galv', x + d - 0.035, -ww / 2 - 0.05, 0.0, x + d, ww / 2 + 0.05, 0.92)
    for s in (-1, 1): k.box('galv', 0.1, s * (w / 2 + 0.05) - 0.02, 0.5, L, s * (w / 2 + 0.05) + 0.02, 0.62)
    # Chevrons on the nose, seen by who drives at it.
    for i in range(4): z = 0.12 + i * 0.18; k['dark'].face((-0.002, 0.3, z), (-0.002, 0.0, z + 0.12), (-0.002, 0.0, z + 0.2), (-0.002, 0.3, z + 0.08)); k['dark'].face((-0.002, 0.0, z + 0.12), (-0.002, -0.3, z), (-0.002, -0.3, z + 0.08), (-0.002, 0.0, z + 0.2))
    return k


# ── Tunnel equipment ──────────────────────────────────────────────────────────
def jet_fan(L=3.6, r=0.52):
    """Hangs from z 0, blows along x: housing, silencers, blades behind a grille."""
    k = Kit(); c = -r - 0.28; n = 28
    def turn(mat, prof):
        for (x0, r0), (x1, r1) in zip(prof, prof[1:]):
            for i in range(n):
                a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
                k[mat].face((x0, r0 * math.cos(b), c + r0 * math.sin(b)), (x0, r0 * math.cos(a), c + r0 * math.sin(a)), (x1, r1 * math.cos(a), c + r1 * math.sin(a)), (x1, r1 * math.cos(b), c + r1 * math.sin(b)))
    h = L / 2
    turn('steel', [(h, r - 0.09), (h, r), (0.55, r), (0.55, r + 0.05), (0.45, r + 0.05), (0.45, r), (-0.45, r), (-0.45, r + 0.05), (-0.55, r + 0.05), (-0.55, r), (-h, r), (-h, r - 0.09)][::-1])
    turn('dark', [(h, r - 0.09), (0.3, r - 0.12), (-0.3, r - 0.12), (-h, r - 0.09)])
    turn('steel', [(-0.55, 0.0), (-0.45, 0.16), (0.45, 0.16), (0.55, 0.0)])
    for s in (-1, 1):
        for i in range(8):
            a = math.pi * i / 4 + (0.2 if s > 0 else 0); e = 0.26
            k['steel'].face((s * 0.3, 0.14 * math.cos(a), c + 0.14 * math.sin(a)), (s * 0.3, (r - 0.13) * math.cos(a), c + (r - 0.13) * math.sin(a)), (s * 0.18, (r - 0.13) * math.cos(a + e), c + (r - 0.13) * math.sin(a + e)), (s * 0.18, 0.14 * math.cos(a + e), c + 0.14 * math.sin(a + e)))
            k['steel'].face((s * 0.18, 0.14 * math.cos(a + e), c + 0.14 * math.sin(a + e)), (s * 0.18, (r - 0.13) * math.cos(a + e), c + (r - 0.13) * math.sin(a + e)), (s * 0.3, (r - 0.13) * math.cos(a), c + (r - 0.13) * math.sin(a)), (s * 0.3, 0.14 * math.cos(a), c + 0.14 * math.sin(a)))
    for x in (-0.7, 0.7):
        for y in (-0.3, 0.3): k.box('galv', x - 0.04, y - 0.025, c + 0.36, x + 0.04, y + 0.025, 0.0)
        k.box('galv', x - 0.06, -0.38, -0.05, x + 0.06, 0.38, 0.0)
    return k


def tunnel_light(L=1.45):
    """LED head on a bracket: its glass looks down (-z), it hangs from z 0."""
    k = Kit(); k.soft('steel', -L / 2, -0.15, -0.16, L / 2, 0.15, -0.07, 0.03, axis='x'); k.box('lamp', -L / 2 + 0.05, -0.115, -0.165, L / 2 - 0.05, 0.115, -0.16, skip='t')
    for x in (-L * 0.32, L * 0.32): k.box('galv', x - 0.02, -0.09, -0.07, x + 0.02, 0.09, 0.0)
    return k


def sos_cabinet():
    """In a niche, facing -y: phone behind glass, two extinguishers, hose. 1.9 wide, 2.0 high."""
    k = Kit(); k.box('sos-orange', -0.95, 0.0, 0.0, 0.95, 0.4, 2.0, skip='n'); k.box('galv', -0.97, -0.02, 1.96, 0.97, 0.0, 2.02)
    # The phone
    k.soft('dark', -0.86, -0.02, 0.95, -0.36, 0.0, 1.7, 0.02, axis='y'); k.box('steel', -0.8, -0.06, 1.05, -0.42, -0.02, 1.62); k.lathe('lamp-green', [(0.05, 0)], 12); k.soft('dark', -0.76, -0.1, 1.15, -0.68, -0.06, 1.55, 0.02, axis='x'); ring(k, 'lamp-red', -0.54, -0.062, 1.18, 0, 0.045, 16)
    for i in range(12): k.box('dark', -0.62 + (i % 3) * 0.07, -0.066, 1.3 + (i // 3) * 0.065, -0.58 + (i % 3) * 0.07, -0.06, 1.34 + (i // 3) * 0.065)
    # Extinguishers behind a pane
    k.box('dark', -0.25, -0.012, 0.18, 0.28, -0.002, 1.7)
    for x in (-0.12, 0.15):
        e = Kit(); e.lathe('red', [(0.0, 0.0), (0.08, 0.0), (0.085, 0.04), (0.085, 0.5), (0.05, 0.58), (0.028, 0.6), (0.028, 0.65)], 16, cap='t'); e.box('dark', -0.05, -0.02, 0.64, 0.05, 0.02, 0.69); e.tube('dark', [(0.03, -0.03, 0.62), (0.1, -0.05, 0.5), (0.09, -0.05, 0.22)], 0.012, 6); e.box('white', -0.045, -0.0875, 0.2, 0.045, -0.0855, 0.38); k.merge(e, x, -0.12, 0.62)
    k.box('galv', -0.24, -0.2, 0.58, 0.27, -0.01, 0.62)
    # Hose reel
    for r, m in ((0.27, 'red'), (0.2, 'dark'), (0.06, 'steel')): k.prism(m, [(0.62 + r * math.cos(2 * math.pi * i / 24), 1.05 + r * math.sin(2 * math.pi * i / 24)) for i in range(24)], 'y', -0.05 - (0.3 - r) * 0.16, 0.0)
    k.text('white', 'SOS', 0.17, -0.61, -0.005, 1.75, font='b'); k.text('white', '112', 0.12, 0.62, -0.005, 1.5, font='b'); return k


def sos_box_sign():
    """Lit box over a niche, read by who comes along the road: faces -x and +x."""
    k = Kit(); k.soft('blue-lit', -0.07, -0.62, 0.0, 0.07, 0.0, 0.62, 0.02, axis='y')
    for s in (-1, 1):
        t = Kit(); t.text('white', 'SOS', 0.2, 0.31, -0.075, 0.33); t.text('white', '112', 0.14, 0.31, -0.075, 0.1); k.merge(t, 0, 0 if s > 0 else -0.62, 0, yaw=-math.pi / 2 * s) if s > 0 else k.merge(t, 0, -0.62, 0, yaw=math.pi / 2)
    return k


def escape_door(w=2.0, h=2.2):
    """Double leaf in a green frame, lit sign over it. Faces -y."""
    k = Kit(); t = 0.18
    for a, b in ((-w / 2 - t, -w / 2), (w / 2, w / 2 + t)): k.box('green', a, -0.05, 0, b, 0.12, h + t)
    k.box('green', -w / 2, -0.05, h, w / 2, 0.12, h + t)
    for s in (-1, 1):
        x0, x1 = (-w / 2 + 0.01, -0.01) if s < 0 else (0.01, w / 2 - 0.01)
        k.soft('door-grey', x0, 0.02, 0.02, x1, 0.08, h - 0.01, 0.01, axis='y'); k.box('steel', x0 + 0.08, -0.03, 1.0, x1 - 0.08, 0.0, 1.06)
        for x in (x0 + 0.1, x1 - 0.14): k.box('steel', x, -0.01, 1.01, x + 0.04, 0.03, 1.05)
        k.box('glass', (x0 + x1) / 2 - 0.13, 0.012, 1.3, (x0 + x1) / 2 + 0.13, 0.02, 1.95)
    k.soft('green-lit', -w / 2, -0.09, h + t + 0.08, w / 2, 0.0, h + t + 0.62, 0.03, axis='y'); person(k, 'white', -0.35, -0.094, h + t + 0.14, 0.42); k['white'].face((0.2, -0.094, h + t + 0.27), (0.55, -0.094, h + t + 0.27), (0.55, -0.094, h + t + 0.43), (0.2, -0.094, h + t + 0.43)); k['white'].face((0.55, -0.094, h + t + 0.2), (0.78, -0.094, h + t + 0.35), (0.55, -0.094, h + t + 0.5))
    return k


def arch(cz, R, n, half=None):
    """Points of a horseshoe lining from the right springing over the crown to the left one, (y, z): the lining starts at the floor."""
    a0 = -math.asin(cz / R)
    return [(R * math.cos(a), cz + R * math.sin(a)) for a in (a0 + (math.pi - 2 * a0) * i / n for i in range(n + 1))]
