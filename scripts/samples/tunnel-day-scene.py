"""Scene of the tunnel at work: the six files of the Envalira demo, joined to `sim:tunnel-day` element by element.

    python scripts/samples/tunnel-day-scene.py      (ifcopenshell; writes public/scenes/envalira-tunnel-day.scene.json)

Which lamp, fan or sensor answers to which value is read from the files (name, stationing), never typed by hand.
"""
import json, os
import ifcopenshell
from ifcopenshell.util.element import get_psets

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public')
L = ('en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th')
def tr(*w): assert len(w) == 10, w; return dict(zip(L, w))
f = {k: ifcopenshell.open(os.path.join(ROOT, 'models', 'envalira', f'tunnel-{k}.ifc')) for k in ('electrical', 'ventilation', 'safety')}
def pick(file, cls, test=lambda e, m: True):
    out = []
    for e in f[file].by_type(cls):
        m = get_psets(e).get('IFCVO_Stationing', {}).get('StationM')
        if test(e, m): out.append({'globalId': e.GlobalId, 'label': e.Name})
    assert out, (file, cls)
    return sorted(out, key=lambda t: t['label'])
no = lambda e: int(e.Name.split()[-1])

RULE = {
    'on': tr('Running', 'En marcha', 'En marxa', 'En marche', 'In Betrieb', 'In funzione', 'Em funcionamento', '運転中', '运行中', 'กำลังทำงาน'),
    'off': tr('Stopped', 'Parado', 'Aturat', 'À l’arrêt', 'Aus', 'Fermo', 'Parado', '停止', '停止', 'หยุด'),
    'good': tr('Good air', 'Aire bueno', 'Aire bo', 'Air sain', 'Gute Luft', 'Aria buona', 'Ar bom', '空気は良好', '空气良好', 'อากาศดี'),
    'fair': tr('Getting worse', 'Empeora', 'Empitjora', 'Se dégrade', 'Wird schlechter', 'Peggiora', 'Piora', '悪化中', '正在变差', 'เริ่มแย่ลง'),
    'bad': tr('Bad air', 'Aire malo', 'Aire dolent', 'Air vicié', 'Schlechte Luft', 'Aria viziata', 'Ar ruim', '空気が悪い', '空气污浊', 'อากาศเสีย'),
    'clear': tr('Clear', 'Se ve bien', 'Es veu bé', 'Visibilité nette', 'Klare Sicht', 'Visibilità buona', 'Boa visibilidade', '見通し良好', '能见度好', 'มองเห็นชัด'),
    'smoke': tr('Smoke', 'Humo', 'Fum', 'Fumée', 'Rauch', 'Fumo', 'Fumaça', '煙', '烟雾', 'ควัน'),
    'open': tr('Open', 'Abierto', 'Obert', 'Ouvert', 'Offen', 'Aperto', 'Aberto', '開', '开启', 'เปิด'),
    'shut': tr('Closed', 'Cerrado', 'Tancat', 'Fermé', 'Geschlossen', 'Chiuso', 'Fechado', '閉', '关闭', 'ปิด'),
    'slow': tr('Slow traffic', 'Tráfico lento', 'Trànsit lent', 'Circulation lente', 'Zähfließend', 'Traffico lento', 'Trânsito lento', '渋滞', '车流缓慢', 'รถติด'),
    'follow': tr('This way out', 'Salida por aquí', 'Sortida per aquí', 'Sortie par ici', 'Hier hinaus', 'Uscita di qua', 'Saída por aqui', '避難方向', '由此疏散', 'ทางออกทางนี้'),
    'full': tr('Full light', 'Luz completa', 'Llum completa', 'Plein éclairage', 'Volles Licht', 'Luce piena', 'Luz total', '全灯', '全亮', 'สว่างเต็มที่'),
    'part': tr('Reduced light', 'Luz reducida', 'Llum reduïda', 'Éclairage réduit', 'Reduziertes Licht', 'Luce ridotta', 'Luz reduzida', '減光', '减光', 'ลดแสง'),
    'low': tr('Night light', 'Luz de noche', 'Llum de nit', 'Éclairage de nuit', 'Nachtlicht', 'Luce notturna', 'Luz noturna', '夜間照明', '夜间照明', 'แสงกลางคืน'),
    'light': tr('Light load', 'Poca carga', 'Poca càrrega', 'Faible charge', 'Geringe Last', 'Carico basso', 'Carga baixa', '軽負荷', '低负荷', 'โหลดน้อย'),
    'heavy': tr('Fans running', 'Con ventiladores', 'Amb ventiladors', 'Ventilateurs en marche', 'Mit Ventilatoren', 'Con ventilatori', 'Com ventiladores', '換気運転中', '风机运行', 'พัดลมทำงาน'),
}
def rule(key, color, *flt, opacity=1):
    names = {k: v for k, v in RULE[key].items() if k != 'en'}
    return {'id': key, 'name': RULE[key]['en'], 'names': names, 'match': 'all', 'filters': [{'field': a, 'op': op, **({'value': v} if v is not None else {})} for a, op, v in flt], 'effect': {'color': color, 'opacity': opacity, 'hide': False}}
