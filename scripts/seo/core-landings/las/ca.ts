import type { PageCopy } from '../types'

export const las: PageCopy = {
  title: 'Visor LAS, LAZ i COPC en línia — Gratuït, al navegador',
  desc: 'Obre núvols de punts LAS, LAZ i COPC al navegador. Acoloreix per classe, alçada o intensitat, llegeix coordenades i afegeix l’IFC. L’escaneig no es puja.',
  nav: 'Visor LAS i LAZ',
  kicker: 'LAS 1.0 a 1.4 · LAZ · COPC · Sense compte · Gratuït',
  h1: ['Visor LAS i LAZ', 'que funciona al navegador, amb el teu IFC al costat de l’escaneig'],
  lead: 'Sí, pots obrir un fitxer LAS, LAZ o COPC sense instal·lar res: afegeix-lo al visor i acoloreix-lo per classe, alçada o intensitat. Clica un punt per llegir-ne les coordenades i afegeix després el model IFC per comparar-los. L’escaneig es llegeix a la pestanya del teu navegador i no es puja.',
  cta: 'Obrir el visor',
  cta2: 'o obre un escaneig d’exemple amb el seu IFC',
  note: 'Sense compte. L’IFC que afegeixis al costat de l’escaneig pot tenir fins a 1,5 GB.',
  shots: [
    { alt: 'Núvol de punts COPC de Notre-Dame i els carrers del voltant al visor del navegador, acolorit per classificació: edificis en salmó, vegetació en verd i terreny en marró, amb el panell de núvol de punts i els seus botons de color a la dreta', cap: 'Un fitxer COPC sobre Notre-Dame, a París, acolorit per classificació. El fitxer té 1.498.742 punts; el panell compta els que ja s’han carregat. Origen de l’escaneig:' },
    { alt: 'Aixecament LAS d’una parcel·la amb arbres i façanes veïnes, i el model IFC d’estructura al seu lloc dins l’escaneig; la pestanya Posició indica que està georeferenciat amb EPSG:25831', cap: 'El nostre aixecament d’exemple (sintètic, 150.000 punts) i l’IFC d’estructura de la mateixa parcel·la. Tots dos declaren EPSG:25831, així que l’escaneig cau sobre el model tot sol.' },
  ],
  sections: [
    {
      kind: 'steps', label: 'Com obrir-lo', h2: 'Del fitxer a l’escaneig amb el seu IFC, en quatre passos',
      steps: [
        ['Afegeix l’escaneig', '[Obre el visor](viewer), clica «Obrir un fitxer IFC» i després «Afegeix dades», i tria el fitxer LAS, LAZ o COPC. Un cop dins del visor també pots deixar anar fitxers sobre la vista 3D.'],
        ['Acoloreix-lo', 'A la pestanya Aspecte tria Color de l’escaneig, Intensitat, Alçada o Classificació. Un mode del qual el fitxer no té dades surt en gris.'],
        ['Llegeix un punt', 'A la pestanya Analitzar clica «Clica un punt» per veure les coordenades tal com són al fitxer, amb la classe i la intensitat si hi són. També pots deixar només una franja d’alçada.'],
        ['Afegeix l’IFC', 'Deixa anar el model sobre la vista. Si l’escaneig ja hi era, clica «Torna a calcular l’alineació» a la pestanya Posició. Amb un IFC carregat, les distàncies, àrees i angles s’ajusten als punts de l’escaneig.'],
      ],
    },
    {
      kind: 'table', label: 'Formats', h2: 'Què llegeix el visor de cada format',
      head: ['Format', 'Què esperar'],
      rows: [
        ['LAS', 'Versions 1.0 a 1.4, formats de punt 0 a 10.'],
        ['LAZ', 'Es descomprimeix al navegador. Tot el fitxer ha de cabre a la memòria, així que el límit és de 600 MB.'],
        ['COPC', 'Es llegeix per parts, primer els punts més gruixuts, amb més detall quan t’acostes. És la millor opció per a un aixecament gran.'],
        ['Més de 20 milions de punts', 'D’un LAS o LAZ el visor conserva els primers 20 milions de punts del fitxer, i el panell diu quants del total es mostren.'],
      ],
    },
    { kind: 'shot', label: 'Amb el model', h2: 'L’escaneig i l’IFC al mateix lloc', sub: 'Quan els dos fitxers declaren el mateix sistema de coordenades, el visor col·loca l’escaneig sobre el model. Pots [obrir aquesta escena](scanScene) o [baixar el LAS d’exemple](scanFile) (3,9 MB) i repetir els passos.' },
    {
      kind: 'cols', label: 'Límits', h2: 'Què fa i què no',
      cols: [
        { h: 'Fa', items: [
          'Mostra diversos escanejos alhora, cadascun amb la seva visibilitat.',
          'Col·loca l’escaneig pel seu sistema de coordenades, o et deixa moure’l, girar-lo i escalar-lo a mà a la pestanya Posició.',
          'Amaga classes, per exemple la vegetació, si el fitxer està classificat.',
          'Dibuixa corbes de nivell i retalla l’escaneig a una franja d’alçada.',
        ] },
        { h: 'No fa', items: [
          'Editar, classificar ni exportar el núvol de punts.',
          'Mesurar una distància, una àrea o un angle fins que hi hagi un IFC a l’escena. Llegir les coordenades d’un punt funciona sense.',
          'Saber on va un escaneig si el fitxer no porta sistema de coordenades: el centra al model, amb un avís.',
          'Obrir projectes RCP, RCS o de FARO. Exporta’ls abans a [E57](e57), LAS o LAZ.',
        ] },
      ],
    },
  ],
  faq: [
    ['Es puja el meu escaneig?', 'No. Els fitxers LAS, LAZ i COPC es llegeixen a la pestanya del teu navegador. L’IFC que hi afegeixis no es puja tret que tu decideixis enviar-lo o convertir-lo.'],
    ['Puc obrir un LAZ sense convertir-lo a LAS?', 'Sí, fins a 600 MB. Per sobre, desa’l com a COPC, que es llegeix per parts. Alguns LAZ antics fan servir una compressió que el visor no pot llegir; t’ho diu, i s’arregla desant-los un altre cop com a LAS o COPC.'],
    ['Puc obrir un escaneig sense un IFC?', 'Sí. L’escaneig es col·loca sol, i el pots acolorir, tallar per alçada i llegir-ne coordenades. Per mesurar distàncies cal un IFC a l’escena.'],
    ['Per què el panell mostra menys punts que el meu fitxer?', 'Un COPC carrega més punts quan t’acostes. Un LAS o LAZ de més de 20 milions de punts es llegeix fins a aquesta quantitat.'],
    ['És gratuït?', 'Sí. Obrir, acolorir i alinear escanejos és gratuït i no demana compte.'],
  ],
  bottom: ['Obre el teu fitxer LAS o LAZ', 'Al navegador, sense compte.'],
}
