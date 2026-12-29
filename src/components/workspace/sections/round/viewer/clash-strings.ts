// ─── Words of the clashes: what each cause says ──────────────────────────────
// `causeText` turns a cause into a title and the reason why those crossings are
// together. The key is the English text; each row lists es, ca, fr, de, it, pt,
// ja, zh, th (as ./strings.ts). clash-strings.test.ts checks every row.

import { own } from '../../../../../lib/workspace/theirs/words'
import { bareName } from '../../../../../lib/workspace/round/element-name'
import { tradeOf } from '../../../../../lib/workspace/projects/lines'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { codesOf } from '../../../../../lib/workspace/round/model-name'
import { inGround, plainOf } from '../../../../../lib/workspace/round-clash/basics'
import { detectDiscipline } from '../../../../../lib/federation'
import type { ClashCause, ClashElement, ClashRun } from '../../../../../lib/workspace/round-clash/types'
import { placesOf } from '../../../../../lib/workspace/round-clash/where'
import { LANGS, type Jt } from '../../projects/strings'

/** Nobody moves a floor, a wall or a footing for a pipe. */
const FIXED = /^Ifc(?:Slab|Wall|Roof|Footing|CurtainWall|Plate)/i

/**
 * What people call the common classes. Each cell is "one/several"; the one
 * starts a sentence, so it carries its article where the language has them.
 */
