// ─── Home page: the viewer at work ────────────────────────────────────────────
// The pictures on the home page are captures of the viewer itself, running in a
// browser tab: three Shanghai towers and the Wukang Mansion on the OpenStreetMap city, and a
// public IFC file from TU Wien. This module is the single place that names them: the
// page, the static <noscript> copy, the JSON-LD and the image sitemap all read
// it, so a picture can never be on the page and missing from what a crawler
// is told.
//
// File names say what the picture shows; the .jpg is the one every search
// engine indexes (it carries the IPTC rights metadata), the .webp files are
// what browsers download.
//
// The comparison quotes only what Solibri and Flinker publish about themselves
// (solibri.com/pricing, flinker.app — read on COMPARED_ON). Re-read both before
// changing a cell, and move the date.

import type { HomeLang } from './home-copy'

export const HOME_IMAGE_DIR = 'images/home/'

export type ShotId = 'validation' | 'ids' | 'properties' | 'aerial' | 'lujiazui' | 'wukang' | 'delivery'

export interface HomeImage {
  /** File name without extension, under HOME_IMAGE_DIR. */
  file: string
  width: number
  height: number
  /** Widths of the .webp renditions, `${file}-${w}.webp`. */
  webp: number[]
  /** The screen was captured once per language: `${file}-${lang}` (English has no suffix). */
  perLang?: true
}

/** The picture in the reader's language, when it has one. */
export function imageIn(img: HomeImage, lang: string): HomeImage {
  return img.perLang && lang !== 'en' ? { ...img, file: `${img.file}-${lang}` } : img
}

export const HERO_IMAGE: HomeImage = {
  file: 'ifc-viewer-online-shanghai-ifc-models-3d-city-map', width: 1920, height: 1080, webp: [1200, 1920],
}
/** The same scene framed for phones. */
export const HERO_MOBILE = { file: 'ifc-viewer-online-shanghai-ifc-models-3d-city-map-mobile-800.webp', width: 800, height: 600 }

export const SHOT_ORDER: ShotId[] = ['lujiazui', 'wukang', 'validation', 'ids', 'properties', 'aerial', 'delivery']

export const SHOT_IMAGES: Record<ShotId, HomeImage> = {
  // All but `lujiazui`, `wukang` and `delivery` show the Vienna apartment building (TU Wien, CC BY 4.0), light theme, at 2x.
  // Duplicate names shown in 3D, validation panel open (1120x690 css).
  validation: { file: 'ifc-validation-issues-highlighted-in-3d', width: 1600, height: 986, webp: [800, 1600] },
  // A terrace door selected, properties panel open (1072x778 css).
  properties: { file: 'ifc-door-properties-apartment-building', width: 1600, height: 1162, webp: [800, 1600] },
  // The same file with the Map panel open (1072x778 css).
  aerial: { file: 'ifc-building-on-3d-openstreetmap-city-map-panel', width: 1600, height: 1162, webp: [800, 1600] },
  // The three Shanghai demo models with the Map panel open (920x680 css).
  lujiazui: { file: 'shanghai-ifc-models-georeferenced-on-3d-city-map-panel', width: 1600, height: 951, webp: [800, 1600] },
  // Wukang Mansion (LOD300 reference IFC, georeferenced) on the OSM city, a wall selected (872x684 css).
  wukang: { file: 'wukang-mansion-ifc-wall-properties-on-3d-city-map', width: 1600, height: 1224, webp: [800, 1600] },
  // The sample "walls declare a fire rating" IDS: 12 of 298 walls fail (1072x575 css).
  ids: { file: 'ifc-ids-check-failing-requirements-in-3d', width: 1600, height: 858, webp: [800, 1600] },
  // The inbox of the delivery-control preview, with sample data (936x502 css).
  delivery: { file: 'ifc-delivery-control-review-queue', width: 1600, height: 858, webp: [800, 1600], perLang: true },
}

/** The IFC delivery control page in each language (mirrors scripts/seo/offer-landings/pages.ts). */
export const DELIVERY_SLUG: Record<HomeLang, string> = {
  en: 'ifc-delivery-control', es: 'es/control-entregas-ifc', de: 'de/ifc-lieferkontrolle', fr: 'fr/controle-livraisons-ifc',
  pt: 'pt/controlo-entregas-ifc', it: 'it/controllo-consegne-ifc', ca: 'ca/control-lliuraments-ifc',
  zh: 'zh/ifc-delivery-control', ja: 'ja/ifc-delivery-control', th: 'th/ifc-delivery-control',
}

/** The scene in the hero picture, as a link that opens it in the viewer. */
export const HERO_SCENE_QUERY =
  '?model=/models/oriental-pearl/SHA-IVO-ORIENTAL-PEARL-A-0001.ifc,/models/swfc/SHA-IVO-SWFC-A-0001.ifc,/models/shanghai-tower/SHA-IVO-SHANGHAI-TOWER-A-0001.ifc&map=terrain,buildings,showcase&look=daylight'

/** The examples landing in each language (mirrors EXAMPLES in scripts/seo/landing-chrome.ts). */
export const EXAMPLES_SLUG: Record<HomeLang, string> = {
  en: 'ifc-viewer-examples', es: 'ejemplos-visor-ifc', de: 'ifc-viewer-beispiele', fr: 'exemples-visionneuse-ifc',
  pt: 'exemplos-visualizador-ifc', it: 'esempi-visualizzatore-ifc', ca: 'exemples-visor-ifc',
  zh: 'ifc-viewer-examples', ja: 'ifc-viewer-examples', th: 'ifc-viewer-examples',
}

/** Path of the examples landing, no leading slash. */
export function examplesPath(lang: HomeLang): string {
  return `${lang === 'en' ? '' : `${lang}/`}${EXAMPLES_SLUG[lang]}/`
}

/** The day the competitors' own pages were read. */
export const COMPARED_ON = '2026-11-10'

export type CompareRow = 'madeFor' | 'start' | 'price' | 'choose'
export const COMPARE_ROWS: CompareRow[] = ['madeFor', 'start', 'price', 'choose']

interface Shot { title: string; body: string; alt: string; cta: string }

export interface ShowcaseCopy {
  heroAlt: string
  heroCaption: string
  heroOpen: string
  label: string
  title: string
  sub: string
  shots: Record<ShotId, Shot>
  /** Under the generated picture kept lower on the page. */
  illustration: string
  compare: {
    label: string
    title: string
    sub: string
    rows: Record<CompareRow, { label: string; us: string; solibri: string; flinker: string }>
    note: string
    more: string
  }
}

