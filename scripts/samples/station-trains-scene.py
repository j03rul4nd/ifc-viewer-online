"""Joins the Tochomae demo station to the trains of the map: platforms and displays that light up, and the visit.

    python scripts/samples/station-trains-scene.py      (rewrites `twin` and `story` of public/scenes/tokyo-tochomae-station.scene.json)
"""
import json, os
F = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'scenes', 'tokyo-tochomae-station.scene.json')
L = ('en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th')
def tr(*w): assert len(w) == 10, w; return dict(zip(L, w))
rest = lambda t: {k: v for k, v in t.items() if k != 'en'}
# Mapped ways of the four tracks, as in build-tochomae-station.py.
WAY = {'1': 'w662712692', '2': 'w831290450', '3': 'w831290452', '4': 'w831290454'}
HERE = {'field': 'stop', 'op': 'eq', 'value': '都庁前'}
STANDS = tr('A train stands here', 'Hay un tren parado', 'Hi ha un tren aturat', 'Un train est à quai', 'Ein Zug steht hier', 'C’è un treno fermo', 'Há um trem parado', '列車が停車中', '列车停靠中', 'รถไฟจอดอยู่')
COMES = tr('A train is on its way here', 'Viene un tren', 'Ve un tren', 'Un train arrive', 'Ein Zug kommt', 'Sta arrivando un treno', 'Um trem está chegando', '列車が接近中', '列车即将进站', 'รถไฟกำลังมา')
EDGE = tr('Platform {n} — tactile paving', 'Andén {n}: pavimento táctil', 'Andana {n}: paviment tàctil', 'Quai {n} : dalles podotactiles', 'Bahnsteig {n}: Leitstreifen', 'Binario {n}: pavimento tattile', 'Plataforma {n}: piso tátil', '{n}番線の点字ブロック', '{n} 号站台盲道', 'ชานชาลา {n}: ทางเดินสัมผัส')
SHOW = tr('Platform {n} — departure displays', 'Andén {n}: pantallas de salidas', 'Andana {n}: pantalles de sortides', 'Quai {n} : écrans des départs', 'Bahnsteig {n}: Abfahrtsanzeigen', 'Binario {n}: schermi delle partenze', 'Plataforma {n}: painéis de partidas', '{n}番線の発車案内', '{n} 号站台发车屏', 'ชานชาลา {n}: จอแสดงเวลาออก')
ASIDE = tr('The model’s own train steps aside', 'El tren del modelo se aparta', 'El tren del model s’aparta', 'Le train du modèle s’efface', 'Der Zug des Modells macht Platz', 'Il treno del modello si fa da parte', 'O trem do modelo dá lugar', 'モデルの列車は隠れます', '模型自带列车让位', 'รถไฟของโมเดลหลีกทาง')
MAP = tr('Trains of the map are running', 'Circulan los trenes del mapa', 'Circulen els trens del mapa', 'Les trains de la carte circulent', 'Die Züge der Karte fahren', 'Circolano i treni della mappa', 'Os trens do mapa circulam', '地図の列車が運行中', '地图列车运行中', 'รถไฟบนแผนที่กำลังวิ่ง')

def named(t, n=None): f = (lambda s: s.replace('{n}', n)) if n else (lambda s: s); return {'name': f(t['en']), 'names': {k: f(v) for k, v in rest(t).items()}}
def rule(id_, t, color, state): return {'id': id_, **named(t), 'match': 'all', 'filters': [{'field': 'state', 'op': 'eq', 'value': state}, HERE], 'effect': {'color': color, 'opacity': 1, 'hide': False}}
def bind(id_, t, way, query, rules, n=None): return {'id': id_, **named(t, n), 'sourceId': 'map-platforms', 'deviceId': way, 'targets': [], 'query': {'classes': [], 'storey': '', 'nameContains': query}, 'rules': rules, 'staleColor': None, 'staleAfterS': 60}
B = [bind('still-train', ASIDE, WAY['2'], 'Train at platform 2', [{'id': 'aside', **named(MAP), 'match': 'all', 'filters': [], 'effect': {'color': None, 'opacity': 1, 'hide': True}}])]
B[0]['staleAfterS'] = 0
for n, w in WAY.items():
    rules = [rule('standing', STANDS, '#3fa866', 'standing'), rule('coming', COMES, '#ff5a00', 'coming')]
    B += [bind(f'edge-{n}', EDGE, w, f'Platform {n}, tactile paving', rules, n), bind(f'display-{n}', SHOW, w, f'Departure display, platform {n}', rules, n)]

