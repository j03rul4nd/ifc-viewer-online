// The sample IFC files offered at /ifc-sample-files/, and what each is for.
// All of them are ours (built by scripts/blender/ and scripts/steel-demo/) and
// covered by the repository's MIT licence. Size, schema, storeys and counts are
// NOT written here: generate-organic-pages.ts reads them from the files.
export const PAGE_LANGS = ['en', 'es', 'de', 'fr'] as const
export type PageLang = (typeof PAGE_LANGS)[number]
type T = Record<PageLang, string>
export interface Sample { file: string; thumb: string; name: T; use: T }

export const SAMPLES: Sample[] = [
  { file: 'hello-world.ifc', thumb: 'sample-hello',
    name: { en: 'Hello World', es: 'Hola mundo', de: 'Hallo Welt', fr: 'Hello World' },
    use: {
      en: 'The smallest one. Read it in a text editor, or use it for the first test of a parser.',
      es: 'El más pequeño. Ábrelo en un editor de texto para leerlo, o úsalo en la primera prueba de un parser.',
      de: 'Die kleinste Datei. Zum Lesen im Texteditor oder für den ersten Test eines Parsers.',
      fr: 'Le plus petit. À lire dans un éditeur de texte, ou pour le premier test d’un parseur.' } },
  { file: 'japanese-temple.ifc', thumb: 'sample-temple',
    name: { en: 'Japanese temple', es: 'Templo japonés', de: 'Japanischer Tempel', fr: 'Temple japonais' },
    use: {
      en: 'Classifications, materials and quantities in a small file. Good for testing property and takeoff tools.',
      es: 'Clasificaciones, materiales y mediciones en un archivo pequeño. Sirve para probar propiedades y mediciones.',
      de: 'Klassifikationen, Materialien und Mengen in einer kleinen Datei. Gut zum Testen von Eigenschaften und Mengenermittlung.',
      fr: 'Classifications, matériaux et quantités dans un petit fichier. Utile pour tester les propriétés et les métrés.' } },
  { file: 'steel-hall.ifc', thumb: 'sample-steel-hall',
    name: { en: 'Steel hall', es: 'Nave de acero', de: 'Stahlhalle', fr: 'Halle en acier' },
    use: {
      en: 'Assemblies, steel profiles, bolts and weights. For steel takeoff and structural tools.',
      es: 'Conjuntos, perfiles de acero, tornillos y pesos. Para mediciones de acero y herramientas de estructuras.',
      de: 'Baugruppen, Stahlprofile, Schrauben und Gewichte. Für Stahlauszüge und Tragwerkssoftware.',
      fr: 'Assemblages, profilés, boulons et poids. Pour les métrés d’acier et les outils de structure.' } },
  { file: 'office-it-equipment.ifc', thumb: 'sample-office-it',
    name: { en: 'Office with IT equipment', es: 'Oficina con equipos informáticos', de: 'Büro mit IT-Ausstattung', fr: 'Bureau avec équipements informatiques' },
    use: {
      en: 'Rooms, access points, server racks and sensors as IFC elements. For facility management and digital twins.',
      es: 'Salas, puntos de acceso, racks y sensores como elementos IFC. Para mantenimiento y gemelos digitales.',
      de: 'Räume, Access Points, Serverschränke und Sensoren als IFC-Elemente. Für Facility Management und digitale Zwillinge.',
      fr: 'Pièces, points d’accès, baies et capteurs en éléments IFC. Pour l’exploitation et les jumeaux numériques.' } },
  { file: 'BCN-IVO-ZZ-XX-M3-A-0001.ifc', thumb: 'sample-pavilion-a',
    name: { en: 'Pavilion: architecture', es: 'Pabellón: arquitectura', de: 'Pavillon: Architektur', fr: 'Pavillon : architecture' },
    use: {
      en: 'First of three files of one building. Load the three together to test federation.',
      es: 'El primero de tres archivos del mismo edificio. Carga los tres juntos para probar la federación.',
      de: 'Die erste von drei Dateien eines Gebäudes. Laden Sie alle drei zusammen, um die Koordination zu testen.',
      fr: 'Le premier de trois fichiers d’un même bâtiment. Chargez les trois ensemble pour tester la fédération.' } },
  { file: 'BCN-IVO-ZZ-XX-M3-S-0001.ifc', thumb: 'sample-pavilion-s',
    name: { en: 'Pavilion: structure', es: 'Pabellón: estructura', de: 'Pavillon: Tragwerk', fr: 'Pavillon : structure' },
    use: {
      en: 'The structure of the same pavilion, in the same coordinates.',
      es: 'La estructura del mismo pabellón, en las mismas coordenadas.',
      de: 'Das Tragwerk desselben Pavillons in denselben Koordinaten.',
      fr: 'La structure du même pavillon, dans les mêmes coordonnées.' } },
  { file: 'BCN-IVO-ZZ-XX-M3-M-0001.ifc', thumb: 'sample-pavilion-m',
    name: { en: 'Pavilion: services (MEP)', es: 'Pabellón: instalaciones', de: 'Pavillon: Haustechnik', fr: 'Pavillon : réseaux (CVC)' },
    use: {
      en: 'The services of the same pavilion. Use it with the structure for clash tests.',
      es: 'Las instalaciones del mismo pabellón. Úsalo con la estructura para probar colisiones.',
      de: 'Die Haustechnik desselben Pavillons. Zusammen mit dem Tragwerk für Kollisionsprüfungen.',
      fr: 'Les réseaux du même pavillon. À charger avec la structure pour tester les conflits.' } },
  { file: 'BCN-IVO-ZZ-XX-M3-A-0001-revised.ifc', thumb: 'sample-pavilion-rev',
    name: { en: 'Pavilion: architecture, next revision', es: 'Pabellón: arquitectura, revisión siguiente', de: 'Pavillon: Architektur, nächster Stand', fr: 'Pavillon : architecture, révision suivante' },
    use: {
      en: 'The architecture file with one wall moved and one added. Compare both to test a revision tool.',
      es: 'El archivo de arquitectura con un muro movido y otro añadido. Compara los dos para probar un comparador de versiones.',
      de: 'Die Architekturdatei mit einer verschobenen und einer neuen Wand. Vergleichen Sie beide, um einen Versionsvergleich zu testen.',
      fr: 'Le fichier d’architecture avec un mur déplacé et un mur ajouté. Comparez les deux pour tester un outil de révision.' } },
  { file: 'park-pavilion-georeferenced.ifc', thumb: 'sample-park',
    name: { en: 'Georeferenced park pavilion', es: 'Pabellón georreferenciado', de: 'Georeferenzierter Parkpavillon', fr: 'Pavillon géoréférencé' },
    use: {
      en: 'Has IfcMapConversion and IfcProjectedCRS. For testing coordinates and maps.',
      es: 'Lleva IfcMapConversion e IfcProjectedCRS. Para probar coordenadas y mapas.',
      de: 'Enthält IfcMapConversion und IfcProjectedCRS. Zum Testen von Koordinaten und Karten.',
      fr: 'Contient IfcMapConversion et IfcProjectedCRS. Pour tester coordonnées et cartes.' } },
  { file: 'residential-tower.ifc', thumb: 'sample-tower',
    name: { en: 'Tower with 18 storeys', es: 'Torre de 18 niveles', de: 'Turm mit 18 Geschossen', fr: 'Tour de 18 niveaux' },
    use: {
      en: 'The largest file here: frame, envelope and core. For testing speed, trees and filters by storey.',
      es: 'El archivo más grande de la lista: estructura, fachada y núcleo. Para probar velocidad, árbol y filtros por planta.',
      de: 'Die größte Datei hier: Tragwerk, Hülle und Kern. Zum Testen von Tempo, Baumstruktur und Geschossfiltern.',
      fr: 'Le plus gros fichier de la liste : ossature, enveloppe et noyau. Pour tester la vitesse, l’arbre et les filtres par étage.' } },
]

