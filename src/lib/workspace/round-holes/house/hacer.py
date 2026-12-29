#!/usr/bin/env python3
"""Hace la casa de prueba "casa-huecos": cuatro IFC, esperado.json y medidas.json.

Solo biblioteca estandar. Dos ejecuciones dan los mismos bytes.
Lo esperado se decide a mano caso a caso (tabla PARES) y sus milimetros salen de sumas y restas
de las coordenadas de este fichero, no de abrir los IFC ni de cortar formas.
Uso: python3 hacer.py [carpeta de salida]   (por defecto, la de este fichero)
"""
import hashlib
import json
import math
import os
import sys

SALIDA = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__))
PASO = 0.20      # lo que se desliza el Muro B en P02, en x, a lo largo de si mismo
SOBRA = 0.05     # lo que el solido de cada hueco asoma por cada cara libre
FECHA = '2026-12-25T12:00:00'
ARQ1, ARQ2, EST, INS = 'HUECO-ARQ-P01.ifc', 'HUECO-ARQ-P02.ifc', 'HUECO-EST-P01.ifc', 'HUECO-INS-P01.ifc'

# --------------------------------------------------------------------------
# COORDENADAS (metros, ejes del IFC: z hacia arriba)
# --------------------------------------------------------------------------
# Hueco: clave -> nombre, x del centro, z del centro, ancho, alto, que es
# Que es: 'paso' (para instalaciones), 'redondo' (igual, taladro), 'nicho' (0,10 de fondo), 'puerta', 'ventana'
ALTO = 3.0
MUROS = {  # clave: nombre, x, y de arranque, grados, largo, grueso, huecos. El grueso crece a la izquierda.
    'sur': ('Muro sur', 0.0, 0.0, 0, 20.0, 0.25, {
        '10p': ('Hueco 10 · puerta sin nada más', 3.00, 1.05, 1.00, 2.10, 'puerta'),
        '10v': ('Hueco 10b · ventana sin nada más', 7.00, 1.50, 1.20, 1.20, 'ventana')}),
    'norte': ('Muro norte', 0.0, 11.75, 0, 20.0, 0.25, {}),
    'oeste': ('Muro oeste', 0.25, 0.25, 90, 11.5, 0.25, {}),
    'este': ('Muro este', 20.0, 0.25, 90, 11.5, 0.25, {}),
    'A': ('Muro A · el de casi todos los casos', 1.0, 3.0, 0, 18.0, 0.20, {
        '01': ('Hueco 01 · con aire', 2.00, 2.30, 0.25, 0.25, 'paso'),
        '02': ('Hueco 02 · conducto con aire', 3.20, 2.30, 0.50, 0.30, 'paso'),
        '03': ('Hueco 03 · pequeño', 4.38, 2.30, 0.15, 0.24, 'paso'),
        '04': ('Hueco 04 · corrido a un lado', 5.715, 2.30, 0.25, 0.25, 'paso'),
        '04b': ('Hueco 04b · corrido, el centro del tubo queda fuera', 6.945, 2.30, 0.25, 0.25, 'paso'),
        '08': ('Hueco 08 · para tres tuberías', 11.90, 2.30, 0.80, 0.30, 'paso'),
        '09': ('Hueco 09 · sin nada dentro', 13.40, 2.30, 0.25, 0.25, 'paso'),
        '18': ('Hueco 18 · justo para el tubo sin aislar', 14.60, 2.30, 0.16, 0.16, 'paso'),
        '18b': ('Hueco 18b · cabe con aislamiento', 15.80, 2.30, 0.30, 0.30, 'paso'),
        '02b': ('Hueco 02b · bandeja con aire', 17.10, 2.30, 0.40, 0.20, 'paso'),
        '16': ('Hueco 16 · para la tubería a 45 grados', 2.50, 1.00, 0.50, 0.25, 'paso'),
        '19': ('Nicho 19 · no llega al otro lado', 11.50, 1.00, 0.40, 0.40, 'nicho'),
        '01b': ('Hueco 01b · redondo', 14.50, 1.00, 0.20, 0.20, 'redondo')}),
    'B': ('Muro B · el que se desliza', 2.0, 6.0, 0, 7.0, 0.20, {
        '21a': ('Hueco 21a · se queda sin tubería', 2.80, 2.30, 0.20, 0.20, 'paso'),
        '21b': ('Hueco 21b · pilla solo parte', 4.00, 2.30, 0.36, 0.24, 'paso'),
        '21c': ('Hueco 21c · grande', 5.30, 2.30, 0.60, 0.30, 'paso'),
        '21d': ('Hueco 21d · llega a su tubería al deslizarse', 6.70, 2.30, 0.20, 0.20, 'paso'),
        '21e': ('Hueco 21e · nunca tuvo nada', 8.00, 2.30, 0.25, 0.25, 'paso')}),
    'C': ('Muro C · dibujado por dos, hueco solo en arquitectura', 11.0, 6.0, 0, 3.0, 0.20, {
        '17': ('Hueco 17 · solo en arquitectura', 12.50, 2.30, 0.25, 0.25, 'paso')}),
    'D': ('Muro D · dibujado por dos, hueco en los dos', 15.0, 6.0, 0, 3.0, 0.20, {
        '17b': ('Hueco 17b · en arquitectura', 16.50, 2.30, 0.25, 0.25, 'paso')}),
    'L1': ('Muro 20 · capa exterior, con hueco', 2.0, 9.0, 0, 3.0, 0.10, {
        '20': ('Hueco 20 · solo en la capa exterior', 3.50, 2.30, 0.25, 0.25, 'paso')}),
    'L2': ('Muro 20 · capa interior, sin hueco', 2.0, 9.10, 0, 3.0, 0.15, {}),
    'P': ('Muro 11 · el de la puerta', 7.0, 9.0, 0, 4.0, 0.20, {
        '11': ('Hueco 11 · puerta con una tubería', 9.00, 1.05, 1.00, 2.10, 'puerta')}),
}
MUROS_EST = {
    'EC': ('Muro C · dibujado por estructura, sin hueco', *MUROS['C'][1:6], {}),
    'ED': ('Muro D · dibujado por estructura, con hueco', *MUROS['D'][1:6], {
        '17e': ('Hueco 17b · en estructura', 16.50, 2.30, 0.25, 0.25, 'paso')}),
}
LOSAS = {  # clave: nombre, z0, z1, tipo, huecos {clave: nombre, x, y, ancho en x, ancho en y, que es}. Todas de 20 x 12
    'baja': ('Losa de suelo', -0.20, 0.0, 'BASESLAB', {}),
    'cubierta': ('Losa de cubierta', 3.0, 3.20, 'ROOF', {'12': ('Hueco 12 · en la losa', 8.00, 1.50, 0.25, 0.25, 'paso')}),
}
LX, LY = 20.0, 12.0
RELLENOS = {  # hueco: clase, nombre
    '10p': ('IFCDOOR', 'Puerta 10 · sin nada más'), '10v': ('IFCWINDOW', 'Ventana 10b · sin nada más'),
    '11': ('IFCDOOR', 'Puerta 11 · la cruza una tubería')}
