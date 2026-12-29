// The city part of the "IFC on 3D terrain" page: the same map, in towns.
// Captures of the live viewer, controls hidden, nothing retouched. Where the
// site ships the model in the picture, the picture has a link that opens it.

import type { Lang } from './types'
import type { Shot } from './pages'

export interface CityShot extends Shot {
  /** Query that opens the same view in the viewer; only for models that ship with the site. */
  live?: string
  /** Who the elevation in the picture belongs to. */
  relief: string
}

const c = (file: string, relief: string, live?: string): CityShot => ({ file, width: 1600, height: 900, webp: [800, 1600], relief, live })
const ICGC = 'elevation © Institut Cartogràfic i Geològic de Catalunya (CC BY 4.0)'
const GSI = 'elevation © Geospatial Information Authority of Japan'
const MAPZEN = 'terrain: Mapzen terrarium tiles via AWS Open Data (SRTM, USGS, ETOPO1 and others)'

const VELA = '?model=/models/hotel-vela/BCN-IVO-ZZ-XX-M3-A-0002.ifc&map=terrain,buildings&validate=0'
const PEARL = '?model=/models/oriental-pearl/SHA-IVO-ORIENTAL-PEARL-A-0001.ifc&map=terrain,buildings&validate=0'

/** In the order of CITIES[lang].shots. The first one is shown large. */
export const CITY_SHOTS: CityShot[] = [
  c('hotel-vela-ifc-model-barcelona-seafront-3d-map', ICGC, `${VELA}&camera=-260,120,260,0,40,0`),
  c('oriental-pearl-tower-ifc-model-lujiazui-shanghai-3d-map', MAPZEN, `${PEARL}&camera=-620,230,330,150,150,-60`),
  c('senso-ji-temple-asakusa-tokyo-3d-map-golden-hour', GSI),
  c('hirafu-niseko-ski-lifts-pistes-winter-3d-map', GSI),
  c('hotel-vela-ifc-model-barcelona-night-3d-map', ICGC, `${VELA}&look=night&camera=-240,70,230,0,45,0`),
  c('road-tunnel-toll-plaza-ifc-model-mountain-pass-3d-map', MAPZEN, '?scene=/scenes/envalira-tunnel-toll.scene.json'),
  c('shopping-centre-shops-ifc-models-barcelona-3d-map', ICGC, '?scene=/scenes/shopping-centre-shops.scene.json'),
  c('apartment-building-ifc-model-eixample-barcelona-3d-map', ICGC, '?scene=/scenes/barcelona-eixample-house.scene.json'),
  c('kyoto-fushimi-torii-gates-path-3d-map', GSI),
  c('footbridge-ifc-model-kamo-river-kyoto-3d-map', GSI, '?scene=/scenes/kyoto-footbridge.scene.json'),
]

export interface CityCopy {
  label: string
  h2: string
  sub: string
  /** Link under a picture whose model ships with the site. */
  open: string
  shots: { alt: string; cap: string }[]
  /** What in the pictures is data and what is drawn. */
  note: string
}

