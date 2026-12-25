// Figures about what is written inside an IFC file: the real lines beside the
// object they draw. Same recipe as figures.mjs, in a file of their own with
// their words. `code` cards quote the file: `…` marks what is left out, and
// figures-files.test.ts looks for every other piece in the file.
//
// `landing: [topic, n]` writes the picture for the n-th shot of a tool landing
// (scripts/seo/tool-landings), under the file name that page already uses.
import { readFileSync } from 'node:fs'
import * as A from '../../seo/tool-landings/content-a.mjs'
import * as B from '../../seo/tool-landings/content-b.mjs'

const INK = '#1F1E1B', RED = '#D92B2B', AMBER = '#B86200', TEAL = '#1F6B70', GREEN = '#1E7A45'
const PALE = { color: '#D8D0C4' }
const HELLO = 'public/samples/ifc/hello-world.ifc', HALL = 'public/samples/ifc/steel-hall.ifc'
const HOTEL = 'public/models/hotel-vela/BCN-IVO-ZZ-XX-M3-A-0002.ifc'
const planter = (s) => `public/samples/ifc/planter-${s}.ifc`
const FACTS = JSON.parse(readFileSync(new URL('../facts/facts.json', import.meta.url), 'utf8'))
const must = (ok, what) => { if (!ok) throw new Error(`fact check failed: ${what}`) }
const LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']
/** One row per language, in the order of LANGS. */
const words = (...rows) => Object.fromEntries(LANGS.map((l, i) => { must(rows[i], `no words for ${l}`); return [l, rows[i]] }))
export const landingFile = ([topic, n], lang) => (A.PAGES[topic][lang] ?? B.PAGES[topic][lang]).shots[n].file

const wall01 = (e) => (e.name === 'Hello World Wall 01' ? 'wall' : 'rest')

