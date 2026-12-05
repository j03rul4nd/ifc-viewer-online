// Los seis posts del gemelo de estación de esquí (Grandvalira) en español.
// Estructura en buildSkiPosts() de blog-ski-twin-en.ts.

import type { BlogPost } from '../blog-posts'
import { buildSkiPosts, type SkiText } from '../blog-ski-twin-en'

const T: SkiText = {
  lang: 'es',
  category: 'Gemelos digitales',
  previewTitle: 'Disponible ya',
  preview: ['Las capas de esquí gratuitas —pistas y remontes sobre el terreno, el vuelo, el visor de capturas 3D, los pines 360 y el identificador de picos— están abiertas en el visor: ', 'abre Grandvalira en 3D', '. Las funciones de servidor (feed de estado de remontes, meteorología por sector, vídeo a 3D) son de pago y están disponibles bajo petición. Los vídeos se graban en Grandvalira después del viaje de captura; hasta entonces cada uno muestra un fotograma provisional.'],
  pending: 'Vídeo en producción.',
  tiersH: 'Qué es gratis y qué es de pago',
  tiersHeaders: ['Función', 'Gratis, en tu navegador', 'De pago, procesado en nuestros servidores'],
  tiersRows: [
    ['Pistas y remontes en 3D', 'Sí: datos de OpenSkiMap sobre el terreno', '—'],
    ['Sombreado por pendiente', 'Sí: calculado a partir del modelo de elevación', '—'],
    ['Identificar cimas desde una foto', 'Sí: el horizonte se calcula en tu dispositivo', '—'],
    ['Ver capturas 3D y fotos 360 publicadas', 'Sí', '—'],
    ['De vídeo a 3D (gaussian splats, nubes de puntos)', '—', 'Procesado por GPU de tus vídeos y fotos'],
    ['Georreferenciar capturas con GPS y terreno', 'Colocación manual con tres puntos para ver', 'Alineación automática y ajuste al terreno'],
    ['Estado de remontes y pistas', '—', 'Conector al feed propio de la estación'],
    ['Meteo y nieve por sector', 'Enlace a previsiones públicas', 'Previsión con licencia o estaciones de la propia estación'],
    ['Cobertura de nieve por satélite', '—', 'Procesado de Sentinel-2 por fecha'],
  ],
  tiersCaption: 'Las funciones gratuitas se ejecutan en el navegador del lector y no suben nada. Las de pago necesitan procesado en nuestra infraestructura y están disponibles bajo petición.',
  creditsTitle: 'Datos y créditos',
  credits: 'Pistas, remontes, torres y cimas: © colaboradores de OpenStreetMap, disponible bajo la Open Database Licence (ODbL), vía OpenSkiMap. Terreno: Copernicus DEM GLO-30, © DLR e.V. y © Airbus Defence and Space GmbH, proporcionado bajo COPERNICUS por la Unión Europea y la ESA. Cobertura de nieve: contiene datos modificados de Copernicus Sentinel-2. Meteo: Open-Meteo, CC BY 4.0. Grandvalira solo nombra el lugar; este trabajo no está afiliado ni respaldado por la estación.',
  cta: ['¿Gestionas una estación de esquí, una operadora de montaña o una ingeniería de remontes? ', 'Apúntate a la lista de espera', ' y te abriremos primero las capas de pago, en tu propio dominio.'],
  articles: {
    day: {
      title: 'De un día de esquí a un gemelo 3D: Grandvalira con una cámara 360',
      seoTitle: 'De un día de esquí a un gemelo 3D con cámara 360',
      seoDescription: 'Cómo un día de vídeo 360 en Grandvalira se convierte en una captura 3D georreferenciada sobre el terreno real: fotogramas, structure from motion, splats.',
      excerpt: 'Un día en pistas con una Insta360 X4, un iPhone y una Osmo Pocket 3, convertido en gaussian splats colocados sobre el terreno real de Grandvalira, junto a pistas y remontes.',
      keywords: ['modelo 3D estación de esquí', 'gaussian splatting cámara 360', 'reconstrucción 3D Insta360 X4', 'gemelo digital estación de esquí', 'gaussian splat terreno'],
      faqs: [
        { q: '¿Qué cámaras usasteis?', a: 'Una Insta360 X4 para vídeo 360 con GPS, un iPhone para fotos con GPS en el archivo y una DJI Osmo Pocket 3 para vídeo estabilizado sin GPS.' },
        { q: '¿Puedo ver el resultado en el móvil?', a: 'Sí. Las capturas publicadas se limitan a un millón de splats aproximadamente para que abran en un iPhone reciente. Las más grandes están pensadas para escritorio.' },
        { q: '¿Convertir vídeo en 3D es gratis?', a: 'No. Ver una captura publicada es gratis. Convertir vídeo en 3D necesita procesado por GPU en nuestros servidores y forma parte de los planes de pago, disponibles bajo petición.' },
      ],
      intro: 'Una estación de esquí son unos cientos de hectáreas de terreno, una red de pistas y decenas de remontes. Casi todas sus vistas 3D se dibujan a mano para un plano de pistas. Quisimos ver hasta dónde llega un solo día de grabación: qué puede capturar un esquiador con tres cámaras de consumo y cómo se ve una vez colocado sobre el terreno real.',
      takeaways: [
        'Tres cámaras, un día: vídeo 360 con GPS, fotos de móvil con GPS y vídeo de gimbal sin GPS.',
        'Los fotogramas se eligen por distancia recorrida y nitidez, y se reconstruyen con structure from motion.',
        'El resultado es un gaussian splat colocado sobre el modelo del terreno, junto a las pistas y remontes de OpenStreetMap.',
        'Verlo es gratis en el navegador; convertir el vídeo en 3D es un trabajo de pago en servidor.',
      ],
      sections: [
        { h: 'Qué capturamos', p: ['La cámara 360 fue en un palo por pistas de Grau Roig y Pas de la Casa, grabando vídeo equirrectangular 8K con GPS. El iPhone hizo fotos desde miradores y estaciones de remonte. La Osmo Pocket 3 grabó pasadas suaves a lo largo de líneas de remonte. Un móvil registró además el track GPX de todo el día.'] },
        { h: 'Del vídeo a fotogramas nítidos', p: ['Una reconstrucción necesita imágenes nítidas que se solapen, no 30 fotogramas por segundo. Elegimos fotogramas por distancia recorrida, usando la velocidad del GPS, y descartamos los borrosos con una prueba de nitidez. Cada fotograma 360 se divide en ocho vistas normales, y se enmascaran el esquiador y el palo.'] },
        { h: 'Structure from motion', p: ['COLMAP encuentra puntos coincidentes entre fotogramas y GLOMAP resuelve las posiciones de cámara y una nube de puntos dispersa de la ladera. La nieve lo pone difícil: las grandes zonas blancas tienen pocos rasgos. Rocas, árboles, vallas, torres y balizas sostienen la reconstrucción.'] },
        { h: 'Gaussian splats sobre el terreno real', p: ['La nube dispersa y las posiciones de cámara entrenan un gaussian splat: millones de pequeños elipsoides de color que dibujan la escena tal como se veía. Tras limpiarlo, se comprime y se coloca sobre el modelo del terreno con la transformación calculada a partir del GPS, de modo que encaja con las pistas y remontes de OpenStreetMap.'] },
        { h: 'Cuánto se parece a la realidad', p: ['A lo largo del recorrido de la cámara, un splat se parece mucho al vídeo. Lejos de él, el detalle cae rápido y las zonas de nieve sin rasgos quedan blandas. Para vistas de marketing y contexto as-built de remontes y estaciones funciona; para medir, la referencia sigue siendo un levantamiento topográfico.'] },
      ],
      shots: [
        { title: 'Vídeo 360 en bruto', caption: 'Ocho segundos del vídeo equirrectangular de la Insta360 X4, tal como se grabó.' },
        { title: 'Elegir los fotogramas', caption: 'Fotogramas conservados por distancia y nitidez; los borrosos aparecen en gris.' },
        { title: 'La reconstrucción dispersa', caption: 'Las posiciones de cámara y los puntos aparecen a medida que se registran los fotogramas.' },
        { title: 'Vuelo en Grau Roig', caption: 'El splat sobre el modelo del terreno, con pistas y remontes de OpenStreetMap.' },
        { title: 'Vídeo y splat lado a lado', caption: 'El vídeo original y el mismo recorrido por la reconstrucción.' },
      ],
    },
    peaks: {
      title: '¿Qué cima es esa? Identificar picos del Pirineo desde una foto del móvil con datos de elevación abiertos',
      seoTitle: 'Identificar picos desde una foto con datos abiertos',
      seoDescription: 'Pon nombre a las cimas del Pirineo en una foto del móvil: GPS de la foto, horizonte calculado con un modelo de elevación abierto y ajuste de la silueta.',
      excerpt: 'Haz una foto desde el Pic Blanc y el visor nombra las cimas del horizonte. GPS de la foto, un horizonte calculado con datos de elevación abiertos y un ajuste de la silueta. Gratis, en el navegador.',
      keywords: ['identificar montañas en una foto', 'buscador de picos Pirineo', 'silueta del horizonte MDT', 'horizonte de montañas con datos de elevación', 'nombre de las montañas de una foto'],
      faqs: [
        { q: '¿Mi foto sale de mi dispositivo?', a: 'No. El horizonte se calcula en tu navegador a partir de teselas de elevación, y el ajuste también. La foto nunca se sube.' },
        { q: '¿Y si mi foto no tiene GPS?', a: 'Colocas tú el punto de vista en el mapa. Todo lo demás funciona igual.' },
        { q: '¿Qué precisión tienen las etiquetas?', a: 'Una fracción de grado cuando la silueta está despejada. Nubes bajas, árboles en primer plano o una foto tras un cristal pueden hacer fallar el ajuste; el visor avisa cuando no está seguro en lugar de adivinar.' },
      ],
      intro: 'Desde lo alto de un remonte en Andorra se ven decenas de cimas, y nadie del grupo se pone de acuerdo en sus nombres. La respuesta está en el terreno: desde una posición conocida, un modelo de elevación dice exactamente cómo debe ser el horizonte. Ajústalo a la foto y cada pico tiene nombre.',
      takeaways: [
        'La foto da la posición (GPS en el archivo); la dirección y el campo de visión se resuelven ajustando la silueta.',
        'El horizonte esperado se calcula con un modelo de elevación abierto, en un hilo en segundo plano del navegador.',
        'Nombres y alturas de los picos de OpenStreetMap, contrastados con Wikidata.',
        'Gratis: no se sube nada.',
      ],
      sections: [
        { h: 'La posición de la foto, el horizonte del terreno', p: ['Un iPhone escribe su posición GPS en cada foto. Desde ese punto, el visor lanza rayos por el modelo de elevación en todas las direcciones y anota el ángulo más alto que alcanza cada uno. El resultado es el horizonte de 360 grados que verías desde allí, montaña a montaña.'] },
        { h: 'Ajustar la silueta', p: ['En la foto, la silueta es la línea entre cielo y tierra. La primera versión la encuentra con umbrales de brillo y bordes, sin modelos entrenados. Después el visor desplaza y escala el horizonte calculado hasta que encaja con esa línea, lo que da el rumbo, la inclinación y el campo de visión de la foto. Cuando encaja, las cimas de OpenStreetMap se etiquetan donde caen.'] },
        { h: 'Dónde falla', p: ['Una cresta a 200 metros puede tapar el pico que hay detrás, y el modelo lo sabe, así que una cima oculta no se etiqueta. Nubes en la silueta, árboles en primer plano y objetivos muy angulares dificultan el ajuste. El modelo de elevación también cuenta: a 30 metros, las agujas de roca pequeñas desaparecen.'] },
      ],
      shots: [
        { title: 'El horizonte encaja', caption: 'Una foto desde el Pic Blanc con la línea del horizonte calculado deslizándose sobre la silueta.' },
        { title: 'Picos etiquetados', caption: 'Nombres y alturas de OpenStreetMap sobre la foto ajustada.' },
        { title: 'El horizonte completo de 360 grados', caption: 'Todo lo visible desde la posición de la foto, calculado con el modelo de elevación.' },
      ],
    },
    pistes: {
      title: 'Todas las pistas y remontes de Grandvalira en 3D con datos abiertos',
      seoTitle: 'Pistas y remontes de esquí en 3D con datos abiertos',
      seoDescription: 'Todas las pistas y remontes de Grandvalira sobre el terreno real con datos de OpenSkiMap: pistas por dificultad, líneas con torres y sombreado de pendiente.',
      excerpt: 'Pistas coloreadas por dificultad, líneas de remonte con sus torres y cables, pendientes por clases: todo el dominio de Grandvalira en 3D con OpenSkiMap y un modelo de elevación abierto.',
      keywords: ['mapa de pistas 3D', 'OpenSkiMap 3D', 'modelo 3D de telesilla', 'mapa de pendientes esquí', 'estación de esquí 3D datos abiertos'],
      faqs: [
        { q: '¿De dónde salen las pistas?', a: 'De OpenSkiMap, que publica las pistas y remontes cartografiados en OpenStreetMap. Guardamos una instantánea del dominio y la acreditamos bajo la ODbL.' },
        { q: '¿El sombreado de pendiente es un mapa de aludes?', a: 'No. Muestra la inclinación del terreno según el modelo de elevación. No sustituye al boletín de aludes ni a una evaluación profesional.' },
        { q: '¿Una estación puede corregir los datos?', a: 'Sí, editando OpenStreetMap, lo que beneficia a todos; o, en un plan de pago, superponiendo sus propios datos de remontes y pistas.' },
      ],
      intro: 'Todo plano de pistas es una pintura: bonito, legible y fuera de escala. Los datos de debajo son abiertos. Voluntarios han cartografiado las pistas y remontes de la mayoría de estaciones en OpenStreetMap, y OpenSkiMap los agrupa por estación. Sobre un modelo de elevación, se convierten en un mapa 3D que se puede medir.',
      takeaways: [
        'Las pistas se drapean sobre el terreno y se colorean por dificultad.',
        'Los remontes se dibujan como cables entre sus torres, con catenaria entre apoyos.',
        'Las pendientes se sombrean en clases de 30, 35, 40 y 45 grados.',
        'Gratis, con datos abiertos, en el navegador.',
      ],
      sections: [
        { h: 'El dominio con datos abiertos', p: ['La instantánea de Grandvalira contiene las pistas, los remontes y el contorno del dominio de OpenSkiMap, descargados una vez y filtrados. Las pistas se convierten en cintas que siguen el terreno, en verde, azul, rojo o negro. Los remontes, en líneas entre estaciones con su tipo: telesilla, telecabina, telesquí.'] },
        { h: 'Ángulos de pendiente', p: ['El modelo de elevación da la inclinación de cada celda. Sombrearla en clases de 30, 35, 40 y 45 grados muestra de un vistazo dónde el terreno es lo bastante empinado como para importar en pisado, innivación y planificación de aludes. Es una lectura del terreno, no un mapa de peligro.'] },
        { h: 'Torres y cables', p: ['Las torres de los remontes suelen estar cartografiadas como puntos sueltos. Donde lo están, el visor dibuja la línea por ellas y deja caer el cable entre apoyos, así que un remonte se lee como un remonte. Comparar esa línea con vídeo del remonte real es la forma más rápida de comprobar los datos.'] },
      ],
      shots: [
        { title: 'Todo el dominio', caption: 'Pistas por dificultad y líneas de remonte sobre el terreno.' },
        { title: 'Clases de pendiente', caption: 'Clases de 30, 35, 40 y 45 grados calculadas con el modelo de elevación.' },
        { title: 'Una línea de telesilla, cartografiada y filmada', caption: 'La línea de torres de OpenStreetMap y después el mismo remonte en vídeo.' },
      ],
    },
    ops: {
      title: 'Nieve, viento y cota de nieve por sector: una vista de operaciones para estaciones de esquí',
      seoTitle: 'Nieve, viento e isoterma cero por sector de estación',
      seoDescription: 'Vista de operaciones para estaciones de esquí: nieve, viento e isoterma cero por sector, estado de remontes del feed de la estación y nieve por satélite.',
      excerpt: 'Espesor de nieve, viento a la altura de los remontes y la isoterma cero de cada sector, el estado de remontes del feed propio de la estación y la cobertura de nieve por satélite, todo sobre el terreno 3D.',
      keywords: ['panel de operaciones estación de esquí', 'mapa de estado de remontes', 'isoterma cero estación de esquí', 'cobertura de nieve satélite', 'gemelo digital estación de esquí operaciones'],
      faqs: [
        { q: '¿El estado de remontes del vídeo es en directo?', a: 'No. Es una instantánea grabada una vez para la demo y señalada como tal. En un despliegue para un cliente el estado viene del feed propio de la estación.' },
        { q: '¿Qué fuente meteorológica usáis?', a: 'Los vídeos muestran valores de previsión grabados una vez de Open-Meteo, acreditados bajo CC BY 4.0. Un despliegue en directo usa una previsión con licencia o las estaciones propias de la estación.' },
        { q: '¿Cada cuánto se actualiza la cobertura de nieve?', a: 'Cada vez que Sentinel-2 pasa con cielo despejado, cada pocos días en el mejor caso. Es una vista de planificación, no en directo.' },
      ],
      intro: 'Una estación funciona con unos pocos números por sector: cuánta nieve hay, cuánto viento en lo alto de cada remonte, dónde está la isoterma cero y qué remontes están abiertos. Suelen vivir en herramientas separadas. Aquí están sobre el terreno, sector a sector.',
      takeaways: [
        'Espesor de nieve, nieve nueva, viento a 80 metros e isoterma cero por altitud de sector.',
        'Estado de remontes y pistas desde el feed propio de la estación, con un conector documentado.',
        'Cobertura de nieve de Sentinel-2, con nubes enmascaradas, sobre el terreno.',
        'Las tres son funciones de pago: necesitan procesado o datos con licencia por nuestra parte.',
      ],
      sections: [
        { h: 'Meteo por sector', p: ['Cada sector, de Encamp a Grau Roig, tiene una tarjeta a su propia altitud: espesor de nieve, nieve nueva, viento a la altura de los remontes e isoterma cero. En los vídeos, los valores se grabaron una vez de Open-Meteo. Un despliegue los sustituye por una previsión con licencia o por las estaciones de la propia estación, con la misma interfaz.'] },
        { h: 'La isoterma cero como un plano', p: ['Un número como 2.150 m dice más cuando se ve: un plano translúcido que corta el terreno muestra qué pistas quedan por encima y cuáles reciben lluvia. Moverlo a lo largo del día muestra cuándo se ablandarán las pistas bajas.'] },
        { h: 'Estado de remontes desde el feed de la estación', p: ['El conector lee un feed sencillo que controla la estación: una entrada por remonte y pista con su estado (abierto, cerrado, en espera, programado) y la hora de actualización. Remontes y pistas se colorean según él. El vídeo usa una instantánea grabada una vez para la demo; en producción no hacemos scraping de estaciones.'], li: ['Formatos: JSON o CSV, por URL o webhook.', 'Emparejado por nombre del remonte o referencia de OpenStreetMap.', 'Alertas cuando un feed deja de actualizarse.'] },
        { h: 'Cobertura de nieve por satélite', p: ['Sentinel-2 ve la nieve con claridad en dos bandas, el verde y el infrarrojo de onda corta. Su diferencia normalizada, el NDSI, marca nieve cuando supera 0,4. Procesado en nuestros servidores con las nubes enmascaradas, se convierte en una capa por fecha: útil para comparar temporadas y ver dónde la innivación sostiene el dominio.'] },
      ],
      shots: [
        { title: 'Tarjetas por sector', caption: 'Nieve, viento e isoterma cero por sector, valores grabados.' },
        { title: 'La isoterma cero a lo largo de un día', caption: 'Un plano a la altura de la isoterma cero moviéndose por horas grabadas.' },
        { title: 'Remontes por estado', caption: 'Colores de una instantánea de demo grabada una vez, no un feed en directo.' },
        { title: 'Cobertura de nieve en dos fechas', caption: 'Nieve NDSI de Sentinel-2, nubes enmascaradas, sobre el terreno.' },
      ],
    },
    georef: {
      title: 'Georreferenciar vídeo 360 y de gimbal sin equipo topográfico',
      seoTitle: 'Georreferenciar vídeo 360 sin equipo topográfico',
      seoDescription: 'Coloca en el mapa reconstrucciones 3D de vídeo 360 sin GNSS topográfico: GPS de la cámara, alineación del modelo, ajuste al terreno y puntos de control.',
      excerpt: 'Sin estación total, sin RTK, sin puntos de apoyo: cómo el GPS de la cámara, un paso de alineación y un ajuste al modelo de elevación colocan en su sitio una reconstrucción hecha con vídeo de esquí.',
      keywords: ['georreferenciar vídeo 360', 'georreferenciar gaussian splat', 'COLMAP model_aligner GPS', 'alinear nube de puntos con MDT', 'alineación ICP terreno'],
      faqs: [
        { q: '¿Qué precisión tiene?', a: 'El GPS de móvil y cámara acierta a unos metros en horizontal y peor en vertical. El ajuste al terreno corrige casi todo el error vertical. Espera una colocación métrica, no de precisión topográfica.' },
        { q: '¿Qué sistema de coordenadas usáis?', a: 'ETRS89 / UTM huso 31N (EPSG:25831) para Andorra, guardado con la captura como un origen y una transformación 4×4.' },
        { q: '¿Puedo colocar una captura yo mismo?', a: 'Sí. La colocación con tres puntos es gratis para ver y ajustar en el navegador. La alineación automática se ejecuta en nuestros servidores y es de pago.' },
      ],
      intro: 'Una reconstrucción sale del structure from motion en su propio sistema: forma correcta, escala, posición y orientación desconocidas. Para ponerla en el mapa junto a pistas y remontes necesita una transformación. En una pista de esquí no hay equipo de topografía, así que la transformación tiene que salir de lo que grabaron las cámaras.',
      takeaways: [
        'La Insta360 X4 y el iPhone graban GPS; la Osmo Pocket 3, no.',
        'Una alineación de siete parámetros con el GPS de la cámara da escala, giro y posición.',
        'Ajustar los puntos del suelo al modelo de elevación corrige la altura.',
        'Para vídeo sin GPS bastan tres puntos de control marcados sobre el terreno.',
      ],
      sections: [
        { h: 'El GPS de las cámaras', p: ['La cámara 360 guarda el GPS dentro de sus archivos de vídeo; el iPhone lo escribe en cada foto; un móvil registra el track GPX del día. Cada fotograma recibe una posición interpolada entre los puntos más cercanos, convertida a UTM huso 31N.'] },
        { h: 'Alinear la reconstrucción', p: ['El model aligner de COLMAP toma las posiciones de cámara reconstruidas y sus posiciones GPS y resuelve la transformación de semejanza entre ellas: escala, giro y traslación. Un umbral robusto de unos metros descarta los puntos malos que da cualquier móvil bajo el techo de una estación de remonte.'] },
        { h: 'Ajustar al terreno', p: ['La altura GPS es el dato más débil. Los puntos del suelo de la reconstrucción se ajustan al modelo de elevación con ICP, y se informa del desplazamiento vertical. Una captura que flota dos metros sobre la nieve se detecta aquí.'] },
        { h: 'Vídeo sin GPS', p: ['La Osmo Pocket 3 no graba posición. Su reconstrucción se coloca con tres o más puntos marcados sobre rasgos reconocibles, el pie de una torre, una esquina de estación, una roca, emparejados sobre el terreno. También puede corregistrarse con una reconstrucción con GPS de la misma zona.'] },
      ],
      shots: [
        { title: 'El track del día', caption: 'El track GPX en el mapa, con las posiciones de cámara como puntos.' },
        { title: 'Antes y después de alinear', caption: 'La reconstrucción en su propio sistema y después en el mapa.' },
        { title: 'Ajuste al terreno', caption: 'Los puntos del suelo encajando en el modelo de elevación; el desplazamiento vertical en metros.' },
        { title: 'Tres puntos para un clip de gimbal', caption: 'Colocar una reconstrucción de la Osmo Pocket 3 con tres puntos de control.' },
      ],
    },
    b2b: {
      title: 'Gemelos digitales para estaciones de esquí e ingeniería de remontes',
      seoTitle: 'Gemelos digitales para estaciones de esquí y remontes',
      seoDescription: 'Un gemelo digital en el navegador para estaciones de esquí e ingenierías de remontes: pistas y remontes en 3D, capturas as-built, meteo y estado por sector.',
      excerpt: 'Terreno, pistas y remontes con datos abiertos, capturas de remontes y estaciones tal como están construidos, meteo y estado por sector: un gemelo de una estación que se abre en el navegador.',
      keywords: ['gemelo digital estación de esquí', 'remonte as-built', 'ingeniería de remontes 3D', 'software de operaciones de montaña', 'SIG 3D estación de esquí'],
      faqs: [
        { q: '¿Para quién es?', a: 'Para equipos de operaciones y marketing de estaciones, operadoras de montaña con varias estaciones e ingenierías que diseñan, instalan o inspeccionan remontes.' },
        { q: '¿Hay que instalar algo?', a: 'No. Se abre en el navegador, en escritorio o móvil. Las capturas se procesan en nuestros servidores; las capas gratuitas se ejecutan en el dispositivo del visitante.' },
        { q: '¿Podemos usar nuestros datos?', a: 'Sí: vuestro feed de estado de remontes y pistas, vuestras estaciones meteorológicas, vuestro levantamiento o CAD de remontes y estaciones. Los planes de pago los conectan; nada vuestro se comparte.' },
      ],
      intro: 'Una estación de esquí es infraestructura repartida por una montaña: remontes con decenas de torres, estaciones, redes de innivación y pistas que cambian cada invierno. Quienes la explotan y la construyen trabajan con planos de pistas, dibujos CAD y hojas de cálculo. Una vista 3D compartida del terreno real ayuda a todos.',
      takeaways: [
        'Operaciones: meteo, nieve y estado de remontes y pistas por sector, sobre el terreno.',
        'Ingeniería de remontes: capturas as-built de torres y estaciones, colocadas en el mapa.',
        'Marketing: vuelos 3D y fotos 360 fijadas donde se tomaron.',
        'Capas gratuitas en el navegador; procesado de capturas y feeds en directo en planes de pago.',
      ],
      sections: [
        { h: 'Una vista para toda la montaña', p: ['Terreno de un modelo de elevación abierto, pistas y remontes de OpenStreetMap vía OpenSkiMap, cimas con nombre y clases de pendiente sombreadas. Encima, las capturas de un día de grabación, georreferenciadas. La meteo por sector, la cobertura de nieve y el estado de remontes desde el feed de la estación lo completan. Todo se abre en el navegador, sin instalar nada.'] },
        { h: 'Remontes as-built', p: ['Para una ingeniería de remontes lo interesante es la línea: posición y altura de las torres, gálibos sobre el terreno, huellas de las estaciones. Una captura con vídeo no sustituye a un levantamiento, pero da a todas las partes la misma imagen de lo que hay, colocada sobre el terreno, antes de que nadie suba a la montaña.'], li: ['Línea de torres comparada con la línea cartografiada y el perfil del terreno.', 'Estaciones y torres capturadas en 3D con cámaras de consumo.', 'Los modelos de proyecto (IFC) pueden ir junto a la captura en el mismo visor.'] },
      ],
      shots: [
        { title: 'Cinco capas, una montaña', caption: 'Capturas, pistas, cimas, meteo y cobertura de nieve en una sola vista.' },
        { title: 'Un remonte as-built', caption: 'Torres y la estación superior capturadas con vídeo, colocadas sobre el terreno.' },
      ],
    },
  },
}

export const SKI_TWIN_POSTS_ES: BlogPost[] = buildSkiPosts(T)
