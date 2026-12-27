import type { BlogPost } from '../blog-posts'
import { buildBuiltModelPosts, type BuiltModelsText } from '../blog-built-models-en'

const ES: BuiltModelsText = {
  lang: 'es',
  category: 'Herramientas y comparativas',
  posts: [
    {
      title: 'Modelo BIM de un puente: una pasarela en Kioto para abrir y desmontar',
      seoTitle: 'Modelo BIM de un puente en IFC para descargar',
      seoDescription: 'Una pasarela completa en IFC 4.3: pilotes, apoyos, vigas, tablero y barandillas. Ábrela sobre el río Kamo en tu navegador, desmóntala y descárgala.',
      excerpt: 'Kioto anunció una pasarela aquí y luego dijo que no. Dibujamos otra, inventada, para ver dos cosas: cómo se ordena un puente en IFC y qué le hace un puente a una vista.',
      heroAlt: 'Modelo IFC de una pasarela de acero sobre el río Kamo en Kioto, con las colinas detrás y tejados de teja delante',
      keywords: ['modelo bim puente', 'puentes bim', 'puente ifc', 'ifc 4.3 puente', 'archivo ifc de ejemplo', 'IfcBridge', 'IfcBridgePart', 'pasarela peatonal 3d', 'descargar ifc puente'],
      faqs: [
        { q: '¿Qué versión de IFC necesito para un puente?', a: 'IFC 4.3. Tiene IfcBridge y sus partes. Los archivos en IFC2x3 o IFC4 suelen guardar un puente como edificio o como objetos genéricos.' },
        { q: '¿En qué se diferencian IfcBridge e IfcBridgePart?', a: 'IfcBridge es la obra entera. IfcBridgePart la divide: cimentación, estribos, pilas, superestructura y tablero. Las vigas, losas y barandillas pertenecen a una parte.' },
        { q: '¿Dónde descargo un puente IFC de ejemplo?', a: 'Aquí: abre la escena y descarga el archivo, de unos 4 MB. buildingSMART también publica puentes de ejemplo en GitHub.' },
        { q: '¿Es el puente que Kioto quiso hacer en los noventa?', a: 'No. Es un puente inventado en un lugar público, y no copia aquel diseño.' },
      ],
      refNotes: ['Cómo la ciudad anunció aquí una pasarela en 1996 y la retiró en 1998.', 'Los nombres que puede tener una parte de un puente: estribo, tablero, cimentación, pila, superestructura y otros.', 'Río, caminos, calles y edificios, de sus colaboradores (ODbL).'],
      intro: [
        'Un modelo de puente en IFC es un IfcBridge dividido en partes: cimentación, estribos, pilas, superestructura y tablero. Cada parte contiene sus vigas, apoyos, losas y barandillas.',
        'Aquí tienes uno completo, sobre el río Kamo en Kioto. Es inventado. El río, las calles y las casas de alrededor salen del mapa.',
      ],
      open: ['Puedes ', 'abrir la pasarela sobre el río', ' en tu navegador, sin cuenta, y descargar el archivo.'],
      takeaways: [
        'Un puente no tiene plantas. Su árbol va por partes, de la cimentación al tablero.',
        'Más de la mitad del hormigón está en la cimentación, donde nadie lo verá.',
        'El archivo responde a las preguntas de cantidad. El mapa, a las del lugar.',
        'Lo que nadie calculó también está escrito en el archivo.',
      ],
      parts: [
        {
          h: 'El puente al que Kioto dijo que no',
          p: [
            ['En 1996 el alcalde de Kioto anunció una pasarela en este sitio, inspirada en el Pont des Arts de París. Mucha gente se opuso: a la copia, a perder la vista de las colinas, a llenar más las callejuelas. El plan ', 'se retiró en 1998', '.'],
            'No tomamos partido, y nuestro puente no es aquel diseño. Pero la pregunta es buena. ¿Qué le haría un puente a esta vista? Un plano en papel blanco no puede responderla. Un modelo puesto en su sitio al menos la enseña, y para eso está la imagen de arriba: mueve el borde.',
          ],
        },
        {
          h: 'Cómo se ordena un puente en IFC',
          p: [['Un edificio va por plantas. Un puente va por partes, e IFC 4.3 ', 'tiene una lista de nombres para ellas', '. El nuestro usa cinco tipos en siete partes:']],
          table: {
            headers: ['Parte', 'Qué contiene', 'Elementos'],
            rows: [
              ['Cimentación', '20 pilotes perforados, 4 encepados y sus armaduras', '64'],
              ['Dos estribos', 'Muros de piedra, escaleras, rampas plegadas, barandillas y 2 apoyos cada uno', '44'],
              ['Dos pilas', 'Fuste, cabezal y 2 apoyos cada una', '8'],
              ['Superestructura', 'Dos vigas de acero por tramos, travesaños, ménsulas y uniones atornilladas', '157'],
              ['Tablero', 'Tablas, barandillas, luces, bancos y juntas de dilatación', '150'],
            ],
          },
          after: 'Son 423 elementos. Haz clic en cualquiera y el árbol se abre por su parte, así que siempre sabes dónde estás.',
        },
        {
          h: 'Del pilote al pasamanos',
          p: [
            'Sigue el peso de una persona hacia abajo. Tablas, un travesaño de acero, una viga, un apoyo de goma, la pila, el encepado, los pilotes, el terreno. Cada paso es un objeto con su propia clase, y puedes hacer clic en todos.',
            'Fíjate en dos cosas. La viga gana canto sobre las pilas, de 0,65 a 1,15 metros, porque ahí es donde más trabaja. Y nunca toca la piedra: descansa en ocho apoyos, cuatro filas de dos, para que el acero pueda crecer en verano.',
          ],
        },
        {
          h: 'Lo que cuentan las cantidades',
          p: ['El archivo trae sus propias cantidades, así que nadie tiene que medir el modelo a mano:'],
          table: {
            headers: ['Pregunta', 'Respuesta en el archivo'],
            rows: [
              ['Longitud y cómo se reparte', '68 m: 18 + 32 + 18'],
              ['Acero de la estructura', '61,3 toneladas'],
              ['Hormigón', '582,5 m³'],
              ['Pilotes, todos juntos', '252 m'],
              ['Superficie del tablero', '265 m²'],
              ['Pendiente del tablero y de las rampas', '1:20 y 1:12'],
            ],
          },
          after: 'Mira el hormigón. En un puente que parece tan ligero, 332 de esos metros cúbicos son pilotes y encepados, bajo tierra, donde ninguna imagen de proyecto los enseña.',
        },
        {
          h: 'Lo que solo te dice el mapa',
          p: ['Nada de esto está en el archivo IFC. Aparece cuando el puente está en su sitio:'],
          list: [
            'El extremo oeste llega a un parque pequeño, a unos pasos de Pontochō. Esa callejuela es estrecha, y pasaría más gente por ella.',
            'El extremo este llega junto a una calle con un tren y un canal debajo. El mapa sabe por dónde van, no a qué profundidad. Nuestros pilotes se quedan en el lado del río.',
            'El camino del río sigue por debajo del puente, así que alguien lo mirará desde abajo. La parte inferior también es una fachada.',
          ],
        },
        {
          h: 'Revisa el archivo de tu puente',
          p: [['Si tu puente viene de otro programa, mira primero estas seis cosas. Lo que cambió en el estándar está en ', 'nuestra guía de IFC 4.3', '.']],
          steps: [
            { title: 'La versión', body: 'IFC4X3 en la cabecera. En versiones anteriores no existe IfcBridge.' },
            { title: 'Las partes', body: 'IfcBridgePart con su tipo: PIER, DECK y demás. Una sola parte llamada «Puente» con todo dentro no ayuda a nadie.' },
            { title: 'Clases de verdad', body: 'Los apoyos como IfcBearing y los pilotes como IfcPile. Si todo es IfcBuildingElementProxy, no se puede pedir ninguna cantidad por clase.' },
            { title: 'Cantidades', body: 'Longitudes, volúmenes y pesos en el archivo, no solo en una hoja aparte.' },
            { title: 'El lugar', body: 'Una conversión cartográfica con el código correcto. Para Kioto es EPSG:6674. Abre el archivo en el mapa y mira los dos extremos.' },
            { title: 'Lo que falta', body: 'Di qué no se ha calculado ni levantado. El nuestro tiene un conjunto de propiedades solo para eso.' },
          ],
        },
      ],
      shots: [
        { alt: 'El río Kamo con la pasarela de acero inventada de orilla a orilla', caption: 'Arrastra el borde: el río como está hoy y con nuestro puente inventado.', before: { alt: 'El río Kamo entre Sanjō y Shijō, sin puente', labels: ['Hoy', 'Con el puente'] } },
        { alt: 'Pasarela IFC con un color por parte: pilotes en marrón, estribos en amarillo, pilas en verde, vigas en rojo y tablero en azul, sobre un bloque de terreno', caption: 'El mismo archivo, con un color para cada tipo de parte. Lo marrón es la cimentación, bajo tierra.' },
        { alt: 'Sección del terreno en una pila de la pasarela: pilotes, encepado, fuste, apoyo, viga, tablero y barandilla', caption: 'Sección en la pila oeste. Las cotas del terreno salen del relieve; la longitud de los pilotes es supuesta.' },
        { alt: 'La pasarela IFC sola, de perfil, con sus pilotes, pilas, estribos y farolas', caption: 'El puente entero de perfil, sin nada alrededor.' },
        { alt: 'La pasarela desde el camino junto al río Kamo, a la altura de los ojos, con árboles en la orilla', caption: 'Desde el camino del río, a la altura de una persona. Esta es la vista por la que se discutió.' },
      ],
      honest: { title: 'Un modelo para mirar, no un proyecto', text: 'Nadie calculó cargas, vibraciones, crecidas ni socavación, y no hubo estudio del terreno. Tampoco revisamos las normas japonesas. El archivo lo dice en su propio conjunto de propiedades. No construyas con él.' },
      limitsH: 'Lo que no hace',
      limits: [
        'No tiene alineación. Nuestro visor lista IfcAlignment pero no lo dibuja, así que las formas son sólidos normales.',
        'No dice si el puente sería buena idea. Solo enseña lo que se vería.',
        'La profundidad del tren y del canal no está en el mapa, así que el modelo no puede comprobar la distancia.',
      ],
      toolWhy: 'Abre tu propio puente, en IFC 4.3 o anterior. Gratis y sin subir nada.',
    },
  ],
}

export const BUILT_MODEL_POSTS_ES: BlogPost[] = buildBuiltModelPosts(ES)
