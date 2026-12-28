"""The three blocks: a long inside corridor (Madrid), a stair and lift core between party walls (Barcelona), open galleries (Tokyo)."""
import math
import random

import housing_kit as H
from renovation_kit import Works
from housing_house import CORE, CORRIDOR, GALLERY, House, flip, plot
from housing_kit import cells, clad, floor, plate, wall, wall_y
from mesh_kit import Kit

PI = math.pi
TILES = ('tile-1', 'tile-2', 'tile-1', 'tile-3')
CARS = ('car-a', 'car-b', 'car-c', 'car-d', 'car-b', 'car-a')


def common_floor(x0, y0, x1, y1, holes=(), s=.6, mats=TILES, edge='tile-b', seed=1):
    """Tiles with a dark border one hand wide, as in most lobbies."""
    k = Kit(); b = .12
    if edge:
        for a, c, d, e in ((x0, y0, x1, y0 + b), (x0, y1 - b, x1, y1), (x0, y0 + b, x0 + b, y1 - b), (x1 - b, y0 + b, x1, y1 - b)): floor(k, (edge,), a, c, d, e, 1.2, 1.2, .004, holes, .003)
    else: b = 0
    return floor(k, mats, x0 + b, y0 + b, x1 - b, y1 - b, s, s, .004, holes, .005, 0, seed)


# ── Madrid ────────────────────────────────────────────────────────────────────


def corridor():
    place, yaw = plot(40.5075, -3.6695, (219.93, -48.12), (276.31, -99.11))
    W, D, HG, HS, UP, HB = 76.0, 14.24, 3.24, 3.0, 5, 3.0
    h = House('housing-corridor', 'Residential block with an inside corridor (demo)', place, yaw, GROUND['corridor'], CORRIDOR, 'Closed estate in Las Tablas, Madrid', 30, W, D, 11)
    m, r = h.m, h.r
    BAY, CB = 6.65, 4.75
    cores = [3 * BAY, 7 * BAY + CB]                        # where the two stair bays start
    xs = []; x = 0.0
    for i in range(10):
        if i in (3, 7): x += CB
        xs.append(x); x += BAY
    A, B = 6.35, 7.95                                      # the walls of the corridor: outer faces of the flats
    base = m.storey('Basement: car park', -HB); lv = [m.storey('Ground floor', 0.0)] + [m.storey(f'Floor {i}', HG + (i - 1) * HS) for i in range(1, UP + 1)]
    ztop = HG + UP * HS; roof = m.storey('Roof', ztop)
    heights = [HG] + [HS] * UP
    lift_at = [(c + 3.6, 9.55) for c in cores]; stair_y = D - .35 - (2 * 1.1 + 8 * .28)
    st_h = lambda c: (c + .12, stair_y + 1.1, c + .12 + 2.25, D - .34); li_h = lambda c: (c + 2.72, 9.6, c + 4.5, 11.35)
    RAMP = (W - 13.6, .35, W, 4.05, 1.1)                # from the street end, which lies 1.1 m under the ground floor
    LOW = 1.75                                             # the street falls along the front: the base goes down with it
    # Slabs, with the stair, the lift and the ramp cut out of them.
    for i, l in enumerate(lv + [roof]):
        holes = [f(c) for c in cores for f in (st_h, li_h)] + ([(W - 10.9, RAMP[1], W - .33, RAMP[3])] if i == 0 else [])
        k = plate(Kit(), 'screed', 'ceil' if i else 'concrete', 'slab-edge', 0.02 if i == 0 else .0, .02, W, D, -.28, -.006, holes); h.put('IfcSlab', 'Floor slab' if l is not roof else 'Roof slab', l, k, ptype='ROOF' if l is roof else 'FLOOR', props={'Thickness_m': .28})

    # ── The two long fronts ──
    def openings(i, side):
        """What each bay has on this storey: windows, terraces, glazed landings."""
        out = []
        for b, x0 in enumerate(xs):
            fl = side == 'garden'
            if i == 0 and side == 'street' and b > 6: out.append((x0 + 1.2, 2.1, x0 + BAY - 1.2, 2.65, 'vent')); continue
            # A bedroom window and the wide one of the living room; every other bay is the other way round.
            turn = (b + (side == 'garden')) % 2 == 0; bed, liv = (.27, .755) if turn else (.73, .245)
            wide = 2.4 if (b + i) % 3 else 2.9; bw = 1.5 if (b * 2 + i) % 5 else 1.2
            out.append((round(x0 + BAY * bed - bw / 2, 3), .95, round(x0 + BAY * bed + bw / 2, 3), 2.3, 'bed'))
            out.append((round(x0 + BAY * liv - wide / 2, 3), .05 if i else (.05 if fl else .85), round(x0 + BAY * liv + wide / 2, 3), 2.35, 'liv' if (i or fl) else 'bed'))
        for c in cores:
            if side == 'street': out.append((c + .55, 0.0, c + 3.95, 2.72, 'portal') if i == 0 else (c + .5, .1, c + CB - .5, 2.5, 'land'))
            else:
                out.append((c + .5, .55 if i else .5, c + 2.0, 2.3, 'stairwin') if i < UP + 1 else None); out.append((c + 3.0, 1.2, c + 4.2, 2.2, 'small'))
        return out
    blinds = {}
    for i, l in enumerate(lv):
        z1 = heights[i] - .28
        for side in ('street', 'garden'):
            ops = openings(i, side); rect = [o[:4] for o in ops]
            mir = side == 'garden'                          # drawn along its own front, then turned round
            loc = [(W - c, b, W - a, d) for a, b, c, d in rect] if mir else rect
            z0 = 0 if i else -LOW; k = wall(Kit(), 'backing', 'plaster-in', 'frame', 0, W, z0, z1, .28, loc, .05)
            pans = ('brick-1', 'brick-2', 'brick-1') if i == 0 else ('pan-1', 'pan-2', 'pan-1', 'pan-3')
            clad(k, pans, 0, W, z0, z1, .75 if i == 0 else 1.2, .3 if i == 0 else .68, loc, 0.0, .01 if i == 0 else .014, .5 if i == 0 else 0, i + 3 * mir)
            for a, b, c, d in loc:                          # a shadow gap turned into a frame round each opening
                for p, q, u, v in ((a - .05, b - .05, a, d + .05), (c, b - .05, c + .05, d + .05), (a, d, c, d + .05), (a, b - .05, c, b)): k.box('frame', p, -.035, q, u, .06, v, 'n')
            band = Kit().box('slab-edge', 0, -.03, z1, W, .3, z1 + .28)
            t = dict(x=W, y=D, yaw=PI) if mir else {}
            h.put('IfcWall', f'Front to the {side}', l, k.merge(band), ptype='SOLIDWALL', mat='pan-1' if i else 'brick-1', props={'IsExternal': True, 'LoadBearing': False}, **t)
            for (a, b, c, d, what) in ops:
                w, hh = round(c - a, 3), round(d - b, 3); at = dict(x=c, y=D, yaw=PI) if mir else dict(x=a, y=0)
                if what == 'portal': continue
                if what == 'vent': h.put('IfcDamper', 'Car park air grille', l, f'vent/{w}', lambda: louvres(w, hh), z=b, ptype='NOTDEFINED', **at); continue
                if what == 'land': h.win(l, z=b, w=w, h=hh, leaves=3, blind=0, curtain='none', sill=None, box=False, **at); continue
                if what in ('stairwin', 'small'): h.win(l, z=b, w=w, h=hh, leaves=1, blind=0, curtain='none', box=False, **at); continue
                h.win(l, z=b, w=w, h=hh, leaves=2 if w < 2.6 else 3, sill=None if what == 'liv' else 'sill', door=what == 'liv', **at)
                if what == 'liv' and i:                     # its terrace: deeper to the garden, some run on to the bedroom
                    long_ = (i * 7 + int(a)) % 3 == 0 and mir; dp = 1.35 if mir else .75; bw = 3.3 if not long_ else 4.2; kind = 'glass' if mir else 'bars'
                    cx = (a + c) / 2; key = f'balcony/{bw}/{dp}/{kind}'
                    pos = dict(x=cx + bw / 2, y=D, yaw=PI) if mir else dict(x=cx - bw / 2, y=0)
                    h.put('IfcSlab', 'Terrace', l, key, lambda: balcony(bw, dp), z=-.02, ptype='FLOOR', **pos); h.put('IfcRailing', 'Terrace guard', l, key + '/g', lambda: balcony_guard(bw, dp, kind), z=-.02, ptype='GUARDRAIL', **pos)
                    if mir and r.random() < .7: n = r.randint(0, 7); h.put('IfcFurniture', 'Things on the terrace', l, f'things/{n}', lambda: Kit().merge(H.balcony_things(n, 3.1, 1.3), 0, -1.32), x=pos['x'] - .1, y=pos['y'], yaw=PI, ptype='NOTDEFINED')
                    if mir and r.random() < .28: h.put('IfcShadingDevice', 'Awning', l, f'awning/{w}', lambda: H.awning(w + .3, 1.15), x=cx, y=D + .04, z=2.52, yaw=PI, ptype='AWNING')
        # Gables.
        for gx, nm, s in ((0, 'north-west', -1), (W, 'south-east', 1)):
            ho = [(.4, -1.12, 4.0, 1.36)] if (i == 0 and s > 0) else ([(A + .25, .9, B - .25, 2.4)] if i else [])
            loc = ho if s > 0 else [(D - c, b, D - a, d) for a, b, c, d in ho]
            z0 = 0 if i else -LOW; k = wall(Kit(), 'backing', 'plaster-in', 'frame', 0, D, z0, z1, .28, loc, .05); clad(k, ('brick-1', 'brick-2', 'brick-1') if i == 0 else ('pan-4', 'pan-5', 'pan-4'), 0, D, z0, z1, .75 if i == 0 else 1.2, .3 if i == 0 else .68, loc, 0, .012, .5 if i == 0 else 0, i + 9)
            k.box('slab-edge', 0, -.03, z1, D, .3, z1 + .28)
            h.put('IfcWall', f'Gable to the {nm}', l, k, x=gx, y=0 if s > 0 else D, yaw=PI / 2 * s, ptype='SOLIDWALL', props={'IsExternal': True, 'LoadBearing': True})
            if i: h.win(l, z=.9, w=1.1, h=1.5, leaves=1, blind=0, curtain='none', box=False, x=gx, y=A + .25 if s > 0 else B - .25, yaw=PI / 2 * s)

    # ── Homes, corridor and landings ──
    letters = 'ABCDEFGHJKLMNPQRST'
    for i, l in enumerate(lv):
        hh = heights[i] - .28; no = 0; doors = {'street': [], 'garden': []}
        for side in ('street', 'garden'):
            b = 0; merge = [(i + (side == 'garden')) % 3, 3 + (i % 2) * 2, 8 - (i + 1) % 2]
            while b < 10:
                n = 2 if b in merge and b not in (2, 6, 9) else 1; w = BAY * n - .15; x0 = xs[b] + (.3 if b == 0 else .075); w -= (.225 if b == 0 else 0) + (.225 if b + n == 10 else 0); w = round(w, 3)
                shared = (i == 0 and ((side == 'street' and (b == 3 or b > 6)) or (side == 'garden' and b in (2, 3))))
                if shared and n == 2: n = 1; w = round(BAY - .15 - (.225 if b == 0 else 0), 3)
                if not shared:
                    no += 1; name = f'{i}{letters[no - 1]}' if i else f'G{letters[no - 1]}'; beds = 1 if n == 1 else 3; mirror = b % 2 == 0; dep = A - .1 - .33 if side == 'street' else D - .33 - B - .1
                    q = dict(x=x0 + w, y=A - .1, yaw=PI) if side == 'street' else dict(x=x0, y=B + .1, yaw=0.0)
                    h.flat(l, name, q['x'], q['y'], w, round(dep, 3), q['yaw'], beds, mirror if side == 'garden' else not mirror, r.randint(0, 3))
                    doors[side].append((x0 + w / 2, name))
                b += n
        cor = Kit()
        for side, y, t in (('street', A - .1, .1), ('garden', B, .1)):
            ho = [(d - .485, 0, d + .485, 2.12) for d, _ in doors[side]] + [(c + .05, 0, c + CB - .05, hh) for c in cores]
            if i == 0: ho += [(xs[7] + 1.1, 0, xs[7] + 2.1, 2.1)] if side == 'street' else [(xs[2] + 2.5, 0, xs[2] + 3.5, 2.1), (xs[3] + .8, 0, xs[3] + 2.6, 2.3)]
            if i == 0 and side == 'street': ho += [(xs[7] + 4.5, 0, xs[7] + 5.5, 2.1), (xs[8] + 3.5, 0, xs[8] + 4.5, 2.1), (xs[3] + 2.6, 0, xs[3] + 4.4, 2.3)]
            f, bk = ('plaster-in', 'plaster') if side == 'street' else ('plaster', 'plaster-in')
            wall(cor, f, bk, 'plaster', .3, W - .3, 0, hh, t, ho, y, ends=False)
            # Washable paint to elbow height, and the skirting.
            for a, c, b2, d in cells(.3, 0, W - .3, 1.15, ho): cor.box('paint-low', a, y + (t if side == 'street' else -.006), .1, b2, y + (t + .006 if side == 'street' else 0), d, 'b' + ('s' if side == 'street' else 'n')); cor.box('tile-b', a, y + (t if side == 'street' else -.014), 0, b2, y + (t + .014 if side == 'street' else 0), .1, 's' if side == 'street' else 'n')
        h.put('IfcWall', 'Walls of the corridor', l, cor, ptype='PARTITIONING', mat='plaster')
        h.put('IfcWall', 'Party walls between homes', l, Kit_walls([(x if j else None) for j, x in enumerate(xs)], doors, xs, BAY, A, B, D, hh, cores, CB, i), ptype='SOLIDWALL', mat='plaster-in')
        # Floors and ceilings of what is shared.
        fl = common_floor(.3, A, W - .3, B, (), .6, seed=min(i, 2 - i % 2) + 1)
        for c in cores:
            common_floor_into(fl, c + .08, .33 if i else .1, c + CB - .08, A, i % 2); common_floor_into(fl, c + .08, B, c + CB - .08, 9.6, i % 2 + 4, [(c + .1, stair_y + 1.1, c + 2.4, 9.7)]); floor(fl, TILES, c + .12, 9.46, c + 2.37, stair_y + 1.1, .4, .4, .004)
        h.put('IfcCovering', 'Floor of the corridor and landings', l, f'corridor-floor/{i % 2 if i else 9}', lambda: fl, ptype='FLOORING')
        nums = Kit()
        for side in ('street', 'garden'):
            for d, name in doors[side]:
                sty = 'panel'; q = dict(x=d, y=A, yaw=PI) if side == 'street' else dict(x=d, y=B, yaw=0.0)
                h.put('IfcDoor', f'Door of home {name}', l, 'door/home', lambda: H.door(style=sty), ptype='DOOR', **q); h.put('IfcFurniture', f'Plate and bell {name}', l, 'plate/bell', lambda: H.door_plate(''), x=q['x'] + .4825 * math.cos(q['yaw']), y=q['y'], yaw=q['yaw'], ptype='NOTDEFINED'); nums.merge(H.door_number(Kit(), name), q['x'] + .4825 * math.cos(q['yaw']), q['y'], 0, q['yaw'])
                if r.random() < .6: n = r.randint(0, 2); h.put('IfcFurniture', 'Doormat', l, f'mat/{n}', lambda: H.mat_door(n), z=.004, ptype='NOTDEFINED', **q)
                if r.random() < .14: n = r.randint(0, 1); h.put('IfcFurniture', 'Plant by a door', l, f'cplant/{n}', lambda: H.corridor_plant(n), x=d + (.95 if side == 'garden' else -.95), y=(B - .22) if side == 'garden' else A + .22, z=.004, ptype='NOTDEFINED')
        h.put('IfcFurniture', 'Numbers of the homes', l, nums, ptype='NOTDEFINED')
        for j in range(16): h.fit(l, 'lamp', 2.6 + j * 4.72, (A + B) / 2, z=hh)
        for j, x in enumerate((9.4, 34.2, 47.4, 66.6)): h.fit(l, 'exit' if j % 2 else 'exit-l', x, B, 0.0, 2.32)
        for x in (13.6, 45.0, 60.3): h.fit(l, 'ext', x, B, 0.0)
        for j in range(8): h.fit(l, 'switch', 5.4 + j * 9.3, A, PI, 1.1)
        m.space(f'Corridor {i}', 'Shared corridor', l, (W - .6) * (B - A), hh)
        for ci, c in enumerate(cores):
            core_walls(h, l, i, c, CB, A, B, D, hh, stair_y, lift_at[ci]); m.space(f'Landing {ci + 1}, {i}', 'Stair and lift landing', l, CB * 6 + 8, hh)
            h.put('IfcFurniture', 'Floor number', l, f'fn/{i}', lambda: H.floor_number(str(i) if i else 'B', .5), x=c + 2.52, y=9.44, z=1.35, ptype='NOTDEFINED')
            h.fit(l, 'lamp', c + 1.3, 8.7, z=hh); h.fit(l, 'lamp', c + 3.4, 8.7, z=hh); h.fit(l, 'lamp', c + 2.4, 3.2, z=hh); h.fit(l, 'riser', c + .12, 8.6, PI / 2)
            if i:                                           # the glazed end of the landing: somewhere to sit
                h.put('IfcFurniture', 'Service cupboards', l, 'cup3', lambda: H.cupboards(4, .62), x=c + .12, y=2.0, yaw=PI / 2, ptype='NOTDEFINED')
                h.fit(l, 'bench', c + 3.9, 2.9, PI / 2); h.put('IfcFurniture', 'Plant on the landing', l, f'cplant/{(i + ci) % 2}', lambda: H.corridor_plant((i + ci) % 2), x=c + 3.95, y=1.2, z=.004, ptype='NOTDEFINED')
                if (i + ci) % 2: h.put('IfcFurniture', 'Plant on the landing', l, 'cplant/0', lambda: H.corridor_plant(0), x=c + .8, y=.95, z=.004, ptype='NOTDEFINED')
                if (i + ci) % 3 == 0: h.fit(l, 'board', c + CB - .12, 4.8, -PI / 2)
    # ── Stairs, lifts ──
    for ci, c in enumerate(cores):
        h.stair([base] + lv, [HB] + heights, (c + .12, stair_y, 0.0), name=f'Stair {ci + 1}')
        h.lift([base] + lv, ['-1', '0'] + [str(i) for i in range(1, UP + 1)], lift_at[ci][0], lift_at[ci][1], 0.0, -HB - .9, ztop + 1.2, 1 + ci * 3)
        lobby(h, lv[0], c, CB, A, ci, heights[0] - .28)
    steps_out(h, lv[0], cores[1])
    ground_rooms(h, lv[0], xs, BAY, A, B, D, heights[0] - .28)
    basement(h, base, W, D, HB, xs, cores, CB, BAY, RAMP, stair_y)
    roof_long(h, roof, W, D, cores, CB, stair_y, ztop)
    h.put('IfcDoor', 'Garage door', lv[0], 'gate', lambda: H.up_and_over(3.44, 2.3, .8), x=W - .1, y=2.2, z=-1.1, yaw=PI / 2, ptype='GATE')
    h.write('community-block-las-tablas.ifc')


