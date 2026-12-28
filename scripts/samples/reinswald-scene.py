"""Scene of the gondola of Reinswald at work: a simulated day for the lifts, measured snow for the gauges, and the visit.

    python scripts/samples/reinswald-scene.py      (ifcopenshell; writes public/scenes/reinswald-gondola.scene.json)

Two sources that never share a word: `sim:ski-day` is SIMULATED; the depths are MEASURED by people there and
published by the Open Data Hub South Tyrol (CC0), and the scene holds none of them: it asks. Which part of a
scale answers to which depth is read from the files.
"""
import json, os
import ifcopenshell
import snow_gauge as G

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..', 'public')
L = ('en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th')
def tr(*w): assert len(w) == 10, w; return dict(zip(L, w))
rest = lambda t: {k: v for k, v in t.items() if k != 'en'}
named = lambda t: {'name': t['en'], 'names': rest(t)}
FILES = {'valley': 'reinswald-gondola-station.ifc', 'top': 'reinswald-snow-gauge-top.ifc'}
ifc = {k: ifcopenshell.open(os.path.join(ROOT, 'models', 'ski', f)) for k, f in FILES.items()}
ground = json.load(open(os.path.join(HERE, 'reinswald-ground.json')))
POINT = {'valley': ground['valley_point'][1], 'top': ground['top']['point'][1], 'sattele': '1FCB5F5E010D5FC9A51290C37C2A5CDB'}
FIELDS = 'Id,Shortname,SnowHeight,newSnowHeight,Temperature,LastSnowDate,LastUpdate,GpsInfo,LicenseInfo'
WAY, GREEN, ORANGE, RED, BLUE, GREY = 'w28167475', '#35c26a', '#ff5a00', '#e0392b', '#1478ff', '#8a9097'

def pick(where, cls, test=lambda n: True):
    out = [{'globalId': e.GlobalId, 'label': e.Name} for e in ifc[where].by_type(cls) if test(e.Name)]
    assert out, (where, cls)
    return sorted(out, key=lambda t: t['label'])

RUN = tr('Running (simulated)', 'En marcha (simulado)', 'En marxa (simulat)', 'En marche (simulé)', 'In Betrieb (simuliert)', 'In funzione (simulato)', 'Em marcha (simulado)', '運転中（シミュレーション）', '运行中（模拟）', 'กำลังทำงาน (จำลอง)')
HOLD = tr('Stopped by wind (simulated)', 'Parado por viento (simulado)', 'Aturat pel vent (simulat)', 'Arrêté par le vent (simulé)', 'Wegen Wind angehalten (simuliert)', 'Fermo per vento (simulato)', 'Parado pelo vento (simulado)', '強風で停止中（シミュレーション）', '因大风停运（模拟）', 'หยุดเพราะลม (จำลอง)')
SHUT = tr('Closed (simulated)', 'Cerrado (simulado)', 'Tancat (simulat)', 'Fermé (simulé)', 'Geschlossen (simuliert)', 'Chiuso (simulato)', 'Fechado (simulado)', '営業時間外（シミュレーション）', '已关闭（模拟）', 'ปิด (จำลอง)')
DEEP = tr('Measured snow depth', 'Espesor de nieve medido', 'Gruix de neu mesurat', 'Hauteur de neige mesurée', 'Gemessene Schneehöhe', 'Altezza neve misurata', 'Altura da neve medida', '積雪深（計測値）', '实测积雪深度', 'ความหนาหิมะที่วัดได้')
def rule(id_, t, color, *flt): return {'id': id_, **named(t), 'match': 'all', 'filters': [{'field': f, 'op': op, 'value': v} for f, op, v in flt], 'effect': {'color': color, 'opacity': 1, 'hide': False}}
STATES = [rule('running', RUN, GREEN, ('status', 'eq', 'open')), rule('held', HOLD, ORANGE, ('status', 'eq', 'hold')), rule('closed', SHUT, RED, ('status', 'eq', 'closed'))]
B = []
def bind(id_, t, source, device, targets, rules, stale=None, after=900, **more):
    B.append({'id': id_, **named(t), 'sourceId': source, 'deviceId': device, 'targets': targets, 'rules': rules, 'staleColor': stale, 'staleAfterS': after, **more})
