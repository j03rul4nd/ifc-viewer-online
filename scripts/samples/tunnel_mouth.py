"""A road tunnel through a mountain: three kinds of mouth, the open cut before them, and the
tube behind them with what hangs in it. Used by build-envalira-tunnel.py and build-tunnel-mouths.py.

Everything is drawn along a `Sweep` (road_kit): s metres along the road, y to its left, z over the
road. Heights of the ground come from a function `over(s, y)`: metres over the road at that place.
"""
import math

import road_kit as R
from mesh_kit import Kit

MATERIALS = {
    'asphalt': ('Asphalt', 'Asphalt', (.31, .315, .32), 0), 'asphalt-old': ('Asphalt, worn wheel tracks', 'Asphalt', (.35, .355, .36), 0),
    'paint': ('Road paint, white', 'Paint', (.86, .86, .83), 0), 'paint-yellow': ('Road paint, yellow', 'Paint', (.86, .66, .1), 0),
    'concrete': ('Concrete, cast in place', 'Concrete', (.56, .555, .535), 0), 'concrete-dark': ('Concrete, damp', 'Concrete', (.4, .4, .385), 0),
    'lining': ('Tunnel lining, sprayed and cast concrete', 'Concrete', (.6, .595, .57), 0), 'joint': ('Joint, sealed', 'Rubber', (.13, .13, .13), 0),
    'panel': ('Wall panel, enamelled steel', 'Steel', (.9, .9, .87), 0), 'panel-line': ('Wall band, blue-grey', 'Paint', (.27, .39, .46), 0),
    'kerb': ('Kerb, granite', 'Stone', (.62, .615, .6), 0), 'walk': ('Walkway, concrete', 'Concrete', (.5, .5, .485), 0),
    'mortar': ('Mortar, in shade', 'Mortar', (.36, .345, .325), 0),
    'stone-a': ('Granite, grey', 'Stone', (.56, .545, .52), 0), 'stone-b': ('Granite, warm', 'Stone', (.6, .565, .515), 0), 'stone-c': ('Schist, brown', 'Stone', (.52, .485, .44), 0),
    'stone-d': ('Schist, dark', 'Stone', (.46, .45, .435), 0), 'stone-e': ('Granite, pale', 'Stone', (.64, .625, .595), 0),
    'coping': ('Coping, dressed granite', 'Stone', (.7, .69, .66), 0), 'galv': ('Steel, galvanised', 'Steel', (.6, .62, .64), 0), 'steel': ('Steel, painted grey', 'Steel', (.5, .53, .56), 0),
    'dark': ('Steel, black', 'Steel', (.1, .105, .115), 0), 'signal-box': ('Signal housing', 'Steel', (.055, .06, .065), 0), 'white': ('Paint, white', 'Paint', (.93, .935, .94), 0),
    'black': ('Paint, black', 'Paint', (.05, .05, .055), 0), 'red': ('Paint, signal red', 'Paint', (.72, .07, .06), 0), 'pole-red': ('Paint, pole red', 'Paint', (.78, .12, .08), 0),
    'yellow': ('Paint, yellow', 'Paint', (.93, .72, .06), 0), 'sign-blue': ('Sign face, blue', 'Aluminium', (.03, .2, .52), 0), 'blue-lit': ('Lit sign, blue', 'Plastic', (.08, .34, .82), 0),
    'green': ('Paint, green', 'Paint', (.05, .42, .22), 0), 'green-lit': ('Lit sign, green', 'Plastic', (.05, .62, .32), 0), 'sos-orange': ('Paint, orange', 'Paint', (.93, .4, .05), 0),
    'door-grey': ('Steel door, light grey', 'Steel', (.73, .75, .75), 0), 'glass': ('Glass', 'Glass', (.62, .74, .78), .55), 'lamp': ('Lamp', 'Glass', (1.0, .97, .88), 0),
    'lamp-red': ('Signal, red', 'Glass', (.98, .1, .07), 0), 'lamp-green': ('Signal, green', 'Glass', (.12, .95, .4), 0), 'lamp-amber': ('Reflector, amber', 'Glass', (.98, .62, .1), 0),
    'cable': ('Cable, black', 'Plastic', (.09, .09, .1), 0), 'cable-orange': ('Cable, orange', 'Plastic', (.85, .4, .08), 0), 'end': ('End of the model: the tunnel goes on', 'Paint', (.012, .012, .014), 0),
    'render': ('Render, pale', 'Plaster', (.72, .7, .65), 0), 'roof': ('Roof, standing seam zinc', 'Zinc', (.36, .39, .42), 0), 'timber': ('Larch boards', 'Wood', (.53, .36, .22), 0), 'fill': ('Ground made up', 'Earth', (.42, .4, .35), 0),
}
STONES = ['stone-a', 'stone-a', 'stone-b', 'stone-c', 'stone-e', 'stone-a', 'stone-d']
class Bore:
    """One tube, by what a road engineer would say of it. All metres; every one can be given.

    `lanes` and `lane` make the carriageway unless `half` does; `radius` is that of the round
    lining, else the smallest that holds the carriageway and a walkway each side; `oneway`:
    a tube of a pair, all its lanes one way; `total`: length of the whole tunnel, for the
    signs of the way out.
    """
    def __init__(self, lanes=2, lane=3.2, shoulder=1.25, half=None, walk=0.85, cz=1.8, radius=None, shell=0.45, oneway=False, total=None):
        self.lanes, self.walk, self.cz, self.shell, self.oneway, self.total = lanes, walk, cz, shell, oneway, total
        self.half = half or lanes * lane / 2 + shoulder
        need = math.hypot(self.half + walk, cz); self.radius = max(radius or 0.0, math.ceil(need * 10 - 0.05) / 10); self.crown = cz + self.radius

    def side(self, z):
        """How far the lining is from the middle, that high over the road."""
        return math.sqrt(self.radius ** 2 - (z - self.cz) ** 2)

    def vault(self, y): return self.cz + math.sqrt(self.radius ** 2 - y ** 2)

    def lane_mid(self, shoulder=0.45):
        """Middle of each lane, from the right one to the left one."""
        w = 2 * (self.half - shoulder) / self.lanes; return [-self.half + shoulder + w * (i + 0.5) for i in range(self.lanes)]


