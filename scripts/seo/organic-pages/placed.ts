// Larger models of ours that stand in a real place of the 3D map: offered on the
// sample files page with the scene that opens them. Numbers are read from the files.
import type { PageLang } from './samples'

type T = Record<PageLang, string>
export interface Placed { files: string[]; scene: string; post?: string; img: string; name: T; use: T }

const gis = (n: string) => `/images/gis/${n}-3d-map-800.webp`, hero = (n: string) => `/blog/images/${n}-800x450.jpg`
const tunnel = (n: string) => `/models/envalira/tunnel-${n}.ifc`

export const PLACED: Placed[] = [
  { files: ['/models/kyoto-footbridge/kyoto-footbridge.ifc'], scene: 'kyoto-footbridge', post: 'ifc-bridge-model-example', img: hero('kyoto-footbridge'),
    name: { en: 'Footbridge in Kyoto', es: 'Pasarela en Kioto', de: 'Fußgängerbrücke in Kyoto', fr: 'Passerelle à Kyoto' },
    use: {
      en: 'IfcBridge with its parts, from piles to handrail. For testing IFC 4.3 bridges.',
      es: 'IfcBridge con sus partes, de los pilotes al pasamanos. Para probar puentes en IFC 4.3.',
      de: 'IfcBridge mit ihren Teilen, vom Pfahl bis zum Handlauf. Zum Testen von Brücken in IFC 4.3.',
      fr: 'IfcBridge et ses parties, des pieux à la main courante. Pour tester des ponts en IFC 4.3.' } },
  { files: ['structure', 'road', 'ventilation', 'electrical', 'safety', 'drainage'].map(tunnel), scene: 'envalira-tunnel-day', post: 'tunnel-bim-model-ventilation-systems', img: hero('tunnel-at-work'),
    name: { en: 'Road tunnel in six files', es: 'Túnel de carretera en seis archivos', de: 'Straßentunnel in sechs Dateien', fr: 'Tunnel routier en six fichiers' },
    use: {
      en: 'Structure, road, ventilation, electricity, safety and drainage. For testing several disciplines and connected systems.',
      es: 'Estructura, carretera, ventilación, electricidad, seguridad y drenaje. Para probar varias disciplinas y sistemas conectados.',
      de: 'Bauwerk, Straße, Lüftung, Elektro, Sicherheit und Entwässerung. Zum Testen mehrerer Gewerke und verbundener Systeme.',
      fr: 'Structure, route, ventilation, électricité, sécurité et drainage. Pour tester plusieurs lots et des systèmes reliés.' } },
  { files: ['/models/canal-house/canal-house-drains.ifc'], scene: 'delft-canal-house', post: 'house-drains-sewer-level-ifc-wfs', img: hero('canal-house'),
    name: { en: 'House with its drains', es: 'Casa con sus desagües', de: 'Haus mit seinen Abflüssen', fr: 'Maison avec ses évacuations' },
    use: {
      en: 'A brick house with a basement, a pump and three drain systems, over the real sewer of its street. For testing pipes, slopes and levels.',
      es: 'Una casa de ladrillo con sótano, bomba y tres sistemas de desagüe, sobre el alcantarillado real de su calle. Para probar tuberías, pendientes y cotas.',
      de: 'Ein Backsteinhaus mit Keller, Pumpe und drei Abflusssystemen, über dem echten Kanal seiner Straße. Zum Testen von Rohren, Gefälle und Höhen.',
      fr: 'Une maison en brique avec cave, pompe et trois réseaux d’évacuation, au-dessus du vrai égout de sa rue. Pour tester tuyaux, pentes et niveaux.' } },
  { files: ['/models/wind-turbine/wind-turbine-navarre.ifc', '/models/wind-turbine/wind-turbine-old-size.ifc'], scene: 'wind-turbine-navarre', post: 'wind-turbine-ifc-model', img: hero('wind-turbine'),
    name: { en: 'Wind turbine on a ridge', es: 'Aerogenerador en una sierra', de: 'Windrad auf einem Bergrücken', fr: 'Éolienne sur une crête' },
    use: {
      en: 'A turbine 199.5 m high, from the footing to the machine room, and a small one from the 1990s. For testing sections and tall models.',
      es: 'Un aerogenerador de 199,5 m, de la zapata a la sala de máquinas, y uno pequeño de los años noventa. Para probar cortes y modelos muy altos.',
      de: 'Ein 199,5 m hohes Windrad, vom Fundament bis zum Maschinenhaus, und ein kleines aus den 1990er-Jahren. Zum Testen von Schnitten und sehr hohen Modellen.',
      fr: 'Une éolienne de 199,5 m, de la fondation à la nacelle, et une petite des années 1990. Pour tester les coupes et les maquettes très hautes.' } },
  { files: ['/models/ski/reinswald-gondola-station.ifc', '/models/ski/reinswald-snow-gauge-top.ifc'], scene: 'reinswald-gondola', post: '3d-ski-map-measured-snow-gondola', img: hero('snow-gondola'),
    name: { en: 'Gondola station in the snow', es: 'Estación de telecabina en la nieve', de: 'Gondelbahnstation im Schnee', fr: 'Gare de télécabine dans la neige' },
    use: {
      en: 'A lift station with its motor, gates and lights, and two snow gauges. For testing sensors and their readings.',
      es: 'Una estación con su motor, tornos y luces, y dos medidores de nieve. Para probar sensores y sus lecturas.',
      de: 'Eine Station mit Motor, Drehkreuzen und Leuchten, dazu zwei Schneepegel. Zum Testen von Sensoren und ihren Messwerten.',
      fr: 'Une gare avec son moteur, ses tourniquets et ses feux, et deux perches à neige. Pour tester des capteurs et leurs relevés.' } },
  { files: ['/models/tokyo/tochomae-station.ifc', '/models/tokyo/tochomae-a4-entrance.ifc'], scene: 'tokyo-tochomae-station', post: 'ifc-station-live-trains-tokyo', img: hero('station-live-trains'),
    name: { en: 'Metro station in Tokyo', es: 'Estación de metro en Tokio', de: 'U-Bahn-Station in Tokio', fr: 'Station de métro à Tokyo' },
    use: {
      en: 'Platforms, stairs, lifts and a street entrance. The scene adds the trains.',
      es: 'Andenes, escaleras, ascensores y una boca en la calle. La escena añade los trenes.',
      de: 'Bahnsteige, Treppen, Aufzüge und ein Zugang an der Straße. Die Szene ergänzt die Züge.',
      fr: 'Quais, escaliers, ascenseurs et une bouche dans la rue. La scène ajoute les trains.' } },
  { files: ['/models/barcelona-flat/renovated-flat-three-states.ifc'], scene: 'barcelona-flat-renovation', post: 'ifc-renovation-existing-demolished-new', img: hero('flat-renovation'),
    name: { en: 'Flat under renovation in Barcelona', es: 'Reforma de un piso en Barcelona', de: 'Wohnungsumbau in Barcelona', fr: 'Appartement en rénovation à Barcelone' },
    use: {
      en: 'Existing, demolished, new and temporary in one file. For testing the Status property and filters.',
      es: 'Existente, derribado, nuevo y temporal en un solo archivo. Para probar la propiedad Status y los filtros.',
      de: 'Bestand, Abbruch, Neubau und Temporäres in einer Datei. Zum Testen der Eigenschaft Status und von Filtern.',
      fr: 'Existant, démoli, neuf et temporaire dans un seul fichier. Pour tester la propriété Status et les filtres.' } },
  { files: ['/models/hillside-house/hillside-house.ifc', '/models/hillside-house/hillside-excavation.ifc'], scene: 'hillside-house', post: 'ifc-cut-and-fill-sloping-site', img: hero('hillside-house'),
    name: { en: 'House on a steep slope', es: 'Casa en una ladera empinada', de: 'Haus am steilen Hang', fr: 'Maison sur une forte pente' },
    use: {
      en: 'A house, its retaining walls and its excavation. For testing IfcEarthworksCut, IfcEarthworksFill and volumes.',
      es: 'Una casa, sus muros de contención y su excavación. Para probar IfcEarthworksCut, IfcEarthworksFill y volúmenes.',
      de: 'Ein Haus, seine Stützmauern und sein Aushub. Zum Testen von IfcEarthworksCut, IfcEarthworksFill und Volumen.',
      fr: 'Une maison, ses murs de soutènement et son terrassement. Pour tester IfcEarthworksCut, IfcEarthworksFill et les volumes.' } },
  { files: ['/models/housing/eixample-house-party-walls.ifc'], scene: 'barcelona-eixample-house', post: 'ifc-housing-stairs-common-areas', img: gis('apartment-building-ifc-model-eixample-barcelona'),
    name: { en: 'Apartment house in Barcelona', es: 'Casa de vecinos en Barcelona', de: 'Mietshaus in Barcelona', fr: 'Immeuble de logements à Barcelone' },
    use: {
      en: 'Flats, stair, lift, storage rooms and courtyards between two neighbours.',
      es: 'Pisos, escalera, ascensor, trasteros y patios entre dos medianeras.',
      de: 'Wohnungen, Treppe, Aufzug, Kellerabteile und Höfe zwischen zwei Nachbarhäusern.',
      fr: 'Appartements, escalier, ascenseur, caves et cours entre deux voisins.' } },
  { files: ['mall-gallery', 'unit-a-01-restaurant', 'unit-a-02-bookshop', 'unit-a-03-shoes', 'unit-a-04-clothes', 'unit-b-01-supermarket', 'unit-b-02-pharmacy', 'unit-b-03-electronics', 'unit-b-04-cafe', 'unit-b-05-sport', 'unit-b-06-clothes', 'unit-b-07-hairdresser', 'unit-b-08-optician'].map((n) => `/models/mall-shops/${n}.ifc`),
    scene: 'shopping-centre-shops', post: 'ifc-shop-units-shopping-centre', img: gis('shopping-centre-shops-ifc-models-barcelona'),
    name: { en: 'Shopping centre with twelve shops', es: 'Centro comercial con doce tiendas', de: 'Einkaufszentrum mit zwölf Läden', fr: 'Centre commercial et douze boutiques' },
    use: {
      en: 'A gallery and one file for each shop. For testing many small files in one place.',
      es: 'Una galería y un archivo por tienda. Para probar muchos archivos pequeños en un mismo sitio.',
      de: 'Eine Galerie und je eine Datei pro Laden. Zum Testen vieler kleiner Dateien an einem Ort.',
      fr: 'Une galerie et un fichier par boutique. Pour tester beaucoup de petits fichiers au même endroit.' } },
  { files: ['/models/envalira/envalira-tunnel-demo.ifc', '/models/envalira/envalira-toll-demo.ifc'], scene: 'envalira-tunnel-toll', post: 'ifc-road-tunnel-model-3d-map', img: gis('road-tunnel-toll-plaza-ifc-model-mountain-pass'),
    name: { en: 'Tunnel mouth and toll plaza', es: 'Boca de túnel y peaje', de: 'Tunnelportal und Mautstelle', fr: 'Tête de tunnel et péage' },
    use: {
      en: 'Two files on a mountain pass, above and below the ground of the map.',
      es: 'Dos archivos en un puerto de montaña, por encima y por debajo del suelo del mapa.',
      de: 'Zwei Dateien auf einem Bergpass, über und unter dem Boden der Karte.',
      fr: 'Deux fichiers sur un col de montagne, au-dessus et au-dessous du sol de la carte.' } },
]

