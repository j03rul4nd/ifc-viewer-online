#!/usr/bin/env python3
"""Shops made to measure for the units of a shopping centre, as IFC4X3.

    python scripts/samples/build-mall-shops.py                    every shop of the demo centre, one file each
    python scripts/samples/build-mall-shops.py B-06 B-02          only those units
    python scripts/samples/build-mall-shops.py --unit clothes 9.4 13.2 --height 4.2 --corner L --out shop.ifc
    ... --at 41.44,2.198 --yaw 7.8 --number 12                   where its front left corner is, and which way x runs

(needs ifcopenshell >= 0.8.) From the measures of the unit (width, depth, height, corner, one or
two floors) and the trade it lays out front, sales floor, back of house and services. Same input,
same bytes.

MAPPED (OpenStreetMap, ODbL): the buildings the demo units stand in. EVERYTHING ELSE IS INVENTED:
the units, the names, the layouts and the figures. Not a drawing of any real shop or centre.

Frame of a shop: x along its front from the left as one looks at it, y into the shop, z = 0 at its
finished floor. The lease line is y = 0; nothing but the blade sign stands before it.
"""
import argparse
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mall_kit as K
from ifc_model import Model, offset, utm
from mesh_kit import Kit

PI = math.pi
OUT = os.path.join(HERE, '../../public/models/mall-shops')
# The west end of the demo gallery: where the walk between the halls of La Maquinista meets hall 617195113.
CENTRE = offset(41.4415, 2.1985, 4.35, -79.4)
YAW, GROUND = math.radians(7.8), 16.7
NOTE = ('Demo model by IFC Viewer Online. Building outlines around it: (c) OpenStreetMap contributors (ODbL). The unit, the shop, '
        'its name and every figure are invented. Not a real shop, not a survey.')
# Square metres a person: Spanish code DB-SI 3 table 2.1 (ground floor sales 2, other floors 3; seated 1.5; hairdresser 2; stock 40; kitchen 10).
RATIO = {'restaurant': 1.5, 'cafe': 1.5, 'hairdresser': 2.0}
POWER = {'supermarket': 160, 'restaurant': 280, 'cafe': 210, 'hairdresser': 140, 'electronics': 110, 'pharmacy': 75, 'optician': 80}   # W/m2, installed: a usual figure
LOOK = {  # floor, walls, front frame, ceiling, its height, fascia, letters, font, front
    'clothes': ('oak', 'plaster', 'black', 'raft', 3.5, 'plaster-dark', 'brass', 's', 'portal'), 'shoes': ('terrazzo', 'plaster-warm', 'brass', 'slats', 3.4, 'walnut', 'sign-white', 'h', 'glass'),
    'sport': ('screed', 'concrete', 'anthracite', 'open', 3.7, 'c-orange', 'sign-white', 'h', 'open'), 'cafe': ('pattern', 'plaster-green', 'walnut', 'slats', 3.3, 'tile-green', 'c-ecru', 's', 'folding'),
    'supermarket': ('pale', 'plaster', 'alu', 'open', 3.9, 'c-green', 'sign-white', 'h', 'wide'), 'pharmacy': ('pale', 'plaster', 'alu', 'grid', 3.0, 'white', 'sign-green', 'r', 'framed'),
    'optician': ('oak', 'plaster-blue', 'brass', 'grid', 3.0, 'plaster-blue', 'c-ecru', 'l', 'framed'), 'bookshop': ('oak', 'plaster-green', 'walnut', 'slats', 3.4, 'c-teal', 'c-ecru', 's', 'bay'),
    'electronics': ('porcelain', 'plaster', 'alu', 'raft', 3.6, 'sign-white', 'c-black', 'l', 'glass'), 'hairdresser': ('dark', 'plaster-red', 'black', 'open', 3.6, 'plaster-red', 'c-ecru', 'l', 'framed'),
    'restaurant': ('terrazzo', 'plaster-warm', 'black', 'open', 3.8, 'black', 'c-orange', 's', 'folding'),
}
FLOORS = {'porcelain': (('porc-a', 'porc-b', 'porc-a', 'porc-c'), .9), 'pale': (('pale-a', 'pale-b', 'pale-a'), .6), 'dark': (('dark-a', 'dark-b'), .45), 'terrazzo': (('terr-a', 'terr-b', 'terr-a'), .8), 'pattern': (('terr-a', 'tile-green', 'terr-a', 'c-ecru'), .25), 'screed': (('concrete',), 2.4)}
FRONT_H, HEAD, LINING = 3.95, 3.05, .10            # top of the fascia, underside of it, thickness of the unit's own lining


