"""A tunnel as its trades hand it over: one file each for structure, road, electrical, ventilation,
safety and drainage, all on one map conversion, with one site, one tunnel and one set of parts.

`Federation` stands where a `Model` stands: whoever draws adds to it, and each element goes into
the file of its trade. What only a file of one trade has (conduits, flanges, dampers, manholes)
is drawn by `extras`.
"""
import math
import os

import road_kit as R
import tunnel_mouth as T
from ifc_model import Model
from mesh_kit import Kit

TRADES = {'structure': 'Structure', 'road': 'Road', 'electrical': 'Electrical system', 'ventilation': 'Ventilation', 'safety': 'Safety and signals', 'drainage': 'Drainage'}
CLASS = {'IfcWall': 'structure', 'IfcPlate': 'structure', 'IfcDoor': 'structure', 'IfcRailing': 'structure', 'IfcMechanicalFastener': 'structure', 'IfcPavement': 'road', 'IfcSurfaceFeature': 'road', 'IfcKerb': 'road', 'IfcCourse': 'road',
         'IfcLightFixture': 'electrical', 'IfcCableCarrierSegment': 'electrical', 'IfcCableCarrierFitting': 'electrical', 'IfcCableSegment': 'electrical', 'IfcJunctionBox': 'electrical', 'IfcElectricDistributionBoard': 'electrical', 'IfcTransformer': 'electrical',
         'IfcFan': 'ventilation', 'IfcDuctSegment': 'ventilation', 'IfcDamper': 'ventilation', 'IfcAirTerminal': 'ventilation', 'IfcSensor': 'ventilation', 'IfcController': 'ventilation', 'IfcPipeSegment': 'drainage', 'IfcWasteTerminal': 'drainage', 'IfcDistributionChamberElement': 'drainage'}
# Trade: (name of the system, kind of system, what of the trade is in it)
SYSTEMS = {
    'structure': [('Lining and portal', 'IfcBuiltSystem', 'LOADBEARING', lambda e: True)],
    'road': [('Road', 'IfcBuiltSystem', 'USERDEFINED', lambda e: True)],
    'electrical': [('Tunnel lighting', 'IfcDistributionSystem', 'LIGHTING', lambda e: e.is_a('IfcLightFixture') and e.PredefinedType != 'SECURITYLIGHTING'), ('Emergency lighting', 'IfcDistributionSystem', 'LIGHTING', lambda e: e.is_a('IfcLightFixture') and e.PredefinedType == 'SECURITYLIGHTING'),
                   ('Power supply and cables', 'IfcDistributionSystem', 'ELECTRICAL', lambda e: not e.is_a('IfcLightFixture'))],
    'ventilation': [('Longitudinal ventilation', 'IfcDistributionSystem', 'VENTILATION', lambda e: e.is_a('IfcFan')), ('Smoke extraction', 'IfcDistributionSystem', 'EXHAUST', lambda e: e.is_a() in ('IfcDuctSegment', 'IfcDamper', 'IfcAirTerminal', 'IfcMember')),
                    ('Air monitoring', 'IfcDistributionSystem', 'CONTROL', lambda e: e.is_a() in ('IfcSensor', 'IfcController', 'IfcCableSegment'))],
    'safety': [('Fire main', 'IfcDistributionSystem', 'FIREPROTECTION', lambda e: e.is_a() in ('IfcPipeSegment', 'IfcPipeFitting', 'IfcValve', 'IfcFireSuppressionTerminal')), ('Fire detection', 'IfcDistributionSystem', 'SIGNAL', lambda e: e.is_a('IfcCableSegment')),
               ('Telephones, cameras and loudspeakers', 'IfcDistributionSystem', 'COMMUNICATION', lambda e: e.is_a() in ('IfcCommunicationsAppliance', 'IfcAudioVisualAppliance')), ('Signs, signals and barriers', 'IfcDistributionSystem', 'SIGNAL', lambda e: e.is_a() in ('IfcSign', 'IfcSignal', 'IfcMember', 'IfcBuildingElementProxy'))],
    'drainage': [('Drainage of the carriageway', 'IfcDistributionSystem', 'DRAINAGE', lambda e: True)],
}


def trade_of(cls, name):
    if cls == 'IfcSign': return 'structure' if name == 'Name over the mouth' else 'road' if name.startswith(('Road stud', 'Marker on the kerb')) else 'safety'
    if cls == 'IfcMember': return 'electrical' if name.startswith('Tray bracket') else 'safety'
    if name.startswith('Radiating cable'): return 'electrical'
    return CLASS.get(cls, 'safety')


def pk(s): return f'{int(s) // 1000}+{s % 1000:06.2f}'


