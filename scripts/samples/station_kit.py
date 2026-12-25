"""The pieces of an underground station, drawn once and placed many times.

Each function gives a `Kit` round its own origin. Sizes are what such things
usually measure (tactile blocks after JIS T 9251: 300 mm, 25 dots 5 mm high);
no product, photograph or drawing of an operator was copied, and no mark is used.
"""
import math

from mesh_kit import Kit

PI = math.pi


def arc(cx, cz, r, a0, a1, n):
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cz + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def disc(k, mat, x, y, z, r, n=20, face='-y'):
    s = -1 if face == '-y' else 1
    k[mat].face(*[(x + r * math.cos(2 * PI * i / n), y, z + r * math.sin(2 * PI * i / n)) for i in range(n)][::-s])


def arrow(k, mat, x, y, z, h, d, face='-y'):
    """A plain arrow `h` high; d = -1 points left as read, 1 right, 0 up."""
    shape = [((-.5, -.09), (.1, -.09), (.1, .09), (-.5, .09)), ((-.02, .42), (.5, 0), (.2, 0), (-.2, .42)), ((-.02, -.42), (-.2, -.42), (.2, 0), (.5, 0))]
    turn = {1: lambda a, b: (a, b), -1: lambda a, b: (-a, -b), 0: lambda a, b: (-b, a)}[d]
    m = k[mat]
    for q in shape:
        pts = [turn(a * h, b * h) for a, b in q]
        area = sum(p[0] * r[1] - r[0] * p[1] for p, r in zip(pts, pts[1:] + pts[:1]))
        if area < 0: pts = pts[::-1]
        m.face(*[(x + a, y, z + b) if face == '-y' else (x - a, y, z + b) for a, b in pts])


# ── Floor ─────────────────────────────────────────────────────────────────────


def tactile_dots(L=3.0):
    """Blocks of 25 dots with a bar on the platform side (+y)."""
    k, m = Kit(), None
    n = round(L / 0.3)
    for i in range(n):
        x = i * 0.3
        k.box('yellow', x + 0.004, -0.146, 0, x + 0.296, 0.146, 0.004, 'b')
        m = k['yellow-dot']
        for a in range(5):
            for b in range(5):
                cx, cy = x + 0.034 + a * 0.058, -0.125 + b * 0.052
                ring = [(cx + 0.0135 * math.cos(PI / 3 * j), cy + 0.0135 * math.sin(PI / 3 * j)) for j in range(6)]
                for j in range(6): m.face((*ring[j], 0.004), (*ring[(j + 1) % 6], 0.004), (cx, cy, 0.0115))
        k.box('yellow-dot', x + 0.012, 0.118, 0.004, x + 0.288, 0.136, 0.009, 'b')
    return k


def tactile_bars(L=3.0):
    k = Kit()
    for i in range(round(L / 0.3)):
        x = i * 0.3
        k.box('yellow', x + 0.004, -0.146, 0, x + 0.296, 0.146, 0.004, 'b')
        for b in range(4): k.box('yellow-dot', x + 0.015, -0.121 + b * 0.075, 0.004, x + 0.285, -0.104 + b * 0.075, 0.009, 'b')
    return k


def floor_drain():
    k = Kit().box('steel', -0.09, -0.09, 0, 0.09, 0.09, 0.003, 'b')
    for i in range(6): k.box('void', -0.07, -0.066 + i * 0.024, 0.003, 0.07, -0.054 + i * 0.024, 0.0035, 'b')
    return k


# ── Columns ───────────────────────────────────────────────────────────────────


def column(h, ceil=None, r=0.35, n=40):
    """Steel casing in lengths, with a plinth, open joints and a ring where it meets the ceiling."""
    k = Kit()
    k.lathe('rubber', [(r + 0.022, 0), (r + 0.022, 0.10), (r + 0.010, 0.112)], n)
    k.lathe('steel', [(r + 0.010, 0.112), (r + 0.010, 0.34), (r + 0.002, 0.348)], n)
    z, top = 0.348, ceil or h
    marks = [q for q in (1.18, 2.02) if q < top - 0.4]
    prof = [(r - 0.006, 0.348)]
    for q in marks: prof += [(r, z + 0.008), (r, q), (r - 0.007, q + 0.002)]; z = q + 0.002
    prof += [(r, z + 0.008), (r, 2.30)]
    k.lathe('column', prof, n)
    k.lathe('tile-line', [(r, 2.30), (r + 0.006, 2.306), (r + 0.006, 2.444), (r, 2.45)], n)
    k.lathe('column', [(r, 2.45), (r, h)], n)
    for a in (0.6, 0.6 + PI):                       # the seams of the two half shells
        c, s = math.cos(a), math.sin(a); w = 0.003
        P = lambda t, z_: ((r + 0.0012) * c - t * s, (r + 0.0012) * s + t * c, z_)
        for a0, b0 in ((0.36, 1.18), (1.19, 2.02), (2.03, 2.30)): k.quad('grout', P(-w, a0), P(w, a0), P(w, b0), P(-w, b0))
    if ceil: k.lathe('steel', [(r + 0.002, ceil - 0.05), (r + 0.05, ceil - 0.03), (r + 0.05, ceil)], n)
    return k


def column_name(text_jp, text):
    """The upright name plate on a column, read from both ways along the platform."""
    k = Kit()
    for s, face in ((-1, '-y'), (1, '+y')):
        y = s * 0.385
        k.soft('steel', -0.13, min(y, y - s * 0.05), 1.42, 0.13, max(y, y - s * 0.05), 2.18, 0.02, 'y')
        k.box('plate', -0.12, min(y, y + s * 0.004), 1.43, 0.12, max(y, y + s * 0.004), 2.17)
        for i, ch in enumerate(text_jp): k.text('ink', ch, 0.135, 0, y + s * 0.006, 1.98 - i * 0.19, face)
        k.text('ink', text, 0.034, 0, y + s * 0.006, 1.49, face, font='m')
        k.box('tile-line', -0.12, min(y, y + s * 0.005), 1.43, 0.12, max(y, y + s * 0.005), 1.455)
    return k


# ── Ceiling pieces ────────────────────────────────────────────────────────────


def lamp_line(L=5.96):
    """A line lamp: aluminium tray, round opal cover, end caps."""
    k = Kit()
    k.prism('alu-tray', [(-0.085, 0.07), (0.085, 0.07), (0.085, 0.015), (0.062, 0.0), (0.056, 0.02), (-0.056, 0.02), (-0.062, 0.0), (-0.085, 0.015)], 'x', 0, L)
    k.prism('light', [(0.054, 0.02)] + [(p[0], p[1] + 0.02) for p in arc(0, 0, 0.054, 0, -PI, 8)][1:], 'x', 0.02, L - 0.02)
    n = max(1, round(L / 1.5))
    for i in range(n + 1):
        x = min(max(0, i * L / n - 0.012), L - 0.024)
        k.prism('alu-tray', [(p[0], p[1] + 0.021) for p in arc(0, 0, 0.058, 0, -PI, 8)], 'x', x, x + 0.024)
    return k


def tunnel_lamp():
    k = Kit().soft('steel-dark', 0, -0.06, 0.03, 1.2, 0.06, 0.09, 0.015, 'x')
    return k.prism('light', [(p[0], p[1] + 0.03) for p in arc(0, 0, 0.045, 0, -PI, 6)], 'x', 0.05, 1.15)


