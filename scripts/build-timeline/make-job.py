#!/usr/bin/env python3
"""A made-up job of four models of two buildings, to try several at once on the bar
(docs/JOB_IN_TIME.md, truths 1, 2 and 5). Nothing in it is of a real job.

    python3 scripts/build-timeline/make-job.py fixtures/build-timeline/job

  A-structure     Edificio A   days in its tasks
  A-architecture  Edificio A   days in its tasks, and walls with the same names as in A-structure
  B-installations Edificio B   no days: they come from the tables
  B-grounds       Edificio B   no days at all: it stands still
  plan-1.csv      the installations alone          (plan 1 of the job, with the tasks of the files)
  plan-2.csv      structure and installations      (plan 2: the architecture goes on with its tasks)
  plan-3.csv      the three of them                (plan 3)
"""
import csv, importlib.util, json, os, sys
from datetime import date, timedelta
spec = importlib.util.spec_from_file_location('mf', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'make-files.py')); mf = importlib.util.module_from_spec(spec); spec.loader.exec_module(mf)
D, guid, txt = mf.D, mf.guid, mf.txt
real_guid = mf.guid

class Part(mf.Ifc):
    """The same writer, with identifiers of its own: two files of a job share none."""
    def __init__(self, tag, building): mf.guid = lambda n: real_guid(tag + n); super().__init__('IFC4'); self.l = [x.replace(txt('Casa'), txt(building)).replace(txt('Casa inventada'), txt('Obra inventada ' + tag)) for x in self.l]; self.tag = tag
    def tasks(self, name, l, waits):
        wp = self.add(f"IFCWORKSCHEDULE('{mf.guid(name)}',$,{txt(name)},$,$,$,'2027-01-01T00:00:00',$,$,$,$,'2027-03-01T08:00:00',$,.PLANNED.)"); ids, kids = {}, {}
        for n, up, a, z, its in l:
            tt = self.add(f"IFCTASKTIME($,$,$,$,$,'{a}T08:00:00','{z}T18:00:00',$,$,$,$,$,$,$,$,$,$,$,$,$)") if a else '$'
            ids[n] = self.add(f"IFCTASK('{mf.guid('t' + n)}',$,{txt(n)},$,$,$,$,$,$,.F.,$,{tt},.CONSTRUCTION.)")
            if up: kids.setdefault(up, []).append(ids[n])
            for x in its: self.add(f"IFCRELASSIGNSTOPRODUCT('{mf.guid(n + x)}',$,$,$,({ids[n]}),$,{x})")
        for up, k in kids.items(): self.rel('IFCRELNESTS', ids[up], k)
        self.add(f"IFCRELASSIGNSTOCONTROL('{mf.guid('of')}',$,$,$,({','.join(ids[n] for n, up, *_ in l if not up)}),$,{wp})")
        for a, b in waits: self.add(f"IFCRELSEQUENCE('{mf.guid(a + b)}',$,$,$,{ids[a]},{ids[b]},$,.FINISH_START.,$)")

out = sys.argv[1]; os.makedirs(out, exist_ok=True); at = lambda n: os.path.join(out, n); FL = ['Planta baja', 'Planta 1', 'Planta 2']; G = {}
def note(f, tag, p): G[tag] = {n: mf.guid(n) for n in p}

