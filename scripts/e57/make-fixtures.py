"""Write the E57 fixtures of src/lib/pointcloud/__fixtures__/e57, and what they hold.

The files are encoded by libE57Format (through pye57), NOT by our own code: a
reader tested against its own encoder only proves the two share the same
misreading. expected.json is what the same library reads back from the files.

    python -m venv venv && venv/Scripts/pip install pye57==0.4.19
    venv/Scripts/python scripts/e57/make-fixtures.py src/lib/pointcloud/__fixtures__/e57
"""
import json
import os
import sys

import numpy as np
from pye57 import libe57 as e

DOUBLE, SINGLE = e.FloatPrecision.E57_DOUBLE, e.FloatPrecision.E57_SINGLE
INT64_MIN, INT64_MAX = -(2 ** 63), 2 ** 63 - 1


def f64(imf): return e.FloatNode(imf, 0.0, DOUBLE)
def f32(imf): return e.FloatNode(imf, 0.0, SINGLE)
def integer(lo, hi): return lambda imf: e.IntegerNode(imf, lo, lo, hi)
def scaled(lo, hi, scale, offset=0.0): return lambda imf: e.ScaledIntegerNode(imf, lo, lo, hi, scale, offset)


def write(path, scans, crs=''):
    imf = e.ImageFile(path, 'w')
    imf.extensionsAdd('las', 'http://www.example.org/las')
    root = imf.root()
    root.set('formatName', e.StringNode(imf, 'ASTM E57 3D Imaging Data File'))
    root.set('guid', e.StringNode(imf, '{fixture}'))
    root.set('versionMajor', e.IntegerNode(imf, 1))
    root.set('versionMinor', e.IntegerNode(imf, 0))
    root.set('coordinateMetadata', e.StringNode(imf, crs))
    created = e.StructureNode(imf)
    created.set('dateTimeValue', e.FloatNode(imf, 1_400_000_000.0))  # GPS time: 2024-05-17
    root.set('creationDateTime', created)
    data3d = e.VectorNode(imf, True)
    root.set('data3D', data3d)
    for n, scan in enumerate(scans):
        node = e.StructureNode(imf)
        node.set('guid', e.StringNode(imf, '{scan-%d}' % n))
        # Non-ASCII and markup on purpose: the XML has to be decoded, not scanned.
        node.set('name', e.StringNode(imf, scan.get('name', 'Estació %d <A&B>' % n)))
        if 'pose' in scan:
            q, t = scan['pose']
            pose, rot, tr = e.StructureNode(imf), e.StructureNode(imf), e.StructureNode(imf)
            for k, v in zip('wxyz', q): rot.set(k, e.FloatNode(imf, float(v)))
            for k, v in zip('xyz', t): tr.set(k, e.FloatNode(imf, float(v)))
            pose.set('rotation', rot)
            pose.set('translation', tr)
            node.set('pose', pose)
        for group, values in scan.get('groups', {}).items():
            s = e.StructureNode(imf)
            for k, v in values.items():
                s.set(k, e.IntegerNode(imf, v) if isinstance(v, int) else e.FloatNode(imf, float(v)))
            node.set(group, s)
        proto = e.StructureNode(imf)
        for name, make, _ in scan['fields']: proto.set(name, make(imf))
        codecs = e.VectorNode(imf, True)
        points = e.CompressedVectorNode(imf, proto, codecs)
        node.set('points', points)
        data3d.append(node)
        count = len(scan['fields'][0][2])
        buffers = e.VectorSourceDestBuffer()
        keep = []
        for name, _, values in scan['fields']:
            a = np.ascontiguousarray(values)
            keep.append(a)
            buffers.append(e.SourceDestBuffer(imf, name, a, count, True, True))
        writer = points.writer(buffers)
        writer.write(buffers, count)
        writer.close()
    imf.close()


def rotation(q):
    w, x, y, z = np.array(q, dtype=float) / np.linalg.norm(q)
    return np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
        [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
        [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
    ])


def struct(node): return e.StructureNode(node)
def number(node): return e.FloatNode(node).value()