B = []
def bind(id_, names, device, targets, rules, label=None):
    B.append({'id': id_, 'name': names['en'], 'names': {k: v for k, v in names.items() if k != 'en'}, 'sourceId': 'tunnel-day', 'deviceId': device, 'targets': targets, 'rules': rules, 'staleColor': None, 'staleAfterS': 0, **({'label': {'field': label}} if label else {})})

GREEN, AMBER, RED, BLUE = '#3fa866', '#e9a23b', '#d64545', '#2f9fd0'
FAN = tr('Jet fans', 'Ventiladores', 'Ventiladors', 'Accélérateurs', 'Strahlventilatoren', 'Ventilatori', 'Ventiladores', 'ジェットファン', '射流风机', 'พัดลมเจ็ต')
for a, b in ((1, 4), (5, 6), (7, 10)):
    bind(f'fans-{a}', {k: f'{v} {a}–{b}' for k, v in FAN.items()}, f'fan-{a}', pick('ventilation', 'IfcFan', lambda e, m: a <= no(e) <= b),
         [rule('on', BLUE, ('running', 'isTrue', None)), rule('off', '#8f979c')])
CO = tr('Carbon monoxide', 'Monóxido de carbono', 'Monòxid de carboni', 'Monoxyde de carbone', 'Kohlenmonoxid', 'Monossido di carbonio', 'Monóxido de carbono', '一酸化炭素', '一氧化碳', 'คาร์บอนมอนอกไซด์')
VIS = tr('Visibility', 'Visibilidad', 'Visibilitat', 'Visibilité', 'Sichttrübung', 'Visibilità', 'Visibilidade', '視程', '能见度', 'ทัศนวิสัย')
AIR = tr('Air speed', 'Velocidad del aire', 'Velocitat de l’aire', 'Vitesse de l’air', 'Luftgeschwindigkeit', 'Velocità dell’aria', 'Velocidade do ar', '風速', '风速', 'ความเร็วลม')
for z in range(1, 5):
    at = lambda what: pick('ventilation', 'IfcSensor', lambda e, m: e.Name == f'{what} sensor {z}')
    bind(f'co-{z}', {k: f'{v} {z}' for k, v in CO.items()}, f'co-{z}', at('Carbon monoxide'), [rule('bad', RED, ('ppm', 'gte', 38)), rule('fair', AMBER, ('ppm', 'gte', 22)), rule('good', GREEN)], 'label')
    bind(f'visibility-{z}', {k: f'{v} {z}' for k, v in VIS.items()}, f'visibility-{z}', at('Visibility'), [rule('smoke', RED, ('pct', 'lt', 90)), rule('clear', GREEN)])
