// The steps, tables and "check it yourself" examples of the classification and
// editor landings, in ten languages. Every number is computed by
// scripts/blog/facts/measure.mjs from our own sample files; facts.test.ts looks
// for them here.
//
// `[words](key)` is a link to one of LINKS. Profile names are the ones the app
// shows (src/locales/<lang>/validation.json, profile.*.name).

const SITE = 'https://www.ifcvieweronline.eu'
const sample = (f) => `${SITE}/samples/ifc/${f}.ifc`
const open = (home, url, name) => `${home}?model=${encodeURIComponent(url)}&name=${encodeURIComponent(name)}`
/** `home`: the app in the page's language. */
export const LINKS = {
  hallOpen: (home) => open(home, sample('steel-hall'), 'steel-hall.ifc'),
  hall: () => '/samples/ifc/steel-hall.ifc',
  hotelOpen: (home) => open(home, `${SITE}/models/hotel-vela/BCN-IVO-ZZ-XX-M3-A-0002.ifc`, 'BCN-IVO-ZZ-XX-M3-A-0002.ifc'),
  ids: () => '/samples/ids/elements-are-classified.ids',
  helloOpen: (home) => open(home, sample('hello-world'), 'hello-world.ifc'),
  hello: () => '/samples/ifc/hello-world.ifc',
}