def read(path):
    """Everything back through libE57Format: positions posed, invalid points dropped."""
    imf = e.ImageFile(path, 'r')
    data3d = e.VectorNode(imf.root().get('data3D'))
    xyz, extra = [], {}
    for i in range(data3d.childCount()):
        scan = struct(data3d.get(i))
        points = e.CompressedVectorNode(scan.get('points'))
        proto, count = struct(points.prototype()), points.childCount()
        names = [proto.get(k).elementName() for k in range(proto.childCount())]
        cols, buffers = {}, e.VectorSourceDestBuffer()
        for name in names:
            cols[name] = np.empty(count, dtype=np.float64)
            buffers.append(e.SourceDestBuffer(imf, name, cols[name], count, True, True))
        reader = points.reader(buffers)
        got = reader.read()
        assert got == count, (path, got, count)
        reader.close()
        if 'cartesianX' in cols:
            p = np.stack([cols['cartesian' + c] for c in 'XYZ'], 1)
        else:
            r, az, el = (cols['spherical' + c] for c in ('Range', 'Azimuth', 'Elevation'))
            p = np.stack([r * np.cos(el) * np.cos(az), r * np.cos(el) * np.sin(az), r * np.sin(el)], 1)
        state = cols.get('cartesianInvalidState', cols.get('sphericalInvalidState'))
        ok = np.ones(count, bool) if state is None else state == 0
        if scan.isDefined('pose'):
            pose = struct(scan.get('pose'))
            q = [number(struct(pose.get('rotation')).get(k)) for k in 'wxyz']
            p = p @ rotation(q).T + np.array([number(struct(pose.get('translation')).get(k)) for k in 'xyz'])
        xyz.append(p[ok])
        for name in names: extra.setdefault(name, []).append(cols[name][ok])
    imf.close()
    return np.concatenate(xyz), {k: np.concatenate(v) for k, v in extra.items()}


