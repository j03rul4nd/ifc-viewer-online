#!/usr/bin/env python3
"""West mouth of the Envalira tunnel (Andorra, 2,000 m), as IFC4X3: the open cut, a stone
headwall and the first 200 m of the tube with what hangs in it.

    python scripts/samples/build-envalira-tunnel.py [out.ifc] [--length 200]
    python scripts/samples/build-envalira-tunnel.py --set [--length 340]      # six files, one for each trade

WHAT IS MAPPED (OpenStreetMap, ODbL): the line of the road (w6176681, w6176755), its two
lanes, its name and its clearance of 4.3 m. The relief is the one the map draws, read into
envalira-ground.json: the walls follow it, not the other way round.

WHAT IS NOT: everything else. The mouth, the lining and what hangs in it are ours and
invented, with the usual sizes of a two-lane mountain tunnel. It is NOT the tunnel that is
there; no drawing or photograph of that one was used. The mouth stands some metres further
in than the mapped node: there the relief covers the tube.
"""
import argparse
import math
import os

import road_kit as R
import tunnel_mouth as T
import tunnel_systems as Y
from ifc_model import FACILITY, Model
from mesh_kit import Kit

HERE = os.path.dirname(os.path.abspath(__file__))
FACILITY['IfcFacility'] = ('IfcFacilityPartCommon', 'SEGMENT')
a = argparse.ArgumentParser(); a.add_argument('out', nargs='?', default=os.path.join(HERE, '../../public/models/envalira/envalira-tunnel-demo.ifc')); a.add_argument('--length', type=float); a.add_argument('--set', action='store_true')
args = a.parse_args(); args.length = args.length or (340 if args.set else 200)

LAT, LON, H = 42.549, 1.697, 0.0                       # the point the heights and the metres are from
KX, KY = 111320 * math.cos(math.radians(LAT)), 111132.0
# w6176681 to its end, then w6176755, from where the model takes over from the map.
LINE = [(146.0, -193.7), (159.3, -207.7), (182.8, -228.4), (202.9, -246.4), (230.1, -263.4), (251.1, -278.2), (280.3, -294.5), (309.9, -314.4), (395.2, -352.4), (555.8, -418.1)]
GRADE, TOP = 0.022, 0.2                                 # the road climbs into the hill; its top over the ground where it starts, as the map lays its streets

ground, axis = R.Ground(os.path.join(HERE, 'envalira-ground.json')), R.Axis(LINE)
g0 = ground(*axis.world(0))
level = lambda s: TOP + GRADE * s
sw = R.Sweep(axis, level)
over = lambda s, y=0.0: ground(*axis.world(s, y)) - g0 - level(s)
# The mouth: the first place where the hill covers the tube from wall to wall.
B = T.Bore(lanes=2, half=4.45, total=2850)              # as wide as the map draws the trunk road
S = T.mouth_at(over, B, cover=0.6)
END = S + args.length
lat, lon = LAT + axis.o[1] / KY, LON + axis.o[0] / KX

NOTE, common = 'Demo. Invented model on a mapped road: not the tunnel that stands there. Line, lanes and clearance from OpenStreetMap (ODbL); relief from the map.', dict(
          place=(lat, lon), yaw=axis.yaw, ground=2043.4, materials=T.MATERIALS, site='Mountainside at the west mouth', facility='Road tunnel, west mouth', facility_class='IfcFacility')
m = Y.Federation('envalira-tunnel', 'Mountain road tunnel', NOTE, sw, **common) if args.set else Model('envalira-tunnel', 'Mountain road tunnel, west mouth (demo)', NOTE, **common)
m.facility.ObjectType = 'TUNNEL'
cut, mouth, tube = m.storey('Open cut'), m.storey('Tunnel mouth'), m.storey('Tube')
if args.length > 175: LAYBY = (S + 118, S + 150)
else: LAYBY = None
NICHES = [dict(s=S + d, side=sd, w=2.3, h=3, d=0.75) for d, sd in ((35, -1), (85, 1), (105, -1), (165, 1), (205, -1), (245, 1), (285, -1)) if S + d < END - 20]
DOORS = [dict(s=S + d, side=1, w=2.6, h=4, d=0.35) for d in (56, 134, 226, 304) if S + d < END - 20]
ROOM = dict(s=S + 74, side=-1, w=4.7, h=4, d=2.9)       # only in the set: the transformer room beside the tube
m.taken = [o['s'] for o in NICHES + DOORS + [ROOM] * args.set]