bind('air', AIR, 'air-2', pick('ventilation', 'IfcSensor', lambda e, m: e.Name == 'Air speed sensor 2'), [rule('on', BLUE)], 'label')
bind('smoke-way', tr('Smoke dampers and duct', 'Compuertas y conducto de humo', 'Comportes i conducte de fum', 'Volets et gaine de désenfumage', 'Rauchklappen und Rauchkanal', 'Serrande e condotta fumi', 'Comportas e duto de fumaça', '排煙ダンパーとダクト', '排烟阀与风道', 'แดมเปอร์และท่อระบายควัน'), 'damper-1',
     pick('ventilation', 'IfcDamper') + pick('ventilation', 'IfcDuctSegment'), [rule('open', AMBER, ('open', 'isTrue', None)), rule('shut', '#a9aeb1')])
lamp = lambda far: pick('electrical', 'IfcLightFixture', lambda e, m: e.Name.startswith('Tunnel lamp') and (m > 150) == far)
LAMPS = [rule('full', '#fff4cf', ('pct', 'gte', 80)), rule('part', '#d9c98f', ('pct', 'gte', 45)), rule('low', '#8d7f57')]
bind('lamps-mouth', tr('Lamps near the mouth', 'Lámparas junto a la boca', 'Llums prop de la boca', 'Luminaires près de l’entrée', 'Leuchten am Portal', 'Lampade presso l’imbocco', 'Luminárias junto à boca', '坑口付近の照明', '洞口附近灯具', 'โคมไฟใกล้ปากอุโมงค์'), 'lamps-mouth', lamp(False), LAMPS)
bind('lamps-inside', tr('Lamps further in', 'Lámparas del interior', 'Llums de l’interior', 'Luminaires intérieurs', 'Leuchten im Inneren', 'Lampade interne', 'Luminárias do interior', '坑内の照明', '洞内灯具', 'โคมไฟด้านใน'), 'lamps-inside', lamp(True), LAMPS)
bind('transformer', tr('Transformer', 'Transformador', 'Transformador', 'Transformateur', 'Transformator', 'Trasformatore', 'Transformador', '変圧器', '变压器', 'หม้อแปลง'), 'transformer', pick('electrical', 'IfcTransformer'),
     [rule('heavy', AMBER, ('load_pct', 'gte', 25)), rule('light', GREEN)], 'label')
bind('lanes', tr('Lane signals', 'Señales de carril', 'Senyals de carril', 'Signaux de voie', 'Fahrstreifensignale', 'Segnali di corsia', 'Sinais de faixa', '車線信号', '车道信号', 'สัญญาณช่องจราจร'), 'lanes',
     pick('safety', 'IfcSignal'), [rule('shut', RED, ('state', 'eq', 'closed')), rule('slow', AMBER, ('state', 'eq', 'slow')), rule('open', GREEN)])
bind('way-out', tr('Signs of the emergency points', 'Rótulos de los puestos de emergencia', 'Rètols dels punts d’emergència', 'Panneaux des postes de secours', 'Schilder der Notrufnischen', 'Cartelli dei punti di emergenza', 'Placas dos pontos de emergência', '非常設備の表示灯', '应急点标志', 'ป้ายจุดฉุกเฉิน'), 'way-out',
     pick('safety', 'IfcSign', lambda e, m: 'lit sign' in e.Name), [rule('follow', '#35e07a', ('state', 'eq', 'follow'))])

