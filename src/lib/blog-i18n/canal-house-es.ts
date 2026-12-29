import { buildCanalHousePost, type CanalHouseText } from '../blog-canal-house-en'

const ES: CanalHouseText = {
  lang: 'es',
  category: 'Herramientas y comparativas',
  post: {
    title: '¿Desagua sola? Una casa en IFC sobre el alcantarillado real de su calle',
    seoTitle: 'Desagües de una casa y cota del alcantarillado, en IFC',
    seoDescription: '¿Tu sótano está por debajo del alcantarillado? Mira una casa en IFC sobre la red real de su calle, con cada tubo a su cota, desde un WFS.',
    excerpt: 'Una casa con sótano en Delft, en un archivo IFC, sobre el alcantarillado real de su calle. La planta baja desagua sola. El sótano, no.',
    heroAlt: 'Una casa de ladrillo cortada por la mitad sobre una calle de cristal, con desagües verdes, rojos y azules y el colector público naranja al lado',
    keywords: ['sótano por debajo del alcantarillado', 'cota de solera', 'alcantarillado en 3D', 'redes subterráneas 3D', 'visor WFS 3D', 'WFS e IFC', 'saneamiento BIM', 'IfcPipeSegment', 'IfcDistributionSystem', 'bomba de achique sótano'],
    faqs: [
      { q: '¿Qué es la cota de solera de un colector?', a: 'La altura del fondo interior del tubo, por donde corre el agua. Se mide sobre el nivel cero del país, no desde la calle.' },
      { q: '¿Cómo sé si un sótano puede desaguar solo?', a: 'Compara cotas. Su desagüe tiene que llegar a la calle por encima del colector, y sus aparatos tienen que estar por encima del nivel de la calle. Si no, hace falta una bomba o una protección contra el retorno, según tu normativa.' },
      { q: '¿Puedo abrir un WFS junto a un archivo IFC?', a: 'Sí. Pega la dirección del WFS en las capas de datos del visor. La capa cae en el mismo sitio que el modelo, sin cuenta.' },
      { q: '¿Puedo usar este mapa para excavar?', a: 'No. Pide antes el aviso oficial de tu país. En los Países Bajos se llama KLIC.' },
    ],
    refNotes: [
      'Una lista de comprobación de desagües, en neerlandés. Pide bomba o protección contra el retorno por debajo de 150 mm sobre la calle, y cita la NEN 3215, artículo 4.1.4.',
      'La guía de un fabricante, con el bucle del tubo a presión por encima del nivel de retorno.',
      'El registro de alcantarillado que comparten los municipios holandeses, con sus servicios web.',
      'La clase que une tubos, pozos y aparatos en un sistema con un fin.',
      'El servicio holandés que dice dónde hay cables y tubos antes de excavar.',
      'Los edificios, las calles y los árboles, de sus colaboradores (ODbL).',
    ],
    intro: [
      'Un sótano con baño parece fácil. Hasta que alguien pregunta a qué altura está el alcantarillado y nadie lo sabe.',
      'En los Países Bajos se puede consultar. Así que dibujamos una casa en Delft en un archivo IFC, la pusimos en el mapa y dejamos que entrara a su lado el alcantarillado real de la calle.',
    ],
    open: ['Puedes ', 'abrir la casa con su alcantarillado', ' en el navegador, sin cuenta. La casa es inventada. El alcantarillado, no.'],
    takeaways: [
      'Lo que cuenta es la cota del fondo del colector, no lo hondo que parezca.',
      'La planta baja llega a la calle 49 centímetros por encima del colector y desagua sola.',
      'El desagüe del sótano acaba 1,11 metros por debajo, así que una bomba tiene que subir el agua.',
      'Los tubos llegan de un WFS público. Tu propia red se puede dibujar igual.',
    ],
    parts: [
      {
        h: 'Ocho cotas cuentan toda la historia',
        p: ['Todas las alturas están en metros sobre NAP, el nivel cero holandés. Lee la tabla de arriba abajo, como haría el agua:'],
        table: {
          headers: ['Qué', 'Cota', 'De dónde sale'],
          rows: [
            ['Punto más alto del tubo a presión', '+0,85', 'Casa'],
            ['Planta baja', '+0,60', 'Casa'],
            ['Calle', '+0,30', 'Medición láser'],
            ['Desagüe verde, donde se une al colector', '−0,63', 'Casa'],
            ['Parte alta del colector', '−1,13', 'Registro'],
            ['Fondo del colector', '−1,53', 'Registro'],
            ['Suelo del sótano', '−2,00', 'Casa'],
            ['Desagüe rojo, donde entra en el pozo', '−2,64', 'Casa'],
          ],
        },
        after: 'Lo que está por encima del colector puede caer en él. Lo que está por debajo, no.',
      },
      {
        h: 'La planta baja desagua sola',
        p: [
          'La cocina, el aseo y el baño de arriba comparten el tubo verde. Baja un centímetro por cada metro y llega con margen.',
          ['Hay una segunda regla. Cuando llueve mucho, un colector puede llenarse hasta la calle. En los Países Bajos, ', 'lo que está a menos de 15 centímetros sobre la calle', ' necesita una bomba o una protección contra el retorno. Este suelo está a 30.'],
        ],
      },
      {
        h: 'El sótano necesita una bomba',
        p: [
          'La ducha, el inodoro y la lavadora de abajo desaguan en un pozo bajo el suelo. Un flotador arranca la bomba cuando sube el agua.',
          ['El tubo naranja hace algo que parece raro: sube ', 'por encima del nivel de la calle', ' y vuelve a bajar. Ese bucle está ahí para que un colector lleno no pueda volver a entrar en la casa. La válvula ayuda, pero el bucle no depende de ella.'],
        ],
      },
      {
        h: 'La lluvia tiene su tubo hasta la calle',
        p: ['Lo azul es lluvia. El registro muestra un solo colector en esta calle para las dos aguas, así que hoy los dos tubos acaban en el mismo sitio. La casa las separa igualmente. Si un día el municipio pone un tubo de lluvia, nadie tendrá que levantar el suelo.'],
      },
      {
        h: 'De dónde sale el alcantarillado',
        p: [
          ['Los municipios holandeses apuntan sus tubos en ', 'un registro común', ', abierto a todos. Responde por WFS, un servicio que entrega datos de mapa con todos sus campos. La escena se los pide al abrirse.'],
          'En esta parte de Delft devolvió 363 tubos el 28 de diciembre de 2026, y 362 tenían su cota. No es así en todas partes. En las zonas de Utrecht y Leiden que miramos, ninguno la tenía. Allí el visor dibuja el tubo plano sobre la calle y no se inventa nada.',
        ],
        table: {
          headers: ['Campo del registro', 'Qué da'],
          rows: [
            ['breedteLeiding', 'Ancho del tubo, en milímetros'],
            ['bobBeginpuntLeiding', 'Cota del fondo al principio'],
            ['bobEindpuntLeiding', 'Cota del fondo al final'],
            ['maaiveldhoogte', 'Cota del terreno en un pozo'],
            ['hoogtePut', 'Profundidad del pozo'],
          ],
        },
      },
      {
        h: 'Cómo se escriben los desagües en el IFC',
        p: [['Un tubo suelto dice poco. ', 'Un sistema', ' dice para qué sirve, y en este archivo hay tres:']],
        table: {
          headers: ['Qué', 'Clase', 'Tipo'],
          rows: [
            ['Cae solo', 'IfcDistributionSystem', 'WASTEWATER'],
            ['Lo sube la bomba', 'IfcDistributionSystem', 'SEWAGE'],
            ['Lluvia', 'IfcDistributionSystem', 'RAINWATER'],
            ['Tubos', 'IfcPipeSegment', 'RIGIDSEGMENT'],
            ['Pozo de la bomba', 'IfcDistributionChamberElement', 'SUMP'],
            ['Bomba', 'IfcPump', 'SUBMERSIBLEPUMP'],
            ['Flotador', 'IfcSensor', 'LEVELSENSOR'],
          ],
        },
        after: 'Cada tubo tumbado lleva además su pendiente y su cota en los dos extremos. Pulsa uno para leerlas.',
      },
      {
        h: 'Hazlo con tu edificio',
        p: ['Funciona con cualquier red que apunte sus cotas: alcantarillado, agua, gas o calefacción.'],
        steps: [
          { title: 'Abre tu IFC en el mapa', body: 'Con coordenadas en el archivo, cae en su sitio y a su altura.' },
          { title: 'Añade la red', body: 'En los Países Bajos, elige el alcantarillado en la lista de datos públicos. En otro lugar, pega la dirección de un WFS o suelta un GeoJSON o un Shapefile.' },
          { title: 'Marca «Dibujar como tubos»', body: 'Está en el estilo de la capa. Di qué campo es el diámetro y cuáles son las cotas.' },
          { title: 'Vuelve el suelo de cristal', body: 'Con el botón de la flecha hacia abajo, en el borde derecho del mapa.' },
        ],
        after: ['Si los tubos flotan o se hunden, hay dos niveles cero mezclados. ', 'Revisa antes las coordenadas y las alturas', '.'],
      },
    ],
    shots: [
      { alt: 'Casa de ladrillo con sótano sobre una calle de cristal, con un colector naranja a lo largo del canal', caption: 'Arrastra el borde: la calle, y la misma calle vuelta cristal. Lo naranja es el alcantarillado real; los cilindros oscuros son sus pozos.', before: { alt: 'La misma casa de ladrillo en su calle junto al canal, con árboles y vecinos', labels: ['Calle', 'Debajo'] } },
      { alt: 'Casa cortada por la mitad, con un desagüe verde que sale hacia el colector naranja de la calle', caption: 'La casa cortada por la mitad. El tubo verde cae solo.' },
      { alt: 'Sótano cortado, con un desagüe rojo bajo el suelo que acaba en un pozo negro con una bomba azul', caption: 'El tubo rojo acaba en el pozo, más bajo que el colector de la derecha. El tubo naranja sube desde la bomba.' },
      { alt: 'Zanja delante de la casa con un tubo azul de lluvia y uno verde de aguas residuales que llegan al colector público', caption: 'La calle abierta: lluvia en azul, aguas residuales en verde y el colector público en naranja.' },
      { alt: 'Barrio de Delft visto a través, con colectores naranjas bajo todas las calles', caption: 'El barrio entero. Pulsa un tubo para leer su ficha.' },
    ],
    honest: { title: 'Casa inventada, alcantarillado real', text: 'Nadie proyecta esta casa. Está sobre un aparcamiento. Sus tubos tienen medidas habituales que nadie ha calculado, y el punto donde se unen al colector lo elegimos nosotros. Las cotas del colector son las que escribió el municipio, y no las hemos medido.' },
    limitsH: 'Lo que no hace',
    limits: [
      'No calcula cuánta agua puede llevar un tubo.',
      'No conoce tu normativa local. El municipio decide cómo te conectas.',
      'No sirve de aviso antes de excavar. Aquí faltan acometidas, cables y gas.',
    ],
    toolWhy: 'Abre tu edificio y pon debajo los tubos de su calle. Gratis, y tu archivo IFC no se sube.',
  },
}

export const CANAL_HOUSE_POST_ES = buildCanalHousePost(ES)