# ── The open cut ──────────────────────────────────────────────────────────────
wide = lambda s: 7.4 - 1.5 * max(0.0, min(1.0, s / (S - 6))) ** 0.8        # wall faces come closer to the road towards the mouth
T.carriageway(m, sw, 0, S, cut, bore=B, name='Approach carriageway')
for sg, name in ((-1, 'right'), (1, 'left')):
    k = Kit(); lo, hi = (lambda s: -wide(s) - 0.1, lambda s: -B.half) if sg < 0 else (lambda s: B.half, lambda s: wide(s) + 0.1)
    sw.strip(k, 'concrete', 0, S, *((-B.half - 0.65, -B.half) if sg < 0 else (B.half, B.half + 0.65)), z0=0.0 if sg > 0 else -0.09, z1=-0.09 if sg > 0 else 0.0)
    sw.strip(k, 'walk', 0, S, *((lo, -B.half - 0.65) if sg < 0 else (B.half + 0.65, hi)), z0=0.05)
    sw.strip(k, 'concrete', 0, S, *((-B.half - 0.652, -B.half - 0.65) if sg < 0 else (B.half + 0.65, B.half + 0.652)), z0=-0.09 if sg > 0 else 0.05, z1=0.05 if sg > 0 else -0.09)
    m.add('IfcPavement', f'Verge and gutter, {name}', cut, k, mat='walk', ptype='RIGID')
    # The wall: from where the hill stands over the road to the headwall, its coping a little over the ground behind it.
    behind = lambda s, sg=sg: max(over(s, sg * (wide(s) + d)) for d in (0.7, 1.6, 2.6))
    rough = {s: max(0.75, behind(s) + 0.75) for s in range(0, S + 2)}
    top = lambda s, r=rough: sum(r[max(0, min(S + 1, round(s) + d))] for d in range(-4, 5)) / 9
    m.wall_top = getattr(m, 'wall_top', {}); m.wall_top[sg] = top
    T.side_wall(m, sw, 0.0, S - 0.05, sg, wide, top, cut, f'Retaining wall, {name} side', seed=21 + sg)
    first = next((s for s in range(0, S) if top(s) > 2.2), S)
    T.fence_along(m, sw, first, S - 0.5, lambda s, sg=sg: sg * (wide(s) + 0.45), lambda s, t=top: t(s) - 0.05, cut, name=f'Rock and snow fence, {name}')
    m.shared('weep', lambda: Kit().tube('dark', [(0, 0.08, 0), (0, -0.12, -0.02)], 0.05, 10)); s = first + 2
    while s < S - 2:
        x, y, z = sw.pt(s, sg * wide(s), 0.55); m.add('IfcPipeSegment', f'Weep hole {name} {round(s)}', cut, 'weep', x=x, y=y, z=z, yaw=axis.heading(s) + (0 if sg > 0 else math.pi), ptype='CULVERT'); s += 6


def _bars():
    k = Kit()
    for i in range(9): k.box('dark', -0.36 + i * 0.082, -0.24, 0.0, -0.32 + i * 0.082, 0.24, 0.004, skip='b')
    return k


m.shared('gully', lambda: Kit().box('galv', -0.4, -0.28, -0.02, 0.4, 0.28, 0.0, skip='b').merge(_bars()))
for i, s in enumerate(range(8, S, 18)):
    for sg in (-1, 1): x, y, z = sw.pt(s, sg * (B.half + 0.4), -0.05); m.add('IfcWasteTerminal', f'Gully {2 * i + (1 if sg < 0 else 2)}', cut, 'gully', x=x, y=y, z=z, yaw=axis.heading(s), ptype='GULLYSUMP')
m.shared('pole', R.snow_pole)
for s in range(3, S - 3, 12):
    for sg in (-1, 1): x, y, z = sw.pt(s, sg * (B.half + 1.0), 0.05); m.add('IfcSign', f'Snow pole {"right" if sg < 0 else "left"} {s}', cut, 'pole', x=x, y=y, z=z, ptype='MARKER')


def post_sign(name, s, y, faces, turn=0.0, h=2.3):
    """Signs on one post, lowest first, facing who comes up the road."""
    k = Kit(); z = h
    for f, fh in faces: k.merge(f, 0, -0.05, z); z += fh + 0.08
    k.lathe('galv', [(0.045, -0.3), (0.045, z)], 12, cap='t'); x, n, q = sw.pt(s, y, 0.05)
    m.add('IfcSign', name, cut, k, mat='galv', x=x, y=n, z=q, yaw=axis.heading(s) - math.pi / 2 + turn, ptype='PICTORAL')


def tunnel_sign(w=1.15, h=1.15):
    """The mouth of a tunnel, white on blue."""
    k = R.plate('sign-blue', w, h); pts = [(0.3 * math.cos(t), 0.5 + 0.34 * math.sin(t)) for t in (math.pi * i / 16 for i in range(17))]
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]): k['white'].face((x0, -0.009, z0), (x0 * 1.5, -0.009, 0.5 + (z0 - 0.5) * 1.35), (x1 * 1.5, -0.009, 0.5 + (z1 - 0.5) * 1.35), (x1, -0.009, z1))
    for a0, b0 in ((-0.45, -0.3), (0.3, 0.45)): k['white'].face((a0, -0.009, 0.2), (b0, -0.009, 0.2), (b0, -0.009, 0.5), (a0, -0.009, 0.5))
    k['white'].face((-0.17, -0.009, 0.2), (0.17, -0.009, 0.2), (0.04, -0.009, 0.62), (-0.04, -0.009, 0.62)); return k


