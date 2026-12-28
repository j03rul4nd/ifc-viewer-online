"""What every demo file needs round its shapes: project, place, materials, storeys,
types, properties. The shapes themselves are `Kit`s (mesh_kit).

    m = Model('mall-shops', 'Shops of a shopping centre (demo)', note, place=(lat, lon), yaw=0.3, ground=25.0,
              materials={'oak': ('Oak board', 'Wood', (.6, .45, .3), 0)}, site='...', facility='...')
    l0 = m.storey('Ground floor', 0.0)
    m.shared('chair', build_chair)                     # drawn once, placed many times
    m.add('IfcFurniture', 'Chair 1', l0, 'chair', x=2, y=1, yaw=1.57, ptype='CHAIR')
    m.add('IfcWall', 'Back wall', l0, kit, mat='plaster')
    m.write(out)

Metres; z of `add` is over the floor of its storey. `yaw` of the model: angle of its x axis
from true east, counter-clockwise. Same input, same bytes: ids come from names, no clock.
"""
import math
import os
import re
import uuid

import ifcopenshell
import ifcopenshell.guid

from mesh_kit import Kit

STAMP, STAMP_TEXT = 1798329600, '2026-12-27T00:00:00'
FACILITY = {'IfcBuilding': ('IfcBuildingStorey', None), 'IfcRoad': ('IfcRoadPart', 'NOTDEFINED'), 'IfcFacility': ('IfcFacilityPart', None), 'IfcBridge': ('IfcBridgePart', 'NOTDEFINED')}


def utm(lat, lon, zone=31):
    """ETRS89 / UTM, metres."""
    a, fl, k0 = 6378137.0, 1 / 298.257222101, 0.9996
    e2 = fl * (2 - fl); ep = e2 / (1 - e2); p, l = math.radians(lat), math.radians(lon - (zone * 6 - 183))
    N = a / math.sqrt(1 - e2 * math.sin(p) ** 2); T = math.tan(p) ** 2; C = ep * math.cos(p) ** 2; A = l * math.cos(p)
    M = a * ((1 - e2 / 4 - 3 * e2**2 / 64 - 5 * e2**3 / 256) * p - (3 * e2 / 8 + 3 * e2**2 / 32 + 45 * e2**3 / 1024) * math.sin(2 * p)
             + (15 * e2**2 / 256 + 45 * e2**3 / 1024) * math.sin(4 * p) - 35 * e2**3 / 3072 * math.sin(6 * p))
    return (k0 * N * (A + (1 - T + C) * A**3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep) * A**5 / 120) + 500000,
            k0 * (M + N * math.tan(p) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A**4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep) * A**6 / 720)))


def offset(lat, lon, east, north):
    """The place `east`, `north` metres from another."""
    return lat + north / 111132.0, lon + east / (111320 * math.cos(math.radians(lat)))