def downlight(r=0.09):
    k = Kit().lathe('alu-tray', [(r, 0.0), (r + 0.018, -0.006), (r + 0.02, 0.0)][::-1], 24)
    k.lathe('steel-dark', [(r * 0.75, 0.05), (r, 0.0)][::-1], 24)
    k['light'].face(*[(r * 0.76 * math.cos(2 * PI * i / 24), r * 0.76 * math.sin(2 * PI * i / 24), 0.045) for i in range(24)][::-1])
    return k


def speaker():
    k = Kit().lathe('alu-tray', [(0.115, 0.0), (0.12, -0.008), (0.10, -0.014)], 28)
    k['steel-dark'].face(*[(0.10 * math.cos(2 * PI * i / 28), 0.10 * math.sin(2 * PI * i / 28), -0.013) for i in range(28)][::-1])
    for r in (0.03, 0.055, 0.08): k.lathe('alu-tray', [(r + 0.004, -0.0135), (r + 0.004, -0.017), (r - 0.004, -0.017), (r - 0.004, -0.0135)], 24)
    return k


def sprinkler():
    k = Kit().lathe('steel', [(0.038, 0.0), (0.034, -0.008), (0.012, -0.010), (0.010, -0.035)], 16)
    return k.lathe('steel', [(0.004, -0.035), (0.024, -0.040), (0.024, -0.043), (0.0, -0.045)], 12)


def detector():
    return Kit().lathe('plate', [(0.055, 0.0), (0.055, -0.018), (0.032, -0.024), (0.032, -0.046), (0.022, -0.052), (0.0, -0.053)], 24)


def camera(yaw=0.0):
    k = Kit().lathe('plate', [(0.05, 0.0), (0.05, -0.02), (0.016, -0.024), (0.016, -0.12)], 16)
    b = Kit().soft('plate', -0.12, -0.04, -0.20, 0.13, 0.04, -0.12, 0.02, 'x').box('rubber', 0.1301, -0.028, -0.19, 0.132, 0.028, -0.135)
    b.box('plate', -0.13, -0.05, -0.118, 0.17, 0.05, -0.112)
    return k.merge(b, yaw=yaw)


# ── Screen door ───────────────────────────────────────────────────────────────


DOOR_PITCH = 5.5                                    # three doors a side on a car of 16.5 m
DOOR_CLEAR = 2.1


def screen_door(MOD=DOOR_PITCH, H=1.35, open_=False):
    """Half height: two housings, two sliding leaves, a sill. +y looks at the platform; the track is on -y.

    Open, each leaf stands inside its housing and shows its edge."""
    k = Kit(); hs = (MOD - DOOR_CLEAR) / 2
    for x0, x1, s in ((0.0, hs, 1), (MOD - hs, MOD, -1)):
        a, b = x0 + (0.004 if s > 0 else 0), x1 - (0.004 if s < 0 else 0)
        k.box('steel-dark', a, 0.012, 0.0, b, 0.208, 0.11, 'b')
        prof = [(0.0, 0.11), (0.22, 0.11), (0.22, H - 0.07), (0.205, H - 0.025), (0.17, H), (0.05, H), (0.015, H - 0.025), (0.0, H - 0.07)]
        k.prism('psd', prof, 'x', a, b)
        half = (a + b) / 2
        for y, f in ((0.2205, 1), (-0.0005, -1)):   # line band, two service covers and their joints
            q = lambda m, xa, za, xb, zb, o=0.0: k.quad(m, *([(xa, y + f * o, za), (xa, y + f * o, zb), (xb, y + f * o, zb), (xb, y + f * o, za)][::1 if f > 0 else -1]))
            q('tile-line', a, 1.12, b, 1.17)
            for u0, u1 in ((a + .05, half - .02), (half + .02, b - .05)):
                q('plate', u0 + .004, .204, u1 - .004, 1.046, 0.0002)
                for xa, xb, za, zb in ((u0, u1, .20, .204), (u0, u1, 1.046, 1.05), (u0, u0 + .004, .20, 1.05), (u1 - .004, u1, .20, 1.05)): q('grout', xa, za, xb, zb, 0.0004)
                q('steel-dark', u1 - 0.09, 0.97, u1 - 0.065, 0.995, 0.0006)
        for g in range(6): k.quad('void', (half - 0.12, 0.2212, .13 + g * .01), (half - 0.12, 0.2212, .135 + g * .01), (half + 0.12, 0.2212, .135 + g * .01), (half + 0.12, 0.2212, .13 + g * .01))
        jamb = x1 if s > 0 else x0
        k.soft('steel', jamb - 0.02, -0.004, 0.0, jamb + 0.02, 0.224, H - 0.03, 0.008)
        k.box('rubber', jamb + (0.02 if s > 0 else -0.024), 0.07, 0.03, jamb + (0.024 if s > 0 else -0.02), 0.15, H - 0.08)
        lx = jamb - s * 0.09                        # lamp over the door: a small lit dome in a ring
        dome = Kit().lathe('steel-dark', [(0.03, 0.0), (0.03, 0.012)], 20).lathe('lamp-ok', [(0.024, 0.010), (0.022, 0.026), (0.013, 0.036), (0.0, 0.040)], 20)
        k.merge(dome, lx, 0.11, H - 0.001)
    z0, z1, d = 0.035, H - 0.075, DOOR_CLEAR / 2 - 0.09 if open_ else 0.0
    for a, b, meet in ((hs + 0.025 - d, MOD / 2 - 0.006 - d, 1), (MOD / 2 + 0.006 + d, MOD - hs - 0.025 + d, -1)):
        y0, y1, fr = 0.085, 0.135, 0.055
        for box_ in ((a, z0, b, 0.36), (a, z1 - 0.07, b, z1), (a, 0.36, a + fr, z1 - 0.07), (b - fr, 0.36, b, z1 - 0.07)): k.soft('steel', box_[0], y0, box_[1], box_[2], y1, box_[3], 0.006, 'x' if box_[2] - box_[0] > 0.2 else 'z')
        ga, gb = a + fr, b - fr
        for (xa, za, xb, zb) in ((ga, 0.36, gb, 0.372), (ga, z1 - 0.082, gb, z1 - 0.07), (ga, 0.372, ga + 0.012, z1 - 0.082), (gb - 0.012, 0.372, gb, z1 - 0.082)): k.box('rubber', xa, y0 + 0.012, za, xb, y1 - 0.012, zb)
        k.box('glass', ga + 0.012, 0.105, 0.372, gb - 0.012, 0.115, z1 - 0.082)
        e = b if meet > 0 else a
        k.box('rubber', e - (0.0 if meet > 0 else 0.005), 0.09, z0 + 0.01, e + (0.005 if meet > 0 else 0.0), 0.13, z1 - 0.01)
        # A small notice near the closing edge: a warning sign and its words, on a white label.
        gx, y = e - (0.17 if meet > 0 else -0.17), 0.1160
        k.quad('plate-face', (gx - .055, y, .97), (gx - .055, y, 1.12), (gx + .055, y, 1.12), (gx + .055, y, .97))
        tri = lambda m, r, o: k[m].face((gx - .866 * r, y + o, 1.062 - r / 2), (gx, y + o, 1.062 + r), (gx + .866 * r, y + o, 1.062 - r / 2))
        tri('ink', .046, .0004); tri('yellow-dot', .038, .0008)
        k.text('ink', '!', 0.034, gx, y + .0012, 1.050, '+y')
        k.text('ink', 'ドア注意', 0.020, gx, y + .0006, 1.004, '+y'); k.text('ink', 'Mind the doors', 0.0105, gx, y + .0006, .984, '+y', font='m')
    k.box('steel', hs, -0.06, 0.0, MOD - hs, 0.22, 0.012, 'b')
    for i in range(5): k.box('void', hs + 0.02, 0.155 + i * 0.012, 0.012, MOD - hs - 0.02, 0.160 + i * 0.012, 0.0125, 'b')
    k.box('void', hs + 0.02, 0.098, 0.012, MOD - hs - 0.02, 0.122, 0.0125, 'b')
    return k


