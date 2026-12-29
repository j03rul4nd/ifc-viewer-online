#!/usr/bin/env python3
"""Lee los numeros de los IFC (posiciones, perfiles y relaciones), rehace todas las cuentas y las compara
con esperado.json. No usa nada de hacer.py ni medidas.json. Sale con 0 si todo cuadra."""
import json
import math
import os
import re
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
E = 1e-7
LEJOS = 0.25
fallos = []
HUESPED, SERVICIO = {'IFCWALL', 'IFCSLAB'}, {'IFCPIPESEGMENT', 'IFCDUCTSEGMENT', 'IFCCABLECARRIERSEGMENT'}
CLASES = HUESPED | SERVICIO | {'IFCCOLUMN', 'IFCDOOR', 'IFCWINDOW', 'IFCCOVERING', 'IFCBUILDINGELEMENTPROXY', 'IFCOPENINGELEMENT'}


def ok(cond, texto):
    if not cond:
        fallos.append(texto)


# ---------------- leer STEP ----------------
def valores(s):
    pila, act, i = [], [], 0
    while i < len(s):
        c = s[i]
        if c == '(':
            pila.append(act); act = []; i += 1
        elif c == ')':
            hecho, act = act, pila.pop(); act.append(hecho); i += 1
        elif c == ',':
            i += 1
        elif c == "'":
            j = i + 1
            while s[j] != "'" or s[j + 1:j + 2] == "'":
                j += 2 if s[j] == "'" else 1
            t = s[i + 1:j].replace("''", "'")
            act.append(re.sub(r'\\X2\\([0-9A-F]+)\\X0\\', lambda m: ''.join(chr(int(m[1][k:k + 4], 16)) for k in range(0, len(m[1]), 4)), t))
            i = j + 1
        else:
            t = re.match(r'[^,()]+', s[i:])[0]
            act.append(float(t) if re.match(r'^-?\d', t) else t)
            i += len(t)
    return act