/**
 * Files with one known fault each, built by scripts/samples/build-fault-samples.mjs
 * and explained in the blog. Kept apart: they are not models to start from.
 */
export const FAULTS: { file: string; post: string; expect: T }[] = [
  { file: 'fault-no-geometry.ifc', post: 'ifc-file-opens-empty', expect: {
    en: 'No element has a shape: full tree, empty view, Health Score 40', es: 'Ningún elemento tiene forma: árbol lleno, vista vacía, Health Score de 40', de: 'Kein Element hat eine Form: voller Baum, leere Ansicht, Health Score 40', fr: 'Aucun élément n’a de forme : arbre complet, vue vide, Health Score de 40' } },
  { file: 'fault-only-spaces.ifc', post: 'ifc-file-opens-empty', expect: {
    en: 'Only three rooms have a shape: empty until you show the spaces, Health Score 40', es: 'Solo tres salas tienen forma: vacío hasta que muestras los espacios, Health Score de 40', de: 'Nur drei Räume haben eine Form: leer, bis Sie die Räume einblenden, Health Score 40', fr: 'Seules trois pièces ont une forme : vide tant que les espaces sont masqués, Health Score de 40' } },
  { file: 'fault-stray-element.ifc', post: 'ifc-file-opens-empty', expect: {
    en: 'One door is 50 km away: the building is too small to see', es: 'Una puerta está a 50 km: el edificio queda demasiado pequeño para verlo', de: 'Eine Tür liegt 50 km entfernt: Das Gebäude ist zu klein, um es zu sehen', fr: 'Une porte est à 50 km : le bâtiment est trop petit pour être vu' } },
  { file: 'fault-far-from-origin.ifc', post: 'ifc-file-opens-empty', expect: {
    en: 'Modelled in map coordinates, without IfcMapConversion', es: 'Modelado en coordenadas de mapa, sin IfcMapConversion', de: 'In Kartenkoordinaten modelliert, ohne IfcMapConversion', fr: 'Modélisé en coordonnées cartographiques, sans IfcMapConversion' } },
  { file: 'fault-cut-short.ifc', post: 'ifc-file-opens-empty', expect: {
    en: 'The last 40% is missing: it must not open', es: 'Falta el último 40 %: no debe abrirse', de: 'Die letzten 40 % fehlen: Die Datei darf sich nicht öffnen lassen', fr: 'Les derniers 40 % manquent : il ne doit pas s’ouvrir' } },
  { file: 'fault-wrong-storey.ifc', post: 'ifc-elements-wrong-storey', expect: {
    en: 'Six elements of Level 02 are listed under Level 01', es: 'Seis elementos de Level 02 figuran en Level 01', de: 'Sechs Elemente von Level 02 stehen unter Level 01', fr: 'Six éléments de Level 02 sont classés sous Level 01' } },
  { file: 'fault-steel-no-weight.ifc', post: 'tekla-ifc-weight-missing', expect: {
    en: 'The steel hall without a single weight', es: 'La nave de acero sin ningún peso', de: 'Die Stahlhalle ohne ein einziges Gewicht', fr: 'La halle en acier sans aucun poids' } },
]
export const FAULT_COPY: Record<PageLang, { title: string; sub: string; why: string }> = {
  en: { title: 'Files with one known fault', sub: 'Our own models with a single thing broken. Use them to see how a program reacts, or to compare with a file that gives you trouble.', why: 'Why it happens' },
  es: { title: 'Archivos con un fallo conocido', sub: 'Modelos nuestros con una sola cosa rota. Sirven para ver cómo reacciona un programa o para compararlos con el archivo que te da problemas.', why: 'Por qué pasa' },
  de: { title: 'Dateien mit einem bekannten Fehler', sub: 'Unsere eigenen Modelle, bei denen genau eine Sache falsch ist. So sehen Sie, wie ein Programm reagiert, oder vergleichen mit einer Datei, die Probleme macht.', why: 'Warum das passiert' },
  fr: { title: 'Fichiers avec un défaut connu', sub: 'Nos propres modèles avec un seul élément défaillant. Pour voir comment un logiciel réagit, ou pour comparer avec un fichier qui pose problème.', why: 'Pourquoi cela arrive' },
}

