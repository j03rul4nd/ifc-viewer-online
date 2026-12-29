"""One block of flats as a Model: its materials, and the parts every block has (stairs, lifts, windows, flats, fittings)."""
import math
import os
import random

import housing_kit as H
from housing_kit import plate, floor
from ifc_model import Model
from mesh_kit import Kit

PI = math.pi
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/models/housing')
NOTE = 'Demo, not a project and not a survey. The outline is the one OpenStreetMap has for this plot; the building is invented and is not the one that stands there. Every size is a typical value.'

# name, category, colour, transparency
MATERIALS = {
    'plaster': ('White paint', 'Plaster', (.86, .85, .82), 0), 'plaster-in': ('Plaster of the flats', 'Plaster', (.88, .87, .84), 0), 'ceil': ('Ceiling paint', 'Plaster', (.90, .90, .88), 0),
    'paint-low': ('Washable paint of the common walls', 'Paint', (.62, .66, .64), 0), 'concrete': ('Concrete', 'Concrete', (.62, .61, .58), 0), 'concrete-2': ('Concrete, worn', 'Concrete', (.57, .56, .53), 0),
    'screed': ('Screed', 'Concrete', (.55, .54, .51), 0), 'party': ('Party wall render', 'Render', (.72, .66, .57), 0), 'slab-edge': ('Slab edge', 'Concrete', (.80, .78, .73), 0),
    'terrazzo': ('Terrazzo treads', 'Terrazzo', (.74, .71, .65), 0), 'terrazzo-2': ('Terrazzo risers', 'Terrazzo', (.64, .61, .56), 0), 'strip': ('Anti-slip strip', 'Carborundum', (.24, .23, .22), 0),
    'tile-1': ('Stoneware floor', 'Ceramic', (.67, .64, .58), 0), 'tile-2': ('Stoneware floor, light', 'Ceramic', (.70, .67, .61), 0), 'tile-3': ('Stoneware floor, second tone', 'Ceramic', (.65, .62, .56), 0), 'tile-b': ('Floor border', 'Ceramic', (.36, .35, .34), 0),
    'rail': ('Oak handrail', 'Wood', (.47, .32, .19), 0), 'rail-bar': ('Steel bars, painted', 'Steel', (.20, .21, .22), 0), 'steel': ('Brushed steel', 'Steel', (.70, .71, .72), 0), 'steel-2': ('Steel panel', 'Steel', (.60, .62, .63), 0), 'steel-dark': ('Dark steel', 'Steel', (.19, .20, .21), 0),
    'alu': ('Anodised aluminium', 'Aluminium', (.72, .72, .70), 0), 'frame': ('Window frame', 'Aluminium', (.27, .28, .29), 0), 'sill': ('Sill stone', 'Stone', (.77, .74, .68), 0), 'blind': ('Roller shutter', 'Aluminium', (.80, .78, .72), 0),
    'glass': ('Window glass', 'Glass', (.55, .66, .70), .68), 'glass-guard': ('Laminated glass', 'Glass', (.66, .78, .78), .62), 'mirror': ('Mirror', 'Glass', (.76, .80, .82), 0),
    'curtain': ('Curtain', 'Textile', (.80, .74, .64), 0), 'net': ('Net curtain', 'Textile', (.93, .92, .88), .25), 'door-oak': ('Flat door, oak', 'Wood', (.50, .35, .22), 0), 'door-oak-2': ('Moulding, oak', 'Wood', (.42, .29, .18), 0), 'door-white': ('Inside door', 'Wood', (.90, .89, .86), 0), 'door-steel': ('Service door', 'Steel', (.52, .56, .58), 0),
    'groove': ('Joint', 'Shadow gap', (.17, .17, .17), 0), 'plate': ('White enamel', 'Steel', (.88, .88, .86), 0), 'plate-2': ('Grey enamel', 'Steel', (.70, .71, .70), 0), 'ink': ('Lettering', 'Vinyl', (.08, .08, .09), 0), 'number': ('Floor number', 'Vinyl', (.20, .34, .40), 0),
    'light': ('Lamp', 'Light', (1.0, .96, .88), 0), 'light-soft': ('Lit button', 'Light', (.95, .93, .84), 0), 'lamp-red': ('Red display', 'Light', (.86, .16, .10), 0), 'lamp-amber': ('Amber lamp', 'Light', (.95, .60, .10), 0), 'screen': ('Screen', 'Glass', (.32, .55, .68), 0), 'exit': ('Safety green', 'Vinyl', (.05, .48, .28), 0), 'red': ('Fire red', 'Steel', (.70, .08, .07), 0),
    'felt': ('Dark felt', 'Textile', (.14, .14, .14), 0), 'mat-a': ('Coir mat', 'Textile', (.48, .36, .22), 0), 'mat-b': ('Blue rug', 'Textile', (.28, .36, .46), 0), 'locker': ('Parcel locker', 'Steel', (.22, .38, .46), 0), 'cup': ('Cupboard door', 'Wood', (.76, .74, .69), 0), 'paper-b': ('Notice', 'Paper', (.74, .82, .86), 0), 'paper-c': ('Notice, yellow', 'Paper', (.90, .82, .52), 0),
    'wood-a': ('Oak', 'Wood', (.62, .45, .28), 0), 'wood-b': ('Oak, second tone', 'Wood', (.54, .38, .23), 0), 'wood-c': ('Oak, light', 'Wood', (.68, .52, .34), 0), 'oak-a': ('Oak boards', 'Wood', (.64, .49, .33), 0), 'oak-b': ('Oak boards, second tone', 'Wood', (.58, .43, .28), 0), 'oak-c': ('Oak boards, light', 'Wood', (.70, .55, .38), 0),
    'bath-a': ('Bathroom tile', 'Ceramic', (.60, .63, .63), 0), 'bath-b': ('Bathroom tile, second tone', 'Ceramic', (.55, .58, .58), 0), 'bath-c': ('Wall tile', 'Ceramic', (.84, .86, .84), 0), 'kitchen': ('Kitchen fronts', 'Wood', (.83, .83, .79), 0), 'worktop': ('Worktop', 'Stone', (.30, .30, .30), 0),
    'sofa-a': ('Sofa, grey', 'Textile', (.48, .50, .52), 0), 'sofa-b': ('Sofa, ochre', 'Textile', (.66, .48, .24), 0), 'sofa-c': ('Sofa, green', 'Textile', (.30, .40, .34), 0), 'cloth-a': ('White cloth', 'Textile', (.90, .89, .85), 0), 'cloth-b': ('Blue cloth', 'Textile', (.35, .47, .62), 0), 'cloth-c': ('Red cloth', 'Textile', (.66, .28, .24), 0), 'cloth-d': ('Green cloth', 'Textile', (.44, .56, .42), 0),
    'soil': ('Soil', 'Soil', (.23, .17, .12), 0), 'clay': ('Clay', 'Ceramic', (.66, .38, .26), 0), 'bark': ('Bark', 'Wood', (.35, .28, .21), 0), 'leaf-a': ('Leaves', 'Plant', (.36, .49, .24), 0), 'leaf-b': ('Leaves, light', 'Plant', (.45, .57, .30), 0), 'leaf-c': ('Leaves in shade', 'Plant', (.26, .37, .18), 0),
    'paint-a': ('Blue paint', 'Steel', (.16, .33, .50), 0), 'paint-b': ('Red paint', 'Steel', (.62, .17, .14), 0), 'paint-dark': ('Dark paint', 'Steel', (.17, .18, .19), 0), 'rubber': ('Rubber', 'Rubber', (.10, .10, .10), 0),
    'awn-a': ('Awning, cream', 'Textile', (.86, .80, .67), 0), 'awn-b': ('Awning, green', 'Textile', (.27, .42, .33), 0),
    'galva': ('Galvanised steel', 'Steel', (.64, .66, .67), 0), 'galva-2': ('Duct flange', 'Steel', (.50, .52, .53), 0), 'pv': ('Solar cells', 'Silicon', (.06, .09, .17), 0),
    'car-a': ('Car, white', 'Steel', (.82, .82, .80), 0), 'car-b': ('Car, grey', 'Steel', (.38, .40, .42), 0), 'car-c': ('Car, blue', 'Steel', (.14, .24, .40), 0), 'car-d': ('Car, red', 'Steel', (.50, .11, .10), 0), 'car-glass': ('Car glass', 'Glass', (.08, .10, .12), 0),
    'line': ('Bay marking', 'Paint', (.88, .87, .80), 0), 'sign-y': ('Safety yellow', 'Paint', (.90, .70, .10), 0), 'sign-b': ('Mandatory blue', 'Vinyl', (.10, .32, .60), 0), 'gate': ('Garage door', 'Steel', (.56, .58, .58), 0),
    'can': ('Bin, second tone', 'Plastic', (.24, .26, .27), 0), 'can-y': ('Lid, yellow', 'Plastic', (.88, .72, .12), 0), 'can-b': ('Lid, blue', 'Plastic', (.14, .34, .60), 0), 'can-g': ('Lid, green', 'Plastic', (.20, .45, .24), 0),
    'gravel': ('Roof gravel', 'Stone', (.60, .58, .54), 0), 'gravel-2': ('Roof gravel, second tone', 'Stone', (.55, .53, .49), 0), 'roof-tile': ('Roof tile', 'Ceramic', (.63, .40, .30), 0), 'roof-tile-2': ('Roof tile, second tone', 'Ceramic', (.57, .35, .26), 0), 'coping': ('Coping', 'Aluminium', (.46, .47, .47), 0),
}
CORRIDOR = {
    'pan-1': ('Ceramic panel', 'Ceramic', (.80, .75, .66), 0), 'pan-2': ('Ceramic panel, light', 'Ceramic', (.83, .78, .69), 0), 'pan-3': ('Ceramic panel, second tone', 'Ceramic', (.76, .71, .62), 0), 'pan-4': ('Ceramic panel, earth', 'Ceramic', (.58, .40, .30), 0), 'pan-5': ('Ceramic panel, earth light', 'Ceramic', (.62, .44, .33), 0),
    'brick-1': ('Base stone', 'Stone', (.47, .43, .39), 0), 'brick-2': ('Base stone, light', 'Stone', (.51, .47, .43), 0), 'backing': ('Backing of the panels', 'Render', (.22, .21, .20), 0), 'stucco-2': ('Brick of the stacks', 'Brick', (.60, .44, .35), 0),
}
CORE = {
    'stucco': ('Lime render', 'Render', (.80, .66, .47), 0), 'stucco-1': ('Lime render, light', 'Render', (.82, .69, .50), 0), 'stucco-3': ('Lime render, second tone', 'Render', (.77, .63, .44), 0), 'stucco-2': ('Stack render', 'Render', (.72, .60, .46), 0), 'joint': ('Drawn joint', 'Render', (.62, .49, .33), 0),
    'stone': ('Montjuic sandstone', 'Stone', (.70, .63, .52), 0), 'stone-2': ('Montjuic sandstone, second tone', 'Stone', (.65, .58, .47), 0), 'stone-3': ('Montjuic sandstone, light', 'Stone', (.74, .67, .56), 0), 'mould': ('Mouldings', 'Stone', (.83, .77, .66), 0),
    'iron': ('Wrought iron', 'Iron', (.10, .11, .11), 0), 'shutter-green': ('Louvre shutter', 'Wood', (.20, .33, .27), 0), 'wood-white': ('Painted window', 'Wood', (.86, .85, .80), 0), 'well': ('Light well paint', 'Render', (.88, .84, .74), 0),
    'hyd-1': ('Hydraulic tile, cream', 'Cement tile', (.80, .75, .64), 0), 'hyd-2': ('Hydraulic tile, red', 'Cement tile', (.56, .27, .21), 0), 'hyd-3': ('Hydraulic tile, grey', 'Cement tile', (.42, .45, .45), 0), 'marble': ('Marble dado', 'Stone', (.80, .78, .74), 0), 'marble-2': ('Marble dado, veined', 'Stone', (.76, .74, .70), 0), 'shutter-shop': ('Shop shutter', 'Steel', (.58, .59, .57), 0),
}
GALLERY = {
    'concrete-paint': ('Painted concrete', 'Concrete', (.82, .80, .75), 0), 'concrete-paint-2': ('Painted concrete, rain-marked', 'Concrete', (.78, .76, .71), 0), 'concrete-paint-3': ('Painted concrete, light', 'Concrete', (.84, .82, .77), 0), 'concrete-cap': ('Concrete cap', 'Concrete', (.70, .69, .65), 0), 'accent': ('Accent paint', 'Concrete', (.60, .42, .34), 0), 'accent-2': ('Accent paint, light', 'Concrete', (.64, .46, .37), 0),
    'vinyl-1': ('Gallery floor sheet', 'PVC', (.47, .50, .49), 0), 'vinyl-2': ('Gallery floor sheet, light', 'PVC', (.50, .53, .52), 0), 'tatami': ('Tatami', 'Straw', (.66, .64, .42), 0), 'tatami-2': ('Tatami, turned', 'Straw', (.61, .60, .39), 0), 'door-jp': ('Flat door, steel', 'Steel', (.36, .47, .45), 0), 'door-jp-2': ('Flat door, steel, cream', 'Steel', (.72, .68, .58), 0), 'frost': ('Frosted board', 'Fibre cement', (.80, .81, .79), 0), 'stucco-2': ('Vent stack', 'Concrete', (.70, .69, .65), 0),
}