TWO = Bore()           # the usual tube of a mountain road: two lanes of 3.2 m and what the map draws round them


def mouth_at(over, bore=TWO, cover=0.6, first=30, last=400):
    """Where the tube can start: the first place whose ground is `cover` over the crown from wall to wall."""
    w = bore.radius * 0.72
    return next(s for s in range(first, last) if min(over(s + 3, y) for y in (-w, 0, w)) >= bore.crown + cover)


def section(cz=TWO.cz, r=TWO.radius, cy=0.0, n=16):
    """The lining from the floor on the right over the crown to the floor on the left: (y, z), its breaks where the panels and niches end."""
    low = [math.asin((z - cz) / r) for z in (0.0, 0.85, 1.7, 2.5, 3.3)]
    top = [low[-1] + (math.pi - 2 * low[-1]) * i / n for i in range(1, n)]
    a = low + top + [math.pi - q for q in reversed(low)]
    return [(cy + r * math.cos(q), cz + r * math.sin(q)) for q in a]


# With y to the left, the first points of `section` stand at +y: the left wall.
LOW = 4                # strips of a wall that are panels, from the floor


class Tube:
    """`a`..`b` along the road. `niches`: (s, side, width, height index, depth). side +1 is left."""
    def __init__(self, m, sw, a, b, where, blocks=10.0, openings=(), layby=None, bore=TWO):
        self.m, self.sw, self.a, self.b, self.where = m, sw, a, b, where
        self.openings, self.layby, self.bore = list(openings), layby, bore
        self.normal, self.wide = section(bore.cz, bore.radius), section(bore.cz + 0.2, bore.radius + 1.35, -1.62)
        def clear(q):                                         # a joint never runs through a niche or a door: it moves beside it
            for o in self.openings:
                if abs(q - o['s']) < o['w'] / 2 + 0.5: return o['s'] + math.copysign(o['w'] / 2 + 0.5, q - o['s'] or 1.0)
            return q
        cut = sorted({a, b} | {q for q in (layby or ())} | {clear(a + blocks * i) for i in range(1, int((b - a) / blocks) + 1) if a + blocks * i < b - 2})
        for i, (p, q) in enumerate(zip(cut, cut[1:])): self.block(p, q, i)
        if layby:
            for s, face in ((layby[0], 1), (layby[1], -1)): self.shoulder(s, face)

    def sec(self, s0, s1): return self.wide if self.layby and s0 >= self.layby[0] - 0.01 and s1 <= self.layby[1] + 0.01 else self.normal

    def block(self, p, q, i):
        k, sec, pt, n = Kit(), self.sec(p, q), self.sw.pt, len(self.normal) - 1
        here = [o for o in self.openings if p < o['s'] < q]
        cuts = sorted({p + 0.02, q - 0.02} | {o['s'] + e * o['w'] / 2 for o in here for e in (-1, 1)} | {(p + q) / 2})
        for s, t in zip(cuts, cuts[1:]):
            for j in range(n):
                side = 1 if j < LOW else -1 if j >= n - LOW else 0; low = j if side == 1 else n - 1 - j
                if any(o['side'] == side and low < o['h'] and s >= o['s'] - o['w'] / 2 - .01 and t <= o['s'] + o['w'] / 2 + .01 for o in here): continue
                (y0, z0), (y1, z1) = sec[j], sec[j + 1]
                mat = 'lining' if not side else 'panel-line' if low == 3 else 'panel'
                k[mat].face(pt(s, y0, z0), pt(s, y1, z1), pt(t, y1, z1), pt(t, y0, z0))
                if side and low < 3:                          # the joints of the panels, a line every 2.5 m
                    c = s + 2.5
                    while c < t - 0.3:
                        d = 0.006; k['joint'].face(pt(c, y0 * (1 - d * .4), z0), pt(c, y1 * (1 - d * .4), z1), pt(c + 0.025, y1 * (1 - d * .4), z1), pt(c + 0.025, y0 * (1 - d * .4), z0)); c += 2.5
        # The joint between two blocks: a groove, dark.
        for s in (q - 0.02,):
            for j in range(n):
                (y0, z0), (y1, z1) = sec[j], sec[j + 1]; c = self.bore.cz; g = 1.008
                a0, a1 = (y0 * g, c + (z0 - c) * g), (y1 * g, c + (z1 - c) * g)
                k['joint'].face(pt(s, *a0), pt(s, *a1), pt(s + 0.04, *a1), pt(s + 0.04, *a0))
        for o in here: self.recess(k, sec, o)
        # The back of the ring: what an open section or a look through the ground shows.
        B = self.bore; g = 1 + B.shell / B.radius; out = [(y * g, B.cz + (z - B.cz) * g) for y, z in sec]; out = [(out[0][0], -0.6)] + out + [(out[-1][0], -0.6)]
        for (y0, z0), (y1, z1) in zip(out, out[1:]): k['concrete-dark'].face(pt(p, y1, z1), pt(p, y0, z0), pt(q, y0, z0), pt(q, y1, z1))
        # Section and recesses are drawn as seen from the rock: turned to who drives through.
        for mesh in k.m.values(): mesh.f = [t[::-1] for t in mesh.f]
        self.m.add('IfcWall', f'Tunnel lining, block {i + 1}', self.where, k, mat='lining', ptype='NOTDEFINED', otype='Horseshoe lining, cast blocks of 10 m', props={'ThicknessMm': round(B.shell * 1000), 'InnerRadiusM': round(B.radius + (0 if sec is self.normal else 1.35), 2)})

    def recess(self, k, sec, o):
        n, pt = len(sec) - 1, self.sw.pt; a, b, h, d = o['s'] - o['w'] / 2, o['s'] + o['w'] / 2, o['h'], o['d']
        pts = sec[:h + 1] if o['side'] == 1 else [sec[n - j] for j in range(h + 1)]; sg = o['side']; back = max(abs(p[0]) for p in pts) * sg + sg * d
        put = lambda *f: k['concrete'].face(*(f if sg > 0 else f[::-1]))
        o['back'], o['top'] = back, pts[-1][1]
        for (y0, z0), (y1, z1) in zip(pts, pts[1:]):
            put(pt(a, y0, z0), pt(a, y1, z1), pt(a, back, z1), pt(a, back, z0)); put(pt(b, y1, z1), pt(b, y0, z0), pt(b, back, z0), pt(b, back, z1))
        put(pt(a, back, 0), pt(a, back, o['top']), pt(b, back, o['top']), pt(b, back, 0))
        put(pt(a, pts[-1][0], o['top']), pt(b, pts[-1][0], o['top']), pt(b, back, o['top']), pt(a, back, o['top'])); put(pt(b, pts[0][0], 0.15), pt(a, pts[0][0], 0.15), pt(a, back, 0.15), pt(b, back, 0.15))

    def shoulder(self, s, face):
        """The wall where the section widens: seen by who drives at it, so it wears chevrons."""
        k, pt, A, B = Kit(), self.sw.pt, self.normal, self.wide; w = self.bore.radius + 0.1
        for (a, b), (c, d) in zip(zip(A, A[1:]), zip(B, B[1:])):
            f = [pt(s, *a), pt(s, *b), pt(s, *d), pt(s, *c)]; k['concrete'].face(*(f if face < 0 else f[::-1]))
        for i in range(5):
            z = 0.5 + i * 0.42; f = [pt(s - face * 0.02, -w, z), pt(s - face * 0.02, -w - 2, z + 0.3), pt(s - face * 0.02, -w - 2, z + 0.51), pt(s - face * 0.02, -w, z + 0.21)]; k['red' if i % 2 == 0 else 'white'].face(*(f if face < 0 else f[::-1]))
        self.m.add('IfcWall', f'End wall of the lay-by, {"near" if face > 0 else "far"}', self.where, k, mat='concrete')