bind('station-lamps', tr('Gondola: lights of the station', 'Telecabina: luces de la estación', 'Telecabina: llums de l’estació', 'Télécabine : lampes de la gare', 'Gondelbahn: Lampen der Station', 'Cabinovia: luci della stazione', 'Telecabina: luzes da estação', 'ゴンドラ：駅舎のランプ', '缆车：车站指示灯', 'กระเช้า: ไฟของสถานี'),
     'map-ski-lifts', WAY, pick('valley', 'IfcSignal'), STATES, GREY)
bind('state-board', tr('Gondola: board over the gates', 'Telecabina: panel sobre los tornos', 'Telecabina: panell sobre els torns', 'Télécabine : panneau au-dessus des portillons', 'Gondelbahn: Tafel über den Drehkreuzen', 'Cabinovia: tabellone sopra i tornelli', 'Telecabina: painel sobre as catracas', 'ゴンドラ：改札上の表示板', '缆车：闸机上方显示屏', 'กระเช้า: ป้ายเหนือประตูหมุน'),
     'map-ski-lifts', WAY, pick('valley', 'IfcAudioVisualAppliance', lambda n: n.startswith('State board')), STATES, GREY)
bind('wind', tr('Wind stop of the gondola', 'Parada por viento del telecabina', 'Aturada per vent del telecabina', 'Arrêt de la télécabine par vent', 'Windstopp der Gondelbahn', 'Fermo vento della cabinovia', 'Parada por vento da telecabina', 'ゴンドラの強風停止', '缆车大风停运', 'กระเช้าหยุดเพราะลม'),
     'map-ski-lifts', WAY, pick('valley', 'IfcSensor', lambda n: n.startswith('Wind')), [rule('held', HOLD, ORANGE, ('status', 'eq', 'hold'))])
GAUGE = {'valley': tr('Snow at the valley station', 'Nieve en la estación inferior', 'Neu a l’estació inferior', 'Neige à la gare aval', 'Schnee an der Talstation', 'Neve alla stazione a valle', 'Neve na estação de baixo', '山麓駅の積雪', '山下站积雪', 'หิมะที่สถานีล่าง'),
         'top': tr('Snow at the top of the gondola', 'Nieve en lo alto del telecabina', 'Neu a dalt del telecabina', 'Neige en haut de la télécabine', 'Schnee an der Bergstation', 'Neve alla stazione a monte', 'Neve no topo da telecabina', '山頂駅の積雪', '山上站积雪', 'หิมะที่สถานีบน')}
OLD = 48 * 3600
for where, t in GAUGE.items():
    bind(f'snow-{where}', t, 'map-snow', POINT[where], pick(where, 'IfcSensor', lambda n: n.startswith('Snow depth')), [rule('measured', DEEP, BLUE, ('depth_cm', 'gte', 0))], GREY, OLD, label={'field': 'depth_cm', 'unit': 'cm', 'measured': 'Europe/Rome'})
    for i in range(G.FIELDS):
        # A field is full from its middle on.
        bind(f'snow-{where}-{i * 10 + 10}', t, 'map-snow', POINT[where], pick(where, 'IfcPlate', lambda n: n == G.field(where, i)), [rule('measured', DEEP, BLUE, ('depth_cm', 'gte', i * 10 + 5))], None, OLD, part=True)