GRUESO_PUERTA = 0.05
PILAR = ('Pilar 22 · redondo, atraviesa la losa sin hueco', 5.00, 1.50, 0.0, 3.60, 0.15)

TUBO, COND, BAND = 'IFCPIPESEGMENT', 'IFCDUCTSEGMENT', 'IFCCABLECARRIERSEGMENT'
Y = lambda x, y, z: ((x, y - 0.5, z), (x, y + 0.5, z))       # recto en y, 1 m, centrado en y
VERT = lambda x, y: ((x, y, 2.40), (x, y, 3.80))
S45 = math.sqrt(0.5)
D45 = lambda x, y, z: ((x - 0.7 * S45, y - 0.7 * S45, z), (x + 0.7 * S45, y + 0.7 * S45, z))
A, B, L20 = 3.10, 6.10, 9.10
SERV = {  # clave: nombre, clase, (inicio, fin), perfil: radio o (ancho, alto), grueso del aislamiento
    '01': ('Tubería 01 · pasa con aire alrededor', TUBO, Y(2.00, A, 2.30), 0.055, 0),
    '01b': ('Tubería 01b · hueco redondo con aire', TUBO, Y(14.50, A, 1.00), 0.055, 0),
    '02': ('Conducto 02 · pasa con aire alrededor', COND, Y(3.20, A, 2.30), (0.40, 0.20), 0),
    '02b': ('Bandeja 02b · pasa con aire alrededor', BAND, Y(17.10, A, 2.30), (0.30, 0.10), 0),
    '03': ('Tubería 03 · hueco justo, un lado entra en el muro', TUBO, Y(4.40, A, 2.30), 0.080, 0),
    '04': ('Tubería 04 · hueco corrido a un lado', TUBO, Y(5.60, A, 2.30), 0.055, 0),
    '04b': ('Tubería 04b · hueco corrido, centro fuera', TUBO, Y(6.80, A, 2.30), 0.055, 0),
    '05': ('Tubería 05 · sin hueco', TUBO, Y(8.00, A, 2.30), 0.055, 0),
    '05b': ('Conducto 05b · sin hueco', COND, Y(13.00, A, 1.00), (0.30, 0.20), 0),
    '06': ('Tubería 06 · sin hueco, con reserva pedida', TUBO, Y(9.20, A, 2.30), 0.055, 0),
    '07': ('Tubería 07 · sin hueco, reserva pequeña', TUBO, Y(10.40, A, 2.30), 0.080, 0),
    '08a': ('Tubería 08a · tres en un hueco', TUBO, Y(11.65, A, 2.30), 0.040, 0),
    '08b': ('Tubería 08b · tres en un hueco', TUBO, Y(11.90, A, 2.30), 0.040, 0),
    '08c': ('Tubería 08c · tres en un hueco', TUBO, Y(12.15, A, 2.30), 0.040, 0),
    '11': ('Tubería 11 · pasa por el hueco de la puerta', TUBO, Y(9.20, L20, 1.80), 0.055, 0),
    '12': ('Tubería 12 · losa con hueco', TUBO, VERT(8.00, 1.50), 0.055, 0),
    '12b': ('Tubería 12b · losa sin hueco', TUBO, VERT(10.00, 1.50), 0.055, 0),
    '13': ('Tubería 13 · grifo, acaba dentro del muro', TUBO, ((6.00, 2.50, 1.00), (6.00, 3.10, 1.00)), 0.020, 0),
    '14': ('Tubería 14 · va por dentro del muro 1 m', TUBO, ((7.00, 3.10, 1.00), (8.00, 3.10, 1.00)), 0.020, 0),
    '15': ('Tubería 15 · toca el muro y no entra', TUBO, ((9.00, 3.23, 1.00), (10.00, 3.23, 1.00)), 0.030, 0),
    '16': ('Tubería 16 · a 45 grados con hueco', TUBO, D45(2.50, A, 1.00), 0.055, 0),
    '16b': ('Tubería 16b · a 45 grados sin hueco', TUBO, D45(4.50, A, 1.00), 0.055, 0),
    '17': ('Tubería 17 · muro de dos empresas, hueco en una', TUBO, Y(12.50, B, 2.30), 0.055, 0),
    '17b': ('Tubería 17b · muro de dos empresas, hueco en las dos', TUBO, Y(16.50, B, 2.30), 0.055, 0),
    '18': ('Tubería 18 · con aislamiento no cabe', TUBO, Y(14.60, A, 2.30), 0.055, 0.040),
    '18b': ('Tubería 18b · con aislamiento cabe', TUBO, Y(15.80, A, 2.30), 0.055, 0.040),
    '19': ('Tubería 19 · nicho y sigue más allá', TUBO, Y(11.50, A, 1.00), 0.055, 0),
    '20': ('Tubería 20 · dos capas, hueco en una', TUBO, Y(3.50, L20, 2.30), 0.055, 0),
    '21a': ('Tubería 21a · pierde su hueco', TUBO, Y(2.80, B, 2.30), 0.050, 0),
    '21b': ('Tubería 21b · pierde parte de su hueco', TUBO, Y(4.00, B, 2.30), 0.060, 0),
    '21c': ('Tubería 21c · conserva su hueco', TUBO, Y(5.40, B, 2.30), 0.050, 0),
    '21d': ('Tubería 21d · sin hueco, y luego lo tiene', TUBO, Y(6.90, B, 2.30), 0.050, 0),
}
RESERVAS = {  # clave: nombre, x, z, ancho, alto (de y 2,95 a 3,25: todo el grueso del muro A y 0,05 por cara)
    '06': ('Reserva 06 · hueco pedido', 9.20, 2.30, 0.25, 0.25),
    '07': ('Reserva 07 · hueco pedido, pequeño', 10.38, 2.30, 0.15, 0.24),
}
CHAPA = 0.005  # grueso de la chapa de la bandeja (perfil en U abierto hacia arriba)