STEPS = [
    (None, [116.7, 5.2, -14.6], [150, 7.4, -22.4],
     tr('A machine inside a mountain', 'Una máquina dentro de una montaña', 'Una màquina dins d’una muntanya', 'Une machine dans la montagne', 'Eine Maschine im Berg', 'Una macchina dentro la montagna', 'Uma máquina dentro da montanha', '山の中の機械', '山中的机器', 'เครื่องจักรในภูเขา'),
     tr('Six IFC files, one simulated day in four minutes. Traffic fouls the air, sensors notice, fans start, lamps follow the daylight. Tunnel and values are invented.',
        'Seis archivos IFC y un día simulado en cuatro minutos. El tráfico ensucia el aire, los sensores lo notan, arrancan los ventiladores y las lámparas siguen la luz del día. El túnel y los valores son inventados.',
        'Sis fitxers IFC i un dia simulat en quatre minuts. El trànsit embruta l’aire, els sensors ho noten, arrenquen els ventiladors i els llums segueixen la llum del dia. El túnel i els valors són inventats.',
        'Six fichiers IFC et une journée simulée en quatre minutes. Le trafic vicie l’air, les capteurs le signalent, les ventilateurs démarrent et l’éclairage suit le jour. Le tunnel et les valeurs sont inventés.',
        'Sechs IFC-Dateien und ein simulierter Tag in vier Minuten. Der Verkehr verschlechtert die Luft, Sensoren melden es, Ventilatoren laufen an, die Leuchten folgen dem Tageslicht. Tunnel und Werte sind erfunden.',
        'Sei file IFC e una giornata simulata in quattro minuti. Il traffico vizia l’aria, i sensori lo rilevano, partono i ventilatori e le lampade seguono la luce del giorno. Tunnel e valori sono inventati.',
        'Seis arquivos IFC e um dia simulado em quatro minutos. O tráfego piora o ar, os sensores percebem, os ventiladores ligam e as luminárias seguem a luz do dia. O túnel e os valores são inventados.',
        '六つのIFCファイルと、4分で進む模擬の一日。車で空気が悪くなり、センサーが検知し、ファンが動き、照明は外の明るさに従います。トンネルも数値も架空です。',
        '六个 IFC 文件，四分钟演完模拟的一天。车流使空气变差，传感器发现，风机启动，灯光随日光变化。隧道和数值均为虚构。',
        'ไฟล์ IFC หกไฟล์กับหนึ่งวันจำลองในสี่นาที รถทำให้อากาศแย่ เซนเซอร์ตรวจพบ พัดลมทำงาน และไฟปรับตามแสงวัน อุโมงค์และค่าทั้งหมดสมมติขึ้น')),
    ('co-4', [128, 5.4, -17.4], [140, 8.2, -20.3],
     tr('What the air says', 'Lo que dice el aire', 'El que diu l’aire', 'Ce que dit l’air', 'Was die Luft sagt', 'Che cosa dice l’aria', 'O que o ar diz', '空気の状態', '空气的状态', 'อากาศบอกอะไร'),
     tr('Each sensor is an IfcSensor with its own reading. The further in, the worse the air: watch it at eight in the morning.',
        'Cada sensor es un IfcSensor con su propia lectura. Cuanto más adentro, peor aire: míralo a las ocho de la mañana.',
        'Cada sensor és un IfcSensor amb la seva lectura. Com més endins, pitjor aire: mira-ho a les vuit del matí.',
        'Chaque capteur est un IfcSensor avec sa mesure. Plus on avance, plus l’air est vicié : regardez à huit heures du matin.',
        'Jeder Sensor ist ein IfcSensor mit eigenem Messwert. Je tiefer, desto schlechter die Luft: um acht Uhr morgens hinsehen.',
        'Ogni sensore è un IfcSensor con la sua lettura. Più si va dentro, peggiore è l’aria: guardala alle otto del mattino.',
        'Cada sensor é um IfcSensor com a sua leitura. Quanto mais para dentro, pior o ar: veja às oito da manhã.',
        '各センサーはIfcSensorで、それぞれ値を持ちます。奥ほど空気は悪くなります。朝8時に注目してください。',
        '每个传感器都是带读数的 IfcSensor。越往里空气越差：请看早上八点。',
        'เซนเซอร์แต่ละตัวคือ IfcSensor ที่มีค่าของตัวเอง ยิ่งลึกอากาศยิ่งแย่ ลองดูตอนแปดโมงเช้า')),
    ('fans-1', [116.7, 5.2, -14.6], [124.4, 8.8, -16.7],
     tr('The fans answer', 'Responden los ventiladores', 'Responen els ventiladors', 'Les ventilateurs répondent', 'Die Ventilatoren antworten', 'I ventilatori rispondono', 'Os ventiladores respondem', 'ファンが応える', '风机响应', 'พัดลมตอบสนอง'),
     tr('Four start first, then six, then ten. They turn blue while they run, and the air speed rises with them.',
        'Primero arrancan cuatro, luego seis y luego diez. En marcha se ven azules, y con ellos sube la velocidad del aire.',
        'Primer n’arrenquen quatre, després sis i després deu. En marxa es veuen blaus, i amb ells puja la velocitat de l’aire.',
        'Quatre démarrent d’abord, puis six, puis dix. Ils passent au bleu en marche et la vitesse de l’air augmente.',
        'Zuerst laufen vier an, dann sechs, dann zehn. Im Betrieb sind sie blau, und die Luftgeschwindigkeit steigt mit.',
        'Prima ne partono quattro, poi sei, poi dieci. In funzione diventano blu e con loro cresce la velocità dell’aria.',
        'Primeiro ligam quatro, depois seis, depois dez. Ficam azuis em funcionamento e a velocidade do ar sobe com eles.',
        'まず4台、次に6台、そして10台。運転中は青くなり、風速も上がります。',
        '先启动四台，再六台，再十台。运行时变为蓝色，风速随之上升。',
        'เริ่มสี่ตัว แล้วหก แล้วสิบ ขณะทำงานเป็นสีน้ำเงิน และความเร็วลมเพิ่มตาม')),
    ('transformer', [152.9, 5.3, -25.7], [161.0, 5.4, -19.7],
     tr('Who pays for the air', 'De dónde sale la energía', 'D’on surt l’energia', 'D’où vient l’énergie', 'Woher die Energie kommt', 'Da dove viene l’energia', 'De onde vem a energia', '電気はどこから', '电从哪里来', 'พลังงานมาจากไหน'),
     tr('Lamps and fans hang from one transformer. Its load is a sum: so many lamps, so many fans, so many watts.',
        'Lámparas y ventiladores cuelgan de un transformador. Su carga es una suma: tantas lámparas, tantos ventiladores, tantos vatios.',
        'Llums i ventiladors pengen d’un transformador. La seva càrrega és una suma: tants llums, tants ventiladors, tants watts.',
        'Éclairage et ventilateurs dépendent d’un transformateur. Sa charge est une somme : tant de lampes, tant de ventilateurs, tant de watts.',
        'Leuchten und Ventilatoren hängen an einem Transformator. Seine Last ist eine Summe: so viele Leuchten, so viele Ventilatoren, so viele Watt.',
        'Lampade e ventilatori dipendono da un trasformatore. Il suo carico è una somma: tante lampade, tanti ventilatori, tanti watt.',
        'Luminárias e ventiladores dependem de um transformador. A carga é uma soma: tantas lâmpadas, tantos ventiladores, tantos watts.',
        '照明とファンは一台の変圧器につながります。負荷は台数とワット数の合計です。',
        '灯具和风机都接在一台变压器上。负荷就是灯数、风机数和瓦数之和。',
        'ไฟและพัดลมต่อกับหม้อแปลงตัวเดียว โหลดคือผลรวมของจำนวนไฟ พัดลม และวัตต์')),
    ('smoke-way', [186, 5.2, -36.5], [212, 7.6, -48],
     tr('Half past two: smoke', 'Las dos y media: humo', 'Dos quarts de tres: fum', '14 h 30 : de la fumée', '14:30 Uhr: Rauch', 'Le due e mezza: fumo', 'Duas e meia: fumaça', '14時30分、煙', '两点半：冒烟', 'บ่ายสองครึ่ง: ควัน'),
     tr('A van stops at the lay-by. Dampers open, all fans run, the lanes close and the signs of the emergency points light up. A sketch of the idea, not a fire study.',
        'Una furgoneta se para en el apartadero. Se abren las compuertas, corren todos los ventiladores, se cierran los carriles y se encienden los rótulos de emergencia. Es un esquema de la idea, no un estudio de incendios.',
        'Una furgoneta s’atura a l’apartador. S’obren les comportes, corren tots els ventiladors, es tanquen els carrils i s’encenen els rètols d’emergència. És un esquema de la idea, no un estudi d’incendis.',
        'Une camionnette s’arrête au refuge. Les volets s’ouvrent, tous les ventilateurs tournent, les voies ferment et les panneaux de secours s’allument. Un schéma de l’idée, pas une étude incendie.',
        'Ein Transporter hält in der Nothaltebucht. Klappen öffnen, alle Ventilatoren laufen, die Fahrstreifen werden gesperrt, die Notrufschilder leuchten. Eine Skizze der Idee, kein Brandgutachten.',
        'Un furgone si ferma nella piazzola. Si aprono le serrande, girano tutti i ventilatori, le corsie chiudono e si accendono i cartelli di emergenza. È uno schema dell’idea, non uno studio antincendio.',
        'Uma van para no recuo. As comportas abrem, todos os ventiladores ligam, as faixas fecham e as placas de emergência acendem. É um esquema da ideia, não um estudo de incêndio.',
        '非常駐車帯に車が停止。ダンパーが開き、全ファンが動き、車線は閉鎖、非常設備の表示が光ります。考え方の図解であり、火災の検討ではありません。',
        '一辆面包车停在紧急停车带。排烟阀开启，全部风机运行，车道关闭，应急标志亮起。这是示意，不是消防研究。',
        'รถตู้หยุดที่ช่องจอดฉุกเฉิน แดมเปอร์เปิด พัดลมทุกตัวทำงาน ช่องจราจรปิด และป้ายฉุกเฉินสว่าง เป็นภาพแนวคิด ไม่ใช่การศึกษาด้านอัคคีภัย')),
]

