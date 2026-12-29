import { buildSnowGondolaPost, type SnowGondolaText } from '../blog-snow-gondola-en'

const ES: SnowGondolaText = {
  lang: 'es',
  category: 'Gemelos digitales',
  post: {
    title: 'Mapa de esquí 3D con nieve medida y una telecabina en IFC',
    seoTitle: 'Mapa de esquí 3D con nieve medida y telecabina',
    seoDescription: 'Abre un mapa de esquí 3D en el navegador: pistas y remontes del mapa, espesor de nieve medido y una estación de telecabina en IFC con cabinas en marcha.',
    excerpt: 'Una estación de esquí pequeña del Tirol del Sur, dibujada a partir del mapa abierto. El espesor de nieve lo midieron personas en la montaña. La estación de la telecabina es un archivo IFC, y las cabinas del mapa pasan por dentro.',
    heroAlt: 'Estación de telecabina en IFC al anochecer, con las luces encendidas, cabinas en el cable y una pista roja que sube por la montaña nevada del fondo',
    keywords: ['mapa de esquí 3D', 'mapa de pistas 3D', 'estación de esquí 3D', 'mapa de espesor de nieve', 'espesor de nieve estaciones de esquí', 'API estado de remontes', 'estación de telecabina', 'IfcSensor', 'gemelo digital'],
    faqs: [
      { q: '¿El estado de los remontes de este mapa es en directo?', a: 'No. Los remontes siguen un día simulado, y la pantalla lo dice. De los valores que cambian, solo el espesor de nieve viene de una fuente real.' },
      { q: '¿De dónde sale el espesor de nieve?', a: 'De tres puntos de medición de Reinswald que publica el Open Data Hub South Tyrol con licencia CC0. Cada valor aparece con la fecha en que se midió.' },
      { q: '¿Hay una API abierta con el estado de los remontes?', a: 'No encontramos ninguna con una licencia abierta clara. Si gestionas una estación de esquí, tu propio sistema puede alimentar la misma escena.' },
      { q: '¿Puedo poner mi propia estación en el mapa?', a: 'Sí, con un IFC que lleve sus coordenadas. Si tiene un elemento llamado “Drive wheel”, el cable del mapa llega hasta él.' },
    ],
    refNotes: ['Espesor de nieve, nieve nueva y temperatura en puntos de todo el Tirol del Sur, con licencia CC0. Algunos registros tienen años, así que mira la fecha.', 'La lista de tipos de sensor del IFC. El espesor de nieve es uno de ellos.', 'Remontes, pistas, edificios y carreteras de la zona, obra de sus colaboradores (ODbL).'],
    intro: [
      'Un mapa de esquí te dice dónde están las pistas. Casi nunca te dice cuánta nieve tienen, ni te deja entrar en la estación de la telecabina, donde empieza el día.',
      'Este hace las dos cosas. Es Reinswald, una estación de esquí pequeña del Tirol del Sur. Las pistas y los remontes vienen del mapa abierto, la nieve se midió allí y la estación de la telecabina es un archivo IFC.',
    ],
    open: ['Puedes ', 'abrir la montaña', ' en tu navegador, sin cuenta. Los espesores de nieve son reales y llevan fecha. La estación es inventada y el día de los remontes es simulado.'],
    takeaways: [
      'Un espesor de nieve solo sirve si lleva fecha. Pasadas 48 horas, este mapa deja de mostrarlo como actual.',
      'En IFC, un medidor de nieve es un IfcSensor. La lectura se queda fuera del archivo y lo encuentra por su GlobalId.',
      'Las cabinas del mapa atraviesan el edificio del archivo y dan la vuelta a su propia polea motriz.',
      'No encontramos ninguna fuente abierta con el estado de los remontes, así que aquí siguen un día simulado.',
    ],
    parts: [
      {
        h: 'Nieve que puedes comprobar',
        p: [
          ['La mañana del 27 de diciembre de 2026 alguien midió la nieve en tres puntos de esta montaña. ', 'La región lo publica como datos abiertos', ', de uso libre, y la escena los pide cuando la abres.'],
        ],
        table: {
          headers: ['Punto', 'Altitud', 'Nieve', 'Nieve nueva', 'Medido'],
          rows: [
            ['Estación del valle', '1570 m', '30 cm', '20 cm', '27 dic 2026, 07:54'],
            ['Final de la telecabina', '2130 m', '40 cm', '25 cm', '27 dic 2026, 07:54'],
            ['Final del telesilla Sattele', '2460 m', '40 cm', '25 cm', '27 dic 2026, 07:54'],
          ],
        },
        after: 'Al abrirla recibes la última medición, así que tus números pueden ser otros. La parte azul de la escala es el espesor, y la fecha está siempre al lado.',
      },
      {
        h: 'Por qué la fecha importa más que el número',
        p: [
          'La misma fuente abierta guarda también un registro de 2017. Tiene el mismo aspecto que los nuevos. Un mapa que lo enseña sin fecha te dice que hay nieve cuando quizá no haya nada.',
          'Por eso la regla es sencilla: un espesor de más de 48 horas no se muestra como actual. El medidor no marca nada, y esa es la respuesta correcta.',
          'El blanco del suelo también sigue los tres puntos. Entre ellos se calcula según la altitud, y por debajo del más bajo suponemos 5 cm menos por cada 100 metros de bajada. Es un dibujo, no una medición.',
        ],
      },
      {
        h: 'Un cable que atraviesa un edificio',
        p: [
          'El mapa sabe por dónde va la telecabina, pero no conoce el edificio del que sale. Ese edificio lo dibujamos nosotros: 208 objetos, con su andén, sus cinco tornos para el forfait, una sala de control y una cubierta de madera.',
          ['El cable del mapa llega hasta la polea motriz del archivo, y las cabinas dan la vuelta en ella. Junto a la estación está el medidor de nieve, ', 'un sensor del tipo estándar para el espesor de nieve', '. Un segundo archivo pone el mismo medidor arriba.'],
        ],
      },
      {
        h: 'Un día en los remontes',
        p: ['El reloj recorre un día entero en 24 segundos. Es simulado, y un rótulo en la pantalla lo dice todo el tiempo.'],
        steps: [
          { title: 'Abren los remontes', body: 'Las luces sobre el andén se ponen verdes, la polea gira y salen las primeras cabinas.' },
          { title: 'Se levanta el viento', body: 'Antes de las 13:00 dos remontes quedan en espera. Sus luces se ponen naranjas y las cabinas esperan.' },
          { title: 'Todo cierra', body: 'Al final de la tarde las luces se ponen rojas y las pistas se cubren con las franjas de cerrado.' },
        ],
      },
      {
        h: 'Del andén a toda la montaña',
        p: [
          'El recorrido sube con las cabinas, de 1570 a 2130 metros. Las torres están donde las tiene el mapa; su altura y la curva del cable son estimadas.',
          ['Al final ves todas las pistas del mapa con su color. Cómo pasan las pistas y los remontes del mapa abierto al 3D ', 'tiene su propio artículo', '.'],
        ],
      },
      {
        h: 'Lo que preguntaría quien lleva la estación',
        p: ['Haz clic en el motor del andén. La respuesta está en el archivo, no en una carpeta en otro sitio:'],
        table: {
          headers: ['Objeto', 'Qué dice', 'Tipo de valor'],
          rows: [
            ['Motor principal', '520 kW, 690 V', 'Valor de demostración'],
            ['Polea motriz', 'Cable a 6 m/s, forro gastado al 18 %', 'Valor de demostración'],
            ['Próxima inspección', '10 de mayo de 2027', 'Valor de demostración'],
            ['Medidor de nieve', 'Espesor y fecha', 'Medido'],
            ['Luces sobre el andén', 'En marcha, en espera, cerrado', 'Simulado'],
          ],
        },
        after: 'Tres tipos de valor en un edificio. Cada uno dice de qué tipo es, para que nadie tome un número de demostración por uno real.',
      },
      {
        h: 'Hazlo con tu propia montaña',
        p: ['Necesitas menos de lo que parece:'],
        steps: [
          { title: 'Abre el mapa en tu estación de esquí', body: 'Las pistas y los remontes aparecen allí donde OpenStreetMap los tiene.' },
          { title: 'Añade el IFC de tu estación', body: 'Si el archivo lleva sus coordenadas, cae en su sitio. Si no, busca la dirección y colócalo allí.' },
          { title: 'Une tus lecturas', body: 'Basta con una lista en la web o un servidor MQTT. Dile al visor qué lectura corresponde a cada sensor.' },
        ],
        after: ['El tercer paso es igual para un edificio. ', 'Esta terminal de autobuses está conectada así', ', paso a paso.'],
      },
    ],
    shots: [
      { alt: 'La estación de la telecabina a las 17:19 del día simulado, con luces rojas y pistas cerradas con franjas rojas', caption: 'Arrastra el borde: el día simulado a las 11:29, con cuatro remontes en marcha, y a las 17:19, con todos cerrados.', before: { alt: 'La misma estación a las 11:29 del día simulado, con luces verdes y pistas abiertas', labels: ['11:29', '17:19'] } },
      { alt: 'Medidor de nieve en IFC junto a la estación de la telecabina, con la escala azul hasta 30 centímetros y la fecha de la lectura', caption: 'El medidor del valle: 30 cm, medidos el 27 de diciembre de 2026 a las 07:54.' },
      { alt: 'El mismo medidor en la nieve abierta cerca de la estación superior, azul hasta 40 centímetros', caption: 'El medidor de arriba: 40 cm. Está cerca del remonte, no en el punto de medición real.' },
      { alt: 'Andén de la estación de telecabina en IFC, con cabinas rojas que dan la vuelta a la polea motriz bajo una cubierta de madera', caption: 'El andén. El edificio viene del archivo; el cable y sus cabinas vienen del mapa.' },
      { alt: 'Vista durante la subida, con cabinas en el cable, una torre y pistas en rojo sobre la nieve', caption: 'La subida. Las torres vienen del mapa; su altura es estimada.' },
      { alt: 'Toda la estación de esquí de Reinswald desde el aire, con pistas en rojo y tres espesores de nieve con su fecha', caption: 'Toda la montaña, con los tres puntos medidos.' },
    ],
    honest: { title: 'Nieve real, estación inventada', text: 'La estación de esquí, la región y la empresa de los remontes no tienen nada que ver con esta página. El edificio es nuestro y no se parece al real. No uses este mapa para decidir si sales a esquiar: pregunta a la estación de esquí y lee el boletín de aludes.' },
    limitsH: 'Lo que no hace',
    limits: [
      'No te dice qué remontes están abiertos hoy.',
      'No informa sobre aludes ni sobre la calidad de la nieve.',
      'La montaña está dibujada con un relieve mundial, así que faltan los desniveles pequeños.',
    ],
    toolWhy: 'Abre el IFC de tu estación o de tu edificio y ponlo en su montaña. Gratis, y no se sube nada.',
  },
}

export const SNOW_GONDOLA_POST_ES = buildSnowGondolaPost(ES)