# LO QUE ES VERDAD, decidido a mano: servicio, donde, pasa, hueco en el que entra, respuesta
SI, ACABA, CORRE, TOCA = 'yes', 'ends inside', 'runs along', 'only touches'
HECHO, JUSTO, PEDIDO, NO = 'made', 'tight', 'asked', 'none'
PARES = [
    ('01', 'A', SI, '01', HECHO), ('01b', 'A', SI, '01b', HECHO), ('02', 'A', SI, '02', HECHO), ('02b', 'A', SI, '02b', HECHO),
    ('03', 'A', SI, '03', JUSTO), ('04', 'A', SI, '04', JUSTO), ('04b', 'A', SI, '04b', JUSTO),
    ('05', 'A', SI, None, NO), ('05b', 'A', SI, None, NO), ('06', 'A', SI, None, PEDIDO), ('07', 'A', SI, None, PEDIDO),
    ('08a', 'A', SI, '08', HECHO), ('08b', 'A', SI, '08', HECHO), ('08c', 'A', SI, '08', HECHO),
    ('11', 'P', SI, '11', NO), ('12', 'cubierta', SI, '12', HECHO), ('12b', 'cubierta', SI, None, NO),
    ('13', 'A', ACABA, None, NO), ('14', 'A', CORRE, None, NO), ('15', 'A', TOCA, None, NO),
    ('16', 'A', SI, '16', HECHO), ('16b', 'A', SI, None, NO),
    ('17', 'C', SI, '17', HECHO), ('17', 'EC', SI, None, NO), ('17b', 'D', SI, '17b', HECHO), ('17b', 'ED', SI, '17e', HECHO),
    ('18', 'A', SI, '18', JUSTO), ('18b', 'A', SI, '18b', HECHO), ('19', 'A', SI, '19', NO),
    ('20', 'L1', SI, '20', HECHO), ('20', 'L2', SI, None, NO),
]
PARES_B = {
    'P01': [('21a', 'B', SI, '21a', HECHO), ('21b', 'B', SI, '21b', HECHO), ('21c', 'B', SI, '21c', HECHO), ('21d', 'B', SI, None, NO)],
    'P02': [('21a', 'B', SI, None, NO), ('21b', 'B', SI, '21b', JUSTO), ('21c', 'B', SI, '21c', HECHO), ('21d', 'B', SI, '21d', HECHO)],
}
NOTAS = {
    ('11', 'P'): 'No toca el muro: va por el vano de la puerta, que tiene su puerta. Eso no es un hueco para instalaciones, y por eso la respuesta es none. (La tubería sí atraviesa la hoja.)',
    ('14', 'A'): 'Entera dentro del macizo, de punta a punta: 1 m.',
    ('15', 'A'): 'Tangente a la cara: distancia 0 justa.',
    ('19', 'A'): 'El nicho tiene 0,10 de fondo y el muro 0,20: después del nicho la tubería cruza 0,10 de macizo. Hueco que atraviese, ninguno.',
    ('17', 'C'): 'El mismo muro, dibujado por estructura, no tiene el hueco.',
    ('17', 'EC'): 'El mismo muro, dibujado por arquitectura, sí tiene el hueco (Hueco 17).',
    ('20', 'L2'): 'El sólido del Hueco 20 asoma 0,05 dentro de esta capa, pero IfcRelVoidsElement solo lo une a la capa exterior: aquí no corta nada.',
    ('07', 'A'): 'Hay petición, pero lo pedido no basta: asked con fits=false.',
}

# --------------------------------------------------------------------------
# IFC
# --------------------------------------------------------------------------
ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'