export const SAMPLE_SLUG: T = { en: 'ifc-sample-files', es: 'es/archivos-ifc-de-ejemplo', de: 'de/ifc-beispieldateien', fr: 'fr/fichiers-ifc-exemples' }

/** Other collections, for what ours do not cover. */
export const ELSEWHERE: { url: string; name: string; what: T }[] = [
  { url: 'https://github.com/buildingSMART/Sample-Test-Files', name: 'buildingSMART Sample-Test-Files',
    what: { en: 'The official samples, with IFC 4.3 (IFC4X3) bridges, roads and railways', es: 'Los ejemplos oficiales, con puentes, carreteras y ferrocarril en IFC 4.3 (IFC4X3)', de: 'Die offiziellen Beispiele, mit Brücken, Straßen und Bahn in IFC 4.3 (IFC4X3)', fr: 'Les exemples officiels, avec ponts, routes et voies ferrées en IFC 4.3 (IFC4X3)' } },
  { url: 'https://www.ifcwiki.org/index.php?title=KIT_IFC_Examples', name: 'KIT IFC Examples',
    what: { en: 'Houses and an office from the Karlsruhe Institute of Technology, including the FZK house', es: 'Casas y una oficina del Instituto Tecnológico de Karlsruhe, incluida la casa FZK', de: 'Häuser und ein Bürogebäude des Karlsruher Instituts für Technologie, darunter das FZK-Haus', fr: 'Des maisons et un immeuble de bureaux de l’Institut de technologie de Karlsruhe, dont la maison FZK' } },
  { url: 'https://github.com/youshengCode/IfcSampleFiles', name: 'youshengCode/IfcSampleFiles',
    what: { en: 'Files exported from Revit: architecture, structure and MEP', es: 'Archivos exportados de Revit: arquitectura, estructura e instalaciones', de: 'Aus Revit exportierte Dateien: Architektur, Tragwerk und Haustechnik', fr: 'Fichiers exportés de Revit : architecture, structure et réseaux' } },
  { url: 'https://www.steptools.com/docs/stpfiles/ifc/', name: 'STEP Tools',
    what: { en: 'A mixed list with IFC2x3 and IFC4 files', es: 'Una lista mixta con archivos IFC2x3 e IFC4', de: 'Eine gemischte Liste mit IFC2x3- und IFC4-Dateien', fr: 'Une liste mixte de fichiers IFC2x3 et IFC4' } },
]