const CLASSES = `
COLUMN|column/columns|el pilar/pilares|el pilar/pilars|le poteau/poteaux|die Stütze/Stützen|il pilastro/pilastri|o pilar/pilares|柱|柱|เสา
BEAM|beam/beams|la viga/vigas|la biga/bigues|la poutre/poutres|der Träger/Träger|la trave/travi|a viga/vigas|梁|梁|คาน
MEMBER|profile/profiles|el perfil/perfiles|el perfil/perfils|le profilé/profilés|das Profil/Profile|il profilo/profili|o perfil/perfis|部材|型材|ชิ้นส่วนโครง
WALL|wall/walls|el muro/muros|el mur/murs|le mur/murs|die Wand/Wände|il muro/muri|a parede/paredes|壁|墙|ผนัง
SLAB|slab/slabs|el forjado/forjados|el forjat/forjats|la dalle/dalles|die Decke/Decken|il solaio/solai|a laje/lajes|スラブ|楼板|แผ่นพื้น
ROOF|roof/roofs|la cubierta/cubiertas|la coberta/cobertes|le toit/toits|das Dach/Dächer|la copertura/coperture|a cobertura/coberturas|屋根|屋面|หลังคา
FOOTING|footing/footings|la zapata/zapatas|la sabata/sabates|la semelle/semelles|das Fundament/Fundamente|il plinto/plinti|a sapata/sapatas|基礎|基础|ฐานราก
PILE|pile/piles|el pilote/pilotes|el piló/pilons|le pieu/pieux|der Pfahl/Pfähle|il palo/pali|a estaca/estacas|杭|桩|เสาเข็ม
MECHANICALFASTENER|bolt/bolts|el tornillo/tornillos|el cargol/cargols|le boulon/boulons|die Schraube/Schrauben|il bullone/bulloni|o parafuso/parafusos|ボルト|螺栓|สลักเกลียว
PLATE|panel/panels|el panel/paneles|el plafó/plafons|le panneau/panneaux|die Platte/Platten|il pannello/pannelli|o painel/painéis|パネル|面板|แผ่น
CURTAINWALL|curtain wall/curtain walls|el muro cortina/muros cortina|el mur cortina/murs cortina|le mur-rideau/murs-rideaux|die Vorhangfassade/Vorhangfassaden|la facciata continua/facciate continue|a fachada-cortina/fachadas-cortina|カーテンウォール|幕墙|ผนังม่าน
DOOR|door/doors|la puerta/puertas|la porta/portes|la porte/portes|die Tür/Türen|la porta/porte|a porta/portas|ドア|门|ประตู
WINDOW|window/windows|la ventana/ventanas|la finestra/finestres|la fenêtre/fenêtres|das Fenster/Fenster|la finestra/finestre|a janela/janelas|窓|窗|หน้าต่าง
STAIR|stair/stairs|la escalera/escaleras|l’escala/escales|l’escalier/escaliers|die Treppe/Treppen|la scala/scale|a escada/escadas|階段|楼梯|บันได
RAMP|ramp/ramps|la rampa/rampas|la rampa/rampes|la rampe/rampes|die Rampe/Rampen|la rampa/rampe|a rampa/rampas|斜路|坡道|ทางลาด
RAILING|railing/railings|la barandilla/barandillas|la barana/baranes|le garde-corps/garde-corps|das Geländer/Geländer|il parapetto/parapetti|o guarda-corpo/guarda-corpos|手すり|栏杆|ราวกันตก
COVERING|finish/finishes|el revestimiento/revestimientos|el revestiment/revestiments|le revêtement/revêtements|die Bekleidung/Bekleidungen|il rivestimento/rivestimenti|o revestimento/revestimentos|仕上げ|饰面|วัสดุปิดผิว
DUCTSEGMENT|duct/ducts|el conducto/conductos|el conducte/conductes|la gaine/gaines|der Luftkanal/Luftkanäle|il canale/canali|o duto/dutos|ダクト|风管|ท่อลม
DUCTFITTING|duct fitting/duct fittings|la pieza de conducto/piezas de conducto|la peça de conducte/peces de conducte|le raccord de gaine/raccords de gaine|das Kanalformstück/Kanalformstücke|il raccordo di canale/raccordi di canale|a conexão de duto/conexões de duto|ダクト継手|风管配件|ข้อต่อท่อลม
PIPESEGMENT|pipe/pipes|la tubería/tuberías|la canonada/canonades|le tuyau/tuyaux|das Rohr/Rohre|il tubo/tubi|o tubo/tubos|配管|管道|ท่อ
PIPEFITTING|pipe fitting/pipe fittings|la pieza de tubería/piezas de tubería|la peça de canonada/peces de canonada|le raccord/raccords|das Rohrformstück/Rohrformstücke|il raccordo/raccordi|a conexão de tubo/conexões de tubo|管継手|管件|ข้อต่อท่อ
CABLECARRIERSEGMENT|cable tray/cable trays|la bandeja de cables/bandejas de cables|la safata de cables/safates de cables|le chemin de câbles/chemins de câbles|die Kabeltrasse/Kabeltrassen|la passerella portacavi/passerelle portacavi|a eletrocalha/eletrocalhas|ケーブルラック|电缆桥架|รางสายไฟ
CABLECARRIERFITTING|cable tray fitting/cable tray fittings|la pieza de bandeja/piezas de bandeja|la peça de safata/peces de safata|le raccord de chemin de câbles/raccords de chemin de câbles|das Trassenformstück/Trassenformstücke|il raccordo di passerella/raccordi di passerella|a conexão de eletrocalha/conexões de eletrocalha|ラック継手|桥架配件|ข้อต่อรางสายไฟ
AIRTERMINAL|diffuser/diffusers|el difusor/difusores|el difusor/difusors|la bouche d’air/bouches d’air|der Luftauslass/Luftauslässe|il diffusore/diffusori|o difusor/difusores|制気口|风口|หัวจ่ายลม
LIGHTFIXTURE|light/lights|la luminaria/luminarias|la lluminària/lluminàries|le luminaire/luminaires|die Leuchte/Leuchten|l’apparecchio di illuminazione/apparecchi di illuminazione|a luminária/luminárias|照明器具|灯具|โคมไฟ
SANITARYTERMINAL|sanitary fixture/sanitary fixtures|el aparato sanitario/aparatos sanitarios|l’aparell sanitari/aparells sanitaris|l’appareil sanitaire/appareils sanitaires|der Sanitärgegenstand/Sanitärgegenstände|l’apparecchio sanitario/apparecchi sanitari|a louça sanitária/louças sanitárias|衛生器具|洁具|สุขภัณฑ์
VALVE|valve/valves|la válvula/válvulas|la vàlvula/vàlvules|la vanne/vannes|das Ventil/Ventile|la valvola/valvole|a válvula/válvulas|バルブ|阀门|วาล์ว
SWITCHINGDEVICE|switch/switches|el interruptor/interruptores|l’interruptor/interruptors|l’interrupteur/interrupteurs|der Schalter/Schalter|l’interruttore/interruttori|o interruptor/interruptores|スイッチ|开关|สวิตช์
OUTLET|socket/sockets|el enchufe/enchufes|l’endoll/endolls|la prise/prises|die Steckdose/Steckdosen|la presa/prese|a tomada/tomadas|コンセント|插座|เต้ารับ
EQUIPMENT|unit/units|el equipo/equipos|l’equip/equips|l’équipement/équipements|das Gerät/Geräte|l’apparecchiatura/apparecchiature|o equipamento/equipamentos|機器|设备|อุปกรณ์
GEOGRAPHICELEMENT|the ground/pieces of ground|el terreno/terrenos|el terreny/terrenys|le terrain/terrains|das Gelände/Geländeflächen|il terreno/terreni|o terreno/terrenos|地盤|地形|พื้นดิน
FURNITURE|piece of furniture/pieces of furniture|el mueble/muebles|el moble/mobles|le meuble/meubles|das Möbel/Möbel|l’arredo/arredi|o móvel/móveis|家具|家具|เฟอร์นิเจอร์
DISCRETEACCESSORY|fixing/fixings|el anclaje/anclajes|l’ancoratge/ancoratges|la fixation/fixations|das Befestigungsteil/Befestigungsteile|l’elemento di fissaggio/elementi di fissaggio|a peça de fixação/peças de fixação|取付金物|连接件|อุปกรณ์ยึด
FIRESUPPRESSIONTERMINAL|sprinkler/sprinklers|el rociador/rociadores|el ruixador/ruixadors|le sprinkleur/sprinkleurs|der Sprinkler/Sprinkler|lo sprinkler/sprinkler|o chuveiro automático/chuveiros automáticos|スプリンクラー|喷淋头|หัวกระจายน้ำดับเพลิง
REINFORCINGBAR|rebar/rebars|la barra de armado/barras de armado|la barra d’armat/barres d’armat|l’armature/armatures|der Bewehrungsstab/Bewehrungsstäbe|l’armatura/armature|a armadura/armaduras|鉄筋|钢筋|เหล็กเสริม
BEARING|bearing/bearings|el apoyo/apoyos|el suport/suports|l’appareil d’appui/appareils d’appui|das Lager/Lager|l’appoggio/appoggi|o aparelho de apoio/aparelhos de apoio|支承|支座|แบริ่งรองรับ
EXPANSIONJOINT|expansion joint/expansion joints|la junta de dilatación/juntas de dilatación|la junta de dilatació/juntes de dilatació|le joint de dilatation/joints de dilatation|die Dehnfuge/Dehnfugen|il giunto di dilatazione/giunti di dilatazione|a junta de dilatação/juntas de dilatação|伸縮装置|伸缩缝|รอยต่อเผื่อขยาย
ABUTMENT|abutment/abutments|el estribo/estribos|l’estrep/estreps|la culée/culées|das Widerlager/Widerlager|la spalla/spalle|o encontro/encontros|橋台|桥台|ตอม่อริมฝั่ง
PIER|pier/piers|la pila/pilas|la pila/piles|la pile/piles|der Pfeiler/Pfeiler|la pila/pile|o pilar da ponte/pilares da ponte|橋脚|桥墩|ตอม่อ
COURSE|pavement layer/pavement layers|la capa de firme/capas de firme|la capa de ferm/capes de ferm|la couche de chaussée/couches de chaussée|die Belagsschicht/Belagsschichten|lo strato di pavimentazione/strati di pavimentazione|a camada de pavimento/camadas de pavimento|舗装層|路面层|ชั้นผิวทาง
KERB|kerb/kerbs|el bordillo/bordillos|la vorada/vorades|la bordure/bordures|der Bordstein/Bordsteine|il cordolo/cordoli|o lancil/lancis|縁石|路缘石|ขอบทาง
DECKSLAB|slab/slabs|la losa/losas|la llosa/lloses|la dalle/dalles|die Platte/Platten|la soletta/solette|a laje/lajes|床版|板|แผ่นพื้น
OTHER|element/elements|el elemento/elementos|l’element/elements|l’élément/éléments|das Bauteil/Bauteile|l’elemento/elementi|o elemento/elementos|要素|构件|องค์ประกอบ
`
/** Classes that people call the same. What is in no list is "an element" in a sentence, and its IFC class in a label. */
const SAME: Record<string, string> = {
  REINFORCINGMESH: 'REINFORCINGBAR', PAVEMENT: 'COURSE', TENDON: 'REINFORCINGBAR', FASTENER: 'MECHANICALFASTENER', STAIRFLIGHT: 'STAIR', RAMPFLIGHT: 'RAMP', FLOWTERMINAL: 'EQUIPMENT', UNITARYEQUIPMENT: 'EQUIPMENT', AIRTERMINALBOX: 'EQUIPMENT', TANK: 'EQUIPMENT', PUMP: 'EQUIPMENT', FAN: 'EQUIPMENT',
  BOILER: 'EQUIPMENT', CHILLER: 'EQUIPMENT', ELECTRICAPPLIANCE: 'EQUIPMENT', ENERGYCONVERSIONDEVICE: 'EQUIPMENT', DISTRIBUTIONCONTROLELEMENT: 'EQUIPMENT', ELECTRICDISTRIBUTIONBOARD: 'EQUIPMENT',
  SENSOR: 'EQUIPMENT', ALARM: 'EQUIPMENT', BUILDINGELEMENTPROXY: 'OTHER', BUILTELEMENT: 'OTHER', LAMP: 'LIGHTFIXTURE', SITE: 'GEOGRAPHICELEMENT', FURNISHINGELEMENT: 'FURNITURE', SYSTEMFURNITUREELEMENT: 'FURNITURE',
}
const LANG_AT = ['en', ...LANGS] as readonly string[]
const WORDS: Record<string, string[]> = Object.fromEntries(CLASSES.trim().split('\n').map((l) => { const [k, ...row] = l.split('|'); return [k, row] }))
export const CLASS_ROWS = WORDS