def adhere(m, on, marks):
    """Paint belongs to the surface it is on."""
    m.E('IfcRelAdheresToElement', m.gid('adheres/' + on.Name), m.OH, None, None, on, marks)


def carriageway(m, sw, a, b, where, bore=TWO, name='Carriageway', shoulder=0.45):
    half, mids = bore.half, bore.lane_mid(shoulder); k = Kit(); sw.strip(k, 'asphalt', a, b, -half, half, 0.0, step=4)
    sw.bar(k, 'asphalt', a, b, [(-half, -0.25), (half, -0.25), (half, -0.01), (-half, -0.01)], step=8)
    road = m.add('IfcPavement', name, where, k, mat='asphalt', ptype='FLEXIBLE', props={'WidthM': round(2 * half, 2), 'LanesCount': bore.lanes})
    w = Kit()
    for y in (c + d for c in mids for d in (-0.78, 0.78)): sw.strip(w, 'asphalt-old', a, b, y - 0.3, y + 0.3, 0.004, step=8)
    tracks = m.add('IfcSurfaceFeature', name + ': wheel tracks', where, w, mat='asphalt-old', ptype='PAVEMENTSURFACEMARKING')
    p = Kit()
    for y in (-half + shoulder, half - shoulder): sw.strip(p, 'paint', a, b, y - 0.075, y + 0.075, 0.012, step=4)
    for i, (c, d) in enumerate(zip(mids, mids[1:])):
        y = (c + d) / 2
        if not bore.oneway and 2 * (i + 1) == bore.lanes:      # the two ways of the road meet here: nobody crosses it
            for e in (-0.12, 0.12): sw.strip(p, 'paint', a, b, y + e - 0.06, y + e + 0.06, 0.012, step=4)
        else: sw.dashes(p, 'paint', a, b, y, 0.12, 3.0, 6.0, 0.012)
    lines = m.add('IfcSurfaceFeature', name + ': edge and lane lines', where, p, mat='paint', ptype='LINEMARKING')
    adhere(m, road, [tracks, lines]); return road