def main(out):
    os.makedirs(out, exist_ok=True)
    rng = np.random.default_rng(405)
    u8 = lambda n: rng.integers(0, 256, n).astype(np.int64)
    files = {}

    # Doubles in map coordinates; no bounds declared.
    n = 1200
    files['cartesian-double'] = ([{'fields': [
        ('cartesianX', f64, 431_000 + rng.uniform(-20, 20, n)),
        ('cartesianY', f64, 4_581_000 + rng.uniform(-15, 15, n)),
        ('cartesianZ', f64, 12 + rng.uniform(-3, 3, n)),
    ]}], 'PROJCS["ETRS89 / UTM zone 31N",GEOGCS["ETRS89",AUTHORITY["EPSG","4258"]],UNIT["metre",1,AUTHORITY["EPSG","9001"]],AUTHORITY["EPSG","25831"]]')

    # Bit-packed at widths that never line up with a byte; packets cut values.
    n = 6600
    files['scaled-integer'] = ([{
        'groups': {
            'intensityLimits': {'intensityMinimum': 0, 'intensityMaximum': 2047},
            'colorLimits': {'colorRedMinimum': 0, 'colorRedMaximum': 255, 'colorGreenMinimum': 0,
                            'colorGreenMaximum': 255, 'colorBlueMinimum': 0, 'colorBlueMaximum': 255},
        },
        'fields': [
            ('cartesianX', scaled(-250_000, 250_000, 0.0001), rng.uniform(-25, 25, n)),
            ('cartesianY', scaled(-100_000, 20_000, 0.0001, 5.0), rng.uniform(-5, 7, n)),
            ('cartesianZ', scaled(0, 3000, 0.001), rng.uniform(0, 3, n)),
            ('intensity', integer(0, 2047), rng.integers(0, 2048, n).astype(np.int64)),
            ('colorRed', integer(0, 255), u8(n)),
            ('colorGreen', integer(0, 255), u8(n)),
            ('colorBlue', integer(0, 255), u8(n)),
        ]}], '')

    # Two scanner positions, invalid returns, 16-bit colour, float intensity.
    def posed(n, q, t, colour):
        fields = [
            ('cartesianX', f32, rng.uniform(-10, 10, n).astype(np.float32)),
            ('cartesianY', f32, rng.uniform(-6, 6, n).astype(np.float32)),
            ('cartesianZ', f32, rng.uniform(-1.5, 2, n).astype(np.float32)),
            ('cartesianInvalidState', integer(0, 2), rng.choice([0, 0, 0, 1, 2], n).astype(np.int64)),
            ('intensity', f32, rng.uniform(0, 1, n).astype(np.float32)),
        ]
        groups = {'intensityLimits': {'intensityMinimum': 0.0, 'intensityMaximum': 1.0},
                  'cartesianBounds': {'xMinimum': -10.0, 'xMaximum': 10.0, 'yMinimum': -6.0, 'yMaximum': 6.0,
                                      'zMinimum': -1.5, 'zMaximum': 2.0}}
        if colour:
            fields += [('color' + c, integer(0, 65535), rng.integers(0, 65536, n).astype(np.int64)) for c in ('Red', 'Green', 'Blue')]
            groups['colorLimits'] = {'color%s%s' % (c, m): v for c in ('Red', 'Green', 'Blue')
                                     for m, v in (('Minimum', 0), ('Maximum', 65535))}
        return {'pose': (q, t), 'groups': groups, 'fields': fields}
    files['two-posed-scans'] = ([
        posed(700, (0.9238795325112867, 0, 0, 0.3826834323650898), (431_010.25, 4_581_020.5, 3.125), True),
        posed(500, (0.5, 0.5, -0.5, 0.5), (431_040.0, 4_581_001.0, 4.0), True),
    ], '')

    n = 600
    files['spherical'] = ([{
        'pose': ((1, 0, 0, 0), (100.0, 200.0, 1.7)),
        'fields': [
            ('sphericalRange', scaled(0, 1_200_000, 0.0001), rng.uniform(0.5, 60, n)),
            ('sphericalAzimuth', f64, rng.uniform(-np.pi, np.pi, n)),
            ('sphericalElevation', f32, rng.uniform(-0.9, 1.4, n).astype(np.float32)),
            ('sphericalInvalidState', integer(0, 2), rng.choice([0, 0, 0, 0, 2], n).astype(np.int64)),
        ]}], '')

    # The widths a decoder gets wrong: 0, 1, 33, 40, 54 and 64 bits.
    n = 400
    files['bit-widths'] = ([{'fields': [
        ('cartesianX', scaled(0, 2 ** 33 - 1, 1e-8), rng.integers(0, 2 ** 33, n) * 1e-8),
        ('cartesianY', scaled(-(2 ** 39), 2 ** 39 - 1, 1e-9), rng.integers(-(2 ** 39), 2 ** 39, n) * 1e-9),
        ('cartesianZ', scaled(INT64_MIN, INT64_MAX, 1e-9), rng.uniform(-4, 4, n)),
        ('rowIndex', integer(0, 2 ** 54 - 1), rng.integers(0, 2 ** 54, n).astype(np.int64)),
        ('columnIndex', integer(7, 7), np.full(n, 7, dtype=np.int64)),
        ('returnIndex', integer(0, 1), rng.integers(0, 2, n).astype(np.int64)),
        ('intensity', integer(5, 5), np.full(n, 5, dtype=np.int64)),
        ('las:classification', integer(0, 31), rng.integers(0, 32, n).astype(np.int64)),
    ]}], '')

    expected = {}
    for name, (scans, crs) in files.items():
        path = os.path.join(out, name + '.e57')
        if os.path.exists(path): os.remove(path)
        write(path, scans, crs)
        xyz, extra = read(path)
        # Every point would triple the size of the repo's copy: the box covers
        # them all, the sample pins order and channels.
        pick = np.unique(np.linspace(0, len(xyz) - 1, 60).round().astype(int))
        keep = ('intensity', 'colorRed', 'colorGreen', 'colorBlue', 'las:classification')
        expected[name] = {
            'count': len(xyz), 'min': xyz.min(0).tolist(), 'max': xyz.max(0).tolist(), 'sum': (xyz - xyz[0]).sum(0).tolist(),
            'index': pick.tolist(), 'xyz': xyz[pick].tolist(),
            'fields': {k: v[pick].tolist() for k, v in extra.items() if k in keep},
        }
        print(name, len(xyz), os.path.getsize(path))
    with open(os.path.join(out, 'expected.json'), 'w', newline='\n') as f:
        json.dump(expected, f, separators=(',', ':'))
        f.write('\n')


if __name__ == '__main__':
    main(sys.argv[1])