/** The kind that people know it by: "IfcStairFlight" is a STAIR. */
export const kindKey = (c: string): string => { const bare = c.toUpperCase().replace(/^IFC/, '').replace(/(STANDARDCASE|ELEMENTEDCASE)$/, ''); return SAME[bare] ?? bare }
/** `c`: IFC class. One with its article ("la viga"), several ("vigas"), or the bare word for a label ("viga"). */
export function classText(lang: string, c: string, n: 1 | 2 | 'label'): string {
  const row = WORDS[kindKey(c)]
  if (!row) return n === 'label' ? c.replace(/^(IFC)?/i, 'Ifc') : classText(lang, 'IfcBuildingElementProxy', n)
  const [one, many] = (row[Math.max(0, LANG_AT.indexOf(lang.slice(0, 2)))] ?? row[0]).split('/')
  const said = n === 'label' ? (/^(es|ca|fr|de|it|pt)/.test(lang) ? one.replace(/^(l’|\S+ )/, '') : one) : n === 1 ? one : many ?? one
  return kindKey(c) === 'OTHER' ? own(lang, n === 2 ? 'elements' : 'element', said) : said
}

const SHEET = `
Architecture|Arquitectura|Arquitectura|Architecture|Architektur|Architettura|Arquitetura|意匠|建筑|สถาปัตยกรรม
Structure|Estructura|Estructura|Structure|Tragwerk|Strutture|Estrutura|構造|结构|โครงสร้าง
Air conditioning|Climatización|Climatització|Climatisation|Lüftung und Klima|Climatizzazione|Climatização|空調|暖通|ปรับอากาศ
Electrical|Electricidad|Electricitat|Électricité|Elektro|Elettrico|Elétrica|電気|电气|ไฟฟ้า
Plumbing|Fontanería|Lampisteria|Plomberie|Sanitär|Idraulica|Hidráulica|衛生|给排水|สุขาภิบาล
Fire protection|Protección contra incendios|Protecció contra incendis|Protection incendie|Brandschutz|Antincendio|Proteção contra incêndio|消防設備|消防|ป้องกันอัคคีภัย
Civil works|Obra civil|Obra civil|Génie civil|Tiefbau|Opere civili|Obras civis|土木|土木|งานโยธา
Landscape|Paisajismo|Paisatgisme|Paysage|Freianlagen|Paesaggio|Paisagismo|外構|景观|ภูมิทัศน์
The {{b}} model is {{m}} m away from {{a}}|El modelo de {{b}} está desplazado {{m}} m respecto a {{a}}|El model de {{b}} està desplaçat {{m}} m respecte de {{a}}|Le modèle {{b}} est décalé de {{m}} m par rapport à {{a}}|Das Modell {{b}} ist gegenüber {{a}} um {{m}} m verschoben|Il modello {{b}} è spostato di {{m}} m rispetto a {{a}}|O modelo de {{b}} está deslocado {{m}} m em relação a {{a}}|{{b}} のモデルが {{a}} から {{m}} m ずれています|{{b}}模型相对{{a}}偏移 {{m}} m|โมเดล {{b}} เลื่อนจาก {{a}} ไป {{m}} ม.
{{twins}} elements that both models have are all apart by the same distance. Without it, these clashes disappear.|Hay {{twins}} elementos que están en los dos modelos y todos se separan lo mismo. Sin ese desplazamiento, estos choques desaparecen.|Hi ha {{twins}} elements que són als dos models i tots se separen el mateix. Sense aquest desplaçament, aquests xocs desapareixen.|{{twins}} éléments présents dans les deux modèles sont tous écartés de la même distance. Sans ce décalage, ces conflits disparaissent.|{{twins}} Bauteile, die in beiden Modellen vorkommen, liegen alle gleich weit auseinander. Ohne diese Verschiebung verschwinden diese Kollisionen.|{{twins}} elementi presenti in entrambi i modelli sono tutti distanti allo stesso modo. Senza questo spostamento, queste interferenze spariscono.|{{twins}} elementos que estão nos dois modelos ficam todos à mesma distância. Sem esse deslocamento, estes conflitos desaparecem.|両方のモデルにある {{twins}} 個の要素が、すべて同じだけ離れています。このずれがなければ、これらの干渉は消えます。|两个模型共有的 {{twins}} 个构件都相差同样的距离。去掉这个偏移，这些碰撞就会消失。|มีองค์ประกอบ {{twins}} ชิ้นอยู่ในทั้งสองโมเดล และทุกชิ้นห่างกันเท่ากัน ถ้าไม่มีระยะนี้ การชนเหล่านี้จะหายไป
{{n}} elements are drawn twice in {{a}}|{{n}} elementos están dibujados dos veces en {{a}}|{{n}} elements estan dibuixats dues vegades a {{a}}|{{n}} éléments sont dessinés deux fois dans {{a}}|{{n}} Bauteile sind in {{a}} doppelt gezeichnet|{{n}} elementi sono disegnati due volte in {{a}}|{{n}} elementos estão desenhados duas vezes em {{a}}|{{a}} で {{n}} 個の要素が二重に描かれています|{{a}} 中有 {{n}} 个构件重复绘制|มีองค์ประกอบ {{n}} รายการวาดซ้ำใน {{a}}
An element is drawn twice in {{a}}|Un elemento está dibujado dos veces en {{a}}|Un element està dibuixat dues vegades a {{a}}|Un élément est dessiné deux fois dans {{a}}|Ein Bauteil ist in {{a}} doppelt gezeichnet|Un elemento è disegnato due volte in {{a}}|Um elemento está desenhado duas vezes em {{a}}|{{a}} で 1 個の要素が二重に描かれています|{{a}} 中有 1 个构件重复绘制|มีองค์ประกอบ 1 รายการวาดซ้ำใน {{a}}
The same class and the same size in the same place: one is on top of the other.|Misma clase, mismo tamaño y mismo sitio: uno está encima del otro.|Mateixa classe, mateixa mida i mateix lloc: l’un és a sobre de l’altre.|Même classe, même taille et même endroit : l’un est sur l’autre.|Gleiche Klasse, gleiche Größe, gleiche Stelle: Eines liegt auf dem anderen.|Stessa classe, stessa dimensione e stesso posto: uno è sopra l’altro.|Mesma classe, mesmo tamanho e mesmo lugar: um está em cima do outro.|同じクラス、同じ大きさ、同じ場所で、重なっています。|类别、尺寸和位置都相同：一个叠在另一个上。|ประเภท ขนาด และตำแหน่งเดียวกัน ซ้อนทับกันอยู่
{{one}} {{name}} crosses {{n}} {{many}}|{{one}} {{name}} cruza {{n}} {{many}}|{{one}} {{name}} travessa {{n}} {{many}}|{{one}} {{name}} croise {{n}} {{many}}|{{one}} {{name}} kreuzt {{n}} {{many}}|{{one}} {{name}} incrocia {{n}} {{many}}|{{one}} {{name}} cruza {{n}} {{many}}|{{one}} {{name}} が {{many}} {{n}} か所と交差|{{one}} {{name}} 与 {{n}} 个{{many}}相交|{{one}} {{name}} ตัดกับ{{many}} {{n}} ชิ้น
{{one}} {{name}} crosses {{n}} elements of {{b}}|{{one}} {{name}} cruza {{n}} elementos de {{b}}|{{one}} {{name}} travessa {{n}} elements de {{b}}|{{one}} {{name}} croise {{n}} éléments de {{b}}|{{one}} {{name}} kreuzt {{n}} Bauteile aus {{b}}|{{one}} {{name}} incrocia {{n}} elementi di {{b}}|{{one}} {{name}} cruza {{n}} elementos de {{b}}|{{one}} {{name}} が {{b}} の {{n}} 要素と交差|{{one}} {{name}} 与{{b}}的 {{n}} 个构件相交|{{one}} {{name}} ตัดกับ {{n}} ชิ้นของ {{b}}
A single element is in all these clashes. Moving it or opening it may be enough.|Un solo elemento está en todos estos choques. Quizá baste con moverlo o abrirle huecos.|Un sol element és a tots aquests xocs. Potser n’hi ha prou de moure’l o obrir-hi forats.|Un seul élément est dans tous ces conflits. Le déplacer ou y prévoir des réservations peut suffire.|Ein einziges Bauteil steckt in allen diesen Kollisionen. Vielleicht genügt es, es zu verschieben oder Öffnungen vorzusehen.|Un solo elemento è in tutte queste interferenze. Potrebbe bastare spostarlo o prevedere dei fori.|Um só elemento está em todos estes conflitos. Talvez baste movê-lo ou abrir passagens nele.|これらの干渉すべてに同じ要素が関わっています。移動するか開口を設ければ済むかもしれません。|这些碰撞都涉及同一个构件。移动它或在它上面开洞也许就够了。|การชนทั้งหมดนี้มีองค์ประกอบเดียวกันอยู่ด้วย ย้ายหรือเจาะช่องที่ชิ้นนั้นอาจเพียงพอ
A single element is in all these clashes. It may only be missing its openings.|Un solo elemento está en todos estos choques. Quizá solo le falten los huecos.|Un sol element és a tots aquests xocs. Potser només li falten els forats.|Un seul élément est dans tous ces conflits. Il lui manque peut-être seulement ses réservations.|Ein einziges Bauteil steckt in allen diesen Kollisionen. Vielleicht fehlen ihm nur die Durchbrüche.|Un solo elemento è in tutte queste interferenze. Forse gli mancano solo i fori.|Um só elemento está em todos estes conflitos. Talvez só lhe faltem as aberturas.|これらの干渉はすべて 1 つの要素によるものです。開口が足りないだけかもしれません。|这些碰撞都涉及同一个构件，可能只是缺少预留洞口。|การชนทั้งหมดนี้มาจากองค์ประกอบเดียว อาจแค่ยังไม่มีช่องเปิด
A single element is in all these clashes.|Un solo elemento está en todos estos choques.|Un sol element és a tots aquests xocs.|Un seul élément est dans tous ces conflits.|Ein einziges Bauteil steckt in allen diesen Kollisionen.|Un solo elemento è in tutte queste interferenze.|Um só elemento está em todos estes conflitos.|これらの干渉すべてに同じ要素が関わっています。|这些碰撞都涉及同一个构件。|การชนทั้งหมดนี้มีองค์ประกอบเดียวกันอยู่ด้วย
{{As}} and {{bs}} cross the same way on {{storeys}} storeys|{{As}} y {{bs}} se cruzan igual en {{storeys}} plantas|{{As}} i {{bs}} es creuen igual a {{storeys}} plantes|{{As}} et {{bs}} se croisent de la même façon sur {{storeys}} niveaux|{{As}} und {{bs}} kreuzen sich in {{storeys}} Geschossen gleich|{{As}} e {{bs}} si incrociano allo stesso modo su {{storeys}} piani|{{As}} e {{bs}} cruzam-se da mesma forma em {{storeys}} pavimentos|{{As}}と{{bs}}が {{storeys}} 階で同じように交差|{{As}}与{{bs}}在 {{storeys}} 个楼层以同样方式相交|{{As}}กับ{{bs}}ตัดกันแบบเดียวกัน {{storeys}} ชั้น
The same two types meet at the same height above each floor: {{typeA}} and {{typeB}}.|Los mismos dos tipos se encuentran a la misma altura en cada planta: {{typeA}} y {{typeB}}.|Els mateixos dos tipus es troben a la mateixa alçada a cada planta: {{typeA}} i {{typeB}}.|Les deux mêmes types se rencontrent à la même hauteur à chaque niveau : {{typeA}} et {{typeB}}.|Dieselben zwei Typen treffen in jedem Geschoss auf gleicher Höhe aufeinander: {{typeA}} und {{typeB}}.|Gli stessi due tipi si incontrano alla stessa altezza a ogni piano: {{typeA}} e {{typeB}}.|Os mesmos dois tipos encontram-se à mesma altura em cada pavimento: {{typeA}} e {{typeB}}.|同じ二つのタイプが各階の同じ高さで交わっています：{{typeA}} と {{typeB}}。|同样的两种类型在每层的同一高度相遇：{{typeA}} 和 {{typeB}}。|สองชนิดเดิมมาเจอกันที่ความสูงเดียวกันในทุกชั้น: {{typeA}} กับ {{typeB}}
The same two types meet at the same point of the plan, one storey above another: {{typeA}} and {{typeB}}.|Los mismos dos tipos se encuentran en el mismo punto, una planta encima de otra: {{typeA}} y {{typeB}}.|Els mateixos dos tipus es troben al mateix punt, una planta a sobre de l’altra: {{typeA}} i {{typeB}}.|Les deux mêmes types se rencontrent au même endroit du plan, d’un niveau à l’autre : {{typeA}} et {{typeB}}.|Dieselben zwei Typen treffen an derselben Stelle im Grundriss aufeinander, Geschoss über Geschoss: {{typeA}} und {{typeB}}.|Gli stessi due tipi si incontrano nello stesso punto della pianta, un piano sopra l’altro: {{typeA}} e {{typeB}}.|Os mesmos dois tipos encontram-se no mesmo ponto da planta, um pavimento sobre o outro: {{typeA}} e {{typeB}}.|同じ二つのタイプが、平面の同じ位置で階をまたいで交わっています：{{typeA}} と {{typeB}}。|同样的两种类型在平面同一位置逐层相遇：{{typeA}} 和 {{typeB}}。|สองชนิดเดิมมาเจอกันที่จุดเดียวกันบนผัง ชั้นต่อชั้น: {{typeA}} กับ {{typeB}}
{{As}} and {{bs}} cross {{n}} times on {{storey}}|{{As}} y {{bs}} se cruzan {{n}} veces en {{storey}}|{{As}} i {{bs}} es creuen {{n}} vegades a {{storey}}|{{As}} et {{bs}} se croisent {{n}} fois : {{storey}}|{{As}} und {{bs}} kreuzen sich {{n}}-mal: {{storey}}|{{As}} e {{bs}} si incrociano {{n}} volte: {{storey}}|{{As}} e {{bs}} cruzam-se {{n}} vezes: {{storey}}|{{storey}}：{{As}}と{{bs}}が {{n}} か所で交差|{{storey}}：{{As}}与{{bs}}相交 {{n}} 处|{{storey}}: {{As}}กับ{{bs}}ตัดกัน {{n}} จุด
{{As}} and {{bs}} cross {{n}} times|{{As}} y {{bs}} se cruzan {{n}} veces|{{As}} i {{bs}} es creuen {{n}} vegades|{{As}} et {{bs}} se croisent {{n}} fois|{{As}} und {{bs}} kreuzen sich {{n}}-mal|{{As}} e {{bs}} si incrociano {{n}} volte|{{As}} e {{bs}} cruzam-se {{n}} vezes|{{As}}と{{bs}}が {{n}} か所で交差|{{As}}与{{bs}}相交 {{n}} 处|{{As}}กับ{{bs}}ตัดกัน {{n}} จุด
The same kinds of element on the same storey. It may take more than one change.|Los mismos tipos de elemento en la misma planta. Puede hacer falta más de un cambio.|Els mateixos tipus d’element a la mateixa planta. Pot caldre més d’un canvi.|Les mêmes sortes d’éléments au même niveau. Il faudra peut-être plus d’une modification.|Die gleichen Arten von Bauteilen im selben Geschoss. Dafür kann mehr als eine Änderung nötig sein.|Gli stessi tipi di elemento sullo stesso piano. Potrebbe servire più di una modifica.|Os mesmos tipos de elemento no mesmo pavimento. Pode ser preciso mais de uma alteração.|同じ種類の要素が同じ階にあります。複数の変更が必要かもしれません。|同类构件在同一楼层。可能需要不止一处修改。|องค์ประกอบประเภทเดียวกันในชั้นเดียวกัน อาจต้องแก้มากกว่าหนึ่งจุด
{{one}} {{name}} crosses {{other}} {{second}}|{{one}} {{name}} cruza {{other}} {{second}}|{{one}} {{name}} travessa {{other}} {{second}}|{{one}} {{name}} croise {{other}} {{second}}|{{one}} {{name}} kreuzt sich mit: {{other}} {{second}}|{{one}} {{name}} incrocia {{other}} {{second}}|{{one}} {{name}} cruza {{other}} {{second}}|{{one}} {{name}} と {{other}} {{second}} が交差|{{one}} {{name}} 与{{other}} {{second}} 相交|{{one}} {{name}} ตัดกับ{{other}} {{second}}
A column {{x}} in front of a door {{y}}|Un pilar {{x}} delante de una puerta {{y}}|Un pilar {{x}} davant d’una porta {{y}}|Un poteau {{x}} devant une porte {{y}}|Eine Stütze {{x}} vor einer Tür {{y}}|Un pilastro {{x}} davanti a una porta {{y}}|Um pilar {{x}} em frente a uma porta {{y}}|柱 {{x}} がドア {{y}} の前にあります|柱子 {{x}} 挡在门 {{y}} 前|เสา {{x}} ขวางหน้าประตู {{y}}
A beam {{x}} in front of a window {{y}}|Una viga {{x}} delante de una ventana {{y}}|Una biga {{x}} davant d’una finestra {{y}}|Une poutre {{x}} devant une fenêtre {{y}}|Ein Träger {{x}} vor einem Fenster {{y}}|Una trave {{x}} davanti a una finestra {{y}}|Uma viga {{x}} em frente a uma janela {{y}}|梁 {{x}} が窓 {{y}} の前にあります|梁 {{x}} 挡在窗 {{y}} 前|คาน {{x}} ขวางหน้าต่าง {{y}}
A column {{x}} in front of a window {{y}}|Un pilar {{x}} delante de una ventana {{y}}|Un pilar {{x}} davant d’una finestra {{y}}|Un poteau {{x}} devant une fenêtre {{y}}|Eine Stütze {{x}} vor einem Fenster {{y}}|Un pilastro {{x}} davanti a una finestra {{y}}|Um pilar {{x}} em frente a uma janela {{y}}|柱 {{x}} が窓 {{y}} の前にあります|柱子 {{x}} 挡在窗 {{y}} 前|เสา {{x}} ขวางหน้าต่าง {{y}}
A pipe {{x}} across a stair {{y}}|Una tubería {{x}} cruza una escalera {{y}}|Una canonada {{x}} travessa una escala {{y}}|Un tuyau {{x}} en travers d’un escalier {{y}}|Ein Rohr {{x}} quer durch eine Treppe {{y}}|Un tubo {{x}} attraversa una scala {{y}}|Um tubo {{x}} atravessa uma escada {{y}}|配管 {{x}} が階段 {{y}} を横切っています|管道 {{x}} 横穿楼梯 {{y}}|ท่อ {{x}} พาดผ่านบันได {{y}}
A duct {{x}} across a stair {{y}}|Un conducto {{x}} cruza una escalera {{y}}|Un conducte {{x}} travessa una escala {{y}}|Une gaine {{x}} en travers d’un escalier {{y}}|Ein Lüftungskanal {{x}} quer durch eine Treppe {{y}}|Un canale {{x}} attraversa una scala {{y}}|Uma conduta {{x}} atravessa uma escada {{y}}|ダクト {{x}} が階段 {{y}} を横切っています|风管 {{x}} 横穿楼梯 {{y}}|ท่อลม {{x}} พาดผ่านบันได {{y}}
No other clash is like this one.|Ningún otro choque se parece a este.|Cap altre xoc s’assembla a aquest.|Aucun autre conflit ne ressemble à celui-ci.|Keine andere Kollision ist wie diese.|Nessun’altra interferenza somiglia a questa.|Nenhum outro conflito se parece com este.|似た干渉はほかにありません。|没有其他碰撞与此类似。|ไม่มีการชนอื่นที่คล้ายกัน
`
export const CLASH_DICT: Record<string, string[]> = Object.fromEntries(SHEET.trim().split('\n').map((l) => { const [en, ...rest] = l.split('|'); return [en, rest] }))

