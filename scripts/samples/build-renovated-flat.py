#!/usr/bin/env python3
"""The renovation of a third-floor flat in Barcelona's Gothic Quarter, its three states in one IFC4X3 file.

    python scripts/samples/build-renovated-flat.py [out.ifc]     (needs ifcopenshell >= 0.8)

Every element says in the standard set of its class whether it stays (EXISTING), goes (DEMOLISH), comes (NEW)
or only stands during the works (TEMPORARY). Furniture that people carry in and out is OTHER. Two complete homes
stand in the file: the one before, of small rooms in a row, and the one after. Rooms carry their state in a set of ours.
It writes the scenes of the three pictures too (renovation_kit).

MAPPED (OpenStreetMap, ODbL): the outline of the building it stands in and that it has six storeys. EVERYTHING ELSE
IS INVENTED: both plans, walls, finishes, heights and the works are typical of a house between party walls in the old
town. No drawing or photograph of the real building was used, and nobody's home is shown. Not a structural design.

Frame: x along the street front, y into the building, z = 0 at the finished floor of the flat. Same input, same bytes.
"""
import math
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import flat_shapes as F
from flat_shapes import D0, D1, FLOOR, H, MID, TH, TOP, left, right, wall_y
from ifc_model import Model
from mesh_kit import Kit
from renovation_kit import LANGS, Works, one_scene, volume, write_scene

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../../public/models/barcelona-flat/renovated-flat-three-states.ifc')
NOTE = ('Demo model by IFC Viewer Online. Outline and number of storeys of the building: (c) OpenStreetMap contributors (ODbL). The flat before and after, '
        'its rooms, finishes, heights and the works are invented. Not a survey, not a structural design and not anybody\'s home.')
MORE = {
    'paint-green': ('Old distemper, pale green', 'Plaster', (.66, .73, .63), 0), 'paint-blue': ('Old distemper, pale blue', 'Plaster', (.60, .70, .75), 0),
    'paint-cream': ('Old distemper, cream', 'Plaster', (.84, .76, .58), 0), 'paint-pink': ('Old distemper, dusty pink', 'Plaster', (.78, .62, .57), 0),
    'hollow': ('Hollow brick, 7 cm', 'Brick', (.68, .39, .27), 0), 'mortar': ('Mortar bed', 'Mortar', (.60, .58, .54), 0),
    'wool': ('Mineral wool in the partition', 'Insulation', (.78, .68, .40), 0), 'galva': ('Galvanised stud', 'Steel', (.62, .64, .66), 0),
    'concrete': ('Concrete padstone', 'Concrete', (.62, .61, .58), 0), 'prop': ('Steel prop, orange', 'Steel', (.82, .36, .12), 0), 'prop-in': ('Steel prop, inner tube', 'Steel', (.55, .57, .58), 0),
    'plank': ('Pine plank', 'Wood', (.74, .60, .40), 0), 'door-brown': ('Old door, brown gloss', 'Wood', (.40, .25, .15), 0), 'frame-old': ('Old window frame, white gloss', 'Wood', (.80, .78, .72), 0),
    'glass-old': ('Single glazing', 'Glass', (.66, .76, .74), .72), 'plaster-old': ('Suspended ceiling of plaster on reed', 'Plaster', (.80, .78, .71), 0),
    'worn-a': ('Old cement tile, worn, ochre', 'Cement', (.66, .52, .35), 0), 'worn-b': ('Old cement tile, worn, brown', 'Cement', (.43, .31, .23), 0), 'worn-c': ('Old cement tile, worn, grey', 'Cement', (.52, .50, .46), 0),
    'green-t': ('Hydraulic tile, green', 'Cement', (.30, .42, .33), 0), 'rose-t': ('Hydraulic tile, rose', 'Cement', (.63, .41, .34), 0), 'sand-t': ('Hydraulic tile, sand', 'Cement', (.70, .61, .44), 0),
    'patch': ('Cement strip, dark grey', 'Cement', (.27, .28, .29), 0), 'tile-white': ('White wall tile, 15 cm', 'Ceramic', (.82, .83, .80), 0), 'tile-blue': ('Wall tile, washed blue', 'Ceramic', (.50, .64, .68), 0),
    'enamel': ('White enamel', 'Steel', (.86, .86, .83), 0), 'formica': ('Kitchen cupboard, cream laminate', 'Wood', (.77, .69, .50), 0), 'steel-old': ('Old gas pipes, painted', 'Steel', (.70, .67, .60), 0),
    'cloth': ('Printed cover', 'Textile', (.52, .24, .22), 0), 'oilcloth': ('Oilcloth', 'Textile', (.70, .30, .22), 0),
}
m = Model('renovated-flat', 'Flat renovation, three states in one file (demo)', NOTE, (F.LAT, F.LON), F.YAW, 6.0, {**F.MAT, **MORE}, 'Gothic Quarter, Barcelona', 'House between party walls (demo)', long_name='Renovation of a third-floor flat')
LV = m.storey('Floor 3', FLOOR, 'A flat on the street side')
w = Works(m); LIFTED, OLD_FLOORS, NEW_FLOORS = [], [], []


def put(cls, name, k, state, ptype=None, mat=None, shown=None, **more): return w.mark(m.add(cls, name, LV, k, mat, ptype=ptype, **more), state, shown)


# ── What both plans share, and the new one: the shapes of build-gothic-flat ───
NAMES = {
    'Façana al carrer': 'Street front', 'Mitgera esquerra': 'Party wall, left', 'Mitgera dreta': 'Party wall, right', 'Paret del replà i del pati': 'Wall to the landing and the light well', 'Estintolament HEB': None,
    'Enrajolat del bany': 'New bathroom tiles', 'Pati de llums': 'Light well', "Caixa d'escala": 'Walls of the stair', 'Replà': 'Landing', "Tram d'escala": 'Stair flight', "Barana de l'escala": 'Stair railing',
    'Forjat planta': 'Floor slab', 'Biga de fusta esquerra': 'Pine beam, left bay', 'Biga de fusta dreta': 'Pine beam, right bay', 'Revoltons': 'Brick vaults between the beams',
    'Porta dormitori': 'New door of bedroom', 'Porta bany': 'New door of the bathroom', 'Porta vestidor': 'New door of the dressing room', "Porta d'entrada": 'Entrance door', 'Balconera': 'New balcony door',
    'Persiana de llibret': 'Louvred shutters', 'Llosana': 'Balcony slab', 'Barana de ferro': 'Balcony railing', 'Finestra al pati': 'New window to the light well', 'Mobles de cuina': 'New kitchen', 'Illa i tamborets': 'New kitchen island',
    'Sofà': 'Sofa', 'Catifa': 'Rug', 'Taula baixa': 'Coffee table', 'Taula i cadires': 'Dining table and chairs', 'Llit doble': 'Double bed', 'Llit individual': 'Single bed', 'Armari del vestidor': 'New wardrobe', 'Escriptori': 'Desk',
    'Plat de dutxa': 'New shower', 'Lavabo': 'New washbasin', 'Vàter': 'New toilet', 'Llum sala': 'New lamp, living room', 'Llum taula': 'New lamp, table', 'Llum illa': 'New lamp, island', 'Llum dormitori': 'New lamp, bedroom',
    'Llum rebedor': 'New lamp, hall', 'Llum passadís': 'New lamp, passage', 'Llum bany': 'New lamp, bathroom', 'Test amb planta': 'Plant pot',
}
LOOSE = ('Sofà', 'Catifa', 'Taula baixa', 'Taula i cadires', 'Llit doble', 'Llit individual', 'Escriptori', 'Test amb planta')


