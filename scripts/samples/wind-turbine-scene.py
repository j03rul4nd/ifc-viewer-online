"""The scene of the invented wind turbine of the Sierra del Perdon: today, one new beside the old ones, inside, under the grass and from afar.

    python scripts/samples/wind-turbine-scene.py      (writes public/scenes/wind-turbine-navarre.scene.json)

Scene metres: x east, y up from the ground at the tower, z south.
"""
import json
import math
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/scenes/wind-turbine-navarre.scene.json')
LANGS = ('en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th')


def tr(*w): assert len(w) == 10, w; assert all(len(x) <= 600 for x in w), max(map(len, w)); return dict(zip(LANGS, w))


def named(t): return {'name': t['en'], 'names': {k: v for k, v in t.items() if k != 'en'}}


# The cuts: one through the tower, seen from the side of the door, and one along the machine room, seen from its left.
DOOR, FACE = math.radians(-20), math.radians(210)
r3 = lambda *v: [round(c, 4) + 0.0 for c in v]
TOWER_CUT = {'point': r3(.62 * math.cos(DOOR), 0, -.62 * math.sin(DOOR)), 'normal': r3(-math.cos(DOOR), 0, math.sin(DOOR))}
left = (-math.sin(FACE), math.cos(FACE)); ROOM_CUT = {'point': r3(1.38 * left[0], 118, -1.38 * left[1]), 'normal': r3(-left[0], 0, left[1])}