def walkways(m, sw, a, b, where, layby=None, bore=TWO):
    HALF, WALK = bore.half, bore.walk
    for sg, name in ((-1, 'right'), (1, 'left')):
        parts = [(a, b)] if sg > 0 or not layby else [(a, layby[0]), (layby[1], b)]
        k = Kit()
        for p, q in parts:
            e = [sg * HALF, sg * (HALF + 0.14), sg * (HALF + WALK + 0.35)]
            sw.bar(k, 'kerb', p, q, [(e[0], -0.2), (e[1], -0.2), (e[1], 0.165), (e[0] + sg * 0.03, 0.165), (e[0], 0.13)], step=5); sw.strip(k, 'walk', p, q, min(e[1], e[2]), max(e[1], e[2]), 0.15, step=5)
        if sg < 0 and layby:
            p, q = layby; e = -HALF - 3.0; sw.strip(k, 'asphalt', p, q, e, -HALF, 0.0, step=5); sw.bar(k, 'kerb', p + .02, q - .02, [(e - 0.15, -0.1), (e, -0.1), (e, 0.15), (e - 0.15, 0.165)], step=5); sw.strip(k, 'walk', p, q, e - 1.15, e - 0.15, 0.15, step=5)
        m.add('IfcKerb', f'Walkway and kerb, {name}', where, k, mat='walk', props={'WidthM': WALK})
        d = Kit(); s = a + 1.0                                # slotted drain at the foot of the kerb, and its gullies
        sw.strip(d, 'dark', a, b, sg * (HALF - 0.1) - 0.02, sg * (HALF - 0.1) + 0.02, 0.006, step=8)
        while s < b - 1:
            for i in range(5): sw.strip(d, 'dark', s + i * 0.09, s + i * 0.09 + 0.045, sg * (HALF - 0.24) - 0.17, sg * (HALF - 0.24) + 0.17, 0.008)
            s += 25
        m.add('IfcPipeSegment', f'Slotted drain, {name}', where, d, mat='dark', ptype='GUTTER')