export const SHOWCASE_COPY: Record<HomeLang, ShowcaseCopy> = {
  en: {
    heroAlt: 'IFC Viewer Online with three IFC models — Shanghai Tower, Shanghai World Financial Center and Oriental Pearl Tower — on a 3D OpenStreetMap city',
    heroCaption: 'Three IFC files open at once: Shanghai Tower, SWFC and the Oriental Pearl, placed on the OpenStreetMap city by their own georeferencing.',
    heroOpen: 'Open this scene in the viewer',
    label: 'The viewer at work',
    title: 'Real models on real screens',
    sub: 'Captures of the viewer running in a browser tab with our public demo models. Nothing was uploaded to a server.',
    shots: {
      validation: {
        title: 'A verdict in seconds, and where each problem is',
        body: 'This apartment building scores 78 out of 100. The panel ranks what to fix first: 507 duplicate names, 239 missing materials. One click shows each group in 3D.',
        alt: 'IFC validation of an apartment building: 844 issues ranked by rule, with the elements that share a name highlighted in 3D',
        cta: 'Validate an IFC online',
      },
      properties: {
        title: 'Click any element, read its IFC data',
        body: 'Select a part of the model and the panel shows its class, storey, attributes and property sets, straight from the file. Copy the GlobalId, isolate the element or find it in the tree.',
        alt: 'An element of an apartment building selected in the viewer, with its IFC class, GlobalId and properties in the panel',
        cta: 'See more example models',
      },
      aerial: {
        title: 'The building on the map',
        body: 'The viewer reads the coordinates in the IFC and puts the building on the 3D city. Cut a section, or study the sun with the real neighbours around it.',
        alt: 'An IFC apartment building in Vienna placed on the 3D city map by its own georeferencing, with the map panel showing the coordinates read from the file',
        cta: 'How IFC georeferencing works',
      },
      ids: {
        title: 'Check a model against the client\'s IDS',
        body: 'Load the IDS file and every requirement passes or fails on its own line. A failing one lists the elements and the missing property, and one click shows them in 3D. Free, in the browser.',
        alt: 'IFC model checked against an IDS file: one requirement fails on 12 walls, with the selected wall outlined in 3D',
        cta: 'Check an IFC against IDS',
      },
      lujiazui: {
        title: 'Several models, one coordinate system',
        body: 'Each file keeps its own tree, properties and validation, and all of them share the map. Measure between buildings, cut a section or study the sun over the whole site.',
        alt: 'Three IFC towers in Lujiazui, Shanghai, placed on the 3D city map by their own georeferencing, with the map panel showing the coordinates read from the IFC and the view modes',
        cta: 'How IFC georeferencing works',
      },
      wukang: {
        title: 'Click any element, read its IFC data',
        body: 'Select a part of the model and the panel shows its class, storey, attributes and property sets, straight from the file. Copy the GlobalId, isolate the element or find it in the tree.',
        alt: 'External wall of the Wukang Mansion IFC model selected on its Shanghai street, with its IFC class, storey, GlobalId, tag and 37 property sets in the properties panel',
        cta: 'See more example models',
      },
      delivery: {
        title: 'Receive only models that comply',
        body: 'For contractors who receive IFC from subcontractors: publish the requirements once as a link, suppliers check before sending and you get a report with each delivery. In early access.',
        alt: 'Review queue of received IFC deliveries with their check results, shown with sample data',
        cta: 'See IFC delivery control',
      },
    },
    illustration: 'Illustration (generated image), not a capture of the viewer.',
    compare: {
      label: 'How it compares',
      title: 'IFC Viewer Online, Solibri or Flinker?',
      sub: 'Three tools that overlap less than it seems. This is what each one publishes about itself.',
      rows: {
        madeFor: { label: 'Made for', us: 'Opening an IFC and knowing whether it can be delivered: viewer, Health Score, 44 rules, IDS, fixes and export', solibri: 'Rule-based model checking and clash detection workflows', flinker: '“The IFC viewer for Microsoft”: SharePoint, Teams, Excel, Power BI and the browser' },
        start: { label: 'To start', us: 'Nothing: no install, no account. The file is read in your browser and never uploaded', solibri: 'A licence, from the Solibri store or through sales', flinker: 'Nothing for the browser viewer; Microsoft 365 for the Teams and SharePoint apps' },
        price: { label: 'Price', us: 'Free to view, validate, fix and export', solibri: 'Solibri: from €99 to €2,772 per licence per year (list price, 2026)', flinker: 'Community viewer free; Enterprise priced per deployment' },
        choose: { label: 'Choose it when', us: 'You need an answer about a model today, on any computer, and want to see it on a 3D map of its site', solibri: 'You need clash matrices and rules written for your own project', flinker: 'Your projects already live in SharePoint and Teams' },
      },
      note: 'Solibri and Flinker details from solibri.com/pricing and flinker.app, read on 10 November 2026.',
      more: 'IFC Viewer Online as a Solibri alternative',
    },
  },
  es: {
    heroAlt: 'IFC Viewer Online con tres modelos IFC —Shanghai Tower, Shanghai World Financial Center y la torre Perla Oriental— sobre la ciudad 3D de OpenStreetMap',
    heroCaption: 'Tres archivos IFC abiertos a la vez: Shanghai Tower, SWFC y la Perla Oriental, colocados sobre la ciudad de OpenStreetMap por su propia georreferenciación.',
    heroOpen: 'Abrir esta escena en el visor',
    label: 'El visor en acción',
    title: 'Modelos reales en pantallas reales',
    sub: 'Capturas del visor funcionando en una pestaña del navegador con nuestros modelos de demostración. No se subió nada a ningún servidor.',
    shots: {
      validation: {
        title: 'Un veredicto en segundos, y dónde está cada problema',
        body: 'Este edificio de viviendas saca un 78 sobre 100. El panel ordena qué arreglar primero: 507 nombres duplicados y 239 elementos sin material. Un clic muestra cada grupo en 3D.',
        alt: 'Validación IFC de un edificio de viviendas: 844 avisos ordenados por regla, con los elementos de nombre repetido resaltados en 3D',
        cta: 'Validar un IFC online',
      },
      properties: {
        title: 'Haz clic en un elemento y lee sus datos IFC',
        body: 'Selecciona una pieza del modelo y el panel muestra su clase, planta, atributos y conjuntos de propiedades, tal como vienen en el archivo. Copia el GlobalId, aísla el elemento o búscalo en el árbol.',
        alt: 'Un elemento de un edificio de viviendas seleccionado en el visor, con su clase IFC, su GlobalId y sus propiedades en el panel',
        cta: 'Ver más modelos de ejemplo',
      },
      aerial: {
        title: 'El edificio sobre el mapa',
        body: 'El visor lee las coordenadas del IFC y coloca el edificio en la ciudad 3D. Haz una sección o estudia el sol con sus vecinos reales alrededor.',
        alt: 'Un edificio de viviendas IFC de Viena colocado en el mapa 3D por su propia georreferenciación, con el panel del mapa y las coordenadas leídas del archivo',
        cta: 'Cómo funciona la georreferenciación IFC',
      },
      ids: {
        title: 'Comprueba un modelo contra el IDS del cliente',
        body: 'Carga el archivo IDS y cada requisito aparece en su línea: cumple o no. Si falla, lista los elementos y la propiedad que falta, y un clic los muestra en 3D. Gratis, en el navegador.',
        alt: 'Modelo IFC comprobado contra un archivo IDS: un requisito falla en 12 muros y el muro seleccionado aparece resaltado en 3D',
        cta: 'Comprobar un IFC con IDS',
      },
      lujiazui: {
        title: 'Varios modelos, un solo sistema de coordenadas',
        body: 'Cada archivo conserva su árbol, sus propiedades y su validación, y todos comparten el mapa. Mide entre edificios, corta una sección o estudia el sol sobre todo el emplazamiento.',
        alt: 'Tres torres IFC en Lujiazui, Shanghái, colocadas en el mapa 3D de la ciudad por su propia georreferenciación, con el panel del mapa mostrando las coordenadas leídas del IFC y los modos de vista',
        cta: 'Cómo funciona la georreferenciación IFC',
      },
      wukang: {
        title: 'Haz clic en un elemento y lee sus datos IFC',
        body: 'Selecciona una pieza del modelo y el panel muestra su clase, planta, atributos y conjuntos de propiedades, tal como vienen en el archivo. Copia el GlobalId, aísla el elemento o búscalo en el árbol.',
        alt: 'Muro exterior del modelo IFC del Wukang Mansion seleccionado en su calle de Shanghái, con su clase IFC, planta, GlobalId, etiqueta y 37 conjuntos de propiedades en el panel',
        cta: 'Ver más modelos de ejemplo',
      },
      delivery: {
        title: 'Recibe solo modelos que cumplen',
        body: 'Para constructoras que reciben IFC de subcontratas: publica los requisitos una vez como enlace, el proveedor comprueba antes de enviar y tú recibes un informe con cada entrega. En acceso anticipado.',
        alt: 'Cola de revisión de entregas IFC recibidas con su resultado, con datos de ejemplo',
        cta: 'Ver control de entregas IFC',
      },
    },
    illustration: 'Ilustración (imagen generada), no es una captura del visor.',
    compare: {
      label: 'Comparativa',
      title: '¿IFC Viewer Online, Solibri o Flinker?',
      sub: 'Tres herramientas que se pisan menos de lo que parece. Esto es lo que cada una publica sobre sí misma.',
      rows: {
        madeFor: { label: 'Pensado para', us: 'Abrir un IFC y saber si se puede entregar: visor, Health Score, 44 reglas, IDS, correcciones y exportación', solibri: 'Comprobación de modelos por reglas y flujos de detección de colisiones', flinker: '«El visor IFC para Microsoft»: SharePoint, Teams, Excel, Power BI y el navegador' },
        start: { label: 'Para empezar', us: 'Nada: sin instalar y sin cuenta. El archivo se lee en tu navegador y no se sube', solibri: 'Una licencia, en la tienda de Solibri o con su equipo comercial', flinker: 'Nada para el visor web; Microsoft 365 para las apps de Teams y SharePoint' },
        price: { label: 'Precio', us: 'Gratis para ver, validar, corregir y exportar', solibri: 'Solibri: de 99 € a 2.772 € por licencia y año (precio de lista, 2026)', flinker: 'Visor Community gratis; Enterprise con precio por despliegue' },
        choose: { label: 'Elígelo si', us: 'Necesitas una respuesta sobre un modelo hoy, en cualquier ordenador, y verlo en un mapa 3D de su emplazamiento', solibri: 'Necesitas matrices de colisiones y reglas escritas para tu proyecto', flinker: 'Tus proyectos ya viven en SharePoint y Teams' },
      },
      note: 'Datos de Solibri y Flinker tomados de solibri.com/pricing y flinker.app, leídos el 10 de noviembre de 2026.',
      more: 'IFC Viewer Online como alternativa a Solibri',
    },
  },
  de: {
    heroAlt: 'IFC Viewer Online mit drei IFC-Modellen – Shanghai Tower, Shanghai World Financial Center und Oriental Pearl Tower – auf der 3D-Stadt aus OpenStreetMap',
    heroCaption: 'Drei IFC-Dateien gleichzeitig geöffnet: Shanghai Tower, SWFC und Oriental Pearl, über ihre eigene Georeferenzierung auf der OpenStreetMap-Stadt platziert.',
    heroOpen: 'Diese Szene im Viewer öffnen',
    label: 'Der Viewer im Einsatz',
    title: 'Echte Modelle auf echten Bildschirmen',
    sub: 'Aufnahmen des Viewers in einem Browser-Tab mit unseren öffentlichen Demomodellen. Nichts wurde auf einen Server hochgeladen.',
    shots: {
      validation: {
        title: 'Ein Urteil in Sekunden – und wo jedes Problem liegt',
        body: 'Dieses Wohnhaus erreicht 78 von 100 Punkten. Das Panel ordnet, was zuerst zu beheben ist: 507 doppelte Namen, 239 fehlende Materialien. Ein Klick zeigt jede Gruppe in 3D.',
        alt: 'IFC-Validierung eines Wohnhauses: 844 Meldungen nach Regel geordnet, die Elemente mit doppeltem Namen in 3D hervorgehoben',
        cta: 'IFC online prüfen',
      },
      properties: {
        title: 'Element anklicken, IFC-Daten lesen',
        body: 'Wählen Sie ein Bauteil aus, und das Panel zeigt Klasse, Geschoss, Attribute und Property Sets direkt aus der Datei. GlobalId kopieren, Element isolieren oder im Baum finden.',
        alt: 'Ein Element eines Wohnhauses im Viewer ausgewählt, mit IFC-Klasse, GlobalId und Eigenschaften im Panel',
        cta: 'Weitere Beispielmodelle ansehen',
      },
      aerial: {
        title: 'Das Gebäude auf der Karte',
        body: 'Der Viewer liest die Koordinaten aus der IFC und setzt das Gebäude in die 3D-Stadt. Einen Schnitt legen oder den Sonnenstand mit den echten Nachbarn prüfen.',
        alt: 'Ein Wiener Wohnhaus als IFC, über die eigene Georeferenzierung auf der 3D-Stadtkarte platziert, daneben das Kartenpanel mit den Koordinaten aus der Datei',
        cta: 'So funktioniert die IFC-Georeferenzierung',
      },
      ids: {
        title: 'Ein Modell gegen die IDS des Auftraggebers prüfen',
        body: 'Laden Sie die IDS-Datei, und jede Anforderung steht in einer eigenen Zeile: erfüllt oder nicht. Bei Fehlern sehen Sie die Bauteile und die fehlende Eigenschaft, mit einem Klick in 3D. Kostenlos im Browser.',
        alt: 'IFC-Modell gegen eine IDS-Datei geprüft: eine Anforderung schlägt bei 12 Wänden fehl, die gewählte Wand ist in 3D hervorgehoben',
        cta: 'IFC gegen IDS prüfen',
      },
      lujiazui: {
        title: 'Mehrere Modelle, ein Koordinatensystem',
        body: 'Jede Datei behält ihren Baum, ihre Eigenschaften und ihre Prüfung, und alle teilen sich die Karte. Zwischen Gebäuden messen, einen Schnitt legen oder die Sonne über dem ganzen Grundstück untersuchen.',
        alt: 'Drei IFC-Türme in Lujiazui, Shanghai, über ihre eigene Georeferenzierung auf der 3D-Stadtkarte platziert, mit dem Karten-Panel, das die aus der IFC gelesenen Koordinaten und die Ansichten zeigt',
        cta: 'So funktioniert die IFC-Georeferenzierung',
      },
      wukang: {
        title: 'Element anklicken, IFC-Daten lesen',
        body: 'Wählen Sie ein Bauteil aus, und das Panel zeigt Klasse, Geschoss, Attribute und Property Sets direkt aus der Datei. GlobalId kopieren, Element isolieren oder im Baum finden.',
        alt: 'Außenwand des Wukang-Mansion-IFC-Modells an seiner Straße in Shanghai ausgewählt, mit IFC-Klasse, Geschoss, GlobalId, Tag und 37 Property Sets im Eigenschaften-Panel',
        cta: 'Weitere Beispielmodelle ansehen',
      },
      delivery: {
        title: 'Nur Modelle annehmen, die passen',
        body: 'Für Bauunternehmen, die IFC von Nachunternehmern erhalten: Anforderungen einmal als Link veröffentlichen, Lieferanten prüfen vor dem Senden, Sie erhalten zu jeder Lieferung einen Bericht. Im Early Access.',
        alt: 'Prüfliste eingegangener IFC-Lieferungen mit ihrem Ergebnis, mit Beispieldaten',
        cta: 'IFC-Lieferkontrolle ansehen',
      },
    },
    illustration: 'Illustration (generiertes Bild), keine Aufnahme des Viewers.',
    compare: {
      label: 'Im Vergleich',
      title: 'IFC Viewer Online, Solibri oder Flinker?',
      sub: 'Drei Werkzeuge, die sich weniger überschneiden, als es scheint. Das veröffentlicht jedes über sich selbst.',
      rows: {
        madeFor: { label: 'Gemacht für', us: 'Ein IFC öffnen und wissen, ob es abgegeben werden kann: Viewer, Health Score, 44 Regeln, IDS, Korrekturen und Export', solibri: 'Regelbasierte Modellprüfung und Workflows zur Kollisionserkennung', flinker: '„Der IFC-Viewer für Microsoft“: SharePoint, Teams, Excel, Power BI und der Browser' },
        start: { label: 'Zum Start', us: 'Nichts: keine Installation, kein Konto. Die Datei wird im Browser gelesen und nie hochgeladen', solibri: 'Eine Lizenz, aus dem Solibri-Shop oder über den Vertrieb', flinker: 'Nichts für den Browser-Viewer; Microsoft 365 für die Teams- und SharePoint-Apps' },
        price: { label: 'Preis', us: 'Kostenlos ansehen, prüfen, korrigieren und exportieren', solibri: 'Solibri: von 99 € bis 2.772 € pro Lizenz und Jahr (Listenpreis, Stand 2026)', flinker: 'Community-Viewer kostenlos; Enterprise mit Preis pro Bereitstellung' },
        choose: { label: 'Die richtige Wahl, wenn', us: 'Sie heute eine Antwort zu einem Modell brauchen, an jedem Rechner, und es auf einer 3D-Karte seines Standorts sehen wollen', solibri: 'Sie Kollisionsmatrizen und eigene Regeln für Ihr Projekt brauchen', flinker: 'Ihre Projekte bereits in SharePoint und Teams liegen' },
      },
      note: 'Angaben zu Solibri und Flinker von solibri.com/pricing und flinker.app, gelesen am 10. November 2026.',
      more: 'IFC Viewer Online als Solibri-Alternative',
    },
  },
  fr: {
    heroAlt: 'IFC Viewer Online avec trois maquettes IFC — Shanghai Tower, Shanghai World Financial Center et la tour Perle de l’Orient — sur la ville 3D d’OpenStreetMap',
    heroCaption: 'Trois fichiers IFC ouverts en même temps : Shanghai Tower, SWFC et la Perle de l’Orient, placés sur la ville OpenStreetMap par leur propre géoréférencement.',
    heroOpen: 'Ouvrir cette scène dans la visionneuse',
    label: 'La visionneuse à l’œuvre',
    title: 'De vraies maquettes sur de vrais écrans',
    sub: 'Captures de la visionneuse dans un onglet de navigateur, avec nos maquettes de démonstration publiques. Rien n’a été envoyé sur un serveur.',
    shots: {
      validation: {
        title: 'Un verdict en quelques secondes, et l’endroit de chaque problème',
        body: 'Cet immeuble obtient 78 sur 100. Le panneau classe ce qu’il faut corriger d’abord : 507 noms en double, 239 matériaux manquants. Un clic montre chaque groupe en 3D.',
        alt: 'Validation IFC d’un immeuble : 844 points classés par règle, les éléments au nom en double mis en évidence en 3D',
        cta: 'Contrôler un IFC en ligne',
      },
      properties: {
        title: 'Cliquez sur un élément, lisez ses données IFC',
        body: 'Sélectionnez une pièce de la maquette : le panneau affiche sa classe, son niveau, ses attributs et ses jeux de propriétés, tels qu’ils sont dans le fichier. Copiez le GlobalId, isolez l’élément ou retrouvez-le dans l’arbre.',
        alt: 'Un élément d’immeuble sélectionné dans la visionneuse, avec sa classe IFC, son GlobalId et ses propriétés dans le panneau',
        cta: 'Voir d’autres maquettes d’exemple',
      },
      aerial: {
        title: 'Le bâtiment sur la carte',
        body: 'La visionneuse lit les coordonnées de l’IFC et place le bâtiment dans la ville 3D. Faites une coupe ou étudiez le soleil avec les vrais voisins autour.',
        alt: 'Un immeuble viennois en IFC placé sur la carte 3D par son propre géoréférencement, avec le panneau de carte et les coordonnées lues dans le fichier',
        cta: 'Comment fonctionne le géoréférencement IFC',
      },
      ids: {
        title: 'Vérifier un modèle avec l\'IDS du client',
        body: 'Chargez le fichier IDS : chaque exigence a sa ligne, conforme ou non. En cas d\'échec, les éléments et la propriété manquante s\'affichent, et un clic les montre en 3D. Gratuit, dans le navigateur.',
        alt: 'Modèle IFC vérifié avec un fichier IDS : une exigence échoue sur 12 murs, le mur sélectionné est surligné en 3D',
        cta: 'Vérifier un IFC avec IDS',
      },
      lujiazui: {
        title: 'Plusieurs maquettes, un seul système de coordonnées',
        body: 'Chaque fichier garde son arborescence, ses propriétés et son contrôle, et tous partagent la carte. Mesurez entre les bâtiments, coupez une section ou étudiez l’ensoleillement de tout le site.',
        alt: 'Trois tours IFC à Lujiazui, Shanghai, placées sur la carte 3D de la ville par leur propre géoréférencement, avec le panneau de carte affichant les coordonnées lues dans l’IFC et les modes de vue',
        cta: 'Comment fonctionne le géoréférencement IFC',
      },
      wukang: {
        title: 'Cliquez sur un élément, lisez ses données IFC',
        body: 'Sélectionnez une pièce de la maquette : le panneau affiche sa classe, son niveau, ses attributs et ses jeux de propriétés, tels qu’ils sont dans le fichier. Copiez le GlobalId, isolez l’élément ou retrouvez-le dans l’arbre.',
        alt: 'Mur extérieur de la maquette IFC du Wukang Mansion sélectionné dans sa rue de Shanghai, avec sa classe IFC, son niveau, son GlobalId, son tag et 37 jeux de propriétés dans le panneau',
        cta: 'Voir d’autres maquettes d’exemple',
      },
      delivery: {
        title: 'Ne recevoir que des modèles conformes',
        body: 'Pour les entreprises générales qui reçoivent des IFC de sous-traitants : publiez les exigences une fois sous forme de lien, le fournisseur vérifie avant d\'envoyer et vous recevez un rapport à chaque livraison. En accès anticipé.',
        alt: 'File de revue des livraisons IFC reçues avec leur résultat, avec des données d\'exemple',
        cta: 'Voir le contrôle des livraisons IFC',
      },
    },
    illustration: 'Illustration (image générée), pas une capture de la visionneuse.',
    compare: {
      label: 'Comparaison',
      title: 'IFC Viewer Online, Solibri ou Flinker ?',
      sub: 'Trois outils qui se recoupent moins qu’il n’y paraît. Voici ce que chacun publie sur lui-même.',
      rows: {
        madeFor: { label: 'Conçu pour', us: 'Ouvrir un IFC et savoir s’il peut être livré : visionneuse, Health Score, 44 règles, IDS, corrections et export', solibri: 'Contrôle de maquettes par règles et détection de clashs', flinker: '« La visionneuse IFC pour Microsoft » : SharePoint, Teams, Excel, Power BI et le navigateur' },
        start: { label: 'Pour commencer', us: 'Rien : ni installation ni compte. Le fichier est lu dans votre navigateur et n’est jamais envoyé', solibri: 'Une licence, sur la boutique Solibri ou auprès du service commercial', flinker: 'Rien pour la visionneuse web ; Microsoft 365 pour les apps Teams et SharePoint' },
        price: { label: 'Prix', us: 'Gratuit pour voir, contrôler, corriger et exporter', solibri: 'Solibri : de 99 € à 2 772 € par licence et par an (prix catalogue, 2026)', flinker: 'Visionneuse Community gratuite ; Enterprise au tarif par déploiement' },
        choose: { label: 'À choisir si', us: 'Vous avez besoin d’une réponse sur une maquette aujourd’hui, sur n’importe quel ordinateur, et de la voir sur une carte 3D de son site', solibri: 'Vous avez besoin de matrices de clashs et de règles écrites pour votre projet', flinker: 'Vos projets vivent déjà dans SharePoint et Teams' },
      },
      note: 'Informations sur Solibri et Flinker tirées de solibri.com/pricing et flinker.app, lues le 10 novembre 2026.',
      more: 'IFC Viewer Online comme alternative à Solibri',
    },
  },
  pt: {
    heroAlt: 'IFC Viewer Online com três modelos IFC — Shanghai Tower, Shanghai World Financial Center e a torre Pérola Oriental — sobre a cidade 3D do OpenStreetMap',
    heroCaption: 'Três ficheiros IFC abertos ao mesmo tempo: Shanghai Tower, SWFC e a Pérola Oriental, colocados sobre a cidade do OpenStreetMap pela sua própria georreferenciação.',
    heroOpen: 'Abrir esta cena no visualizador',
    label: 'O visualizador em ação',
    title: 'Modelos reais em ecrãs reais',
    sub: 'Capturas do visualizador a correr num separador do navegador com os nossos modelos de demonstração. Nada foi enviado para um servidor.',
    shots: {
      validation: {
        title: 'Um veredicto em segundos, e onde está cada problema',
        body: 'Este edifício de habitação tem 78 em 100. O painel ordena o que corrigir primeiro: 507 nomes duplicados, 239 materiais em falta. Um clique mostra cada grupo em 3D.',
        alt: 'Validação IFC de um edifício de habitação: 844 avisos ordenados por regra, com os elementos de nome repetido destacados em 3D',
        cta: 'Validar um IFC online',
      },
      properties: {
        title: 'Clique num elemento e leia os seus dados IFC',
        body: 'Selecione uma peça do modelo e o painel mostra a classe, o piso, os atributos e os conjuntos de propriedades, tal como vêm no ficheiro. Copie o GlobalId, isole o elemento ou encontre-o na árvore.',
        alt: 'Um elemento de um edifício de habitação selecionado no visualizador, com a classe IFC, o GlobalId e as propriedades no painel',
        cta: 'Ver mais modelos de exemplo',
      },
      aerial: {
        title: 'O edifício no mapa',
        body: 'O visualizador lê as coordenadas do IFC e coloca o edifício na cidade 3D. Faça um corte ou estude o sol com os vizinhos reais à volta.',
        alt: 'Um edifício de habitação IFC de Viena colocado no mapa 3D pela sua própria georreferenciação, com o painel do mapa e as coordenadas lidas do ficheiro',
        cta: 'Como funciona a georreferenciação IFC',
      },
      ids: {
        title: 'Verifique um modelo com o IDS do cliente',
        body: 'Carregue o ficheiro IDS e cada requisito aparece na sua linha: cumpre ou não. Se falhar, lista os elementos e a propriedade em falta, e um clique mostra-os em 3D. Grátis, no navegador.',
        alt: 'Modelo IFC verificado com um ficheiro IDS: um requisito falha em 12 paredes e a parede selecionada aparece destacada em 3D',
        cta: 'Verificar um IFC com IDS',
      },
      lujiazui: {
        title: 'Vários modelos, um só sistema de coordenadas',
        body: 'Cada ficheiro mantém a sua árvore, propriedades e validação, e todos partilham o mapa. Meça entre edifícios, corte uma secção ou estude o sol em todo o local.',
        alt: 'Três torres IFC em Lujiazui, Xangai, colocadas no mapa 3D da cidade pela sua própria georreferenciação, com o painel do mapa a mostrar as coordenadas lidas do IFC e os modos de vista',
        cta: 'Como funciona a georreferenciação IFC',
      },
      wukang: {
        title: 'Clique num elemento e leia os seus dados IFC',
        body: 'Selecione uma peça do modelo e o painel mostra a classe, o piso, os atributos e os conjuntos de propriedades, tal como vêm no ficheiro. Copie o GlobalId, isole o elemento ou encontre-o na árvore.',
        alt: 'Parede exterior do modelo IFC do Wukang Mansion selecionada na sua rua de Xangai, com a classe IFC, o piso, o GlobalId, a etiqueta e 37 conjuntos de propriedades no painel',
        cta: 'Ver mais modelos de exemplo',
      },
      delivery: {
        title: 'Receba só modelos que cumprem',
        body: 'Para construtoras que recebem IFC de subempreiteiros: publique os requisitos uma vez como link, o fornecedor verifica antes de enviar e recebe um relatório com cada entrega. Em acesso antecipado.',
        alt: 'Fila de revisão de entregas IFC recebidas com o resultado, com dados de exemplo',
        cta: 'Ver controlo de entregas IFC',
      },
    },
    illustration: 'Ilustração (imagem gerada), não é uma captura do visualizador.',
    compare: {
      label: 'Comparação',
      title: 'IFC Viewer Online, Solibri ou Flinker?',
      sub: 'Três ferramentas que se sobrepõem menos do que parece. Isto é o que cada uma publica sobre si própria.',
      rows: {
        madeFor: { label: 'Feito para', us: 'Abrir um IFC e saber se pode ser entregue: visualizador, Health Score, 44 regras, IDS, correções e exportação', solibri: 'Verificação de modelos por regras e fluxos de deteção de colisões', flinker: '«O visualizador IFC para Microsoft»: SharePoint, Teams, Excel, Power BI e o navegador' },
        start: { label: 'Para começar', us: 'Nada: sem instalação e sem conta. O ficheiro é lido no navegador e nunca é enviado', solibri: 'Uma licença, na loja da Solibri ou através da equipa comercial', flinker: 'Nada para o visualizador web; Microsoft 365 para as apps de Teams e SharePoint' },
        price: { label: 'Preço', us: 'Grátis para ver, validar, corrigir e exportar', solibri: 'Solibri: de 99 € a 2772 € por licença e por ano (preço de tabela, 2026)', flinker: 'Visualizador Community grátis; Enterprise com preço por implementação' },
        choose: { label: 'Escolha-o se', us: 'Precisa de uma resposta sobre um modelo hoje, em qualquer computador, e de o ver num mapa 3D do local', solibri: 'Precisa de matrizes de colisões e de regras escritas para o seu projeto', flinker: 'Os seus projetos já vivem no SharePoint e no Teams' },
      },
      note: 'Dados da Solibri e da Flinker retirados de solibri.com/pricing e flinker.app, lidos a 10 de novembro de 2026.',
      more: 'IFC Viewer Online como alternativa ao Solibri',
    },
  },
  it: {
    heroAlt: 'IFC Viewer Online con tre modelli IFC — Shanghai Tower, Shanghai World Financial Center e la torre Perla d’Oriente — sulla città 3D di OpenStreetMap',
    heroCaption: 'Tre file IFC aperti insieme: Shanghai Tower, SWFC e la Perla d’Oriente, posizionati sulla città di OpenStreetMap dalla loro georeferenziazione.',
    heroOpen: 'Apri questa scena nel visualizzatore',
    label: 'Il visualizzatore al lavoro',
    title: 'Modelli veri su schermi veri',
    sub: 'Catture del visualizzatore in una scheda del browser con i nostri modelli dimostrativi pubblici. Nulla è stato caricato su un server.',
    shots: {
      validation: {
        title: 'Un verdetto in pochi secondi, e dove si trova ogni problema',
        body: 'Questo edificio residenziale ottiene 78 su 100. Il pannello ordina cosa correggere prima: 507 nomi duplicati, 239 materiali mancanti. Un clic mostra ogni gruppo in 3D.',
        alt: 'Validazione IFC di un edificio residenziale: 844 avvisi ordinati per regola, con gli elementi dal nome ripetuto evidenziati in 3D',
        cta: 'Valida un IFC online',
      },
      properties: {
        title: 'Clicca un elemento e leggi i suoi dati IFC',
        body: 'Seleziona una parte del modello e il pannello mostra classe, piano, attributi e property set, così come sono nel file. Copia il GlobalId, isola l’elemento o trovalo nell’albero.',
        alt: 'Un elemento di un edificio residenziale selezionato nel visualizzatore, con classe IFC, GlobalId e proprietà nel pannello',
        cta: 'Vedi altri modelli di esempio',
      },
      aerial: {
        title: 'L’edificio sulla mappa',
        body: 'Il visualizzatore legge le coordinate dell’IFC e colloca l’edificio nella città 3D. Taglia una sezione o studia il sole con i vicini reali intorno.',
        alt: 'Un edificio residenziale IFC di Vienna posizionato sulla mappa 3D dalla propria georeferenziazione, con il pannello mappa e le coordinate lette dal file',
        cta: 'Come funziona la georeferenziazione IFC',
      },
      ids: {
        title: 'Verifica un modello con l\'IDS del cliente',
        body: 'Carica il file IDS e ogni requisito ha la sua riga: soddisfatto o no. Se fallisce, elenca gli elementi e la proprietà mancante, e un clic li mostra in 3D. Gratis, nel browser.',
        alt: 'Modello IFC verificato con un file IDS: un requisito fallisce su 12 muri, il muro selezionato è evidenziato in 3D',
        cta: 'Verifica un IFC con IDS',
      },
      lujiazui: {
        title: 'Più modelli, un solo sistema di coordinate',
        body: 'Ogni file conserva il suo albero, le sue proprietà e la sua validazione, e tutti condividono la mappa. Misura tra gli edifici, taglia una sezione o studia il sole su tutto il sito.',
        alt: 'Tre torri IFC a Lujiazui, Shanghai, collocate sulla mappa 3D della città dalla loro georeferenziazione, con il pannello mappa che mostra le coordinate lette dall’IFC e le modalità di vista',
        cta: 'Come funziona la georeferenziazione IFC',
      },
      wukang: {
        title: 'Clicca un elemento e leggi i suoi dati IFC',
        body: 'Seleziona una parte del modello e il pannello mostra classe, piano, attributi e property set, così come sono nel file. Copia il GlobalId, isola l’elemento o trovalo nell’albero.',
        alt: 'Muro esterno del modello IFC del Wukang Mansion selezionato nella sua strada di Shanghai, con classe IFC, piano, GlobalId, tag e 37 property set nel pannello',
        cta: 'Vedi altri modelli di esempio',
      },
      delivery: {
        title: 'Ricevi solo modelli conformi',
        body: 'Per le imprese che ricevono IFC dai subappaltatori: pubblica i requisiti una volta come link, il fornitore verifica prima di inviare e tu ricevi un report a ogni consegna. In accesso anticipato.',
        alt: 'Coda di revisione delle consegne IFC ricevute con il loro esito, con dati di esempio',
        cta: 'Scopri il controllo consegne IFC',
      },
    },
    illustration: 'Illustrazione (immagine generata), non una cattura del visualizzatore.',
    compare: {
      label: 'Confronto',
      title: 'IFC Viewer Online, Solibri o Flinker?',
      sub: 'Tre strumenti che si sovrappongono meno di quanto sembri. Ecco cosa pubblica ciascuno su di sé.',
      rows: {
        madeFor: { label: 'Pensato per', us: 'Aprire un IFC e sapere se si può consegnare: visualizzatore, Health Score, 44 regole, IDS, correzioni ed esportazione', solibri: 'Controllo dei modelli basato su regole e flussi di clash detection', flinker: '«Il visualizzatore IFC per Microsoft»: SharePoint, Teams, Excel, Power BI e il browser' },
        start: { label: 'Per iniziare', us: 'Niente: nessuna installazione, nessun account. Il file viene letto nel browser e non viene mai caricato', solibri: 'Una licenza, dallo store Solibri o tramite l’ufficio vendite', flinker: 'Niente per il visualizzatore web; Microsoft 365 per le app di Teams e SharePoint' },
        price: { label: 'Prezzo', us: 'Gratis per visualizzare, validare, correggere ed esportare', solibri: 'Solibri: da 99 € a 2.772 € per licenza all’anno (prezzo di listino, 2026)', flinker: 'Visualizzatore Community gratuito; Enterprise con prezzo per installazione' },
        choose: { label: 'Sceglilo se', us: 'Ti serve una risposta su un modello oggi, su qualsiasi computer, e vuoi vederlo su una mappa 3D del suo sito', solibri: 'Ti servono matrici di clash e regole scritte per il tuo progetto', flinker: 'I tuoi progetti vivono già in SharePoint e Teams' },
      },
      note: 'Dati su Solibri e Flinker tratti da solibri.com/pricing e flinker.app, letti il 10 novembre 2026.',
      more: 'IFC Viewer Online come alternativa a Solibri',
    },
  },
  ca: {
    heroAlt: 'IFC Viewer Online amb tres models IFC —Shanghai Tower, Shanghai World Financial Center i la torre Perla d’Orient— sobre la ciutat 3D d’OpenStreetMap',
    heroCaption: 'Tres fitxers IFC oberts alhora: Shanghai Tower, SWFC i la Perla d’Orient, col·locats sobre la ciutat d’OpenStreetMap per la seva pròpia georeferenciació.',
    heroOpen: 'Obrir aquesta escena al visor',
    label: 'El visor en acció',
    title: 'Models reals en pantalles reals',
    sub: 'Captures del visor funcionant en una pestanya del navegador amb els nostres models de demostració. No s’ha pujat res a cap servidor.',
    shots: {
      validation: {
        title: 'Un veredicte en segons, i on és cada problema',
        body: 'Aquest edifici d’habitatges treu un 78 sobre 100. El panell ordena què cal arreglar primer: 507 noms duplicats i 239 elements sense material. Un clic mostra cada grup en 3D.',
        alt: 'Validació IFC d’un edifici d’habitatges: 844 avisos ordenats per regla, amb els elements de nom repetit ressaltats en 3D',
        cta: 'Validar un IFC en línia',
      },
      properties: {
        title: 'Fes clic en un element i llegeix-ne les dades IFC',
        body: 'Selecciona una peça del model i el panell en mostra la classe, la planta, els atributs i els conjunts de propietats, tal com vénen al fitxer. Copia el GlobalId, aïlla l’element o troba’l a l’arbre.',
        alt: 'Un element d’un edifici d’habitatges seleccionat al visor, amb la classe IFC, el GlobalId i les propietats al panell',
        cta: 'Veure més models d’exemple',
      },
      aerial: {
        title: 'L’edifici sobre el mapa',
        body: 'El visor llegeix les coordenades de l’IFC i situa l’edifici a la ciutat 3D. Fes una secció o estudia el sol amb els veïns reals al voltant.',
        alt: 'Un edifici d’habitatges IFC de Viena situat al mapa 3D per la seva pròpia georeferenciació, amb el panell del mapa i les coordenades llegides del fitxer',
        cta: 'Com funciona la georeferenciació IFC',
      },
      ids: {
        title: 'Comprova un model amb l\'IDS del client',
        body: 'Carrega el fitxer IDS i cada requisit surt a la seva línia: compleix o no. Si falla, llista els elements i la propietat que falta, i un clic els mostra en 3D. Gratis, al navegador.',
        alt: 'Model IFC comprovat amb un fitxer IDS: un requisit falla en 12 murs i el mur seleccionat apareix ressaltat en 3D',
        cta: 'Comprovar un IFC amb IDS',
      },
      lujiazui: {
        title: 'Diversos models, un sol sistema de coordenades',
        body: 'Cada fitxer conserva el seu arbre, les seves propietats i la seva validació, i tots comparteixen el mapa. Mesura entre edificis, talla una secció o estudia el sol sobre tot l’emplaçament.',
        alt: 'Tres torres IFC a Lujiazui, Xangai, col·locades al mapa 3D de la ciutat per la seva pròpia georeferenciació, amb el panell del mapa mostrant les coordenades llegides de l’IFC i els modes de vista',
        cta: 'Com funciona la georeferenciació IFC',
      },
      wukang: {
        title: 'Fes clic en un element i llegeix-ne les dades IFC',
        body: 'Selecciona una peça del model i el panell en mostra la classe, la planta, els atributs i els conjunts de propietats, tal com vénen al fitxer. Copia el GlobalId, aïlla l’element o troba’l a l’arbre.',
        alt: 'Mur exterior del model IFC del Wukang Mansion seleccionat al seu carrer de Xangai, amb la classe IFC, la planta, el GlobalId, l’etiqueta i 37 conjunts de propietats al panell',
        cta: 'Veure més models d’exemple',
      },
      delivery: {
        title: 'Rep només models que compleixen',
        body: 'Per a constructores que reben IFC de subcontractistes: publica els requisits una vegada com a enllaç, el proveïdor comprova abans d\'enviar i reps un informe amb cada lliurament. En accés anticipat.',
        alt: 'Cua de revisió de lliuraments IFC rebuts amb el resultat, amb dades d\'exemple',
        cta: 'Veure el control de lliuraments IFC',
      },
    },
    illustration: 'Il·lustració (imatge generada), no és una captura del visor.',
    compare: {
      label: 'Comparativa',
      title: 'IFC Viewer Online, Solibri o Flinker?',
      sub: 'Tres eines que se solapen menys del que sembla. Això és el que cadascuna publica sobre si mateixa.',
      rows: {
        madeFor: { label: 'Pensat per a', us: 'Obrir un IFC i saber si es pot lliurar: visor, Health Score, 44 regles, IDS, correccions i exportació', solibri: 'Comprovació de models per regles i fluxos de detecció de col·lisions', flinker: '«El visor IFC per a Microsoft»: SharePoint, Teams, Excel, Power BI i el navegador' },
        start: { label: 'Per començar', us: 'Res: sense instal·lar i sense compte. El fitxer es llegeix al navegador i no es puja mai', solibri: 'Una llicència, a la botiga de Solibri o amb l’equip comercial', flinker: 'Res per al visor web; Microsoft 365 per a les apps de Teams i SharePoint' },
        price: { label: 'Preu', us: 'Gratis per veure, validar, corregir i exportar', solibri: 'Solibri: de 99 € a 2.772 € per llicència i any (preu de catàleg, 2026)', flinker: 'Visor Community gratuït; Enterprise amb preu per desplegament' },
        choose: { label: 'Tria’l si', us: 'Necessites una resposta sobre un model avui, en qualsevol ordinador, i veure’l en un mapa 3D del seu emplaçament', solibri: 'Necessites matrius de col·lisions i regles escrites per al teu projecte', flinker: 'Els teus projectes ja viuen a SharePoint i Teams' },
      },
      note: 'Dades de Solibri i Flinker extretes de solibri.com/pricing i flinker.app, llegides el 10 de novembre de 2026.',
      more: 'IFC Viewer Online com a alternativa a Solibri',
    },
  },
  zh: {
    heroAlt: 'IFC Viewer Online 中的三个 IFC 模型——上海中心大厦、上海环球金融中心和东方明珠塔——位于 OpenStreetMap 三维城市上',
    heroCaption: '同时打开三个 IFC 文件：上海中心大厦、环球金融中心和东方明珠，按各自的地理配准放置在 OpenStreetMap 城市上。',
    heroOpen: '在查看器中打开此场景',
    label: '查看器实拍',
    title: '真实模型，真实画面',
    sub: '以下均为查看器在浏览器标签页中运行公开演示模型的截图，没有任何文件上传到服务器。',
    shots: {
      validation: {
        title: '几秒钟给出结论，并指出每个问题在哪里',
        body: '这栋住宅楼得分 78/100。面板列出应先修复的问题：507 个重复名称、239 个缺少材质。点击一次即可在 3D 中查看每一组。',
        alt: '住宅楼的 IFC 校验：844 条问题按规则排序，名称重复的构件在 3D 中高亮',
        cta: '在线检查 IFC',
      },
      properties: {
        title: '点击任意构件，读取其 IFC 数据',
        body: '选中模型中的构件，面板即显示其类别、楼层、属性和属性集，均直接来自文件。可复制 GlobalId、隔离该构件或在结构树中定位。',
        alt: '在查看器中选中住宅楼的一个构件，面板显示其 IFC 类别、GlobalId 和属性',
        cta: '查看更多示例模型',
      },
      aerial: {
        title: '建筑在地图上的位置',
        body: '查看器读取 IFC 中的坐标，把建筑放到三维城市中。可以剖切，也可以结合真实的邻近建筑研究日照。',
        alt: '维也纳的一栋 IFC 住宅楼按自身的地理配准放置在三维城市地图上，地图面板显示从文件读取的坐标',
        cta: 'IFC 地理配准的工作方式',
      },
      ids: {
        title: '按客户的 IDS 检查模型',
        body: '加载 IDS 文件后，每条要求单独一行显示是否通过。未通过时列出相关构件和缺失的属性，点击即可在 3D 中查看。免费，在浏览器中运行。',
        alt: '按 IDS 文件检查的 IFC 模型：一条要求在 12 面墙上未通过，所选墙体在 3D 中高亮显示',
        cta: '用 IDS 检查 IFC',
      },
      lujiazui: {
        title: '多个模型，同一坐标系',
        body: '每个文件保留各自的结构树、属性和检查结果，并共用同一张地图。可在建筑之间测量、剖切，或对整个场地做日照分析。',
        alt: '上海陆家嘴的三座 IFC 塔楼按各自的地理参照放置在三维城市地图上，地图面板显示从 IFC 读取的坐标和视图模式',
        cta: 'IFC 地理配准的工作方式',
      },
      wukang: {
        title: '点击任意构件，读取其 IFC 数据',
        body: '选中模型中的构件，面板即显示其类别、楼层、属性和属性集，均直接来自文件。可复制 GlobalId、隔离该构件或在结构树中定位。',
        alt: '在上海街道上的武康大楼 IFC 模型中选中一面外墙，属性面板显示其 IFC 类别、楼层、GlobalId、标记和 37 个属性集',
        cta: '查看更多示例模型',
      },
      delivery: {
        title: '只接收合格的模型',
        body: '适用于接收分包商 IFC 的总包单位：将要求一次性发布为链接，供应商发送前自行检查，您随每次交付收到一份报告。抢先体验中。',
        alt: '已接收 IFC 交付的审核队列及检查结果（示例数据）',
        cta: '了解 IFC 交付控制',
      },
    },
    illustration: '示意图（生成图像），并非查看器截图。',
    compare: {
      label: '对比',
      title: 'IFC Viewer Online、Solibri 还是 Flinker？',
      sub: '三款工具的重叠比看上去要少。以下是各自官网对自己的描述。',
      rows: {
        madeFor: { label: '用途', us: '打开 IFC 并判断能否交付：查看器、健康评分、44 条规则、IDS、修复与导出', solibri: '基于规则的模型检查与碰撞检测流程', flinker: '“面向 Microsoft 的 IFC 查看器”：SharePoint、Teams、Excel、Power BI 和浏览器' },
        start: { label: '开始使用需要', us: '什么都不需要：无需安装，无需账号。文件在浏览器中读取，从不上传', solibri: '一份许可证，可在 Solibri 商店购买或联系销售', flinker: '浏览器查看器无需任何条件；Teams 和 SharePoint 应用需要 Microsoft 365' },
        price: { label: '价格', us: '查看、检查、修复和导出均免费', solibri: 'Solibri：每个许可证每年 99 至 2,772 欧元（2026 年标价）', flinker: 'Community 查看器免费；Enterprise 按部署定价' },
        choose: { label: '适合的情况', us: '今天就要对模型得出结论，任何电脑都能用，并想在场地的三维地图上查看它', solibri: '需要碰撞矩阵和为项目定制的规则', flinker: '项目已经放在 SharePoint 和 Teams 里' },
      },
      note: 'Solibri 与 Flinker 的信息来自 solibri.com/pricing 和 flinker.app，读取于 2026 年 11 月 10 日。',
      more: 'IFC Viewer Online 作为 Solibri 的替代方案',
    },
  },
  ja: {
    heroAlt: 'IFC Viewer Online で 3 つの IFC モデル（上海タワー、上海環球金融中心、東方明珠塔）を OpenStreetMap の 3D 都市上に表示',
    heroCaption: '3 つの IFC ファイルを同時に表示：上海タワー、SWFC、東方明珠塔を、それぞれのジオリファレンスで OpenStreetMap の都市上に配置。',
    heroOpen: 'このシーンをビューアで開く',
    label: '実際のビューア',
    title: '本物のモデル、本物の画面',
    sub: '公開デモモデルをブラウザのタブで動かしたビューアのキャプチャです。サーバーには何もアップロードしていません。',
    shots: {
      validation: {
        title: '数秒で判定、問題の場所もひと目で',
        body: 'この集合住宅のスコアは 100 点中 78 点。パネルが先に直すべき項目を並べます（名前の重複 507 件、材料なし 239 件）。クリックすると各グループを 3D で確認できます。',
        alt: '集合住宅の IFC 検証：844 件の指摘をルール別に並べ、名前が重複する要素を 3D でハイライト',
        cta: 'IFC をオンラインでチェック',
      },
      properties: {
        title: '要素をクリックして IFC データを読む',
        body: 'モデルの部材を選ぶと、クラス、階、属性、プロパティセットをファイルのままパネルに表示。GlobalId のコピー、要素の分離、ツリーでの検索もできます。',
        alt: 'ビューアで選択した集合住宅の要素。IFC クラス、GlobalId、プロパティがパネルに表示されている',
        cta: 'ほかのサンプルモデルを見る',
      },
      aerial: {
        title: '地図の上の建物',
        body: 'IFC の座標を読み取り、建物を 3D の街に配置します。断面を切ることも、実際の隣家を含めて日照を調べることもできます。',
        alt: 'ウィーンの集合住宅の IFC を、ファイル自身のジオリファレンスで 3D 都市地図に配置。地図パネルに読み取った座標を表示',
        cta: 'IFC のジオリファレンスの仕組み',
      },
      ids: {
        title: '発注者の IDS でモデルをチェック',
        body: 'IDS ファイルを読み込むと、要件ごとに合否が 1 行で表示されます。不合格の場合は該当要素と不足しているプロパティを表示し、クリックで 3D に表示します。ブラウザで無料。',
        alt: 'IDS ファイルでチェックした IFC モデル：1 つの要件が 12 枚の壁で不合格、選択した壁を 3D で強調表示',
        cta: 'IDS で IFC をチェック',
      },
      lujiazui: {
        title: '複数モデルを一つの座標系で',
        body: '各ファイルは自分のツリー、プロパティ、チェック結果を保ったまま、同じ地図を共有します。建物間の計測、断面、敷地全体の日照検討ができます。',
        alt: '上海・陸家嘴の 3 棟の IFC タワーを各自のジオリファレンスで 3D 都市地図に配置し、地図パネルに IFC から読んだ座標と表示モードを表示',
        cta: 'IFC のジオリファレンスの仕組み',
      },
      wukang: {
        title: '要素をクリックして IFC データを読む',
        body: 'モデルの部材を選ぶと、クラス、階、属性、プロパティセットをファイルのままパネルに表示。GlobalId のコピー、要素の分離、ツリーでの検索もできます。',
        alt: '上海の通りに建つ武康大楼の IFC モデルで外壁を選択し、IFC クラス、階、GlobalId、タグ、37 のプロパティセットをパネルに表示',
        cta: 'ほかのサンプルモデルを見る',
      },
      delivery: {
        title: '要件を満たすモデルだけを受け取る',
        body: '協力会社から IFC を受け取る元請向け：要件をリンクとして一度公開すれば、送付前に協力会社がチェックし、納品ごとにレポートが届きます。早期アクセス中。',
        alt: '受領した IFC 納品のレビュー一覧とチェック結果（サンプルデータ）',
        cta: 'IFC 納品管理を見る',
      },
    },
    illustration: 'イラスト（生成画像）であり、ビューアのキャプチャではありません。',
    compare: {
      label: '比較',
      title: 'IFC Viewer Online、Solibri、Flinker のどれを選ぶ？',
      sub: '3 つのツールは思ったほど重なっていません。各社が自ら公表している内容です。',
      rows: {
        madeFor: { label: '用途', us: 'IFC を開いて納品できるかを知る：ビューア、Health Score、44 ルール、IDS、修正と書き出し', solibri: 'ルールベースのモデルチェックと干渉チェックのワークフロー', flinker: '「Microsoft のための IFC ビューア」：SharePoint、Teams、Excel、Power BI、ブラウザ' },
        start: { label: '始めるには', us: '何も不要：インストールもアカウントもなし。ファイルはブラウザ内で読み込まれ、アップロードされません', solibri: 'ライセンス（Solibri ストアまたは営業経由）', flinker: 'ブラウザ版ビューアは何も不要。Teams・SharePoint アプリには Microsoft 365' },
        price: { label: '価格', us: '表示・チェック・修正・書き出しは無料', solibri: 'Solibri：1 ライセンスあたり年間 99〜2,772 ユーロ（2026 年の定価）', flinker: 'Community ビューアは無料。Enterprise は導入ごとの価格' },
        choose: { label: '向いている場合', us: '今日、どのパソコンでもモデルの答えが必要で、敷地の 3D マップ上でも見たい', solibri: '干渉マトリクスやプロジェクト専用のルールが必要', flinker: 'プロジェクトがすでに SharePoint と Teams にある' },
      },
      note: 'Solibri と Flinker の情報は solibri.com/pricing と flinker.app より（2026 年 11 月 10 日閲覧）。',
      more: 'Solibri の代替としての IFC Viewer Online',
    },
  },
  th: {
    heroAlt: 'IFC Viewer Online แสดงโมเดล IFC สามโมเดล ได้แก่ Shanghai Tower, Shanghai World Financial Center และหอไข่มุกตะวันออก บนเมือง 3 มิติจาก OpenStreetMap',
    heroCaption: 'เปิดไฟล์ IFC สามไฟล์พร้อมกัน: Shanghai Tower, SWFC และหอไข่มุกตะวันออก วางบนเมืองจาก OpenStreetMap ตามพิกัดอ้างอิงของแต่ละไฟล์',
    heroOpen: 'เปิดฉากนี้ในโปรแกรมดู',
    label: 'โปรแกรมดูขณะใช้งานจริง',
    title: 'โมเดลจริงบนหน้าจอจริง',
    sub: 'ภาพจับหน้าจอของโปรแกรมดูที่ทำงานในแท็บเบราว์เซอร์ด้วยโมเดลสาธิตสาธารณะของเรา ไม่มีการอัปโหลดสิ่งใดไปยังเซิร์ฟเวอร์',
    shots: {
      validation: {
        title: 'ได้ผลตรวจในไม่กี่วินาที และรู้ว่าปัญหาแต่ละจุดอยู่ตรงไหน',
        body: 'อาคารที่พักอาศัยนี้ได้ 78 จาก 100 แผงเรียงสิ่งที่ควรแก้ก่อน: ชื่อซ้ำ 507 รายการ ไม่มีวัสดุ 239 รายการ คลิกเดียวก็เห็นแต่ละกลุ่มใน 3 มิติ',
        alt: 'การตรวจสอบ IFC ของอาคารที่พักอาศัย: 844 รายการเรียงตามกฎ พร้อมไฮไลต์ชิ้นส่วนที่มีชื่อซ้ำในมุมมอง 3 มิติ',
        cta: 'ตรวจ IFC ออนไลน์',
      },
      properties: {
        title: 'คลิกชิ้นส่วนใดก็ได้ แล้วอ่านข้อมูล IFC',
        body: 'เลือกชิ้นส่วนของโมเดล แผงจะแสดงคลาส ชั้น แอตทริบิวต์ และชุดคุณสมบัติ ตามที่อยู่ในไฟล์ คัดลอก GlobalId แยกแสดงชิ้นส่วน หรือค้นหาในโครงสร้างต้นไม้ได้',
        alt: 'ชิ้นส่วนของอาคารที่พักอาศัยที่เลือกไว้ในโปรแกรมดู พร้อมคลาส IFC, GlobalId และคุณสมบัติในแผง',
        cta: 'ดูโมเดลตัวอย่างเพิ่มเติม',
      },
      aerial: {
        title: 'อาคารบนแผนที่',
        body: 'โปรแกรมดูอ่านพิกัดใน IFC แล้ววางอาคารลงบนเมือง 3 มิติ ตัดภาพตัดขวางหรือศึกษาแสงอาทิตย์พร้อมอาคารข้างเคียงจริงได้',
        alt: 'อาคารที่พักอาศัย IFC ในเวียนนา วางบนแผนที่เมือง 3 มิติตามพิกัดอ้างอิงของไฟล์เอง พร้อมแผงแผนที่ที่แสดงพิกัดที่อ่านได้',
        cta: 'การอ้างอิงพิกัดของ IFC ทำงานอย่างไร',
      },
      ids: {
        title: 'ตรวจโมเดลตาม IDS ของลูกค้า',
        body: 'โหลดไฟล์ IDS แล้วแต่ละข้อกำหนดจะแสดงในบรรทัดของตัวเองว่าผ่านหรือไม่ผ่าน หากไม่ผ่านจะแสดงองค์ประกอบและพร็อพเพอร์ตีที่ขาด คลิกเดียวเพื่อดูใน 3D ฟรีในเบราว์เซอร์',
        alt: 'โมเดล IFC ที่ตรวจด้วยไฟล์ IDS: ข้อกำหนดหนึ่งข้อไม่ผ่านใน 12 ผนัง และผนังที่เลือกถูกไฮไลต์ใน 3D',
        cta: 'ตรวจ IFC ด้วย IDS',
      },
      lujiazui: {
        title: 'หลายโมเดล ระบบพิกัดเดียว',
        body: 'แต่ละไฟล์ยังมีโครงสร้าง คุณสมบัติ และผลตรวจของตัวเอง และทั้งหมดใช้แผนที่ร่วมกัน วัดระยะระหว่างอาคาร ตัดภาคตัด หรือศึกษาแสงแดดทั้งพื้นที่ได้',
        alt: 'หอคอย IFC สามหลังในลู่เจียจุ่ย เซี่ยงไฮ้ วางบนแผนที่เมือง 3 มิติตามการอ้างอิงพิกัดของตัวเอง พร้อมแผงแผนที่แสดงพิกัดที่อ่านจาก IFC และโหมดมุมมอง',
        cta: 'การอ้างอิงพิกัดของ IFC ทำงานอย่างไร',
      },
      wukang: {
        title: 'คลิกชิ้นส่วนใดก็ได้ แล้วอ่านข้อมูล IFC',
        body: 'เลือกชิ้นส่วนของโมเดล แผงจะแสดงคลาส ชั้น แอตทริบิวต์ และชุดคุณสมบัติ ตามที่อยู่ในไฟล์ คัดลอก GlobalId แยกแสดงชิ้นส่วน หรือค้นหาในโครงสร้างต้นไม้ได้',
        alt: 'ผนังภายนอกของโมเดล IFC อาคาร Wukang Mansion บนถนนในเซี่ยงไฮ้ที่ถูกเลือก พร้อมคลาส IFC ชั้น GlobalId แท็ก และชุดคุณสมบัติ 37 ชุดในแผงคุณสมบัติ',
        cta: 'ดูโมเดลตัวอย่างเพิ่มเติม',
      },
      delivery: {
        title: 'รับเฉพาะโมเดลที่ผ่านข้อกำหนด',
        body: 'สำหรับผู้รับเหมาหลักที่รับ IFC จากผู้รับเหมาช่วง: เผยแพร่ข้อกำหนดครั้งเดียวเป็นลิงก์ ผู้ส่งตรวจก่อนส่ง และคุณได้รับรายงานพร้อมทุกการส่งมอบ อยู่ในช่วงทดลองใช้ก่อน',
        alt: 'คิวตรวจสอบการส่งมอบ IFC ที่ได้รับพร้อมผลการตรวจ (ข้อมูลตัวอย่าง)',
        cta: 'ดูการควบคุมการส่งมอบ IFC',
      },
    },
    illustration: 'ภาพประกอบ (ภาพที่สร้างขึ้น) ไม่ใช่ภาพจับหน้าจอของโปรแกรมดู',
    compare: {
      label: 'เปรียบเทียบ',
      title: 'IFC Viewer Online, Solibri หรือ Flinker?',
      sub: 'เครื่องมือสามตัวที่ซ้อนทับกันน้อยกว่าที่คิด นี่คือสิ่งที่แต่ละรายเผยแพร่เกี่ยวกับตัวเอง',
      rows: {
        madeFor: { label: 'ทำมาเพื่อ', us: 'เปิด IFC แล้วรู้ว่าส่งมอบได้หรือไม่: โปรแกรมดู, Health Score, 44 กฎ, IDS, การแก้ไขและส่งออก', solibri: 'การตรวจโมเดลตามกฎและขั้นตอนตรวจจับการชน', flinker: '“โปรแกรมดู IFC สำหรับ Microsoft”: SharePoint, Teams, Excel, Power BI และเบราว์เซอร์' },
        start: { label: 'สิ่งที่ต้องมีก่อนเริ่ม', us: 'ไม่ต้องมีอะไร: ไม่ต้องติดตั้ง ไม่ต้องมีบัญชี ไฟล์ถูกอ่านในเบราว์เซอร์และไม่ถูกอัปโหลด', solibri: 'ไลเซนส์ จากร้านค้าของ Solibri หรือผ่านฝ่ายขาย', flinker: 'ไม่ต้องมีอะไรสำหรับโปรแกรมดูบนเบราว์เซอร์; Microsoft 365 สำหรับแอป Teams และ SharePoint' },
        price: { label: 'ราคา', us: 'ดู ตรวจ แก้ไข และส่งออกได้ฟรี', solibri: 'Solibri: 99 ถึง 2,772 ยูโรต่อไลเซนส์ต่อปี (ราคาตั้ง ปี 2026)', flinker: 'โปรแกรมดู Community ฟรี; Enterprise คิดราคาตามการติดตั้ง' },
        choose: { label: 'เหมาะเมื่อ', us: 'คุณต้องการคำตอบเกี่ยวกับโมเดลวันนี้ บนคอมพิวเตอร์เครื่องใดก็ได้ และอยากเห็นมันบนแผนที่ 3 มิติของที่ตั้ง', solibri: 'คุณต้องการเมทริกซ์การชนและกฎที่เขียนขึ้นสำหรับโครงการของคุณ', flinker: 'โครงการของคุณอยู่ใน SharePoint และ Teams อยู่แล้ว' },
      },
      note: 'ข้อมูลของ Solibri และ Flinker มาจาก solibri.com/pricing และ flinker.app อ่านเมื่อวันที่ 10 พฤศจิกายน 2026',
      more: 'IFC Viewer Online เป็นทางเลือกแทน Solibri',
    },
  },
}