WIDE = [-190, 62, 250], [16, 52, -24]          # the turbine in the upper half: the card of the tour lies over the lower one
STEPS = [
    (*WIDE, 'today', None,
     tr('The ridge today', 'La sierra hoy', 'La serra avui', 'La crête aujourd’hui', 'Der Höhenzug heute', 'Il crinale oggi', 'A serra hoje', '今の尾根', '今天的山脊', 'สันเขาในวันนี้'),
     tr('The Sierra del Perdón, in Navarre. OpenStreetMap has 40 wind turbines on this ridge, of 500 and 600 kW. The map draws the ones near here at an estimated size: hub at 35 m, rotor of 43 m.',
        'La sierra del Perdón, en Navarra. OpenStreetMap tiene 40 aerogeneradores en esta sierra, de 500 y 600 kW. El mapa dibuja los más cercanos con un tamaño estimado: buje a 35 m y rotor de 43 m.',
        'La serra del Perdó, a Navarra. OpenStreetMap té 40 aerogeneradors en aquesta serra, de 500 i 600 kW. El mapa dibuixa els més propers amb una mida estimada: boixa a 35 m i rotor de 43 m.',
        'La Sierra del Perdón, en Navarre. OpenStreetMap compte 40 éoliennes sur cette crête, de 500 et 600 kW. La carte dessine les plus proches à une taille estimée : moyeu à 35 m, rotor de 43 m.',
        'Die Sierra del Perdón in Navarra. OpenStreetMap führt auf diesem Höhenzug 40 Windräder mit 500 und 600 kW. Die Karte zeichnet die nächsten in geschätzter Größe: Nabe auf 35 m, Rotor 43 m.',
        'La Sierra del Perdón, in Navarra. OpenStreetMap ha 40 turbine eoliche su questo crinale, da 500 e 600 kW. La mappa disegna le più vicine con una dimensione stimata: mozzo a 35 m, rotore di 43 m.',
        'A Sierra del Perdón, em Navarra. O OpenStreetMap tem 40 aerogeradores nesta serra, de 500 e 600 kW. O mapa desenha os mais próximos com um tamanho estimado: cubo a 35 m e rotor de 43 m.',
        'スペイン・ナバラ州のペルドン山地。OpenStreetMapには、この尾根に500 kWと600 kWの風車が40基登録されています。地図は近くの風車を推定の大きさで描きます。ハブ高さ35 m、ローター直径43 mです。',
        '西班牙纳瓦拉的佩尔东山。OpenStreetMap 在这条山脊上标有 40 台风力发电机，功率为 500 和 600 千瓦。地图按估算尺寸绘制附近的几台：轮毂高 35 米，叶轮直径 43 米。',
        'เทือกเขาเปร์ดอนในแคว้นนาวาร์รา ประเทศสเปน OpenStreetMap มีกังหันลม 40 ต้นบนสันเขานี้ ขนาด 500 และ 600 กิโลวัตต์ แผนที่วาดต้นที่อยู่ใกล้ด้วยขนาดโดยประมาณ คือดุมสูง 35 เมตร โรเตอร์กว้าง 43 เมตร')),
    (*WIDE, None, None,
     tr('One of today’s size', 'Uno del tamaño de hoy', 'Un de la mida d’avui', 'Une éolienne d’aujourd’hui', 'Eines in heutiger Größe', 'Una delle dimensioni di oggi', 'Um do tamanho de hoje', '現在の大きさの風車', '一台当今尺寸的风机', 'กังหันขนาดปัจจุบันหนึ่งต้น'),
     tr('Same view, with one turbine of the size sold today: hub at 118 m, rotor of 163 m, blade tip at 199.5 m, 6.8 MW. It is invented. Nobody plans it here. The blades stand still, because this scene has no wind data.',
        'La misma vista, con un aerogenerador del tamaño que se vende hoy: buje a 118 m, rotor de 163 m, punta de pala a 199,5 m, 6,8 MW. Es inventado. Nadie lo planea aquí. Las palas están quietas porque esta escena no tiene datos de viento.',
        'La mateixa vista, amb un aerogenerador de la mida que es ven avui: boixa a 118 m, rotor de 163 m, punta de pala a 199,5 m, 6,8 MW. És inventat. Ningú no el planeja aquí. Les pales estan quietes perquè aquesta escena no té dades de vent.',
        'La même vue, avec une éolienne de la taille vendue aujourd’hui : moyeu à 118 m, rotor de 163 m, bout de pale à 199,5 m, 6,8 MW. Elle est inventée. Personne ne la prévoit ici. Les pales sont immobiles, car cette scène n’a pas de données de vent.',
        'Derselbe Blick mit einem Windrad in der Größe, die heute verkauft wird: Nabe auf 118 m, Rotor 163 m, Blattspitze auf 199,5 m, 6,8 MW. Es ist erfunden. Niemand plant es hier. Die Blätter stehen still, denn diese Szene hat keine Winddaten.',
        'La stessa vista, con una turbina delle dimensioni vendute oggi: mozzo a 118 m, rotore di 163 m, punta della pala a 199,5 m, 6,8 MW. È inventata. Nessuno la progetta qui. Le pale sono ferme perché questa scena non ha dati sul vento.',
        'A mesma vista, com um aerogerador do tamanho que se vende hoje: cubo a 118 m, rotor de 163 m, ponta da pá a 199,5 m, 6,8 MW. É inventado. Ninguém o planeja aqui. As pás estão paradas porque esta cena não tem dados de vento.',
        '同じ視点に、現在販売されている大きさの風車を1基置きました。ハブ高さ118 m、ローター直径163 m、翼の先端199.5 m、6.8 MWです。架空のもので、ここに計画はありません。この場面には風のデータがないため、翼は止まっています。',
        '同一视角，加上一台当今在售尺寸的风机：轮毂高 118 米，叶轮直径 163 米，叶尖高 199.5 米，6.8 兆瓦。它是虚构的，这里没有任何建设计划。叶片静止不动，因为这个场景没有风的数据。',
        'มุมมองเดิม แต่มีกังหันขนาดที่ขายกันในปัจจุบันเพิ่มหนึ่งต้น ดุมสูง 118 เมตร โรเตอร์กว้าง 163 เมตร ปลายใบสูง 199.5 เมตร กำลัง 6.8 เมกะวัตต์ เป็นกังหันสมมติ ไม่มีใครวางแผนจะสร้างที่นี่ ใบพัดหยุดนิ่งเพราะฉากนี้ไม่มีข้อมูลลม')),
    ([7.4, 121.6, 14.6], [2.2, 116.4, -1.2], None, ROOM_CUT,
     tr('The machine room at the top', 'La sala de máquinas, arriba', 'La sala de màquines, a dalt', 'La salle des machines, tout en haut', 'Der Maschinenraum ganz oben', 'La sala macchine, in alto', 'A sala de máquinas, no alto', '頂上の機械室', '塔顶的机舱', 'ห้องเครื่องบนยอดเสา'),
     tr('One side of the nacelle is cut away. The rotor turns the main shaft, the gearbox raises the speed and the generator makes the electricity. The transformer brings it to 30 kV. On the roof: the cooler, a wind vane, an anemometer and two red lights for aircraft. Sizes and layout are assumed.',
        'La góndola está cortada por un lado. El rotor mueve el eje principal, la multiplicadora sube la velocidad y el generador produce la electricidad. El transformador la lleva a 30 kV. En el techo: el radiador, una veleta, un anemómetro y dos luces rojas para los aviones. Medidas y disposición son supuestas.',
        'La gòndola està tallada per un costat. El rotor mou l’eix principal, la multiplicadora puja la velocitat i el generador produeix l’electricitat. El transformador la porta a 30 kV. Al sostre: el radiador, un penell, un anemòmetre i dos llums vermells per als avions. Mides i disposició són suposades.',
        'Un côté de la nacelle est coupé. Le rotor entraîne l’arbre principal, le multiplicateur augmente la vitesse et la génératrice produit l’électricité. Le transformateur la porte à 30 kV. Sur le toit : le radiateur, une girouette, un anémomètre et deux feux rouges pour les avions. Dimensions et disposition sont supposées.',
        'Eine Seite der Gondel ist weggeschnitten. Der Rotor dreht die Hauptwelle, das Getriebe erhöht die Drehzahl, der Generator erzeugt den Strom. Der Transformator bringt ihn auf 30 kV. Auf dem Dach: der Kühler, eine Windfahne, ein Anemometer und zwei rote Lichter für Flugzeuge. Maße und Anordnung sind angenommen.',
        'Un lato della navicella è tagliato. Il rotore muove l’albero principale, il moltiplicatore aumenta la velocità e il generatore produce l’elettricità. Il trasformatore la porta a 30 kV. Sul tetto: il radiatore, una banderuola, un anemometro e due luci rosse per gli aerei. Misure e disposizione sono ipotizzate.',
        'Um lado da nacele está cortado. O rotor move o eixo principal, a multiplicadora aumenta a velocidade e o gerador produz a eletricidade. O transformador a leva a 30 kV. No teto: o radiador, um cata-vento, um anemômetro e duas luzes vermelhas para os aviões. Medidas e disposição são supostas.',
        'ナセルの片側を切り開いています。ローターが主軸を回し、増速機が回転を上げ、発電機が電気をつくります。変圧器が30 kVに上げます。屋根には冷却器、風向計、風速計、航空機向けの赤い灯火が2つあります。寸法と配置は仮定です。',
        '机舱的一侧被剖开。叶轮带动主轴，齿轮箱提高转速，发电机发电，变压器把电压升到 30 千伏。舱顶有散热器、风向标、风速计和两盏给飞机看的红灯。尺寸和布置均为假设。',
        'ห้องเครื่องถูกตัดออกด้านหนึ่ง โรเตอร์หมุนเพลาหลัก ชุดเกียร์เพิ่มความเร็วรอบ แล้วเครื่องกำเนิดไฟฟ้าผลิตไฟฟ้า หม้อแปลงเพิ่มแรงดันเป็น 30 กิโลโวลต์ บนหลังคามีหม้อระบายความร้อน ศรลม เครื่องวัดความเร็วลม และไฟแดงเตือนเครื่องบินสองดวง ขนาดและการจัดวางเป็นค่าสมมติ')),
    ([9.6, 4.4, 3.6], [0, 1.9, 0], None, TOWER_CUT,
     tr('Inside the tower', 'Dentro de la torre', 'Dins de la torre', 'Dans la tour', 'Im Turm', 'Dentro la torre', 'Dentro da torre', '塔の中', '塔筒内部', 'ภายในเสา'),
     tr('The tower is a steel tube 4.3 m wide at the foot, cut open here. At the entry stand the switchgear and the control cabinet. A ladder and a small lift go up 113 m, past platforms at each bolted joint. The cables come down on the other side.',
        'La torre es un tubo de acero de 4,3 m de ancho al pie, aquí abierto. En la entrada están las celdas eléctricas y el armario de control. Una escalera y un pequeño ascensor suben 113 m y pasan por una plataforma en cada junta atornillada. Los cables bajan por el otro lado.',
        'La torre és un tub d’acer de 4,3 m d’ample al peu, aquí obert. A l’entrada hi ha les cel·les elèctriques i l’armari de control. Una escala i un petit ascensor pugen 113 m i passen per una plataforma a cada junta cargolada. Els cables baixen per l’altre costat.',
        'La tour est un tube d’acier de 4,3 m de large au pied, ouvert ici. À l’entrée se trouvent les cellules électriques et l’armoire de commande. Une échelle et un petit ascenseur montent 113 m, avec une plateforme à chaque joint boulonné. Les câbles descendent de l’autre côté.',
        'Der Turm ist ein Stahlrohr, am Fuß 4,3 m breit, hier aufgeschnitten. Am Eingang stehen die Schaltanlage und der Steuerschrank. Eine Leiter und ein kleiner Aufzug führen 113 m hinauf, vorbei an einer Plattform je Schraubstoß. Die Kabel kommen auf der anderen Seite herunter.',
        'La torre è un tubo d’acciaio largo 4,3 m alla base, qui aperto. All’ingresso ci sono i quadri elettrici e l’armadio di controllo. Una scala e un piccolo ascensore salgono 113 m, con una piattaforma a ogni giunto bullonato. I cavi scendono dall’altro lato.',
        'A torre é um tubo de aço de 4,3 m de largura no pé, aqui aberto. Na entrada estão os painéis elétricos e o armário de controle. Uma escada e um pequeno elevador sobem 113 m e passam por uma plataforma em cada junta parafusada. Os cabos descem do outro lado.',
        '塔は根元の幅が4.3 mの鋼管で、ここでは切り開いています。入口には開閉装置と制御盤があります。はしごと小さなリフトが113 m上まで続き、ボルト継手ごとに足場があります。ケーブルは反対側を下りてきます。',
        '塔筒是一根钢管，底部宽 4.3 米，这里被剖开。入口处有开关柜和控制柜。爬梯和小型升降机向上 113 米，每个螺栓连接处都有平台。电缆从另一侧下来。',
        'เสาเป็นท่อเหล็กกว้าง 4.3 เมตรที่โคน ในภาพนี้ถูกผ่าออก ที่ทางเข้ามีตู้สวิตช์เกียร์และตู้ควบคุม บันไดลิงและลิฟต์เล็กขึ้นไป 113 เมตร ผ่านชานพักทุกรอยต่อที่ขันสลักเกลียว สายไฟลงมาอีกด้านหนึ่ง')),
    ([21, 3.0, 9], [0, -3.2, 0], None, TOWER_CUT,
     tr('What stays under the grass', 'Lo que queda bajo la hierba', 'El que queda sota l’herba', 'Ce qui reste sous l’herbe', 'Was unter dem Gras bleibt', 'Ciò che resta sotto l’erba', 'O que fica sob a grama', '草の下に残るもの', '草地下面的部分', 'สิ่งที่อยู่ใต้ผืนหญ้า'),
     tr('The ground is cut too. A round footing of concrete, 24 m wide and 3.45 m high, holds the tower with 128 anchor bolts: 582 m³ in this model. Only some of the steel bars are drawn. The size is an assumption, not a calculation: a real footing depends on the soil.',
        'También se corta el terreno. Una zapata redonda de hormigón, de 24 m de ancho y 3,45 m de alto, sujeta la torre con 128 pernos de anclaje: 582 m³ en este modelo. Solo se dibujan algunas barras de acero. La medida es supuesta, no calculada: una zapata real depende del suelo.',
        'També es talla el terreny. Una sabata rodona de formigó, de 24 m d’ample i 3,45 m d’alt, subjecta la torre amb 128 perns d’ancoratge: 582 m³ en aquest model. Només es dibuixen algunes barres d’acer. La mida és suposada, no calculada: una sabata real depèn del sòl.',
        'Le terrain est coupé lui aussi. Une semelle ronde en béton, de 24 m de large et 3,45 m de haut, tient la tour avec 128 boulons d’ancrage : 582 m³ dans ce modèle. Seules quelques barres d’acier sont dessinées. La taille est supposée, pas calculée : une vraie semelle dépend du sol.',
        'Auch der Boden ist aufgeschnitten. Ein rundes Fundament aus Beton, 24 m breit und 3,45 m hoch, hält den Turm mit 128 Ankerbolzen: 582 m³ in diesem Modell. Nur ein Teil der Stahlstäbe ist gezeichnet. Die Größe ist angenommen, nicht berechnet: Ein echtes Fundament hängt vom Boden ab.',
        'Anche il terreno è tagliato. Un plinto rotondo di calcestruzzo, largo 24 m e alto 3,45 m, tiene la torre con 128 tirafondi: 582 m³ in questo modello. Sono disegnate solo alcune barre d’acciaio. La misura è ipotizzata, non calcolata: un plinto reale dipende dal suolo.',
        'O terreno também está cortado. Uma sapata redonda de concreto, de 24 m de largura e 3,45 m de altura, segura a torre com 128 chumbadores: 582 m³ neste modelo. Só algumas barras de aço estão desenhadas. A medida é suposta, não calculada: uma sapata real depende do solo.',
        '地面も切り開いています。幅24 m、高さ3.45 mの円形のコンクリート基礎が、128本のアンカーボルトで塔を支えます。このモデルでは582 m³です。鉄筋は一部だけ描いています。大きさは仮定で、計算したものではありません。実際の基礎は地盤で決まります。',
        '地面也被剖开。一个宽 24 米、高 3.45 米的圆形混凝土基础，用 128 根锚栓固定塔筒，在本模型中为 582 立方米。钢筋只画出一部分。尺寸是假设，并非计算结果：真实的基础取决于地基土。',
        'พื้นดินก็ถูกผ่าด้วย ฐานรากคอนกรีตทรงกลมกว้าง 24 เมตร สูง 3.45 เมตร ยึดเสาด้วยสลักสมอ 128 ตัว ในแบบจำลองนี้มีปริมาตร 582 ลูกบาศก์เมตร เหล็กเสริมวาดไว้เพียงบางเส้น ขนาดเป็นค่าสมมติ ไม่ได้มาจากการคำนวณ ฐานรากจริงขึ้นอยู่กับสภาพดิน')),
    ([-2100, -235, 4500], [0, 60, 0], None, None,
     tr('From 5 km', 'Desde 5 km', 'Des de 5 km', 'À 5 km', 'Aus 5 km', 'Da 5 km', 'De 5 km', '5 kmから', '五公里外', 'จากระยะ 5 กิโลเมตร'),
     tr('From here the new turbine is 2.3 degrees high, about four times the width of the full moon. An old one is 0.7 degrees. The map draws only the old turbines within about 700 m of the model, not all 40.',
        'Desde aquí el nuevo mide 2,3 grados de alto, unas cuatro veces el ancho de la luna llena. Uno antiguo mide 0,7 grados. El mapa solo dibuja los antiguos que están a unos 700 m del modelo, no los 40.',
        'Des d’aquí el nou fa 2,3 graus d’alt, unes quatre vegades l’amplada de la lluna plena. Un d’antic fa 0,7 graus. El mapa només dibuixa els antics que són a uns 700 m del model, no els 40.',
        'D’ici, la nouvelle éolienne mesure 2,3 degrés de haut, environ quatre fois la largeur de la pleine lune. Une ancienne mesure 0,7 degré. La carte ne dessine que les anciennes situées à environ 700 m du modèle, pas les 40.',
        'Von hier ist das neue Windrad 2,3 Grad hoch, etwa viermal so viel wie der Vollmond breit ist. Ein altes misst 0,7 Grad. Die Karte zeichnet nur die alten im Umkreis von rund 700 m um das Modell, nicht alle 40.',
        'Da qui la nuova turbina è alta 2,3 gradi, circa quattro volte la larghezza della luna piena. Una vecchia misura 0,7 gradi. La mappa disegna solo le vecchie entro circa 700 m dal modello, non tutte e 40.',
        'Daqui o novo tem 2,3 graus de altura, cerca de quatro vezes a largura da lua cheia. Um antigo tem 0,7 grau. O mapa só desenha os antigos a cerca de 700 m do modelo, não os 40.',
        'ここから見ると、新しい風車の高さは2.3度で、満月の幅の約4倍です。古い風車は0.7度です。地図が描くのはモデルから約700 m以内の古い風車だけで、40基すべてではありません。',
        '从这里看，新风机高 2.3 度，约为满月宽度的四倍，旧风机只有 0.7 度。地图只画出模型周围约 700 米内的旧风机，并非全部 40 台。',
        'จากตรงนี้กังหันใหม่สูง 2.3 องศา ราวสี่เท่าของความกว้างพระจันทร์เต็มดวง ต้นเก่าสูง 0.7 องศา แผนที่วาดเฉพาะต้นเก่าที่อยู่ห่างจากแบบจำลองไม่เกินราว 700 เมตร ไม่ใช่ทั้ง 40 ต้น')),
    ([-6340, -250, 13595], [0, 60, 0], None, None,
     tr('From 15 km', 'Desde 15 km', 'Des de 15 km', 'À 15 km', 'Aus 15 km', 'Da 15 km', 'De 15 km', '15 kmから', '十五公里外', 'จากระยะ 15 กิโลเมตร'),
     tr('At 15 km the new turbine is 0.8 degrees high and an old one 0.2. This is as far as this scene goes: the relief of the map ends not much farther out, and what one sees on a real day also depends on the air.',
        'A 15 km el nuevo mide 0,8 grados de alto y uno antiguo 0,2. Hasta aquí llega esta escena: el relieve del mapa acaba no mucho más lejos, y lo que se ve un día real depende también del aire.',
        'A 15 km el nou fa 0,8 graus d’alt i un d’antic 0,2. Fins aquí arriba aquesta escena: el relleu del mapa s’acaba no gaire més lluny, i el que es veu un dia real depèn també de l’aire.',
        'À 15 km, la nouvelle mesure 0,8 degré de haut et une ancienne 0,2. Cette scène ne va pas plus loin : le relief de la carte s’arrête un peu après, et ce qu’on voit un vrai jour dépend aussi de l’air.',
        'Aus 15 km ist das neue Windrad 0,8 Grad hoch, ein altes 0,2. Weiter geht diese Szene nicht: Das Relief der Karte endet nicht viel weiter draußen, und was man an einem echten Tag sieht, hängt auch von der Luft ab.',
        'A 15 km la nuova è alta 0,8 gradi e una vecchia 0,2. Questa scena arriva fin qui: il rilievo della mappa finisce non molto più lontano, e ciò che si vede in un giorno reale dipende anche dall’aria.',
        'A 15 km o novo tem 0,8 grau de altura e um antigo 0,2. Esta cena chega até aqui: o relevo do mapa termina não muito mais longe, e o que se vê num dia real depende também do ar.',
        '15 km離れると、新しい風車は0.8度、古い風車は0.2度です。この場面はここまでです。地図の地形はもう少し先で終わり、実際の日の見え方は空気の状態にもよります。',
        '在 15 公里外，新风机高 0.8 度，旧风机 0.2 度。本场景到此为止：地图的地形在稍远处就结束了，而真实日子里能看到什么还取决于空气。',
        'ที่ระยะ 15 กิโลเมตร กังหันใหม่สูง 0.8 องศา ต้นเก่าสูง 0.2 องศา ฉากนี้ไปได้ไกลเท่านี้ เพราะภูมิประเทศของแผนที่สิ้นสุดห่างออกไปอีกไม่มาก และสิ่งที่เห็นในวันจริงขึ้นอยู่กับสภาพอากาศด้วย')),
]

