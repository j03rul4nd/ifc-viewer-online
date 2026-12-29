#!/usr/bin/env python3
"""Mouths for a road tunnel, by the numbers a road engineer has, as IFC4X3.

    python scripts/samples/build-tunnel-mouths.py                       # the four of the demo, side by side
    python scripts/samples/build-tunnel-mouths.py mine.ifc --portal collar --lanes 3 --bores 2 \\
        --radius 7.4 --skew 12 --cover 3 --slope 30 --length 120 --grade 2.5 --name "NORTH TUNNEL" --place 42.5,1.7,130

`--portal`   headwall (dressed stone across the hill), collar (a flared tube cut slanting), gallery (a roof
             against snow and stones, open to the valley, before a plain wall) or plain (a concrete wall)
`--lanes`    of each tube; `--bores` 2 makes a pair, each one way, `--gap` metres of rock between them
`--radius`   inside the lining; left out, the smallest that holds the lanes and a walkway each side
`--skew`     degrees the hill is turned from square across the road; `--slope` how steep it is
`--cover`    metres of ground over the crown where the tube starts: more cover, longer cut
`--line`     e,n;e,n;…  metres from the place: the road, where it is not straight

On a hill of its own, invented like everything else here. For a mouth in a real mountain see
build-envalira-tunnel.py, which gives the same functions a mapped road and the relief of the map.
"""
import argparse
import math
import os

import road_kit as R
import tunnel_mouth as T
from ifc_model import FACILITY, Model
from mesh_kit import Kit

HERE = os.path.dirname(os.path.abspath(__file__))
FACILITY['IfcFacility'] = ('IfcFacilityPartCommon', 'SEGMENT')
p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
p.add_argument('out', nargs='?', default=os.path.join(HERE, '../../public/models/envalira/tunnel-mouths-demo.ifc'))
p.add_argument('--portal', choices=('headwall', 'collar', 'gallery', 'plain')); p.add_argument('--lanes', type=int, default=2); p.add_argument('--bores', type=int, choices=(1, 2), default=1)
p.add_argument('--radius', type=float); p.add_argument('--gap', type=float, default=7.0); p.add_argument('--skew', type=float, default=0.0); p.add_argument('--slope', type=float, default=33.0); p.add_argument('--cover', type=float, default=0.8)
p.add_argument('--length', type=float, default=60.0); p.add_argument('--grade', type=float, default=1.5); p.add_argument('--name'); p.add_argument('--line'); p.add_argument('--place', default='42.5478,1.6925,135')
a = p.parse_args()

SETS = [dict(portal=a.portal, lanes=a.lanes, bores=a.bores, radius=a.radius, skew=a.skew, cover=a.cover, name=a.name)] if a.portal else [
    dict(portal='collar', lanes=2, bores=1, radius=None, skew=0, cover=0.8, name=None), dict(portal='headwall', lanes=2, bores=1, radius=None, skew=14, cover=0.8, name='NORTH MOUTH'),
    dict(portal='gallery', lanes=2, bores=1, radius=None, skew=0, cover=0.8, name=None), dict(portal='collar', lanes=3, bores=2, radius=7.3, skew=0, cover=1.5, name=None)]
lat, lon, bearing = map(float, a.place.split(','))
LINE = [tuple(map(float, q.split(','))) for q in a.line.split(';')] if a.line else [(0.0, 0.0), (400.0, 0.0)]
FOOT, tan = 26.0, math.tan(math.radians(a.slope))

m = Model('tunnel-mouths', 'Mouths of a road tunnel (demo)', 'Demo. Invented tunnels on an invented hill: the place in the file is only where they were put down.',
          place=(lat, lon), yaw=math.radians(90 - bearing), ground=2030.0, materials={**T.MATERIALS, 'grass': ('Hillside, grass and stones', 'Earth', (.36, .39, .27), 0)}, site='Hillside (invented)', facility='Road tunnel, mouths', facility_class='IfcFacility')
m.facility.ObjectType = 'TUNNEL'; m.taken = []
line, level = R.Axis(LINE, soften=5.0 if a.line else 0), lambda s: 0.2 + a.grade / 100 * s


def hill(s, y, skew):
    """The ground over the origin: flat, then a slope with a soft foot, turned by the skew."""
    d = s - y * math.tan(math.radians(skew)) - FOOT; return d * d / 24 * tan if 0 < d < 12 else (d - 6) * tan if d >= 12 else 0.0


