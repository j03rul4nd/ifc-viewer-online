#!/usr/bin/env python3
"""The truth of the issues on each day and of what is in the way (docs/JOB_IN_TIME.md, 3 and 4),
said before there was any code of ours: who wrote it reads the lines of each issue one by one, with
the clock of Madrid of the standard library, and the days of the tasks as they are in the files.

    python3 scripts/build-timeline/people-truth.py fixtures/build-timeline

The issues and the ten days were chosen, and the list of what is in the way was written by hand
(`BY_HAND`), before running anything. The script only stops if the days it says are not in the files.
"""
import json, os, re, sys
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo
R = sys.argv[1]; HERE = ZoneInfo('Europe/Madrid'); G = json.load(open(os.path.join(R, 'job/guids.json')))
MODEL = dict(est='structure', arq='architecture', ins='installations', urb='grounds')
TODAY = '2027-05-20'
#   id, title, tag, pieces, who, [(moment, what, to, file?)]. The first line is the day it was made.
L = [
 ('open',       'Bearings without plate',      'est', ['Cimentación'], 'Marta', [('2027-03-02T09:00:00Z', 'made', '')]),
 ('closed',     'Slab opening in another place', 'est', ['Forjado 0'], 'Ana',  [('2027-03-03T09:00:00Z', 'made', ''), ('2027-03-15T10:00:00Z', 'status', 'closed')]),
 ('again',      'Column out of line',          'est', ['Pilar 1.2'],   'Marta', [('2027-03-04T08:00:00Z', 'made', ''), ('2027-03-18T08:00:00Z', 'status', 'closed'), ('2027-04-10T08:00:00Z', 'status', 'open')]),
 ('again-shut', 'Core without joint',          'est', ['Muro 1'],      'Bruno', [('2027-03-01T08:00:00Z', 'made', ''), ('2027-03-08T09:00:00Z', 'status', 'in_progress'), ('2027-03-10T09:00:00Z', 'status', 'resolved'), ('2027-03-19T07:00:00Z', 'status', 'open'), ('2027-05-10T09:00:00Z', 'status', 'closed')]),
 # 23:30 of Greenwich is already the next day in Madrid: made on the 8th, and closed on the 2nd of April.
 ('midnight',   'Wall over a drain',           'arq', ['Muro 0'],      'Ana',   [('2027-03-07T23:30:00Z', 'made', ''), ('2027-04-01T22:30:00Z', 'status', 'closed')]),
 # The same day closed, opened and closed: how it was at the end of that day.
 ('same-day',   'Duct through a beam',         'est', ['Forjado 1'],   'Marta', [('2027-03-19T06:00:00Z', 'made', ''), ('2027-03-19T08:00:00Z', 'status', 'closed'), ('2027-03-19T09:00:00Z', 'status', 'open'), ('2027-03-19T16:00:00Z', 'status', 'closed')]),
 ('late',       'Made after the last day',     'arq', ['Muro 8'],      'Ana',   [('2027-06-20T08:00:00Z', 'made', '')]),
 # Of a BCF file: made when the file says, brought closed. The file does not say when it was closed.
 ('bcf-shut',   'Closed in another program',   'est', ['Forjado 2'],   '',      [('2027-03-05T08:00:00Z', 'made', ''), ('2027-04-20T08:00:00Z', 'imported', '')]),
 ('bcf-open',   'Open in another program',     'ins', ['Tubo 0'],      'Bruno', [('2027-03-10T08:00:00Z', 'made', ''), ('2027-04-20T08:00:00Z', 'imported', '')]),
 # Ours, and it came back closed in a file on the 20th of April: it was closed some day before it.
 ('back-shut',  'Closed by the file that came back', 'est', ['Pilar 2.0'], 'Marta', [('2027-03-09T08:00:00Z', 'made', ''), ('2027-04-20T09:00:00Z', 'status', 'closed', 'back.bcf')]),
 ('back-again', 'Closed by a file and opened here', 'est', ['Pilar 2.1'], 'Marta', [('2027-03-09T08:00:00Z', 'made', ''), ('2027-04-12T09:00:00Z', 'status', 'closed', 'back.bcf'), ('2027-04-28T09:00:00Z', 'status', 'open')]),
 ('no-piece',   'The crane has no permit',     'est', [],              'Ana',   [('2027-03-12T08:00:00Z', 'made', ''), ('2027-06-08T08:00:00Z', 'status', 'closed')]),
]
DAYS = ['2027-02-28', '2027-03-05', '2027-03-08', '2027-03-10', '2027-03-18', '2027-03-19', '2027-04-02', '2027-04-20', '2027-05-01', '2027-07-01']

day = lambda z: datetime.fromisoformat(z.replace('Z', '+00:00')).astimezone(HERE).date().isoformat()
NOW = dict(late='open', **{'bcf-shut': 'closed'})
def on(x, d):
    """'' not made yet, 'open', 'closed' or 'unknown': closed, and nobody says since when."""
    lines = x[5]
    if day(lines[0][0]) > d: return ''
    if x[0] == 'bcf-shut': return 'unknown'
    how = 'open'
    for m, what, to, *file in lines[1:]:
        if what != 'status' or day(m) > d: continue
        how = 'open' if to in ('open', 'in_progress') else 'unknown' if file else 'closed'
    return how

