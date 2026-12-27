"""What stands on a toll plaza: islands, booths with their inside, barriers, machines,
lane signs, gantries. Solids only, metres; `road_kit` has the rest of the roadside.
"""
import math

import road_kit as R
from mesh_kit import Kit

BOOTH_L, BOOTH_W, BOOTH_H, ISLAND_H = 2.6, 1.25, 2.55, 0.2


def island(x0, x1, w):
    """A raised island with round ends, a granite kerb round it. Its middle line is y 0."""
    k, r = Kit(), w / 2; H = ISLAND_H
    def ring_(d):
        a = [(x1 - r + (r - d) * math.cos(t), (r - d) * math.sin(t)) for t in (-math.pi / 2 + math.pi * i / 10 for i in range(11))]
        return a + [(x0 + r + (r - d) * math.cos(t), (r - d) * math.sin(t)) for t in (math.pi / 2 + math.pi * i / 10 for i in range(11))]
    o, b, i = ring_(0), ring_(0.03), ring_(0.16); n = len(o)
    for j in range(n):
        q = (j + 1) % n
        m = 'yellow' if min(o[j][0], o[q][0]) > x1 - r - 0.01 or max(o[j][0], o[q][0]) < x0 + r + 0.01 else 'kerb'
        k[m].face((*o[j], -0.15), (*o[q], -0.15), (*o[q], H - 0.03), (*o[j], H - 0.03)); k[m].face((*o[j], H - 0.03), (*o[q], H - 0.03), (*b[q], H), (*b[j], H)); k[m].face((*b[j], H), (*b[q], H), (*i[q], H), (*i[j], H))
    k['walk'].face(*[(x, y, H - 0.004) for x, y in i]); return k