export interface PlacedCopy { title: string; sub: string; open: string; read: string; files: (n: number) => string; pick: string; invented: string }
export const PLACED_COPY: Record<PageLang, PlacedCopy> = {
  en: { title: 'Larger models, each in its place on the map', sub: 'Bridges, tunnels, stations and buildings that open on a 3D map, with the ground and the streets around them.',
    open: 'Open on the map', read: 'Read about it', files: (n) => `${n} files`, pick: 'Files to download', invented: 'The places are real; the constructions are ours and invented. None of them is a design to build from.' },
  es: { title: 'Modelos más grandes, cada uno en su sitio del mapa', sub: 'Puentes, túneles, estaciones y edificios que se abren sobre un mapa 3D, con su terreno y sus calles alrededor.',
    open: 'Abrir en el mapa', read: 'Leer el artículo', files: (n) => `${n} archivos`, pick: 'Archivos para descargar', invented: 'Los lugares son reales; las construcciones son nuestras e inventadas. Ninguna es un proyecto para construir.' },
  de: { title: 'Größere Modelle, jedes an seinem Ort auf der Karte', sub: 'Brücken, Tunnel, Stationen und Gebäude, die sich auf einer 3D-Karte öffnen, mit Gelände und Straßen ringsum.',
    open: 'Auf der Karte öffnen', read: 'Artikel lesen', files: (n) => `${n} Dateien`, pick: 'Dateien zum Herunterladen', invented: 'Die Orte sind echt, die Bauwerke sind von uns erfunden. Keines davon ist eine Ausführungsplanung.' },
  fr: { title: 'Des maquettes plus grandes, chacune à sa place sur la carte', sub: 'Ponts, tunnels, stations et bâtiments qui s’ouvrent sur une carte 3D, avec le terrain et les rues autour.',
    open: 'Ouvrir sur la carte', read: 'Lire l’article', files: (n) => `${n} fichiers`, pick: 'Fichiers à télécharger', invented: 'Les lieux sont réels ; les ouvrages sont les nôtres, inventés. Aucun n’est un projet à construire.' },
}