def guid(clave):
    n = int.from_bytes(hashlib.md5(('casa-huecos/' + clave).encode()).digest(), 'big')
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
    def __init__(self, disc, empresa):
        self.disc, self.empresa, self.lin, self.dentro, self.medidas = disc, empresa, [], [], {}
        self.cabeza()

    def e(self, texto):
        self.lin.append(texto)
        return f'#{len(self.lin)}'

    def g(self, clave):
        return guid(self.disc + '/' + clave)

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

    def cabeza(self):
        ctx0 = self.ejes((0, 0, 0))
        ctx = self.e(f"IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,{ctx0},$)")
        self.cuerpo = self.e(f"IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,{ctx},$,.MODEL_VIEW.,$)")
        us = [self.e(f'IFCSIUNIT(*,.{t}.,$,.{u}.)') for t, u in
              (('LENGTHUNIT', 'METRE'), ('AREAUNIT', 'SQUARE_METRE'), ('VOLUMEUNIT', 'CUBIC_METRE'), ('PLANEANGLEUNIT', 'RADIAN'))]
        un = self.e(f"IFCUNITASSIGNMENT(({','.join(us)}))")
        pr = self.e(f"IFCPROJECT('{self.g('proyecto')}',$,{txt('Casa de los huecos')},$,$,$,$,({ctx}),{un})")
        ls = self.lugar('$', (0, 0, 0))
        si = self.e(f"IFCSITE('{self.g('solar')}',$,{txt('Solar')},$,$,{ls},$,$,.ELEMENT.,$,$,$,$,$)")
        lb = self.lugar(ls, (0, 0, 0))
        ed = self.e(f"IFCBUILDING('{self.g('edificio')}',$,{txt('Casa de los huecos')},$,$,{lb},$,$,.ELEMENT.,$,$,$)")
        self.lp = self.lugar(lb, (0, 0, 0))
        self.pl = self.e(f"IFCBUILDINGSTOREY('{self.g('planta')}',$,{txt('Planta baja')},$,$,{self.lp},$,$,.ELEMENT.,0.)")
        for padre, hijo, clave in ((pr, si, 'proyecto'), (si, ed, 'solar'), (ed, self.pl, 'edificio')):
            self.e(f"IFCRELAGGREGATES('{self.g('junta/' + clave)}',$,$,$,{padre},({hijo}))")

    def forma(self, perfil, centro, largo):
        """Extruye 'largo' en la z local. Perfil: radio | (ancho, alto) | ('tubo', radio, grueso) | ('U', ancho, alto, chapa)"""
        if isinstance(perfil, tuple) and perfil[0] == 'U':
            a, h, c = perfil[1] / 2, perfil[2] / 2, perfil[3]
            ps = [self.pt(*p) for p in ((-a, -h), (a, -h), (a, h), (a - c, h), (a - c, c - h), (c - a, c - h), (c - a, h), (-a, h))]
            pf = self.e(f"IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,{self.e('IFCPOLYLINE((' + ','.join(ps + ps[:1]) + '))')})")
        else:
            ej = self.e(f'IFCAXIS2PLACEMENT2D({self.pt(*centro)},$)')
            if not isinstance(perfil, tuple):
                pf = self.e(f'IFCCIRCLEPROFILEDEF(.AREA.,$,{ej},{num(perfil)})')
            elif perfil[0] == 'tubo':
                pf = self.e(f'IFCCIRCLEHOLLOWPROFILEDEF(.AREA.,$,{ej},{num(perfil[1])},{num(perfil[2])})')
            else:
                pf = self.e(f'IFCRECTANGLEPROFILEDEF(.AREA.,$,{ej},{num(perfil[0])},{num(perfil[1])})')
        so = self.e(f'IFCEXTRUDEDAREASOLID({pf},{self.ejes((0, 0, 0))},{self.dr(0, 0, 1)},{num(largo)})')
        re = self.e(f"IFCSHAPEREPRESENTATION({self.cuerpo},'Body','SweptSolid',({so}))")
        return self.e(f'IFCPRODUCTDEFINITIONSHAPE($,$,({re}))')

    def cosa(self, clase, clave, nombre, lugar, forma, tipo, caja, fijo, pi=0.0, **mas):
        """tipo '...' va tal cual en los atributos despues de la forma. Volumen = fijo + pi * 3,14159..."""
        r = self.e(f"{clase}('{self.g(clave)}',$,{txt(nombre)},$,$,{lugar},{forma},$,{tipo})")
        if clase != 'IFCOPENINGELEMENT':
            self.dentro.append(r)
        self.medidas[self.g(clave)] = {'nombre': nombre, 'clase': clase, 'caja': [[round(v, 9) + 0.0 for v in q] for q in caja],
                                       'volumen_fijo': round(fijo, 9), 'volumen_por_pi': round(pi, 9), **mas}
        return r

    def hueco(self, base, clave, nombre, padre, padre_clave, o, forma, caja, fijo, pi, tipo, centro, eje, tramo):
        """Hace el hueco, lo resta del padre y apunta lo que tiene que cortar."""
        lh = self.lugar(base, o)
        h = self.cosa('IFCOPENINGELEMENT', 'hueco/' + clave, nombre, lh, forma, f'.{tipo}.', caja, fijo, pi,
                      en=self.g(padre_clave), centro=[round(c, 9) for c in centro], eje=eje, tramo=[round(c, 9) for c in tramo])
        self.e(f"IFCRELVOIDSELEMENT('{self.g('vacia/' + clave)}',$,$,$,{padre},{h})")
        if clave in RELLENOS:
            clase, n = RELLENOS[clave]
            an, al = caja[1][0] - caja[0][0], caja[1][2] - caja[0][2]
            ym, g = centro[1], GRUESO_PUERTA
            tipo = '.DOOR.,.SINGLE_SWING_LEFT.,$' if clase == 'IFCDOOR' else '.WINDOW.,.SINGLE_PANEL.,$'
            r = self.cosa(clase, 'relleno/' + clave, n, self.lugar(lh, (0, 0, 0)), self.forma((an, g), (0, 0), al),
                          f'{num(al)},{num(an)},{tipo}', [[caja[0][0], ym - g / 2, caja[0][2]], [caja[1][0], ym + g / 2, caja[1][2]]], an * g * al)
            self.e(f"IFCRELFILLSELEMENT('{self.g('llena/' + clave)}',$,$,$,{h},{r})")

    def muro(self, clave, m, paso=0.0):
        nombre, x, y, grados, largo, gr, huecos = m
        x += paso
        lu = self.lugar(self.lp, (x, y, 0), (0, 0, 1), (1, 0, 0) if grados == 0 else (0, 1, 0))
        caja = [[x, y, 0], [x + largo, y + gr, ALTO]] if grados == 0 else [[x - gr, y, 0], [x, y + largo, ALTO]]
        fijo, pi = largo * gr * ALTO, 0.0
        for _, _, _, an, al, que in huecos.values():
            if que == 'redondo':
                pi -= an * an / 4 * gr
            else:
                fijo -= an * al * (0.10 if que == 'nicho' else gr)
        r = self.cosa('IFCWALL', 'muro/' + clave, nombre, lu, self.forma((largo, gr), (largo / 2, gr / 2), ALTO), '.STANDARD.', caja, fijo, pi)
        for k, (n, hx, hz, an, al, que) in huecos.items():
            hx += paso
            y0, y1 = -SOBRA, (0.10 if que == 'nicho' else gr + SOBRA)
            cj = [[hx - an / 2, y + y0, hz - al / 2], [hx + an / 2, y + y1, hz + al / 2]]
            f = y1 - y0
            if que == 'redondo':   # taladro: se extruye en la y del muro
                o, fo = (hx - x, y1, hz), None
                lz = self.ejes((0, 0, 0), (0, -1, 0), (1, 0, 0))
                ej = self.e(f'IFCAXIS2PLACEMENT2D({self.pt(0, 0)},$)')
                pf = self.e(f'IFCCIRCLEPROFILEDEF(.AREA.,$,{ej},{num(an / 2)})')
                so = self.e(f'IFCEXTRUDEDAREASOLID({pf},{lz},{self.dr(0, 0, 1)},{num(f)})')
                re = self.e(f"IFCSHAPEREPRESENTATION({self.cuerpo},'Body','SweptSolid',({so}))")
                fo = self.e(f'IFCPRODUCTDEFINITIONSHAPE($,$,({re}))')
                v = (0.0, an * an / 4 * f)
            else:
                o, fo, v = (hx - x, (y0 + y1) / 2, hz - al / 2), self.forma((an, f), (0, 0), al), (an * al * f, 0.0)
            self.hueco(lu, k, n, r, 'muro/' + clave, o, fo, cj, *v, 'RECESS' if que == 'nicho' else 'OPENING',
                       (hx, y + (y0 + y1) / 2, hz), 'y', (y, y + min(y1, gr)))

    def losa(self, clave, m):
        nombre, z0, z1, tipo, huecos = m
        lu = self.lugar(self.lp, (0, 0, z0))
        g = z1 - z0
        fijo = LX * LY * g - sum(a * b * g for _, _, _, a, b, _ in huecos.values())
        r = self.cosa('IFCSLAB', 'losa/' + clave, nombre, lu, self.forma((LX, LY), (LX / 2, LY / 2), g), f'.{tipo}.', [[0, 0, z0], [LX, LY, z1]], fijo)
        for k, (n, hx, hy, a, b, _) in huecos.items():
            f = g + 2 * SOBRA
            self.hueco(lu, k, n, r, 'losa/' + clave, (hx, hy, -SOBRA), self.forma((a, b), (0, 0), f),
                       [[hx - a / 2, hy - b / 2, z0 - SOBRA], [hx + a / 2, hy + b / 2, z1 + SOBRA]], a * b * f, 0.0, 'OPENING',
                       (hx, hy, (z0 + z1) / 2), 'z', (z0, z1))

    def servicio(self, clave, s):
        nombre, clase, (a, b), perfil, ais = s
        v = [q - p for p, q in zip(a, b)]
        n = math.sqrt(sum(c * c for c in v))
        d = [c / n for c in v]
        x = (1, 0, 0) if abs(d[2]) > 0.5 else (-d[1], d[0], 0)   # asi la y del perfil mira siempre hacia arriba
        lu = lambda: self.lugar(self.lp, a, d, x)
        medio = [(p + q) / 2 for p, q in zip(a, b)]

        def caja(r):
            h = [abs(d[k]) * n / 2 + r * math.sqrt(max(0, 1 - d[k] ** 2)) for k in range(3)] if not isinstance(r, tuple) else [r[0] / 2, n / 2, r[1] / 2]
            return [[m - t for m, t in zip(medio, h)], [m + t for m, t in zip(medio, h)]]
        if clase == BAND:
            an, al = perfil
            f, vol, tipo = self.forma(('U', an, al, CHAPA), (0, 0), n), ((an + 2 * (al - CHAPA)) * CHAPA * n, 0.0), 'CABLETRAYSEGMENT'
        elif clase == COND:
            f, vol, tipo = self.forma(perfil, (0, 0), n), (perfil[0] * perfil[1] * n, 0.0), 'RIGIDSEGMENT'
        else:
            f, vol, tipo = self.forma(perfil, (0, 0), n), (0.0, perfil ** 2 * n), 'RIGIDSEGMENT'
        t = self.cosa(clase, 'serv/' + clave, nombre, lu(), f, f'.{tipo}.', caja(perfil), *vol)
        if ais:
            R1 = perfil + ais
            c = self.cosa('IFCCOVERING', 'aisla/' + clave, 'Aislamiento de la ' + nombre.split(' · ')[0], lu(), self.forma(('tubo', R1, ais), (0, 0), n),
                          '.INSULATION.', caja(R1), 0.0, (R1 ** 2 - perfil ** 2) * n)
            self.e(f"IFCRELCOVERSBLDGELEMENTS('{self.g('cubre/' + clave)}',$,$,$,{t},({c}))")

    def reserva(self, clave, m):
        n, x, z, a, h = m
        self.cosa('IFCBUILDINGELEMENTPROXY', 'reserva/' + clave, n, self.lugar(self.lp, (x, A, z - h / 2)), self.forma((a, 0.30), (0, 0), h),
                  '.PROVISIONFORVOID.', [[x - a / 2, A - 0.15, z - h / 2], [x + a / 2, A + 0.15, z + h / 2]], a * 0.30 * h)

    def pilar(self):
        n, x, y, z0, z1, r = PILAR
        p = self.cosa('IFCCOLUMN', 'pilar/22', n, self.lugar(self.lp, (x, y, z0)), self.forma(r, (0, 0), z1 - z0), '.COLUMN.',
                      [[x - r, y - r, z0], [x + r, y + r, z1]], 0.0, r * r * (z1 - z0))
        m = self.e(f"IFCMATERIAL({txt('Hormigón')},$,$)")
        self.e(f"IFCRELASSOCIATESMATERIAL('{self.g('material/22')}',$,$,$,({p}),{m})")

    def guarda(self, fichero):
        self.e(f"IFCRELCONTAINEDINSPATIALSTRUCTURE('{self.g('contiene')}',$,$,$,({','.join(self.dentro)}),{self.pl})")
        s = ["ISO-10303-21;", "HEADER;", "FILE_DESCRIPTION(('ViewDefinition [DesignTransferView_V1.0]'),'2;1');",
             f"FILE_NAME({txt(fichero)},'{FECHA}',(''),({txt(self.empresa)}),'hacer.py','casa-huecos','');", "FILE_SCHEMA(('IFC4'));", "ENDSEC;", "DATA;"]
        s += [f'#{i}={t};' for i, t in enumerate(self.lin, 1)] + ["ENDSEC;", "END-ISO-10303-21;", ""]
        with open(os.path.join(SALIDA, fichero), 'w', encoding='ascii', newline='\n') as f:
            f.write('\n'.join(s))
        return self.medidas