def fittings(m, sw, a, b, where, dark=24.0, layby=None, bore=TWO):
    """What hangs in the tube: lamps closer together at the mouth, fans, trays, signals, cameras, signs."""
    pos = lambda s, y, z: sw.pt(s, y, z); yaw = sw.axis.heading
    def put(cls, name, key, s, y, z, turn=0.0, **o): x, n, h = pos(s, y, z); m.add(cls, name, where, key, x=x, y=n, z=h, yaw=yaw(s) + turn, **o)
    m.shared('light', R.tunnel_light); m.shared('fan', R.jet_fan); m.shared('camera', R.camera); m.shared('open', lambda: R.lane_signal('open')); m.shared('closed', lambda: R.lane_signal('closed'))
    m.shared('bracket', lambda: Kit().box('galv', -0.03, -0.03, -0.02, 0.03, 0.42, 0.02).box('galv', -0.03, 0.36, -0.02, 0.03, 0.42, 0.32))
    vault, HALF, mids = bore.vault, bore.half, bore.lane_mid(); wide = bore.radius - 5.6
    i, s = 0, a + 1.2
    while s < b - dark:
        d = s - a; rows = (-2.9 - wide / 2, -1.5, 1.5, 2.9 + wide / 2) if d < 22 else (-1.9 - wide / 2, 1.9 + wide / 2)
        for y in rows: i += 1; put('IfcLightFixture', f'Tunnel lamp {i}', 'light', s, y, vault(y) - 0.03 - (0.12 if abs(y) > 2 else 0.05), ptype='DIRECTIONSOURCE')
        s += 1.75 if d < 22 else 2.6 if d < 45 else 4.5 if d < 80 else 9.0
    for j, d in enumerate(range(38, max(159, int(b - a)), 60)):
        if a + d < b - dark:
            for y in (-1.25, 1.25): put('IfcFan', f'Jet fan {2 * j + (1 if y < 0 else 2)}', 'fan', a + d, y, vault(1.9) + 0.02, ptype='TUBEAXIAL', otype='Reversible jet fan', props={'DiameterMm': 1040, 'ThrustN': 750})
    # Trays of cables along both haunches
    for sg, name in ((-1, 'right'), (1, 'left')):
        if sg < 0 and layby: runs = [(a + 0.5, layby[0]), (layby[1], b - 1)]
        else: runs = [(a + 0.5, b - 1)]
        k = Kit(); z = 4.55; y0 = bore.side(z) - 0.28
        for p, q in runs:
            for zz in (0.0, 0.3):
                sw.bar(k, 'galv', p, q, [(sg * y0, z + zz), (sg * (y0 + 0.32), z + zz), (sg * (y0 + 0.32), z + zz + 0.012), (sg * (y0 + 0.012), z + zz + 0.012), (sg * (y0 + 0.012), z + zz + 0.07), (sg * y0, z + zz + 0.07)], step=10)
                for c in range(3): sw.bar(k, 'cable-orange' if c == 1 and zz else 'cable', p, q, [(sg * (y0 + 0.07 + c * 0.075) + 0.026 * math.cos(t), z + zz + 0.04 + 0.026 * math.sin(t)) for t in (0.8, 2.4, 3.9, 5.5)], step=10, caps=False)
        m.add('IfcCableCarrierSegment', f'Cable trays, {name}', where, k, mat='galv', ptype='CABLETRAYSEGMENT')
        s = a + 1.5
        while s < b - 2:
            if not (sg < 0 and layby and layby[0] - 0.5 < s < layby[1] + 0.5): put('IfcMember', f'Tray bracket {name} {round(s - a)}', 'bracket', s, sg * (bore.side(4.53) - 0.3), 4.53, turn=0 if sg > 0 else math.pi, ptype='BRACE')
            s += 3.0
    k = Kit(); sw.bar(k, 'cable', a + 1, b - 1, [(0.03 * math.cos(t), vault(0) - 0.12 + 0.03 * math.sin(t)) for t in (0.8, 2.4, 3.9, 5.5)], step=10, caps=False)
    m.add('IfcCableSegment', 'Radiating cable for radio and telephones', where, k, mat='cable', ptype='CABLESEGMENT')
    # Signals of each lane: green over the lane you drive in, red over the other
    for d in range(62, max(136, int(b - a)), 73):
        if a + d > b - dark: continue
        e = max(abs(c) for c in mids) + 0.7; k = Kit(); k.box('galv', -0.05, -e, 5.42, 0.05, e, 5.5)
        for y in (0.2 - e, e - 0.2): k.box('galv', -0.03, y - 0.03, 5.5, 0.03, y + 0.03, vault(y) - 0.02)
        x, n, h = pos(a + d, 0, 0); m.add('IfcMember', f'Signal frame {d}', where, k, mat='galv', x=x, y=n, z=h, yaw=yaw(a + d), ptype='MEMBER')
        for i, y in enumerate(mids):                          # each face as its driver sees it: green over his lanes, red over the others
            mine = bore.oneway or i < bore.lanes / 2
            put('IfcSignal', f'Lane signal, lane {i + 1}, {d} m', 'open' if mine else 'closed', a + d, y, 4.72, turn=-math.pi / 2, ptype='VISUAL')
            put('IfcSignal', f'Lane signal back, lane {i + 1}, {d} m', 'closed' if mine else 'open', a + d + 0.36, y, 4.72, turn=math.pi / 2, ptype='VISUAL')
    for j, d in enumerate((12, 72, 128, *range(188, int(b - a), 60))):
        if a + d < b - dark: put('IfcAudioVisualAppliance', f'Camera {j + 1}', 'camera', a + d, -3.6 - wide / 2, vault(3.6 + wide / 2) - 0.02, turn=0.35, ptype='CAMERA')
    # The way out, both ways, every 25 m on alternate sides
    s, i = a + 25, 0
    while s < b - 8:
        sg = 1 if i % 2 else -1
        if not any(abs(s - o) < 4 for o in m.taken) and not (sg < 0 and layby and layby[0] < s < layby[1]):
            d = round(s - a); on = round((bore.total or b - a) - d); L, Rr = (f'{on} m', f'{d} m') if sg < 0 else (f'{d} m', f'{on} m')
            key = m.shared(f'out{d}', lambda: R.way_out(Rr if sg < 0 else L, L if sg < 0 else Rr))
            put('IfcSign', f'Way out, {d} m from the mouth', key, s, sg * (bore.side(1.05) - 0.19), 1.05, turn=math.pi if sg < 0 else 0.0, ptype='PICTORAL')
        s += 25; i += 1
    m.shared('stud', lambda: Kit().soft('galv', -0.06, -0.05, 0, 0.06, 0.05, 0.02, 0.02).box('lamp-amber', -0.063, -0.03, 0.003, -0.058, 0.03, 0.017))
    m.shared('delineator', lambda: Kit().box('white', -0.02, 0.0, 0.0, 0.02, 0.012, 0.35).box('lamp-amber', -0.018, -0.004, 0.2, 0.018, 0.0, 0.31))
    s = a + 6
    while s < b - 2:
        put('IfcSign', f'Road stud {round(s - a)}', 'stud', s, 0.0, 0.012, ptype='MARKER')
        for sg in (-1, 1): put('IfcSign', f'Marker on the kerb {"right" if sg < 0 else "left"} {round(s - a)}', 'stud', s, sg * (HALF + 0.07), 0.165, ptype='MARKER')
        s += 12


def niche(m, sw, o, where, i, bore=TWO):
    """An emergency point: the cabinet, its lit sign over the walkway."""
    m.shared('sos', R.sos_cabinet); m.shared('sos-sign', R.sos_box_sign); sg, yaw = o['side'], sw.axis.heading(o['s'])
    x, y, z = sw.pt(o['s'], o['back'] - sg * 0.42, 0.16); m.add('IfcCommunicationsAppliance', f'Emergency point {i}: telephone, extinguishers, hose', where, 'sos', x=x, y=y, z=z, yaw=yaw + (0 if sg > 0 else math.pi), ptype='NOTDEFINED')
    x, y, z = sw.pt(o['s'] - 1.35, sg * (bore.side(2.75) - 0.17), 2.75); m.add('IfcSign', f'Emergency point {i}: lit sign', where, 'sos-sign', x=x, y=y, z=z, yaw=yaw + (0 if sg > 0 else math.pi), ptype='PICTORAL')


def cross_passage(m, sw, o, where, i, leads='to the service tunnel'):
    m.shared('escape', R.escape_door); sg = o['side']
    x, y, z = sw.pt(o['s'], o['back'] - sg * 0.14, 0.15); m.add('IfcDoor', f'Cross-passage {i}: fire door {leads}', where, 'escape', x=x, y=y, z=z, yaw=sw.axis.heading(o['s']) + (0 if sg > 0 else math.pi), ptype='DOOR', OverallHeight=2.2, OverallWidth=2.0, OperationType='DOUBLE_DOOR_SINGLE_SWING', props={'FireRating': 'EI 120 (assumed)'})