# ── A standing train ──────────────────────────────────────────────────────────

CAR_M = 16.5


def train_car(cab=0, open_=True):
    """One car of a small-section metro train, drawn for this file: no maker's design. x 0..16.5, z from the top of the rails.

    Floor at platform height; +y is the platform side, its doors open; `cab` -1 or 1 puts a front on that end."""
    k = Kit(); W, FL, x0, x1 = 1.25, 1.0, 0.16, CAR_M - 0.16
    doors, dw, dh = (2.75, 8.25, 13.75), 0.65, 1.86
    ROOFL = [(W, 2.62), (W - 0.03, 2.80), (W - 0.12, 2.93), (W - 0.32, 3.03), (W - 0.7, 3.08), (0.0, 3.10)]
    if cab: (x0, x1) = (x0 + 0.0, x1 - 0.5) if cab > 0 else (x0 + 0.5, x1)
    for s in (1, -1):
        f = lambda m, xa, za, xb, zb, y=W: k.quad(m, *([(xa, s * y, za), (xa, s * y, zb), (xb, s * y, zb), (xb, s * y, za)][::s]))
        g = lambda m, xa, za, xb, zb, y=W - 0.09: k.quad(m, *([(xa, s * y, za), (xa, s * y, zb), (xb, s * y, zb), (xb, s * y, za)][::-s]))
        f('car', x0, 0.50, x1, FL)                                   # sill and skirt
        edges = [x0] + [q for d in doors for q in (d - dw, d + dw)] + [x1]
        for a, b in zip(edges[::2], edges[1::2]):
            wa, wb = a + 0.28, b - 0.28
            window = wb - wa > 0.8
            for m, h in ((f, 'car'), (g, 'car-in')):
                if not window: m(h, a, FL, b, 2.62); continue
                m(h, a, FL, b, 1.82); m(h, a, 2.52, b, 2.62); m(h, a, 1.82, wa, 2.52); m(h, wb, 1.82, b, 2.52)
            f('tile-line', a, 1.62, b, 1.72, W + 0.001); f('tile-line', a, 2.56, b, 2.60, W + 0.001)
            if window:
                k.box('glass-car', wa, min(s * (W - 0.05), s * (W - 0.04)), 1.82, wb, max(s * (W - 0.05), s * (W - 0.04)), 2.52)
                for xa, za, xb, zb in ((wa, 1.82, wb, 1.845), (wa, 2.495, wb, 2.52), (wa, 1.845, wa + .025, 2.495), (wb - .025, 1.845, wb, 2.495)): k.box('rubber', xa, min(s * (W - 0.09), s * (W + 0.002)), za, xb, max(s * (W - 0.09), s * (W + 0.002)), zb)
                if wb - wa > 2: k.box('rubber', (wa + wb) / 2 - .02, min(s * (W - 0.08), s * (W + 0.001)), 1.845, (wa + wb) / 2 + .02, max(s * (W - 0.08), s * (W + 0.001)), 2.495)
                k.soft('seat', wa - 0.1, min(s * 0.72, s * (W - 0.10)), 1.36, wb + 0.1, max(s * 0.72, s * (W - 0.10)), 1.45, 0.03, 'x')
                k.soft('seat', wa - 0.1, min(s * (W - 0.19), s * (W - 0.10)), 1.45, wb + 0.1, max(s * (W - 0.19), s * (W - 0.10)), 1.80, 0.03, 'x')
                k.box('car-in', wa - 0.1, min(s * 0.86, s * (W - 0.10)), 1.0, wb + 0.1, max(s * 0.86, s * (W - 0.10)), 1.36)
                k.tube('steel', [(wa - 0.12, s * 0.62, 2.62), (wb + 0.12, s * 0.62, 2.62)], 0.014, 8)
                n = int((wb - wa) / 0.42)
                for i in range(n):
                    x = wa + 0.2 + i * 0.42
                    k.box('strap', x - .012, s * 0.62 - .003, 2.36, x + .012, s * 0.62 + .003, 2.61)
                    ring = [(x + .045 * math.cos(t), s * 0.62, 2.32 + .045 * math.sin(t)) for t in (i_ * PI / 6 for i_ in range(13))]
                    k.tube('strap', ring, 0.007, 5)
            for xq in ((wa - 0.12, wb + 0.12) if window else ()): k.tube('steel', [(xq, s * 0.72, FL), (xq, s * 0.72, 2.93)], 0.016, 8)
        for d in doors:
            f('car', d - dw, 2.86 - 0.24, d + dw, 2.62)
            is_open = open_ and s > 0
            for q in (-1, 1):                                        # reveals, then the leaf in its place or slid behind the side
                xr = d + q * dw
                pts = [(xr, s * W, FL), (xr, s * W, 2.62), (xr, s * (W - 0.09), 2.62), (xr, s * (W - 0.09), FL)]
                k.quad('rubber', *(pts if q * s < 0 else pts[::-1]))
                if is_open:
                    k.box('steel', min(xr - q * 0.05, xr), W - 0.065, FL + 0.01, max(xr - q * 0.05, xr), W - 0.03, 2.60); continue
                a, b = (d - dw, d - 0.003) if q < 0 else (d + 0.003, d + dw)
                ya, yb = sorted((s * (W - 0.065), s * (W - 0.025)))
                for xa, za, xb, zb in ((a, FL, b, 1.72), (a, 2.50, b, 2.62), (a, 1.72, a + .08, 2.50), (b - .08, 1.72, b, 2.50)): k.box('steel', xa, ya, za, xb, yb, zb)
                k.box('glass-car', a + .08, s * (W - 0.045) - .004, 1.72, b - .08, s * (W - 0.045) + .004, 2.50)
            k.box('steel', d - dw, min(s * (W - 0.12), s * (W + 0.03)), FL - 0.03, d + dw, max(s * (W - 0.12), s * (W + 0.03)), FL + 0.004)
            k.box('car-dark', d - 0.28, min(s * (W - 0.13), s * (W - 0.10)), 2.66, d + 0.28, max(s * (W - 0.13), s * (W - 0.10)), 2.80)
            k.text('led-car', '都庁前', 0.075, d, s * (W - 0.131), 2.695, '-y' if s > 0 else '+y')
        prev = ROOFL[0]
        for nx in ROOFL[1:]:
            m = 'car' if nx[1] < 2.95 else 'roof-car'
            q = [(x0, s * prev[0], prev[1]), (x0, s * nx[0], nx[1]), (x1, s * nx[0], nx[1]), (x1, s * prev[0], prev[1])]
            k.quad(m, *(q if s > 0 else q[::-1])); prev = nx
    # Inside: floor, ceiling, a middle strip of lamps (their light is an IfcLightFixture), ends.
    k.quad('car-floor', (x0, -W + .02, FL), (x1, -W + .02, FL), (x1, W - .02, FL), (x0, W - .02, FL))
    for d in doors: k.quad('yellow', (d - .5, W - .30, FL + .002), (d + .5, W - .30, FL + .002), (d + .5, W - .22, FL + .002), (d - .5, W - .22, FL + .002))
    for a, b in ((-W + .05, -0.32), (0.32, W - .05)): k.quad('car-in', (x0, b, 2.94), (x1, b, 2.94), (x1, a, 2.94), (x0, a, 2.94))
    k.quad('car-in', (x0, .32, 2.965), (x1, .32, 2.965), (x1, -.32, 2.965), (x0, -.32, 2.965))
    for e, sg in ((x0, 1), (x1, -1)):
        front = (cab > 0 and sg < 0) or (cab < 0 and sg > 0)
        for t, (m, off) in enumerate((('car-in', 0.06), ('car', 0.0))):  # a wall both ways, with a doorway of glass between cars
            x = e + sg * off; w = [(x, -W, FL), (x, W, FL), (x, W, 2.62), (x, W - .12, 2.93), (x, 0, 3.10), (x, -W + .12, 2.93), (x, -W, 2.62)]
            if (sg > 0) == (t == 0): k[m].face(*w)
            else: k[m].face(*w[::-1])
        if not front:
            for x in (e + sg * 0.062, e - sg * 0.002):
                q = [(x, -.4, FL + .05), (x, .4, FL + .05), (x, .4, 2.75), (x, -.4, 2.75)]
                k.quad('car-dark', *(q if (x - e) * sg > 0 and sg > 0 or (x - e) * sg < 0 and sg < 0 else q[::-1]))
            k.box('rubber', min(e, e - sg * 0.16), -.55, 0.95, max(e, e - sg * 0.16), .55, 2.85)
        else:                                                         # the front: a raked face, dark glass, lamps, a plain destination
            d = -sg; tip = lambda z: e + d * (0.62 if z < 1.75 else 0.62 - (z - 1.75) * 0.30)
            Z = [0.42, 1.10, 1.75, 2.45, 2.85, 3.06]; Y = [1.16, W, W, W - .02, W - .16, W - .5]
            for i in range(5):
                m = ('car-dark', 'car', 'car-dark', 'car-dark', 'car')[i]
                q = [(tip(Z[i]), -Y[i] + .10, Z[i]), (tip(Z[i]), Y[i] - .10, Z[i]), (tip(Z[i + 1]), Y[i + 1] - .10, Z[i + 1]), (tip(Z[i + 1]), -Y[i + 1] + .10, Z[i + 1])]
                k.quad(m, *(q if d > 0 else q[::-1]))
                for sy in (1, -1):
                    q = [(e, sy * Y[i], Z[i]), (tip(Z[i]) - d * .1, sy * Y[i], Z[i]), (tip(Z[i + 1]) - d * .1, sy * Y[i + 1], Z[i + 1]), (e, sy * Y[i + 1], Z[i + 1])]
                    k.quad('car' if i else 'car-dark', *(q if d * sy < 0 else q[::-1]))
                    q = [(tip(Z[i]) - d * .1, sy * Y[i], Z[i]), (tip(Z[i]), sy * (Y[i] - .1), Z[i]), (tip(Z[i + 1]), sy * (Y[i + 1] - .1), Z[i + 1]), (tip(Z[i + 1]) - d * .1, sy * Y[i + 1], Z[i + 1])]
                    k.quad('car' if i else 'car-dark', *(q if d * sy < 0 else q[::-1]))
            q = [(e, -Y[5], 3.06), (tip(3.06), -Y[5], 3.06), (tip(3.06), Y[5], 3.06), (e, Y[5], 3.06)]; k.quad('roof-car', *(q if d > 0 else q[::-1]))
            for sy in (1, -1):
                for w, m in ((0.0, 'lamp-front'), (0.22, 'lamp-red')):
                    a, b = sorted((sy * (0.98 - w), sy * (0.80 - w)))
                    k.box(m, min(tip(1.4), tip(1.4) + d * .012), a, 1.36, max(tip(1.4), tip(1.4) + d * .012), b, 1.44)
    # Under the floor.
    k.box('car-dark', x0 + 0.1, -0.95, 0.62, x1 - 0.1, 0.95, FL - 0.02)
    for a, b in ((4.6, 6.4), (7.0, 9.2), (9.7, 11.9)): k.soft('car-under', a, -1.12, 0.30, b, 1.12, 0.66, 0.03, 'x')
    for c in (2.6, CAR_M - 2.6):
        k.soft('car-under', c - 1.35, -0.92, 0.30, c + 1.35, -0.80, 0.52, 0.02, 'x').soft('car-under', c - 1.35, 0.80, 0.30, c + 1.35, 0.92, 0.52, 0.02, 'x').box('car-under', c - 0.5, -0.8, 0.12, c + 0.5, 0.8, 0.22)
        for ax in (c - 0.95, c + 0.95):
            for sy in (1, -1):
                y = sy * 0.7175
                k.prism('steel-dark', [(ax + .305 * math.cos(t * PI / 12), .305 + .305 * math.sin(t * PI / 12)) for t in range(24)], 'y', y - .06, y + .06)
            k.tube('steel-dark', [(ax, -.7, .305), (ax, .7, .305)], .06, 8)
    k.box('car-dark', 6.6, -0.35, 3.08, 9.9, 0.35, 3.20)                 # the shoe gear's box; the pantograph is not drawn up
    return k


