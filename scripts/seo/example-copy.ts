// The words of the six cards on /ifc-viewer-examples/, in ten languages.
// The models are in example-models.mjs; the numbers come from example-facts.json.

export type ExampleId = 'hotel' | 'steel' | 'vienna' | 'tower' | 'temple' | 'park'
/** name, what to look at once it is open, and the alt text of the picture */
type Item = readonly [name: string, look: string, alt: string]
export interface ExampleCopy {
  open: string; download: string; own: string; credit: string
  files: string; levels: [one: string, many: string]; elements: string
  items: Record<ExampleId, Item>
}

export const EXAMPLE_COPY: Record<string, ExampleCopy> = {
  en: {
    open: 'Open in 3D', download: 'Download IFC', own: 'Open your own IFC', credit: 'Model',
    files: '3 files', levels: ['level', 'levels'], elements: 'elements',
    items: {
      hotel: ['Hotel tower', 'Architecture, structure and services are three files in one scene. Hide one and see what is behind it.', 'Render of a curved hotel tower IFC model with a glass facade, made of three files: architecture, structure and services'],
      steel: ['Steel hall', 'Click a beam. Its profile, length and weight are in the properties.', 'Render of a steel hall IFC model: dark columns, orange rafters and light purlins, with no walls'],
      vienna: ['Apartment building', 'Look inside a wall: each layer is a separate element. That is why the count is so high.', 'Render of an apartment building IFC model with a red roof, windows and solar panels'],
      tower: ['Residential tower', 'Eighteen levels, counting foundation and roof. To see a single floor, search for “Level 05” and choose “Show only”.', 'Render of a residential tower IFC model: a stepped glass tower with an antenna on a wide base'],
      temple: ['Japanese temple', 'A small file with materials, quantities and classification codes. Good for learning what an IFC holds.', 'Render of a small Japanese temple IFC model with a large pitched roof on a stone base'],
      park: ['Park pavilion', 'This one knows where it is: open the map and it goes to its own coordinates.', 'Render of a park pavilion IFC model with a red gable roof, a long glass side and a white end wall'],
    },
  },
  es: {
    open: 'Abrir en 3D', download: 'Descargar IFC', own: 'Abrir tu propio IFC', credit: 'Modelo',
    files: '3 archivos', levels: ['nivel', 'niveles'], elements: 'elementos',
    items: {
      hotel: ['Torre de hotel', 'Arquitectura, estructura e instalaciones son tres archivos en una misma escena. Oculta uno y mira qué hay detrás.', 'Render de un modelo IFC de una torre de hotel curva con fachada de vidrio, en tres archivos: arquitectura, estructura e instalaciones'],
      steel: ['Nave de acero', 'Haz clic en una viga. Su perfil, su longitud y su peso están en las propiedades.', 'Render de un modelo IFC de una nave de acero: pilares oscuros, dinteles naranjas y correas claras, sin paredes'],
      vienna: ['Edificio de viviendas', 'Mira dentro de un muro: cada capa es un elemento aparte. Por eso hay tantos.', 'Render de un modelo IFC de un edificio de viviendas con tejado rojo, ventanas y placas solares'],
      tower: ['Torre residencial', 'Dieciocho niveles, contando cimentación y cubierta. Para ver una sola planta, busca «Level 05» y elige «Mostrar solo».', 'Render de un modelo IFC de una torre residencial: torre de vidrio escalonada con antena sobre una base ancha'],
      temple: ['Templo japonés', 'Un archivo pequeño con materiales, mediciones y códigos de clasificación. Sirve para aprender qué guarda un IFC.', 'Render de un modelo IFC de un pequeño templo japonés con un gran tejado inclinado sobre una base de piedra'],
      park: ['Pabellón de parque', 'Este sabe dónde está: abre el mapa y se coloca en sus propias coordenadas.', 'Render de un modelo IFC de un pabellón de parque con tejado rojo a dos aguas, un lateral largo de vidrio y un testero blanco'],
    },
  },
  de: {
    open: 'In 3D öffnen', download: 'IFC herunterladen', own: 'Eigene IFC öffnen', credit: 'Modell',
    files: '3 Dateien', levels: ['Geschoss', 'Geschosse'], elements: 'Elemente',
    items: {
      hotel: ['Hotelturm', 'Architektur, Tragwerk und Haustechnik sind drei Dateien in einer Szene. Blenden Sie eine aus und sehen Sie, was dahinter liegt.', 'Rendering eines IFC-Modells: gebogener Hotelturm mit Glasfassade aus drei Dateien für Architektur, Tragwerk und Haustechnik'],
      steel: ['Stahlhalle', 'Klicken Sie auf einen Träger. Profil, Länge und Gewicht stehen in den Eigenschaften.', 'Rendering eines IFC-Modells einer Stahlhalle: dunkle Stützen, orange Riegel und helle Pfetten, ohne Wände'],
      vienna: ['Wohnhaus', 'Schauen Sie in eine Wand: Jede Schicht ist ein eigenes Element. Deshalb sind es so viele.', 'Rendering eines IFC-Modells eines Wohnhauses mit rotem Dach, Fenstern und Solarmodulen'],
      tower: ['Wohnturm', 'Achtzehn Geschosse, Fundament und Dach mitgezählt. Um nur ein Geschoss zu sehen, suchen Sie „Level 05“ und wählen „Nur anzeigen“.', 'Rendering eines IFC-Modells eines Wohnturms: abgestufter Glasturm mit Antenne auf einem breiten Sockel'],
      temple: ['Japanischer Tempel', 'Eine kleine Datei mit Materialien, Mengen und Klassifikationscodes. Gut, um zu lernen, was in einer IFC steckt.', 'Rendering eines IFC-Modells eines kleinen japanischen Tempels mit großem Satteldach auf einem Steinsockel'],
      park: ['Parkpavillon', 'Dieses Modell kennt seinen Ort: Öffnen Sie die Karte, und es steht an seinen eigenen Koordinaten.', 'Rendering eines IFC-Modells eines Parkpavillons mit rotem Satteldach, langer Glasseite und weißer Giebelwand'],
    },
  },
  fr: {
    open: 'Ouvrir en 3D', download: 'Télécharger l’IFC', own: 'Ouvrir votre propre IFC', credit: 'Maquette',
    files: '3 fichiers', levels: ['niveau', 'niveaux'], elements: 'éléments',
    items: {
      hotel: ['Tour d’hôtel', 'Architecture, structure et réseaux sont trois fichiers dans une même scène. Masquez-en un pour voir ce qu’il y a derrière.', 'Rendu d’une maquette IFC : tour d’hôtel courbe à façade vitrée, en trois fichiers pour l’architecture, la structure et les réseaux'],
      steel: ['Halle en acier', 'Cliquez sur une poutre. Son profilé, sa longueur et son poids sont dans les propriétés.', 'Rendu d’une maquette IFC de halle en acier : poteaux sombres, traverses orange et pannes claires, sans murs'],
      vienna: ['Immeuble de logements', 'Regardez dans un mur : chaque couche est un élément à part. C’est pour cela qu’il y en a autant.', 'Rendu d’une maquette IFC d’un immeuble de logements avec toit rouge, fenêtres et panneaux solaires'],
      tower: ['Tour résidentielle', 'Dix-huit niveaux, fondations et toiture comprises. Pour voir un seul étage, cherchez « Level 05 » et choisissez « Afficher seulement ».', 'Rendu d’une maquette IFC d’une tour résidentielle : tour vitrée en gradins, avec antenne, sur une base large'],
      temple: ['Temple japonais', 'Un petit fichier avec matériaux, quantités et codes de classification. Idéal pour apprendre ce que contient un IFC.', 'Rendu d’une maquette IFC d’un petit temple japonais avec un grand toit en pente sur un socle de pierre'],
      park: ['Pavillon de parc', 'Celui-ci sait où il se trouve : ouvrez la carte et il se place à ses propres coordonnées.', 'Rendu d’une maquette IFC d’un pavillon de parc au toit rouge à deux pans, avec un long côté vitré et un pignon blanc'],
    },
  },
  pt: {
    open: 'Abrir em 3D', download: 'Descarregar IFC', own: 'Abrir o seu IFC', credit: 'Modelo',
    files: '3 ficheiros', levels: ['nível', 'níveis'], elements: 'elementos',
    items: {
      hotel: ['Torre de hotel', 'Arquitetura, estrutura e instalações são três ficheiros numa só cena. Oculte um e veja o que está por trás.', 'Render de um modelo IFC de uma torre de hotel curva com fachada de vidro, em três ficheiros: arquitetura, estrutura e instalações'],
      steel: ['Pavilhão de aço', 'Clique numa viga. O perfil, o comprimento e o peso estão nas propriedades.', 'Render de um modelo IFC de um pavilhão de aço: pilares escuros, vigas laranja e madres claras, sem paredes'],
      vienna: ['Edifício de habitação', 'Veja dentro de uma parede: cada camada é um elemento separado. Por isso são tantos.', 'Render de um modelo IFC de um edifício de habitação com telhado vermelho, janelas e painéis solares'],
      tower: ['Torre residencial', 'Dezoito níveis, contando fundação e cobertura. Para ver só um piso, pesquise «Level 05» e escolha «Mostrar só».', 'Render de um modelo IFC de uma torre residencial: torre de vidro escalonada com antena sobre uma base larga'],
      temple: ['Templo japonês', 'Um ficheiro pequeno com materiais, quantidades e códigos de classificação. Bom para aprender o que um IFC guarda.', 'Render de um modelo IFC de um pequeno templo japonês com um grande telhado inclinado sobre uma base de pedra'],
      park: ['Pavilhão de parque', 'Este sabe onde está: abra o mapa e ele vai para as suas próprias coordenadas.', 'Render de um modelo IFC de um pavilhão de parque com telhado vermelho de duas águas, um lado comprido de vidro e uma empena branca'],
    },
  },
  it: {
    open: 'Apri in 3D', download: 'Scarica IFC', own: 'Apri il tuo IFC', credit: 'Modello',
    files: '3 file', levels: ['livello', 'livelli'], elements: 'elementi',
    items: {
      hotel: ['Torre d’albergo', 'Architettura, struttura e impianti sono tre file in un’unica scena. Nascondine uno e guarda che cosa c’è dietro.', 'Render di un modello IFC di una torre d’albergo curva con facciata in vetro, in tre file: architettura, struttura e impianti'],
      steel: ['Capannone in acciaio', 'Fai clic su una trave. Profilo, lunghezza e peso sono nelle proprietà.', 'Render di un modello IFC di un capannone in acciaio: pilastri scuri, travi arancioni e arcarecci chiari, senza pareti'],
      vienna: ['Edificio residenziale', 'Guarda dentro un muro: ogni strato è un elemento a sé. Per questo sono così tanti.', 'Render di un modello IFC di un edificio residenziale con tetto rosso, finestre e pannelli solari'],
      tower: ['Torre residenziale', 'Diciotto livelli, contando fondazione e copertura. Per vedere un solo piano, cerca «Level 05» e scegli «Mostra solo».', 'Render di un modello IFC di una torre residenziale: torre in vetro a gradoni con antenna su una base larga'],
      temple: ['Tempio giapponese', 'Un file piccolo con materiali, quantità e codici di classificazione. Utile per imparare che cosa contiene un IFC.', 'Render di un modello IFC di un piccolo tempio giapponese con un grande tetto a falde su una base in pietra'],
      park: ['Padiglione nel parco', 'Questo sa dove si trova: apri la mappa e va alle sue coordinate.', 'Render di un modello IFC di un padiglione nel parco con tetto rosso a due falde, un lato lungo in vetro e una testata bianca'],
    },
  },
  ca: {
    open: 'Obrir en 3D', download: 'Baixar IFC', own: 'Obrir el teu IFC', credit: 'Model',
    files: '3 fitxers', levels: ['nivell', 'nivells'], elements: 'elements',
    items: {
      hotel: ['Torre d’hotel', 'Arquitectura, estructura i instal·lacions són tres fitxers en una mateixa escena. Amaga’n un i mira què hi ha al darrere.', 'Render d’un model IFC d’una torre d’hotel corba amb façana de vidre, en tres fitxers: arquitectura, estructura i instal·lacions'],
      steel: ['Nau d’acer', 'Fes clic en una biga. El perfil, la longitud i el pes són a les propietats.', 'Render d’un model IFC d’una nau d’acer: pilars foscos, bigues taronja i corretges clares, sense parets'],
      vienna: ['Edifici d’habitatges', 'Mira dins d’un mur: cada capa és un element a part. Per això n’hi ha tants.', 'Render d’un model IFC d’un edifici d’habitatges amb teulada vermella, finestres i plaques solars'],
      tower: ['Torre residencial', 'Divuit nivells, comptant-hi fonamentació i coberta. Per veure una sola planta, busca «Level 05» i tria «Mostra només».', 'Render d’un model IFC d’una torre residencial: torre de vidre esglaonada amb antena sobre una base ampla'],
      temple: ['Temple japonès', 'Un fitxer petit amb materials, amidaments i codis de classificació. Va bé per aprendre què guarda un IFC.', 'Render d’un model IFC d’un petit temple japonès amb una gran teulada inclinada sobre una base de pedra'],
      park: ['Pavelló de parc', 'Aquest sap on és: obre el mapa i es col·loca a les seves pròpies coordenades.', 'Render d’un model IFC d’un pavelló de parc amb teulada vermella de dos vessants, un lateral llarg de vidre i un testar blanc'],
    },
  },
  zh: {
    open: '在 3D 中打开', download: '下载 IFC', own: '打开你自己的 IFC', credit: '模型',
    files: '3 个文件', levels: ['个楼层', '个楼层'], elements: '个构件',
    items: {
      hotel: ['酒店塔楼', '建筑、结构和机电是三个文件，放在同一个场景里。隐藏其中一个，看看它后面是什么。', '弧形酒店塔楼 IFC 模型渲染图，玻璃幕墙，由建筑、结构和机电三个文件组成'],
      steel: ['钢结构厂房', '点击一根梁，它的截面、长度和重量都在属性里。', '钢结构厂房 IFC 模型渲染图：深色钢柱、橙色屋面梁和浅色檩条，没有墙体'],
      vienna: ['公寓楼', '看看墙的内部：每一层构造都是单独的构件，所以数量这么多。', '公寓楼 IFC 模型渲染图，红色屋顶，有窗户和太阳能板'],
      tower: ['住宅塔楼', '共 18 个楼层，包括基础和屋顶。想只看一层，请搜索“Level 05”，然后选择“仅显示”。', '住宅塔楼 IFC 模型渲染图：带天线的阶梯状玻璃塔楼，坐落在宽大的裙房上'],
      temple: ['日式寺庙', '一个小文件，含有材料、工程量和分类编码，适合用来了解 IFC 里有什么。', '小型日式寺庙 IFC 模型渲染图，石质基座上有一个大坡屋顶'],
      park: ['公园凉亭', '这个模型知道自己的位置：打开地图，它会落在自己的坐标上。', '公园凉亭 IFC 模型渲染图：红色双坡屋顶，长边是玻璃，端墙为白色'],
    },
  },
  ja: {
    open: '3D で開く', download: 'IFC をダウンロード', own: '自分の IFC を開く', credit: 'モデル',
    files: '3 ファイル', levels: ['階層', '階層'], elements: '要素',
    items: {
      hotel: ['ホテルタワー', '意匠・構造・設備の 3 ファイルを一つのシーンに重ねています。一つを非表示にすると、その奥が見えます。', '曲面のホテルタワーの IFC モデルのレンダリング。ガラスの外装で、意匠・構造・設備の 3 ファイルからなる'],
      steel: ['鉄骨の工場', '梁をクリックしてください。断面、長さ、重量がプロパティに入っています。', '鉄骨工場の IFC モデルのレンダリング。濃い色の柱、オレンジの梁、明るい色の母屋で、壁はない'],
      vienna: ['集合住宅', '壁の中を見てください。層の一つひとつが別の要素です。だから要素数が多くなっています。', '集合住宅の IFC モデルのレンダリング。赤い屋根に窓とソーラーパネルが付いている'],
      tower: ['住宅タワー', '基礎と屋根を含めて 18 階層。一つの階だけを見るには、「Level 05」を検索して「のみ表示」を選びます。', '住宅タワーの IFC モデルのレンダリング。広い基部の上に、アンテナ付きの段状のガラスのタワーが立つ'],
      temple: ['日本の寺院', '材料、数量、分類コードが入った小さなファイルです。IFC の中身を知るのに向いています。', '小さな日本の寺院の IFC モデルのレンダリング。石の基壇の上に大きな勾配屋根がのっている'],
      park: ['公園のパビリオン', 'このモデルは自分の位置を知っています。地図を開くと、自身の座標に置かれます。', '公園のパビリオンの IFC モデルのレンダリング。赤い切妻屋根で、長い面はガラス、妻側は白い壁'],
    },
  },
  th: {
    open: 'เปิดแบบ 3 มิติ', download: 'ดาวน์โหลด IFC', own: 'เปิดไฟล์ IFC ของคุณ', credit: 'โมเดล',
    files: '3 ไฟล์', levels: ['ระดับชั้น', 'ระดับชั้น'], elements: 'ชิ้นส่วน',
    items: {
      hotel: ['อาคารโรงแรม', 'งานสถาปัตยกรรม โครงสร้าง และงานระบบเป็นสามไฟล์ในฉากเดียวกัน ลองซ่อนหนึ่งไฟล์แล้วดูว่ามีอะไรอยู่ข้างหลัง', 'ภาพเรนเดอร์โมเดล IFC ของอาคารโรงแรมทรงโค้งผนังกระจก ประกอบด้วยไฟล์สถาปัตยกรรม โครงสร้าง และงานระบบ'],
      steel: ['โรงงานโครงเหล็ก', 'คลิกที่คานหนึ่งตัว หน้าตัด ความยาว และน้ำหนักอยู่ในคุณสมบัติของมัน', 'ภาพเรนเดอร์โมเดล IFC ของโรงงานโครงเหล็ก เสาสีเข้ม คานสีส้ม และแปสีอ่อน ไม่มีผนัง'],
      vienna: ['อาคารอพาร์ตเมนต์', 'ลองดูข้างในผนัง แต่ละชั้นวัสดุเป็นชิ้นส่วนแยกกัน จำนวนจึงมาก', 'ภาพเรนเดอร์โมเดล IFC ของอาคารอพาร์ตเมนต์ หลังคาสีแดง มีหน้าต่างและแผงโซลาร์เซลล์'],
      tower: ['อาคารพักอาศัยสูง', 'มี 18 ระดับชั้น นับรวมฐานรากและหลังคา หากต้องการดูชั้นเดียว ให้ค้นหา “Level 05” แล้วเลือก “แสดงเฉพาะ”', 'ภาพเรนเดอร์โมเดล IFC ของอาคารพักอาศัยสูง ตัวอาคารกระจกลดหลั่นเป็นชั้น มีเสาอากาศ ตั้งบนฐานกว้าง'],
      temple: ['วัดญี่ปุ่น', 'ไฟล์ขนาดเล็กที่มีวัสดุ ปริมาณ และรหัสการจำแนกประเภท เหมาะสำหรับเรียนรู้ว่า IFC เก็บอะไรไว้', 'ภาพเรนเดอร์โมเดล IFC ของวัดญี่ปุ่นขนาดเล็ก หลังคาลาดขนาดใหญ่บนฐานหิน'],
      park: ['ศาลาในสวน', 'โมเดลนี้รู้ตำแหน่งของตัวเอง เปิดแผนที่แล้วโมเดลจะไปอยู่ที่พิกัดของมัน', 'ภาพเรนเดอร์โมเดล IFC ของศาลาในสวน หลังคาจั่วสีแดง ด้านยาวเป็นกระจก ผนังหน้าจั่วสีขาว'],
    },
  },
}