def plot(lat0, lon0, a, b):
    """Lat/lon of a corner and the turn of a front, from its two corners in metres round a point."""
    return (lat0 + a[1] / 111132.0, lon0 + a[0] / (111320 * math.cos(math.radians(lat0)))), math.atan2(b[1] - a[1], b[0] - a[0])


def flip(k, w):
    """The mirror image of a piece, x to w - x."""
    o = Kit()
    for mat, m in k.m.items():
        me = o[mat]
        for t in m.f: me.f.append(tuple(me.p(w - m.v[i][0], m.v[i][1], m.v[i][2]) for i in reversed(t)))
    return o


def snap(k):
    """To the millimetre, without the slivers that leaves: a file a sixth smaller and nothing to see."""
    o = Kit()
    for mat, m in k.m.items():
        q = o[mat]
        for t in m.f: q.face(*[tuple(round(c, 3) for c in m.v[i]) for i in t])
    return o


class House:
    """A Model with the pieces of housing_kit at hand, and the parts every block has."""

    def __init__(self, key, title, place, yaw, ground, extra, site, zone, W, D, seed, crs=None):
        self.m = Model(key, title, NOTE, place, yaw, ground, {**MATERIALS, **extra}, site, title, zone=zone)
        if crs: c = self.m.f.by_type('IfcProjectedCRS')[0]; c.Name, c.Description, c.GeodeticDatum = crs
        self.W, self.D, self.r, self.n = W, D, random.Random(seed), {}
        self.works, self.state = None, 'EXISTING'       # a house with works in it says of each piece what becomes of it (renovation_kit)

    def put(self, cls, name, lv, shape, build=None, **k):
        if build is not None: self.m.shared(shape, lambda: snap(build()))
        elif not isinstance(shape, str): shape = snap(shape)
        q = self.n[(lv.id(), name)] = self.n.get((lv.id(), name), 0) + 1
        e = self.m.add(cls, f'{name}, {lv.Name.lower()}' + (f', {q}' if q > 1 else ''), lv, shape, **k)
        return self.works.mark(e, self.state) if self.works else e

    # ── Openings ──
    def win(self, lv, x, z, w, h, y=0.0, yaw=0.0, sort='window', **k):
        """A window with its blind and curtain at some height: never the same twice in a row."""
        blind = k.pop('blind', None)
        if blind is None: blind = self.r.choice((0, 0, .25, .5, .5, .75, 1))
        cur = k.pop('curtain', None) or self.r.choice(('sides', 'net', 'net', None))
        key = f'win/{w}/{h}/{blind}/{cur}/{sorted(k.items())}'
        self.put('IfcWindow', 'Window', lv, key, lambda: H.window(w, h, 'frame', blind, curtain=cur, **k), x=x, y=y, z=z, yaw=yaw, ptype='WINDOW')

    def flat(self, lv, name, x, y, w, d, yaw, beds, mirror, n, **k):
        """The inside of a flat, its room and its area."""
        key = f'flat/{w:.2f}/{d:.2f}/{beds}/{mirror}/{n % 3}/{sorted(k.items())}'
        self.put('IfcBuildingElementProxy', f'Partitions and furniture of {name}', lv, key, lambda: (lambda q: flip(q, w) if mirror else q)(H.flat_inside(w, d, beds, n % 3, **k)), x=x, y=y, yaw=yaw)
        self.m.space(name, f'Home with {beds} bedroom' + ('s' if beds > 1 else ''), lv, w * d, 2.6)

    # ── Stairs and lift ──
    def stair(self, lvs, heights, tr, w=1.0, gap=.25, land=1.1, going=.28, steps=None, name='Stair', wall_side=True, tread='terrazzo', riser='terrazzo-2', rail='rail', last_rail=True):
        """One dog-leg stair through all storeys. `tr` turns (x, y) of the stair into the building, with its yaw."""
        (ox, oy, yaw) = tr; c, s = math.cos(yaw), math.sin(yaw); at = lambda x, y: {'x': ox + x * c - y * s, 'y': oy + x * s + y * c}
        for i, (lv, h) in enumerate(zip(lvs, heights)):
            n = (steps or {}).get(h) or 2 * round(h / .167 / 2); g = H.dogleg(h, n, going, w, gap, land); key = f'{name}/{h}'
            props = {'Riser_mm': round(g['rise'] * 1000), 'Going_mm': round(going * 1000), 'ClearWidth_m': float(w), 'Risers': n}
            self.put('IfcStairFlight', f'{name}, first flight', lv, key + '/a', lambda: H.flight(n // 2, g['rise'], going, w, tread, riser), **at(w + gap, land), yaw=yaw, ptype='STRAIGHT', props=props if i == 0 else None)
            self.put('IfcStairFlight', f'{name}, second flight', lv, key + '/b', lambda: H.flight(n // 2, g['rise'], going, w, tread, riser), **at(w, land + g['run']), z=g['zmid'], yaw=yaw + PI, ptype='STRAIGHT')
            self.put('IfcSlab', f'{name}, half landing', lv, key + '/mid', lambda: plate(Kit(), None, 'ceil', 'terrazzo-2', 0, 0, 2 * w + gap, land, -.2, 0).merge(floor(Kit(), ('tile-1', 'tile-2', 'tile-3'), 0, 0, 2 * w + gap, land, .4, .4, 0.0)), **at(0, g['mid']), z=g['zmid'], yaw=yaw, ptype='LANDING')
            last = i == len(lvs) - 1
            self.put('IfcRailing', f'{name}, rail round the well', lv, key + f'/rail/{i == 0}/{last}', lambda: H.well_rail(h, n, going, w, gap, land, rail, last=last, first=i == 0), **at(0, 0), yaw=yaw, ptype='HANDRAIL', props={'Height_m': .95} if i == 0 else None)
            if wall_side:
                L = g['run']; up = g['rise'] * (n // 2 - 1)
                self.put('IfcRailing', f'{name}, wall handrail', lv, key + '/w1', lambda: flip(H.wall_rail(L, up, .95 + g['rise'], rail), 0), **at(2 * w + gap, land), yaw=yaw, ptype='HANDRAIL')
                self.put('IfcRailing', f'{name}, wall handrail', lv, key + '/w1', None, **at(0, land + g['run']), z=g['zmid'], yaw=yaw + PI, ptype='HANDRAIL')
            if last and last_rail:                      # the last storey has no flight over it: the well is closed there
                top = lvs[i]; self.put('IfcRailing', f'{name}, guard at the top', top, key + '/top', lambda: H.guard(w + gap, 1.0, 'bars'), **at(w, land - .06), z=h, yaw=yaw, ptype='GUARDRAIL')

    def lift(self, lvs, labels, x, y, yaw, bottom, top, park, w=.9):
        """Landing doors on every storey, the cabin at one of them, its guide rails and counterweight in the shaft."""
        for lv, lab in zip(lvs, labels): self.put('IfcDoor', 'Lift door', lv, f'lift/{lab}', lambda: H.lift_front(lab, w=w), x=x, y=y, yaw=yaw, ptype='DOOR')
        self.put('IfcTransportElement', 'Lift cabin', lvs[park], 'lift-car', H.lift_car, x=x, y=y, yaw=yaw, ptype='ELEVATOR', props={'Capacity_kg': 450, 'Persons': 6, 'DoorWidth_m': float(w)})
        z0 = lvs[0].Elevation; k = Kit()
        for s in (-1, 1): k.box('galva', s * .68 - .02, .85, bottom - z0, s * .68 + .02, .95, top - z0)
        k.box('concrete-2', -.45, 1.62, (bottom + top) / 2 - z0, .45, 1.72, (bottom + top) / 2 - z0 + 1.6)
        for q in (-.1, 0, .1): k.tube('steel-dark', [(q, .9, (lvs[park].Elevation - z0) + 2.4), (q, .9, top - z0)], .008, 5)
        self.put('IfcTransportElement', 'Lift guides, ropes and counterweight', lvs[0], k, x=x, y=y, yaw=yaw, ptype='ELEVATOR')

    # ── What hangs on the walls of a landing or a corridor ──
    def fit(self, lv, what, x, y, yaw=0.0, z=0.0, **k):
        cls, name, build, ptype = {
            'exit': ('IfcLightFixture', 'Emergency lamp', lambda: H.exit_lamp(1), 'SECURITYLIGHTING'), 'exit-l': ('IfcLightFixture', 'Emergency lamp', lambda: H.exit_lamp(-1), 'SECURITYLIGHTING'),
            'ext': ('IfcFireSuppressionTerminal', 'Fire extinguisher', H.extinguisher, 'NOTDEFINED'), 'riser': ('IfcFireSuppressionTerminal', 'Dry riser outlet', H.dry_riser, 'FIREHYDRANT'),
            'lamp': ('IfcLightFixture', 'Ceiling lamp', H.ceiling_lamp, 'POINTSOURCE'), 'line': ('IfcLightFixture', 'Line lamp', H.line_lamp, 'DIRECTIONSOURCE'), 'switch': ('IfcSwitchingDevice', 'Light button', H.light_switch, 'TOGGLESWITCH'),
            'board': ('IfcFurniture', 'Notice board', H.notice_board, 'NOTDEFINED'), 'bench': ('IfcFurniture', 'Bench', H.bench, 'NOTDEFINED'), 'mirror': ('IfcFurniture', 'Mirror', H.mirror_panel, 'NOTDEFINED'),
        }[what]
        self.put(cls, name, lv, 'fit/' + what, build, x=x, y=y, z=z, yaw=yaw, ptype=ptype, **k)

    def write(self, name): self.m.write(os.path.join(OUT, name), {'PlotFrom': 'OpenStreetMap contributors, ODbL', 'Building': 'Invented'}); H.save_letters()