def louvres(w, h):
    k = Kit().box('frame', 0, .05, 0, w, .1, .03).box('frame', 0, .05, h - .03, w, .1, h); n = round(h / .07)
    for i in range(n): z = .03 + i * (h - .06) / n; k['frame'].face((0, .03, z), (w, .03, z), (w, .09, z + .055), (0, .09, z + .055)); k['ink'].face((0, .1, z), (w, .1, z), (w, .1, z + .07), (0, .1, z + .07))
    return k


def balcony(w, d, mats=('tile-1', 'tile-2')):
    """A terrace from x 0 to w, out to -d: slab with a drip, tiles, the light under it."""
    k = Kit().box('slab-edge', 0, -d, -.2, w, 0, 0, 't'); floor(k, mats, .02, -d + .02, w - .02, 0, .45, .45, .001)
    k.box('groove', .06, -d + .07, -.2015, w - .06, -d + .085, -.2, 't')
    return k


def balcony_guard(w, d, kind):
    k = Kit().merge(H.guard(w, 1.1, kind), 0, -d); k.merge(H.guard(d - .02, 1.1, kind), .05, -.0, 0, -PI / 2); k.merge(H.guard(d - .02, 1.1, kind), w, -.0, 0, -PI / 2); return k


def common_floor_into(k, x0, y0, x1, y1, seed, holes=()): return k.merge(common_floor(x0, y0, x1, y1, holes, .6, seed=seed))


def Kit_walls(_, doors, xs, BAY, A, B, D, hh, cores, CB, i):
    """Walls across the building between two homes: only where a home ends."""
    k = Kit(); t = .15
    ends = {'street': (.33, A - .1), 'garden': (B + .1, D - .33)}
    for side, (y0, y1) in ends.items():
        cs = sorted(d for d, _ in doors[side]); xsb = set()
        for x in xs[1:]:
            left = [d for d in cs if d < x]; right = [d for d in cs if d >= x]
            same = any(abs(d - x) < .3 for d in cs)           # the door of a double home stands on the line of its two bays
            if not same and not any(abs(x - (c + CB)) < .01 for c in cores): xsb.add(x)
        for x in sorted(xsb): wall_y(k, 'plaster-in', 'plaster-in', None, y0, y1, 0, hh, t, x=x - t / 2)
    return k


def core_walls(h, l, i, c, CB, A, B, D, hh, stair_y, lift):
    """The walls round stair and lift: open to the corridor in front."""
    k = Kit(); t = .12
    for x in (c - .0, c + CB - t): wall_y(k, 'plaster-in' if x == c else 'plaster', 'plaster' if x == c else 'plaster-in', None, .33 if i else .33, A - .1 if i else A - .1, 0, hh, t, x=x - (.0)); wall_y(k, 'plaster-in' if x == c else 'plaster', 'plaster' if x == c else 'plaster-in', None, B + .1, D - .33, 0, hh, t, x=x)
    wall_y(k, 'plaster', 'concrete', None, 9.42, D - .33, 0, hh, .22, x=c + 2.42)   # between stair and lift
    x, y = lift; wall(k, 'plaster', 'concrete', 'steel', c + 2.64, c + CB - t, 0, hh, .14, [(x - .57, 0, x + .57, 2.22)], y - .14 + .0, ends=False)
    wall(k, 'concrete', 'plaster', None, c + 2.64, c + CB - t, 0, hh, .15, y=11.45)
    h.put('IfcWall', 'Walls of stair and lift', l, k, ptype='SHEAR', mat='plaster', props={'FireRating': 'EI 120'})


def lobby(h, l, c, CB, A, ci, hh):
    """The way in: canopy, glazed door, post, parcels, somewhere to sit, a wall of battens."""
    h.put('IfcDoor', 'Street door', l, f'portal/{ci}', lambda: H.portal(3.4, 2.72, str(12 + 2 * ci)), x=c + 2.25, y=.0, ptype='DOOR', props={'ClearWidth_m': 1.0, 'Threshold_mm': 0})
    h.put('IfcRoof', 'Canopy over the door', l, 'canopy', lambda: H.canopy(4.2, 1.5), x=c + 2.25, y=0, z=2.78, ptype='SHED_ROOF')
    h.put('IfcFurniture', 'Letterboxes', l, 'letters', lambda: H.letterboxes(10, 6), x=c + CB - .12, y=4.55, yaw=-PI / 2, ptype='NOTDEFINED')
    h.put('IfcFurniture', 'Parcel lockers', l, 'parcels', lambda: H.parcel_lockers(4), x=c + CB - .12, y=1.95, yaw=-PI / 2, ptype='NOTDEFINED')
    h.put('IfcCovering', 'Wall of oak battens', l, 'battens', lambda: H.slat_wall(3.0, 2.4), x=c + .12, y=1.0, yaw=PI / 2, ptype='CLADDING')
    h.fit(l, 'bench', c + .55, 2.5, PI / 2); h.fit(l, 'mirror', c + .125, 5.15, PI / 2)
    h.put('IfcCovering', 'Entrance mat', l, 'entry-mat', lambda: Kit().box('felt', -1.1, 0, 0, 1.1, 1.5, .008, 'b'), x=c + 2.1, y=.4, z=.003, ptype='FLOORING')
    for y in (1.2, 2.6, 4.0, 5.4): h.fit(l, 'line', c + 1.75, y, z=hh)
    h.put('IfcFurniture', 'Plant in the lobby', l, 'cplant/1', lambda: H.corridor_plant(1), x=c + .5, y=.75, z=.004, ptype='NOTDEFINED')
    h.m.space(f'Lobby {ci + 1}', 'Entrance lobby', l, CB * A, hh)


def steps_out(h, l, c):
    """The second door stands 0.7 m over its pavement: a landing, four steps to the street and a ramp along the front."""
    k = Kit(); x0, x1, y1, rise, go = c + .3, c + 4.3, -1.7, .175, .32
    k.box('concrete', x0, y1, -1.3, x1, 0, -.02, 't'); floor(k, ('tile-1', 'tile-2', 'tile-3'), x0, y1, x1, 0, .5, .5, 0.0)
    h.put('IfcSlab', 'Landing at the street door', l, k, ptype='LANDING', mat='concrete')
    s = Kit()
    for i in range(1, 6): z = -i * rise; s.soft('terrazzo', x0, y1 - i * go - .02, z - .04, x1, y1 - (i - 1) * go, z, .012, 'x').box('terrazzo-2', x0, y1 - i * go, -1.3, x1, y1 - (i - 1) * go, z - .04, 'tn').box('strip', x0 + .08, y1 - i * go + .02, z, x1 - .08, y1 - i * go + .06, z + .003, 'b')
    h.put('IfcStair', 'Steps to the street', l, s, ptype='STRAIGHT_RUN_STAIR', mat='terrazzo')
    L = 6.6; r = Kit().prism('concrete', [(x0 - L, -.56), (x0, -.004), (x0, -1.3), (x0 - L, -1.3)], 'y', -1.5, -.12); n = 26
    for i in range(n): a = x0 - L + .15 + i * (L - .2) / n; z = lambda x: -.56 + .556 * (x - x0 + L) / L + .003; r['concrete-2'].face((a, -1.42, z(a)), (a + .06, -1.42, z(a + .06)), (a + .06, -.2, z(a + .06)), (a, -.2, z(a)))
    r.prism('concrete-2', [(x0 - L, -1.3), (x0 - L, -.44), (x0, .1), (x0, -1.3)], 'y', -1.62, -1.5)
    h.put('IfcRamp', 'Ramp to the street door', l, r, ptype='STRAIGHT_RUN_RAMP', mat='concrete', props={'Slope_percent': 8.4, 'ClearWidth_m': 1.3})
    g = Kit()
    for y, zz in ((-1.56, .95), (-1.56, .7)): g.tube('steel', [(x0 - L - .3, y, -.56 + zz), (x0 - L, y, -.56 + zz), (x0, y, zz), (x0 + .05, y, zz)], .021, 8)
    for i in range(6): a = x0 - L + .1 + i * (L - .15) / 5; g.tube('steel', [(a, -1.56, -.45 + .55 * (a - x0 + L) / L), (a, -1.56, .39 + .556 * (a - x0 + L) / L)], .016, 6)
    for x in (x0 + .05, x1 - .05):
        g.tube('steel', [(x, y1 + .25, .95), (x, y1, .95), (x, y1 - 4 * go, .95 - 4 * rise), (x, y1 - 4 * go - .3, .95 - 4 * rise), (x, y1 - 4 * go - .3, .15 - 4 * rise)], .021, 8)
        for i in (0, 2, 4): g.tube('steel', [(x, y1 - i * go + .02, -i * rise), (x, y1 - i * go + .02, .95 - i * rise)], .016, 6)
    g.merge(H.guard(1.4, 1.0, 'bars'), x1 - .02, y1 + .15, 0, PI / 2)
    h.put('IfcRailing', 'Handrails at the street door', l, g, ptype='HANDRAIL', mat='steel')


