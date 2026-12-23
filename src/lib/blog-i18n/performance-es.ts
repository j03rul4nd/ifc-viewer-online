// The viewer performance post in español. Structure comes from
// buildPerformancePosts() in blog-performance-en.ts.

import type { BlogPost } from '../blog-posts'
import { buildPerformancePosts, type PerformanceText } from '../blog-performance-en'

const T: PerformanceText = {
  lang: 'es',
  category: 'Herramientas y comparativas',
  title: 'Qué hace rápido a un visor IFC en el navegador, con nuestras propias mediciones',
  seoTitle: 'Visor IFC rápido en el navegador: qué debes probar',
  seoDescription: 'Qué hace que un visor IFC vaya rápido o lento en el navegador: abrir, girar, reposo y memoria en el móvil, con mediciones y una prueba de cinco minutos.',
  excerpt: 'Todos los visores IFC dicen que son rápidos. Aquí tienes de qué está hecho ese «rápido», qué medimos en el nuestro, qué no hemos podido demostrar y una prueba de cinco minutos para cualquier visor con tu propio modelo.',
  heroAlt: 'Modelo IFC del Hotel Vela abierto en el navegador con IFC Viewer Online',
  keywords: ['visor IFC rápido', 'visor IFC lento', 'rendimiento visor IFC', 'visor BIM online rápido', 'visor IFC modelos grandes', 'abrir IFC en iPhone', 'fast IFC viewer', 'IFC viewer performance'],
  faqs: [
    { q: '¿Cuál es el visor IFC más rápido?', a: 'No hemos encontrado una prueba independiente que los compare con los mismos archivos y ordenadores, así que no nos ponemos el título. Haz la prueba de cinco minutos de este artículo en dos o tres visores con tu modelo más grande: esa respuesta vale más que cualquier ranking.' },
    { q: '¿Por qué mi visor IFC va lento?', a: 'Depende de cuándo. Lento al abrir: el archivo se está convirtiendo en geometría 3D. Lento al girar: demasiados píxeles o demasiados objetos para el chip gráfico. Lento siempre y con el ventilador en marcha: puede que el visor siga dibujando aunque no se mueva nada.' },
    { q: '¿Un visor IFC en el navegador usa mi tarjeta gráfica?', a: 'Sí, a través de WebGL. En un portátil con dos chips gráficos, el navegador puede elegir el menos potente; en los ajustes gráficos del sistema operativo puedes indicar cuál usar. La primera conversión de un IFC depende sobre todo del procesador y de la memoria.' },
    { q: '¿Puedo abrir un IFC grande en un iPhone?', a: 'A veces. El límite es la memoria, no la velocidad. A partir de 120 MB, nuestro visor pregunta antes de convertir un archivo en un móvil o una tableta, porque la página podría cerrarse. En un ordenador no pregunta.' },
    { q: '¿Se suben mis archivos para que el visor vaya más rápido?', a: 'No. El IFC se convierte en tu propio dispositivo y el resultado se guarda allí, en un almacenamiento privado del navegador. Por eso la segunda apertura es más rápida.' },
  ],
  refNotes: [
    'Un ingeniero de WebKit describe un límite flexible de unos 1,5 GB por página en el iPhone, menor en los modelos con menos memoria.',
    'Un desarrollador informa de páginas cerradas al llegar a 2 GB en un iPhone 17 Pro. Apple no ha confirmado la cifra.',
    'Un desarrollador informa de páginas que se cierran sin el aviso que una web necesitaría para reaccionar.',
    'El almacenamiento privado del navegador donde se guarda el modelo convertido.',
  ],
  intro: [
    'Un visor puede abrir un modelo enseguida y luego ir a tirones al girarlo. Otro gira con fluidez, pero mantiene el ventilador en marcha mientras lees una propiedad. «Rápido» son varias cosas distintas, y cada una tiene su causa.',
    'Acabamos de rehacer cómo usa nuestro visor el chip gráfico, el procesador y la memoria de cada dispositivo. Esto es lo que hemos aprendido, con los números que salieron bien y los que no aclararon nada.',
  ],
  takeaways: [
    'Abrir, girar, estar en reposo y la memoria son problemas distintos. Pruébalos por separado.',
    'La segunda apertura del mismo modelo tardó 0,70 s en vez de 3,39 s en nuestra prueba, porque la conversión se guarda.',
    'En un móvil el límite es la memoria, no la velocidad. Un buen visor te avisa antes de que la página se cierre.',
    'No te fíes de quien dice ser «el visor más rápido», tampoco de nosotros. Prueba con tu propio modelo: son cinco minutos.',
  ],
  partsH: '¿Lento en qué? Cinco problemas distintos',
  partsTable: {
    headers: ['Lo que notas', 'Lo que hay detrás', 'Lo que hace un buen visor'],
    rows: [
      ['La primera apertura tarda mucho', 'El IFC es texto y hay que convertirlo en geometría 3D', 'Convierte en segundo plano, para que la página siga respondiendo'],
      ['La segunda apertura tarda lo mismo', 'La conversión se ha tirado', 'Guarda el modelo convertido en tu dispositivo'],
      ['Va a tirones al girar el modelo', 'Demasiados píxeles u objetos por fotograma', 'Dibuja menos píxeles en movimiento y todos en reposo'],
      ['El ventilador suena sin que se mueva nada', 'Se dibuja la misma imagen una y otra vez', 'Deja de dibujar hasta que algo cambia'],
      ['La página se cierra o se recarga sola', 'El navegador se quedó sin memoria para esa página', 'Pone límites según el dispositivo y pregunta ante un archivo arriesgado'],
    ],
  },
  openH: 'Abrir: convertir una vez y reutilizarlo',
  open1: ['Un archivo IFC describe un edificio; no contiene triángulos listos para dibujar. Convertirlo es la parte costosa. Nuestro visor lo hace una vez, en segundo plano, y guarda el resultado en un ', 'almacenamiento privado del navegador', ' en tu dispositivo. La próxima vez que abras el mismo archivo, ese paso se salta.'],
  openBars: {
    title: 'Tiempo hasta ver el modelo en pantalla',
    labels: ['Un modelo, primera vez', 'Un modelo, segunda vez', 'Tres modelos, primera vez', 'Tres modelos, segunda vez'],
    caption: 'Modelo de muestra Hotel Vela: arquitectura 5,2 MB, estructura 1,4 MB, instalaciones 0,2 MB. Mediana de tres rondas en Chromium, en un ordenador con 12 núcleos y 16 GB, 24 de septiembre de 2026, versión de desarrollo. Menos es mejor.',
  },
  open2: 'Son archivos pequeños, así que fíjate en la diferencia entre la primera y la segunda vez, no en los segundos: un modelo grande tarda mucho más la primera vez. Si borras los datos del navegador, vuelves a la primera vez.',
  turnH: 'Girar el modelo: menos píxeles mientras se mueve',
  turn1: 'Una pantalla moderna tiene varios millones de píxeles, y el chip gráfico tiene que rellenarlos en cada fotograma. Para llegar a 60 fotogramas por segundo dispone de 16,7 milisegundos para cada uno. Esto costaba un modelo de 66 MB en un chip Intel integrado, sin tarjeta gráfica dedicada:',
  turnBars: {
    title: 'Tiempo de gráficos por fotograma, modelo de 66 MB',
    labels: ['Resolución completa (2×)', 'Reducida (1,4×)', 'Básica (1×)'],
    caption: 'Medido en el chip gráfico a 1920×1080, 22 de diciembre de 2026. Entre paréntesis, los píxeles dibujados por cada punto de pantalla en cada eje. Menos es mejor.',
  },
  turn2: 'Por eso, cuando los fotogramas van lentos, nuestro visor baja la resolución solo mientras el modelo se mueve y vuelve a dibujarlo nítido en cuanto paras. Si una bajada gana menos de un 8 %, se deshace: una imagen más borrosa que no va más rápido no ayuda a nadie.',
  turnNote: 'Esto no lo arregla todo. Con un modelo muy grande, el procesador también limita la velocidad, y ahí tener menos píxeles no ayuda. En nuestras pruebas, el modelo de 5 MB giraba con claridad más fluido; con el de 66 MB, dos rondas se contradijeron, así que no afirmamos que haya mejora.',
  restH: 'En reposo: no volver a dibujar la misma imagen',
  rest1: 'La mayor parte del tiempo con un modelo se pasa leyendo: una propiedad, una lista, un comentario. Muchos programas 3D siguen dibujando la misma imagen durante ese rato. El nuestro ahora dibuja cuando cambia la cámara o el modelo, con una comprobación lenta por si algo se escapó.',
  restBars: {
    title: 'Imágenes dibujadas por segundo sin mover nada',
    labels: ['Modelo de 5 MB, antes', 'Modelo de 5 MB, ahora', 'Modelo de 66 MB, antes', 'Modelo de 66 MB, ahora'],
    caption: 'Primera de dos rondas en un portátil ocupado con otras tareas, 22 de diciembre de 2026. En la segunda: de 15 a 1 y de 10 a 2,5. No medimos la duración de la batería. Menos es mejor.',
  },
  phoneH: 'iPhone, iPad y Android: el límite es la memoria',
  phone1: ['En un móvil, el problema no suele ser la velocidad. Un ingeniero de WebKit describe ', 'un límite flexible de unos 1,5 GB por página', ' en el iPhone, y un desarrollador informa de ', 'páginas cerradas al llegar a 2 GB', ' en un iPhone 17 Pro. Otro cuenta que la página puede cerrarse ', 'sin ningún aviso a la web', '. Entonces Safari la recarga, se abre el mismo modelo y puede volver a pasar. Por eso cambiamos lo que hace el visor en móviles y tabletas:'],
  phoneList: [
    'Guarda menos geometría en memoria que en un ordenador.',
    'A partir de 60 MB no valida el archivo automáticamente: pulsas Validar cuando quieras.',
    'A partir de 120 MB pregunta antes de convertir. Puedes seguir con «Intentar igualmente».',
    'Si la página se cerró con un modelo abierto, vuelve en un modo más ligero. Si se repite enseguida, se detiene y decides tú.',
    'Si el navegador le retira el chip gráfico, el modelo se reconstruye con la misma cámara, los elementos ocultos y los colores.',
  ],
  shot: {
    alt: 'Aviso de IFC Viewer Online en un móvil: puede que el dispositivo no tenga memoria suficiente para un IFC de 130 MB, con el botón Intentar igualmente',
    caption: 'La pregunta ante un archivo de 130 MB, con el botón «Intentar igualmente». Visor real con la pantalla de un iPhone 14 Pro emulada; archivo de prueba rellenado hasta ese tamaño.',
  },
  testH: 'Prueba cualquier visor IFC en cinco minutos',
  test1: 'Usa tu modelo más grande, el mismo ordenador y el mismo navegador, con los demás programas cerrados. Sirve para cualquier visor, no solo para el nuestro.',
  steps: [
    { title: 'Abre el modelo y cronométralo', body: 'Cuenta hasta que puedas girar el edificio, no hasta que acabe la barra de progreso. Incluye la subida si el visor envía el archivo a un servidor.' },
    { title: 'Intenta usar la página mientras tanto', body: 'Abre un menú mientras carga el modelo. Si nada responde, el visor hace el trabajo en el mismo sitio donde se dibuja la página.' },
    { title: 'Cierra la pestaña y vuelve a abrir el modelo', body: 'Si la segunda vez tarda lo mismo que la primera, la conversión no se está guardando.' },
    { title: 'Gira el modelo entero y luego acércate', body: 'La vista completa es la que tiene más objetos. Dentro de una habitación hay menos, pero llenan más pantalla. Debería seguir tu mano en las dos.' },
    { title: 'Déjalo quieto un minuto', body: 'Mira el monitor del sistema, o el administrador de tareas del propio navegador en Chrome y Edge. La actividad debería bajar casi a cero.' },
    { title: 'Repítelo en tu móvil', body: 'Usa el modelo que de verdad abrirías en obra. Mira si el visor te avisa o si la página simplemente se cierra.' },
  ],
  compare: ['También puedes comparar nuestro visor consigo mismo. Abre el ', 'hotel de muestra tal como funciona hoy', ' y el ', 'mismo modelo sin estas mejoras de dibujo', '. En un ordenador potente puede que no veas diferencia, y ese resultado también vale.'],
  otherH: 'Cuándo te conviene otra herramienta',
  otherList: [
    'Modelos federados de varios cientos de MB en un móvil: usa un ordenador, o un servicio que prepare el modelo en su servidor.',
    'Un ordenador con poca memoria y archivos muy grandes a diario: a un programa de escritorio no lo frenan los límites de memoria de una pestaña del navegador.',
    'Un archivo más pesado de lo que debería: aligéralo primero. Ayuda en todos los visores.',
  ],
  otherMore: ['Si tu archivo ni siquiera se abre, empieza por ', 'por qué los IFC grandes cuelgan el navegador', '.'],
  otherCompare: ['Para elegir por funciones y precio, mira la ', 'comparativa de visores IFC gratuitos', '.'],
  limitsH: 'Lo que no hemos demostrado',
  limits: [
    'No lo hemos probado en un iPhone físico. Usamos el motor de Safari con un perfil de iPhone en un ordenador, y eso no reproduce el límite de memoria de Apple.',
    'No hemos comparado nuestros tiempos con los de otros visores.',
    'Nuestros números salen de unos pocos modelos y de ordenadores con Linux. Los tuyos serán distintos.',
  ],
  toolWhy: 'Abre tu modelo más grande y haz la prueba. Es gratis, sin cuenta, y el archivo se queda en tu dispositivo.',
}

export const PERFORMANCE_POSTS_ES: BlogPost[] = buildPerformancePosts(T)
