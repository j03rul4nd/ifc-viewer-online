import type { PageCopy } from '../types'

export const e57: PageCopy = {
  title: 'Visor E57 online — Gratis, en el navegador, con tu IFC',
  desc: 'Abre escaneos láser E57 en el navegador: todos los escaneos en su posición y con color. Lee coordenadas y añade el IFC. El E57 no se sube. Gratis.',
  nav: 'Visor E57',
  kicker: 'E57 (ASTM E2807) · Todos los escaneos del archivo · Sin cuenta · Gratis',
  h1: ['Visor E57', 'que funciona en el navegador, con tu IFC junto al escaneo'],
  lead: 'Sí, puedes abrir un E57 sin instalar nada: añádelo al visor y verás todos los escaneos del archivo en su posición y con su color. Pulsa un punto para leer sus coordenadas, mide distancias sobre el escaneo y añade después el modelo IFC. El E57 se lee en la pestaña de tu navegador y no se sube.',
  cta: 'Abrir el visor',
  cta2: 'o abre un escaneo de ejemplo (LAS) con su IFC',
  note: 'Sin cuenta. El IFC que añadas junto al escaneo puede tener hasta 1,5 GB.',
  shots: [
    { alt: 'Escaneo láser E57 de una sala de ensayos industrial en el visor del navegador: brazos robóticos, mesas, pantallas y sillas con su color real, y el panel de nube de puntos con 4,9 millones de puntos, E57 y los botones de color', cap: 'Un E57 de 73,8 MB de una Leica BLK360 con 4.896.310 puntos. Intensidad y Clasificación aparecen en gris porque este archivo no las trae. Origen del escaneo:' },
    { alt: 'Vista cercana de un banco con robot en un escaneo E57, con la pestaña Analizar abierta a la derecha: posición en la escena, coordenadas del archivo y distancia a la cámara de un punto pulsado', cap: 'Un punto del banco del robot: su posición en la escena, sus coordenadas en el archivo y su distancia a la cámara. Origen del escaneo:' },
  ],
  sections: [
    {
      kind: 'steps', label: 'Cómo abrirlo', h2: 'Del E57 al escaneo con su IFC, en cuatro pasos',
      steps: [
        ['Añade el escaneo', 'Suelta el E57 en la [página de inicio](viewer), o pulsa allí «Abrir un archivo IFC» y elígelo. El visor se abre con el escaneo.'],
        ['Coloréalo', 'En la pestaña Aspecto elige Color del escaneo, Intensidad, Altura o Clasificación. Un modo del que el archivo no tiene datos aparece en gris.'],
        ['Lee y mide', 'En la pestaña Analizar pulsa «Pulsa un punto» para ver sus coordenadas. En la misma pestaña puedes dejar solo una franja de altura, por ejemplo para ver la planta de la sala. Distancia, área y ángulo se ajustan a los puntos del escaneo.'],
        ['Añade el IFC', 'Suelta el modelo sobre la vista. Si el escaneo ya estaba, pulsa «Recalcular alineación» en la pestaña Posición.'],
      ],
    },
    {
      kind: 'cols', label: 'Qué se lee', h2: 'Qué lee el visor de un E57 y qué se salta',
      cols: [
        { h: 'Lee', items: [
          'Todos los escaneos del archivo, cada uno con su posición y su giro.',
          'Puntos en coordenadas cartesianas o esféricas.',
          'Color, intensidad y clasificación, si el archivo los trae. Los puntos sin color se dibujan en gris.',
          'El sistema de coordenadas, si el archivo lo declara. Las unidades son metros y Z apunta hacia arriba, como fija el estándar.',
        ] },
        { h: 'Se salta', items: [
          'Las fotos guardadas en el E57. Solo se muestran los puntos.',
          'Los puntos que el escáner marcó como no válidos.',
          'Parte de los puntos por encima de 20 millones: se reducen por igual en todos los escaneos, y el panel dice cuántos se muestran.',
          'Los archivos dañados: el visor comprueba el archivo mientras lo lee y te avisa si está dañado o incompleto.',
        ] },
      ],
    },
    { kind: 'shot', label: 'Coordenadas', h2: 'Lee las coordenadas de cualquier punto', sub: 'Funciona con el escaneo solo, sin ningún modelo cargado. Puedes copiar las coordenadas o cortar el escaneo a esa altura.' },
    {
      kind: 'text', label: 'Con el modelo', h2: 'Junta el IFC y el E57',
      ps: [
        'Si el E57 declara el mismo sistema de coordenadas que el IFC, el escaneo cae sobre el modelo. Muchos E57 no declaran ninguno: entonces el escaneo se centra en el modelo con un aviso, y lo mueves y giras en la pestaña Posición.',
        'Puedes medir distancias, áreas y ángulos sobre el escaneo, con o sin un IFC. La herramienta toma el punto del escaneo más cercano al cursor, así que acércate antes de pulsar: desde lejos puede tomar un punto que está detrás del que querías.',
        'Si tu archivo es LAS, LAZ o COPC, mira el [visor LAS y LAZ](las).',
      ],
    },
  ],
  faq: [
    ['¿Se sube mi E57?', 'No. Se lee en la pestaña de tu navegador. El IFC que añadas al lado no se sube salvo que tú decidas enviarlo o convertirlo.'],
    ['¿Qué tamaño puede tener el E57?', 'El visor conserva hasta 20 millones de puntos y reduce el resto por igual. Lo hemos probado con un E57 de 73,8 MB y 4.896.310 puntos. Un archivo muy grande depende de la memoria de tu ordenador.'],
    ['¿Muestra las fotos panorámicas?', 'No. Lee los puntos y su color, y descarta las imágenes guardadas en el archivo.'],
    ['¿Puedo abrir un proyecto de ReCap o FARO?', 'No directamente. Expórtalo a E57, LAS o LAZ desde ReCap o FARO SCENE y abre ese archivo.'],
    ['¿Es gratis?', 'Sí. Abrir, colorear y alinear escaneos es gratis y no pide cuenta.'],
  ],
  bottom: ['Abre tu archivo E57', 'En el navegador, sin cuenta.'],
}