# ── Stairs ────────────────────────────────────────────────────────────────────


def _bar(line, z, off=0.0):
    return [(x, off, y + z) for x, y in line]


def stair(h, w, landing=0.0, closed=0.0, going=0.28):
    """Steps with their own treads, risers and nosings between side walls; glass, two handrails, tactile paving at both ends.

    Local x goes down from the top edge. `closed`: how high the space under it is walled off."""
    k = Kit(); n = round(h / 0.165); r = h / n
    half = n // 2 if landing else n + 1
    xs, x = [], 0.0
    for i in range(n):
        xs.append(x); x += going + (landing if i == half - 1 else 0)
    run = xs[-1]
    y0, y1 = 0.10, w - 0.10
    for i in range(n):
        z, a = -(i + 1) * r, xs[i]
        k.quad('riser', (a, y0, z), (a, y1, z), (a, y1, z + r - 0.022), (a, y0, z + r - 0.022))
        if i == n - 1: break
        b = xs[i + 1] + 0.018
        k.quad(('floor-a', 'floor-c')[i % 2], (a, y0, z), (b - 0.045, y0, z), (b - 0.045, y1, z), (a, y1, z))
        k.box('nosing', b - 0.045, y0, z - 0.022, b, y1, z + 0.0015, 'w')
        for g in (0.012, 0.024): k.box('yellow-dot', b - 0.045 + g, y0 + 0.02, z + 0.0015, b - 0.041 + g, y1 - 0.02, z + 0.0035, 'b')
    k.box('nosing', -0.045, y0, -0.022, 0.018, y1, 0.0015)
    k.quad('floor-a', (-0.3, y0, 0.001), (-0.045, y0, 0.001), (-0.045, y1, 0.001), (-0.3, y1, 0.001))
    line = [(0.0, 0.0)] + ([(half * going, -half * r), (half * going + landing, -half * r)] if landing else []) + [(run, -h)]
    under = [(px, pz - 0.38) for px, pz in line]
    # Side cheeks: steel-faced, a hand higher than the steps, with a trim on top.
    up = [(-0.3, 0.0)] + line + [(run + 0.3, -h)]
    for a, b, f in ((0.0, 0.10, -1), (w - 0.10, w, 1)):
        strip = lambda m, d0, d1, ya, yb: [k.prism(m, [(p[0], p[1] + d0), (q[0], q[1] + d0), (q[0], q[1] + d1), (p[0], p[1] + d1)], 'y', ya, yb) for p, q in zip(up, up[1:])]
        strip('panel', -0.38, 0.17, a + 0.006, b - 0.006); strip('steel', 0.17, 0.195, a, b)
        out = a + 0.0055 if f < 0 else b - 0.0055   # joints of the cheek panels
        d = 0.0
        while d < run:
            z = _at(line, d)
            q = [(d, out, z - 0.37), (d + 0.006, out, z - 0.37), (d + 0.006, out, z + 0.165), (d, out, z + 0.165)]
            k.quad('grout', *(q if f < 0 else q[::-1])); d += 1.2
        mid = (a + b) / 2
        for px, L in _posts(up, 1.2): k.soft('steel', px - 0.018, mid - 0.018, L + 0.195, px + 0.018, mid + 0.018, L + 1.02, 0.006)
        posts = _posts(up, 1.2)
        for (pa, za), (pb, zb) in zip(posts, posts[1:]):
            if pb - pa < 0.12: continue
            g = lambda q: _at(up, q)
            k.prism('glass', [(pa + 0.03, g(pa + 0.03) + 0.23), (pb - 0.03, g(pb - 0.03) + 0.23), (pb - 0.03, g(pb - 0.03) + 0.94), (pa + 0.03, g(pa + 0.03) + 0.94)], 'y', mid - 0.006, mid + 0.006)
        inn = 1 if f < 0 else -1
        k.tube('steel', _bar(up, 1.04, mid), 0.024, 12)
        k.tube('rail-warm', [(up[0][0] - 0.0, mid + inn * 0.09, up[0][1] + 0.86)] + _bar(line, 0.86, mid + inn * 0.09) + [(up[-1][0], mid + inn * 0.09, up[-1][1] + 0.86)], 0.017, 10)
        k.tube('rail-warm', [(up[0][0], mid + inn * 0.09, up[0][1] + 0.66)] + _bar(line, 0.66, mid + inn * 0.09) + [(up[-1][0], mid + inn * 0.09, up[-1][1] + 0.66)], 0.017, 10)
        for px, L in posts:
            for q in (0.64, 0.84): k.box('steel', px - 0.006, min(mid, mid + inn * 0.09), L + q - 0.006, px + 0.006, max(mid, mid + inn * 0.09), L + q + 0.006)
    # Underside, and the wall that closes the low end of the space below.
    for p, q in zip(under, under[1:]): k.quad('panel', (p[0], 0.006, p[1]), (p[0], w - 0.006, p[1]), (q[0], w - 0.006, q[1]), (q[0], 0.006, q[1]))
    if closed:
        low = [p for p in under if p[1] < -h + closed]
        cut_ = next((q[0] - (q[1] - (-h + closed)) / ((q[1] - p[1]) / (q[0] - p[0])) for p, q in zip(under, under[1:]) if p[1] >= -h + closed > q[1]), under[0][0])
        prof = [(cut_, -h)] + [(cut_, -h + closed)] + low
        prof = [p for p in prof if p[1] > -h] + [(run, -h)]
        prof = [(cut_, -h)] + prof
        k.prism('tile', prof, 'y', 0.02, w - 0.02)
        for a in (0.0195, w - 0.0195):
            f = a > 1
            for q in _range(cut_ + 0.3, run - 0.4, 0.3):
                zt = min(-h + closed, _at(line, q) - 0.38)
                if zt > -h + 0.12: k.quad('grout', *[(q, a, -h + 0.1), (q + 0.003, a, -h + 0.1), (q + 0.003, a, zt), (q, a, zt)][::-1 if f else 1])
            for zq in _range(-h + 0.3, -h + closed, 0.3):
                xe = next((q for q in _range(cut_, run, 0.05) if _at(line, q) - 0.38 < zq), run)
                k.quad('grout', *[(cut_, a, zq), (xe, a, zq), (xe, a, zq + 0.003), (cut_, a, zq + 0.003)][::-1 if f else 1])
            k.box('rubber', cut_, a - 0.006 if not f else a, -h, run - 0.3, a if not f else a + 0.006, -h + 0.1)
    k.merge(tactile_dots(1.8), run + 0.75, 0.1, -h, PI / 2)
    return k, run