def share(cls, name, k, state, ptype=None, mat=None, **more):
    if name == 'Paret de càrrega central' or name.startswith('Envà') or name.startswith('Estintolament'): return    # drawn here, piece by piece
    base, n = re.fullmatch(r'(.*?)(?: (\d+))?', name).groups()
    full = NAMES[base] + (f' {n}' if n else '')
    loose = base in LOOSE
    e = put(cls, full, k, 'OTHER' if loose else state, ptype, mat, 'after' if loose else None, **more)
    if base in ('Biga de fusta esquerra', 'Biga de fusta dreta', 'Revoltons') or name == 'Forjat planta 4': LIFTED.append(e)
    if base.startswith('Llum '): LIFTED.append(e)            # they hang in the air when their ceiling is lifted
    return e


F.shell(share); F.fittings(share)

# ── The bearing wall: what stays, what is cut out, what closes an old way through ──
DOOR_KEPT, OLD_WAY, PASSAGE, BATH_WAY = (3.35, 4.17), (5.85, 6.65), F.HALL_GAP, (6.95, 7.73)
CUT_A = [(4.37, 4.62, 2.25, 2.55), (*PASSAGE, 0, 2.55), (5.52, 5.77, 2.25, 2.55)]      # with the pockets of the beam and its padstones
CUT_B = [(6.80, 6.95, 2.08, 2.20), (*BATH_WAY, 0, 2.20), (7.73, 7.88, 2.08, 2.20)]
SKINS = ((MID, MID + .02), (MID + TH - .02, MID + TH))


def wall_piece(holes=None, only=()):
    k = Kit()
    if holes: wall_y(k, 'brick', D0, D1, MID + .02, MID + TH - .02, holes); [wall_y(k, 'plaster', D0, D1, a, b, holes) for a, b in SKINS]
    for a, b, lo, hi in only:
        k.box('brick', MID + .02, a, lo, MID + TH - .02, b, hi)
        for x0, x1 in SKINS: k.box('plaster', x0, a, lo, x1, b, hi)
    return k


k = wall_piece([(*DOOR_KEPT, 0, 2.08), (*OLD_WAY, 0, 2.08)] + CUT_A + CUT_B)
w.measure(put('IfcWall', 'Bearing wall', k, 'EXISTING', 'SOLIDWALL', 'brick'), 'Qto_WallBaseQuantities', Width=TH, NetVolume=volume(k), NetSideArea=volume(k) / TH)
for name, cut in (('Bearing wall, piece cut out for the new passage', CUT_A), ('Bearing wall, piece cut out for the bathroom door', CUT_B)):
    k = wall_piece(only=cut); w.measure(put('IfcWall', name, k, 'DEMOLISH', 'SOLIDWALL', 'brick'), 'Qto_WallBaseQuantities', Width=TH, NetVolume=volume(k), NetSideArea=volume(k) / TH)
k = wall_piece(only=[(*OLD_WAY, 0, 2.08)]); w.measure(put('IfcWall', 'New brick infill of the old way through', k, 'NEW', 'SOLIDWALL', 'brick'), 'Qto_WallBaseQuantities', Width=TH, NetVolume=volume(k), NetSideArea=volume(k) / TH)
k = Kit(); c = MID + TH / 2
for z0, z1, d in ((2.35, 2.365, .1), (2.365, 2.535, .0045), (2.535, 2.55, .1)): k.box('steel', c - d, 4.37, z0, c + d, 5.77, z1)
for y in (4.37, 4.62, 5.52, 5.77): k.box('steel', c - .095, min(y, 5.762), 2.365, c + .095, min(y, 5.762) + .008, 2.535)
put('IfcBeam', 'New steel beam over the passage, HEB 200', k, 'NEW', 'LINTEL', 'steel')
k = Kit()
for a, b in ((4.37, 4.62), (5.52, 5.77)): k.box('concrete', MID + .02, a, 2.25, MID + TH - .02, b, 2.35)
put('IfcBeam', 'New concrete padstones of the steel beam', k, 'NEW', 'LINTEL', 'concrete')
put('IfcBeam', 'New precast lintel over the bathroom door', Kit().box('concrete', MID + .02, 6.80, 2.08, MID + TH - .02, 7.88, 2.20), 'NEW', 'LINTEL', 'concrete')

k = Kit()                                                 # the passage is lined in oak, a finger proud of the plaster
for y0, y1, z0, z1 in ((PASSAGE[0], PASSAGE[0] + .025, 0, 2.35), (PASSAGE[1] - .025, PASSAGE[1], 0, 2.35), (PASSAGE[0] + .025, PASSAGE[1] - .025, 2.325, 2.35)): k.box('oak-b', MID - .015, y0, z0, MID + TH + .015, y1, z1)
for x in (MID - .02, MID + TH):
    for y0, y1, z0, z1 in ((PASSAGE[0] - .06, PASSAGE[0], 0, 2.41), (PASSAGE[1], PASSAGE[1] + .06, 0, 2.41), (PASSAGE[0], PASSAGE[1], 2.35, 2.41)): k.box('oak-b', x, y0, z0, x + .02, y1, z1)
put('IfcCovering', 'New oak lining of the passage', k, 'NEW', 'CLADDING', 'oak-b')

# ── New partitions: two boards a side on studs, open at the top where the ceiling is lifted ──


def stud_wall(along, a, b, c, t, holes=()):
    """From a to b, faces at c and c + t. `holes`: (from, to, head)."""
    k = Kit(); box = (lambda mat, p, q, u, v, z0, z1: k.box(mat, p, u, z0, q, v, z1)) if along == 'x' else (lambda mat, p, q, u, v, z0, z1: k.box(mat, u, p, z0, v, q, z1))
    pen, runs = a, []
    for p, q, hi in list(holes) + [(b, b, 0)]:
        runs.append((pen, p, 0.0)); pen = q
        if q > p: runs.append((p, q, hi))
    s = .025
    for p, q, z in runs:
        if q - p < .01: continue
        box('gyps', p, q, c, c + s, z, TOP); box('gyps', p, q, c + t - s, c + t, z, TOP)
        n = max(1, round((q - p) / .4)); at = [p + i * (q - p - .045) / n for i in range(n + 1)]
        for x in at: box('galva', x, x + .045, c + s, c + t - s, z, TOP - .004)
        for x, y in zip(at, at[1:]): box('wool', x + .045, y, c + s, c + t - s, z, TOP - .03)
    for p, q in ((a, holes[0][0]), (holes[0][1], b)) if holes else ((a, b),):                  # skirting on both sides
        box('skirt', p, q, c - .012, c, 0, .09); box('skirt', p, q, c + t, c + t + .012, 0, .09)
    area = (b - a) * TOP - sum((q - p) * hi for p, q, hi in holes)
    return k, area


