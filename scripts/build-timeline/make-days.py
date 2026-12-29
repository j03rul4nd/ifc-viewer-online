"""MADE-UP days for a real model, only for testing: python3 -I make-days.py <out.csv> <first day> <days> <a.ifc> [b.ifc ...]
Each piece of the file gets a day by the order in which the file writes it. They say nothing about how it was built."""
import re, sys
from datetime import date, timedelta
out, first, span, files = sys.argv[1], date.fromisoformat(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
KIND = r"IFC(?:WALL|SLAB|COLUMN|BEAM|DOOR|WINDOW|PLATE|MEMBER|COVERING|RAILING|STAIR|ROOF|FOOTING|PILE|CURTAINWALL|BUILDINGELEMENTPROXY|FURNI|FLOW|DUCT|PIPE|VALVE|LIGHT|AIRTERMINAL|FIRESUPPRESSION|SANITARY|OUTLET|CABLE|ELECTRIC|UNITARY|REINFORCING|GEOGRAPHIC|SENSOR|ALARM|SWITCHING|PUMP|FAN|BOILER|MECHANICAL)\w*"
ROW = re.compile(r"^#\d+\s*=\s*(" + KIND + r")\(\s*'([0-9A-Za-z_$]{22})'")
with open(out, 'w') as o:
    o.write('GlobalId;Tarea inventada;Comienzo;Fin\n'); every = 0
    for f in files:
        ids = [m.group(2) for l in open(f, encoding='latin-1') if (m := ROW.match(l)) and not re.search(r'TYPE$|STYLE$|PROPERTIES$', m.group(1))]
        for i, g in enumerate(ids): a = first + timedelta(days=span * i // max(1, len(ids))); o.write(f'{g};Inventada;{a:%d/%m/%Y};{a + timedelta(days=5):%d/%m/%Y}\n')
        every += len(ids); print(len(ids), f.rsplit('/', 1)[-1])
print(every, 'pieces with a made-up day')