export const WORKED = {
  classification: {
    en: {
      steps: ['How to check it, step by step', [
        ['Open the file', 'Drop the .ifc on the page. The check runs in your browser.'],
        ['Switch the check on', 'In the validation panel, choose the profile “ISO 19650 compliance” and press “Validate”. With the default rules, missing codes are not reported.'],
        ['Read the list', 'Each element without a code has its own row. Click it to see it in 3D, or export the list as BCF or CSV.'],
      ]],
      table: ['What counts as classified', 'We wrote the same code in three places of one small file and ran the check each time.', ['Where the code is', 'Result', 'Why'], [
        ['On the element', 'Classified', 'The element is linked to an IfcClassificationReference'],
        ['On its type', 'Classified', 'The element takes the code from its type'],
        ['Only in a property', 'Listed as missing', 'Text in a property set is not a classification in IFC'],
        ['On a class outside the check, such as IfcFurniture or IfcCurtainWall', 'Not looked at', 'The check covers walls, slabs, beams, columns, doors, windows, roofs, stairs, railings, foundations, members, plates, coverings, pipes and ducts. For other classes, use an IDS file'],
      ]],
      tryIt: ['Check it yourself', [
        '[Open our steel hall](hallOpen), choose the ISO 19650 profile and press “Validate”. The list must show 158 elements without a code: 104 IfcMember, 18 IfcBeam, 18 IfcColumn and 18 IfcPlate. You can also [download the file](hall) and try it in another program.',
        '[Open our hotel](hotelOpen) (5.2 MB) and load [this IDS file](ids). The 274 walls pass and the 54 pieces of furniture fail. The file asks for our own in-house system: change that name to the one your project uses, written exactly as in your IFC.',
      ]],
    },
    es: {
      steps: ['Cómo comprobarla, paso a paso', [
        ['Abre el archivo', 'Arrastra el .ifc a la página. La comprobación se hace en tu navegador.'],
        ['Activa la comprobación', 'En el panel de validación, elige el perfil «Cumplimiento ISO 19650» y pulsa «Validar». Con las reglas por defecto no se avisa de los códigos que faltan.'],
        ['Lee la lista', 'Cada elemento sin código tiene su fila. Haz clic para verlo en 3D o exporta la lista en BCF o CSV.'],
      ]],
      table: ['Qué cuenta como clasificado', 'Escribimos el mismo código en tres sitios de un archivo pequeño y pasamos la comprobación cada vez.', ['Dónde está el código', 'Resultado', 'Por qué'], [
        ['En el elemento', 'Clasificado', 'El elemento está enlazado con un IfcClassificationReference'],
        ['En su tipo', 'Clasificado', 'El elemento toma el código de su tipo'],
        ['Solo en una propiedad', 'Sale en la lista', 'Un texto en un conjunto de propiedades no es una clasificación en IFC'],
        ['En una clase que la regla no mira, como IfcFurniture o IfcCurtainWall', 'No se revisa', 'La regla mira muros, forjados, vigas, pilares, puertas, ventanas, cubiertas, escaleras, barandillas, cimentaciones, perfiles, placas, revestimientos, tuberías y conductos. Para otras clases, usa un archivo IDS'],
      ]],
      tryIt: ['Compruébalo tú', [
        '[Abre nuestra nave de acero](hallOpen), elige el perfil ISO 19650 y pulsa «Validar». La lista debe mostrar 158 elementos sin código: 104 IfcMember, 18 IfcBeam, 18 IfcColumn y 18 IfcPlate. También puedes [descargar el archivo](hall) y probarlo en otro programa.',
        '[Abre nuestro hotel](hotelOpen) (5,2 MB) y carga [este archivo IDS](ids). Los 274 muros pasan y los 54 muebles fallan. El archivo pide nuestro sistema interno: cambia ese nombre por el de tu proyecto, escrito igual que en tu IFC.',
      ]],
    },
    de: {
      steps: ['So prüfen Sie Schritt für Schritt', [
        ['Datei öffnen', 'Ziehen Sie die .ifc auf die Seite. Die Prüfung läuft in Ihrem Browser.'],
        ['Prüfung einschalten', 'Wählen Sie im Prüfbereich das Profil „ISO 19650-Konformität“ und klicken Sie auf „Validieren“. Mit den Standardregeln werden fehlende Codes nicht gemeldet.'],
        ['Liste lesen', 'Jedes Element ohne Code hat eine eigene Zeile. Ein Klick zeigt es in 3D; die Liste lässt sich als BCF oder CSV exportieren.'],
      ]],
      table: ['Was als klassifiziert zählt', 'Wir haben denselben Code an drei Stellen einer kleinen Datei eingetragen und jedes Mal geprüft.', ['Wo der Code steht', 'Ergebnis', 'Warum'], [
        ['Am Element', 'Klassifiziert', 'Das Element ist mit einer IfcClassificationReference verknüpft'],
        ['An seinem Typ', 'Klassifiziert', 'Das Element übernimmt den Code von seinem Typ'],
        ['Nur in einer Eigenschaft', 'Wird als fehlend gelistet', 'Text in einem Eigenschaftssatz ist in IFC keine Klassifikation'],
        ['An einer Klasse außerhalb der Prüfung, etwa IfcFurniture oder IfcCurtainWall', 'Wird nicht geprüft', 'Die Regel prüft Wände, Decken, Träger, Stützen, Türen, Fenster, Dächer, Treppen, Geländer, Gründungen, Stäbe, Platten, Bekleidungen, Rohre und Kanäle. Für andere Klassen nehmen Sie eine IDS-Datei'],
      ]],
      tryIt: ['Prüfen Sie es selbst nach', [
        '[Öffnen Sie unsere Stahlhalle](hallOpen) und wählen Sie das Profil ISO 19650, dann „Validieren“. Die Liste muss 158 Elemente ohne Code zeigen: 104 IfcMember, 18 IfcBeam, 18 IfcColumn und 18 IfcPlate. Sie können die [Datei auch herunterladen](hall) und in einem anderen Programm testen.',
        '[Öffnen Sie unser Hotel](hotelOpen) (5,2 MB) und laden Sie [diese IDS-Datei](ids). Die 274 Wände bestehen, die 54 Möbel nicht. Die Datei verlangt unser eigenes System: Ersetzen Sie den Namen durch den Ihres Projekts, genau so geschrieben wie in Ihrem IFC.',
      ]],
    },
    fr: {
      steps: ['Comment vérifier, étape par étape', [
        ['Ouvrez le fichier', 'Déposez le .ifc sur la page. Le contrôle se fait dans votre navigateur.'],
        ['Activez le contrôle', 'Dans le panneau de validation, choisissez le profil « Conformité ISO 19650 » et cliquez sur « Valider ». Avec les règles par défaut, les codes manquants ne sont pas signalés.'],
        ['Lisez la liste', 'Chaque élément sans code a sa ligne. Cliquez pour le voir en 3D, ou exportez la liste en BCF ou en CSV.'],
      ]],
      table: ['Ce qui compte comme classé', 'Nous avons écrit le même code à trois endroits d’un petit fichier et lancé le contrôle à chaque fois.', ['Où se trouve le code', 'Résultat', 'Pourquoi'], [
        ['Sur l’élément', 'Classé', 'L’élément est relié à un IfcClassificationReference'],
        ['Sur son type', 'Classé', 'L’élément prend le code de son type'],
        ['Seulement dans une propriété', 'Listé comme manquant', 'Un texte dans un jeu de propriétés n’est pas une classification en IFC'],
        ['Sur une classe hors du contrôle, comme IfcFurniture ou IfcCurtainWall', 'Non examiné', 'La règle examine murs, dalles, poutres, poteaux, portes, fenêtres, toits, escaliers, garde-corps, fondations, profilés, plaques, revêtements, tuyaux et gaines. Pour les autres classes, utilisez un fichier IDS'],
      ]],
      tryIt: ['Vérifiez par vous-même', [
        '[Ouvrez notre halle en acier](hallOpen) et choisissez le profil ISO 19650, puis cliquez sur « Valider ». La liste doit montrer 158 éléments sans code : 104 IfcMember, 18 IfcBeam, 18 IfcColumn et 18 IfcPlate. Vous pouvez aussi [télécharger le fichier](hall) et l’essayer dans un autre logiciel.',
        '[Ouvrez notre hôtel](hotelOpen) (5,2 Mo) et chargez [ce fichier IDS](ids). Les 274 murs passent et les 54 meubles échouent. Le fichier demande notre système interne : remplacez ce nom par celui de votre projet, écrit exactement comme dans votre IFC.',
      ]],
    },
    pt: {
      steps: ['Como verificar, passo a passo', [
        ['Abra o ficheiro', 'Arraste o .ifc para a página. A verificação corre no seu navegador.'],
        ['Ative a verificação', 'No painel de validação, escolha o perfil «Conformidade ISO 19650» e clique em «Validar». Com as regras predefinidas, os códigos em falta não são assinalados.'],
        ['Leia a lista', 'Cada elemento sem código tem a sua linha. Clique para o ver em 3D ou exporte a lista em BCF ou CSV.'],
      ]],
      table: ['O que conta como classificado', 'Escrevemos o mesmo código em três sítios de um ficheiro pequeno e fizemos a verificação de cada vez.', ['Onde está o código', 'Resultado', 'Porquê'], [
        ['No elemento', 'Classificado', 'O elemento está ligado a um IfcClassificationReference'],
        ['No seu tipo', 'Classificado', 'O elemento recebe o código do seu tipo'],
        ['Só numa propriedade', 'Aparece na lista', 'Um texto num conjunto de propriedades não é uma classificação em IFC'],
        ['Numa classe fora da regra, como IfcFurniture ou IfcCurtainWall', 'Não é analisada', 'A regra analisa paredes, lajes, vigas, pilares, portas, janelas, coberturas, escadas, guardas, fundações, perfis, chapas, revestimentos, tubos e condutas. Para outras classes, use um ficheiro IDS'],
      ]],
      tryIt: ['Verifique você mesmo', [
        '[Abra o nosso pavilhão de aço](hallOpen), escolha o perfil ISO 19650 e clique em «Validar». A lista deve mostrar 158 elementos sem código: 104 IfcMember, 18 IfcBeam, 18 IfcColumn e 18 IfcPlate. Também pode [descarregar o ficheiro](hall) e testá-lo noutro programa.',
        '[Abra o nosso hotel](hotelOpen) (5,2 MB) e carregue [este ficheiro IDS](ids). As 274 paredes passam e os 54 móveis falham. O ficheiro pede o nosso sistema interno: troque esse nome pelo do seu projeto, escrito tal como no seu IFC.',
      ]],
    },
    it: {
      steps: ['Come verificarla, passo dopo passo', [
        ['Apri il file', 'Trascina il .ifc nella pagina. Il controllo gira nel tuo browser.'],
        ['Attiva il controllo', 'Nel pannello di validazione scegli il profilo «Conformità ISO 19650» e premi «Valida». Con le regole predefinite i codici mancanti non vengono segnalati.'],
        ['Leggi l’elenco', 'Ogni elemento senza codice ha la sua riga. Fai clic per vederlo in 3D, o esporta l’elenco in BCF o CSV.'],
      ]],
      table: ['Che cosa conta come classificato', 'Abbiamo scritto lo stesso codice in tre punti di un piccolo file e lanciato il controllo ogni volta.', ['Dove si trova il codice', 'Risultato', 'Perché'], [
        ['Sull’elemento', 'Classificato', 'L’elemento è collegato a un IfcClassificationReference'],
        ['Sul suo tipo', 'Classificato', 'L’elemento prende il codice dal suo tipo'],
        ['Solo in una proprietà', 'Elencato come mancante', 'Un testo in un set di proprietà non è una classificazione in IFC'],
        ['Su una classe fuori dal controllo, come IfcFurniture o IfcCurtainWall', 'Non esaminato', 'La regola esamina muri, solai, travi, pilastri, porte, finestre, tetti, scale, ringhiere, fondazioni, profili, piastre, rivestimenti, tubi e condotti. Per le altre classi usa un file IDS'],
      ]],
      tryIt: ['Verifica tu stesso', [
        '[Apri il nostro capannone in acciaio](hallOpen), scegli il profilo ISO 19650 e premi «Valida». L’elenco deve mostrare 158 elementi senza codice: 104 IfcMember, 18 IfcBeam, 18 IfcColumn e 18 IfcPlate. Puoi anche [scaricare il file](hall) e provarlo in un altro programma.',
        '[Apri il nostro hotel](hotelOpen) (5,2 MB) e carica [questo file IDS](ids). I 274 muri passano e i 54 arredi no. Il file chiede il nostro sistema interno: sostituisci quel nome con quello del tuo progetto, scritto esattamente come nel tuo IFC.',
      ]],
    },
    ca: {
      steps: ['Com comprovar-la, pas a pas', [
        ['Obre el fitxer', 'Arrossega l’.ifc a la pàgina. La comprovació es fa al teu navegador.'],
        ['Activa la comprovació', 'Al panell de validació, tria el perfil «Compliment ISO 19650» i prem «Valida». Amb les regles per defecte no s’avisa dels codis que falten.'],
        ['Llegeix la llista', 'Cada element sense codi té la seva fila. Fes clic per veure’l en 3D o exporta la llista en BCF o CSV.'],
      ]],
      table: ['Què compta com a classificat', 'Hem escrit el mateix codi en tres llocs d’un fitxer petit i hem passat la comprovació cada vegada.', ['On és el codi', 'Resultat', 'Per què'], [
        ['A l’element', 'Classificat', 'L’element està enllaçat amb un IfcClassificationReference'],
        ['Al seu tipus', 'Classificat', 'L’element pren el codi del seu tipus'],
        ['Només en una propietat', 'Surt a la llista', 'Un text en un conjunt de propietats no és una classificació en IFC'],
        ['En una classe que la regla no mira, com IfcFurniture o IfcCurtainWall', 'No es revisa', 'La regla mira murs, forjats, bigues, pilars, portes, finestres, cobertes, escales, baranes, fonaments, perfils, plaques, revestiments, canonades i conductes. Per a altres classes, fes servir un fitxer IDS'],
      ]],
      tryIt: ['Comprova-ho tu', [
        '[Obre la nostra nau d’acer](hallOpen), tria el perfil ISO 19650 i prem «Valida». La llista ha de mostrar 158 elements sense codi: 104 IfcMember, 18 IfcBeam, 18 IfcColumn i 18 IfcPlate. També pots [descarregar el fitxer](hall) i provar-lo en un altre programa.',
        '[Obre el nostre hotel](hotelOpen) (5,2 MB) i carrega [aquest fitxer IDS](ids). Els 274 murs passen i els 54 mobles fallen. El fitxer demana el nostre sistema intern: canvia aquest nom pel del teu projecte, escrit igual que al teu IFC.',
      ]],
    },
    zh: {
      steps: ['检查步骤', [
        ['打开文件', '把 .ifc 拖到页面上。检查在您的浏览器中运行。'],
        ['开启检查', '在验证面板中选择“ISO 19650 合规”配置文件，然后点击“验证”。使用默认规则时，不会报告缺少的编码。'],
        ['查看列表', '每个没有编码的构件单独一行。点击即可在 3D 中查看，也可以把列表导出为 BCF 或 CSV。'],
      ]],
      table: ['怎样才算已分类', '我们把同一个编码写在一个小文件的三个位置，每次都运行检查。', ['编码的位置', '结果', '原因'], [
        ['写在构件上', '已分类', '构件关联了 IfcClassificationReference'],
        ['写在构件的类型上', '已分类', '构件从类型继承编码'],
        ['只写在属性里', '列为缺失', '在 IFC 中，属性集里的文字不是分类'],
        ['属于检查范围以外的类，例如 IfcFurniture 或 IfcCurtainWall', '不检查', '规则检查墙、板、梁、柱、门、窗、屋顶、楼梯、栏杆、基础、杆件、钢板、饰面、水管和风管。其他类请使用 IDS 文件'],
      ]],
      tryIt: ['自己验证一下', [
        '[打开我们的钢结构厂房](hallOpen)，选择 ISO 19650 配置文件并点击“验证”。列表应显示 158 个没有编码的构件：104 个 IfcMember、18 个 IfcBeam、18 个 IfcColumn 和 18 个 IfcPlate。您也可以[下载该文件](hall)，在其他软件中测试。',
        '[打开我们的酒店模型](hotelOpen)（5.2 MB），再加载[这个 IDS 文件](ids)。274 面墙通过，54 件家具不通过。文件要求的是我们自己的分类体系：请把名称改成您项目使用的体系，写法须与 IFC 中完全一致。',
      ]],
    },
    ja: {
      steps: ['チェックの手順', [
        ['ファイルを開く', '.ifc をページにドロップします。チェックはブラウザ内で行われます。'],
        ['チェックを有効にする', '検証パネルで「ISO 19650 準拠」プロファイルを選び、「検証」を押します。初期設定のルールでは、コードの欠落は報告されません。'],
        ['一覧を読む', 'コードのない要素が1行ずつ並びます。クリックすると3Dで表示され、一覧は BCF や CSV で書き出せます。'],
      ]],
      table: ['「分類済み」になる条件', '小さなファイルの3か所に同じコードを書き、そのつどチェックしました。', ['コードの場所', '結果', '理由'], [
        ['要素そのもの', '分類済み', '要素が IfcClassificationReference とつながっている'],
        ['要素のタイプ', '分類済み', '要素はタイプのコードを引き継ぐ'],
        ['プロパティの中だけ', '欠落として表示', 'プロパティセット内の文字は、IFC では分類にならない'],
        ['IfcFurniture や IfcCurtainWall など、チェック対象外のクラス', '調べない', 'ルールの対象は、壁、スラブ、梁、柱、ドア、窓、屋根、階段、手すり、基礎、部材、プレート、仕上げ、配管、ダクト。ほかのクラスには IDS ファイルを使ってください'],
      ]],
      tryIt: ['自分で確かめる', [
        '[鉄骨の建屋を開き](hallOpen)、ISO 19650 のプロファイルを選び、「検証」を押します。コードのない要素が158件表示されるはずです。内訳は IfcMember 104、IfcBeam 18、IfcColumn 18、IfcPlate 18 です。[ファイルをダウンロード](hall)して、別のソフトで試すこともできます。',
        '[ホテルのモデル](hotelOpen)（5.2 MB）を開き、[この IDS ファイル](ids)を読み込みます。壁274枚は合格し、家具54点は不合格になります。このファイルは当サイト独自の体系を求めています。名前をプロジェクトの体系に、IFC と同じ表記で書き換えてください。',
      ]],
    },
    th: {
      steps: ['วิธีตรวจทีละขั้นตอน', [
        ['เปิดไฟล์', 'ลากไฟล์ .ifc มาวางบนหน้าเว็บ การตรวจทำงานในเบราว์เซอร์ของคุณ'],
        ['เปิดการตรวจ', 'ในแผงตรวจสอบ ให้เลือกโปรไฟล์ “การปฏิบัติตาม ISO 19650” แล้วกด “ตรวจสอบ” กฎเริ่มต้นจะไม่รายงานรหัสที่ขาดหายไป'],
        ['อ่านรายการ', 'องค์ประกอบที่ไม่มีรหัสจะแสดงแยกทีละแถว คลิกเพื่อดูใน 3D หรือส่งออกรายการเป็น BCF หรือ CSV'],
      ]],
      table: ['แบบไหนจึงถือว่าจัดหมวดหมู่แล้ว', 'เราเขียนรหัสเดียวกันไว้สามตำแหน่งในไฟล์ขนาดเล็ก แล้วตรวจทุกครั้ง', ['ตำแหน่งของรหัส', 'ผลลัพธ์', 'เหตุผล'], [
        ['ที่องค์ประกอบ', 'จัดหมวดหมู่แล้ว', 'องค์ประกอบเชื่อมกับ IfcClassificationReference'],
        ['ที่ชนิด (type) ขององค์ประกอบ', 'จัดหมวดหมู่แล้ว', 'องค์ประกอบรับรหัสมาจากชนิดของมัน'],
        ['อยู่ในคุณสมบัติเท่านั้น', 'แสดงว่าขาดหาย', 'ข้อความในชุดคุณสมบัติไม่ใช่การจัดหมวดหมู่ใน IFC'],
        ['คลาสที่อยู่นอกการตรวจ เช่น IfcFurniture หรือ IfcCurtainWall', 'ไม่ได้ตรวจ', 'กฎนี้ตรวจผนัง พื้น คาน เสา ประตู หน้าต่าง หลังคา บันได ราวกันตก ฐานราก ชิ้นส่วนโครงสร้าง แผ่นเหล็ก วัสดุปิดผิว ท่อน้ำ และท่อลม สำหรับคลาสอื่นให้ใช้ไฟล์ IDS'],
      ]],
      tryIt: ['ลองตรวจด้วยตัวเอง', [
        '[เปิดอาคารโครงเหล็กของเรา](hallOpen) แล้วเลือกโปรไฟล์ ISO 19650 และกด “ตรวจสอบ” รายการต้องแสดงองค์ประกอบที่ไม่มีรหัส 158 รายการ ได้แก่ IfcMember 104, IfcBeam 18, IfcColumn 18 และ IfcPlate 18 คุณยัง[ดาวน์โหลดไฟล์](hall)ไปลองในโปรแกรมอื่นได้',
        '[เปิดโมเดลโรงแรมของเรา](hotelOpen) (5.2 MB) แล้วโหลด[ไฟล์ IDS นี้](ids) ผนัง 274 ผืนผ่าน ส่วนเฟอร์นิเจอร์ 54 ชิ้นไม่ผ่าน ไฟล์นี้กำหนดระบบภายในของเราเอง ให้เปลี่ยนชื่อเป็นระบบของโครงการคุณ โดยสะกดให้ตรงกับใน IFC',
      ]],
    },
  },

  editor: {
    en: {
      table: ['What you can and cannot change', 'The editor corrects data. It is not a modelling program.', ['In the IFC', 'Here', 'Good to know'], [
        ['Name, LongName and Description', 'Yes', 'One by one. Duplicate or empty names can be changed together'],
        ['The value of a property that exists', 'Yes', 'It is saved as text. After an edit, a number or a true/false value is text too'],
        ['GlobalId', 'Yes', 'A new valid one is generated. Use it for duplicate or invalid ones only'],
        ['An element that belongs to no storey', 'Yes', 'The check suggests a storey and you confirm it'],
        ['The class of an IfcBuildingElementProxy', 'Yes', 'From the check: you confirm wall, beam, door… for each group'],
        ['Moving an element from one storey to another', 'No', 'Correct it in the program that made the model'],
        ['Adding a new property', 'No', 'Only values already in the file can be changed'],
        ['Geometry', 'No', 'Shapes are not edited'],
      ]],
      tryIt: ['Check what an edit does', [
        '[Open hello-world.ifc](helloOpen), a room with three walls. Select “Hello World Wall 01” and change its name to “North wall”. In Pset_WallCommon, change Reference to “WAL-240-Masonry”. Export the IFC.',
        'Compare the result with the [original file](hello) in a text editor. Of its 161 numbered lines, only #73 (the wall) and #161 (the property) are different. The first lines of the file also change, because they record the program and the date of the export.',
      ]],
    },
    es: {
      table: ['Qué puedes cambiar y qué no', 'El editor corrige datos. No es un programa de modelado.', ['En el IFC', 'Aquí', 'Conviene saber'], [
        ['Name, LongName y Description', 'Sí', 'Uno a uno. Los nombres duplicados o vacíos se pueden cambiar juntos'],
        ['El valor de una propiedad que ya existe', 'Sí', 'Se guarda como texto. Tras editarlo, un número o un valor verdadero/falso también es texto'],
        ['GlobalId', 'Sí', 'Se genera uno nuevo y válido. Úsalo solo con los duplicados o no válidos'],
        ['Un elemento que no está en ninguna planta', 'Sí', 'La comprobación propone una planta y tú la confirmas'],
        ['La clase de un IfcBuildingElementProxy', 'Sí', 'Desde la comprobación: confirmas muro, viga, puerta… para cada grupo'],
        ['Mover un elemento de una planta a otra', 'No', 'Corrígelo en el programa con el que se hizo el modelo'],
        ['Añadir una propiedad nueva', 'No', 'Solo se cambian valores que ya están en el archivo'],
        ['La geometría', 'No', 'Las formas no se editan'],
      ]],
      tryIt: ['Comprueba qué hace un cambio', [
        '[Abre hello-world.ifc](helloOpen), una sala con tres muros. Selecciona «Hello World Wall 01» y cambia su nombre a «North wall». En Pset_WallCommon, cambia Reference a «WAL-240-Masonry». Exporta el IFC.',
        'Compara el resultado con el [archivo original](hello) en un editor de texto. De sus 161 líneas numeradas, solo cambian la #73 (el muro) y la #161 (la propiedad). También cambian las primeras líneas del archivo, porque anotan el programa y la fecha de la exportación.',
      ]],
    },
    de: {
      table: ['Was Sie ändern können und was nicht', 'Der Editor korrigiert Daten. Er ist kein Modellierprogramm.', ['Im IFC', 'Hier', 'Gut zu wissen'], [
        ['Name, LongName und Description', 'Ja', 'Einzeln. Doppelte oder leere Namen lassen sich gemeinsam ändern'],
        ['Der Wert einer vorhandenen Eigenschaft', 'Ja', 'Er wird als Text gespeichert. Nach dem Ändern ist auch eine Zahl oder ein Wahr/Falsch-Wert Text'],
        ['GlobalId', 'Ja', 'Es wird eine neue, gültige erzeugt. Nur für doppelte oder ungültige verwenden'],
        ['Ein Element, das zu keinem Geschoss gehört', 'Ja', 'Die Prüfung schlägt ein Geschoss vor, Sie bestätigen es'],
        ['Die Klasse eines IfcBuildingElementProxy', 'Ja', 'Aus der Prüfung heraus: Sie bestätigen Wand, Träger, Tür… für jede Gruppe'],
        ['Ein Element in ein anderes Geschoss verschieben', 'Nein', 'Korrigieren Sie das im Programm, mit dem das Modell erstellt wurde'],
        ['Eine neue Eigenschaft hinzufügen', 'Nein', 'Nur Werte, die schon in der Datei stehen, lassen sich ändern'],
        ['Geometrie', 'Nein', 'Formen werden nicht bearbeitet'],
      ]],
      tryIt: ['Sehen Sie nach, was eine Änderung bewirkt', [
        '[Öffnen Sie hello-world.ifc](helloOpen), einen Raum mit drei Wänden. Wählen Sie „Hello World Wall 01“ und ändern Sie den Namen in „North wall“. Ändern Sie in Pset_WallCommon den Wert Reference in „WAL-240-Masonry“. Exportieren Sie das IFC.',
        'Vergleichen Sie das Ergebnis im Texteditor mit der [Originaldatei](hello). Von ihren 161 nummerierten Zeilen sind nur #73 (die Wand) und #161 (die Eigenschaft) anders. Auch die ersten Zeilen der Datei ändern sich, denn dort stehen Programm und Datum des Exports.',
      ]],
    },
    fr: {
      table: ['Ce que vous pouvez modifier, et ce que vous ne pouvez pas', 'L’éditeur corrige des données. Ce n’est pas un logiciel de modélisation.', ['Dans l’IFC', 'Ici', 'Bon à savoir'], [
        ['Name, LongName et Description', 'Oui', 'Un par un. Les noms en double ou vides peuvent être changés ensemble'],
        ['La valeur d’une propriété existante', 'Oui', 'Elle est enregistrée comme texte. Après modification, un nombre ou une valeur vrai/faux est aussi du texte'],
        ['GlobalId', 'Oui', 'Un nouvel identifiant valide est créé. À réserver aux doublons et aux identifiants non valides'],
        ['Un élément qui n’appartient à aucun étage', 'Oui', 'Le contrôle propose un étage et vous le confirmez'],
        ['La classe d’un IfcBuildingElementProxy', 'Oui', 'Depuis le contrôle : vous confirmez mur, poutre, porte… pour chaque groupe'],
        ['Déplacer un élément d’un étage à un autre', 'Non', 'Corrigez-le dans le logiciel qui a créé la maquette'],
        ['Ajouter une nouvelle propriété', 'Non', 'Seules les valeurs déjà présentes dans le fichier peuvent être modifiées'],
        ['La géométrie', 'Non', 'Les formes ne sont pas modifiées'],
      ]],
      tryIt: ['Vérifiez l’effet d’une modification', [
        '[Ouvrez hello-world.ifc](helloOpen), une pièce avec trois murs. Sélectionnez « Hello World Wall 01 » et changez son nom en « North wall ». Dans Pset_WallCommon, changez Reference en « WAL-240-Masonry ». Exportez l’IFC.',
        'Comparez le résultat avec le [fichier d’origine](hello) dans un éditeur de texte. Sur ses 161 lignes numérotées, seules #73 (le mur) et #161 (la propriété) sont différentes. Les premières lignes du fichier changent aussi, car elles notent le logiciel et la date de l’export.',
      ]],
    },
    pt: {
      table: ['O que pode e o que não pode alterar', 'O editor corrige dados. Não é um programa de modelação.', ['No IFC', 'Aqui', 'Convém saber'], [
        ['Name, LongName e Description', 'Sim', 'Um a um. Os nomes duplicados ou vazios podem ser alterados em conjunto'],
        ['O valor de uma propriedade existente', 'Sim', 'É guardado como texto. Depois de editado, um número ou um valor verdadeiro/falso também é texto'],
        ['GlobalId', 'Sim', 'É gerado um novo e válido. Use-o só com os duplicados ou inválidos'],
        ['Um elemento que não pertence a nenhum piso', 'Sim', 'A verificação sugere um piso e você confirma'],
        ['A classe de um IfcBuildingElementProxy', 'Sim', 'A partir da verificação: confirma parede, viga, porta… para cada grupo'],
        ['Mover um elemento de um piso para outro', 'Não', 'Corrija no programa em que o modelo foi feito'],
        ['Adicionar uma propriedade nova', 'Não', 'Só se alteram valores que já estão no ficheiro'],
        ['A geometria', 'Não', 'As formas não são editadas'],
      ]],
      tryIt: ['Veja o que uma alteração faz', [
        '[Abra hello-world.ifc](helloOpen), uma sala com três paredes. Selecione «Hello World Wall 01» e mude o nome para «North wall». Em Pset_WallCommon, mude Reference para «WAL-240-Masonry». Exporte o IFC.',
        'Compare o resultado com o [ficheiro original](hello) num editor de texto. Das suas 161 linhas numeradas, só a #73 (a parede) e a #161 (a propriedade) são diferentes. As primeiras linhas do ficheiro também mudam, porque registam o programa e a data da exportação.',
      ]],
    },
    it: {
      table: ['Che cosa puoi modificare e che cosa no', 'L’editor corregge i dati. Non è un programma di modellazione.', ['Nell’IFC', 'Qui', 'Buono a sapersi'], [
        ['Name, LongName e Description', 'Sì', 'Uno alla volta. I nomi duplicati o vuoti si possono cambiare insieme'],
        ['Il valore di una proprietà esistente', 'Sì', 'Viene salvato come testo. Dopo la modifica, anche un numero o un valore vero/falso è testo'],
        ['GlobalId', 'Sì', 'Ne viene generato uno nuovo e valido. Usalo solo per quelli duplicati o non validi'],
        ['Un elemento che non appartiene a nessun piano', 'Sì', 'Il controllo propone un piano e tu lo confermi'],
        ['La classe di un IfcBuildingElementProxy', 'Sì', 'Dal controllo: confermi muro, trave, porta… per ogni gruppo'],
        ['Spostare un elemento da un piano a un altro', 'No', 'Correggilo nel programma con cui è stato fatto il modello'],
        ['Aggiungere una nuova proprietà', 'No', 'Si modificano solo i valori già presenti nel file'],
        ['La geometria', 'No', 'Le forme non si modificano'],
      ]],
      tryIt: ['Controlla che cosa fa una modifica', [
        '[Apri hello-world.ifc](helloOpen), una stanza con tre muri. Seleziona «Hello World Wall 01» e cambia il nome in «North wall». In Pset_WallCommon cambia Reference in «WAL-240-Masonry». Esporta l’IFC.',
        'Confronta il risultato con il [file originale](hello) in un editor di testo. Delle sue 161 righe numerate, solo #73 (il muro) e #161 (la proprietà) sono diverse. Cambiano anche le prime righe del file, perché riportano il programma e la data dell’esportazione.',
      ]],
    },
    ca: {
      table: ['Què pots canviar i què no', 'L’editor corregeix dades. No és un programa de modelatge.', ['A l’IFC', 'Aquí', 'Cal saber'], [
        ['Name, LongName i Description', 'Sí', 'Un per un. Els noms duplicats o buits es poden canviar junts'],
        ['El valor d’una propietat que ja existeix', 'Sí', 'Es desa com a text. Després d’editar-lo, un número o un valor cert/fals també és text'],
        ['GlobalId', 'Sí', 'Se’n genera un de nou i vàlid. Fes-ho servir només amb els duplicats o no vàlids'],
        ['Un element que no és a cap planta', 'Sí', 'La comprovació proposa una planta i tu la confirmes'],
        ['La classe d’un IfcBuildingElementProxy', 'Sí', 'Des de la comprovació: confirmes mur, biga, porta… per a cada grup'],
        ['Moure un element d’una planta a una altra', 'No', 'Corregeix-ho al programa amb què es va fer el model'],
        ['Afegir una propietat nova', 'No', 'Només es canvien valors que ja són al fitxer'],
        ['La geometria', 'No', 'Les formes no s’editen'],
      ]],
      tryIt: ['Comprova què fa un canvi', [
        '[Obre hello-world.ifc](helloOpen), una sala amb tres murs. Selecciona «Hello World Wall 01» i canvia-li el nom a «North wall». A Pset_WallCommon, canvia Reference a «WAL-240-Masonry». Exporta l’IFC.',
        'Compara el resultat amb el [fitxer original](hello) en un editor de text. De les seves 161 línies numerades, només canvien la #73 (el mur) i la #161 (la propietat). També canvien les primeres línies del fitxer, perquè hi consten el programa i la data de l’exportació.',
      ]],
    },
    zh: {
      table: ['哪些可以改，哪些不能改', '编辑器用于修正数据，不是建模软件。', ['IFC 中的内容', '是否可改', '说明'], [
        ['Name、LongName 和 Description', '可以', '逐个修改。重复或为空的名称可以批量修改'],
        ['已有属性的值', '可以', '以文本形式保存。修改后，数字或真/假值也会变成文本'],
        ['GlobalId', '可以', '会生成新的有效标识。只用于重复或无效的 GlobalId'],
        ['不属于任何楼层的构件', '可以', '检查会建议一个楼层，由您确认'],
        ['IfcBuildingElementProxy 的类', '可以', '从检查结果进入：为每组确认墙、梁、门等类别'],
        ['把构件从一个楼层移到另一个楼层', '不可以', '请在创建模型的软件中修正'],
        ['添加新属性', '不可以', '只能修改文件中已有的值'],
        ['几何形状', '不可以', '不编辑形状'],
      ]],
      tryIt: ['看看一次修改改变了什么', [
        '[打开 hello-world.ifc](helloOpen)，这是一个有三面墙的房间。选择“Hello World Wall 01”，把名称改为“North wall”。在 Pset_WallCommon 中，把 Reference 改为“WAL-240-Masonry”。然后导出 IFC。',
        '用文本编辑器把结果与[原始文件](hello)对比。在 161 个带编号的行中，只有 #73（墙）和 #161（属性）不同。文件开头几行也会变化，因为那里记录了导出所用的软件和日期。',
      ]],
    },
    ja: {
      table: ['変更できるもの、できないもの', 'このエディタはデータを直すためのもので、モデリングソフトではありません。', ['IFC の内容', 'ここで', '知っておきたいこと'], [
        ['Name、LongName、Description', '可', '1件ずつ変更します。重複した名前や空の名前はまとめて変更できます'],
        ['既存プロパティの値', '可', '文字列として保存されます。編集後は、数値や真偽値も文字列になります'],
        ['GlobalId', '可', '有効な値を新しく生成します。重複や不正なものだけに使ってください'],
        ['どの階にも属さない要素', '可', 'チェックが階を提案し、確認すると反映されます'],
        ['IfcBuildingElementProxy のクラス', '可', 'チェック結果から、グループごとに壁、梁、ドアなどを確認します'],
        ['要素を別の階へ移す', '不可', 'モデルを作ったソフトで直してください'],
        ['新しいプロパティの追加', '不可', '変更できるのは、ファイルにすでにある値だけです'],
        ['形状', '不可', '形は編集しません'],
      ]],
      tryIt: ['編集で何が変わるか確かめる', [
        '[hello-world.ifc を開きます](helloOpen)。壁が3枚ある部屋です。「Hello World Wall 01」を選び、名前を「North wall」に変えます。Pset_WallCommon の Reference を「WAL-240-Masonry」に変え、IFC を書き出します。',
        '結果と[元のファイル](hello)をテキストエディタで比べます。番号付きの161行のうち、違うのは #73（壁）と #161（プロパティ）だけです。書き出したソフトと日付を記録するため、ファイル冒頭の数行も変わります。',
      ]],
    },
    th: {
      table: ['อะไรแก้ได้ อะไรแก้ไม่ได้', 'เครื่องมือนี้ใช้แก้ข้อมูล ไม่ใช่โปรแกรมสร้างโมเดล', ['ใน IFC', 'ที่นี่', 'ควรรู้'], [
        ['Name, LongName และ Description', 'ได้', 'แก้ทีละรายการ ส่วนชื่อที่ซ้ำหรือว่างแก้พร้อมกันได้'],
        ['ค่าของคุณสมบัติที่มีอยู่แล้ว', 'ได้', 'บันทึกเป็นข้อความ หลังแก้แล้ว ตัวเลขหรือค่าจริง/เท็จก็จะเป็นข้อความด้วย'],
        ['GlobalId', 'ได้', 'ระบบสร้างค่าใหม่ที่ถูกต้องให้ ใช้เฉพาะกับค่าที่ซ้ำหรือไม่ถูกต้อง'],
        ['องค์ประกอบที่ไม่อยู่ในชั้นใด', 'ได้', 'การตรวจจะเสนอชั้นให้ แล้วคุณเป็นผู้ยืนยัน'],
        ['คลาสของ IfcBuildingElementProxy', 'ได้', 'ทำจากผลการตรวจ โดยยืนยันว่าแต่ละกลุ่มเป็นผนัง คาน ประตู ฯลฯ'],
        ['ย้ายองค์ประกอบจากชั้นหนึ่งไปอีกชั้น', 'ไม่ได้', 'ให้แก้ในโปรแกรมที่ใช้สร้างโมเดล'],
        ['เพิ่มคุณสมบัติใหม่', 'ไม่ได้', 'แก้ได้เฉพาะค่าที่มีอยู่ในไฟล์แล้ว'],
        ['รูปทรงเรขาคณิต', 'ไม่ได้', 'ไม่แก้ไขรูปทรง'],
      ]],
      tryIt: ['ดูว่าการแก้ไขเปลี่ยนอะไรบ้าง', [
        '[เปิด hello-world.ifc](helloOpen) ซึ่งเป็นห้องที่มีผนังสามผืน เลือก “Hello World Wall 01” แล้วเปลี่ยนชื่อเป็น “North wall” ใน Pset_WallCommon เปลี่ยน Reference เป็น “WAL-240-Masonry” แล้วส่งออก IFC',
        'เปรียบเทียบผลลัพธ์กับ[ไฟล์ต้นฉบับ](hello)ในโปรแกรมแก้ไขข้อความ จาก 161 บรรทัดที่มีหมายเลข มีเพียง #73 (ผนัง) และ #161 (คุณสมบัติ) ที่ต่างไป บรรทัดแรก ๆ ของไฟล์ก็เปลี่ยนด้วย เพราะบันทึกโปรแกรมและวันที่ส่งออกไว้',
      ]],
    },
  },
}