class Federation:
    def __init__(self, key, title, note, sw, **k):
        self.sw, self.build = sw, {}
        self.models = {t: Model(f'{key}/set', f'{title}: {label.lower()} (demo)', note, **k) for t, label in TRADES.items()}
        self.key, self.levels, self.count = key, {}, 0
        self._line = [(s * 0.5, *sw.pt(s * 0.5, 0)[:2]) for s in range(int(sw.axis.length * 2))]
        self._later = {}

    @property
    def facility(self): return _All([m.facility for m in self.models.values()])

    def storey(self, name):
        # One tunnel, one set of parts: in every file they are the same ones, by their id too.
        self.levels[name] = {t: m.storey(name) for t, m in self.models.items()}; return name

    def shared(self, key, build): self.build.setdefault(key, build); return key

    def of(self, trade):
        m = self.models[trade]
        if not hasattr(m, 'own'):                              # from here on ids belong to the trade
            import uuid
            m.own, m.ns = True, uuid.uuid5(uuid.NAMESPACE_URL, f'ifcvo-demo/{self.key}/{trade}')
        return m

    def station(self, x, y): return min(self._line, key=lambda q: (q[1] - x) ** 2 + (q[2] - y) ** 2)[0]

    def add(self, cls, name, where, shape, trade=None, **k):
        t = trade or trade_of(cls, name); m = self.of(t)
        if isinstance(shape, str): m.shared(f'{shape}', self.build[shape])
        e = m.add(cls, name, self.levels[where][t], shape, **k)
        if isinstance(shape, Kit) and not k.get('x') and not k.get('y'):   # drawn along the road: from where to where
            v = [p for me in shape.m.values() for p in me.v]; step = max(1, len(v) // 60); at = [self.station(p[0], p[1]) for p in v[::step] + v[-3:]]; a, b = min(at), max(at)
        else: a = b = self.station(k.get('x', 0), k.get('y', 0))
        self._later.setdefault((t, round(a, 1), round(b, 1)), []).append(e); self.count += 1; return e

    def space(self, *a): m = self.of('structure'); return m.space(a[0], a[1], self.levels[a[2]]['structure'], *a[3:])

    # What `adhere` asks for: paint is in the file of the road.
    def E(self, *a, **k): return self.of('road').E(*a, **k)
    def gid(self, key): return self.of('road').gid(key)
    @property
    def OH(self): return self.models['road'].OH

    def write(self, folder, provenance):
        for (t, a, b), es in self._later.items():
            p = {'PK': pk((a + b) / 2), 'StationM': round((a + b) / 2, 2)}
            if b - a > 1: p = {'PK': pk((a + b) / 2), 'PKFrom': pk(a), 'PKTo': pk(b), 'StationM': round((a + b) / 2, 2), 'StationFromM': a, 'StationToM': b}
            self.models[t].pset('IFCVO_Stationing', es, {**p, 'StationsFrom': 'Start of the model, 0+000: not the stationing of the real road'}, f'{t}/{a}/{b}')
        for t, m in self.models.items():
            m = self.of(t)
            for name, cls, kind, isin in SYSTEMS[t]:
                es = [e for e in m.everything if isin(e)]
                if not es: continue
                s = m.E(cls, m.gid('system/' + name), m.OH, name, None, TRADES[t] if kind == 'USERDEFINED' else None); s.PredefinedType = kind
                m.E('IfcRelAssignsToGroup', m.gid('in-system/' + name), m.OH, None, None, es, None, s)
                m.E('IfcRelReferencedInSpatialStructure', m.gid('serves/' + name), m.OH, None, None, [s], m.facility)
            standard(m, t)
            m.pset('IFCVO_Trade', [m.facility], {'Trade': TRADES[t], 'FileOf': len(TRADES), 'SameBoreAs': ', '.join(f'tunnel-{q}.ifc' for q in TRADES if q != t)}, 'trade')
            m.write(os.path.join(folder, f'tunnel-{t}.ifc'), provenance=provenance)


def standard(m, trade):
    """The property sets of the standard that these trades fill in, in its units, and which sensor
    speaks to which controller and which fan and damper obey it: ports joined by IfcRelConnectsPorts.
    The values are demo values, usual for such equipment; IFCVO_Demo on each element says so."""
    if trade not in ('electrical', 'ventilation'): return
    of = lambda cls, starts='': [e for e in m.by_class.get(cls, []) if e.Name.startswith(starts)]
    E, units = m.E, m.f.by_type('IfcUnitAssignment')[0]
    second = E('IfcSIUnit', UnitType='TIMEUNIT', Name='SECOND'); kg = E('IfcSIUnit', UnitType='MASSUNIT', Prefix='KILO', Name='GRAM'); cubic = next(u for u in units.Units if getattr(u, 'UnitType', '') == 'VOLUMEUNIT')
    flow = E('IfcDerivedUnit', [E('IfcDerivedUnitElement', cubic, 1), E('IfcDerivedUnitElement', second, -1)], 'VOLUMETRICFLOWRATEUNIT')
    units.Units = [*units.Units, second, kg, *(E('IfcSIUnit', UnitType=t, Name=n) for t, n in (('POWERUNIT', 'WATT'), ('ELECTRICVOLTAGEUNIT', 'VOLT'), ('FREQUENCYUNIT', 'HERTZ'))), flow]
    W, V, HZ, Q, D = (lambda k: lambda v: E(k, float(v)))('IfcPowerMeasure'), (lambda v: E('IfcElectricVoltageMeasure', float(v))), (lambda v: E('IfcRotationalFrequencyMeasure', float(v))), (lambda v: E('IfcVolumetricFlowRateMeasure', float(v))), (lambda v: E('IfcPositiveLengthMeasure', float(v)))
    lamp = lambda es, w, k: m.pset('Pset_LightFixtureTypeCommon', es, {'NumberOfSources': E('IfcCountMeasure', 1), 'TotalWattage': W(w)}, k)
    if trade == 'electrical':
        lamp(of('IfcLightFixture', 'Tunnel lamp'), 60, 'tunnel'); lamp(of('IfcLightFixture', 'Way-out lamp'), 3, 'way-out'); lamp(of('IfcLightFixture', 'Lamp of'), 36, 'room')
        m.pset('Pset_TransformerTypeCommon', of('IfcTransformer'), {'PrimaryVoltage': V(20000), 'SecondaryVoltage': V(400), 'MaximumApparentPower': W(400000)}, 'all')
        return
    fans, dampers, sensors, plc = of('IfcFan'), of('IfcDamper'), of('IfcSensor'), of('IfcController')[0]
    # 750 N from 1.04 m across: 23 cubic metres of air a second at 27 m/s.
    m.pset('Pset_FanTypeCommon', fans, {'NominalAirFlowRate': Q(23), 'NominalRotationSpeed': HZ(24.5), 'NominalPowerRate': W(22000)}, 'all')
    m.pset('Pset_FanOccurrence', fans, {'ImpellerDiameter': D(1.04)}, 'all')
    m.pset('IFCVO_Control', fans, {'DataStatus': 'DEMO', 'StartsAt': 'Level 1 for fans 1 to 4, level 2 for 5 and 6, level 3 for the rest', 'FedFrom': 'Main switchboard 1, in tunnel-electrical.ifc'}, 'fans')
    m.pset('IFCVO_Control', dampers, {'DataStatus': 'DEMO', 'OpensWhen': 'Smoke in the lay-by'}, 'dampers')
    m.pset('IFCVO_Control', [plc], {'DataStatus': 'DEMO', 'Level1Ppm': 22, 'Level2Ppm': 38, 'Level3Ppm': 55, 'Notice': 'Invented limits of carbon monoxide: they belong to no tunnel and to no rule'}, 'controller')
    def port(e, name, way):
        p = E('IfcDistributionPort', m.gid(f'port/{e.Name}/{name}'), m.OH, name, None, None, m.at() if hasattr(m, 'at') else e.ObjectPlacement, None, way, 'CABLE', 'CONTROL'); ends.setdefault(e.id(), (e, []))[1].append(p); return p
    ends = {}
    for a, b in [(s, plc) for s in sensors] + [(plc, e) for e in fans + dampers]:
        E('IfcRelConnectsPorts', m.gid(f'signal/{a.Name}/{b.Name}'), m.OH, f'{a.Name} to {b.Name}', None, port(a, f'to {b.Name}', 'SOURCE'), port(b, f'from {a.Name}', 'SINK'), None)
    for e, ports in ends.values(): E('IfcRelNests', m.gid(f'ports/{e.Name}'), m.OH, None, None, e, ports)


class _All:
    """Sets a property on the tunnel of every file."""
    def __init__(self, of): object.__setattr__(self, 'of', of)
    def __setattr__(self, k, v):
        for o in self.of: setattr(o, k, v)


# ── The line ──────────────────────────────────────────────────────────────────
def alignment(F, sw, a, b, name='Axis of the road'):
    """IfcAlignment: plan and profile as they are drawn, the line itself, and a referent every 20 m."""
    m = F.of('road'); E, gid, OH = m.E, m.gid, m.OH; ss = R.stations(a, b, 5.0); pts = [sw.pt(s, 0) for s in ss]
    line = E('IfcPolyline', [m.P(*p) for p in pts])
    A = E('IfcAlignment', gid('alignment'), OH, name, 'Stationing starts with the model', None, E('IfcLocalPlacement', m.zero, m.AX()), E('IfcProductDefinitionShape', None, None, [E('IfcShapeRepresentation', axis_context(m), 'Axis', 'Curve3D', [line])]), 'NOTDEFINED')
    m.agg(m.project, [A])
    H = E('IfcAlignmentHorizontal', gid('alignment/h'), OH, name + ', plan', None, None, A.ObjectPlacement); V = E('IfcAlignmentVertical', gid('alignment/v'), OH, name + ', profile', None, None, A.ObjectPlacement)
    seg = lambda key, d: E('IfcAlignmentSegment', gid(key), OH, None, None, None, A.ObjectPlacement, None, d)
    hs = [seg(f'h/{i}', E('IfcAlignmentHorizontalSegment', None, None, E('IfcCartesianPoint', (p[0], p[1])), math.atan2(q[1] - p[1], q[0] - p[0]), 0.0, 0.0, math.hypot(q[0] - p[0], q[1] - p[1]), None, 'LINE')) for i, (p, q) in enumerate(zip(pts, pts[1:]))]
    g = (pts[-1][2] - pts[0][2]) / (b - a)
    vs = [seg('v/0', E('IfcAlignmentVerticalSegment', None, None, float(a), float(b - a), float(pts[0][2]), g, g, None, 'CONSTANTGRADIENT'))]
    for o, kids in ((H, hs), (V, vs)): E('IfcRelNests', gid(f'nests/{o.Name}'), OH, None, None, o, kids)
    refs = []
    for s in list(range(int(a), int(b) + 1, 20)):
        r = E('IfcReferent', gid(f'pk/{s}'), OH, 'PK ' + pk(s), None, None, E('IfcLocalPlacement', m.zero, m.AX(*sw.pt(s, 0), sw.axis.heading(s))), None, 'STATION')
        m.pset('Pset_Stationing', [r], {'Station': E('IfcLengthMeasure', float(s)), 'HasIncreasingStation': True}, str(s)); refs.append(r)
    E('IfcRelNests', gid('nests/pk'), OH, None, None, A, [H, V]); E('IfcRelNests', gid('nests/pk2'), OH, None, None, A, refs)
    m.E('IfcRelReferencedInSpatialStructure', gid('alignment/in'), OH, None, None, [A], m.facility); return A


def axis_context(m): return m.E('IfcGeometricRepresentationSubContext', 'Axis', 'Model', ParentContext=m.ctx, TargetView='MODEL_VIEW')


# ── What each trade adds ──────────────────────────────────────────────────────
def bolt(r=0.028, h=0.022):
    """A hexagonal head on its washer, up z."""
    return Kit().lathe('galv', [(r * 1.7, 0), (r * 1.7, 0.005)], 10, cap='t').lathe('steel', [(r, 0.005), (r, h)], 6, cap='t')


def flange_pipe(L, r=0.084, mat='red', n=14, d=3.0):
    """A run of pipe along x with bolted flanges at its ends and a clamp in the middle; its axis at z 0."""
    k = Kit(); k.tube(mat, [(0, 0, 0), (L, 0, 0)], r, n, caps=False)
    for x in (0.0, L - 0.05):
        disc(k, 'steel', x, x + 0.05, r * 1.55, 16)
        if x:
            for i in range(8): a = math.pi * i / 4 + 0.39; k.box('galv', x - 0.075, r * 1.28 * math.cos(a) - 0.011, r * 1.28 * math.sin(a) - 0.011, x + 0.075, r * 1.28 * math.cos(a) + 0.011, r * 1.28 * math.sin(a) + 0.011)
    x = d
    while x < L - 1:
        k.tube('galv', [(x, r * 1.12 * math.cos(t), r * 1.12 * math.sin(t)) for t in (math.pi * 2 * i / 12 for i in range(13))], 0.012, 5, caps=False); k.box('galv', x - 0.03, -0.02, -r - 0.05, x + 0.03, 0.34, -r - 0.01); x += d
    return k


def disc(k, mat, x0, x1, r, n=20, y=0.0, z=0.0): return k.prism(mat, [(y + r * math.cos(2 * math.pi * i / n), z + r * math.sin(2 * math.pi * i / n)) for i in range(n)], 'x', x0, x1)


def board(w=0.9, h=1.7, d=0.35):
    """Switchboard, its doors to -y."""
    k = Kit(); k.soft('door-grey', -w / 2, 0, 0.1, w / 2, d, h, 0.015, axis='z'); k.box('dark', -w / 2 + 0.03, 0.03, 0, w / 2 - 0.03, d - 0.03, 0.1, skip='t')
    for a, b in ((-w / 2 + 0.02, -0.005), (0.005, w / 2 - 0.02)):
        k.soft('steel', a, -0.018, 0.13, b, 0.0, h - 0.03, 0.01, axis='y'); k.box('dark', (b - 0.06) if a < 0 else a + 0.03, -0.035, 0.85, (b - 0.03) if a < 0 else a + 0.06, -0.018, 1.02)
        for i in range(6): k.box('dark', a + 0.09, -0.021, 0.25 + i * 0.045, b - 0.09, -0.018, 0.268 + i * 0.045)
        for i in range(3): k.box(('lamp-green', 'lamp-amber', 'lamp-red')[i], a + 0.12 + i * 0.07, -0.024, h - 0.2, a + 0.15 + i * 0.07, -0.018, h - 0.17)
    k['yellow'].face((-0.32, -0.0195, 1.18), (-0.14, -0.0195, 1.18), (-0.23, -0.0195, 1.34)); k['black'].face((-0.24, -0.021, 1.21), (-0.215, -0.021, 1.25), (-0.235, -0.021, 1.255), (-0.22, -0.021, 1.31), (-0.25, -0.021, 1.245), (-0.23, -0.021, 1.24)); return k


def cabinet(w=0.6, h=0.9, d=0.26):
    """Wall cabinet of the ventilation controller, its door to -y."""
    k = Kit(); k.soft('door-grey', -w / 2, 0.0, 0.0, w / 2, d, h, 0.015, axis='z'); k.soft('steel', -w / 2 + 0.025, -0.016, 0.025, w / 2 - 0.025, 0.0, h - 0.025, 0.01, axis='y')
    k.box('black', -0.17, -0.02, h - 0.3, 0.17, -0.016, h - 0.1); k.box('green-lit', -0.15, -0.022, h - 0.27, 0.02, -0.02, h - 0.24); k.box('green-lit', -0.15, -0.022, h - 0.21, 0.09, -0.02, h - 0.18)
    for i in range(4): k.box(('lamp-green', 'lamp-green', 'lamp-amber', 'lamp-red')[i], -0.15 + i * 0.08, -0.022, h - 0.4, -0.12 + i * 0.08, -0.016, h - 0.37)
    k.box('dark', w / 2 - 0.075, -0.034, 0.36, w / 2 - 0.05, -0.016, 0.48)
    for x in (-0.18, -0.06, 0.06, 0.18): k.tube('cable', [(x, d / 2, h), (x, d / 2, h + 0.5)], 0.014, 6)
    return k


def transformer():
    """Dry transformer behind its fence: core, three coils, terminals. 2.1 wide, to -y."""
    k = Kit(); k.box('dark', -0.95, 0.3, 0.12, 0.95, 0.75, 0.32); k.box('dark', -0.95, 0.3, 1.45, 0.95, 0.75, 1.65)
    for x in (-0.62, 0.0, 0.62):
        k.lathe('sos-orange', [(0.27, 0.36), (0.29, 0.4), (0.29, 1.37), (0.27, 1.41)], 20, x=x, y=0.52, cap='t'); k.tube('galv', [(x, 0.52, 1.65), (x, 0.52, 1.85), (x, 0.8, 1.9)], 0.02, 6)
        k.lathe('stone-c', [(0.05, 1.41), (0.03, 1.5), (0.05, 1.53), (0.03, 1.57)], 10, x=x, y=0.27, cap='t')
    for i in range(22): x = -1.05 + i * 0.1; k.box('galv', x - 0.006, 0.0, 0.08, x + 0.006, 0.012, 1.95)
    for z in (0.08, 1.0, 1.93): k.box('galv', -1.07, -0.01, z, 1.07, 0.02, z + 0.03)
    k.box('steel', -1.0, 0.25, 0.0, 1.0, 0.85, 0.08); return k


def marker_light():
    """The low lamp that shows the way out in smoke, on the wall to +y."""
    return Kit().soft('steel', -0.13, 0.0, 0.0, 0.13, 0.05, 0.1, 0.02, axis='y').box('lamp', -0.1, -0.012, 0.025, 0.1, 0.0, 0.075).box('green-lit', -0.1, -0.012, 0.0, 0.1, 0.0, 0.018)


def sensor(kind):
    k = Kit(); k.soft('door-grey', -0.16, -0.14, 0.0, 0.16, 0.0, 0.34, 0.02, axis='y'); k.box('galv', -0.2, 0.0, 0.02, 0.2, 0.012, 0.32); k.text('dark', kind, 0.07, 0.0, -0.143, 0.22)
    k.tube('cable', [(0.0, -0.06, 0.34), (0.0, -0.03, 0.55), (0.0, 0.0, 0.8)], 0.012, 6)
    if kind == 'VIS': k.lathe('dark', [(0.045, -0.12), (0.045, 0.0)], 14, x=0, y=-0.07, cap='b'); k.box('lamp-red', -0.012, -0.142, 0.1, 0.012, -0.139, 0.124)
    else:
        for i in range(4): k.box('dark', -0.09, -0.143, 0.05 + i * 0.035, 0.09, -0.139, 0.065 + i * 0.035)
    return k


def anemometer():
    k = Kit(); k.tube('galv', [(0, 0, 0), (0, 0, -0.75)], 0.02, 8); k.soft('steel', -0.22, -0.05, -0.87, 0.22, 0.05, -0.75, 0.03, axis='x')
    for x in (-0.22, 0.22): k.tube('dark', [(x, 0, -0.81), (x, 0, -1.0)], 0.022, 8)
    k.box('galv', -0.1, -0.1, -0.012, 0.1, 0.1, 0.0); return k


def fan_hanger():
    """Between a fan and the vault: base plates with their bolts, rods, springs, a safety chain, the cable."""
    k = Kit()
    for x in (-0.7, 0.7):
        for y in (-0.3, 0.3):
            k.box('steel', x - 0.13, y - 0.1, 0.0, x + 0.13, y + 0.1, 0.016); k.lathe('galv', [(0.018, -0.22), (0.018, 0.0)], 8, x=x, y=y)
            for i in range(4): z = -0.17 + i * 0.03; k.lathe('dark', [(0.04, z), (0.046, z + 0.01), (0.04, z + 0.02)], 10, x=x, y=y)
            for a, b in ((-0.095, -0.07), (0.095, -0.07), (-0.095, 0.07), (0.095, 0.07)): k.lathe('galv', [(0.016, -0.02), (0.016, 0.0)], 6, x=x + a, y=y + b, cap='b')
    k.tube('galv', [(-1.35, 0, 0), (-1.33, 0, -0.14), (-1.3, 0, -0.27)], 0.012, 6); k.tube('galv', [(1.35, 0, 0), (1.33, 0, -0.14), (1.3, 0, -0.27)], 0.012, 6)
    k.soft('door-grey', -0.16, 0.53, -0.62, 0.16, 0.66, -0.4, 0.015, axis='y'); k.tube('cable-orange', [(0, 0.6, -0.4), (0.05, 0.75, -0.2), (0.2, 0.9, 0.0)], 0.018, 6); return k


def duct(L=2.5, w=1.9, h=0.62):
    """A length of smoke duct along x, hung from its top: folded sheet with stiffeners, a bolted flange at each end."""
    k = Kit(); k.box('galv', 0, -w / 2, -h, L, w / 2, 0)
    for x in (0.0, L - 0.035): k.box('steel', x, -w / 2 - 0.045, -h - 0.045, x + 0.035, w / 2 + 0.045, 0.045)
    for x in (L * 0.33, L * 0.66): k.box('galv', x, -w / 2 - 0.018, -h - 0.018, x + 0.03, w / 2 + 0.018, 0.018)
    for i in range(9): y = -w / 2 + 0.05 + i * (w - 0.1) / 8; k.box('galv', L - 0.055, y - 0.012, -h - 0.03, L + 0.02, y + 0.012, -h - 0.008)
    for y in (-w / 2 - 0.1, w / 2 + 0.1): k.lathe('galv', [(0.012, -h - 0.1), (0.012, 0.55)], 6, x=0.12, y=y); 
    k.box('galv', 0.09, -w / 2 - 0.16, -h - 0.1, 0.15, w / 2 + 0.16, -h - 0.05); return k


def damper(w=1.2, l=0.9):
    """Smoke damper in the underside of the duct: frame, tilted blades, its motor. Hangs from z 0."""
    k = Kit()
    for a, b, c, d in ((-l / 2, -w / 2, l / 2, -w / 2 + 0.05), (-l / 2, w / 2 - 0.05, l / 2, w / 2), (-l / 2, -w / 2, -l / 2 + 0.05, w / 2), (l / 2 - 0.05, -w / 2, l / 2, w / 2)): k.box('steel', a, b, -0.16, c, d, 0)
    for i in range(6): x = -l / 2 + 0.12 + i * (l - 0.24) / 5; k.prism('galv', [(x - 0.05, -0.14), (x + 0.04, -0.04), (x + 0.05, -0.05), (x - 0.04, -0.15)], 'y', -w / 2 + 0.05, w / 2 - 0.05)
    k.box('dark', -l / 2 + 0.05, -w / 2 + 0.05, -0.012, l / 2 - 0.05, w / 2 - 0.05, -0.004); k.soft('red', -0.12, w / 2, -0.17, 0.12, w / 2 + 0.16, -0.02, 0.02); return k


def hydrant():
    """Two outlets with their caps under a valve, on the wall to +y."""
    k = Kit(); k.tube('red', [(0, 0, 1.6), (0, 0, 0.2)], 0.057, 12); k.lathe('red', [(0.1, 0.95), (0.12, 1.0), (0.12, 1.12), (0.1, 1.17)], 16)
    ring_ = [(0.15 * math.cos(2 * math.pi * i / 20), -0.24, 1.06 + 0.15 * math.sin(2 * math.pi * i / 20)) for i in range(21)]; k.tube('dark', ring_, 0.014, 6, caps=False); k.tube('steel', [(0, 0, 1.06), (0, -0.25, 1.06)], 0.018, 8); k.box('dark', -0.15, -0.25, 1.05, 0.15, -0.23, 1.07)
    for x in (-0.13, 0.13): k.tube('red', [(0, 0, 0.42), (x, -0.05, 0.42), (x, -0.2, 0.36)], 0.036, 10); k.tube('coping', [(x, -0.2, 0.36), (x, -0.27, 0.335)], 0.046, 10)
    return k


def horn():
    """Loudspeaker, its mouth along +x."""
    k = Kit(); pr = [(0.0, 0.05), (0.12, 0.06), (0.26, 0.11), (0.4, 0.21)]
    for (x0, r0), (x1, r1) in zip(pr, pr[1:]):
        for i in range(16):
            a, b = math.pi * i / 8, math.pi * (i + 1) / 8; f = [(x0, r0 * math.cos(a), r0 * math.sin(a) - 0.25), (x0, r0 * math.cos(b), r0 * math.sin(b) - 0.25), (x1, r1 * math.cos(b), r1 * math.sin(b) - 0.25), (x1, r1 * math.cos(a), r1 * math.sin(a) - 0.25)]; k['door-grey'].face(*f[::-1]); k['door-grey'].face(*f)
    disc(k, 'dark', -0.14, 0.02, 0.09, 14, 0, -0.25); k.box('galv', -0.05, -0.02, -0.2, 0.0, 0.02, 0.0); return k


def manhole():
    """Cover and frame at z 0, the shaft under it."""
    k = Kit(); k.lathe('dark', [(0.42, 0.0), (0.36, 0.0)][::-1], 28); k.lathe('steel', [(0.0, 0.004), (0.35, 0.004)][::-1], 28)
    k.lathe('steel', [(0.35, 0.004), (0.0, 0.004)], 28)
    for i in range(7):
        for j in range(7):
            x, y = (i - 3) * 0.085, (j - 3) * 0.085
            if math.hypot(x, y) < 0.3: k.box('dark', x - 0.022, y - 0.012, 0.004, x + 0.022, y + 0.012, 0.008, skip='b')
    k.lathe('concrete', [(0.62, -2.0), (0.62, -0.45), (0.45, -0.12), (0.45, -0.01)], 24, cap='b')
    for i in range(5): k.tube('galv', [(-0.4, -0.12, -0.45 - i * 0.3), (-0.3, -0.12, -0.45 - i * 0.3), (-0.3, 0.12, -0.45 - i * 0.3), (-0.4, 0.12, -0.45 - i * 0.3)], 0.012, 5)
    return k


def barrier(L=3.7, up=1.35):
    """Closes a lane when the signals are red: box, arm raised, its lamps. The arm goes to +y."""
    k = Kit(); k.soft('yellow', -0.18, -0.2, 0, 0.18, 0.2, 1.05, 0.03); k.box('dark', -0.2, -0.22, 0, 0.2, 0.22, 0.06); c, s = math.cos(up), math.sin(up)
    n = 9
    for i in range(n):
        a, b = 0.15 + i * L / n, 0.15 + (i + 1) * L / n; f = [(0.2, a * c + s * 0.05, 0.92 + a * s - c * 0.05), (0.2, b * c + s * 0.05, 0.92 + b * s - c * 0.05), (0.2, b * c - s * 0.05, 0.92 + b * s + c * 0.05), (0.2, a * c - s * 0.05, 0.92 + a * s + c * 0.05)]
        mat = 'red' if i % 2 == 0 else 'white'; g = [(0.24, y, z) for _, y, z in f]; k[mat].face(*g); k[mat].face(*f[::-1])
        for p in range(4): k[mat].face(f[p], f[(p + 1) % 4], g[(p + 1) % 4], g[p])
    disc(k, 'steel', 0.16, 0.27, 0.09, 16, 0, 0.92); k.lathe('lamp-amber', [(0.06, 1.05), (0.06, 1.15), (0.03, 1.19)], 12, cap='t'); return k


def pk_plate(text):
    k = R.plate('sign-blue', 0.78, 0.3); k.text('white', text, 0.17, 0, -0.012, 0.075); return k


def extras(F, sw, S, END, cut, tube, B, over, niches, doors, layby, room):
    """Everything a trade's own file has that the one file did without."""
    yaw, taken = sw.axis.heading, [(o['s'] - o['w'] / 2 - 0.4, o['s'] + o['w'] / 2 + 0.4, o['side']) for o in niches + doors + [room]]
    free = lambda s, sg, r=0.2: not any(a - r < s < b + r and sg == q for a, b, q in taken)
    def put(cls, name, key, s, y, z, turn=0.0, where=tube, **o): x, n, h = sw.pt(s, y, z); return F.add(cls, name, where, key, x=x, y=n, z=h, yaw=yaw(s) + turn, **o)
    wall = lambda sg, z, off=0.0: sg * (B.side(z) - off)
    inlay = lambda s: layby and layby[0] - 0.6 < s < layby[1] + 0.6
    turned = lambda sg: 0.0 if sg > 0 else math.pi

    # ── Structure: the bolts of the wall panels, four to a panel, and the anchors of the joints ──
    head = bolt(); n = 0
    q = S
    while q < END - 1:
        k, e, n = Kit(), min(END, q + 10), n + 1; s = q + 0.2
        while s < e - 0.1:
            for sg in (-1, 1):
                if (sg < 0 and inlay(s)) or not free(s, sg): continue
                for z in (0.42, 1.28, 2.1, 2.92):
                    y = wall(sg, z, 0.002); t = math.atan2(z - B.cz, B.side(z)); x0, y0, z0 = sw.pt(s, y, z); h = yaw(s)
                    nx = (-math.sin(h) * -sg * math.cos(t), math.cos(h) * -sg * math.cos(t), -math.sin(t)); ax = (math.cos(h), math.sin(h), 0.0); up = (nx[1] * ax[2] - nx[2] * ax[1], nx[2] * ax[0] - nx[0] * ax[2], nx[0] * ax[1] - nx[1] * ax[0])
                    for mat, me in head.m.items():
                        for f in me.f: k[mat].face(*[tuple((x0, y0, z0)[i] + ax[i] * me.v[p][0] + up[i] * me.v[p][1] + nx[i] * me.v[p][2] for i in range(3)) for p in f])
            s += 2.5 if round((s - q) / 0.55) % 2 else 2.1 if s - q < 0.3 else 0.4
        if k.m: F.add('IfcMechanicalFastener', f'Bolts of the wall panels, block {n}', tube, k, mat='galv', ptype='ANCHORBOLT', trade='structure')
        q += 10

    # ── Electrical ──
    F.shared('marker', marker_light); s, i = S + 6.25, 0
    while s < END - 4:
        for sg in (-1, 1):
            if free(s, sg) and not (sg < 0 and inlay(s)): i += 1; put('IfcLightFixture', f'Way-out lamp {i}', 'marker', s, wall(sg, 0.95, 0.05), 0.95, turn=turned(sg), ptype='SECURITYLIGHTING')
        s += 12.5
    # A conduit along each row of lamps, a box at every fourth lamp, and the drops from the trays.
    F.shared('jbox', lambda: Kit().soft('door-grey', -0.09, -0.07, -0.07, 0.09, 0.07, 0.0, 0.015).tube('dark', [(0.09, 0, -0.035), (0.13, 0, -0.035)], 0.014, 8).tube('dark', [(-0.13, 0, -0.035), (-0.09, 0, -0.035)], 0.014, 8))
    for sg, name in ((-1, 'right'), (1, 'left')):
        y, k = sg * 2.18, Kit(); z = B.vault(y) - 0.045; runs = [(S + 0.6, layby[0]), (layby[1], END - 20)] if layby else [(S + 0.6, END - 20)]
        for a, b in runs: sw.bar(k, 'galv', a, b, [(y + 0.014 * math.cos(t), z + 0.014 * math.sin(t)) for t in (0.5, 1.57, 2.6, 3.7, 4.71, 5.8)], step=10, caps=False)
        F.add('IfcCableCarrierSegment', f'Conduit of the lamps, {name}', tube, k, mat='galv', ptype='CONDUITSEGMENT'); s, i = S + 5, 0
        while s < END - 22:
            if not inlay(s):
                i += 1; put('IfcJunctionBox', f'Junction box {name} {i}', 'jbox', s, y, z + 0.03, ptype='POWER'); d = Kit(); arc = [math.asin((4.95 - B.cz) / B.radius), math.asin((z - B.cz) / math.hypot(y, z - B.cz))]
                d.tube('galv', [sw.pt(s, sg * (B.radius - 0.04) * math.cos(a), B.cz + (B.radius - 0.04) * math.sin(a)) for a in (arc[0] + (arc[1] - arc[0]) * j / 6 for j in range(7))], 0.013, 6)
                F.add('IfcCableCarrierSegment', f'Conduit from the tray, {name} {i}', tube, d, mat='galv', ptype='CONDUITSEGMENT')
            s += 20
    F.shared('board', board)
    for i, o in enumerate(niches):
        sg = o['side']; at = o['s'] + (o['w'] / 2 + 0.95); 
        if free(at, sg, -0.3) and not (sg < 0 and inlay(at)): put('IfcElectricDistributionBoard', f'Distribution board {i + 1}', 'board', at, wall(sg, 1.6, 0.36), 0.16, turn=turned(sg), ptype='DISTRIBUTIONBOARD')
    # The transformer room, open to the tube behind its fence.
    F.shared('transformer', transformer); sg = room['side']; back = room['back']
    put('IfcTransformer', 'Transformer, 20 kV / 400 V', 'transformer', room['s'] - 0.75, back - sg * 1.05, 0.16, turn=turned(sg), ptype='VOLTAGE', props={'RatedPowerKVA': 400})
    for j in range(2): put('IfcElectricDistributionBoard', f'Main switchboard {j + 1}', 'board', room['s'] + 0.95 + j * 0.92, back - sg * 0.42, 0.16, turn=turned(sg), ptype='SWITCHBOARD')
    F.shared('roomlamp', lambda: Kit().soft('steel', -0.6, -0.06, -0.08, 0.6, 0.06, 0.0, 0.02, axis='x').box('lamp', -0.57, -0.045, -0.086, 0.57, 0.045, -0.08)); put('IfcLightFixture', 'Lamp of the transformer room', 'roomlamp', room['s'], back - sg * 1.2, room['top'] - 0.03, ptype='DIRECTIONSOURCE')
    k = Kit(); sg = 1; sw.bar(k, 'cable-orange', S + 1, END - 1, [(wall(sg, 4.35, 0.05) + 0.02 * math.cos(t), 4.35 + 0.02 * math.sin(t)) for t in (0.8, 2.4, 3.9, 5.5)], step=10, caps=False); F.add('IfcCableSegment', 'Earth conductor', tube, k, mat='cable-orange', ptype='CONDUCTORSEGMENT')

    # ── Ventilation ──
    F.shared('hanger', fan_hanger); top = B.vault(1.9) + 0.02
    for j, d in enumerate(range(38, int(END - S) - 24, 60)):
        for y in (-1.25, 1.25): put('IfcMember', f'Fan hanger {2 * j + (1 if y < 0 else 2)}', 'hanger', S + d, y, top + 0.24, ptype='MEMBER', trade='ventilation')
    for kind, name, t in (('CO', 'Carbon monoxide sensor', 'COSENSOR'), ('NO2', 'Nitrogen dioxide sensor', 'GASSENSOR'), ('VIS', 'Visibility sensor', 'SMOKESENSOR')): F.shared('sensor' + kind, lambda kind=kind: sensor(kind))
    F.shared('wind', anemometer)
    for j, d in enumerate(range(48, int(END - S) - 20, 90)):
        for q, (kind, name, t) in enumerate((('CO', 'Carbon monoxide sensor', 'COSENSOR'), ('NO2', 'Nitrogen dioxide sensor', 'GASSENSOR'), ('VIS', 'Visibility sensor', 'SMOKESENSOR'))): put('IfcSensor', f'{name} {j + 1}', 'sensor' + kind, S + d + q * 0.7, wall(1, 3.75, 0.02), 3.55, ptype=t)
        put('IfcSensor', f'Air speed sensor {j + 1}', 'wind', S + d + 4, 3.0, B.vault(3.0) - 0.01, ptype='WINDSENSOR')
    F.shared('cabinet', cabinet); at = S + 54.0
    while not free(at, 1, 0.5): at += 0.5
    put('IfcController', 'Ventilation controller', 'cabinet', at, wall(1, 1.5, 0.28), 1.05, ptype='PROGRAMMABLE')
    if layby:
        w, h = 1.9, 0.62; y, z = -1.62, B.cz + 0.2 + B.radius + 1.35 - 0.5; L, a = 2.5, layby[0] + 1.2; n = int((layby[1] - layby[0] - 2.4) / L)
        F.shared('duct', duct); F.shared('damper', damper)
        for i in range(n): put('IfcDuctSegment', f'Smoke duct {i + 1}', 'duct', a + i * L, y, z, ptype='RIGIDSEGMENT', props={'WidthMm': 1900, 'HeightMm': 620})
        for i in range(1, n, 3): put('IfcDamper', f'Smoke damper {i // 3 + 1}', 'damper', a + i * L + L / 2, y, z - h, ptype='SMOKEDAMPER')

    # ── Safety ──
    # The fire main under the trays of the left wall, a hydrant beside every emergency point of that side.
    zf = 3.72; F.shared('main12', lambda: flange_pipe(12.0)); s, i = S + 1.5, 0
    while s + 12 < END - 1: i += 1; put('IfcPipeSegment', f'Fire main DN150, length {i}', 'main12', s, wall(1, zf, 0.17), zf, ptype='RIGIDSEGMENT', trade='safety', props={'NominalDiameterMm': 150}); s += 12
    F.shared('hydrant', hydrant); F.shared('drop', lambda: Kit().tube('red', [(0, 0, 0), (0, -0.12, -0.1), (0, -0.02, -0.75), (0, 0.18, -1.95)], 0.057, 12))
    for i, s in enumerate(range(int(S) + 42, int(END) - 6, 50)):
        while not (free(s, 1, 0.5)): s += 1
        put('IfcFireSuppressionTerminal', f'Hydrant {i + 1}', 'hydrant', s, wall(1, 1.0, 0.2), 0.16, ptype='FIREHYDRANT'); put('IfcPipeSegment', f'Hydrant riser {i + 1}', 'drop', s, wall(1, zf, 0.17), zf, ptype='RIGIDSEGMENT', trade='safety')
    k = Kit(); sw.bar(k, 'cable-orange', S + 1, END - 1, [(0.42 + 0.012 * math.cos(t), B.vault(0.42) - 0.1 + 0.012 * math.sin(t)) for t in (0.8, 2.4, 3.9, 5.5)], step=10, caps=False); F.add('IfcCableSegment', 'Linear heat detector', tube, k, mat='cable-orange', ptype='CABLESEGMENT', trade='safety')
    F.shared('horn', horn)
    for i, d in enumerate(range(30, int(END - S) - 20, 50)): put('IfcAudioVisualAppliance', f'Loudspeaker {i + 1}', 'horn', S + d, 3.45, B.vault(3.45) - 0.02, turn=math.pi if i % 2 else 0.0, ptype='SPEAKER')
    F.shared('barrier', barrier)
    for i, sg in enumerate((-1, 1)): put('IfcBuildingElementProxy', f'Barrier before the mouth {i + 1}', 'barrier', S - 20 - i * 1.2, sg * (B.half + 0.95), 0.05, turn=0.0 if sg < 0 else math.pi, where=cut, ptype='ELEMENT', otype='Barrier that closes the tunnel')
    for i, s in enumerate(range(50, int(END), 50)):
        inside = s > S + 2; sg = -1
        if inside and (not free(s, sg, 0.6) or inlay(s)): sg = 1
        key = F.shared(f'pk{s}', lambda s=s: pk_plate(f'{s // 1000}+{s % 1000:03d}'))
        if inside and free(s, sg, 0.6): put('IfcSign', f'Stationing plate {pk(s)[:5]}', key, s, wall(sg, 2.0, 0.09), 1.85, turn=turned(sg), ptype='PICTORAL', props={'Text': f'{s // 1000}+{s % 1000:03d}'})

    # ── Drainage ──
    F.shared('manhole', manhole); y, depth = -B.half + 0.95, 1.55; marks = list(range(12, int(END) - 4, 45))
    where = lambda s: cut if s < S else tube
    for i, s in enumerate(marks): put('IfcDistributionChamberElement', f'Manhole {i + 1}', 'manhole', s, y, 0.012, where=where(s), ptype='MANHOLE')
    for i, (a, b) in enumerate(zip(marks, marks[1:])):
        k = Kit(); k.tube('concrete-dark', [sw.pt(s, y, -depth) for s in R.stations(a + 0.6, b - 0.6, 6)], 0.21, 14); F.add('IfcPipeSegment', f'Collector DN400, {i + 1}', where(a), k, mat='concrete-dark', ptype='RIGIDSEGMENT', props={'NominalDiameterMm': 400})
    for i, s in enumerate(range(int(S) + 1, int(END) - 2, 25)):
        for sg in (-1, 1):
            k = Kit(); e = sg * (B.half - 0.24)
            k.tube('concrete-dark', [sw.pt(s + 0.2, e, -0.3), sw.pt(s + 0.2, e, -0.85), sw.pt(s + 0.2, e - sg * 0.15, -0.98), sw.pt(s + 0.2, y + (0.2 if e > y else -0.2), -depth + 0.1)], 0.08, 10); F.add('IfcPipeSegment', f'Gully pipe {"right" if sg < 0 else "left"} {i + 1}', tube, k, mat='concrete-dark', ptype='RIGIDSEGMENT', props={'NominalDiameterMm': 160})
