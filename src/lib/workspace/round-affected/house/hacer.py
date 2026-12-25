#!/usr/bin/env python3
"""Hace la casa de prueba "casa-muro": los IFC y esperado.json.

Solo biblioteca estandar. Dos ejecuciones dan los mismos bytes.
Lo esperado sale de las coordenadas de este fichero (sumas y restas), no de abrir los IFC.
Uso: python3 hacer.py [carpeta de salida]   (por defecto, la de este fichero)
"""
import hashlib
import json
import math
import os
import sys

SALIDA = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__))
PASO = 0.20  # lo que se desliza el Muro del pasillo, en x, a lo largo de si mismo
FECHA = '2026-12-24T12:00:00'

# --------------------------------------------------------------------------
# COORDENADAS (metros)
# --------------------------------------------------------------------------
# Muro: nombre, planta, esquina de arranque (x, y), direccion en grados, largo, grueso, alto,
#       huecos [(nombre, centro a lo largo, z del centro, ancho, alto)]
# El grueso crece hacia la izquierda de la direccion del muro.
PASILLO = 'Muro del pasillo'
P_X0, P_Y0, P_LARGO, P_GRUESO, P_ALTO = 2.0, 4.0, 8.0, 0.20, 2.60
HUECOS_PASILLO = [  # aqui el centro va en x del edificio, en la version 1
    ('Hueco 01 del pasillo', 2.80, 2.30, 0.24, 0.24),
    ('Hueco 02 del pasillo', 3.40, 2.30, 0.24, 0.24),
    ('Hueco 03 del pasillo', 4.00, 2.30, 0.24, 0.24),
    ('Hueco 04 del pasillo', 4.60, 2.30, 0.24, 0.24),
    ('Hueco 05 del pasillo', 5.30, 2.30, 0.36, 0.24),
    ('Hueco 06 grande del pasillo', 6.20, 2.30, 0.60, 0.30),
    ('Hueco 07 grande del pasillo', 7.20, 2.30, 0.60, 0.30),
    ('Hueco 08 del pasillo', 8.30, 2.30, 0.24, 0.24),
    ('Hueco 09 del pasillo', 8.90, 2.30, 0.24, 0.24),
    ('Hueco 10 del pasillo sin tubo', 6.20, 1.20, 0.40, 0.40),
]
PB, P1 = 'Planta baja', 'Planta primera'
COTA = {PB: 0.0, P1: 3.0}

MUROS = [
    # clave, nombre, planta, x, y, grados, largo, grueso, alto, huecos
    ('sur', 'Muro sur', PB, 0.0, 0.0, 0, 14.0, 0.25, 2.80, [('Hueco del muro sur', 1.00, 0.50, 0.24, 0.24)]),
    ('norte', 'Muro norte', PB, 0.0, 9.75, 0, 14.0, 0.25, 2.80, [('Hueco del muro norte sin tubo', 12.00, 1.50, 0.30, 0.30)]),
    ('oeste', 'Muro oeste', PB, 0.25, 0.25, 90, 9.5, 0.25, 2.80, []),
    ('este', 'Muro este', PB, 14.0, 0.25, 90, 9.5, 0.25, 2.80, []),
    ('pasillo', PASILLO, PB, P_X0, P_Y0, 0, P_LARGO, P_GRUESO, P_ALTO,
     [(n, round(x - P_X0, 6), z, a, h) for n, x, z, a, h in HUECOS_PASILLO]),
    ('cocina', 'Muro de la cocina', PB, 3.2, 1.0, 90, 2.0, 0.20, 2.60, []),
    ('trastero', 'Muro del trastero', PB, 6.2, 1.0, 90, 2.0, 0.20, 2.60, []),
    ('bano', 'Muro del baño', PB, 9.2, 1.0, 90, 2.0, 0.20, 2.60, [('Hueco del muro del baño', 0.50, 1.20, 0.24, 0.24)]),
    ('armario', 'Muro del armario', PB, 1.0, 5.6, 0, 2.0, 0.20, 2.60, []),
    ('girado', 'Muro girado 30 grados', PB, 11.2, 1.5, 30, 2.4, 0.20, 2.60, [('Hueco del muro girado', 1.20, 1.20, 0.24, 0.24)]),
    ('dormitorio', 'Muro del dormitorio', P1, 3.0, 7.5, 0, 6.0, 0.20, 2.60, [('Hueco del muro del dormitorio', 2.00, 4.20, 0.24, 0.24)]),
]
LOSA_BAJA, LOSA_ALTA = 'Losa de planta baja', 'Losa de planta primera'
LOSAS = [  # clave, nombre, planta, x0, y0, x1, y1, z0, z1, tipo
    ('losa-baja', LOSA_BAJA, PB, 0.0, 0.0, 14.0, 10.0, -0.20, 0.0, 'BASESLAB'),
    ('losa-alta', LOSA_ALTA, P1, 0.0, 6.5, 14.0, 10.0, 2.80, 3.0, 'FLOOR'),
]

