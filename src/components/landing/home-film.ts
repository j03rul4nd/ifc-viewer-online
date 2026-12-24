// ─── Home page: the film and its clips ───────────────────────────────────────
// Rendered in Blender from real public files (sources and licences in
// public/media/film/CREDITS.txt; how it is made in docs/LAUNCH_VIDEOS.md).
// `hero` and `mansion` carry no words, so one file serves the ten
// languages and the page says the line as text. The others show words or a
// number in the picture: one file per language (scripts/video/product-films.mjs).

import type { HomeLang } from './home-copy'

const DIR = '/media/film/'
/** The two films with sound: the cover, and the tour further down. */
export type FilmName = 'shanghai' | 'tour'
export const FILM_SECONDS: Record<FilmName, number> = { shanghai: 42, tour: 51 }
export const FILM_CREDITS = `${DIR}CREDITS.txt`

export type ClipId = 'cover' | 'cover-tall' | 'mansion' | 'hero' | 'fix' | 'city' | 'compare' | 'disciplines' | 'scan' | 'drop' | 'drop-tall'
const SPOKEN: ReadonlySet<ClipId> = new Set(['cover', 'cover-tall', 'fix', 'compare', 'scan', 'disciplines', 'drop', 'drop-tall'])
export interface FilmClip { src: string; poster: string; width: number; height: number }

export function clip(id: ClipId, l: HomeLang): FilmClip {
  const at = SPOKEN.has(id) ? `${DIR}${l}/${id}` : `${DIR}${id}`
  // `drop` is a recording of the viewer itself: scripts/seo/landing-captures/home-drop-clip.cjs.
  return { src: `${at}.mp4`, poster: `${at}.webp`, ...(id === 'cover-tall' ? { width: 720, height: 1280 } : id === 'drop-tall' ? { width: 780, height: 1040 } : { width: 1280, height: 720 }) }
}

/** The whole film, with sound, in the page's language; upright for a phone. */
export function film(l: HomeLang, name: FilmName = 'tour', upright = false): FilmClip {
  if (upright) return { src: `/media/launch/${l}/film-${name}-vertical.mp4`, poster: `/media/launch/${l}/film-${name}-vertical.jpg`, width: 1080, height: 1920 }
  return { src: `/media/launch/${l}/film-${name}.mp4`, poster: `/media/launch/${l}/film-${name}.jpg`, width: 1920, height: 1080 }
}

/** The loop each item plays: the street is the Wukang Mansion's. */
export const SHOW_CLIP: Record<ShowId, ClipId> = { city: 'mansion', compare: 'compare', disciplines: 'disciplines', scan: 'scan' }
export type ShowId = 'city' | 'compare' | 'disciplines' | 'scan'
export const SHOW_ORDER: ShowId[] = ['city', 'compare', 'disciplines', 'scan']

export interface FilmCopy {
  /** Button over the loop. `{s}` = seconds. */
  watch: string
  play: string
  pause: string
  credits: string
  fixAlt: string
  title: string
  /** Over the long film, lower on the page. */
  tour: string
  /** Over the captures of Shanghai and the Wukang Mansion. */
  onCity: { title: string; body: string }
  items: Record<ShowId, { title: string; body: string }>
}