class Shop:
    """A unit being fitted out in a model whose axes are the unit's own."""

    def __init__(self, m, unit, storeys):
        self.m, self.u, self.st, self.r = m, unit, storeys, random.Random(unit.seed)
        self.W, self.D, self.H = unit.w, unit.d, unit.h
        self.floor, self.walls, self.frame, self.ceil, self.cz, self.fascia, self.ink, self.font, self.front = LOOK[unit.trade]
        self.cz = min(self.cz, self.H - .55)
        self.x0, self.x1, self.y1 = LINING, self.W - LINING, self.D - LINING
        # The stock and the staff's rooms at the back: a fifth of the depth, not under 2.6 m.
        self.boh = {'supermarket': 3.6, 'restaurant': 0.0, 'cafe': 3.0, 'pharmacy': 4.2}.get(unit.trade, max(2.6, min(3.4, self.D * .2)))
        self.back = self.y1 - self.boh             # the sales floor ends here
        self.items, self.n = 0, {}

    # Every piece: a name once, numbered.
    def put(self, cls, name, shape, x=0, y=0, z=0, yaw=0.0, ptype=None, level=0, build=None, one=False, **more):
        if build: self.m.shared(shape, build)
        i = self.n[name] = self.n.get(name, 0) + 1
        return self.m.add(cls, name if one else f'{name} {i}', self.st[level], shape, None, x, y, z, yaw, ptype, **more)

    def furn(self, name, key, build, x, y, yaw=0.0, z=0, ptype=None, level=0, cls='IfcFurniture'): return self.put(cls, name, key, x, y, z, yaw, ptype, level, build)

    # ── The shell of the unit ────────────────────────────────────────────────
    def shell(self):
        m, W, D, H, u = self.m, self.W, self.D, self.H, self.u
        back_door = (W - 1.55 if self.boh or u.trade == 'restaurant' else W * .5, 1.0)
        self.back_door = back_door
        for level in range(u.floors):
            hole = [] if level else [(back_door[0], back_door[0] + back_door[1], 0, 2.1)]
            cut = 6.2 if u.corner and level == 0 else 0.35 if level == 0 else .0
            for name, a, b, side in (('Left lining', 0, LINING, 'L'), ('Right lining', W - LINING, W, 'R')):
                y0 = cut if u.corner == side else .35 if level == 0 else 0
                k = Kit().box(self.walls, a, y0, 0, b, D, H if level else H - .0)
                x, s = (b, 1) if side == 'L' else (a, -1)
                k.box('black', min(x, x + s * .012), y0, 0, max(x, x + s * .012), self.back if self.boh else D - LINING, .09, 'nb')
                self.put('IfcWall', name, k, level=level, ptype='PARTITIONING')
            self.put('IfcWall', 'Back lining', K.wall_x(Kit(), 'plaster', LINING, W - LINING, D - LINING, D, 0, H, hole), level=level, ptype='PARTITIONING')
        self.put('IfcDoor', 'Back door to the service corridor', K.door(back_door[1], 2.1, steel=True, wall=.1), back_door[0], D - .05, ptype='DOOR', one=True, OverallHeight=2.1, OverallWidth=back_door[1])
        self.put('IfcSign', 'Exit sign over the back door', 'exit', back_door[0] + .5, D - .2, 2.25, ptype='PICTORAL', build=K.exit_sign)

    def flooring(self, x0, y0, x1, y1, kind, name, level=0, hole=None):
        """A finish with joints, on its screed; it stops where the next begins."""
        k = Kit().box('joint' if kind != 'oak' else 'oak-b', x0, y0, -.012, x1, y1, -.002, 'b')
        out = (lambda a, b, y: hole[0] < b and a < hole[2] and hole[1] < y < hole[3]) if hole else None
        if kind == 'oak':
            n = max(1, math.ceil((y1 - y0) / .18)); k.tiles(('oak-a', 'oak-b', 'oak-c', 'oak-a'), x0, x1, 1.9, [((lambda x, y=y0 + i * .18: y), (lambda x, y=min(y0 + (i + 1) * .18, y1): y)) for i in range(n) if min(y0 + (i + 1) * .18, y1) - y0 - i * .18 > .03], 0, .003, shift=.37, skip=out)
        else:
            mats, a = FLOORS[kind]; n = max(1, round((y1 - y0) / a)); s = (y1 - y0) / n
            k.tiles(mats, x0, x1, a, [((lambda x, y=y0 + i * s: y), (lambda x, y=y0 + (i + 1) * s: y)) for i in range(n)], 0, .004 if kind != 'screed' else .008, skip=out, seed=self.u.seed)
        if hole: k = _holed(k, hole)
        return self.put('IfcCovering', name, k, level=level, ptype='FLOORING', one=True)

    def ground(self):
        W, D = self.W, self.D
        self.put('IfcSlab', 'Screed', Kit().box('screed', 0, 0, -.09, W, D, -.012), ptype='FLOOR', one=True)
        self.flooring(0, 0, W, D * .60 if self.u.trade == 'restaurant' else self.back if self.boh else D, self.floor, 'Sales floor finish')
        if self.boh: self.flooring(self.x0, self.back + .1, self.x1, self.y1, 'porcelain', 'Back of house finish')
        # The mat one steps on, in a frame, inside the door.
        a, b = self.door; k = Kit().box('rubber', a + .1, .45, .001, b - .1, 1.75, .006, 'b')
        for i in range(int((1.3) / .05)): k.box('alu', a + .1, .47 + i * .05, .006, b - .1, .482 + i * .05, .008, 'b')
        self.put('IfcCovering', 'Entrance mat', k, ptype='FLOORING', one=True)

    # ── The front ────────────────────────────────────────────────────────────
    def shopfront(self):
        W, u, f, H = self.W, self.u, self.frame, self.H; style = self.front; low = LINING
        wide = {'open': min(W * .62, 8.5), 'wide': min(W * .42, 8.0), 'folding': min(W * .5, 7.0), 'glass': 2.4, 'portal': 2.6, 'bay': 1.9, 'framed': 1.9}[style]
        c = {'portal': W * .5, 'open': W * .5, 'wide': W * .5, 'folding': W * .5, 'glass': W * .5, 'bay': W * .5, 'framed': W - 2.0 if u.corner != 'R' else 2.0}[style]
        a, b = self.door = (c - wide / 2, c + wide / 2)
        # Side piers, fascia box with the shutter behind it, lit letters.
        k = Kit()
        for x0, x1 in ((0, .16), (W - .16, W)): k.box(self.fascia if style in ('portal', 'open') else f, x0, .0, 0, x1, .35, FRONT_H, 'b')
        self.put('IfcWall', 'Front piers', k, ptype='PARTITIONING', one=True)
        k = Kit().box(self.fascia, .16, .04, HEAD, W - .16, .10, FRONT_H, '').box('black', .16, .10, HEAD, W - .16, .13, FRONT_H).box(f, 0, .0, FRONT_H, W, .35, FRONT_H + .06).box(f, .16, .02, HEAD - .06, W - .16, .13, HEAD)
        k.box('plaster-dark', 0, .13, FRONT_H + .06, W, .23, H)             # the bulkhead up to the slab
        for i in range(1, int(W / 2.4)): x = i * W / int(W / 2.4); k.box('black', x - .003, .0385, HEAD, x + .003, .04, FRONT_H, 'n')
        if u.trade in ('shoes', 'cafe', 'bookshop'):
            for i in range(int((W - .4) / .09)): k.box(self.fascia, .2 + i * .09, .022, HEAD + .02, .245 + i * .09, .04, FRONT_H - .02, 'n')
        self.put('IfcCovering', 'Fascia', k, ptype='CLADDING', one=True)
        s = Kit(); big = .40 if W > 9 else .32; wide_text = K.letters(Kit(), self.ink, u.sign, big, .05, font=self.font)
        big *= min(1, (W - 1.6) / wide_text)
        K.letters(s, self.ink, u.sign, big, .05, W / 2, .004, (HEAD + FRONT_H) / 2 - big / 2, font=self.font, side='light')
        self.put('IfcSign', 'Name over the shop', s, ptype='PICTORAL', one=True, otype='Letters 50 mm deep, lit from their sides')
        # Shutter: its box under the slab of the fascia, guides at both sides, curtain rolled up.
        k = Kit().box('galv', .18, .14, HEAD + .02, W - .18, .46, HEAD + .36).tube('galv', [(.18, .30, HEAD + .19), (W - .18, .30, HEAD + .19)], .13, 16)
        for x0 in (.16, W - .24): k.box('alu', x0, .20, 0, x0 + .08, .23, HEAD, 'b').box('alu', x0, .27, 0, x0 + .08, .30, HEAD, 'b')
        for i in range(3): k.prism('alu', [(.235, HEAD - .10 + i * .05), (.265, HEAD - .10 + i * .05), (.27, HEAD - .055 + i * .05), (.23, HEAD - .055 + i * .05)], 'x', .24, W - .24)
        self.put('IfcShadingDevice', 'Roller shutter, raised', k, ptype='SHUTTER', one=True)
        # Glass each side of the way in.
        k, y = Kit(), .17; sill = {'framed': .45, 'bay': .55}.get(style, .10)
        for x0, x1 in ((.16, a), (b, W - .16)):
            if x1 - x0 < .3: continue
            k.box(f if style != 'bay' else 'walnut', x0, y - .05, 0, x1, y + .05, sill, 'b').box(f, x0, y - .03, HEAD - .10, x1, y + .03, HEAD - .06)
            n = max(1, round((x1 - x0) / (1.5 if style in ('framed', 'bay') else 2.4)))
            for i in range(n):
                p, q = x0 + i * (x1 - x0) / n, x0 + (i + 1) * (x1 - x0) / n; K.pane(k, p + .004, q - .004, sill, HEAD - .10, y, .016)
                if style in ('framed', 'bay', 'portal'): k.box(f, p - .02 if i else p, y - .035, sill, p + .025, y + .035, HEAD - .1, 'b')
                else: k.box('steel', p + .03, y - .012, sill, p + .07, y + .012, sill + .05); k.box('steel', q - .07, y - .012, HEAD - .15, q - .03, y + .012, HEAD - .1)
            k.box('frost', x0 + .05, y - .0095, 1.35, x1 - .05, y - .0085, 1.40, 'n')        # the strip that keeps people from walking into it
            if style == 'bay': k.box(f, x0, y - .03, 2.3, x1, y + .03, 2.35)
        if k.m: self.put('IfcCurtainWall', 'Shop window', k, one=True)
        k, h = Kit(), HEAD - .10
        if style in ('framed', 'glass', 'portal', 'bay'):
            half = (b - a) / 2
            for x0, x1, o in ((a, a + half, 1), (a + half, b, -1)):          # two leaves, open inwards
                l = Kit(); w = x1 - x0 - .02
                if style == 'glass': K.pane(l, 0, w, .01, 2.6, 0, .012); l.box('steel', 0, -.02, 0, w, .02, .09).box('steel', 0, -.02, 2.52, w, .02, 2.6)
                else: K.pane(l, .06, w - .06, .12, 2.34, 0, .012); [l.box(f, *q) for q in ((0, -.025, 0, .07, .025, 2.4), (w - .07, -.025, 0, w, .025, 2.4), (.07, -.025, 0, w - .07, .025, .16), (.07, -.025, 2.32, w - .07, .025, 2.4))]
                for yy in (-.06, .06): l.tube('brass' if f == 'brass' else 'steel', [(w - .14, yy, .75), (w - .14, yy, 1.45)], .014, 8)
                t = Kit()
                for mt, q in l.m.items():
                    for tri in q.f: p = [q.v[i] for i in tri]; t[mt].face(*([(c0, d, e) for c0, d, e in p] if o > 0 else [(-c0, d, e) for c0, d, e in p[::-1]]))
                k.merge(t, x0 + .01 if o > 0 else x1 - .01, y, 0, o * 1.25)
            top = 2.6 if style == 'glass' else 2.4; K.pane(k, a + .02, b - .02, top + .04, h, y, .014); k.box(f, a, y - .03, top, b, y + .03, top + .04)
            for x in (a, b): k.box(f, x - .025, y - .035, 0, x + .025, y + .035, h, 'b')
            self.put('IfcDoor', 'Entrance, two leaves', k, ptype='DOOR', one=True, OverallHeight=2.6, OverallWidth=round(b - a, 2))
        elif style == 'folding':                                              # leaves folded against the jambs, a counter to the gallery
            for side, x in ((1, a), (-1, b)):
                for i in range(4): xx = x + side * (.05 + i * .07); k.box(f, xx - .02, y, 0, xx + .02, y + .05, h).box(f, xx - .02, y + .70, 0, xx + .02, y + .75, h).box(f, xx - .02, y + .05, 0, xx + .02, y + .70, .2).box(f, xx - .02, y + .05, h - .1, xx + .02, y + .70, h).box('glass', xx - .005, y + .05, .2, xx + .005, y + .70, h - .1)
            k.box('steel', a, y - .02, .0, b, y + .02, .006); self.put('IfcDoor', 'Folding glass front, open', k, ptype='DOOR', one=True, OverallHeight=round(h, 2), OverallWidth=round(b - a, 2))
        else:
            for x in ((a, b) if style == 'wide' else ()): k.box('anthracite', x - .02, y - .25, 0, x + .02, y + .35, 1.5).box('alu', x - .025, y - .25, 1.5, x + .025, y + .35, 1.53)
            if style == 'open':                                                # nothing but the gates that watch the goods
                for i in range(3): x = a + .5 + i * (b - a - 1.0) / 2; k.soft('anthracite', x - .03, .55, 0, x + .03, 1.0, 1.55, .025, 'x').box('light', x - .031, .60, .2, x + .031, .62, 1.4)
            self.put('IfcDoor' if style == 'wide' else 'IfcBuildingElementProxy', 'Open front with gates', k, one=True)
        # The corner: glass round the end of the unit, and a pier where it stops.
        if u.corner:
            x = .06 if u.corner == 'L' else W - .06; k = Kit()
            k.box(f, x - .05, .35, 0, x + .05, 6.2, .10, 'b').box(f, x - .04, .35, HEAD - .1, x + .04, 6.2, HEAD - .04).box(self.fascia, x - .05, .35, HEAD - .04, x + .05, 6.2, FRONT_H).box('plaster-dark', x - .05, .35, FRONT_H, x + .05, 6.2, H)
            n = 4
            for i in range(n):
                p, q = .35 + i * 5.85 / n, .35 + (i + 1) * 5.85 / n; k.box('glass', x - .008, p + .004, .10, x + .008, q - .004, HEAD - .1); k.box(f, x - .03, q - .025, .10, x + .03, q + .02, HEAD - .1, 'b')
            self.put('IfcCurtainWall', 'Corner glazing', k, one=True)
        # A blade sign out over the gallery, where people come along.
        k = Kit().tube('black', [(0, .04, .52), (0, -.62, .52)], .012, 8)
        k.soft(self.fascia, -.03, -.62, 0, .03, -.10, .50, .02, 'x')
        for q in (-.16, -.56): k.tube('black', [(0, q, .5), (0, q, .52)], .008, 6)
        for face in (-1, 1): g = Kit(); K.letters(g, self.ink, u.sign[0].upper(), .26, .006, font=self.font); k.merge(g, face * .03, -.36, .12, face * PI / 2)
        self.put('IfcSign', 'Blade sign', k, .3 if u.trade != 'pharmacy' else W - .3, 0, 2.42, ptype='PICTORAL', one=True)
        if u.trade == 'pharmacy': self.put('IfcSign', 'Green cross', K.cross_sign(), .5, 0, 2.55, ptype='PICTORAL', one=True)

    # ── Above ────────────────────────────────────────────────────────────────
    def above(self):
        """Ceiling by trade, light, air, water. The unit's slab is the centre's, not here."""
        W, u, z, x0, x1 = self.W, self.u, self.cz, self.x0, self.x1; y0, y1 = .55, self.back if self.boh else self.D * .60
        self.lamps = []
        for level in range(u.floors):
            if level: z = min(3.6, self.H - .9)
            z_ = self.H - .30                                                  # pipes and ducts under the slab
            if self.ceil == 'grid' and not level: self.grid(x0, y0, x1, y1, z)
            elif self.ceil == 'slats':
                k, n = Kit(), int((x1 - x0 - .5) / .16)
                for i in range(n): x = x0 + .25 + (i + .5) * (x1 - x0 - .5) / n; k.box('oak-b' if u.trade != 'shoes' else 'walnut', x - .02, y0 + .3, z, x + .02, y1 - .3, z + .10)
                for i in range(max(2, int((y1 - y0) / 2.2))): y = y0 + .7 + i * 2.2; k.box('black', x0 + .25, y, z + .10, x1 - .25, y + .04, z + .14) if y < y1 - .3 else None
                self.put('IfcCovering', 'Slatted ceiling', k, ptype='CEILING', one=True, level=level)
            elif self.ceil == 'raft':
                k, n, q = Kit(), max(1, round((x1 - x0) / 4.4)), max(1, round((y1 - y0) / 4.2)); a, b = (x1 - x0) / n, (y1 - y0) / q
                for i in range(n):
                    for j in range(q):
                        p, r, s, t = x0 + i * a + .45, y0 + j * b + .4, x0 + (i + 1) * a - .45, y0 + (j + 1) * b - .4
                        k.soft('ctile', p, r, z, s, t, z + .06, .15, 'z').box('light', p + .15, r + .12, z + .061, s - .15, r + .15, z + .066, '').box('light', p + .15, t - .15, z + .061, s - .15, t - .12, z + .066)
                        for e in (p + .3, s - .3): [k.tube('steel', [(e, g, z + .06), (e, g, self.H)], .003, 4) for g in (r + .3, t - .3)]
                self.put('IfcCovering', 'Ceiling rafts', k, ptype='CEILING', one=True, level=level)
            # Air: a run of duct down the shop, or square duct over a closed ceiling, from the unit at the back.
            L = y1 - y0 - 1.2; ax = x0 + (x1 - x0) * (.5 if x1 - x0 < 8 else .3)
            runs = [ax] if x1 - x0 < 8 else [ax, x0 + (x1 - x0) * .72] if x1 - x0 < 15 else [x0 + (x1 - x0) * q for q in (.18, .5, .82)]
            for i, x in enumerate(runs):
                r = .17 if u.trade not in ('supermarket', 'restaurant') else .22
                if self.ceil in ('open', 'slats', 'raft'): self.put('IfcDuctSegment', 'Supply duct, round', f'duct{L:.2f}', x, y0 + .6, z_ - .25, PI / 2, 'RIGIDSEGMENT', level, lambda L=L, r=r: K.round_duct(L, r))
                else: self.put('IfcDuctSegment', 'Supply duct', f'sduct{L:.2f}', x, y0 + .6, z_ - .3, PI / 2, 'RIGIDSEGMENT', level, lambda L=L: K.square_duct(L, .45, .25))
                if self.boh: self.put('IfcUnitaryEquipment', 'Fan coil', 'fancoil', min(max(x, x0 + .7), x1 - 1.1), self.back + .8, z_ - .45, 0, 'AIRHANDLER', level, K.fan_coil)
            t = x0 + (x1 - x0) * (.62 if len(runs) == 1 else .5 if len(runs) == 2 else .34)
            self.put('IfcCableCarrierSegment', 'Cable tray', f'tray{L:.2f}', t, y0 + .6, z_ - .02, PI / 2, 'CABLETRAYSEGMENT', level, lambda L=L: K.cable_tray(L))
            # Water: a main down the middle, branches every 3 m, a head at each end and between.
            my = self.D - .3; k, heads, zz = Kit(), [], z_ + .12; mx = x0 + (x1 - x0) * .44
            k.tube('sprinkler', [(mx, .5, zz), (mx, my, zz)], .030, 10); nx, ny = max(1, math.ceil((x1 - x0) / 3.2)), max(2, math.ceil((my - .5) / 3.2))
            for j in range(ny):
                y = .5 + (j + .5) * (my - .5) / ny; k.tube('sprinkler', [(x0 + .4, y, zz), (x1 - .4, y, zz)], .017, 8); [heads.append((x0 + (i + .5) * (x1 - x0) / nx, y)) for i in range(nx)]
            self.put('IfcPipeSegment', 'Sprinkler pipes', k, ptype='RIGIDSEGMENT', one=not u.floors > 1, level=level)
            for x, y in heads: self.put('IfcFireSuppressionTerminal', 'Sprinkler', 'sprinkler', x, y, (z + .012 if self.ceil == 'grid' and not level and y < y1 else zz - .12), 0, 'SPRINKLER', level, K.sprinkler_head)
            for i in range(max(1, round((x1 - x0) / 7))):
                for j in range(max(1, round(self.D / 8))): x, y = x0 + (i + .5) * (x1 - x0) / max(1, round((x1 - x0) / 7)) + .5, (j + .5) * self.D / max(1, round(self.D / 8)); self.put('IfcSensor', 'Smoke detector', 'detector', x, y, z if self.ceil == 'grid' and not level and y < y1 else self.H - .01, 0, 'SMOKESENSOR', level, K.detector)
            self.light(level, x0, y0, x1, y1, z)
        self.put('IfcSign', 'Exit sign over the entrance', 'exit', sum(self.door) / 2, .55, HEAD - .35, ptype='PICTORAL', build=K.exit_sign)

    def grid(self, x0, y0, x1, y1, z):
        a = .6; nx, ny = int((x1 - x0) / a), int((y1 - y0) / a); ox, oy = x0 + (x1 - x0 - nx * a) / 2, y0 + (y1 - y0 - ny * a) / 2
        k, g = Kit(), Kit(); self.grid_at = lambda i, j: (ox + (i + .5) * a, oy + (j + .5) * a); self.taken = {}
        for i in range(nx):
            for j in range(ny):
                if i % 4 == 1 and j % 3 == 1: self.taken[(i, j)] = 'lamp'
                elif i % 4 == 3 and j % 6 == 2: self.taken[(i, j)] = 'air'
                else: k.box('ctile', ox + i * a + .012, oy + j * a + .012, z + .004, ox + (i + 1) * a - .012, oy + (j + 1) * a - .012, z + .02, 'wens')
        for i in range(nx + 1): g.box('tbar', ox + i * a - .012, oy, z, ox + i * a + .012, y1 - (y1 - oy - ny * a), z + .03, 'sn')
        for j in range(ny + 1): g.box('tbar', ox, oy + j * a - .012, z + .001, ox + nx * a, oy + j * a + .012, z + .029, 'we')
        for q in ((x0, y0, x1, oy), (x0, oy + ny * a, x1, y1), (x0, oy, ox, oy + ny * a), (ox + nx * a, oy, x1, oy + ny * a)): k.box('plaster', *q[:2], z, *q[2:], z + .02) if q[2] - q[0] > .01 and q[3] - q[1] > .01 else None
        self.put('IfcCovering', 'Tiled ceiling', k, ptype='CEILING', one=True); self.put('IfcMember', 'Ceiling grid', g, ptype='MEMBER', one=True)
        for (i, j), what in sorted(self.taken.items()):
            x, y = self.grid_at(i, j)
            if what == 'lamp': self.put('IfcLightFixture', 'Ceiling panel lamp', 'panel', x, y, z + .004, 0, 'DIRECTIONSOURCE', 0, K.panel_light)
            else: self.put('IfcAirTerminal', 'Ceiling diffuser', 'diffuser', x, y, z + .008, 0, 'DIFFUSER', 0, K.diffuser)

    def light(self, level, x0, y0, x1, y1, z):
        """Track with spots where goods are shown, lines where people work."""
        t = self.u.trade
        if self.ceil == 'grid' and not level: return
        if t in ('supermarket', 'electronics'):
            n, q = max(2, round((x1 - x0) / 2.4)), max(2, round((y1 - y0) / 2.0))
            for i in range(n):
                for j in range(q): self.put('IfcLightFixture', 'Line lamp', 'linear', x0 + (i + .5) * (x1 - x0) / n, y0 + (j + .5) * (y1 - y0) / q, z - .12, PI / 2, 'DIRECTIONSOURCE', level, lambda: K.linear(1.6, 'white'))
            return
        rows = [y0 + .9 + i * 2.6 for i in range(max(1, int((y1 - y0 - .8) / 2.6)))]
        for y in rows:
            k = Kit().box('black', x0 + .5, y - .017, z - .05, x1 - .5, y + .017, z - .018)
            for i in range(max(2, int((x1 - x0) / 2))): x = x0 + .8 + i * (x1 - x0 - 1.6) / max(1, int((x1 - x0) / 2) - 1); k.tube('steel', [(x, y, z - .018), (x, y, z + .6)], .003, 4)
            self.put('IfcCableCarrierSegment', 'Lighting track', k, ptype='CABLETRUNKINGSEGMENT', level=level)
            n = max(3, int((x1 - x0 - 1) / 1.25))
            for i in range(n): self.put('IfcLightFixture', 'Track spot', 'spot', x0 + .7 + (i + .5) * (x1 - x0 - 1.4) / n, y, z - .05, (i % 2) * PI + .35 * ((i * 7) % 3 - 1), 'DIRECTIONSOURCE', level, K.spot)

    # ── Back of house ────────────────────────────────────────────────────────
    def back_rooms(self):
        """Stock with racks, the staff's toilet with its lobby, the board, and the way out behind."""
        W, D, y, x0, x1, H, u = self.W, self.D, self.back, self.x0, self.x1, self.H, self.u; h = 2.7
        wd = .9 if u.trade != 'supermarket' else 1.6; sx = x1 - 2.2 if u.trade not in ('hairdresser', 'optician') else x1 - 1.8; self.staff_door = (sx, wd)
        for level in range(u.floors):
            holes = [] if level else [(sx, sx + wd, 0, 2.1)]
            if level and u.trade == 'sport': continue
            self.put('IfcWall', 'Wall of the stock room', K.wall_x(Kit(), self.walls, x0, x1, y, y + .1, 0, H, holes), ptype='PARTITIONING', level=level)
        self.put('IfcDoor', 'Staff door', K.door(wd, 2.1, 'white', .0 if u.trade != 'supermarket' else .9, .1, eye=True), sx, y + .05, ptype='DOOR', one=True, OverallHeight=2.1, OverallWidth=wd)
        # Toilet: in the corner away from the back door.
        a, b, c = x0, x0 + 1.75, self.y1 - 1.65
        k = K.wall_x(Kit(), 'tile-white', a, b + .08, c - .08, c, 0, h, [(a + .75, a + 1.55, 0, 2.05)]); K.wall_y(k, 'tile-white', c, self.y1, b, b + .08, 0, h)
        self.put('IfcWall', 'Staff toilet walls', k, ptype='PARTITIONING', one=True)
        k = Kit(); n = int(1.55 / .15)
        for i in range(n):                                                     # tiles on the wall behind
            for j in range(8): k.box('tile-white', a + .02 + i * .165, self.y1 - .012, .02 + j * .155, a + .18 + i * .165, self.y1 - .002, .17 + j * .155, 'nb')
        self.put('IfcCovering', 'Staff toilet tiles', k, ptype='CLADDING', one=True)
        self.put('IfcDoor', 'Staff toilet door', K.door(.8, 2.05, 'white', -.0, .08), a + .75, c - .04, ptype='DOOR', one=True, OverallHeight=2.05, OverallWidth=.8)
        self.put('IfcSanitaryTerminal', 'Toilet', 'wc', a + 1.2, self.y1 - .19, ptype='TOILETPAN', build=K.wc); self.put('IfcSanitaryTerminal', 'Wash basin', 'basin', a + .02, self.y1 - .85, yaw=PI / 2, ptype='WASHHANDBASIN', build=K.basin)
        self.put('IfcCovering', 'Staff toilet ceiling', Kit().box('ctile', a, c, h - .3, b, self.y1, h - .27), ptype='CEILING', one=True); self.put('IfcLightFixture', 'Downlight', 'down', a + .9, c + .8, h - .3, build=K.downlight, ptype='DIRECTIONSOURCE')
        # Racks along the wall towards the shop and at the free end.
        n = int((sx - x0 - .15) / 1.22)
        for i in range(n): self.put('IfcFurniture', 'Stock rack', f'rack{i % 3}', x0 + .65 + i * 1.22, y + .12, 0, PI, 'SHELF', 0, lambda i=i: K.rack(seed=11 + i % 3))
        bx = self.back_door[0]; free = bx - .15 - (b + .1)
        for i in range(int(free / 1.22) if self.boh > 2.9 else 0): self.put('IfcFurniture', 'Stock rack', f'rack{(i + 1) % 3}', b + .75 + i * 1.22, self.y1 - .02, 0, 0, 'SHELF', 0, lambda i=i: K.rack(seed=11 + (i + 1) % 3))
        k = Kit().soft('white', -.3, -.14, 1.1, .3, 0, 1.9, .01, 'y'); [k.box('black', -.24 + i * .045, -.143, 1.45 + j * .2, -.205 + i * .045, -.14, 1.53 + j * .2, 'n') for i in range(11) for j in range(2)]
        self.put('IfcElectricDistributionBoard', 'Distribution board of the unit', k, x1 - .02, y + 1.2 if self.boh > 2.5 else y + .8, 0, -PI / 2, 'DISTRIBUTIONBOARD', one=True)
        for i in range(max(1, int((x1 - x0) / 3.5))): self.put('IfcLightFixture', 'Stock room lamp', 'stocklamp', x0 + (i + .5) * (x1 - x0) / max(1, int((x1 - x0) / 3.5)), y + self.boh / 2, 2.95, 0, 'DIRECTIONSOURCE', 0, lambda: K.linear(1.2, 'white'))
        self.put('IfcFireSuppressionTerminal', 'Fire extinguisher', 'ext', sx - .35, y, .45, 0, 'NOTDEFINED', 0, K.extinguisher)

    def rooms(self):
        """Spaces, areas, people and power: what a contractor or a manager looks up."""
        u, m, W, D = self.u, self.m, self.W, self.D; st = self.st[0]; let = round(W * D * u.floors, 1); people = 0
        sales = W * (self.back if self.boh else self.D * .60) - .2 * self.D; ratio = RATIO.get(u.trade, 2.0)
        rooms = {'cafe': 'Seating and counter', 'restaurant': 'Dining room', 'hairdresser': 'Salon', 'supermarket': 'Sales floor with chilled aisles'}
        m.space(f'{u.number} 1', rooms.get(u.trade, 'Sales floor'), st, sales, self.cz); people += math.ceil(sales / ratio)
        if u.trade == 'restaurant': m.space(f'{u.number} 2', 'Kitchen', st, W * D * .30, 3.6); people += math.ceil(W * D * .3 / 10)
        else: m.space(f'{u.number} 2', 'Stock room', st, W * self.boh - 4, 3.6); people += math.ceil((W * self.boh - 4) / 40)
        m.space(f'{u.number} 3', 'Staff toilet', st, 1.75 * 1.65, 2.4)
        for n, a, long in getattr(self, 'extra', []): m.space(f'{u.number} {n}', long, st, a, 2.6)
        if u.floors > 1: up = W * D - self.void; m.space(f'{u.number} 9', 'Upper sales floor', self.st[1], up, 3.6); people += math.ceil(up / 3)
        self.data = {'DataStatus': 'DEMO', 'UnitNumber': u.number, 'Trade': u.trade.capitalize(), 'NameInvented': u.sign, 'LetArea_m2': let, 'FrontWidth_m': round(W, 2), 'Depth_m': round(D, 2), 'ClearHeight_m': round(self.H, 2),
                     'Floors': u.floors, 'CornerUnit': bool(u.corner), 'OccupancyLoad_persons': people, 'OccupancyRatio': f'{ratio:g} m2 a person on the sales floor, 40 in stock (DB-SI 3, table 2.1)',
                     'InstalledPower_kW': round(let * POWER.get(u.trade, 65) / 1000, 1), 'PowerRatio': f'{POWER.get(u.trade, 65)} W/m2, a usual figure', 'ExitsToGallery': 1, 'ExitsToServiceCorridor': 1}
        m.pset('IFCVO_ShopUnit', [m.facility, *self.st], self.data, 'unit')

    def build(self):
        self.shell(); self.shopfront(); self.ground()
        if self.boh: self.back_rooms()
        getattr(self, 'fit_' + self.u.trade)(); self.above(); self.rooms(); return self

    # ── The trades ───────────────────────────────────────────────────────────
    def along(self, x, y0, y1, step, side, name, key, build, ptype='SHELF', start=0, cls='IfcFurniture', n=99):
        """Fittings against a side wall: side -1 left, 1 right."""
        c = min(n, int((y1 - y0) / step)); off = (y1 - y0 - c * step) / 2
        for i in range(c): self.furn(name, f'{key}{(i + start) % 3}', lambda i=i: build((i + start) % 3), x, y0 + off + (i + .5) * step, PI / 2 if side < 0 else -PI / 2, ptype=ptype, cls=cls)
        return y0 + off, y0 + off + c * step

    def windows(self, dressed=True):
        """What stands in the two windows: a low stage with figures, or nothing."""
        a, b = self.door
        for x0, x1 in ((.3, a - .15), (b + .15, self.W - .3)):
            if x1 - x0 < 1.0: continue
            self.put('IfcFurniture', 'Window stage', Kit().soft('ply', x0, .32, 0, x1, 1.35, .14, .01, 'x').box('light', x0 + .05, 1.352, .02, x1 - .05, 1.356, .04))
            n = max(1, int((x1 - x0) / .95)) if dressed else 0
            for i in range(n):
                v = (i + int(x0)) % 4; looks = (('c-ecru', 'c-navy', 1, False), ('c-rust', 'c-rust', -1, True), ('c-olive', 'c-black', -1, False), ('c-white', 'c-teal', 1, True))[v]
                self.furn('Figure', f'fig{v}', lambda q=looks: K.mannequin(*q), x0 + (i + .5) * (x1 - x0) / n, .82, self.r.uniform(-.35, .35), .14)

    def fitting_rooms(self, n, y, x=None, w=1.1):
        """A row of cubicles against the back wall of the shop, opening to the front."""
        x = self.x0 + .02 if x is None else x
        for i in range(n): self.furn('Fitting room', f'fit{i % 2}', lambda i=i: K.fitting_room(w, open_=i % 2 == 0), x + i * w, y - 1.35)
        self.put('IfcWall', 'Fitting room end wall', Kit().box('white', x + n * w - .02, y - 1.35, 0, x + n * w + .02, y, 2.3, 'b'), ptype='PARTITIONING')
        self.extra = getattr(self, 'extra', []) + [('4', n * w * 1.35, 'Fitting rooms')]

    def fit_clothes(self):
        W, y1, x0, x1 = self.W, self.back, self.x0, self.x1; self.windows()
        n = max(2, min(5, int((self.staff_door[0] - x0 - .3) / 1.1) - (1 if W < 9 else 0))); self.fitting_rooms(n, y1)
        for side, x in ((-1, x0), (1, x1)): self.along(x, 1.7, y1 - (1.6 if side < 0 else .3), 2.4, side, 'Wall bay with clothes', 'bay', lambda s: K.wall_rail(2.4, 2.6, 21 + s), start=0 if side < 0 else 1)
        c = max(1, int((W - 3.4) / 2.6))
        for i in range(c):                                                     # islands between the walls: tables in front, rails behind
            x = 1.9 + (i + .5) * (W - 3.8) / c
            self.furn('Display table', f'table{i % 2}', lambda i=i: K.goods_table(1.8, .95, 5 + i % 2), x, 3.0, PI / 2 if W < 8 else 0, ptype='TABLE')
            for j, y in enumerate(q for q in (5.0, 6.5) if q < y1 - 2.6): self.furn('Clothes rail', f'rail{(i + j) % 3}', lambda v=(i + j) % 3: K.clothes_rail(1.3, 31 + v), x, y, (.0, .25, -.2)[(i + j) % 3])
        self.furn('Till counter', 'till', lambda: K.counter(2.0, .7, front='white', top='oak-a', slats=True), min(self.staff_door[0] - 1.3, x1 - 2.6) if n < 4 else x1 - 2.2, y1 - 1.9, ptype='DESK')
        self.furn('Bench', 'bench', lambda: K.try_bench(1.4, 'cream'), x0 + 1.4 + n * .3, y1 - 2.35, ptype='SOFA'); self.furn('Plant', 'plant', lambda: K.planter(.45, .22, 1.7), x0 + n * 1.1 + .45, y1 - .4)

    def fit_shoes(self):
        W, y1, x0, x1 = self.W, self.back, self.x0, self.x1; a, b = self.door
        for side, x in ((-1, x0), (1, x1)): self.along(x, 1.0, y1 - .2, 2.4, side, 'Shoe wall', 'shoes', lambda s: K.shoe_wall(2.4, 2.4, 41 + s, 'walnut'), start=0 if side < 0 else 1)
        n = int((self.staff_door[0] - x0 - .5) / 2.4)
        for i in range(n): self.furn('Shoe wall', f'shoes{i % 3}', lambda i=i: K.shoe_wall(2.4, 2.4, 41 + i % 3, 'walnut'), x0 + .5 + (i + .5) * 2.4, y1 - .0, ptype='SHELF')
        k = Kit().soft('cream', x0 + 1.5, 3.9, .001, x1 - 1.5, y1 - 2.6, .012, .3, 'z'); self.put('IfcCovering', 'Rug', k, ptype='FLOORING', one=True)
        rows = [y for y in (5.0, 7.2, 9.4) if y < y1 - 2.7]; c = max(1, int((W - 5) / 3.2))
        for i in range(c):
            x = 2.6 + (i + .5) * (W - 5.2) / c
            for j, y in enumerate(rows): self.furn('Trying-on bench', f'bench{(i + j) % 2}', lambda v=(i + j) % 2: K.try_bench(1.8 if v else 2.6, 'uph-rust' if v else 'uph-green'), x, y, ptype='SOFA')
        for x in (a - 1.6, b + 1.6):                                           # tables in the window with pairs on them
            k = K.rail_box(Kit(), 'brass', 1.4, .6, 0, .62).soft('terr-a', -.72, -.32, .62, .72, .32, .65, .01, 'x')
            for i in range(4): m = ('c-rust', 'c-black', 'c-ecru', 'c-olive')[i]; [K.shoe(k, -.51 + i * .34 + s * .05, -.02 + s * .03, .65, m, 'c-black') for s in (-1, 1)]
            self.put('IfcFurniture', 'Window table', k, x, .95, ptype='TABLE')
        self.furn('Till counter', 'till', lambda: K.counter(2.2, .7, front='walnut', top='terr-a'), self.staff_door[0] - .2, y1 - 1.5, ptype='DESK')

    def fit_cafe(self):
        W, y1, x0, x1 = self.W, self.back, self.x0, self.x1; n = max(1, int((W - 3.4) / 2.4)); L = n * 2.4; bx = x0 + .4 + L / 2
        for i in range(n): self.furn('Back bar', f'bar{i % 2}', lambda i=i: K.back_bar(2.4, seed=3 + i % 2), x0 + .4 + (i + .5) * 2.4, y1, ptype='SHELF')
        cy = y1 - 1.75; self.furn('Pastry case', 'case', lambda: K.pastry_case(1.8), x0 + 1.35, cy, cls='IfcFurniture')
        self.furn('Counter with till', 'till', lambda: K.counter(1.6, .72, 1.08, 'tile-green', 'walnut'), x0 + 3.1, cy, ptype='DESK')
        if L > 4.2: self.furn('Bar', 'barc', lambda: K.counter(2.2, .72, 1.08, 'tile-green', 'walnut', False), x0 + 5.05, cy, ptype='DESK'); [self.furn('Bar stool', 'stool', lambda: K.stool(.75), x0 + 4.3 + i * .72, cy - .65, ptype='CHAIR') for i in range(3)]
        self.put('IfcElectricAppliance', 'Coffee machine', 'coffee', x0 + 2.2, y1 - .32, .92, 0, 'NOTDEFINED', 0, K.coffee_machine); self.put('IfcElectricAppliance', 'Bottle fridge', 'fridge', x0 + .4 + L + .45, y1 - .02, 0, 0, 'FRIDGE_FREEZER', 0, lambda: K.tall_fridge(.7, True))
        k = Kit().soft('black', -1.6, -.04, 0, 1.6, 0, .75, .008, 'y')         # the board: prices as chalk lines
        for i in range(4): k.text('c-ecru', ('cafè', 'te i infusions', 'pastes', 'entrepans')[i], .075, -1.5 + i * .78, -.042, .58, align='l', font='r'); [k.box('c-ecru', -1.5 + i * .78, -.042, .46 - j * .1, -1.5 + i * .78 + .3 + (i * j) % 3 * .06, -.04, .475 - j * .1, 'n').box('c-ecru', -.98 + i * .78, -.042, .46 - j * .1, -.9 + i * .78, -.04, .475 - j * .1, 'n') for j in range(4)]
        self.put('IfcSign', 'Menu board', k, bx, y1 - .28, 2.35, ptype='PICTORAL', one=True)
        side = -1 if self.u.corner == 'R' else 1; bx = x1 if side > 0 else x0  # a bench along the closed wall, tables before it
        yb = [2.0, 4.0, 6.0]; m = [y for y in yb if y < cy - 1.8]
        for y in m:
            self.furn('Banquette', 'banq', lambda: K.banquette(2.0, 'uph-green'), bx - side * .08, y + .2, -side * PI / 2, ptype='SOFA')
            for d in (-.5, .5): self.furn('Table', 'tsq', lambda: K.table(.65, .65), bx - side * .85, y + .2 + d, ptype='TABLE'); self.furn('Chair', 'chair', lambda: K.chair('ply'), bx - side * 1.45, y + .2 + d, PI / 2 * side, ptype='CHAIR')
        c, r = max(1, int((W - 3.6) / 1.75)), max(1, int((cy - 3.2) / 1.9))
        for i in range(c):
            for j in range(r):
                x, y = (x0 if side > 0 else x0 + 2.4) + .95 + i * 1.75, 1.7 + j * 1.9; t = self.r.uniform(0, 1.2)
                self.furn('Round table', 'tround', lambda: K.table(.75, .75, .74, 'terr-a', True), x, y, ptype='TABLE')
                for q in range(2 + (i + j) % 2): e = t + q * 2 * PI / (2 + (i + j) % 2); self.furn('Chair', 'chair2', lambda: K.chair('uph-green', 'walnut'), x + .62 * math.sin(e), y - .62 * math.cos(e), e, ptype='CHAIR')
        for i in range(max(2, int(L / 1.3))): self.put('IfcLightFixture', 'Pendant over the counter', 'pend', x0 + 1.0 + i * 1.3, cy - .1, 1.95, 0, 'POINTSOURCE', 0, lambda: K.pendant('bell', 'brass', 1.6))
        for i, x in enumerate((.6, W - .6)): self.furn('Plant', f'plant{i}', lambda i=i: K.planter(.4, .2, 1.5 + .3 * i, 3 + i), x, .75)

    def fit_supermarket(self):
        W, y1, x0, x1 = self.W, self.back, self.x0, self.x1; a, b = self.door
        self.along(x0, 1.6, y1 - .3, 1.25, -1, 'Chilled cabinet, dairy', 'chill', lambda s: K.chiller(1.25, 2.05, 51 + s), 'NOTDEFINED', cls='IfcElectricAppliance')
        n = int((self.staff_door[0] - x0 - 1.4) / 1.25)
        for i in range(n): self.furn('Chilled cabinet, meat and fish', f'chill{i % 3}', lambda i=i: K.chiller(1.25, 2.05, 51 + i % 3), x0 + 1.1 + (i + .5) * 1.25, y1 - .0, cls='IfcElectricAppliance', ptype='NOTDEFINED')
        self.along(x1, 5.4, y1 - .2, 1.0, 1, 'Wall shelving, bread and wine', 'wall', lambda s: K.gondola(1.0, 2.1, .45, 61 + s, False, 'oak-a' if s == 0 else 'white', .7))
        gx0, gx1 = x0 + 3.0, x1 - 2.6; rows = max(1, int((gx1 - gx0) / 2.45)); y0, k = 5.6, max(2, int((y1 - 2.4 - 5.6) / 1.0))
        for i in range(rows):
            x = gx0 + (i + .5) * (gx1 - gx0) / rows
            if i == rows - 1: [self.furn('Island freezer', f'freezer{j}', lambda j=j: K.freezer(2.4, 1.5, 71 + j), x, y0 + 1.2 + j * 2.45, PI / 2, cls='IfcElectricAppliance', ptype='FREEZER') for j in range(max(1, int(k / 2.45)))]; continue
            for j in range(k): self.furn('Gondola', f'gond{(i + j) % 5}', lambda v=(i + j) % 5: K.gondola(1.0, 1.65, .45, 81 + v), x, y0 + (j + .5) * 1.0, PI / 2, ptype='SHELF')
            for y, t in ((y0 - .02, 0), (y0 + k + .02, PI)): self.furn('Gondola end', f'end{i % 2}', lambda i=i: K.gondola(.92, 1.65, .4, 91 + i % 2, False), x, y, t, ptype='SHELF')
            s = Kit().soft('c-green', -.45, -.03, 0, .45, .03, .32, .02, 'y'); [s.merge(_num(i + 1), 0, 0, 0, t) for t in (0, PI)]; [s.tube('steel', [(q, 0, .32), (q, 0, 1.3)], .003, 4) for q in (-.35, .35)]
            self.put('IfcSign', 'Aisle number', s, x, y0 + 1.0, 2.45, ptype='PICTORAL')
        for i in range(2): self.furn('Fruit and vegetables', f'fruit{i}', lambda i=i: K.crate_bench(1.6, 101 + i), x1 - 2.1 - i * 0, 2.4 + i * 1.95, 0, ptype='SHELF')
        c = max(2, min(4, int((a - x0 - 2.2 + (b - a)) / 1.9)))                # checkouts across the way out
        for i in range(c): self.furn('Checkout', 'check', K.checkout, x0 + 3.0 + i * 1.9, 2.55, ptype='DESK')
        self.furn('Trolleys', 'trolley', lambda: K.trolley_line(6), x1 - .75, 1.1, ptype='NOTDEFINED')
        k = Kit(); [k.soft('c-green', -.22, -.16, i * .045, .22, .16, i * .045 + .2, .02) for i in range(9)]; self.put('IfcFurniture', 'Baskets', k, b + .55, 1.0)

    def fit_pharmacy(self):
        W, y1, x0, x1 = self.W, self.back, self.x0, self.x1; cy = y1 - 2.3
        for i in range(max(2, int((W - 1.6) / 2.0))): self.furn('Service desk', 'desk', lambda: K.counter(1.35, .75, .95, 'white', 'ply'), x0 + 1.2 + i * 2.05, cy, ptype='DESK')
        n = int((self.staff_door[0] - x0 - .1) / 1.2)
        for i in range(n): self.furn('Medicine drawers', 'drawers', K.drawers, x0 + .1 + (i + .5) * 1.2, y1, ptype='SHELF')
        self.put('IfcSign', 'Cross over the desks', Kit().merge(_cross(.34)), x0 + n * .6, y1 - .51, 2.42, ptype='PICTORAL', one=True)
        for side, x in ((-1, x0), (1, x1)): self.along(x, 1.2 if side < 0 else 3.0, cy - 1.0, 1.0, side, 'Wall shelving, skin care', 'wall', lambda s: K.gondola(1.0, 2.1, .36, 111 + s, False, 'white', .6), start=side + 1)
        for i in range(max(1, int((W - 4.4) / 2.2) + 0)):
            for j in range(3): self.furn('Low gondola', f'low{j}', lambda j=j: K.gondola(1.0, 1.35, .38, 121 + j, tins=.5), x0 + 2.6 + i * 2.2, 3.1 + j * 1.0, PI / 2, ptype='SHELF')
        # The consulting room, and the machine behind the drawers.
        self.put('IfcUnitaryEquipment', 'Picking machine', K.picking_robot(min(3.0, self.staff_door[0] - x0 - 2.1), 1.5), x0 + 2.0 + min(3.0, self.staff_door[0] - x0 - 2.1) / 2, self.y1 - .05, 0, 0, 'NOTDEFINED', one=True)
        k = Kit().soft('white', -.25, -.3, 0, .25, .3, .06, .02).box('white', -.05, .18, .06, .05, .26, 1.35).soft('black', -.14, .12, 1.3, .14, .2, 1.55, .02); self.put('IfcFurniture', 'Scales', k, x1 - .55, 2.2, 0, -PI / 2, one=True)
        self.furn('Chair', 'chair', lambda: K.chair('white'), x0 + .5, .95 + .2, PI / 2 + 0, ptype='CHAIR')

    def fit_optician(self):
        W, y1, x0, x1 = self.W, self.back, self.x0, self.x1; rx = min(3.0, W * .45); ry = y1 - 3.2; cor = self.u.corner
        side, x = (-1, x0) if cor == 'R' else (1, x1)
        self.along(x, 1.5 if not cor else 1.5, ry - .3 if side < 0 else y1 - .4, 1.8, side, 'Spectacle wall', 'frames', lambda s: K.frame_wall(1.8))
        o, ox = -side, x1 if side < 0 else x0
        if not cor: self.along(ox, 1.5, ry - .3, 1.8, o, 'Spectacle wall', 'frames', lambda s: K.frame_wall(1.8))
        else: self.along(ox, 6.4, y1 - .4, 1.8, o, 'Spectacle wall', 'frames', lambda s: K.frame_wall(1.8), n=1)
        # The test room: walls with a strip of glass, chart, chair with its arm.
        k = K.wall_x(Kit(), 'plaster', x0, x0 + rx, ry - .08, ry, 0, 2.9, [(x0 + rx - 1.05, x0 + rx - .2, 0, 2.1)]); K.wall_y(k, 'plaster', ry, y1, x0 + rx, x0 + rx + .08, 0, 2.9, [(ry + .5, y1 - .6, 1.1, 2.3)]); k.box('frost', x0 + rx + .03, ry + .5, 1.1, x0 + rx + .05, y1 - .6, 2.3)
        self.put('IfcWall', 'Test room walls', k, ptype='PARTITIONING', one=True); self.put('IfcDoor', 'Test room door', K.door(.85, 2.1, 'walnut', .9, .08), x0 + rx - 1.05, ry - .04, ptype='DOOR', one=True, OverallHeight=2.1, OverallWidth=.85)
        self.put('IfcFurniture', 'Eye test chair and unit', 'eye', x0 + rx * .42, y1 - .85, 0, 0, 'CHAIR', 0, K.eye_unit)
        k = K.screen_panel(.55, .7, 'sign-white'); [K.letters(k, 'c-black', s, h, .002, 0, -.053, z) for s, h, z in (('E', .12, .52), ('F P', .08, .38), ('T O Z', .055, .27), ('L P E D', .035, .18), ('P E C F D', .022, .11))]; self.put('IfcSign', 'Letter chart', k, x0 + .75, ry + .06, 1.3, PI, 'PICTORAL', one=True)
        self.extra = [('4', rx * 3.1, 'Eye test room')]
        for i in range(max(1, int((ry - 3.0) / 2.6))):                         # tables where frames are fitted
            y = 3.2 + i * 2.6; self.furn('Fitting table', 'ftable', lambda: _mirror_table(), W / 2, y, 0, ptype='TABLE')
            for s in (-1, 1): self.furn('Chair', f'chair', lambda: K.chair('uph-blue', 'brass'), W / 2 + s * .35, y - .72, PI, ptype='CHAIR') if s < 0 else self.furn('Chair', 'chair', lambda: K.chair('uph-blue', 'brass'), W / 2, y + .72, 0, ptype='CHAIR')
        self.furn('Till counter', 'till', lambda: K.counter(1.5, .65, .95, 'walnut', 'white'), min(x0 + rx + 1.4, x1 - 1.2), ry - .55 if W < 8 else y1 - 1.6, ptype='DESK'); self.windows(False)
        self.put('IfcFurniture', 'Workshop bench', K.worktable(1.4, 5), x0 + 2.8, self.back + .55, one=True)

    def fit_bookshop(self):
        W, y1, x0, x1 = self.W, self.back, self.x0, self.x1
        for side, x in ((-1, x0), (1, x1)): self.along(x, .9, y1 - .1, 1.0, side, 'Bookcase', 'books', lambda s: K.bookcase(1.0, 2.5, .3, 131 + s), start=0 if side < 0 else 1)
        n = int((self.staff_door[0] - x0 - .9) / 1.0)
        for i in range(n): self.furn('Bookcase', f'books{i % 3}', lambda i=i: K.bookcase(1.0, 2.5, .3, 131 + i % 3), x0 + .45 + (i + .5), y1, ptype='SHELF')
        c, ys = max(1, int((W - 3.0) / 2.9)), [y for y in (6.6, 8.9) if y < y1 - 2.6]
        for i in range(c):
            x = 1.8 + (i + .5) * (W - 3.6) / c
            self.furn('Table of new books', f'btable{i % 2}', lambda i=i: K.goods_table(1.9, 1.0, 141 + i % 2, goods='books'), x, 2.7 + .5 * (i % 2), ptype='TABLE')
            for y in ys if i != c - 1 else ys[:0]:
                for q, t in ((-.0, 0), (.02, PI)): self.furn('Low bookcase', f'lowb{i % 2}', lambda i=i: K.bookcase(1.8, 1.3, .3, 151 + i % 2), x, y + q, t, ptype='SHELF')
        # The corner to sit and read, and the children's.
        x, y = 1.8 + (c - .5) * (W - 3.6) / c, y1 - 4.2
        k = Kit(); n = 32; [k.lathe(m, [(r, h), (0, h)], n, x, y) for m, r, h in (('c-teal', 1.75, .008), ('c-ecru', 1.3, .010), ('uph-rust', .85, .012))]; self.put('IfcCovering', 'Round rug', k, ptype='FLOORING', one=True)
        self.furn('Armchair', 'arm', lambda: K.armchair('uph-rust'), x - .9, y + .5, .6, ptype='CHAIR'); self.furn('Armchair', 'arm2', lambda: K.armchair('uph-green'), x + .9, y + .45, -.6, ptype='CHAIR'); self.furn('Low table', 'lowt', lambda: K.table(.6, .6, .42, 'walnut', True), x, y - .1, ptype='TABLE')
        self.put('IfcLightFixture', 'Reading lamp', 'globe', x, y, 2.2, 0, 'POINTSOURCE', 0, lambda: K.pendant('globe', 'brass', 1.4))
        k = Kit(); [k.tube('oak-b', [(s * .2, -.75, 0), (s * .2, -.05, 2.2)], .018, 8) for s in (-1, 1)]; [k.box('oak-b', -.2, -.75 + (i + 1) * .083 - .05, (i + 1) * .26 - .02, .2, -.75 + (i + 1) * .083 + .05, (i + 1) * .26) for i in range(8)]; k.tube('brass', [(-3, -.06, 2.28), (3, -.06, 2.28)], .014, 8); self.put('IfcFurniture', 'Ladder on its rail', k, x0 + .32, y1 * .55, 0, PI / 2, one=True)
        self.furn('Till counter', 'till', lambda: K.counter(2.0, .7, front='oak-a', top='walnut', slats=True), W - 2.3, 3.2 + .0, -PI / 2, ptype='DESK') if W > 9 else self.furn('Till counter', 'till', lambda: K.counter(1.6, .7, front='oak-a', top='walnut'), W / 2, y1 - 1.6, ptype='DESK')
        a, b = self.door
        for x_0, x_1 in ((.3, a - .15), (b + .15, W - .3)):
            if x_1 - x_0 < 1: continue
            k, r = Kit().box('walnut', x_0, .3, 0, x_1, 1.0, .55, 'b'), random.Random(3); [K.book_pile(k, x_0 + .25 + i * .42, .62, .55, r, r.randint(2, 8)) for i in range(int((x_1 - x_0 - .2) / .42))]; self.put('IfcFurniture', 'Window ledge with books', k)

    def fit_electronics(self):
        W, y1, x0, x1 = self.W, self.back, self.x0, self.x1; c, rows = max(1, int((W - 2.2) / 2.9)), [y for y in (3.0, 5.6, 8.2) if y < y1 - 3.2]
        for i in range(c):
            for j, y in enumerate(rows): v = ('phones', 'laptops', 'tablets')[(i + j) % 3]; self.furn(f'Table with {v}', 'dev' + v, lambda v=v: K.device_table(2.4, 1.0, 161, v), 1.1 + (i + .5) * (W - 2.2) / c, y, PI / 2 if W / c < 3.4 else 0, ptype='TABLE')
        self.along(x0, 1.4, y1 - .3, 1.2, -1, 'Wall of accessories', 'hooks', lambda s: K.hook_wall(1.2, 2.3, 171 + s)); L = y1 - 2.0
        k = Kit().box('plaster-dark', -L / 2, -.05, .0, L / 2, 0, 2.6, 'n').soft('oak-c', -L / 2, -.42, .42, L / 2, -.05, .5, .01, 'x'); n = max(2, int(L / 1.7))
        for i in range(n): k.merge(K.screen_panel(1.45, .84, ('screen', 'screen-b')[i % 2]), -L / 2 + (i + .5) * L / n, -.05, 1.15); k.soft('black', -L / 2 + (i + .5) * L / n - .45, -.30, .5, -L / 2 + (i + .5) * L / n + .45, -.20, .58, .02, 'x')
        self.put('IfcAudioVisualAppliance', 'Wall of screens', k, x1, 1.0 + (y1 - 1.0) / 2, 0, -PI / 2, 'DISPLAY', one=True)
        L = min(4.6, self.staff_door[0] - x0 - 1.2); self.furn('Repair and help bar', 'help', lambda: K.counter(L, .7, 1.05, 'oak-c', 'white'), x0 + .7 + L / 2, y1 - 1.7, ptype='DESK'); [self.furn('Stool', 'stool', lambda: K.stool(.72, 'oak-a'), x0 + 1.2 + i * .85, y1 - 2.4, ptype='CHAIR') for i in range(int((L - .4) / .85))]
        k = Kit(); n = int((self.staff_door[0] - x0 - .4) / .62)
        for i in range(n):
            for j in range(4): x, z = -n * .31 + i * .62, .1 + j * .56; k.box('oak-c', x + .01, -.4, z, x + .61, 0, z + .54, 'n').box('white', x + .03, -.402, z + .02, x + .59, -.4, z + .52, 'n').box('steel', x + .27, -.41, z + .44, x + .35, -.402, z + .455)
        self.put('IfcFurniture', 'Lockers for orders', k, x0 + .2 + n * .31, y1, one=True, ptype='SHELF')

    def fit_hairdresser(self):
        W, y1, x0, x1 = self.W, self.back, self.x0, self.x1; n = max(2, int((y1 - 5.6) / 1.45))
        for side, x in ((-1, x0), (1, x1)):
            for i in range(n):
                y = 3.7 + i * 1.45; t = PI / 2 if side < 0 else -PI / 2
                self.furn('Styling place', 'style', K.styling_station, x, y, t, ptype='TABLE'); self.furn('Styling chair', 'schair', lambda: K.salon_chair('uph-black'), x - side * 1.0, y, -t + PI + PI + (.3 if i % 2 else -.15), ptype='CHAIR')
        if W > 7.4:                                                             # a double row in the middle, mirrors back to back, lamps over it
            cx = (x0 + x1) / 2
            for i in range(2):
                y = 5.0 + i * 2.1
                for s in (-1, 1): self.furn('Styling place, free-standing', 'style', K.styling_station, cx + s * .05, y, s * PI / 2, ptype='TABLE'); self.furn('Styling chair', 'schair', lambda: K.salon_chair('uph-black'), cx + s * 1.05, y, -s * PI / 2 + (.2 if i else -.3), ptype='CHAIR')
                self.put('IfcLightFixture', 'Pendant over the mirrors', 'globe', cx, y, 2.55, 0, 'POINTSOURCE', 0, lambda: K.pendant('globe', 'brass', 1.7))
        else:                                                                   # narrower: a table to mix colours at, with stools and lamps
            cx, cy = (x0 + x1) / 2, 6.6; self.furn('Table to mix colours', 'mix', lambda: K.counter(2.4, .75, 1.0, 'walnut', 'terr-a', till=False, slats=True), cx, cy, PI / 2, ptype='TABLE')
            k, q = Kit(), random.Random(31); [k.lathe(q.choice(('c-white', 'c-teal', 'c-ecru', 'c-black', 'c-rust')), [(.03, 1.0), (.03, 1.13), (.012, 1.15), (.012, 1.18)], 10, cx + q.uniform(-.25, .1), cy - 1.0 + i * .16, 't') for i in range(9)]; [k.lathe('c-white', [(.05, 1.0), (.085, 1.05), (.08, 1.05)], 16, cx + .12, cy + .55 + i * .22, 't') for i in range(3)]
            self.put('IfcFurniture', 'Bottles and bowls', k, one=True)
            for i in range(3): self.furn('Stool', 'stool', lambda: K.stool(.68, 'walnut'), cx + .72, cy - .8 + i * .8, 0, ptype='CHAIR'); self.put('IfcLightFixture', 'Pendant over the table', 'globe', cx, cy - .8 + i * .8, 2.35, 0, 'POINTSOURCE', 0, lambda: K.pendant('globe', 'brass', 1.7))
        w = min(3, int((self.staff_door[0] - x0 - .3) / .85))
        k = Kit(); nx, nz = int((w * .85 + .3) / .155), 10; [k.box('tile-green', i * .155 + .002, -.012, .02 + j * .155, i * .155 + .153, 0, .173 + j * .155, 'nb') for i in range(nx) for j in range(nz)]; self.put('IfcCovering', 'Tiles behind the basins', k, x0 + .02, y1, ptype='CLADDING', one=True)
        for i in range(w): self.furn('Wash place', 'wash', K.wash_unit, x0 + .6 + i * .85, y1 - .5, cls='IfcSanitaryTerminal', ptype='WASHHANDBASIN')
        right = self.door[0] > W / 2; rx = x0 + 1.5 if right else x1 - 1.5   # reception by the window, a place to wait
        self.furn('Reception desk', 'till', lambda: K.counter(1.6, .65, 1.05, 'walnut', 'terr-a', slats=True), rx, 2.35, 0, ptype='DESK'); self.furn('Waiting bench', 'wait', lambda: K.banquette(1.8, 'uph-rust'), rx, .55 + .0, PI, ptype='SOFA')
        self.put('IfcLightFixture', 'Pendant over the desk', 'globe', rx - .4, 2.3, 2.1, 0, 'POINTSOURCE', 0, lambda: K.pendant('globe', 'brass', 1.7)); self.put('IfcLightFixture', 'Pendant over the desk', 'globe', rx + .4, 2.3, 2.3, 0, 'POINTSOURCE', 0)
        k, r = K.rail_box(Kit(), 'black', 1.2, .35, 0, 1.9), random.Random(8); [k.box('walnut', -.6, -.17, z, .6, .17, z + .02) for z in (.4, .8, 1.2, 1.6)]; [k.lathe(r.choice(('c-white', 'c-teal', 'c-ecru', 'c-black', 'c-rust')), [(.03, z), (.03, z + .16), (.012, z + .18), (.012, z + .21)], 10, -.52 + i * .095, y, 't') for z in (.42, .82, 1.22, 1.62) for i in range(12) for y in (-.06,)]
        self.put('IfcFurniture', 'Shelf of products', k, W / 2, y1 - 2.35, 0, 0, 'SHELF', one=True); self.furn('Plant', 'plant', lambda: K.planter(.5, .22, 1.9), x1 - .45 if not right else x0 + .4, 1.4 if not right else 3.0 - .1)

    def fit_restaurant(self):
        W, D, x0, x1 = self.W, self.D, self.x0, self.x1; ky = D * .60; H = self.H    # the kitchen takes the back two fifths, open to the room by its pass
        pa, pb = x0 + 1.4, min(W * .62, x0 + 9.0)
        self.put('IfcWall', 'Kitchen wall with the pass', K.wall_x(Kit(), 'tile-green', x0, x1, ky, ky + .12, 0, H, [(pa, pb, 1.05, 2.15), (pb + .7, pb + 1.7, 0, 2.1)]), ptype='PARTITIONING', one=True)
        self.put('IfcDoor', 'Kitchen door, swing', K.door(1.0, 2.1, 'steel', .5, .12, eye=True), pb + .7, ky + .06, ptype='DOOR', one=True, OverallHeight=2.1, OverallWidth=1.0)
        k = Kit().soft('steel', pa - .05, ky - .32, 1.02, pb + .05, ky + .45, 1.06, .008, 'x').box('steel', pa, ky + .05, 1.62, pb, ky + .35, 1.64); [k.lathe('c-white', [(.09, z), (.13, z + .012)], 18, pa + .3 + i * .42, ky + (.2 if z > 1.2 else -.12), 't') for i in range(int((pb - pa - .3) / .42)) for z in (1.06, 1.64)]
        self.put('IfcFurniture', 'Pass', k, ptype='DESK', one=True); [self.put('IfcLightFixture', 'Heat lamp over the pass', 'heat', pa + .5 + i * .8, ky + .0, 1.78, 0, 'POINTSOURCE', 0, lambda: K.pendant('bell', 'copper', 1.6)) for i in range(int((pb - pa - .4) / .8))]
        self.flooring(0, ky, W, self.y1, 'dark', 'Kitchen floor'); y = ky + .12
        L = min(5.6, W * .34); hx = x0 + 2.2 + L / 2; hy = self.y1 - 1.85
        for i, kind in enumerate(('hob', 'grill', 'hob', 'plain', 'grill', 'hob')[:int(L / .8)]): self.put('IfcElectricAppliance', f'Range, {kind}', 'range' + kind, x0 + 2.2 + (i + .5) * .8 + (L - int(L / .8) * .8) / 2, self.y1 - .02, 0, 0, 'ELECTRICCOOKER', 0, lambda kind=kind: K.cooking_range(.8, kind))
        self.put('IfcAirTerminal', 'Extraction hood', K.hood(L + .2, 1.25, H - 2.15), hx, self.y1 - .02, 2.05, 0, 'GRILLE', one=True)
        self.put('IfcDuctSegment', 'Kitchen extraction duct', K.square_duct(x1 - hx - .4, .6, .4), hx, self.y1 - .35, H - .35, 0, 'RIGIDSEGMENT', one=True); self.put('IfcFan', 'Extraction fan', Kit().soft('galv', 0, -.45, -.4, .95, .45, .4, .02, 'x').tube('black', [(-.12, 0, 0), (0, 0, 0)], .24, 18).tube('black', [(.95, 0, 0), (1.05, 0, 0)], .24, 18), x1 - 1.6, self.y1 - .5, H - .5, 0, 'CENTRIFUGALAIRFOIL', one=True)
        for i in range(int(L / 1.7)): self.furn('Work table', f'work{i % 2}', lambda i=i: K.worktable(1.6, 181 + i % 2, i % 2 == 1), x0 + 2.2 + (i + .5) * 1.7, (y + self.y1) / 2 - .2, cls='IfcFurniture', ptype='TABLE')
        for i in range(3): self.put('IfcElectricAppliance', 'Kitchen fridge', 'kfridge', hx + L / 2 + .75 + i * .72, self.y1 - .02, 0, 0, 'FRIDGE_FREEZER', 0, K.tall_fridge) if hx + L / 2 + 1.1 + i * .72 < self.back_door[0] - .1 else None
        cx = x1 - 2.5                                                          # the cold room, with its thick white door
        if cx > pb + 2.2:
            k = K.wall_x(Kit(), 'white', cx, x1, y + 2.1, y + 2.2, 0, 2.5); K.wall_y(k, 'white', y, y + 2.1, cx - .1, cx, 0, 2.5, [(y + .5, y + 1.4, 0, 2.0)]); k.box('white', cx - .1, y, 2.5, x1, y + 2.2, 2.6).box('steel', cx - .19, y + .45, .05, cx - .1, y + 1.45, 2.05).box('black', cx - .24, y + 1.28, 1.0, cx - .19, y + 1.34, 1.25)
            self.put('IfcWall', 'Cold room panels', k, ptype='PARTITIONING', one=True); self.furn('Cold room rack', 'rackc', lambda: K.rack(2.0, .5, 2.1, 9), (cx + x1) / 2, y + .1, PI, ptype='SHELF'); self.extra = [('4', 5.0, 'Cold room')]
        # Toilet and wash place as in any unit, left of the kitchen.
        a, c = x0, self.y1 - 1.65; k = K.wall_x(Kit(), 'tile-white', a, a + 1.83, c - .08, c, 0, 2.7, [(a + .75, a + 1.55, 0, 2.05)]); K.wall_y(k, 'tile-white', c, self.y1, a + 1.75, a + 1.83, 0, 2.7); self.put('IfcWall', 'Staff toilet walls', k, ptype='PARTITIONING', one=True)
        self.put('IfcDoor', 'Staff toilet door', K.door(.8, 2.05, 'white', 0, .08), a + .75, c - .04, ptype='DOOR', one=True, OverallHeight=2.05, OverallWidth=.8); self.put('IfcSanitaryTerminal', 'Toilet', 'wc', a + 1.2, self.y1 - .19, ptype='TOILETPAN', build=K.wc); self.put('IfcSanitaryTerminal', 'Wash basin', 'basin', a + .02, self.y1 - .85, yaw=PI / 2, ptype='WASHHANDBASIN', build=K.basin)
        for i in range(max(2, int(W / 4))): self.put('IfcLightFixture', 'Kitchen lamp', 'klamp', x0 + (i + .5) * (x1 - x0) / max(2, int(W / 4)), y + 1.6, 2.9, 0, 'DIRECTIONSOURCE', 0, lambda: K.linear(1.6, 'white'))
        # The room: booths along both walls, tables for four and for two, a bar by the way in.
        for side, x in ((-1, x0), (1, x1)):
            for i in range(max(1, int((ky - 2.6) / 2.15))):
                yy = 2.2 + i * 2.15
                for s in (-1, 1): self.furn('Booth seat', 'booth', lambda: K.banquette(1.3, 'uph-rust'), x - side * .72, yy + s * .98, 0 if s > 0 else PI, ptype='SOFA')
                self.furn('Booth table', 'btab', lambda: K.table(1.25, .75, .75, 'walnut', False, 4), x - side * .72, yy, ptype='TABLE'); self.put('IfcLightFixture', 'Pendant over the booth', 'drum', x - side * .72, yy, 1.75, 0, 'POINTSOURCE', 0, lambda: K.pendant('drum', 'uph-rust', 1.9))
        c, rr = max(1, int((W - 4.6) / 2.3)), max(1, int((ky - 3.6) / 2.1))
        for i in range(c):
            for j in range(rr):
                x, yy = 2.4 + (i + .5) * (W - 4.8) / c, 2.6 + j * 2.1; two = (i + j) % 3 == 1
                self.furn('Table for two' if two else 'Table for four', 't2' if two else 't4', (lambda: K.table(.75, .75, .75, 'oak-b', True, 2)) if two else (lambda: K.table(1.25, .8, .75, 'oak-b', False, 4)), x, yy, ptype='TABLE')
                for q in ((0,) if two else (-.3, .3)): [self.furn('Chair', 'rchair', lambda: K.chair('walnut'), x + q, yy + s * .72, 0 if s > 0 else PI, ptype='CHAIR') for s in (-1, 1)]
        self.furn('Host desk', 'host', lambda: K.counter(1.0, .5, 1.1, 'walnut', 'black', slats=True), self.door[1] - .6, 1.35, PI, ptype='DESK'); [self.furn('Plant', f'plant{i}', lambda i=i: K.planter(.55, .25, 1.9, 5 + i), x, .8) for i, x in enumerate((.6, W - .6))]

    def fit_sport(self):
        """Two floors: a stair up the middle, a gallery round it, the tent and the wall to climb upstairs."""
        W, y1, x0, x1, H = self.W, self.back, self.x0, self.x1, self.H; up, rise = self.up, 30; go = .28
        sx, w, y0 = W * .5, 2.0, 4.0; n = rise // 2; mid = y0 + (n - 1) * go; land = 1.4; end = mid + land + (n - 1) * go; self.hole = (sx - w / 2 - .15, y0 - .1, sx + w / 2 + .15, end + .15)
        self.void = (w + .3) * (end - y0 + .25)
        for f in range(2):
            k = Kit(); ys, zs = (y0, 0) if f == 0 else (mid + land, up / 2)
            for i in range(n): z = zs + (i + 1) * up / rise; y = ys + i * go; k.soft('oak-a', sx - w / 2 + .06, y, z - .05, sx + w / 2 - .06, y + go + .03, z, .008, 'x').box('black', sx - w / 2 + .1, y + go - .01, z - up / rise + .0, sx + w / 2 - .1, y + go, z - .05) if i < n - 1 else None
            for s in (-1, 1): x = sx + s * (w / 2 - .03); a, b = (ys, zs), (ys + (n - 1) * go, zs + up / 2); k.prism('black', [(a[0] - .1, max(0, a[1] - .02)), (a[0] + .25, max(0, a[1] - .02)), (b[0] + .1, b[1] - .30), (b[0] + .1, b[1]), (b[0], b[1]), (a[0], a[1] + .22)], 'x', x - .03, x + .03)
            self.put('IfcStairFlight', 'Stair flight', k, ptype='STRAIGHT', NumberOfRisers=n, NumberOfTreads=n - 1, RiserHeight=round(up / rise, 4), TreadLength=go)
            g = Kit()
            for s in (-1, 1): x = sx + s * (w / 2 - .03); a, b = (ys, zs), (ys + (n - 1) * go, zs + up / 2); q = [(a[0], a[1] + .24), (b[0], b[1] + .04), (b[0], b[1] + 1.0), (a[0], a[1] + 1.15)]; g.prism('glass', q, 'x', x - .006, x + .006).tube('oak-b', [(x, a[0] - .1, a[1] + 1.14), (x, b[0], b[1] + 1.02)], .024, 10)
            self.put('IfcRailing', 'Stair balustrade', g, ptype='BALUSTRADE')
        self.put('IfcSlab', 'Landing', Kit().soft('oak-a', sx - w / 2, mid, up / 2 - .05, sx + w / 2, mid + land, up / 2, .008, 'x').box('black', sx - w / 2, mid, up / 2 - .22, sx + w / 2, mid + land, up / 2 - .05), ptype='LANDING', one=True)
        h = self.hole; self.flooring(0, 0, W, self.D, 'oak', 'Upper sales floor finish', 1, h)
        k = Kit(); K.pane(k, h[0], h[2], .06, 1.05, h[1], .02); [k.box('glass', x - .01, h[1], .06, x + .01, h[3], 1.05) for x in (h[0], h[2])]; [k.tube('oak-b', p, .024, 10) for p in ([(h[0], h[3], 1.06), (h[0], h[1], 1.06), (h[2], h[1], 1.06), (h[2], h[3], 1.06)],)]; k.box('black', h[0] - .03, h[1] - .03, 0, h[2] + .03, h[1] + .03, .06); [k.box('black', x - .03, h[1], 0, x + .03, h[3], .06) for x in (h[0], h[2])]; self.put('IfcRailing', 'Balustrade of the stairwell', k, ptype='BALUSTRADE', level=1, one=True)
        self.windows(); st = 1                                                   # below: shoes, clothes, balls, the belt to try them
        self.along(x0, 1.7, y1 - .2, 2.4, -1, 'Sports shoe wall', 'sshoes', lambda s: K.shoe_wall(2.4, 2.4, 191 + s, 'plaster-dark')); self.along(x1, 1.7, y1 - .2, 2.4, 1, 'Wall bay with sportswear', 'sbay', lambda s: K.wall_rail(2.4, 2.6, 201 + s, 'plaster-dark'))
        for j, y in enumerate((4.9, 7.3)): self.furn('Trying-on bench', 'bench', lambda: K.try_bench(1.8, 'c-orange'), 2.9, y, PI / 2, ptype='SOFA'); self.furn('Clothes rail', f'rail{j}', lambda j=j: K.clothes_rail(1.3, 211 + j, long=.6), W - 3.0, y, PI / 2)
        self.furn('Running belt to try shoes', 'belt', K.treadmill, 3.0, 9.6, 0, cls='IfcElectricAppliance', ptype='NOTDEFINED'); self.furn('Rack of balls', 'balls', lambda: K.balls(1.3, 7), W - 3.0, 9.5, 0, ptype='SHELF')
        self.furn('Till counter', 'till', lambda: K.counter(2.4, .7, front='black', top='c-orange'), W * .5 - 2.6 if W < 10 else W * .5, y1 - .95, ptype='DESK')
        k, n, sd = Kit(), 40, self.staff_door[0]                                # mountains painted on the back wall, three ranges one before the other
        for q, (mat, base, amp, f) in enumerate((('c-sky', 2.75, .55, 1.1), ('c-teal', 2.0, .6, 1.7), ('c-navy', 1.2, .5, 2.6))):
            top = lambda x: base + amp * (abs((x * f / 4 + q * .37) % 1 - .5) * 2 - .5) + amp * .45 * abs((x * f / 1.7 + q * .21) % 1 - .5)
            for i in range(n):
                a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; z = 2.2 if b > sd - .1 and a < sd + 1.1 else 0
                if min(top(a), top(b)) > z + .02: y = y1 - .004 - q * .003; k.quad(mat, (a, y, z), (b, y, z), (b, y, top(b)), (a, y, top(a)))
        self.put('IfcCovering', 'Mountains painted on the back wall', k, ptype='CLADDING', one=True)
        lv = 1; f = lambda *a, **q: self.furn(*a, level=1, **q)                  # above: tents, packs, clothes, cubicles, the wall
        for i in range(2): f('Tent', 'tent', K.tent, 2.3 + i * 0, 2.0 + i * 2.9, .4 - i * .7)
        for j, y in enumerate((2.2, 3.8, 5.4)): f('Clothes rail', f'rail{j % 2}', lambda j=j: K.clothes_rail(1.3, 211 + j % 2, long=.6), W - 2.6, y, .1 * j)
        for i in range(4): f('Wall bay with sportswear', f'sbay{i % 3}', lambda i=i: K.wall_rail(2.4, 2.6, 201 + i % 3, 'plaster-dark'), x1, 1.5 + i * 2.45, -PI / 2, ptype='SHELF')
        for i in range(4): f('Fitting room', f'fit{i % 2}', lambda i=i: K.fitting_room(1.1, open_=i % 2 == 0), x1 - 4.6 + i * 1.1, self.y1 - 1.35)
        k, r = Kit(), random.Random(12); cw = 5.0
        for i in range(5): z0, z1 = i * .8, (i + 1) * .8; d0, d1 = (.18, .42, .30, .55, .35, .2)[i], (.18, .42, .30, .55, .35, .2)[i + 1]; [k.quad(('concrete', 'screed')[(i + j) % 2], (j * 1.0, -d0, z0), ((j + 1) * 1.0, -d0, z0), ((j + 1) * 1.0, -d1, z1), (j * 1.0, -d1, z1)) for j in range(5)]
        k.prism('plaster-dark', [(-.18, 0), (0, 0), (0, 4), (-.2, 4), (-.35, 3.2), (-.55, 2.4), (-.30, 1.6), (-.42, .8)], 'x', -.04, 0).prism('plaster-dark', [(-.18, 0), (0, 0), (0, 4), (-.2, 4), (-.35, 3.2), (-.55, 2.4), (-.30, 1.6), (-.42, .8)], 'x', cw, cw + .04)
        ds = (.18, .42, .30, .55, .35, .2)
        for i in range(60): z = r.uniform(.3, 3.8); t = z / .8; d = ds[int(t)] + (ds[int(t) + 1] - ds[int(t)]) * (t - int(t)); q = r.uniform(.04, .075); K.oval(k, r.choice(('c-red', 'c-yellow', 'c-sky', 'c-green')), [(q, z - q * .7), (q * 1.1, z), (q * .5, z + q * .8)], r.uniform(.2, cw - .2), -d, .9, 7, 'tb')
        k.soft('uph-blue', 0, -2.2, .001, cw, -.42, .30, .05, 'x'); self.put('IfcFurniture', 'Climbing wall with its mat', k, x0 + .3, self.y1, one=True, level=1)