# ---------------- posiciones ----------------
punto = lambda a, b: sum(p * q for p, q in zip(a, b))
cruz = lambda a, b: (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def unidad(v):
    n = math.sqrt(punto(v, v))
    return tuple(c / n for c in v)


def a_mundo(m, p):
    return tuple(m[0][k] + sum(p[j] * m[1 + j][k] for j in range(3)) for k in range(3))


def gira(m, v):
    return tuple(sum(v[j] * m[1 + j][k] for j in range(3)) for k in range(3))


def eje3(en, ref):
    p, z, x = en[ref][1]
    Z = unidad(en[z][1][0]) if z != '$' else (0., 0., 1.)
    X = en[x][1][0] if x != '$' else (1., 0., 0.)
    d = punto(X, Z)
    X = unidad([a - d * b for a, b in zip(X, Z)])
    return tuple(en[p][1][0]), X, cruz(Z, X), Z


def lugar(en, ref):
    padre, ax = en[ref][1]
    h = eje3(en, ax)
    if padre == '$':
        return h
    m = lugar(en, padre)
    return a_mundo(m, h[0]), gira(m, h[1]), gira(m, h[2]), gira(m, h[3])


def abrir(fichero):
    en = {}
    with open(os.path.join(AQUI, fichero), encoding='ascii') as f:
        todo = f.read()
    ok("FILE_SCHEMA(('IFC4'));" in todo, fichero + ': no es IFC4')
    for ln in todo.splitlines():
        m = re.match(r'^(#\d+)=([A-Z0-9]+)\((.*)\);$', ln)
        if m:
            en[m[1]] = (m[2], valores(m[3]))
    ok(any(c == 'IFCSIUNIT' and a[1:] == ['.LENGTHUNIT.', '$', '.METRE.'] for c, a in en.values()), fichero + ': no esta en metros')
    ok({r for _, a in en.values() for r in re.findall(r'#\d+', repr(a))} <= set(en), fichero + ': referencias que no existen')
    ids = [a[0] for c, a in en.values() if c in CLASES or c.startswith('IFCREL') or c in ('IFCPROJECT', 'IFCSITE', 'IFCBUILDING', 'IFCBUILDINGSTOREY')]
    ok(all(re.fullmatch(r'[0-3][0-9A-Za-z_$]{21}', g) for g in ids) and len(ids) == len(set(ids)), fichero + ': GlobalId repetido o mal escrito')
    cosas = {}
    for ref, (c, a) in en.items():
        if c not in CLASES:
            continue
        base = lugar(en, a[5])
        pf, pos, dr, largo = en[en[en[a[6]][1][2][0]][1][3][0]][1]
        ok(tuple(en[dr][1][0]) == (0., 0., 1.), f'{fichero}: extrusion rara en {a[2]}')
        h = eje3(en, pos)
        marco = (a_mundo(base, h[0]), gira(base, h[1]), gira(base, h[2]), gira(base, h[3]))
        clase, pa = en[pf]
        radio, dentro, centro = None, 0.0, (0., 0.)
        if clase == 'IFCARBITRARYCLOSEDPROFILEDEF':
            ps = [en[p][1][0] for p in en[pa[2]][1][0]]
            lo, hi = [min(p[k] for p in ps) for k in (0, 1)], [max(p[k] for p in ps) for k in (0, 1)]
            medio, centro = [(hi[k] - lo[k]) / 2 for k in (0, 1)], [(hi[k] + lo[k]) / 2 for k in (0, 1)]
        else:
            centro = en[en[pa[2]][1][0]][1][0]
            if clase == 'IFCRECTANGLEPROFILEDEF':
                medio = [pa[3] / 2, pa[4] / 2]
            else:
                radio, medio = pa[3], [pa[3], pa[3]]
                dentro = pa[3] - pa[4] if clase == 'IFCCIRCLEHOLLOWPROFILEDEF' else 0.0
        cosas[ref] = {'clase': c, 'guid': a[0], 'nombre': a[2], 'tipo': a[8] if len(a) == 9 else None, 'fichero': fichero, 'c': a_mundo(marco, (*centro, largo / 2)),
                      'ejes': marco[1:], 'medio': [*medio, largo / 2], 'radio': radio, 'dentro': dentro, 'huecos': [], 'rellena': None, 'forro': None}
    contenidos = [r for c, a in en.values() if c == 'IFCRELCONTAINEDINSPATIALSTRUCTURE' for r in a[4]]
    ok(sorted(contenidos) == sorted(r for r, s in cosas.items() if s['clase'] != 'IFCOPENINGELEMENT'), fichero + ': lo que hay en la planta')
    vacian = 0
    for c, a in en.values():
        if c == 'IFCRELVOIDSELEMENT':
            cosas[a[4]]['huecos'].append(cosas[a[5]]); vacian += 1
        elif c == 'IFCRELFILLSELEMENT':
            ok(cosas[a[4]]['rellena'] is None, fichero + ': hueco con dos rellenos')
            cosas[a[4]]['rellena'] = cosas[a[5]]
        elif c == 'IFCRELCOVERSBLDGELEMENTS':
            t, f = cosas[a[4]], cosas[a[5][0]]
            ok(f['tipo'] == '.INSULATION.' and abs(f['dentro'] - t['radio']) < E and f['c'] == t['c'] and f['ejes'] == t['ejes'], f['nombre'] + ': no envuelve a su tubo')
            t['forro'] = f
    ok(vacian == sum(s['clase'] == 'IFCOPENINGELEMENT' for s in cosas.values()), fichero + ': huecos sueltos')
    return list(cosas.values())


# ---------------- cuentas ----------------
def caja(s):
    """Caja en ejes del edificio. El circulo, exacto."""
    r = s['forro']['radio'] if s['forro'] else s['radio']
    eje, L = s['ejes'][2], s['medio'][2]
    t = [abs(eje[k]) * L + (r * math.sqrt(max(0, 1 - eje[k] ** 2)) if r else sum(abs(s['ejes'][j][k]) * s['medio'][j] for j in (0, 1))) for k in range(3)]
    return [(s['c'][k] - t[k], s['c'][k] + t[k]) for k in range(3)]


def lejos(a, b):
    return math.sqrt(sum(max(0, p[0] - q[1], q[0] - p[1]) ** 2 for p, q in zip(a, b)))


def bulto(s, n, plano, g, con_forro=True):
    """Lo que ocupa el servicio en el plano del muro, a traves de todo su grueso g (medio): centro en el plano y medio tamano."""
    r = (s['forro']['radio'] if con_forro and s['forro'] else s['radio'])
    d = s['ejes'][2]
    m = []
    for k in plano:
        if r:   # la seccion oblicua de un cilindro: r * raiz(1 + (dk/dn)^2), y lo que se corre el eje en medio grueso
            q = d[k] / d[n]
            m.append(r * math.sqrt(1 + q * q) + abs(q) * g)
        else:
            assert abs(abs(d[n]) - 1) < 1e-9
            m.append(sum(abs(s['ejes'][j][k]) * s['medio'][j] for j in (0, 1)))
    return m, r


def lados(c, m, r, h, plano):
    """Aire por lado (m) entre el bulto y el hueco h"""
    if h['radio']:
        return {'around': h['radio'] - math.hypot(*(c[i] - h['c'][k] for i, k in enumerate(plano))) - r}
    bh, res = caja(h), {}
    for i, k in enumerate(plano):
        res['-' + 'xyz'[k]] = c[i] - m[i] - bh[k][0]
        res['+' + 'xyz'[k]] = bh[k][1] - c[i] - m[i]
    return res


def toca_hueco(c, m, r, recto, h, plano):
    if h['radio']:
        return math.hypot(*(max(0, abs(c[i] - h['c'][k]) - (0 if r else m[i])) for i, k in enumerate(plano))) < h['radio'] + (r or 0) - E
    bh = caja(h)
    d = [max(bh[k][0] - c[i], 0, c[i] - bh[k][1]) for i, k in enumerate(plano)]
    return math.hypot(*d) < r - E if r and recto else all(d[i] < m[i] - E for i in (0, 1))


def relacion(s, w, reservas):
    """None si no se acercan; si no, lo mismo que dice esperado.json de un par."""
    bw, bs = caja(w), caja(s)
    dist = lejos(bs, bw)
    if dist > E:
        ok(dist > LEJOS, f"{s['nombre']} y {w['nombre']}: a solo {dist:.3f}")
        return None
    n = min(range(3), key=lambda k: bw[k][1] - bw[k][0])
    g, cn = (bw[n][1] - bw[n][0]) / 2, (bw[n][1] + bw[n][0]) / 2
    plano = [k for k in range(3) if k != n]
    d, L = s['ejes'][2], s['medio'][2]
    if abs(d[n]) < 1e-9:
        hondo = min(bs[n][1], bw[n][1]) - max(bs[n][0], bw[n][0])
        if hondo > E:
            ok(all(bw[k][0] < bs[k][0] and bs[k][1] < bw[k][1] for k in range(3)), s['nombre'] + ': no va entera por dentro')
            for h in w['huecos']:
                ok(lejos(bs, caja(h)) > LEJOS, s['nombre'] + ': cerca de un hueco')
        return {'passes': 'runs along' if hondo > E else 'only touches', 'answer': 'none', 'solid_crossed': hondo > E, 'largo': 2 * L}
    m, r = bulto(s, n, plano, g)
    recto = abs(abs(d[n]) - 1) < 1e-9
    c = [s['c'][k] + (cn - s['c'][n]) * d[k] / d[n] for k in plano]
    ok(all(bw[k][0] < c[i] - m[i] and c[i] + m[i] < bw[k][1] for i, k in enumerate(plano)), f"{s['nombre']}: se sale por la punta de {w['nombre']}")
    tapa = (r or 0) * math.sqrt(max(0, 1 - d[n] ** 2))      # la tapa de un tubo a 45 grados tambien asoma
    extremos = sorted(s['c'][n] + q * L * d[n] for q in (-1, 1))
    sale = [extremos[0] + tapa < bw[n][0] - E, extremos[1] - tapa > bw[n][1] + E]
    pasa = 'yes' if all(sale) else 'ends inside'
    ok(any(sale), s['nombre'] + ': ni entra ni sale')
    cerca = [h for h in w['huecos'] if toca_hueco(c, m, r, recto, h, plano)]
    ok(len(cerca) < 2, s['nombre'] + ': en dos huecos')
    f = {'passes': pasa, 'answer': 'none', 'solid_crossed': True}
    if cerca:
        h = cerca[0]
        bh = caja(h)
        entero = bh[n][0] < bw[n][0] + E and bh[n][1] > bw[n][1] - E
        a = lados(c, m, r, h, plano)
        cabe = min(a.values()) >= 0
        f.update(hueco=h, aire=a, atraviesa=entero, cabe=cabe)
        f['solid_crossed'] = not (entero and cabe)
        if entero and not h['rellena']:
            f['answer'] = 'made' if cabe else 'tight'
        if s['forro']:
            m0, r0 = bulto(s, n, plano, g, False)
            f['sin_forro'] = lados(c, m0, r0, h, plano)
    elif pasa == 'yes':
        for p in reservas:
            bp = caja(p)
            if toca_hueco(c, m, r, recto, p, plano) and bp[n][0] <= bw[n][0] and bp[n][1] >= bw[n][1]:
                f.update(answer='asked', reserva=p, aire_reserva=lados(c, m, r, p, plano))
    for h in w['huecos']:       # ni cerca de tocar un hueco que no es el suyo
        if h not in cerca:
            hueco = [max(caja(h)[k][0] - c[i] - m[i], c[i] - m[i] - caja(h)[k][1]) for i, k in enumerate(plano)]
            ok(max(hueco) > 0.05 - E, f"{s['nombre']}: a {max(hueco):.3f} de {h['nombre']}")
    return f


igual = lambda a, b: a.keys() == b.keys() and all(abs(a[k] * 1000 - b[k]) < 0.051 for k in a)


def main():
    with open(os.path.join(AQUI, 'esperado.json'), encoding='utf-8') as f:
        esp = json.load(f)
    leidos = {}
    for v, e in esp['versions'].items():
        cosas = []
        for n in e['files']:
            leidos.setdefault(n, abrir(n))
            cosas += leidos[n]
        ok(len({s['guid'] for s in cosas}) == len(cosas), v + ': GlobalId repetido entre modelos')
        de = lambda clases: [s for s in cosas if s['clase'] in clases]
        serv, hosts, huecos = de(SERVICIO), de(HUESPED), de({'IFCOPENINGELEMENT'})
        reservas = [s for s in de({'IFCBUILDINGELEMENTPROXY'}) if s['tipo'] == '.PROVISIONFORVOID.']
        modelo = lambda s: s['fichero'][6:9]
        # --- pares ---
        filas = {(f['element']['guid'], f['host']['guid']): f for f in e['pairs']}
        ok(len(filas) == len(e['pairs']), v + ': par repetido')
        sale, usan = set(), {h['guid']: [] for h in huecos}
        for s in serv:
            for w in hosts:
                r = relacion(s, w, reservas)
                if not r:
                    continue
                clave, q = (s['guid'], w['guid']), f"{v} {s['nombre']} / {w['nombre']}"
                sale.add(clave)
                f = filas.get(clave)
                if not f:
                    fallos.append(q + ': falta en esperado'); continue
                ok((f['element']['name'], f['host']['name'], f['host']['model']) == (s['nombre'], w['nombre'], modelo(w)), q + ': nombres')
                for k in ('passes', 'answer', 'solid_crossed'):
                    ok(f[k] == r[k], f'{q}: {k} esperado {f[k]}, sale {r[k]}')
                h, x = r.get('hueco'), f['hole']
                ok(bool(h) == bool(x), q + ': hueco si o no')
                if h and x:
                    bh = caja(h)
                    an, al = bh[0][1] - bh[0][0], (bh[1][1] - bh[1][0] if w['clase'] == 'IFCSLAB' else bh[2][1] - bh[2][0])
                    ok((x['guid'], x['name'], x['model'], x['goes_through'], x['shape'] == 'round', x['filled_by']) ==
                       (h['guid'], h['nombre'], modelo(h), r['atraviesa'], bool(h['radio']), h['rellena'] and h['rellena']['nombre']), q + ': hueco')
                    ok(abs(an - x['width_m']) < E and abs(al - x['height_m']) < E, q + ': medidas del hueco')
                    ok(igual(r['aire'], f['air_mm']), f"{q}: aire {f['air_mm']}, sale {r['aire']}")
                    menor = min(r['aire'].values())
                    ok(('tight_mm' in f) == (r['answer'] == 'tight') and ('least_air_mm' in f) == (r['answer'] == 'made'), q + ': numeros que sobran')
                    ok(abs(f.get('tight_mm', -menor * 1000) + menor * 1000) < 0.051 and abs(f.get('least_air_mm', menor * 1000) - menor * 1000) < 0.051, q + ': mm')
                    ok(abs(menor) > 0.0149, f'{q}: demasiado cerca de 0')
                    usan[h['guid']].append((s['guid'], r['cabe']))
                ok(bool(s['forro']) == ('insulation' in f), q + ': aislamiento')
                if s['forro']:
                    i = f['insulation']
                    ok(i['guid'] == s['forro']['guid'] and abs(i['thickness_mm'] - (s['forro']['radio'] - s['radio']) * 1000) < 1e-3 and igual(r['sin_forro'], i['air_without_it_mm'])
                       and i['fits_without_it'] == (min(r['sin_forro'].values()) >= 0) and i['fits_with_it'] == r['cabe'], q + ': datos del aislamiento')
                ok(('reserva' in r) == ('asked' in f), q + ': reserva')
                if 'reserva' in r:
                    p, bp, k = r['reserva'], caja(r['reserva']), f['asked']
                    menor = min(r['aire_reserva'].values())
                    ok(k['guid'] == p['guid'] and abs(bp[0][1] - bp[0][0] - k['width_m']) < E and abs(bp[2][1] - bp[2][0] - k['height_m']) < E and igual(r['aire_reserva'], k['air_mm'])
                       and k['fits'] == (menor >= 0) and abs(k['short_mm'] - max(0, -menor * 1000)) < 0.051, q + ': datos de la reserva')
                if 'largo' in r and r['passes'] == 'runs along':
                    ok(abs(r['largo'] - 1) < E, q + ': largo')
        ok(sale == filas.keys(), f'{v}: sobran pares en esperado: {filas.keys() - sale}')
        # --- aberturas ---
        ab = {o['guid']: o for o in e['openings']}
        ok(ab.keys() == usan.keys() and len(ab) == len(e['openings']), v + ': aberturas')
        sin = []
        for w in hosts:
            bw = caja(w)
            n = min(range(3), key=lambda k: bw[k][1] - bw[k][0])
            for h in w['huecos']:
                o, bh = ab[h['guid']], caja(h)
                plano = [k for k in range(3) if k != n]
                ok(o['host']['guid'] == w['guid'] and o['model'] == modelo(h) and o['name'] == h['nombre'], o['name'] + ': datos')
                ok(all(abs(h['c'][k] - q) < E for k, q in zip(plano, o['centre_m'])) and
                   all(abs(bh[k][1] - bh[k][0] - o[q]) < E for k, q in zip(plano, ('width_m', 'height_m'))), f"{v} {o['name']}: sitio o medidas")
                ok(sorted((u['guid'], u['fits']) for u in o['used by']) == sorted(usan[h['guid']]), f"{v} {o['name']}: used by")
                ok((o['filled by'] or {}).get('guid') == (h['rellena'] or {}).get('guid'), o['name'] + ': filled by')
                if h['rellena']:
                    br = caja(h['rellena'])
                    ok(all(abs(br[k][j] - bh[k][j]) < E for k in plano for j in (0, 1)) and bw[n][0] < br[n][0] and br[n][1] < bw[n][1], o['name'] + ': el relleno no lo llena')
                    ok(o['kind'] == {'IFCDOOR': 'door', 'IFCWINDOW': 'window'}[h['rellena']['clase']], o['name'] + ': clase')
                else:
                    pasa = bh[n][0] < bw[n][0] and bh[n][1] > bw[n][1]
                    ok(o['kind'] == ('service hole' if pasa else 'niche') and (h['tipo'] == '.RECESS.') == (not pasa), o['name'] + ': clase')
                vacio = o['kind'] == 'service hole' and not usan[h['guid']]
                ok(o['service_hole_without_use'] == vacio, o['name'] + ': sin uso')
                if vacio:
                    sin.append(o['name'])
        k = e['counts']
        ok(sorted(sin) == sorted(k['service_holes_without_use']) and k['openings'] == len(ab) and k['pairs'] == len(sale), v + ': recuentos')
        for campo, donde in (('answer', 'by_answer'), ('passes', 'by_passes')):
            ok(k[donde] == {t: sum(f[campo] == t for f in e['pairs']) for t in {f[campo] for f in e['pairs']}}, v + ': ' + donde)
        # --- nadie toca a nadie (salvo reservas con su tubo y los tres del hueco 08) ---
        sueltos = serv + reservas + de({'IFCCOLUMN'})
        for i, a in enumerate(sueltos):
            for b in sueltos[i + 1:]:
                d = lejos(caja(a), caja(b))
                if b in reservas and b['nombre'].split(' · ')[0][-2:] == a['nombre'].split(' · ')[0][-2:]:
                    ok(d == 0, b['nombre'] + ': no abraza a su tubo')
                else:
                    ok(d > (0.15 if ' 08' in a['nombre'] and ' 08' in b['nombre'] else LEJOS), f"{a['nombre']} y {b['nombre']}: a {d:.3f}")
        # --- lo que no debe salir ---
        por = {s['guid']: s for s in cosas}
        for x in esp['never']['pairs']:
            ok((x['element']['guid'], x['host']['guid']) not in filas and all(x[q]['name'] == por[x[q]['guid']]['nombre'] for q in ('element', 'host')), 'never: ' + x['element']['name'])
        ok({o['guid'] for o in esp['never']['not_service_holes']} == {o['guid'] for o in ab.values() if o['kind'] != 'service hole'}, 'never: huecos')
        pil, cub = de({'IFCCOLUMN'})[0], next(w for w in hosts if w['nombre'] == 'Losa de cubierta')
        bp, bc = caja(pil), caja(cub)
        ok(bp[2][0] < bc[2][0] and bp[2][1] > bc[2][1] and all(lejos(bp, caja(h)) > LEJOS for h in cub['huecos']) and pil['radio'], 'el pilar no atraviesa la losa')
        est = [w for w in hosts if modelo(w) == 'EST']
        gemelos = [(a, b) for a in est for b in hosts if modelo(b) == 'ARQ' and all(abs(p - q) < E for x, y in zip(caja(a), caja(b)) for p, q in zip(x, y))]
        ok(len(est) == len(gemelos) == 2 and sorted((len(a['huecos']), len(b['huecos'])) for a, b in gemelos) == [(0, 1), (1, 1)], 'los muros de dos empresas')
        print(f"{v}: {len(serv)} servicios, {len(hosts)} muros y losas, {len(ab)} aberturas, {len(sale)} pares, {k['by_answer']}")
    # --- de P01 a P02 ---
    a, b = ({s['guid']: s for s in leidos[esp['versions'][v]['files'][0]]} for v in ('P01', 'P02'))
    p = esp['P01_to_P02']
    mu = p['moved'][0]
    mueve = {g for g in a.keys() & b.keys() if max(abs(x - y) for x, y in zip(a[g]['c'], b[g]['c'])) > E}
    ok(a.keys() == b.keys() and all(a[g]['medio'] == b[g]['medio'] and a[g]['ejes'] == b[g]['ejes'] for g in a), 'P02 no tiene lo mismo que P01')
    ok(mueve == {mu['guid']} | {h['guid'] for h in a[mu['guid']]['huecos']} and len(mueve) == 1 + mu['openings_that_go_with_it'], 'lo que se mueve')
    ok(all(abs(b[g]['c'][k] - a[g]['c'][k] - mu['moves_m'][k]) < E for g in mueve for k in range(3)), 'cuanto se mueve')
    r = [{f['element']['guid']: f for f in esp['versions'][v]['pairs'] if f['host']['guid'] == mu['guid']} for v in ('P01', 'P02')]
    dicho = {f['guid']: f for k in ('lose_their_hole', 'keep_their_hole', 'gain_a_hole') for f in p[k]}
    ok(dicho.keys() == r[0].keys() == r[1].keys() and all((f['before'], f['now']) == (r[0][g]['answer'], r[1][g]['answer']) and f.get('tight_mm') == r[1][g].get('tight_mm')
       for g, f in dicho.items()), 'antes y ahora')
    vacio = [{o['guid'] for o in esp['versions'][v]['openings'] if o['service_hole_without_use'] and o['host']['guid'] == mu['guid']} for v in ('P01', 'P02')]
    q = lambda k: {o['guid'] for o in p[k]}
    ok((q('hole_left_without_use'), q('hole_that_gets_use'), q('hole_without_use_before_and_now')) == (vacio[1] - vacio[0], vacio[0] - vacio[1], vacio[0] & vacio[1]), 'huecos sin uso')
    otros = [[f for f in esp['versions'][v]['pairs'] if f['host']['guid'] != mu['guid']] for v in ('P01', 'P02')]
    ok(otros[0] == otros[1], 'los demas pares cambian')
    for t in fallos:
        print('MAL:', t)
    print('TODO CUADRA' if not fallos else f'{len(fallos)} FALLOS')
    return 1 if fallos else 0


if __name__ == '__main__':
    sys.exit(main())
