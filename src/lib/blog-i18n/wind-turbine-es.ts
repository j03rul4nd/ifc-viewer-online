import { buildWindTurbinePost, type WindTurbineText } from '../blog-wind-turbine-en'

const ES: WindTurbineText = {
  lang: 'es',
  category: 'Herramientas y comparativas',
  post: {
    title: 'Aerogenerador en IFC: 40 torres antiguas y una nueva',
    seoTitle: 'Modelo IFC de un aerogenerador para abrir y cortar',
    seoDescription: 'Un aerogenerador IFC en una sierra real, junto a los de los años 90. Mira qué clases IFC usar, córtalo para ver el interior y compara los tamaños.',
    excerpt: 'En una sierra de Navarra hay 40 aerogeneradores de los años 90. Hemos puesto a su lado uno del tamaño de hoy, en un archivo IFC que puedes abrir, cortar y ver por dentro.',
    heroAlt: 'Un gran aerogenerador moderno en una sierra con la luz cálida de la tarde y, detrás, una fila de otros mucho más pequeños de los años 90',
    keywords: ['aerogenerador IFC', 'aerogenerador BIM', 'modelo 3D aerogenerador', 'parque eólico BIM', 'tamaño de un aerogenerador', 'impacto visual parque eólico', 'cimentación de aerogenerador', 'IFC 4.3', 'IfcElectricGenerator'],
    faqs: [
      { q: '¿Qué clase IFC tiene un aerogenerador?', a: 'IFC 4.3 no tiene una propia. Usamos un IfcFacility para el conjunto y clases generales para las partes, y cada parte dice en su tipo qué es.' },
      { q: '¿Cuánto mide un aerogenerador moderno comparado con uno de los años 90?', a: 'En este ejemplo, 199,5 metros hasta la punta de la pala, frente a 59,5 metros.' },
      { q: '¿Está previsto un aerogenerador nuevo en la sierra del Perdón?', a: 'No conocemos ningún proyecto así. El modelo es inventado y solo está ahí para comparar tamaños.' },
      { q: '¿Puedo usar estas imágenes para tramitar un permiso?', a: 'No. Para eso hacen falta fotomontajes verificados, hechos con el método que pida la administración.' },
    ],
    refNotes: ['La página de la empresa propietaria sobre el parque: 40 aerogeneradores de 500 kW con el buje a 40 metros, los seis primeros desde diciembre de 1994.', 'Una pregunta de 2022 sobre qué clases usar para un aerogenerador, con opiniones distintas.', 'La clase para una máquina que convierte energía mecánica en electricidad.', 'Los aerogeneradores antiguos, la carretera y los caminos, obra de sus colaboradores (ODbL).'],
    intro: [
      'Es difícil saber lo grande que es un aerogenerador. En un plano es un número, y en lo alto de una sierra no hay nada al lado con que compararlo.',
      'Aquí sí lo hay. La sierra del Perdón, cerca de Pamplona, tiene 40 aerogeneradores desde los años 90. Hemos puesto junto a ellos uno del tamaño de hoy, en un archivo IFC.',
    ],
    open: ['Puedes ', 'abrir la sierra con el aerogenerador', ' en tu navegador, sin cuenta. Los antiguos vienen del mapa. El nuevo es inventado y nadie lo planea allí.'],
    takeaways: [
      'IFC 4.3 no tiene una clase para aerogeneradores. Se construye con clases generales y se dice qué es cada parte.',
      'Tres aerogeneradores del tamaño de hoy tienen tanta potencia nominal como los 40 antiguos.',
      'A 3,4 kilómetros, el nuevo se ve igual de alto que uno antiguo a 1 kilómetro.',
      'Casi todo lo que lo sostiene está bajo la hierba: una zapata de 24 metros de ancho.',
    ],
    parts: [
      {
        h: 'Dos tamaños, con treinta años de diferencia',
        p: [['Los seis primeros aerogeneradores de esta sierra se pusieron en marcha en diciembre de 1994. ', 'La empresa propietaria los describe', ' como los más grandes del mundo en aquel momento. Al lado de uno de hoy parecen maquetas.']],
        table: {
          headers: ['', 'Los de la sierra', 'El nuevo'],
          rows: [
            ['Altura del buje', '40 m', '118 m'],
            ['Rotor', '39 m', '163 m'],
            ['Punta de la pala', '59,5 m', '199,5 m'],
            ['Potencia nominal', '500 kW', '6800 kW'],
          ],
        },
        after: 'El rotor de los antiguos es una suposición nuestra, según el tamaño habitual de esa clase. Cuarenta por 500 kilovatios son 20 megavatios. Tres por 6,8 son 20,4.',
      },
      {
        h: 'IFC no tiene una clase para aerogeneradores',
        p: [
          ['Los puentes, las carreteras y los ferrocarriles tienen sus propias clases en IFC 4.3. Los aerogeneradores no. ', 'Alguien lo preguntó en el foro del estándar', ' en 2022, y no hubo acuerdo sobre una única respuesta.'],
          ['Por eso esta es una forma razonable de hacerlo, no la única. No clasifiques el aerogenerador entero como generador: ', 'esa clase es para la máquina', ' que produce la electricidad, y esa máquina va dentro.'],
        ],
        table: {
          headers: ['Parte', 'Clase', 'Tipo'],
          rows: [
            ['El aerogenerador entero', 'IfcFacility', 'Aerogenerador'],
            ['Zapata', 'IfcFooting', 'PAD_FOOTING'],
            ['128 pernos de anclaje', 'IfcMechanicalFastener', 'ANCHORBOLT'],
            ['Torre de cinco tramos', 'IfcElementAssembly', 'MAST'],
            ['Rotor y sus tres palas', 'IfcElementAssembly, IfcMember', 'Nombres puestos por nosotros'],
            ['Generador', 'IfcElectricGenerator', 'Nombre puesto por nosotros'],
            ['Transformador', 'IfcTransformer', 'VOLTAGE'],
            ['Ascensor', 'IfcTransportElement', 'ELEVATOR'],
            ['Luces rojas', 'IfcAlarm', 'LIGHT'],
          ],
        },
        after: 'Los números del conjunto, como la altura del buje y el área barrida, están en un grupo de propiedades nuestro. Otro programa puede leerlo, pero no lo reconocerá por su nombre.',
      },
      {
        h: 'La sala de máquinas, abierta',
        p: ['A 118 metros de altura hay una sala tan larga como un autobús. El recorrido le quita un lado y ves cómo el viento se convierte en electricidad, de izquierda a derecha:'],
        steps: [
          { title: 'Rotor y eje principal', body: 'Las tres palas giran despacio y con mucha fuerza.' },
          { title: 'Multiplicadora', body: 'Convierte el giro lento en rápido, como las marchas de una bicicleta.' },
          { title: 'Generador', body: 'Produce la electricidad, a 690 voltios.' },
          { title: 'Transformador', body: 'La sube a 30.000 voltios, para que pueda viajar por cables más finos.' },
        ],
      },
      {
        h: 'Torre abajo y bajo la hierba',
        p: [
          'La torre es un tubo de acero de 4,3 metros de ancho al pie. Dentro hay una escalera que sube hasta los 113 metros, un ascensor para dos personas y los cables que bajan.',
          'Lo que nadie ve al pasear es la zapata. En este modelo es una pieza redonda de hormigón de 24 metros de ancho y 582 metros cúbicos. Encima se vuelve a echar la tierra, y la hierba crece otra vez.',
          'No la hemos calculado. Una zapata real depende del terreno, y antes alguien tiene que hacer sondeos.',
        ],
      },
      {
        h: '¿Cómo de grande se ve desde lejos?',
        p: ['Depende del ángulo, y ese ángulo se puede calcular. La luna llena mide más o menos medio grado de ancho. Compara:'],
        table: {
          headers: ['Desde', 'Uno antiguo', 'El nuevo'],
          rows: [['1 km', '3,4°', '11,3°'], ['5 km', '0,7°', '2,3°'], ['15 km', '0,2°', '0,8°']],
        },
        after: 'Son alturas en terreno llano, del pie a la punta. Las montañas tapan una parte, y la bruma tapa más. La imagen lo muestra a 5 kilómetros, con una parte ampliada.',
      },
      {
        h: 'La luz roja de la noche',
        p: ['En el techo hay dos luces rojas que avisan a los aviones. En el archivo son objetos como los demás, y la vista nocturna del visor las enciende.'],
      },
      {
        h: 'Hazlo con tu propio aerogenerador',
        p: ['Funciona igual con el modelo de un fabricante o con el tuyo:'],
        steps: [
          { title: 'Expórtalo a IFC', body: 'IFC 4.3 es la mejor opción si quieres incluir infraestructuras y movimientos de tierras. Las versiones anteriores también se abren.' },
          { title: 'Dale su sitio', body: 'Si el archivo lleva coordenadas, cae en su sierra, a la altura del terreno.' },
          { title: 'Míralo desde donde vive la gente', body: 'Ve en el mapa al pueblo más cercano y date la vuelta.' },
        ],
        after: ['Si cae en un sitio equivocado, ', 'comprueba primero sus coordenadas', '.'],
      },
    ],
    shots: [
      { alt: 'La misma sierra con un aerogenerador nuevo, mucho más alto que la fila de antiguos que hay detrás', caption: 'Arrastra el borde: la sierra hoy y con un aerogenerador del tamaño actual.', before: { alt: 'La sierra del Perdón con su fila de aerogeneradores antiguos', labels: ['Hoy', 'Con uno nuevo'] } },
      { alt: 'Vista frontal de un aerogenerador nuevo muy alto junto a uno antiguo pequeño, con un detalle ampliado de una persona al pie', caption: 'El nuevo y el antiguo, uno al lado del otro. En el recuadro, ampliada: una persona al pie de la torre.' },
      { alt: 'Sala de máquinas del aerogenerador abierta por un lado, con eje, multiplicadora, generador y transformador', caption: 'La sala de máquinas, abierta. Las medidas y la disposición son supuestas.' },
      { alt: 'Pie de la torre abierto, con armarios eléctricos, la cabina amarilla del ascensor, una escalera y cables', caption: 'La entrada: armarios, ascensor y escalera.' },
      { alt: 'El terreno cortado bajo la torre, con la zapata ancha y redonda en marrón oscuro', caption: 'Lo que queda bajo la hierba. El corte del hormigón está dibujado en marrón oscuro.' },
      { alt: 'Una persona con chaqueta amarilla junto a la escalera de entrada y la torre blanca', caption: 'Una persona de 1,75 metros en la puerta.' },
      { alt: 'Paisaje visto a cinco kilómetros, con la sierra ampliada en un recuadro donde el aerogenerador nuevo sobresale entre los antiguos', caption: 'A 5 kilómetros. El recuadro amplía tres veces el centro de la imagen.' },
      { alt: 'La parte alta del aerogenerador de noche, con dos luces rojas encendidas y los antiguos detrás', caption: 'Las luces rojas de noche.' },
    ],
    honest: { title: 'Inventado y sin calcular', text: 'El aerogenerador nuevo no es un proyecto y no copia a ningún fabricante. No hemos comprobado viento, cargas, suelo ni red eléctrica. El mapa dibuja los antiguos que están cerca del modelo, no los 40, y con un tamaño estimado, porque OpenStreetMap solo da su potencia.' },
    limitsH: 'Lo que no hace',
    limits: [
      'Las palas están quietas. Un archivo IFC no guarda movimiento, y la escena no tiene datos de viento.',
      'No dice nada sobre el ruido ni sobre el parpadeo de las sombras.',
      'No es un fotomontaje verificado. La administración te pedirá uno.',
    ],
    toolWhy: 'Abre el IFC de tu aerogenerador o de tu edificio y ponlo en su monte. Gratis, y no se sube nada.',
  },
}

export const WIND_TURBINE_POST_ES = buildWindTurbinePost(ES)
