#!/usr/bin/env python3
"""Made-up files to try «How it gets built». Nothing in them is of a real job.

    python3 -I scripts/build-timeline/make-files.py fixtures/build-timeline
    python3 -I scripts/build-timeline/make-files.py <folder> 60000     one big file, for measuring

The same small house of three floors, told in every way that days come in an IFC.
"""
import hashlib, os, sys, zipfile
from datetime import date, timedelta

A = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'
def guid(name):
    n = int(hashlib.sha256(name.encode()).hexdigest(), 16)
    return A[n % 4] + ''.join(A[(n >> (2 + 6 * i)) % 64] for i in range(21))
def txt(s):
    out = ''
    for c in s: out += c if ord(c) < 128 else '\\X2\\%04X\\X0\\' % ord(c)
    return "'" + out.replace("'", "''") + "'"
D = lambda s: date.fromisoformat(s)

class Ifc:
    def __init__(self, schema):
        self.schema, self.l, self.n = schema, [], 0
        self.o = self.add("IFCCARTESIANPOINT((0.,0.,0.))"); self.ax = self.add(f"IFCAXIS2PLACEMENT3D({self.o},$,$)")
        self.ctx = self.add(f"IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,{self.ax},$)")
        units = self.add("IFCUNITASSIGNMENT((" + ','.join([self.add("IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)"), self.add("IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)"), self.add("IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)"), self.add("IFCSIUNIT(*,.TIMEUNIT.,$,.SECOND.)")]) + "))")
        # The old version wants somebody to be behind every thing.
        self.own = '$'
        if schema == 'IFC2X3':
            who = self.add("IFCPERSONANDORGANIZATION(%s,%s,$)" % (self.add("IFCPERSON($,'Nobody',$,$,$,$,$,$)"), self.add("IFCORGANIZATION($,'Made up',$,$,$)")))
            self.own = self.add("IFCOWNERHISTORY(%s,%s,$,.ADDED.,$,$,$,0)" % (who, self.add("IFCAPPLICATION(%s,'1','make-files.py','made-up')" % self.add("IFCORGANIZATION($,'Made up',$,$,$)"))))
        self.project = self.root('IFCPROJECT', 'project', 'Casa inventada', f"$,$,$,$,({self.ctx}),{units}")
        self.site = self.root('IFCSITE', 'site', 'Solar', f"$,$,{self.place(0, 0, 0)},$,$,.ELEMENT.,$,$,$,$,$")
        self.building = self.root('IFCBUILDING', 'building', 'Casa', f"$,$,{self.place(0, 0, 0)},$,$,.ELEMENT.,$,$,$")
        self.rel('IFCRELAGGREGATES', self.project, [self.site]); self.rel('IFCRELAGGREGATES', self.site, [self.building])
        self.floors, self.shapes = [], {}
    def add(self, s): self.n += 1; self.l.append(f"#{self.n}={s};"); return f"#{self.n}"
    def root(self, kind, key, name, rest): return self.add(f"{kind}('{guid(key)}',{self.own},{txt(name)},$,{rest[2:]})" if rest.startswith('$,') else f"{kind}('{guid(key)}',{self.own},{txt(name)},{rest})")
    def rel(self, kind, one, many): return self.add(f"{kind}('{guid(kind + one + many[0])}',{self.own},$,$,{one},({','.join(many)}))")
    def place(self, x, y, z): return self.add(f"IFCLOCALPLACEMENT($,{self.add(f'IFCAXIS2PLACEMENT3D({self.add(f'IFCCARTESIANPOINT(({float(x)},{float(y)},{float(z)}))')},$,$)')})")
    def box(self, x, y, z, w, d, h):
        k = (w, d, h)
        if k not in self.shapes:
            p = self.add(f"IFCRECTANGLEPROFILEDEF(.AREA.,$,{self.add(f'IFCAXIS2PLACEMENT2D({self.add(f'IFCCARTESIANPOINT(({w / 2},{d / 2}))')},$)')},{float(w)},{float(d)})")
            s = self.add(f"IFCEXTRUDEDAREASOLID({p},{self.ax},{self.add('IFCDIRECTION((0.,0.,1.))')},{float(h)})")
            self.shapes[k] = self.add(f"IFCSHAPEREPRESENTATION({self.ctx},'Body','SweptSolid',({s}))")
        return self.place(x, y, z), self.add(f"IFCPRODUCTDEFINITIONSHAPE($,$,({self.shapes[k]}))")
    def floor(self, name, z):
        f = self.root('IFCBUILDINGSTOREY', 'floor ' + name, name, f"$,$,{self.place(0, 0, z)},$,$,.ELEMENT.,{float(z)}"); self.floors.append((f, [])); return len(self.floors) - 1
    def piece(self, kind, name, floor, box, tail='$', tag=None):
        pl, sh = self.box(*box) if box else (self.place(0, 0, 0), '$')
        new = self.schema != 'IFC2X3'
        rest = {'IFCFOOTING': '.STRIP_FOOTING.', 'IFCSLAB': '.FLOOR.', 'IFCROOF': '.FLAT_ROOF.', 'IFCSTAIR': '.STRAIGHT_RUN_STAIR.'}.get(kind) or {'IFCSTAIRFLIGHT': '$,$,$,$' + (',$' if new else ''), 'IFCBUILDINGELEMENTPROXY': '$' if new else '$'}.get(kind, '$' if new else None)
        i = self.add(f"{kind}('{guid(name)}',{self.own},{txt(name)},$,$,{pl},{sh},{txt(tag or name.upper())}{',' + rest if rest else ''})")
        if floor is not None: self.floors[floor][1].append(i)
        return i
    def pset(self, name, props, of):
        s = self.add(f"IFCPROPERTYSET('{guid(name + of[0])}',{self.own},{txt(name)},$,({','.join(self.add(f'IFCPROPERTYSINGLEVALUE({txt(n)},$,{v},$)') for n, v in props)}))")
        self.add(f"IFCRELDEFINESBYPROPERTIES('{guid('tie' + name + of[0])}',{self.own},$,$,({','.join(of)}),{s})")
    def end(self, path):
        self.rel('IFCRELAGGREGATES', self.building, [f for f, _ in self.floors])
        for f, l in self.floors:
            if l: self.add(f"IFCRELCONTAINEDINSPATIALSTRUCTURE('{guid('in' + f)}',{self.own},$,$,({','.join(l)}),{f})")
        head = f"ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [CoordinationView]','Made up to try the timeline: not a real job'),'2;1');\nFILE_NAME('{os.path.basename(path)}','2027-01-01T00:00:00',(''),(''),'make-files.py','made-up','');\nFILE_SCHEMA(('{self.schema}'));\nENDSEC;\nDATA;\n"
        open(path, 'w', encoding='ascii').write(head + '\n'.join(self.l) + '\nENDSEC;\nEND-ISO-10303-21;\n')

