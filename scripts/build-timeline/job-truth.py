#!/usr/bin/env python3
"""The truth of several models and of versions of the plan (docs/JOB_IN_TIME.md, 1, 2 and 5),
worked out apart from our code: the text of the files, the tables as they are, and dates of Python.

    python3 scripts/build-timeline/job-truth.py fixtures/build-timeline/job

The ten days were chosen before looking at what comes out.
"""
import csv, datetime as dt, json, os, re, sys
R = sys.argv[1]; at = lambda n: os.path.join(R, n); O = lambda s: dt.date.fromisoformat(s).toordinal(); iso = lambda o: dt.date.fromordinal(o).isoformat()
DAYS = ['2027-02-28', '2027-03-01', '2027-03-08', '2027-03-19', '2027-04-02', '2027-04-14', '2027-05-01', '2027-05-14', '2027-06-08', '2027-06-12']
FILES = dict(est='A-structure', arq='A-architecture', ins='B-installations', urb='B-grounds')
SHAPED = r"IFC(FOOTING|SLAB|COLUMN|WALL|TANK|COVERING|PIPESEGMENT|FLOWTERMINAL)"

def read(tag):
    text = open(at(FILES[tag] + '.ifc')).read(); g = {}
    for i, k, u in re.findall(r"#(\d+)=(" + SHAPED[0:] + r")\('([^']{22})'", text) if False else re.findall(r"#(\d+)=IFC(?:FOOTING|SLAB|COLUMN|WALL|TANK|COVERING|PIPESEGMENT|FLOWTERMINAL)\(('([^']{22})')", text): g[i] = u
    when = {i: (O(a), O(z)) for i, a, z in re.findall(r"#(\d+)=IFCTASKTIME\(\$,\$,\$,\$,\$,'(\d{4}-\d\d-\d\d)T08:00:00','(\d{4}-\d\d-\d\d)T18", text)}
    tasks = {i: when.get(t) for i, t in re.findall(r"#(\d+)=IFCTASK\(.*?\.F\.,\$,(?:#(\d+)|\$),", text)}
    of = {}                                              # task -> pieces
    for t, x in re.findall(r"IFCRELASSIGNSTOPRODUCT\('[^']+',\$,\$,\$,\(#(\d+)\),\$,#(\d+)\)", text): of.setdefault(t, []).append(g[x])
    kids = {u: re.findall(r'\d+', l) for u, l in re.findall(r"IFCRELNESTS\('[^']+',\$,\$,\$,#(\d+),\(([^)]*)\)\)", text)}
    waits = re.findall(r"IFCRELSEQUENCE\('[^']+',\$,\$,\$,#(\d+),#(\d+),\$,\.FINISH_START", text)
    leaves = lambda t: [y for k in kids[t] for y in leaves(k)] if t in kids else [t]
    return dict(all=sorted(g.values()), tasks=tasks, of=of, waits=[(a, b) for x, y in waits for a in leaves(x) for b in leaves(y)], own={p: tasks[t] for t, l in of.items() for p in l if tasks[t]})
M = {t: read(t) for t in FILES}
def table(n):
    d = {}
    for r in csv.DictReader(open(at(n), encoding='utf-8'), delimiter=';'):
        f = lambda s: dt.date(int(s[6:]), int(s[3:5]), int(s[:2])).toordinal(); d[r['GlobalId']] = (f(r['Comienzo']), f(r['Fin']))
    return d
tables = [table(f'plan-{k}.csv') for k in (1, 2, 3)]
# A plan of the job: of each model, the last table up to it that names something of the model; without one, its own tasks.
def plan(k):
    out = {}
    for m in ('est', 'arq', 'ins'):
        mine = [{g: s for g, s in t.items() if g in M[m]['all']} for t in tables[:k]]; mine = [x for x in mine if x]
        out[m] = dict(days=mine[-1] if mine else M[m]['own'], table=bool(mine))
    return out
def count(p, models, x):
    n = dict(done=0, going=0, none=0, undated=0)
    for m in models:
        for g in M[m]['all']:
            s = p[m]['days'].get(g); n['undated' if s is None else 'none' if x < s[0] else 'going' if x <= s[1] else 'done'] += 1
    n['not'] = n.pop('none'); return n
