import type { BlogPost } from '../blog-posts'
import { buildLivingModelPosts, type LivingModelsText } from '../blog-living-models-en'

const ES: LivingModelsText = {
  lang: 'es',
  category: 'Gemelos digitales',
  posts: [
    {
      title: 'Modelo BIM de un túnel: ventiladores, lámparas y sensores en marcha',
      seoTitle: 'Túnel en BIM: ventilación, luz y sensores',
      seoDescription: 'Seis archivos IFC de un túnel que funcionan juntos: los sensores notan el aire malo y arrancan los ventiladores. Ábrelo en el navegador.',
      excerpt: 'Un túnel de carretera es una máquina. Separamos uno en seis archivos IFC, unimos sus sensores a sus ventiladores y dejamos pasar un día simulado, del atasco de la mañana al humo en el apartadero.',
      heroAlt: 'Interior de un túnel de carretera en IFC, con ventiladores en marcha de color azul bajo la bóveda, lámparas, señales y un sensor con su lectura',
      keywords: ['túnel BIM', 'modelo BIM de túnel', 'ventilación de túneles', 'ventilación longitudinal túnel', 'ventiladores de chorro túnel', 'gemelo digital túnel', 'IfcSensor', 'IfcFan', 'BIM IoT'],
      faqs: [
        { q: '¿Puede un archivo IFC guardar lecturas de sensores?', a: 'Puede guardar su historial. Las lecturas en vivo es mejor tenerlas fuera y unirlas al sensor por su GlobalId. El archivo dice qué sensor es y dónde está; la fuente dice qué marca ahora.' },
        { q: '¿Qué clase IFC tiene un ventilador de túnel?', a: 'IfcFan. En nuestro archivo es del tipo TUBEAXIAL, y el conjunto de propiedades Pset_FanTypeCommon guarda su caudal, su velocidad y su potencia.' },
        { q: '¿Un archivo para todo el túnel o uno por especialidad?', a: 'Uno por especialidad, todos con la misma conversión cartográfica. Cada equipo responde de su archivo y todos encajan al abrirlos juntos.' },
        { q: '¿Los valores son de un túnel real?', a: 'No. El túnel, el tráfico, los límites y las cargas son inventados. El trazado de la carretera y la montaña son reales.' },
      ],
      refNotes: ['La relación que une dos puertos: aquí, un sensor con su controlador y el controlador con un ventilador.', 'La clase para el registro de cómo funcionó algo a lo largo del tiempo, medido o simulado.', 'El trazado de la carretera y su entorno, obra de sus colaboradores (ODbL).'],
      intro: [
        'Un túnel de carretera es una máquina. Cuando el aire empeora, los sensores avisan a un controlador, el controlador arranca los ventiladores y los ventiladores empujan el aire hacia fuera. Casi todos los modelos de túneles enseñan solo las paredes.',
        'Este enseña la máquina. Estructura, calzada, electricidad, ventilación, seguridad y drenaje son seis archivos IFC, y un día simulado los recorre en cuatro minutos.',
      ],
      open: ['Puedes ', 'abrir el túnel en marcha', ' en tu navegador, sin cuenta. El día es simulado y el túnel, inventado; la montaña que lo rodea es real.'],
      takeaways: [
        'Cada valor pertenece a un objeto: la lectura a su sensor, la marcha a su ventilador, la carga al transformador.',
        'El IFC dice qué está conectado con qué. El valor en vivo se queda fuera y se une por el GlobalId.',
        'Las 136 lámparas del túnel juntas gastan menos de la mitad que un solo ventilador.',
        'Puedes poner tus lecturas en tu modelo de la misma manera.',
      ],
      parts: [
        {
          h: 'Seis archivos, un túnel',
          p: ['Nadie entrega un túnel de una pieza. Cada especialidad entrega su archivo, y la máquina solo funciona si todos coinciden. Los nuestros son 340 metros del mismo tubo, con la misma conversión cartográfica.'],
          table: {
            headers: ['Archivo', 'Qué contiene', 'Elementos'],
            rows: [
              ['Estructura', 'Revestimiento, frente de la boca, puertas, barandillas y pernos de los paneles', '91'],
              ['Calzada', 'Firme, bordillos, marcas y señales', '94'],
              ['Electricidad', '184 lámparas, 9 cuadros, un transformador, bandejas y tubos', '471'],
              ['Ventilación', '10 ventiladores, 16 sensores, 4 compuertas de humo, un conducto y un controlador', '52'],
              ['Seguridad', 'Red de incendios, hidrantes, señales de carril, cámaras y puestos de emergencia', '128'],
              ['Drenaje', 'Sumideros, pozos y tuberías', '71'],
            ],
          },
        },
        {
          h: 'El aire: quién lo nota y quién actúa',
          p: [
            'En la pared hay cuatro grupos de sensores. Cada grupo mide monóxido de carbono, dióxido de nitrógeno, visibilidad y velocidad del aire. El tráfico va ensuciando el aire a medida que entra, así que el último grupo marca más que el primero.',
            ['En el archivo no son cajas sueltas. Cada sensor tiene un puerto ', 'unido a un puerto del controlador', ', y el controlador está unido a los diez ventiladores y a las cuatro compuertas. Treinta señales en total. Si seleccionas un ventilador, puedes saber quién le da órdenes.'],
          ],
        },
        {
          h: 'Un atasco a las ocho de la mañana',
          p: ['Esta es la parte que hay que mirar. El reloj empieza a medianoche y cada hora dura diez segundos.'],
          steps: [
            { title: 'El tráfico se frena', body: 'Poco antes de las ocho los coches avanzan a paso de persona. Las señales de carril se ponen ámbar. Un coche lento pasa más tiempo en el tubo y ensucia más el aire.' },
            { title: 'Los sensores suben, uno tras otro', body: 'El de la boca sigue verde. Más adentro pasan a ámbar, y el más profundo, a rojo. La lectura flota al lado de cada uno.' },
            { title: 'Los ventiladores responden por escalones', body: 'Primero cuatro, luego seis, y los diez cuando no basta. En marcha se ven azules, y con ellos sube la velocidad del aire.' },
            { title: 'El controlador espera', body: 'Cuando el aire se limpia, los ventiladores no paran enseguida. Si lo hicieran, estarían toda la mañana arrancando y parando.' },
          ],
        },
        {
          h: 'Adónde va la energía',
          p: [
            'El transformador carga con la suma de todo lo demás, así que puedes comprobarla. En el archivo, una lámpara del túnel gasta 60 vatios y hay 136: 8,2 kilovatios con todas al máximo. Un ventilador gasta 22 kilovatios y hay diez: 220.',
            'Por eso no son las lámparas las que deciden el tamaño del transformador. Son los ventiladores, en los pocos momentos del día en que corren todos. Una lista de equipos te diría lo mismo, pero aquí ves cómo pasa.',
            'Las lámparas tienen su propio día. Cerca de la boca siguen la luz de fuera, para que la vista se acostumbre a la oscuridad. Más adentro no hace falta.',
          ],
        },
        {
          h: 'Las dos y media: humo en el apartadero',
          p: ['Una furgoneta se para con humo en el motor. Ahora cuatro archivos tienen que coincidir en el mismo momento.'],
          list: [
            'Ventilación: corren los diez ventiladores y se abren las compuertas sobre el apartadero.',
            'Seguridad: se cierran los carriles y se encienden en verde los rótulos de los puestos de emergencia.',
            'Electricidad: todas las lámparas pasan al máximo, sea la hora que sea.',
            'Estructura: las puertas están donde dicen los rótulos. Conviene comprobarlo antes de que alguien lo construya.',
          ],
          after: 'Es un esquema de la idea, no un estudio de incendios. Enseña qué objetos tienen que reaccionar, no si el humo se iría.',
        },
        {
          h: 'Qué objeto guarda cada valor',
          p: ['Los conjuntos de propiedades son los del estándar, así que otro programa también puede leerlos.'],
          table: {
            headers: ['Objeto', 'Clase', 'Fijo, en el archivo', 'Cambia durante el día'],
            rows: [
              ['Ventilador', 'IfcFan', 'Caudal, velocidad y potencia', 'En marcha o parado'],
              ['Sensores de aire', 'IfcSensor', 'Qué mide y dónde está', 'La lectura'],
              ['Controlador', 'IfcController', 'Sus tres límites, inventados', 'Nivel de 0 a 3'],
              ['Compuerta de humo', 'IfcDamper', 'Cuándo se abre', 'Abierta o cerrada'],
              ['Lámpara', 'IfcLightFixture', 'Vatios', 'Parte de la luz máxima'],
              ['Transformador', 'IfcTransformer', 'Tensiones y potencia, 400 kVA', 'Carga'],
            ],
          },
          after: ['El estándar tiene además una clase para ', 'el registro de un funcionamiento a lo largo del tiempo', '. Nuestro visor todavía no la lee, así que los valores que cambian llegan de fuera del archivo.'],
        },
        {
          h: 'Hazlo con tus sensores',
          p: ['Hacen falta una fuente, una regla y un elemento. Para esto el visor no envía tu modelo a ningún sitio.'],
          steps: [
            { title: 'Abre tu IFC', body: 'Tus sensores deberían tener clase y nombre. Si todos son IfcBuildingElementProxy, también puedes elegirlos a mano.' },
            { title: 'Añade la fuente', body: 'Una dirección que responda con tus lecturas en JSON o CSV, o un servidor MQTT. Indica cada cuánto hay que preguntar.' },
            { title: 'Une una lectura a un elemento', body: 'Elige el dispositivo en la fuente y el elemento en el modelo.' },
            { title: 'Escribe la regla', body: 'Por ejemplo: por encima de este valor, ámbar. Desde entonces el color cambia solo, y la lectura puede flotar junto al elemento.' },
          ],
        },
      ],
      shots: [
        { alt: 'Interior del túnel IFC de noche, con lámparas en la bóveda y los sensores en verde', caption: 'Medianoche en el túnel. Poco tráfico, aire bueno y la luz baja. Valores simulados.' },
        { alt: 'Sensores en la pared del túnel con su lectura al lado: 14 ppm en verde cerca de la boca y 26 ppm en ámbar más adentro', caption: 'Los sensores durante el atasco, cada uno con su lectura. Valores simulados en equipos inventados.' },
        { alt: 'Ventiladores azules bajo la bóveda del túnel IFC mientras las señales de carril ámbar avisan de tráfico lento', caption: 'Los ventiladores en marcha se ven azules. Valores simulados.' },
        { alt: 'Transformador y cuadros del túnel IFC en su sala junto al tubo, con la carga flotando encima', caption: 'La sala del transformador. La carga es la suma de lámparas, ventiladores y lo demás. Valores simulados.' },
        { alt: 'Apartadero del túnel IFC con las compuertas de humo abiertas en ámbar y los rótulos de emergencia en verde', caption: 'Humo en el apartadero: compuertas abiertas, carriles cerrados y rótulos encendidos. Un esquema de la idea, no un estudio de incendios.' },
      ],
      honest: { title: 'Un túnel inventado y un día inventado', text: 'Bajo este puerto hay un túnel, y no es este. El nuestro lo dibujamos con medidas habituales, y nos inventamos el tráfico, los límites y las cargas. No uses ninguno de estos números en un proyecto.' },
      limitsH: 'Lo que no hace',
      limits: [
        'No es un estudio de ventilación. El aire es una suma sencilla para cuatro tramos del tubo.',
        'Los ventiladores cambian de color, pero no giran.',
        'El visor enseña lecturas. No envía órdenes a ningún equipo.',
      ],
      toolWhy: 'Abre tu túnel, o uno de sus archivos. Gratis y sin subir nada.',
    },
    {
      title: 'Trenes en vivo dentro de una estación IFC: Tokio bajo la calle',
      seoTitle: 'Estación en BIM con trenes de Tokio en vivo',
      seoDescription: 'Una estación IFC bajo una calle de Tokio, con trenes que siguen a los reales. Mira qué es en vivo, qué se calcula y cómo reacciona el andén.',
      excerpt: 'Abrimos una calle de Shinjuku y pusimos debajo una estación IFC. Los trenes de sus andenes siguen a los reales, con datos abiertos, y el pavimento y las pantallas reaccionan cuando llega uno.',
      heroAlt: 'Calle de Shinjuku abierta para enseñar un modelo IFC de una estación, con un tren en el andén y torres encima',
      keywords: ['estación de tren BIM', 'BIM ferroviario', 'gemelo digital ferroviario', 'mapa metro Tokio 3D', 'trenes Tokio en tiempo real', 'mapa de trenes en vivo', 'estación IFC', 'ODPT'],
      faqs: [
        { q: '¿Los trenes están justo donde los veo?', a: 'No al metro. La fuente dice en qué estación está un tren, o entre qué dos. El visor calcula el movimiento del tramo, con el tren acelerando y frenando como lo hacen los trenes.' },
        { q: '¿Por qué está vacía la estación?', a: 'Puede ser de noche en Tokio, cuando el metro cierra. Pulsa el botón que reproduce la mañana grabada. El rótulo dirá entonces que es una grabación, y de qué día.' },
        { q: '¿Necesito una clave para los datos?', a: 'Para esta fuente de Toei, no. Otros operadores de Japón piden registrarse antes.' },
        { q: '¿Es la estación real?', a: 'El lugar, las vías y los andenes salen del mapa. Las salas y las profundidades son valores habituales, dibujados por nosotros. No es un levantamiento.' },
      ],
      refNotes: ['En qué estación está cada tren, o entre qué dos. CC BY 4.0.', 'Calles, vías, andenes y edificios, obra de sus colaboradores (ODbL).'],
      intro: [
        'Los trenes de esta estación siguen a los reales. Toei publica dónde está cada tren de su metro, y el visor lo mueve por el andén de nuestro modelo IFC.',
        'Encima hay una calle de Shinjuku, al pie de las torres del Gobierno Metropolitano. La abrimos para que puedas mirar dentro.',
      ],
      open: ['Puedes ', 'abrir la estación y esperar un tren', '. Funciona en el navegador, sin cuenta.'],
      takeaways: [
        'Una línea de datos abiertos basta para mover un tren por dentro de un edificio.',
        'La fuente da una estación o un tramo. El movimiento entre medias se calcula, y lo decimos.',
        'El pavimento y las pantallas son objetos IFC, así que una regla puede hacer que reaccionen a un tren.',
        'Cuando Tokio duerme puedes ver una mañana grabada, con su fecha en pantalla.',
      ],
      parts: [
        {
          h: 'Una estación es un edificio bajo una calle',
          p: [
            'En casi todos los mapas, una estación de metro es un punto con un nombre. Aquí son cuatro niveles: la calle, los pasillos, el vestíbulo y los andenes. El modelo tiene unos 1.300 objetos, de los tornos a los ascensores.',
            'El suelo se abre solo donde está la estación, así que nunca pierdes de vista la calle. Eso es lo útil para quien proyecta bajo tierra: ves lo que tienes encima.',
          ],
        },
        {
          h: 'Qué es en vivo y qué se calcula',
          p: [['Cada 30 segundos el visor pregunta a ', 'la fuente abierta de Toei', '. En la pantalla se juntan datos de distinto tipo, y no todos son igual de seguros.']],
          table: {
            headers: ['Lo que ves', 'De dónde sale'],
            rows: [
              ['Qué trenes circulan, por qué línea y en qué sentido', 'En vivo, de la fuente'],
              ['Cuánto retraso lleva un tren', 'En vivo, de la fuente'],
              ['En qué estación está, o entre qué dos', 'En vivo, de la fuente'],
              ['Su punto en la vía entre dos estaciones', 'Lo calcula el visor'],
              ['El andén que usa', 'Se deduce de su sentido y de las vías del mapa'],
              ['La profundidad de las vías y la forma de las salas', 'Valor de demostración, habitual'],
            ],
          },
        },
        {
          h: 'La estación responde',
          p: ['Ver pasar un tren es agradable. Empieza a ser útil cuando el edificio se entera. Por eso unimos el pavimento táctil y las pantallas de salidas de cada andén a la vía de al lado.'],
          list: [
            'Naranja: viene un tren a este andén.',
            'Verde: hay un tren parado aquí.',
            'Sin color: la vía está libre.',
          ],
          after: 'En un proyecto tuyo podría ser el ascensor que saca a la gente de ese andén, la ventilación del vestíbulo o el turno de limpieza. La regla es la misma.',
        },
        {
          h: 'Cuando Tokio duerme',
          p: ['El metro cierra de noche, y una estación vacía no explica nada. Por eso grabamos una mañana, la del lunes 28 de diciembre de 2026, y puedes verla cuando quieras. Conserva su hora y su fecha, y el rótulo dice Grabado. Nunca se hace pasar por directo.'],
        },
        {
          h: 'Hazlo con tu estación',
          p: [['Este artículo no explica la fuente de datos. Para eso, lee ', 'cómo conectamos los datos de transporte de Tokio', '. Con tu propio modelo son cuatro pasos:']],
          steps: [
            { title: 'Pon la estación en su sitio', body: 'Con su conversión cartográfica, o a mano. Las vías del mapa deberían pasar junto a tus andenes.' },
            { title: 'Activa los trenes', body: 'Elige una fuente en vivo si la hay para tu ciudad. Si no la hay, circulan trenes simulados por las vías del mapa, y el rótulo lo dice.' },
            { title: 'Da su altura a los carriles', body: 'Un mapa no sabe a qué profundidad está una vía. Tu modelo, sí.' },
            { title: 'Une un andén a su vía', body: 'Elige los elementos que deben reaccionar y el color de cada estado.' },
          ],
        },
      ],
      shots: [
        { alt: 'Shinjuku desde el aire, con el suelo abierto sobre una estación IFC y las torres alrededor', caption: 'La estación bajo su calle. El lugar y los contornos salen del mapa; las salas y las profundidades son valores habituales.' },
        { alt: 'Andén de la estación IFC con un tren de metro parado al lado', caption: 'En el andén. El tren sigue a uno real; la estación es nuestro modelo.' },
        { alt: 'Pavimento táctil y pantallas de salidas del andén IFC en naranja mientras se acerca un tren', caption: 'Naranja: viene un tren a este andén.' },
        { alt: 'El mismo andén con el pavimento y las pantallas en verde y un tren parado', caption: 'Verde: el tren está aquí.' },
        { alt: 'La misma estación durante la mañana grabada, con el rótulo que lo dice', caption: 'La mañana grabada del 28 de diciembre de 2026, con su rótulo.' },
      ],
      honest: { title: 'Datos abiertos, modelo nuestro', text: 'Toei y ODPT publican los datos de los trenes y no tienen nada que ver con esta página. La estación es una demostración que dibujamos sobre vías del mapa. No la uses para orientarte ni para coger un tren.' },
      limitsH: 'Lo que no hace',
      limits: [
        'No es un horario. Para tu viaje, usa el servicio del propio operador.',
        'Solo enseña los trenes que publica Toei. En Shinjuku circulan también otras compañías.',
        'No dice cuánta gente lleva cada tren. La fuente que usamos no lo da.',
      ],
      toolWhy: 'Abre el IFC de tu estación o de tu edificio. Gratis y sin subir nada.',
    },
  ],
}

export const LIVING_MODEL_POSTS_ES: BlogPost[] = buildLivingModelPosts(ES)