def arquitectura(fichero, paso):
    m = Ifc('ARQ', 'Arquitectura inventada')
    for k, v in LOSAS.items():
        m.losa(k, v)
    for k, v in MUROS.items():
        m.muro(k, v, paso if k == 'B' else 0.0)
    return m.guarda(fichero)


def estructura():
    m = Ifc('EST', 'Estructura inventada')
    for k, v in MUROS_EST.items():
        m.muro(k, v)
    m.pilar()
    return m.guarda(EST)


def instalaciones():
    m = Ifc('INS', 'Instalaciones inventadas')
    for k, v in SERV.items():
        m.servicio(k, v)
    for k, v in RESERVAS.items():
        m.reserva(k, v)
    return m.guarda(INS)


# --------------------------------------------------------------------------
# LO ESPERADO
# --------------------------------------------------------------------------
MM = lambda v: round(v * 1000, 1) + 0.0
C = lambda v: f'{v:.3f}'.replace('.', ',')
caso = lambda k: int(k[:2])


def sitio(k):
    """Clave de muro o losa -> disciplina, clave de GlobalId, nombre, huecos"""
    if k in LOSAS:
        return 'ARQ', 'losa/' + k, LOSAS[k][0], LOSAS[k][4]
    m = MUROS_EST if k in MUROS_EST else MUROS
    return ('EST' if m is MUROS_EST else 'ARQ'), 'muro/' + k, m[k][0], m[k][6]