def _range(a, b, d):
    out = []
    while a < b: out.append(a); a += d
    return out


def _at(line, x):
    if x <= line[0][0]: return line[0][1]
    for (a, za), (b, zb) in zip(line, line[1:]):
        if x <= b: return za + (zb - za) * (x - a) / (b - a) if b > a else zb
    return line[-1][1]


def _posts(line, step):
    a, b = line[0][0] + 0.04, line[-1][0] - 0.04
    n = max(1, round((b - a) / step))
    at = sorted({round(a + (b - a) * i / n, 3) for i in range(n + 1)})
    return [(x, _at(line, x)) for x in at]


# ── Escalator ─────────────────────────────────────────────────────────────────


def escalator(h, comb=1.25):
    slope = math.tan(PI / 6); run = h / slope; X = comb * 2 + run; k = Kit()
    n = round(h / 0.2); d = run / n
    base = [(0.0, 0.0), (comb, 0.0), (comb + run, -h), (X, -h)]
    # Steps: a grooved tread with yellow edges, a ribbed riser.
    for i in range(n):
        x, z = comb + i * d, -i * h / n
        k.quad('step', (x - d / 2 + .02, 0.32, z), (x + d / 2 + .02, 0.32, z), (x + d / 2 + .02, 1.28, z), (x - d / 2 + .02, 1.28, z)) if i else None
        k.quad('step-riser', (x + d / 2 + .02, 0.32, z - h / n), (x + d / 2 + .02, 1.28, z - h / n), (x + d / 2 + .02, 1.28, z), (x + d / 2 + .02, 0.32, z))
        for a, b in ((0.32, 0.355), (1.245, 1.28)): k.quad('yellow-dot', (x - d / 2 + .02, a, z + .001), (x + d / 2 + .02, a, z + .001), (x + d / 2 + .02, b, z + .001), (x - d / 2 + .02, b, z + .001)) if i else None
        k.quad('yellow-dot', (x + d / 2 - .015, 0.355, z + .001), (x + d / 2 + .02, 0.355, z + .001), (x + d / 2 + .02, 1.245, z + .001), (x + d / 2 - .015, 1.245, z + .001))
        for g in range(11):
            y = 0.40 + g * 0.08
            if i: k.quad('void', (x - d / 2 + .03, y, z + .0008), (x + d / 2 - .02, y, z + .0008), (x + d / 2 - .02, y + .012, z + .0008), (x - d / 2 + .03, y + .012, z + .0008))
    for x0, x1, z in ((-0.25, comb - d / 2 + .02, 0.0), (comb + run - d / 2 + .02, X + 0.25, -h)):   # floor plates and combs
        k.quad('steel', (x0, 0.05, z + .002), (x1, 0.05, z + .002), (x1, 1.55, z + .002), (x0, 1.55, z + .002))
        for g in range(int((x1 - x0) / 0.05)): k.quad('steel-dark', (x0 + g * .05, 0.34, z + .003), (x0 + g * .05 + .012, 0.34, z + .003), (x0 + g * .05 + .012, 1.26, z + .003), (x0 + g * .05, 1.26, z + .003))
        e = x1 if z == 0.0 else x0
        k.box('yellow-dot', e - 0.05, 0.32, z + .002, e + 0.05, 1.28, z + .008, 'b')
    low = lambda t: [(p[0], p[1] - t) for p in base]
    for a, b, f in ((0.0, 0.30, -1), (1.30, 1.60, 1)):
        for p, q in zip(base, base[1:]):
            seg = lambda m, z0, z1, ya, yb: k.prism(m, [(p[0], p[1] + z0), (q[0], q[1] + z0), (q[0], q[1] + z1), (p[0], p[1] + z1)], 'y', ya, yb)
            seg('panel', -0.62, 0.05, *((a, a + 0.05) if f < 0 else (b - 0.05, b)))       # outer cladding
            seg('steel', 0.05, 0.075, a, b)                                                # decking
            inner = b - 0.012 if f < 0 else a
            seg('steel-dark', -0.25, 0.05, inner, inner + 0.012)                           # skirt
        out = a - 0.0006 if f < 0 else b + 0.0006
        for x in _range(0.6, X, 1.5):
            z = _at(base, x); q = [(x, out, z - 0.61), (x + .006, out, z - 0.61), (x + .006, out, z + .045), (x, out, z + .045)]
            k.quad('grout', *(q if f < 0 else q[::-1]))
        g = a + 0.16 if f < 0 else b - 0.16
        top = [(p[0], p[1] + 0.90) for p in base]
        for x0, x1 in zip(_range(0.05, X - 0.05, 1.25), _range(0.05, X - 0.05, 1.25)[1:] + [X - 0.05]):
            cuts = [x0 + .006] + [p[0] for p in base[1:-1] if x0 + .006 < p[0] < x1 - .006] + [x1 - .006]
            k.prism('glass', [(c, _at(base, c) + .075) for c in cuts] + [(c, _at(base, c) + .87) for c in reversed(cuts)], 'y', g - .005, g + .005)
        r = 0.43                                    # the belt goes round the ends
        path = [(p[0], g, p[1]) for p in [(X - 0.05 - 0.0 + r * math.sin(t), -h + 0.90 - r + r * math.cos(t)) for t in [PI * j / 12 for j in range(12, -1, -1)]]]
        path += [(p[0], g, p[1]) for p in reversed(top[1:-1])]
        path += [(p[0], g, p[1]) for p in [(0.05 - r * math.sin(t), 0.90 - r + r * math.cos(t)) for t in [PI * j / 12 for j in range(13)]]]
        k.tube('steel', [(p[0], p[1], p[2] - 0.0) for p in path], 0.020, 6)
        k.tube('rubber', [(p[0], p[1], p[2] + 0.0) for p in path], 0.044, 10, flat=0.55)
        for ex, ez, s in ((0.05, 0.0, -1), (X - 0.05, -h, 1)):
            k.prism('glass', [(ex, ez + .075)] + [(ex + s * r * .93 * math.sin(t), ez + .90 - r + r * .93 * math.cos(t)) for t in [PI * j / 10 for j in range(10, -1, -1)]], 'y', g - .005, g + .005)
    for p, q in zip(low(0.62), low(0.62)[1:]): k.quad('panel', (p[0], 0, p[1]), (p[0], 1.6, p[1]), (q[0], 1.6, q[1]), (q[0], 0, q[1]))
    return k, X


