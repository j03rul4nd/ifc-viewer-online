"""A building with its changes in one file: what stays, what goes, what comes, what only stands during the works.

The state of an element is the property `Status` of the standard set of its class (Pset_WallCommon,
Pset_SlabCommon...), with the values IFC gives it. Rooms have no Status in the standard: theirs is in a
set of ours. Beside the Status, IFCVO_Renovation says in which of three pictures an element is drawn.

The scenes are written here too, from the same list, so that they name the GlobalIds the file has.
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
SCENES = os.path.join(HERE, '../../public/scenes')
# Class to the set that holds its Status (IFC 4.3 property set definitions).
SETS = {c: f'Pset_{c[3:]}Common' for c in ('IfcWall', 'IfcSlab', 'IfcBeam', 'IfcDoor', 'IfcWindow', 'IfcCovering', 'IfcRailing', 'IfcStairFlight', 'IfcMember', 'IfcRoof', 'IfcShadingDevice', 'IfcTransportElement', 'IfcBuildingElementProxy', 'IfcChimney')}
SETS.update({c: f'Pset_{c[3:]}TypeCommon' for c in ('IfcSanitaryTerminal', 'IfcLightFixture', 'IfcFurniture', 'IfcPipeSegment', 'IfcFireSuppressionTerminal', 'IfcSwitchingDevice', 'IfcUnitaryEquipment', 'IfcSolarDevice', 'IfcAudioVisualAppliance', 'IfcBoiler', 'IfcElectricAppliance')})
SHOWN = {'EXISTING': 'before, works, after', 'DEMOLISH': 'before, works', 'NEW': 'works, after', 'TEMPORARY': 'works'}
# Our legend. The rules for these colours change from country to country: this one is ours and the scene says so.
COLOUR = {'EXISTING': '#b4b7ba', 'DEMOLISH': '#f2bf24', 'NEW': '#d63a2c', 'TEMPORARY': '#2b7fc4'}


def volume(k):
    """Of closed pieces, in cubic metres. Pieces that touch are counted once each."""
    v = 0.0
    for m in k.m.values():
        for a, b, c in m.f:
            (ax, ay, az), (bx, by, bz), (cx, cy, cz) = m.v[a], m.v[b], m.v[c]
            v += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)
    return abs(v) / 6


LANGS = ('es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th')
NAMES_OF = {k: dict(zip(LANGS, v)) for k, v in {
    'Demolished floor finish': ('Suelo que se quita', 'Paviment que es treu', 'Sol déposé', 'Bodenbelag, entfällt', 'Pavimento rimosso', 'Piso retirado', '撤去する床', '拆除的地面', 'พื้นที่รื้อออก'),
    'Demolished': ('Se derriba', 'S’enderroca', 'Démoli', 'Abbruch', 'Demolito', 'Demolido', '撤去', '拆除', 'รื้อถอน'),
    'New': ('Nuevo', 'Nou', 'Neuf', 'Neu', 'Nuovo', 'Novo', '新設', '新建', 'สร้างใหม่'),
    'New, seen through': ('Nuevo, visto a través', 'Nou, vist a través', 'Neuf, en transparence', 'Neu, durchsichtig', 'Nuovo, in trasparenza', 'Novo, em transparência', '新設（透過表示）', '新建（透视）', 'สร้างใหม่ (มองทะลุ)'),
    'Temporary': ('Provisional', 'Provisional', 'Provisoire', 'Temporär', 'Provvisorio', 'Provisório', '仮設', '临时', 'ชั่วคราว'),
    'Existing': ('Se queda', 'Es queda', 'Conservé', 'Bestand', 'Resta', 'Fica', '既存', '保留', 'คงไว้'),
}.items()}


class Works:
    """The states of a Model's elements. Call `mark` on each; `close` writes the sets and gives the counts."""

    def __init__(self, m): self.m, self.of, self.qto, self.own = m, {}, {}, {}

    def mark(self, e, state, shown=None): self.of[e] = (state, shown or SHOWN[state]); return e

    def measure(self, e, name, **q):
        """Quantities: areas in m2, volumes in m3, lengths in m, by the names of the standard."""
        kind = lambda n: ('IfcQuantityVolume' if 'Volume' in n else 'IfcQuantityArea' if 'Area' in n else 'IfcQuantityLength')
        s = self.m.E('IfcElementQuantity', self.m.gid('qto/' + e.Name), self.m.OH, name, None, None, [self.m.E(kind(n), n, None, None, round(float(v), 4)) for n, v in sorted(q.items())])
        self.m.E('IfcRelDefinesByProperties', self.m.gid('rel/qto/' + e.Name), self.m.OH, None, None, [e], s); self.qto[e] = q
        return e

    def total(self, state, quantity, cls=None, word=''):
        return sum(q.get(quantity, 0) for e, q in self.qto.items() if self.of[e][0] == state and (cls is None or e.is_a() == cls) and word in e.Name.lower())

    def close(self, extra=None):
        """`extra`: class to more properties of its common set; `own[e]`: those of one element only."""
        m, groups, shown = self.m, {}, {}
        for e in m.everything:
            state, seen = self.of[e]
            groups.setdefault((e.is_a(), state, e.Name if e in self.own else ''), []).append(e); shown.setdefault((state, seen), []).append(e)
        for (cls, state, one), els in sorted(groups.items()):
            st = m.E('IfcPropertyEnumeratedValue', 'Status', None, [m.E('IfcLabel', state)], None)
            props = [st] + [m.E('IfcPropertySingleValue', k, None, v, None) for k, v in (self.own[els[0]] if one else (extra or {}).get(cls, dict)()).items()]
            ps = m.E('IfcPropertySet', m.gid(f'pset/{SETS[cls]}/{state}/{one}'), m.OH, SETS[cls], None, props)
            m.E('IfcRelDefinesByProperties', m.gid(f'rel/{SETS[cls]}/{state}/{one}'), m.OH, None, None, els, ps)
        for (state, seen), els in sorted(shown.items()): m.pset('IFCVO_Renovation', els, {'DrawnIn': seen}, f'{state}/{seen}')
        return {s: sum(len(v) for (c, t, _), v in groups.items() if t == s) for s in ('EXISTING', 'DEMOLISH', 'NEW', 'TEMPORARY', 'OTHER')}

    # ── Scenes ────────────────────────────────────────────────────────────────
    def rules(self, view, never=(), quiet=(), prefix='', through=()):
        """The twin of a scene that shows one of the three pictures: `before`, `works` or `after`.

        `never`: elements over the cut, hidden in all of them. `quiet`: demolished floors, a paler tone in the works.
        `through`: new walls that would hide what goes, seen through in the works.
        The rule has no condition, so it holds as long as its source answers: the source is the built-in one, that
        needs no server, and nothing it says is shown.
        """
        rest = [e for e in self.m.everything if e not in never]
        pick = lambda f: [e for e in rest if f(*self.of[e])]
        b = []

        def bind(key, name, els, colour=None, opacity=1.0, hide=False):
            key = prefix + key
            names = {'names': NAMES_OF[name]} if name in NAMES_OF else {}
            if els: b.append({'id': key, 'name': name, **names, 'sourceId': 'states', 'deviceId': 'meter', 'targets': [{'globalId': e.GlobalId, 'label': e.Name} for e in els], 'staleColor': None, 'staleAfterS': 0,
                              'rules': [{'id': key + '-r', 'name': name, **names, 'match': 'all', 'filters': [], 'effect': {'color': colour, 'opacity': opacity, 'hide': hide}}]})
        bind('cut', 'Lifted away to look inside', list(never), hide=True)
        bind('hidden', f'Not in this picture ({view})', pick(lambda s, seen: view not in seen), hide=True)
        if view == 'works':
            pale = [e for e in quiet if e in rest]
            bind('demolish-floor', 'Demolished floor finish', pale, '#f3dc97')
            clear = [e for e in through if e in rest]
            bind('new-through', 'New, seen through', clear, COLOUR['NEW'], .28)
            for s, n in (('DEMOLISH', 'Demolished'), ('NEW', 'New'), ('TEMPORARY', 'Temporary'), ('EXISTING', 'Existing')): bind(s.lower(), n, [e for e in pick(lambda t, seen: t == s and view in seen) if e not in pale and e not in clear], COLOUR[s])
        return {'sources': [{'id': 'states', 'name': 'Fixed rules of this scene, not a live reading', 'url': 'sim:home', 'intervalS': 3600, 'enabled': True, 'mapping': {'listPath': 'devices', 'idField': 'id', 'timeField': ''}}], 'bindings': b}