post_sign('Tunnel ahead, lights on', 14, -6.6, [(tunnel_sign(), 1.15)])
post_sign('Speed limit 60 and no overtaking', 30, -6.35, [(R.round_sign('60'), 0.9)])

# ── The mouth ─────────────────────────────────────────────────────────────────
half = wide(S) + 1.6
T.headwall(m, sw, S, mouth, over, half=half, name="TÚNEL D'ENVALIRA", bore=B)
m.shared('open', lambda: R.lane_signal('open')); m.shared('closed', lambda: R.lane_signal('closed'))
for y, st in zip(B.lane_mid(), ('open', 'closed')):
    x, n, z = sw.pt(S - 0.32, y, 5.5); m.add('IfcSignal', f'Lane signal over the mouth, {"right" if y < 0 else "left"} lane', mouth, st, x=x, y=n, z=z, yaw=axis.heading(S) - math.pi / 2, ptype='VISUAL')
k = Kit(); k.box('galv', -0.05, -3.4, 5.42, 0.05, 3.4, 5.5)
x, n, z = sw.pt(S - 0.2, 0, 0); m.add('IfcMember', 'Bar of the signals over the mouth', mouth, k, mat='galv', x=x, y=n, z=z, yaw=axis.heading(S), ptype='MEMBER')
x, n, z = sw.pt(S - 14, 0, 4.42)
G = Kit()                                                                 # its frame over the road, metres before the mouth
for sg in (-1, 1): G.soft('galv', -0.12, sg * 5.45 - 0.12, -4.4, 0.12, sg * 5.45 + 0.12, 1.35, 0.03)
G.soft('galv', -0.12, -5.57, 1.15, 0.12, 5.57, 1.45, 0.03, axis='y'); k = Kit()
for i in range(12): k.box('red' if i % 2 else 'white', -0.06, -3.6 + i * 0.6, -0.09, 0.06, -3.0 + i * 0.6, 0.09)
for y in (-3.0, 0.0, 3.0): k.tube('galv', [(0, y, 0.09), (0, y, 1.16)], 0.012, 6)
h = axis.heading(S - 14)
m.add('IfcMember', 'Frame of the height gauge', cut, G, mat='galv', x=x, y=n, z=z, yaw=h, ptype='STRUT'); m.add('IfcMember', 'Height gauge, 4.3 m', cut, k, mat='white', x=x, y=n, z=z, yaw=h, ptype='MEMBER', props={'ClearHeightM': 4.3})
sg = R.round_sign('4,3 m', 0.42, size=0.2); q = Kit(); q.merge(sg, 3.9, -0.2, 0.28, yaw=0); m.add('IfcSign', 'Clear height 4.3 m', cut, q, mat='red', x=x, y=n, z=z, yaw=h - math.pi / 2, ptype='PICTORAL')

# ── The tube ──────────────────────────────────────────────────────────────────
T.Tube(m, sw, S, END, tube, openings=NICHES + DOORS + [ROOM] * args.set, layby=LAYBY, bore=B)
T.carriageway(m, sw, S, END, tube, bore=B, name='Carriageway in the tunnel'); T.walkways(m, sw, S, END, tube, layby=LAYBY, bore=B)
T.fittings(m, sw, S, END, tube, layby=LAYBY, bore=B)
for i, o in enumerate(NICHES): T.niche(m, sw, o, tube, i + 1, bore=B)
for i, o in enumerate(DOORS): T.cross_passage(m, sw, o, tube, i + 1)
T.end_wall(m, sw, END, tube, bore=B)
m.space('Tube', 'Tunnel tube', tube, 10.6 * args.length, B.crown); m.space('Lay-by', 'Emergency lay-by', tube, 3.0 * 32, 8.9) if LAYBY else None

if args.set: Y.extras(m, sw, S, END, cut, tube, B, over, NICHES, DOORS, LAYBY, ROOM); Y.alignment(m, sw, 0, END)
R.save_glyphs()
print(f'mouth at {S} m, end at {END:.0f} m, origin {lat:.6f},{lon:.6f}, yaw {math.degrees(axis.yaw):.1f}')
SOURCES = {'Mapped': 'OpenStreetMap w6176681 and w6176755 (ODbL): line of the road, two lanes, name, clearance 4.3 m', 'Invented': 'Mouth, walls, lining and equipment; usual sizes', 'Relief': 'Terrain tiles as the map draws them'}
m.write(os.path.join(HERE, '../../public/models/envalira'), SOURCES) if args.set else m.write(args.out, provenance=SOURCES)