# ── Things on a platform ──────────────────────────────────────────────────────


def bench(seats=4):
    k = Kit(); w = 0.50; L = seats * w
    prof = [(-0.23, 0.44), (-0.19, 0.42), (0.10, 0.395), (0.185, 0.43), (0.235, 0.62), (0.265, 0.80), (0.285, 0.80), (0.262, 0.60), (0.21, 0.40), (0.11, 0.365), (-0.19, 0.388), (-0.235, 0.415)]
    for i in range(seats):
        x = -L / 2 + i * w
        k.prism('seat', prof[::-1], 'x', x + 0.02, x + w - 0.02)
    for i in range(seats + 1):
        x = -L / 2 + i * w
        k.tube('steel', [(x, 0.18, 0.37), (x, 0.14, 0.60), (x, -0.16, 0.62), (x, -0.20, 0.60), (x, -0.20, 0.37)], 0.013, 8)
    k.soft('steel-dark', -L / 2, -0.03, 0.31, L / 2, 0.05, 0.37, 0.01, 'x')
    for x in (-L / 2 + 0.3, L / 2 - 0.3):
        k.soft('steel-dark', x - 0.035, -0.02, 0.02, x + 0.035, 0.04, 0.31, 0.01)
        k.soft('steel-dark', x - 0.05, -0.24, 0.0, x + 0.05, 0.24, 0.025, 0.01, 'z')
        for y in (-0.2, 0.2): k.lathe('steel', [(0.012, 0.025), (0.012, 0.034), (0.0, 0.036)], 6, x, y)
    return k


def vending(body='vend-a'):
    """A drinks machine without a name: the front is at -y."""
    k = Kit()
    k.soft(body, -0.5, 0.02, 0.05, 0.5, 0.72, 1.83, 0.02).box('rubber', -0.47, 0.05, 0, 0.47, 0.70, 0.05, 'b')
    k.soft('steel-dark', -0.5, 0.0, 0.05, 0.5, 0.02, 1.83, 0.005)
    k.box('void', -0.45, -0.0005, 0.92, 0.45, 0.0, 1.70)
    k.quad('vend-lit', (-0.44, -0.001, 0.93), (0.44, -0.001, 0.93), (0.44, -0.001, 1.69), (-0.44, -0.001, 1.69))
    for r in range(3):
        z = 0.955 + r * 0.25
        k.box('steel', -0.44, -0.075, z - 0.02, 0.44, 0.0, z)
        for i in range(10):
            x = -0.39 + i * 0.0867; c = f'can-{(i // 2 + r * 2) % 5 + 1}'
            if r == 0: k.lathe(c, [(0.026, z), (0.028, z + 0.012), (0.028, z + 0.10), (0.024, z + 0.112)], 12, x, -0.036, 't')
            else: k.lathe(c, [(0.027, z), (0.027, z + 0.125), (0.012, z + 0.165)], 12, x, -0.036).lathe('plate', [(0.012, z + 0.165), (0.012, z + 0.182)], 10, x, -0.036, 't')
            k.box('lamp-ok', x - 0.018, -0.079, z - 0.016, x + 0.018, -0.075, z - 0.005)
    k.box('glass', -0.45, -0.092, 0.92, 0.45, -0.086, 1.70)
    for a, b, c, d in ((-0.48, 0.89, 0.48, 0.92), (-0.48, 1.70, 0.48, 1.73), (-0.48, 0.92, -0.45, 1.70), (0.45, 0.92, 0.48, 1.70)): k.box('steel-dark', a, -0.10, b, c, 0.0, d)
    k.soft('steel', 0.18, -0.03, 0.60, 0.42, 0.0, 0.84, 0.008, 'y').box('void', 0.23, -0.0305, 0.76, 0.33, -0.030, 0.768).box('screen', 0.22, -0.0315, 0.79, 0.38, -0.030, 0.825)
    k.lathe('steel-dark', [(0.0, 0.0), (0.0, 0.0)], 6)
    k.soft('steel-dark', -0.38, -0.012, 0.18, 0.34, 0.0, 0.42, 0.01, 'y').box('void', -0.35, -0.013, 0.21, 0.31, -0.0125, 0.39)
    return k