export const FILM_COPY: Record<HomeLang, FilmCopy> = {
  en: {
    watch: 'Watch the film, {s} s', play: 'Play', pause: 'Pause', credits: 'Models and map credits',
    fixAlt: 'An apartment building with 507 repeated names in red. One press on Fix all 507 clears them.',
    title: 'From one file to the whole project',
    tour: 'The whole tour in one film',
    onCity: { title: 'Your models on the real city', body: 'Open several IFC files together. Their own coordinates put each one in its place, among the buildings of OpenStreetMap.' },
    items: {
      city: { title: 'See it on its street', body: 'The coordinates in the IFC place the building on the OpenStreetMap city, between its real neighbours.' },
      compare: { title: 'See only what changed', body: 'Open two versions. What was removed is red, what is new is green.' },
      disciplines: { title: 'Every discipline in one view', body: 'Load architecture, structure and services together. Hide what you do not need.' },
      scan: { title: 'Measure on the scan', body: 'Add a LAS, LAZ or E57 point cloud next to the model and measure on the points.' },
    },
  },
  es: {
    watch: 'Ver el vídeo, {s} s', play: 'Reproducir', pause: 'Pausar', credits: 'Créditos de los modelos y del mapa',
    fixAlt: 'Un edificio de viviendas con 507 nombres repetidos en rojo. Una pulsación en Corregir 507 los corrige.',
    title: 'De un archivo al proyecto completo',
    tour: 'El recorrido completo en un vídeo',
    onCity: { title: 'Tus modelos sobre la ciudad real', body: 'Abre varios archivos IFC a la vez. Sus propias coordenadas colocan cada uno en su sitio, entre los edificios de OpenStreetMap.' },
    items: {
      city: { title: 'Míralo en su calle', body: 'Las coordenadas del IFC colocan el edificio en la ciudad de OpenStreetMap, entre sus vecinos reales.' },
      compare: { title: 'Mira solo lo que ha cambiado', body: 'Abre dos versiones. Lo eliminado sale en rojo y lo nuevo en verde.' },
      disciplines: { title: 'Todas las disciplinas en una vista', body: 'Carga arquitectura, estructura e instalaciones a la vez. Oculta lo que no necesites.' },
      scan: { title: 'Mide sobre el escaneo', body: 'Añade una nube de puntos LAS, LAZ o E57 junto al modelo y mide sobre los puntos.' },
    },
  },
  ca: {
    watch: 'Mira el vídeo, {s} s', play: 'Reprodueix', pause: 'Pausa', credits: 'Crèdits dels models i del mapa',
    fixAlt: 'Un edifici d’habitatges amb 507 noms repetits en vermell. Un clic a Corregeix 507 els corregeix.',
    title: 'D’un fitxer al projecte sencer',
    tour: 'El recorregut complet en un vídeo',
    onCity: { title: 'Els teus models sobre la ciutat real', body: 'Obre diversos fitxers IFC alhora. Les seves pròpies coordenades situen cadascun al seu lloc, entre els edificis d’OpenStreetMap.' },
    items: {
      city: { title: 'Mira’l al seu carrer', body: 'Les coordenades de l’IFC situen l’edifici a la ciutat d’OpenStreetMap, entre els seus veïns reals.' },
      compare: { title: 'Mira només el que ha canviat', body: 'Obre dues versions. El que s’ha eliminat surt en vermell i el que és nou, en verd.' },
      disciplines: { title: 'Totes les disciplines en una vista', body: 'Carrega arquitectura, estructura i instal·lacions alhora. Amaga el que no necessitis.' },
      scan: { title: 'Mesura sobre l’escaneig', body: 'Afegeix un núvol de punts LAS, LAZ o E57 al costat del model i mesura sobre els punts.' },
    },
  },
  de: {
    watch: 'Film ansehen, {s} s', play: 'Abspielen', pause: 'Pause', credits: 'Nachweise für Modelle und Karte',
    fixAlt: 'Ein Wohnhaus mit 507 doppelten Namen in Rot. Ein Klick auf „507 beheben“ bereinigt sie.',
    title: 'Von einer Datei bis zum ganzen Projekt',
    tour: 'Der ganze Rundgang in einem Film',
    onCity: { title: 'Ihre Modelle in der echten Stadt', body: 'Mehrere IFC-Dateien zusammen öffnen. Ihre eigenen Koordinaten setzen jede an ihren Platz, zwischen die Gebäude aus OpenStreetMap.' },
    items: {
      city: { title: 'In der echten Straße sehen', body: 'Die Koordinaten in der IFC setzen das Gebäude in die OpenStreetMap-Stadt, zwischen seine echten Nachbarn.' },
      compare: { title: 'Nur sehen, was sich geändert hat', body: 'Zwei Stände öffnen. Entferntes ist rot, Neues ist grün.' },
      disciplines: { title: 'Alle Gewerke in einer Ansicht', body: 'Architektur, Tragwerk und TGA zusammen laden. Ausblenden, was nicht gebraucht wird.' },
      scan: { title: 'Direkt im Scan messen', body: 'Eine Punktwolke als LAS, LAZ oder E57 neben das Modell laden und an den Punkten messen.' },
    },
  },
  fr: {
    watch: 'Voir le film, {s} s', play: 'Lire', pause: 'Pause', credits: 'Crédits des maquettes et de la carte',
    fixAlt: 'Un immeuble avec 507 noms en double en rouge. Un clic sur Corriger 507 les règle.',
    title: 'D’un seul fichier au projet entier',
    tour: 'La visite complète en un film',
    onCity: { title: 'Vos maquettes dans la vraie ville', body: 'Ouvrez plusieurs fichiers IFC ensemble. Leurs propres coordonnées placent chacun à son endroit, parmi les bâtiments d’OpenStreetMap.' },
    items: {
      city: { title: 'Voyez-le dans sa rue', body: 'Les coordonnées de l’IFC placent le bâtiment dans la ville OpenStreetMap, entre ses vrais voisins.' },
      compare: { title: 'Ne voyez que ce qui a changé', body: 'Ouvrez deux versions. Ce qui a disparu est rouge, ce qui est nouveau est vert.' },
      disciplines: { title: 'Tous les lots dans une seule vue', body: 'Chargez architecture, structure et réseaux ensemble. Masquez ce dont vous n’avez pas besoin.' },
      scan: { title: 'Mesurez sur le scan', body: 'Ajoutez un nuage de points LAS, LAZ ou E57 à côté de la maquette et mesurez sur les points.' },
    },
  },
  it: {
    watch: 'Guarda il film, {s} s', play: 'Riproduci', pause: 'Pausa', credits: 'Crediti dei modelli e della mappa',
    fixAlt: 'Un edificio residenziale con 507 nomi ripetuti in rosso. Un clic su Correggi 507 li sistema.',
    title: 'Da un file all’intero progetto',
    tour: 'Il percorso completo in un film',
    onCity: { title: 'I tuoi modelli nella città reale', body: 'Apri più file IFC insieme. Le loro coordinate mettono ciascuno al suo posto, tra gli edifici di OpenStreetMap.' },
    items: {
      city: { title: 'Guardalo nella sua strada', body: 'Le coordinate nell’IFC mettono l’edificio nella città di OpenStreetMap, tra i suoi vicini reali.' },
      compare: { title: 'Vedi solo ciò che è cambiato', body: 'Apri due versioni. Ciò che è stato tolto è rosso, ciò che è nuovo è verde.' },
      disciplines: { title: 'Tutte le discipline in una vista', body: 'Carica architettura, strutture e impianti insieme. Nascondi ciò che non serve.' },
      scan: { title: 'Misura sulla scansione', body: 'Aggiungi una nuvola di punti LAS, LAZ o E57 accanto al modello e misura sui punti.' },
    },
  },
  pt: {
    watch: 'Ver o filme, {s} s', play: 'Reproduzir', pause: 'Pausar', credits: 'Créditos dos modelos e do mapa',
    fixAlt: 'Um edifício de habitação com 507 nomes repetidos a vermelho. Um clique em Corrigir 507 resolve-os.',
    title: 'De um ficheiro ao projeto inteiro',
    tour: 'A visita completa num filme',
    onCity: { title: 'Os seus modelos na cidade real', body: 'Abra vários ficheiros IFC em conjunto. As suas próprias coordenadas colocam cada um no seu lugar, entre os edifícios do OpenStreetMap.' },
    items: {
      city: { title: 'Veja-o na sua rua', body: 'As coordenadas do IFC colocam o edifício na cidade do OpenStreetMap, entre os seus vizinhos reais.' },
      compare: { title: 'Veja só o que mudou', body: 'Abra duas versões. O que saiu fica a vermelho e o que é novo fica a verde.' },
      disciplines: { title: 'Todas as disciplinas numa vista', body: 'Carregue arquitetura, estrutura e instalações em conjunto. Oculte o que não precisa.' },
      scan: { title: 'Meça sobre a nuvem de pontos', body: 'Junte uma nuvem de pontos LAS, LAZ ou E57 ao modelo e meça sobre os pontos.' },
    },
  },
  zh: {
    watch: '观看影片，{s} 秒', play: '播放', pause: '暂停', credits: '模型与地图来源',
    fixAlt: '一栋住宅楼有 507 个重复名称，以红色显示。点击“全部修复（507）”即可清除。',
    title: '从单个文件到整个项目',
    tour: '一部影片看完整流程',
    onCity: { title: '把模型放进真实的城市', body: '同时打开多个 IFC 文件。每个文件按自身坐标就位，与 OpenStreetMap 的建筑并列。' },
    items: {
      city: { title: '在真实街道上查看', body: 'IFC 中的坐标把建筑放到 OpenStreetMap 城市里，与真实的邻近建筑并列。' },
      compare: { title: '只看变更之处', body: '打开两个版本。删除的显示为红色，新增的显示为绿色。' },
      disciplines: { title: '所有专业，同一视图', body: '同时加载建筑、结构和机电模型。不需要的可以隐藏。' },
      scan: { title: '直接在扫描上测量', body: '把 LAS、LAZ 或 E57 点云加到模型旁边，直接在点上测量。' },
    },
  },
  ja: {
    watch: '映像を見る（{s} 秒）', play: '再生', pause: '一時停止', credits: 'モデルと地図の出典',
    fixAlt: '名前の重複 507 件が赤く示された集合住宅。「507 件をすべて修正」を押すと解消されます。',
    title: '1 つのファイルからプロジェクト全体まで',
    tour: 'ひと通りの流れを 1 本の映像で',
    onCity: { title: 'モデルを実際の街の中に', body: '複数の IFC ファイルを同時に開けます。それぞれの座標で、OpenStreetMap の建物の間の正しい位置に配置されます。' },
    items: {
      city: { title: '実際の通りで確認', body: 'IFC に含まれる座標で、建物を OpenStreetMap の街の中、実際の隣家の間に配置します。' },
      compare: { title: '変わった所だけを見る', body: '2 つの版を開くと、削除された要素は赤、新しい要素は緑で表示されます。' },
      disciplines: { title: '全分野をひとつの画面に', body: '意匠、構造、設備をまとめて読み込み、不要なものは非表示にできます。' },
      scan: { title: 'スキャンの上で測る', body: 'LAS、LAZ、E57 の点群をモデルの横に追加し、点の上で直接計測できます。' },
    },
  },
  th: {
    watch: 'ดูวิดีโอ {s} วินาที', play: 'เล่น', pause: 'หยุดชั่วคราว', credits: 'ที่มาของโมเดลและแผนที่',
    fixAlt: 'อาคารที่พักอาศัยที่มีชื่อซ้ำ 507 รายการแสดงเป็นสีแดง กดแก้ไขทั้งหมด (507)ครั้งเดียวก็เรียบร้อย',
    title: 'จากไฟล์เดียวไปถึงทั้งโครงการ',
    tour: 'ชมการทำงานทั้งหมดในวิดีโอเดียว',
    onCity: { title: 'โมเดลของคุณบนเมืองจริง', body: 'เปิดไฟล์ IFC หลายไฟล์พร้อมกัน พิกัดในแต่ละไฟล์จะวางโมเดลลงตรงตำแหน่งท่ามกลางอาคารจาก OpenStreetMap' },
    items: {
      city: { title: 'ดูอาคารบนถนนจริง', body: 'พิกัดใน IFC วางอาคารลงบนเมืองจาก OpenStreetMap ท่ามกลางอาคารข้างเคียงจริง' },
      compare: { title: 'ดูเฉพาะส่วนที่เปลี่ยน', body: 'เปิดสองเวอร์ชัน ส่วนที่ถูกลบเป็นสีแดง ส่วนที่เพิ่มใหม่เป็นสีเขียว' },
      disciplines: { title: 'ทุกสาขางานในมุมมองเดียว', body: 'โหลดงานสถาปัตย์ โครงสร้าง และงานระบบพร้อมกัน ซ่อนส่วนที่ไม่ต้องใช้ได้' },
      scan: { title: 'วัดบนงานสแกน', body: 'เพิ่มพอยต์คลาวด์ LAS, LAZ หรือ E57 ไว้ข้างโมเดล แล้ววัดบนจุดได้เลย' },
    },
  },
}

export function watchLabel(l: HomeLang, name: FilmName = 'tour'): string {
  return FILM_COPY[l].watch.replace('{s}', String(FILM_SECONDS[name]))
}