for name, args in (('New partition, bedroom - dressing room', ('x', left(4.4) + .29, 3.02, 4.36, .10)), ('New partition, dressing room - passage', ('y', 4.46, 6.36, 2.92, .10, [(5.0, 5.72, 2.08)])),
                   ('New partition, dressing room - hall', ('x', left(6.4) + .29, 3.02, 6.36, .10)), ('New partition, living room - bathroom and bedroom', ('x', MID + TH, right(5.7) - .29, 5.66, .12, [(8.95, 9.77, 2.08)])),
                   ('New partition, bathroom - bedroom', ('y', 5.78, D1, 6.62, .12))):
    k, area = stud_wall(*args); w.measure(put('IfcWall', name, k, 'NEW', 'PARTITIONING', 'gyps'), 'Qto_WallBaseQuantities', Width=args[4], NetSideArea=area, NetVolume=area * args[4], Length=args[2] - args[1], Height=TOP)

# ── The plan before: seven partitions of hollow brick, rooms that open into rooms ──
R = lambda y: right(y) - .29
L_ = lambda y: left(y) + .29
OLD = {  # name: along, from, to, face, paint on the near side, on the far side, openings
    'front room - alcove': ('x', L_(3), MID, 2.95, 'paint-pink', 'paint-pink', [(1.15, 2.95, 2.35)]),
    'alcove - hall': ('x', L_(5.7), MID, 5.62, 'paint-pink', 'paint-green', []),
    'sitting room - front bedroom': ('y', D0, 3.30, 7.25, 'paint-cream', 'paint-blue', []),
    'front rooms - dining room': ('x', MID + TH, R(3.3), 3.30, 'paint-cream', 'paint-green', [(5.00, 5.72, 2.05), (8.35, 9.07, 2.05)]),
    'dining room - inner bedroom': ('y', 3.40, 6.72, 7.95, 'paint-green', 'paint-pink', [(5.62, 6.34, 2.05)]),
    'dining room - bathroom and kitchen': ('x', MID + TH, R(6.8), 6.72, 'paint-green', 'plaster', [(4.72, 5.37, 2.05), (6.75, 7.47, 2.05)]),
    'bathroom - kitchen': ('y', 6.82, D1, 6.15, 'plaster', 'plaster', []),
}
for name, (along, a, b, c, near, far, holes) in OLD.items():
    k = Kit(); hs = [(p, q, 0, hi) for p, q, hi in holes]
    for mat, u, v, top in ((near, c, c + .015, 0), ('hollow', c + .015, c + .085, 0), (far, c + .085, c + .10, 0)): F.wall_x(k, mat, a, b, u, v, hs) if along == 'x' else wall_y(k, mat, a, b, u, v, hs)
    pen = a
    for p, q in [(p, q) for p, q, _ in holes] + [(b, b)]:                                      # a skirting of brown tile
        for u, v in ((c - .012, c), (c + .10, c + .112)): (k.box('worn-b', pen, u, 0, p, v, .10) if along == 'x' else k.box('worn-b', u, pen, 0, v, p, .10)) if p - pen > .02 else None
        pen = q
    area = (b - a) * TOP - sum((q - p) * hi for p, q, hi in holes)
    w.measure(put('IfcWall', 'Old partition, ' + name, k, 'DEMOLISH', 'PARTITIONING', 'hollow'), 'Qto_WallBaseQuantities', Width=.10, NetSideArea=area, NetVolume=area * .10, Length=b - a, Height=TOP)

take = lambda state: (lambda cls, name, k, _s, ptype=None, mat=None, **more: put(cls, name, k, state, ptype, mat, **more))
old = take('DEMOLISH')
for name, x, y, wd, h, t, along, op, side in (('alcove', MID + TH / 2, 3.35, .82, 2.08, TH, 'y', .9, 1), ('hall - dining room', MID + TH / 2, 5.85, .80, 2.08, TH, 'y', 1.2, 1), ('sitting room', 5.00, 3.35, .72, 2.05, .10, 'x', 1.3, -1),
                                              ('front bedroom', 8.35, 3.35, .72, 2.05, .10, 'x', 1.1, -1), ('inner bedroom', 8.00, 5.62, .72, 2.05, .10, 'y', 1.0, 1), ('bathroom', 4.72, 6.77, .65, 2.05, .10, 'x', .5, 1), ('kitchen', 6.75, 6.77, .72, 2.05, .10, 'x', 1.35, 1)):
    F.door(old, 'Old door, ' + name, x, y, wd, h, t, along, 'door-brown', op, side)


def old_leaves(a, b, z0, z1, y, bars):
    """Two thin leaves with single glass, a crossbar and a bolt."""
    k = Kit(); n = 2 if b - a > .8 else 1; wd = (b - a) / n; s = .05
    for i in range(n):
        x = a + i * wd; k.box('frame-old', x, y, z0, x + s, y + .04, z1).box('frame-old', x + wd - s, y, z0, x + wd, y + .04, z1).box('frame-old', x + s, y, z1 - s, x + wd - s, y + .04, z1)
        k.box('frame-old', x + s, y, z0, x + wd - s, y + .04, z0 + (.62 if z0 < .1 else s))
        for z in bars: k.box('frame-old', x + s, y + .005, z - .012, x + wd - s, y + .035, z + .012)
        k.box('glass-old', x + s, y + .017, z0 + (.62 if z0 < .1 else s), x + wd - s, y + .021, z1 - s)
    if n > 1: k.tube('brass', [((a + b) / 2, y + .05, z0 + .3), ((a + b) / 2, y + .05, z1 - .3)], .007, 6)
    return k


for i, (a, b) in enumerate(F.BALC): put('IfcWindow', f'Old balcony door {i + 1}', old_leaves(a, b, .02, 2.54, .405, (1.25, 1.9)), 'DEMOLISH', 'WINDOW', 'frame-old', OverallHeight=2.55, OverallWidth=round(b - a, 3))
for i, (a, b, lo, hi) in enumerate(F.PATIO): put('IfcWindow', f'Old window to the light well {i + 1}', old_leaves(a, b, lo + .005, hi, D1 + .19, ((lo + hi) / 2,)), 'DEMOLISH', 'WINDOW', 'frame-old', OverallHeight=round(hi - lo, 3), OverallWidth=round(b - a, 3))

# ── Floors: tiles of the old rooms that stay, strips where a partition stood, the rest replaced ──
area_of = lambda p: abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1]))) / 2


def laid(k, x0, y0, x1, y1, z=0.0):
    """A finish and the bed it lies on, 2 cm in all."""
    return Kit().merge(k, 0, 0, z).box('mortar', x0, y0, -.0195, x1, y1, z - .0025, '')


def floor(name, k, state, box, where=None, z=0.0, mat=None):
    x0, y0, x1, y1 = box; a = (x1 - x0) * (y1 - y0)
    e = w.measure(put('IfcCovering', name, laid(k, *box, z), state, 'FLOORING', mat), 'Qto_CoveringBaseQuantities', Width=.02, NetArea=a, GrossArea=a)
    if where is not None: where.append(e)
    return e


CARPET = {'default': {}, 'green': {'tile-b': 'green-t', 'tile-c': 'worn-b', 'tile-a': 'sand-t'}, 'rose': {'tile-b': 'rose-t', 'tile-c': 'tile-a', 'tile-a': 'tile-c'}, 'sand': {'tile-b': 'sand-t', 'tile-c': 'rose-t'}, 'worn': {'tile-a': 'worn-a', 'tile-b': 'worn-b', 'tile-c': 'worn-c'}}
hyd = lambda box, kind, border=1: Kit().merge(F.hydraulic(*box, border), swap=CARPET[kind])
for name, box, kind in (('sitting room', (MID + TH, D0, 7.25, 3.30), 'default'), ('front bedroom', (7.35, D0, R(2), 3.30), 'green'), ('dining room', (MID + TH, 3.40, 7.95, 5.66), 'rose'), ('inner bedroom', (8.05, 3.40, R(4.5), 5.66), 'sand'), ('hall', (L_(7.5), 6.46, MID, D1), 'default')):
    floor('Hydraulic tiles kept, ' + name, hyd(box, kind), 'EXISTING', box, mat='tile-a')