/** A `Jt` that also knows its language: the classes need it. */
export type ClashT = Jt & { lang: string }
export function clashT(lang: string): ClashT {
  const i = (LANGS as readonly string[]).indexOf(lang.slice(0, 2))
  const t: Jt = (text, vars) => (own(lang, text, (i >= 0 && CLASH_DICT[text]?.[i]) || text)).replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars?.[k] ?? ''))
  return Object.assign(t, { lang: i >= 0 ? lang.slice(0, 2) : 'en' })
}
/** `const tr = useClashT()` follows the app language. */
export function useClashT(): ClashT {
  const { i18n } = useTranslation()
  const lang = i18n?.language || 'en'
  return useMemo(() => clashT(lang), [lang])
}

const DISCIPLINE: Record<string, string> = { A: 'Architecture', S: 'Structure', M: 'Air conditioning', E: 'Electrical', P: 'Plumbing', F: 'Fire protection', C: 'Civil works', L: 'Landscape' }
/** One of the models of the run: its discipline, or its file when that is not known or two have the same. */
export function sideText(run: Pick<ClashRun, 'sides'>, d: number, tr: ClashT): string {
  const code = (x: number): string => tradeOf(run.sides[x]?.stream ?? '') || run.sides[x]?.t || detectDiscipline(run.sides[x]?.fileName ?? ''), mine = DISCIPLINE[code(d)]
  const same = run.sides.flatMap((_, x) => (code(x) === code(d) ? [x] : []))
  if (mine && same.length === 1) return tr(mine)
  // Two versions of the same one, to see what is not there any more.
  if (mine && same.every((x) => run.sides[x].stream === run.sides[d].stream)) return `${tr(mine)} ${run.sides[d].label}`
  // Two of architecture: what tells one file from the other, as everywhere else (../words).
  const said = same.map((x) => run.sides[x].name ?? ''), known = said.every(Boolean) && new Set(said).size === said.length
  const own = known ? said : codesOf(same.map((x) => run.sides[x].fileName)), name = own[same.indexOf(d)]
  if (known) return [mine && tr(mine), name].filter(Boolean).join(' · ')
  return name && own.every((x) => /^\S{1,12}$/.test(x)) && new Set(own).size === own.length ? [mine && tr(mine), name].filter(Boolean).join(' · ') : run.sides[d]?.fileName ?? ''
}
/** The name people know it by. Of Revit's "Family:Type:1234", the type; the family when the type says nothing. Without a name, its GlobalId. */
export function elementText(e: ClashElement): string {
  const m = /^(.+?):(.+):(\d{3,})$/.exec(e.n)
  return (m ? `${/^(standard|plain|default|est[aá]ndar)$/i.test(m[2]) ? m[1] : m[2]}:${m[3]}` : bareName(e.n)) || e.g
}
/** "The wall", and nothing when its name says it already: "Wall of the corridor" is not "the wall Wall of the corridor". */
export function theOne(lang: string, c: string, name: string): string {
  const label = classText(lang, c, 'label').toLowerCase(), own = name.trim().toLowerCase()
  return label && own.startsWith(label) && !/^\p{L}/u.test(own.slice(label.length)) ? '' : classText(lang, c, 1)
}
/** A sentence with nothing in one of its holes. */
export const tidy = (s: string): string => s.replace(/ {2,}/g, ' ').trim()
const several = (c: string, tr: ClashT): string => classText(tr.lang, c, 2)
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