def booth():
    """A cabin for one, its window to -y and a door at the back (+x end). Foot at z 0, middle at 0."""
    k = Kit(); L, W, H = BOOTH_L / 2, BOOTH_W / 2, BOOTH_H; t = 0.05
    k.soft('concrete', -L - 0.05, -W - 0.05, 0, L + 0.05, W + 0.05, 0.12, 0.04); k.box('dark', -L + t, -W + t, 0.12, L - t, W - t, 0.135, skip='b')
    # Sandwich panels to the sill, a band of colour, posts at the corners, glass between.
    for (x0, y0, x1, y1) in ((-L, -W, L, -W + t), (-L, W - t, L, W), (-L, -W + t, -L + t, W - t)): k.box('booth', x0, y0, 0.12, x1, y1, 0.98)
    for (x0, y0, x1, y1) in ((-L, -W - .006, L, -W), (-L, W, L, W + .006), (-L - .006, -W, -L, W)): k.box('band', x0, y0, 0.62, x1, y1, 0.8)
    for x in (-L, -0.42, 0.42, L - 0.07):
        for y in (-W, W - 0.07): k.box('dark', x, y, 0.98, x + 0.07, y + 0.07, H - 0.12)
    for y in (-W, W - 0.07): k.box('dark', -L, y, 0.98, L, y + 0.07, 1.03); k.box('dark', -L, y, H - 0.22, L, y + 0.07, H - 0.12)
    for x0, x1 in ((-L + 0.07, -0.42), (0.49, L - 0.07)): k.box('glass', x0, -W + 0.025, 1.03, x1, -W + 0.035, H - 0.22); k.box('glass', x0, W - 0.035, 1.03, x1, W - 0.025, H - 0.22)
    k.box('glass', -0.35, W - 0.035, 1.03, 0.42, W - 0.025, H - 0.22); k.box('glass', 0.1, -W + 0.045, 1.03, 0.8, -W + 0.055, H - 0.22)      # the pay window, slid half open
    k.box('glass', -L + 0.02, -W + 0.07, 1.03, -L + 0.03, W - 0.07, H - 0.22)
    k.box('steel', -0.36, -W - 0.16, 0.99, 0.42, -W + 0.12, 1.025)                                                                          # the shelf that change is handed over on
    # The door, glazed above
    k.box('booth', L - t, -W + 0.07, 0.12, L, W - 0.07, 1.0); k.box('dark', L - t, -W, 0.12, L, -W + 0.07, H - 0.12); k.box('dark', L - t, W - 0.07, 0.12, L, W, H - 0.12); k.box('glass', L - 0.03, -W + 0.07, 1.0, L - 0.02, W - 0.07, H - 0.22); k.box('steel', L, W - 0.24, 1.05, L + 0.05, W - 0.12, 1.09); k.box('dark', L - t, -W, H - 0.22, L, W, H - 0.12)
    # Roof with an eave, its lamp and the heat pump on it
    k.soft('band', -L - 0.22, -W - 0.28, H - 0.12, L + 0.22, W + 0.28, H + 0.06, 0.05); k.box('white', -L + 0.06, -W + 0.06, H - 0.135, L - 0.06, W - 0.06, H - 0.12); k.box('lamp', -0.5, -0.12, H - 0.15, 0.5, 0.12, H - 0.135, skip='t')
    k.soft('white', 0.2, -0.3, H + 0.06, 1.0, 0.3, H + 0.4, 0.04); R.ring(k, 'dark', 0.6, -0.305, H + 0.23, 0, 0.13, 16)
    # Inside: desk, chair, two screens, till, a heater, a bin, a coat on its hook, papers
    k.box('timber', -0.75, -W + 0.06, 0.93, 0.7, -W + 0.52, 0.965); k.box('dark', -0.7, -W + 0.08, 0.135, -0.35, -W + 0.48, 0.93); k.box('timber', -L + 0.06, -W + 0.06, 0.93, -L + 0.42, W - 0.1, 0.965)
    for x, a in ((-0.56, 0.5), (-0.98, 1.2)):
        s = Kit(); s.box('dark', -0.02, -0.02, 0, 0.02, 0.02, 0.14); s.soft('dark', -0.2, -0.02, 0.1, 0.2, 0.02, 0.37, 0.015, axis='y'); s.box('screen', -0.185, 0.02, 0.115, 0.185, 0.023, 0.355, skip='s'); s.box('dark', -0.1, -0.07, 0, 0.1, 0.07, 0.012); k.merge(s, x, -W + 0.3, 0.965, yaw=a)
    k.soft('steel', 0.3, -W + 0.12, 0.965, 0.62, -W + 0.44, 1.07, 0.02); k.box('white', -0.2, -W + 0.2, 0.966, 0.0, -W + 0.42, 0.972); k.box('dark', -0.36, -W + 0.3, 0.965, -0.24, -W + 0.46, 0.985)
    c = Kit()
    for i in range(5): a = 2 * math.pi * i / 5; c.tube('dark', [(0, 0, 0.09), (0.26 * math.cos(a), 0.26 * math.sin(a), 0.05)], 0.018, 6); c.lathe('dark', [(0.03, 0.0), (0.03, 0.05)], 8, 0.26 * math.cos(a), 0.26 * math.sin(a), cap='t')
    c.lathe('steel', [(0.03, 0.08), (0.03, 0.46)], 10); c.soft('seat', -0.23, -0.23, 0.46, 0.23, 0.23, 0.54, 0.06); c.soft('seat', -0.21, 0.2, 0.6, 0.21, 0.26, 1.08, 0.05, axis='y'); c.box('dark', -0.03, 0.22, 0.48, 0.03, 0.25, 0.75); k.merge(c, 0.02, 0.12, 0.135, yaw=0.35)
    k.box('white', 0.55, W - 0.16, 0.2, 1.05, W - 0.06, 0.62); k.lathe('dark', [(0.0, 0.135), (0.1, 0.135), (0.12, 0.42)], 14, 0.95, -0.3)
    k.soft('coat', L - 0.42, W - 0.2, 1.05, L - 0.12, W - 0.08, 1.85, 0.05); return k


def barrier_box():
    k = Kit(); k.soft('white', -0.17, -0.15, 0, 0.17, 0.15, 0.95, 0.03); k.box('band', -0.175, -0.155, 0.55, 0.175, 0.155, 0.72); k.soft('dark', -0.18, -0.16, 0.95, 0.18, 0.16, 0.99, 0.03); k.box('lamp-amber', -0.05, -0.05, 0.99, 0.05, 0.05, 1.06); return k


