// The product films (docs/LAUNCH_VIDEOS.md): their titles and the line that says
// what each one shows, in the ten languages. Read by the /videos/ page, by the
// blog (one block per film) and by scripts/video/product-films.mjs, which
// registers them in the manifest. Keep it free of imports: Node loads it as is.

export type FilmId = 'film-shanghai' | 'film-wukang' | 'film-tour' | 'film-repair' | 'film-compare' | 'film-scan' | 'film-trades'
export type FilmLang = 'en' | 'es' | 'de' | 'fr' | 'pt' | 'it' | 'ca' | 'zh' | 'ja' | 'th'

export const PRODUCT_FILMS: Record<FilmId, Record<FilmLang, { title: string; line: string }>> = {
  'film-shanghai': {
    en: { title: 'Three towers on the map of Shanghai', line: 'Drop three IFC files. Each lands on its real place, gets checked, compared across versions and opened floor by floor.' },
    es: { title: 'Tres torres sobre el mapa de Shanghái', line: 'Suelta tres archivos IFC. Cada uno cae en su sitio real, se corrige, se compara entre versiones y se abre planta a planta.' },
    de: { title: 'Drei Türme auf der Karte von Shanghai', line: 'Drei IFC-Dateien ablegen. Jede landet an ihrem echten Ort, wird korrigiert, über Versionen verglichen und Geschoss für Geschoss geöffnet.' },
    fr: { title: 'Trois tours sur la carte de Shanghai', line: 'Déposez trois fichiers IFC. Chacun rejoint sa vraie place, se corrige, se compare entre versions et s’ouvre étage par étage.' },
    pt: { title: 'Três torres no mapa de Xangai', line: 'Largue três ficheiros IFC. Cada um vai para o seu lugar real, é corrigido, comparado entre versões e aberto piso a piso.' },
    it: { title: 'Tre torri sulla mappa di Shanghai', line: 'Trascina tre file IFC. Ognuno va al suo posto reale, si corregge, si confronta tra versioni e si apre piano per piano.' },
    ca: { title: 'Tres torres sobre el mapa de Xangai', line: 'Deixa anar tres fitxers IFC. Cadascun cau al seu lloc real, es corregeix, es compara entre versions i s’obre planta a planta.' },
    zh: { title: '上海地图上的三座高楼', line: '拖入三个 IFC 文件：各自落在真实位置，可修复问题、对比版本、逐层打开。' },
    ja: { title: '上海の地図に建つ 3 つのタワー', line: 'IFC ファイルを 3 つドロップ。それぞれ実際の位置に配置し、修正、版の比較、階ごとの表示まで。' },
    th: { title: 'สามตึกสูงบนแผนที่เซี่ยงไฮ้', line: 'วางไฟล์ IFC สามไฟล์ แต่ละไฟล์ลงตำแหน่งจริง แก้ไข เทียบเวอร์ชัน และเปิดดูทีละชั้น' },
  },
  'film-wukang': {
    en: { title: 'Wukang Mansion, floor by floor', line: 'A Shanghai landmark opens into its eight floors and the model counts itself: 720 walls, 472 windows and 174 doors.' },
    es: { title: 'El edificio Wukang, planta a planta', line: 'Un clásico de Shanghái se abre en sus ocho plantas y el modelo se cuenta solo: 720 muros, 472 ventanas y 174 puertas.' },
    de: { title: 'Wukang Mansion, Geschoss für Geschoss', line: 'Ein Wahrzeichen Shanghais öffnet sich in acht Geschosse, und das Modell zählt sich selbst: 720 Wände, 472 Fenster und 174 Türen.' },
    fr: { title: 'Wukang Mansion, étage par étage', line: 'Un immeuble emblématique de Shanghai s’ouvre sur ses huit étages et la maquette se compte : 720 murs, 472 fenêtres et 174 portes.' },
    pt: { title: 'Wukang Mansion, piso a piso', line: 'Um ícone de Xangai abre-se nos seus oito pisos e o modelo conta-se sozinho: 720 paredes, 472 janelas e 174 portas.' },
    it: { title: 'Wukang Mansion, piano per piano', line: 'Un simbolo di Shanghai si apre nei suoi otto piani e il modello si conta da solo: 720 muri, 472 finestre e 174 porte.' },
    ca: { title: 'L’edifici Wukang, planta a planta', line: 'Un clàssic de Xangai s’obre en les seves vuit plantes i el model es compta sol: 720 murs, 472 finestres i 174 portes.' },
    zh: { title: '武康大楼，逐层展开', line: '上海地标分成八层展开，模型自动统计：720 面墙、472 扇窗、174 扇门。' },
    ja: { title: '武康大楼を階ごとに', line: '上海の名建築が 8 つの階に分かれ、モデルが自動で数えます。壁 720、窓 472、ドア 174。' },
    th: { title: 'อาคารอู่คัง ทีละชั้น', line: 'อาคารสำคัญของเซี่ยงไฮ้แยกออกเป็นแปดชั้น แล้วโมเดลนับให้เอง: ผนัง 720 หน้าต่าง 472 และประตู 174' },
  },
  'film-tour': {
    en: { title: 'From one file to the whole project', line: 'The free viewer in fifty seconds: repair a model, look inside it, compare versions and measure a scan.' },
    es: { title: 'De un archivo a todo el proyecto', line: 'El visor gratuito en cincuenta segundos: corregir un modelo, mirar dentro, comparar versiones y medir un escaneo.' },
    de: { title: 'Von einer Datei zum ganzen Projekt', line: 'Der kostenlose Viewer in fünfzig Sekunden: ein Modell reparieren, hineinsehen, Stände vergleichen und einen Scan messen.' },
    fr: { title: 'D’un fichier à tout le projet', line: 'La visionneuse gratuite en cinquante secondes : réparer une maquette, voir l’intérieur, comparer des versions et mesurer un scan.' },
    pt: { title: 'De um ficheiro ao projeto inteiro', line: 'O visualizador gratuito em cinquenta segundos: corrigir um modelo, ver o interior, comparar versões e medir um levantamento.' },
    it: { title: 'Da un file a tutto il progetto', line: 'Il visualizzatore gratuito in cinquanta secondi: correggere un modello, guardarci dentro, confrontare versioni e misurare una scansione.' },
    ca: { title: 'D’un fitxer a tot el projecte', line: 'El visor gratuït en cinquanta segons: corregir un model, mirar-hi dins, comparar versions i mesurar un escaneig.' },
    zh: { title: '从一个文件到整个项目', line: '五十秒看懂免费查看器：修复模型、查看内部、对比版本、测量扫描。' },
    ja: { title: '1 つのファイルからプロジェクト全体へ', line: '無料ビューアーを 50 秒で紹介。モデルの修正、内部の確認、版の比較、スキャンの計測。' },
    th: { title: 'จากไฟล์เดียวสู่ทั้งโครงการ', line: 'โปรแกรมดูฟรีในห้าสิบวินาที: แก้โมเดล ดูภายใน เทียบเวอร์ชัน และวัดงานสแกน' },
  },
  'film-repair': {
    en: { title: 'Fix 507 names in one press', line: 'A building with 507 repeated names. One press and your browser renames them all.' },
    es: { title: 'Corrige 507 nombres de una vez', line: 'Un edificio con 507 nombres repetidos. Una pulsación y tu navegador los cambia todos.' },
    de: { title: '507 Namen mit einem Klick beheben', line: 'Ein Gebäude mit 507 doppelten Namen. Ein Klick, und der Browser benennt alle um.' },
    fr: { title: 'Corriger 507 noms en un clic', line: 'Un bâtiment avec 507 noms répétés. Un clic et votre navigateur les renomme tous.' },
    pt: { title: 'Corrija 507 nomes de uma vez', line: 'Um edifício com 507 nomes repetidos. Um clique e o navegador muda-os todos.' },
    it: { title: 'Correggi 507 nomi in un clic', line: 'Un edificio con 507 nomi ripetuti. Un clic e il browser li rinomina tutti.' },
    ca: { title: 'Corregeix 507 noms d’un cop', line: 'Un edifici amb 507 noms repetits. Una pulsació i el navegador els canvia tots.' },
    zh: { title: '一次修复 507 个名称', line: '一栋楼里有 507 个重复名称。点一下，浏览器就全部改好。' },
    ja: { title: '507 件の名前を一度に修正', line: '重複した名前が 507 件ある建物。一度押すだけで、ブラウザがすべて変更します。' },
    th: { title: 'แก้ไข 507 ชื่อในคลิกเดียว', line: 'อาคารที่มีชื่อซ้ำ 507 รายการ กดครั้งเดียว เบราว์เซอร์แก้ให้ทั้งหมด' },
  },
  'film-compare': {
    en: { title: 'See what changed between two versions', line: 'Two versions of the same building: 111 elements removed and 108 added, as the comparison counts them.' },
    es: { title: 'Mira qué ha cambiado entre dos versiones', line: 'Dos versiones del mismo edificio: 111 elementos eliminados y 108 añadidos, según la comparación.' },
    de: { title: 'Sehen, was sich zwischen zwei Ständen geändert hat', line: 'Zwei Stände desselben Gebäudes: 111 Elemente entfernt, 108 hinzugefügt, gezählt vom Vergleich.' },
    fr: { title: 'Voir ce qui a changé entre deux versions', line: 'Deux versions du même bâtiment : 111 éléments supprimés et 108 ajoutés, d’après la comparaison.' },
    pt: { title: 'Veja o que mudou entre duas versões', line: 'Duas versões do mesmo edifício: 111 elementos removidos e 108 adicionados, segundo a comparação.' },
    it: { title: 'Vedi che cosa è cambiato tra due versioni', line: 'Due versioni dello stesso edificio: 111 elementi rimossi e 108 aggiunti, secondo il confronto.' },
    ca: { title: 'Mira què ha canviat entre dues versions', line: 'Dues versions del mateix edifici: 111 elements eliminats i 108 afegits, segons la comparació.' },
    zh: { title: '查看两个版本之间的变化', line: '同一栋楼的两个版本：对比结果为删除 111 个构件，新增 108 个。' },
    ja: { title: '2 つの版で変わった所を見る', line: '同じ建物の 2 つの版。比較の結果、削除 111 件、追加 108 件。' },
    th: { title: 'ดูสิ่งที่เปลี่ยนไประหว่างสองเวอร์ชัน', line: 'อาคารเดียวกันสองเวอร์ชัน ผลเปรียบเทียบคือลบ 111 ชิ้น และเพิ่ม 108 ชิ้น' },
  },
  'film-scan': {
    en: { title: 'Measure the Golden Gate on its own scan', line: 'A public survey of the bridge, read as points. Tower to tower: 1,280 m.' },
    es: { title: 'Mide el Golden Gate sobre su escaneo', line: 'Un escaneo público del puente, leído como puntos. De torre a torre: 1.280 m.' },
    de: { title: 'Die Golden Gate Bridge im eigenen Scan messen', line: 'Ein öffentlicher Scan der Brücke, als Punkte gelesen. Von Turm zu Turm: 1.280 m.' },
    fr: { title: 'Mesurer le Golden Gate sur son scan', line: 'Un relevé public du pont, lu point par point. D’une tour à l’autre : 1 280 m.' },
    pt: { title: 'Meça a Golden Gate sobre o seu levantamento', line: 'Um levantamento público da ponte, lido como pontos. De torre a torre: 1.280 m.' },
    it: { title: 'Misura il Golden Gate sulla sua scansione', line: 'Un rilievo pubblico del ponte, letto come punti. Da torre a torre: 1.280 m.' },
    ca: { title: 'Mesura el Golden Gate sobre el seu escaneig', line: 'Un escaneig públic del pont, llegit com a punts. De torre a torre: 1.280 m.' },
    zh: { title: '在点云上测量金门大桥', line: '大桥的公开扫描数据，以点云读取。塔到塔：1,280 米。' },
    ja: { title: 'ゴールデンゲートブリッジを点群で測る', line: '公開されている橋のスキャンを点群として読み込みます。塔から塔まで 1,280 m。' },
    th: { title: 'วัดสะพานโกลเดนเกตบนงานสแกน', line: 'งานสแกนสาธารณะของสะพาน อ่านเป็นจุด จากหอถึงหอ 1,280 ม.' },
  },
  'film-trades': {
    en: { title: 'Every trade in one view', line: 'A building lifts off its services. Switch on heating, ventilation and plumbing, each from its own file.' },
    es: { title: 'Todas las instalaciones en una vista', line: 'El edificio se levanta y deja ver lo de dentro: calefacción, ventilación y fontanería, cada una de su archivo.' },
    de: { title: 'Alle Gewerke in einer Ansicht', line: 'Das Gebäude hebt ab und zeigt die Technik: Heizung, Lüftung und Sanitär, jeweils aus einer eigenen Datei.' },
    fr: { title: 'Tous les lots dans une seule vue', line: 'Le bâtiment se soulève et montre ses réseaux : chauffage, ventilation et plomberie, chacun dans son fichier.' },
    pt: { title: 'Todas as especialidades numa só vista', line: 'O edifício levanta-se e mostra as redes: aquecimento, ventilação e canalização, cada uma no seu ficheiro.' },
    it: { title: 'Tutti gli impianti in una vista', line: 'L’edificio si solleva e mostra gli impianti: riscaldamento, ventilazione e idraulica, ognuno dal suo file.' },
    ca: { title: 'Totes les instal·lacions en una vista', line: 'L’edifici s’aixeca i deixa veure el que hi ha dins: calefacció, ventilació i fontaneria, cadascuna del seu fitxer.' },
    zh: { title: '所有专业，一个视图', line: '建筑外壳升起，露出内部管线：供暖、通风和给排水，各来自独立的文件。' },
    ja: { title: 'すべての設備を 1 つの画面で', line: '建物が持ち上がり、中の設備が見えます。暖房、換気、給排水はそれぞれ別のファイルです。' },
    th: { title: 'ทุกระบบในมุมมองเดียว', line: 'ตัวอาคารยกขึ้นให้เห็นงานระบบภายใน ทำความร้อน ระบายอากาศ และประปา แต่ละระบบมาจากไฟล์ของตัวเอง' },
  },
}

/** `{ 'film-repair': 'A building with…' }` for one language. */
export function filmLines(lang: FilmLang): Record<FilmId, string> {
  return Object.fromEntries(Object.entries(PRODUCT_FILMS).map(([id, t]) => [id, t[lang].line])) as Record<FilmId, string>
}
