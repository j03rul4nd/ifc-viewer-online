#!/usr/bin/env python3
"""The truth of «How it gets built», read apart from our code (docs/BUILD_TIMELINE.md).

    python3 -I scripts/build-timeline/truth.py bridge_bim.ifc out.json

A whole-file reader with regular expressions: slow and simple on purpose. It shares
nothing with src/lib/workspace/build. IFC4 and 4X3 only, planned dates only. The ten
days were chosen before looking at what comes out.
"""
import datetime as dt, json, re, sys

DAYS = sys.argv[3].split(',') if len(sys.argv) > 3 else ['2026-11-15', '2026-11-16', '2026-11-23', '2026-12-07', '2026-12-25', '2027-01-01', '2027-01-15', '2027-01-31', '2027-02-20', '2027-02-21']
DOWN = {'DEMOLITION', 'DISMANTLE', 'REMOVAL', 'DISPOSAL'}
OTHER = {'LOGISTIC', 'MOVE', 'ATTENDANCE', 'MAINTENANCE', 'OPERATION', 'INSPECTION', 'TESTING', 'CALIBRATION', 'ADJUSTMENT', 'SAFETY', 'EMERGENCY', 'SHUTDOWN', 'STARTUP', 'TROUBLESHOOTING'}
NOT_PIECE = re.compile(r'IFC(SPACE|SITE|BUILDING|BUILDINGSTOREY|SPATIALZONE|FACILITY\w*|BRIDGE(PART)?|ROAD(PART)?|RAILWAY(PART)?|MARINE\w*|EXTERNALSPATIAL\w*|OPENING\w*|VIRTUALELEMENT|ANNOTATION|GRID|\w*PORT|ALIGNMENT\w*|REFERENT|LINEARPOSITIONINGELEMENT|\w*FEATURE\w*|EARTHWORKSCUT|STRUCTURAL\w*)$')

def split(s):
    out, cur, depth, i, q = [], '', 0, 0, False
    while i < len(s):
        c = s[i]
        if q:
            cur += c
            if c == "'":
                if s[i + 1:i + 2] == "'": cur += "'"; i += 1
                else: q = False
        elif c == "'": q = True; cur += c
        elif c == ',' and depth == 0: out.append(cur.strip()); cur = ''
        else:
            depth += (c == '(') - (c == ')'); cur += c
        i += 1
    return out + [cur.strip()]

text = open(sys.argv[1], encoding='latin1').read()
rows = {}
for m in re.finditer(r"#(\d+)\s*=\s*(\w+)\s*\(((?:[^';]|'(?:[^']|'')*')*)\)\s*;", text): rows[int(m[1])] = (m[2].upper(), m[3])
of = lambda *k: ((i, split(a)) for i, (t, a) in rows.items() if t in k)
refs = lambda s: [int(x) for x in re.findall(r'#(\d+)', s)]
ref = lambda s: int(s[1:]) if s.startswith('#') else None
day = lambda s: None if s in '$*' else dt.date.fromisoformat(s[1:11]).toordinal()

times = {i: a for i, a in of('IFCTASKTIME', 'IFCTASKTIMERECURRING')}
tasks = {}
for i, a in of('IFCTASK'):
    t = times.get(ref(a[11]))
    s, e = (day(t[5]), day(t[6])) if t else (None, None)
    if t and s and e and t[6][12:20] == '00:00:00' and re.fullmatch(r"'P\d+D(T0H0M(0S)?)?'", t[4]) and int(re.search(r'\d+', t[4])[0]) == e - s and e > s: e -= 1
    tasks[i] = dict(g=a[0].strip("'"), s=s, e=e, type=a[12].strip('.'))
kids = {}
for _, a in of('IFCRELNESTS', 'IFCRELAGGREGATES'):
    if ref(a[4]) in tasks: kids.setdefault(ref(a[4]), []).extend(x for x in refs(a[5]) if x in tasks)
links = {}
for _, a in of('IFCRELASSIGNSTOPRODUCT'):
    for t in refs(a[4]):
        if t in tasks: links.setdefault(ref(a[6]), set()).add(t)