for name, box, kind in (('front room', (L_(1.7), D0, MID, 2.95), 'worn'), ('alcove', (L_(4.3), 3.05, MID, 5.62), 'worn'), ('part of the hall', (L_(6.1), 5.72, MID, 6.46), 'default'), ('part of the dining room', (MID + TH, 5.66, 7.95, 6.72), 'rose'), ('part of the inner bedroom', (8.05, 5.66, R(6.2), 6.72), 'sand')):
    floor('Old floor, ' + name, hyd(box, kind, 0 if 'part' in name else 1), 'DEMOLISH', box, OLD_FLOORS, -.004, 'worn-a')
for name, box, mats in (('bathroom', (MID + TH, 6.82, 6.15, D1), ('tile-blue', 'tile-white')), ('kitchen', (6.25, 6.82, R(7.7), D1), ('worn-b', 'sand-t'))):
    x0, y0, x1, y1 = box; k = Kit(); n = round((y1 - y0) / .2)
    for i in range(round((x1 - x0) / .2)):                                                    # a chessboard
        for j in range(n): a, b, c, d = x0 + i * .2, y0 + j * (y1 - y0) / n, min(x1, x0 + (i + 1) * .2), y0 + (j + 1) * (y1 - y0) / n; k[mats[(i + j) % 2]].face((a + .001, b + .001, 0), (c - .001, b + .001, 0), (c - .001, d - .001, 0), (a + .001, d - .001, 0))
    floor('Old floor, ' + name, k, 'DEMOLISH', box, OLD_FLOORS, -.004, mats[0])
for n in ('Dormitori 1', 'Vestidor', 'Passadís', 'Bany', 'Dormitori 2'):
    long, x0, y0, x1, y1, fin = F.ROOMS[n]; name = {'Dormitori 1': 'bedroom 1', 'Vestidor': 'dressing room', 'Passadís': 'passage', 'Bany': 'bathroom', 'Dormitori 2': 'bedroom 2'}[n]
    floor('New floor, ' + name, F.hydraulic(x0, y0, x1, y1, 0) if fin == 'tile' else F.boards(x0, y0, x1, y1), 'NEW', (x0, y0, x1, y1), NEW_FLOORS, mat='tile-a' if fin == 'tile' else 'oak-a')
k, a = Kit(), 0.0
for x0, y0, x1, y1 in ((7.25, D0, 7.35, 3.30), (MID + TH, 3.30, R(3.3), 3.40), (7.95, 3.40, 8.05, 5.66), (MID, PASSAGE[0], MID + TH, PASSAGE[1])):
    k.box('patch', x0 + .002, y0 + .002, -.0195, x1 - .002, y1 - .002, 0.0); a += (x1 - x0) * (y1 - y0)
    if x1 - x0 < .2 or y1 - y0 < .2:
        for u in (0, 1): (k.box('brass', x0 + u * (x1 - x0) - .002, y0, -.01, x0 + u * (x1 - x0) + .002, y1, .001) if x1 - x0 < y1 - y0 else k.box('brass', x0, y0 + u * (y1 - y0) - .002, -.01, x1, y0 + u * (y1 - y0) + .002, .001))
w.measure(put('IfcCovering', 'New strips in the tiles where the old partitions stood', k, 'NEW', 'FLOORING', 'patch'), 'Qto_CoveringBaseQuantities', NetArea=a, GrossArea=a, Width=.02)

new_doors = [(MID, DOOR_KEPT[0], MID + TH, DOOR_KEPT[1]), (MID, BATH_WAY[0], MID + TH, BATH_WAY[1]), (2.92, 5.0, 3.02, 5.72), (8.95, 5.66, 9.77, 5.78)]
old_doors = [(MID, OLD_WAY[0], MID + TH, OLD_WAY[1]), (1.15, 2.95, 2.95, 3.05), (5.00, 3.30, 5.72, 3.40), (8.35, 3.30, 9.07, 3.40), (7.95, 5.62, 8.05, 6.34), (4.72, 6.72, 5.37, 6.82), (6.75, 6.72, 7.47, 6.82)]
for name, state, spots, mat, z, where in (('New oak thresholds', 'NEW', new_doors, 'oak-b', .003, NEW_FLOORS), ('Old stone thresholds', 'DEMOLISH', old_doors, 'stone-bal', -.001, OLD_FLOORS)):
    k = Kit(); a = 0.0
    for x0, y0, x1, y1 in spots: k.box(mat, x0, y0, -.0195, x1, y1, z); a += (x1 - x0) * (y1 - y0)
    where.append(w.measure(put('IfcCovering', name, k, state, 'FLOORING', mat), 'Qto_CoveringBaseQuantities', NetArea=a, GrossArea=a, Width=.02))
put('IfcCovering', 'Stone threshold of the entrance', Kit().box('stone-bal', F.DOOR[0], D1, -.0195, F.DOOR[1], D1 + .28, .001), 'EXISTING', 'FLOORING', 'stone-bal')

# ── Suspended ceilings of the old rooms ───────────────────────────────────────
for name, (x0, y0, x1, y1) in {'dining room': (MID + TH, 3.40, 7.95, 6.72), 'inner bedroom': (8.05, 3.40, R(5), 6.72), 'bathroom': (MID + TH, 6.82, 6.15, D1), 'kitchen': (6.25, 6.82, R(7.7), D1), 'hall': (L_(7), 5.72, MID, D1)}.items():
    k = Kit().box('plaster-old', x0, y0, 2.55, x1, y1, 2.575); a = (x1 - x0) * (y1 - y0)
    for i in range(1, 4):
        x = x0 + i * (x1 - x0) / 4; k.box('plank', x - .02, y0, 2.575, x + .02, y1, 2.62)
        for y in (y0 + .3, y1 - .3): k.tube('galva', [(x, y, 2.62), (x, y, TOP - .1)], .003, 4)
    LIFTED.append(w.measure(put('IfcCovering', 'Old false ceiling, ' + name, k, 'DEMOLISH', 'CEILING', 'plaster-old'), 'Qto_CoveringBaseQuantities', Width=.025, NetArea=a, GrossArea=a))

# ── Old kitchen and bathroom ──────────────────────────────────────────────────
XK = R(8.3); tile = lambda k, mat, x0, x1, y0, y1, z0, z1, side: [k.box(mat, x0 + i * .15 + .001, y0, z0 + j * .15 + .001, min(x1, x0 + (i + 1) * .15) - .001, y1, min(z1, z0 + (j + 1) * .15) - .001, side) for i in range(math.ceil((x1 - x0) / .15 - .01)) for j in range(math.ceil((z1 - z0) / .15 - .01))]
k = Kit()                                                 # a counter built of brick and tiled, cupboards between its piers
for x in (6.25, 7.35, 8.45, 9.35, XK - .08): k.box('hollow', x, 8.02, 0, x + .08, D1, .80)
k.box('mortar', 6.25, 8.0, .80, XK, D1, .86); tile(k, 'tile-white', 6.25, XK, 7.985, 8.0, .80, .875, 'n')
for i in range(int((XK - 6.25) / .15)):
    for j in range(4): k.box('tile-white', 6.251 + i * .15, 8.0 + j * .15 + .001, .86, 6.249 + (i + 1) * .15, min(D1, 8.0 + (j + 1) * .15) - .001, .872, 'b')