PILARES = [  # nombre, x0, y0, z1 (0,25 x 0,25 desde z=0)
    ('Pilar 01 lejos (viga 01)', 1.50, 1.875, 2.60),
    ('Pilar 02 lejos (viga 01)', 4.55, 1.875, 2.60),
    ('Pilar 03 lejos (viga 02)', 5.20, 1.875, 2.60),
    ('Pilar 04 lejos (viga 02)', 6.95, 1.875, 2.60),
    ('Pilar 05 lejos (viga 03)', 8.20, 1.875, 2.60),
    ('Pilar 06 lejos (viga 03)', 9.95, 1.875, 2.60),
    ('Pilar 07 cerca del pasillo sin tocarlo (viga 05)', 1.75, 3.60, 2.00),
    ('Pilar 08 cerca del pasillo sin tocarlo (viga 05)', 1.75, 4.35, 2.00),
    ('Pilar 09 lejos (viga 06)', 3.00, 8.00, 2.55),
    ('Pilar 10 lejos (viga 06)', 10.75, 8.00, 2.55),
]
V = {  # nombre, eje, x0, y0, z0, x1, y1, z1
    1: ('Viga 01 apoya en un muro que no cambia', 'x', 1.50, 1.90, 2.60, 4.80, 2.10, 2.85),
    2: ('Viga 02 apoya en el muro que se borra', 'x', 5.20, 1.90, 2.60, 7.20, 2.10, 2.85),
    3: ('Viga 03 apoya en el muro que se vuelve a dibujar', 'x', 8.20, 1.90, 2.60, 10.20, 2.10, 2.85),
    4: ('Viga 04 apoya en dos muros y uno se va', 'y', 1.85, 3.90, 2.60, 2.10, 5.90, 2.85),
    5: ('Viga 05 tocaba la punta del muro del pasillo', 'y', 1.75, 3.60, 2.00, 2.00, 4.60, 2.25),
    6: ('Viga 06 sostiene la losa y no cambia', 'x', 3.00, 8.00, 2.55, 11.00, 8.25, 2.80),
}
A30 = math.radians(30)
_g = lambda a, b: (11.2 + a * math.cos(A30) - b * math.sin(A30), 1.5 + a * math.sin(A30) + b * math.cos(A30))
T = {  # nombre, planta, inicio (x,y,z), fin (x,y,z), radio
    1: ('Tubo 01 pierde su hueco', PB, (2.80, 3.4, 2.30), (2.80, 4.8, 2.30), 0.050),
    2: ('Tubo 02 pierde su hueco', PB, (3.40, 3.4, 2.30), (3.40, 4.8, 2.30), 0.040),
    3: ('Tubo 03 pierde su hueco', PB, (4.00, 3.4, 2.30), (4.00, 4.8, 2.30), 0.055),
    4: ('Tubo 04 pierde su hueco', PB, (4.60, 3.4, 2.30), (4.60, 4.8, 2.30), 0.050),
    5: ('Tubo 05 pierde su hueco solo en parte', PB, (5.30, 3.4, 2.30), (5.30, 4.8, 2.30), 0.060),
    6: ('Tubo 06 pasa por un hueco grande antes y ahora', PB, (6.30, 3.4, 2.30), (6.30, 4.8, 2.30), 0.050),
    7: ('Tubo 07 comparte un hueco grande antes y ahora', PB, (7.24, 3.4, 2.30), (7.24, 4.8, 2.30), 0.025),
    8: ('Tubo 08 comparte un hueco grande antes y ahora', PB, (7.36, 3.4, 2.30), (7.36, 4.8, 2.30), 0.025),
    9: ('Tubo 09 cruza el muro sin hueco antes y ahora', PB, (3.40, 3.4, 1.20), (3.40, 4.8, 1.20), 0.050),
    10: ('Tubo 10 cruza el muro sin hueco antes y ahora', PB, (5.00, 3.4, 1.20), (5.00, 4.8, 1.20), 0.040),
    11: ('Tubo 11 cruzaba el muro y ahora tiene hueco', PB, (8.50, 3.4, 2.30), (8.50, 4.8, 2.30), 0.050),
    12: ('Tubo 12 cruzaba el muro y ahora tiene hueco', PB, (9.10, 3.4, 2.30), (9.10, 4.8, 2.30), 0.040),
    13: ('Tubo 13 pasaba junto a la punta y ahora la cruza', PB, (10.16, 3.4, 2.30), (10.16, 4.8, 2.30), 0.060),
    14: ('Tubo 14 vertical junto a la punta y ahora dentro', PB, (10.14, 4.1, 0.30), (10.14, 4.1, 1.90), 0.040),
    15: ('Tubo 15 vertical tocaba la punta y se queda suelto', PB, (1.95, 4.1, 0.30), (1.95, 4.1, 1.70), 0.050),
    16: ('Tubo 16 vertical tocaba el muro que se borra', PB, (6.25, 1.4, 0.30), (6.25, 1.4, 2.30), 0.050),
    17: ('Tubo 17 pasa por el hueco del muro que se vuelve a dibujar', PB, (8.40, 1.5, 1.20), (9.80, 1.5, 1.20), 0.050),
    18: ('Tubo 18 pegado a la cara del pasillo antes y ahora', PB, (4.00, 4.23, 0.60), (7.00, 4.23, 0.60), 0.030),
    19: ('Tubo 19 pasa por el hueco del muro girado', PB, (*_g(1.2, -0.5), 1.20), (*_g(1.2, 0.7), 1.20), 0.050),
    20: ('Tubo 20 pasa por el hueco del muro sur', PB, (1.00, -0.5, 0.50), (1.00, 0.9, 0.50), 0.050),
    21: ('Tubo 21 lejos de todo', PB, (4.00, 7.0, 1.50), (9.00, 7.0, 1.50), 0.050),
    22: ('Tubo 22 pasa por el hueco del muro del dormitorio', P1, (5.00, 7.0, 4.20), (5.00, 8.2, 4.20), 0.050),
    23: ('Tubo 23 lejos de todo en planta primera', P1, (4.00, 8.8, 3.50), (9.00, 8.8, 3.50), 0.050),
}