def boom(L=2.9, up=0.0):
    """The arm, along -y from its pivot at 0; `up` turns it, radians."""
    k = Kit(); n = 8
    for i in range(n): k.soft('red' if i % 2 == 0 else 'white', -0.025, -0.2 - L * (i + 1) / n, -0.05, 0.025, -0.2 - L * i / n, 0.05, 0.015, axis='y')
    k.box('dark', -0.05, -0.22, -0.09, 0.05, 0.2, 0.09); k.box('lamp-red', -0.03, -0.25 - L * 0.96, 0.05, 0.03, -0.17 - L * 0.88, 0.1)
    if not up: return k
    o, c, s = Kit(), math.cos(up), math.sin(up)
    for mat, m in k.m.items():
        for t in m.f: o[mat].f.append(tuple(o[mat].p(m.v[i][0], m.v[i][1] * c + m.v[i][2] * s, -m.v[i][1] * s + m.v[i][2] * c) for i in t))
    return o


def machine():
    """Pay column with two heights, for cars and for lorries; faces -y."""
    k = Kit(); k.soft('white', -0.28, -0.2, 0, 0.28, 0.2, 2.35, 0.05); k.box('band', -0.285, -0.205, 2.05, 0.285, 0.205, 2.36); k.soft('dark', -0.36, -0.42, 2.36, 0.36, 0.22, 2.42, 0.04)
    for z in (0.75, 1.6): k.box('screen', -0.17, -0.206, z + 0.2, 0.17, -0.2, z + 0.42, skip='n'); k.box('dark', -0.16, -0.21, z, 0.02, -0.2, z + 0.12); k.box('steel', 0.06, -0.22, z, 0.17, -0.2, z + 0.12); R.ring(k, 'lamp-green', 0.115, -0.224, z + 0.06, 0, 0.022, 12)
    k.box('lamp', -0.25, -0.38, 2.35, 0.25, -0.26, 2.36, skip='t'); return k


def bollard():
    k = Kit()
    for i in range(5): k.lathe('yellow' if i % 2 == 0 else 'black', [(0.09, 0.2 * i), (0.09, 0.2 * i + 0.2)], 16, cap='t' if i == 4 else '')
    return k


def traffic_light():
    k = Kit(); k.lathe('galv', [(0.05, 0), (0.05, 2.3)], 12, cap='t'); k.soft('signal-box', -0.13, -0.1, 1.55, 0.13, 0.08, 2.25, 0.04, axis='y')
    for z, c in ((2.05, 'lens-off'), (1.75, 'lamp-green')):
        R.ring(k, c, 0, -0.104, z, 0, 0.085, 18)
        for i in range(8): a, b = math.pi * i / 8, math.pi * (i + 1) / 8; k['signal-box'].face((0.1 * math.cos(b), -0.1, z + 0.1 * math.sin(b)), (0.1 * math.cos(a), -0.1, z + 0.1 * math.sin(a)), (0.1 * math.cos(a), -0.24, z + 0.1 * math.sin(a)), (0.1 * math.cos(b), -0.24, z + 0.1 * math.sin(b)))
    return k


def coins(k, x, z, s):
    for dx, dz, r in ((-0.2, 0.0, 0.17), (0.12, -0.08, 0.2)): R.ring(k, 'white', x + dx * s, -0.012, z + dz * s, r * s * 0.8, r * s); k.text('white', '€', r * s * 0.9, x + dx * s, -0.013, z + dz * s - r * s * 0.45)


def card(k, x, z, s):
    m = k['white']; a, b = 0.32 * s, 0.2 * s
    m.face((x - a, -0.012, z - b), (x + a, -0.012, z - b), (x + a, -0.012, z + b * 0.35), (x - a, -0.012, z + b * 0.35)); m.face((x - a, -0.012, z + b * 0.7), (x + a, -0.012, z + b * 0.7), (x + a, -0.012, z + b), (x - a, -0.012, z + b))