for a, b in ((6.33, 7.35), (7.43, 8.45), (8.53, 9.35), (9.43, XK - .08)):
    for u in range(2): x = a + u * (b - a) / 2; k.box('formica', x + .004, 7.99, .08, x + (b - a) / 2 - .004, 8.01, .78); k.soft('chrome', x + (.06 if u else (b - a) / 2 - .09), 7.972, .60, x + (.09 if u else (b - a) / 2 - .06), 7.99, .72, .004)
for j in range(2): k.box('formica', 9.05 + j * .55, D1 - .32, 1.45, 9.59 + j * .55, D1 - .02, 2.10); k.box('door-brown', 9.05 + j * .55 + .25, D1 - .325, 1.5, 9.05 + j * .55 + .29, D1 - .32, 1.6)
put('IfcFurniture', 'Old kitchen, brick counter and cupboards', k, 'DEMOLISH', mat='tile-white')
put('IfcSanitaryTerminal', 'Old kitchen sink', Kit().soft('stone-bal', 7.62, 8.05, .84, 8.42, 8.50, .895, .03).box('worn-c', 7.68, 8.10, .8955, 8.36, 8.44, .897).tube('brass', [(8.02, 8.56, .9), (8.02, 8.56, 1.12), (8.02, 8.40, 1.16), (8.02, 8.34, 1.10)], .012, 8), 'DEMOLISH', 'SINK', 'stone-bal')
k = Kit().soft('enamel', 6.45, 8.04, .872, 7.05, 8.54, .93, .01)
for x in (6.60, 6.90):
    for y in (8.16, 8.41): k.lathe('hob', [(.07, .93), (.07, .945), (.03, .95)], 14, x, y, 't'); k.tube('hob', [(x - .10, y, .957), (x + .10, y, .957)], .006, 4).tube('hob', [(x, y - .10, .957), (x, y + .10, .957)], .006, 4)
put('IfcFurniture', 'Old gas hob', k, 'DEMOLISH', mat='enamel')
k = Kit().soft('enamel', 6.28, D1 - .28, 1.42, 6.68, D1 - .01, 2.12, .03).box('hob', 6.44, D1 - .284, 1.55, 6.52, D1 - .28, 1.62).tube('galva', [(6.48, D1 - .15, 2.12), (6.48, D1 - .15, 2.40), (6.48, D1 + .02, 2.44)], .055, 14)
for x in (6.36, 6.60): k.tube('steel-old', [(x, D1 - .05, .9), (x, D1 - .05, 1.42)], .009, 6)
put('IfcBoiler', 'Old gas water heater', k, 'DEMOLISH', 'WATER', 'enamel')
k = Kit(); hole = F.PATIO[1]
for a, b in ((6.70, hole[0]), (hole[1], XK - .02)): tile(k, 'tile-white', a, b, D1 - .012, D1 - .002, .88, 1.40, 'n')
wtile = lambda k, mat, x0, x1, y0, y1, z1, side: [k.box(mat, x0, y0 + i * .15 + .001, j * .15 + .001, x1, min(y1, y0 + (i + 1) * .15) - .001, (j + 1) * .15 - .001, side) for i in range(math.ceil((y1 - y0) / .15 - .01)) for j in range(round(z1 / .15))]
wtile(k, 'tile-white', 6.253, 6.262, 7.40, D1 - .02, 1.5, 'w')
put('IfcCovering', 'Old kitchen wall tiles', k, 'DEMOLISH', 'CLADDING', 'tile-white')
k = Kit(); hole = F.PATIO[0]
for a, b in ((MID + TH + .01, hole[0]), (hole[1], 6.14)): tile(k, 'tile-blue', a, b, D1 - .012, D1 - .002, 0, 1.5, 'n')
wtile(k, 'tile-blue', 6.138, 6.148, 6.84, D1 - .02, 1.5, 'e'); wtile(k, 'tile-blue', MID + TH + .002, MID + TH + .012, 7.76, D1 - .02, 1.5, 'w')
put('IfcCovering', 'Old bathroom wall tiles', k, 'DEMOLISH', 'CLADDING', 'tile-blue')
k = Kit(); x0, y0, x1, y1 = 5.47, 6.86, 6.135, 8.10     # a short bath, its rim, the hollow
for a, b, c, d in ((x0, y0, x0 + .07, y1), (x1 - .07, y0, x1, y1), (x0 + .07, y0, x1 - .07, y0 + .09), (x0 + .07, y1 - .09, x1 - .07, y1)): k.box('enamel', a, b, 0, c, d, .55)
k.box('enamel', x0 + .07, y0 + .09, .10, x1 - .07, y1 - .09, .16).box('tile-blue', x0 - .008, y0, 0, x0, y1, .52).tube('chrome', [(5.80, y0 + .03, .55), (5.80, y0 + .03, .72), (5.80, y0 + .16, .70)], .013, 8).tube('chrome', [(5.9, y0 + .02, .7), (5.9, y0 + .02, 1.9), (5.9, y0 + .2, 1.93)], .009, 8)
put('IfcSanitaryTerminal', 'Old bath', k, 'DEMOLISH', 'BATH', 'enamel')
put('IfcSanitaryTerminal', 'Old toilet', Kit().lathe('white', [(.10, 0), (.12, .2), (.18, .36), (.19, .41), (.18, .42)], 24, 5.12, 8.17, 't').soft('white', 4.93, 8.16, .30, 5.31, 8.40, .42, .05).lathe('door-brown', [(.19, .42), (.19, .445), (.02, .447)], 24, 5.12, 8.17, 't').soft('white', 4.95, 8.41, .95, 5.29, 8.575, 1.28, .03).tube('white', [(5.12, 8.5, .95), (5.12, 8.5, .36)], .022, 8), 'DEMOLISH', 'TOILETPAN', 'white')
put('IfcSanitaryTerminal', 'Old washbasin', Kit().soft('white', MID + TH + .015, 7.80, .72, MID + TH + .40, 8.30, .84, .05).lathe('white', [(.09, 0), (.07, .3), (.10, .72)], 18, MID + TH + .17, 8.05).tube('chrome', [(MID + TH + .05, 8.05, .84), (MID + TH + .05, 8.05, .98), (MID + TH + .16, 8.05, .97)], .010, 8).box('chrome', MID + TH + .013, 7.82, 1.15, MID + TH + .025, 8.28, 1.75), 'DEMOLISH', 'WASHHANDBASIN', 'white')