def bins():
    k = Kit()
    for i, c in enumerate(('can-2', 'can-4')):
        x = -0.24 + i * 0.48
        k.soft('steel', x - 0.22, -0.2, 0.03, x + 0.22, 0.2, 0.92, 0.03).box('rubber', x - 0.19, -0.17, 0, x + 0.19, 0.17, 0.03, 'b')
        k.box(c, x - 0.2205, -0.2005, 0.78, x + 0.2205, 0.2005, 0.82)
        for s, f in ((-1, '-y'), (1, '+y')): disc(k, 'void', x, s * 0.2008, 0.62, 0.075, 24, f)
    return k


def notice_frame(line=('西新宿五丁目', '都庁前', '新宿')):
    """Line diagram and timetable in one stand, read from both sides. The rows are grey bars: no times are given."""
    k = Kit(); W, z0, z1 = 0.95, 0.72, 1.98
    for x in (-W, W): k.soft('steel', x - 0.03, -0.035, 0, x + 0.03, 0.035, 2.06, 0.01).lathe('steel', [(0.07, 0.0), (0.07, 0.008)], 16, x, 0, 't')
    k.soft('steel', -W, -0.03, z1, W, 0.03, z1 + 0.05, 0.008, 'x').soft('steel', -W, -0.03, z0 - 0.05, W, 0.03, z0, 0.008, 'x')
    k.box('plate', -W + 0.03, -0.018, z0, W - 0.03, 0.018, z1)
    for s, f in ((-1, '-y'), (1, '+y')):
        y = s * 0.0195
        def q(m, a, b, c, d, o=0.0):
            v = [(s * -a if s > 0 else a, y + s * o, b), (s * -c if s > 0 else c, y + s * o, b), (s * -c if s > 0 else c, y + s * o, d), (s * -a if s > 0 else a, y + s * o, d)]
            k.quad(m, *v)
        q('sign', -W + 0.03, z1 - 0.12, W - 0.03, z1)
        fl = (lambda x: x) if s < 0 else (lambda x: -x)
        k.text('text', '時刻表  Timetable', 0.05, fl(-0.46), y + s * .001, z1 - 0.085, f); k.text('text', '路線図  Line map', 0.05, fl(0.46), y + s * .001, z1 - 0.085, f)
        for r in range(16):
            z = z1 - 0.20 - r * 0.06
            if z < z0 + 0.05: break
            q('ink-soft', -0.86, z, -0.82, z + 0.022)
            for c in range(3 + (r * 7) % 5): q('ink-soft', -0.78 + c * 0.085, z + 0.004, -0.72 + c * 0.085, z + 0.016)
            q('grout', -0.88, z - 0.018, -0.05, z - 0.0165)
        q('tile-line', 0.08, 1.38, 0.86, 1.405)
        for i, nm in enumerate(line):
            x = 0.14 + i * 0.33
            disc(k, 'ink', fl(x), y + s * .0008, 1.3925, 0.026, 20, f); disc(k, 'plate-face', fl(x), y + s * .0014, 1.3925, 0.017, 20, f)
            k.text('ink', nm, 0.034, fl(x), y + s * .001, 1.45, f, font='m')
    return k


def clock():
    k = Kit()
    for s, f in ((-1, '-y'), (1, '+y')):
        disc(k, 'plate-face', 0, s * 0.0605, 0, 0.21, 36, f)
        for i in range(12):
            a = i * PI / 6; c, t = math.cos(a), math.sin(a); w = 0.006 if i % 3 else 0.011
            pts = [(r * c - e * t, r * t + e * c) for r, e in ((0.165, -w), (0.195, -w), (0.195, w), (0.165, w))]
            k['ink'].face(*[(x, s * 0.0612, z) for x, z in (pts if s < 0 else pts[::-1])])
        for a, L, w in ((PI / 2 + 1.05, 0.11, 0.010), (PI / 2 - 1.05, 0.165, 0.007)):    # ten past ten, as clocks are shown: it does not run
            a = a if s < 0 else PI - a; c, t = math.cos(a), math.sin(a)
            pts = [(r * c - e * t, r * t + e * c) for r, e in ((-0.03, -w), (L, -w), (L, w), (-0.03, w))]
            k['ink'].face(*[(x, s * 0.0618, z) for x, z in (pts if s < 0 else pts[::-1])])
    m = 36
    ring = [(0.235 * math.cos(2 * PI * i / m), 0.235 * math.sin(2 * PI * i / m)) for i in range(m)]
    inn = [(0.212 * math.cos(2 * PI * i / m), 0.212 * math.sin(2 * PI * i / m)) for i in range(m)]
    for i in range(m):
        a, b, c, d = ring[i], ring[(i + 1) % m], inn[i], inn[(i + 1) % m]
        k['steel-dark'].face((a[0], 0.07, a[1]), (b[0], 0.07, b[1]), (b[0], -0.07, b[1]), (a[0], -0.07, a[1]))
        k['steel-dark'].face((a[0], -0.07, a[1]), (b[0], -0.07, b[1]), (d[0], -0.07, d[1]), (c[0], -0.07, c[1]))
        k['steel-dark'].face((b[0], 0.07, b[1]), (a[0], 0.07, a[1]), (c[0], 0.07, c[1]), (d[0], 0.07, d[1]))
    return k.tube('steel-dark', [(0, 0, 0.23), (0, 0, 0.55)], 0.016, 12)


def fire_cabinet():
    """Hose cabinet, front at -y."""
    k = Kit().soft('plate', -0.4, 0.0, 0.0, 0.4, 0.24, 1.75, 0.015).box('grout', -0.36, -0.001, 0.09, 0.36, 0.0, 1.30)
    k.box('plate', -0.355, -0.012, 0.095, 0.355, 0.0, 1.295).box('steel', 0.27, -0.03, 0.62, 0.31, -0.012, 0.78)
    k.text('alarm', '消火栓', 0.12, 0, -0.0125, 1.02).box('steel-dark', -0.3, -0.004, 1.38, 0.3, 0.0, 1.66)
    lamp = Kit().tube('alarm', [(0, 0, 0), (0, -0.05, 0)], 0.045, 20).tube('steel', [(0, 0.0, 0), (0, -0.012, 0)], 0.06, 20)
    k.merge(lamp, 0, -0.004, 1.52)
    return k.tube('alarm', [(0.18, -0.004, 1.52), (0.18, -0.02, 1.52)], 0.03, 16)


