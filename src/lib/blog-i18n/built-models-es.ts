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
    {
      title: 'Reforma en IFC: qué se queda, qué se derriba y qué es nuevo, en 3D',
      seoTitle: 'Plano de derribo y obra nueva en IFC y 3D',
      seoDescription: 'Un solo archivo IFC con lo que se queda, lo que se derriba y lo nuevo. Mira en 3D la reforma de un piso de Barcelona, dentro de su edificio, y descárgalo.',
      excerpt: 'Un piso del casco antiguo de Barcelona antes, durante y después de la reforma, en un solo archivo IFC. Y una finca donde los trasteros se convierten en ascensor.',
      heroAlt: 'Piso del casco antiguo de Barcelona visto desde arriba tras la reforma, con suelos hidráulicos, las plantas superiores retiradas y las fincas vecinas alrededor',
      keywords: ['plano demolicion', 'plano derribo y obra nueva', 'reforma piso barcelona', 'ifc reforma', 'ascensor en edificio existente', 'fases revit demolicion', 'ifc estado existente nuevo', 'bim rehabilitacion', 'planta demolicion'],
      faqs: [
        { q: '¿Cómo marca IFC un muro que se va a derribar?', a: 'Con la propiedad Status, en el conjunto común del elemento: Pset_WallCommon en los muros. El valor es DEMOLISH. Los demás son EXISTING, NEW, TEMPORARY, OTHER, NOTKNOWN y UNSET.' },
        { q: '¿Puede un solo IFC llevar el antes y el después?', a: 'Sí. Todo está en el archivo, cada elemento con su estado, y el visor enseña u oculta lo que toca en cada momento.' },
        { q: '¿Qué colores uso para lo derribado y lo nuevo?', a: 'Depende del país. Amarillo para lo que se quita y rojo para lo nuevo es habitual en Italia, Alemania y Austria. Consulta la norma del lugar donde presentes el plano.' },
        { q: '¿Las habitaciones también tienen estado?', a: 'No en el conjunto estándar. Dibujamos las habitaciones viejas y las nuevas como espacios distintos y las marcamos en un conjunto de propiedades nuestro.' },
      ],
      refNotes: ['Los valores que puede tener un elemento según el estándar: demoler, existente, nuevo, temporal y otros.', 'Revit exporta una fase del proyecto, la última si no se dice otra cosa.', 'Calles y edificios alrededor del piso y de la finca, de sus colaboradores (ODbL).'],
      intro: [
        'Un archivo IFC puede decir de cada muro si se queda, se derriba o es nuevo. La propiedad se llama Status y sus valores son EXISTING, DEMOLISH y NEW.',
        'Aquí tienes un piso del casco antiguo de Barcelona con todo eso en un solo archivo, dentro de su edificio y con las plantas de arriba retiradas. El piso es inventado. La calle y las fincas vecinas salen del mapa.',
      ],
      open: ['Puedes ', 'abrir la obra del piso', ' en el navegador y descargar el archivo, sin cuenta.'],
      takeaways: [
        'Una propiedad, Status, separa lo existente, lo derribado, lo nuevo y lo temporal.',
        'El archivo conserva los muros que se quitan, así que puedes medir el derribo.',
        'Los puntales también son objetos: llegan y se van.',
        'Si te faltan los muros derribados, mira primero la exportación.',
      ],
      parts: [
        {
          h: 'Cuatro estados, un archivo',
          p: [['El estándar tiene ', 'una lista corta de valores', ' para lo que le pasa a un elemento. En nuestro piso, todo lo que tiene un papel en la obra lleva uno:']],
          table: {
            headers: ['Status', 'Qué es aquí', 'Objetos'],
            rows: [
              ['EXISTING', 'Muros de carga, vigas, balcones, puerta de entrada', '55'],
              ['DEMOLISH', '7 tabiques, 2 huecos en el muro de carga, 7 puertas, 5 ventanas, suelos, cocina y baño', '43'],
              ['NEW', '5 tabiques, un hueco tapiado, una viga de acero, 4 puertas, 5 ventanas, suelos, lámparas, baño', '42'],
              ['TEMPORARY', '6 puntales de acero y 4 tablones, mientras se abre el muro de carga', '10'],
            ],
          },
          after: 'En la imagen, lo amarillo se va, lo rojo es nuevo, lo azul es temporal y lo gris se queda. Esos colores son nuestros. Las normas de los planos cambian de un país a otro; los valores del archivo, no.',
        },
        {
          h: 'Para qué sirve la reforma',
          p: [
            'Antes, el piso tiene nueve estancias y tres no tienen ventana: una alcoba, el comedor y un dormitorio. Juntas suman 30 metros cuadrados donde nunca entra el día.',
            'Después tiene siete. El salón y la cocina son un solo espacio de 32 metros cuadrados que llega a los balcones. Lo que era oscuro forma parte ahora del salón o de un dormitorio, o es un vestidor y un paso. Se puede leer en una tabla, pero ponerse en medio del salón nuevo es más rápido.',
          ],
        },
        {
          h: 'Lo que el archivo te deja medir',
          p: ['Los elementos que se quitan siguen en el archivo, con sus mediciones. Así, las primeras preguntas de quien hace la obra tienen respuesta:'],
          table: {
            headers: ['Pregunta', 'Respuesta en el archivo'],
            rows: [
              ['Muros que se derriban', '76,5 m², 8,4 m³ antes de romperlos'],
              ['Acabados viejos que se retiran', '81,7 m²'],
              ['Muros nuevos', '48,2 m²'],
              ['Viga sobre el hueco nuevo', 'HEB 200, sobre dos dados de hormigón'],
              ['Puntales que hay que alquilar', '6'],
            ],
          },
          after: 'Los puntales son lo que casi todos los planos olvidan. Un muro de carga se abre en un orden: primero los puntales, después la viga y al final el hueco. Si están en el modelo, alguien ha pensado en ello.',
        },
        {
          h: 'Un ascensor donde no lo había',
          p: [
            ['El segundo archivo es una finca del Eixample. Junto a cada rellano había un trastero, uno encima de otro. ', 'En esta escena se convierten en un ascensor', '.'],
            'Lo que se quita es poco y muy exacto: siete puertas, siete trozos de muro y ocho trozos de forjado, 24,5 metros cuadrados en total. Lo que llega es un hueco, siete puertas de rellano y una cabina que sube 19,65 metros. Los 546 objetos marcados como existentes se quedan donde están.',
          ],
        },
        {
          h: 'Por qué desaparecen tus muros derribados',
          p: [
            ['Una sorpresa habitual: el proyecto tiene los muros viejos y el IFC no. Muchos programas exportan un solo momento del proyecto. En Revit eliges ', 'la fase que se exporta', ', y si no dices nada es la última. Para entonces, los muros viejos ya no están.'],
            'Hay dos salidas. Exportar dos archivos, uno por fase, y abrirlos juntos. O escribir el estado en cada elemento y exportar desde una vista donde se vea todo, si tu programa lo permite.',
          ],
        },
        {
          h: 'Revisa tu propio archivo',
          p: [['Antes de enviar una reforma, ábrela y mira estas cinco cosas. Si tienes dos archivos en lugar de uno, ', 'compara las dos versiones', '.']],
          steps: [
            { title: '¿Existe Status?', body: 'Pulsa un muro y mira en Pset_WallCommon. Si solo está en una propiedad de tu programa, los demás no la encontrarán.' },
            { title: '¿Hay algo en DEMOLISH?', body: 'Busca el valor. Cero resultados en una reforma quiere decir que los muros viejos no se exportaron.' },
            { title: '¿Todo es NEW?', body: 'Algunas exportaciones marcan todo el edificio como nuevo. Mira un muro que sepas que es viejo.' },
            { title: '¿Se pisan lo viejo y lo nuevo?', body: 'Un muro nuevo en el sitio de uno viejo es normal. Dos nuevos en el mismo sitio, no.' },
            { title: '¿Están las mediciones?', body: 'Sin áreas ni volúmenes, el escombro hay que medirlo a mano.' },
          ],
        },
      ],
      shots: [
        { alt: 'El piso tras la reforma, visto desde arriba: salón grande con suelo hidráulico, dos dormitorios y un baño', caption: 'Arrastra el borde: el piso antes y después, desde el mismo sitio.', before: { alt: 'El piso antes de la reforma, visto desde arriba, dividido en nueve estancias pequeñas', labels: ['Antes', 'Después'] } },
        { alt: 'La obra del piso desde arriba: tabiques que se derriban en amarillo, muros nuevos en rojo, puntales en azul y el resto en gris', caption: 'La obra. Lo amarillo se va, lo rojo es nuevo, lo azul es temporal y lo gris se queda.' },
        { alt: 'Salón nuevo del piso con vigas de madera, suelo hidráulico, isla de cocina y dos balcones', caption: 'El salón nuevo, hacia los balcones.' },
        { alt: 'Detalle de la obra: puntales y una viga en azul bajo un muro de carga gris, entre tabiques amarillos y muros nuevos rojos', caption: 'Los puntales azules sujetan el muro de carga mientras se abre.' },
        { alt: 'Corte de una finca del Eixample con su escalera y un hueco de ascensor nuevo en rojo, de la planta baja al último piso', caption: 'El hueco nuevo, donde estaban los trasteros.' },
      ],
      honest: { title: 'Un piso inventado, no un proyecto', text: 'En este piso no vive nadie: lo dibujamos dentro del contorno de un edificio del mapa. Nadie ha calculado la viga ni los puntales, y las medidas del ascensor son de demostración, no una norma. Lo que sujeta un muro lo decide un técnico.' },
      limitsH: 'Lo que no hace',
      limits: [
        'No lleva fechas ni tareas. Están los estados, no el calendario.',
        'No cuenta los residuos por tipo ni lo que ocupa el escombro una vez roto.',
        'No lo hemos comprobado con la normativa de edificación de Barcelona.',
      ],
      toolWhy: 'Abre tu propia reforma y busca DEMOLISH. Gratis y sin subir nada.',
    },
    {
      title: 'Desmonte y terraplén en IFC: una casa en una ladera empinada',
      seoTitle: 'Casa en pendiente: desmonte y terraplén en IFC',
      seoDescription: 'Una casa en una ladera empinada con su excavación, sus muros y sus rellenos, en IFC 4.3. Mira cada desmonte en 3D sobre el relieve real y descarga los archivos.',
      excerpt: 'Tres plantas, un muro que aguanta la montaña, diez excavaciones y ocho rellenos. Una casa inventada sobre Barcelona para ver cómo se escribe el movimiento de tierras en IFC y adónde va la tierra.',
      heroAlt: 'Casa escalonada con tejados de teja que baja por una ladera empinada, con la ciudad de Barcelona y el mar al fondo',
      keywords: ['desmonte y terraplen', 'casa en pendiente', 'movimiento de tierras bim', 'volumen de excavacion', 'muro de contencion ifc', 'ifc terreno', 'IfcEarthworksCut', 'casa en ladera seccion', 'excavacion revit'],
      faqs: [
        { q: '¿Cómo se modela una excavación en IFC?', a: 'Con IfcEarthworksCut, en IFC 4.3. La excavación va unida al terreno del que se saca, normalmente un IfcGeotechnicalStratum.' },
        { q: '¿Por qué me sale demasiado volumen de excavación?', a: 'A menudo porque la excavación es una caja que también contiene aire por encima de la ladera. Cuenta solo la parte que estaba dentro del terreno.' },
        { q: '¿La tierra ocupa más cuando se saca?', a: 'Sí. La tierra común crece más o menos una cuarta parte: 100 metros cúbicos en el terreno son 125 en el camión. La arcilla y la roca crecen más.' },
        { q: '¿Puedo usar estos muros para mi casa?', a: 'No. Tienen medidas habituales y nadie los ha calculado. Una ladera real necesita un estudio geotécnico y un técnico.' },
      ],
      refNotes: ['Qué es una excavación, de qué se puede sacar y qué la puede rellenar.', 'Tabla 1-1: cuánto crece la tierra al excavarla y cuánto encoge al compactarla.', 'El relieve de la ladera, del instituto cartográfico de Cataluña (CC BY 4.0).', 'Carretera, edificios y nombres alrededor de la casa, de sus colaboradores (ODbL).'],
      intro: ['En IFC 4.3, la tierra que se quita es un IfcEarthworksCut y la que se vuelve a poner es un IfcEarthworksFill. Cada excavación pertenece al terreno del que sale.', 'Esta casa enseña cómo encajan. Está en una ladera empinada sobre Barcelona, encima del relieve del mapa. La casa es inventada y nadie la proyecta allí.'],
      open: ['Puedes ', 'abrir la casa en su ladera', ' en el navegador y descargar los archivos, sin cuenta.'],
      takeaways: ['Una excavación es un hueco con volumen, unido al terreno del que sale.', 'La misma tierra tiene tres volúmenes: en el terreno, en el camión y compactada.', 'Tres escalones pequeños piden menos excavación en un mismo punto que una gran plataforma.', 'Deja la excavación en su propio archivo y nada se contará dos veces.'],
      parts: [
        {
          h: 'La ladera decide la casa',
          p: ['En un terreno llano eliges una cota y dibujas el resto. En una ladera, cada cota cuesta tierra. Si pones la casa alta, el lado de abajo queda en el aire. Si la pones baja, el lado de arriba queda enterrado.', 'Aquí el terreno baja unos siete metros bajo una casa de doce metros de fondo. Por eso la casa baja con él: tres plantas, cada una medio nivel por debajo de la anterior. Se llega en coche por arriba y el salón está abajo, con la terraza y las vistas.'],
        },
        {
          h: 'Excavar: diez cortes',
          p: [['El estándar dice qué es una excavación: ', 'el hueco que queda en un trozo de terreno', ', que después puede llenar una cimentación o más tierra. En nuestro archivo hay diez, cada una con su tipo y su volumen:']],
          table: {
            headers: ['Excavación', 'Tipo en IFC', 'En el terreno'],
            rows: [
              ['Tierra vegetal', 'TOPSOILREMOVAL', '139 m³'],
              ['Detrás del muro de arriba', 'BASE_EXCAVATION', '297 m³'],
              ['Tres escalones para las plantas', 'STEPEXCAVATION', '115 m³'],
              ['Patio de llegada y escalera junto a la casa', 'CUT', '50 m³'],
              ['Zanjas de los muros y piscina', 'TRENCH, EXCAVATION', '13 m³'],
              ['Total', '', '614 m³'],
            ],
          },
          after: 'Casi la mitad está detrás del muro de arriba. Ese hueco es más ancho que el propio muro, porque allí tiene que trabajar gente y la tierra no se les puede caer encima. El plano de la casa terminada no lo enseña.',
        },
        {
          h: 'Aguantar: un muro, un drenaje y una cámara',
          p: ['La montaña no se apoya en la casa. Se apoya en un muro de contención. Detrás del muro hay grava, una lámina filtrante y un tubo con agujeros que se lleva el agua. Entre el muro y la casa queda una cámara ventilada, y así las habitaciones de atrás están secas y tienen ventana.', 'En una sección se ve todo a la vez. Cada pieza es un objeto, así que puedes preguntarle a cualquiera qué es.'],
        },
        {
          h: 'Rellenar: lo que vuelve y lo que se va',
          p: [['La tierra cambia de volumen cuando la mueves. Hemos usado ', 'los factores medios de un manual del ejército de Estados Unidos', ' para tierra común: 1 metro cúbico en el terreno son 1,25 en el camión y 0,9 una vez compactado.']],
          table: {
            headers: ['Tierra', 'En el camión'],
            rows: [
              ['Todo lo que se excava', '767 m³'],
              ['Lo que vuelve: detrás de los muros, bajo el patio y la terraza, tierra vegetal', '622 m³'],
              ['Lo que se va para siempre', '145 m³'],
              ['Grava que se compra', '77 m³'],
            ],
          },
          after: 'Los camiones se llevan 145 metros cúbicos, no 614. Y los 614 tienen que esperar en algún sitio de la ladera mientras se hacen los muros. Es una pregunta para la primera reunión, y el modelo es un buen lugar para hacerla.',
        },
        {
          h: 'Dos archivos, y por qué',
          p: ['La casa es un IFC y la excavación es otro. Si las excavaciones estuvieran en el mismo archivo que el terreno terminado, un programa que suma volúmenes podría contar la misma tierra dos veces.', ['Además, por separado cuentan la historia en orden: la ladera, los cortes y la casa. ', 'Abre solo la excavación', ' para ver cada corte en rojo.']],
        },
        {
          h: 'Revisa tu propio archivo',
          p: [['Si solo necesitas la cifra, ', 'hay una forma de calcular una excavación desde el modelo', ' sin dibujar los cortes. Si los tienes, mira esto:']],
          steps: [
            { title: '¿Cada excavación tiene su terreno?', body: 'Una excavación suelta no es válida. Tiene que ir unida a un estrato o a un relleno.' },
            { title: '¿Hay aire en la excavación?', body: 'Mírala de lado. Si sobresale por encima de la ladera, su volumen es demasiado grande.' },
            { title: '¿Qué volumen es?', body: 'En el terreno, suelto o compactado. IFC tiene una cantidad distinta para cada uno.' },
            { title: '¿Los muros tienen drenaje?', body: 'Un muro de contención sin salida para el agua es una pregunta que hay que hacer.' },
            { title: '¿El relleno llega al muro?', body: 'Un hueco entre el relleno y el muro quiere decir que falta algo.' },
          ],
        },
      ],
      shots: [
        { alt: 'La casa terminada vista desde la ladera, con sus tejados, la piscina y la terraza', caption: 'Arrastra el borde: la ladera antes y la casa en su sitio.', before: { alt: 'La misma ladera sin la casa, con hierba y árboles', labels: ['Antes', 'Después'] } },
        { alt: 'La ladera antes de la casa, con cada excavación dibujada en rojo sobre el terreno', caption: 'La ladera con sus cortes, del archivo de excavación.' },
        { alt: 'Sección de la ladera y la casa: tres plantas que bajan en escalones, cada una sobre su excavación', caption: 'Sección: tres plantas, con medio nivel entre una y otra.' },
        { alt: 'Sección detrás del muro de arriba: grava, drenaje, muro de contención y cámara ventilada junto al dormitorio', caption: 'El muro aguanta la montaña. La casa está al lado.' },
      ],
      honest: { title: 'Una casa inventada en una ladera real', text: 'El relieve, la carretera y los vecinos salen del mapa. La casa, su jardín y su excavación son inventados. Las capas del terreno son supuestas, porque nadie ha hecho un sondeo. Los muros y los taludes de la obra no están calculados.' },
      limitsH: 'Lo que no hace',
      limits: ['No es un consejo para una ladera real. Manda el terreno, y alguien tiene que estudiarlo.', 'No enseña el orden de la obra ni la rampa de las máquinas.', 'El relieve tiene un punto cada pocos metros. Una obra real necesita un levantamiento de la parcela.'],
      toolWhy: 'Abre tu propia casa y ponla en su ladera. Gratis y sin subir nada.',
    },
  ],
}

export const BUILT_MODEL_POSTS_ES: BlogPost[] = buildBuiltModelPosts(ES)
