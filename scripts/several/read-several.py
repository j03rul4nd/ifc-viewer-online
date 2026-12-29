#!/usr/bin/env python3
"""Reads the made-up versions by itself, sharing nothing with our code nor with
the one that wrote the files, and says what each piece is in each version.

    python3 -I scripts/several/read-several.py fixtures/several           against truth.json
    python3 -I scripts/several/read-several.py --table a.ifc b.ifc …      any files, as JSON

Pieces are the same by GlobalId; the ones left over, by class, name and place.
Two versions of one are the same when: corner within 5 mm (of the shape, once the
whole model's own shift is taken out), size within 5 mm, and equal text in every property.
"""
import itertools, json, os, re, statistics, sys
NOT = re.compile(r'IFC(PROJECT|SITE|BUILDING|BUILDINGSTOREY|SPACE|OPENINGELEMENT)$')
PIECE = re.compile(r'IFC(WALL|WALLSTANDARDCASE|COLUMN|BEAM|SLAB|FOOTING|DOOR|DUCTSEGMENT|BUILDINGELEMENTPROXY)$')

def split(s):
    out, cur, deep, quote = [], '', 0, False
    for c in s:
        if c == "'": quote = not quote
        if not quote:
            if c == '(': deep += 1
            if c == ')': deep -= 1
            if c == ',' and deep == 0: out.append(cur); cur = ''; continue
        cur += c
    return out + [cur]
def text(s):
    if not s.startswith("'"): return s
    return re.sub(r'\\X2\\([0-9A-F]+)\\X0\\', lambda m: bytes.fromhex(m[1]).decode('utf-16-be'), s[1:-1].replace("''", "'"))

def read(path):
    raw = open(path, encoding='latin1').read()
    if 'END-ISO-10303-21' not in raw: return None
    L = {int(m[1]): (m[2], split(m[3])) for m in re.finditer(r'#(\d+)=(IFC\w+)\((.*)\);', raw)}
    ref = lambda s: int(s[1:]) if s.startswith('#') else None
    many = lambda s: [int(x[1:]) for x in s.strip('()').split(',') if x.startswith('#')]
    nums = lambda s: [float(x) for x in s.strip('()').split(',')]
    unit = .001 if any(k == 'IFCSIUNIT' and a[1] == '.LENGTHUNIT.' and a[2] == '.MILLI.' for k, a in L.values()) else 1
    def at(pl):
        x = y = z = 0
        while pl:
            up, axis = L[pl][1][0], L[pl][1][1]; c = nums(L[ref(L[ref(axis)][1][0])][1][0]); x, y, z = x + c[0], y + c[1], z + c[2]; pl = ref(up)
        return [x * unit, y * unit, z * unit]
    def size(rep):
        if rep is None: return None
        solid = L[many(L[many(L[rep][1][2])[0]][1][3])[0]][1]; p = L[ref(solid[0])][1]
        return [float(p[3]) * unit, float(p[4]) * unit, float(solid[3]) * unit]
    props = {}
    for k, a in L.values():
        if k != 'IFCRELDEFINESBYPROPERTIES': continue
        s = L[ref(a[5])][1]; one = {text(s[2]) + '.' + text(L[i][1][0]): L[i][1][2] for i in many(s[4])}
        for o in many(a[4]): props.setdefault(o, {}).update(one)
    out = {}
    for i, (k, a) in L.items():
        if PIECE.match(k): out[text(a[0])] = {'class': k, 'name': text(a[2]), 'at': at(ref(a[5])), 'size': size(ref(a[6])), 'props': props.get(i, {})}
    return out

def shift(a, b):
    """The whole model went away: the middle of what each one went, when 6 of 10 agree."""
    d = [[q - p for p, q in zip(a[g]['at'], b[h]['at'])] for g, h in pairs(a, b).items()]
    if len(d) < 3: return [0, 0, 0]
    m = [statistics.median(x[i] for x in d) for i in range(3)]
    ok = sum(max(abs(x[i] - m[i]) for i in range(3)) <= .005 for x in d) / len(d)
    return m if ok >= .6 and max(map(abs, m)) > .005 else [0, 0, 0]
def pairs(a, b):
    out = {g: g for g in a if g in b}; left = {}
    for h, x in b.items():
        if h not in a: left.setdefault((x['class'], x['name']), []).append(h)
    for g, x in a.items():
        l = left.get((x['class'], x['name']))
        if g not in b and l and len(l) == 1: out[g] = l[0]
    return out
def same(x, y, s): return x['props'] == y['props'] and x['size'] is not None and y['size'] is not None and max(abs(q - p) for p, q in zip(x['size'], y['size'])) <= .005 and sum((q - p - o) ** 2 for p, q, o in zip(x['at'], y['at'], s)) ** .5 <= .005