def _holed(k, h):
    """The bed under the boards, open where the stair comes up."""
    o = Kit()
    for m, q in k.m.items():
        for t in q.f:
            p = [q.v[i] for i in t]
            o[m].face(*p)
    base = o.m.pop('oak-b', None); n = Kit()
    if base:                                                                    # its box comes first: twelve triangles less the skipped face
        for t in base.f[10:]: n['oak-b'].face(*[base.v[i] for i in t])
        xs, ys = [v[0] for v in base.v[:8]], [v[1] for v in base.v[:8]]; x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
        for q in ((x0, y0, x1, h[1]), (x0, h[3], x1, y1), (x0, h[1], h[0], h[3]), (h[2], h[1], x1, h[3])): n.box('oak-c', q[0], q[1], -.012, q[2], q[3], -.002)
    return o.merge(n)


def _num(i): k = Kit(); K.letters(k, 'sign-white', str(i), .18, .003, 0, -.03, .07); return k


def _cross(h):
    a = h / 6; ring = [(-a, 0), (a, 0), (a, 2 * a), (3 * a, 2 * a), (3 * a, 4 * a), (a, 4 * a), (a, 6 * a), (-a, 6 * a), (-a, 4 * a), (-3 * a, 4 * a), (-3 * a, 2 * a), (-a, 2 * a)]
    return Kit().prism('sign-green', ring, 'y', -.05, 0)