def mouth(k, spec, beside, edges, inner=1):
    """One tube with its cut. `edges`: which of its sides, -1 right and 1 left, stand against the hill; `inner`: the side of the way out."""
    B = T.Bore(lanes=spec['lanes'], radius=spec['radius'], oneway=spec['bores'] == 2); sk = spec['skew']; name = f"{spec['portal'].capitalize()} {k}"
    over = lambda s, y=0.0: hill(s, y, sk) - level(s)
    S = T.mouth_at(over, B, spec['cover'], first=int(FOOT)); E = S + a.length; sw = R.Sweep(line, level, beside, skew=(S, sk) if sk else None)
    cut, tube = m.storey(f'{name}: open cut and mouth'), m.storey(f'{name}: tube')
    wide = lambda s: B.half + 2.4 - 0.9 * max(0.0, min(1.0, s / (S - 4))); T.carriageway(m, sw, 0, S, cut, bore=B, name=f'{name}: carriageway')
    for sg in (-1, 1):
        v = Kit(); lo, hi = (lambda s: -wide(s) - 0.1, -B.half) if sg < 0 else (B.half, lambda s: wide(s) + 0.1)
        sw.strip(v, 'walk', 0, S, lo, hi, z0=0.03); m.add('IfcPavement', f'{name}: verge, {"right" if sg < 0 else "left"}', cut, v, mat='walk', ptype='RIGID')
        if sg not in edges: continue
        raw = {s: max(0.6, max(over(s, sg * (wide(s) + d)) for d in (0.7, 1.7)) + 0.6) for s in range(0, S + 2)}; top = lambda s, raw=raw: sum(raw[max(0, min(S + 1, round(s) + d))] for d in range(-2, 3)) / 5
        first = next(s for s in range(0, S) if top(s) > 0.75)
        T.side_wall(m, sw, first - 2.0, S - 0.05, sg, wide, top, cut, f'{name}: retaining wall, {"right" if sg < 0 else "left"}', seed=30 + 7 * k + sg)
        T.fence_along(m, sw, first + 6, S - 0.5, lambda s, sg=sg: sg * (wide(s) + 0.45), lambda s, t=top: t(s) - 0.05, cut, name=f'{name}: fence, {"right" if sg < 0 else "left"}')
    T.portal(spec['portal'], m, sw, S, cut, over, B, name=spec['name'], half=wide(S) + (1.6 if len(edges) == 2 else a.gap / 2))
    holes = [dict(s=S + 25, side=inner, w=2.3, h=3, d=0.75)] if a.length > 40 else []; doors = [dict(s=S + 45, side=inner, w=2.6, h=4, d=0.35)] if a.length > 70 or spec['bores'] == 2 and a.length > 52 else []
    m.taken = [o['s'] for o in holes + doors]
    T.Tube(m, sw, S, E, tube, openings=holes + doors, bore=B); T.carriageway(m, sw, S, E, tube, bore=B, name=f'{name}: carriageway in the tube'); T.walkways(m, sw, S, E, tube, bore=B); T.fittings(m, sw, S, E, tube, dark=8.0, bore=B)
    for i, o in enumerate(holes): T.niche(m, sw, o, tube, i + 1, bore=B)
    for i, o in enumerate(doors): T.cross_passage(m, sw, o, tube, i + 1, leads='to the other tube' if spec['bores'] == 2 else 'to the service tunnel')
    T.end_wall(m, sw, E, tube, bore=B); return S, E, wide, B


y, plots = 0.0, []
for k, spec in enumerate(SETS):
    B = T.Bore(lanes=spec['lanes'], radius=spec['radius'])
    if spec['bores'] == 2: made = [(y, mouth(k + 1, spec, y, (-1, 1))), (y + 2 * B.radius + a.gap, mouth(k + 1, spec, y + 2 * B.radius + a.gap, (-1, 1), -1))]; y += 2 * B.radius + a.gap
    else: made = [(y, mouth(k + 1, spec, y, (-1, 1)))]
    plots.append((made, spec)); y += 34.0 if k + 1 < len(SETS) else 0.0

# ── The hill, for who opens the file with no map under it ─────────────────────
g = Kit()
for made, spec in plots:
    lo, hi = made[0][0] - 17.0, made[-1][0] + 17.0; ys = sorted({lo, hi} | {b + sg * d for b, (S, E, w, B) in made for sg in (-1, 1) for d in (w(0) + 0.65, w(S) + 0.65)} | {lo + 2.5 * i for i in range(int((hi - lo) / 2.5) + 1)}); ss = R.stations(0, max(E for _, (S, E, w, B) in made) + 4, 2.0)
    for s, t in zip(ss, ss[1:]):
        for u, v in zip(ys, ys[1:]):
            c = (u + v) / 2; q = (s + t) / 2
            if any(q < S + 0.8 + (c - b) * math.tan(math.radians(spec['skew'])) and abs(c - b) < w(min(q, S)) + 0.6 for b, (S, E, w, B) in made): continue
            b = made[0][0]; h = lambda s_, y_: (*line.at(s_, y_), hill(s_, y_ - b, spec['skew']) - 0.03); g['grass'].face(h(s, u), h(t, u), h(t, v), h(s, v))
m.add('IfcGeographicElement', 'Hillside (invented)', m.storey('Ground'), g, mat='grass', ptype='TERRAIN')

R.save_glyphs()
m.write(a.out, provenance={'Invented': 'Everything: hill, line, mouths, lining and equipment; usual sizes', 'Mapped': 'Nothing'})
