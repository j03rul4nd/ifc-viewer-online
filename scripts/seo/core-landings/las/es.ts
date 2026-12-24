import type { PageCopy } from '../types'

export const las: PageCopy = {
  title: 'Visor LAS, LAZ y COPC online — Gratis, en el navegador',
  desc: 'Abre nubes de puntos LAS, LAZ y COPC en el navegador. Colorea por clase, altura o intensidad, lee coordenadas y añade el IFC. El escaneo no se sube.',
  nav: 'Visor LAS y LAZ',
  kicker: 'LAS 1.0 a 1.4 · LAZ · COPC · Sin cuenta · Gratis',
  h1: ['Visor LAS y LAZ', 'que funciona en el navegador, con tu IFC junto al escaneo'],
  lead: 'Sí, puedes abrir un archivo LAS, LAZ o COPC sin instalar nada: añádelo al visor y coloréalo por clase, altura o intensidad. Pulsa un punto para leer sus coordenadas y añade después el modelo IFC para comparar los dos. El escaneo se lee en la pestaña de tu navegador y no se sube.',
  cta: 'Abrir el visor',
  cta2: 'o abre un escaneo de ejemplo con su IFC',
  note: 'Sin cuenta. El IFC que añadas junto al escaneo puede tener hasta 1,5 GB.',
  shots: [
    { alt: 'Nube de puntos COPC de Notre-Dame y las calles de alrededor en el visor del navegador, coloreada por clasificación: edificios en salmón, vegetación en verde y suelo en marrón, con el panel de nube de puntos y sus botones de color a la derecha', cap: 'Un archivo COPC sobre Notre-Dame, en París, coloreado por clasificación. El archivo tiene 1.498.742 puntos; el panel cuenta los que ya se han cargado. Origen del escaneo:' },
    { alt: 'Levantamiento LAS de una parcela con árboles y fachadas vecinas, y el modelo IFC de estructura en su sitio dentro del escaneo; la pestaña Posición indica que está georreferenciado con EPSG:25831', cap: 'Nuestro levantamiento de ejemplo (sintético, 150.000 puntos) y el IFC de estructura de la misma parcela. Los dos declaran EPSG:25831, así que el escaneo cae sobre el modelo por sí solo.' },
  ],
  sections: [
    {
      kind: 'steps', label: 'Cómo abrirlo', h2: 'Del archivo al escaneo con su IFC, en cuatro pasos',
      steps: [
        ['Añade el escaneo', '[Abre el visor](viewer), pulsa «Abrir un archivo IFC» y después «Añadir datos», y elige el archivo LAS, LAZ o COPC. Una vez dentro del visor también puedes soltar archivos sobre la vista 3D.'],
        ['Coloréalo', 'En la pestaña Aspecto elige Color del escaneo, Intensidad, Altura o Clasificación. Un modo del que el archivo no tiene datos aparece en gris.'],
        ['Lee un punto', 'En la pestaña Analizar pulsa «Pulsa un punto» para ver las coordenadas tal como están en el archivo, con la clase y la intensidad si existen. También puedes dejar solo una franja de altura.'],
        ['Añade el IFC', 'Suelta el modelo sobre la vista. Si el escaneo ya estaba, pulsa «Recalcular alineación» en la pestaña Posición. Con un IFC cargado, las distancias, áreas y ángulos se ajustan a los puntos del escaneo.'],
      ],
    },
    {
      kind: 'table', label: 'Formatos', h2: 'Qué lee el visor de cada formato',
      head: ['Formato', 'Qué esperar'],
      rows: [
        ['LAS', 'Versiones 1.0 a 1.4, formatos de punto 0 a 10.'],
        ['LAZ', 'Se descomprime en el navegador. Todo el archivo tiene que caber en memoria, así que el límite es de 600 MB.'],
        ['COPC', 'Se lee por partes, primero los puntos más gruesos, con más detalle al acercarte. Es la mejor opción para un levantamiento grande.'],
        ['Más de 20 millones de puntos', 'De un LAS o LAZ el visor conserva los primeros 20 millones de puntos del archivo, y el panel dice cuántos del total se muestran.'],
      ],
    },
    { kind: 'shot', label: 'Con el modelo', h2: 'El escaneo y el IFC en el mismo sitio', sub: 'Cuando los dos archivos declaran el mismo sistema de coordenadas, el visor coloca el escaneo sobre el modelo. Puedes [abrir esta escena](scanScene) o [descargar el LAS de ejemplo](scanFile) (3,9 MB) y repetir los pasos.' },
    {
      kind: 'cols', label: 'Límites', h2: 'Qué hace y qué no',
      cols: [
        { h: 'Hace', items: [
          'Muestra varios escaneos a la vez, cada uno con su visibilidad.',
          'Coloca el escaneo por su sistema de coordenadas, o te deja moverlo, girarlo y escalarlo a mano en la pestaña Posición.',
          'Oculta clases, por ejemplo la vegetación, si el archivo está clasificado.',
          'Dibuja curvas de nivel y recorta el escaneo a una franja de altura.',
        ] },
        { h: 'No hace', items: [
          'Editar, clasificar ni exportar la nube de puntos.',
          'Medir una distancia, un área o un ángulo hasta que haya un IFC en la escena. Leer las coordenadas de un punto funciona sin él.',
          'Saber dónde va un escaneo si el archivo no trae sistema de coordenadas: lo centra en el modelo, con un aviso.',
          'Abrir proyectos RCP, RCS o de FARO. Expórtalos antes a [E57](e57), LAS o LAZ.',
        ] },
      ],
    },
  ],
  faq: [
    ['¿Se sube mi escaneo?', 'No. Los archivos LAS, LAZ y COPC se leen en la pestaña de tu navegador. El IFC que añadas al lado no se sube salvo que tú decidas enviarlo o convertirlo.'],
    ['¿Puedo abrir un LAZ sin convertirlo a LAS?', 'Sí, hasta 600 MB. Por encima, guárdalo como COPC, que se lee por partes. Algunos LAZ antiguos usan una compresión que el visor no puede leer; te lo dice, y se arregla guardándolos otra vez como LAS o COPC.'],
    ['¿Puedo abrir un escaneo sin un IFC?', 'Sí. El escaneo se coloca solo, y puedes colorearlo, cortarlo por altura y leer coordenadas. Para medir distancias hace falta un IFC en la escena.'],
    ['¿Por qué el panel muestra menos puntos que mi archivo?', 'Un COPC carga más puntos al acercarte. Un LAS o LAZ de más de 20 millones de puntos se lee hasta esa cantidad.'],
    ['¿Es gratis?', 'Sí. Abrir, colorear y alinear escaneos es gratis y no pide cuenta.'],
  ],
  bottom: ['Abre tu archivo LAS o LAZ', 'En el navegador, sin cuenta.'],
}