def _mirror_table():
    k = K.table(1.2, .6, .74, 'walnut'); k.lathe('brass', [(.08, .74), (.08, .75), (.008, .76), (.008, .82)], 20, .3, 0).tube('mirror', [(.3, -.006, .97), (.3, .006, .97)], .13, 28); [K.glasses(k, -.35 + i * .2, -.1, .742, m) for i, m in enumerate(('c-black', 'brass', 'c-rust'))]; return k


def make(u, out, place=CENTRE, yaw=None, ground=GROUND, building='Shopping centre (demo)', site='La Maquinista, Barcelona', storey=None):
    """One file: the shop alone, standing where its unit is."""
    own = None
    if yaw is None:                                                              # a unit of the demo gallery
        own = yaw = YAW + u.turn; place = offset(*CENTRE, u.x * math.cos(YAW) - u.y * math.sin(YAW), u.x * math.sin(YAW) + u.y * math.cos(YAW))
    title = f'Shop unit {u.number} - {u.trade}'
    used = {k: v for k, v in K.MATS.items()}
    m = Model(f'mall-shop/{u.number}/{u.trade}', f'{title} (demo)', NOTE, place, yaw, ground, used, site, f'Shop {u.sign} (invented name), unit {u.number}', long_name=f'Fit-out of shop unit {u.number}')
    if yaw is own:                                                               # on the gallery's own grid to the millimetre: latitudes are not
        (e0, n0), (e1, n1) = utm(*CENTRE), utm(*offset(*CENTRE, 200 * math.cos(YAW), 200 * math.sin(YAW))); t = math.atan2(n1 - n0, e1 - e0); c = m.f.by_type('IfcMapConversion')[0]
        c.Eastings, c.Northings = round(e0 + u.x * math.cos(t) - u.y * math.sin(t), 3), round(n0 + u.x * math.sin(t) + u.y * math.cos(t), 3); c.XAxisAbscissa, c.XAxisOrdinate = round(math.cos(t + u.turn), 6), round(math.sin(t + u.turn), 6)
    first = u.z > .5
    st = [m.storey(storey or ('First floor' if first else 'Ground floor'), u.z, f'Unit {u.number}')] + ([m.storey('First floor' if not first else 'Second floor', u.z + K.STOREY, f'Unit {u.number}, upper part')] if u.floors > 1 else [])
    s = Shop(m, u, st); s.up = K.STOREY; s.void = 0; s.build(); K.save_glyphs()
    m.write(out, {'Unit': u.number, 'Buildings': 'OpenStreetMap contributors, ODbL', 'Names': 'Invented'})
    return s


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('numbers', nargs='*'); p.add_argument('--unit', nargs=3, metavar=('TRADE', 'WIDTH', 'DEPTH')); p.add_argument('--height', type=float, default=K.CLEAR); p.add_argument('--corner', default='', choices=['', 'L', 'R'])
    p.add_argument('--number', default='1'); p.add_argument('--sign'); p.add_argument('--at'); p.add_argument('--yaw', type=float, default=0.0); p.add_argument('--z', type=float, default=0.0); p.add_argument('--ground', type=float, default=GROUND); p.add_argument('--site', default='Demo site'); p.add_argument('--seed', type=int, default=3); p.add_argument('--out')
    a = p.parse_args()
    if a.unit:
        t, w, d = a.unit[0], float(a.unit[1]), float(a.unit[2]); lat, lon = map(float, a.at.split(',')) if a.at else CENTRE
        make(K.Unit(a.number, w, d, t, a.height, a.corner, 2 if t == 'sport' else 1, a.sign, z=a.z, seed=a.seed), a.out or os.path.join(OUT, f'shop-{t}.ifc'), (lat, lon), math.radians(a.yaw), a.ground, site=a.site)
    else:
        for n, u in K.units().items():
            if u.trade != 'vacant' and (not a.numbers or n in a.numbers): make(u, os.path.join(OUT, f'unit-{n.lower()}-{u.trade}.ifc'))