# ── A-structure: 1 footing, 3 slabs, 18 columns, 4 walls; and a tank that no task names
f = Part('est', 'Edificio A'); p = {}
for i, n in enumerate(FL): f.floor(n, i * 3)
p['Cimentación'] = f.piece('IFCFOOTING', 'Cimentación', 0, (-.3, -.3, -.6, 12.6, 8.6, .6))
for i in range(3):
    p[f'Forjado {i}'] = f.piece('IFCSLAB', f'Forjado {i}', i, (0, 0, 3 * i, 12, 8, .25))
    for k in range(6): p[f'Pilar {i}.{k}'] = f.piece('IFCCOLUMN', f'Pilar {i}.{k}', i, ((k % 3) * 5.8 + .1, (k // 3) * 7.5 + .1, 3 * i + .25, .3, .3, 2.75))
for k in range(4): p[f'Muro {k}'] = f.piece('IFCWALL', f'Muro {k}', 0, (5 + (k % 2) * 2, 3 + (k // 2) * 2, .25, .2, 2, 2.75) if k < 2 else (5, 3 + (k - 2) * 2, .25, 2.2, .2, 2.75))
p['Depósito'] = f.piece('IFCTANK', 'Depósito', 0, (1, 1, .25, 1.5, 1.5, 1.5), tail='$')
t = [('Cimentar', None, '2027-03-01', '2027-03-05', [p['Cimentación']]), ('Estructura', None, None, None, [])]
for i, s in enumerate(['2027-03-08', '2027-03-22', '2027-04-05']):
    b = D(s); d = lambda n: (b + timedelta(days=n)).isoformat()
    t += [(f'Losa {i}', 'Estructura', d(0), d(4), [p[f'Forjado {i}']]), (f'Pilares {i}', 'Estructura', d(7), d(9), [p[f'Pilar {i}.{k}'] for k in range(6)])]
t += [('Núcleo', 'Estructura', '2027-03-15', '2027-03-19', [p[f'Muro {k}'] for k in range(4)])]
f.tasks('Plan de estructura', t, [('Cimentar', 'Losa 0'), ('Losa 0', 'Pilares 0'), ('Pilares 0', 'Losa 1'), ('Losa 1', 'Pilares 1'), ('Pilares 1', 'Losa 2'), ('Losa 2', 'Pilares 2'), ('Losa 0', 'Núcleo')]); note(f, 'est', p); f.end(at('A-structure.ifc'))

# ── A-architecture: 12 walls that begin before the slab over them is there on one floor, and 3 floors of tiles
f = Part('arq', 'Edificio A'); p = {}
for i, n in enumerate(FL): f.floor(n, i * 3)
for i in range(3):
    for k, b in enumerate([(.5, .15, 5, .2), (6.3, .15, 5, .2), (.5, 7.65, 5, .2), (6.3, 7.65, 5, .2)]): p[f'Muro {i * 4 + k}'] = f.piece('IFCWALL', f'Muro {i * 4 + k}', i, (b[0], b[1], 3 * i + .25, b[2], b[3], 2.7))
    p[f'Solado {i}'] = f.piece('IFCCOVERING', f'Solado {i}', i, (.1, .4, 3 * i + .25, 11.8, 7.2, .02), tail='$')
t = [('Fachada', None, None, None, [])]
for i, s in enumerate(['2027-04-19', '2027-04-26', '2027-05-31']): t.append((f'Muros {i}', 'Fachada', s, (D(s) + timedelta(days=4)).isoformat(), [p[f'Muro {i * 4 + k}'] for k in range(4)]))
t.append(('Solados', None, '2027-06-02', '2027-06-08', [p[f'Solado {i}'] for i in range(3)]))
# The tiles wait for all the walls, and begin while the last ones go up: three pieces begin too soon.
f.tasks('Plan de arquitectura', t, [('Muros 0', 'Muros 1'), ('Muros 1', 'Muros 2'), ('Fachada', 'Solados')]); note(f, 'arq', p); f.end(at('A-architecture.ifc'))

# ── B-installations: 10 pipes, 5 units
f = Part('ins', 'Edificio B'); p = {}
for i, n in enumerate(FL[:2]): f.floor(n, i * 3)
for k in range(10): p[f'Tubo {k}'] = f.piece('IFCPIPESEGMENT', f'Tubo {k}', k // 5, (20 + (k % 5) * 1.5, .5, 2.4 + 3 * (k // 5), .12, 7, .12))
for k in range(5): p[f'Equipo {k}'] = f.piece('IFCFLOWTERMINAL', f'Equipo {k}', k % 2, (20 + k * 2, 8, .1 + 3 * (k % 2), 1, .8, 1.2))
note(f, 'ins', p); f.end(at('B-installations.ifc'))

# ── B-grounds: no days, and it stands still
f = Part('urb', 'Edificio B'); p = {}; f.floor('Calle', 0)
for k in range(6): p[f'Acera {k}'] = f.piece('IFCSLAB', f'Acera {k}', 0, (-6 + k * 7, -6, -.3, 6.8, 3, .15))
note(f, 'urb', p); f.end(at('B-grounds.ifc'))

def rows(tag, names, a, z): return [(G[tag][n], n, D(a), D(z)) for n in names]
def table(name, l):
    with open(at(name), 'w', newline='', encoding='utf-8') as h:
        w = csv.writer(h, delimiter=';'); w.writerow(['GlobalId', 'Pieza', 'Comienzo', 'Fin']); [w.writerow([g, n, a.strftime('%d/%m/%Y'), z.strftime('%d/%m/%Y')]) for g, n, a, z in l]
T = lambda a, z: [f'Tubo {k}' for k in range(a, z)]
E = lambda a, z: [f'Equipo {k}' for k in range(a, z)]
table('plan-1.csv', rows('ins', T(0, 5), '2027-05-03', '2027-05-14') + rows('ins', T(5, 10), '2027-05-17', '2027-05-28') + rows('ins', E(0, 4), '2027-06-07', '2027-06-11'))
P = lambda i: [f'Pilar {i}.{k}' for k in range(6)]
# Plan 2: the structure a week later from its second floor, and the columns of the last floor before its slab ends.
table('plan-2.csv', rows('est', ['Cimentación'], '2027-03-01', '2027-03-05') + rows('est', ['Forjado 0'], '2027-03-08', '2027-03-12') + rows('est', P(0), '2027-03-15', '2027-03-17') + rows('est', [f'Muro {k}' for k in range(4)], '2027-03-15', '2027-03-19')
      + rows('est', ['Forjado 1'], '2027-03-29', '2027-04-02') + rows('est', P(1), '2027-04-05', '2027-04-07') + rows('est', ['Forjado 2'], '2027-04-12', '2027-04-16') + rows('est', P(2), '2027-04-15', '2027-04-20')
      + rows('ins', T(0, 10), '2027-05-03', '2027-05-21') + rows('ins', E(0, 5), '2027-06-07', '2027-06-11'))
# Plan 3: everything shorter, with the walls of the architecture earlier, and nothing for three weeks.
table('plan-3.csv', rows('est', ['Cimentación'], '2027-03-01', '2027-03-04') + rows('est', ['Forjado 0'], '2027-03-05', '2027-03-08') + rows('est', P(0) + [f'Muro {k}' for k in range(4)], '2027-03-09', '2027-03-12')
      + rows('est', ['Forjado 1'], '2027-03-15', '2027-03-18') + rows('est', P(1), '2027-03-19', '2027-03-22') + rows('est', ['Forjado 2'], '2027-03-23', '2027-03-26') + rows('est', P(2), '2027-03-27', '2027-03-30')
      + rows('arq', [f'Muro {k}' for k in range(12)], '2027-04-26', '2027-05-07') + rows('arq', ['Solado 0', 'Solado 1'], '2027-05-10', '2027-05-14') + rows('ins', T(0, 10) + E(0, 5), '2027-04-28', '2027-05-14'))
# Issues for truth 2: on which pieces, and whether they are open.
I = lambda n, tag, piece, open_: dict(id=n, guids=[G[tag][x] for x in piece], open=open_)
json.dump([I('i1', 'est', ['Forjado 1'], True), I('i2', 'est', ['Forjado 1', 'Pilar 1.0'], True), I('i3', 'est', ['Pilar 1.1'], False), I('i4', 'est', ['Forjado 2'], True), I('i5', 'arq', ['Muro 0'], True), I('i6', 'est', ['Depósito'], True), I('i7', 'ins', ['Tubo 0'], True)], open(at('issues.json'), 'w'), indent=1)
json.dump(G, open(at('guids.json'), 'w'), indent=0, sort_keys=True)
# ── Truth 5: two scans, eight photos and a video with a day, one photo without
json.dump([dict(id='s1', kind='scan', name='nave 2027-03-12.e57'), dict(id='s2', kind='scan', name='escaneo.laz', said='2027-04-20'),
    dict(id='p1', kind='photo', name='IMG_1.jpg', file='2027-03-05T09:10:00'), dict(id='p2', kind='photo', name='IMG_2.jpg', file='2027-03-05T17:40:00'), dict(id='p3', kind='photo', name='IMG_3.jpg', file='2027-03-12T23:59:30'),
    dict(id='p4', kind='photo', name='IMG_20270319_101500.jpg'), dict(id='p5', kind='photo', name='IMG_5.jpg', file='2026-01-01T00:00:10', said='2027-03-30'), dict(id='p6', kind='photo', name='IMG_6.jpg', file='2027-04-07T08:00:00'),
    dict(id='p7', kind='photo', name='IMG_7.jpg', file='2027-05-02T12:00:00'), dict(id='p8', kind='photo', name='IMG_8.jpg', file='2027-06-10T12:00:00'), dict(id='v1', kind='video', name='VID_20270407_120000.mp4'), dict(id='p0', kind='photo', name='WhatsApp.jpg')], open(at('proofs.json'), 'w'), indent=1)