def one_scene(w, views, **k):
    """The three pictures in ONE scene: a tour whose steps say which rules hold (`show`, ids of the twin's bindings).
    `views`: (view, title, text, camera), in the order of the tour; a view may come back in a later step."""
    twin, steps, ids = {'sources': w.rules('works')['sources'], 'bindings': []}, [], {}
    for view, title, text, camera in views:
        if view not in ids:
            mine = w.rules(view, prefix=view + '-', **{a: f(view) for a, f in k.items()})['bindings']; twin['bindings'] += mine; ids[view] = [b['id'] for b in mine]
        steps.append({'title': title, 'text': text, 'camera': camera, 'show': ids[view]})
    return twin, {'steps': steps}


def write_scene(name, doc):
    head = {'$schema': 'https://www.ifcvieweronline.eu/schemas/scene-v1.json', 'format': 'ifc-viewer-scene', 'v': 1}
    text = json.dumps({**head, **doc}, ensure_ascii=False, indent=2)
    # A target on a line of its own: a list of elements is read, not scrolled.
    import re
    text = re.sub(r'\{\s*"globalId": ("[^"]*"),\s*"label": ("(?:[^"\\]|\\.)*")\s*\}', r'{ "globalId": \1, "label": \2 }', text)
    with open(os.path.join(SCENES, name + '.scene.json'), 'w', encoding='utf8') as f: f.write(text + '\n')