class Model:
    def __init__(self, key, title, note, place, yaw, ground, materials, site, facility, facility_class='IfcBuilding', long_name=None, zone=31, storey_note=None):
        self.f = ifcopenshell.file(schema='IFC4X3_ADD2')
        self.key, self.ns, self._used = key, uuid.uuid5(uuid.NAMESPACE_URL, 'ifcvo-demo/' + key), {}
        self._pt, self._dir, self._ax, self._maps, self._main = {}, {}, {}, {}, {}
        self.contained, self.by_mat, self.by_class, self.everything, self.spaces, self.levels = {}, {}, {}, [], [], []
        E, P, D, AX = self.E, self.P, self.D, self.AX
        org = E('IfcOrganization', Name='IFC Viewer Online')
        po = E('IfcPersonAndOrganization', E('IfcPerson', FamilyName='IFC Viewer Online demo'), org)
        app = E('IfcApplication', org, '1.0', f'{title} builder (IfcOpenShell)', key)
        self.OH = E('IfcOwnerHistory', po, app, None, 'ADDED', STAMP, po, app, STAMP)
        units = E('IfcUnitAssignment', [E('IfcSIUnit', UnitType=t, Name=n) for t, n in (('LENGTHUNIT', 'METRE'), ('AREAUNIT', 'SQUARE_METRE'), ('VOLUMEUNIT', 'CUBIC_METRE'), ('PLANEANGLEUNIT', 'RADIAN'))])
        # The turn in the grid of the projection, not from true north: the two differ by the convergence.
        (e0, n0), (e1, n1) = utm(*place, zone), utm(*offset(*place, 200 * math.cos(yaw), 200 * math.sin(yaw)), zone)
        t = math.atan2(n1 - n0, e1 - e0)
        self.ctx = E('IfcGeometricRepresentationContext', None, 'Model', 3, 1e-5, AX(), D(-math.sin(yaw), math.cos(yaw)))
        self.ctx.TrueNorth = E('IfcDirection', (round(math.sin(yaw), 6), round(math.cos(yaw), 6)))
        self.body = E('IfcGeometricRepresentationSubContext', 'Body', 'Model', ParentContext=self.ctx, TargetView='MODEL_VIEW')
        self.project = E('IfcProject', self.gid('project'), self.OH, title, note, None, long_name or title, 'Demo', [self.ctx], units)
        crs = E('IfcProjectedCRS', f'EPSG:{25800 + zone}', f'ETRS89 / UTM zone {zone}N', 'ETRS89', None)
        E('IfcMapConversion', self.ctx, crs, round(e0, 3), round(n0, 3), float(ground), round(math.cos(t), 6), round(math.sin(t), 6), 1.0)
        self.style, self.material = {}, {}
        for k, (name, cat, rgb, tr) in materials.items():
            self.style[k] = E('IfcSurfaceStyle', name, 'BOTH', [E('IfcSurfaceStyleRendering', E('IfcColourRgb', None, *map(float, rgb)), float(tr), None, None, None, None, None, None, 'NOTDEFINED')])
            self.material[k] = E('IfcMaterial', name, None, cat)
        self.zero = E('IfcLocalPlacement', None, AX())
        self.site = E('IfcSite', self.gid('site'), self.OH, site, None, None, self.zero, None, None, 'ELEMENT', None, None, float(ground))
        self.agg(self.project, [self.site])
        self.facilities = []
        self.own_words = False                                              # True: a type of a kind of its own says which (the schema asks for it)
        self.facility_note = note
        self.facility = self.add_facility(facility, facility_class, note)

    # ── Small things, written once ────────────────────────────────────────────
    def E(self, cls, *a, **k): return self.f.create_entity(cls, *a, **k)

    def gid(self, key):
        n = self._used[key] = self._used.get(key, 0) + 1
        return ifcopenshell.guid.compress(uuid.uuid5(self.ns, f'{key}#{n}').hex)

    def P(self, *c):
        c = tuple(round(float(x), 4) + 0.0 for x in c)
        if c not in self._pt: self._pt[c] = self.E('IfcCartesianPoint', c)
        return self._pt[c]

    def D(self, *c):
        c = tuple(round(float(x), 6) + 0.0 for x in c)
        if c not in self._dir: self._dir[c] = self.E('IfcDirection', c)
        return self._dir[c]

    def AX(self, x=0, y=0, z=0, yaw=0.0):
        k = (self.P(x, y, z), self.D(0, 0, 1) if yaw else None, self.D(math.cos(yaw), math.sin(yaw), 0) if yaw else None)
        if k not in self._ax: self._ax[k] = self.E('IfcAxis2Placement3D', *k)
        return self._ax[k]

    def agg(self, parent, kids): self.E('IfcRelAggregates', self.gid(f'agg/{parent.Name}/{kids[0].Name}'), self.OH, None, None, parent, kids)

    # ── Where things stand ────────────────────────────────────────────────────
    def add_facility(self, name, cls='IfcBuilding', note=None):
        fac = self.E(cls, self.gid('facility/' + name), self.OH, name, note, None, self.E('IfcLocalPlacement', self.zero, self.AX()), None, None, 'ELEMENT')
        self.agg(self.site, [fac]); self.facilities.append(fac); return fac

    def storey(self, name, z=0.0, desc=None, facility=None):
        """A storey of a building, or a part of a road or another facility."""
        fac = facility or self.facility
        cls, kind = FACILITY[fac.is_a()]
        s = self.E(cls, self.gid(f'level/{fac.Name}/{name}'), self.OH, name, desc, None, self.E('IfcLocalPlacement', fac.ObjectPlacement, self.AX(0, 0, z)), None, None, 'ELEMENT')
        if cls == 'IfcBuildingStorey': s.Elevation = float(z)
        else:
            s.UsageType = 'NOTDEFINED'
            if kind: s.PredefinedType = kind
        self.agg(fac, [s]); self.levels.append(s); return s

    # ── Shapes ────────────────────────────────────────────────────────────────
    def faces(self, k):
        items = []
        for mat, mesh in sorted(k.m.items()):
            if not mesh.f: continue
            s = self.E('IfcTriangulatedFaceSet', self.E('IfcCartesianPointList3D', mesh.v), None, None, [tuple(i + 1 for i in t) for t in mesh.f])
            self.E('IfcStyledItem', s, [self.style[mat]]); items.append(s)
        return items

    def shared(self, key, build):
        """A shape drawn once and placed many times. `build` gives a Kit; it runs the first time only."""
        if key not in self._maps:
            k = build()
            self._main[key] = _main(k)
            self._maps[key] = self.E('IfcRepresentationMap', self.AX(), self.E('IfcShapeRepresentation', self.body, 'Body', 'Tessellation', self.faces(k)))
        return key

    def add(self, cls, name, where, shape, mat=None, x=0, y=0, z=0, yaw=0.0, ptype=None, desc=None, otype=None, props=None, **more):
        """`shape`: a Kit, or the key of a shared one."""
        if isinstance(shape, Kit): items, kind, mat = self.faces(shape), 'Tessellation', mat or _main(shape)
        else:
            op = self.E('IfcCartesianTransformationOperator3D', None, None, self.P(0, 0, 0), None, None)
            items, kind, mat = [self.E('IfcMappedItem', self._maps[shape], op)], 'MappedRepresentation', mat or self._main[shape]
        rep = self.E('IfcProductDefinitionShape', None, None, [self.E('IfcShapeRepresentation', self.body, 'Body', kind, items)])
        e = self.E(cls, self.gid(f'{cls}/{name}'), self.OH, name, desc, otype, self.E('IfcLocalPlacement', where.ObjectPlacement, self.AX(x, y, z, yaw)), rep, **more)
        if ptype: e.PredefinedType = ptype
        self.contained.setdefault(where, []).append(e); self.by_mat.setdefault(mat, []).append(e); self.by_class.setdefault(cls, []).append(e); self.everything.append(e)
        if props: self.pset('IFCVO_Demo', [e], {'DataStatus': 'DEMO', **props}, name)
        return e

    def space(self, name, long, where, area, height, kind='INTERNAL'):
        """A room with a name and an area, kept without a body so nothing hides the inside."""
        s = self.E('IfcSpace', self.gid(f'space/{where.Name}/{name}'), self.OH, name, None, None, self.E('IfcLocalPlacement', where.ObjectPlacement, self.AX()), None, long, 'ELEMENT', kind)
        q = self.E('IfcElementQuantity', self.gid('qto/' + name), self.OH, 'Qto_SpaceBaseQuantities', None, None,
                   [self.E('IfcQuantityArea', 'NetFloorArea', None, None, round(float(area), 1)), self.E('IfcQuantityLength', 'Height', None, None, round(float(height), 2))])
        self.E('IfcRelDefinesByProperties', self.gid('rel/qto/' + name), self.OH, None, None, [s], q)
        self.spaces.append((where, s)); return s

    def pset(self, name, objs, props, key=''):
        val = lambda v: v if hasattr(v, 'is_a') else self.E('IfcBoolean', v) if isinstance(v, bool) else self.E('IfcReal', v) if isinstance(v, float) else self.E('IfcInteger', v) if isinstance(v, int) else self.E('IfcLabel', v)
        if not objs: return
        ps = self.E('IfcPropertySet', self.gid(f'pset/{name}/{key}'), self.OH, name, None, [self.E('IfcPropertySingleValue', k, None, val(v), None) for k, v in props.items()])
        self.E('IfcRelDefinesByProperties', self.gid(f'rel/{name}/{key}'), self.OH, None, None, objs, ps)

    # ── The end ───────────────────────────────────────────────────────────────
    def write(self, out, provenance=None):
        self.pset('IFCVO_Provenance', self.everything, {'DataStatus': 'DEMO', 'Notice': 'Not a survey: do not take dimensions off this model', **(provenance or {})}, 'all')
        for w in {id(w): w for w, _ in self.spaces}.values(): self.agg(w, [s for q, s in self.spaces if q is w])
        for where, els in self.contained.items(): self.E('IfcRelContainedInSpatialStructure', self.gid(f'in/{where.id()}'), self.OH, None, None, els, where)
        for m, els in self.by_mat.items(): self.E('IfcRelAssociatesMaterial', self.gid('mat/' + m), self.OH, None, None, els, self.material[m])
        kinds = {}
        for e in self.everything: kinds.setdefault((e.is_a(), getattr(e, 'PredefinedType', None), re.sub(r'[\s,]*(\b[\d.]+\b[\s,]*)+', ' ', e.Name).strip()), []).append(e)
        for (cls, pre, name), els in kinds.items():
            try: kind = self.E(cls + 'Type', self.gid(f'type/{cls}/{pre}/{name}'), self.OH, name)
            except Exception: continue                                       # a class without a type (IfcRoof has one, IfcEarthworksCut not)
            if self.own_words and els[0].ObjectType and hasattr(kind, 'ElementType'): kind.ElementType = els[0].ObjectType
            for a, v in (('PredefinedType', pre or 'NOTDEFINED'), ('OperationType', 'NOTDEFINED'), ('PartitioningType', 'NOTDEFINED'), ('AssemblyPlace', 'NOTDEFINED')):
                if hasattr(kind, a):
                    try: setattr(kind, a, v)
                    except Exception: pass
            self.E('IfcRelDefinesByType', self.gid(f'rel/type/{cls}/{pre}/{name}'), self.OH, None, None, els, kind)
        h = self.f.header
        h.file_name.name, h.file_name.time_stamp = os.path.basename(out), STAMP_TEXT
        h.file_description.description = ('ViewDefinition [DesignTransferView]',)
        os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
        self.f.write(out)
        tri = sum(len(s.CoordIndex) for s in self.f.by_type('IfcTriangulatedFaceSet'))
        print(out, f'{os.path.getsize(out) / 1e6:.2f} MB', len(self.everything), 'elements', tri, 'triangles drawn once', {k: len(v) for k, v in sorted(self.by_class.items())})


def _main(k): return max(k.m, key=lambda m: len(k.m[m].f))
