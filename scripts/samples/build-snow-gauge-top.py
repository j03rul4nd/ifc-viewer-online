#!/usr/bin/env python3
"""The snow gauge at the top of the gondola of Reinswald (South Tyrol), as IFC4X3.

    python scripts/samples/build-snow-gauge-top.py [out.ifc]     (needs ifcopenshell >= 0.8)

WHAT IS REAL: the place is near the measuring point "Bergstation Pichlberg" that the Open Data Hub
South Tyrol publishes (2,130 m), and the ground is the one the map draws (reinswald-ground.json).
WHAT IS NOT: the gauge. Its design is ours, its sizes are typical, and where exactly people there read
the depth is not published. The file holds no depth: the scene reads it, with its date.
"""
import json
import os
import sys

import snow_gauge as G
from ifc_model import Model
from mesh_kit import Kit

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../../public/models/ski/reinswald-snow-gauge-top.ifc')
g = json.load(open(os.path.join(HERE, 'reinswald-ground.json')))['top']
NOTE = ('Demo model by IFC Viewer Online. The gauge is invented, with typical sizes; it stands near the measuring point "Bergstation Pichlberg" of the '
        'Open Data Hub South Tyrol (CC0). Not made from, checked against or approved by the operator. The file holds no snow depth.')
m = Model('reinswald-snow-gauge-top', 'Snow gauge at the top of a gondola (demo)', NOTE, place=(g['lat'], g['lon']), yaw=g['yaw'], ground=g['z'], zone=32,
          materials={**G.MATERIALS, 'rope': ('Marker rope, orange', 'Plastic', (0.92, 0.33, 0.05), 0), 'pole': ('Bamboo pole', 'Wood', (0.72, 0.58, 0.34), 0)},
          site='Reinswald, top of the gondola', facility='Snow measuring field (demo)', facility_class='IfcFacility')
F, m.own_words = m.facility, True
for cls, name, kit, ptype, otype, desc in G.gauge('top'):
    e = m.add(cls, name, F, kit, ptype=ptype, otype=otype, desc=desc)
    if cls == 'IfcSensor': sensor = e
for name, props in G.psets(m.E, 'top', *g['point']): m.pset(name, [sensor], props, 'top')

# Four poles and a rope keep people off the snow that is measured.
C = [(-1.5, -1.6), (2.6, -1.6), (2.6, 1.7), (-1.5, 1.7)]
for i, (x, y) in enumerate(C): m.add('IfcMember', f'Field pole {i + 1}', F, Kit().lathe('pole', [(0.024, -0.9), (0.02, 1.35)], 10, 0, 0, 't'), x=x, y=y, ptype='POST')
for i, (a, b) in enumerate(zip(C[1:], C[2:] + C[:1])):                       # open towards the reader
    path = [(a[0] + (b[0] - a[0]) * t / 8, a[1] + (b[1] - a[1]) * t / 8, 1.15 - 0.16 * (1 - (t / 4 - 1) ** 2)) for t in range(9)]
    m.add('IfcRailing', f'Field rope {i + 1}', F, Kit().tube('rope', path, 0.012, 6), ptype='USERDEFINED', otype='Marker rope')
m.write(OUT, {'PlanPosition': 'Beside the mapped top of the gondola (OpenStreetMap, ODbL)', 'Dimensions': 'Typical', 'OperatorDrawingUsed': False})