issues = []
for n, (i, title, tag, pieces, who, lines) in enumerate(L, 1):
    st = [l for l in lines if l[1] == 'status']; imp = [l for l in lines if l[1] == 'imported']
    issues.append(dict(guid=i, n=n, title=title, description='', status=st[-1][2] if st else NOW.get(i, 'open'), priority='normal', assignee=who, author='Marta', created=lines[0][0], updated=lines[-1][0], due=None, projectId='job', elements=[dict(g=G[tag][p], n=p) for p in pieces], viewpoints=[], comments=[], model=MODEL[tag],
        events=[dict(at=m, by='Marta', what='created') for m, w, *_ in lines[:1] if not imp] + [dict(at=m, by='Marta', what='imported') for m, *_ in imp] + [dict(at=m, by='Marta', what='status', to=to, **(dict(file=f[0]) if f else {})) for m, _, to, *f in st]))
by_day = {d: {x[0]: on(x, d) for x in L if on(x, d)} for d in DAYS}

# ── What is in the way ────────────────────────────────────────────────────────
# By hand, from the drawing of the plan. On 2027-03-15, with fourteen days that begin that day (15 to 28):
# columns 0.x begin on the 15th, core walls 0-3 on the 15th, slab 1 on the 22nd. Columns 1.x begin on the 29th: not yet.
THINGS = [
 dict(id='w1', kind='problem',  title='Plates not here',        who=['Marta'], model='structure', pieces=['Forjado 1']),
 dict(id='w2', kind='problem',  title='Two columns moved',      who=['Ana'],   model='structure', pieces=['Pilar 0.0', 'Pilar 0.3']),
 dict(id='w3', kind='question', title='Which joint?',           who=['Bruno'], model='structure', pieces=['Forjado 1']),
 dict(id='w4', kind='question', title='Who closes the core?',   who=[],        model='structure', tasks=['Núcleo']),
 # Traps: closed; a piece that no task names; the wall of the same name of another model; one that begins on the 15th day; only a task to do; a piece that is not in the model.
 dict(id='x1', kind='problem',  title='Closed already',         who=['Marta'], model='structure', pieces=['Muro 0'], closed=True),
 dict(id='x2', kind='problem',  title='The tank',               who=['Marta'], model='structure', pieces=['Depósito']),
 dict(id='x3', kind='problem',  title='Facade wall',            who=['Marta'], model='architecture', pieces=['Muro 0']),
 dict(id='x4', kind='problem',  title='Column of the first floor', who=['Ana'], model='structure', pieces=['Pilar 1.0']),
 dict(id='x5', kind='task',     title='Order the formwork',     who=['Ana'],   model='structure', pieces=['Pilar 0.1']),
 dict(id='x6', kind='question', title='Which colour?',          who=['Ana'],   model='architecture', tasks=['Núcleo']),
 dict(id='x7', kind='problem',  title='Gone piece',             who=['Ana'],   model='structure', guids=['0000000000000000000000']),
]
BY_HAND = dict(day='2027-03-15', days=14, list=[
 dict(day='2027-03-15', **{'in': 0}, pieces=['Pilar 0.0', 'Pilar 0.3'], open=['w2'], who=['Ana']),
 dict(day='2027-03-15', **{'in': 0}, pieces=['Muro 0', 'Muro 1', 'Muro 2', 'Muro 3'], open=['w4'], who=[]),
 dict(day='2027-03-22', **{'in': 7}, pieces=['Forjado 1'], open=['w1', 'w3'], who=['Bruno', 'Marta']),
])
# The same day before: the first of the window is the 14th and the last the 27th, so nothing changes but how many days are left; on the 16th the columns and the core have begun, and columns 1.x (29th) are in.
AFTER = dict(day='2027-03-16', days=14, list=[
 dict(day='2027-03-22', **{'in': 6}, pieces=['Forjado 1'], open=['w1', 'w3'], who=['Bruno', 'Marta']),
 dict(day='2027-03-29', **{'in': 13}, pieces=['Pilar 1.0'], open=['x4'], who=['Ana']),
])
# The days it leans on, against the text of the file.
text = open(os.path.join(R, 'job/A-structure.ifc')).read()
for task, begins in [('Pilares 0', '2027-03-15'), ('Losa 1', '2027-03-22'), ('Pilares 1', '2027-03-29')]:
    k = re.search(r"IFCTASK\('[^']*',\$,'" + task + r"',.*?\.F\.,\$,#(\d+),", text).group(1)
    assert re.search(r'#' + k + r"=IFCTASKTIME\(\$,\$,\$,\$,\$,'" + begins, text), task
for t in THINGS: t['guids'] = t.get('guids') or [G['est' if t['model'] == 'structure' else 'arq'][p] for p in t.get('pieces', [])]

out = lambda n, v: open(os.path.join(R, 'people', n), 'w').write(json.dumps(v, ensure_ascii=False, indent=1) + '\n')
out('issues.json', issues); out('issues-truth.json', dict(today=TODAY, zone='Europe/Madrid', days=by_day, open={d: sum(v == 'open' for v in m.values()) for d, m in by_day.items()}))
out('in-the-way.json', dict(things=THINGS, on=[BY_HAND, AFTER]))
for d, m in by_day.items(): print(d, m)