CAM = json.load(open(os.path.join(HERE, 'reinswald-cameras.json')))
STEPS = [
    ('open', None,
     tr('A gondola station at work', 'Una estación de telecabina en marcha', 'Una estació de telecabina en marxa', 'Une gare de télécabine en marche', 'Eine Gondelstation im Betrieb', 'Una stazione di cabinovia al lavoro', 'Uma estação de telecabina em funcionamento', '動くゴンドラ駅', '运行中的缆车站', 'สถานีกระเช้าที่กำลังทำงาน'),
     tr('This IFC 4.3 station stands where OpenStreetMap maps the gondola of Reinswald, in South Tyrol. The building is invented. The day is simulated: lifts open, wind stops two, everything closes.',
        'Esta estación IFC 4.3 está donde OpenStreetMap sitúa el telecabina de Reinswald, en Tirol del Sur. El edificio es inventado. El día es simulado: abren los remontes, el viento para dos y todo cierra.',
        'Aquesta estació IFC 4.3 és on OpenStreetMap situa el telecabina de Reinswald, al Tirol del Sud. L’edifici és inventat. El dia és simulat: obren els remuntadors, el vent n’atura dos i tot tanca.',
        'Cette gare IFC 4.3 se trouve là où OpenStreetMap place la télécabine de Reinswald, dans le Tyrol du Sud. Le bâtiment est inventé. La journée est simulée : les remontées ouvrent, le vent en arrête deux, tout ferme.',
        'Diese IFC-4.3-Station steht dort, wo OpenStreetMap die Gondelbahn Reinswald in Südtirol verzeichnet. Das Gebäude ist erfunden. Der Tag ist simuliert: Die Lifte öffnen, der Wind hält zwei an, alles schließt.',
        'Questa stazione IFC 4.3 sorge dove OpenStreetMap colloca la cabinovia di Reinswald (San Martino), in Alto Adige. L’edificio è inventato. La giornata è simulata: gli impianti aprono, il vento ne ferma due, tutto chiude.',
        'Esta estação IFC 4.3 fica onde o OpenStreetMap situa a telecabina de Reinswald, no Tirol do Sul. O edifício é inventado. O dia é simulado: os teleféricos abrem, o vento para dois e tudo fecha.',
        'このIFC 4.3の駅は、OpenStreetMapに載っている南チロル・ラインスヴァルトのゴンドラの位置に建っています。建物は架空です。一日の動きはシミュレーションで、リフトが動き出し、風で2基が止まり、最後にすべて閉まります。',
        '这座 IFC 4.3 车站位于 OpenStreetMap 标注的南蒂罗尔 Reinswald 缆车处。建筑是虚构的。一天的运行是模拟的：缆车开放，大风使两条停运，最后全部关闭。',
        'สถานี IFC 4.3 นี้ตั้งอยู่ตรงที่ OpenStreetMap ระบุกระเช้า Reinswald ในเซาท์ทีโรล ตัวอาคารเป็นการสมมติ วันทำการเป็นการจำลอง: ลิฟต์เปิด ลมทำให้หยุดสองสาย แล้วทุกอย่างปิด')),
    ('hall', 'state-board',
     tr('Inside the hall', 'Dentro de la estación', 'Dins de l’estació', 'Dans la gare', 'In der Halle', 'Dentro la stazione', 'Dentro da estação', '駅の中', '站厅内部', 'ภายในโถงสถานี'),
     tr('Turnstiles, deck, motor, control room: each is an object of the IFC with its own data. Click the motor to read its power and its next inspection. Those are demo values.',
        'Tornos, andén, motor, sala de control: cada cosa es un objeto del IFC con sus datos. Pulsa el motor para ver su potencia y su próxima inspección. Son valores de demostración.',
        'Torns, andana, motor, sala de control: cada cosa és un objecte de l’IFC amb les seves dades. Prem el motor per veure’n la potència i la propera inspecció. Són valors de demostració.',
        'Portillons, quai, moteur, salle de commande : chacun est un objet de l’IFC avec ses données. Cliquez sur le moteur pour voir sa puissance et sa prochaine inspection. Ce sont des valeurs de démonstration.',
        'Drehkreuze, Plattform, Motor, Leitstand: Jedes ist ein Objekt der IFC mit eigenen Daten. Klicken Sie auf den Motor für Leistung und nächste Prüfung. Das sind Demowerte.',
        'Tornelli, banchina, motore, sala di controllo: ognuno è un oggetto dell’IFC con i suoi dati. Clicca sul motore per vederne la potenza e la prossima ispezione. Sono valori dimostrativi.',
        'Catracas, plataforma, motor, sala de controle: cada um é um objeto do IFC com seus dados. Clique no motor para ver a potência e a próxima inspeção. São valores de demonstração.',
        '改札、乗り場、モーター、運転室。どれもデータを持つIFCのオブジェクトです。モーターをクリックすると出力と次回点検日が見られます。値はデモ用です。',
        '闸机、站台、电机、控制室，都是带有各自数据的 IFC 对象。点击电机可查看功率和下次检修日期。这些是演示数值。',
        'ประตูหมุน ชานชาลา มอเตอร์ ห้องควบคุม ล้วนเป็นวัตถุใน IFC ที่มีข้อมูลของตัวเอง คลิกมอเตอร์เพื่อดูกำลังและกำหนดตรวจครั้งต่อไป เป็นค่าสาธิต')),
    ('rope', 'station-lamps',
     tr('The rope of the map, the wheel of the model', 'El cable del mapa, la polea del modelo', 'El cable del mapa, la politja del model', 'Le câble de la carte, la poulie du modèle', 'Das Seil der Karte, die Scheibe des Modells', 'La fune della mappa, la puleggia del modello', 'O cabo do mapa, a polia do modelo', '地図のロープ、モデルの滑車', '地图的钢索，模型的驱动轮', 'สายเคเบิลของแผนที่ ล้อขับของโมเดล'),
     tr('The mapped line runs onto the model’s own drive wheel, and the cabins of the map turn round it. The lights show the state of the lift: green running, orange stopped by wind, red closed. Simulated.',
        'La línea del mapa llega hasta la polea motriz del modelo y las cabinas del mapa giran en ella. Las luces dicen el estado: verde en marcha, naranja parado por viento, rojo cerrado. Es simulado.',
        'La línia del mapa arriba fins a la politja motriu del model i les cabines del mapa hi giren. Els llums diuen l’estat: verd en marxa, taronja aturat pel vent, vermell tancat. És simulat.',
        'La ligne de la carte arrive sur la poulie motrice du modèle et les cabines de la carte en font le tour. Les lampes disent l’état : vert en marche, orange arrêté par le vent, rouge fermé. C’est simulé.',
        'Die Linie der Karte läuft auf die Antriebsscheibe des Modells, und die Kabinen der Karte fahren um sie herum. Die Lampen zeigen den Zustand: grün in Betrieb, orange wegen Wind angehalten, rot geschlossen. Simuliert.',
        'La linea della mappa arriva sulla puleggia motrice del modello e le cabine della mappa le girano attorno. Le luci dicono lo stato: verde in funzione, arancione fermo per vento, rosso chiuso. È simulato.',
        'A linha do mapa chega à polia motriz do modelo e as cabines do mapa giram nela. As luzes dizem o estado: verde em marcha, laranja parado pelo vento, vermelho fechado. É simulado.',
        '地図上の路線がモデルの駆動滑車につながり、地図のゴンドラがそこを回ります。ランプは状態を示します。緑は運転中、オレンジは強風で停止、赤は営業時間外。シミュレーションです。',
        '地图上的线路接到模型自己的驱动轮上，地图中的车厢绕它转弯。灯光显示状态：绿色运行，橙色因风停运，红色关闭。均为模拟。',
        'เส้นทางบนแผนที่วิ่งเข้าล้อขับของโมเดล และกระเช้าของแผนที่เลี้ยวรอบล้อนั้น ไฟบอกสถานะ: เขียวทำงาน ส้มหยุดเพราะลม แดงปิด เป็นการจำลอง')),
    ('gauge', 'snow-valley',
     tr('Snow somebody measured', 'Nieve que alguien ha medido', 'Neu que algú ha mesurat', 'De la neige mesurée', 'Schnee, den jemand gemessen hat', 'Neve che qualcuno ha misurato', 'Neve que alguém mediu', '実際に計測された雪', '有人实测的积雪', 'หิมะที่มีคนวัดจริง'),
     tr('The blue part of the scale is the depth published for the valley station, with its date. It comes from the Open Data Hub South Tyrol. After 48 hours it no longer counts as current.',
        'La parte azul de la escala es el espesor publicado para la estación inferior, con su fecha. Viene del Open Data Hub de Tirol del Sur. Pasadas 48 horas deja de contar como actual.',
        'La part blava de l’escala és el gruix publicat per a l’estació inferior, amb la data. Ve de l’Open Data Hub del Tirol del Sud. Passades 48 hores deixa de comptar com a actual.',
        'La partie bleue de l’échelle est la hauteur publiée pour la gare aval, avec sa date. Elle vient de l’Open Data Hub du Tyrol du Sud. Au-delà de 48 heures, elle ne compte plus comme actuelle.',
        'Der blaue Teil der Skala ist die für die Talstation veröffentlichte Schneehöhe mit Datum. Sie kommt vom Open Data Hub Südtirol. Nach 48 Stunden gilt sie nicht mehr als aktuell.',
        'La parte blu della scala è l’altezza pubblicata per la stazione a valle, con la data. Viene dall’Open Data Hub Alto Adige. Dopo 48 ore non vale più come attuale.',
        'A parte azul da escala é a altura publicada para a estação de baixo, com a data. Vem do Open Data Hub do Tirol do Sul. Depois de 48 horas deixa de valer como atual.',
        '目盛りの青い部分が、山麓駅について公表された積雪深です。日付も付いています。出典は南チロルのOpen Data Hub。48時間を過ぎると現在の値としては扱いません。',
        '标尺的蓝色部分是山下站公布的积雪深度，并附日期。数据来自南蒂罗尔 Open Data Hub。超过 48 小时便不再视为当前数据。',
        'ส่วนสีน้ำเงินของสเกลคือความหนาหิมะที่ประกาศสำหรับสถานีล่างพร้อมวันที่ มาจาก Open Data Hub เซาท์ทีโรล เกิน 48 ชั่วโมงจะไม่ถือเป็นค่าปัจจุบัน')),
    ('ride', None,
     tr('The ride up', 'La subida', 'La pujada', 'La montée', 'Die Fahrt nach oben', 'La salita', 'A subida', '山頂へ', '上山途中', 'ขึ้นสู่ยอด'),
     tr('From 1,570 to 2,130 metres, as mapped. The towers stand where OpenStreetMap has them; their heights and the sag of the rope are estimated.',
        'De 1.570 a 2.130 metros, según el mapa. Las torres están donde las tiene OpenStreetMap; su altura y la curva del cable son estimadas.',
        'De 1.570 a 2.130 metres, segons el mapa. Les torres són on les té OpenStreetMap; l’alçada i la corba del cable són estimades.',
        'De 1 570 à 2 130 mètres, d’après la carte. Les pylônes sont là où OpenStreetMap les place ; leur hauteur et la flèche du câble sont estimées.',
        'Von 1.570 auf 2.130 Meter, laut Karte. Die Stützen stehen, wo OpenStreetMap sie verzeichnet; ihre Höhe und der Seildurchhang sind geschätzt.',
        'Da 1.570 a 2.130 metri, secondo la mappa. I piloni sono dove li ha OpenStreetMap; la loro altezza e la freccia della fune sono stimate.',
        'De 1.570 a 2.130 metros, segundo o mapa. As torres estão onde o OpenStreetMap as tem; a altura delas e a curva do cabo são estimadas.',
        '地図によれば標高1,570 mから2,130 mまで。支柱の位置はOpenStreetMapのとおりで、高さとロープのたるみは推定です。',
        '按地图标注，从海拔 1,570 米升至 2,130 米。支架位置来自 OpenStreetMap；高度和钢索垂度为估算。',
        'จากความสูง 1,570 ถึง 2,130 เมตรตามแผนที่ เสาอยู่ตรงที่ OpenStreetMap ระบุ ส่วนความสูงของเสาและการหย่อนของเคเบิลเป็นค่าประมาณ')),
    ('top', 'snow-top',
     tr('The same gauge at the top', 'La misma escala, arriba', 'La mateixa escala, a dalt', 'La même échelle, en haut', 'Dieselbe Skala oben', 'La stessa scala, in cima', 'A mesma escala, no topo', '山頂にも同じ目盛り', '山顶的同款标尺', 'สเกลเดียวกันที่ยอด'),
     tr('A second IFC file stands beside the top station and reads its own measuring point. Compare the two blue columns.',
        'Un segundo archivo IFC está junto a la estación superior y lee su propio punto de medida. Compara las dos columnas azules.',
        'Un segon fitxer IFC és al costat de l’estació superior i llegeix el seu propi punt de mesura. Compara les dues columnes blaves.',
        'Un second fichier IFC se trouve près de la gare amont et lit son propre point de mesure. Comparez les deux colonnes bleues.',
        'Eine zweite IFC-Datei steht neben der Bergstation und liest ihren eigenen Messpunkt. Vergleichen Sie die beiden blauen Säulen.',
        'Un secondo file IFC sta accanto alla stazione a monte e legge il suo punto di misura. Confronta le due colonne blu.',
        'Um segundo arquivo IFC fica ao lado da estação de cima e lê o seu próprio ponto de medição. Compare as duas colunas azuis.',
        '山頂駅のそばにはもう一つのIFCファイルがあり、別の計測点の値を読みます。二つの青い柱を比べてください。',
        '第二个 IFC 文件立在山上站旁，读取它自己的测点。比较两根蓝色标柱。',
        'ไฟล์ IFC ที่สองอยู่ข้างสถานีบนและอ่านจุดวัดของตัวเอง ลองเทียบแถบสีน้ำเงินทั้งสอง')),
    ('mountain', None,
     tr('The whole mountain', 'Toda la montaña', 'Tota la muntanya', 'Toute la montagne', 'Der ganze Berg', 'Tutta la montagna', 'A montanha inteira', '山の全体', '整座山', 'ทั้งภูเขา'),
     tr('Every mapped lift and run, coloured by grade as in Europe. While there is a recent measurement, the white of the ground is drawn from three measured points. It is a drawing, not a survey.',
        'Todos los remontes y pistas del mapa, con el color de su dificultad como en Europa. Mientras hay una medición reciente, el blanco del suelo se dibuja a partir de tres puntos medidos. Es un dibujo, no un levantamiento.',
        'Tots els remuntadors i pistes del mapa, amb el color de la dificultat com a Europa. Mentre hi ha una mesura recent, el blanc del terra es dibuixa a partir de tres punts mesurats. És un dibuix, no un aixecament.',
        'Toutes les remontées et pistes de la carte, colorées selon la difficulté comme en Europe. Tant qu’il y a une mesure récente, le blanc du sol est dessiné à partir de trois points mesurés. C’est un dessin, pas un relevé.',
        'Alle kartierten Lifte und Pisten, nach Schwierigkeit gefärbt wie in Europa. Solange es eine aktuelle Messung gibt, wird das Weiß des Bodens aus drei Messpunkten gezeichnet. Eine Zeichnung, keine Vermessung.',
        'Tutti gli impianti e le piste della mappa, colorati per difficoltà come in Europa. Finché c’è una misura recente, il bianco del suolo è disegnato da tre punti misurati. È un disegno, non un rilievo.',
        'Todos os teleféricos e pistas do mapa, com a cor da dificuldade como na Europa. Enquanto há uma medição recente, o branco do solo é desenhado a partir de três pontos medidos. É um desenho, não um levantamento.',
        '地図にあるすべてのリフトとコースを、ヨーロッパ式の難度の色で表示しています。最近の計測がある間、地面の白さは3つの計測点から描かれます。図であり、測量ではありません。',
        '地图上的全部缆车和雪道，按欧洲难度着色。有近期测量时，地面的白色根据三个测点绘制。这是示意图，不是测绘。',
        'ลิฟต์และทางสกีทั้งหมดบนแผนที่ ใช้สีตามระดับความยากแบบยุโรป เมื่อมีการวัดล่าสุด สีขาวของพื้นจะวาดจากจุดวัดสามจุด เป็นภาพวาด ไม่ใช่การสำรวจ')),
]
SIM = 'Lifts and pistes (simulated day)'
src = lambda id_, path: {'id': id_, 'name': SIM, 'url': 'sim:ski-day', 'intervalS': 5, 'enabled': True, 'mapping': {'listPath': path, 'idField': 'id', 'timeField': 'updatedAt'}}
doc = {
    '$schema': 'https://www.ifcvieweronline.eu/schemas/scene-v1.json', 'format': 'ifc-viewer-scene', 'v': 1,
    'meta': {
        'title': 'Reinswald — a gondola station at work, with measured snow (demo)',
        'description': 'A demo IFC 4.3 gondola station where the mapped gondola of Reinswald (Sarntal, South Tyrol) starts, on the 3D map of its mountain. The mapped rope runs onto the model’s drive wheel, a simulated day opens and closes the lifts, and two IFC snow gauges show the depth people measured there, with its date.',
        'license': 'CC BY 4.0 (this scene document). Lifts, pistes and buildings: © OpenStreetMap contributors (ODbL). Snow depth: Open Data Hub South Tyrol / LTS (CC0).',
        'tags': ['ski', 'south tyrol', 'gondola', 'IFC 4.3', 'digital twin', 'snow depth', 'measured', 'simulated', 'demo'],
        'place': {'name': 'Reinswald (San Martino), Sarntal, South Tyrol (Italy)', 'lat': 46.6881946, 'lon': 11.420581}, 'createdAt': '2026-12-28T00:00:00Z',
        'notes': ['SIMULATED: the states of lifts and pistes, a day in 24 seconds. They are not the resort’s and never were.',
                  'MEASURED: the snow depths, published for three points by the Open Data Hub South Tyrol (CC0). They are asked for when the scene opens; one older than 48 hours is not shown as current.',
                  'The white of the ground is drawn from those three points: straight lines between their heights, and 5 cm less for every 100 m below the lowest, which is an assumption.',
                  'The station and the gauges are invented, with typical dimensions. They are not the ones that stand there and were not made from any drawing of the operator.',
                  'Where the lift starts, its direction, name and cabin size come from OpenStreetMap; tower heights and sag are estimates of the map.'],
    },
    # The station first: the map takes its middle, and its village, from the first model.
    'models': [{'url': f'/models/ski/{FILES[k]}', 'name': FILES[k]} for k in ('valley', 'top')],
    'twin': {'sources': [src('map-ski-lifts', 'lifts'), src('map-ski-runs', 'runs'),
                         {'id': 'map-snow', 'name': 'Snow depth, measured (Open Data Hub South Tyrol)', 'url': f"https://tourism.opendatahub.com/v1/Weather/Measuringpoint?idlist={','.join(POINT.values())}&fields={FIELDS}", 'intervalS': 900, 'enabled': True, 'mapping': {'listPath': '', 'idField': 'id', 'timeField': 'measured_at'}}],
             'bindings': B},
    'view': {'map': 'terrain,buildings', 'finish': 'file', 'anchor': 'first', 'solar': CAM['solar'], 'camera': {'position': CAM['open'][0], 'target': CAM['open'][1]}},
    'story': {'steps': [{'title': t, 'text': x, 'camera': {'position': CAM[c][0], 'target': CAM[c][1]}, **({'binding': b} if b else {})} for c, b, t, x in STEPS]},
}
OUT = os.path.join(ROOT, 'scenes', 'reinswald-gondola.scene.json')
open(OUT, 'w', encoding='utf-8').write(json.dumps(doc, ensure_ascii=False, indent=1) + '\n')
print(len(B), 'bindings', len(STEPS), 'steps', os.path.getsize(OUT), 'bytes')
