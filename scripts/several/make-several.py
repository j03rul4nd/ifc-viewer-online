#!/usr/bin/env python3
"""Three made-up models, four versions of each, with changes put by hand, to try
«several at once» (docs/SEVERAL_AT_ONCE.md). Nothing in them is of a real job.

    python3 scripts/several/make-several.py fixtures/several

What has to come out is in fixtures/several/truth.json, written by hand before
any of our code; read-several.py reads the files by itself and says the same.
"""
import importlib.util, json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('mf', os.path.join(here, '..', 'build-timeline', 'make-files.py')); mf = importlib.util.module_from_spec(spec); spec.loader.exec_module(mf)
txt, real = mf.txt, mf.guid
out = sys.argv[1]; os.makedirs(out, exist_ok=True)

class Model(mf.Ifc):
    """`again`: every piece whose name it takes gets another identifier. `mm`: written in millimetres."""
    def __init__(self, tag, name, floors, again=None, mm=False):
        self.tag, self.again, self.mm = tag, again or (lambda n: ''), mm
        mf.guid = lambda n: real(tag + n + self.again(n)); super().__init__('IFC4')
        self.l = [x.replace(txt('Casa inventada'), txt('Obra inventada ' + name)).replace(txt('Casa'), txt('Edificio')) for x in self.l]
        if mm: self.l = [x.replace('.LENGTHUNIT.,$,.METRE.', '.LENGTHUNIT.,.MILLI.,.METRE.') for x in self.l]
        self.sets = []
        for i, n in enumerate(floors): self.floor(n, i * 3)
    def u(self, v): return round(v * 1000, 6) if self.mm else round(v, 6)
    def place(self, x, y, z): return super().place(self.u(x), self.u(y), self.u(z))
    def box(self, x, y, z, w, d, h):
        k = (w, d, h)
        if k not in self.shapes:
            a, b, c = self.u(w), self.u(d), self.u(h)
            p = self.add(f"IFCRECTANGLEPROFILEDEF(.AREA.,$,{self.add(f'IFCAXIS2PLACEMENT2D({self.add(f'IFCCARTESIANPOINT(({a / 2},{b / 2}))')},$)')},{float(a)},{float(b)})")
            s = self.add(f"IFCEXTRUDEDAREASOLID({p},{self.ax},{self.add('IFCDIRECTION((0.,0.,1.))')},{float(c)})")
            self.shapes[k] = self.add(f"IFCSHAPEREPRESENTATION({self.ctx},'Body','SweptSolid',({s}))")
        return self.place(x, y, z), self.add(f"IFCPRODUCTDEFINITIONSHAPE($,$,({self.shapes[k]}))")
    def put(self, kind, name, floor, box, props=None, pset=None):
        i = self.piece(kind, name, floor, box)
        if props: self.pset(pset, [(k, f"IFCLABEL({txt(v)})" if isinstance(v, str) else f"IFCBOOLEAN({'.T.' if v else '.F.'})") for k, v in props.items()], [i])
        return i

