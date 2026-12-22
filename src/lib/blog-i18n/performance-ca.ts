// The viewer performance post in català. Structure comes from
// buildPerformancePosts() in blog-performance-en.ts.

import type { BlogPost } from '../blog-posts'
import { buildPerformancePosts, type PerformanceText } from '../blog-performance-en'

const T: PerformanceText = {
  lang: 'ca',
  category: 'Eines i comparatives',
  title: 'Què fa ràpid un visor IFC al navegador, amb els nostres propis mesuraments',
  seoTitle: 'Visor IFC ràpid al navegador: què has de provar',
  seoDescription: 'Què fa que un visor IFC vagi ràpid o lent al navegador: obrir, girar, repòs i memòria al mòbil, amb mesuraments i una prova de cinc minuts.',
  excerpt: 'Tots els visors IFC diuen que són ràpids. Aquí tens de què està fet aquest «ràpid», què hem mesurat en el nostre, què no hem pogut demostrar i una prova de cinc minuts per a qualsevol visor amb el teu propi model.',
  heroAlt: 'Model IFC de l’Hotel Vela obert al navegador amb IFC Viewer Online',
  keywords: ['visor IFC ràpid', 'visor IFC lent', 'rendiment visor IFC', 'visor BIM en línia ràpid', 'visor IFC models grans', 'obrir IFC a l’iPhone', 'fast IFC viewer', 'IFC viewer performance'],
  faqs: [
    { q: 'Quin és el visor IFC més ràpid?', a: 'No hem trobat cap prova independent que els compari amb els mateixos fitxers i ordinadors, així que no ens posem el títol. Fes la prova de cinc minuts d’aquest article en dos o tres visors amb el teu model més gran: aquesta resposta val més que qualsevol rànquing.' },
    { q: 'Per què el meu visor IFC va lent?', a: 'Depèn de quan. Lent en obrir: el fitxer s’està convertint en geometria 3D. Lent en girar: massa píxels o massa objectes per al xip gràfic. Lent sempre i amb el ventilador en marxa: potser el visor continua dibuixant encara que no es mogui res.' },
    { q: 'Un visor IFC al navegador fa servir la meva targeta gràfica?', a: 'Sí, a través de WebGL. En un portàtil amb dos xips gràfics, el navegador pot triar el menys potent; a la configuració gràfica del sistema operatiu pots indicar quin vols. La primera conversió d’un IFC depèn sobretot del processador i de la memòria.' },
    { q: 'Puc obrir un IFC gran en un iPhone?', a: 'De vegades. El límit és la memòria, no la velocitat. A partir de 120 MB, el nostre visor pregunta abans de convertir un fitxer en un mòbil o una tauleta, perquè la pàgina es podria tancar. En un ordinador no ho pregunta.' },
    { q: 'Es pugen els meus fitxers perquè el visor vagi més ràpid?', a: 'No. L’IFC es converteix al teu dispositiu i el resultat s’hi desa, en un emmagatzematge privat del navegador. Per això la segona obertura és més ràpida.' },
  ],
  refNotes: [
    'Un enginyer de WebKit descriu un límit flexible d’uns 1,5 GB per pàgina a l’iPhone, més baix en els models amb menys memòria.',
    'Un desenvolupador informa de pàgines tancades en arribar a 2 GB en un iPhone 17 Pro. Apple no ha confirmat la xifra.',
    'Un desenvolupador informa de pàgines que es tanquen sense l’avís que un web necessitaria per reaccionar.',
    'L’emmagatzematge privat del navegador on es desa el model convertit.',
  ],
  intro: [
    'Un visor pot obrir un model de seguida i després anar a batzegades quan el gires. Un altre gira amb fluïdesa, però manté el ventilador en marxa mentre llegeixes una propietat. «Ràpid» són diverses coses diferents, i cadascuna té la seva causa.',
    'Acabem de refer com el nostre visor fa servir el xip gràfic, el processador i la memòria de cada dispositiu. Això és el que hem après, amb els números que van sortir bé i els que no van aclarir res.',
  ],
  takeaways: [
    'Obrir, girar, estar en repòs i la memòria són problemes diferents. Prova’ls per separat.',
    'La segona obertura del mateix model va trigar 0,70 s en comptes de 3,39 s en la nostra prova, perquè la conversió es desa.',
    'En un mòbil el límit és la memòria, no la velocitat. Un bon visor t’avisa abans que la pàgina es tanqui.',
    'No et refiïs de qui diu que és «el visor més ràpid», tampoc de nosaltres. Prova-ho amb el teu model: són cinc minuts.',
  ],
  partsH: 'Lent en què? Cinc problemes diferents',
  partsTable: {
    headers: ['El que notes', 'El que hi ha al darrere', 'El que fa un bon visor'],
    rows: [
      ['La primera obertura triga molt', 'L’IFC és text i cal convertir-lo en geometria 3D', 'Converteix en segon pla, perquè la pàgina continuï responent'],
      ['La segona obertura triga el mateix', 'La conversió s’ha llençat', 'Desa el model convertit al teu dispositiu'],
      ['Va a batzegades en girar el model', 'Massa píxels o objectes per fotograma', 'Dibuixa menys píxels en moviment i tots en repòs'],
      ['El ventilador sona sense que es mogui res', 'Es dibuixa la mateixa imatge una vegada i una altra', 'Deixa de dibuixar fins que alguna cosa canvia'],
      ['La pàgina es tanca o es recarrega sola', 'El navegador s’ha quedat sense memòria per a aquella pàgina', 'Posa límits segons el dispositiu i pregunta davant d’un fitxer arriscat'],
    ],
  },
  openH: 'Obrir: convertir una vegada i reutilitzar-ho',
  open1: ['Un fitxer IFC descriu un edifici; no conté triangles a punt per dibuixar. Convertir-lo és la part costosa. El nostre visor ho fa una vegada, en segon pla, i desa el resultat en un ', 'emmagatzematge privat del navegador', ' al teu dispositiu. La pròxima vegada que obris el mateix fitxer, aquest pas se salta.'],
  openBars: {
    title: 'Temps fins a veure el model en pantalla',
    labels: ['Un model, primera vegada', 'Un model, segona vegada', 'Tres models, primera vegada', 'Tres models, segona vegada'],
    caption: 'Model de mostra Hotel Vela: arquitectura 5,2 MB, estructura 1,4 MB, instal·lacions 0,2 MB. Mediana de tres rondes a Chromium, en un ordinador amb 12 nuclis i 16 GB, 24 de setembre de 2026, versió de desenvolupament. Menys és millor.',
  },
  open2: 'Són fitxers petits, així que fixa’t en la diferència entre la primera i la segona vegada, no en els segons: un model gran triga molt més la primera vegada. Si esborres les dades del navegador, tornes a la primera vegada.',
  turnH: 'Girar el model: menys píxels mentre es mou',
  turn1: 'Una pantalla moderna té diversos milions de píxels, i el xip gràfic els ha d’omplir a cada fotograma. Per arribar a 60 fotogrames per segon té 16,7 mil·lisegons per a cadascun. Això costava un model de 66 MB en un xip Intel integrat, sense targeta gràfica dedicada:',
  turnBars: {
    title: 'Temps de gràfics per fotograma, model de 66 MB',
    labels: ['Resolució completa (2×)', 'Reduïda (1,4×)', 'Bàsica (1×)'],
    caption: 'Mesurat al xip gràfic a 1920×1080, 22 de desembre de 2026. Entre parèntesis, els píxels dibuixats per cada punt de pantalla en cada eix. Menys és millor.',
  },
  turn2: 'Per això, quan els fotogrames van lents, el nostre visor abaixa la resolució només mentre el model es mou i el torna a dibuixar nítid quan t’atures. Si una baixada guanya menys d’un 8 %, es desfà: una imatge més borrosa que no va més ràpid no ajuda ningú.',
  turnNote: 'Això no ho arregla tot. Amb un model molt gran, el processador també limita la velocitat, i aquí tenir menys píxels no ajuda. En les nostres proves, el model de 5 MB girava clarament més fluid; amb el de 66 MB, dues rondes es van contradir, així que no afirmem que hi hagi millora.',
  restH: 'En repòs: no tornar a dibuixar la mateixa imatge',
  rest1: 'La major part del temps amb un model es passa llegint: una propietat, una llista, un comentari. Molts programes 3D continuen dibuixant la mateixa imatge durant aquesta estona. El nostre ara dibuixa quan canvia la càmera o el model, amb una comprovació lenta per si alguna cosa s’ha escapat.',
  restBars: {
    title: 'Imatges dibuixades per segon sense moure res',
    labels: ['Model de 5 MB, abans', 'Model de 5 MB, ara', 'Model de 66 MB, abans', 'Model de 66 MB, ara'],
    caption: 'Primera de dues rondes en un portàtil ocupat amb altres tasques, 22 de desembre de 2026. En la segona: de 15 a 1 i de 10 a 2,5. No hem mesurat la durada de la bateria. Menys és millor.',
  },
  phoneH: 'iPhone, iPad i Android: el límit és la memòria',
  phone1: ['En un mòbil, el problema no sol ser la velocitat. Un enginyer de WebKit descriu ', 'un límit flexible d’uns 1,5 GB per pàgina', ' a l’iPhone, i un desenvolupador informa de ', 'pàgines tancades en arribar a 2 GB', ' en un iPhone 17 Pro. Un altre explica que la pàgina es pot tancar ', 'sense cap avís al web', '. Llavors Safari la recarrega, s’obre el mateix model i pot tornar a passar. Per això hem canviat el que fa el visor en mòbils i tauletes:'],
  phoneList: [
    'Desa menys geometria a la memòria que en un ordinador.',
    'A partir de 60 MB no valida el fitxer automàticament: prems Valida quan vulguis.',
    'A partir de 120 MB pregunta abans de convertir. Pots continuar amb «Prova-ho igualment».',
    'Si la pàgina es va tancar amb un model obert, torna en un mode més lleuger. Si es repeteix de seguida, s’atura i decideixes tu.',
    'Si el navegador li retira el xip gràfic, el model es reconstrueix amb la mateixa càmera, els elements ocults i els colors.',
  ],
  shot: {
    alt: 'Avís d’IFC Viewer Online en un mòbil: pot ser que el dispositiu no tingui prou memòria per a un IFC de 130 MB, amb el botó Prova-ho igualment',
    caption: 'La pregunta davant d’un fitxer de 130 MB, amb el botó «Prova-ho igualment». Visor real amb la pantalla d’un iPhone 14 Pro emulada; fitxer de prova omplert fins a aquesta mida.',
  },
  testH: 'Prova qualsevol visor IFC en cinc minuts',
  test1: 'Fes servir el teu model més gran, el mateix ordinador i el mateix navegador, amb els altres programes tancats. Serveix per a qualsevol visor, no només per al nostre.',
  steps: [
    { title: 'Obre el model i cronometra-ho', body: 'Compta fins que puguis girar l’edifici, no fins que acabi la barra de progrés. Inclou-hi la pujada si el visor envia el fitxer a un servidor.' },
    { title: 'Intenta fer servir la pàgina mentrestant', body: 'Obre un menú mentre es carrega el model. Si no respon res, el visor fa la feina al mateix lloc on es dibuixa la pàgina.' },
    { title: 'Tanca la pestanya i torna a obrir el model', body: 'Si la segona vegada triga el mateix que la primera, la conversió no s’està desant.' },
    { title: 'Gira el model sencer i després acosta-t’hi', body: 'La vista completa és la que té més objectes. Dins d’una habitació n’hi ha menys, però omplen més pantalla. Hauria de seguir la teva mà en totes dues.' },
    { title: 'Deixa’l quiet un minut', body: 'Mira el monitor del sistema, o l’administrador de tasques del mateix navegador a Chrome i Edge. L’activitat hauria de baixar gairebé a zero.' },
    { title: 'Repeteix-ho al mòbil', body: 'Fes servir el model que de debò obriries a l’obra. Mira si el visor t’avisa o si la pàgina simplement es tanca.' },
  ],
  compare: ['També pots comparar el nostre visor amb ell mateix. Obre l’', 'hotel de mostra tal com funciona avui', ' i el ', 'mateix model sense aquestes millores de dibuix', '. En un ordinador potent potser no hi veuràs diferència, i aquest resultat també val.'],
  otherH: 'Quan et convé una altra eina',
  otherList: [
    'Models federats de diversos centenars de MB en un mòbil: fes servir un ordinador, o un servei que prepari el model al seu servidor.',
    'Un ordinador amb poca memòria i fitxers molt grans cada dia: un programa d’escriptori no topa amb els límits de memòria d’una pestanya del navegador.',
    'Un fitxer més pesat del que hauria de ser: alleugereix-lo primer. Ajuda en tots els visors.',
  ],
  otherMore: ['Si el teu fitxer ni tan sols s’obre, comença per ', 'per què els IFC grans pengen el navegador', '.'],
  otherCompare: ['Per triar per funcions i preu, mira la ', 'comparativa de visors IFC gratuïts', '.'],
  limitsH: 'El que no hem demostrat',
  limits: [
    'No ho hem provat en un iPhone físic. Hem fet servir el motor de Safari amb un perfil d’iPhone en un ordinador, i això no reprodueix el límit de memòria d’Apple.',
    'No hem comparat els nostres temps amb els d’altres visors.',
    'Els nostres números surten d’uns quants models i d’ordinadors amb Linux. Els teus seran diferents.',
  ],
  toolWhy: 'Obre el teu model més gran i fes la prova. És gratuït, sense compte, i el fitxer es queda al teu dispositiu.',
}

export const PERFORMANCE_POSTS_CA: BlogPost[] = buildPerformancePosts(T)
