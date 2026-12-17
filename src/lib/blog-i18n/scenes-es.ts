// Words of the 3D scenes (src/lib/blog-scenes.ts) in this language.
import { registerSceneCopy } from '../blog-scenes'

registerSceneCopy('es', {
  clips: {
    breaks: ["Lo que una mala exportación le hace a un buen modelo", "Un edificio de oficinas separado por plantas: 36 muebles caen a la planta de abajo, faltan 21 muros, una planta entera se convierte en IfcBuildingElementProxy y el modelo acaba lejos de su parcela."],
    storeys: ["Cómo organiza IFC un edificio en plantas", "Las cuatro plantas se separan para enseñar el árbol que hay dentro del archivo. Si los 36 muebles de la planta 02 se asignan a la 01, desaparecen de una medición e inflan la otra."],
    classes: ["Cada objeto de un archivo IFC tiene una clase", "El mismo edificio ordenado por clases: 167 IfcWindow, 88 IfcWall, 144 IfcFurniture, 11 IfcSlab, 49 IfcDoor y 6 IfcStairFlight. La clase es lo que permite filtrar, contar y comprobar."],
    guid: ["Dos objetos con el mismo GlobalId", "Dos mesas llevan el mismo identificador. Un comentario BCF que cite ese GlobalId apunta a las dos y puede abrirse en la equivocada."],
    revisions: ["GlobalId estables y regenerados entre revisiones", "Mientras los identificadores se mantienen, cada ventana de la revisión 2 se reconoce en la 3. Si la exportación los regenera, se cortan todos los vínculos y todo parece nuevo."],
    coords: ["Cómo coloca un modelo IFC la conversión a mapa", "El modelo se exporta en el 0, 0, 0 y queda fuera de su parcela. IfcMapConversion lo lleva al punto topográfico, aquí E 292082,40, N 5630531,30."],
    severity: ["Muchos avisos leves frente a un error estructural", "Ventanas y puertas con avisos dejan un modelo utilizable. Una sola planta que pierde su sitio en la estructura hace que el archivo no se pueda enviar."],
    lighten: ["Un IFC más ligero: quita lo que nadie ha pedido", "Salen del modelo 144 muebles y 49 puertas. Se quedan la estructura y la envolvente, y quien lo recibe abre un archivo más ligero."],
    wallpset: ["Lo que sabe un archivo IFC de un solo muro", "Un muro exterior sale del edificio con sus propiedades. IsExternal y LoadBearing vienen de su tipo; FireRating no está."],
  },
  stills: {
    'ifc-export-missing-walls': ["Edificio de oficinas con las plantas separadas; faltan los muros de la planta 01 y una etiqueta dice IfcWall", "Los 21 muros de una planta se han perdido en la exportación. Si no cuentas por clase, es fácil no verlo."],
    'ifc-model-far-from-plot': ["Edificio de oficinas lejos del contorno verde que marca su parcela", "El modelo está entero, pero se escribió con el origen equivocado: queda lejos de la parcela que le toca."],
    'ifc-storey-building-element-proxy': ["Última planta de un edificio de oficinas en gris liso con la etiqueta IfcBuildingElementProxy", "La geometría está, la clase no: como IfcBuildingElementProxy, esta planta se cae de las mediciones y de las reglas."],
    'ifc-structural-error-storey': ["Una planta en rojo desplazada fuera de un edificio de oficinas, con la etiqueta IfcRelAggregates", "Una relación IfcRelAggregates rota deja una planta entera fuera del edificio. Este único error pesa más que cien nombres vacíos."],
    'ifc-duplicate-globalid-two-desks': ["Planta baja con dos mesas levantadas bajo el mismo GlobalId y un comentario BCF naranja unido a las dos", "Un GlobalId en dos mesas: el comentario no puede saber sobre cuál se escribió."],
    'ifc-spatial-structure-four-storeys': ["Edificio de oficinas separado en cuatro plantas con etiquetas de Planta 00 a Planta 03", "La estructura espacial de un archivo IFC: cada elemento pertenece a una planta y las plantas cuelgan del edificio."],
    'ifc-desks-in-wrong-storey': ["Muebles en rojo en la planta 01 de un edificio de oficinas y la planta 02 vacía", "Los 36 muebles se modelaron para la planta 02, pero están asignados a la 01. Las mediciones de las dos plantas salen mal."],
    'ifc-wall-property-set-fire-rating-missing': ["Muro exterior delante de un edificio con una ficha: IsExternal TRUE, LoadBearing TRUE, FireRating falta", "Dos valores llegan al muro a través de su tipo. La resistencia al fuego no está ni en el muro ni en el tipo, así que la comprobación de incendios no tiene qué leer."],
    'ifc-revisions-stable-globalids': ["Dos revisiones de un edificio de oficinas unidas por líneas verdes de ventana a ventana", "Con GlobalId estables, cada ventana se reconoce en la revisión siguiente: los comentarios y las comparaciones se mantienen."],
    'ifc-revisions-changed-globalids': ["Dos revisiones de un edificio de oficinas con las líneas entre ventanas en rojo y cortadas", "Con GlobalId nuevos no se reconoce nada: la comparación da todo por borrado y todo por añadido."],
    'ifc-classes-sorted-office-building': ["Edificio de oficinas separado en seis grupos: ventanas, muros, muebles, forjados, puertas y tramos de escalera, cada uno con su número", "537 elementos ordenados por clase IFC. Esta es la estructura que leen un filtro, una medición o un script."],
    'ifc-export-structure-only-lighter': ["Edificio de oficinas separado por plantas, sin muebles ni puertas, reducido a estructura y envolvente", "Lo que queda al quitar 144 muebles y 49 puertas: suficiente para coordinar la estructura y con muchos menos objetos que cargar."],
    'ifc-health-score-small-warnings': ["Edificio de oficinas con ventanas y puertas en ámbar en las cuatro plantas", "En ámbar, los elementos con avisos leves, como un nombre vacío. Bajan la puntuación, pero el modelo sigue sirviendo."],
  },
  ads: {
    'ad-health': ["Health Score: qué arreglar primero", "Una nota para la salud del modelo y las reglas que hay detrás."],
    'ad-clash': ["Detección de colisiones entre modelos", "Conflictos entre disciplinas, agrupados y listos para asignar."],
    'ad-bcf': ["De colisiones a BCF en un clic", "Incidencias en BCF, cada una con la vista que la muestra."],
    'ad-ids': ["Comprobación IDS en el navegador", "Comprueba el modelo con el IDS del cliente en el navegador."],
    'ad-mep': ["Cada conducto y tubería, en el navegador", "Modelos de instalaciones revisados: sistemas y tipos que faltan."],
    'ad-bridge': ["Un puente de 31 km, en el navegador", "Modelos de infraestructura en IFC 4.3, revisados como los de edificación."],
    'ad-files': ["Suelta un ZIP y tendrás un CDE ordenado", "Suelta un ZIP y obtén carpetas, vistas previas y asignaciones."],
    'ad-roles': ["Plazas gratis para revisores", "Roles a partir de plantillas, explicados en palabras claras."],
    'ad-tender': ["Cláusulas del pliego, comprobadas en el modelo", "Cada requisito de la licitación con su origen y su evidencia."],
    'ad-brand': ["Tu marca en cada informe", "Tu logo y tus colores en cada informe."],
  },
})