export const CITIES: Record<Lang, CityCopy> = {
  en: {
    label: 'In the city', h2: 'And the city around your model',
    sub: 'Streets with their lane markings, façades, roofs, trees, stations, quays and ski lifts, built in your browser from OpenStreetMap around your IFC.',
    open: 'Open this view',
    shots: [
      { alt: 'IFC model of Hotel Vela on the Barcelona seafront with the breakwater, the beach and La Barceloneta in 3D, in IFC Viewer Online', cap: 'Hotel Vela, our own IFC model, on its quay in Barcelona: breakwater, beach and streets from the map.' },
      { alt: 'IFC model of the Oriental Pearl Tower beside the Huangpu river among the towers of Lujiazui, Shanghai, on a 3D map in IFC Viewer Online', cap: 'The Oriental Pearl Tower as an IFC, among the towers of Lujiazui in Shanghai.' },
      { alt: 'Sensō-ji temple in Asakusa, Tokyo, at golden hour on a 3D map: pagoda, main hall, trees and torii, in IFC Viewer Online', cap: 'Sensō-ji in Asakusa, Tokyo, in evening light.' },
      { alt: 'Hirafu in Niseko, Hokkaido, in winter on a 3D map with ski lifts, pistes and snow-covered trees, in IFC Viewer Online', cap: 'Hirafu, in Niseko, with its lifts and pistes under snow.' },
      { alt: 'IFC model of Hotel Vela at night with the lit windows of Barcelona behind, on a 3D map in IFC Viewer Online', cap: 'The same Barcelona quay at night.' },
      { alt: 'IFC model of a road tunnel mouth and a toll plaza on a snowy mountain pass in Andorra, on a 3D map in IFC Viewer Online', cap: 'A tunnel mouth and a toll plaza, two invented IFC files, on a mountain pass in Andorra. Drive in: the ground opens for them.' },
      { alt: 'Two-level gallery of a shopping centre with shops as separate IFC models, on a 3D map of Barcelona in IFC Viewer Online', cap: 'A gallery and twelve shops, each its own IFC, inside the outline of a centre in Barcelona. All of them invented.' },
      { alt: 'IFC model of an apartment building of the Eixample in Barcelona between its neighbours on a 3D map in IFC Viewer Online', cap: 'An invented Eixample house in IFC, with its stair and its flats, on a plot in Barcelona.' },
      { alt: 'Paths under rows of red torii gates at Fushimi Inari, Kyoto, on a 3D map in IFC Viewer Online', cap: 'The rows of torii at Fushimi Inari, in Kyoto. No model here: only the map.' },
      { alt: 'IFC model of a steel footbridge over the Kamo river in Kyoto, with the hills behind, on a 3D map in IFC Viewer Online', cap: 'An invented footbridge over the Kamo river, in Kyoto. River and houses come from the map.' },
    ],
    note: 'Positions, outlines and names come from OpenStreetMap, and heights too where they are mapped. Windows, roof details and trees are drawn from what the map says of each place; they are not a survey.',
  },
  es: {
    label: 'En la ciudad', h2: 'Y la ciudad alrededor de tu modelo',
    sub: 'Calles con sus marcas viales, fachadas, tejados, árboles, estaciones, muelles y telesillas, construidos en tu navegador a partir de OpenStreetMap alrededor de tu IFC.',
    open: 'Abrir esta vista',
    shots: [
      { alt: 'Modelo IFC del Hotel Vela en el frente marítimo de Barcelona con la escollera, la playa y la Barceloneta en 3D, en IFC Viewer Online', cap: 'El Hotel Vela, un modelo IFC nuestro, en su muelle de Barcelona: escollera, playa y calles salen del mapa.' },
      { alt: 'Modelo IFC de la Torre Perla Oriental junto al río Huangpu entre las torres de Lujiazui, Shanghái, sobre un mapa 3D en IFC Viewer Online', cap: 'La Torre Perla Oriental en IFC, entre las torres de Lujiazui, en Shanghái.' },
      { alt: 'Templo Sensō-ji de Asakusa, Tokio, con luz de atardecer sobre un mapa 3D: pagoda, sala principal, árboles y torii, en IFC Viewer Online', cap: 'Sensō-ji, en Asakusa, Tokio, con luz de tarde.' },
      { alt: 'Hirafu, en Niseko, Hokkaido, en invierno sobre un mapa 3D con telesillas, pistas y árboles nevados, en IFC Viewer Online', cap: 'Hirafu, en Niseko, con sus remontes y pistas bajo la nieve.' },
      { alt: 'Modelo IFC del Hotel Vela de noche con las ventanas iluminadas de Barcelona detrás, sobre un mapa 3D en IFC Viewer Online', cap: 'El mismo muelle de Barcelona, de noche.' },
      { alt: 'Modelo IFC de la boca de un túnel de carretera y un peaje en un puerto nevado de Andorra, sobre un mapa 3D en IFC Viewer Online', cap: 'La boca de un túnel y un peaje, dos IFC inventados, en un puerto de Andorra. Entra conduciendo: el terreno se abre para ellos.' },
      { alt: 'Galería de dos plantas de un centro comercial con tiendas en modelos IFC separados, sobre un mapa 3D de Barcelona en IFC Viewer Online', cap: 'Una galería y doce tiendas, cada una en su IFC, dentro del contorno de un centro de Barcelona. Todo inventado.' },
      { alt: 'Modelo IFC de un edificio de viviendas del Eixample de Barcelona entre sus vecinos, sobre un mapa 3D en IFC Viewer Online', cap: 'Una casa inventada del Eixample en IFC, con su escalera y sus pisos, en una parcela de Barcelona.' },
      { alt: 'Caminos bajo hileras de torii rojos en Fushimi Inari, Kioto, sobre un mapa 3D en IFC Viewer Online', cap: 'Las hileras de torii de Fushimi Inari, en Kioto. Aquí no hay modelo: solo el mapa.' },
      { alt: 'Modelo IFC de una pasarela de acero sobre el río Kamo de Kioto, con las colinas detrás, en un mapa 3D en IFC Viewer Online', cap: 'Una pasarela inventada sobre el río Kamo, en Kioto. El río y las casas salen del mapa.' },
    ],
    note: 'Las posiciones, los contornos y los nombres vienen de OpenStreetMap, y también las alturas donde están cartografiadas. Ventanas, detalles de cubierta y árboles se dibujan según lo que el mapa dice de cada lugar; no son un levantamiento.',
  },
  de: {
    label: 'In der Stadt', h2: 'Und die Stadt rund um Ihr Modell',
    sub: 'Straßen mit Markierungen, Fassaden, Dächer, Bäume, Bahnhöfe, Kais und Skilifte, im Browser aus OpenStreetMap rund um Ihr IFC aufgebaut.',
    open: 'Diese Ansicht öffnen',
    shots: [
      { alt: 'IFC-Modell des Hotel Vela an der Küste von Barcelona mit Wellenbrecher, Strand und La Barceloneta in 3D, in IFC Viewer Online', cap: 'Hotel Vela, unser eigenes IFC-Modell, an seinem Kai in Barcelona: Wellenbrecher, Strand und Straßen kommen aus der Karte.' },
      { alt: 'IFC-Modell des Oriental Pearl Tower am Huangpu zwischen den Hochhäusern von Lujiazui, Shanghai, auf einer 3D-Karte in IFC Viewer Online', cap: 'Der Oriental Pearl Tower als IFC zwischen den Hochhäusern von Lujiazui in Shanghai.' },
      { alt: 'Tempel Sensō-ji in Asakusa, Tokio, im Abendlicht auf einer 3D-Karte: Pagode, Haupthalle, Bäume und Torii, in IFC Viewer Online', cap: 'Sensō-ji in Asakusa, Tokio, im Abendlicht.' },
      { alt: 'Hirafu in Niseko, Hokkaido, im Winter auf einer 3D-Karte mit Skiliften, Pisten und verschneiten Bäumen, in IFC Viewer Online', cap: 'Hirafu in Niseko mit Liften und Pisten im Schnee.' },
      { alt: 'IFC-Modell des Hotel Vela bei Nacht vor den beleuchteten Fenstern von Barcelona, auf einer 3D-Karte in IFC Viewer Online', cap: 'Derselbe Kai in Barcelona bei Nacht.' },
      { alt: 'IFC-Modell eines Straßentunnelportals und einer Mautstelle auf einem verschneiten Pass in Andorra, auf einer 3D-Karte in IFC Viewer Online', cap: 'Ein Tunnelportal und eine Mautstelle, zwei erfundene IFC-Dateien, auf einem Pass in Andorra. Fahren Sie hinein: Das Gelände öffnet sich.' },
      { alt: 'Zweistöckige Galerie eines Einkaufszentrums mit Läden als einzelnen IFC-Modellen, auf einer 3D-Karte von Barcelona in IFC Viewer Online', cap: 'Eine Galerie und zwölf Läden, jeder als eigene IFC-Datei, im Umriss eines Zentrums in Barcelona. Alle erfunden.' },
      { alt: 'IFC-Modell eines Wohnhauses im Eixample in Barcelona zwischen seinen Nachbarhäusern, auf einer 3D-Karte in IFC Viewer Online', cap: 'Ein erfundenes Eixample-Haus in IFC, mit Treppe und Wohnungen, auf einem Grundstück in Barcelona.' },
      { alt: 'Wege unter Reihen roter Torii in Fushimi Inari, Kyoto, auf einer 3D-Karte in IFC Viewer Online', cap: 'Die Torii-Reihen von Fushimi Inari in Kyoto. Hier steht kein Modell, nur die Karte.' },
      { alt: 'IFC-Modell einer Stahlbrücke für Fußgänger über den Kamo in Kyoto, dahinter die Hügel, auf einer 3D-Karte in IFC Viewer Online', cap: 'Eine erfundene Fußgängerbrücke über den Kamo in Kyoto. Fluss und Häuser stammen aus der Karte.' },
    ],
    note: 'Lage, Umrisse und Namen stammen aus OpenStreetMap, Höhen ebenfalls, wo sie erfasst sind. Fenster, Dachdetails und Bäume werden nach den Angaben der Karte gezeichnet; sie sind keine Vermessung.',
  },
  fr: {
    label: 'En ville', h2: 'Et la ville autour de votre maquette',
    sub: 'Rues avec leur marquage, façades, toits, arbres, gares, quais et télésièges, construits dans votre navigateur à partir d’OpenStreetMap autour de votre IFC.',
    open: 'Ouvrir cette vue',
    shots: [
      { alt: 'Maquette IFC de l’Hotel Vela sur le front de mer de Barcelone avec la digue, la plage et La Barceloneta en 3D, dans IFC Viewer Online', cap: 'L’Hotel Vela, notre propre maquette IFC, sur son quai à Barcelone : digue, plage et rues viennent de la carte.' },
      { alt: 'Maquette IFC de la tour Perle de l’Orient au bord du Huangpu parmi les tours de Lujiazui, Shanghai, sur une carte 3D dans IFC Viewer Online', cap: 'La tour Perle de l’Orient en IFC, parmi les tours de Lujiazui à Shanghai.' },
      { alt: 'Temple Sensō-ji à Asakusa, Tokyo, à la lumière du soir sur une carte 3D : pagode, pavillon principal, arbres et torii, dans IFC Viewer Online', cap: 'Le Sensō-ji à Asakusa, Tokyo, dans la lumière du soir.' },
      { alt: 'Hirafu à Niseko, Hokkaido, en hiver sur une carte 3D avec télésièges, pistes et arbres enneigés, dans IFC Viewer Online', cap: 'Hirafu, à Niseko, avec ses remontées et ses pistes sous la neige.' },
      { alt: 'Maquette IFC de l’Hotel Vela la nuit devant les fenêtres éclairées de Barcelone, sur une carte 3D dans IFC Viewer Online', cap: 'Le même quai de Barcelone, la nuit.' },
      { alt: 'Maquette IFC d’une tête de tunnel routier et d’un péage sur un col enneigé d’Andorre, sur une carte 3D dans IFC Viewer Online', cap: 'Une tête de tunnel et un péage, deux IFC inventés, sur un col d’Andorre. Entrez en voiture : le terrain s’ouvre pour eux.' },
      { alt: 'Galerie de centre commercial sur deux niveaux avec des boutiques en maquettes IFC séparées, sur une carte 3D de Barcelone dans IFC Viewer Online', cap: 'Une galerie et douze boutiques, chacune dans son IFC, dans le contour d’un centre de Barcelone. Toutes inventées.' },
      { alt: 'Maquette IFC d’un immeuble de l’Eixample à Barcelone entre ses voisins, sur une carte 3D dans IFC Viewer Online', cap: 'Un immeuble inventé de l’Eixample en IFC, avec son escalier et ses appartements, sur une parcelle de Barcelone.' },
      { alt: 'Chemins sous des rangées de torii rouges à Fushimi Inari, Kyoto, sur une carte 3D dans IFC Viewer Online', cap: 'Les rangées de torii de Fushimi Inari, à Kyoto. Pas de maquette ici : seulement la carte.' },
      { alt: 'Maquette IFC d’une passerelle en acier sur la rivière Kamo à Kyoto, collines à l’arrière, sur une carte 3D dans IFC Viewer Online', cap: 'Une passerelle inventée sur la Kamo, à Kyoto. La rivière et les maisons viennent de la carte.' },
    ],
    note: 'Les positions, les contours et les noms viennent d’OpenStreetMap, tout comme les hauteurs là où elles sont cartographiées. Fenêtres, détails de toiture et arbres sont dessinés d’après ce que la carte dit de chaque lieu ; ce n’est pas un relevé.',
  },
  pt: {
    label: 'Na cidade', h2: 'E a cidade à volta do seu modelo',
    sub: 'Ruas com a sua marcação, fachadas, telhados, árvores, estações, cais e teleféricos, construídos no navegador a partir do OpenStreetMap à volta do seu IFC.',
    open: 'Abrir esta vista',
    shots: [
      { alt: 'Modelo IFC do Hotel Vela na frente marítima de Barcelona com o quebra-mar, a praia e La Barceloneta em 3D, no IFC Viewer Online', cap: 'O Hotel Vela, um modelo IFC nosso, no seu cais em Barcelona: quebra-mar, praia e ruas vêm do mapa.' },
      { alt: 'Modelo IFC da Torre Pérola Oriental junto ao rio Huangpu entre as torres de Lujiazui, Xangai, num mapa 3D no IFC Viewer Online', cap: 'A Torre Pérola Oriental em IFC, entre as torres de Lujiazui, em Xangai.' },
      { alt: 'Templo Sensō-ji em Asakusa, Tóquio, com luz de fim de tarde num mapa 3D: pagode, salão principal, árvores e torii, no IFC Viewer Online', cap: 'Sensō-ji, em Asakusa, Tóquio, com luz de fim de tarde.' },
      { alt: 'Hirafu, em Niseko, Hokkaido, no inverno num mapa 3D com teleféricos, pistas e árvores com neve, no IFC Viewer Online', cap: 'Hirafu, em Niseko, com os teleféricos e as pistas sob a neve.' },
      { alt: 'Modelo IFC do Hotel Vela à noite com as janelas iluminadas de Barcelona atrás, num mapa 3D no IFC Viewer Online', cap: 'O mesmo cais de Barcelona, à noite.' },
      { alt: 'Modelo IFC do emboque de um túnel rodoviário e de um pedágio em uma passagem com neve em Andorra, em um mapa 3D no IFC Viewer Online', cap: 'O emboque de um túnel e um pedágio, dois IFC inventados, em uma passagem de Andorra. Entre dirigindo: o terreno se abre para eles.' },
      { alt: 'Galeria de dois andares de um shopping com lojas em modelos IFC separados, em um mapa 3D de Barcelona no IFC Viewer Online', cap: 'Uma galeria e doze lojas, cada uma em seu IFC, no contorno de um shopping de Barcelona. Todas inventadas.' },
      { alt: 'Modelo IFC de um prédio residencial do Eixample, em Barcelona, entre os vizinhos, em um mapa 3D no IFC Viewer Online', cap: 'Um prédio inventado do Eixample em IFC, com a escada e os apartamentos, em um lote de Barcelona.' },
      { alt: 'Caminhos sob fileiras de torii vermelhos em Fushimi Inari, Kyoto, em um mapa 3D no IFC Viewer Online', cap: 'As fileiras de torii de Fushimi Inari, em Kyoto. Aqui não há modelo: só o mapa.' },
      { alt: 'Modelo IFC de uma passarela de aço sobre o rio Kamo em Kyoto, com as colinas ao fundo, em um mapa 3D no IFC Viewer Online', cap: 'Uma passarela inventada sobre o rio Kamo, em Kyoto. O rio e as casas vêm do mapa.' },
    ],
    note: 'As posições, os contornos e os nomes vêm do OpenStreetMap, tal como as alturas onde estão cartografadas. Janelas, pormenores de cobertura e árvores são desenhados segundo o que o mapa diz de cada lugar; não são um levantamento.',
  },
  it: {
    label: 'In città', h2: 'E la città intorno al tuo modello',
    sub: 'Strade con la segnaletica, facciate, tetti, alberi, stazioni, banchine e seggiovie, costruiti nel browser da OpenStreetMap intorno al tuo IFC.',
    open: 'Apri questa vista',
    shots: [
      { alt: 'Modello IFC dell’Hotel Vela sul lungomare di Barcellona con la scogliera, la spiaggia e La Barceloneta in 3D, in IFC Viewer Online', cap: 'L’Hotel Vela, un nostro modello IFC, sulla sua banchina a Barcellona: scogliera, spiaggia e strade vengono dalla mappa.' },
      { alt: 'Modello IFC della Oriental Pearl Tower sul fiume Huangpu tra le torri di Lujiazui, Shanghai, su una mappa 3D in IFC Viewer Online', cap: 'La Oriental Pearl Tower in IFC, tra le torri di Lujiazui a Shanghai.' },
      { alt: 'Tempio Sensō-ji ad Asakusa, Tokyo, nella luce della sera su una mappa 3D: pagoda, sala principale, alberi e torii, in IFC Viewer Online', cap: 'Il Sensō-ji ad Asakusa, Tokyo, nella luce della sera.' },
      { alt: 'Hirafu a Niseko, Hokkaido, in inverno su una mappa 3D con seggiovie, piste e alberi innevati, in IFC Viewer Online', cap: 'Hirafu, a Niseko, con gli impianti e le piste sotto la neve.' },
      { alt: 'Modello IFC dell’Hotel Vela di notte con le finestre illuminate di Barcellona alle spalle, su una mappa 3D in IFC Viewer Online', cap: 'La stessa banchina di Barcellona, di notte.' },
      { alt: 'Modello IFC dell’imbocco di una galleria stradale e di un casello su un passo innevato di Andorra, su una mappa 3D in IFC Viewer Online', cap: 'L’imbocco di una galleria e un casello, due IFC inventati, su un passo di Andorra. Entra in auto: il terreno si apre per loro.' },
      { alt: 'Galleria su due livelli di un centro commerciale con negozi in modelli IFC separati, su una mappa 3D di Barcellona in IFC Viewer Online', cap: 'Una galleria e dodici negozi, ognuno nel suo IFC, nel contorno di un centro di Barcellona. Tutti inventati.' },
      { alt: 'Modello IFC di un palazzo dell’Eixample di Barcellona tra i suoi vicini, su una mappa 3D in IFC Viewer Online', cap: 'Una casa inventata dell’Eixample in IFC, con la scala e gli appartamenti, su un lotto di Barcellona.' },
      { alt: 'Sentieri sotto file di torii rossi a Fushimi Inari, Kyoto, su una mappa 3D in IFC Viewer Online', cap: 'Le file di torii di Fushimi Inari, a Kyoto. Qui non c’è un modello: solo la mappa.' },
      { alt: 'Modello IFC di una passerella in acciaio sul fiume Kamo a Kyoto, con le colline dietro, su una mappa 3D in IFC Viewer Online', cap: 'Una passerella inventata sul fiume Kamo, a Kyoto. Il fiume e le case vengono dalla mappa.' },
    ],
    note: 'Posizioni, contorni e nomi vengono da OpenStreetMap, e anche le altezze dove sono mappate. Finestre, dettagli dei tetti e alberi sono disegnati in base a ciò che la mappa dice di ogni luogo; non sono un rilievo.',
  },
  ca: {
    label: 'A la ciutat', h2: 'I la ciutat al voltant del teu model',
    sub: 'Carrers amb les seves marques viàries, façanes, teulades, arbres, estacions, molls i telecadires, construïts al teu navegador a partir d’OpenStreetMap al voltant del teu IFC.',
    open: 'Obrir aquesta vista',
    shots: [
      { alt: 'Model IFC de l’Hotel Vela al front marítim de Barcelona amb l’escullera, la platja i la Barceloneta en 3D, a IFC Viewer Online', cap: 'L’Hotel Vela, un model IFC nostre, al seu moll de Barcelona: escullera, platja i carrers surten del mapa.' },
      { alt: 'Model IFC de la Torre Perla Oriental al costat del riu Huangpu entre les torres de Lujiazui, Xangai, sobre un mapa 3D a IFC Viewer Online', cap: 'La Torre Perla Oriental en IFC, entre les torres de Lujiazui, a Xangai.' },
      { alt: 'Temple Sensō-ji d’Asakusa, Tòquio, amb llum de capvespre sobre un mapa 3D: pagoda, sala principal, arbres i torii, a IFC Viewer Online', cap: 'Sensō-ji, a Asakusa, Tòquio, amb llum de tarda.' },
      { alt: 'Hirafu, a Niseko, Hokkaido, a l’hivern sobre un mapa 3D amb telecadires, pistes i arbres nevats, a IFC Viewer Online', cap: 'Hirafu, a Niseko, amb els remuntadors i les pistes sota la neu.' },
      { alt: 'Model IFC de l’Hotel Vela de nit amb les finestres il·luminades de Barcelona al darrere, sobre un mapa 3D a IFC Viewer Online', cap: 'El mateix moll de Barcelona, de nit.' },
      { alt: 'Model IFC de la boca d’un túnel de carretera i un peatge en un port nevat d’Andorra, sobre un mapa 3D a IFC Viewer Online', cap: 'La boca d’un túnel i un peatge, dos IFC inventats, en un port d’Andorra. Entra-hi conduint: el terreny s’obre per a ells.' },
      { alt: 'Galeria de dues plantes d’un centre comercial amb botigues en models IFC separats, sobre un mapa 3D de Barcelona a IFC Viewer Online', cap: 'Una galeria i dotze botigues, cadascuna al seu IFC, dins el contorn d’un centre de Barcelona. Tot inventat.' },
      { alt: 'Model IFC d’un edifici d’habitatges de l’Eixample de Barcelona entre els seus veïns, sobre un mapa 3D a IFC Viewer Online', cap: 'Una casa inventada de l’Eixample en IFC, amb l’escala i els pisos, en una parcel·la de Barcelona.' },
      { alt: 'Camins sota fileres de torii vermells a Fushimi Inari, Kyoto, sobre un mapa 3D a IFC Viewer Online', cap: 'Les fileres de torii de Fushimi Inari, a Kyoto. Aquí no hi ha cap model: només el mapa.' },
      { alt: 'Model IFC d’una passarel·la d’acer sobre el riu Kamo a Kyoto, amb els turons al darrere, sobre un mapa 3D a IFC Viewer Online', cap: 'Una passarel·la inventada sobre el riu Kamo, a Kyoto. El riu i les cases surten del mapa.' },
    ],
    note: 'Les posicions, els contorns i els noms venen d’OpenStreetMap, i també les alçades on estan cartografiades. Finestres, detalls de coberta i arbres es dibuixen segons el que el mapa diu de cada lloc; no són un aixecament.',
  },
  zh: {
    label: '在城市中', h2: '还有模型周围的整座城市',
    sub: '带标线的道路、建筑立面、屋顶、树木、车站、码头和缆车，都在浏览器中根据 OpenStreetMap 围绕您的 IFC 生成。',
    open: '打开此视图',
    shots: [
      { alt: '巴塞罗那海滨 Hotel Vela 的 IFC 模型，周围是三维的防波堤、海滩和 La Barceloneta 街区，IFC Viewer Online', cap: 'Hotel Vela 是我们自己制作的 IFC 模型，位于巴塞罗那的码头上：防波堤、海滩和街道来自地图。' },
      { alt: '黄浦江边东方明珠塔的 IFC 模型，周围是上海陆家嘴的高楼，三维地图，IFC Viewer Online', cap: '以 IFC 呈现的东方明珠塔，矗立在上海陆家嘴的高楼之间。' },
      { alt: '傍晚光线下东京浅草寺的三维地图：五重塔、本堂、树木和鸟居，IFC Viewer Online', cap: '傍晚光线下的东京浅草寺。' },
      { alt: '北海道二世古比罗夫冬季三维地图，有缆车、雪道和积雪的树木，IFC Viewer Online', cap: '雪中的二世古比罗夫，可见缆车和雪道。' },
      { alt: '夜晚的 Hotel Vela IFC 模型，背后是巴塞罗那亮灯的窗户，三维地图，IFC Viewer Online', cap: '同一处巴塞罗那码头的夜景。' },
      { alt: 'IFC Viewer Online 三维地图上，安道尔雪山垭口的公路隧道洞口和收费站 IFC 模型', cap: '安道尔一处山口上的隧道洞口和收费站，是两个虚构的 IFC 文件。以开车视角进洞，地面会为它们让开。' },
      { alt: 'IFC Viewer Online 的巴塞罗那三维地图上，购物中心两层中庭街，每家店都是独立的 IFC 模型', cap: '一条中庭街和十二家店，每家一个 IFC，放在巴塞罗那一座购物中心的轮廓里。全部为虚构。' },
      { alt: 'IFC Viewer Online 三维地图上，巴塞罗那扩展区一栋夹在邻楼之间的住宅 IFC 模型', cap: '扩展区一栋虚构的住宅 IFC，带楼梯和住户，立在巴塞罗那的一块地上。' },
      { alt: 'IFC Viewer Online 三维地图上，京都伏见稻荷一排排红色鸟居下的小路', cap: '京都伏见稻荷的千本鸟居。这里没有模型，只有地图。' },
      { alt: 'IFC Viewer Online 的 3D 地图上，京都鸭川上的钢制人行桥 IFC 模型，背后是山丘', cap: '京都鸭川上一座虚构的人行桥。河流和房屋来自地图。' },
    ],
    note: '位置、轮廓和名称来自 OpenStreetMap，已标注的高度也来自其中。窗户、屋顶细节和树木是根据地图对各处的描述绘制的，并非测绘成果。',
  },
  ja: {
    label: '街の中で', h2: 'モデルの周りの街並みも',
    sub: '路面標示のある道路、外壁、屋根、樹木、駅、岸壁、スキーリフトを、OpenStreetMap をもとにブラウザ内で IFC の周りに組み立てます。',
    open: 'この視点で開く',
    shots: [
      { alt: 'バルセロナの海辺に置いた Hotel Vela の IFC モデルと、防波堤、砂浜、バルセロネータの 3D の街並み、IFC Viewer Online', cap: '自社制作の IFC モデル「Hotel Vela」をバルセロナの岸壁に配置。防波堤、砂浜、道路は地図のデータです。' },
      { alt: '黄浦江のほとり、上海・陸家嘴の高層ビル群に立つ東方明珠塔の IFC モデル、3D 地図、IFC Viewer Online', cap: '上海・陸家嘴の高層ビル群に立つ東方明珠塔の IFC モデル。' },
      { alt: '夕方の光に包まれた東京・浅草寺の 3D 地図。五重塔、本堂、樹木、鳥居、IFC Viewer Online', cap: '夕方の光に包まれた東京・浅草寺。' },
      { alt: '冬の北海道ニセコ・ヒラフの 3D 地図。リフト、コース、雪をかぶった樹木、IFC Viewer Online', cap: '雪のニセコ・ヒラフ。リフトとコースが見えます。' },
      { alt: '夜の Hotel Vela の IFC モデルと、背後に明かりのともるバルセロナの窓、3D 地図、IFC Viewer Online', cap: '同じバルセロナの岸壁の夜景。' },
      { alt: 'IFC Viewer Onlineの3D地図上で、アンドラの雪の峠に置いた道路トンネル坑口と料金所のIFCモデル', cap: 'アンドラの峠に置いたトンネル坑口と料金所。どちらも架空のIFCです。車の目線で中へ入ると、地面が場所を空けます。' },
      { alt: 'IFC Viewer Onlineの3D地図上のバルセロナで、店舗ごとに別のIFCモデルになっている2層のショッピングセンターのギャラリー', cap: 'ギャラリーと12の店舗。それぞれが別のIFCで、バルセロナの施設の輪郭の中に収まっています。すべて架空です。' },
      { alt: 'IFC Viewer Onlineの3D地図上で、両隣の建物に挟まれたバルセロナ、アシャンプラ地区の集合住宅のIFCモデル', cap: 'アシャンプラ地区の架空の集合住宅をIFCで。階段と住戸があり、バルセロナの敷地に建っています。' },
      { alt: 'IFC Viewer Onlineの3D地図で見る、京都・伏見稲荷の赤い鳥居が並ぶ参道', cap: '京都・伏見稲荷の千本鳥居。ここにモデルはなく、地図だけです。' },
      { alt: '京都・鴨川に架かる鋼製歩道橋の IFC モデルと背後の山並み、IFC Viewer Online の 3D 地図', cap: '京都・鴨川に架けた架空の歩道橋。川と家並みは地図のデータです。' },
    ],
    note: '位置、輪郭、名称は OpenStreetMap のデータで、高さも登録されている場所ではそれを使います。窓、屋根の細部、樹木は地図の情報をもとに描いたもので、測量結果ではありません。',
  },
  th: {
    label: 'ในเมือง', h2: 'และเมืองรอบโมเดลของคุณ',
    sub: 'ถนนพร้อมเส้นจราจร ผนังอาคาร หลังคา ต้นไม้ สถานี ท่าเรือ และลิฟต์สกี สร้างขึ้นในเบราว์เซอร์จาก OpenStreetMap รอบไฟล์ IFC ของคุณ',
    open: 'เปิดมุมมองนี้',
    shots: [
      { alt: 'โมเดล IFC ของ Hotel Vela ริมทะเลบาร์เซโลนา พร้อมเขื่อนกันคลื่น ชายหาด และย่าน La Barceloneta แบบ 3 มิติ ใน IFC Viewer Online', cap: 'Hotel Vela โมเดล IFC ที่เราสร้างเอง บนท่าเรือในบาร์เซโลนา เขื่อนกันคลื่น ชายหาด และถนนมาจากแผนที่' },
      { alt: 'โมเดล IFC ของหอไข่มุกตะวันออกริมแม่น้ำหวงผู่ ท่ามกลางตึกสูงในลู่เจียจุ่ย เซี่ยงไฮ้ บนแผนที่ 3 มิติ ใน IFC Viewer Online', cap: 'หอไข่มุกตะวันออกในรูปแบบ IFC ท่ามกลางตึกสูงในลู่เจียจุ่ย เซี่ยงไฮ้' },
      { alt: 'วัดเซ็นโซจิ อาซากุสะ โตเกียว ในแสงยามเย็นบนแผนที่ 3 มิติ มีเจดีย์ วิหารหลัก ต้นไม้ และโทริอิ ใน IFC Viewer Online', cap: 'วัดเซ็นโซจิ อาซากุสะ โตเกียว ในแสงยามเย็น' },
      { alt: 'ฮิราฟุ นิเซโกะ ฮอกไกโด ในฤดูหนาวบนแผนที่ 3 มิติ มีลิฟต์สกี ลานสกี และต้นไม้ที่มีหิมะปกคลุม ใน IFC Viewer Online', cap: 'ฮิราฟุ ในนิเซโกะ กับลิฟต์และลานสกีใต้หิมะ' },
      { alt: 'โมเดล IFC ของ Hotel Vela ยามค่ำคืน มีหน้าต่างที่เปิดไฟของบาร์เซโลนาอยู่ด้านหลัง บนแผนที่ 3 มิติ ใน IFC Viewer Online', cap: 'ท่าเรือเดียวกันในบาร์เซโลนายามค่ำคืน' },
      { alt: 'โมเดล IFC ของปากอุโมงค์ถนนและด่านเก็บเงินบนช่องเขาที่มีหิมะในอันดอร์รา บนแผนที่ 3D ใน IFC Viewer Online', cap: 'ปากอุโมงค์และด่านเก็บเงิน เป็นไฟล์ IFC สมมติสองไฟล์บนช่องเขาในอันดอร์รา ขับเข้าไปได้ พื้นดินจะเปิดทางให้' },
      { alt: 'โถงทางเดินสองชั้นของศูนย์การค้าที่แต่ละร้านเป็นโมเดล IFC แยกกัน บนแผนที่ 3D ของบาร์เซโลนาใน IFC Viewer Online', cap: 'โถงทางเดินและร้านสิบสองร้าน แต่ละร้านเป็น IFC ของตัวเอง อยู่ในเส้นขอบของศูนย์การค้าในบาร์เซโลนา ทั้งหมดเป็นสิ่งสมมติ' },
      { alt: 'โมเดล IFC ของอาคารที่อยู่อาศัยย่าน Eixample ในบาร์เซโลนาระหว่างอาคารข้างเคียง บนแผนที่ 3D ใน IFC Viewer Online', cap: 'อาคารสมมติย่าน Eixample ใน IFC พร้อมบันไดและห้องชุด บนที่ดินในบาร์เซโลนา' },
      { alt: 'ทางเดินใต้แถวเสาโทริอิสีแดงที่ฟุชิมิอินาริ เกียวโต บนแผนที่ 3D ใน IFC Viewer Online', cap: 'แถวเสาโทริอิที่ฟุชิมิอินาริ เกียวโต ที่นี่ไม่มีโมเดล มีเพียงแผนที่' },
      { alt: 'โมเดล IFC ของสะพานคนเดินเหล็กข้ามแม่น้ำคาโมในเกียวโต มีภูเขาด้านหลัง บนแผนที่ 3D ใน IFC Viewer Online', cap: 'สะพานคนเดินสมมติข้ามแม่น้ำคาโมในเกียวโต แม่น้ำและบ้านเรือนมาจากแผนที่' },
    ],
    note: 'ตำแหน่ง เส้นขอบ และชื่อมาจาก OpenStreetMap รวมถึงความสูงในจุดที่มีข้อมูล ส่วนหน้าต่าง รายละเอียดหลังคา และต้นไม้วาดตามข้อมูลของแผนที่ในแต่ละแห่ง ไม่ใช่ผลการสำรวจ',
  },
}