HIDDEN = tr('Not there today', 'Hoy no está', 'Avui no hi és', 'Absente aujourd’hui', 'Heute nicht da', 'Oggi non c’è', 'Hoje não está lá', '今はここにない', '今天并不存在', 'วันนี้ยังไม่มีอยู่')


def step(camera, target, show, cut, title, text):
    return {'title': title, 'text': text, 'camera': {'position': camera, 'target': target}, 'show': [show] if show else [], **({'section': cut} if cut else {})}


def bind(id_, t, classes, opacity, hide):
    return {'id': id_, **named(t), 'sourceId': 'states', 'deviceId': 'meter', 'targets': [], 'query': {'classes': classes, 'storey': '', 'nameContains': ''}, 'staleColor': None, 'staleAfterS': 0,
            'rules': [{'id': id_ + '-r', **named(t), 'match': 'all', 'filters': [], 'effect': {'color': None, 'opacity': opacity, 'hide': hide}}]}


scene = {
    '$schema': 'https://www.ifcvieweronline.eu/schemas/scene-v1.json', 'format': 'ifc-viewer-scene', 'v': 1,
    'meta': {
        'title': 'A modern wind turbine beside the old ones, Sierra del Perdón, Navarre (demo)',
        'description': 'A demo IFC 4.3 model of a wind turbine of the size sold today (hub 118 m, rotor 163 m, 6.8 MW) on a ridge with 40 mapped turbines of the 500 and 600 kW class: footing, anchor bolts, tower with its inside, nacelle with its machines, rotor, crane pad and track. The turbine is invented; the ridge, the road and the old turbines are mapped.',
        'license': 'CC BY 4.0 (this scene document and its models). Old turbines, road, stream and names: © OpenStreetMap contributors (ODbL). Relief: Instituto Geográfico Nacional, CC BY 4.0.',
        'tags': ['wind turbine', 'wind power', 'energy', 'navarre', 'infrastructure', 'IFC 4.3', 'demo'],
        'place': {'name': 'Sierra del Perdón, Navarre', 'lat': 42.73833, 'lon': -1.75564}, 'createdAt': '2026-12-28T00:00:00Z',
        'notes': [
            'The new turbine is invented. It is not a project, nobody plans it here, it copies no maker, and it is not for building.',
            'Hub, rotor and rated power are of the size of turbines sold today. Footing, tower, machine room, pad and track are assumptions: no wind, load, soil, distance or grid was checked.',
            'The old turbines are drawn by the map. OpenStreetMap gives their power and not their size, so the map estimates it: hub 35 m and rotor 43 m for 500 kW. Only those near the model are drawn.',
            'All turbines stand still and look to 240 degrees because the map has no wind data here.',
        ],
    },
    'models': [{'url': f'/models/wind-turbine/{n}', 'name': n} for n in ('wind-turbine-navarre.ifc', 'wind-turbine-person.ifc')],
    'view': {'map': 'terrain,buildings', 'finish': 'file', 'solar': '2026-02-10T17:15', 'camera': {'position': WIDE[0], 'target': WIDE[1]}},
    'twin': {
        'sources': [{'id': 'states', 'name': 'Fixed rules of this scene, not a live reading', 'url': 'sim:home', 'intervalS': 3600, 'enabled': True, 'mapping': {'listPath': 'devices', 'idField': 'id', 'timeField': ''}}],
        'bindings': [bind('today', HIDDEN, ['Ifc*'], 1.0, True)],
    },
    'story': {'steps': [step(*s) for s in STEPS]},
}
with open(OUT, 'w', encoding='utf-8') as f: json.dump(scene, f, ensure_ascii=False, indent=2); f.write('\n')
print(os.path.normpath(OUT), len(STEPS), 'steps')
