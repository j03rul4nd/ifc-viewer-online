import type { PageCopy } from '../types'

export const e57: PageCopy = {
  title: 'Visor E57 en línia — Gratuït, al navegador, amb el teu IFC',
  desc: 'Obre escanejos làser E57 al navegador: tots els escanejos a la seva posició i amb color. Llegeix coordenades i afegeix l’IFC. L’E57 no es puja. Gratuït.',
  nav: 'Visor E57',
  kicker: 'E57 (ASTM E2807) · Tots els escanejos del fitxer · Sense compte · Gratuït',
  h1: ['Visor E57', 'que funciona al navegador, amb el teu IFC al costat de l’escaneig'],
  lead: 'Sí, pots obrir un E57 sense instal·lar res: afegeix-lo al visor i veuràs tots els escanejos del fitxer a la seva posició i amb el seu color. Clica un punt per llegir-ne les coordenades, mesura distàncies sobre l’escaneig i afegeix després el model IFC. L’E57 es llegeix a la pestanya del teu navegador i no es puja.',
  cta: 'Obrir el visor',
  cta2: 'o obre un escaneig d’exemple (LAS) amb el seu IFC',
  note: 'Sense compte. L’IFC que afegeixis al costat de l’escaneig pot tenir fins a 1,5 GB.',
  shots: [
    { alt: 'Escaneig làser E57 d’una sala d’assajos industrial al visor del navegador: braços robòtics, taules, pantalles i cadires amb el seu color real, i el panell de núvol de punts amb 4,9 milions de punts, E57 i els botons de color', cap: 'Un E57 de 73,8 MB d’una Leica BLK360 amb 4.896.310 punts. Intensitat i Classificació surten en gris perquè aquest fitxer no en porta. Origen de l’escaneig:' },
    { alt: 'Vista propera d’un banc amb robot en un escaneig E57, amb la pestanya Analitzar oberta a la dreta: posició a l’escena, coordenades del fitxer i distància a la càmera d’un punt clicat', cap: 'Un punt del banc del robot: la seva posició a l’escena, les seves coordenades al fitxer i la seva distància a la càmera. Origen de l’escaneig:' },
  ],
  sections: [
    {
      kind: 'steps', label: 'Com obrir-lo', h2: 'De l’E57 a l’escaneig amb el seu IFC, en quatre passos',
      steps: [
        ['Afegeix l’escaneig', 'Deixa anar el E57 a la [pàgina d’inici](viewer), o clica-hi «Obrir un fitxer IFC» i tria’l. El visor s’obre amb l’escaneig.'],
        ['Acoloreix-lo', 'A la pestanya Aspecte tria Color de l’escaneig, Intensitat, Alçada o Classificació. Un mode del qual el fitxer no té dades surt en gris.'],
        ['Llegeix i mesura', 'A la pestanya Analitzar clica «Clica un punt» per veure’n les coordenades. A la mateixa pestanya pots deixar només una franja d’alçada, per exemple per veure la planta de la sala. Distància, àrea i angle s’ajusten als punts de l’escaneig.'],
        ['Afegeix l’IFC', 'Deixa anar el model sobre la vista. Si l’escaneig ja hi era, clica «Torna a calcular l’alineació» a la pestanya Posició.'],
      ],
    },
    {
      kind: 'cols', label: 'Què es llegeix', h2: 'Què llegeix el visor d’un E57 i què se salta',
      cols: [
        { h: 'Llegeix', items: [
          'Tots els escanejos del fitxer, cadascun amb la seva posició i el seu gir.',
          'Punts en coordenades cartesianes o esfèriques.',
          'Color, intensitat i classificació, si el fitxer en porta. Els punts sense color es dibuixen en gris.',
          'El sistema de coordenades, si el fitxer el declara. Les unitats són metres i Z apunta amunt, com fixa l’estàndard.',
        ] },
        { h: 'Se salta', items: [
          'Les fotos desades a l’E57. Només es mostren els punts.',
          'Els punts que l’escàner va marcar com a no vàlids.',
          'Part dels punts per sobre de 20 milions: es redueixen per igual a tots els escanejos, i el panell diu quants es mostren.',
          'Els fitxers malmesos: el visor comprova el fitxer mentre el llegeix i t’avisa si està malmès o incomplet.',
        ] },
      ],
    },
    { kind: 'shot', label: 'Coordenades', h2: 'Llegeix les coordenades de qualsevol punt', sub: 'Funciona amb l’escaneig sol, sense cap model carregat. Pots copiar les coordenades o tallar l’escaneig a aquella alçada.' },
    {
      kind: 'text', label: 'Amb el model', h2: 'Ajunta l’IFC i l’E57',
      ps: [
        'Si l’E57 declara el mateix sistema de coordenades que l’IFC, l’escaneig cau sobre el model. Molts E57 no en declaren cap: aleshores l’escaneig se centra al model amb un avís, i el mous i el gires a la pestanya Posició.',
        'Pots mesurar distàncies, àrees i angles sobre l’escaneig, amb IFC o sense. L’eina agafa el punt de l’escaneig més proper al cursor, així que acosta’t abans de clicar: de lluny pot agafar un punt que és darrere del que volies.',
        'Si el teu fitxer és LAS, LAZ o COPC, mira el [visor LAS i LAZ](las).',
      ],
    },
  ],
  faq: [
    ['Es puja el meu E57?', 'No. Es llegeix a la pestanya del teu navegador. L’IFC que hi afegeixis no es puja tret que tu decideixis enviar-lo o convertir-lo.'],
    ['Quina mida pot tenir l’E57?', 'El visor conserva fins a 20 milions de punts i redueix la resta per igual. L’hem provat amb un E57 de 73,8 MB i 4.896.310 punts. Un fitxer molt gran depèn de la memòria del teu ordinador.'],
    ['Mostra les fotos panoràmiques?', 'No. Llegeix els punts i el seu color, i descarta les imatges desades al fitxer.'],
    ['Puc obrir un projecte de ReCap o FARO?', 'No directament. Exporta’l a E57, LAS o LAZ des de ReCap o FARO SCENE i obre aquell fitxer.'],
    ['És gratuït?', 'Sí. Obrir, acolorir i alinear escanejos és gratuït i no demana compte.'],
  ],
  bottom: ['Obre el teu fitxer E57', 'Al navegador, sense compte.'],
}
