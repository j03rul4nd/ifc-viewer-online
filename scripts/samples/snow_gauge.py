"""A snow gauge: a stake with a scale one can read from the piste, a sensor on an arm that looks
down at a board in the snow, its logger and its panel. Typical sizes, no maker's product.

`gauge(tag)` gives its parts as plain data, so that any builder can put them in its own file:
(class, name, Kit, kind, own kind, description). Origin on the snow under the stake; it is read from -y.
Every ten centimetres of the scale is a part of its own: a twin can fill it up to a depth.
"""
import json
import math
import os

import mesh_kit
from mesh_kit import Kit

# The figures other kits already drew, of the same font: no font is needed here.
_have = json.load(open(os.path.join(mesh_kit.HERE, 'housing-glyphs.json')))
for _k, _v in _have.items(): mesh_kit._glyphs.setdefault(_k, _v)

FIELDS, STEP = 20, 0.10                             # 2 m of scale
TALL, ARM = 3.3, 1.15                               # of the mast; how far out the sensor hangs
MATERIALS = {
    'gauge-steel': ('Galvanised steel', 'Steel', (0.62, 0.65, 0.67), 0), 'gauge-dark': ('Painted aluminium, graphite', 'Aluminium', (0.13, 0.15, 0.17), 0),
    'gauge-white': ('Enamel, white', 'Aluminium', (0.95, 0.95, 0.94), 0), 'gauge-black': ('Enamel, black', 'Aluminium', (0.10, 0.10, 0.11), 0),
    'gauge-red': ('Enamel, red', 'Aluminium', (0.74, 0.10, 0.09), 0), 'gauge-cell': ('Solar cells', 'Glass', (0.05, 0.09, 0.20), 0),
    'gauge-concrete': ('Concrete, cast in place', 'Concrete', (0.56, 0.55, 0.53), 0),
}


def field(tag, i): return f'Snow scale {tag}, {i * 10}-{i * 10 + 10} cm'


