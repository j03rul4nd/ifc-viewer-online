"""The scenes of the house that gets a lift: before, the works, after, cut through its stair and its shaft."""
from renovation_kit import LANGS, one_scene, write_scene

CAMERA = {'position': [6.05, 10.9, 17.2], 'target': [6.05, 10.6, -11.15]}
# Close to the shaft, three floors of it, with the cabin over the tour's card.
NEAR = {'position': [6.9, 8.6, 1.4], 'target': [6.9, 7.8, -11.15]}
# The plane looks at the back half: it goes through the cabin, the shaft, the landings and both flights.
SECTION = {'point': [0, 0, -11.15], 'normal': [0, 0, -1]}


def house_story(totals):
    cut, stops, levels = round(totals['SlabCut_m2']), totals['Stops'], totals['Stops'] + 1
    return [
        ('before', ('Today', 'Hoy', 'Avui', 'Aujourd’hui', 'Heute', 'Oggi', 'Hoje', '現在', '现在', 'วันนี้'), (
            'A house of the Eixample, cut through its stair. There is no lift, and beside each landing there is a box room. Press Next to start the works.',
            'Una casa del Eixample, cortada por la escalera. No hay ascensor, y junto a cada rellano hay un trastero. Pulsa Siguiente para empezar la obra.',
            'Una casa de l’Eixample, tallada per l’escala. No hi ha ascensor, i al costat de cada replà hi ha un traster. Prem Següent per començar l’obra.',
            'Un immeuble de l’Eixample, coupé dans son escalier. Il n’y a pas d’ascenseur, et un débarras jouxte chaque palier. Appuyez sur Suivant pour commencer les travaux.',
            'Ein Haus im Eixample, durch das Treppenhaus geschnitten. Es gibt keinen Aufzug, und neben jedem Podest liegt eine Abstellkammer. Mit „Weiter“ beginnt der Umbau.',
            'Una casa dell’Eixample, tagliata sulla scala. Non c’è ascensore, e accanto a ogni pianerottolo c’è un ripostiglio. Premi Avanti per iniziare i lavori.',
            'Um prédio do Eixample, cortado pela escada. Não há elevador, e ao lado de cada patamar há um depósito. Toque em Próximo para começar a obra.',
            'アシャンプラ地区の住宅を階段の位置で切った断面です。エレベーターはなく、各階の踊り場の横に物置があります。「次へ」で工事が始まります。',
            '扩展区的一栋住宅，沿楼梯剖开。没有电梯，每层平台旁有一间储藏室。点“下一步”开始施工。',
            'อาคารในย่านเอชัมปลา ตัดผ่านบันได ไม่มีลิฟต์ และข้างชานพักทุกชั้นมีห้องเก็บของ กดถัดไปเพื่อเริ่มงานก่อสร้าง')),
        ('works', ('The works', 'La obra', 'L’obra', 'Les travaux', 'Der Umbau', 'I lavori', 'A obra', '工事中', '施工', 'ระหว่างก่อสร้าง'), (
            f'The box rooms become a shaft. Yellow goes: {cut} m² of slab in {levels} levels, and a door in each landing wall. Red is new. Blue props hold what is cut.',
            f'Los trasteros se convierten en el hueco del ascensor. Lo amarillo se quita: {cut} m² de forjado en {levels} niveles y una puerta en la pared de cada rellano. Lo rojo es nuevo. Los puntales azules sostienen lo que se corta.',
            f'Els trasters es converteixen en el forat de l’ascensor. El groc es treu: {cut} m² de sostre en {levels} nivells i una porta a la paret de cada replà. El vermell és nou. Els puntals blaus aguanten el que es talla.',
            f'Les débarras deviennent une gaine. Le jaune part : {cut} m² de plancher sur {levels} niveaux et une porte dans le mur de chaque palier. Le rouge est neuf. Les étais bleus tiennent ce qui est coupé.',
            f'Aus den Abstellkammern wird ein Schacht. Gelb kommt weg: {cut} m² Decke auf {levels} Ebenen und eine Tür in der Wand jedes Podests. Rot ist neu. Blaue Stützen halten, was geschnitten wird.',
            f'I ripostigli diventano un vano. Il giallo va via: {cut} m² di solaio su {levels} livelli e una porta nel muro di ogni pianerottolo. Il rosso è nuovo. I puntelli blu reggono ciò che si taglia.',
            f'Os depósitos viram a caixa do elevador. O amarelo sai: {cut} m² de laje em {levels} níveis e uma porta na parede de cada patamar. O vermelho é novo. As escoras azuis seguram o que é cortado.',
            f'物置がエレベーターシャフトになります。黄色は撤去部分で、{levels} 層の床 {cut} m² と各踊り場の壁の開口です。赤は新設、青い支柱は切断部を支えます。',
            f'储藏室变成电梯井。黄色拆除：{levels} 层共 {cut} m² 楼板，以及每层平台墙上的门洞。红色新建。蓝色支柱撑住切开的部分。',
            f'ห้องเก็บของกลายเป็นปล่องลิฟต์ สีเหลืองรื้อออก คือพื้น {cut} ตร.ม. ใน {levels} ระดับ และช่องประตูที่ผนังชานพักทุกชั้น สีแดงสร้างใหม่ เสาค้ำสีน้ำเงินรับส่วนที่ถูกตัด')),
        ('after', ('With its lift', 'Con su ascensor', 'Amb el seu ascensor', 'Avec son ascenseur', 'Mit Aufzug', 'Con il suo ascensore', 'Com o elevador', 'エレベーター完成後', '装好电梯', 'มีลิฟต์แล้ว'), (
            f'{stops} stops, a landing door at each, a pit under the hall and room for the machine on the roof. The stair has not been touched.',
            f'{stops} paradas, una puerta en cada rellano, un foso bajo el portal y sitio para la maquinaria en la cubierta. La escalera no se ha tocado.',
            f'{stops} parades, una porta a cada replà, un fossat sota el vestíbul i lloc per a la maquinària a la coberta. L’escala no s’ha tocat.',
            f'{stops} arrêts, une porte à chaque palier, une fosse sous le hall et la place de la machine sur le toit. L’escalier n’a pas été touché.',
            f'{stops} Haltestellen, eine Tür an jedem Podest, eine Grube unter dem Eingang und Platz für den Antrieb auf dem Dach. Die Treppe blieb unberührt.',
            f'{stops} fermate, una porta a ogni pianerottolo, una fossa sotto l’atrio e lo spazio per il macchinario sul tetto. La scala non è stata toccata.',
            f'{stops} paradas, uma porta em cada patamar, um poço sob o hall e espaço para a máquina na cobertura. A escada não foi tocada.',
            f'停止階は {stops} 階。各踊り場に扉、玄関の下にピット、屋上に機械のスペースがあります。階段には手を加えていません。',
            f'共 {stops} 站，每层平台一扇门，门厅下有底坑，屋顶留有机器空间。楼梯没有改动。',
            f'{stops} จุดจอด ประตูที่ชานพักทุกชั้น บ่อลิฟต์ใต้โถงทางเข้า และพื้นที่เครื่องบนหลังคา บันไดเดิมไม่ถูกแตะต้อง')),
    ]