into, used = {}, 0
for _, a in of('IFCRELASSIGNSTOPROCESS'):
    for x in refs(a[4]):
        p = split(rows[x][1])
        if ref(a[6]) in tasks and len(p) > 6 and (p[5].startswith('#') or p[6].startswith('#')) and 'RESOURCE' not in rows[x][0] and rows[x][0] != 'IFCTASK': into.setdefault(x, set()).add(ref(a[6]))
inward = not links
for x, ts in into.items():
    ts = ts if inward else {t for t in ts if tasks[t]['type'] in DOWN}
    if ts: links.setdefault(x, set()).update(ts)
used = sum(1 for x in into if x not in links)
def under(t): return {t}.union(*[under(k) for k in kids.get(t, [])]) if kids.get(t) else {t}
def span(ts):
    ts = [tasks[t] for t in ts if tasks[t]['s'] and tasks[t]['e']]
    return (min(t['s'] for t in ts), max(t['e'] for t in ts)) if ts else None
pieces, only_other, apart = {}, 0, set()
for p, ts in links.items():
    ts = {t for t in ts if not (kids.get(t) and (under(t) - {t}) & ts)}
    b = span([t for t in ts if tasks[t]['type'] not in DOWN | OTHER]); d = span([t for t in ts if tasks[t]['type'] in DOWN])
    if b or d: pieces[p] = (b, d, sum(1 for t in ts if tasks[t]['type'] not in OTHER), bool(b) and all(tasks[t]['type'] == 'RENOVATION' for t in ts if tasks[t]['type'] not in DOWN | OTHER))
    else: only_other += 1; apart.add(p)
parts = {}
for _, a in of('IFCRELAGGREGATES'): parts.setdefault(ref(a[4]), []).extend(refs(a[5]))
given = 0
todo = list(pieces)
while todo:
    p = todo.pop()
    for k in parts.get(p, []):
        if k not in pieces: pieces[k] = pieces[p]; given += 1; todo.append(k)
shaped = lambda i: len(split(rows[i][1])) > 6 and ref(split(rows[i][1])[6]) is not None
under_piece = {p for p in parts if not (p in rows and shaped(p)) and any(k in pieces for k in parts[p])}
bare_whole = {p for p in parts if any(k in pieces for k in parts[p])}
pieces = {p: v for p, v in pieces.items() if p not in under_piece}
guid = lambda i: split(rows[i][1])[0].strip("'")
def state(b, d, x, stood):
    if d and x >= d[0]: return 'taking' if x <= d[1] else 'gone'
    if not b: return 'done'
    return ('done' if stood else 'not') if x < b[0] else 'going' if x <= b[1] else 'done'
bare = [i for i, (t, a) in rows.items() if i not in pieces and i not in into and i not in apart and i not in bare_whole and not NOT_PIECE.match(t) and re.match(r"'[0-9A-Za-z_$]{22}'", a) and not t.startswith('IFCREL') and len(split(a)) > 7 and ref(split(a)[6]) and rows.get(ref(split(a)[6]), ('',))[0] == 'IFCPRODUCTDEFINITIONSHAPE']
iso = lambda o: dt.date.fromordinal(o).isoformat()
days = {}
for x in DAYS:
    got = {}
    for p, (b, d, _, stood) in pieces.items(): got.setdefault(state(b, d, dt.date.fromisoformat(x).toordinal(), stood), []).append(guid(p))
    days[x] = {k: sorted(v) for k, v in got.items()}
leaf = [t for t in tasks if not kids.get(t)]
out = dict(tasks=len(tasks), times=len(times), titles=len(tasks) - len(leaf), dated=sum(1 for t in leaf if tasks[t]['s']), linked=len(set().union(*links.values())) if links else 0,
    idle=sum(1 for t in leaf if not any(t in v for v in [*links.values(), *into.values()])), pieces=len(pieces), several=sum(1 for p in pieces.values() if p[2] > 1), given=given, used=used, only_other=only_other, bare=len(bare), waits=sum(1 for _ in of('IFCRELSEQUENCE')),
    first=iso(min(tasks[t]['s'] for t in leaf if tasks[t]['s'])), last=iso(max(tasks[t]['e'] for t in leaf if tasks[t]['e'])), days=days)
json.dump(out, open(sys.argv[2], 'w'), indent=0, sort_keys=True)
print({k: v for k, v in out.items() if k != 'days'})
for x, v in days.items(): print(x, {k: len(l) for k, l in sorted(v.items())})