def medio_bulto(s, k, ais):
    """Medio ancho y medio alto de lo que el servicio ocupa en el plano del muro (o losa), en todo su grueso."""
    _, _, (a, b), p, g = SERV[s]
    if isinstance(p, tuple):
        return p[0] / 2, p[1] / 2
    r = p + (g if ais else 0)
    if k in MUROS and s.startswith('16'):   # a 45 grados: r / cos 45 a cada lado, y ademas se corre medio grueso x tan 45
        return r / S45 + MUROS[k][5] / 2, r
    return r, r


def aire(s, k, centro, an, al, redondo=False, ais=True):
    """Milimetros de aire por cada lado: borde del hueco menos borde del servicio. Negativo: metido en el macizo."""
    a, b = SERV[s][2]
    losa = k in LOSAS
    u, v = (a[0] + b[0]) / 2, (a[1] if losa else a[2])
    mu, mv = medio_bulto(s, k, ais)
    if redondo:
        return {'around': MM(an / 2 - math.hypot(u - centro[0], v - centro[1]) - mu)}
    e = 'y' if losa else 'z'
    return {'-x': MM((u - mu) - (centro[0] - an / 2)), '+x': MM((centro[0] + an / 2) - (u + mu)),
            '-' + e: MM((v - mv) - (centro[1] - al / 2)), '+' + e: MM((centro[1] + al / 2) - (v + mv))}


def cuenta_lados(s, k, centro, an, al, aires, ais):
    a, b = SERV[s][2]
    u, v = (a[0] + b[0]) / 2, (a[1] if k in LOSAS else a[2])
    mu, mv = medio_bulto(s, k, ais)
    e = 'y' if k in LOSAS else 'z'
    if 'around' in aires:
        return f"radio del hueco {C(an / 2)} - radio del tubo {C(mu)} = {aires['around']} mm"
    return (f"servicio x {C(u - mu)} a {C(u + mu)}, {e} {C(v - mv)} a {C(v + mv)}; hueco x {C(centro[0] - an / 2)} a {C(centro[0] + an / 2)}, "
            f"{e} {C(centro[1] - al / 2)} a {C(centro[1] + al / 2)}; por lado, en mm: " + ', '.join(f'{q} {w}' for q, w in aires.items()))


