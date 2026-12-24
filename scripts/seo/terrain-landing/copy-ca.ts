import type { TerrainCopy } from './types'

export const ca: TerrainCopy = {
  title: 'IFC sobre terreny 3D — El teu model en un paisatge viu',
  desc: 'Obre un IFC al navegador i col·loca’l sobre el relleu 3D real: prats en flor, arbres, roca als pendents i boira a les carenes. Gratuït, sense pujar res.',
  nav: 'IFC sobre terreny 3D',
  kicker: 'Mapa · Vista Presentació',
  h1: ['El teu model IFC sobre terreny 3D real', 'en un paisatge de muntanya viu, al navegador'],
  lead: 'Arrossega un fitxer IFC i el visor el col·loca sobre el relleu real de la parcel·la, amb el poble d’OpenStreetMap al voltant. Canvia el mapa a Presentació i el vessant cobra vida: arbres, sotabosc en flor, prats de flors silvestres, roca on el pendent és fort i boira blava a les carenes llunyanes. Gratuït, i el teu fitxer no es puja si tu no ho decideixes.',
  cta: 'Obrir l’escena en directe',
  cta2: 'Obrir el visor IFC gratuït',
  hero: {
    alt: 'Casa IFC FZK-Haus del KIT en un prat de muntanya en flor sobre Vielha, Pirineus, sobre terreny 3D, amb el poble i la boira de la vall al darrere, a IFC Viewer Online',
    cap: 'FZK-Haus (KIT) en un vessant sobre Vielha, als Pirineus: elevació de l’IGN, poble d’OpenStreetMap, vista Presentació.',
  },
  compare: {
    label: 'Simple o Presentació',
    h2: 'La mateixa vall, dues vistes',
    sub: 'Arrossega el divisor. Simple manté el mapa lleuger i ràpid per treballar; Presentació dibuixa el paisatge per a la imatge que envies al client.',
    before: 'Simple',
    after: 'Presentació',
    range: 'Moure el divisor entre la vista Simple i la vista Presentació',
    alt: [
      'Vall de Vielha sobre terreny 3D en la vista Simple: arbres rodons llisos i vessants verds plans, amb la casa IFC FZK-Haus en un vessant',
      'La mateixa vall en la vista Presentació: planifolis i coníferes de fulles, prats i boira blava a les carenes llunyanes',
    ],
  },
  features: {
    label: 'Què afegeix Presentació',
    h2: 'Un paisatge, no una catifa verda',
    items: [
      { h: 'Arbres amb capçada de debò', p: 'Capçades de planifolis i coníferes fetes de fulles, per on passa la llum. A la muntanya, la barreja segueix l’altitud i l’orientació de cada vessant.' },
      { h: 'Sotabosc i prats en flor', p: 'Arbustos i herba al peu dels arbres, i prats de flors silvestres al voltant de l’edifici, limitats a la zona propera al model perquè l’escena vagi fluida.' },
      { h: 'Roca on el pendent és fort', p: 'Les cares dretes passen a roca nua i el terreny suau es queda verd, segons el pendent del mateix relleu.' },
      { h: 'Boira a les carenes llunyanes', p: 'Les muntanyes llunyanes es fonen en aire blau, com a fora, i la mirada troba primer l’edifici.' },
    ],
  },
  gallery: {
    label: 'Galeria',
    h2: 'Capturat al visor, sense retocs',
    shots: [
      { alt: 'Carenes sobre Vielha, Pirineus, amb roca a les cares dretes, vessants arbrats i boira blava als cims, sobre terreny 3D a IFC Viewer Online', cap: 'Des de dalt de la vall: vessants arbrats, roca a les cares dretes, boira als cims.' },
      { alt: 'Casa IFC FZK-Haus del KIT en un prat de flors silvestres en un vessant dels Pirineus, amb arbres al darrere, sobre terreny 3D a IFC Viewer Online', cap: 'La casa al seu prat, amb arbres al vessant del darrere.' },
      { alt: 'Casa IFC FZK-Haus del KIT en un vessant tocant a Vielha sobre terreny de l’IGN, amb la font d’elevació, la llicència i el datum al panell del mapa', cap: 'El panell del mapa indica la font d’elevació, la llicència i el datum.' },
    ],
  },
  live: {
    label: 'Prova-ho',
    h2: 'Recorre l’escena tu mateix',
    p: 'Un clic carrega aquí el visor amb la FZK-Haus al seu vessant sobre Vielha. Gira, apropa’t al prat o obre-la a [pantalla completa](live).',
    button: 'Carregar l’escena 3D en directe',
    note: 'Descarrega uns 3 MB de model més les tessel·les de terreny i mapa. Va millor en un ordinador amb targeta gràfica; al mòbil, Simple és la millor vista.',
    title: 'Model IFC FZK-Haus sobre terreny 3D sobre Vielha, en directe a IFC Viewer Online',
  },
  steps: {
    label: 'Com',
    h2: 'Tres passos, un minut',
    items: [
      { h: 'Obre el teu IFC', p: 'Arrossega el fitxer al [visor](viewer). Es llegeix al navegador, no es puja.' },
      { h: 'Activa el mapa', p: 'El model es col·loca per la seva pròpia [georeferenciació](georef); si no en té, tries el punt al mapa. Activa terreny i edificis.' },
      { h: 'Tria Presentació', p: 'Al panell del mapa, tria Presentació. Amb Clip Studio graves un vol o treus una imatge fixa.' },
    ],
  },
  honest: {
    label: 'Què és mesurat i què és dibuixat',
    h2: 'Sòl real, vegetació il·lustrativa',
    ps: [
      'El relleu, els carrers i els edificis són dades: elevació de models públics (IGN a Espanya, ICGC a Catalunya, GSI al Japó, un model mundial a la resta) i el poble d’OpenStreetMap.',
      'La vegetació es dibuixa per a la imatge. Boscos i arbres apareixen on OpenStreetMap els cartografia, però l’espècie i la mida de cada arbre i les flors del prat són il·lustratives, no un aixecament. Fes servir Simple quan necessitis una vista de treball sòbria.',
    ],
  },
  faqLabel: 'Preguntes',
  faqTitle: 'Preguntes freqüents',
  faq: [
    ['És gratuït?', 'Sí. Obrir un IFC, el mapa 3D, el terreny i la vista Presentació formen part del [visor](viewer) gratuït. No cal compte.'],
    ['Es puja el meu IFC enlloc?', 'No. El fitxer es llegeix dins del navegador. Només es descarreguen tessel·les de mapa, elevació i dades d’OpenStreetMap per dibuixar l’entorn.'],
    ['D’on surt el terreny?', 'De models d’elevació públics: MDT de l’IGN a Espanya, ICGC a Catalunya, GSI al Japó i un model mundial a la resta. El panell del mapa indica la font en ús i la llicència.'],
    ['El meu model no té coordenades. El puc col·locar?', 'Sí. Si l’IFC no porta georeferenciació, el visor et demana el punt al mapa, i després pots moure i girar el model.'],
    ['Funcionarà al meu portàtil?', 'Presentació dibuixa uns quants milions de triangles a prop del model. Un portàtil recent amb targeta gràfica ho mou bé; en mòbils i equips antics fes servir Simple, més sòbria i molt més ràpida.'],
  ],
  credits: { label: 'Crèdits', p: 'Model IFC FZK-Haus © IAI / Karlsruhe Institute of Technology (KIT), d’ús lliure · elevació MDT © Instituto Geográfico Nacional (CC BY 4.0) · dades del mapa © col·laboradors d’OpenStreetMap (ODbL).' },
  home: 'IFC Viewer Online',
  georef: 'Com funciona la georeferenciació IFC',
  related: 'Relacionat',
  bottom: ['Posa el teu projecte al seu vessant', 'Obre un IFC, activa el mapa i tria Presentació. Gratuït, al navegador.'],
}