# ── Furniture of the old home, carried out before the works ───────────────────
moved = lambda name, k: put('IfcFurniture', name + ' of the old home', k, 'OTHER', shown='before')
TASTE = {'sofa': 'cloth', 'cushion': 'paint-cream', 'rug': 'cloth', 'bed': 'bed', 'door-old': 'door-brown'}
turned = lambda k, x, y, yaw=0.0: Kit().merge(k, x, y, 0, yaw, TASTE)
q = Kit(); F.sofa(q, 0, 0, 1.75, .85); moved('Sofa', turned(q, 5.27, .85, math.pi / 2))
moved('Sideboard', Kit().soft('door-brown', 6.80, 1.0, .08, 7.22, 2.6, .82, .01, 'y').box('hob', 6.85, 1.45, .84, 6.93, 2.15, 1.28).box('door-brown', 6.86, 1.1, 0, 6.9, 1.14, .08).box('door-brown', 6.86, 2.46, 0, 6.9, 2.5, .08))
moved('Bed', turned(F.bed(0, 0, 1.35, 1.9), 9.2, 1.32))
moved('Single bed', turned(F.bed(0, 0, .9, 1.9), 9.35, 4.72))
moved('Big bed', turned(F.bed(0, 0, 1.4, 1.95), 1.35, 3.60))
k = Kit().soft('oilcloth', 5.45, 4.25, .73, 6.75, 5.10, .75, .01).box('door-brown', 5.5, 4.3, .66, 6.7, 5.05, .73)
for x in (5.52, 6.62):
    for y in (4.32, 4.97): k.box('door-brown', x, y, 0, x + .06, y + .06, .66)
for x, y, s in ((5.55, 3.85, 1), (6.25, 3.85, 1), (5.55, 5.05, -1), (6.25, 5.05, -1)):
    b = y if s > 0 else y + .37; k.soft('door-brown', x, y, .43, x + .4, y + .4, .46, .01).soft('door-brown', x + .02, b, .60, x + .38, b + .03, .88, .008, 'x')
    for a in (x + .02, x + .35):
        for d in (y + .02, y + .35): k.box('door-brown', a, d, 0, a + .03, d + .03, .88 if (d == y + .02) == (s > 0) else .43)
moved('Dining table and chairs', k)
moved('Wardrobe', Kit().soft('door-brown', L_(1) + .02, .62, .06, L_(1) + .58, 2.12, 2.05, .01).box('worn-b', L_(1) + .58, 1.365, .1, L_(1) + .585, 1.375, 2.0).box('worn-b', L_(1) + .05, .7, 0, L_(1) + .5, 2.05, .06))
moved('Armchair', turned((lambda q: (F.sofa(q, 0, 0, .95, .8), q)[1])(Kit()), 2.75, .80, .5))
moved('Fridge', Kit().soft('enamel', 9.65, 6.88, .04, 10.22, 7.48, 1.5, .03).box('chrome', 9.64, 7.02, .9, 9.652, 7.05, 1.2))
moved('Coat stand and chest', Kit().soft('door-brown', L_(7) + .02, 6.3, .05, L_(7) + .42, 7.3, .85, .01).tube('door-brown', [(3.7, 8.2, 0), (3.7, 8.2, 1.75)], .02, 8).lathe('door-brown', [(.2, 0), (.05, .05)], 14, 3.7, 8.2))

# ── What carries the beams while the wall is cut: sleeper, props, spreader ────
for i, x in enumerate((3.42, 5.02)):
    side = ('left', 'right')[i]
    put('IfcMember', f'Spreader under the beams, {side}', Kit().soft('plank', x - .075, 4.28, 2.72, x + .075, 5.56, 2.895, .006, 'y'), 'TEMPORARY', 'MEMBER', 'plank')
    put('IfcMember', f'Sleeper plank, {side}', Kit().soft('plank', x - .12, 4.28, .002, x + .12, 5.56, .052, .006, 'y'), 'TEMPORARY', 'MEMBER', 'plank')
    for j, y in enumerate((4.42, 4.92, 5.42)):
        k = Kit().box('prop', x - .07, y - .07, .052, x + .07, y + .07, .060).tube('prop', [(x, y, .06), (x, y, 1.55)], .030, 16).lathe('prop-in', [(.042, 1.50), (.042, 1.62), (.030, 1.63)], 16, x, y, 't')
        k.tube('prop-in', [(x, y, 1.6), (x, y, 2.712)], .024, 14).box('prop', x - .07, y - .07, 2.712, x + .07, y + .07, 2.72).tube('prop-in', [(x - .10, y, 1.56), (x + .10, y, 1.56)], .008, 6)
        put('IfcMember', f'Steel prop, {side} {j + 1}', k, 'TEMPORARY', 'POST', 'prop')

# ── Rooms, before and after ───────────────────────────────────────────────────
rooms = {'BEFORE': {}, 'AFTER': {}}


def room(state, name, pts, category):
    """A room with a body, as a volume of air: viewers keep it hidden until it is asked for."""
    s = m.E('IfcSpace', m.gid(f'space/{state}/{name}'), m.OH, f'{state.capitalize()} {len(rooms[state]) + 1}', None, None, m.E('IfcLocalPlacement', LV.ObjectPlacement, m.AX()),
            m.E('IfcProductDefinitionShape', None, None, [m.E('IfcShapeRepresentation', m.body, 'Body', 'Tessellation', m.faces(Kit().prism('glass', pts, 'z', .01, 2.5)))]), f'{name} ({state.lower()})', 'ELEMENT', 'INTERNAL')
    a = area_of(pts); m.spaces.append((LV, s)); rooms[state][name] = round(a, 1)
    m.E('IfcRelDefinesByProperties', m.gid('rel/qto/' + s.LongName), m.OH, None, None, [s], m.E('IfcElementQuantity', m.gid('qto/' + s.LongName), m.OH, 'Qto_SpaceBaseQuantities', None, None, [m.E('IfcQuantityArea', 'NetFloorArea', None, None, round(a, 2))]))
    m.pset('IFCVO_RoomState', [s], {'State': state, 'Use': category, 'Notice': 'Rooms have no Status in IFC: this set is of IFC Viewer Online'}, s.LongName)


lft = lambda y0, y1, x1=MID: [(L_(y0), y0), (x1, y0), (x1, y1), (L_(y1), y1)]
rgt = lambda y0, y1, x0=MID + TH: [(x0, y0), (R(y0), y0), (R(y1), y1), (x0, y1)]
rect = lambda x0, y0, x1, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
for name, pts, use in (('Front room', lft(D0, 2.95), 'Bedroom'), ('Alcove, no window', lft(3.05, 5.62), 'Bedroom'), ('Hall', lft(5.72, D1), 'Circulation'), ('Sitting room', rect(MID + TH, D0, 7.25, 3.30), 'Living'), ('Front bedroom', rgt(D0, 3.30, 7.35), 'Bedroom'),
                       ('Dining room, no window', rect(MID + TH, 3.40, 7.95, 6.72), 'Living'), ('Inner bedroom, no window', rgt(3.40, 6.72, 8.05), 'Bedroom'), ('Bathroom', rect(MID + TH, 6.82, 6.15, D1), 'Wet room'), ('Kitchen', rgt(6.82, D1, 6.25), 'Kitchen')): room('BEFORE', name, pts, use)
for name, pts, use in (('Living room and kitchen', rgt(D0, 5.66), 'Living'), ('Bedroom 1', lft(D0, 4.36), 'Bedroom'), ('Dressing room', lft(4.46, 6.36, 2.92), 'Storage'), ('Passage', rect(3.02, 4.36, MID, 6.46), 'Circulation'), ('Hall', lft(6.46, D1), 'Circulation'),
                       ('Bathroom', rect(MID + TH, 5.78, 6.62, D1), 'Wet room'), ('Bedroom 2, to the light well', rgt(5.78, D1, 6.74), 'Bedroom')): room('AFTER', name, pts, use)