/** What the cause is, and why those crossings are together. */
export function causeText(cause: ClashCause, run: ClashRun, tr: ClashT, at: readonly string[] = placesOf(cause, run)): { title: string; why: string } {
  const p = cause.params, side = (x: unknown): string => sideText(run, Number(x), tr), num = (x: unknown, digits = 0): string => Number(x).toLocaleString(tr.lang, { minimumFractionDigits: digits, maximumFractionDigits: digits })
  // "Columns and columns": then whose they are.
  const alike = several(cause.classes[0], tr) === several(cause.classes[1], tr), pair = { As: several(cause.classes[0], tr) + (alike ? ` (${side(p.sideA)})` : ''), bs: several(cause.classes[1], tr) + (alike ? ` (${side(p.sideB)})` : '') }
  const one = (c: string): string => classText(tr.lang, c, 1)
  const say = (title: string, vars: Record<string, unknown>, why: string, more: Record<string, unknown> = {}): { title: string; why: string } => ({ title: capital(tidy(tr(title, vars))), why: tr(why, more) })
  switch (cause.kind) {
    case 'moved-model': return say('The {{b}} model is {{m}} m away from {{a}}', { a: side(p.sideA), b: side(p.sideB), m: num(p.by, 2) }, '{{twins}} elements that both models have are all apart by the same distance. Without it, these clashes disappear.', { twins: num(p.twins) })
    case 'duplicates': return say(Number(p.n) === 1 ? 'An element is drawn twice in {{a}}' : '{{n}} elements are drawn twice in {{a}}', { a: side(p.sideA), n: num(p.n) }, 'The same class and the same size in the same place: one is on top of the other.')
    case 'one-element': {
      const name = cause.main ? elementText(cause.main) : '', v = { one: theOne(tr.lang, cause.classes[0], name), name, n: num(p.b), many: several(cause.classes[1], tr), b: side(p.sideB) }
      return say(p.kindsB === 1 ? '{{one}} {{name}} crosses {{n}} {{many}}' : '{{one}} {{name}} crosses {{n}} elements of {{b}}', v, inGround({ a: { c: cause.classes[0] }, b: { c: cause.classes[1] } }) ? 'A single element is in all these clashes.' : FIXED.test(cause.classes[0]) ? 'A single element is in all these clashes. It may only be missing its openings.' : 'A single element is in all these clashes. Moving it or opening it may be enough.')
    }
    case 'repeated': return say('{{As}} and {{bs}} cross the same way on {{storeys}} storeys', { ...pair, storeys: num(p.storeys) },
      p.where === 'plan' ? 'The same two types meet at the same point of the plan, one storey above another: {{typeA}} and {{typeB}}.' : 'The same two types meet at the same height above each floor: {{typeA}} and {{typeB}}.', { typeA: p.typeA, typeB: p.typeB })
    case 'same-pair': return say(at.length === 1 ? '{{As}} and {{bs}} cross {{n}} times on {{storey}}' : '{{As}} and {{bs}} cross {{n}} times', { ...pair, n: num(p.n), storey: at[0] },
      'The same kinds of element on the same storey. It may take more than one change.')
    case 'single': {
      // "The wall crosses the wall": then whose each one is.
      const c = run.clashes[cause.show], twins = one(c.a.c) === one(c.b.c) && c.a.d !== c.b.d, name = (e: ClashElement): string => `${elementText(e)}${twins ? ` (${side(e.d)})` : ''}`.trim()
      const plain = plainOf(c.a.c, c.b.c), is = (e: ClashElement): boolean => (plain === 'door' ? /^IFCDOOR/i : plain === 'stair' ? /^IFCSTAIR/i : /^IFCWINDOW/i).test(e.c), [x, y] = is(c.a) ? [c.b, c.a] : [c.a, c.b]
      if (plain && c.kind === 'hard') {
        const vars = { x: name(x), y: name(y) }, no = 'No other clash is like this one.'
        if (plain === 'door') return say('A column {{x}} in front of a door {{y}}', vars, no)
        if (plain === 'stair') return say(/^IFCPIPE/i.test(x.c) ? 'A pipe {{x}} across a stair {{y}}' : 'A duct {{x}} across a stair {{y}}', vars, no)
        return say(/^IFCBEAM/i.test(x.c) ? 'A beam {{x}} in front of a window {{y}}' : 'A column {{x}} in front of a window {{y}}', vars, no)
      }
      return say('{{one}} {{name}} crosses {{other}} {{second}}', { one: theOne(tr.lang, c.a.c, name(c.a)), name: name(c.a), other: theOne(tr.lang, c.b.c, name(c.b)), second: name(c.b) }, 'No other clash is like this one.')
    }
  }
}