def emergency_button():
    k = Kit().soft('exit', -0.09, 0.0, -0.14, 0.09, 0.07, 0.14, 0.012, 'y').tube('alarm', [(0, 0.0, 0.03), (0, -0.022, 0.03)], 0.04, 20)
    return k.text('ink', '非常', 0.045, 0, -0.001, -0.10)


def mirror():
    k = Kit().tube('steel', [(0, 0, 0), (0, 0, 2.2)], 0.024, 12).lathe('steel', [(0.08, 0), (0.08, 0.01)], 16, cap='t')
    n = 28
    for i in range(n):
        a, b = 2 * PI * i / n, 2 * PI * (i + 1) / n; P = lambda t, r, y: (r * math.cos(t), y, 2.0 + r * math.sin(t))
        k['mirror'].face(P(a, 0.29, -0.07), P(b, 0.29, -0.07), P(b, 0.16, -0.105), P(a, 0.16, -0.105)); k['mirror'].face(P(a, 0.16, -0.105), P(b, 0.16, -0.105), (0, -0.118, 2.0))
        k['alarm'].face(P(a, 0.32, -0.03), P(b, 0.32, -0.03), P(b, 0.29, -0.075), P(a, 0.29, -0.075)); k['steel-dark'].face(P(b, 0.32, -0.03), P(a, 0.32, -0.03), (0, -0.02, 2.0))
    return k


def fastening(k, x, y):
    """Base plate, two clips and their bolts."""
    k.box('steel-dark', x - 0.09, y - 0.17, -0.172, x + 0.09, y + 0.17, -0.150, 'b')
    for s in (-1, 1):
        k.box('rail', x - 0.035, y + s * 0.10 - 0.045, -0.150, x + 0.035, y + s * 0.10 + 0.045, -0.128, 'b')
        k.lathe('steel', [(0.018, -0.128), (0.018, -0.108)], 6, x, y + s * 0.115, 't')


def sleepers(gauge, fine=True, n=10, step=0.7):
    k = Kit()
    for i in range(n):
        x = (i + 0.5) * step
        k.soft('sleeper', x - 0.13, -1.1, -0.33, x + 0.13, 1.1, -0.172, 0.02, 'y')
        for s in (-1, 1):
            if fine: fastening(k, x, s * (gauge / 2 + 0.034))
            else: k.box('steel-dark', x - 0.09, s * gauge / 2 - 0.14, -0.172, x + 0.09, s * gauge / 2 + 0.14, -0.155, 'b')
        if fine:
            for s in (-1, 1): k.box('steel-dark', x - 0.04, s * 0.19 - 0.02, -0.172, x + 0.04, s * 0.19 + 0.02, -0.03, 'b')
    return k


def conductor(L=5.0):
    """Rigid overhead conductor: a T of aluminium with the wire below, a support and its insulator."""
    k = Kit().prism('alu', [(-0.045, 0.10), (0.045, 0.10), (0.045, 0.088), (0.007, 0.085), (0.007, 0.02), (-0.007, 0.02), (-0.007, 0.085), (-0.045, 0.088)][::-1], 'x', 0, L)
    k.tube('copper', [(0, 0, 0.012), (L, 0, 0.012)], 0.010, 8)
    x = L / 2
    k.lathe('insulator', [(0.03, 0.10), (0.055, 0.12), (0.03, 0.14), (0.055, 0.16), (0.03, 0.18), (0.055, 0.20), (0.03, 0.22)], 16, x, 0)
    k.box('steel-dark', x - 0.03, -0.22, 0.22, x + 0.03, 0.22, 0.27)
    for y in (-0.19, 0.19): k.tube('steel-dark', [(x, y, 0.27), (x, y, 1.30)], 0.012, 8)
    return k


def cable_shelf(L=4.0, side=1):
    """Three brackets high, cables lying in them. The wall is at y = 0, the track on -side."""
    k = Kit(); s = -side
    for lvl, count in ((0.0, 4), (0.28, 3), (0.56, 4)):
        for x in (0.5, 2.5):
            k.box('steel-dark', x - 0.02, min(0, s * 0.30), lvl - 0.03, x + 0.02, max(0, s * 0.30), lvl)
        for i in range(count):
            r = 0.022 + 0.008 * ((i + count) % 2); y = s * (0.05 + i * 0.065)
            k.tube(('cable', 'cable-b')[(i + int(lvl * 10)) % 3 == 0], [(0, y, lvl + r), (L / 4, y, lvl + r - 0.004), (L / 2, y, lvl + r), (L * .75, y, lvl + r - 0.004), (L, y, lvl + r)], r, 8, caps=False)
    for x in (0.5, 2.5): k.box('steel-dark', x - 0.025, min(0, s * 0.012), -0.10, x + 0.025, max(0, s * 0.012), 0.70)
    return k


# ── Signs ─────────────────────────────────────────────────────────────────────


def board(W, H, face, draw, hang=0.0, both=True, lit=0.09):
    """A flat lit box with a frame. `draw(k, y, side)` puts what is on it: x runs as it is read."""
    k = Kit(); d = lit / 2
    k.soft('steel-dark', -W / 2 - 0.015, -d + 0.006, -H / 2 - 0.015, W / 2 + 0.015, d - 0.006, H / 2 + 0.015, 0.01, 'x')
    for s, f in ((-1, '-y'), (1, '+y')) if both else ((-1, '-y'),):
        k.box(face, -W / 2, min(s * d, s * (d - 0.01)), -H / 2, W / 2, max(s * d, s * (d - 0.01)), H / 2)
        draw(k, s * (d + 0.0015), f, (lambda x, s=s: x if s < 0 else -x))
    for q in (-1, 1) if hang else ():
        k.tube('steel-dark', [(q * W * 0.36, 0, H / 2 + 0.01), (q * W * 0.36, 0, H / 2 + hang)], 0.013, 10)
        k.lathe('steel-dark', [(0.045, H / 2 + hang - 0.012), (0.045, H / 2 + hang)], 16, q * W * 0.36, 0)
    return k


def picture(W=2.4, H=1.5, n=0):
    """An advertising frame with nothing to sell: hills in four colours."""
    k = Kit().soft('steel-dark', -W / 2 - 0.05, -0.05, -H / 2 - 0.05, W / 2 + 0.05, 0.0, H / 2 + 0.05, 0.012, 'y')
    y = -0.052
    pal = [f'art-{(n + i) % 6 + 1}' for i in range(4)]
    k.quad(pal[0], (-W / 2, y, -H / 2), (W / 2, y, -H / 2), (W / 2, y, H / 2), (-W / 2, y, H / 2))
    disc(k, pal[3], W * (0.22 if n % 2 else -0.2), y - .001, H * 0.2, H * 0.13, 32)
    for j, (base, amp, c) in enumerate(((0.02, 0.10, pal[1]), (-0.18, 0.13, pal[2]))):
        m = 24
        f = lambda t: H * (base + amp * math.sin(t * 5.1 + n * 1.7 + j * 2) * 0.6 + amp * math.sin(t * 2.3 + j + n) * 0.6)
        for i in range(m):
            a, b = i / m, (i + 1) / m
            k.quad(c, (-W / 2 + W * a, y - .002 - j * .001, -H / 2), (-W / 2 + W * b, y - .002 - j * .001, -H / 2), (-W / 2 + W * b, y - .002 - j * .001, f(b)), (-W / 2 + W * a, y - .002 - j * .001, f(a)))
    return k
