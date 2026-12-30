"""A made-up scan of the ground floor of fixtures/build-timeline/job, for looking at the page: python3 make-scan.py <out.xyz>
Of the 6 columns and 4 walls of the structure there, 8 stand; the wall "Muro 2" is not there and its floor is seen;
around the column "Pilar 0.2" nothing was scanned. Turned 30 degrees, moved 100 and 50 m, and 20 m higher."""
import math, sys
P = [((k % 3) * 5.8 + .1, (k // 3) * 7.5 + .1, .3, .3) for k in range(6)]
M = [(5 + (k % 2) * 2, 3 + (k // 2) * 2, .2, 2) if k < 2 else (5, 3 + (k - 2) * 2, 2.2, .2) for k in range(4)]
STAND = [b for i, b in enumerate(P) if i != 2] + [b for i, b in enumerate(M) if i != 2]
blind = lambda x, y: x > 10 and y < 2.2
inside = lambda x, y: any(a <= x <= a + w and b <= y <= b + h for a, b, w, h in STAND)
c, s = math.cos(math.radians(30)), math.sin(math.radians(30)); n = 0
with open(sys.argv[1], 'w') as f:
    def put(x, y, z):
        global n; n += 1; f.write(f'{x * c - y * s + 100:.3f} {x * s + y * c + 50:.3f} {z + 20:.3f}\n')
    for i in range(0, 1200, 4):
        for j in range(0, 800, 4):
            x, y = i / 100, j / 100
            if not blind(x, y) and not inside(x, y): put(x, y, .25)
    for a, b, w, h in STAND:
        for k in range(0, 270, 3):
            for i in range(0, int(w * 100) + 1, 2): put(a + i / 100, b, .25 + k / 100); put(a + i / 100, b + h, .25 + k / 100)
            for i in range(0, int(h * 100) + 1, 2): put(a, b + i / 100, .25 + k / 100); put(a + w, b + i / 100, .25 + k / 100)
print(n, 'points')
