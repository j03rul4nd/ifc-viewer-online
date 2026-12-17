// Draws the three SVG diagrams of the blog in every language. The English file in
// public/blog/images is the master: edit its drawing there, its texts here, and run
//
//   node scripts/og/build-blog-svgs.mjs
//
// A text is matched whole. One that is missing here (codes, numbers, IFC names)
// stays as it is in every language, and has to be listed in KEEP.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public/blog/images')
export const LANGS = ['es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']
export const KEEP = /^(X|Y|EPSG:\d+|Ifc\w+|[−\d.]+( m|°)?)$/

// English → [es, de, fr, pt, it, ca, zh, ja, th]
export const SVG_TEXTS = {
  'ifc-video-terrain-placement-modes': {
    'IFC video placement modes on 3D terrain': ['Formas de colocar un vídeo junto a un IFC sobre terreno 3D', 'Platzierung von Videos neben IFC auf 3D-Gelände', 'Modes de placement d’une vidéo avec IFC sur terrain 3D', 'Formas de colocar um vídeo com IFC em terreno 3D', 'Modi di posizionare un video con IFC su terreno 3D', 'Maneres de col·locar un vídeo amb IFC sobre terreny 3D', '在 3D 地形上与 IFC 一起放置视频的方式', '3D 地形上で IFC と動画を配置する方法', 'วิธีวางวิดีโอร่วมกับ IFC บนภูมิประเทศ 3D'],
    'Three side-by-side diagrams compare a construction video placed as a screen, draped over terrain, and used as a camera-facing billboard beside an IFC pavilion.': ['Tres esquemas comparan un vídeo de obra colocado como pantalla, extendido sobre el terreno y como cartel orientado a la cámara junto a un pabellón IFC.', 'Drei Schemata vergleichen ein Baustellenvideo als Bildschirm, auf das Gelände gelegt und als zur Kamera gedrehte Tafel neben einem IFC-Pavillon.', 'Trois schémas comparent une vidéo de chantier placée comme écran, drapée sur le terrain et en panneau face à la caméra près d’un pavillon IFC.', 'Três esquemas comparam um vídeo de obra colocado como ecrã, estendido sobre o terreno e como painel virado para a câmara junto a um pavilhão IFC.', 'Tre schemi confrontano un video di cantiere usato come schermo, steso sul terreno e come pannello rivolto alla camera accanto a un padiglione IFC.', 'Tres esquemes comparen un vídeo d’obra col·locat com a pantalla, estès sobre el terreny i com a cartell orientat a la càmera al costat d’un pavelló IFC.', '三幅示意图对比施工视频的三种放置方式：屏幕、贴合地形、以及在 IFC 展亭旁始终朝向相机的广告牌。', '工事動画をスクリーン、地形への重ね合わせ、IFC パビリオン横でカメラを向くビルボードとして配置した 3 つの図。', 'ภาพสามแบบเปรียบเทียบวิดีโอหน้างานที่วางเป็นจอ วางทาบบนภูมิประเทศ และเป็นป้ายหันหากล้องข้างศาลา IFC'],
    'Place video in the same 3D frame as IFC': ['Coloca el vídeo en el mismo espacio 3D que el IFC', 'Video im selben 3D-Raum wie das IFC', 'Placez la vidéo dans le même espace 3D que l’IFC', 'Coloque o vídeo no mesmo espaço 3D que o IFC', 'Metti il video nello stesso spazio 3D dell’IFC', 'Col·loca el vídeo al mateix espai 3D que l’IFC', '把视频放进与 IFC 相同的 3D 空间', '動画を IFC と同じ 3D 空間に配置する', 'วางวิดีโอในพื้นที่ 3D เดียวกับ IFC'],
    'Choose a presentation mode, then control metric position, rotation, scale and opacity': ['Elige un modo y ajusta la posición en metros, el giro, la escala y la opacidad', 'Modus wählen, dann Position in Metern, Drehung, Maßstab und Deckkraft einstellen', 'Choisissez un mode, puis réglez position en mètres, rotation, échelle et opacité', 'Escolha um modo e ajuste a posição em metros, a rotação, a escala e a opacidade', 'Scegli una modalità, poi regola posizione in metri, rotazione, scala e opacità', 'Tria un mode i ajusta la posició en metres, el gir, l’escala i l’opacitat', '选择展示方式，再调整以米为单位的位置、旋转、比例和不透明度', '表示方法を選び、メートル単位の位置、回転、縮尺、不透明度を調整', 'เลือกรูปแบบ แล้วปรับตำแหน่งเป็นเมตร การหมุน มาตราส่วน และความทึบ'],
    'Screen': ['Pantalla', 'Bildschirm', 'Écran', 'Ecrã', 'Schermo', 'Pantalla', '屏幕', 'スクリーン', 'จอภาพ'],
    'Vertical project monitor': ['Monitor vertical del proyecto', 'Senkrechter Projektmonitor', 'Moniteur vertical du projet', 'Monitor vertical do projeto', 'Monitor verticale del progetto', 'Monitor vertical del projecte', '竖立的项目显示屏', '垂直に立つプロジェクト画面', 'จอโครงการแนวตั้ง'],
    'Best for inspections and briefings': ['Ideal para inspecciones y reuniones', 'Ideal für Begehungen und Besprechungen', 'Idéal pour inspections et réunions', 'Ideal para inspeções e reuniões', 'Ideale per ispezioni e riunioni', 'Ideal per a inspeccions i reunions', '适合检查与简报', '検査や打ち合わせに最適', 'เหมาะกับการตรวจงานและประชุม'],
    'Terrain overlay': ['Sobre el terreno', 'Auf dem Gelände', 'Sur le terrain', 'Sobre o terreno', 'Sul terreno', 'Sobre el terreny', '贴合地形', '地形に重ねる', 'ทาบบนภูมิประเทศ'],
    'Ground-aligned evidence': ['Imagen alineada con el suelo', 'Am Boden ausgerichtetes Bild', 'Image alignée sur le sol', 'Imagem alinhada com o solo', 'Immagine allineata al suolo', 'Imatge alineada amb el terra', '与地面对齐的影像', '地面に合わせた映像', 'ภาพที่จัดแนวกับพื้นดิน'],
    'Best for progress and site context': ['Ideal para avance y contexto de obra', 'Ideal für Baufortschritt und Umfeld', 'Idéal pour l’avancement et le contexte', 'Ideal para avanço e contexto da obra', 'Ideale per avanzamento e contesto', 'Ideal per a l’avanç i el context d’obra', '适合展示进度与现场环境', '進捗と現場状況の確認に最適', 'เหมาะกับความคืบหน้าและบริบทหน้างาน'],
    'Billboard': ['Cartel', 'Tafel', 'Panneau', 'Painel', 'Pannello', 'Cartell', '广告牌', 'ビルボード', 'ป้าย'],
    'Always faces the camera': ['Siempre mira a la cámara', 'Immer zur Kamera gedreht', 'Toujours face à la caméra', 'Sempre virado para a câmara', 'Sempre rivolto alla camera', 'Sempre mira a la càmera', '始终朝向相机', '常にカメラの方を向く', 'หันหากล้องเสมอ'],
    'Best for fairs and guided demos': ['Ideal para ferias y demos guiadas', 'Ideal für Messen und geführte Demos', 'Idéal pour salons et démos guidées', 'Ideal para feiras e demos guiadas', 'Ideale per fiere e demo guidate', 'Ideal per a fires i demos guiades', '适合展会与引导演示', '展示会やガイド付きデモに最適', 'เหมาะกับงานแสดงและการสาธิต'],
  },
  'real-time-lidar-web-pipeline': {
    'Real-time LiDAR to IFC browser pipeline': ['Recorrido del LiDAR en tiempo real hasta el IFC en el navegador', 'Echtzeit-LiDAR bis zum IFC im Browser', 'Du LiDAR en temps réel à l’IFC dans le navigateur', 'Do LiDAR em tempo real ao IFC no navegador', 'Dal LiDAR in tempo reale all’IFC nel browser', 'Del LiDAR en temps real a l’IFC al navegador', '从实时 LiDAR 到浏览器中的 IFC', 'リアルタイム LiDAR からブラウザーの IFC まで', 'จาก LiDAR แบบเรียลไทม์สู่ IFC ในเบราว์เซอร์'],
    'A five-stage pipeline from LiDAR sensor through edge filtering and binary transport to a bounded browser buffer and an IFC digital twin.': ['Cinco etapas: sensor LiDAR, filtrado en el borde, transporte binario, búfer limitado en el navegador y gemelo digital IFC.', 'Fünf Stufen: LiDAR-Sensor, Filterung am Edge, binärer Transport, begrenzter Puffer im Browser und digitaler IFC-Zwilling.', 'Cinq étapes : capteur LiDAR, filtrage en périphérie, transport binaire, tampon limité dans le navigateur et jumeau numérique IFC.', 'Cinco etapas: sensor LiDAR, filtragem na periferia, transporte binário, buffer limitado no navegador e gémeo digital IFC.', 'Cinque fasi: sensore LiDAR, filtro edge, trasporto binario, buffer limitato nel browser e gemello digitale IFC.', 'Cinc etapes: sensor LiDAR, filtratge a la vora, transport binari, memòria limitada al navegador i bessó digital IFC.', '五个阶段：LiDAR 传感器、边缘过滤、二进制传输、浏览器内的有限缓冲区、IFC 数字孪生。', '5 段階：LiDAR センサー、エッジでの絞り込み、バイナリ転送、ブラウザーの有限バッファー、IFC デジタルツイン。', 'ห้าขั้นตอน: เซนเซอร์ LiDAR การกรองที่ขอบเครือข่าย การส่งแบบไบนารี บัฟเฟอร์จำกัดในเบราว์เซอร์ และดิจิทัลทวิน IFC'],
    'Real-time LiDAR in the browser': ['LiDAR en tiempo real en el navegador', 'Echtzeit-LiDAR im Browser', 'LiDAR en temps réel dans le navigateur', 'LiDAR em tempo real no navegador', 'LiDAR in tempo reale nel browser', 'LiDAR en temps real al navegador', '浏览器中的实时 LiDAR', 'ブラウザーでリアルタイム LiDAR', 'LiDAR แบบเรียลไทม์ในเบราว์เซอร์'],
    'A bounded, timestamped path from physical sensor to an IFC digital twin': ['Del sensor físico al gemelo digital IFC, con límite de cola y marca de tiempo', 'Vom Sensor zum digitalen IFC-Zwilling, begrenzt und mit Zeitstempel', 'Du capteur au jumeau numérique IFC, avec file limitée et horodatage', 'Do sensor físico ao gémeo digital IFC, com fila limitada e marca de tempo', 'Dal sensore al gemello digitale IFC, con coda limitata e marca temporale', 'Del sensor físic al bessó digital IFC, amb cua limitada i marca de temps', '从物理传感器到 IFC 数字孪生：队列有上限，数据带时间戳', 'センサーから IFC デジタルツインまで、上限とタイムスタンプ付きで届ける', 'จากเซนเซอร์จริงสู่ดิจิทัลทวิน IFC แบบจำกัดคิวและมีเวลากำกับ'],
    'LiDAR sensor': ['Sensor LiDAR', 'LiDAR-Sensor', 'Capteur LiDAR', 'Sensor LiDAR', 'Sensore LiDAR', 'Sensor LiDAR', 'LiDAR 传感器', 'LiDAR センサー', 'เซนเซอร์ LiDAR'],
    'XYZ · RGB · intensity': ['XYZ · RGB · intensidad', 'XYZ · RGB · Intensität', 'XYZ · RGB · intensité', 'XYZ · RGB · intensidade', 'XYZ · RGB · intensità', 'XYZ · RGB · intensitat', 'XYZ · RGB · 强度', 'XYZ · RGB · 強度', 'XYZ · RGB · ความเข้ม'],
    'Edge gateway': ['Equipo local', 'Edge-Gateway', 'Passerelle locale', 'Gateway local', 'Gateway locale', 'Equip local', '边缘网关', 'エッジ装置', 'เกตเวย์หน้างาน'],
    'ROI · voxel · frame ID': ['zona · vóxel · n.º cuadro', 'ROI · Voxel · Frame-ID', 'zone · voxel · n° trame', 'zona · voxel · ID quadro', 'zona · voxel · ID frame', 'zona · vòxel · ID quadre', '区域 · 体素 · 帧 ID', '範囲 · ボクセル · ID', 'พื้นที่ · วอกเซล · ID เฟรม'],
    'Binary transport': ['Envío binario', 'Binärtransport', 'Envoi binaire', 'Envio binário', 'Invio binario', 'Enviament binari', '二进制传输', 'バイナリ転送', 'ส่งแบบไบนารี'],
    'sequence · time · CRC': ['secuencia · hora · CRC', 'Sequenz · Zeit · CRC', 'séquence · heure · CRC', 'sequência · hora · CRC', 'sequenza · ora · CRC', 'seqüència · hora · CRC', '序号 · 时间 · CRC', '順番 · 時刻 · CRC', 'ลำดับ · เวลา · CRC'],
    '2–3 frame buffer': ['Cola de 2–3', 'Puffer: 2–3', 'Tampon : 2–3', 'Fila de 2–3', 'Coda di 2–3', 'Cua de 2–3', '缓冲 2–3 帧', '2–3 フレーム保持', 'พัก 2–3 เฟรม'],
    'newest valid wins': ['gana el último válido', 'neuester gültiger zählt', 'le dernier valide gagne', 'vence o último válido', 'vince l’ultimo valido', 'guanya l’últim vàlid', '采用最新有效帧', '最新の有効分を使用', 'ใช้เฟรมล่าสุดที่สมบูรณ์'],
    'IFC + points': ['IFC + puntos', 'IFC + Punkte', 'IFC + points', 'IFC + pontos', 'IFC + punti', 'IFC + punts', 'IFC + 点云', 'IFC + 点群', 'IFC + จุด'],
    'GPU overlay': ['dibujado en la GPU', 'per GPU gezeichnet', 'affiché par le GPU', 'desenhado na GPU', 'disegnato dalla GPU', 'dibuixat a la GPU', 'GPU 叠加显示', 'GPU で重ね表示', 'วาดซ้อนด้วย GPU'],
    'Backpressure rule': ['Regla ante retrasos', 'Regel bei Verzögerung', 'Règle en cas de retard', 'Regra para atrasos', 'Regola per i ritardi', 'Regla davant dels retards', '延迟处理规则', '遅延時のルール', 'กฎเมื่อข้อมูลล่าช้า'],
    'A live view discards stale frames instead of turning network delay into an ever-growing queue.': ['La vista en directo descarta los cuadros viejos en vez de acumular el retraso de la red en una cola sin fin.', 'Die Live-Ansicht verwirft veraltete Frames, statt Netzverzögerung in einer wachsenden Warteschlange zu sammeln.', 'La vue en direct jette les trames périmées au lieu d’accumuler le retard du réseau dans une file sans fin.', 'A vista em direto descarta os quadros antigos em vez de acumular o atraso da rede numa fila sem fim.', 'La vista dal vivo scarta i frame vecchi invece di accumulare il ritardo di rete in una coda senza fine.', 'La vista en directe descarta els quadres vells en lloc d’acumular el retard de la xarxa en una cua sense fi.', '实时视图会丢弃过期帧，而不是让网络延迟变成越来越长的队列。', 'ライブ表示では古いフレームを捨て、通信の遅れが待ち行列としてたまり続けるのを防ぎます。', 'มุมมองสดจะทิ้งเฟรมเก่า แทนที่จะปล่อยให้ความล่าช้าของเครือข่ายสะสมเป็นคิวยาวขึ้นเรื่อย ๆ'],
  },
  'ifc-map-georeferencing-flow': {
    'IFC georeferencing flow from local model coordinates to a 3D map': ['Georreferenciación IFC: de las coordenadas locales al mapa 3D', 'IFC-Georeferenzierung: von lokalen Koordinaten zur 3D-Karte', 'Géoréférencement IFC : des coordonnées locales à la carte 3D', 'Georreferenciação IFC: das coordenadas locais ao mapa 3D', 'Georeferenziazione IFC: dalle coordinate locali alla mappa 3D', 'Georeferenciació IFC: de les coordenades locals al mapa 3D', 'IFC 地理配准：从本地坐标到 3D 地图', 'IFC の位置合わせ：ローカル座標から 3D 地図へ', 'การอ้างอิงพิกัด IFC: จากพิกัดท้องถิ่นสู่แผนที่ 3D'],
    'Three-stage diagram: local IFC coordinates, IfcProjectedCRS plus IfcMapConversion, and aligned 3D map context.': ['Esquema en tres etapas: coordenadas locales del IFC, IfcProjectedCRS con IfcMapConversion y mapa 3D alineado.', 'Schema in drei Stufen: lokale IFC-Koordinaten, IfcProjectedCRS mit IfcMapConversion und ausgerichtete 3D-Karte.', 'Schéma en trois étapes : coordonnées locales IFC, IfcProjectedCRS avec IfcMapConversion, carte 3D alignée.', 'Esquema em três etapas: coordenadas locais do IFC, IfcProjectedCRS com IfcMapConversion e mapa 3D alinhado.', 'Schema in tre fasi: coordinate locali IFC, IfcProjectedCRS con IfcMapConversion e mappa 3D allineata.', 'Esquema en tres etapes: coordenades locals de l’IFC, IfcProjectedCRS amb IfcMapConversion i mapa 3D alineat.', '三阶段示意图：IFC 本地坐标、IfcProjectedCRS 与 IfcMapConversion、对齐后的 3D 地图。', '3 段階の図：IFC ローカル座標、IfcProjectedCRS と IfcMapConversion、位置合わせした 3D 地図。', 'แผนภาพสามขั้น: พิกัด IFC ท้องถิ่น IfcProjectedCRS กับ IfcMapConversion และแผนที่ 3D ที่จัดแนวแล้ว'],
    'LOCAL IFC → MAP CONVERSION → 3D CONTEXT': ['IFC LOCAL → CONVERSIÓN → MAPA 3D', 'LOKALES IFC → UMRECHNUNG → 3D-KARTE', 'IFC LOCAL → CONVERSION → CARTE 3D', 'IFC LOCAL → CONVERSÃO → MAPA 3D', 'IFC LOCALE → CONVERSIONE → MAPPA 3D', 'IFC LOCAL → CONVERSIÓ → MAPA 3D', '本地 IFC → 坐标转换 → 3D 地图', 'ローカル IFC → 座標変換 → 3D 地図', 'IFC ท้องถิ่น → แปลงพิกัด → แผนที่ 3D'],
    'The geometry stays close to its project origin; the map is aligned around it.': ['La geometría sigue cerca del origen del proyecto; el mapa se alinea a su alrededor.', 'Die Geometrie bleibt nahe am Projektursprung, die Karte wird um sie herum ausgerichtet.', 'La géométrie reste près de l’origine du projet ; la carte s’aligne autour d’elle.', 'A geometria fica perto da origem do projeto; o mapa alinha-se à volta dela.', 'La geometria resta vicina all’origine del progetto; la mappa si allinea intorno.', 'La geometria queda a prop de l’origen del projecte; el mapa s’alinea al seu voltant.', '几何体保持在项目原点附近，地图围绕它对齐。', '形状はプロジェクト原点の近くに置いたまま、地図の方を合わせます。', 'รูปทรงอยู่ใกล้จุดกำเนิดโครงการ แล้วจัดแผนที่ให้ตรงรอบ ๆ'],
    '01 · LOCAL IFC': ['01 · IFC LOCAL', '01 · LOKALES IFC', '01 · IFC LOCAL', '01 · IFC LOCAL', '01 · IFC LOCALE', '01 · IFC LOCAL', '01 · 本地 IFC', '01 · ローカル IFC', '01 · IFC ท้องถิ่น'],
    'Metres near project origin': ['Metros cerca del origen', 'Meter nahe am Ursprung', 'Mètres près de l’origine', 'Metros perto da origem', 'Metri vicino all’origine', 'Metres a prop de l’origen', '项目原点附近，以米为单位', '原点付近、単位はメートル', 'หน่วยเมตร ใกล้จุดกำเนิด'],
    '02 · IFC GEOREFERENCE': ['02 · GEORREFERENCIA IFC', '02 · IFC-GEOREFERENZ', '02 · GÉORÉFÉRENCE IFC', '02 · GEORREFERÊNCIA IFC', '02 · GEOREFERENZA IFC', '02 · GEOREFERÈNCIA IFC', '02 · IFC 地理配准', '02 · IFC の位置情報', '02 · พิกัดอ้างอิง IFC'],
    'EASTING': ['ESTE', 'OSTWERT', 'EST', 'ESTE', 'EST', 'EST', '东坐标', '東距', 'ตะวันออก'],
    'NORTHING': ['NORTE', 'NORDWERT', 'NORD', 'NORTE', 'NORD', 'NORD', '北坐标', '北距', 'เหนือ'],
    'HEIGHT': ['ALTURA', 'HÖHE', 'HAUTEUR', 'ALTURA', 'ALTEZZA', 'ALÇADA', '高度', '高さ', 'ความสูง'],
    'ROTATION': ['GIRO', 'DREHUNG', 'ROTATION', 'ROTAÇÃO', 'ROTAZIONE', 'GIR', '旋转', '回転', 'การหมุน'],
    'SCALE': ['ESCALA', 'MASSSTAB', 'ÉCHELLE', 'ESCALA', 'SCALA', 'ESCALA', '比例', '縮尺', 'มาตราส่วน'],
    '03 · 3D MAP': ['03 · MAPA 3D', '03 · 3D-KARTE', '03 · CARTE 3D', '03 · MAPA 3D', '03 · MAPPA 3D', '03 · MAPA 3D', '03 · 3D 地图', '03 · 3D 地図', '03 · แผนที่ 3D'],
    'Aligned terrain + surroundings': ['Terreno y entorno alineados', 'Gelände und Umgebung passend', 'Terrain et abords alignés', 'Terreno e envolvente alinhados', 'Terreno e contesto allineati', 'Terreny i entorn alineats', '地形与周边环境对齐', '地形と周辺を位置合わせ', 'ภูมิประเทศและบริเวณรอบ ๆ ตรงกัน'],
    'IFC Viewer Online · reproducible Ciutadella Pavilion example · IFC4': ['IFC Viewer Online · ejemplo reproducible: Pabellón de la Ciutadella · IFC4', 'IFC Viewer Online · nachvollziehbares Beispiel: Ciutadella-Pavillon · IFC4', 'IFC Viewer Online · exemple reproductible : pavillon de la Ciutadella · IFC4', 'IFC Viewer Online · exemplo reprodutível: Pavilhão da Ciutadella · IFC4', 'IFC Viewer Online · esempio riproducibile: Padiglione della Ciutadella · IFC4', 'IFC Viewer Online · exemple reproduïble: Pavelló de la Ciutadella · IFC4', 'IFC Viewer Online · 可复现示例：Ciutadella 展亭 · IFC4', 'IFC Viewer Online · 再現できる例：シウタデリャ・パビリオン · IFC4', 'IFC Viewer Online · ตัวอย่างที่ทำซ้ำได้: ศาลา Ciutadella · IFC4'],
  },
}

export function translateSvg(name, lang) {
  const i = LANGS.indexOf(lang)
  const used = new Set()
  const out = readFileSync(path.join(DIR, `${name}.svg`), 'utf8').replace(
    /(<(?:text|title|desc)\b[^>]*>)([^<]+)(?=<)/g,
    (all, tag, text) => {
      if (KEEP.test(text)) return all
      const row = SVG_TEXTS[name][text]
      if (!row) throw new Error(`${name}.svg: no translation for "${text}"`)
      used.add(text)
      return tag + row[i]
    },
  )
  for (const t of Object.keys(SVG_TEXTS[name])) if (!used.has(t)) throw new Error(`${name}.svg no longer says "${t}"`)
  return out.replace('<svg ', `<svg lang="${lang}" `)
}
export const svgFile = (name, lang) => path.join(DIR, `${name}-${lang}.svg`)

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const name of Object.keys(SVG_TEXTS)) for (const lang of LANGS) writeFileSync(svgFile(name, lang), translateSvg(name, lang))
  console.log(`wrote ${Object.keys(SVG_TEXTS).length * LANGS.length} files`)
}