def par(s, k, pasa, h, resp, paso):
    disc, gk, nombre, huecos = sitio(k)
    a, b = SERV[s][2]
    ais = SERV[s][4]
    f = {'case': caso(s), 'element': {'model': INS, 'guid': guid('INS/serv/' + s), 'name': SERV[s][0]},
         'host': {'model': disc, 'guid': guid(f'{disc}/{gk}'), 'name': nombre}, 'passes': pasa, 'hole': None, 'answer': resp}
    paso = paso if k == 'B' else 0.0
    como = ''
    if h:
        n, hx, hz, an, al, que = huecos[h]
        f['hole'] = {'model': disc, 'guid': guid(f'{disc}/hueco/{h}'), 'name': n, 'width_m': an, 'height_m': al,
                     'shape': 'round' if que == 'redondo' else 'rectangular', 'goes_through': que != 'nicho',
                     'filled_by': RELLENOS[h][1] if h in RELLENOS else None}
        c = (hx + paso, hz)
        m = aire(s, k, c, an, al, que == 'redondo')
        como = cuenta_lados(s, k, c, an, al, m, True)
        f['air_mm'] = m
        if resp == HECHO:
            f['least_air_mm'] = min(m.values())
        elif resp == JUSTO:
            f['tight_mm'] = -min(m.values())
        if ais:
            m0 = aire(s, k, c, an, al, ais=False)
            f['insulation'] = {'guid': guid('INS/aisla/' + s), 'thickness_mm': MM(ais), 'air_without_it_mm': m0, 'fits_without_it': min(m0.values()) >= 0,
                               'fits_with_it': min(m.values()) >= 0}
            como += f'. Con aislamiento: radio {C(SERV[s][3])} + {C(ais)}; sin él, el lado con menos aire tiene {min(m0.values())} mm'
    if resp == PEDIDO:
        n, rx, rz, an, al = RESERVAS[s]
        m = aire(s, k, (rx, rz), an, al)
        cabe = min(m.values()) >= 0
        f['asked'] = {'model': INS, 'guid': guid('INS/reserva/' + s), 'name': n, 'width_m': an, 'height_m': al, 'air_mm': m, 'fits': cabe,
                      'short_mm': 0.0 if cabe else -min(m.values())}
        como = 'ningún hueco del muro le alcanza; con la reserva: ' + cuenta_lados(s, k, (rx, rz), an, al, m, True).replace('hueco', 'reserva')
    f['solid_crossed'] = resp in (JUSTO, PEDIDO) or (resp == NO and pasa != TOCA and s != '11')
    if not como:
        if k in LOSAS:
            como = f'servicio z {C(a[2])} a {C(b[2])}; losa z {C(LOSAS[k][1])} a {C(LOSAS[k][2])}; en x {C(a[0])}, y {C(a[1])} no hay hueco'
        else:
            _, _, y, _, _, g, _ = (MUROS_EST if k in MUROS_EST else MUROS)[k]
            r = medio_bulto(s, k, True)[1] if pasa in (CORRE, TOCA) else 0
            y0, y1 = min(a[1], b[1]) - r, max(a[1], b[1]) + r
            como = f'servicio y {C(y0)} a {C(y1)}; muro y {C(y)} a {C(y + g)}'
            if pasa == SI:
                como += f'; en x {C((a[0] + b[0]) / 2)}, z {C(a[2])} no hay hueco'
            if s == '21a':
                _, hx, _, an, _, _ = MUROS['B'][6]['21a']
                como += f'; su hueco empieza ahora en x {C(hx + PASO - an / 2)} y la tubería acaba en {C(a[0] + SERV[s][3])}: {C(hx + PASO - an / 2 - a[0] - SERV[s][3])} fuera'
            if s == '21d':
                _, hx, _, an, _, _ = MUROS['B'][6]['21d']
                como += f'; el hueco más cercano acaba en x {C(hx + an / 2)} y la tubería empieza en {C(a[0] - SERV[s][3])}: {C(a[0] - SERV[s][3] - hx - an / 2)} fuera'
            if pasa == CORRE:
                como += f'; largo {C(b[0] - a[0])}'
    f['how'] = como
    if (s, k) in NOTAS:
        f['note'] = NOTAS[s, k]
    return f


def version(v, paso):
    lista = PARES + PARES_B[v]
    pares = [par(*p, paso) for p in lista]
    aberturas = []
    for k in [*LOSAS, *MUROS, *MUROS_EST]:
        disc, gk, nombre, huecos = sitio(k)
        for h, (n, x, z, an, al, que) in huecos.items():
            usan = [{'guid': f['element']['guid'], 'name': f['element']['name'], 'fits': min(f['air_mm'].values()) >= 0}
                    for f in pares if f['hole'] and f['hole']['guid'] == guid(f'{disc}/hueco/{h}')]
            r = RELLENOS.get(h)
            servicio = que in ('paso', 'redondo')
            aberturas.append({
                'model': disc, 'guid': guid(f'{disc}/hueco/{h}'), 'name': n, 'host': {'guid': guid(f'{disc}/{gk}'), 'name': nombre},
                'kind': {'paso': 'service hole', 'redondo': 'service hole', 'nicho': 'niche', 'puerta': 'door', 'ventana': 'window'}[que],
                'centre_m': [round(x + (paso if k == 'B' else 0), 4), round(z, 4)], 'centre_axes': 'xy' if k in LOSAS else 'xz',
                'width_m': an, 'height_m': al, 'used by': usan,
                'filled by': {'guid': guid(f'{disc}/relleno/{h}'), 'name': r[1]} if r else None,
                'service_hole_without_use': servicio and not usan})
    cuenta = {}
    for f in pares:
        cuenta[f['answer']] = cuenta.get(f['answer'], 0) + 1
    pasa = {}
    for f in pares:
        pasa[f['passes']] = pasa.get(f['passes'], 0) + 1
    return {'files': [ARQ1 if v == 'P01' else ARQ2, EST, INS], 'pairs': pares, 'openings': aberturas,
            'counts': {'pairs': len(pares), 'by_answer': cuenta, 'by_passes': pasa, 'openings': len(aberturas),
                       'service_holes_without_use': [o['name'] for o in aberturas if o['service_hole_without_use']]}}