# ── Data ──────────────────────────────────────────────────────────────────────
B = lambda v: m.E('IfcBoolean', v)
counts = w.close({'IfcBeam': lambda: {'LoadBearing': B(True)}})
wall_out, wall_in = w.total('DEMOLISH', 'NetSideArea', 'IfcWall', 'partition'), w.total('NEW', 'NetSideArea', 'IfcWall', 'partition')
rubble = {'PartitionRubble_m3': w.total('DEMOLISH', 'NetVolume', 'IfcWall', 'partition'), 'BearingWallRubble_m3': w.total('DEMOLISH', 'NetVolume', 'IfcWall', 'bearing'),
          'FloorRubble_m3': sum(w.qto[e]['NetArea'] * .02 for e in OLD_FLOORS), 'CeilingRubble_m3': w.total('DEMOLISH', 'NetArea', 'IfcCovering', 'ceiling') * .025}
totals = {'PartitionRemoved_m2': wall_out, 'PartitionBuilt_m2': wall_in, 'FloorRemoved_m2': sum(w.qto[e]['NetArea'] for e in OLD_FLOORS), 'FloorKept_m2': w.total('EXISTING', 'NetArea', 'IfcCovering', 'hydraulic'), 'FloorNew_m2': sum(w.qto[e]['NetArea'] for e in NEW_FLOORS),
          'CeilingRemoved_m2': w.total('DEMOLISH', 'NetArea', 'IfcCovering', 'ceiling'), **rubble, 'RubbleInPlace_m3': sum(rubble.values()), 'RoomsBefore': len(rooms['BEFORE']), 'RoomsAfter': len(rooms['AFTER']), 'RoomAreaBefore_m2': sum(rooms['BEFORE'].values()), 'RoomAreaAfter_m2': sum(rooms['AFTER'].values())}
totals = {k: round(v, 2) if isinstance(v, float) else v for k, v in totals.items()}
m.pset('IFCVO_RenovationTotals', [LV], {**totals, 'Notice': 'Added up from the quantities of the elements; rubble as it stands in the wall, before it swells in the skip'}, 'totals')
m.pset('Pset_BuildingCommon', [m.facility], {'NumberOfStoreys': 6}, 'b')
m.write(OUT, {'Outline': 'OpenStreetMap contributors, ODbL', 'Interior': 'Invented, before and after; not a survey of any home'})
print(counts, totals, rooms, sep='\n')

# ── Scenes: the same flat, the same camera, one picture each ──────────────────
CAMERA = {'position': [5.6, 22.3, -2.0], 'target': [5.6, 10.9, -5.45]}
TEXT = {
    'before': ('before', f"The flat as it was: {len(rooms['BEFORE'])} rooms, three of them without a window, and seven partitions of hollow brick. Everything drawn here is EXISTING or DEMOLISH in the file."),
    'works': ('the works', f"What goes in yellow, what comes in red, what only stands during the works in blue, what stays in grey. {totals['PartitionRemoved_m2']:.0f} m2 of partition come down and {totals['PartitionBuilt_m2']:.0f} m2 go up."),
    'after': ('after', f"The flat as it will be: {len(rooms['AFTER'])} rooms, a living room of {rooms['AFTER']['Living room and kitchen']:.0f} m2 with three old floors in it, and strips in the tiles where the partitions stood."),
}


def scene(title, words, twin, story=None):
    return {
        'meta': {
            'title': f'Barcelona, Gothic Quarter: the renovation of a flat{title} (demo)',
            'description': words + ' The building it stands in is opened at the third floor.',
            'license': 'CC BY 4.0 (this scene document). Building outlines (c) OpenStreetMap contributors (ODbL).',
            'tags': ['barcelona', 'renovation', 'demolition', 'Status', 'IFC 4.3', 'demo'],
            'place': {'name': 'Gothic Quarter, Barcelona', 'lat': 41.37973, 'lon': 2.17878},
            'createdAt': '2026-12-27T00:00:00Z',
            'notes': ["The flat is invented, before and after. It stands in the outline of a building from OpenStreetMap and shows nobody's home.", 'The colours of demolished and new are ours: the rules change from country to country.', 'The ceiling is lifted away to look inside.'],
        },
        'models': [{'url': '/models/barcelona-flat/renovated-flat-three-states.ifc', 'name': 'renovated-flat-three-states.ifc'}],
        'twin': twin,
        'view': {'map': 'terrain,buildings', 'finish': 'file', 'solar': '2026-06-13T14:30', 'camera': CAMERA},
        **({'story': story} if story else {}),
    }


