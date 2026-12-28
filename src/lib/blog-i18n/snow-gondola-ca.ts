import { buildSnowGondolaPost, type SnowGondolaText } from '../blog-snow-gondola-en'

const CA: SnowGondolaText = {
  lang: 'ca',
  category: 'Bessons digitals',
  post: {
    title: 'Mapa d’esquí 3D amb neu mesurada i un telecabina en IFC',
    seoTitle: 'Mapa d’esquí 3D amb neu mesurada i telecabina',
    seoDescription: 'Obre un mapa d’esquí 3D al navegador: pistes i remuntadors del mapa, gruix de neu mesurat i una estació de telecabina en IFC amb cabines en marxa.',
    excerpt: 'Una estació d’esquí petita del Tirol del Sud, dibuixada a partir del mapa obert. El gruix de neu el van mesurar persones a la muntanya. L’estació del telecabina és un fitxer IFC, i les cabines del mapa hi passen per dins.',
    heroAlt: 'Estació de telecabina en IFC al vespre, amb els llums encesos, cabines al cable i una pista vermella que puja per la muntanya nevada del fons',
    keywords: ['mapa d’esquí 3D', 'mapa de pistes 3D', 'estació d’esquí 3D', 'gruix de neu estacions d’esquí', 'mapa de gruix de neu', 'API estat dels remuntadors', 'estació de telecabina', 'IfcSensor', 'bessó digital'],
    faqs: [
      { q: 'L’estat dels remuntadors d’aquest mapa és en directe?', a: 'No. Els remuntadors segueixen un dia simulat, i la pantalla ho diu. Dels valors que canvien, només el gruix de neu ve d’una font real.' },
      { q: 'D’on surt el gruix de neu?', a: 'De tres punts de mesura de Reinswald que publica l’Open Data Hub South Tyrol amb llicència CC0. Cada valor surt amb la data en què es va mesurar.' },
      { q: 'Hi ha una API oberta amb l’estat dels remuntadors?', a: 'No en vam trobar cap amb una llicència oberta clara. Si portes una estació d’esquí, el teu propi sistema pot alimentar la mateixa escena.' },
      { q: 'Puc posar la meva estació al mapa?', a: 'Sí, amb un IFC que porti les seves coordenades. Si té un element que es diu “Drive wheel”, el cable del mapa hi arriba.' },
    ],
    refNotes: ['Gruix de neu, neu nova i temperatura en punts de tot el Tirol del Sud, amb llicència CC0. Alguns registres tenen anys, així que mira la data.', 'La llista de tipus de sensor de l’IFC. El gruix de neu n’és un.', 'Remuntadors, pistes, edificis i carreteres de la zona, dels seus col·laboradors (ODbL).'],
    intro: [
      'Un mapa d’esquí et diu on són les pistes. Gairebé mai no et diu quanta neu hi ha, ni et deixa entrar a l’estació del telecabina, on comença el dia.',
      'Aquest fa totes dues coses. És Reinswald, una estació d’esquí petita del Tirol del Sud. Les pistes i els remuntadors venen del mapa obert, la neu es va mesurar allà i l’estació del telecabina és un fitxer IFC.',
    ],
    open: ['Pots ', 'obrir la muntanya', ' al navegador, sense compte. Els gruixos de neu són reals i porten data. L’estació és inventada i el dia dels remuntadors és simulat.'],
    takeaways: [
      'Un gruix de neu només serveix si porta data. Al cap de 48 hores, aquest mapa deixa de mostrar-lo com a actual.',
      'En IFC, un mesurador de neu és un IfcSensor. La lectura es queda fora del fitxer i el troba pel seu GlobalId.',
      'Les cabines del mapa travessen l’edifici del fitxer i fan la volta a la seva pròpia politja motriu.',
      'No vam trobar cap font oberta amb l’estat dels remuntadors, així que aquí segueixen un dia simulat.',
    ],
    parts: [
      {
        h: 'Neu que pots comprovar',
        p: [
          ['El matí del 27 de desembre de 2026 algú va mesurar la neu en tres punts d’aquesta muntanya. ', 'La regió ho publica com a dades obertes', ', d’ús lliure, i l’escena les demana quan l’obres.'],
        ],
        table: {
          headers: ['Punt', 'Altitud', 'Neu', 'Neu nova', 'Mesurat'],
          rows: [
            ['Estació de la vall', '1.570 m', '30 cm', '20 cm', '27 des. 2026, 07:54'],
            ['Final del telecabina', '2.130 m', '40 cm', '25 cm', '27 des. 2026, 07:54'],
            ['Final del telecadira Sattele', '2.460 m', '40 cm', '25 cm', '27 des. 2026, 07:54'],
          ],
        },
        after: 'En obrir-la reps la mesura més recent, així que els teus números poden ser uns altres. La part blava de l’escala és el gruix, i la data sempre és al costat.',
      },
      {
        h: 'Per què la data importa més que el número',
        p: [
          'La mateixa font oberta també guarda un registre del 2017. Té el mateix aspecte que els nous. Un mapa que l’ensenya sense data et diu que hi ha neu quan potser no n’hi ha gens.',
          'Per això la regla és senzilla: un gruix de fa més de 48 hores no es mostra com a actual. El mesurador no marca res, i aquesta és la resposta correcta.',
          'El blanc del terra també segueix els tres punts. Entremig es calcula segons l’altitud, i per sota del més baix suposem 5 cm menys per cada 100 metres de baixada. És un dibuix, no un mesurament.',
        ],
      },
      {
        h: 'Un cable que travessa un edifici',
        p: [
          'El mapa sap per on va el telecabina, però no coneix l’edifici d’on surt. Aquest edifici el vam dibuixar nosaltres: 208 objectes, amb l’andana, cinc torns per al forfet, una sala de control i una coberta de fusta.',
          ['El cable del mapa arriba fins a la politja motriu del fitxer, i les cabines hi fan la volta. Al costat de l’estació hi ha el mesurador de neu, ', 'un sensor del tipus estàndard per al gruix de neu', '. Un segon fitxer posa el mateix mesurador a dalt.'],
        ],
      },
      {
        h: 'Un dia als remuntadors',
        p: ['El rellotge recorre un dia sencer en 24 segons. És simulat, i un rètol a la pantalla ho diu tota l’estona.'],
        steps: [
          { title: 'Obren els remuntadors', body: 'Els llums de sobre l’andana es posen verds, la politja gira i surten les primeres cabines.' },
          { title: 'S’aixeca el vent', body: 'Abans de les 13:00 dos remuntadors queden en espera. Els llums es posen taronja i les cabines s’esperen.' },
          { title: 'Tot tanca', body: 'Al final de la tarda els llums es posen vermells i les pistes es cobreixen amb les franges de tancat.' },
        ],
      },
      {
        h: 'De l’andana a tota la muntanya',
        p: [
          'El recorregut puja amb les cabines, de 1.570 a 2.130 metres. Les torres són on les té el mapa; l’alçada que fan i la corba del cable són estimades.',
          ['Al final veus totes les pistes del mapa amb el seu color. Com passen les pistes i els remuntadors del mapa obert al 3D ', 'té el seu propi article', '.'],
        ],
      },
      {
        h: 'El que preguntaria qui porta l’estació',
        p: ['Fes clic al motor de l’andana. La resposta és al fitxer, no en una carpeta en un altre lloc:'],
        table: {
          headers: ['Objecte', 'Què diu', 'Tipus de valor'],
          rows: [
            ['Motor principal', '520 kW, 690 V', 'Valor de demostració'],
            ['Politja motriu', 'Cable a 6 m/s, folre gastat al 18 %', 'Valor de demostració'],
            ['Pròxima inspecció', '10 de maig de 2027', 'Valor de demostració'],
            ['Mesurador de neu', 'Gruix i data', 'Mesurat'],
            ['Llums de sobre l’andana', 'En marxa, en espera, tancat', 'Simulat'],
          ],
        },
        after: 'Tres tipus de valor en un edifici. Cadascun diu de quin tipus és, perquè ningú no prengui un número de demostració per un de real.',
      },
      {
        h: 'Fes-ho amb la teva muntanya',
        p: ['Et cal menys del que sembla:'],
        steps: [
          { title: 'Obre el mapa a la teva estació d’esquí', body: 'Les pistes i els remuntadors surten allà on OpenStreetMap els té.' },
          { title: 'Afegeix l’IFC de la teva estació', body: 'Si el fitxer porta les coordenades, cau al seu lloc. Si no, busca l’adreça i col·loca’l allà.' },
          { title: 'Uneix les teves lectures', body: 'N’hi ha prou amb una llista al web o un servidor MQTT. Digues al visor quina lectura correspon a cada sensor.' },
        ],
        after: ['El tercer pas és igual per a un edifici. ', 'Aquesta terminal d’autobusos està connectada així', ', pas a pas.'],
      },
    ],
    shots: [
      { alt: 'L’estació del telecabina a les 17:19 del dia simulat, amb llums vermells i pistes tancades amb franges vermelles', caption: 'Arrossega la vora: el dia simulat a les 11:29, amb quatre remuntadors en marxa, i a les 17:19, amb tots tancats.', before: { alt: 'La mateixa estació a les 11:29 del dia simulat, amb llums verds i pistes obertes', labels: ['11:29', '17:19'] } },
      { alt: 'Mesurador de neu en IFC al costat de l’estació del telecabina, amb l’escala blava fins a 30 centímetres i la data de la lectura', caption: 'El mesurador de la vall: 30 cm, mesurats el 27 de desembre de 2026 a les 07:54.' },
      { alt: 'El mateix mesurador a la neu oberta prop de l’estació de dalt, blau fins a 40 centímetres', caption: 'El mesurador de dalt: 40 cm. És a prop del remuntador, no al punt de mesura real.' },
      { alt: 'Andana de l’estació de telecabina en IFC, amb cabines vermelles que fan la volta a la politja motriu sota una coberta de fusta', caption: 'L’andana. L’edifici ve del fitxer; el cable i les cabines venen del mapa.' },
      { alt: 'Vista durant la pujada, amb cabines al cable, una torre i pistes en vermell sobre la neu', caption: 'La pujada. Les torres venen del mapa; l’alçada és estimada.' },
      { alt: 'Tota l’estació d’esquí de Reinswald des de l’aire, amb pistes en vermell i tres gruixos de neu amb la data', caption: 'Tota la muntanya, amb els tres punts mesurats.' },
    ],
    honest: { title: 'Neu real, estació inventada', text: 'L’estació d’esquí, la regió i l’empresa dels remuntadors no tenen res a veure amb aquesta pàgina. L’edifici és nostre i no s’assembla al real. No facis servir aquest mapa per decidir si surts a esquiar: pregunta a l’estació d’esquí i llegeix el butlletí d’allaus.' },
    limitsH: 'El que no fa',
    limits: [
      'No et diu quins remuntadors són oberts avui.',
      'No informa sobre allaus ni sobre la qualitat de la neu.',
      'La muntanya està dibuixada amb un relleu mundial, així que hi falten els desnivells petits.',
    ],
    toolWhy: 'Obre l’IFC de la teva estació o del teu edifici i posa’l a la seva muntanya. Gratis, i no es puja res.',
  },
}

export const SNOW_GONDOLA_POST_CA = buildSnowGondolaPost(CA)