def esperado():
    v1, v2 = version('P01', 0.0), version('P02', PASO)
    q = lambda disc, k, n: {'model': disc, 'guid': guid(f'{disc}/{k}'), 'name': n}
    serv = lambda s: q('INS', 'serv/' + s, SERV[s][0])
    donde = lambda k: q(sitio(k)[0], sitio(k)[1], sitio(k)[2])
    pilar = q('EST', 'pilar/22', PILAR[0])
    nunca = [
        {'element': pilar, 'host': donde('cubierta'), 'why': 'Lo atraviesa de verdad y sin hueco (z 0,000 a 3,600; losa 3,000 a 3,200), pero es un pilar: no es una instalación (caso 22).'},
        {'element': pilar, 'host': donde('baja'), 'why': 'Se apoya en ella (0 justo) y es un pilar.'},
        {'element': serv('11'), 'host': q('ARQ', 'relleno/11', RELLENOS['11'][1]), 'why': 'La tubería sí cruza la hoja, pero una puerta no es un sitio donde se hagan huecos. El par bueno es con el Muro 11.'}]
    for s in ('18', '18b'):
        nunca.append({'element': q('INS', 'aisla/' + s, 'Aislamiento de la ' + SERV[s][0].split(' · ')[0]), 'host': donde('A'),
                      'why': 'El aislamiento es parte de su tubería: cuenta en el par de la tubería, no aparte.'})
    for s, r in RESERVAS.items():
        nunca.append({'element': q('INS', 'reserva/' + s, r[0]), 'host': donde('A'), 'why': 'Es una petición de hueco, no algo que pasa.'})
    for e, a in (('EC', 'C'), ('ED', 'D')):
        nunca.append({'element': donde(e), 'host': donde(a), 'why': 'Es el mismo muro dibujado dos veces, en el mismo sitio.'})
    nunca.append({'element': donde('L1'), 'host': donde('L2'), 'why': 'Son dos capas pegadas del mismo muro.'})
    for s, k in (('17', 'D'), ('17b', 'C'), ('12', 'baja'), ('12b', 'baja'), ('21a', 'A'), ('11', 'L1')):
        nunca.append({'element': serv(s), 'host': donde(k), 'why': 'No se acercan: a más de 0,25 m.'})
    g = lambda h: {'guid': guid('ARQ/hueco/' + h), 'name': MUROS['B'][6][h][0]}
    return {
        'units': 'm en medidas y posiciones; mm en todo lo que acaba en _mm',
        'words': {
            'passes': {SI: 'entra por una cara y sale por la otra', ACABA: 'entra y se acaba dentro', CORRE: 'va por dentro del macizo, a lo largo', TOCA: 'distancia 0 y no entra'},
            'answer': {HECHO: 'hay hueco que atraviesa y cabe entero, con su aislamiento', JUSTO: 'hay hueco y entra en él, pero alguna parte queda en el macizo: tight_mm',
                       PEDIDO: 'no hay hueco, pero el modelo de instalaciones lo pide con una reserva; asked.fits dice si lo pedido basta', NO: 'no hay hueco para instalaciones, ni pedido'},
            'hole': 'la abertura del muro en la que entra, aunque no atraviese (nicho) o tenga puerta; null si no hay',
            'solid_crossed': 'si algo del servicio (con su aislamiento) está dentro del macizo de ese muro o losa',
            'used by': 'servicios que entran en la abertura; fits=false si no caben enteros', 'filled by': 'puerta o ventana de IfcRelFillsElement',
            'service_hole_without_use': 'hueco para instalaciones sin nada dentro; puertas, ventanas y nichos nunca lo son'},
        'how_numbers_are_worked_out': {
            'air_mm': 'Por cada lado, en ejes del edificio: borde del hueco menos borde del servicio, sumando y restando medio ancho a los centros escritos en hacer.py. Positivo: aire. Negativo: metido en el macizo.',
            'tight_mm': 'el lado más negativo, en positivo', 'least_air_mm': 'el lado con menos aire',
            'round_pipe': 'círculo exacto: el borde está a un radio del centro. Con aislamiento, radio + grueso',
            'round_hole': 'radio del hueco - radio del tubo - distancia entre centros (around)',
            '45_degrees': 'a lo largo del muro ocupa, a cada lado del centro, radio / cos 45 + medio grueso x tan 45 = 0,0778 + 0,1000 = 0,1778',
            'width_height': 'en muros, ancho en x y alto en z; en losas, ancho en x y alto en y',
            'triangles': 'un tubo o un taladro hecho de triángulos es algo más estrecho que su círculo: con 11 o 12 lados, hasta 2,3 mm con radio 0,055 y 4,1 mm con radio 0,10'},
        'versions': {'P01': v1, 'P02': v2},
        'P01_to_P02': {
            'moved': [{'guid': guid('ARQ/muro/B'), 'name': MUROS['B'][0], 'moves_m': [PASO, 0.0, 0.0], 'openings_that_go_with_it': len(MUROS['B'][6])}],
            'lose_their_hole': [{**serv('21a'), 'before': HECHO, 'now': NO}, {**serv('21b'), 'before': HECHO, 'now': JUSTO, 'tight_mm': -min(aire('21b', 'B', (4.0 + PASO, 2.30), 0.36, 0.24).values())}],
            'keep_their_hole': [{**serv('21c'), 'before': HECHO, 'now': HECHO}],
            'gain_a_hole': [{**serv('21d'), 'before': NO, 'now': HECHO}],
            'hole_left_without_use': [g('21a')], 'hole_without_use_before_and_now': [g('21e')], 'hole_that_gets_use': [g('21d')],
            'rest': 'los demás pares y aberturas son iguales en P01 y P02; los GlobalId, también'},
        'never': {
            'rule': 'La lista pairs está completa: cualquier otro par de servicio y muro o losa sobra. Todos los demás están a más de 0,25 m. Tampoco hay pares entre dos servicios.',
            'pairs': nunca,
            'not_service_holes': [{'guid': guid('ARQ/hueco/' + h), 'name': n[0]} for m in MUROS.values() for h, n in m[6].items() if n[5] in ('puerta', 'ventana', 'nicho')]},
    }


def escribe(nombre, que):
    with open(os.path.join(SALIDA, nombre), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(que, f, ensure_ascii=False, indent=1)
        f.write('\n')


if __name__ == '__main__':
    os.makedirs(SALIDA, exist_ok=True)
    escribe('medidas.json', {ARQ1: arquitectura(ARQ1, 0.0), ARQ2: arquitectura(ARQ2, PASO), EST: estructura(), INS: instalaciones()})
    escribe('esperado.json', esperado())
