// Els sis articles del bessó d'estació d'esquí (Grandvalira) en català.
// Estructura a buildSkiPosts() de blog-ski-twin-en.ts.

import type { BlogPost } from '../blog-posts'
import { buildSkiPosts, type SkiText } from '../blog-ski-twin-en'

const T: SkiText = {
  lang: 'ca',
  category: 'Bessons digitals',
  previewTitle: 'Disponible ja',
  preview: ['Les capes d’esquí gratuïtes —pistes i remuntadors sobre el terreny, el vol, el visor de captures 3D, els pins 360 i l’identificador de cims— estan obertes al visor: ', 'obre Grandvalira en 3D', '. Les funcions de servidor (feed d’estat dels remuntadors, meteorologia per sector, vídeo a 3D) són de pagament i estan disponibles sota petició. Els vídeos es graven a Grandvalira després del viatge de captura; fins aleshores cadascun mostra un fotograma provisional.'],
  pending: 'Vídeo en producció.',
  tiersH: 'Què és gratuït i què és de pagament',
  tiersHeaders: ['Funció', 'Gratis, al teu navegador', 'De pagament, processat als nostres servidors'],
  tiersRows: [
    ['Pistes i remuntadors en 3D', 'Sí: dades d’OpenSkiMap sobre el terreny', '—'],
    ['Ombrejat per pendent', 'Sí: calculat a partir del model d’elevació', '—'],
    ['Identificar cims des d’una foto', 'Sí: l’horitzó es calcula al teu dispositiu', '—'],
    ['Veure captures 3D i fotos 360 publicades', 'Sí', '—'],
    ['De vídeo a 3D (gaussian splats, núvols de punts)', '—', 'Processament per GPU dels teus vídeos i fotos'],
    ['Georeferenciar captures amb GPS i terreny', 'Col·locació manual amb tres punts, per veure', 'Alineació automàtica i ajust al terreny'],
    ['Estat de remuntadors i pistes', '—', 'Connector al feed propi de l’estació'],
    ['Meteo i neu per sector', 'Enllaç a previsions públiques', 'Previsió amb llicència o estacions de la mateixa estació'],
    ['Cobertura de neu per satèl·lit', '—', 'Processament de Sentinel-2 per data'],
  ],
  tiersCaption: 'Les funcions gratuïtes s’executen al navegador del lector i no pugen res. Les de pagament necessiten processament a la nostra infraestructura i estan disponibles sota petició.',
  creditsTitle: 'Dades i crèdits',
  credits: 'Pistes, remuntadors, torres i cims: © col·laboradors d’OpenStreetMap, disponible sota l’Open Database Licence (ODbL), via OpenSkiMap. Terreny: Copernicus DEM GLO-30, © DLR e.V. i © Airbus Defence and Space GmbH, proporcionat sota COPERNICUS per la Unió Europea i l’ESA. Cobertura de neu: conté dades modificades de Copernicus Sentinel-2. Meteo: Open-Meteo, CC BY 4.0. Grandvalira només anomena el lloc; aquest treball no està afiliat ni avalat per l’estació.',
  cta: ['Gestiones una estació d’esquí, una operadora de muntanya o una enginyeria de remuntadors? ', 'Apunta’t a la llista d’espera', ' i t’obrirem primer les capes de pagament, al teu propi domini.'],
  articles: {
    day: {
      title: 'D’un dia d’esquí a un bessó 3D: Grandvalira amb una càmera 360',
      seoTitle: 'D’un dia d’esquí a un bessó 3D amb càmera 360',
      seoDescription: 'Com un dia de vídeo 360 a Grandvalira es converteix en una captura 3D georeferenciada sobre el terreny real: fotogrames, structure from motion, splats.',
      excerpt: 'Un dia a pistes amb una Insta360 X4, un iPhone i una Osmo Pocket 3, convertit en gaussian splats col·locats sobre el terreny real de Grandvalira, al costat de pistes i remuntadors.',
      keywords: ['model 3D estació d’esquí', 'gaussian splatting càmera 360', 'reconstrucció 3D Insta360 X4', 'bessó digital estació d’esquí', 'gaussian splat terreny'],
      faqs: [
        { q: 'Quines càmeres vau fer servir?', a: 'Una Insta360 X4 per a vídeo 360 amb GPS, un iPhone per a fotos amb GPS a l’arxiu i una DJI Osmo Pocket 3 per a vídeo estabilitzat sense GPS.' },
        { q: 'Puc veure el resultat al mòbil?', a: 'Sí. Les captures publicades es limiten a un milió de splats aproximadament perquè s’obrin en un iPhone recent. Les més grans són per a escriptori.' },
        { q: 'Convertir vídeo en 3D és gratis?', a: 'No. Veure una captura publicada és gratis. Convertir vídeo en 3D necessita processament per GPU als nostres servidors i forma part dels plans de pagament, disponibles sota petició.' },
      ],
      intro: 'Una estació d’esquí són uns quants centenars d’hectàrees de terreny, una xarxa de pistes i desenes de remuntadors. Gairebé totes les seves vistes 3D es dibuixen a mà per a un plànol de pistes. Volíem veure fins on arriba un sol dia de gravació: què pot capturar un esquiador amb tres càmeres de consum i com es veu un cop col·locat sobre el terreny real.',
      takeaways: [
        'Tres càmeres, un dia: vídeo 360 amb GPS, fotos de mòbil amb GPS i vídeo de gimbal sense GPS.',
        'Els fotogrames es trien per distància recorreguda i nitidesa, i es reconstrueixen amb structure from motion.',
        'El resultat és un gaussian splat col·locat sobre el model del terreny, al costat de les pistes i remuntadors d’OpenStreetMap.',
        'Veure’l és gratis al navegador; convertir el vídeo en 3D és una feina de pagament al servidor.',
      ],
      sections: [
        { h: 'Què vam capturar', p: ['La càmera 360 anava en un pal per pistes de Grau Roig i el Pas de la Casa, gravant vídeo equirectangular 8K amb GPS. L’iPhone va fer fotos des de miradors i estacions de remuntador. L’Osmo Pocket 3 va filmar passades suaus al llarg de les línies dels remuntadors. Un mòbil va registrar a més el track GPX de tot el dia.'] },
        { h: 'Del vídeo a fotogrames nítids', p: ['Una reconstrucció necessita imatges nítides que se solapin, no 30 fotogrames per segon. Triem fotogrames per distància recorreguda, amb la velocitat del GPS, i descartem els borrosos amb una prova de nitidesa. Cada fotograma 360 es divideix en vuit vistes normals, i s’emmascaren l’esquiador i el pal.'] },
        { h: 'Structure from motion', p: ['COLMAP troba punts coincidents entre fotogrames i GLOMAP resol les posicions de càmera i un núvol de punts dispers del vessant. La neu ho complica: les grans zones blanques tenen pocs trets. Roques, arbres, tanques, torres i balises sostenen la reconstrucció.'] },
        { h: 'Gaussian splats sobre el terreny real', p: ['El núvol dispers i les posicions de càmera entrenen un gaussian splat: milions de petits el·lipsoides de color que dibuixen l’escena tal com es veia. Un cop net, es comprimeix i es col·loca sobre el model del terreny amb la transformació calculada a partir del GPS, de manera que encaixa amb les pistes i remuntadors d’OpenStreetMap.'] },
        { h: 'Com s’assembla a la realitat', p: ['Al llarg del recorregut de la càmera, un splat s’assembla molt al vídeo. Lluny d’aquest, el detall cau ràpid i les zones de neu sense trets queden toves. Per a vistes de màrqueting i context as-built de remuntadors i estacions funciona; per mesurar, la referència continua sent un aixecament topogràfic.'] },
      ],
      shots: [
        { title: 'Vídeo 360 en brut', caption: 'Vuit segons del vídeo equirectangular de la Insta360 X4, tal com es va gravar.' },
        { title: 'Triar els fotogrames', caption: 'Fotogrames conservats per distància i nitidesa; els borrosos surten en gris.' },
        { title: 'La reconstrucció dispersa', caption: 'Les posicions de càmera i els punts apareixen a mesura que es registren els fotogrames.' },
        { title: 'Vol a Grau Roig', caption: 'El splat sobre el model del terreny, amb pistes i remuntadors d’OpenStreetMap.' },
        { title: 'Vídeo i splat de costat', caption: 'El vídeo original i el mateix recorregut per la reconstrucció.' },
      ],
    },
    peaks: {
      title: 'Quin cim és aquest? Identificar pics del Pirineu des d’una foto del mòbil amb dades d’elevació obertes',
      seoTitle: 'Identificar cims des d’una foto amb dades obertes',
      seoDescription: 'Posa nom als cims del Pirineu en una foto del mòbil: GPS de la foto, horitzó calculat amb un model d’elevació obert i ajust de la silueta.',
      excerpt: 'Fes una foto des del Pic Blanc i el visor anomena els cims de l’horitzó. GPS de la foto, un horitzó calculat amb dades d’elevació obertes i un ajust de la silueta. Gratis, al navegador.',
      keywords: ['identificar muntanyes en una foto', 'cercador de cims Pirineu', 'silueta de l’horitzó MDT', 'horitzó de muntanyes amb dades d’elevació', 'nom de les muntanyes d’una foto'],
      faqs: [
        { q: 'La meva foto surt del dispositiu?', a: 'No. L’horitzó es calcula al teu navegador a partir de teselles d’elevació, i l’ajust també. La foto no es puja mai.' },
        { q: 'I si la foto no té GPS?', a: 'Col·loques tu el punt de vista al mapa. Tota la resta funciona igual.' },
        { q: 'Quina precisió tenen les etiquetes?', a: 'Una fracció de grau quan la silueta és clara. Núvols baixos, arbres en primer pla o una foto darrere un vidre poden fer fallar l’ajust; el visor avisa quan no n’està segur en lloc d’endevinar.' },
      ],
      intro: 'Des de dalt d’un remuntador a Andorra es veuen desenes de cims, i ningú del grup es posa d’acord en els noms. La resposta és al terreny: des d’una posició coneguda, un model d’elevació diu exactament com ha de ser l’horitzó. Ajusta’l a la foto i cada pic té nom.',
      takeaways: [
        'La foto dona la posició (GPS a l’arxiu); la direcció i el camp de visió es resolen ajustant la silueta.',
        'L’horitzó esperat es calcula amb un model d’elevació obert, en un fil en segon pla del navegador.',
        'Noms i alçades dels pics d’OpenStreetMap, contrastats amb Wikidata.',
        'Gratis: no es puja res.',
      ],
      sections: [
        { h: 'La posició de la foto, l’horitzó del terreny', p: ['Un iPhone escriu la seva posició GPS a cada foto. Des d’aquest punt, el visor llança raigs pel model d’elevació en totes les direccions i anota l’angle més alt que assoleix cadascun. El resultat és l’horitzó de 360 graus que veuries des d’allà, muntanya a muntanya.'] },
        { h: 'Ajustar la silueta', p: ['A la foto, la silueta és la línia entre cel i terra. La primera versió la troba amb llindars de brillantor i vores, sense models entrenats. Després el visor desplaça i escala l’horitzó calculat fins que encaixa amb aquesta línia, cosa que dona el rumb, la inclinació i el camp de visió de la foto. Quan encaixa, els cims d’OpenStreetMap s’etiqueten on cauen.'] },
        { h: 'On falla', p: ['Una carena a 200 metres pot tapar el pic que hi ha darrere, i el model ho sap, així que un cim amagat no s’etiqueta. Núvols a la silueta, arbres en primer pla i objectius molt angulars dificulten l’ajust. El model d’elevació també compta: a 30 metres, les petites agulles de roca desapareixen.'] },
      ],
      shots: [
        { title: 'L’horitzó encaixa', caption: 'Una foto des del Pic Blanc amb la línia de l’horitzó calculat lliscant sobre la silueta.' },
        { title: 'Pics etiquetats', caption: 'Noms i alçades d’OpenStreetMap sobre la foto ajustada.' },
        { title: 'L’horitzó complet de 360 graus', caption: 'Tot el que es veu des de la posició de la foto, calculat amb el model d’elevació.' },
      ],
    },
    pistes: {
      title: 'Totes les pistes i remuntadors de Grandvalira en 3D amb dades obertes',
      seoTitle: 'Pistes i remuntadors d’esquí en 3D amb dades obertes',
      seoDescription: 'Totes les pistes i remuntadors de Grandvalira sobre el terreny real amb dades d’OpenSkiMap: pistes per dificultat, línies amb torres i ombrejat de pendent.',
      excerpt: 'Pistes acolorides per dificultat, línies de remuntador amb les seves torres i cables, pendents per classes: tot el domini de Grandvalira en 3D amb OpenSkiMap i un model d’elevació obert.',
      keywords: ['plànol de pistes 3D', 'OpenSkiMap 3D', 'model 3D de telecadira', 'mapa de pendents esquí', 'estació d’esquí 3D dades obertes'],
      faqs: [
        { q: 'D’on surten les pistes?', a: 'D’OpenSkiMap, que publica les pistes i remuntadors cartografiats a OpenStreetMap. Guardem una instantània del domini i la reconeixem sota l’ODbL.' },
        { q: 'L’ombrejat de pendent és un mapa d’allaus?', a: 'No. Mostra la inclinació del terreny segons el model d’elevació. No substitueix el butlletí d’allaus ni una avaluació professional.' },
        { q: 'Una estació pot corregir les dades?', a: 'Sí, editant OpenStreetMap, cosa que beneficia tothom; o, en un pla de pagament, superposant les seves pròpies dades de remuntadors i pistes.' },
      ],
      intro: 'Tot plànol de pistes és una pintura: bonic, llegible i fora d’escala. Les dades de sota són obertes. Voluntaris han cartografiat les pistes i remuntadors de la majoria d’estacions a OpenStreetMap, i OpenSkiMap les agrupa per estació. Sobre un model d’elevació, es converteixen en un mapa 3D que es pot mesurar.',
      takeaways: [
        'Les pistes es drapegen sobre el terreny i s’acoloreixen per dificultat.',
        'Els remuntadors es dibuixen com a cables entre les torres, amb catenària entre suports.',
        'Els pendents s’ombregen en classes de 30, 35, 40 i 45 graus.',
        'Gratis, amb dades obertes, al navegador.',
      ],
      sections: [
        { h: 'El domini amb dades obertes', p: ['La instantània de Grandvalira conté les pistes, els remuntadors i el contorn del domini d’OpenSkiMap, baixats una vegada i filtrats. Les pistes es converteixen en cintes que segueixen el terreny, en verd, blau, vermell o negre. Els remuntadors, en línies entre estacions amb el seu tipus: telecadira, telecabina, teleesquí.'] },
        { h: 'Angles de pendent', p: ['El model d’elevació dona la inclinació de cada cel·la. Ombrejar-la en classes de 30, 35, 40 i 45 graus mostra d’un cop d’ull on el terreny és prou dret per comptar en el trepitjat, la innivació i la planificació d’allaus. És una lectura del terreny, no un mapa de perill.'] },
        { h: 'Torres i cables', p: ['Les torres dels remuntadors acostumen a estar cartografiades com a punts solts. On ho estan, el visor dibuixa la línia per elles i deixa caure el cable entre suports, de manera que un remuntador es llegeix com a remuntador. Comparar aquesta línia amb vídeo del remuntador real és la manera més ràpida de comprovar les dades.'] },
      ],
      shots: [
        { title: 'Tot el domini', caption: 'Pistes per dificultat i línies de remuntador sobre el terreny.' },
        { title: 'Classes de pendent', caption: 'Classes de 30, 35, 40 i 45 graus calculades amb el model d’elevació.' },
        { title: 'Una línia de telecadira, cartografiada i filmada', caption: 'La línia de torres d’OpenStreetMap i després el mateix remuntador en vídeo.' },
      ],
    },
    ops: {
      title: 'Neu, vent i cota de neu per sector: una vista d’operacions per a estacions d’esquí',
      seoTitle: 'Neu, vent i isoterma zero per sector d’estació',
      seoDescription: 'Vista d’operacions per a estacions d’esquí: gruix de neu, vent i isoterma zero per sector, estat de remuntadors del feed de l’estació i neu per satèl·lit en 3D.',
      excerpt: 'Gruix de neu, vent a l’alçada dels remuntadors i la isoterma zero de cada sector, l’estat dels remuntadors des del feed propi de l’estació i la cobertura de neu per satèl·lit, tot sobre el terreny 3D.',
      keywords: ['tauler d’operacions estació d’esquí', 'mapa d’estat de remuntadors', 'isoterma zero estació d’esquí', 'cobertura de neu satèl·lit', 'bessó digital estació d’esquí operacions'],
      faqs: [
        { q: 'L’estat dels remuntadors del vídeo és en directe?', a: 'No. És una instantània gravada una vegada per a la demo i indicada com a tal. En un desplegament per a un client, l’estat ve del feed propi de l’estació.' },
        { q: 'Quina font meteorològica feu servir?', a: 'Els vídeos mostren valors de previsió gravats una vegada d’Open-Meteo, reconeguts sota CC BY 4.0. Un desplegament en directe fa servir una previsió amb llicència o les estacions pròpies de l’estació.' },
        { q: 'Cada quant s’actualitza la cobertura de neu?', a: 'Cada vegada que Sentinel-2 passa amb cel serè, cada pocs dies en el millor dels casos. És una vista de planificació, no en directe.' },
      ],
      intro: 'Una estació funciona amb uns pocs números per sector: quanta neu hi ha, quant vent a dalt de cada remuntador, on és la isoterma zero i quins remuntadors estan oberts. Solen viure en eines separades. Aquí són sobre el terreny, sector a sector.',
      takeaways: [
        'Gruix de neu, neu nova, vent a 80 metres i isoterma zero per altitud de sector.',
        'Estat de remuntadors i pistes des del feed propi de l’estació, amb un connector documentat.',
        'Cobertura de neu de Sentinel-2, amb núvols emmascarats, sobre el terreny.',
        'Totes tres són de pagament: necessiten processament o dades amb llicència per part nostra.',
      ],
      sections: [
        { h: 'Meteo per sector', p: ['Cada sector, d’Encamp a Grau Roig, té una targeta a la seva pròpia altitud: gruix de neu, neu nova, vent a l’alçada dels remuntadors i isoterma zero. Als vídeos, els valors es van gravar una vegada d’Open-Meteo. Un desplegament els substitueix per una previsió amb llicència o per les estacions de la mateixa estació, amb la mateixa interfície.'] },
        { h: 'La isoterma zero com un pla', p: ['Un número com 2.150 m diu més quan es veu: un pla translúcid que talla el terreny mostra quines pistes queden per sobre i quines reben pluja. Moure’l al llarg del dia mostra quan s’estovaran les pistes baixes.'] },
        { h: 'Estat de remuntadors des del feed de l’estació', p: ['El connector llegeix un feed senzill que controla l’estació: una entrada per remuntador i pista amb el seu estat (obert, tancat, en espera, programat) i l’hora d’actualització. Remuntadors i pistes s’acoloreixen segons aquest. El vídeo fa servir una instantània gravada una vegada per a la demo; en producció no fem scraping d’estacions.'], li: ['Formats: JSON o CSV, per URL o webhook.', 'Aparellament per nom del remuntador o referència d’OpenStreetMap.', 'Alertes quan un feed deixa d’actualitzar-se.'] },
        { h: 'Cobertura de neu per satèl·lit', p: ['Sentinel-2 veu la neu amb claredat en dues bandes, el verd i l’infraroig d’ona curta. La seva diferència normalitzada, l’NDSI, marca neu quan supera 0,4. Processat als nostres servidors amb els núvols emmascarats, es converteix en una capa per data: útil per comparar temporades i veure on la innivació sosté el domini.'] },
      ],
      shots: [
        { title: 'Targetes per sector', caption: 'Neu, vent i isoterma zero per sector, valors gravats.' },
        { title: 'La isoterma zero al llarg d’un dia', caption: 'Un pla a l’alçada de la isoterma zero movent-se per hores gravades.' },
        { title: 'Remuntadors per estat', caption: 'Colors d’una instantània de demo gravada una vegada, no d’un feed en directe.' },
        { title: 'Cobertura de neu en dues dates', caption: 'Neu NDSI de Sentinel-2, núvols emmascarats, sobre el terreny.' },
      ],
    },
    georef: {
      title: 'Georeferenciar vídeo 360 i de gimbal sense equip topogràfic',
      seoTitle: 'Georeferenciar vídeo 360 sense equip topogràfic',
      seoDescription: 'Col·loca al mapa reconstruccions 3D de vídeo 360 i de gimbal sense GNSS topogràfic: GPS de la càmera, alineació del model, ajust al terreny i punts de control.',
      excerpt: 'Sense estació total, sense RTK, sense punts de suport: com el GPS de la càmera, un pas d’alineació i un ajust al model d’elevació col·loquen al seu lloc una reconstrucció feta amb vídeo d’esquí.',
      keywords: ['georeferenciar vídeo 360', 'georeferenciar gaussian splat', 'COLMAP model_aligner GPS', 'alinear núvol de punts amb MDT', 'alineació ICP terreny'],
      faqs: [
        { q: 'Quina precisió té?', a: 'El GPS de mòbil i càmera encerta a uns quants metres en horitzontal i pitjor en vertical. L’ajust al terreny corregeix gairebé tot l’error vertical. Compta amb una col·locació mètrica, no de precisió topogràfica.' },
        { q: 'Quin sistema de coordenades feu servir?', a: 'ETRS89 / UTM fus 31N (EPSG:25831) per a Andorra, desat amb la captura com un origen i una transformació 4×4.' },
        { q: 'Puc col·locar una captura jo mateix?', a: 'Sí. La col·locació amb tres punts és gratis per veure i ajustar al navegador. L’alineació automàtica s’executa als nostres servidors i és de pagament.' },
      ],
      intro: 'Una reconstrucció surt del structure from motion en el seu propi sistema: forma correcta, escala, posició i orientació desconegudes. Per posar-la al mapa al costat de pistes i remuntadors necessita una transformació. En una pista d’esquí no hi ha equip de topografia, així que la transformació ha de sortir del que van gravar les càmeres.',
      takeaways: [
        'La Insta360 X4 i l’iPhone graven GPS; l’Osmo Pocket 3, no.',
        'Una alineació de set paràmetres amb el GPS de la càmera dona escala, gir i posició.',
        'Ajustar els punts del terra al model d’elevació corregeix l’alçada.',
        'Per a vídeo sense GPS n’hi ha prou amb tres punts de control marcats sobre el terreny.',
      ],
      sections: [
        { h: 'El GPS de les càmeres', p: ['La càmera 360 desa el GPS dins dels seus arxius de vídeo; l’iPhone l’escriu a cada foto; un mòbil registra el track GPX del dia. Cada fotograma rep una posició interpolada entre els punts més propers, convertida a UTM fus 31N.'] },
        { h: 'Alinear la reconstrucció', p: ['El model aligner de COLMAP pren les posicions de càmera reconstruïdes i les seves posicions GPS i resol la transformació de semblança entre elles: escala, gir i translació. Un llindar robust d’uns quants metres descarta els punts dolents que dona qualsevol mòbil sota el sostre d’una estació de remuntador.'] },
        { h: 'Ajustar al terreny', p: ['L’alçada GPS és la dada més feble. Els punts del terra de la reconstrucció s’ajusten al model d’elevació amb ICP, i s’informa del desplaçament vertical. Una captura que sura dos metres per sobre de la neu es detecta aquí.'] },
        { h: 'Vídeo sense GPS', p: ['L’Osmo Pocket 3 no grava posició. La seva reconstrucció es col·loca amb tres o més punts marcats sobre trets reconeixibles, el peu d’una torre, una cantonada d’estació, una roca, aparellats sobre el terreny. També es pot corregistrar amb una reconstrucció amb GPS de la mateixa zona.'] },
      ],
      shots: [
        { title: 'El track del dia', caption: 'El track GPX al mapa, amb les posicions de càmera com a punts.' },
        { title: 'Abans i després d’alinear', caption: 'La reconstrucció en el seu propi sistema i després al mapa.' },
        { title: 'Ajust al terreny', caption: 'Els punts del terra encaixant al model d’elevació; el desplaçament vertical en metres.' },
        { title: 'Tres punts per a un clip de gimbal', caption: 'Col·locar una reconstrucció de l’Osmo Pocket 3 amb tres punts de control.' },
      ],
    },
    b2b: {
      title: 'Bessons digitals per a estacions d’esquí i enginyeria de remuntadors',
      seoTitle: 'Bessons digitals per a estacions d’esquí i remuntadors',
      seoDescription: 'Un bessó digital al navegador per a estacions d’esquí i enginyeries de remuntadors: pistes i remuntadors en 3D, captures as-built, meteo i estat per sector.',
      excerpt: 'Terreny, pistes i remuntadors amb dades obertes, captures de remuntadors i estacions tal com estan construïts, meteo i estat per sector: un bessó d’una estació que s’obre al navegador.',
      keywords: ['bessó digital estació d’esquí', 'remuntador as-built', 'enginyeria de remuntadors 3D', 'programari d’operacions de muntanya', 'SIG 3D estació d’esquí'],
      faqs: [
        { q: 'Per a qui és?', a: 'Per a equips d’operacions i màrqueting d’estacions, operadores de muntanya amb diverses estacions i enginyeries que dissenyen, instal·len o inspeccionen remuntadors.' },
        { q: 'Cal instal·lar res?', a: 'No. S’obre al navegador, a l’escriptori o al mòbil. Les captures es processen als nostres servidors; les capes gratuïtes s’executen al dispositiu del visitant.' },
        { q: 'Podem fer servir les nostres dades?', a: 'Sí: el vostre feed d’estat de remuntadors i pistes, les vostres estacions meteorològiques, el vostre aixecament o CAD de remuntadors i estacions. Els plans de pagament els connecten; res vostre no es comparteix.' },
      ],
      intro: 'Una estació d’esquí és infraestructura repartida per una muntanya: remuntadors amb desenes de torres, estacions, xarxes d’innivació i pistes que canvien cada hivern. Qui l’explota i la construeix treballa amb plànols de pistes, dibuixos CAD i fulls de càlcul. Una vista 3D compartida del terreny real ajuda tothom.',
      takeaways: [
        'Operacions: meteo, neu i estat de remuntadors i pistes per sector, sobre el terreny.',
        'Enginyeria de remuntadors: captures as-built de torres i estacions, col·locades al mapa.',
        'Màrqueting: vols 3D i fotos 360 fixades on es van fer.',
        'Capes gratuïtes al navegador; processament de captures i feeds en directe als plans de pagament.',
      ],
      sections: [
        { h: 'Una vista per a tota la muntanya', p: ['Terreny d’un model d’elevació obert, pistes i remuntadors d’OpenStreetMap via OpenSkiMap, cims amb nom i classes de pendent ombrejades. A sobre, les captures d’un dia de gravació, georeferenciades. La meteo per sector, la cobertura de neu i l’estat dels remuntadors des del feed de l’estació la completen. Tot s’obre al navegador, sense instal·lar res.'] },
        { h: 'Remuntadors as-built', p: ['Per a una enginyeria de remuntadors l’interessant és la línia: posició i alçada de les torres, gàlibs sobre el terreny, petjades de les estacions. Una captura amb vídeo no substitueix un aixecament, però dona a totes les parts la mateixa imatge del que hi ha, col·locada sobre el terreny, abans que ningú pugi a la muntanya.'], li: ['Línia de torres comparada amb la línia cartografiada i el perfil del terreny.', 'Estacions i torres capturades en 3D amb càmeres de consum.', 'Els models de projecte (IFC) poden anar al costat de la captura al mateix visor.'] },
      ],
      shots: [
        { title: 'Cinc capes, una muntanya', caption: 'Captures, pistes, cims, meteo i cobertura de neu en una sola vista.' },
        { title: 'Un remuntador as-built', caption: 'Torres i l’estació superior capturades amb vídeo, col·locades sobre el terreny.' },
      ],
    },
  },
}

export const SKI_TWIN_POSTS_CA: BlogPost[] = buildSkiPosts(T)