def end_wall(m, sw, b, where, bore=TWO):
    k = Kit(); pts = section(bore.cz, bore.radius - 0.02); pts = [(pts[0][0], -0.02)] + pts + [(pts[-1][0], -0.02)]
    c = sw.pt(b - 0.05, 0, 2.5)
    for p, q in zip(pts, pts[1:] + pts[:1]): k['end'].face(c, sw.pt(b - 0.05, *p), sw.pt(b - 0.05, *q))
    # Seen from both sides: from the mouth it is the dark, from behind the end of the model.
    for p, q in zip(pts, pts[1:] + pts[:1]): k['end'].face(sw.pt(b - 0.02, 0, 2.5), sw.pt(b - 0.02, *q), sw.pt(b - 0.02, *p))
    m.add('IfcPlate', 'End of the model: the tunnel goes on', where, k, mat='end', ptype='SHEET')


# ── Mouths ────────────────────────────────────────────────────────────────────
def _face_put(sw, s, sign=-1):
    """A wall across the road at s: u from left to right as seen from the open side, z over the road."""
    h = sw.axis.heading(s); x0, y0, z0 = sw.pt(s, 0, 0); t = math.tan(math.radians(sw.skew[1])) if sw.skew and abs(sw.skew[0] - s) < 0.01 else 0.0
    def put(u, z, out): d = out + u * t; return x0 - math.cos(h) * d + math.sin(h) * u, y0 - math.sin(h) * d - math.cos(h) * u, z0 + z
    return put


def _arch_poly(extra=0.0, n=40, bore=TWO):
    from shapely.geometry import Polygon
    CZ, RAD = bore.cz, bore.radius
    a0 = -math.asin(CZ / RAD); r = RAD + extra
    p = [(r * math.cos(a), CZ + r * math.sin(a)) for a in (a0 + (math.pi - 2 * a0) * i / n for i in range(n + 1))]
    return Polygon([(p[0][0], -1.0)] + p + [(p[-1][0], -1.0)])


def voussoirs(k, put, depth=0.75, out=0.14, n=23, bore=TWO):
    """The ring of dressed stones round the opening, a keystone in the middle, and the reveal behind it."""
    CZ, RAD = bore.cz, bore.radius; a0 = -math.asin(CZ / RAD); span = math.pi - 2 * a0; n = 2 * round(n * RAD / 11.2) + 1
    for i in range(n):
        a, b = a0 + span * i / n + 0.0022, a0 + span * (i + 1) / n - 0.0022; key = i == n // 2; r0, r1, o = RAD, RAD + depth + (0.18 if key else 0.0), out + (0.05 if key else 0)
        c = lambda r, t: (r * math.cos(t), CZ + r * math.sin(t)); mat = 'coping' if i % 2 or key else 'stone-e'; A, B, C, D = c(r0, a), c(r1, a), c(r1, b), c(r0, b)
        k[mat].face(put(*A, o), put(*B, o), put(*C, o), put(*D, o))
        for p, q in ((A, B), (B, C), (C, D)): k[mat].face(put(*p, 0), put(*q, 0), put(*q, o), put(*p, o))
        k[mat].face(put(*A, -0.7), put(*A, o), put(*D, o), put(*D, -0.7))
    return k


def headwall(m, sw, s, where, over, half=None, name=None, stone=True, bore=TWO):
    """A stone wall across the hill with the arch in it, its coping stepped as the hill climbs."""
    CROWN, RAD = bore.crown, bore.radius; half = half or RAD + 2.0
    put, k = _face_put(sw, s), Kit(); behind = lambda u: max(over(s + 1.5, -u), over(s + 3.0, -u))
    steps = [-half, -half * 0.45, half * 0.45, half]
    tops = [max(CROWN + 1.7 if i == 1 else CROWN + 0.2, max(behind(a + (b - a) * j / 4) for j in range(5)) + 0.7) for i, (a, b) in enumerate(zip(steps, steps[1:]))]
    tops = [round(t / 0.42) * 0.42 for t in tops]
    top = lambda u: tops[0] if u < steps[1] else tops[1] if u < steps[2] else tops[2]
    hole = _arch_poly(0.7, bore=bore)
    if stone:
        for i, (a, b) in enumerate(zip(steps, steps[1:])): R.masonry(k, b - a, lambda _: -0.6, lambda _, i=i: tops[i] - 0.28, lambda u, z, o, a=a: put(u + a, z, o), STONES, seed=11 + i, cut=_shift(hole, -a), course=0.44, block=1.0, proud=0.06)
    voussoirs(k, put, bore=bore)
    for i, (a, b) in enumerate(zip(steps, steps[1:])):          # coping, and the back and the flanks of the wall
        box8 = lambda u0, u1, z0, z1, o0, o1, mat: _block(k, mat, put, u0, u1, z0, z1, o0, o1)
        box8(a - (0.12 if i == 0 else 0), b + (0.12 if i == 2 else 0), tops[i] - 0.28, tops[i], -0.95, 0.16, 'coping')
        box8(a, b, max(CROWN + 0.2, 0), tops[i] - 0.28, -0.8, -0.02, 'concrete')
    for a, b, i in ((-half, -RAD - 0.3, 0), (RAD + 0.3, half, 2)): _block(k, 'concrete', put, a, b, -0.6, tops[i] - 0.28, -0.8, -0.02)
    m.add('IfcWall', 'Headwall of the tunnel mouth', where, k, mat='stone-a', ptype='SOLIDWALL', otype='Squared stone on concrete, dressed arch', props={'Variation': 'headwall'})
    if name:
        t = Kit(); w = sum(R.mesh_kit.glyph(c, 'm')['w'] for c in name) * 0.46 / 0.733
        x0, y0, z0 = put(0, CROWN + 0.92, 0.16); t.box('coping', -w / 2 - 0.35, 0.004, -0.16, w / 2 + 0.35, 0.12, 0.58); t.text('dark', name, 0.42, font='m'); m.add('IfcSign', 'Name over the mouth', where, t, mat='dark', x=x0, y=y0, z=z0, yaw=sw.axis.heading(s) - math.pi / 2, ptype='PICTORAL', props={'Text': name})
    return tops