SETS = dict(all=['est', 'arq', 'ins'], one=['arq'], building=['est', 'arq'], hand=['est', 'ins'])
one = {k: {d: count(plan(1), l, O(d)) for d in DAYS} for k, l in SETS.items()}

issues = json.load(open(at('issues.json'))); FROM = O('2027-03-22')
def facts(p):
    span = [(g, *p[m]['days'][g]) for m in p for g in M[m]['all'] if g in p[m]['days']]; first = min(s for _, s, _ in span); last = max(e for _, _, e in span)
    monday = lambda o: o - dt.date.fromordinal(o).weekday(); weeks = range(monday(first), monday(last) + 7, 7); busy = {w: sum(1 for _, s, e in span if s <= w + 6 and e >= w) for w in weeks}; top = max(busy.values())
    soon = set()
    for m, q in p.items():
        for a, b in M[m]['waits']:
            for g in M[m]['of'].get(b, []):
                if q['table']:
                    ends = [q['days'][x][1] for x in M[m]['of'].get(a, []) if x != g and x in q['days']]
                    if ends and g in q['days'] and q['days'][g][0] <= max(ends): soon.add(g)
                elif M[m]['tasks'][a] and M[m]['tasks'][b] and M[m]['tasks'][b][0] <= M[m]['tasks'][a][1]: soon.add(g)
    begin = {g for g, s, _ in span if FROM <= s <= FROM + 13}
    return dict(first=iso(first), last=iso(last), workdays=sum(1 for o in range(first, last + 1) if dt.date.fromordinal(o).weekday() < 5), dated=len(span), undated=sum(len(M[m]['all']) for m in p) - len(span),
        most=top, week=iso(min(w for w in weeks if busy[w] == top)), empty=sum(1 for w in weeks if not busy[w]), soon=sorted(soon), issues=sorted(i['id'] for i in issues if i['open'] and set(i['guids']) & begin))
def moves(p, q):
    a = {g: s for m in p for g, s in p[m]['days'].items()}; b = {g: s for m in q for g, s in q[m]['days'].items()}; by = {g: (b[g][1] - a[g][1]) or (b[g][0] - a[g][0]) for g in a if g in b}
    return dict(later=sum(v > 0 for v in by.values()), earlier=sum(v < 0 for v in by.values()), same=sum(v == 0 for v in by.values()), only_new=len(b.keys() - a.keys()), only_old=len(a.keys() - b.keys()), most=max(abs(v) for v in by.values()))
P = [plan(k) for k in (1, 2, 3)]

def when(x):
    if 'said' in x: return x['said']
    if 'file' in x: return x['file']
    m = re.search(r'(20\d\d)-?(\d\d)-?(\d\d)(?:_(\d\d)(\d\d)(\d\d))?', x['name']); return m and '-'.join(m.groups()[:3]) + (f'T{m[4]}:{m[5]}:{m[6]}' if m[4] else '')
proofs = json.load(open(at('proofs.json')))
def seen(kind, d):
    # Without an hour nobody knows where in its day it goes: before the ones that have one.
    l = sorted(((when(x), x['id']) for x in proofs if x['kind'] in kind and when(x)), key=lambda y: (y[0][:10], len(y[0]) > 10, y[0])); past = [y for y in l if y[0][:10] <= d]; ahead = [y for y in l if y[0][:10] > d]
    return dict(id=past[-1][1] if past else None, before=O(d) - O(past[-1][0][:10]) if past else None, prev=past[-2][1] if len(past) > 1 else None, next=ahead[0][1] if ahead else None)
five = {d: dict(scan=seen(['scan'], d), photo=seen(['photo'], d), video=seen(['video'], d)) for d in DAYS}
json.dump(dict(days=DAYS, pieces={t: len(M[t]['all']) for t in M}, sets=SETS, counts=one, facts=[facts(p) for p in P], moves=[moves(P[0], P[1]), moves(P[1], P[2]), moves(P[0], P[2])], issues_from='2027-03-22', seen=five, undated=[x['id'] for x in proofs if not when(x)]), open(at('truth.json'), 'w'), indent=1, sort_keys=True)
print({t: len(M[t]['all']) for t in M}); print(json.dumps([{k: (len(v) if k == 'soon' else v) for k, v in facts(p).items()} for p in P], indent=0)); print(json.load(open(at('truth.json')))['moves']); print({k: v['2027-04-02'] for k, v in one.items()}); print(five['2027-04-14'])