# ── Structure: 12 footings, 24 columns, 8 beams, 2 slabs, a level mark without a shape ──
def structure(v):
    new = {'P-01', 'P-02'} if v >= 4 else set()          # two pieces drawn again: another identifier, the same name and place
    f = Model('es', 'estructura', ['Planta baja', 'Planta 1'], lambda n: '*' if n in new else '')
    grid = [(1 + (k % 4) * 4, 1 + (k // 4) * 4) for k in range(12)]
    for k, (x, y) in enumerate(grid):
        n = f'Z-{k + 1:02}'
        if n == 'Z-05' and v == 3: continue                                    # missing only in v3
        f.put('IFCFOOTING', n, 0, (x - .35, y - .35, -.5, 1, 1, .5))
    for i in range(2):
        for k, (x, y) in enumerate(grid):
            n = f'P-{i * 12 + k + 1:02}'; dx = 0; fire = 'R60'
            if n == 'P-03' and v >= 2: dx = .020                               # 20 mm from v2 on
            if n == 'P-07': dx = .003 * (v - 1)                                # 3 mm in each version: nothing from one to the next, 9 mm in all
            if n == 'P-09': dx = 0 if v == 1 else .020 if v < 4 else .050      # in v2 and again in v4
            if n == 'P-12' and v == 4: continue                                # gone in v4
            if 13 <= i * 12 + k + 1 <= 18 and v >= 3: fire = 'R90'             # six pieces, a property, from v3 on
            f.put('IFCCOLUMN', n, i, (x + dx, y, i * 3, .3, .3, 2.75), {'FireRating': fire, 'LoadBearing': True}, 'Pset_ColumnCommon')
    if v >= 3:
        for n, x in (('P-25', 15), ('P-26', 17)): f.put('IFCCOLUMN', n, 0, (x, 11, 0, .3, .3, 2.75), {'FireRating': 'R60', 'LoadBearing': True}, 'Pset_ColumnCommon')   # new in v3
    for k in range(8):
        n = f'V-{k + 1:02}'; h = .5 if n == 'V-02' and v == 2 else .4          # deeper only in v2, and back
        p = {'Status': 'abcd'[v - 1]} if n == 'V-05' else {'Status': 'a'}      # another value in each version
        f.put('IFCBEAM', n, 0, (1.3 + (k % 2) * 4, 1 + (k // 2) * 2.5, 2.75 - .4, 3.7, .3, h), p, 'Pset_BeamCommon')
    for i in range(2): f.put('IFCSLAB', f'L-{i + 1}', i, (0, 0, 2.75 + 3 * i, 14, 10, .25))
    f.put('IFCBUILDINGELEMENTPROXY', 'Cota 0', 0, None)                        # nothing to measure
    if v == 2: f.put('IFCBUILDINGELEMENTPROXY', 'Apeo', 0, (6, 5, 0, .2, .2, 2.7))   # only in v2
    f.end(os.path.join(out, f'S-v{v}.ifc'))

# ── Architecture: 10 walls, 6 doors, 3 rooms; all the identifiers made again in v3 ──
def architecture(v):
    f = Model('aq', 'arquitectura', ['Planta baja'], lambda n: '*' if v >= 3 else '')
    for k in range(10):
        n = f'M-{k + 1:02}'; w = 3.7 if n == 'M-04' and v >= 2 else 3.5        # 200 mm longer from v2 on
        f.put('IFCWALL', n, 0, (.5 + (k % 5) * 4, .5 + (k // 5) * 6, 0, w, .1 + .01 * k, 2.7), None if n == 'M-10' else {'FireRating': 'EI60'}, 'Pset_WallCommon')
    for k in range(6):
        n = f'PT-{k + 1}'
        if n == 'PT-3' and v >= 2: continue                                    # gone in v2
        if n == 'PT-5' and v >= 3: continue                                    # gone in v3, with the new identifiers
        x, sh = f.box(1 + k * 3, 3, 0, .8 + .05 * k, .05, 2.1)
        f.floors[0][1].append(f.add(f"IFCDOOR('{mf.guid(n)}',$,{txt(n)},$,$,{x},{sh},{txt(n)},2.1,{.8 + .05 * k:.2f},.DOOR.,.NOTDEFINED.,$)"))
    for k in range(3):
        x, sh = f.box(1 + k * 5, 1, 0, 4 + k * .5, 4, 2.6)
        r = f.add(f"IFCSPACE('{mf.guid(f'Sala {k + 1}')}',$,{txt(f'Sala {k + 1}')},$,$,{x},{sh},$,.ELEMENT.,.INTERNAL.,$)"); f.rel('IFCRELAGGREGATES', f.floors[0][0], [r])
    f.end(os.path.join(out, f'A-v{v}.ifc'))

# ── Installations: 6 ducts; the whole model 2 m away from v2 on, three values in v3, in millimetres in v4 ──
def installations(v):
    f = Model('in', 'instalaciones', ['Planta baja'], None, v == 4)
    for k in range(6):
        p = {'Status': 'as drawn'} if k < 3 and v < 3 else {'Status': 'checked'} if k < 3 else {}
        if k < 4: p['WorkingPressure'] = '250 Pa'
        f.put('IFCDUCTSEGMENT', f'C-{k + 1}', 0, (1 + (2 if v >= 2 else 0), 1 + k * 1.5, 2.4, 3 + k, .3, .3), p, 'Pset_DuctSegmentTypeCommon')
    f.end(os.path.join(out, f'I-v{v}.ifc'))

for v in (1, 2, 3, 4): structure(v); architecture(v); installations(v)
# One that arrived cut short: it cannot be compared, and nothing in it is «the same».
b = open(os.path.join(out, 'I-v4.ifc'), encoding='ascii').read(); open(os.path.join(out, 'I-v5-cut.ifc'), 'w', encoding='ascii').write(b[:len(b) * 2 // 3])