def _shift(g, d):
    from shapely.affinity import translate
    return translate(g, d, 0)


def _block(k, mat, put, u0, u1, z0, z1, o0, o1):
    c = {(i, j, l): put((u0, u1)[i], (z0, z1)[j], (o0, o1)[l]) for i in (0, 1) for j in (0, 1) for l in (0, 1)}
    for f in ((1, (0, 0), (1, 0), (1, 1), (0, 1)),): k[mat].face(*[c[i, j, 1] for i, j in f[1:]]); k[mat].face(*[c[i, j, 0] for i, j in f[:0:-1]])
    k[mat].face(c[0, 1, 1], c[1, 1, 1], c[1, 1, 0], c[0, 1, 0]); k[mat].face(c[0, 0, 0], c[1, 0, 0], c[1, 0, 1], c[0, 0, 1])
    k[mat].face(c[0, 0, 0], c[0, 0, 1], c[0, 1, 1], c[0, 1, 0]); k[mat].face(c[1, 0, 1], c[1, 0, 0], c[1, 1, 0], c[1, 1, 1])


def side_wall(m, sw, a, b, sg, face, top, where, name, seed=3, thick=0.7, **o):
    """A retaining wall beside the road from a to b, its face `face(s)` metres from the middle, its top `top(s)` over the road."""
    k = Kit(); L = b - a
    # u runs so that the stones read left to right for who looks at them: along the road on the left wall, back along it on the right one.
    at = (lambda u: a + u) if sg > 0 else (lambda u: b - u)
    def put(u, z, out): s = min(b, max(a, at(u))); return sw.pt(s, sg * (face(s) - out), z)
    # Seen from the road the left wall runs away from the viewer to the right.
    R.masonry(k, L, lambda u: -0.5, lambda u: top(at(u)) - 0.24, put, STONES, seed=seed, course=0.4, block=0.9, proud=0.05)
    ss = R.stations(a, b, 3.0)
    for s, t in zip(ss, ss[1:]):
        f0, f1, h0, h1 = face(s), face(t), top(s), top(t)
        P = lambda q, d, z: sw.pt(q, sg * d, z)
        def q4(mat, *c): k[mat].face(*(c if sg > 0 else c[::-1]))
        q4('coping', P(t, f1 - 0.12, h1 - 0.24), P(t, f1 - 0.12, h1), P(s, f0 - 0.12, h0), P(s, f0 - 0.12, h0 - 0.24))
        q4('coping', P(s, f0 - 0.12, h0), P(t, f1 - 0.12, h1), P(t, f1 + thick, h1), P(s, f0 + thick, h0))
        q4('coping', P(s, f0 - 0.12, h0 - 0.24), P(s, f0, h0 - 0.24), P(t, f1, h1 - 0.24), P(t, f1 - 0.12, h1 - 0.24))
        q4('concrete', P(s, f0 + thick, h0), P(t, f1 + thick, h1), P(t, f1 + thick, -0.5), P(s, f0 + thick, -0.5))
    for s, rev in ((a, 0), (b, 1)):
        c = [sw.pt(s, sg * face(s), -0.5), sw.pt(s, sg * face(s), top(s)), sw.pt(s, sg * (face(s) + thick), top(s)), sw.pt(s, sg * (face(s) + thick), -0.5)]
        k['coping'].face(*(c if (sg > 0) != bool(rev) else c[::-1]))
    m.add('IfcWall', name, where, k, mat='stone-a', ptype='RETAININGWALL', otype='Gravity wall faced in stone', **o)


def collar(m, sw, s, where, over, lean=0.62, flare=0.9, n=36, bore=TWO):
    """A concrete tube that comes out of the hill and is cut slanting, its lip turned outwards like a trumpet."""
    CZ, RAD, SHELL = bore.cz, bore.radius, bore.shell; k = Kit(); a0 = -math.asin(CZ / RAD); A = [a0 + (math.pi - 2 * a0) * i / n for i in range(n + 1)]
    # The cut: far out at the road, back at the crown. The lip opens over its last metre and a half.
    out = lambda a: s - 9.0 + (CZ + RAD * math.sin(a)) * lean * 1.25
    ring = lambda a, d, r: sw.pt(out(a) + d, r * math.cos(a), CZ + r * math.sin(a))
    prof = [(0.0, RAD + flare), (0.18, RAD + flare * 0.8), (0.55, RAD + flare * 0.42), (1.1, RAD + flare * 0.14), (1.8, RAD)]
    for p, q in zip(A, A[1:]):
        for (d0, r0), (d1, r1) in zip(prof, prof[1:]): k['concrete'].face(ring(p, d0, r0), ring(p, d1, r1), ring(q, d1, r1), ring(q, d0, r0))
        k['lining'].face(ring(p, 1.8, RAD), sw.pt(s, RAD * math.cos(p), CZ + RAD * math.sin(p)), sw.pt(s, RAD * math.cos(q), CZ + RAD * math.sin(q)), ring(q, 1.8, RAD))
        T = RAD + flare + 0.35; k['coping'].face(ring(p, 0.0, T), ring(p, 0.0, RAD + flare), ring(q, 0.0, RAD + flare), ring(q, 0.0, T))
        E = RAD + SHELL; k['concrete'].face(ring(q, 0.0, T), ring(q, 0.7, T), ring(p, 0.7, T), ring(p, 0.0, T)); k['concrete'].face(ring(q, 0.7, T), ring(q, 1.9, E), ring(p, 1.9, E), ring(p, 0.7, T))
        k['concrete-dark'].face(ring(q, 1.9, E), sw.pt(s + 0.3, E * math.cos(q), CZ + E * math.sin(q)), sw.pt(s + 0.3, E * math.cos(p), CZ + E * math.sin(p)), ring(p, 1.9, E))
    m.add('IfcWall', 'Flared collar of the tunnel mouth', where, k, mat='concrete', ptype='NOTDEFINED', otype='Concrete collar, cut slanting', props={'Variation': 'collar'})
    return out(A[0])