def house_scenes(w, totals):
    text = {
        'before': ('before the lift', 'A house of the Eixample with a stair and no lift: beside each landing there is a box room.'),
        'works': ('the works', f"What a lift needs in a house that stands: {totals['SlabCut_m2']:.0f} m2 of slab cut out in {totals['Stops'] + 1} levels, a door cut in the wall of every landing, two walls for the shaft, steel round each cut and props while it is done."),
        'after': ('with its lift', f"The same section with the lift: {totals['Stops']} stops, a landing door at each, the pit under the hall and the overrun on the roof."),
    }
    clear = [e for e, (state, _) in w.of.items() if state == 'NEW' and e.is_a('IfcWall')]

    def doc(title, words, twin, **more):
        return {
            'meta': {
                'title': f'Barcelona, Eixample: a lift where there was none{title} (demo)',
                'description': words,
                'license': 'CC BY 4.0 (this scene document). Plot outlines (c) OpenStreetMap contributors (ODbL).',
                'tags': ['barcelona', 'renovation', 'lift', 'section', 'Status', 'IFC 4.3', 'demo'],
                'place': {'name': 'Eixample, Barcelona', 'lat': 41.37759, 'lon': 2.15136},
                'createdAt': '2026-12-27T00:00:00Z',
                'notes': ['The building is invented. It stands on the outline of a real plot, taken from OpenStreetMap, and does not show what stands there.', 'The colours of demolished and new are ours: the rules change from country to country.', 'Sizes and times of the lift are demo values, not a rule.'],
            },
            'models': [{'url': '/models/housing/eixample-house-new-lift.ifc', 'name': 'eixample-house-new-lift.ifc'}],
            'twin': twin,
            'view': {'map': 'terrain,buildings', 'finish': 'file', 'solar': '2026-06-13T14:30', 'section': SECTION, 'camera': CAMERA},
            **more,
        }

    for view, (title, words) in text.items():
        write_scene(f'barcelona-house-new-lift-{view}', doc(', ' + title, words + ' One IFC 4.3 file holds the three pictures; each scene shows one of them, by the Status of the elements.', w.rules(view, through=clear)))
    names = ('en', *LANGS)
    twin, story = one_scene(w, [(view, dict(zip(names, title)), dict(zip(names, words)), CAMERA if view == 'before' else NEAR) for view, title, words in house_story(totals)], through=lambda view: clear)
    write_scene('barcelona-house-new-lift', doc('', 'A house before, during and after the works that give it a lift, from one IFC 4.3 file.', twin, story=story))
