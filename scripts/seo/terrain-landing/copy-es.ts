import type { TerrainCopy } from './types'

export const es: TerrainCopy = {
  title: 'IFC sobre terreno 3D — Tu modelo en un paisaje vivo',
  desc: 'Abre un IFC en el navegador y colócalo sobre el relieve 3D real: prados en flor, árboles, roca en las pendientes y bruma en las cumbres. Gratis, sin subir nada.',
  nav: 'IFC sobre terreno 3D',
  kicker: 'Mapa · Vista Presentación',
  h1: ['Tu modelo IFC sobre terreno 3D real', 'en un paisaje de montaña vivo, en el navegador'],
  lead: 'Arrastra un archivo IFC y el visor lo coloca sobre el relieve real de su parcela, con el pueblo de OpenStreetMap alrededor. Cambia el mapa a Presentación y la ladera cobra vida: árboles, sotobosque en flor, prados de flores silvestres, roca donde la pendiente es fuerte y bruma azul en las cumbres lejanas. Gratis, y tu archivo no se sube salvo que tú lo elijas.',
  cta: 'Abrir la escena en vivo',
  cta2: 'Abrir el visor IFC gratuito',
  hero: {
    alt: 'Casa IFC FZK-Haus del KIT en un prado de montaña en flor sobre Vielha, Pirineos, sobre terreno 3D, con el pueblo y la bruma del valle detrás, en IFC Viewer Online',
    cap: 'FZK-Haus (KIT) en una ladera sobre Vielha, en los Pirineos: elevación del IGN, pueblo de OpenStreetMap, vista Presentación.',
  },
  compare: {
    label: 'Simple o Presentación',
    h2: 'El mismo valle, dos vistas',
    sub: 'Arrastra el divisor. Simple deja el mapa ligero y rápido para trabajar; Presentación dibuja el paisaje para la imagen que envías al cliente.',
    before: 'Simple',
    after: 'Presentación',
    range: 'Mover el divisor entre la vista Simple y la vista Presentación',
    alt: [
      'Valle de Vielha sobre terreno 3D en la vista Simple: árboles redondos lisos y laderas verdes planas, con la casa IFC FZK-Haus en una ladera',
      'El mismo valle en la vista Presentación: frondosas y coníferas de hojas, prados y bruma azul en las cumbres lejanas',
    ],
  },
  features: {
    label: 'Qué añade Presentación',
    h2: 'Un paisaje, no una alfombra verde',
    items: [
      { h: 'Árboles con copa de verdad', p: 'Copas de frondosas y coníferas hechas de hojas, por las que pasa la luz. En montaña, la mezcla sigue la altitud y la orientación de cada ladera.' },
      { h: 'Sotobosque y prados en flor', p: 'Arbustos y hierba al pie de los árboles, y prados de flores silvestres alrededor del edificio, limitados a la zona cercana al modelo para que la escena siga fluida.' },
      { h: 'Roca donde la pendiente es fuerte', p: 'Las caras empinadas pasan a roca desnuda y el terreno suave sigue verde, según la pendiente del propio relieve.' },
      { h: 'Bruma en las cumbres lejanas', p: 'Las montañas lejanas se funden en aire azul, como en el exterior, y la mirada encuentra primero el edificio.' },
    ],
  },
  gallery: {
    label: 'Galería',
    h2: 'Capturado en el visor, sin retoques',
    shots: [
      { alt: 'Crestas sobre Vielha, Pirineos, con roca en las caras empinadas, laderas arboladas y bruma azul en las cumbres, sobre terreno 3D en IFC Viewer Online', cap: 'Desde lo alto del valle: laderas arboladas, roca en las caras empinadas, bruma en las cumbres.' },
      { alt: 'Casa IFC FZK-Haus del KIT en un prado de flores silvestres en una ladera de los Pirineos, con árboles detrás, sobre terreno 3D en IFC Viewer Online', cap: 'La casa en su prado, con árboles en la ladera de detrás.' },
      { alt: 'Casa IFC FZK-Haus del KIT en una ladera junto a Vielha sobre terreno del IGN, con la fuente de elevación, la licencia y el datum en el panel del mapa', cap: 'El panel del mapa indica la fuente de elevación, su licencia y su datum.' },
    ],
  },
  live: {
    label: 'Pruébalo',
    h2: 'Recorre la escena tú mismo',
    p: 'Un clic carga aquí el visor con la FZK-Haus en su ladera sobre Vielha. Gira, acércate al prado o ábrelo a [pantalla completa](live).',
    button: 'Cargar la escena 3D en vivo',
    note: 'Descarga unos 3 MB de modelo más las teselas de terreno y mapa. Va mejor en un ordenador con tarjeta gráfica; en el móvil, Simple es la mejor vista.',
    title: 'Modelo IFC FZK-Haus sobre terreno 3D sobre Vielha, en vivo en IFC Viewer Online',
  },
  steps: {
    label: 'Cómo',
    h2: 'Tres pasos, un minuto',
    items: [
      { h: 'Abre tu IFC', p: 'Arrastra el archivo al [visor](viewer). Se lee en tu navegador, no se sube.' },
      { h: 'Activa el mapa', p: 'El modelo se coloca por su propia [georreferenciación](georef); si no la tiene, eliges el punto en el mapa. Activa terreno y edificios.' },
      { h: 'Elige Presentación', p: 'En el panel del mapa, elige Presentación. Con Clip Studio grabas un vuelo o sacas una imagen fija.' },
    ],
  },
  honest: {
    label: 'Qué es medido y qué es dibujado',
    h2: 'Suelo real, vegetación ilustrativa',
    ps: [
      'El relieve, las calles y los edificios son datos: elevación de modelos públicos (IGN en España, ICGC en Cataluña, GSI en Japón, un modelo mundial en el resto) y el pueblo de OpenStreetMap.',
      'La vegetación se dibuja para la imagen. Bosques y árboles aparecen donde OpenStreetMap los cartografía, pero la especie y el tamaño de cada árbol y las flores del prado son ilustrativos, no un levantamiento. Usa Simple cuando necesites una vista de trabajo sobria.',
    ],
  },
  faqLabel: 'Preguntas',
  faqTitle: 'Preguntas frecuentes',
  faq: [
    ['¿Es gratis?', 'Sí. Abrir un IFC, el mapa 3D, el terreno y la vista Presentación forman parte del [visor](viewer) gratuito. No hace falta cuenta.'],
    ['¿Se sube mi IFC a algún sitio?', 'No. El archivo se lee dentro de tu navegador. Solo se descargan teselas de mapa, elevación y datos de OpenStreetMap para dibujar el entorno.'],
    ['¿De dónde sale el terreno?', 'De modelos de elevación públicos: MDT del IGN en España, ICGC en Cataluña, GSI en Japón y un modelo mundial en el resto. El panel del mapa indica la fuente en uso y su licencia.'],
    ['Mi modelo no tiene coordenadas. ¿Puedo colocarlo?', 'Sí. Si el IFC no trae georreferenciación, el visor te pide que elijas el punto en el mapa, y después puedes mover y girar el modelo.'],
    ['¿Funcionará en mi portátil?', 'Presentación dibuja unos pocos millones de triángulos cerca del modelo. Un portátil reciente con tarjeta gráfica lo mueve bien; en móviles y equipos antiguos usa Simple, más sobria y mucho más rápida.'],
  ],
  credits: { label: 'Créditos', p: 'Modelo IFC FZK-Haus © IAI / Karlsruhe Institute of Technology (KIT), de uso libre · elevación MDT © Instituto Geográfico Nacional (CC BY 4.0) · datos del mapa © colaboradores de OpenStreetMap (ODbL).' },
  home: 'IFC Viewer Online',
  georef: 'Cómo funciona la georreferenciación IFC',
  related: 'Relacionado',
  bottom: ['Pon tu propio proyecto en su ladera', 'Abre un IFC, activa el mapa y elige Presentación. Gratis, en tu navegador.'],
}