def gallery(m, sw, a, s, where, over, bay=5.0, bore=TWO):
    """A roof against snow and stones on the way to the mouth: a back wall to the hill (left), columns to the valley (right)."""
    k = Kit(); top = bore.crown - 0.7; w_ = bore.half - 4.45; ss = R.stations(a, s, bay)
    sw.bar(k, 'concrete', a, s, [(-(6.6 + w_), top + 0.15), (-(6.6 + w_), top + 0.7), ((5.9 + w_), top + 1.9), ((6.7 + w_), top + 1.9), ((6.7 + w_), top + 1.2), ((5.9 + w_), top + 1.2), (-(6.0 + w_), top + 0.15)], step=bay)
    sw.bar(k, 'coping', a, s, [(-(6.85 + w_), top + 0.05), (-(6.6 + w_), top + 0.05), (-(6.6 + w_), top + 1.15), (-(6.85 + w_), top + 1.15)], step=bay)
    m.add('IfcSlab', 'Gallery roof, falling to the valley', where, k, mat='concrete', ptype='ROOF', props={'Variation': 'gallery', 'SnowAndRockLoad': 'assumed'})
    w = Kit(); sw.bar(w, 'concrete', a, s, [((5.35 + w_), -0.5), ((6.7 + w_), -0.5), ((6.7 + w_), top + 1.3), ((5.35 + w_), top + 1.3)], step=bay)
    for q in ss[1:-1]: sw.strip(w, 'joint', q - 0.02, q + 0.02, (5.33 + w_), (5.34 + w_), 0.0, top + 1.2)
    m.add('IfcWall', 'Gallery back wall', where, w, mat='concrete', ptype='RETAININGWALL')
    m.shared(f'gallery-column{w_:.2f}', lambda: Kit().soft('concrete', -0.35, -0.45, -0.5, 0.35, 0.45, top + 0.2, 0.08))
    m.shared(f'gallery-beam{w_:.2f}', lambda: Kit().prism('concrete', [(-(6.4 + w_), top + 0.18), ((5.4 + w_), top + 1.22), ((5.4 + w_), top + 0.55), ((4.4 + w_), top + 0.35), (-(5.2 + w_), top - 0.35), (-(6.4 + w_), top - 0.35)], 'x', -0.25, 0.25))
    for i, q in enumerate(ss):
        q = min(s - 0.3, max(a + 0.4, q)); x, y, z = sw.pt(q, -(6.1 + w_), 0); m.add('IfcColumn', f'Gallery column {i + 1}', where, f'gallery-column{w_:.2f}', x=x, y=y, z=z, yaw=sw.axis.heading(q), ptype='COLUMN')
        x, y, z = sw.pt(q, 0, 0); m.add('IfcBeam', f'Gallery frame {i + 1}', where, f'gallery-beam{w_:.2f}', x=x, y=y, z=z, yaw=sw.axis.heading(q), ptype='BEAM')
    b = Kit(); sw.bar(b, 'concrete', a, s, [(y - 6.1 - w_, z) for y, z in R.JERSEY], step=bay); m.add('IfcRailing', 'Gallery parapet', where, b, mat='concrete', ptype='GUARDRAIL')


def portal(kind, m, sw, s, where, over, bore=TWO, name=None, half=None):
    """The mouth at s, of any kind: `headwall`, `collar`, `gallery` or `plain`."""
    if kind == 'collar': return collar(m, sw, s, where, over, bore=bore)
    if kind == 'gallery': gallery(m, sw, s - 24.0, s - 0.3, where, over, bore=bore)
    return headwall(m, sw, s, where, over, half=half, name=name, stone=kind == 'headwall', bore=bore)


def fence_along(m, sw, a, b, y, z, where, key='fence', L=6.0, name='Rock and snow fence', h=2.2):
    m.shared(key, lambda: R.rock_fence(L, h)); s, i = a, 0
    while s + L <= b + 0.1:
        i += 1; p, q = sw.pt(s, y(s), z(s)), sw.pt(s + L, y(s + L), z(s + L)); m.add('IfcRailing', f'{name}, bay {i}', where, key, x=p[0], y=p[1], z=min(p[2], q[2]) + 0.02, yaw=math.atan2(q[1] - p[1], q[0] - p[0]), ptype='USERDEFINED', otype='Net on posts')
        s += L