def waves(k, x, z, s):
    """Paying as you drive by: a box and its waves. No operator's mark."""
    k['white'].face((x - 0.32 * s, -0.012, z - 0.14 * s), (x - 0.1 * s, -0.012, z - 0.14 * s), (x - 0.1 * s, -0.012, z + 0.14 * s), (x - 0.32 * s, -0.012, z + 0.14 * s))
    for r in (0.14, 0.26, 0.38):
        for i in range(8):
            a, b = -0.8 + 1.6 * i / 8, -0.8 + 1.6 * (i + 1) / 8; q = [(x - 0.08 * s + e * s * math.cos(t), z + e * s * math.sin(t)) for e, t in ((r, a), (r + 0.05, a), (r + 0.05, b), (r, b))]; k['white'].face(*[(u, -0.012, v) for u, v in q])


def lane_board(n, ways, state):
    """The sign over a lane: its number, how to pay, open or closed. 3.0 x 1.15, faces -y, foot at z 0."""
    k = R.plate('sign-blue', 3.0, 1.15, t=0.12, r=0.08)
    for a, b, c, d in ((-1.4, 0.05, 1.4, 0.08), (-1.4, 1.07, 1.4, 1.1)): k['white'].face((a, -0.008, b), (c, -0.008, b), (c, -0.008, d), (a, -0.008, d))
    k.text('white', str(n), 0.62, -1.12, -0.012, 0.27); draw = {'cash': coins, 'card': card, 'etc': waves}
    for i, w in enumerate(ways): draw[w](k, -0.42 + i * 0.86, 0.575, 0.95)
    k.merge(R.lane_signal(state, 0.72), 1.9, 0.0, 0.2); return k


def gantry(width, clear=5.6, depth=0.8):
    """A square truss over the road: legs at y 0 and y `width`, the beam `clear` over it, along +y."""
    k = Kit(); h = 0.9; t = 0.05
    for y in (0, width):
        for x in (-depth / 2, depth / 2): k.soft('galv', x - 0.09, y - 0.09, -0.3, x + 0.09, y + 0.09, clear + h, 0.02)
        for i in range(5): z0, z1 = 0.4 + i * 1.1, 0.4 + (i + 1) * 1.1; k.tube('galv', [(-depth / 2, y, z0 if i % 2 else z1), (depth / 2, y, z1 if i % 2 else z0)], 0.03, 6)
        k.soft('concrete', -depth / 2 - 0.35, y - 0.4, -0.3, depth / 2 + 0.35, y + 0.4, 0.14, 0.04)
    n = max(3, round(width / 1.3))
    for x in (-depth / 2, depth / 2):
        for z in (clear, clear + h): k.box('galv', x - t, 0, z - t, x + t, width, z + t)
        for i in range(n):
            a, b = width * i / n, width * (i + 1) / n; k.tube('galv', [(x, a, clear if i % 2 else clear + h), (x, b, clear + h if i % 2 else clear)], 0.028, 6)
    for i in range(n + 1): y = width * i / n; k.box('galv', -depth / 2, y - 0.025, clear - 0.03, depth / 2, y + 0.025, clear + 0.03); k.box('galv', -depth / 2, y - 0.025, clear + h - 0.03, depth / 2, y + 0.025, clear + h + 0.03)
    k.box('grate', -depth / 2 + 0.06, 0.1, clear + 0.03, depth / 2 - 0.06, width - 0.1, clear + 0.06); return k


def antenna():
    """Reader of tags over a lane: a flat box looking down the road."""
    k = Kit(); k.box('galv', -0.03, -0.03, -0.1, 0.03, 0.03, 0.35); b = Kit(); b.soft('white', -0.06, -0.24, -0.45, 0.06, 0.24, 0.02, 0.05, axis='x'); k.merge(b, -0.05); k.soft('white', -0.3, -0.5, -0.12, 0.05, -0.36, 0.02, 0.03, axis='x'); k.box('dark', -0.305, -0.48, -0.1, -0.3, -0.38, 0.0); return k