# The cut from close by: both levels of the station under the street, and the towers above.
# Scene heights are 0.55 m under the station's own levels: the map starts at the entrance A4, whose file stands there.
OPEN = [-14, 0.45, -64], [-18, -6.55, -26]
STEPS = [
    (None, OPEN[0], OPEN[1],
     tr('A station under a street', 'Una estación bajo una calle', 'Una estació sota un carrer', 'Une station sous une rue', 'Ein Bahnhof unter einer Straße', 'Una stazione sotto una strada', 'Uma estação sob uma rua', '道路の下の駅', '街道下的车站', 'สถานีใต้ถนน'),
     tr('The ground of Nishi-Shinjuku is cut open. Under it stands an IFC 4.3 model of Tochōmae station: passages, concourse and two platforms. Its depths are typical values, not a survey.',
        'El suelo de Nishi-Shinjuku está abierto. Debajo hay un modelo IFC 4.3 de la estación Tochōmae: pasillos, vestíbulo y dos andenes. Las profundidades son valores habituales, no un levantamiento.',
        'El terra de Nishi-Shinjuku és obert. A sota hi ha un model IFC 4.3 de l’estació Tochōmae: passadissos, vestíbul i dues andanes. Les fondàries són valors habituals, no un aixecament.',
        'Le sol de Nishi-Shinjuku est ouvert. Dessous, un modèle IFC 4.3 de la station Tochōmae : couloirs, salle des billets et deux quais. Les profondeurs sont des valeurs courantes, pas un relevé.',
        'Der Boden von Nishi-Shinjuku ist aufgeschnitten. Darunter steht ein IFC-4.3-Modell des Bahnhofs Tochōmae: Gänge, Halle und zwei Bahnsteige. Die Tiefen sind übliche Werte, keine Vermessung.',
        'Il suolo di Nishi-Shinjuku è aperto. Sotto c’è un modello IFC 4.3 della stazione Tochōmae: corridoi, atrio e due banchine. Le profondità sono valori tipici, non un rilievo.',
        'O solo de Nishi-Shinjuku está aberto. Embaixo há um modelo IFC 4.3 da estação Tochōmae: corredores, saguão e duas plataformas. As profundidades são valores típicos, não um levantamento.',
        '西新宿の地面を切り開いています。下にあるのは都庁前駅のIFC 4.3モデルで、通路、コンコース、ホーム2面があります。深さは一般的な値で、測量値ではありません。',
        '西新宿的地面被剖开。下面是都厅前站的 IFC 4.3 模型：通道、站厅和两座站台。深度为常见数值，并非测量结果。',
        'พื้นดินของนิชิชินจูกุถูกผ่าเปิด ด้านล่างคือโมเดล IFC 4.3 ของสถานีโทโชมาเอะ มีทางเดิน โถง และชานชาลาสองแห่ง ความลึกเป็นค่าทั่วไป ไม่ใช่การสำรวจ')),
    ('edge-2', [-30, -12.95, -7.2], [20, -14.15, -1.8],
     tr('Real trains at the platform', 'Trenes de verdad en el andén', 'Trens de debò a l’andana', 'De vrais trains à quai', 'Echte Züge am Bahnsteig', 'Treni veri in banchina', 'Trens de verdade na plataforma', 'ホームに実際の列車', '站台上的真实列车', 'รถไฟจริงที่ชานชาลา'),
     tr('Toei publishes at which station each train is, or between which two. The map moves it in between. The note above always says whether you see live trains or a recording.',
        'Toei publica en qué estación está cada tren, o entre qué dos. El mapa lo mueve en el tramo. El aviso de arriba dice siempre si ves trenes en vivo o una grabación.',
        'Toei publica a quina estació és cada tren, o entre quines dues. El mapa el mou pel tram. L’avís de dalt diu sempre si veus trens en viu o una gravació.',
        'Toei publie la station où se trouve chaque train, ou les deux entre lesquelles il roule. La carte l’anime entre elles. La note en haut dit toujours si c’est en direct ou enregistré.',
        'Toei veröffentlicht, an welchem Bahnhof ein Zug steht oder zwischen welchen er fährt. Die Karte bewegt ihn dazwischen. Der Hinweis oben sagt immer, ob live oder aufgezeichnet.',
        'Toei pubblica in quale stazione si trova ogni treno, o tra quali due. La mappa lo muove nel tratto. L’avviso in alto dice sempre se è dal vivo o registrato.',
        'A Toei publica em que estação está cada trem, ou entre quais duas. O mapa o move no trecho. O aviso acima diz sempre se é ao vivo ou gravação.',
        '都営は各列車がどの駅にいるか、どの駅間にいるかを公開しています。その間の動きは地図が計算します。ライブか記録かは上の表示に必ず出ます。',
        '都营公开每列车停在哪站或位于哪两站之间，区间内的移动由地图推算。上方提示始终说明是实时还是录制。',
        'Toei เผยแพร่ว่ารถไฟแต่ละขบวนอยู่สถานีใดหรืออยู่ระหว่างสองสถานีใด แผนที่ขยับรถไฟในช่วงนั้น ข้อความด้านบนบอกเสมอว่าเป็นสดหรือบันทึก')),
    ('display-2', [-30, -12.95, -7.2], [20, -14.15, -1.8],
     tr('The station answers', 'La estación responde', 'L’estació respon', 'La station répond', 'Der Bahnhof antwortet', 'La stazione risponde', 'A estação responde', '駅が応える', '车站作出回应', 'สถานีตอบสนอง'),
     tr('Paving and displays are objects of the IFC. They turn orange when a train is on its way to that platform and green while it stands there.',
        'El pavimento y las pantallas son objetos del IFC. Se ponen naranjas cuando viene un tren a ese andén y verdes mientras está parado.',
        'El paviment i les pantalles són objectes de l’IFC. Es posen taronges quan ve un tren a aquella andana i verds mentre hi és aturat.',
        'Le dallage et les écrans sont des objets de l’IFC. Ils passent à l’orange quand un train arrive à ce quai et au vert tant qu’il y est arrêté.',
        'Leitstreifen und Anzeigen sind Objekte der IFC. Sie werden orange, wenn ein Zug zu diesem Gleis kommt, und grün, solange er steht.',
        'Pavimento e schermi sono oggetti dell’IFC. Diventano arancioni quando un treno arriva a quel binario e verdi mentre è fermo.',
        'O piso e os painéis são objetos do IFC. Ficam laranja quando um trem vem para aquela plataforma e verdes enquanto está parado.',
        '点字ブロックと案内表示はIFCのオブジェクトです。列車が近づくとオレンジ色、停車中は緑色になります。',
        '盲道和显示屏都是 IFC 对象。列车驶来时变橙色，停靠时变绿色。',
        'ทางเดินสัมผัสและจอเป็นวัตถุใน IFC เปลี่ยนเป็นสีส้มเมื่อรถไฟกำลังมา และเป็นสีเขียวขณะจอด')),
]
d = json.load(open(F, encoding='utf-8'))
twin = {'sources': [
    {'id': 'map-trains', 'name': 'Toei trains (ODPT, live)', 'url': 'https://api-public.odpt.org/api/v4/odpt:Train?odpt:operator=odpt.Operator:Toei', 'intervalS': 30, 'enabled': True, 'mapping': {'listPath': '', 'idField': 'owl:sameAs', 'timeField': 'dc:date'}},
    {'id': 'map-platforms', 'name': 'Tracks of the map (worked out from the trains)', 'url': 'map:platforms', 'intervalS': 5, 'enabled': True, 'mapping': {'listPath': '', 'idField': 'id', 'timeField': 'updated'}}], 'bindings': B}
story = {'steps': [{'title': t, 'text': x, 'camera': {'position': p, 'target': q}, **({'binding': b} if b else {})} for b, p, q, t, x in STEPS]}
out = {}
for k, v in d.items():
    if k in ('twin', 'story'): continue
    if k == 'view': out['twin'] = twin
    out[k] = v
out['view']['camera'] = {'position': OPEN[0], 'target': OPEN[1]}
out['story'] = story
credit = 'Trains: Bureau of Transportation, Tokyo Metropolitan Government / Association for Open Data of Public Transportation (CC BY 4.0). The feed gives the station or the stretch; the place in between is worked out.'
if credit not in out['meta']['notes']: out['meta']['notes'].append(credit)
open(F, 'w', encoding='utf-8').write(json.dumps(out, ensure_ascii=False, indent=1) + '\n')
print(len(B), 'bindings', os.path.getsize(F), 'bytes')