export interface SampleCopy {
  title: string; desc: string; nav: string; badge: string; h1: [string, string]; lead: string; heroAlt: string; heroCap: string
  open: string; download: string; all: string; schema: string; size: string; storeys: string; objects: string; measured: string
  listTitle: string; listSub: string; whichTitle: string; which: [string, string][]; elseTitle: string; elseSub: string
  licTitle: string; lic: string[]; faqTitle: string; faq: [string, string][]; endTitle: string; endBody: string; endCta: string; related: string; home: string; examples: string; format: string; validator: string
}
export const SAMPLE_COPY: Record<PageLang, SampleCopy> = {
  en: {
    title: 'IFC Sample Files: 10 Free IFC Models to Download', nav: 'IFC sample files',
    desc: 'Download ten free IFC4 sample files: houses, steel, MEP, georeferenced and multi-discipline models. See each one in 3D first. No account.',
    badge: 'Free · No account · MIT licence', h1: ['IFC sample files', 'Ten models to download, or to open here first'],
    lead: 'Each file is small, made for one kind of test, and free to use in your own software, course or tutorial. Open it in the browser to see what is inside, then download it.',
    heroAlt: 'Residential tower sample IFC file open in IFC Viewer Online', heroCap: 'The largest sample, a tower with 18 storeys.',
    open: 'Open in 3D', download: 'Download', all: 'Go to the list', schema: 'Schema', size: 'Size', storeys: 'Storeys', objects: 'Objects with geometry', measured: 'Read from the files themselves.',
    listTitle: 'The files', listSub: 'All of them are IFC4. For IFC 4.3, see the larger models further down; for IFC2x3, the other collections.',
    whichTitle: 'Which one do you need?', which: [
      ['You are writing an importer', 'Start with Hello World. When it works, try the tower.'],
      ['You are testing clash detection or federation', 'Load the three pavilion files together.'],
      ['You are testing version comparison', 'Use the architecture file and its next revision.'],
      ['You are testing maps or coordinates', 'Use the georeferenced pavilion.'],
      ['You are teaching what IFC is', 'Open Hello World in a text editor, next to the 3D view.']],
    elseTitle: 'Other places with sample IFC files', elseSub: 'Useful when you need another schema, or a file exported from a commercial program. Check the licence of each one.',
    licTitle: 'Can I use them in my project?', lic: ['Yes. We built these models ourselves and they are published under the MIT licence, so you can use, change and redistribute them, also commercially, if you keep the licence notice.', 'They are reference models, not real projects: do not take dimensions, materials or loads from them.'],
    faqTitle: 'Questions', faq: [
      ['How do I open an IFC file after downloading it?', 'Drop it on IFC Viewer Online. It opens in the browser, without installing anything, and the file is not uploaded.'],
      ['Are these files valid?', 'They open in our viewer. If you want to know what a checker says about one, open it here and look at its Health Score: that is a good way to learn what each rule means.'],
      ['Is there a sample of a very large IFC?', 'Not here: the largest of these files is a few megabytes. For load tests, open several at once or use a file from your own project.']],
    endTitle: 'Have your own IFC?', endBody: 'Open it in the same viewer. It stays on your computer.', endCta: 'Open the viewer', related: 'Related', home: 'Free IFC viewer', examples: 'IFC viewer examples', format: 'What is inside an IFC file', validator: 'IFC validator',
  },
  es: {
    title: 'Archivos IFC de ejemplo: 10 modelos gratis para descargar', nav: 'Archivos IFC de ejemplo',
    desc: 'Descarga gratis diez archivos IFC4 de ejemplo: estructura, instalaciones, acero, georreferenciado y varias disciplinas. Míralos antes en 3D. Sin cuenta.',
    badge: 'Gratis · Sin cuenta · Licencia MIT', h1: ['Archivos IFC de ejemplo', 'Diez modelos para descargar, o para abrir aquí antes'],
    lead: 'Cada archivo es pequeño, sirve para un tipo de prueba y puedes usarlo en tu programa, tu curso o tu tutorial. Ábrelo en el navegador para ver qué lleva dentro y luego descárgalo.',
    heroAlt: 'Archivo IFC de ejemplo de una torre abierto en IFC Viewer Online', heroCap: 'El ejemplo más grande, una torre de 18 niveles.',
    open: 'Abrir en 3D', download: 'Descargar', all: 'Ir a la lista', schema: 'Esquema', size: 'Tamaño', storeys: 'Niveles', objects: 'Objetos con geometría', measured: 'Datos leídos de los propios archivos.',
    listTitle: 'Los archivos', listSub: 'Todos son IFC4. Si buscas IFC 4.3, mira los modelos más grandes, más abajo; para IFC2x3, las otras colecciones.',
    whichTitle: '¿Cuál necesitas?', which: [
      ['Estás programando un importador', 'Empieza por Hola mundo. Cuando funcione, prueba con la torre.'],
      ['Pruebas colisiones o federación', 'Carga juntos los tres archivos del pabellón.'],
      ['Pruebas un comparador de versiones', 'Usa el archivo de arquitectura y su revisión siguiente.'],
      ['Pruebas mapas o coordenadas', 'Usa el pabellón georreferenciado.'],
      ['Explicas en clase qué es un IFC', 'Abre Hola mundo en un editor de texto, al lado de la vista 3D.']],
    elseTitle: 'Otros sitios con archivos IFC de ejemplo', elseSub: 'Te sirven si necesitas otro esquema o un archivo exportado de un programa comercial. Revisa la licencia de cada uno.',
    licTitle: '¿Puedo usarlos en mi proyecto?', lic: ['Sí. Los modelos los hemos hecho nosotros y se publican con licencia MIT: puedes usarlos, cambiarlos y redistribuirlos, también con fines comerciales, si mantienes el aviso de licencia.', 'Son modelos de referencia, no proyectos reales: no saques de ellos medidas, materiales ni cargas.'],
    faqTitle: 'Preguntas', faq: [
      ['¿Cómo abro un archivo IFC después de descargarlo?', 'Suéltalo en IFC Viewer Online. Se abre en el navegador, sin instalar nada, y el archivo no se sube.'],
      ['¿Son archivos válidos?', 'Se abren en nuestro visor. Si quieres saber qué dice un validador de alguno, ábrelo aquí y mira su Health Score: es una buena forma de aprender qué significa cada regla.'],
      ['¿Hay algún ejemplo de un IFC muy grande?', 'Aquí no: el más grande ocupa unos pocos megas. Para pruebas de carga, abre varios a la vez o usa un archivo de tu proyecto.']],
    endTitle: '¿Tienes tu propio IFC?', endBody: 'Ábrelo en el mismo visor. No sale de tu ordenador.', endCta: 'Abrir el visor', related: 'Relacionado', home: 'Visor IFC gratis', examples: 'Ejemplos del visor IFC', format: 'Qué hay dentro de un archivo IFC', validator: 'Validador IFC',
  },
  de: {
    title: 'IFC-Beispieldateien: 10 Modelle kostenlos herunterladen', nav: 'IFC-Beispieldateien',
    desc: 'Zehn IFC4-Beispieldateien kostenlos herunterladen: Tragwerk, Haustechnik, Stahlbau, georeferenziert. Vorher in 3D ansehen. Ohne Konto.',
    badge: 'Kostenlos · Ohne Konto · MIT-Lizenz', h1: ['IFC-Beispieldateien', 'Zehn Modelle zum Herunterladen, vorher hier in 3D'],
    lead: 'Jede Datei ist klein, für eine Art von Test gemacht und frei nutzbar in Ihrer Software, Ihrem Kurs oder Ihrer Anleitung. Öffnen Sie sie im Browser, sehen Sie sich den Inhalt an und laden Sie sie dann herunter.',
    heroAlt: 'IFC-Beispieldatei eines Turms, geöffnet in IFC Viewer Online', heroCap: 'Das größte Beispiel, ein Turm mit 18 Geschossen.',
    open: 'In 3D öffnen', download: 'Herunterladen', all: 'Zur Liste', schema: 'Schema', size: 'Größe', storeys: 'Geschosse', objects: 'Objekte mit Geometrie', measured: 'Aus den Dateien selbst ausgelesen.',
    listTitle: 'Die Dateien', listSub: 'Alle sind IFC4. IFC 4.3 finden Sie bei den größeren Modellen weiter unten, IFC2x3 in den anderen Sammlungen.',
    whichTitle: 'Welche brauchen Sie?', which: [
      ['Sie programmieren einen Import', 'Beginnen Sie mit Hallo Welt. Wenn das klappt, nehmen Sie den Turm.'],
      ['Sie testen Kollisionsprüfung oder Koordination', 'Laden Sie die drei Pavillon-Dateien zusammen.'],
      ['Sie testen einen Versionsvergleich', 'Nehmen Sie die Architekturdatei und ihren nächsten Stand.'],
      ['Sie testen Karten oder Koordinaten', 'Nehmen Sie den georeferenzierten Pavillon.'],
      ['Sie erklären, was IFC ist', 'Öffnen Sie Hallo Welt im Texteditor, neben der 3D-Ansicht.']],
    elseTitle: 'Weitere Quellen für IFC-Beispieldateien', elseSub: 'Hilfreich, wenn Sie ein anderes Schema oder einen Export aus einem kommerziellen Programm brauchen. Prüfen Sie jeweils die Lizenz.',
    licTitle: 'Darf ich sie in meinem Projekt verwenden?', lic: ['Ja. Wir haben die Modelle selbst erstellt und veröffentlichen sie unter der MIT-Lizenz. Sie dürfen sie nutzen, ändern und weitergeben, auch kommerziell, solange der Lizenzhinweis erhalten bleibt.', 'Es sind Referenzmodelle, keine echten Projekte: Übernehmen Sie daraus keine Maße, Materialien oder Lasten.'],
    faqTitle: 'Fragen', faq: [
      ['Wie öffne ich eine IFC-Datei nach dem Herunterladen?', 'Ziehen Sie sie in IFC Viewer Online. Sie öffnet sich im Browser, ohne Installation, und wird nicht hochgeladen.'],
      ['Sind die Dateien gültig?', 'Sie öffnen sich in unserem Viewer. Was eine Prüfung dazu sagt, sehen Sie am Health Score, wenn Sie die Datei hier öffnen. So lernt man gut, was jede Regel bedeutet.'],
      ['Gibt es ein Beispiel für eine sehr große IFC?', 'Hier nicht: Die größte Datei hat nur wenige Megabyte. Öffnen Sie für Lasttests mehrere zugleich oder eine Datei aus Ihrem Projekt.']],
    endTitle: 'Haben Sie eine eigene IFC?', endBody: 'Öffnen Sie sie im selben Viewer. Sie bleibt auf Ihrem Rechner.', endCta: 'Viewer öffnen', related: 'Verwandte Seiten', home: 'Kostenloser IFC Viewer', examples: 'IFC-Viewer-Beispiele', format: 'Was in einer IFC-Datei steckt', validator: 'IFC-Validator',
  },
  fr: {
    title: 'Fichiers IFC exemples : 10 maquettes à télécharger', nav: 'Fichiers IFC exemples',
    desc: 'Téléchargez gratuitement dix fichiers IFC4 : structure, réseaux, acier, géoréférencé, plusieurs disciplines. À voir d’abord en 3D. Sans compte.',
    badge: 'Gratuit · Sans compte · Licence MIT', h1: ['Fichiers IFC exemples', 'Dix maquettes à télécharger, ou à ouvrir d’abord ici'],
    lead: 'Chaque fichier est léger, conçu pour un type de test et libre d’utilisation dans votre logiciel, votre cours ou votre tutoriel. Ouvrez-le dans le navigateur pour voir son contenu, puis téléchargez-le.',
    heroAlt: 'Fichier IFC exemple d’une tour ouvert dans IFC Viewer Online', heroCap: 'Le plus grand exemple, une tour de 18 niveaux.',
    open: 'Ouvrir en 3D', download: 'Télécharger', all: 'Aller à la liste', schema: 'Schéma', size: 'Taille', storeys: 'Niveaux', objects: 'Objets avec géométrie', measured: 'Données lues dans les fichiers eux-mêmes.',
    listTitle: 'Les fichiers', listSub: 'Tous sont en IFC4. Pour IFC 4.3, voyez les maquettes plus grandes, plus bas ; pour IFC2x3, les autres collections.',
    whichTitle: 'Lequel vous faut-il ?', which: [
      ['Vous programmez un import', 'Commencez par Hello World. Quand il passe, essayez la tour.'],
      ['Vous testez les conflits ou la fédération', 'Chargez ensemble les trois fichiers du pavillon.'],
      ['Vous testez une comparaison de versions', 'Prenez le fichier d’architecture et sa révision suivante.'],
      ['Vous testez des cartes ou des coordonnées', 'Prenez le pavillon géoréférencé.'],
      ['Vous expliquez ce qu’est un IFC', 'Ouvrez Hello World dans un éditeur de texte, à côté de la vue 3D.']],
    elseTitle: 'D’autres sources de fichiers IFC', elseSub: 'Utiles s’il vous faut un autre schéma ou un export de logiciel commercial. Vérifiez la licence de chacun.',
    licTitle: 'Puis-je les utiliser dans mon projet ?', lic: ['Oui. Nous avons créé ces maquettes et les publions sous licence MIT : vous pouvez les utiliser, les modifier et les redistribuer, y compris à des fins commerciales, en conservant la mention de licence.', 'Ce sont des maquettes de référence, pas de vrais projets : n’en tirez ni dimensions, ni matériaux, ni charges.'],
    faqTitle: 'Questions', faq: [
      ['Comment ouvrir un fichier IFC après l’avoir téléchargé ?', 'Déposez-le dans IFC Viewer Online. Il s’ouvre dans le navigateur, sans installation, et n’est pas envoyé sur un serveur.'],
      ['Ces fichiers sont-ils valides ?', 'Ils s’ouvrent dans notre visionneuse. Pour savoir ce qu’en dit un contrôle, ouvrez-en un ici et regardez son Health Score : c’est un bon moyen d’apprendre ce que signifie chaque règle.'],
      ['Y a-t-il un exemple de très gros IFC ?', 'Pas ici : le plus gros fait quelques mégaoctets. Pour un test de charge, ouvrez-en plusieurs à la fois ou prenez un fichier de votre projet.']],
    endTitle: 'Vous avez votre propre IFC ?', endBody: 'Ouvrez-le dans la même visionneuse. Il reste sur votre ordinateur.', endCta: 'Ouvrir la visionneuse', related: 'À voir aussi', home: 'Visionneuse IFC gratuite', examples: 'Exemples de la visionneuse IFC', format: 'Ce que contient un fichier IFC', validator: 'Validateur IFC',
  },
}