def house(f, extra=False, lacks=()):
    """The pieces by their name. `extra`: one more; `lacks`: these are not there."""
    p = {}
    def put(kind, name, floor, box, **k):
        if name not in lacks: p[name] = f.piece(kind, name, floor, box, **k)
    for i, n in enumerate(['Planta baja', 'Planta 1', 'Planta 2', 'Cubierta']): f.floor(n, i * 3)
    put('IFCFOOTING', 'Cimentación', 0, (-.3, -.3, -.6, 10.6, 7.6, .6)); 
    for i in range(3):
        z = 3 * i
        put('IFCSLAB', f'Forjado {i}', i, (0, 0, z, 10, 7, .25))
        for k in range(6): put('IFCCOLUMN', f'Pilar {i}.{k + 1}', i, (.1 + (k % 3) * 4.75, .1 + (k // 3) * 6.5, z + .25, .3, .3, 2.75))
        for k, b in enumerate([(.5, .15, 4.3, .2), (5.25, .15, 4.3, .2), (.5, 6.65, 4.3, .2), (5.25, 6.65, 4.3, .2)]): put('IFCWALL', f'Muro {i}.{k + 1}', i, (b[0], b[1], z + .25, b[2], b[3], 2.75))
    put('IFCROOF', 'Cubierta plana', 3, (-.2, -.2, 9, 10.4, 7.4, .3))
    st = p['Escalera'] = f.piece('IFCSTAIR', 'Escalera', 0, None); fl = []
    for i in range(2): p[f'Tramo {i + 1}'] = f.piece('IFCSTAIRFLIGHT', f'Tramo {i + 1}', None, (4 + i * 1.1, 2, .25 + i * 3, 1, 3, 2.75)); fl.append(p[f'Tramo {i + 1}'])
    f.rel('IFCRELAGGREGATES', st, fl)
    put('IFCBUILDINGELEMENTPROXY', 'Andamio', 0, (-1.4, -1.4, 0, 12.8, .7, 9.5))
    put('IFCBUILDINGELEMENTPROXY', 'Caseta vieja', 0, (12, 1, 0, 3, 3, 2.4))
    put('IFCBUILDINGELEMENTPROXY', 'Árbol', 0, (-4, 5, 0, 1, 1, 5))
    if extra: p['Marquesina'] = f.piece('IFCSLAB', 'Marquesina', 0, (3, -2, 2.6, 4, 2, .15))
    return p

# name, inside of, kind, from, to, pieces, really from, really to, how it is written
def plan(later=0):
    w = lambda s, from_floor=1: (D(s) + timedelta(days=later)).isoformat() if later else s
    t = [
        ('Preparación', None, 'NOTDEFINED', None, None, [], None, None, ''),
        ('Derribar la caseta', 'Preparación', 'DEMOLITION', '2027-03-01', '2027-03-03', ['Caseta vieja'], '2027-03-01', '2027-03-02', ''),
        # Five days at midnight: from the 4th to the 8th, and not to the 9th.
        ('Cimentar', 'Preparación', 'CONSTRUCTION', '2027-03-04', '2027-03-08', ['Cimentación'], '2027-03-04', '2027-03-10', 'midnight'),
        ('Estructura', None, 'NOTDEFINED', None, None, [], None, None, ''),
        # Half past eleven at night in Madrid is another day in London: the day is the one written.
        ('Montar el andamio', 'Estructura', 'INSTALLATION', '2027-03-15', '2027-03-16', ['Andamio'], '2027-03-15', '2027-03-16', 'zone'),
        ('Desmontar el andamio', 'Estructura', 'DISMANTLE', w('2027-05-10'), w('2027-05-11'), ['Andamio'], None, None, ''),
    ]
    for i, s in enumerate(['2027-03-09', '2027-03-23', '2027-04-06']):
        b = D(s) + timedelta(days=later if i else 0); d = lambda n: (b + timedelta(days=n)).isoformat()
        real = lambda a, z: (d(a), d(z)) if i == 0 else (d(a), None) if i == 1 and a == 0 else (None, None)
        t += [(f'Encofrar forjado {i}', 'Estructura', 'CONSTRUCTION', d(0), d(3), [f'Forjado {i}'], *real(0, 5), ''), (f'Hormigonar forjado {i}', 'Estructura', 'CONSTRUCTION', d(4), d(6), [f'Forjado {i}'], *real(6, 8), ''),
              (f'Pilares {i}', 'Estructura', 'CONSTRUCTION', d(7), d(10), [f'Pilar {i}.{k}' for k in range(1, 7)], *real(9, 11), 'zulu')]
    t += [('Escalera', 'Estructura', 'CONSTRUCTION', w('2027-04-12'), w('2027-04-16'), ['Escalera'], None, None, ''),
          ('Cerramientos', None, 'NOTDEFINED', w('2027-04-19'), w('2027-05-07'), ['Muro 2.1'], None, None, '')]
    for i, s in enumerate(['2027-04-19', '2027-04-26', '2027-05-03']): t.append((f'Muros {i}', 'Cerramientos', 'CONSTRUCTION', w(s), w((D(s) + timedelta(days=4)).isoformat()), [f'Muro {i}.{k}' for k in range(1, 5)], None, None, ''))
    t += [('Cubierta', None, 'NOTDEFINED', w('2027-05-03'), w('2027-05-07'), ['Cubierta plana'], None, None, ''), ('Impermeabilizar', 'Cubierta', 'CONSTRUCTION', w('2027-05-03'), w('2027-05-05'), [], None, None, ''),
          ('Revisar los muros', None, 'INSPECTION', w('2027-05-20'), w('2027-05-20'), ['Muro 0.1'], None, None, ''), ('Podar', None, 'MAINTENANCE', '2027-05-20', '2027-05-20', ['Árbol'], None, None, ''),
          ('Entrega', None, 'NOTDEFINED', w('2027-05-28'), w('2027-05-28'), [], None, None, 'milestone')]
    return t
WAITS = [('Derribar la caseta', 'Cimentar'), ('Cimentar', 'Encofrar forjado 0'), ('Encofrar forjado 0', 'Hormigonar forjado 0'), ('Hormigonar forjado 0', 'Pilares 0'), ('Pilares 0', 'Encofrar forjado 1'), ('Pilares 2', 'Cubierta')]

def new(f, p, tasks, real, schedules=(('Plan de obra', 'PLANNED'),)):
    ids = {}
    for sn, kind in schedules:
        wp = f.add(f"IFCWORKSCHEDULE('{guid(sn)}',$,{txt(sn)},$,$,$,'2027-01-01T00:00:00',$,$,$,$,'2027-03-01T08:00:00','2027-05-28T18:00:00',{'.' + kind + '.' if kind else '$'})")
        ids = {}; kids = {}
        for i, (n, up, k, a, z, its, ra, rz, how) in enumerate(tasks if sn != 'Línea base' else plan()):
            ho, hz = ('08:00:00', '18:00:00')
            s, e, dur = (f'{a}T{ho}', f'{z}T{hz}', '$') if a else ('', '', '$')
            if how == 'midnight': s, e, dur = f'{a}T00:00:00', f'{(D(z) + timedelta(days=1)).isoformat()}T00:00:00', "'P5D'"
            if how == 'zone': s, e = f'{a}T00:30:00+02:00', f'{z}T23:30:00+02:00'
            if how == 'zulu': s, e = f'{a}T00:30:00Z', f'{z}T23:30:00Z'
            q = lambda v: f"'{v}'" if v else '$'
            r = (q(ra and f'{ra}T08:00:00'), q(rz and f'{rz}T18:00:00')) if real else ('$', '$')
            tt = f.add(f"IFCTASKTIME($,$,$,$,{dur},{q(s)},{q(e)},$,$,$,$,$,$,$,$,$,{r[0]},{r[1]},$,$)") if a or r[0] != '$' else '$'
            ids[n] = f.add(f"IFCTASK('{guid(sn + n)}',$,{txt(n)},$,$,'T{i + 1:02}',$,$,$,{'.T.' if how == 'milestone' else '.F.'},$,{tt},.{k}.)")
            if up: kids.setdefault(up, []).append(ids[n])
            for x in its:
                if x in p: f.add(f"IFCRELASSIGNSTOPRODUCT('{guid(sn + n + x)}',$,$,$,({ids[n]}),$,{p[x]})")
        for up, l in kids.items(): f.rel('IFCRELNESTS', ids[up], l)
        f.add(f"IFCRELASSIGNSTOCONTROL('{guid('of' + sn)}',$,$,$,({','.join(ids[n] for n, up, *_ in tasks if not up)}),$,{wp})")
        for a, b in WAITS: f.add(f"IFCRELSEQUENCE('{guid(sn + a + b)}',$,$,$,{ids[a]},{ids[b]},$,.FINISH_START.,$)")

def old(f, p, tasks):
    """IFC2x3: the days are things, and the control goes through IfcRelAssignsTasks."""
    cal = lambda s: f.add(f"IFCCALENDARDATE({int(s[8:10])},{int(s[5:7])},{int(s[:4])})")
    at = lambda s, h: f.add(f"IFCDATEANDTIME({cal(s)},{f.add(f'IFCLOCALTIME({h},0,0.,$,$)')})")
    sch = f.add(f"IFCWORKSCHEDULE('{guid('2x3')}',{f.own},'Plan de obra',$,$,'P-1',{cal('2027-01-01')},$,$,$,$,{cal('2027-03-01')},$,.PLANNED.,$)")
    ids, kids = {}, {}
    for i, (n, up, k, a, z, its, *_, how) in enumerate(tasks):
        ids[n] = f.add(f"IFCTASK('{guid('2x3' + n)}',{f.own},{txt(n)},$,$,'T{i + 1:02}',$,$,{'.T.' if how == 'milestone' else '.F.'},$)")
        if up: kids.setdefault(up, []).append(ids[n])
        c = '$'
        if a:
            days = (D(z) - D(a)).days + 1
            s, e, dur = (at(a, 0), at((D(z) + timedelta(days=1)).isoformat(), 0), f'{days * 86400}.') if how == 'midnight' else (cal(a), at(z, 18), '$')
            c = f.add(f"IFCSCHEDULETIMECONTROL('{guid('time' + n)}',{f.own},$,$,$,$,$,$,{s},$,$,$,{e},{dur},$,$,$,$,$,$,$,$,$)")
        f.add(f"IFCRELASSIGNSTASKS('{guid('rat' + n)}',{f.own},$,$,({ids[n]}),$,{sch},{c})")
        # The way some programs of then did it: the elements go into the task.
        l = [p[x] for x in its if x in p]
        if l: f.add(f"IFCRELASSIGNSTOPROCESS('{guid('rap' + n)}',{f.own},$,$,({','.join(l)}),$,{ids[n]},$)")
    for up, l in kids.items(): f.rel('IFCRELNESTS', ids[up], l)

def xlsx(path, rows):
    esc = lambda s: str(s).replace('&', '&amp;').replace('<', '&lt;')
    cell = lambda v: f'<c s="1"><v>{(v - date(1899, 12, 30)).days}</v></c>' if isinstance(v, date) else f'<c t="inlineStr"><is><t>{esc(v)}</t></is></c>'
    files = {'[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
        '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
        'xl/workbook.xml': '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Plan" sheetId="1" r:id="rId1"/></sheets></workbook>',
        'xl/_rels/workbook.xml.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
        'xl/styles.xml': '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font/></fonts><fills count="1"><fill/></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14" applyNumberFormat="1"/></cellXfs></styleSheet>',
        'xl/worksheets/sheet1.xml': '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + ''.join(f'<row r="{i + 1}">{"".join(cell(v) for v in r)}</row>' for i, r in enumerate(rows)) + '</sheetData></worksheet>'}
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
        for n, s in files.items(): z.writestr(zipfile.ZipInfo(n), '<?xml version="1.0" encoding="UTF-8"?>' + s)

def big(folder, n):
    f = Ifc('IFC4'); wide = 60; floors = max(1, n // (wide * wide // 2)); made = 0; t0 = D('2027-01-04')
    wp = f.add(f"IFCWORKSCHEDULE('{guid('big')}',$,'Plan',$,$,$,'2027-01-01T00:00:00',$,$,$,$,'2027-01-01T08:00:00',$,.PLANNED.)"); all_ = []
    for k in range(floors + 1):
        if made >= n: break
        f.floor(f'Planta {k}', k * 3); row = []
        for i in range(min(wide * wide // 2, n - made)):
            x, y = i % wide, i // wide; row.append(f.piece('IFCCOLUMN' if i % 3 else 'IFCWALL', f'P{k}.{i}', k, (x * 3, y * 6, k * 3, .5, .5 if i % 3 else 5, 2.8))); made += 1
            if len(row) == 20 or made == n:
                s = t0 + timedelta(days=k * 12 + (i // 20) % 12); tt = f.add(f"IFCTASKTIME($,$,$,$,$,'{s}T08:00:00','{s + timedelta(days=5)}T18:00:00',$,$,$,$,$,$,$,$,$,$,$,$,$)")
                t = f.add(f"IFCTASK('{guid(f't{k}.{i}')}',$,'Lote {k}.{i // 20}',$,$,$,$,$,$,.F.,$,{tt},.CONSTRUCTION.)"); all_.append(t)
                for x_ in row: f.add(f"IFCRELASSIGNSTOPRODUCT('{guid(t + x_)}',$,$,$,({t}),$,{x_})")
                row = []
    f.add(f"IFCRELASSIGNSTOCONTROL('{guid('big of')}',$,$,$,({','.join(all_)}),$,{wp})")
    f.end(os.path.join(folder, f'made-up-{n}.ifc'))

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); at = lambda n: os.path.join(out, n)
    if len(sys.argv) > 2: big(out, int(sys.argv[2])); sys.exit()
    f = Ifc('IFC4'); new(f, house(f), plan(), True); f.end(at('house-planned-and-real.ifc'))
    f = Ifc('IFC4'); new(f, house(f, extra=True, lacks={'Muro 2.4'}), [*plan(7), ('Marquesina', None, 'CONSTRUCTION', '2027-05-24', '2027-05-25', ['Marquesina'], None, None, '')], False); f.end(at('house-second-version.ifc'))
    f = Ifc('IFC4'); new(f, house(f), plan(7), False, (('Plan de ahora', 'PLANNED'), ('Línea base', 'BASELINE'))); f.end(at('house-two-schedules.ifc'))
    f = Ifc('IFC2X3'); old(f, house(f), plan()); f.end(at('house-2x3.ifc'))
    f = Ifc('IFC4'); p = house(f)
    for n, x in p.items():
        i = 1 if n in ('Cimentación',) or ' 0' in n else 2 if ' 1' in n else 3
        d = {'Forjado': '1%d/03/2027' % i, 'Pilar': '2%d/03/2027' % i, 'Muro': '1%d/04/2027' % i}.get(n.split(' ')[0])
        if n in ('Árbol', 'Caseta vieja'): continue
        f.pset('Obra', [('Fase de obra', f"IFCLABEL({txt(f'Fase {i}')})"), ('Phase Created', "IFCLABEL('New Construction')"), *([('Fecha de montaje', f"IFCLABEL('{d}')")] if d else [])], [x])
    f.end(at('house-phases.ifc'))
    f = Ifc('IFC4'); house(f); f.end(at('house-no-dates.ifc'))
    rows = [(x, a, z) for _n, _u, _k, a, z, its, *_ in plan() for x in its if a and x != 'Escalera']
    seen, table = set(), []
    for x, a, z in rows:
        if x in seen or x in ('Andamio', 'Árbol', 'Caseta vieja'): continue
        seen.add(x); table.append((x, D(a), D(z)))
    table += [('Pilar 9.9', D('2027-04-01'), D('2027-04-02')), ('Tabique suelto', D('2027-04-01'), D('2027-04-02'))]
    es = lambda d: d.strftime('%d/%m/%Y')
    open(at('house-plan.csv'), 'w', encoding='utf-8').write('Código;Descripción;Comienzo;Fin\n' + ''.join(f'{x.upper()};{x};{es(a)};{es(z)}\n' for x, a, z in table))
    xlsx(at('house-plan.xlsx'), [('GlobalId', 'Pieza', 'Comienzo', 'Fin'), *[(guid(x), x, a, z) for x, a, z in table]])
