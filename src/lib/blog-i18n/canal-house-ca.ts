import { buildCanalHousePost, type CanalHouseText } from '../blog-canal-house-en'

const CA: CanalHouseText = {
  lang: 'ca',
  category: 'Eines i comparatives',
  post: {
    title: 'Desguassa sola? Una casa en IFC sobre el clavegueram real del seu carrer',
    seoTitle: 'Desguassos d’una casa i cota del clavegueram, en IFC',
    seoDescription: 'El teu soterrani és per sota del clavegueram? Mira una casa en IFC sobre la xarxa real del carrer, amb cada tub a la seva cota, des d’un WFS.',
    excerpt: 'Una casa amb soterrani a Delft, en un fitxer IFC, sobre el clavegueram real del seu carrer. La planta baixa desguassa sola. El soterrani, no.',
    heroAlt: 'Una casa de maó tallada per la meitat sobre un carrer de vidre, amb desguassos verds, vermells i blaus i el col·lector públic taronja al costat',
    keywords: ['soterrani per sota del clavegueram', 'cota de solera', 'clavegueram en 3D', 'xarxes subterrànies 3D', 'visor WFS 3D', 'WFS i IFC', 'sanejament BIM', 'IfcPipeSegment', 'IfcDistributionSystem', 'bomba soterrani'],
    faqs: [
      { q: 'Què és la cota de solera d’un col·lector?', a: 'L’alçada del fons interior del tub, per on corre l’aigua. Es mesura sobre el nivell zero del país, no des del carrer.' },
      { q: 'Com sé si un soterrani pot desguassar sol?', a: 'Compara cotes. El seu desguàs ha d’arribar al carrer per sobre del col·lector, i els aparells han d’estar per sobre del nivell del carrer. Si no, cal una bomba o una protecció contra el retorn, segons la teva normativa.' },
      { q: 'Puc obrir un WFS juntament amb un fitxer IFC?', a: 'Sí. Enganxa l’adreça del WFS a les capes de dades del visor. La capa cau al mateix lloc que el model, sense compte.' },
      { q: 'Puc fer servir aquest mapa per excavar?', a: 'No. Demana abans l’avís oficial del teu país. Als Països Baixos es diu KLIC.' },
    ],
    refNotes: [
      'Una llista de comprovació de desguassos, en neerlandès. Demana bomba o protecció contra el retorn per sota de 150 mm sobre el carrer, i cita la NEN 3215, article 4.1.4.',
      'La guia d’un fabricant, amb el bucle del tub a pressió per sobre del nivell de retorn.',
      'El registre de clavegueram que comparteixen els municipis neerlandesos, amb els seus serveis web.',
      'La classe que uneix tubs, pous i aparells en un sistema amb una finalitat.',
      'El servei neerlandès que diu on hi ha cables i tubs abans d’excavar.',
      'Els edificis, els carrers i els arbres, dels seus col·laboradors (ODbL).',
    ],
    intro: [
      'Un soterrani amb bany sembla fàcil. Fins que algú pregunta a quina alçada és el clavegueram i ningú no ho sap.',
      'Als Països Baixos es pot consultar. Així que vam dibuixar una casa a Delft en un fitxer IFC, la vam posar al mapa i vam deixar que hi entrés al costat el clavegueram real del carrer.',
    ],
    open: ['Pots ', 'obrir la casa amb el seu clavegueram', ' al navegador, sense compte. La casa és inventada. El clavegueram, no.'],
    takeaways: [
      'El que compta és la cota del fons del col·lector, no com de fondo sembli.',
      'La planta baixa arriba al carrer 49 centímetres per sobre del col·lector i desguassa sola.',
      'El desguàs del soterrani acaba 1,11 metres per sota, i una bomba ha de pujar l’aigua.',
      'Els tubs arriben d’un WFS públic. La teva pròpia xarxa es pot dibuixar igual.',
    ],
    parts: [
      {
        h: 'Vuit cotes expliquen tota la història',
        p: ['Totes les alçades són en metres sobre NAP, el nivell zero neerlandès. Llegeix la taula de dalt a baix, com ho faria l’aigua:'],
        table: {
          headers: ['Què', 'Cota', 'D’on surt'],
          rows: [
            ['Punt més alt del tub a pressió', '+0,85', 'Casa'],
            ['Planta baixa', '+0,60', 'Casa'],
            ['Carrer', '+0,30', 'Mesura làser'],
            ['Desguàs verd, on s’uneix al col·lector', '−0,63', 'Casa'],
            ['Part alta del col·lector', '−1,13', 'Registre'],
            ['Fons del col·lector', '−1,53', 'Registre'],
            ['Terra del soterrani', '−2,00', 'Casa'],
            ['Desguàs vermell, on entra al pou', '−2,64', 'Casa'],
          ],
        },
        after: 'El que és per sobre del col·lector hi pot caure. El que és per sota, no.',
      },
      {
        h: 'La planta baixa desguassa sola',
        p: [
          'La cuina, el lavabo i el bany de dalt comparteixen el tub verd. Baixa un centímetre per cada metre i arriba amb marge.',
          ['Hi ha una segona regla. Quan plou molt, un col·lector es pot omplir fins al carrer. Als Països Baixos, ', 'el que és a menys de 15 centímetres sobre el carrer', ' necessita una bomba o una protecció contra el retorn. Aquest terra és a 30.'],
        ],
      },
      {
        h: 'El soterrani necessita una bomba',
        p: [
          'La dutxa, el vàter i la rentadora de baix desguassen en un pou sota el terra. Un flotador engega la bomba quan puja l’aigua.',
          ['El tub taronja fa una cosa que sembla estranya: puja ', 'per sobre del nivell del carrer', ' i torna a baixar. Aquest bucle hi és perquè un col·lector ple no pugui tornar a entrar a la casa. La vàlvula ajuda, però el bucle no en depèn.'],
        ],
      },
      {
        h: 'La pluja té el seu tub fins al carrer',
        p: ['El blau és pluja. El registre mostra un sol col·lector en aquest carrer per a les dues aigües, i avui els dos tubs acaben al mateix lloc. La casa les separa igualment. Si un dia el municipi hi posa un tub de pluja, ningú no haurà d’aixecar el terra.'],
      },
      {
        h: 'D’on surt el clavegueram',
        p: [
          ['Els municipis neerlandesos apunten els seus tubs en ', 'un registre comú', ', obert a tothom. Respon per WFS, un servei que lliura dades de mapa amb tots els camps. L’escena les demana en obrir-se.'],
          'En aquesta part de Delft va tornar 363 tubs el 28 de desembre de 2026, i 362 tenien la cota. No és així a tot arreu. A les zones d’Utrecht i Leiden que vam mirar, cap no la tenia. Allà el visor dibuixa el tub pla sobre el carrer i no s’inventa res.',
        ],
        table: {
          headers: ['Camp del registre', 'Què dona'],
          rows: [
            ['breedteLeiding', 'Amplada del tub, en mil·límetres'],
            ['bobBeginpuntLeiding', 'Cota del fons al principi'],
            ['bobEindpuntLeiding', 'Cota del fons al final'],
            ['maaiveldhoogte', 'Cota del terreny en un pou'],
            ['hoogtePut', 'Profunditat del pou'],
          ],
        },
      },
      {
        h: 'Com s’escriuen els desguassos a l’IFC',
        p: [['Un tub sol diu poca cosa. ', 'Un sistema', ' diu per a què serveix, i en aquest fitxer n’hi ha tres:']],
        table: {
          headers: ['Què', 'Classe', 'Tipus'],
          rows: [
            ['Cau sola', 'IfcDistributionSystem', 'WASTEWATER'],
            ['La puja la bomba', 'IfcDistributionSystem', 'SEWAGE'],
            ['Pluja', 'IfcDistributionSystem', 'RAINWATER'],
            ['Tubs', 'IfcPipeSegment', 'RIGIDSEGMENT'],
            ['Pou de la bomba', 'IfcDistributionChamberElement', 'SUMP'],
            ['Bomba', 'IfcPump', 'SUBMERSIBLEPUMP'],
            ['Flotador', 'IfcSensor', 'LEVELSENSOR'],
          ],
        },
        after: 'Cada tub ajagut porta també el pendent i la cota als dos extrems. Prem-ne un per llegir-les.',
      },
      {
        h: 'Fes-ho amb el teu edifici',
        p: ['Funciona amb qualsevol xarxa que apunti les cotes: clavegueram, aigua, gas o calefacció.'],
        steps: [
          { title: 'Obre el teu IFC al mapa', body: 'Amb coordenades al fitxer, cau al seu lloc i a la seva alçada.' },
          { title: 'Afegeix la xarxa', body: 'Als Països Baixos, tria el clavegueram a la llista de dades públiques. En un altre lloc, enganxa l’adreça d’un WFS o deixa anar un GeoJSON o un Shapefile.' },
          { title: 'Marca «Dibuixa com a tubs»', body: 'És a l’estil de la capa. Digues quin camp és el diàmetre i quins són les cotes.' },
          { title: 'Torna el terra de vidre', body: 'Amb el botó de la fletxa cap avall, a la vora dreta del mapa.' },
        ],
        after: ['Si els tubs floten o s’enfonsen, hi ha dos nivells zero barrejats. ', 'Revisa abans les coordenades i les alçades', '.'],
      },
    ],
    shots: [
      { alt: 'Casa de maó amb soterrani sobre un carrer de vidre, amb un col·lector taronja al llarg del canal', caption: 'Arrossega la vora: el carrer, i el mateix carrer tornat vidre. El taronja és el clavegueram real; els cilindres foscos en són els pous.', before: { alt: 'La mateixa casa de maó al seu carrer al costat del canal, amb arbres i veïns', labels: ['Carrer', 'A sota'] } },
      { alt: 'Casa tallada per la meitat, amb un desguàs verd que surt cap al col·lector taronja del carrer', caption: 'La casa tallada per la meitat. El tub verd cau sol.' },
      { alt: 'Soterrani tallat, amb un desguàs vermell sota el terra que acaba en un pou negre amb una bomba blava', caption: 'El tub vermell acaba al pou, més avall que el col·lector de la dreta. El tub taronja puja des de la bomba.' },
      { alt: 'Rasa davant de la casa amb un tub blau de pluja i un de verd d’aigües residuals que arriben al col·lector públic', caption: 'El carrer obert: pluja en blau, aigües residuals en verd i el col·lector públic en taronja.' },
      { alt: 'Barri de Delft vist a través, amb col·lectors taronja sota tots els carrers', caption: 'El barri sencer. Prem un tub per llegir-ne la fitxa.' },
    ],
    honest: { title: 'Casa inventada, clavegueram real', text: 'Ningú no projecta aquesta casa. És sobre un aparcament. Els seus tubs tenen mides habituals que ningú no ha calculat, i el punt on s’uneixen al col·lector el vam triar nosaltres. Les cotes del col·lector són les que va escriure el municipi, i no les hem mesurat.' },
    limitsH: 'El que no fa',
    limits: [
      'No calcula quanta aigua pot portar un tub.',
      'No coneix la teva normativa local. El municipi decideix com t’hi connectes.',
      'No serveix d’avís abans d’excavar. Aquí falten connexions, cables i gas.',
    ],
    toolWhy: 'Obre el teu edifici i posa-hi a sota els tubs del carrer. Gratis, i el teu fitxer IFC no es puja.',
  },
}

export const CANAL_HOUSE_POST_CA = buildCanalHousePost(CA)