def table(models):
    n, rows, where = len(models), [], [{} for _ in models]
    for v, m in enumerate(models):
        got = {}
        for w in range(v - 1, -1, -1):
            for g, h in pairs(models[w], m).items(): got.setdefault(h, where[w][g])
        for h in m:
            if h not in got: got[h] = len(rows); rows.append([None] * n)
            where[v][h] = got[h]; rows[got[h]][v] = h
    moved = {(i, j): shift(models[i], models[j]) for i, j in itertools.combinations(range(n), 2)}
    res = {'all': len(rows), 'same': 0, 'unmeasured': [], 'steps': [], 'rows': {}, 'pairs': {f'{i + 1}-{j + 1}': 0 for i, j in moved}, 'whole': {f'{i + 1}-{j + 1}': round(sum(x * x for x in s) ** .5, 3) for (i, j), s in moved.items() if any(s)}}
    for r in rows:
        el = [models[v][g] if g else None for v, g in enumerate(r)]; name = next(e['name'] for e in el if e)
        if any(e and e['size'] is None for e in el): res['unmeasured'].append(name); continue
        eq = {(i, j): (el[i] is None) == (el[j] is None) and (el[i] is None or same(el[i], el[j], moved[i, j])) for i, j in moved}
        for (i, j), e in eq.items(): res['pairs'][f'{i + 1}-{j + 1}'] += not e
        if all(eq.values()): res['same'] += 1; continue
        letters, first = [], []
        for v in range(n):
            if el[v] is None: letters.append('-'); continue
            k = next((k for k, w in enumerate(first) if eq[w, v]), None)
            if k is None: k = len(first); first.append(v)
            letters.append('ABCDEFGH'[k])
        # One that is the same as two that are not the same: little by little.
        if any(eq[i, j] != (letters[i] == letters[j]) for i, j in eq): res['steps'].append(name)
        else: res['rows'][name] = ''.join(letters)
    return res

if sys.argv[1] == '--table':
    got = [read(p) for p in sys.argv[2:]]; print(json.dumps(table([m for m in got if m]), indent=1)); sys.exit()
d = sys.argv[1]; T = json.load(open(os.path.join(d, 'truth.json'), encoding='utf8')); bad = 0
def check(what, a, b):
    global bad
    if a != b: bad += 1; print('NOT EQUAL', what, '\n  read ', a, '\n  truth', b)
for k in 'SAI':
    t, m = T[k], [read(os.path.join(d, f)) for f in T[k]['versions']]; r = table(m)
    check(k + ' pieces', [len(x) for x in m], t['pieces'])
    for f in ('all', 'same', 'unmeasured', 'rows', 'pairs'): check(f'{k} {f}', r[f], t[f])
    check(k + ' steps', r['steps'], list(t['steps'])); check(k + ' whole', r['whole'], t.get('whole_moved', {}))
check('cut', read(os.path.join(d, 'I-v5-cut.ifc')), None)
r = table([read(os.path.join(d, f)) for f in ('S-v2.ifc', 'S-v3.ifc')]); s = T['sets']['says']['S']
check('sets S', {'changed': sum(r['pairs'].values()), 'same': r['same'], 'unmeasured': len(r['unmeasured']), 'all': r['all']}, s)
m = {k: read(os.path.join(d, f)) for k, f in T['rules']['models'].items()}
count = lambda k, c, p=None: [sum(x['class'] == c for x in m[k].values()), sorted(x['name'] for x in m[k].values() if x['class'] == c and p and p not in x['props'])]
check('walls', count('A', 'IFCWALL', 'Pset_WallCommon.FireRating'), [10, T['rules']['failing']['walls']]); check('ducts', count('I', 'IFCDUCTSEGMENT', 'Pset_DuctSegmentTypeCommon.WorkingPressure'), [6, T['rules']['failing']['ducts']])
check('columns', count('S', 'IFCCOLUMN', 'Pset_ColumnCommon.LoadBearing'), [25, []]); check('others', [count(k, c)[0] for k, c in (('S', 'IFCWALL'), ('I', 'IFCWALL'), ('A', 'IFCCOLUMN'), ('I', 'IFCCOLUMN'), ('S', 'IFCDUCTSEGMENT'), ('A', 'IFCDUCTSEGMENT'))], [0] * 6)
rooms = lambda f: len(re.findall(r'=IFCSPACE\(', open(os.path.join(d, f), encoding='ascii').read())); check('rooms', [rooms(T['rules']['models'][k]) for k in 'SAI'], [0, 3, 0])
names = {f: {x['name'] for x in read(os.path.join(d, f)).values()} for f in T['rules']['models'].values()}
check('bcf', [n for i in T['bcf']['issues'] for f, l in i['pieces'].items() for n in l if n not in names[f]], [])
print('equal to truth.json' if not bad else f'{bad} not equal'); sys.exit(bool(bad))