# --------------------------------------------------------------------------
# IFC
# --------------------------------------------------------------------------
ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'


def guid(clave):
    n = int.from_bytes(hashlib.md5(('casa-muro/' + clave).encode()).digest(), 'big')
    s = ''
    for _ in range(22):
        s = ABC[n & 63] + s
        n >>= 6
    return s


def num(v):
    s = f'{round(v, 12) + 0.0:.12f}'.rstrip('0')
    return s if s != '-0.' else '0.'


def txt(s):
    return "'" + ''.join(c if ord(c) < 128 else f'\\X2\\{ord(c):04X}\\X0\\' for c in s).replace("'", "''") + "'"


class Ifc:
    def __init__(self, disc):
        self.disc, self.lin = disc, []
        self.dentro = {PB: [], P1: []}

    def e(self, texto):
        self.lin.append(texto)
        return f'#{len(self.lin)}'

    def pt(self, *c):
        return self.e(f"IFCCARTESIANPOINT(({','.join(map(num, c))}))")

    def dr(self, *c):
        return self.e(f"IFCDIRECTION(({','.join(map(num, c))}))")

    def ejes(self, o, z=None, x=None):
        p = self.pt(*o)
        zz, xx = (self.dr(*z), self.dr(*x)) if z else ('$', '$')
        return self.e(f'IFCAXIS2PLACEMENT3D({p},{zz},{xx})')

    def lugar(self, padre, o, z=None, x=None):
        return self.e(f'IFCLOCALPLACEMENT({padre},{self.ejes(o, z, x)})')

    def cabeza(self, corrido=0.0):
        ctx0 = self.ejes((0, 0, 0))
        self.ctx = self.e(f"IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,{ctx0},$)")
        self.cuerpo = self.e(f"IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,{self.ctx},$,.MODEL_VIEW.,$)")
        us = [self.e(f'IFCSIUNIT(*,.{t}.,$,.{u}.)') for t, u in
              (('LENGTHUNIT', 'METRE'), ('AREAUNIT', 'SQUARE_METRE'), ('VOLUMEUNIT', 'CUBIC_METRE'), ('PLANEANGLEUNIT', 'RADIAN'))]
        un = self.e(f"IFCUNITASSIGNMENT(({','.join(us)}))")
        pr = self.e(f"IFCPROJECT('{guid('proyecto')}',$,{txt('Casa del muro')},$,$,$,$,({self.ctx}),{un})")
        ls = self.lugar('$', (corrido, 0, 0))
        si = self.e(f"IFCSITE('{guid('solar')}',$,{txt('Solar')},$,$,{ls},$,$,.ELEMENT.,$,$,$,$,$)")
        lb = self.lugar(ls, (0, 0, 0))
        ed = self.e(f"IFCBUILDING('{guid('edificio')}',$,{txt('Casa del muro')},$,$,{lb},$,$,.ELEMENT.,$,$,$)")
        self.lp, self.pl = {}, {}
        for p in (PB, P1):
            self.lp[p] = self.lugar(lb, (0, 0, COTA[p]))
            self.pl[p] = self.e(f"IFCBUILDINGSTOREY('{guid(self.disc + '/' + p)}',$,{txt(p)},$,$,{self.lp[p]},$,$,.ELEMENT.,{num(COTA[p])})")
        self.junta(pr, [si], 'proyecto')
        self.junta(si, [ed], 'solar')
        self.junta(ed, [self.pl[PB], self.pl[P1]], 'edificio')

    def junta(self, padre, hijos, clave):
        self.e(f"IFCRELAGGREGATES('{guid(self.disc + '/junta/' + clave)}',$,$,$,{padre},({','.join(hijos)}))")

    def forma(self, perfil, centro, largo):
        """Perfil: (ancho, alto) o radio. Extruido 'largo' en la z local."""
        c = self.pt(*centro)
        ej = self.e(f'IFCAXIS2PLACEMENT2D({c},$)')
        if isinstance(perfil, tuple):
            pf = self.e(f'IFCRECTANGLEPROFILEDEF(.AREA.,$,{ej},{num(perfil[0])},{num(perfil[1])})')
        else:
            pf = self.e(f'IFCCIRCLEPROFILEDEF(.AREA.,$,{ej},{num(perfil)})')
        so = self.e(f'IFCEXTRUDEDAREASOLID({pf},{self.ejes((0, 0, 0))},{self.dr(0, 0, 1)},{num(largo)})')
        re = self.e(f"IFCSHAPEREPRESENTATION({self.cuerpo},'Body','SweptSolid',({so}))")
        return self.e(f'IFCPRODUCTDEFINITIONSHAPE($,$,({re}))')

    def cosa(self, clase, clave, nombre, lugar, forma, tipo, planta=None):
        r = self.e(f"{clase}('{guid(self.disc + '/' + clave)}',$,{txt(nombre)},$,$,{lugar},{forma},$,.{tipo}.)")
        if planta:
            self.dentro[planta].append(r)
        return r

    def muro(self, clave, nombre, planta, x, y, grados, largo, grueso, alto, huecos):
        a = math.radians(grados)
        d = {0: (1, 0, 0), 90: (0, 1, 0)}.get(grados, (math.cos(a), math.sin(a), 0))
        lu = self.lugar(self.lp[planta], (x, y, 0), (0, 0, 1), d)
        m = self.cosa('IFCWALL', 'muro/' + clave, nombre, lu, self.forma((largo, grueso), (largo / 2, grueso / 2), alto), 'STANDARD', planta)
        for i, (hn, cx, cz, an, al) in enumerate(huecos, 1):
            lh = self.lugar(lu, (cx, grueso / 2, cz - al / 2 - COTA[planta]))
            h = self.cosa('IFCOPENINGELEMENT', f'hueco/{clave}/{i}', hn, lh, self.forma((an, grueso + 0.10), (0, 0), al), 'OPENING')
            self.e(f"IFCRELVOIDSELEMENT('{guid(f'{self.disc}/vacia/{clave}/{i}')}',$,$,$,{m},{h})")

    def caja(self, clase, clave, nombre, planta, eje, c, tipo):
        x0, y0, z0, x1, y1, z1 = c
        z0, z1 = z0 - COTA[planta], z1 - COTA[planta]
        mx, my, mz = (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2
        if eje == 'x':
            lu, f = self.lugar(self.lp[planta], (x0, my, mz), (1, 0, 0), (0, 1, 0)), ((y1 - y0, z1 - z0), x1 - x0)
        elif eje == 'y':
            lu, f = self.lugar(self.lp[planta], (mx, y0, mz), (0, 1, 0), (-1, 0, 0)), ((x1 - x0, z1 - z0), y1 - y0)
        else:
            lu, f = self.lugar(self.lp[planta], (mx, my, z0), (0, 0, 1), (1, 0, 0)), ((x1 - x0, y1 - y0), z1 - z0)
        self.cosa(clase, clave, nombre, lu, self.forma(f[0], (0, 0), f[1]), tipo, planta)

    def tubo(self, clave, nombre, planta, a, b, r):
        v = [q - p for p, q in zip(a, b)]
        n = math.sqrt(sum(c * c for c in v))
        d = [c / n for c in v]
        x = (1, 0, 0) if abs(d[2]) > 0.5 else (0, 0, 1)
        lu = self.lugar(self.lp[planta], (a[0], a[1], a[2] - COTA[planta]), d, x)
        self.cosa('IFCPIPESEGMENT', clave, nombre, lu, self.forma(r, (0, 0), n), 'RIGIDSEGMENT', planta)

    def guarda(self, fichero):
        for p in (PB, P1):
            if self.dentro[p]:
                self.e(f"IFCRELCONTAINEDINSPATIALSTRUCTURE('{guid(self.disc + '/contiene/' + p)}',$,$,$,({','.join(self.dentro[p])}),{self.pl[p]})")
        s = ["ISO-10303-21;", "HEADER;", "FILE_DESCRIPTION(('ViewDefinition [DesignTransferView_V1.0]'),'2;1');",
             f"FILE_NAME({txt(fichero)},'{FECHA}',(''),(''),'hacer.py','casa-muro','');", "FILE_SCHEMA(('IFC4'));", "ENDSEC;", "DATA;"]
        s += [f'#{i}={t};' for i, t in enumerate(self.lin, 1)] + ["ENDSEC;", "END-ISO-10303-21;", ""]
        with open(os.path.join(SALIDA, fichero), 'w', encoding='ascii', newline='\n') as f:
            f.write('\n'.join(s))


def arquitectura(fichero, version, corrido=0.0):
    m = Ifc('A')
    m.cabeza(corrido)
    for clave, nombre, planta, x0, y0, x1, y1, z0, z1, tipo in LOSAS:
        m.caja('IFCSLAB', clave, nombre, planta, 'z', (x0, y0, z0, x1, y1, z1), tipo)
    rehechos = []
    for w in MUROS:
        w = list(w)
        if version == 2:
            if w[0] == 'trastero':
                continue
            if w[0] == 'bano':      # mismo sitio, otro GlobalId (muro y hueco)
                rehechos.append(['bano-otra-vez'] + w[1:])
                continue
            if w[0] == 'pasillo':
                w[3] += PASO
        m.muro(*w)
    for w in rehechos:
        m.muro(*w)
    m.guarda(fichero)


def estructura(fichero):
    m = Ifc('S')
    m.cabeza()
    for i, (n, x, y, z) in enumerate(PILARES, 1):
        m.caja('IFCCOLUMN', f'pilar/{i}', n, PB, 'z', (x, y, 0.0, x + 0.25, y + 0.25, z), 'COLUMN')
    for i, (n, eje, *c) in V.items():
        m.caja('IFCBEAM', f'viga/{i}', n, PB, eje, c, 'BEAM')
    m.guarda(fichero)


def tubos(fichero):
    m = Ifc('P')
    m.cabeza()
    for i, (n, planta, a, b, r) in T.items():
        m.tubo(f'tubo/{i}', n, planta, a, b, r)
    m.guarda(fichero)


# --------------------------------------------------------------------------
# LO ESPERADO: decidido a mano caso a caso; aqui solo se hacen las sumas
# --------------------------------------------------------------------------
R = lambda v: round(v, 4) + 0.0
C = lambda v: f'{v:.3f}'.replace('.', ',')
PASA, CRUZA, TOCA, LIBRE = 'pasa-por-hueco', 'cruza', 'toca', 'libre'
filas = []


def fila(disc, clave, nombre, caso, antes, ahora, dice, con, cuenta, n_antes, n_ahora, sep=None, sigue=None, hueco=None, nota=None):
    f = {'disciplina': disc, 'guid': guid(disc + '/' + clave), 'nombre': nombre, 'caso': caso, 'antes': antes, 'ahora': ahora,
         'se_dice': dice, 'afectado': dice not in ('igual', 'nada'), 'con': con}
    if sep is not None:
        f['separacion_m'] = R(sep)
    if sigue is not None:
        f['sigue_tocando'] = sigue
    if hueco:
        f['hueco'] = hueco
    f['numeros'] = {'antes': {k: R(v) for k, v in n_antes.items()}, 'ahora': {k: R(v) for k, v in n_ahora.items()}}
    f['cuenta'] = cuenta
    if nota:
        f['nota'] = nota
    filas.append(f)


def tubo(i, *a, **k):
    fila('P', f'tubo/{i}', T[i][0], *a, **k)


def viga(i, *a, **k):
    fila('S', f'viga/{i}', V[i][0], *a, **k)


def esperado():
    H = {n: (x, z, a, h) for n, x, z, a, h in HUECOS_PASILLO}
    nh = [h[0] for h in HUECOS_PASILLO]

    def en_x(i):
        x, r = T[i][2][0], T[i][4]
        return x, r, x - r, x + r

    def holgura(i, h, paso):
        x, r, _, _ = en_x(i)
        hx, hz, a, al = H[h]
        return min(a / 2 - abs(x - hx - paso) - r, al / 2 - abs(T[i][2][2] - hz) - r)

    # 1. pasaban por su hueco; el hueco se corre 0,20 y el tubo queda en lo macizo
    for i in (1, 2, 3, 4, 5):
        h = nh[i - 1]
        x, r, a, b = en_x(i)
        hx, _, an, _ = H[h]
        i0, f0 = hx - an / 2, hx + an / 2
        mete = min(b, i0 + PASO) - a
        g = holgura(i, h, 0)
        tubo(i, 1, PASA, CRUZA, 'ya-no-pasa-por-su-hueco', [PASILLO],
             f'tubo x {C(a)} a {C(b)}; hueco antes {C(i0)} a {C(f0)} (sobran {C(g)}); hueco ahora {C(i0 + PASO)} a {C(f0 + PASO)}: '
             f'quedan {C(mete)} de tubo en lo macizo', {'holgura_m': g}, {'mete_m': mete}, hueco=h)
    # 2. huecos grandes
    for i, h in ((6, nh[5]), (7, nh[6]), (8, nh[6])):
        _, _, a, b = en_x(i)
        hx, _, an, _ = H[h]
        i0, f0 = hx - an / 2, hx + an / 2
        g0, g1 = holgura(i, h, 0), holgura(i, h, PASO)
        tubo(i, 2, PASA, PASA, 'igual', [PASILLO],
             f'tubo x {C(a)} a {C(b)}; hueco antes {C(i0)} a {C(f0)}, ahora {C(i0 + PASO)} a {C(f0 + PASO)}; '
             f'hasta el borde mas cercano, contando arriba y abajo, sobran {C(g0)} antes y {C(g1)} ahora',
             {'holgura_m': g0}, {'holgura_m': g1}, hueco=h)
    # 3. ya cruzaban sin hueco y siguen cruzando
    for i in (9, 10):
        _, r, a, b = en_x(i)
        tubo(i, 3, CRUZA, CRUZA, 'igual', [PASILLO],
             f'tubo x {C(a)} a {C(b)} a z 1,200; muro x 2,000 a 10,000 y luego 2,200 a 10,200; ningun hueco le pilla: {C(2 * r)} dentro las dos veces',
             {'mete_m': 2 * r}, {'mete_m': 2 * r})
    # 4. cruzaban y ahora el hueco cae justo encima
    for i, h in ((11, nh[7]), (12, nh[8])):
        _, r, a, b = en_x(i)
        hx, _, an, _ = H[h]
        i0, f0 = hx - an / 2, hx + an / 2
        g = holgura(i, h, PASO)
        tubo(i, 4, CRUZA, PASA, 'arreglado', [PASILLO],
             f'tubo x {C(a)} a {C(b)}; hueco antes {C(i0)} a {C(f0)} (tubo entero en lo macizo, {C(2 * r)}); hueco ahora {C(i0 + PASO)} a {C(f0 + PASO)} (sobran {C(g)})',
             {'mete_m': 2 * r}, {'holgura_m': g}, hueco=h)
    # 5. al lado de la punta (x = 10) y ahora dentro (x = 10,2)
    fin = P_X0 + P_LARGO
    for i in (13, 14):
        _, r, a, b = en_x(i)
        mete = min(b, fin + PASO) - a
        tubo(i, 5, LIBRE, CRUZA, 'ahora-lo-cruza', [PASILLO],
             f'tubo x {C(a)} a {C(b)}; el muro acababa en {C(fin)} (a {C(a - fin)}) y ahora en {C(fin + PASO)}: {C(mete)} dentro',
             {'distancia_m': a - fin}, {'mete_m': mete})
    # 6. tocaban la punta de arranque (x = 2) que se va a 2,2
    _, _, _, b = en_x(15)
    tubo(15, 6, TOCA, LIBRE, 'se-ha-separado', [PASILLO],
         f'el tubo acaba en x {C(b)}; el muro empezaba en {C(P_X0)} (0) y ahora en {C(P_X0 + PASO)}: {C(P_X0 + PASO - b)}',
         {'distancia_m': P_X0 - b}, {'distancia_m': P_X0 + PASO - b}, sep=P_X0 + PASO - b, sigue=[])
    b = V[5][5]
    viga(5, 6, TOCA, LIBRE, 'se-ha-separado', [PASILLO],
         f'la viga acaba en x {C(b)}; el muro empezaba en {C(P_X0)} (0) y ahora en {C(P_X0 + PASO)}: {C(P_X0 + PASO - b)}',
         {'distancia_m': P_X0 - b}, {'distancia_m': P_X0 + PASO - b}, sep=P_X0 + PASO - b, sigue=[],
         nota='toca de lado, no apoya encima; se apoya en los pilares 07 y 08')
    # 7. lo que tenian ya no esta
    viga(2, 7, TOCA, LIBRE, 'ya-no-esta-lo-que-tenia', ['Muro del trastero'],
         f'viga desde z {C(V[2][4])} sobre muro hasta z 2,600 (0); el muro no esta en v2; lo mas cercano es el Muro sur, y {C(V[2][3])} - 0,250 = {C(V[2][3] - 0.25)}',
         {'distancia_m': V[2][4] - 2.60}, {'distancia_m': V[2][3] - 0.25}, sigue=[])
    tubo(16, 7, TOCA, LIBRE, 'ya-no-esta-lo-que-tenia', ['Muro del trastero'],
         f'tubo x desde {C(T[16][2][0] - T[16][4])} contra la cara del muro en 6,200 (0); el muro no esta en v2; lo mas cercano es la losa de abajo, {C(T[16][2][2])}',
         {'distancia_m': T[16][2][0] - T[16][4] - 6.20}, {'distancia_m': T[16][2][2]}, sigue=[])
    # 8. borrado y dibujado otra vez en el mismo sitio
    viga(3, 8, TOCA, TOCA, 'igual', ['Muro del baño'],
         f'viga desde z {C(V[3][4])}, muro hasta z 2,600 antes y ahora (0 y 0); solo cambia el GlobalId del muro',
         {'distancia_m': 0}, {'distancia_m': V[3][4] - 2.60}, nota='donde se tocaban hay otro muro igual: no afectada')
    g = 0.12 - T[17][4]
    tubo(17, 8, PASA, PASA, 'igual', ['Muro del baño'],
         f'hueco y 1,380 a 1,620, tubo y {C(1.5 - 0.05)} a {C(1.5 + 0.05)}: sobran {C(g)} antes y ahora; solo cambian los GlobalId del muro y del hueco',
         {'holgura_m': g}, {'holgura_m': g}, hueco='Hueco del muro del baño')
    # 9. dos apoyos y uno se va: afectada, aunque siga tocando el otro
    s = P_X0 + PASO - V[4][5]
    viga(4, 9, TOCA, TOCA, 'se-ha-separado', [PASILLO],
         f'viga x {C(V[4][2])} a {C(V[4][5])}; sobre el pasillo (desde {C(P_X0)}) pisaba {C(V[4][5] - P_X0)}; ahora el muro empieza en {C(P_X0 + PASO)}: '
         f'separados {C(s)}; sobre el Muro del armario sigue a 0',
         {'distancia_m': 0}, {'distancia_m': 0}, sep=s, sigue=['Muro del armario'],
         nota='pierde uno de sus dos apoyos: afectada. "ahora" dice toca y 0 por el Muro del armario; con el pasillo cuenta separacion_m')
    # 12. contacto que se conserva aunque el muro se mueva
    tubo(18, 12, TOCA, TOCA, 'igual', [PASILLO],
         f'tubo y desde {C(4.23 - 0.03)} contra la cara y 4,200 (0); el muro se desliza por esa misma cara y sigue detras (tubo x 4,000 a 7,000, muro 2,200 a 10,200)',
         {'distancia_m': 0}, {'distancia_m': 0})
    # 10. nada que decir (y 13, el muro girado)
    for i, (n, x, y, z) in enumerate(PILARES, 1):
        fila('S', f'pilar/{i}', n, 10, TOCA, TOCA, 'nada', [LOSA_BAJA], 'pilar desde z 0,000 sobre la losa hasta z 0,000: 0 antes y ahora; la losa no cambia',
             {'distancia_m': 0}, {'distancia_m': 0})
    viga(1, 10, TOCA, TOCA, 'nada', ['Muro de la cocina'], 'viga desde z 2,600 sobre muro hasta z 2,600: 0 antes y ahora; el muro no cambia',
         {'distancia_m': 0}, {'distancia_m': 0})
    viga(6, 10, TOCA, TOCA, 'nada', [LOSA_ALTA], 'viga hasta z 2,800 bajo losa desde z 2,800: 0 antes y ahora; la losa no cambia',
         {'distancia_m': 0}, {'distancia_m': 0})
    for i, m, h in ((19, 'Muro girado 30 grados', 'Hueco del muro girado'), (20, 'Muro sur', 'Hueco del muro sur'),
                    (22, 'Muro del dormitorio', 'Hueco del muro del dormitorio')):
        g = 0.12 - T[i][4]
        tubo(i, 13 if i == 19 else 10, PASA, PASA, 'nada', [m], f'tubo centrado en un hueco de 0,240: 0,120 - {C(T[i][4])} = {C(g)} antes y ahora; el muro no cambia',
             {'holgura_m': g}, {'holgura_m': g}, hueco=h)
    d = 2.80 - T[21][2][2] - T[21][4]
    tubo(21, 10, LIBRE, LIBRE, 'nada', [], f'lo mas cercano es la losa de arriba: 2,800 - 1,550 = {C(d)}', {'distancia_m': d}, {'distancia_m': d})
    d = T[23][2][2] - T[23][4] - 3.0
    tubo(23, 10, LIBRE, LIBRE, 'nada', [], f'lo mas cercano es la losa de abajo: 3,450 - 3,000 = {C(d)}', {'distancia_m': d}, {'distancia_m': d})

    filas.sort(key=lambda f: (f['disciplina'], f['nombre']))
    cuenta = lambda k: {v: sum(1 for f in filas if f[k] == v) for v in sorted({f[k] for f in filas})}
    g = lambda c: guid('A/' + c)
    sin = [{'guid': g('hueco/pasillo/10'), 'nombre': nh[9], 'muro': PASILLO, 'motivo': 'nunca-tuvo-tubo'},
           {'guid': g('hueco/norte/1'), 'nombre': 'Hueco del muro norte sin tubo', 'muro': 'Muro norte', 'motivo': 'nunca-tuvo-tubo'}]
    sin += [{'guid': g(f'hueco/pasillo/{i}'), 'nombre': nh[i - 1], 'muro': PASILLO, 'motivo': 'su-tubo-se-ha-quedado-fuera'} for i in range(1, 6)]
    igual = [w for w in MUROS if w[0] not in ('pasillo', 'trastero', 'bano')]
    return {
        'tolerancias': {
            'cruce_m': 0.01, 'contacto_m': 0.02, 'margen_minimo_m': 0.03,
            'explicacion': 'Se cruza si entra mas de 0,01 en lo macizo; se toca si esta a 0,02 o menos. Todo hueco libre o distancia es de 0,05 o mas y todo lo que '
                           'entra es de 0,04 o mas. Los contactos son de 0 justo: es lo unico que no puede estar a 0,03 de los limites.',
            'cilindros': 'Las cuentas usan el circulo exacto; un cilindro hecho de triangulos puede quedar un poco mas delgado (unos 2 mm con 12 lados y radio 0,05).'},
        'regla_de_contacto': 'Se dice cuando lo que tocaba esta ahora a mas de 0,02 o ya no esta, y ningun otro elemento de arquitectura ocupa el sitio donde se tocaban. '
                             'Da igual que siga tocando otra cosa en otro sitio: eso va en sigue_tocando.',
        'palabras': {
            'antes_y_ahora': {PASA: 'atraviesa el muro por un hueco sin tocar', CRUZA: 'entra en lo macizo', TOCA: 'a 0 de algo de arquitectura', LIBRE: 'ni toca ni cruza'},
            'numeros': {'holgura_m': 'lo que sobra entre el tubo y el borde mas cercano del hueco', 'mete_m': 'cuanto tubo hay en lo macizo, medido a lo largo del muro por el centro del tubo',
                        'distancia_m': 'distancia a lo mas cercano de la arquitectura (0 si toca)'},
            'sigue_tocando': 'elementos de arquitectura que todavia toca (lista vacia si ninguno); va en todos los se-ha-separado y ya-no-esta-lo-que-tenia',
            'igual': 'tenia que ver con un muro que ha cambiado, pero sigue como estaba: no afectado',
            'nada': 'solo tiene que ver con cosas que no cambian, o con nada: no afectado'},
        'arquitectura_v1_a_v2': {
            'movidos': [{'guid': g('muro/pasillo'), 'nombre': PASILLO, 'mueve_m': [PASO, 0.0, 0.0], 'huecos_que_van_con_el': 10}],
            'borrados': [{'guid': g('muro/trastero'), 'nombre': 'Muro del trastero'}],
            'dibujados_otra_vez': [{'guid_v1': g('muro/bano'), 'guid_v2': g('muro/bano-otra-vez'), 'nombre': 'Muro del baño',
                                    'hueco_guid_v1': g('hueco/bano/1'), 'hueco_guid_v2': g('hueco/bano-otra-vez/1')}],
            'sin_cambios': [n[1] for n in LOSAS] + [w[1] for w in igual]},
        'v1_a_v2': filas,
        'huecos_sin_usar_en_v2': sin,
        'v2_a_desplazado': {
            'fichero': 'NAVE-IVO-ZZ-XX-M3-A-0001-P03-desplazado.ifc', 'todo_se_mueve_igual': True, 'mueve_m': [PASO, 0.0, 0.0],
            'muros_y_losas': 12, 'huecos': 15, 'cambian_entre_si': 0, 'guids': 'los mismos que en P02',
            'nota': 'El desplazamiento esta en la posicion del IfcSite. Los tubos y la estructura no llevan este desplazamiento.'},
        'recuentos': {'elementos': len(filas), 'por_disciplina': cuenta('disciplina'), 'por_se_dice': cuenta('se_dice'),
                      'afectados': sum(f['afectado'] for f in filas), 'no_afectados': sum(not f['afectado'] for f in filas),
                      'por_caso': {str(k): v for k, v in cuenta('caso').items()},
                      'huecos_en_v1': 15, 'huecos_en_v2': 15, 'huecos_sin_usar_en_v2': len(sin), 'huecos_sin_usar_en_v2_que_nunca_tuvieron_tubo': 2,
                      'muros_y_losas_en_v1': 13, 'muros_y_losas_en_v2': 12},
    }


if __name__ == '__main__':
    os.makedirs(SALIDA, exist_ok=True)
    arquitectura('NAVE-IVO-ZZ-XX-M3-A-0001-P01.ifc', 1)
    arquitectura('NAVE-IVO-ZZ-XX-M3-A-0001-P02.ifc', 2)
    arquitectura('NAVE-IVO-ZZ-XX-M3-A-0001-P03-desplazado.ifc', 2, PASO)
    estructura('NAVE-IVO-ZZ-XX-M3-S-0001-P01.ifc')
    tubos('NAVE-IVO-ZZ-XX-M3-P-0001-P01.ifc')
    with open(os.path.join(SALIDA, 'esperado.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(esperado(), f, ensure_ascii=False, indent=1)
        f.write('\n')