def ground_rooms(h, l, xs, BAY, A, B, D, hh):
    """What the residents share downstairs: bins, bicycles, a common room, meters."""
    m = h.m
    k = Kit(); x7, xe = xs[7], xs[9] + BAY - .33; wall(k, 'concrete', 'plaster', None, xs[8], xe, 0, hh, .15, y=4.08); wall_y(k, 'plaster', 'plaster', None, .33, A - .1, 0, hh, .1, x=x7 + 3.3); wall_y(k, 'plaster', 'concrete', None, .33, A - .1, 0, hh, .15, x=xs[8] - .15)
    h.put('IfcWall', 'Walls beside the ramp', l, k, ptype='SOLIDWALL', mat='plaster')
    for x, name, y, yaw in ((xs[7] + 1.6, 'Door to the bin room', A, PI), (xs[7] + 5.0, 'Door to the meters', A, PI), (xs[8] + 4.0, 'Door to the cleaning store', A, PI), (xs[2] + 3.0, 'Door to the bicycles', B, 0.0)): h.put('IfcDoor', name, l, 'door/service', lambda: H.door(.86, 2.05, 'door-steel', style='steel', frame='steel-dark'), x=x, y=y, yaw=yaw, ptype='DOOR')
    for x, y, yaw, nm in ((xs[3] + 3.5, A, PI, 'Door to the common room'), (xs[3] + 1.7, B, 0.0, 'Door to the garden passage')): h.put('IfcDoor', nm, l, 'door/glazed', lambda: H.door(1.65, 2.22, 'steel-dark', frame='steel-dark', glass=True, t=.1), x=x, y=y, yaw=yaw, ptype='DOOR')
    for i, lid in enumerate(('can-y', 'can-b', 'can-g', 'can', 'can-y')): h.put('IfcFurniture', 'Wheelie bin', l, 'bin/' + lid, lambda: H.wheelie_bin(lid), x=x7 + .5 + i * .66, y=.85, yaw=PI, ptype='NOTDEFINED')
    x0 = xs[2]
    for y in (9.9, 12.4): h.put('IfcFurniture', 'Bicycle stands', l, 'rack', H.bike_rack, x=x0 + 1.2, y=y, ptype='NOTDEFINED')
    for i in range(8):
        if i % 4 != 2: c = ('paint-a', 'paint-b', 'steel-dark')[i % 3]; h.put('IfcFurniture', 'Bicycle', l, 'bike/' + c, lambda: H.bicycle(c), x=x0 + 1.32 + (i % 4) * .75, y=9.95 + (i // 4) * 2.5, yaw=PI / 2, ptype='NOTDEFINED')
    h.put('IfcElectricDistributionBoard', 'Meters', l, 'cup3', lambda: H.cupboards(4, .62), x=x7 + 6.0, y=.45, yaw=PI, ptype='DISTRIBUTIONBOARD')
    x0 = xs[3]                                              # common room to the street, passage to the garden
    h.put('IfcFurniture', 'Long table', l, 'long-table', lambda: Kit().soft('wood-a', -1.5, -.45, .7, 1.5, .45, .75, .02).box('steel-dark', -1.3, -.35, 0, -1.24, .35, .7).box('steel-dark', 1.24, -.35, 0, 1.3, .35, .7), x=x0 + 3.2, y=2.7, ptype='NOTDEFINED')
    for i in range(8): h.put('IfcFurniture', 'Chair', l, f'chair/{i % 2}', lambda: H.chair(('wood-c', 'paint-a')[i % 2]), x=x0 + 2.0 + (i % 4) * .8, y=1.95 if i < 4 else 3.45, yaw=PI if i < 4 else 0.0, ptype='CHAIR')
    h.put('IfcCovering', 'Floor of the common room', l, floor(Kit(), ('oak-a', 'oak-b', 'oak-c'), x0 + .1, .33, x0 + BAY - .1, A - .1, 1.25, .2, .004, (), .003, .5), ptype='FLOORING')
    h.put('IfcCovering', 'Floor of the garden passage', l, common_floor(x0 + .1, B + .1, x0 + BAY - .1, D - .05, (), .6, seed=8), ptype='FLOORING')
    h.fit(l, 'board', x0 + 4.6, B + .1, PI); h.fit(l, 'bench', x0 + 5.7, 11.5, PI / 2)
    for q in ((x0 + 3.3, 3.2), (x0 + 3.3, 11.0), (xs[2] + 3.2, 11.0), (x7 + 1.6, 3.2), (x7 + 5, 3.2), (xs[8] + 4, 5.2)): h.fit(l, 'line', q[0] - .6, q[1], z=hh)
    for n, long, ar in (('Bins', 'Bin room', 14), ('Bicycles', 'Bicycle room', 38), ('Meters', 'Meters of water and light', 11), ('Common room', 'Common room of the residents', 39), ('Garden passage', 'Passage to the garden', 38)): m.space(n, long, l, ar, hh)


def basement(h, l, W, D, HB, xs, cores, CB, BAY, RAMP, stair_y):
    """Car park: walls, bays both sides of a drive, storage rooms, ducts, the ramp from the street."""
    m, r = h.m, h.r; hh = HB - .28; k = Kit()
    for y in (.06, D - .3): k.box('concrete', .06, y, -.3, W - .06, y + .24, HB - .28, 'bt')
    k.box('concrete', .06, .3, -.3, .3, D - .3, HB - .28, 'btns'); wall_y(k, 'concrete', 'concrete', 'concrete', .3, D - .3, -.3, HB - .28, .24, [(.4, 1.6, 4.0, HB - .28)], W - .3)
    for y in (.3015, D - .3015): 
        q = [(.3, y, .55), (W - .3, y, .55), (W - .3, y, .85), (.3, y, .85)]; k['sign-b'].face(*(q[::-1] if y < 1 else q))
    h.put('IfcWall', 'Basement walls', l, k, ptype='SOLIDWALL', mat='concrete')
    h.put('IfcSlab', 'Basement slab', l, plate(floor(Kit(), ('concrete', 'concrete-2', 'concrete', 'concrete'), .3, .3, W - .3, D - .3, 4.9, 4.5, 0.0, (), .012), None, 'concrete', 'concrete', 0, 0, W, D, -.35, -.02), ptype='BASESLAB')
    # The ramp: 14 %, ribbed, with kerbs, from the street end down into the drive.
    top = HB - RAMP[4]; xa, xb = RAMP[0], W - .1; k = Kit(); q = lambda x: top * max(0.0, min(1.0, (x - xa) / (xb - .5 - xa))); n = 74
    k.prism('concrete', [(xa, 0), (xb - .5, top), (W, top), (W, top - .3), (xa + 1.6, -.02), (xa, -.02)], 'y', RAMP[1], RAMP[3])
    for i in range(n): x = xa + .3 + (xb - xa - 1.2) * i / n; k['concrete-2'].face((x, RAMP[1] + .3, q(x) + .004), (x + .07, RAMP[1] + .3, q(x + .07) + .004), (x + .07, RAMP[3] - .3, q(x + .07) + .004), (x, RAMP[3] - .3, q(x) + .004))
    for y0, y1 in ((RAMP[1], RAMP[1] + .22), (RAMP[3] - .22, RAMP[3])): k.prism('concrete-2', [(xa, 0), (xa, .12), (xb - .5, top + .12), (W - .3, top + .12), (W - .3, top)], 'y', y0, y1)
    h.put('IfcRamp', 'Ramp to the car park', l, k, ptype='STRAIGHT_RUN_RAMP', mat='concrete', props={'Slope_percent': round(100 * top / (xb - .5 - xa), 1), 'ClearWidth_m': 3.2})
    k = Kit(); y = RAMP[3]; px = [xa + i * (W - .3 - xa) / 10 for i in range(11)]; t = lambda x: min(HB - .3, q(x) + .95)
    for a, b in zip(px, px[1:]):
        k.quad('concrete', (a, y + .15, 0), (a, y + .15, t(a)), (b, y + .15, t(b)), (b, y + .15, 0)); k.quad('concrete', (b, y, 0), (b, y, t(b)), (a, y, t(a)), (a, y, 0)); k.quad('concrete-2', (a, y, t(a)), (b, y, t(b)), (b, y + .15, t(b)), (a, y + .15, t(a)))
    h.put('IfcWall', 'Wall between ramp and car park', l, k, ptype='SOLIDWALL', mat='concrete')
    posts = [x for x in xs[1:]] + [c + CB for c in cores]
    for x in sorted(set(round(x, 2) for x in posts)):
        for y in (4.95, 9.35):
            if y < 9 or not any(c - .3 < x < c + CB + .3 for c in cores): h.put('IfcColumn', 'Column', l, 'pillar', lambda: H.pillar(hh), x=x, y=y, ptype='COLUMN')
    n = 0
    for x0, cnt, y, yaw in ((.55, 8, 9.35, 0.0), (cores[0] + CB + .3, 10, 9.35, 0.0), (cores[1] + CB + .25, 8, 9.35, 0.0), (26.0, 9, 4.95, PI)):
        for i in range(cnt):
            n += 1; xx = x0 + i * 2.42; key = f'bay/{n}'; bx = xx if yaw == 0 else xx + 2.42
            h.put('IfcCovering', f'Parking bay {n}', l, key, lambda: H.bay_lines(2.42, 4.5, 1, n), x=bx, y=y, yaw=yaw, z=.002, ptype='FLOORING')
            if r.random() < .62: p, kd = r.choice(CARS), r.randint(0, 2); h.put('IfcFurniture', 'Parked car', l, f'car/{p}/{kd}', lambda: H.car(p, kd), x=xx + 1.21, y=y + (2.3 if yaw == 0 else -2.3), z=.003, yaw=PI / 2 * r.choice((1, -1)), ptype='NOTDEFINED')
    # Storage rooms along the street side, one for some of the homes.
    k = Kit(); x0, xe = .3, 19.8; ns = 9; w = (xe - x0) / ns
    out = Kit(); wall(out, 'plaster', 'concrete-2', 'door-steel', x0, xe, 0, hh, .12, [(x0 + i * w + w / 2 - .43, 0, x0 + i * w + w / 2 + .43, 2.1) for i in range(ns)], 3.6)
    for i in range(ns): wall_y(out, 'plaster', 'plaster', None, .3, 3.6, 0, hh, .08, x=x0 + i * w)
    h.put('IfcWall', 'Walls of the storage rooms', l, out, ptype='PARTITIONING', mat='concrete-2')
    for i in range(ns): h.put('IfcDoor', f'Door of storage room {i + 1}', l, 'door/store', lambda: H.door(.76, 2.02, 'door-steel', style='lines', frame='steel-dark', t=.12), x=x0 + (i + .5) * w, y=3.72, yaw=PI, ptype='DOOR')
    m.space('Storage rooms', 'Storage rooms of the homes', l, (xe - x0) * 3.3, hh); m.space('Car park', 'Car park, 35 bays', l, 780, hh)
    for ci, c in enumerate(cores):                         # a lobby between cars and stair, behind a fire door
        k = Kit(); wall_y(k, 'concrete-2', 'plaster', None, 8.0, D - .3, 0, hh, .14, x=c - .02); wall_y(k, 'plaster', 'concrete-2', None, 8.0, D - .3, 0, hh, .14, x=c + CB - .12); wall(k, 'concrete-2', 'plaster', 'steel-dark', c, c + CB, 0, hh, .14, [(c + 1.9, 0, c + 2.9, 2.12)], 7.88)
        wall_y(k, 'plaster', 'concrete', None, 9.42, D - .33, 0, hh, .22, x=c + 2.42); wall(k, 'plaster', 'concrete', 'steel', c + 2.64, c + CB - .12, 0, hh, .14, [(c + 3.6 - .57, 0, c + 3.6 + .57, 2.22)], 9.41, ends=False)
        h.put('IfcWall', 'Walls of the stair lobby', l, k, ptype='SHEAR', mat='plaster', props={'FireRating': 'EI 120'})
        h.put('IfcDoor', 'Fire door', l, 'door/fire', lambda: H.door(.9, 2.05, 'door-steel', style='steel', frame='steel-dark'), x=c + 2.4, y=7.88, ptype='DOOR', props={'FireRating': 'EI2 60-C5'})
        h.put('IfcCovering', 'Floor of the stair lobby', l, common_floor(c + .12, 8.02, c + CB - .12, 9.4, (), .4, seed=3), ptype='FLOORING'); h.fit(l, 'lamp', c + 2.4, 8.7, z=hh); h.fit(l, 'exit', c + 2.4, 7.87, 0.0, 2.3); h.fit(l, 'ext', c + .5, 7.88, 0.0)
        h.put('IfcFurniture', 'Floor number', l, 'fn/-1', lambda: H.floor_number('-1', .5), x=c + 2.52, y=9.44, z=1.35, ptype='NOTDEFINED')
    h.put('IfcDuctSegment', 'Air duct of the car park', l, 'duct', lambda: H.duct(46.0), x=21.0, y=5.65, z=hh - .36, ptype='RIGIDSEGMENT')
    for y, r0 in ((8.7, .05), (8.95, .03)): h.put('IfcPipeSegment', 'Pipe', l, f'pipe/{r0}', lambda: Kit().tube('red' if r0 > .04 else 'galva', [(0, 0, 0), (W - 1, 0, 0)], r0, 10), x=.5, y=y, z=hh - .18, ptype='RIGIDSEGMENT')
    for i in range(14): h.fit(l, 'line', 1.6 + i * 5.3, 7.35, z=hh - .05)
    for i in range(7): h.fit(l, 'line', 4.0 + i * 11, 11.6, z=hh); 
    for i in range(4): h.fit(l, 'line', 30 + i * 6, 2.6, z=hh)
    k = Kit()                                              # arrows and the numbers of the drive
    for x in (6.0, 24.0, 40.0, 56.0): k['line'].face((x, 7.05, .004), (x + 1.4, 7.05, .004), (x + 1.4, 7.25, .004), (x, 7.25, .004)); k['line'].face((x + 1.4, 6.8, .004), (x + 2.2, 7.15, .004), (x + 1.4, 7.5, .004))
    h.put('IfcCovering', 'Arrows on the drive', l, k, ptype='FLOORING')


def parapet(h, roof, W, D, hp=1.1, mats=('pan-1', 'pan-2', 'pan-1', 'pan-3'), skip=''):
    """A parapet with its coping on the edges asked for, waterproofing turned up inside."""
    k = Kit(); t = .25
    for L, x, y, yaw, s in ((W, 0, 0, 0, 's'), (W, W, D, PI, 'n'), (D, W, 0, PI / 2, 'e'), (D, 0, D, -PI / 2, 'w')):
        if s in skip: continue
        q = wall(Kit(), 'party', 'plaster', None, 0, L, -.0, hp, t, y=.03); clad(q, mats, 0, L, 0, hp, 1.2, .55, (), 0.0, .014, 0, 5); q.box('coping', -.03, -.04, hp, L + .03, t + .07, hp + .035).box('coping', -.03, -.04, hp - .05, L + .03, -.028, hp).box('galva-2', 0, t + .03, .0, L, t + .034, .3, 'sb')
        k.merge(q, x, y, 0, yaw)
    h.put('IfcWall', 'Parapet', roof, k, ptype='PARAPET', mat=mats[0])


def stair_head(h, roof, x0, y0, x1, y1, door, hh=2.6, mats=('pan-4', 'pan-5', 'pan-4'), glazed=False):
    """The little house where the stair comes out on the roof; `door`: (side, position along it)."""
    k = Kit(); w, d = x1 - x0, y1 - y0
    for L, x, y, yaw, s in ((w, x0, y0, 0, 's'), (w, x1, y1, PI, 'n'), (d, x1, y0, PI / 2, 'e'), (d, x0, y1, -PI / 2, 'w')):
        ho = [(door[1] - .5, 0, door[1] + .5, 2.12)] if s == door[0] else [(.4, 1.0, L - .4, 2.1)] if glazed and L > 1.6 else []
        q = wall(Kit(), 'party', 'plaster', 'plaster', 0, L, 0, hh, .15, ho, .02); clad(q, mats, 0, L, 0, hh, .9, .65, ho, 0, .012, 0, 4)
        if glazed and ho and s != door[0]: q.merge(H.window(L - .8, 1.1, 'frame', 0, 3, 'sill', .08, box=False), .4, 0, 1.0)
        k.merge(q, x, y, 0, yaw)
        if s == door[0]: h.put('IfcDoor', 'Door to the roof', roof, 'door/roof', lambda: H.door(.86, 2.05, 'door-steel', style='steel', frame='steel-dark'), x=x + door[1] * math.cos(yaw), y=y + door[1] * math.sin(yaw), yaw=yaw, ptype='DOOR')
    h.put('IfcWall', 'Walls of the stair head', roof, k, ptype='SOLIDWALL', mat=mats[0])
    h.put('IfcRoof', 'Roof of the stair head', roof, Kit().box('ceil', x0, y0, hh, x1, y1, hh + .15, 't').box('coping', x0 - .06, y0 - .06, hh + .15, x1 + .06, y1 + .06, hh + .2).box('gravel', x0 + .05, y0 + .05, hh + .2, x1 - .05, y1 - .05, hh + .205, 'b'), ptype='FLAT_ROOF', mat='ceil')


def roof_long(h, l, W, D, cores, CB, stair_y, ztop):
    k = Kit(); holes = [(c + .1, stair_y + .2, c + 2.5, D - .2) for c in cores]
    floor(k, ('gravel', 'gravel-2', 'gravel'), .3, .3, W - .3, D - .3, 1.3, 1.1, .0, [(1.0, 6.4, W - 1.0, 7.8)] + [(c - .1, 7.8, c + CB, D - .3) for c in cores], 0.0, .4); floor(k, ('tile-1', 'tile-2'), 1.0, 6.4, W - 1.0, 7.8, .5, .5, .035)
    for c in cores: floor(k, ('tile-1', 'tile-2'), c - .1, 7.8, c + CB, D - .3, .5, .5, .02, [(c + .12, stair_y + 1.1, c + 2.4, D - .3), (c + 2.7, 9.5, c + 4.6, 11.4)])
    h.put('IfcCovering', 'Roof finish: gravel and a path of slabs', l, k, ptype='ROOFING')
    parapet(h, l, W, D)
    for ci, c in enumerate(cores):
        stair_head(h, l, c - .05, stair_y - .25, c + 2.55, D - .06, ('s', 1.3)); h.fit(l, 'lamp', c + 1.2, D - 3, z=2.6)
        h.put('IfcWall', 'Lift overrun', l, clad(Kit().box('party', c + 2.62, 9.5, 0, c + 4.68, 11.5, 1.5, 'b').box('coping', c + 2.56, 9.44, 1.5, c + 4.74, 11.56, 1.56), ('pan-4', 'pan-5'), c + 2.62, c + 4.68, 0, 1.5, .7, .5, (), 9.485, .012), ptype='SHEAR', mat='party')
        h.put('IfcAudioVisualAppliance', 'Aerial', l, 'aerial', H.aerial, x=c + 3.6, y=12.6, ptype='NOTDEFINED') if ci == 0 else None
    for x0, n in ((2.0, 4), (28.0, 5), (59.5, 3)):
        for i in range(n):
            for y in (1.0, 3.5): h.put('IfcSolarDevice', 'Solar modules', l, 'pv4', lambda: H.solar_table(4), x=x0 + i * 4.75, y=y, ptype='SOLARPANEL', props={'Modules': 4} if i == 0 else None)
    for i in range(6): h.put('IfcUnitaryEquipment', 'Heat pump', l, 'pump', H.heat_pump, x=28.2 + i * 1.7, y=11.6, ptype='SPLITSYSTEM')
    k = Kit()
    for i in range(6): k.tube('galva', [(28.2 + i * 1.7, 11.9, .5), (28.2 + i * 1.7, 12.4, .5), (28.2 + i * 1.7, 12.4, .22)], .035, 6)
    k.tube('galva', [(27.4, 12.4, .22), (46.0, 12.4, .22)], .055, 8).tube('galva', [(27.4, 12.6, .22), (46.0, 12.6, .22)], .055, 8); h.put('IfcPipeSegment', 'Pipes of the heat pumps', l, k, ptype='RIGIDSEGMENT')
    k = Kit(); y0 = 10.4                                    # a screen of slats hides them from the street
    for i in range(34): x = 27.4 + i * .55; k.box('coping', x, y0, .1, x + .4, y0 + .04, 1.7)
    for x in (27.4, 33.4, 39.4, 45.6): k.box('galva', x, y0 + .04, 0, x + .07, y0 + .11, 1.75)
    h.put('IfcShadingDevice', 'Screen of the machines', l, k, ptype='SHUTTER')
    for i, x in enumerate((6.4, 13.2, 36.0, 60.6, 69.4)): h.put('IfcChimney', 'Vent stack', l, f'shunt/{2 + i % 2}', lambda: H.shunt(2 + i % 2), x=x, y=8.6 + (i % 2) * 1.2, ptype='NOTDEFINED')
    for x in (10.0, 64.0): h.put('IfcFurniture', 'Clothes lines', l, f'lines/{int(x)}', lambda: H.clothes_lines(4.6, 1.8, int(x)), x=x, y=11.7, ptype='NOTDEFINED')


GROUND = {'corridor': 689.45, 'core': 23.34, 'gallery': 3.85}



# ── Barcelona ─────────────────────────────────────────────────────────────────


def hydraulic(x0, y0, x1, y1, s=.2, holes=()):
    """Cement tiles of an Eixample hall: a star field and a band."""
    k = Kit(); nx, ny = max(2, round((x1 - x0) / s)), max(2, round((y1 - y0) / s)); sx, sy = (x1 - x0) / nx, (y1 - y0) / ny
    for i in range(nx):
        for j in range(ny):
            a, b, c, d = x0 + i * sx, y0 + j * sy, x0 + (i + 1) * sx, y0 + (j + 1) * sy; e = min(i, j, nx - 1 - i, ny - 1 - j); mx, my = (a + c) / 2, (b + d) / 2; f = lambda m, *p: k[m].face(*[(u, v, .005) for u, v in p])
            if any(h[0] < mx < h[2] and h[1] < my < h[3] for h in holes): continue
            if e == 0: f('hyd-3', (a, b), (c, b), (c, d), (a, d))
            elif e == 1: f('hyd-1', (a, b), (c, b), (c, d), (a, d)); k['hyd-2'].face((mx, b + .02, .006), (c - .02, my, .006), (mx, d - .02, .006), (a + .02, my, .006))
            else:
                q = 'hyd-2' if (i + j) % 2 else 'hyd-3'; f('hyd-1', (mx, b), (c, my), (mx, d), (a, my))
                for p in (((a, b), (mx, b), (a, my)), ((c, b), (c, my), (mx, b)), ((c, d), (mx, d), (c, my)), ((a, d), (a, my), (mx, d))): f(q, *p)
    return k


def iron_balcony(w, d):
    """Stone slab on two scrolled brackets."""
    k = Kit().prism('mould', [(-d, -.1), (-d - .03, -.06), (-d - .03, 0), (0, 0), (0, -.16), (-d + .06, -.14)], 'x', 0, w)
    for x in (.14, w - .26): k.prism('mould', [(0, -.16), (-d * .75, -.13), (-d * .72, -.2), (-d * .45, -.26), (-d * .2, -.42), (-.05, -.55), (0, -.55)], 'x', x, x + .12)
    return k


def surround(w, h, head=True):
    """Moulded frame round a balcony door, with a small cornice over it."""
    k = Kit(); s = .15
    for x0, x1 in ((-s, 0), (w, w + s)): k.box('mould', x0, -.045, 0, x1, .02, h, 'nb').box('mould', x0 + .04, -.06, .1, x1 - .04, -.045, h - .1, 'n')
    k.box('mould', -s, -.045, h, w + s, .02, h + s, 'n')
    if head: k.prism('mould', [(.0, h + s), (-.07, h + s), (-.1, h + s + .05), (-.17, h + s + .08), (-.17, h + s + .12), (0, h + s + .16)], 'x', -s - .08, w + s + .08)
    k.box('mould', w / 2 - .11, -.09, h - .02, w / 2 + .11, .0, h + s + .02, 'n')
    return k


def shop(w, h, n=0):
    """A shop front with no name: glazing in dark steel over a stone plinth, the shutter half down on some."""
    k = Kit(); f = .07; y = .28
    k.box('stone-2', 0, y - .02, 0, w, y + .1, .45)
    for i in range(4): x = i * (w - f) / 3; k.box('frame', x, y, .45 if i not in (1, 2) else .0, x + f, y + .08, h)
    k.box('frame', 0, y, h - f, w, y + .08, h).box('frame', 0, y, 2.35, w, y + .08, 2.35 + f).quad('glass', (0, y + .04, .45), (w, y + .04, .45), (w, y + .04, h), (0, y + .04, h))
    k.box('felt', 0, y - .12, h - .42, w, y - .02, h).box('plate-2', w * .2, y - .125, h - .32, w * .8, y - .12, h - .12, 'n') if n != 1 else None
    if n == 1:
        q = round((h - .1) / .1)
        for i in range(q): z = .02 + i * h / q; k['shutter-shop'].face((0, y - .1, z), (w, y - .1, z), (w, y - .13, z + h / q * .5), (0, y - .13, z + h / q * .5)); k['shutter-shop'].face((0, y - .13, z + h / q * .5), (w, y - .13, z + h / q * .5), (w, y - .1, z + h / q), (0, y - .1, z + h / q))
    else:                                                # a counter and shelves behind the glass
        k.soft('wood-a', w * .12, 1.6, 0, w * .6, 2.1, 1.0, .02).box('plate', w * .08, 3.4, .1, w * .92, 3.7, 2.3)
        for i in range(4): k.box('wood-b', w * .1, 3.36, .5 + i * .48, w * .9, 3.4, .53 + i * .48)
    return k


def core(lift_works=False):
    """`lift_works`: the same house as it was without its lift, the works that put it in, and the house after them, in one file."""
    place, yaw = plot(41.3751, 2.1491, (180.71, 272.67), (189.21, 264.13))
    W, D, HG, HS, UP, HB = 12.05, 22.3, 3.9, 3.15, 6, 2.9
    h = House(*(('housing-core-lift', 'A lift put into a house between party walls (demo)') if lift_works else ('housing-core', 'House between party walls (demo)')), place, yaw, GROUND['core'], CORE, 'A plot of the Eixample, Barcelona', 31, W, D, 5); m, r = h.m, h.r
    if lift_works: h.works = Works(m)
    Y0, Y1 = 8.4, 13.9; T = .35; heights = [HG] + [HS] * UP; ztop = HG + UP * HS
    base = m.storey('Basement: storage', -HB); lv = [m.storey('Ground floor', 0.0)] + [m.storey('Main floor' if i == 1 else f'Floor {i}', HG + (i - 1) * HS) for i in range(1, UP + 1)]; roof = m.storey('Roof', ztop)
    LAND, SX, SY = 1.1, 2.6, Y0 + .15; stair_h = (SX, SY + LAND, SX + 2.25, Y1 - .15); lift_h = (7.35, 10.25, 9.05, 12.05); wells = [(.15, Y0 + .15, 2.45, Y1 - .15), (9.35, Y0 + .15, W - .15, Y1 - .15)]
    HALL = (4.95, 7.15)
    for i, l in enumerate(lv + [roof]):
        ho = [stair_h, lift_h] + (wells if i else [])
        h.put('IfcSlab', 'Roof slab' if l is roof else 'Floor slab', l, plate(Kit(), 'screed', 'ceil', 'party', .02, .02, W - .02, D - .02, -.28, -.006, ho), ptype='ROOF' if l is roof else 'FLOOR', props={'Thickness_m': .28})
        if lift_works: cut_slab(h, l, lift_h)
    # ── Party walls: blind, and seen only over a lower neighbour ──
    for x, nm, yy in ((0, 'left', -PI / 2), (W, 'right', PI / 2)):
        for i, l in enumerate(lv):
            k = wall(Kit(), 'party', 'plaster-in', None, 0, D, 0, heights[i], .15); h.put('IfcWall', f'Party wall, {nm}', l, k, x=x, y=D if x == 0 else 0, yaw=yy, ptype='SOLIDWALL', props={'IsExternal': True, 'LoadBearing': True})
    # ── The front: a sandstone ground floor, lime render with drawn joints, four balcony doors a storey ──
    bays = [1.72, 4.6, 7.45, 10.33]; bw = 1.15
    for i, l in enumerate(lv):
        hh = heights[i]
        if i == 0:
            ho = [(.55, 0, 4.35, 3.05), (4.95, 0, 7.1, 3.25), (7.7, 0, 11.5, 3.05)]; k = wall(Kit(), 'joint', 'plaster-in', 'stone', 0, W, -.6, hh - .2, T, ho, .03); clad(k, ('stone', 'stone-3', 'stone', 'stone-2'), 0, W, -.6, hh - .2, .86, .42, ho, 0, .016, .5, 3)
            for a, _, b, d in ho:                          # voussoirs: a flat arch over each opening
                n = 7
                for j in range(n): x0 = a - .12 + j * (b - a + .24) / n; x1 = x0 + (b - a + .24) / n; t = lambda x: (x - (a + b) / 2) * .13; k.prism('stone-3' if j == 3 else 'stone', [(x0 + .008, d), (x1 - .008, d), (x1 + t(x1) - .008, d + .46), (x0 + t(x0) + .008, d + .46)], 'y', -.05 if j == 3 else -.025, .0)
            k.prism('mould', [(.05, hh - .2), (-.09, hh - .2), (-.13, hh - .12), (-.2, hh - .08), (-.2, hh), (.05, hh + .02)], 'x', 0, W); h.put('IfcWall', 'Front, ground floor', l, k, ptype='SOLIDWALL', mat='stone')
            for x, n in ((.55, 0), (7.7, 1)): h.put('IfcDoor', 'Shop front', l, f'shop/{n}', lambda: shop(3.8, 3.05, n), x=x, y=0, ptype='DOOR')
            h.put('IfcShadingDevice', 'Shop awning', l, 'shop-awn', lambda: H.awning(3.9, 1.3, .5), x=2.45, y=-.02, z=2.95, ptype='AWNING'); continue
        full = i == 1; dh = 2.6 if i < 3 else 2.45; ho = [(round(b - bw / 2, 3), .0, round(b + bw / 2, 3), dh) for b in bays]
        k = wall(Kit(), 'joint', 'plaster-in', 'mould', 0, W, 0, hh, T, ho, .012); clad(k, ('stucco', 'stucco-1', 'stucco', 'stucco-3'), 0, W, 0, hh, 1.0, .45, ho, 0, .012, .5, i)
        k.prism('mould', [(.02, hh - .16), (-.05, hh - .16), (-.09, hh - .08), (-.09, hh), (.02, hh)], 'x', 0, W) if i in (2, UP) else None
        for x in (.0, W - .42): k.box('mould', x, -.035, 0, x + .42, .02, hh, 'nbt')
        h.put('IfcWall', 'Front', l, k, ptype='SOLIDWALL', mat='stucco', props={'IsExternal': True, 'LoadBearing': True})
        for b, bay in enumerate(bays):
            st = r.choice((0, 0, 1, 2, 2)); h.put('IfcWindow', 'Balcony door', l, f'french/{dh}/{st}', lambda: H.french_window(bw, dh, st), x=bay - bw / 2, y=0, ptype='WINDOW'); h.put('IfcCovering', 'Moulded surround', l, f'surr/{dh}/{i < 4}', lambda: surround(bw, dh, i < 4), x=bay - bw / 2, y=0, ptype='MOLDING')
            if not full:
                dp = .62 if i < 4 else .45; w = 1.85; h.put('IfcSlab', 'Balcony', l, f'ib/{dp}', lambda: iron_balcony(w, dp), x=bay - w / 2, z=-.02, ptype='FLOOR'); h.put('IfcRailing', 'Balcony railing', l, f'ibg/{dp}', lambda: balcony_guard(w, dp, 'iron'), x=bay - w / 2, z=-.02, ptype='GUARDRAIL')
                if r.random() < .55: n = r.randint(0, 3); h.put('IfcFurniture', 'Pots on the balcony', l, f'pots/{n}', lambda: Kit().merge(H.pot(n), 0, 0).merge(H.pot((n + 1) % 4), .3, .02, 0, 1).merge(H.pot((n + 2) % 4), 1.25, 0, 0, 2), x=bay - .62, y=-.24, z=-.02, ptype='NOTDEFINED')
        if full:                                           # the main floor has one long balcony
            h.put('IfcSlab', 'Long balcony', l, 'long-balcony', lambda: Kit().merge(iron_balcony(W - 1.2, .85)).merge(iron_balcony(.4, .85), 3.6).merge(iron_balcony(.4, .85), 7.0), x=.6, z=-.02, ptype='FLOOR'); h.put('IfcRailing', 'Railing of the long balcony', l, 'lbg', lambda: balcony_guard(W - 1.2, .85, 'iron'), x=.6, z=-.02, ptype='GUARDRAIL')
            for x, n in ((3.1, 0), (6.0, 2), (8.9, 3)): h.put('IfcFurniture', 'Pots on the balcony', l, f'pots/{n}', lambda: Kit().merge(H.pot(n), 0, 0).merge(H.pot((n + 1) % 4), .3, .02, 0, 1).merge(H.pot((n + 2) % 4), 1.25, 0, 0, 2), x=x - .6, y=-.4, z=-.02, ptype='NOTDEFINED')
    # Cornice and balustrade against the sky.
    k = Kit().prism('mould', [(.3, -.35), (-.04, -.35), (-.08, -.25), (-.2, -.2), (-.24, -.12), (-.42, -.06), (-.46, .06), (.3, .1)], 'x', 0, W)
    for j in range(18): x = .3 + j * (W - .75) / 17; k.box('mould', x, -.36, -.2, x + .14, -.02, -.07, 'n')
    k.box('stucco', 0, .0, .1, W, .3, .3).box('mould', 0, -.04, 1.0, W, .34, 1.14)
    for x in (0, 3.9, 7.75, W - .4): k.box('stucco-1', x, -.01, .3, x + .4, .31, 1.0, 'bt')
    for a, b in ((.4, 3.9), (4.3, 7.75), (8.15, W - .4)):
        n = round((b - a) / .24)
        for j in range(n): k.lathe('mould', [(.07, .3), (.05, .36), (.085, .55), (.045, .82), (.07, .92), (.07, 1.0)], 8, a + (j + .5) * (b - a) / n, .15)
    h.put('IfcWall', 'Cornice and balustrade', roof, k, ptype='PARAPET', mat='mould')
    # ── The back: closed galleries over the inside of the block ──
    for i, l in enumerate(lv):
        hh = heights[i]; ho = [(1.0, 0, 5.2, 2.6), (6.85, 0, 11.05, 2.6)] if i else [(1.2, .9, 4.6, 2.7), (5.6, 0, 6.6, 2.3), (7.4, .9, 10.8, 2.7)]
        k = wall(Kit(), 'stucco-3', 'plaster-in', 'mould', 0, W, 0 if i else -.7, hh, .3, ho); k.box('mould', 0, -.03, hh - .12, W, .0, hh, 'n'); h.put('IfcWall', 'Back wall', l, k, x=W, y=D, yaw=PI, ptype='SOLIDWALL', mat='stucco-3')
        for a, c, b, d in ho:
            w = b - a
            if i == 0 and w < 2: h.put('IfcDoor', 'Door to the yard', l, 'door/yard', lambda: H.door(.86, 2.2, 'frame', frame='frame', glass=True), x=W - (a + b) / 2, y=D, yaw=PI, ptype='DOOR'); continue
            h.win(l, x=W - a, z=c, w=round(w, 2), h=round(d - c, 2), y=D, yaw=PI, leaves=5 if i else 4, sill=None if i else 'sill', curtain=r.choice(('net', 'sides', 'net')), blind=r.choice((0, .25, .5, 0, .75)))
            if i:
                h.put('IfcSlab', 'Back balcony', l, 'bb', lambda: balcony(4.8, 1.1, ('hyd-2', 'hyd-3')), x=W - a + .3, y=D, z=-.02, yaw=PI, ptype='FLOOR'); h.put('IfcRailing', 'Back balcony railing', l, 'bbg', lambda: balcony_guard(4.8, 1.1, 'bars'), x=W - a + .3, y=D, z=-.02, yaw=PI, ptype='GUARDRAIL')
                n = r.randint(0, 7); h.put('IfcFurniture', 'Things on the back balcony', l, f'bthings/{n}', lambda: Kit().merge(H.balcony_things(n, 4.4, 1.0), 0, -1.08), x=W - a + .1, y=D, yaw=PI, ptype='NOTDEFINED')
                if r.random() < .4: h.put('IfcUnitaryEquipment', 'Outdoor unit', l, 'split', H.split_unit, x=W - a - 3.9, y=D + .36, z=0, yaw=PI, ptype='SPLITSYSTEM')
                if r.random() < .4: h.put('IfcShadingDevice', 'Awning', l, 'aw/4', lambda: H.awning(4.4, 1.2), x=W - (a + b) / 2, y=D + .02, z=2.75, yaw=PI, ptype='AWNING')
    # ── Core: stair, lift, landing; light wells against the party walls ──
    for i, l in enumerate(lv):
        hh = heights[i] - .28; k = Kit(); ho_f = [(5.03, 0, 6.0, 2.12), (6.1, 0, 7.07, 2.12)]; wd = [(.6, 1.1, 1.3, 2.1), (1.5, 1.1, 2.2, 2.1), (9.7, 1.1, 10.4, 2.1), (10.8, 1.1, 11.5, 2.1)]
        front = [(4.95, 0, 7.15, 3.0)] if i == 0 else ho_f + wd; back = ho_f if i else [(5.55, 0, 6.6, 2.2)]
        wall(k, 'plaster-in', 'plaster', 'plaster', .15, W - .15, 0, hh, .15, front, Y0, ends=False); wall(k, 'plaster', 'plaster-in', 'plaster', .15, W - .15, 0, hh, .15, back + (wd if i else []), Y1 - .15, ends=False)
        wall_y(k, 'well', 'plaster', 'plaster', Y0 + .15, Y1 - .15, 0, hh, .15, [(Y1 - 1.15, 1.2, Y1 - .35, 2.3)] if i else [], SX - .15); wall_y(k, 'plaster', 'well', None, Y0 + .15, Y1 - .15, 0, hh, .15, x=9.2)
        wall_y(k, 'plaster', 'plaster', None, SY + LAND, Y1 - .15, 0, hh, .1, x=SX + 2.25)
        wall_y(k, 'plaster', 'concrete', 'steel', Y0 + .15, Y1 - .15, 0, hh, .14, [(11.15 - .57, 0, 11.15 + .57, 2.22)], 7.15); shaft = Kit() if lift_works else k; wall(shaft, 'plaster', 'concrete', None, 7.29, 9.2, 0, hh, .12, y=10.13); wall(shaft, 'concrete', 'plaster', None, 7.29, 9.2, 0, hh, .12, y=12.05)
        h.put('IfcWall', 'Walls of stair and wells' if lift_works else 'Walls of stair, lift and wells', l, k, ptype='SOLIDWALL', mat='plaster')
        if lift_works: open_shaft(h, l, shaft, hh)
        if i:
            for a, b0, b, d in wd:
                for y, yy in ((Y0 + .15, PI), (Y1 - .15, 0.0)): h.win(l, z=b0, w=.7, h=1.0, x=b if yy else a, y=y, yaw=yy, leaves=1, blind=0, curtain='none', box=False)
            h.win(l, z=1.2, w=.8, h=1.1, x=SX - .15, y=Y1 - .35, yaw=-PI / 2, leaves=1, blind=0, curtain='none', box=False)
            for wx, x in ((0, .35), (1, W - .35)): h.put('IfcPipeSegment', 'Downpipes in the well', l, 'downpipes', lambda: Kit().tube('clay', [(0, 0, 0), (0, 0, HS)], .055, 10).tube('plate-2', [(.16, 0, 0), (.16, 0, HS)], .04, 8).lathe('clay', [(.07, .2), (.07, .3)], 10).lathe('clay', [(.07, 2.0), (.07, 2.1)], 10), x=x if wx == 0 else x - .16, y=Y0 + .9, ptype='RIGIDSEGMENT')
        # Marble to elbow height round the landing, and its tiles.
        dado = Kit(); hall = [(SX, SY, 7.15, SY + LAND), (4.95, SY + LAND, 7.15, Y1 - .15)]
        for a, c, b, d in cells(HALL[0] + .0, 0, 7.15, 1.2, back): dado.box('marble', a, Y1 - .165, c, b, Y1 - .15, d, 'n')
        for a, c, b, d in cells(SY + LAND, 0, Y1 - .15, 1.2, []): dado.box('marble-2', 4.95, a, c, 4.962, b, d, 'w')
        for a, c, b, d in cells(Y0 + .15, 0, Y1 - .15, 1.2, [(10.58, 0, 11.72, 1.3)]): dado.box('marble', 7.138, a, c, 7.15, b, d, 'e')
        h.put('IfcCovering', 'Marble dado of the landing', l, dado, ptype='CLADDING')
        h.put('IfcCovering', 'Hydraulic tiles of the landing', l, hydraulic(4.95, SY, 7.15, Y1 - .15).merge(hydraulic(SX, SY, 4.95, SY + LAND)), ptype='FLOORING')
        h.fit(l, 'lamp', 6.05, 9.6, z=hh); h.fit(l, 'lamp', 6.05, 12.6, z=hh); h.fit(l, 'exit', 4.96, 11.2, PI / 2, 2.35); h.fit(l, 'switch', 4.952, 10.0, PI / 2, 1.3); h.fit(l, 'ext', 7.138, 12.9, -PI / 2) if i % 2 == 0 else None
        h.put('IfcFurniture', 'Service cupboards', l, 'cup2', lambda: H.cupboards(2, .62), x=7.14, y=10.0, yaw=-PI / 2, ptype='NOTDEFINED'); h.put('IfcFurniture', 'Floor number', l, f'fn/{i}', lambda: H.floor_number(str(i), .5), x=4.955, y=12.75, z=1.42, yaw=PI / 2, ptype='NOTDEFINED') if i else None
        m.space(f'Landing {i}', 'Stair and lift landing', l, 14, hh)
        if i:
            for j, (x, y, yy, mir, x0, dep) in enumerate(((5.515, Y0, 0, True, 5.95, Y0 - T), (6.585, Y0, 0, False, 11.9, Y0 - T), (5.515, Y1, 0, False, .15, D - .3 - Y1), (6.585, Y1, 0, True, 6.1, D - .3 - Y1))):
                nm = f'{i}-{j + 1}'; fr = j < 2; h.flat(l, nm, x0, Y0 if fr else Y1, 5.8, round(dep, 2), PI if fr else 0.0, 1, mir, r.randint(0, 3), corner=True, floor_mats=('oak-a', 'oak-b', 'oak-c') if (i + j) % 3 else ('oak-b', 'oak-b', 'oak-a'))
                q = dict(x=x, y=Y0 + .15, yaw=PI) if fr else dict(x=x, y=Y1 - .15, yaw=0.0); h.put('IfcDoor', f'Door of home {nm}', l, 'door/home', lambda: H.door(), ptype='DOOR', **q)
                h.put('IfcFurniture', f'Number of home {nm}', l, f'dn/{j}', lambda: Kit().tube('steel', [(0, 0, 0), (0, -.008, 0)], .05, 18).text('ink', str(j + 1), .055, 0, -.0095, -.027), x=x, y=q['y'] + (.008 if fr else -.008) * -1 + (-.055 if fr else .055), z=1.72, yaw=q['yaw'], ptype='NOTDEFINED')
            wall_f = Kit(); wall_y(wall_f, 'plaster-in', 'plaster-in', None, T, Y0, 0, hh, .15, x=5.95); wall_y(wall_f, 'plaster-in', 'plaster-in', None, Y1, D - .3, 0, hh, .15, x=5.95); h.put('IfcWall', 'Wall between homes', l, wall_f, ptype='PARTITIONING')
    # ── Ground floor: passage from the street, rooms behind ──
    l, hh = lv[0], HG - .28; k = Kit()
    wall_y(k, 'plaster-in', 'plaster', None, T, Y0, 0, hh, .15, x=4.8); wall_y(k, 'plaster', 'plaster-in', None, T, Y0, 0, hh, .15, x=7.15); wall_y(k, 'plaster-in', 'plaster-in', None, Y1, D - .3, 0, hh, .12, [(16.0, 0, 16.95, 2.1)], 4.85); wall_y(k, 'plaster-in', 'plaster-in', None, Y1, D - .3, 0, hh, .12, [(16.0, 0, 16.95, 2.1)], 7.1)
    h.put('IfcWall', 'Walls of the passage', l, k, ptype='SOLIDWALL', mat='plaster')
    k = Kit()
    for x, s in ((4.95, 1), (7.15, -1)):                    # marble dado and pilasters
        a, b = (x, x + .02) if s > 0 else (x - .02, x); q = clad(Kit(), ('marble', 'marble-2', 'marble'), T, Y0, .12, 1.5, .8, 1.38, (), 0, .006); k.merge(q, b if s > 0 else a, 0 if s > 0 else Y0 + T, 0, PI / 2 * s)
        k.box('mould', a - (0 if s > 0 else .02), T, 1.5, b + (.02 if s > 0 else 0), Y0, 1.57); k.box('hyd-3', a, T, 0, b, Y0, .12)
        for y in (2.2, 4.4, 6.6): k.box('mould', a - (0 if s > 0 else .05), y, 1.57, b + (.05 if s > 0 else 0), y + .28, hh - .25); k.box('mould', a - (0 if s > 0 else .09), y - .04, hh - .25, b + (.09 if s > 0 else 0), y + .32, hh - .12)
        k.prism('mould', [(x, hh), (x + s * .16, hh), (x + s * .12, hh - .06), (x + s * .04, hh - .12), (x, hh - .16)], 'y', T, Y0)
    h.put('IfcCovering', 'Marble and mouldings of the entrance hall', l, k, ptype='CLADDING')
    h.put('IfcCovering', 'Hydraulic tiles of the entrance hall', l, hydraulic(4.95, T, 7.15, Y0 + .15), ptype='FLOORING')
    h.put('IfcDoor', 'Street door', l, 'portal', lambda: H.portal(2.15, 3.25, '5', 'wood-b', .95), x=6.025, y=.12, ptype='DOOR'); h.put('IfcFurniture', 'Letterboxes', l, 'letters', lambda: H.letterboxes(6, 5, mat='wood-b'), x=7.13, y=3.4 + .15, yaw=-PI / 2, ptype='NOTDEFINED'); h.fit(l, 'mirror', 4.97, 3.45, PI / 2); h.put('IfcFurniture', 'Bench', l, 'fit/bench', H.bench, x=5.25, y=5.6, yaw=PI / 2, ptype='NOTDEFINED')
    h.put('IfcFurniture', 'Parcel lockers', l, 'parcels3', lambda: H.parcel_lockers(3), x=7.13, y=5.75, yaw=-PI / 2, ptype='NOTDEFINED')
    for y in (1.6, 3.7, 5.8, 7.9): h.put('IfcLightFixture', 'Hall lantern', l, 'lantern', lambda: Kit().tube('iron', [(0, 0, 0), (0, 0, -.5)], .008, 5).lathe('light', [(0, -.86), (.13, -.8), (.15, -.65), (.09, -.52), (0, -.5)], 16).lathe('iron', [(.155, -.66), (.155, -.64)], 16), x=6.05, y=y, z=hh, ptype='POINTSOURCE')
    for x, yy in ((4.97, PI / 2), (7.1, -PI / 2)): h.put('IfcDoor', 'Door of a shared room', l, 'door/service', lambda: H.door(.86, 2.05, 'door-steel', style='steel', frame='steel-dark'), x=x, y=16.475, yaw=yy, ptype='DOOR')
    h.put('IfcDoor', 'Door to the back hall', l, 'door/back', lambda: H.door(.95, 2.13, 'wood-b', frame='wood-b', glass=True), x=6.075, y=Y1 - .15, ptype='DOOR')
    h.put('IfcFurniture', 'Bicycle stands', l, 'rack', H.bike_rack, x=.9, y=16.6, ptype='NOTDEFINED')
    for j in range(4): c = ('paint-a', 'paint-b', 'steel-dark')[j % 3]; h.put('IfcFurniture', 'Bicycle', l, 'bike/' + c, lambda: H.bicycle(c), x=1.02 + j * .75, y=16.65, yaw=PI / 2, ptype='NOTDEFINED')
    for j, lid in enumerate(('can-y', 'can-b', 'can-g', 'can')): h.put('IfcFurniture', 'Wheelie bin', l, 'bin/' + lid, lambda: H.wheelie_bin(lid), x=8.0 + j * .75, y=20.9, ptype='NOTDEFINED')
    h.put('IfcCovering', 'Floors at the back', l, common_floor(.17, Y1 + .02, W - .17, D - .32, (), .4, seed=2), ptype='FLOORING')
    for x, y in ((2.4, 17), (6.0, 17), (9.6, 17), (2.4, 4), (9.6, 4)): h.fit(l, 'line', x - .6, y, z=hh)
    for n, long, ar in (('Entrance hall', 'Entrance hall', 19), ('Shop 1', 'Shop', 38), ('Shop 2', 'Shop', 38), ('Bicycles', 'Bicycle room', 36), ('Bins', 'Bin room', 37)): m.space(n, long, l, ar, hh)
    # ── Stair, lift, basement, roof ──
    h.stair([base] + lv, [HB] + heights, (SX, SY, 0.0), steps={HB: 18, HG: 24, HS: 20}, going=.27, name='Stair', tread='marble', riser='marble-2')
    h.state = 'NEW'; h.lift(lv, ['0'] + [str(i) for i in range(1, UP + 1)], 7.14, 11.15, -PI / 2, -1.2, ztop + 1.3, 2, w=.8); h.state = 'EXISTING'
    hb = HB - .28; k = Kit().box('concrete', .02, .02, -.3, W - .02, .3, hb, 'bt').box('concrete', .02, D - .3, -.3, W - .02, D - .02, hb, 'bt').box('concrete', .02, .3, -.3, .3, D - .3, hb, 'btns').box('concrete', W - .3, .3, -.3, W - .02, D - .3, hb, 'btns')
    h.put('IfcWall', 'Basement walls', base, k, ptype='SOLIDWALL', mat='concrete'); h.put('IfcSlab', 'Basement slab', base, plate(floor(Kit(), ('concrete', 'concrete-2'), .3, .3, W - .3, D - .3, 3.0, 3.0, 0, (), .012), None, 'concrete', 'concrete', .02, .02, W - .02, D - .02, -.35, -.02), ptype='BASESLAB')
    h.state = 'NEW'; h.put('IfcWall', 'Lift pit', base, Kit().box('concrete', 7.15, 10.13, HB - 1.3, 9.2, 12.17, hb), ptype='SHEAR', mat='concrete'); h.state = 'EXISTING'
    k = Kit(); n = 6
    for y0, y1, xx, face in ((.3, 8.3, 4.9, 1), (.3, 8.3, 7.1, -1), (14.0, D - .3, 4.9, 1), (14.0, D - .3, 7.1, -1)):
        d = (y1 - y0) / n; ho = [(y0 + j * d + d / 2 - .4, 0, y0 + j * d + d / 2 + .4, 2.05) for j in range(n)]; wall_y(k, 'concrete-2' if face > 0 else 'plaster', 'plaster' if face > 0 else 'concrete-2', 'door-steel', y0, y1, 0, hb, .1, ho, xx - (.1 if face > 0 else 0))
        for j in range(n):
            h.put('IfcDoor', 'Door of a storage room', base, 'door/store', lambda: H.door(.7, 2.0, 'door-steel', style='lines', frame='steel-dark', t=.1), x=xx, y=y0 + (j + .5) * d, yaw=PI / 2 * face, ptype='DOOR')
            if j: (wall(k, 'plaster', 'plaster', None, .3 if face > 0 else 7.2, 4.8 if face > 0 else W - .3, 0, hb, .08, y=y0 + j * d - .04, ends=False))
    h.put('IfcWall', 'Walls of the storage rooms', base, k, ptype='PARTITIONING', mat='plaster')
    k = Kit(); wall_y(k, 'plaster', 'plaster', None, SY + LAND, Y1, 0, hb, .1, x=SX + 2.25); wall_y(k, 'plaster', 'plaster', None, Y0, Y1, 0, hb, .15, x=SX - .15); h.put('IfcWall', 'Walls of the stair, basement', base, k, ptype='SOLIDWALL', mat='plaster')
    for y in (2, 5, 8.6, 12, 15.5, 19): h.fit(base, 'line', 5.4, y, z=hb)
    m.space('Storage rooms', '24 storage rooms', base, 180, hb)
    k = Kit(); floor(k, ('roof-tile', 'roof-tile-2', 'roof-tile'), .15, .3, W - .15, D - .25, .28, .14, .02, [stair_h, lift_h] + wells, .006, .5); h.put('IfcCovering', 'Roof terrace of clay tiles', roof, k, ptype='ROOFING')
    k = Kit()
    for L, x, y, yw in ((W, W, D, PI), (D - .3, W, .3, PI / 2), (D - .3, 0, D, -PI / 2)): q = wall(Kit(), 'party', 'party', None, 0, L, 0, 1.05, .2); q.box('clay', -.02, -.03, 1.05, L + .02, .23, 1.1); k.merge(q, x, y, 0, yw)
    for a, c, b, d in wells:
        for L, x, y, yw in ((b - a + .3, a - .15, c - .15, 0), (b - a + .3, b + .15, d + .15, PI), (d - c + .3, b + .15, c - .15, PI / 2), (d - c + .3, a - .15, d + .15, -PI / 2)): k.merge(wall(Kit(), 'party', 'well', None, 0, L, 0, 1.0, .15).box('clay', -.02, -.03, 1.0, L + .02, .18, 1.04), x, y, 0, yw)
    h.put('IfcWall', 'Parapets of the terrace and the wells', roof, k, ptype='PARAPET', mat='party')
    stair_head(h, roof, SX - .14, SY + LAND - 1.15, SX + 2.42, Y1 - .02, ('s', 1.75), 2.6, ('stucco-1', 'stucco', 'stucco'), True)
    h.state = 'NEW'; h.put('IfcWall', 'Lift overrun', roof, Kit().box('stucco', 7.2, 10.1, 0, 9.2, 12.2, 1.7, 'b').box('clay', 7.14, 10.04, 1.7, 9.26, 12.26, 1.76), ptype='SHEAR', mat='stucco'); h.state = 'EXISTING'
    for x, y, n in ((3.0, 5.0, 3), (9.2, 5.4, 2), (3.4, 18.4, 2), (9.0, 18.0, 3)): h.put('IfcChimney', 'Vent stack', roof, f'shunt/{n}', lambda: H.shunt(n, 1.5), x=x, y=y, z=.02, yaw=PI / 2, ptype='NOTDEFINED')
    for x, y in ((4.8, 3.4), (4.4, 16.6), (4.4, 19.6)): h.put('IfcFurniture', 'Clothes lines', roof, f'lines/{int(y)}', lambda: H.clothes_lines(3.6, 1.8, int(y)), x=x, y=y, z=.02, ptype='NOTDEFINED')
    h.put('IfcAudioVisualAppliance', 'Aerial', roof, 'aerial', H.aerial, x=9.9, y=7.4, z=.02, ptype='NOTDEFINED'); [h.put('IfcSolarDevice', 'Solar modules', roof, 'pv2', lambda: H.solar_table(2), x=9.0, y=y, z=.02, ptype='SOLARPANEL') for y in (1.2, 14.6)]
    h.put('IfcFurniture', 'Terrace corner', roof, 'terrace-corner', lambda: Kit().merge(H.balcony_things(1, 3, 1.4)).merge(H.corridor_plant(0), 3.2, .4), x=.7, y=.9, z=.02, ptype='NOTDEFINED')
    if lift_works: return finish_lift(h, lv, UP, HG, HS)
    h.write('eixample-house-party-walls.ifc')


# ── Barcelona, the lift ───────────────────────────────────────────────────────


LIFT_WAY, BOX_DOOR = (10.58, 11.72, 2.22), (10.80, 11.50, 2.0)      # from, to, head: what the lift needs in the wall, and the old door there


def cut_slab(h, l, hole):
    """The piece of floor that goes, and the steel that frames the edge it leaves."""
    a, c, b, d = hole; t = .274; area = (b - a) * (d - c)
    h.state = 'DEMOLISH'; e = h.put('IfcSlab', 'Piece of slab cut out for the lift', l, plate(Kit(), 'tile-1', 'ceil', 'party', a, c, b, d, -.28, -.006), ptype='FLOOR'); h.works.measure(e, 'Qto_SlabBaseQuantities', NetArea=area, NetVolume=area * t, Width=t)
    k = Kit()
    for x0, y0, x1, y1 in ((a, c, b, c + .012), (a, d - .012, b, d), (a, c + .012, a + .012, d - .012), (b - .012, c + .012, b, d - .012)): k.box('steel-dark', x0, y0, -.28, x1, y1, -.002)
    for x0, y0, x1, y1 in ((a, c + .012, b, c + .09), (a, d - .09, b, d - .012)): k.box('steel-dark', x0, y0, -.28, x1, y1, -.268)
    h.state = 'NEW'; h.put('IfcBeam', 'Steel frame round the cut in the slab', l, k, ptype='EDGEBEAM', mat='steel-dark'); h.state = 'EXISTING'


def open_shaft(h, l, shaft, hh):
    """One storey of the shaft: the old box room with its door, the wall opened for the lift, two new walls, props under the floor above."""
    (a, b, z), (p, q, zd) = LIFT_WAY, BOX_DOOR; t = .14; k = Kit()
    for y0, y1, z0, z1 in ((a, p, 0, z), (q, b, 0, z), (p, q, zd, z)): k.box('plaster', 7.15, y0, z0, 7.29, y1, z1)
    area = (b - a) * z - (q - p) * zd
    h.state = 'DEMOLISH'; h.works.measure(h.put('IfcWall', 'Piece of wall cut out for the lift door', l, k, ptype='SOLIDWALL', mat='plaster'), 'Qto_WallBaseQuantities', NetSideArea=area, NetVolume=area * t, Width=t)
    h.put('IfcDoor', 'Old door of the box room', l, 'door/box', lambda: H.door(.66, 1.95, 'door-oak', t=.14), x=7.15, y=(p + q) / 2, yaw=-PI / 2, ptype='DOOR')
    k = Kit()
    for i in range(4): k.box('wood-a', 8.75, 10.35, .5 + i * .5, 9.18, 11.95, .53 + i * .5)
    for y in (10.35, 11.13, 11.92): k.box('wood-b', 8.75, y, 0, 8.79, y + .03, 2.05)
    h.put('IfcFurniture', 'Old shelves of the box room', l, k, ptype='NOTDEFINED')
    area = 2 * 1.91 * hh
    h.state = 'NEW'; h.works.measure(h.put('IfcWall', 'Walls of the lift shaft', l, shaft, ptype='SHEAR', mat='concrete'), 'Qto_WallBaseQuantities', NetSideArea=area, NetVolume=area * .12, Width=.12, Height=hh)
    def prop():
        k = Kit().box('steel-dark', -.07, -.07, 0, .07, .07, .008).tube('awn-a', [(0, 0, .008), (0, 0, 1.6)], .03, 12).lathe('steel', [(.042, 1.55), (.042, 1.68), (.03, 1.69)], 12, 0, 0, 't').tube('steel', [(0, 0, 1.65), (0, 0, hh - .108)], .024, 12)
        return k.box('steel-dark', -.07, -.07, hh - .108, .07, .07, hh - .10).tube('steel', [(-.1, 0, 1.6), (.1, 0, 1.6)], .008, 6)
    h.state = 'TEMPORARY'
    for y in (10.15, 11.15, 12.15): h.put('IfcMember', 'Steel prop', l, f'prop/{hh:.2f}', prop, x=6.75, y=y, ptype='POST')
    h.put('IfcMember', 'Spreader over the props', l, 'spreader', lambda: Kit().soft('wood-a', -.075, 0, -.10, .075, 2.6, -.002, .006, 'y'), x=6.75, y=9.85, z=hh, ptype='MEMBER'); h.state = 'EXISTING'
    s = h.m.space(f'Box room {l.Name.lower()}', 'Box room beside the landing (before)', l, 1.9 * 5.2, hh); h.m.pset('IFCVO_RoomState', [s], {'State': 'BEFORE', 'Use': 'Storage'}, s.Name)


def finish_lift(h, lv, UP, HG, HS):
    m, w = h.m, h.works; rise = HG + (UP - 1) * HS; speed = 1.0
    cabin = next(e for e in m.everything if e.Name.startswith('Lift cabin'))
    E = m.E; w.own[cabin] = {'CapacityPeople': E('IfcCountMeasure', 6), 'CapacityWeight': E('IfcMassMeasure', 450.0), 'FireExit': E('IfcBoolean', False)}
    size = {'ClearWidth': 1.04, 'ClearDepth': 1.34, 'ClearHeight': 2.15}
    m.pset('Pset_TransportElementElevator', [cabin], {**{k: E('IfcPositiveLengthMeasure', v) for k, v in size.items()}, 'FireFightingLift': False}, 'cabin')
    m.pset('IFCVO_LiftTravel', [cabin], {'DataStatus': 'DEMO', 'Stops': len(lv), 'Rise_m': round(rise, 2), 'Speed_m_per_s': speed, 'EndToEnd_s': round(rise / speed + 2), 'Notice': 'Demo values, not those of a product or of a rule'}, 'cabin')
    counts = w.close()
    totals = {'SlabCut_m2': round(w.total('DEMOLISH', 'NetArea', 'IfcSlab'), 2), 'SlabRubble_m3': round(w.total('DEMOLISH', 'NetVolume', 'IfcSlab'), 2), 'WallRubble_m3': round(w.total('DEMOLISH', 'NetVolume', 'IfcWall'), 2), 'ShaftWalls_m2': round(w.total('NEW', 'NetSideArea', 'IfcWall'), 2), 'Stops': len(lv)}
    m.pset('IFCVO_RenovationTotals', [m.facility], {**totals, 'Notice': 'Added up from the quantities of the elements; rubble as it stands, before it swells in the skip'}, 'totals')
    h.write('eixample-house-new-lift.ifc'); print(counts, totals, sep='\n')
    from renovation_scenes import house_scenes
    house_scenes(w, totals)


# ── Tokyo ─────────────────────────────────────────────────────────────────────


def sliding(w, h, blind=0, n=2):
    """The aluminium sliding doors to a balcony, half of them behind a curtain."""
    return H.window(w, h, 'alu', 0, n, None, .06, curtain=blind, box=False, door=True)


def kitchen_window():
    """The small window to the gallery, behind its bars."""
    k = H.window(1.1, .95, 'alu', 0, 2, 'concrete-cap', .08, curtain='net', box=False)
    for i in range(10): x = .05 + i * .111; k.box('alu', x - .008, -.05, .04, x + .008, -.03, .93, 'btn')
    for z in (.06, .88): k.box('alu', 0, -.055, z, 1.1, -.025, z + .03)
    return k


def meter_box():
    """Pipes and meters of one home in a steel cupboard beside its door, its water heater over it."""
    k = Kit().box('plate-2', -.32, -.02, .05, .32, 0, 1.15, 'nb').box('groove', -.002, -.0208, .08, .002, -.02, 1.12, 'n')
    for j in range(6): k.box('groove', -.24, -.0208, .95 + j * .025, .24, -.02, .962 + j * .025, 'n')
    k.box('car-glass', -.2, -.022, .55, -.08, -.02, .67, 'n').soft('plate', -.2, -.2, 1.35, .2, 0, 1.95, .02, 'z').box('groove', -.12, -.2008, 1.8, .12, -.2, 1.88, 'n')
    for x in (-.1, 0, .1): k.tube('galva', [(x, -.08, 1.35), (x, -.08, 1.15)], .014, 6)
    return k


def laundry_pole(n):
    """Two hangers from the soffit, a pole, and what dries on it: a futon over the rail on some."""
    r = random.Random(60 + n); k = Kit()
    for x in (.3, 2.6): k.tube('alu', [(x, 0, 0), (x, 0, -.55), (x, -.3, -.55)], .012, 6)
    k.tube('alu', [(.1, -.22, -.53), (2.8, -.22, -.53)], .016, 8)
    if n % 4 != 3: H.cloth(k, r, .4, 2.5, (-.22,), -.53)
    if n % 3 == 0:                                         # the futon, folded over the rail in the sun
        x = r.uniform(.4, 1.6); m = ('cloth-a', 'cloth-b', 'cloth-d')[n % 3]; k.soft(m, x, -.93, -2.25, x + 1.0, -.86, -1.52, .03, 'x').soft(m, x, -.93, -1.55, x + 1.0, -.72, -1.48, .03, 'x').soft(m, x, -.79, -2.0, x + 1.0, -.72, -1.52, .03, 'x')
    return k


def gallery():
    place, yaw = plot(35.7885, 139.659, (-175.08, -30.69), (-98.57, -48.2)); yaw += .004
    W, D, HG, HS, UP = 77.9, 10.05, 2.95, 2.8, 10
    h = House('housing-gallery', 'Housing block with open galleries (demo)', place, yaw, GROUND['gallery'], GALLERY, 'Takashimadaira, Tokyo', 54, W, D, 23, ('EPSG:32654', 'WGS 84 / UTM zone 54N', 'WGS84')); m, r = h.m, h.r
    N, BAY, X0 = 11, 6.07, 5.6; F, G = 1.3, 8.6; heights = [HG] + [HS] * UP; ztop = HG + UP * HS
    lv = [m.storey('Floor 1', 0.0)] + [m.storey(f'Floor {i + 1}', HG + (i - 1) * HS) for i in range(1, UP + 1)]; roof = m.storey('Roof', ztop); XE = X0 + N * BAY
    SW, SE = (2.42, G - .02, PI), (W - .22, G - .02, PI); mid = lambda ox: (ox - 2.2, G - 1.12 - 1.96 - 1.1, ox, G - 1.12)
    lift = (4.05, G - .16); lh = (3.15, 6.35, 4.95, 8.3)
    paints = ('concrete-paint', 'concrete-paint-3', 'concrete-paint', 'concrete-paint-2')
    for i, l in enumerate(lv + [roof]):
        ho = [mid(SW[0]), mid(SE[0]), lh] if i else [lh]; h.put('IfcSlab', 'Roof slab' if l is roof else 'Floor slab', l, plate(Kit(), 'screed', 'ceil', 'concrete-cap', .02, 0, W - .02, D, -.22, -.006, ho), ptype='ROOF' if l is roof else 'FLOOR', props={'Thickness_m': .22})
    num = 0
    for i, l in enumerate(lv):
        hh = heights[i] - .22; k = Kit(); homes = range(N) if i else range(2, N)
        # ── South: sliding doors under a beam, balconies divided by boards that can be broken through ──
        ho = []
        for b in range(N): x = X0 + b * BAY; ho += [(round(x + .35, 2), .06, round(x + 2.95, 2), 2.06), (round(x + 3.45, 2), .06, round(x + 5.75, 2), 2.06)]
        if i == 0: ho[:4] = [(X0 + .4, 0, X0 + 5.7, 2.3), (X0 + BAY + .5, .9, X0 + BAY + 5.5, 2.2)]
        ho += [(1.2, .9, 3.2, 2.0)] + ([(XE + 1.2, .9, XE + 3.2, 2.0)])
        wall(k, None, 'plaster-in', 'concrete-paint', 0, W, 0, hh, .18, ho, F); clad(k, paints, 0, W, 0, hh, 3.0, 1.4, ho, F, .006, 0, i); h.put('IfcWall', 'South wall', l, k, ptype='SOLIDWALL', mat='concrete-paint')
        for a, c, b, d in ho:
            w = round(b - a, 2); cur = r.choice(('sides', 'net', 'net', 'none')); n = 4 if w > 3 else 2; h.put('IfcWindow', 'Sliding doors' if c < .5 else 'Window', l, f'slide/{w}/{round(d - c, 2)}/{cur}', lambda: sliding(w, round(d - c, 2), cur, n), x=a, y=F, z=c, ptype='WINDOW')
        for b in homes:
            x = X0 + b * BAY; no = f'{i + 1}{b + 1:02d}' if i else f'1{b + 1:02d}'
            if i:
                h.put('IfcRailing', 'Balcony front', l, 'jpg', lambda: H.guard(BAY - .16, 1.12, 'jp'), x=x + .08, y=0, ptype='GUARDRAIL')
                n = r.randint(0, 11); h.put('IfcFurniture', 'Washing', l, f'pole/{n}', lambda: laundry_pole(n), x=x + 3.0 * (n % 2) + .1, y=F - .15, z=hh, ptype='NOTDEFINED') if r.random() < .8 else None
            h.put('IfcUnitaryEquipment', 'Outdoor unit', l, 'split', H.split_unit, x=x + 3.2 + (r.random() < .5) * 2.35, y=F - .34, z=.0, ptype='SPLITSYSTEM')
            if r.random() < .35: n = r.randint(0, 3); h.put('IfcFurniture', 'Pots on the balcony', l, f'jpots/{n}', lambda: Kit().merge(H.pot(n)).merge(H.pot((n + 1) % 4), .32, .05, 0, 1), x=x + .55, y=.45, ptype='NOTDEFINED')
        fins = Kit(); boards = Kit()
        for b in range(N + 1):
            x = X0 + b * BAY; major = b % 2 == 0 or b == N
            if major: fins.box('concrete-paint-3', x - .08, 0, 0, x + .08, F, hh, 'bt')
            elif i or b > 1: boards.box('frost', x - .012, .16, .1, x + .012, F - .02, min(hh, 2.1)).box('alu', x - .02, .12, .05, x + .02, .16, 2.15).box('alu', x - .02, .12, 2.1, x + .02, F, 2.15).box('sign-y', x - .013, .5, 1.2, x + .013, .8, 1.3, 'nstb')
        for a, b in ((.03, .16), (X0 - .08, X0 + .08), (XE + 2.6, XE + 2.76), (W - .16, W - .03)): fins.box('concrete-paint-3', a, 0, 0, b, F, hh, 'bt')
        h.put('IfcWall', 'Fins between balconies', l, fins, ptype='SHEAR'); h.put('IfcPlate', 'Boards between balconies, to break through', l, boards, ptype='SHEET', mat='frost') if boards.m else None
        if i:
            for a, L, key in ((.16, X0 - .24, 'a'), (XE + .08, 2.52, 'b'), (XE + 2.76, W - .16 - XE - 2.76, 'c')): h.put('IfcRailing', 'Balcony front', l, 'jpg' + key, lambda: H.guard(L, 1.12, 'solid'), x=a, y=0, ptype='GUARDRAIL')
        # ── North: the gallery, a door, a barred window and a meter cupboard for each home ──
        k = Kit(); ho = []
        for b in range(N): x = X0 + b * BAY; ho += [(round(x + .75, 3), 0, round(x + 1.72, 3), 2.12), (round(x + 3.6, 2), 1.0, round(x + 4.7, 2), 1.95)]
        if i == 0: ho[:4] = [(X0 + 1.6, 0, X0 + 3.6, 2.3), (X0 + BAY + 2.55, 0, X0 + BAY + 3.52, 2.12)]
        wall(k, 'plaster-in', None, 'concrete-paint', X0, XE, 0, hh, .15, ho, G - .15, ends=False); q = clad(Kit(), paints, W - XE, W - X0, 0, hh, 1.52, 1.4, [(W - c, b0, W - a, d) for a, b0, c, d in ho], 0, .006, 0, i + 5); k.merge(q, W, G, 0, PI); h.put('IfcWall', 'Wall of the gallery', l, k, ptype='SOLIDWALL', mat='concrete-paint')
        for b in homes:
            x = X0 + b * BAY; no = f'{i + 1}{b + 1:02d}'; dc = x + 1.235; mt = ('door-jp', 'door-jp-2')[(i // 3) % 2]
            h.put('IfcDoor', f'Door of home {no}', l, f'jdoor/{mt}', lambda: H.door(.83, 2.05, mt, frame='alu', style='lines', t=.15), x=dc, y=G, yaw=PI, ptype='DOOR'); h.put('IfcFurniture', f'Number and bell {no}', l, f'jn/{no}', lambda: H.door_plate(no, 'plate'), x=dc - .4825, y=G, yaw=PI, ptype='NOTDEFINED')
            h.put('IfcWindow', 'Kitchen window', l, 'kwin', kitchen_window, x=x + 4.7, y=G, z=1.0, yaw=PI, ptype='WINDOW'); h.put('IfcFlowMeter', 'Meters and water heater', l, 'meter', meter_box, x=x + 5.4, y=G, yaw=PI, ptype='WATERMETER')
            t = r.random()
            if t < .16: c = ('paint-a', 'paint-b', 'steel-dark')[(i + b) % 3]; h.put('IfcFurniture', 'Bicycle', l, 'bike/' + c, lambda: H.bicycle(c), x=x + 3.1, y=G + .28, ptype='NOTDEFINED')
            elif t < .42: n = r.randint(0, 3); h.put('IfcFurniture', 'Pots in the gallery', l, f'jpots/{n}', lambda: Kit().merge(H.pot(n)).merge(H.pot((n + 1) % 4), .32, .05, 0, 1), x=x + 2.3, y=G + .2, ptype='NOTDEFINED')
            elif t < .52: h.put('IfcFurniture', 'Umbrellas', l, 'umbrellas', lambda: Kit().tube('steel', [(.12 * math.cos(q * PI / 6), .12 * math.sin(q * PI / 6), .45) for q in range(13)], .008, 5).lathe('steel', [(.12, 0), (.12, .03)], 14, cap='b').tube('paint-a', [(.05, 0, .02), (.12, .02, .82)], .022, 6).tube('steel-dark', [(-.05, .03, .02), (-.1, -.04, .85)], .02, 6), x=x + 2.0, y=G + .18, ptype='NOTDEFINED')
            if b % 2 == 0: h.put('IfcLightFixture', 'Gallery lamp', l, 'glamp', lambda: Kit().soft('plate', -.3, -.05, -.07, .3, .05, 0, .015, 'x').box('light', -.28, -.04, -.0715, .28, .04, -.07, 't'), x=x + 2.4, y=G + .7, z=hh, ptype='DIRECTIONSOURCE')
            jp = (b + i) % 3 != 0; h.flat(l, no, X0 + b * BAY + BAY - .09, G - .15, round(BAY - .18, 2), round(G - .15 - F - .18, 2), PI, 2 if jp else 1, True, r.randint(0, 3), jp=jp, corner=True, floor_mats=('oak-a', 'oak-b', 'oak-c'))
        sep = Kit()
        for b in range(N + 1):
            if i or b not in (1,): wall_y(sep, 'plaster-in', 'plaster-in', None, F + .18, G - .15, 0, hh, .18, x=X0 + b * BAY - .09)
        h.put('IfcWall', 'Walls between homes', l, sep, ptype='SHEAR')
        fl = floor(Kit(), ('vinyl-1', 'vinyl-2', 'vinyl-1'), .1, G + .02, W - .1, D - .35, 1.82, 1.1, .003, [mid(SW[0]), mid(SE[0])], .004).box('concrete-cap', .1, D - .33, -.004, W - .1, D - .15, .0, 'b')
        for j in range(5): fl.box('groove', 8 + j * 15, D - .3, 0, 8.25 + j * 15, D - .18, .002, 'b')
        floor(fl, ('vinyl-1', 'vinyl-2'), .1, G - 1.12, X0 - .1, G + .02, 1.82, 1.1, .003); floor(fl, ('vinyl-1', 'vinyl-2'), XE + .1, G - 1.12, W - .1, G + .02, 1.82, 1.1, .003); h.put('IfcCovering', 'Floor sheet of the gallery', l, fl, ptype='FLOORING')
        if i:
            for x0, L, key in ((.14, 3 * BAY + X0 - .14, 'g1'), (X0 + 3 * BAY, 4 * BAY, 'g2'), (X0 + 7 * BAY, W - .14 - X0 - 7 * BAY, 'g3')): h.put('IfcRailing', 'Gallery parapet', l, key, lambda: gallery_guard(L), x=x0 + L, y=D, yaw=PI, ptype='GUARDRAIL')
        # ── The two ends: stairs open to the air, the lift hall ──
        ends = Kit()
        for x, s in ((0, -1), (W, 1)):
            loc = [(.0 + 5.0, 1.12, 7.6, hh - .12)] if i else [(5.0, 1.12, 7.6, hh - .12)]
            loc = loc if s > 0 else [(D - c, b, D - a, d) for a, b, c, d in loc]; q = wall(Kit(), None, 'concrete-paint', 'concrete-paint', 0, D, 0, hh + .22, .14, loc, .0); clad(q, ('accent', 'accent-2', 'accent'), 0, D, 0, hh + .22, 1.68, 1.4, loc, 0, .006, 0, i)
            for a, b, c, d in loc: q.tube('alu', [(a, .07, b + .12), (c, .07, b + .12)], .022, 8)
            ends.merge(q, x, 0 if s > 0 else D, 0, PI / 2 * s)
        h.put('IfcWall', 'End walls', l, ends, ptype='SHEAR', mat='accent')
        c = Kit(); wall_y(c, 'concrete-paint', 'concrete-paint', None, F + .18, G - 1.12, 0, hh, .15, x=2.45); wall_y(c, 'concrete-paint', 'concrete-paint', None, 6.2, G - .02, 0, hh, .15, x=3.0); wall_y(c, 'concrete-paint', 'plaster-in', None, F + .18, G, 0, hh, .15, x=X0 - .15) if i else None
        wall(c, 'plaster-in', 'concrete-paint', 'steel', 3.0, X0, 0, hh, .15, [(lift[0] - .57, 0, lift[0] + .57, 2.22)], G - .17, ends=False); wall_y(c, 'plaster-in', 'concrete', None, 6.2, G - .17, 0, hh, .15, x=4.98)
        for x in (.14, XE + 2.95): wall(c, 'concrete-paint', 'concrete-paint', None, x, x + 2.3, 0, hh, .12, y=G - 4.32)
        wall(c, 'plaster-in', 'concrete', None, 3.0, X0 - .15, 0, hh, .15, y=6.05); wall_y(c, 'plaster-in', 'concrete-paint', 'alu', F + .18, G, 0, hh, .15, [(7.65, 0, 8.45, 2.1)], XE + 2.72)
        h.put('IfcWall', 'Walls of stairs and lift', l, c, ptype='SHEAR', mat='concrete-paint'); h.put('IfcDoor', 'Door of the storage room', l, 'door/store', lambda: H.door(.7, 2.0, 'door-steel', style='lines', frame='steel-dark', t=.1), x=XE + 2.87, y=8.05, yaw=PI / 2, ptype='DOOR')
        h.put('IfcFurniture', 'Floor number', l, f'jf/{i}', lambda: H.floor_number(f'{i + 1}' + '階', .42), x=2.98, y=G - .55, z=1.35, yaw=-PI / 2, ptype='NOTDEFINED'); h.put('IfcFurniture', 'Floor number', l, f'jf/{i}', None, x=XE + 2.88 - .17, y=G - .5, z=1.5, yaw=-PI / 2, ptype='NOTDEFINED')
        for x, w in ((2.2, 'exit'), (XE - 2, 'exit-l'), (X0 + 5 * BAY, 'exit')): h.fit(l, w, x, G, PI, 2.24)
        for x in (X0 + .3, X0 + 5 * BAY + 2.6, XE - 2.6 + 2.0): h.fit(l, 'ext', x, G, PI)
        h.put('IfcFireSuppressionTerminal', 'Alarm and dry riser', l, 'fit/riser', H.dry_riser, x=5.3, y=G, yaw=PI, ptype='FIREHYDRANT'); h.fit(l, 'lamp', 1.3, G - .5, z=hh); h.fit(l, 'lamp', W - 1.3, G - .5, z=hh)
        m.space(f'Gallery {i + 1}', 'Open gallery', l, (W - .3) * (D - G - .14), hh)
    ST = dict(land=1.1, w=.98, gap=.24, going=.28, steps={HG: 16, HS: 16}, tread='concrete-cap', riser='concrete-paint-2', rail='alu')
    h.stair(lv, heights, SW, name='West stair', **ST); h.stair(lv, heights, SE, name='East stair', **ST)
    h.lift(lv, [str(i + 1) for i in range(UP + 1)], lift[0], lift[1] + .14, PI, -1.2, ztop + 1.5, 0)
    # ── Ground floor: entrance hall, caretaker, letterboxes, bicycles outside ──
    l = lv[0]; hh = HG - .22; x = X0
    h.put('IfcDoor', 'Entrance doors', l, 'jentry', lambda: H.window(2.0, 2.3, 'steel-dark', 0, 2, None, .05, box=False, door=True), x=x + 3.6, y=G, yaw=PI, ptype='DOOR'); h.put('IfcRoof', 'Canopy of the entrance', l, 'jcanopy', lambda: H.canopy(3.4, 1.6, 'concrete-paint'), x=x + 2.6, y=D, z=2.42, yaw=PI, ptype='SHED_ROOF')
    h.put('IfcCovering', 'Floor of the entrance hall', l, common_floor(x + .1, F + .2, x + BAY - .1, G - .16, (), .3, seed=4), ptype='FLOORING'); h.put('IfcFurniture', 'Letterboxes', l, 'jletters', lambda: H.letterboxes(12, 10, .22, .125), x=x + .1, y=5.4, yaw=PI / 2, ptype='NOTDEFINED'); h.put('IfcFurniture', 'Parcel lockers', l, 'parcels', lambda: H.parcel_lockers(4), x=x + BAY - .1, y=6.2, yaw=-PI / 2, ptype='NOTDEFINED')
    h.fit(l, 'board', x + .1, 7.6, PI / 2); h.fit(l, 'bench', x + 4.9, F + .8, PI); [h.fit(l, 'line', x + 2.4, y, z=hh) for y in (2.6, 4.8, 7.0)]
    w0 = Kit(); wall_y(w0, 'plaster-in', 'plaster-in', None, F + .18, G - .15, 0, hh, .15, x=x + BAY - .07); wall_y(w0, 'plaster-in', 'plaster-in', None, F + .18, G - .15, 0, hh, .15, x=x - .1); h.put('IfcWall', 'Walls of the entrance hall', l, w0, ptype='PARTITIONING')
    h.put('IfcDoor', 'Door of the caretaker', l, 'jdoor/door-jp', lambda: H.door(.83, 2.05, 'door-jp', frame='alu', style='lines', t=.15), x=x + BAY + 3.035, y=G, yaw=PI, ptype='DOOR'); h.put('IfcFurniture', 'Sign of the caretaker', l, 'kanri', lambda: Kit().soft('plate', -.3, -.012, 0, .3, 0, .2, .01, 'y').text('ink', '管理室', .1, 0, -.0125, .05), x=x + BAY + 3.035, y=G, z=2.2, yaw=PI, ptype='NOTDEFINED')
    for n, long, ar in (('Entrance hall', 'Entrance hall with letterboxes', 41), ('Caretaker', 'Room of the caretaker', 40)): m.space(n, long, l, ar, hh)
    k = Kit()                                              # a low step of concrete all round, and a ramp at the entrance
    k.box('concrete-cap', -.0, D, -.5, W, D + .9, -.02).box('concrete', -.15, -.9, -.5, W + .15, 0, -.1); k.prism('concrete-2', [(D + .9, -.02), (D + 2.4, -.17), (D + 2.4, -.5), (D + .9, -.5)], 'x', x + 1.2, x + 4.0); h.put('IfcSlab', 'Apron round the block', l, k, ptype='PAVING', mat='concrete-cap')
    for j in range(3): h.put('IfcFurniture', 'Bicycle stands', l, 'rack', H.bike_rack, x=X0 + 2.4 * BAY + j * 4.0, y=D + 2.6, z=-.15, ptype='NOTDEFINED')
    for j in range(14):
        if j % 5 != 3: c = ('paint-a', 'paint-b', 'steel-dark', 'plate-2')[j % 4]; h.put('IfcFurniture', 'Bicycle', l, 'bike/' + c, lambda: H.bicycle(c), x=X0 + 2.4 * BAY + .12 + (j % 5) * .75 + (j // 5) * 4.0, y=D + 2.65, z=-.15, yaw=PI / 2, ptype='NOTDEFINED')
    k = Kit(); xa = X0 + 2.4 * BAY - .5                      # their roof
    for j in range(5): xx = xa + j * 3.0; k.tube('galva', [(xx, D + 3.9, -.4), (xx, D + 3.9, 2.0), (xx, D + 3.4, 2.35), (xx, D + 1.6, 2.2)], .035, 8)
    for j in range(12): t0 = j / 12; t1 = (j + 1) / 12; f = lambda t: (D + 1.5 + 2.6 * t, 2.24 + .2 * math.sin(PI * (.25 + .75 * t))); (y0, z0), (y1, z1) = f(t0), f(t1); k['frost'].face((xa - .2, y0, z0), (xa + 12.2, y0, z0), (xa + 12.2, y1, z1), (xa - .2, y1, z1)); k['frost'].face((xa - .2, y1, z1 - .01), (xa + 12.2, y1, z1 - .01), (xa + 12.2, y0, z0 - .01), (xa - .2, y0, z0 - .01))
    h.put('IfcRoof', 'Bicycle shelter', l, k, ptype='SHED_ROOF', mat='frost')
    # ── Roof ──
    k = floor(Kit(), ('concrete-2', 'concrete', 'concrete-2'), .2, .2, W - .2, D - .2, 3.0, 2.4, .002, [mid(SW[0]), mid(SE[0])], .03); h.put('IfcCovering', 'Roof sheet', roof, k, ptype='ROOFING')
    k = Kit()
    for L, x, y, yw in ((W, 0, 0, 0), (W, W, D, PI), (D, W, 0, PI / 2), (D, 0, D, -PI / 2)): q = wall(Kit(), 'concrete-paint', 'concrete-paint', None, 0, L, 0, .6, .16); q.box('concrete-cap', -.02, -.02, .6, L + .02, .18, .64); q.tube('alu', [(0, .08, 1.12), (L, .08, 1.12)], .02, 6).tube('alu', [(0, .08, .88), (L, .08, .88)], .012, 5); [q.tube('alu', [(.1 + j * (L - .2) / round(L / 2), .08, .64), (.1 + j * (L - .2) / round(L / 2), .08, 1.12)], .014, 5) for j in range(round(L / 2) + 1)]; k.merge(q, x, y, 0, yw)
    h.put('IfcWall', 'Parapet with rail', roof, k, ptype='PARAPET', mat='concrete-paint')
    for ox in (SW[0], SE[0]): stair_head(h, roof, ox - 2.35, G - 4.4, ox + .12, G + .02, ('n', 1.7), 2.5, ('concrete-paint', 'concrete-paint-3', 'concrete-paint-2'))
    h.put('IfcWall', 'Lift machine room', roof, clad(Kit().box('concrete-paint', 2.95, 5.9, 0, 5.4, 8.6, 3.2, 'b').box('concrete-cap', 2.85, 5.8, 3.2, 5.5, 8.7, 3.3), ('concrete-paint', 'concrete-paint-3'), 2.95, 5.4, 0, 3.2, 1.2, 1.0, (), 5.895, .01), ptype='SHEAR', mat='concrete-paint')
    k = Kit(); k.soft('frost', 0, 0, .9, 4.2, 2.4, 2.9, .04, 'z')     # water tank in panels
    for a in range(1, 4): k.box('alu', a * 1.05 - .02, -.03, .9, a * 1.05 + .02, 2.43, 2.92)
    k.box('alu', -.03, -.03, 1.88, 4.23, 2.43, 1.94)
    for x in (.2, 2.1, 4.0):
        for y in (.2, 2.2): k.box('concrete', x - .15, y - .15, 0, x + .15, y + .15, .9, 'b')
    for z in range(9): k.tube('alu', [(4.3, 1.0, .3 + z * .3), (4.3, 1.4, .3 + z * .3)], .01, 5)
    for y in (1.0, 1.4): k.tube('alu', [(4.3, y, 0), (4.3, y, 3.5), (4.0, y, 3.5)], .018, 6)
    h.put('IfcTank', 'Water tank', roof, k, x=24.0, y=4.2, ptype='STORAGE', mat='frost')
    for j in range(8): h.put('IfcSolarDevice', 'Solar modules', roof, 'pv4', lambda: H.solar_table(4), x=33.0 + (j % 4) * 5.0, y=2.0 + (j // 4) * 3.2, ptype='SOLARPANEL')
    for j in range(N): h.put('IfcChimney', 'Vent stack', roof, 'jvent', lambda: Kit().box('concrete-paint', -.4, -.3, 0, .4, .3, .5, 'b').lathe('galva', [(.1, .5), (.1, .75), (.17, .75), (.17, .85), (0, .95)], 12, -.18).lathe('galva', [(.1, .5), (.1, .75), (.17, .75), (.17, .85), (0, .95)], 12, .2), x=X0 + (j + .9) * BAY, y=8.9, ptype='NOTDEFINED')
    h.put('IfcAudioVisualAppliance', 'Aerial', roof, 'aerial', H.aerial, x=20.0, y=5.0, ptype='NOTDEFINED')
    for s, x in ((-1, -.012), (1, W + .012)): h.put('IfcFurniture', 'Number of the block', lv[-2], 'block-number', lambda: Kit().text('plate', '3', 2.6, 0, 0, 0), x=x, y=3.0 if s > 0 else 3.0, z=.4, yaw=PI / 2 * s, ptype='NOTDEFINED')
    h.write('gallery-block-tokyo.ifc')


def gallery_guard(L):
    """Parapet of the gallery in bays of a concrete panel and one of bars, a rail along its top."""
    k = Kit(); n = round(L / 1.52); w = L / n; k.box('concrete-cap', 0, -.02, -.22, L, .16, .06)
    for i in range(n):
        a, b = i * w, (i + 1) * w
        if i % 4 == 3:
            for j in range(12): x = a + .06 + j * (b - a - .12) / 11; k.box('alu', x - .009, .055, .06, x + .009, .085, 1.12, 'bt')
        else: k.box(('concrete-paint', 'concrete-paint-3', 'concrete-paint-2')[i % 3], a + .012, .0, .1, b - .012, .12, 1.08); k.box('alu', a - .02, .03, .06, a + .02, .1, 1.14, 'b')
    return k.soft('alu', 0, .02, 1.14, L, .1, 1.19, .015, 'x')