export const FILE_FIGURES = [
  {
    slug: 'ifc-file-one-wall-line-by-line',
    model: HELLO,
    facts: () => ({}),
    group: wall01,
    groups: { wall: { finish: { color: '#D8201C', roughness: 0.6 } }, rest: { finish: PALE } },
    camera: { azimuth: 58, elevation: 26, lens: 60, frame: [0.63, 0.3, 0.955, 0.8] },
    dims: [{ from: [-0.45, 0, -3.2], to: [-0.45, 2.7, -3.2] }],
    pills: [{ group: 'wall', near: [0.8, 0.5], at: [1240, 170], tone: RED }, { dim: 0, at: [1452, 760], tone: TEAL }],
    code: [
      { at: [60, 200], width: 890, tone: RED, lines: ["#73=IFCWALL('3t7Pg_…',$,'Hello World Wall 01',…)"] },
      { at: [60, 326], width: 890, tone: TEAL, lines: ['#95=IFCEXTRUDEDAREASOLID(#90,#94,#89,2.7)'] },
      { at: [60, 452], width: 890, tone: INK, lines: ['#74=IFCRELCONTAINEDINSPATIALSTRUCTURE(…,#39)'] },
      { at: [60, 578], width: 890, tone: INK, lines: ['#158=IFCRELDEFINESBYPROPERTIES(…,(#73),#157)'] },
      { at: [60, 704], width: 890, tone: INK, lines: ["#159=IFCPROPERTYSINGLEVALUE('IsExternal',…)"] },
    ],
    claim: { at: [60, 108], width: 1000, height: 90, size: 66 },
    text: words(
      { claim: 'One wall, **five lines**', pills: ['#73', '2.7 m'], code: ['The wall: identity and name', 'Its shape: an outline raised 2.7 m', 'Where it is: #39, the ground floor', 'The link to its property set, #157', 'One property: is it an exterior wall?'] },
      { claim: 'Un muro, **cinco líneas**', pills: ['#73', '2,7 m'], code: ['El muro: identidad y nombre', 'Su forma: un contorno elevado 2,7 m', 'Dónde está: #39, la planta baja', 'El enlace a sus propiedades, #157', 'Una propiedad: ¿es un muro exterior?'] },
      { claim: 'Eine Wand, **fünf Zeilen**', pills: ['#73', '2,7 m'], code: ['Die Wand: Identität und Name', 'Ihre Form: ein Umriss, 2,7 m hochgezogen', 'Wo sie steht: #39, das Erdgeschoss', 'Die Verbindung zu ihren Eigenschaften, #157', 'Eine Eigenschaft: Ist es eine Außenwand?'] },
      { claim: 'Un mur, **cinq lignes**', pills: ['#73', '2,7 m'], code: ['Le mur : identité et nom', 'Sa forme : un contour élevé de 2,7 m', 'Où il est : #39, le rez-de-chaussée', 'Le lien vers ses propriétés, #157', 'Une propriété : est-ce un mur extérieur ?'] },
      { claim: 'Uma parede, **cinco linhas**', pills: ['#73', '2,7 m'], code: ['A parede: identidade e nome', 'Sua forma: um contorno elevado 2,7 m', 'Onde está: #39, o térreo', 'A ligação às suas propriedades, #157', 'Uma propriedade: é uma parede externa?'] },
      { claim: 'Un muro, **cinque righe**', pills: ['#73', '2,7 m'], code: ['Il muro: identità e nome', 'La sua forma: un contorno alzato di 2,7 m', 'Dove si trova: #39, il piano terra', 'Il legame con le sue proprietà, #157', 'Una proprietà: è un muro esterno?'] },
      { claim: 'Un mur, **cinc línies**', pills: ['#73', '2,7 m'], code: ['El mur: identitat i nom', 'La seva forma: un contorn elevat 2,7 m', 'On és: #39, la planta baixa', 'L’enllaç a les seves propietats, #157', 'Una propietat: és un mur exterior?'] },
      { claim: '一面墙，**五行文本**', pills: ['#73', '2.7 m'], code: ['墙本身：标识和名称', '形状：轮廓向上拉伸 2.7 m', '位置：#39，首层', '与属性集 #157 的关联', '一个属性：是不是外墙？'] },
      { claim: '壁ひとつは、**この5行**', pills: ['#73', '2.7 m'], code: ['壁そのもの：識別子と名前', '形：輪郭を 2.7 m 立ち上げる', '場所：#39、1階', 'プロパティセット #157 とのつながり', 'プロパティのひとつ：外壁かどうか'] },
      { claim: 'ผนังหนึ่งผืน **ห้าบรรทัด**', pills: ['#73', '2.7 m'], code: ['ตัวผนัง: รหัสประจำตัวและชื่อ', 'รูปทรง: เส้นรอบรูปที่ยกสูง 2.7 m', 'ตำแหน่ง: #39 ชั้นล่าง', 'ตัวเชื่อมกับชุดคุณสมบัติ #157', 'คุณสมบัติหนึ่งค่า: เป็นผนังภายนอกหรือไม่'] },
    ),
  },
  {
    slug: 'ifc-editor-two-edits-two-lines',
    landing: ['editor', 0],
    model: HELLO,
    accent: GREEN,
    facts() {
      const { changed, lines, added } = FACTS.editor
      must(changed.length === 2 && added === 0, 'two lines change and none is added')
      return { lines }
    },
    group: wall01,
    groups: { wall: { finish: { color: '#2F9A5C', roughness: 0.6 } }, rest: { finish: PALE } },
    camera: { azimuth: 58, elevation: 26, lens: 60, frame: [0.61, 0.34, 0.955, 0.86] },
    pills: [{ group: 'wall', near: [0.8, 0.55], at: [1190, 200], tone: GREEN }],
    code: [
      { at: [60, 310], width: 860, tone: GREEN, lines: ["-#73=IFCWALL(…,'Hello World Wall 01',…)", "+#73=IFCWALL(…,'North wall',…)"] },
      { at: [60, 540], width: 860, tone: GREEN, lines: ["-#161=…('Reference',…('WAL-200-Masonry'),$)", "+#161=…('Reference',…('WAL-240-Masonry'),$)"] },
    ],
    claim: { at: [60, 155], width: 1050, height: 170, size: 66 },
    text: words(
      { claim: (f) => `Two edits: **2 of ${f.lines} lines change**`, pills: ['North wall'], code: ['The name of the wall', 'The value of a property'] },
      { claim: (f) => `Dos cambios: **cambian 2 de ${f.lines} líneas**`, pills: ['North wall'], code: ['El nombre del muro', 'El valor de una propiedad'] },
      { claim: (f) => `Zwei Änderungen: **2 von ${f.lines} Zeilen ändern sich**`, pills: ['North wall'], code: ['Der Name der Wand', 'Der Wert einer Eigenschaft'] },
      { claim: (f) => `Deux modifications : **2 lignes sur ${f.lines} changent**`, pills: ['North wall'], code: ['Le nom du mur', 'La valeur d’une propriété'] },
      { claim: (f) => `Duas edições: **mudam 2 de ${f.lines} linhas**`, pills: ['North wall'], code: ['O nome da parede', 'O valor de uma propriedade'] },
      { claim: (f) => `Due modifiche: **cambiano 2 righe su ${f.lines}**`, pills: ['North wall'], code: ['Il nome del muro', 'Il valore di una proprietà'] },
      { claim: (f) => `Dos canvis: **canvien 2 de ${f.lines} línies**`, pills: ['North wall'], code: ['El nom del mur', 'El valor d’una propietat'] },
      { claim: (f) => `两处修改：|**${f.lines} 行中只有 2 行变化**`, pills: ['North wall'], code: ['墙的名称', '一个属性的值'] },
      { claim: (f) => `2か所の編集で、|**変わるのは${f.lines}行中2行**`, pills: ['North wall'], code: ['壁の名前', 'プロパティの値'] },
      { claim: (f) => `แก้ไขสองจุด **เปลี่ยนเพียง 2 จาก ${f.lines} บรรทัด**`, pills: ['North wall'], code: ['ชื่อของผนัง', 'ค่าของคุณสมบัติหนึ่งค่า'] },
    ),
  },
  {
    slug: 'ifc-classification-furniture-without-code',
    landing: ['classification', 1],
    model: HOTEL,
    accent: AMBER,
    facts({ all }) {
      const [walls, furniture] = FACTS.classification.hotelIds
      must(all('IFCWALL').length === walls.passed && walls.failed === 0, 'every wall has a code')
      must(all('IFCFURNITURE').length === furniture.failed && furniture.passed === 0, 'no furniture has a code')
      return { walls: walls.passed, furniture: furniture.failed }
    },
    group: (e) => (e.type === 'IfcFurniture' ? 'furniture' : e.type === 'IfcWall' ? 'wall' : e.type === 'IfcCurtainWall' || e.type === 'IfcPlate' ? 'glass' : 'rest'),
    groups: { furniture: { finish: { color: '#EE8B12', roughness: 0.6, glow: 0.25 }, xray: 0.95 }, wall: { finish: { color: '#1F6B70', roughness: 0.6 }, xray: 0.8 }, glass: { finish: PALE }, rest: { finish: PALE } },
    camera: { azimuth: -66, elevation: 5, lens: 70, frame: [0.045, 0.05, 0.56, 0.92] },
    pills: [{ group: 'furniture', near: [0.4, 0.35], at: [800, 180], tone: AMBER }, { group: 'wall', near: [0.5, 0.9], at: [500, 800], tone: TEAL }],
    claim: { at: [960, 500], width: 590, height: 330, size: 62 },
    text: words(
      { note: 'Hotel Vela, architectural IFC', claim: (f) => `${f.walls} walls with a code.|**${f.furniture} pieces of furniture without one.**`, pills: (f) => [`IfcFurniture: 0 / ${f.furniture}`, `IfcWall: ${f.walls} / ${f.walls}`] },
      { note: 'Hotel Vela, IFC de arquitectura', claim: (f) => `${f.walls} muros con código.|**${f.furniture} muebles sin él.**`, pills: (f) => [`IfcFurniture: 0 / ${f.furniture}`, `IfcWall: ${f.walls} / ${f.walls}`] },
      { note: 'Hotel Vela, Architektur-IFC', claim: (f) => `${f.walls} Wände mit Code.|**${f.furniture} Möbel ohne.**`, pills: (f) => [`IfcFurniture: 0 / ${f.furniture}`, `IfcWall: ${f.walls} / ${f.walls}`] },
      { note: 'Hotel Vela, IFC d’architecture', claim: (f) => `${f.walls} murs avec un code.|**${f.furniture} meubles sans code.**`, pills: (f) => [`IfcFurniture : 0 / ${f.furniture}`, `IfcWall : ${f.walls} / ${f.walls}`] },
      { note: 'Hotel Vela, IFC de arquitetura', claim: (f) => `${f.walls} paredes com código.|**${f.furniture} móveis sem código.**`, pills: (f) => [`IfcFurniture: 0 / ${f.furniture}`, `IfcWall: ${f.walls} / ${f.walls}`] },
      { note: 'Hotel Vela, IFC architettonico', claim: (f) => `${f.walls} muri con un codice.|**${f.furniture} arredi senza.**`, pills: (f) => [`IfcFurniture: 0 / ${f.furniture}`, `IfcWall: ${f.walls} / ${f.walls}`] },
      { note: 'Hotel Vela, IFC d’arquitectura', claim: (f) => `${f.walls} murs amb codi.|**${f.furniture} mobles sense.**`, pills: (f) => [`IfcFurniture: 0 / ${f.furniture}`, `IfcWall: ${f.walls} / ${f.walls}`] },
      { note: 'Hotel Vela，建筑专业 IFC', claim: (f) => `${f.walls} 面墙都有编码，|**${f.furniture} 件家具没有。**`, pills: (f) => [`IfcFurniture：0 / ${f.furniture}`, `IfcWall：${f.walls} / ${f.walls}`] },
      { note: 'Hotel Vela、意匠 IFC', claim: (f) => `壁${f.walls}枚にはコードあり。|**家具${f.furniture}点にはなし。**`, pills: (f) => [`IfcFurniture：0 / ${f.furniture}`, `IfcWall：${f.walls} / ${f.walls}`] },
      { note: 'Hotel Vela, IFC งานสถาปัตยกรรม', claim: (f) => `ผนัง ${f.walls} ผืนมีรหัส|**เฟอร์นิเจอร์ ${f.furniture} ชิ้นไม่มี**`, pills: (f) => [`IfcFurniture: 0 / ${f.furniture}`, `IfcWall: ${f.walls} / ${f.walls}`] },
    ),
  },
  {
    slug: 'ifc-classification-steel-hall-by-class',
    landing: ['classification', 0],
    model: HALL,
    facts: () => ({ n: FACTS.classification.steelHall.listed, by: FACTS.classification.steelHall.byClass }),
    group: (e, f) => (f.by[e.type] ? e.type : 'rest'),
    groups: { IfcBeam: { finish: { color: '#D8201C', roughness: 0.6 } }, IfcColumn: { finish: { color: '#1F5F66' } }, IfcMember: { finish: { color: '#EBA53A' } }, IfcPlate: { finish: { color: '#4A3F35' } }, rest: { finish: PALE } },
    camera: { azimuth: -128, elevation: 24, lens: 60, frame: [0.05, 0.19, 0.69, 0.84] },
    pills: [
      { group: 'IfcMember', near: [0.3, 0.3], at: [330, 80], dot: '#EBA53A' },
      { group: 'IfcBeam', near: [0.55, 0.3], at: [700, 80], dot: '#D8201C' },
      { group: 'IfcColumn', near: [0.33, 0.7], at: [400, 800], dot: '#1F5F66' },
      { group: 'IfcPlate', near: [0.52, 0.8], at: [730, 800], dot: '#4A3F35' },
    ],
    claim: { at: [1180, 450], width: 390, height: 330 },
    text: Object.fromEntries(Object.entries({
      en: '**158** listed,|no code', es: '**158** en la lista,|sin código', de: '**158** gelistet,|ohne Code', fr: '**158** listés,|sans code', pt: '**158** listados,|sem código',
      it: '**158** elencati,|senza codice', ca: '**158** a la llista,|sense codi', zh: '**158** 个构件，|都没有编码', ja: '**158件**すべて|コードなし', th: '**158** รายการ|ไม่มีรหัส',
    }).map(([l, t]) => [l, { claim: (f) => t.replace('158', f.n), pills: (f) => ['IfcMember', 'IfcBeam', 'IfcColumn', 'IfcPlate'].map((c) => `${c} · ${f.by[c]}`) }])),
  },
  {
    slug: 'ifc2x3-ifc4-same-shape-file-size',
    model: planter('ifc4'),
    accent: TEAL,
    facts() {
      const { ifc2x3: a, ifc4: b } = FACTS.schemas
      must(a.triangles === b.triangles && a.size.join() === b.size.join(), 'both files draw the same planter')
      return { old: a.bytes / 1000, now: b.bytes / 1000 }
    },
    group: () => 'planter',
    groups: { planter: { finish: { color: '#C9794F', roughness: 0.8 } } },
    camera: { azimuth: -50, elevation: 24, lens: 70, frame: [0.05, 0.27, 0.41, 0.86] },
    pills: [{ at: [720, 212], tone: RED }, { at: [720, 552], tone: TEAL }],
    code: [
      { at: [720, 284], width: 820, tone: RED, lines: ['#785=IFCPOLYLOOP((#22,#23,#63));', '#786=IFCFACEOUTERBOUND(#785,.T.);', '#787=IFCFACE((#786));'] },
      { at: [720, 624], width: 820, tone: TEAL, lines: ['#19=IFCINDEXEDPOLYGONALFACE((1,2,42));'] },
    ],
    claim: { at: [60, 108], width: 1480, height: 100, size: 66 },
    text: words(
      { claim: 'One planter, **the same shape twice**', pills: (f, k) => [`IFC2x3 · ${k.n(f.old)} KB`, `IFC4 · ${k.n(f.now)} KB`], code: ['Three lines for each face', 'One line for each face'] },
      { claim: 'Una jardinera, **la misma forma dos veces**', pills: (f, k) => [`IFC2x3 · ${k.n(f.old)} KB`, `IFC4 · ${k.n(f.now)} KB`], code: ['Tres líneas por cada cara', 'Una línea por cada cara'] },
      { claim: 'Ein Pflanzkübel, **zweimal dieselbe Form**', pills: (f, k) => [`IFC2x3 · ${k.n(f.old)} KB`, `IFC4 · ${k.n(f.now)} KB`], code: ['Drei Zeilen für jede Fläche', 'Eine Zeile für jede Fläche'] },
      { claim: 'Une jardinière, **deux fois la même forme**', pills: (f, k) => [`IFC2x3 · ${k.n(f.old)} Ko`, `IFC4 · ${k.n(f.now)} Ko`], code: ['Trois lignes pour chaque face', 'Une ligne pour chaque face'] },
      { claim: 'Um vaso, **a mesma forma duas vezes**', pills: (f, k) => [`IFC2x3 · ${k.n(f.old)} KB`, `IFC4 · ${k.n(f.now)} KB`], code: ['Três linhas para cada face', 'Uma linha para cada face'] },
      { claim: 'Una fioriera, **due volte la stessa forma**', pills: (f, k) => [`IFC2x3 · ${k.n(f.old)} KB`, `IFC4 · ${k.n(f.now)} KB`], code: ['Tre righe per ogni faccia', 'Una riga per ogni faccia'] },
      { claim: 'Una jardinera, **la mateixa forma dues vegades**', pills: (f, k) => [`IFC2x3 · ${k.n(f.old)} KB`, `IFC4 · ${k.n(f.now)} KB`], code: ['Tres línies per cada cara', 'Una línia per cada cara'] },
      { claim: '同一个花盆，**同样的形状写两遍**', pills: (f, k) => [`IFC2x3 · ${k.n(f.old)} KB`, `IFC4 · ${k.n(f.now)} KB`], code: ['每个面三行', '每个面一行'] },
      { claim: '同じプランターを、**2つの書き方で**', pills: (f, k) => [`IFC2x3 · ${k.n(f.old)} KB`, `IFC4 · ${k.n(f.now)} KB`], code: ['1つの面に3行', '1つの面に1行'] },
      { claim: 'กระถางใบเดียว **รูปทรงเดิมสองแบบ**', pills: (f, k) => [`IFC2x3 · ${k.n(f.old)} KB`, `IFC4 · ${k.n(f.now)} KB`], code: ['สามบรรทัดต่อหนึ่งหน้า', 'หนึ่งบรรทัดต่อหนึ่งหน้า'] },
    ),
  },
]
