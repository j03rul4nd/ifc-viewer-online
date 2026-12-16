// ─── command-search/commands ─────────────────────────────────────────────────
// Everything the app can do, as a list a person can search. Labels and one-line
// descriptions live in locales/*/search.json (`commands.<id>`); here are the
// group, what the command needs, and `words`: other names for it and the words
// of somebody who has the problem and not the name of the tool ("está torcido",
// "it looks empty"). They are for matching only, never shown, all languages
// together: a search in Spanish for "clipping plane" should still work.
//
// Pure and free of UI imports: the MCP server bundles this file (mcp/src).

/** What must be there before the command makes sense. */
export type Need = 'model' | 'selection' | 'issues' | 'edits'
export type CommandGroup = 'data' | 'check' | 'fix' | 'view' | 'tools' | 'map' | 'share' | 'help'

export interface CommandDef {
  id: string
  group: CommandGroup
  needs?: Need
  words: string
  /** The same thing by link (`?<link>` beside `?model=`), for the MCP server. */
  link?: string
}

const c = <I extends string>(id: I, group: CommandGroup, needs: Need | null, words: string, link?: string): CommandDef & { id: I } =>
  ({ id, group, ...(needs ? { needs } : {}), words, ...(link ? { link } : {}) })

export const COMMANDS = [
  // ── Bring data in ──
  c('openIfc', 'data', null, 'load upload import file bim revit archicad tekla cargar subir importar archivo fichero modelo carregar pujar fitxer laden hochladen datei charger importer fichier caricare aprire file carregar enviar arquivo abrir 読み込む 開く 加载 上传 打开 เปิด โหลด'),
  c('addData', 'data', null, 'attach combine mix layers scan mesh video pdf drawing everything anadir agregar mezclar combinar datos capas afegir barrejar dades hinzufugen kombinieren daten ajouter melanger donnees aggiungere combinare dati adicionar misturar dados データ追加 添加数据 เพิ่มข้อมูล'),
  c('demos', 'data', null, 'examples sample test try ejemplos muestra prueba probar exemples mostra provar beispiele muster testen exemples essayer esempi prova exemplos amostra testar サンプル 例 示例 样例 ตัวอย่าง'),
  c('gisLayers', 'data', null, 'gis geojson geopackage gpkg apkg shapefile shp kml kmz gpx csv cityjson citygml wfs polygon area zone parcel points routes city poligono areas zonas parcela puntos rutas ciudad arees zones parcel·la ciutat flachen zonen stadt surfaces parcelle ville zone particella citta zonas parcela cidade ポリゴン 都市 多边形 区域 城市 โซน เมือง', 'map=1'),
  c('liveData', 'data', null, 'sensor iot realtime live feed digital twin devices bikes traffic alerts sensores tiempo real gemelo digital dispositivos sensors temps real bessons echtzeit zwilling capteurs temps reel jumeau sensori tempo reale gemello sensores gemeo センサー 传感器 เซนเซอร์'),
  c('pointCloud', 'data', null, 'scan lidar laser las laz e57 ply pts survey as-built nube puntos escaner escaneo levantamiento nuvol nuage numeriser releve punktwolke nuvola punti rilievo nuvem pontos 点群 点云 พอยต์คลาวด์'),
  c('mesh3d', 'data', null, 'glb gltf obj sketchup blender furniture tree mesh malla objeto mueble maillage objet netz objekt arredo malha objeto メッシュ 网格 โมเดล'),
  c('video3d', 'data', null, 'cctv camera clip footage drone video camara vigilancia grabacion kamera uberwachung surveillance telecamera vigilancia 監視カメラ 监控 กล้อง'),

  // ── Check ──
  c('validate', 'check', 'model', 'check quality errors score health problems wrong review validar comprobar revisar calidad errores problemas fallos mal comprovar qualitat errors prufen qualitat fehler pruefen verifier qualite erreurs problemes verificare qualita errori verificar qualidade erros 検証 品質 エラー 检查 质量 错误 ตรวจสอบ ข้อผิดพลาด', 'validate=1'),
  c('issues', 'check', 'issues', 'problems warnings list errors see incidencias avisos lista problemas fallos incidencies avisos probleme warnungen liste anomalies avertissements liste problemi avvisi elenco problemas avisos 問題 警告 问题 警告 ปัญหา'),
  c('issues3d', 'check', 'issues', 'highlight colour red problems overlay resaltar color rojo pintar errores ressaltar farbe markieren rot colorier rouge surligner evidenziare rosso colore destacar vermelho cor 強調 高亮 ไฮไลต์'),
  c('ids', 'check', 'model', 'information delivery specification requirements requisitos exigencias especificacion requisits anforderungen exigences requisiti 要件 交付要求 ข้อกำหนด'),
  c('compare', 'check', null, 'diff versions revision changes changed difference comparar diferencias cambios versiones revision que ha cambiado canvis vergleichen unterschiede anderungen comparer differences modifications confrontare differenze modifiche comparar diferencas alteracoes 比較 変更 差分 比较 变化 差异 เปรียบเทียบ', 'compare'),
  c('clash', 'check', 'model', 'collision interference overlap crossing choque choques colision interferencias solape cruce collisions xocs interferencies kollision uberschneidung collision interference chevauchement collisioni interferenze colisoes interferencias 干渉 碰撞 ปะทะ'),

  // ── Fix ──
  c('fixSafe', 'fix', 'issues', 'repair autofix automatic solve correct clean guid duplicate reparar arreglar corregir solucionar automatico guid duplicados repetidos reparar arreglar automatic duplicats reparieren beheben korrigieren automatisch doppelte reparer corriger resoudre automatique doublons riparare correggere risolvere automatico duplicati consertar corrigir resolver automatico duplicados 修復 修正 自動 修复 自动 แก้ไข ซ่อม'),
  c('fixGeoref', 'fix', 'model', 'wrong place location coordinates position georeference units scale too big small far sea crs epsg ubicacion mal lugar sitio equivocado coordenadas georreferencia unidades escala grande pequeno lejos mar ubicacio lloc coordenades escala falscher ort koordinaten einheiten massstab mauvais endroit coordonnees unites echelle posizione sbagliata coordinate unita scala lugar errado coordenadas unidades 位置 座標 単位 縮尺 位置错误 坐标 单位 พิกัด หน่วย meer mer mare wasser eau acqua water sale aparece surt liegt appears floating flotando モデルが海の中にある 海 海中 海里 海上 ทะเล'),
  c('fixProxy', 'fix', 'issues', 'buildingelementproxy generic class classify reclassify type wrong unclassified clasificar clase generico sin clasificar reclasificar classificar klassifizieren generisch classer generique classificare generico classificar generico 分類 プロキシ 分类 代理 จำแนก'),
  c('fixQuantities', 'fix', 'issues', 'missing quantities qto area volume length compute calculate base faltan cantidades mediciones calcular superficie volumen falten quantitats amidaments mengen fehlen berechnen quantites manquantes calculer quantita mancanti calcolare quantidades faltando calcular 数量 計算 工程量 计算 ปริมาณ'),
  c('fixNames', 'fix', 'issues', 'rename naming name empty duplicate convention renombrar nombres vacios repetidos duplicados nomenclatura noms buits repetits umbenennen namen leere doppelte renommer noms vides doublons rinominare nomi vuoti duplicati renomear nomes vazios duplicados 名前 命名 名称 重命名 ชื่อ'),
  c('rename', 'fix', 'selection', 'change name element label edit cambiar nombre elemento editar canviar nom umbenennen name andern changer nom modifier cambiare nome mudar nome 名前変更 改名 เปลี่ยนชื่อ'),

  // ── View ──
  c('showAll', 'view', 'model', 'reset visibility unhide restore missing disappeared empty nothing mostrar ver todo desaparecido falta vacio no se ve nada oculto restaurar mostrar tot desaparegut buit alles zeigen verschwunden leer einblenden tout afficher disparu vide mostra tutto sparito vuoto mostrar tudo sumiu vazio すべて表示 消えた 全部显示 不见了 แสดงทั้งหมด'),
  c('resetCamera', 'view', 'model', 'home center fit zoom lost view centrar encuadrar camara perdido vista inicial ajustar centrar camera perdut zentrieren kamera verloren ansicht centrer camera perdu vue centrare telecamera perso vista centralizar camera perdido カメラ 中央 相机 居中 กล้อง'),
  c('viewTop', 'view', 'model', 'above plan bird planta arriba superior cenital dalt oben draufsicht dessus haut alto cima 上から 俯视 顶部 ด้านบน', 'view=top'),
  c('viewFront', 'view', 'model', 'elevation facade front alzado fachada frontal frente alcat facana ansicht fassade vorne elevation facade devant prospetto facciata alcado fachada 正面 立面 ด้านหน้า', 'view=front'),
  c('tree', 'view', 'model', 'structure spatial hierarchy elements list storeys arbol estructura jerarquia elementos plantas arbre estructura baum struktur geschosse arborescence structure etages albero struttura piani arvore estrutura andares ツリー 構造 结构树 楼层 โครงสร้าง'),
  c('properties', 'view', 'model', 'attributes pset information data inspector propiedades atributos informacion ficha propietats eigenschaften merkmale proprietes attributs proprieta attributi propriedades atributos プロパティ 属性 คุณสมบัติ'),
  c('quantities', 'view', 'model', 'takeoff qto measurement bill area volume count mediciones cantidades computo presupuesto superficie volumen amidaments quantitats mengen massen metre quantites computo metrico quantita quantitativos medicoes 数量拾い 工程量 ปริมาณงาน'),
  c('legend', 'view', 'model', 'colors categories types hide show filter leyenda colores categorias tipos filtrar llegenda colors legende farben kategorien legende couleurs legenda colori legenda cores 凡例 色 图例 颜色 คำอธิบายสี'),
  c('scene', 'view', 'model', 'models list move rotate align federated position mover girar rotar alinear modelos posicion moure girar verschieben drehen ausrichten deplacer tourner aligner spostare ruotare allineare mover girar alinhar 移動 回転 移动 旋转 ย้าย หมุน'),
  c('undo', 'view', 'edits', 'revert back mistake deshacer atras error equivocado desfer enrere ruckgangig zuruck fehler annuler retour erreur annulla indietro desfazer voltar 元に戻す 撤销 เลิกทำ'),
  c('theme', 'view', null, 'dark light mode night color oscuro claro noche tema fosc clar dunkel hell sombre clair scuro chiaro escuro claro ダーク 明るい 深色 浅色 มืด สว่าง'),

  // ── Tools ──
  c('measure', 'tools', 'model', 'distance length ruler dimension angle medir distancia longitud regla cota mesurar messen abstand lange mesurer distance longueur misurare distanza medir distancia 計測 距離 测量 距离 วัด ระยะ'),
  c('section', 'tools', 'model', 'cut clipping plane inside interior slice cortar corte seccion dentro plano tallar tall seccio schnitt schneiden innen couper coupe interieur sezione taglio interno cortar corte dentro 断面 切断 剖切 剖面 ตัด หน้าตัด'),
  c('plans', 'tools', 'model', 'floor plan storey level 2d planta plano piso nivel plantes planol grundriss geschoss plan etage niveau pianta piano planta andar nivel 平面図 階 平面图 楼层 แปลน ชั้น'),
  c('drawings', 'tools', null, 'dxf dwg cad 2d sheet elevation planos alzados dibujo plano planols dibuix zeichnung plane dessin plans disegno tavola desenho prancha 図面 图纸 แบบ', 'drawings=plan'),
  c('steel', 'tools', 'model', 'profiles weight tonnage beams columns acero perfiles peso vigas pilares acer pes stahl profile gewicht acier profiles poids acciaio profili peso aco perfis 鋼材 重量 钢材 重量 เหล็ก น้ำหนัก'),
  c('sketch', 'tools', null, 'draw design quick room massing dibujar croquis boceto disenar dibuixar esbos zeichnen skizze entwurf dessiner esquisse croquis disegnare schizzo desenhar esboco スケッチ 草图 วาด'),

  // ── Map ──
  c('map', 'map', null, 'street city surroundings location terrain site google earth mapa calle ciudad entorno ubicacion terreno ver en mapa carrer ciutat entorn karte strasse umgebung gelande carte rue environs terrain mappa strada contesto mapa rua entorno 地図 街 地图 街道 แผนที่', 'map=terrain,buildings'),
  c('basemap', 'map', null, 'satellite aerial orthophoto imagery provider background detailed topographic wms xyz satelite aereo ortofoto proveedor fondo detallado topografico satelit aeri proveidor fons satellit luftbild hintergrund anbieter satellite aerienne fond fournisseur satellitare sfondo fornitore satelite aerea fundo provedor 航空写真 衛星 卫星 影像 底图 ดาวเทียม', 'map=1,base:vt-standard'),
  c('mapSource', 'map', null, 'custom wms wmts xyz tiles url own server anadir propio servidor personalizado teselas afegir propi servidor eigener server kacheln personnalise serveur tuiles proprio server personalizzato proprio servidor 独自 タイル 自定义 瓦片 กำหนดเอง'),
  c('placeAt', 'map', 'model', 'coordinates latitude longitude put locate manual coordenadas latitud longitud colocar situar poner ubicar coordenades situar koordinaten breite lange platzieren coordonnees latitude longitude placer coordinate posizionare coordenadas posicionar 座標 緯度 经纬度 坐标 พิกัด'),
  c('sun', 'map', 'model', 'sunlight shadow shade solar daylight moon time hour sol sombra sombras iluminacion luz hora ombra llum sonne schatten licht uhrzeit soleil ombre lumiere heure sole ombre luce ora sombra luz hora 日影 太陽 日照 阴影 แดด เงา', 'sun=1'),
  c('flood', 'map', 'model', 'water rain storm river inundation inundacion agua lluvia rio tormenta inundacio pluja uberschwemmung hochwasser regen inondation eau pluie alluvione acqua pioggia enchente agua chuva 洪水 雨 洪水 น้ำท่วม ฝน'),

  // ── Share ──
  c('export', 'share', 'model', 'download save ifc glb report pdf bcf excel descargar guardar informe exportar bajar descarregar desar herunterladen speichern bericht telecharger enregistrer rapport scaricare salvare rapporto baixar salvar relatorio ダウンロード 保存 下载 导出 ดาวน์โหลด บันทึก'),
  c('embed', 'share', 'model', 'iframe website wordpress html web pagina insertar incrustar integrar incrustar einbetten webseite integrer site page incorporare sito incorporar site 埋め込み 嵌入 网站 ฝัง เว็บ'),
  c('shareScene', 'share', null, 'link url send scene save session everything enlace compartir enviar guardar escena sesion enllac teilen senden szene partager envoyer lien scene condividere inviare collegamento compartilhar enviar link 共有 リンク 分享 链接 แชร์ ลิงก์'),
  c('client', 'share', 'model', 'presentation show meeting simple clean presentar cliente reunion limpio presentacio prasentation kunde besprechung presenter reunion client presentazione riunione apresentacao reuniao プレゼン 顧客 演示 客户 นำเสนอ ลูกค้า', 'ui=client'),
  c('tour', 'share', 'model', 'walkthrough camera path record animation guided recorrido visita guiada grabar animacion recorregut rundgang aufnehmen visite guidee enregistrer percorso guidato registrare passeio guiado gravar ツアー 録画 导览 录制 ทัวร์'),
  c('clip', 'share', 'model', 'video movie render animation gif mp4 marketing render pelicula animacion film erstellen realiser montage filmato animazione filme 動画 视频 วิดีโอ'),
  c('cover', 'share', 'model', 'image poster cover portada lamina imagen caratula titelbild plakat couverture affiche copertina locandina capa cartaz 表紙 封面 ปก'),

  // ── Help ──
  c('shortcuts', 'help', null, 'keyboard keys help teclado teclas atajos ayuda dreceres tastatur tasten hilfe clavier raccourcis aide tastiera scorciatoie aiuto teclado atalhos ajuda キーボード ヘルプ 键盘 快捷键 帮助 แป้นพิมพ์ ช่วยเหลือ'),
  c('guides', 'help', null, 'blog docs learn tutorial manual how documentation guia aprender articulos documentacion guies anleitung lernen guide apprendre guida imparare guia aprender ガイド 使い方 教程 指南 คู่มือ'),
  c('claude', 'help', null, 'mcp ai assistant chatgpt automation ia asistente inteligencia artificial automatizar assistent ki kunstliche intelligence artificielle assistente automacao 人工知能 人工智能 助手 ผู้ช่วย'),
] as const

export type CommandId = (typeof COMMANDS)[number]['id']
export const COMMAND_GROUPS: readonly CommandGroup[] = ['data', 'check', 'fix', 'view', 'tools', 'map', 'share', 'help']
export const commandById = (id: string): CommandDef | undefined => (COMMANDS as readonly CommandDef[]).find((x) => x.id === id)