base = json.load(open(os.path.join(ROOT, 'scenes', 'envalira-tunnel-systems.scene.json')))
meta = {**base['meta'], 'title': 'A road tunnel at work: air, fans, light and power (simulated day)',
        'description': 'The six IFC 4.3 files of a demo tunnel joined to a simulated day: sensors, jet fans, dampers, lamps, lane signals and the transformer change with it, element by element.',
        'tags': ['tunnel', 'digital twin', 'ventilation', 'sensors', 'IFC 4.3', 'demo'],
        'notes': ['The day is simulated: traffic, emissions, limits and loads are invented and belong to no tunnel and to no rule.', *base['meta']['notes']]}
story = {'steps': [{'title': t, 'text': x, 'camera': {'position': p, 'target': q}, **({'binding': b} if b else {})} for b, p, q, t, x in STEPS]}
twin = {'sources': [{'id': 'tunnel-day', 'name': 'A day in the tunnel (simulated)', 'url': 'sim:tunnel-day', 'intervalS': 1, 'enabled': True, 'mapping': {'listPath': 'devices', 'idField': 'id', 'timeField': 'updated'}}], 'bindings': B}
scene = {k: base[k] for k in ('$schema', 'format', 'v')} | {'meta': meta, 'models': base['models'], 'twin': twin, 'view': {**base['view'], 'camera': story['steps'][0]['camera']}, 'story': story}
out = os.path.join(ROOT, 'scenes', 'envalira-tunnel-day.scene.json')
open(out, 'w', encoding='utf-8').write(json.dumps(scene, ensure_ascii=False, indent=1) + '\n')
print(len(B), 'bindings,', sum(len(b['targets']) for b in B), 'elements,', os.path.getsize(out), 'bytes')
