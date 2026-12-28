#!/usr/bin/env python3
"""A stepped house on a steep slope in Vallvidrera, Barcelona, with its digging and its filling, as IFC4X3.

    python scripts/samples/build-hillside-house.py [out folder] [stage]     (needs ifcopenshell >= 0.8, shapely)

Two files, on the same place and never the same soil twice:

    hillside-excavation.ifc   the ground in its two layers and each cut, joined to the layer it is
                              taken from, with its volume in the ground and in the lorry
    hillside-house.ifc        the finished thing: house, walls, drain, garden, the fills with their
                              volumes, and the ground that stays, which carries no quantities
    hillside-volumes.csv      the same volumes as a table

`stage` (float, slope, raise, dig, step, lift, hole, walls, fill) writes one picture of the way there instead.

WHAT IS REAL: the heights of the ground, read from the map (hillside-ground.json: relief of
the Institut Cartogràfic i Geològic de Catalunya, CC BY 4.0). WHAT IS INVENTED: everything
else. No house stands there and none is planned; walls and slopes are usual sizes, NOT
CALCULATED, and nothing here is advice about a real hillside.

Frame: x along the road, y uphill, z = 0 at the upper floor. Same input, same bytes.
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import earthworks_kit as W
import hillside_kit as K
import housing_garden as G_
import housing_house
import housing_kit as H
from hillside_kit import PI, panel, dressed, stone_wall
from mesh_kit import Kit

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../../public/models/hillside-house')
STAGE = sys.argv[2] if len(sys.argv) > 2 else ''
ground = W.Ground(os.path.join(HERE, 'hillside-ground.json'))
_place = json.load(open(os.path.join(HERE, 'hillside-ground.json')))
LAT, LON, YAW, Z0 = _place['lat'], _place['lon'], _place['yaw'], _place['z0']
NOTE = 'Demo, not a project and not a survey. The ground is the real relief of this hillside as the map draws it; the house, its walls and its excavation are invented. Nobody plans them, and the walls are not calculated.'
housing_house.NOTE = NOTE

# How soil changes its volume. US Army, FM 5-434 Earthmoving Operations (2000), table 1-1, loam (common earth).
LOOSE, COMPACT = 1.25, 0.90
def swell(mat): return 1.17 if mat.startswith('gravel') else LOOSE / COMPACT          # loose for each cubic metre compacted

MORE = {
    **G_.GARDEN,
    'turf': ('Grass of the hillside', 'Plant', (.36, .40, .21), 0), 'soil-top': ('Topsoil', 'Soil', (.30, .22, .15), 0), 'soil': ('Weathered slate and clay', 'Soil', (.52, .39, .26), 0), 'soil-2': ('Weathered slate, dug face', 'Soil', (.58, .43, .29), 0),
    'fill': ('Soil put back', 'Soil', (.45, .34, .23), 0), 'gravel-d': ('Drainage gravel', 'Stone', (.62, .61, .58), 0), 'gravel-b': ('Gravel bed', 'Stone', (.55, .54, .51), 0),
    'red': ('Soil taken out', 'Soil', (.80, .25, .16), 0), 'blue': ('Soil put back, marked', 'Soil', (.16, .42, .72), 0), 'blue-2': ('Drainage gravel, marked', 'Stone', (.42, .66, .86), 0), 'blue-3': ('Topsoil, marked', 'Soil', (.30, .58, .52), 0),
    'cane-1': ('Cane', 'Wood', (.76, .64, .42), 0), 'cane-2': ('Cane, light', 'Wood', (.82, .71, .50), 0), 'cane-3': ('Cane, dark', 'Wood', (.68, .55, .35), 0),
    'nothing': ('Nothing', 'Air', (1, 1, 1), 1.0), 'red-glass': ('Soil taken out, seen through', 'Soil', (.80, .25, .16), .55), 'line': ('Contour line', 'Paint', (.96, .94, .86), 0), 'line-5': ('Contour line, every five metres', 'Paint', (1.0, .80, .25), 0), 'mark': ('Mark', 'Paint', (.86, .16, .12), 0),
    'lime': ('Lime render', 'Render', (.90, .87, .79), 0), 'stone-a': ('Local slate, brown', 'Stone', (.56, .47, .37), 0), 'stone-b': ('Local slate, grey', 'Stone', (.49, .45, .39), 0), 'stone-c': ('Local slate, ochre', 'Stone', (.64, .54, .41), 0), 'stone-d': ('Local slate, dark', 'Stone', (.43, .37, .31), 0), 'mortar': ('Lime mortar', 'Mortar', (.60, .55, .46), 0),
    'cope': ('Limestone coping', 'Stone', (.80, .75, .65), 0), 'step': ('Limestone step', 'Stone', (.76, .71, .61), 0), 'step-2': ('Limestone riser', 'Stone', (.66, .61, .52), 0),
    'tile-a': ('Curved clay tile', 'Ceramic', (.72, .42, .29), 0), 'tile-b2': ('Curved clay tile, light', 'Ceramic', (.79, .51, .36), 0), 'tile-c': ('Curved clay tile, burnt', 'Ceramic', (.61, .34, .24), 0), 'tile-d': ('Edge of the clay tile', 'Ceramic', (.52, .29, .21), 0),
    'timber': ('Larch', 'Wood', (.60, .42, .26), 0), 'timber-2': ('Larch, second tone', 'Wood', (.53, .36, .22), 0), 'timber-3': ('Larch, light', 'Wood', (.66, .48, .31), 0), 'roof-deck': ('Insulated roof deck', 'Wood', (.72, .64, .50), 0), 'win': ('Window frame, bronze', 'Aluminium', (.25, .21, .18), 0),
    'cotto-1': ('Clay paver', 'Ceramic', (.73, .50, .37), 0), 'cotto-2': ('Clay paver, light', 'Ceramic', (.78, .56, .43), 0), 'cotto-3': ('Clay paver, dark', 'Ceramic', (.67, .45, .33), 0), 'sett-1': ('Granite sett', 'Stone', (.60, .57, .52), 0), 'sett-2': ('Granite sett, light', 'Stone', (.66, .63, .57), 0), 'sett-3': ('Granite sett, warm', 'Stone', (.63, .56, .48), 0),
    'pipe': ('Drain pipe', 'PVC', (.78, .46, .18), 0), 'pipe-2': ('Holes of the drain pipe', 'PVC', (.20, .13, .08), 0), 'membrane': ('Studded membrane', 'HDPE', (.13, .13, .14), 0), 'textile': ('Filter cloth', 'Textile', (.86, .86, .82), 0), 'lamp-warm': ('Garden lamp', 'Light', (1.0, .88, .66), 0),
    'leaf-o': ('Olive leaves', 'Plant', (.47, .53, .38), 0), 'leaf-o2': ('Olive leaves, light', 'Plant', (.56, .61, .47), 0), 'leaf-c2': ('Olive leaves in shade', 'Plant', (.29, .34, .23), 0), 'leaf-y': ('Cypress', 'Plant', (.20, .32, .18), 0), 'leaf-y2': ('Cypress, light', 'Plant', (.26, .39, .22), 0), 'lavender': ('Lavender', 'Plant', (.50, .40, .68), 0), 'bougain': ('Bougainvillea', 'Plant', (.77, .20, .46), 0),
    'canvas': ('Canvas', 'Textile', (.90, .85, .74), 0), 'gres-1': ('Pool mosaic', 'Ceramic', (.36, .62, .68), 0), 'gres-2': ('Pool mosaic, light', 'Ceramic', (.45, .70, .74), 0), 'water': ('Pool water', 'Water', (.30, .62, .68), .55), 'mulch': ('Bark mulch', 'Wood', (.36, .27, .19), 0), 'grass-1': ('Lawn', 'Plant', (.37, .46, .22), 0), 'grass-2': ('Lawn, light', 'Plant', (.40, .49, .25), 0), 'grass-3': ('Lawn, dry', 'Plant', (.45, .48, .27), 0), 'leaf-d': ('Leaves, grey', 'Plant', (.46, .54, .42), 0), 'flower': ('Flowers', 'Plant', (.66, .30, .46), 0),
}

# ── The scheme: three floors 1.9 m apart, each four metres deep ───────────────
XW, XE = -5.2, 5.2                                          # outer faces of the house
A, B, C = 0.0, -1.9, -3.8                                   # floors
YA, YB, YC, YF = -9.5, -13.5, -17.5, -21.5                  # back of each floor, and the front
COURT = 3.3                                                 # where one arrives, on the roof of the upper floor
YW = -8.4                                                   # uphill face of the retaining wall; it is 0.30 thick
CX0, CX1, CY = -6.9, 10.8, -2.75                            # the arrival court, up to its garden wall
TX0, TX1, TY, T1 = -7.6, 8.8, -25.1, -3.85                  # terrace, and the wall that holds it
GY, T2 = -27.1, -5.6                                       # planted step under it
PX, PY, PL, PW, PD = 3.0, -24.45, 5.0, 2.2, 1.25            # pool
BLOCK = (-10.0, -31.0, 13.0, -1.0)                          # the piece of hillside in the files
DEEP = -14.0
OVER = .10                                                  # see excavation()
DOWN = 14.0                                                 # see model()
BRIDGE = (-1.6, .9)                                          # over the gap behind the house
SOIL = .25                                                  # topsoil


ROAD_Y, RAMP, STEPS = _place['road_y'], tuple(_place['ramp']), _place['steps']
_road = _place['road']                                       # heights of the edge of the road, a metre apart from x0
SIDE = [(14, .28, 1.0), (14, .28, 1.0), (15, .28, .3)]      # the steps beside the house: risers, going, landing
SX, SW, SY = CX0 + .1, 1.15, YW - .3                        # where they start, and their width


def road(x):
    a = max(0, min(len(_road['cm']) - 1.001, x - _road['x0'])); i = int(a); return (_road['cm'][i] * (1 - a + i) + _road['cm'][i + 1] * (a - i)) / 100


def side_line(y):
    """The ground under the steps beside the house, a straight fall from the court to the terrace."""
    return COURT - .4 + (y - SY) * (COURT - T1) / sum((n - 1) * g + max(g, d) for n, g, d in SIDE)


def garden():
    """Where the finished ground lies lower than the hillside did: the strip of the outside steps, the court, the way in."""
    f = (COURT - T1) / sum((n - 1) * g + max(g, d) for n, g, d in SIDE); strip = [(W.rect(CX0 - .3, TY + 1.6, XW, YW), (0.0, f, side_line(0)))]
    return [strip, W.pit(CX0, YW, CX1, CY + .35, COURT - .45), W.pit(STEPS - .1, CY + .35, STEPS + 1.5, ROAD_Y, COURT - .3), W.pit(RAMP[0] - .2, CY + .35, RAMP[1] + .2, ROAD_Y, COURT - .3)]


def dig(s):
    """Every cut in the order it is dug, each taking only what is still in the ground."""
    c = []
    def cut(name, pits, kind, host='rock', note=None): c.append((name, [q for p in pits for q in s.dig(p)], kind, host, note))
    cut('Cut for the arrival court and its way in', garden()[1:], 'CUT')
    cut('Cut for the steps beside the house', garden()[:1], 'CUT')
    cut('Excavation for the uphill wall', [W.pit(-6.6, YA, 6.6, -6.7, -.75, 1.0, 'wen')], 'BASE_EXCAVATION', note='Sides at 45 degrees while the wall is built')
    cut('Step for the upper floor', [W.pit(-5.8, YB, 5.8, YA, A - .5, 1.0, 'we')], 'STEPEXCAVATION')
    cut('Step for the middle floor', [W.pit(-5.8, YC, 5.8, YB, B - .5, 1.0, 'we'), W.pit(1.15, YB, 2.35, YB + 3.0, B - .5)], 'STEPEXCAVATION')
    cut('Step for the living floor', [W.pit(-5.8, YF, 5.8, YC, C - .5, 1.0, 'we'), W.pit(1.15, YC, 2.35, YC + 3.0, C - .5)], 'STEPEXCAVATION')
    cut('Trenches for the ends of the uphill wall', [W.pit(-7.3, -8.9, -6.6, -7.2, .6), W.pit(6.4, -8.9, 11.2, -7.2, .6)], 'TRENCH')
    cut('Trenches for the garden walls', [W.pit(TX0 - .5, TY - .75, TX1 + .5, TY + .1, -6.75), W.pit(TX0 - .5, GY - .75, TX1 + .5, GY + .1, -8.15)], 'TRENCH')
    cut('Cut for the pool', [W.pit(PX - .4, PY - .4, PX + PL + .4, PY + PW + .4, T1 - PD - .35)], 'EXCAVATION')
    return [q for q in c if W.volume(q[1]) > .3]


def put_back(s, before):
    f = []; R = W.rect
    def add(name, pieces, kind, mat='fill', note=None):
        if W.volume(pieces) > .05: f.append((name, pieces, kind, mat, note))
    slab = s.fill([R(XW, YB, XE, YA)], W.plane(A - .35)) + s.fill([R(XW, YC, XE, YB)], W.plane(B - .35)) + s.fill([R(XW, YF, XE, YC)], W.plane(C - .35)); add('Gravel bed under the floors', slab, 'SUBGRADEBED', 'gravel-b')
    s.fill([R(-6.6, -8.9, 6.6, -6.9)], W.plane(-.25)); s.fill([R(-7.1, -8.7, 11.0, -8.4)], W.plane(20)); s.fill([R(-7.1, -8.9, -6.6, -7.4)], W.plane(1.0)); s.fill([R(6.6, -8.9, 11.0, -7.4)], W.plane(1.0)); s.fill([R(XW, YF, XE, -8.7)], W.plane(20))          # concrete and rooms
    s.fill([R(TX0, TY - .35, TX1, TY)], W.plane(20)); s.fill([R(TX0, GY - .35, TX1, GY)], W.plane(20)); s.fill([R(PX - .2, PY - .2, PX + PL + .2, PY + PW + .2)], W.plane(T1))
    add('Drainage gravel behind the uphill wall', s.fill([R(-6.6, YW, 6.6, YW + .5)], W.plane(COURT - .75)), 'BACKFILL', 'gravel-d')
    add('Backfill behind the uphill wall', s.fill([R(-6.6, YW, 6.6, CY + .35)], W.plane(COURT - .45)), 'BACKFILL')
    add('Fill under the arrival court', s.fill([R(CX0, YW, -6.6, CY + .35), R(6.6, YW, CX1, CY + .35)], W.plane(COURT - .45)), 'EMBANKMENT')
    add('Fill under the terrace', s.fill([R(TX0, TY, TX1, YF)], W.plane(T1 - .25)), 'BACKFILL')
    add('Fill behind the lower garden wall', s.fill([R(TX0, GY, TX1, TY - .35)], W.plane(T2 - SOIL)), 'BACKFILL')
    s.fill([R(CX0, YW, CX1, CY + .35), R(STEPS - .1, CY + .35, STEPS + 1.5, ROAD_Y), R(RAMP[0] - .2, CY + .35, RAMP[1] + .2, ROAD_Y)], W.plane(20))                    # paving, steps and air over them
    before = before.copy()
    for q in garden(): before.dig(q)
    low = before.copy(); low.p = [(q, (p[0], p[1], p[2] - SOIL), t) for q, p, t in low.p]
    add('Backfill beside the house and the walls', s.back_to(low), 'BACKFILL')
    add('Topsoil put back', s.fill([R(TX0, GY, TX1, TY - .35)], W.plane(T2)) + s.back_to(before), 'SLOPEFILL', 'soil-top')
    return f


# ── The digging, once for every file ──────────────────────────────────────────
first = W.Surface(ground, *BLOCK)
now = first.copy()
AREA = [W.rect(-9.0, GY - 1.2, 11.8, -1.6)]
strip = now.strip(AREA, SOIL)
stripped = now.copy()
cuts = [('Topsoil stripped', strip, 'TOPSOILREMOVAL', 'top', 'Kept on the plot and put back')] + dig(now)
dug = now.copy()
fills = put_back(now, first)
total = lambda rows, *k: sum(W.volume(q[1]) for q in rows if not k or q[2] in k)


def model(key, title, facility='Stepped house', over=0.0):
    # The map takes the height of a file at its origin, and never sinks a file whose origin lies under the ground:
    # so the origin is DOWN metres downhill, where the upper floor stands just over it, and the site is moved back.
    at = (LAT - DOWN * math.cos(YAW) / 111132, LON + DOWN * math.sin(YAW) / (111320 * math.cos(math.radians(LAT))))
    h = housing_house.House(key, title, at, YAW, Z0 + over, MORE, 'Hillside plot, Vallvidrera (invented use)', 31, 10.4, 12.0, 7)
    m = h.m; m.facility.Name = facility; m.site.RefElevation = float(Z0 + over)
    m.zero.RelativePlacement = m.AX(0, DOWN, 0)
    m.f.by_type('IfcProjectedCRS')[0].VerticalDatum = None
    return h, m


def done(m, path, provenance):
    """Out with the colours nobody uses, then the file."""
    for k in [k for k, v in m.by_mat.items() if not v]: del m.by_mat[k]
    used = {m.material[k] for k in m.by_mat}
    for k, s in list(m.style.items()):
        if not any(i.is_a('IfcStyledItem') for i in m.f.get_inverse(s)): r = s.Styles[0]; c = r.SurfaceColour; m.f.remove(s); m.f.remove(r); m.f.remove(c)
    for k, q in m.material.items():
        if q not in used and not m.f.get_inverse(q): m.f.remove(q)
    m.write(path, provenance)


def qto(m, e, name, items):
    kind = {'Length': 'Length', 'Width': 'Length', 'Depth': 'Length', 'Height': 'Length', 'Area': 'Area', 'Volume': 'Volume'}
    rows = []
    for k, v in items.items(): t = next(kind[q] for q in ('Volume', 'Area', 'Length', 'Width', 'Depth', 'Height') if k.endswith(q)); rows.append(m.E('IfcQuantity' + t, k, None, None, round(float(v), 3)))
    q = m.E('IfcElementQuantity', m.gid(f'qto/{name}/{e.GlobalId}'), m.OH, name, None, None, rows); m.E('IfcRelDefinesByProperties', m.gid(f'rel/qto/{name}/{e.GlobalId}'), m.OH, None, None, [e], q)


def size(pieces):
    x = [p[0] for q in pieces for p in q[0]]; y = [p[1] for q in pieces for p in q[0]]; d = max(W.z_of(q[1], p) - W.z_of(q[2], p) for q in pieces for p in q[0])
    return max(x) - min(x), max(y) - min(y), d


def layers(m, elements, name, rows):
    """The build-up of a wall, a floor or a roof, from outside in, instead of one material."""
    for e in elements:
        for els in m.by_mat.values():
            if e in els: els.remove(e)
    s = m.E('IfcMaterialLayerSet', [m.E('IfcMaterialLayer', next((q for q in m.f.by_type('IfcMaterial') if q.Name == n), None) or m.E('IfcMaterial', n, None, c), t / 1000, None, n) for n, c, t in rows], name)
    m.E('IfcRelAssociatesMaterial', m.gid('layers/' + name), m.OH, None, None, elements, s)


# ── File one: the ground and the cuts ─────────────────────────────────────────────


def excavation(path, title='The hillside and what is dug out of it for a house'):
    # Its top is the hillside itself: ten centimetres higher, so that the grass of the map does not hide it.
    h, m = model('hillside-excavation', title, 'Excavation', OVER)
    under = first.copy(); under.p = [(q, (p[0], p[1], p[2] - SOIL), t) for q, p, t in first.p]
    lv = m.site
    top = m.add('IfcGeotechnicalStratum', 'Topsoil', lv, W.shell(Kit(), [(q, p, u[1], t) for (q, p, t), u in zip(first.p, under.p)], 'turf', 'soil-top'), mat='soil-top', ptype='SOLID', desc='First layer, 0.25 m (assumed)')
    rock = m.add('IfcGeotechnicalStratum', 'Weathered slate', lv, W.shell(Kit(), under.solid(DEEP), 'soil', 'soil'), mat='soil', ptype='SOLID', desc='All that lies under the topsoil, as one layer (assumed: no borehole was drilled)')
    qto(m, top, 'Qto_VolumetricStratumBaseQuantities', {'Area': W.plan_area(first.p), 'Volume': W.volume(first.p and [(q, p, u[1]) for (q, p, t), u in zip(first.p, under.p)]), 'PlanLength': BLOCK[2] - BLOCK[0], 'PlanWidth': BLOCK[3] - BLOCK[1]})
    m.pset('IFCVO_Ground', [top, rock], {'Source': 'Relief as the map draws it (ICGC, CC BY 4.0)', 'Layers': 'Assumed, no borehole', 'DepthOfTheBlock': 'Chosen for the drawing'})
    host = {'top': top, 'rock': rock}
    for name, pieces, kind, on, note in cuts:
        e = m.add('IfcEarthworksCut', name, lv, W.shell(Kit(), pieces, 'red', 'red'), mat='red', ptype=kind, desc=note)
        m.by_mat['red'].remove(e)                            # a hole has no material: the standard forbids it
        m.contained[lv].remove(e); m.E('IfcRelVoidsElement', m.gid('voids/' + name), m.OH, None, None, host[on], e)
        v = W.volume(pieces); L, Wd, D = size(pieces)
        qto(m, e, 'Qto_EarthworksCutBaseQuantities', {'Length': L, 'Width': Wd, 'Depth': D, 'UndisturbedVolume': v, 'LooseVolume': v * LOOSE})
        m.pset('IFCVO_Soil', [e], {'LooseFactor': LOOSE, 'FactorSource': 'US Army FM 5-434, table 1-1, loam', 'VolumeMeasured': 'Only what lies inside the ground'}, name)
    done(m, path, {'Relief': 'ICGC, Model d\'Elevacions del Terreny 5 m, CC BY 4.0, as the map draws it', 'Invented': 'The excavation and the house it is for', 'Slopes': 'Temporary sides at 45 degrees; not calculated', 'Height': f'The whole file stands {OVER:.2f} m over the ground, only to be seen over the grass of the map'})


# ── File two: the house ───────────────────────────────────────────────────────


def turned(k, x, y, z=0, yaw=0.0): return Kit().merge(k, x, y, z, yaw)
def west(k): return turned(k, XW, YA, 0, -PI / 2)            # drawn with u = metres downhill from the back wall
def east(k, y0=YF): return turned(k, XE, y0, 0, PI / 2)      # drawn with u = metres uphill from y0


RP = .26                                                     # pitch of the tile roofs, which rise towards the view
RB, RC = B + 2.24, C + 2.24                                           # their low edges, underside
roof_b, roof_c = (lambda y: RB + (YB - y) * RP), (lambda y: RC + (YC - y) * RP)
WALL = [('Lime render', 'Render', 15), ('Wood fibre insulation', 'Insulation', 100), ('Clay block', 'Brick', 170), ('Plaster of the flats', 'Plaster', 15)]


class Put:
    """Adds a piece to a storey, with a number when its name is taken."""
    def __init__(self, m): self.m, self.n, self.doors = m, {}, []

    def __call__(self, cls, name, lv, shape, ptype=None, **k):
        q = self.n[name] = self.n.get(name, 0) + 1
        if isinstance(shape, Kit): shape = K.no_slivers(housing_house.snap(shape))
        return self.m.add(cls, name + (f', {q}' if q > 1 else ''), lv, shape, ptype=ptype, **k)

    def opening(self, wall, filler, w, h):
        """The hole in the wall as an element without a shape (the wall is drawn with it), and what fills it."""
        m = self.m; o = m.E('IfcOpeningElement', m.gid('hole/' + filler.Name), m.OH, f'Opening of {filler.Name[0].lower() + filler.Name[1:]}', None, None, filler.ObjectPlacement, None, None, 'OPENING')
        m.E('IfcRelVoidsElement', m.gid('hole/v/' + filler.Name), m.OH, None, None, wall, o); m.E('IfcRelFillsElement', m.gid('hole/f/' + filler.Name), m.OH, None, None, o, filler)
        filler.OverallHeight, filler.OverallWidth = round(float(h), 3), round(float(w), 3)


def walls_and_drain(m, put):
    """What holds the hill: the uphill wall with everything behind it, and the garden walls."""
    lv = m.site; ret = []
    def wall(name, k, mat='concrete', **p): e = put('IfcWall', name, lv, k, 'RETAININGWALL', mat=mat, props=p or None); ret.append(e); return e
    k = Kit()
    for a, b, z in ((-6.6, 6.6, -.25), (CX0 - .2, -6.6, 1.0), (6.6, CX1 + .2, 1.0)): k.box('concrete', a, YW - .3, z, b, YW, COURT - .3, 'we' if a == -6.6 else '')
    x = -7.7                                                 # joints of the formwork, and the holes of its ties
    while x < 10.9:
        if abs(x) < 6.5: k.box('groove', x, YW - .303, -.2, x + .012, YW - .3, COURT - .32, 'n'); [k.tube('groove', [(x + .6, YW - .304, z), (x + .6, YW - .3, z)], .022, 8) for z in (.5, 1.5, 2.5)]
        x += 1.2
    main = wall('Uphill retaining wall', k, Height_m=round(COURT + .25, 2), Thickness_m=.30, Calculated=False)
    k = Kit().box('concrete-2', -6.6, YW - .5, -.65, 6.6, YW + 1.5, -.25).box('screed', -6.7, YW - .6, -.75, 6.7, YW + 1.6, -.65)
    put('IfcFooting', 'Footing of the uphill wall, on blinding', lv, k, 'STRIP_FOOTING', mat='concrete-2')
    for a, b in ((CX0 - .2, -6.6), (6.6, CX1 + .2)): put('IfcFooting', 'Footing of the end of the wall', lv, Kit().box('concrete-2', a, YW - .5, .6, b, YW + 1.0, 1.0), 'STRIP_FOOTING')
    k = Kit()
    for i in range(9):
        for z in (.12, 1.55): x = -5.0 + i * 1.25 + (.6 if z > 1 else 0); k.tube('pipe', [(x, YW - .36, z - .02), (x, YW + .14, z + .01)], .0375, 10, caps=False).tube('pipe-2', [(x, YW - .355, z - .02), (x, YW - .35, z - .02)], .03, 10) if x < 6.3 else None
    put('IfcPipeSegment', 'Weep holes through the wall', lv, k, 'RIGIDSEGMENT', mat='pipe', props={'Spacing_m': 1.25, 'Diameter_mm': 75})
    put('IfcCovering', 'Studded membrane on the wall', lv, Kit().box('membrane', -6.6, YW, -.25, 6.6, YW + .012, COURT - .5), 'MEMBRANE')
    k = Kit().box('textile', -6.6, YW + .5, -.2, 6.6, YW + .506, COURT - .76).box('textile', -6.6, YW + .02, COURT - .76, 6.6, YW + .506, COURT - .752)
    put('IfcCovering', 'Filter cloth round the gravel', lv, k, 'MEMBRANE')
    k = Kit(); P = [(6.4, YW + .22, -.08), (-5.55, YW + .22, -.14)]; k.tube('pipe', P, .08, 16)
    for i in range(60): x = 6.3 - i * .2; k.box('pipe-2', x - .03, YW + .137, -.10, x + .03, YW + .14, -.09)
    put('IfcPipeSegment', 'Perforated drain behind the wall', lv, k, 'RIGIDSEGMENT', mat='pipe', props={'Diameter_mm': 160, 'Fall_percent': .5})
    P = [(-5.55, YW + .22, -.14), (-5.55, YA + .1, -.28), (-5.55, YB + .15, -.42), (-5.55, YB - .15, B - .38), (-5.55, YC + .15, B - .46), (-5.55, YC - .15, C - .38), (-5.55, YF + .1, C - .44), (-5.55, TY + .1, T1 - .9), (-5.55, TY - .42, T1 - .93)]
    put('IfcPipeSegment', 'Drain down beside the house, out at the garden', lv, Kit().tube('pipe', P, .08, 14), 'RIGIDSEGMENT', mat='pipe')
    put('IfcDistributionChamberElement', 'Inspection chamber of the drain', lv, Kit().box('concrete-2', -5.8, YW + .0, -.3, -5.3, YW + .5, .15, 't').box('steel-dark', -5.8, YW, .15, -5.3, YW + .5, .18), 'INSPECTIONCHAMBER')
    k = Kit().box('screed', XW, YA, -.75, XE, YW - .6, -.45, 't').box('screed', XW, YW - .6, -.65, XE, YW - .5, -.45, 't').box('concrete-2', XW, YA, -.45, XE, YW - .3, -.12).box('groove', XW, YA + .36, -.12, XE, YA + .46, -.117, 'b'); put('IfcSlab', 'Floor of the ventilated gap, with its gutter', lv, k, 'BASESLAB')
    put('IfcPlate', 'Grating over the gap', lv, turned(K.grating(BRIDGE[0] - XW, YW - .3 - YA), XW, YA, COURT).merge(K.grating(XE - BRIDGE[1], YW - .3 - YA), BRIDGE[1], YA, COURT), 'NOTDEFINED')
    put('IfcSlab', 'Stone bridge from the court to the front door', lv, Kit().soft('step', BRIDGE[0], YA, COURT - .16, BRIDGE[1], YW - .3, COURT, .006), 'FLOOR', mat='step')
    # The garden: stone in front, concrete behind
    g = lambda x, y: ground(x, y)
    k = turned(stone_wall(TX1 - TX0, lambda u: min(T2, g(TX0 + u, TY - .4)) - .35, lambda u: T1 + .06, seed=3), TX0, TY - .35)
    k.merge(stone_wall(3.6, lambda u: min(T1 - .3, g(TX1, TY + u)) - .3, lambda u: T1 + .06, seed=8), TX1, TY, 0, PI / 2); k.merge(stone_wall(3.0, lambda u: min(T1 - .3, g(TX0, TY + 3 - u)) - .3, lambda u: T1 + .06, seed=9), TX0, TY + 3.0, 0, -PI / 2)
    wall('Terrace wall, stone in front', k, 'stone-a', Height_m=round(T1 + .06 - T2, 2), Calculated=False)
    k = turned(stone_wall(TX1 - TX0, lambda u: g(TX0 + u, GY - .4) - .35, lambda u: T2 + .08, seed=4), TX0, GY - .35)
    k.merge(stone_wall(1.8, lambda u: min(T2 - .2, g(TX1, GY + u)) - .3, lambda u: T2 + .08, seed=6), TX1, GY, 0, PI / 2); k.merge(stone_wall(1.8, lambda u: min(T2 - .2, g(TX0, GY + 1.8 - u)) - .3, lambda u: T2 + .08, seed=7), TX0, GY + 1.8, 0, -PI / 2)
    wall('Lower garden wall, stone in front', k, 'stone-a', Calculated=False)
    for y, z, n in ((TY, -6.7, 'terrace wall'), (GY, -8.1, 'lower garden wall')): put('IfcFooting', f'Footing of the {n}', lv, Kit().box('concrete-2', TX0 - .1, y - .6, z, TX1 + .1, y + .05, z + .35), 'STRIP_FOOTING')
    return ret


def bare_house(m, put, foundation=True):
    """The three floors, the tower and their roofs."""
    lvA, lvB, lvC, lvD = m.storey('Living floor', C), m.storey('Middle floor', B), m.storey('Upper floor', A), m.storey('Arrival and roof terrace', COURT)
    lvA, lvC = lvC, lvA                                      # A up, C down, as the scheme names them
    at = {A: lvA, B: lvB, C: lvC}
    def on(lv, k): return turned(k, 0, 0, -lv.Elevation)
    ext = []

    # Rafts, step walls, floors
    N, ND = (1.25, 2.25), 2.75                                  # where the stairs go down through the floors
    for z, y0, y1, n, hole in ((A, YB, YA, 'upper', (N[0], YB, N[1], YB + ND)), (B, YC, YB, 'middle', (N[0], YC, N[1], YC + ND)), (C, YF, YC, 'living', None)):
        lv = at[z]; ho = [hole] if hole else []
        k = H.plate(Kit(), 'concrete-2', 'concrete-2', 'concrete-2', XW, y0, XE, y1, -.35, -.1, ho); e = put('IfcSlab', f'Raft of the {n} floor', lv, k, 'BASESLAB'); layers(m, [e], f'Raft, {n} floor', [('Concrete, worn', 'Concrete', 250)])
        k = H.floor(Kit(), ('cotto-1', 'cotto-2', 'cotto-1', 'cotto-3') if z == C else ('oak-a', 'oak-b', 'oak-c'), XW + .3, y0 + (.3 if z == C else 0), XE - .3, y1 - (.3 if z == A else 0), .4 if z == C else 1.6, .4 if z == C else .2, 0, ho, .004, .5, 3)
        k.box('screed', XW + .3, y0, -.1, XE - .3, y1, -.004, 'tb') if not ho else None
        put('IfcCovering', f'Floor of the {n} floor', lv, k, 'FLOORING')
    for z, y, n in ((B, YB, 'upper'), (C, YC, 'middle')):    # what holds each step, open where the stair goes through
        up = z + 1.9; k = Kit()
        for a, b in ((XW, N[0] - .12), (N[1] + .12, XE)): k.box('plaster-in', a, y - .25, -.35, b, y, 1.8)
        for a in (N[0] - .12, N[1]): k.box('plaster-in', a, y - .25, -.35, a + .12, y + ND, 1.8)
        k.box('plaster-in', N[0], y + ND, -.35, N[1], y + ND + .12, 1.8)
        put('IfcWall', f'Step wall under the {n} floor', at[z], k, 'RETAININGWALL', mat='concrete')
        put('IfcStairFlight', f'Stair down from the {n} floor', at[z], H.flight(11, 1.9 / 11, .27, N[1] - N[0], 'wood-a', 'plaster', 'plaster-in', 'plaster-in'), 'STRAIGHT', mat='wood-a', x=N[0], y=y + ND - 10 * .27 - .04, props={'Risers': 11, 'Riser_mm': 173, 'Going_mm': 270})
        k = Kit().merge(H.guard(N[0] - .1 - (XW + .3), .95), XW + .3, y + .02).merge(H.guard(ND, .95), N[0] - .06, y, 0, PI / 2).merge(H.guard(ND, .95), N[1] + .11, y, 0, PI / 2)
        if z == C: k.merge(H.guard(XE - .3 - N[1] - .1, .95), N[1] + .1, y + .02)
        put('IfcRailing', f'Guard at the edge of the {n} floor', at[up], k, 'GUARDRAIL', mat='paint-dark')

    def window(wall, lv, name, x, z, w, hgt, place, leaves_=2, door=False, curtain='sides'):
        k = H.window(w, hgt, 'win', 0, leaves_, None if door else 'cope', .12, curtain, door=door, box=False)
        e = put('IfcDoor' if door else 'IfcWindow', name, lv, on(lv, place(turned(k, x, 0, z))), 'DOOR' if door else 'WINDOW', mat='win'); put.opening(wall, e, w, hgt); return e

    # West side: one wall that steps down with the hill and the roofs
    u = lambda y: YA - y
    top = [(0, COURT - .06), (4.0, COURT - .06), (4.0, roof_b(YB)), (8.0, roof_b(YC) + .02), (8.0, roof_c(YC)), (12.0, roof_c(YF) + .02)]; foot = [(12.0, C - .8), (8.0, C - .8), (8.0, B - .6), (4.0, B - .6), (4.0, A - .6), (0, A - .6)]
    ho = [(2.0, 1.0, 3.4, 2.5), (5.0, B + .9, 7.2, B + 2.2), (9.0, C + .9, 11.2, C + 2.45)]
    ww = put('IfcWall', 'West wall', lvA, west(panel(top[::-1] + foot[::-1], ho, .3, 'lime', 'plaster-in', 'lime')), 'SOLIDWALL', mat='lime'); ext.append(ww)
    for i, (a, b, c, d) in enumerate(ho): window(ww, (lvA, lvB, lvC)[i], f'West window, {("upper", "middle", "living")[i]} floor', a, b, c - a, d - b, west)
    # East side: the lower part rendered, the tower of stone
    v = lambda y: y - YF
    out = [(0, C - .8), (4.0, C - .8), (4.0, B - .6), (8.0, B - .6), (8.0, roof_b(YB)), (4.0, roof_b(YC) + .02), (4.0, roof_c(YC)), (0, roof_c(YF) + .02)]
    ho = [(.8, C + .9, 3.0, C + 2.45), (4.8, B + .9, 7.0, B + 2.2)]
    we = put('IfcWall', 'East wall', lvB, on(lvB, east(panel(out, ho, .3, 'lime', 'plaster-in', 'lime'))), 'SOLIDWALL', mat='lime'); ext.append(we)
    for i, (a, b, c, d) in enumerate(ho): window(we, (lvC, lvB)[i], f'East window, {("living", "middle")[i]} floor', a, b, c - a, d - b, east)
    EAVE = COURT + 2.45; tw = []; RIDGE = EAVE + 2.0 * .32
    ho = [(1.0, 1.0, 2.6, 2.5), (1.2, COURT + .95, 2.8, COURT + 2.1)]
    e = put('IfcWall', 'East wall of the stair tower, stone', lvA, east(dressed([(0, A - .6), (4.0, A - .6), (4.0, EAVE), (2.0, RIDGE), (0, EAVE)], ho, .34, 5), YB), 'SOLIDWALL', mat='stone-a'); tw.append(e)
    window(e, lvA, 'East window, upper floor', ho[0][0], ho[0][1], 1.6, 1.5, lambda k: east(k, YB)); window(e, lvD, 'East window of the arrival hall', ho[1][0], ho[1][1], 1.6, 1.15, lambda k: east(k, YB), curtain=None)
    TX = .9
    place = lambda k: turned(k, TX, YA, 0, -PI / 2)                                             # u = metres downhill from the back
    e = put('IfcWall', 'West wall of the stair tower, stone', lvD, on(lvD, place(dressed([(0, COURT - .1), (4.0, COURT - .1), (4.0, EAVE), (2.0, RIDGE), (0, EAVE)], [(2.4, COURT + .02, 3.45, COURT + 2.12)], .34, 6))), 'SOLIDWALL', mat='stone-a'); tw.append(e)
    d = put('IfcDoor', 'Front door', lvD, on(lvD, place(turned(H.door(.95, 2.05, 'door-oak', 'win', 'lines', -.5), 2.925, .1, COURT + .02))), 'DOOR', mat='door-oak'); put.opening(e, d, 1.05, 2.1)
    # South faces
    ho = [(.55, roof_b(YB) + .42, 2.75, 2.75), (3.35, roof_b(YB) + .42, 5.55, 2.75)]
    place = lambda y: (lambda k: turned(k, XW, y))
    s1 = put('IfcWall', 'South wall, upper floor', lvA, place(YB)(panel([(.0, RB), (TX - XW, RB), (TX - XW, COURT - .06), (.0, COURT - .06)], ho, .3, 'lime', 'plaster-in', 'lime')), 'SOLIDWALL', mat='lime'); ext.append(s1)
    for i, (a, b, c, d) in enumerate(ho): window(s1, lvA, 'South window, upper floor', a, b, c - a, d - b, place(YB))
    ho = [(TX - XW + .75, roof_b(YB) + .42, TX - XW + 3.6, 2.65), (TX - XW + .75, COURT + .55, TX - XW + 3.6, COURT + 2.1)]
    e = put('IfcWall', 'South wall of the stair tower, stone', lvA, place(YB)(dressed([(TX - XW, RB), (XE - XW, RB), (XE - XW, EAVE), (TX - XW, EAVE)], ho, .34, 7)), 'SOLIDWALL', mat='stone-a'); tw.append(e)
    window(e, lvA, 'South window of the stair tower', ho[0][0], ho[0][1], 2.85, ho[0][3] - ho[0][1], place(YB), 3); window(e, lvD, 'South window of the arrival hall', ho[1][0], ho[1][1], 2.85, 1.55, place(YB), 3, curtain=None)
    ho = [(.55, roof_c(YC) + .42, 4.9, 1.1), (5.5, roof_c(YC) + .42, 9.85, 1.1)]
    s2 = put('IfcWall', 'South wall, middle floor', lvB, on(lvB, place(YC)(panel([(0, RC), (XE - XW, RC), (XE - XW, roof_b(YC)), (0, roof_b(YC))], ho, .3, 'lime', 'plaster-in', 'lime'))), 'SOLIDWALL', mat='lime'); ext.append(s2)
    for i, (a, b, c, d) in enumerate(ho): window(s2, lvB, 'South window, middle floor', a, b, c - a, d - b, place(YC), 4)
    ho = [(.55, C, 4.95, C + 2.75), (5.45, C, 9.85, C + 2.75)]
    s3 = put('IfcWall', 'South wall, living floor', lvC, on(lvC, place(YF)(panel([(0, C - .8), (XE - XW, C - .8), (XE - XW, roof_c(YF)), (0, roof_c(YF))], ho, .3, 'lime', 'plaster-in', 'lime'))), 'SOLIDWALL', mat='lime'); ext.append(s3)
    for i, (a, b, c, d) in enumerate(ho): window(s3, lvC, 'Sliding door to the terrace', a, b, c - a, d - b, place(YF), 4, True)
    # Back
    back = lambda k: turned(k, XE, YA, 0, PI)
    e = put('IfcWall', 'Back wall of the upper floor, behind the gap', lvA, back(panel([(0, -.6), (XE - XW, -.6), (XE - XW, COURT - .06), (0, COURT - .06)], [(6.6, 1.3, 7.8, 2.0)], .3, 'lime', 'plaster-in', 'lime')), 'SOLIDWALL', mat='lime'); ext.append(e)
    window(e, lvA, 'Bathroom window to the gap', 6.6, 1.3, 1.2, .7, back, 1, curtain=None)
    ho = [(.7, COURT + .9, 1.2, COURT + 2.1), (1.75, COURT + .9, 2.25, COURT + 2.1), (2.8, COURT + .9, 3.3, COURT + 2.1)]
    e = put('IfcWall', 'North wall of the stair tower, stone', lvD, on(lvD, back(dressed([(0, COURT - .1), (XE - TX, COURT - .1), (XE - TX, EAVE), (0, EAVE)], ho, .34, 8))), 'SOLIDWALL', mat='stone-a'); tw.append(e)
    for a, b, c, d in ho: window(e, lvD, 'North slit window', a, b, c - a, d - b, back, 1, curtain=None)
    layers(m, ext, 'Outer wall, rendered', WALL); layers(m, tw, 'Outer wall, stone', [('Local slate, brown', 'Stone', 60), ('Wood fibre insulation', 'Insulation', 80), ('Clay block', 'Brick', 185), ('Plaster of the flats', 'Plaster', 15)])

    # Roofs
    for lv, y, z, n in ((lvB, YB, RB, 'middle'), (lvC, YC, RC, 'living')):
        e = put('IfcRoof', f'Tile roof over the {n} floor', lv, on(lv, K.shed(XW - .4, XE + .4, y, z, 5.0, RP)), 'SHED_ROOF', mat='roof-deck'); layers(m, [e], f'Tile roof, {n} floor', [('Curved clay tile', 'Ceramic', 80), ('Insulated roof deck', 'Wood', 210), ('Larch', 'Wood', 20)])
        k = Kit(); w = XE - XW + .8; c = round(w / .25)
        for i in range(c): k.merge(K.tile_strip(4.95, RP, .25, i % 4), XE + .4 - i * w / c, y, z + .26 + .012, PI)
        put('IfcCovering', f'Clay tiles over the {n} floor', lv, on(lv, k), 'ROOFING', mat='tile-a')
        k = Kit().prism('coping', [(y - .02, z + .26), (y - .02, z + .52), (y - .035, z + .52), (y - .035, z + .3), (y - .25, z + .33), (y - .25, z + .30)], 'x', XW - .4, XE + .4); put('IfcPipeSegment', f'Hidden gutter behind the {n} floor roof', lv, on(lv, k), 'GUTTER')
        k = Kit().tube('coping', [(XW - .1, y - .12, z + .2), (XW - .1, y - .12, z - 1.6)], .045, 12); put('IfcPipeSegment', 'Rain pipe', lv, on(lv, k), 'RIGIDSEGMENT')
    k = Kit()                                                # the tower: two slopes, ridge along the road
    for s, y0, yaw in ((-1, YB - .42, 0), (1, YA + .42, PI)):
        q = Kit(); run = 2.42; zz = EAVE - .42 * .32
        q.prism('roof-deck', [(0, zz + .02), (run, zz + .02 + run * .32), (run, zz + .2 + run * .32), (0, zz + .2)], 'x', -.36, XE - TX + .36)
        for i in range(8): x = -.2 + i * (XE - TX + .36) / 7; q.prism('timber', [(.02, zz - .06), (.44, zz - .06 + .42 * .32), (.44, zz + .02 + .42 * .32), (.02, zz + .02)], 'x', x - .035, x + .035)
        c = round((XE - TX + .72) / .25)
        for i in range(c): q.merge(K.tile_strip(run, .32, .25, i % 4), -.36 + i * (XE - TX + .72) / c, 0, zz + .21)
        k.merge(q, TX if yaw == 0 else XE, y0, 0, yaw)
    zr = EAVE - .42 * .32 + .21 + 2.42 * .32
    for i in range(12): x = TX - .36 + i * (XE - TX + .72) / 12; k.tube(('tile-a', 'tile-b2', 'tile-c')[i % 3], [(x, (YA + YB) / 2, zr + .05), (x + .43, (YA + YB) / 2, zr + .035)], .115, 10)
    e = put('IfcRoof', 'Tile roof of the stair tower', lvD, on(lvD, k), 'GABLE_ROOF', mat='tile-a')
    k = H.plate(Kit(), None, 'ceil', 'lime', XW, YB, TX, YA, COURT - .36, COURT - .06); e = put('IfcSlab', 'Roof slab of the upper floor', lvD, on(lvD, k), 'ROOF', mat='concrete'); layers(m, [e], 'Roof one walks on', [('Clay paver', 'Ceramic', 40), ('Wood fibre insulation', 'Insulation', 100), ('Concrete, worn', 'Concrete', 220)])
    k = G_.paving(Kit(), ('cotto-1', 'cotto-2', 'cotto-1', 'cotto-3'), XW + .02, YB + .02, TX, YA, .4, COURT, (), 5, .006); k.box('screed', XW, YB, COURT - .06, TX, YA, COURT - .004, 'b'); put('IfcCovering', 'Clay paving of the roof terrace', lvD, on(lvD, k), 'FLOORING', mat='cotto-1')
    # Arrival hall over the stair
    k = H.plate(Kit(), 'cotto-1', 'ceil', 'ceil', TX, YB + .34, XE - .34, YA - .34, -.3, 0, [(1.24, YA - 1.3, XE - .34, YA - .34), (3.85, -12.4, XE - .34, YA - 1.3)]); put('IfcSlab', 'Floor of the arrival hall', lvD, k, 'FLOOR', mat='concrete')
    n1, n2, rise = 13, 7, COURT / 20; g = .27; yl = YA - .34
    x0 = 3.88 - (n1 - 1) * g - .05
    st = m.E('IfcStair', m.gid('stair/tower'), m.OH, 'Stair from the arrival hall to the upper floor', None, None, lvA.ObjectPlacement, None, None, 'QUARTER_TURN_STAIR'); m.contained[lvA].append(st); m.everything.append(st); m.by_mat.setdefault('wood-a', []).append(st)
    parts = [put('IfcStairFlight', 'First flight of the tower stair', lvA, H.flight(n1, rise, g, .94, 'wood-a', 'plaster', 'plaster-in', 'plaster-in'), 'STRAIGHT', mat='wood-a', x=x0, y=yl, yaw=-PI / 2, props={'Risers': n1, 'Riser_mm': 165, 'Going_mm': 270}),
             put('IfcSlab', 'Quarter landing of the tower stair', lvA, Kit().box('wood-a', 3.88, yl - .96, n1 * rise - .04, XE - .34, yl, n1 * rise).box('plaster-in', 3.88, yl - .96, n1 * rise - .2, XE - .34, yl, n1 * rise - .04), 'LANDING', mat='wood-a'),
             put('IfcStairFlight', 'Second flight of the tower stair', lvA, H.flight(n2, rise, g, .94, 'wood-a', 'plaster', 'plaster-in', 'plaster-in'), 'STRAIGHT', mat='wood-a', x=XE - .35, y=yl - .96, z=n1 * rise, yaw=PI, props={'Risers': n2, 'Riser_mm': 165, 'Going_mm': 270})]
    m.contained[lvA] = [q for q in m.contained[lvA] if q not in parts]; m.agg(st, parts)
    k = Kit().merge(H.guard(2.6, .95), 1.24, YA - 1.34).merge(H.guard(1.05, .95), 3.86, -12.4, 0, PI / 2)
    put('IfcRailing', 'Guard round the stairwell', lvD, k, 'GUARDRAIL', mat='paint-dark')
    k = Kit().tube('rail', [(x0 + .1, yl - .9, .95 + rise), (3.85, yl - .9, .95 + n1 * rise)], .022, 8)
    for i in range(0, n1, 2): x = x0 + i * g + .1; k.tube('paint-dark', [(x, yl - .9, (i + 1) * rise), (x, yl - .9, (i + 1) * rise + .95)], .011, 6)
    put('IfcRailing', 'Handrail of the tower stair', lvA, k, 'HANDRAIL', mat='rail')
    # Partitions, and rooms with their areas
    P = 'plaster-in'
    k = Kit(); H.wall_y(k, P, P, 'door-white', YB + .3, YA - .3, 0, COURT - .36, .1, [(YB + .5, 0, YB + 1.35, 2.05)], -1.55); H.wall_y(k, P, P, 'door-white', -11.75, YA - .3, 0, COURT - .36, .1, (), .45); H.wall(k, P, P, 'door-white', -1.45, .55, 0, COURT - .36, .1, [(-.6, 0, .2, 2.05)], -11.75)
    put('IfcWall', 'Partitions of the upper floor', lvA, k, 'PARTITIONING', mat=P)
    k = Kit(); H.wall_y(k, P, P, 'door-white', YC + .3, YB - .25, 0, 2.2, .1, [(YC + .5, 0, YC + 1.35, 2.05)], N[1] + .12); put('IfcWall', 'Partition of the middle floor', lvB, k, 'PARTITIONING', mat=P)
    k = Kit(); H.wall_y(k, P, P, 'door-white', -19.35, YC - .25, 0, 2.2, .1, (), 2.65); H.wall(k, P, P, 'door-white', 2.65, XE - .3, 0, 2.55, .1, [(3.2, 0, 4.0, 2.05)], -19.45); put('IfcWall', 'Partitions of the living floor', lvC, k, 'PARTITIONING', mat=P)
    doors = [('Bedroom door', lvA, -1.45, YB + .92, PI / 2), ('Bathroom door', lvA, -.2, -11.75, 0), ('Second bedroom door', lvB, N[1] + .12, YC + .92, -PI / 2), ('Shower room door', lvC, 3.6, -19.45, 0)]
    for n, lv, x, y, yaw in doors: e = put('IfcDoor', n, lv, m.shared('inner-door', lambda: housing_house.snap(H.door(.8, 2.03, 'door-white', 'door-white', 'lines', .35, .1))), 'DOOR', x=x, y=y, yaw=yaw); e.OverallHeight, e.OverallWidth = 2.05, .85
    for n, lg, lv, a, hh in (('Bedroom', 'Bedroom over the middle roof', lvA, 3.35 * 3.4, 2.94), ('Bathroom', 'Bathroom, window to the ventilated gap', lvA, 1.9 * 1.95, 2.94), ('Stair hall', 'Hall of the upper floor', lvA, 21.6, 2.94), ('Kitchen and dining', 'Kitchen and table', lvB, 5.95 * 3.45, 2.7), ('Second bedroom', 'Second bedroom', lvB, 2.43 * 3.45, 2.7), ('Living room', 'Living room, open to the terrace', lvC, 33.0, 2.9), ('Shower room', 'Shower room', lvC, 2.15 * 1.6, 2.5), ('Arrival hall', 'Way in from the court', lvD, 9.2, 2.6)): m.space(n, lg, lv, a, hh)
    # Furniture, enough to see how one lives there
    k = Kit().soft('wood-a', -4.3, -11.95, .1, -2.7, -9.95, .32, .02).soft('cloth-a', -4.28, -11.93, .32, -2.72, -9.97, .54, .05).soft('cloth-b', -4.29, -11.94, .5, -2.71, -11.1, .57, .03).soft('plate', -4.2, -10.4, .54, -3.55, -10.02, .66, .05).soft('plate', -3.45, -10.4, .54, -2.8, -10.02, .66, .05).box('wood-b', -4.7, -9.88, .2, -2.3, -9.82, 1.1)
    k.soft('door-white', -2.2, -10.4, 0, -1.6, -9.85, 2.3, .01); put('IfcFurniture', 'Bed and cupboard', lvA, k, 'BED', mat='wood-a')
    k = Kit().box('plate', -1.4, -10.7, 0, -.5, -9.8, .025).box('glass-guard', -.5, -10.7, .025, -.49, -9.8, 2.0).soft('plate', -.33, -10.32, .18, .03, -9.8, .42, .05).soft('wood-a', -1.4, -11.6, .35, -.95, -10.9, .8, .02).soft('plate', -1.42, -11.62, .8, -.93, -10.88, .9, .03); put('IfcSanitaryTerminal', 'Bathroom fittings', lvA, k, 'NOTDEFINED', mat='plate')
    k = Kit().box('kitchen', -4.88, -14.4, .1, .3, -13.78, .86, 'n').box('worktop', -4.88, -14.42, .86, .3, -13.78, .9).box('bath-c', -4.88, -13.78, .9, .3, -13.76, 1.35, 'n').box('ink', -3.4, -14.3, .901, -2.8, -13.9, .905, 'b').box('steel-2', -2.2, -14.3, .9, -1.6, -13.9, .904, 'b').tube('steel', [(-1.9, -13.86, .9), (-1.9, -13.86, 1.18), (-1.9, -14.05, 1.18)], .012, 6)
    for i in range(8): k.box('groove', -4.6 + i * .6, -14.4015, .12, -4.594 + i * .6, -14.4, .84, 'n')
    put('IfcFurniture', 'Kitchen', lvB, k, 'NOTDEFINED', mat='kitchen')
    k = Kit().soft('wood-c', -3.6, -16.5, .7, -1.5, -15.6, .745, .02); [k.tube('wood-c', [(x, y, 0), (x, y, .7)], .03, 8) for x in (-3.45, -1.65) for y in (-16.38, -15.72)]
    for x in (-3.1, -2.0):
        for y, w in ((-16.85, PI), (-15.25, 0)): k.merge(H.chair('timber'), x, y, 0, w)
    k.lathe('clay', [(.07, .75), (.12, .8), (.05, .95), (.07, .98)], 14, -2.5, -16.05); put('IfcFurniture', 'Dining table for four', lvB, k, 'TABLE', mat='wood-c')
    k = Kit().soft('wood-a', 3.4, -16.0, .1, 4.8, -14.0, .3, .02).soft('cloth-c', 3.42, -15.98, .3, 4.78, -14.02, .5, .05).soft('plate', 3.6, -14.45, .5, 4.6, -14.08, .62, .05); put('IfcFurniture', 'Bed of the second bedroom', lvB, k, 'BED', mat='wood-a')
    k = Kit().soft('sofa-b', -4.75, -20.9, .1, -3.8, -18.4, .42, .06).soft('sofa-b', -4.8, -20.95, .1, -4.5, -18.35, .8, .06).soft('sofa-b', -3.8, -19.3, .1, -1.9, -18.35, .42, .06).soft('sofa-b', -3.8, -18.6, .1, -1.9, -18.3, .8, .06).box('mat-a', -3.7, -21.0, .004, -1.2, -19.4, .014, 'b').lathe('wood-a', [(.42, .3), (.42, .34)], 24, -2.6, -20.2, 'tb').lathe('steel-dark', [(.26, .0), (.02, .02), (.02, .3)], 16, -2.6, -20.2)
    k.soft('wood-b', -1.4, -18.15, 0, .9, -17.78, .45, .01).box('car-glass', -.95, -17.86, .75, .45, -17.8, 1.4).merge(H.chair('timber'), -.7, -20.6, 0, -1.2); put('IfcFurniture', 'Sofa, low table and shelf', lvC, k, 'SOFA', mat='sofa-b')
    k = Kit().box('plate', 3.9, -19.3, 0, 4.85, -17.8, .05).box('glass-guard', 3.9, -18.7, .05, 3.91, -17.8, 1.95).soft('plate', 2.85, -18.4, .05, 3.35, -17.85, .42, .05); put('IfcSanitaryTerminal', 'Shower room fittings', lvC, k, 'NOTDEFINED', mat='plate')
    for lv, x, y, z in ((lvC, -2.6, -20.0, 2.35), (lvB, -2.5, -16.05, 2.05), (lvD, 2.5, -11.9, 2.3), (lvA, -3.5, -11.5, 2.86), (lvA, 1.4, -12.4, 2.86)):
        k = Kit().lathe('light', [(0, -.02), (.16, 0), (.19, .06), (.12, .13), (0, .14)], 22).tube('steel-dark', [(0, 0, .13), (0, 0, .5 if lv in (lvC, lvB) else .16)], .006, 6); put('IfcLightFixture', 'Lamp', lv, k, 'POINTSOURCE', mat='light', x=x, y=y, z=z)
    return lvA, lvB, lvC, lvD, on


def outside(m, put, on, lvC, lvD):
    """The court one arrives at, the steps down the side, the terrace with its pool, and what grows."""
    s = m.site; g = ground
    SE = ('sett-1', 'sett-2', 'sett-1', 'sett-3')
    k = Kit().box('gravel', CX0, YW, COURT - .45, CX1, CY + .35, COURT - .3, 't').box('concrete-2', CX0, YW - .3, COURT - .3, CX1, CY + .35, COURT - .08, 't').box('screed', CX0, YW - .3, COURT - .08, CX1, CY + .35, COURT - .012); G_.paving(k, SE, CX0, YW - .3, CX1, CY + .35, .2, COURT, (), 3, .012, .14)
    # From the road: a ramp for the car, steps for people, a stone wall between
    y0, y1 = CY + .35, ROAD_Y; z = lambda x, y: COURT + (road(x) - COURT) * max(0, min(1, (y - y0) / (y1 - y0)))
    a, b = RAMP; n, q = 10, 8                                # one element with the court: paving that falls from the road and ends level
    for i in range(n):
        for j in range(q):
            X0, X1, Y0, Y1 = a + (b - a) * i / n, a + (b - a) * (i + 1) / n, y0 + (y1 - y0) * j / q, y0 + (y1 - y0) * (j + 1) / q; e_ = .008
            k[SE[(i * 3 + j) % 4]].face((X0 + e_, Y0 + e_, z(X0, Y0)), (X1 - e_, Y0 + e_, z(X1, Y0)), (X1 - e_, Y1 - e_, z(X1, Y1)), (X0 + e_, Y1 - e_, z(X0, Y1))); k['screed'].face((X0, Y0, z(X0, Y0) - .01), (X1, Y0, z(X1, Y0) - .01), (X1, Y1, z(X1, Y1) - .01), (X0, Y1, z(X0, Y1) - .01))
    for x, d in ((a, -1), (b, 1)):
        w = [(x - .15 if d < 0 else x, 0), (x if d < 0 else x + .15, 0)]; lo, hi = w[0][0], w[1][0]
        k.prism('cope', [(y0, z(x, y0) - .4), (y1, z(x, y1) - .4), (y1, z(x, y1) + .1), (y0, z(x, y0) + .1)], 'x', lo, hi)
    e = put('IfcRamp', 'Drive from the road, with its paved court', s, k, 'STRAIGHT_RUN_RAMP', mat='sett-1', props={'Width_m': round(b - a, 2), 'Slope_percent': round(100 * abs(road((a + b) / 2) - COURT) / (y1 - y0), 1), 'CourtAreaM2': round((CX1 - CX0) * (CY + .65 - YW), 1)})
    layers(m, [e], 'Paving of the court', [('Granite sett', 'Stone', 80), ('Screed', 'Concrete', 70), ('Concrete, worn', 'Concrete', 150)])
    sx = STEPS; h = road(sx + .7) - COURT; n = max(2, round(h / .165)); rise = h / n; going = (y1 - y0) / n; k = Kit()
    for i in range(n): k.soft('step', sx, y0 + i * going - .02, COURT + (i + 1) * rise - .06, sx + 1.4, y1 if i == n - 1 else y0 + (i + 1) * going + .02, COURT + (i + 1) * rise, .01, 'x').box('step-2', sx + .02, y0 + i * going, COURT - .2, sx + 1.38, y0 + (i + 1) * going, COURT + (i + 1) * rise - .06, 'tb')
    put('IfcStair', 'Steps down from the road', s, k, 'STRAIGHT_RUN_STAIR', mat='step', props={'Risers': n, 'Riser_mm': round(rise * 1000)})
    crest = lambda x: max(COURT + .35, max(g(x, y) for y in (CY + .2, CY + .6, CY + 1.0)) + .12)
    k = Kit(); parts = [(CX0 - .3, sx - .1), (sx + 1.5, a - .2)]
    for i, (p, q) in enumerate(parts): k.merge(stone_wall(q - p, lambda u, p=p: COURT - .35, lambda u, p=p: crest(p + u), seed=11 + i), p, CY)
    for x in (sx - .1, sx + 1.5): k.merge(stone_wall(y1 - y0 - .5, lambda u: COURT - .3, lambda u, x=x: max(z(x, y0 + .4 + u), g(x, y0 + .4 + u)) + .1, .25, 14, both=True), x, y0 + .4, 0, PI / 2)
    Lw = CY + 14.2; k.merge(stone_wall(Lw, lambda u: min(COURT - .45, side_line(CY - u)) - .02, lambda u: max(g(CX0 - .3, CY - u), g(CX0 - .5, CY - u), min(COURT + .3, side_line(CY - u) + .7)) + .12, .3, 16, both=True), CX0 - .3, CY, 0, -PI / 2).merge(stone_wall(y0 - YW, lambda u: min(g(CX1 + .3, YW + u), COURT) - .4, lambda u: COURT + .5, .3, 17, both=True), CX1 + .3, YW, 0, PI / 2)
    put('IfcWall', 'Stone walls of the court', s, k, 'RETAININGWALL', mat='stone-a', props={'Calculated': False})
    k = Kit().merge(H.guard(XW - SX - SW - .05, 1.0), SX + SW + .05, YW - .28).merge(H.guard(CX1 - XE, 1.0), XE, YW - .28); k.merge(H.guard(4.0, 1.0), XW, YA, 0, -PI / 2).merge(H.guard(.9 - XW, 1.0), XW, YB + .03)
    put('IfcRailing', 'Guard of the court and the roof terrace', lvD, on(lvD, turned(k, 0, 0, COURT)), 'GUARDRAIL', mat='paint-dark')
    # Down the west side, in three flights with the hill
    n = sum(q[0] for q in SIDE); K.RISE = (COURT - T1) / n
    k, tops = K.hill_stair(SIDE, SW, lambda y: side_line(SY + y) - COURT - .02)
    for a, b, z in tops: k.box('gravel-b', SW, b, z - .5, SW + XW - SX - SW - .01, a, z - .12, 'we')          # gravel between the steps and the house
    X = SX; put('IfcStair', 'Steps beside the house, from the court to the terrace', s, turned(k, X, SY, COURT), 'STRAIGHT_RUN_STAIR', mat='step', props={'Risers': n, 'Riser_mm': round(1000 * K.RISE), 'Going_mm': 280})
    put('IfcRailing', 'Handrails of the steps beside the house', s, turned(K.rail_along(tops, .04).merge(K.rail_along(tops, 1.11)), X, SY, COURT), 'HANDRAIL', mat='paint-dark')
    # The terrace
    inner = [(PX - .35, PY - .35), (PX + PL + .35, PY - .35), (PX + PL + .35, PY + PW + .35), (PX - .35, PY + PW + .35)]
    C3 = ('cotto-1', 'cotto-2', 'cotto-1', 'cotto-3'); k = G_.paving(Kit(), C3, TX0, TY, TX1, YF, .4, T1, [inner], 9, .006)
    for r in ((TX0, TY, PX - .35, YF), (PX - .35, PY + PW + .35, TX1, YF), (PX - .35, TY, TX1, PY - .35), (PX + PL + .35, PY - .35, TX1, PY + PW + .35)):
        if r[2] - r[0] > .02 and r[3] - r[1] > .02: k.box('concrete-2', r[0], r[1], T1 - .25, r[2], r[3], T1 - .005)
    put('IfcSlab', 'Terrace of clay pavers', s, k, 'PAVING', mat='cotto-1', props={'AreaM2': round((TX1 - TX0) * (YF - TY) - (PL + .7) * (PW + .7), 1)})
    p, w = K.pool(PL, PW, PD); put('IfcTank', 'Small pool', s, p, 'BASIN', mat='gres-1', x=PX, y=PY, z=T1 + .04, props={'Length_m': PL, 'Width_m': PW, 'Depth_m': PD}); put('IfcBuildingElementProxy', 'Water of the pool', s, w, 'NOTDEFINED', mat='water', x=PX, y=PY, z=T1 + .04)
    put('IfcRailing', 'Guard at the edge of the terrace', s, turned(H.guard(TX1 - TX0, 1.0), TX0, TY - .2, T1 + .12), 'GUARDRAIL', mat='paint-dark')
    k = G_.lounger(); m.shared('lounger', lambda: housing_house.snap(k))
    for x in (.75, 1.75): put('IfcFurniture', 'Lounger', s, 'lounger', 'NOTDEFINED', x=x, y=-23.6, z=T1, yaw=PI / 2)
    k = Kit().soft('wood-c', -1.1, -.45, .71, 1.1, .45, .75, .02); [k.tube('wood-c', [(x, y, 0), (x, y, .71)], .03, 8) for x in (-.95, .95) for y in (-.33, .33)]
    for x in (-.55, .55):
        for y, r_ in ((-.85, PI), (.85, 0)): k.merge(H.chair('timber'), x, y, 0, r_)
    put('IfcFurniture', 'Table on the terrace', s, k, 'TABLE', mat='wood-c', x=-3.2, y=-23.4, z=T1); put('IfcShadingDevice', 'Parasol', s, G_.parasol(), 'AWNING', mat='canvas', x=-5.6, y=-23.7, z=T1)
    # The roof terrace: a pergola to sit under, with the view
    k = Kit(); Lp, Wp, hp = 5.2, 3.45, 2.5
    for x in (0, Lp):
        for y in (0, Wp): k.soft('timber-2', x - .06, y - .06, .04, x + .06, y + .06, hp, .01).box('steel-dark', x - .08, y - .08, 0, x + .08, y + .08, .04)
    for y in (0, Wp): k.soft('timber', -.3, y - .04, hp, Lp + .3, y + .04, hp + .18, .01, 'x')
    for i in range(20): x = -.22 + i * (Lp + .44) / 19; k.soft('timber-3', x - .022, -.35, hp + .18, x + .022, Wp + .9, hp + .28, .006, 'y')
    for i in range(108): y = -.32 + i * (Wp + 1.19) / 107; k.tube(('cane-1', 'cane-2', 'cane-3')[i * 7 % 3], [(-.28, y, hp + .295), (Lp + .28, y, hp + .295)], .017, 5)          # a mat of canes, as every terrace here has
    put('IfcShadingDevice', 'Pergola of the roof terrace', lvD, k, 'NOTDEFINED', mat='timber', x=XW + .4, y=YB + .35)
    put('IfcGeographicElement', 'Bougainvillea on the pergola', lvD, turned(K.climber(3.6, 3), 0, 0, hp + .24), 'VEGETATION', mat='bougain', x=XW + .5, y=YB + 3.75)
    k = Kit()
    for x, y, r_ in ((1.5, .95, 0), (1.5, 2.15, PI), (3.0, .95, 0), (3.0, 2.15, PI)): k.merge(H.chair('timber-3'), x, y, 0, r_ + PI)
    k.soft('timber', .9, 1.15, .71, 3.6, 1.95, .75, .02); [k.tube('timber', [(x, y, 0), (x, y, .71)], .03, 8) for x in (1.05, 3.45) for y in (1.25, 1.85)]; put('IfcFurniture', 'Table under the pergola', lvD, k, 'TABLE', mat='timber', x=XW + .4, y=YB + .35)
    m.shared('car', lambda: housing_house.snap(H.car('car-a', 1))); put('IfcVehicle', 'Small car', s, 'car', 'VEHICLEWHEELED', x=8.6, y=-5.9, z=COURT, yaw=PI / 2)
    m.shared('garden-lamp', lambda: Kit().box('steel-dark', -.05, -.05, 0, .05, .05, .5).box('lamp-warm', -.052, -.052, .36, .052, .052, .46, 'tb').box('steel-dark', -.06, -.06, .46, .06, .06, .49))
    for x, y, z_ in ((-7.3, -21.9, T1), (-1.0, TY + .25, T1), (2.2, -24.8, T1), (8.45, -21.9, T1), (sx - .5, CY - .35, COURT), (sx + 1.9, CY - .35, COURT), (RAMP[0] - .6, CY - .35, COURT), (-6.4, -4.6, COURT)): put('IfcLightFixture', 'Garden lamp', s, 'garden-lamp', 'POINTSOURCE', x=x, y=y, z=z_)
    # Plants
    for i in range(3): m.shared(f'olive{i}', lambda i=i: housing_house.snap(K.olive(i, 3.3 + i * .35)))
    for i in range(2): m.shared(f'cypress{i}', lambda i=i: housing_house.snap(K.cypress(i, 5.2 + i)))
    for i in range(3): m.shared(f'lavender{i}', lambda i=i: housing_house.snap(K.lavender(i))); m.shared(f'shrub{i}', lambda i=i: housing_house.snap(H.shrub(i)))
    k = Kit().box('mulch', TX0 + .02, GY + .02, T2 - .05, TX1 - .02, TY - .37, T2 + .03, 'b'); put('IfcGeographicElement', 'Planting bed under the terrace', s, k, 'NOTDEFINED', mat='mulch')
    for i, x in enumerate((-6.2, -1.6, 7.0)): put('IfcGeographicElement', 'Olive tree', s, f'olive{i}', 'VEGETATION', x=x, y=-26.3, z=T2, yaw=i * 1.3)
    for i in range(13): x = -5.2 + i * 1.0; put('IfcGeographicElement', 'Lavender' if i % 4 else 'Shrub', s, f'lavender{i % 3}' if i % 4 else f'shrub{i % 3}', 'VEGETATION', x=x, y=-26.2 - .45 * (i % 2), z=T2 + .02, yaw=i) if min(abs(x - q) for q in (-6.2, -1.6, 7.0)) > .45 else None
    for i, (x, y) in enumerate(((-8.9, -19.0), (-8.8, -14.6), (10.2, -20.4), (7.4, -12.0), (11.9, -9.6))): put('IfcGeographicElement', 'Cypress' if i % 2 == 0 else 'Olive tree', s, f'cypress{i // 2 % 2}' if i % 2 == 0 else f'olive{i % 3}', 'VEGETATION', x=x, y=y, z=g(x, y) - .05, yaw=i)
    for i, (x, y) in enumerate(((6.4, -19.0), (7.5, -17.6), (6.6, -15.4), (8.4, -15.8), (9.6, -13.0), (6.3, -10.6), (9.4, -18.8), (-9.0, -11.5), (-8.8, -17.0), (-9.3, -23.0), (10.3, -23.4), (-3.2, -28.6), (1.0, -29.0), (4.6, -28.5), (-6.6, -28.9))): put('IfcGeographicElement', 'Shrub', s, f'shrub{i % 3}', 'VEGETATION', x=x, y=y, z=g(x, y) - .03, yaw=i * 1.7)
    k = Kit().box('stone-b', -6.6, -3.55, COURT, -5.1, -2.8, COURT + .5, 'bt').box('cope', -6.65, -3.6, COURT + .5, -5.05, -2.75, COURT + .55).box('mulch', -6.5, -3.45, COURT + .55, -5.2, -2.9, COURT + .56, 'b'); put('IfcFurniture', 'Stone planter', s, k, 'NOTDEFINED', mat='stone-b')
    put('IfcGeographicElement', 'Olive tree', s, 'olive1', 'VEGETATION', x=-5.85, y=-3.2, z=COURT + .5)


RIM = 1.0


def rounded(pieces):
    """The last metre of the block falls away under the grass of the map: a relief drawn a little lower there met a cut face.
    What stays and what is put back on it fall alike, so no volume changes. Pieces as in the kit: outline, one or two planes, tag."""
    for a, b, c in ((-1, 0, BLOCK[0] + RIM), (1, 0, RIM - BLOCK[2]), (0, -1, BLOCK[1] + RIM)):
        n = []
        for q, *planes, t in pieces:
            out, stay = W.split(q, (a, b, c))
            if stay: n.append((stay, *planes, t))
            if out: n.append((out, *((p[0] - 1.2 * a, p[1] - 1.2 * b, p[2] - 1.2 * c) for p in planes), t))
        pieces = n
    return pieces


def left(m, coloured=False, fill_too=True, surface=None, name='The hillside after the dig'):
    """The ground that stays, and what was put back on it, with its volumes."""
    s = m.site
    lies = (surface or dug).copy(); lies.p = rounded(lies.p)
    k = W.shell(Kit(), lies.solid(DEEP), {'g': 'turf', 'c': 'soil-2', 'f': 'turf'}, 'soil', 'soil')
    e = m.add('IfcGeotechnicalStratum', name, m.site, k, mat='soil', ptype='SOLID')
    if fill_too:
        m.pset('IFCVO_Soil', [e], {'Quantities': 'None here: what was taken out is measured in hillside-excavation.ifc'}, 'stays')
    if not fill_too: return
    tone = {'fill': 'blue', 'gravel-d': 'blue-2', 'gravel-b': 'blue-2', 'soil-top': 'blue-3'}
    for name, pieces, kind, mat, note in fills:
        pieces = rounded(pieces)
        c = tone[mat] if coloured else mat
        e = m.add('IfcEarthworksFill', name, s, W.shell(Kit(), pieces, c if coloured or mat != 'soil-top' else 'turf', c), mat=mat, ptype=kind, desc=note)
        v = W.volume(pieces); L, Wd, D = size(pieces)
        qto(m, e, 'Qto_EarthworksFillBaseQuantities', {'Length': L, 'Width': Wd, 'Depth': D, 'CompactedVolume': v, 'LooseVolume': v * swell(mat)})
        m.pset('IFCVO_Soil', [e], {'LooseOverCompacted': round(swell(mat), 3), 'FactorSource': 'US Army FM 5-434, table 1-1, ' + ('gravel' if mat.startswith('gravel') else 'loam'), 'BoughtIn': mat.startswith('gravel')}, name)


def house(path, coloured=False, inside=True, surface=None, fill_too=True, title='A stepped house on a steep slope'):
    h, m = model('hillside-house', title)
    put = Put(m); left(m, coloured, fill_too, surface); walls_and_drain(m, put)
    if inside:
        a, b, c, d, on = bare_house(m, put); outside(m, put, on, c, d)
        m.pset('Pset_SpaceCommon', [q for _, q in m.spaces], {'IsExternal': False})
    m.pset('Pset_SiteCommon', [m.site], {'SiteCoverageRatio': m.E('IfcPositiveRatioMeasure', round((XE - XW) * (YA - YF) / ((BLOCK[2] - BLOCK[0]) * (BLOCK[3] - BLOCK[1])), 3))})
    for e in [e for e in m.everything if e.is_a('IfcWall')]: m.pset('Pset_WallCommon', [e], {'IsExternal': 'Partition' not in e.Name and 'Step wall' not in e.Name, 'LoadBearing': 'Partition' not in e.Name}, e.Name)
    done(m, path, HOUSE_NOTES)


HOUSE_NOTES = {'Relief': 'ICGC, Model d\'Elevacions del Terreny 5 m, CC BY 4.0, as the map draws it', 'Invented': 'The house, its walls, its garden and its excavation', 'Walls': 'Usual sizes, not calculated'}


# ── The way there, for pictures ───────────────────────────────────────────────


def plain(m, put, z):
    """The same rooms on one flat base, 10.4 x 12 m and two floors: what one draws before looking at the slope."""
    lv = m.storey('Ground floor', z); k = lambda q: turned(q, 0, 0, 0)
    D = YA - YF; HT = 5.7; walls_ = []
    def side(name, outline, holes, place, n=2):
        e = put('IfcWall', name, lv, place(panel(outline, holes, .3, 'lime', 'plaster-in', 'lime')), 'SOLIDWALL', mat='lime'); walls_.append(e)
        for a, b, c, d in holes: put('IfcWindow', f'Window, {name.lower()}', lv, place(turned(H.window(c - a, d - b, 'win', 0, n, 'cope', .12, 'sides', box=False), a, 0, b)), 'WINDOW', mat='win')
    W10 = XE - XW; box = lambda L: [(0, -.35), (L, -.35), (L, HT), (0, HT)]
    side('South wall', box(W10), [(.7, .3, 4.7, 2.5), (5.7, .3, 9.7, 2.5), (.7, 3.7, 3.2, 5.0), (3.9, 3.7, 6.5, 5.0), (7.2, 3.7, 9.7, 5.0)], lambda q: turned(q, XW, YF), 3)
    side('North wall', box(W10), [(1.0, 3.8, 2.4, 5.0), (4.5, 3.8, 5.9, 5.0), (8.0, 3.8, 9.4, 5.0)], lambda q: turned(q, XE, YA, 0, PI))
    gab = [(0, -.35), (D, -.35), (D, HT), (D / 2, HT + D / 2 * .36), (0, HT)]; ho = [(1.2, .9, 3.2, 2.4), (8.8, .9, 10.8, 2.4), (1.2, 3.7, 3.2, 5.0), (8.8, 3.7, 10.8, 5.0)]
    side('West wall', gab, ho, west); side('East wall', gab, ho, east)
    put('IfcSlab', 'Flat base', lv, Kit().box('concrete-2', XW, YF, -.35, XE, YA, 0), 'BASESLAB', mat='concrete-2'); put('IfcSlab', 'Floor between', lv, Kit().box('ceil', XW + .3, YF + .3, 2.8, XE - .3, YA - .3, 3.1), 'FLOOR', mat='concrete')
    q = Kit()
    for y0, yaw in ((YF - .5, 0), (YA + .5, PI)):
        r = Kit(); run = D / 2 + .5; zz = HT - .5 * .36; r.prism('roof-deck', [(0, zz), (run, zz + run * .36), (run, zz + .2 + run * .36), (0, zz + .2)], 'x', -.4, W10 + .4); c = round((W10 + .8) / .25)
        for i in range(c): r.merge(K.tile_strip(run, .36, .25, i % 4), -.4 + i * (W10 + .8) / c, 0, zz + .21)
        q.merge(r, XW if yaw == 0 else XE, y0, 0, yaw)
    zr = HT + .21 + D / 2 * .36
    for i in range(26): x = XW - .4 + i * (W10 + .8) / 26; q.tube(('tile-a', 'tile-b2', 'tile-c')[i % 3], [(x, (YA + YF) / 2, zr + .05), (x + .46, (YA + YF) / 2, zr + .035)], .115, 10)
    put('IfcRoof', 'Tile roof', lv, q, 'GABLE_ROOF', mat='tile-a')


def marks(m, put, pieces, contours=True):
    """Contour lines a metre apart on the ground, and the drop under a house twelve metres deep."""
    k = Kit(); up = .14
    if contours:
        for h in range(math.ceil(Z0 + DEEP), math.floor(Z0 + 8)):
            z = h - Z0; five = h % 5 == 0; w = .09 if five else .035
            for poly, pl, _ in pieces:
                on = [(p, W.z_of(pl, p) - z) for p in poly]; cut_ = [tuple(a[0][i] + (b[0][i] - a[0][i]) * a[1] / (a[1] - b[1]) for i in (0, 1)) for a, b in zip(on, on[1:] + on[:1]) if (a[1] < 0) != (b[1] < 0)]
                if len(cut_) == 2 and math.dist(*cut_) > .01: k.tube('line-5' if five else 'line', [(*cut_[0], z + up), (*cut_[1], z + up)], w, 5)
        put('IfcBuildingElementProxy', 'Contour lines, one metre apart', m.site, k, 'NOTDEFINED', mat='line')
    hi, lo = ground(0, YA), ground(0, YF); k = Kit(); q = [(0, y, ground(0, y) + .2) for y in [BLOCK[1] + .2 + i * .5 for i in range(59)]]; k.tube('mark', q, .06, 6); put('IfcBuildingElementProxy', 'Line of the section', m.site, k, 'NOTDEFINED', mat='mark')
    k = Kit().tube('mark', [(0, YA, hi), (0, YF, hi)], .06, 8).tube('mark', [(0, YF, hi), (0, YF, lo)], .1, 8); [k.lathe('mark', [(0, z - .2), (.2, z), (0, z + .2)], 12, 0, y) for y, z in ((YA, hi), (YF, hi), (YF, lo))]
    for a, b in ((XW, YF), (XE, YF)): k.tube('mark', [(a, b, hi), (a, b, ground(a, b))], .03, 6)
    k.tube('mark', [(XW, YF, hi), (XE, YF, hi), (XE, YA, hi), (XW, YA, hi), (XW, YF, hi)], .04, 6)
    put('IfcBuildingElementProxy', f'The drop under a house 12 m deep: {hi - lo:.1f} m', m.site, k, 'NOTDEFINED', mat='mark')


def body(m, name, pieces, mat, lift=0.0): return m.add('IfcBuildingElementProxy', name, m.site, turned(W.shell(Kit(), pieces, mat, mat), 0, 0, lift), mat=mat, ptype='NOTDEFINED')


def stage(name, path):
    """Pictures of the way there. Each file says so in its title: none of them is the finished house."""
    title = 'Picture for the article, not the finished house: ' + name
    h, m = model('hillside-' + name, title); put = Put(m); s = first.copy(); G = 'IfcGeotechnicalStratum'
    soil = lambda q, n: m.add(G, n, m.site, W.shell(Kit(), q.solid(DEEP), {'g': 'turf', 'c': 'soil-2', 'f': 'turf'}, 'soil', 'soil'), mat='soil', ptype='SOLID')
    x0, x1 = XW - .6, XE + .6
    if name not in ('slope', 'float'):                       # nothing one sees: it tells the map to open its ground over all of the block
        m.add('IfcRamp', 'Opening for the map', m.site, W.shell(Kit(), [(q, p, (p[0], p[1], p[2] - .02), t) for q, p, t in first.p], 'nothing', 'nothing'), mat='nothing', ptype='NOTDEFINED')
    if name in ('walls', 'fill'): left(m, True, name == 'fill'); walls_and_drain(m, put)
    if name == 'slope': marks(m, put, first.p)
    if name == 'lift': soil(dug, 'The hillside after the dig'); [body(m, 'Soil taken out: ' + q[0], q[1], 'red', 7.5) for q in cuts]
    if name == 'hole': soil(dug, 'The hillside after the dig')
    if name == 'float': plain(m, put, round((ground(0, YA) + ground(0, YF)) / 2, 1))
    if name == 'raise':
        z = round(max(ground(x, YA) for x in (XW, 0, XE)) + .1, 1); f = s.fill([W.rect(x0, YF - 1.6, x1, YA + .6)], W.plane(z - .35)); soil(first, 'The hillside'); body(m, 'Fill to raise the house', f, 'blue'); plain(m, put, z)
        k = Kit(); lo = lambda x, y: ground(x, y) - .6
        for a, b in (((x0 - .3, YF - 1.9), (x1 + .3, YF - 1.6)),): n = 12; [k.box('concrete', a[0] + (b[0] - a[0]) * i / n, a[1], lo(a[0] + (b[0] - a[0]) * i / n, a[1]), a[0] + (b[0] - a[0]) * (i + 1) / n, b[1], z, '') for i in range(n)]
        for a in (x0 - .3, x1): n = 14; L = (YA + .6 - YF + 1.6) / n; [k.box('concrete', a, YF - 1.6 + i * L, min(z - .4, lo(a, YF - 1.6 + i * L)), a + .3, YF - 1.6 + (i + 1) * L, z) for i in range(n)]
        put('IfcWall', 'Wall that holds the fill', m.site, k, 'RETAININGWALL', mat='concrete'); print('raise: fill', round(W.volume(f), 1), 'floor', z, 'wall', round(z - min(ground(x, YF - 1.8) for x in (x0, 0, x1)), 1))
    if name == 'dig':
        z = round(min(ground(x, YF) for x in (XW, 0, XE)) + .1, 1); c = s.dig(W.pit(x0, YF - 1.5, x1, YA + .9, z - .35, 1.0, 'wen')); soil(s, 'The hillside after the dig'); body(m, 'Soil taken out', c, 'red-glass'); plain(m, put, z); print('dig: cut', round(W.volume(c), 1), 'floor', z, 'depth', round(ground(0, YA) - z, 1))
    if name == 'step':
        soil(dug, 'The hillside after the dig'); [body(m, q[0], q[1], 'red-glass') for q in cuts]; [body(m, q[0], q[1], 'blue') for q in fills]; walls_and_drain(m, put); bare_house(m, put)
    done(m, path, HOUSE_NOTES)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); f = lambda n: os.path.join(OUT, n)
    if STAGE: stage(STAGE, f(f'hillside-{STAGE}.ifc'))
    else:
        excavation(f('hillside-excavation.ifc')); house(f('hillside-house.ifc'))
        with open(f('hillside-volumes.csv'), 'w', newline='') as t:
            t.write('kind,name,type,volume_in_place_m3,volume_loose_m3\n')
            for q in cuts: t.write(f'cut,{q[0]},{q[2]},{W.volume(q[1]):.3f},{W.volume(q[1]) * LOOSE:.3f}\n')
            for q in fills: t.write(f'fill,{q[0]},{q[2]},{W.volume(q[1]):.3f},{W.volume(q[1]) * swell(q[3]):.3f}\n')
        cut, fill = total(cuts), total(fills); print(f'cut {cut:.1f} m3 in the ground, {cut * LOOSE:.1f} loose; fill {fill:.1f} m3 in place')
        for q in cuts + fills: print(f'  {W.volume(q[1]):8.2f}  {q[2]:16} {q[0]}')