def gauge(tag):
    out = []
    def part(cls, name, k, ptype=None, otype=None, desc=None): out.append((cls, f'{name}, {tag}', k, ptype, otype, desc))

    part('IfcFooting', 'Gauge footing', Kit().soft('gauge-concrete', -0.35, -0.22, -1.2, 0.35, 0.48, -0.34, 0.03), 'PAD_FOOTING')
    k = Kit().lathe('gauge-steel', [(0.055, -0.3), (0.055, TALL)], 20, 0, 0.13, 't').lathe('gauge-dark', [(0.07, TALL), (0.07, TALL + 0.03)], 20, 0, 0.13, 'tb')
    k.soft('gauge-steel', -0.14, -0.01, -0.34, 0.14, 0.27, -0.3, 0.02)
    for x in (-0.1, 0.1):
        for y in (0.03, 0.23): k.lathe('gauge-dark', [(0.014, -0.3), (0.014, -0.265)], 6, x, y, 't')
    part('IfcColumn', 'Gauge mast', k, 'COLUMN')

    # The board: scale on the left, figures on the right, held off the mast by three clamps.
    k = Kit().soft('gauge-dark', -0.19, 0.0, -0.25, 0.27, 0.025, FIELDS * STEP + 0.24, 0.015, axis='y')
    for z in (0.35, 1.05, 1.75): k.box('gauge-steel', -0.075, 0.025, z, 0.075, 0.075, z + 0.05).box('gauge-steel', -0.085, 0.07, z - 0.01, 0.085, 0.085, z + 0.06)
    part('IfcPlate', 'Gauge board', k, 'USERDEFINED', 'Backing board of a snow stake')
    for i in range(FIELDS):
        m = 'gauge-red' if i % 10 == 9 else 'gauge-white' if i % 2 == 0 else 'gauge-black'
        out.append(('IfcPlate', field(tag, i), Kit().box(m, -0.17, -0.012, i * STEP + 0.002, 0.02, 0.0, (i + 1) * STEP - 0.002, 'n'), 'USERDEFINED', 'Ten centimetres of a snow scale', None))
    k = Kit()
    for i in range(1, FIELDS + 1):
        z = i * STEP
        k.box('gauge-white', 0.02, -0.004, z - 0.004, 0.06 if i % 2 else 0.085, 0.0, z + 0.004, 'n')
        if i % 2 == 0: k.text('gauge-white', str(i * 10), 0.072, 0.172, -0.003, z - 0.036)
    k.text('gauge-white', 'SNOW  cm', 0.062, 0.04, -0.003, FIELDS * STEP + 0.09)
    part('IfcSign', 'Gauge figures', k, 'PICTORAL', None, 'Centimetres over the ground; reads "SNOW cm"')

    # The sensor, over the board it measures to.
    k = Kit().tube('gauge-steel', [(0, 0.13, 2.86), (ARM, 0.13, 2.86)], 0.024, 12).tube('gauge-steel', [(0, 0.13, 2.42), (0.44, 0.13, 2.86)], 0.014, 8)
    k.soft('gauge-dark', -0.08, 0.05, 2.80, 0.08, 0.21, 2.92, 0.015)
    part('IfcMember', 'Sensor arm', k, 'BRACE')
    k = Kit().lathe('gauge-white', [(0.03, 2.62), (0.105, 2.56), (0.105, 2.60), (0.075, 2.66), (0.075, 2.83), (0.05, 2.86)], 24, ARM, 0.13, 'tb').lathe('gauge-dark', [(0.045, 2.545), (0.045, 2.57)], 20, ARM, 0.13, 'tb')
    part('IfcSensor', 'Snow depth sensor', k, 'SNOWDEPTHSENSOR', None, 'Stands for the measuring point of this place. The depth shown beside it is the one people there publish in the Open Data Hub South Tyrol; this object measures nothing')
    k = Kit().soft('gauge-white', ARM - 0.3, -0.17, 0.12, ARM + 0.3, 0.43, 0.155, 0.02)
    for x in (ARM - 0.26, ARM + 0.26): k.box('gauge-dark', x - 0.02, 0.11, -0.4, x + 0.02, 0.15, 0.12)
    part('IfcPlate', 'Snow board', k, 'USERDEFINED', 'Board the depth is measured to')

    k = Kit().soft('gauge-white', -0.16, 0.19, 2.06, 0.16, 0.37, 2.52, 0.02).box('gauge-dark', 0.10, 0.37, 2.26, 0.125, 0.385, 2.33).box('gauge-steel', -0.05, 0.15, 2.12, 0.05, 0.19, 2.46)
    part('IfcUnitaryControlElement', 'Data logger', k, 'CONTROLPANEL')
    c, s = math.cos(math.radians(62)), math.sin(math.radians(62)); at = lambda u, w: (0.30 + u * c + w * s, 2.98 + u * s - w * c)
    k = Kit().prism('gauge-dark', [at(0, 0), at(0.42, 0), at(0.42, 0.03), at(0, 0.03)], 'x', -0.29, 0.29)
    for i in range(4): k.prism('gauge-cell', [at(0.02, 0.03), at(0.40, 0.03), at(0.40, 0.034), at(0.02, 0.034)], 'x', -0.27 + i * 0.137, -0.27 + i * 0.137 + 0.128)
    k.tube('gauge-steel', [(0, 0.13, 3.16), (0, at(0.2, 0)[0], at(0.2, 0)[1])], 0.018, 8)
    part('IfcSolarDevice', 'Panel of the gauge', k, 'SOLARPANEL')
    return out


def psets(E, tag, place, point, alt):
    """Property sets of its sensor: (name, {property: value}). `E` makes an entity."""
    lab, num = (lambda v: E('IfcLabel', v)), (lambda c, v: E(c, v))
    return [
        ('Pset_SensorTypeCommon', {'Reference': num('IfcIdentifier', f'SNOW-{tag.upper()}'), 'Status': lab('NEW')}),
        ('Pset_SensorTypeSnowSensor', {'DataCollectionType': lab('MANUALANDSINGLE'), 'LengthMeasureResolution': num('IfcLengthMeasure', 0.01), 'SnowSensorMeasureRange': num('IfcLengthMeasure', 2.0), 'SnowSensorType': lab('OTHER')}),
        ('IFCVO_Measured', {'Value': 'Not in this file: a depth without its date says nothing. It is read when the scene is open', 'MeasuringPoint': place, 'PointId': point, 'PointAltitude_m': float(alt),
                            'Source': 'https://tourism.opendatahub.com/v1/Weather/Measuringpoint', 'Licence': 'CC0, Open Data Hub South Tyrol / LTS', 'ShownAsCurrentFor_h': 48}),
    ]
