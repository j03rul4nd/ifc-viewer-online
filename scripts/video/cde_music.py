# Music for the CDE explainers (scripts/video/cde.ts), synthesised like the product films' scores.
# One calm, confident cue in D major at 96 bpm: a pad and a bass under the whole film, a felt piano
# motif that comes back at every chapter, a pulse that grows chapter by chapter, and a short logo
# figure on the end card. Each chapter starts on a soft hit, so the cut and the music agree.
#
#   python3 scripts/video/cde_music.py <cues.json> <out.wav>
#
# cues.json is written by `npm run video -- --set cde`: {"duration": s, "starts": [s, ...]}, one start
# per part (opening card, chapters, end card). The synth kit is launch-film/scripts/sonido.py
# (outside this repo); set SONIDO to its folder if it is elsewhere.
import json, os, sys
sys.path.insert(0, os.environ.get('SONIDO', os.path.join(os.path.dirname(__file__), '../../../launch-film/scripts')))
import numpy as np
from sonido import *

BPM = 96
# Two bars per chord: D, Bm, G, A, then D, F#m, G, A over and over.
LOOP = [('D2', 'A2 F#3 A3 E4'), ('B1', 'F#2 D3 A3 C#4'), ('G1', 'D3 B3 D4 F#4'), ('A1', 'E3 G3 C#4 E4'),
        ('D2', 'A2 F#3 A3 E4'), ('F#1', 'C#3 A3 C#4 E4'), ('G1', 'D3 B3 D4 F#4'), ('A1', 'E3 A3 C#4 E4')]
MOTIF = ((0, 'F#5'), (1, 'E5'), (1.5, 'D5'), (2.5, 'A4'), (4, 'B4'), (5, 'A4'))


def score(cues):
    dur, starts = cues['duration'], cues['starts']
    chapters, end = starts[1:-1], starts[-1]
    beats = int(dur * BPM / 60) + 8
    chords = [(q, *LOOP[(q // 4) % len(LOOP)]) for q in range(0, beats, 4)]
    # The end card lands on D, whatever chord was playing.
    p = Pista(dur + 2.2, BPM, Tono('D', 'mayor'), chords, sem=19)
    b = p.b
    for i, (q, r, c) in enumerate(p.acordes):
        if q >= end: break
        d = min(b(4), end - q)
        p.pon('colchon', colchon(c, d + 1.4, brillo=900 + 120 * min(i, 8), apertura=1.2, a=.9 if i else 1.8, r=1.6), max(0, q - .15), envios={'amplia': -5})
        p.pon('bajo', bajo(r, d * .95, r=.4, armonicos=.45), q)
    # The motif: on the opening card and at the start of every chapter.
    rng = np.random.default_rng(3)
    for k, t0 in enumerate([starts[0] + .6] + [c + .35 for c in chapters]):
        g = -3 if k == 0 else -5
        for q, n in MOTIF:
            t = t0 + b(q) + float(rng.normal(0, .006))
            if t < end - .3: p.pon('tema', fieltro(n, 3.2, .5), t, g, envios={'placa': -7, 'amplia': -8})
    # A pulse from the first chapter, louder in each one; a soft kick from the second.
    for k, (a, z) in enumerate(zip(chapters, chapters[1:] + [end])):
        n = int((z - a) / b(.5))
        for i in range(n):
            t = a + i * b(.5); c = sorted(p.notas_en(t))
            p.pon('pulso', pulso(c[(0, 2, 1, 3)[i % 4]], brillo=550 + 60 * k), t, -2 - (3 if i % 2 else 0) + 1.2 * k, (-.4, .4)[i % 2], {'placa': -11})
        if k >= 1:
            for i in range(int((z - a) / b(1))):
                t = a + i * b(1); p.pon('ritmo', bombo(p.acorde_en(t + 1e-3)[1]), t, -5 if i % 4 else -3)
    p.pon('nube', granos(cristal('A4', 3), min(6, chapters[0] if chapters else 6), 14, transpone=(0, 0, -12, 7)), 0, envios={'amplia': -2})
    p.pon('sala', ambiente(dur + 2.2, 600, .8), 0)
    ev = [dict(t=c, s='golpe', nota='D1', db=-14, fuerza=.45, envios={'amplia': -9}) for c in chapters]
    ev += [dict(t=c + .02, s='encaje', nota='5', db=-20, pan=-.3, envios={'placa': -9}) for c in chapters]
    ev += [dict(t=end, s='golpe', nota='D1', db=-10, fuerza=.65, envios={'amplia': -7}),
           dict(t=end + .25, s='logo', notas=['F#4', 'A4', 'D5'], raiz='D2', paso=b(.25), dur=3.0, db=-7, envios={'placa': -9, 'amplia': -7})]
    p.eventos(ev)
    arc = [(0, -6), (chapters[0] if chapters else 2, -2)] + [(c, -2 + .5 * k) for k, c in enumerate(chapters[1:], 1)] + [(end - .5, 0), (end, 1), (dur + 2.2, 0)]
    x, _ = p.mezcla({'colchon': -22, 'bajo': -26, 'tema': -17.5, 'pulso': -30, 'ritmo': -29, 'nube': -33, 'sala': -44, 'fx': -21}, -17, [(end - .3, end - .01, -9)], agache=3.0, bombeo=1.5, arco=arc, ancho=1.1, brillo=2.3)
    return x


if __name__ == '__main__':
    cues = json.load(open(sys.argv[1]))
    x = score(cues)[:int(cues['duration'] * SR)]
    n = int(.8 * SR); x[-n:] *= np.linspace(1, 0, n)[:, None] ** 1.4
    guarda(sys.argv[2], x)
    print(sys.argv[2], round(len(x) / SR, 1), 's', mide(x)['lufs'], 'LUFS')