B4, AF, LIV = len(rooms['BEFORE']), len(rooms['AFTER']), round(rooms['AFTER']['Living room and kitchen'])
OFF, UP = round(totals['PartitionRemoved_m2']), round(totals['PartitionBuilt_m2'])
OPENING = {'position': [6.3, 18.0, 0.2], 'target': [4.7, 11.0, -5.4]}
STORY = [
    ('before', ('Today', 'Hoy', 'Avui', 'Aujourd’hui', 'Heute', 'Oggi', 'Hoje', '現在', '现在', 'วันนี้'), (
        f'A flat between party walls with {B4} small rooms, three of them without a window. The ceiling is lifted away to look inside. Press Next to start the works.',
        f'Un piso entre medianeras con {B4} habitaciones pequeñas, tres de ellas sin ventana. El techo está levantado para mirar dentro. Pulsa Siguiente para empezar la obra.',
        f'Un pis entre mitgeres amb {B4} habitacions petites, tres sense finestra. El sostre està aixecat per mirar a dins. Prem Següent per començar l’obra.',
        f'Un appartement entre murs mitoyens avec {B4} petites pièces, dont trois sans fenêtre. Le plafond est retiré pour voir l’intérieur. Appuyez sur Suivant pour commencer les travaux.',
        f'Eine Wohnung zwischen Brandwänden mit {B4} kleinen Räumen, drei davon ohne Fenster. Die Decke ist abgehoben, damit man hineinsieht. Mit „Weiter“ beginnt der Umbau.',
        f'Un appartamento tra muri comuni con {B4} stanze piccole, tre senza finestra. Il soffitto è tolto per guardare dentro. Premi Avanti per iniziare i lavori.',
        f'Um apartamento entre paredes-meias com {B4} cômodos pequenos, três deles sem janela. O teto foi retirado para ver por dentro. Toque em Próximo para começar a obra.',
        f'両隣と壁を共有する住戸。小さな部屋が {B4} 室あり、うち三室に窓がありません。中が見えるように天井を外しています。「次へ」で工事が始まります。',
        f'一套夹在共用墙之间的公寓，有 {B4} 个小房间，其中三个没有窗。为了看清室内，天花板已移开。点“下一步”开始施工。',
        f'ห้องชุดระหว่างกำแพงร่วม มีห้องเล็ก {B4} ห้อง สามห้องไม่มีหน้าต่าง ยกฝ้าเพดานออกเพื่อให้มองเห็นข้างใน กดถัดไปเพื่อเริ่มงานก่อสร้าง'), CAMERA),
    ('works', ('The works', 'La obra', 'L’obra', 'Les travaux', 'Der Umbau', 'I lavori', 'A obra', '工事中', '施工', 'ระหว่างก่อสร้าง'), (
        f'Yellow goes, red is new, blue only stands during the works, grey stays. {OFF} m² of partitions come down and {UP} m² go up. Each colour is read from the Status in the IFC.',
        f'Lo amarillo se quita, lo rojo es nuevo, lo azul solo está durante la obra y lo gris se queda. Se derriban {OFF} m² de tabiques y se levantan {UP} m². Cada color sale del Status del IFC.',
        f'El groc es treu, el vermell és nou, el blau només hi és durant l’obra i el gris es queda. S’enderroquen {OFF} m² d’envans i se n’aixequen {UP} m². Cada color surt de l’Status de l’IFC.',
        f'Le jaune part, le rouge est neuf, le bleu ne sert que pendant les travaux, le gris reste. {OFF} m² de cloisons tombent et {UP} m² sont montés. Chaque couleur vient du Status de l’IFC.',
        f'Gelb kommt weg, Rot ist neu, Blau steht nur während des Umbaus, Grau bleibt. {OFF} m² Trennwände fallen, {UP} m² kommen dazu. Jede Farbe wird aus dem Status im IFC gelesen.',
        f'Il giallo va via, il rosso è nuovo, il blu c’è solo durante i lavori, il grigio resta. Si abbattono {OFF} m² di tramezzi e se ne costruiscono {UP} m². Ogni colore viene dallo Status dell’IFC.',
        f'O amarelo sai, o vermelho é novo, o azul só fica durante a obra e o cinza permanece. Caem {OFF} m² de divisórias e sobem {UP} m². Cada cor vem do Status no IFC.',
        f'黄色は撤去、赤は新設、青は工事中だけの仮設、灰色は残る部分です。間仕切りを {OFF} m² 撤去し、{UP} m² を新設します。色はすべて IFC の Status から読み取っています。',
        f'黄色拆除，红色新建，蓝色只在施工期间存在，灰色保留。拆掉 {OFF} m² 隔墙，新砌 {UP} m²。每种颜色都读自 IFC 的 Status。',
        f'สีเหลืองรื้อออก สีแดงสร้างใหม่ สีน้ำเงินมีเฉพาะระหว่างงาน สีเทาคงไว้ รื้อผนังกั้น {OFF} ตร.ม. และสร้างใหม่ {UP} ตร.ม. ทุกสีอ่านจาก Status ใน IFC'), CAMERA),
    ('works', ('What holds the wall', 'Qué aguanta el muro', 'Què aguanta el mur', 'Ce qui tient le mur', 'Was die Wand hält', 'Che cosa regge il muro', 'O que segura a parede', '壁を支えるもの', '什么撑住这面墙', 'อะไรค้ำผนังไว้'), (
        'The grey wall carries the floors above, and a wide opening is cut in it. Blue props hold it until the new steel beam is in place. The beam is not calculated: this is a demo.',
        'El muro gris sostiene las plantas de arriba, y en él se abre un hueco ancho. Los puntales azules lo aguantan hasta que está la viga de acero nueva. La viga no está calculada: es una demo.',
        'El mur gris aguanta les plantes de dalt, i s’hi obre un forat ample. Els puntals blaus el sostenen fins que hi ha la biga d’acer nova. La biga no està calculada: és una demo.',
        'Le mur gris porte les étages, et on y ouvre une large baie. Les étais bleus le tiennent jusqu’à la pose de la poutre en acier. La poutre n’est pas calculée : c’est une démo.',
        'Die graue Wand trägt die Geschosse darüber, und in sie wird eine breite Öffnung geschnitten. Blaue Stützen halten sie, bis der neue Stahlträger sitzt. Er ist nicht berechnet: Das ist eine Demo.',
        'Il muro grigio regge i piani superiori, e vi si apre un varco largo. I puntelli blu lo tengono finché non c’è la nuova trave in acciaio. La trave non è calcolata: è una demo.',
        'A parede cinza sustenta os andares de cima, e nela se abre um vão largo. As escoras azuis a seguram até a nova viga de aço estar no lugar. A viga não foi calculada: é uma demo.',
        '灰色の壁は上の階を支えており、そこに広い開口を設けます。新しい鉄骨梁が入るまで、青い支柱が支えます。梁は構造計算をしていないデモです。',
        '灰色的墙承托上面的楼层，要在上面开一个宽洞口。新钢梁就位之前，由蓝色支柱撑住。钢梁未经计算，这只是演示。',
        'ผนังสีเทารับน้ำหนักชั้นบน และจะเจาะช่องกว้างในผนังนี้ เสาค้ำสีน้ำเงินรับไว้จนกว่าคานเหล็กใหม่จะเข้าที่ คานนี้ไม่ได้คำนวณ เป็นเพียงตัวอย่าง'), OPENING),
    ('after', ('After', 'Después', 'Després', 'Après', 'Danach', 'Dopo', 'Depois', '完成後', '完工后', 'หลังเสร็จ'), (
        f'{AF} rooms, and a living room of {LIV} m² where several rooms stood. The old tiles stay, with plain strips where the partitions were.',
        f'{AF} estancias y un salón de {LIV} m² donde había varias habitaciones. Las baldosas antiguas se quedan, con tiras lisas donde estaban los tabiques.',
        f'{AF} estances i una sala de {LIV} m² on hi havia diverses habitacions. Les rajoles antigues es queden, amb tires llises on hi havia els envans.',
        f'{AF} pièces et un séjour de {LIV} m² là où il y en avait plusieurs. Les anciens carreaux restent, avec des bandes unies à la place des cloisons.',
        f'{AF} Räume und ein Wohnraum von {LIV} m², wo vorher mehrere Zimmer waren. Die alten Fliesen bleiben, mit glatten Streifen anstelle der Trennwände.',
        f'{AF} ambienti e un soggiorno di {LIV} m² dove c’erano più stanze. Le vecchie piastrelle restano, con strisce lisce al posto dei tramezzi.',
        f'{AF} cômodos e uma sala de {LIV} m² onde havia vários quartos. Os ladrilhos antigos ficam, com faixas lisas onde estavam as divisórias.',
        f'{AF} 室になり、複数の部屋があった場所に {LIV} m² の居間ができます。古いタイルは残し、間仕切りの跡は無地の帯にします。',
        f'{AF} 个房间，原来的几间房变成 {LIV} m² 的客厅。旧花砖保留，原隔墙处是素色条带。',
        f'{AF} ห้อง และห้องนั่งเล่น {LIV} ตร.ม. ตรงที่เคยเป็นหลายห้อง กระเบื้องเก่ายังอยู่ มีแถบเรียบตรงที่เคยเป็นผนังกั้น'), CAMERA),
]
never = lambda view: LIFTED + (NEW_FLOORS if view == 'works' else [])
if len(sys.argv) < 2:
    for view, (title, text) in TEXT.items():
        write_scene(f'barcelona-flat-renovation-{view}', scene(', ' + title, text + ' One IFC 4.3 file holds the three pictures; each scene shows one of them, by the Status of the elements.', w.rules(view, never(view), OLD_FLOORS)))
    # All three in one scene, for the tour: each step shows its own.
    twin, story = one_scene(w, [(view, dict(zip(('en', *LANGS), title)), dict(zip(('en', *LANGS), words)), camera) for view, title, words, camera in STORY], never=never, quiet=lambda v: OLD_FLOORS)
    write_scene('barcelona-flat-renovation', scene('', 'A flat before, during and after its works, from one IFC 4.3 file.', twin, story))
