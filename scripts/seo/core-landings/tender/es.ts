import type { PageCopy } from '../types'

export const tender: PageCopy = {
  title: "Registro de requisitos de licitación BIM — EIR y evidencia",
  desc: "Convierte el pliego o el EIR en un registro de requisitos con cláusula y verificación, rellenado por los modelos IFC que compruebas. Gratis, en el navegador.",
  nav: "Registro de requisitos de licitación",
  kicker: "EIR · Pliegos · IDS · ISO 19650 · Gratis, en el navegador",
  h1: ["Registro de requisitos de licitación", "con la evidencia de los modelos"],
  lead: "Cada cláusula que escribió el cliente se convierte en una línea: de dónde sale, quién responde, cuándo vence y cómo se verifica. Comprueba un IFC y las líneas que cubre se rellenan con el resultado. En cualquier momento sabes qué se cumple, qué no, y puedes demostrarlo.",
  cta: "Abrir el registro",
  cta2: '',
  note: "Sin cuenta. El registro se guarda en tu navegador y se exporta como archivo; ni los pliegos ni los modelos se suben.",
  shots: [
    { alt: "Registro de requisitos de un EIR de hospital: ocho cláusulas con su número de apartado, cómo se verifica cada una (regla IDS, nombre de archivo, firma manual, documento) y su estado: cumplido, no cumplido, abierto o no aplicable", cap: "Un registro creado a partir de un EIR. Cada línea guarda su cláusula, cómo se verifica y un estado que sale de la evidencia, no de una casilla." },
    { alt: "Un requisito abierto: la cita de la página 12 del EIR, la regla IDS IfcWall Pset_WallCommon FireRating y la evidencia del IFC comprobado: fallido, 9 de 57 muros", cap: "El requisito no cumplido, abierto: la frase del documento, la regla IDS que lo comprueba y el resultado en el último modelo comprobado, con los muros que fallan." },
  ],
  sections: [
    {
      kind: 'steps', label: "Cómo funciona", h2: "Del pliego a la prueba, en cuatro pasos",
      steps: [
        ["Trae los requisitos", "Lee el PDF del pliego: las frases que obligan (deberá, shall, must, muss…) se proponen como requisitos, con su cláusula y página. O importa el Excel o CSV del cliente, o un IDS. Nada cuenta hasta que una persona lo acepta."],
        ["Di cómo se verifica cada uno", "Una regla IDS sobre el modelo, el nombre de archivo ISO 19650, una comprobación de la puerta de calidad, una firma manual o un documento entregado. Las tres primeras se comprueban solas."],
        ["Comprueba los modelos", "Usa el registro como requisitos de un [control de entregas](delivery): cada IFC comprobado añade evidencia a las líneas que cubre, con el archivo, la fecha y los elementos que fallan."],
        ["Informa", "Exporta la matriz de cumplimiento a Excel o imprímela, y envía una incidencia BCF por cada requisito no cumplido, con los elementos que fallan seleccionados, a la herramienta BIM del autor."],
      ],
    },
    {
      kind: 'cols', label: "Qué hace", h2: "Qué hace el registro, y qué no",
      cols: [
        { h: "Hace", items: [
          "Guarda el origen de cada requisito: documento, página, cláusula y la frase citada.",
          "Deduce el estado de la evidencia: cumplido, no cumplido, abierto. Una persona puede dispensar un requisito o marcarlo como no aplicable, siempre con motivo y nombre.",
          "Da prioridad a las revisiones nuevas del mismo modelo sobre las antiguas, para que un fallo viejo no oculte una corrección.",
          "Exporta el registro como archivo para compartirlo, importarlo y guardarlo con el proyecto.",
          "Pone tu logo, nombre y color en la matriz de cumplimiento, en el plan Proyecto.",
        ] },
        { h: "No hace", items: [
          "Leer el pliego con IA. Las propuestas salen de reglas sobre las frases y cada una espera a que una persona la acepte.",
          "Subir el pliego ni los modelos. Todo funciona en el navegador; el registro vive en este navegador hasta que lo exportas.",
          "Decidir qué es aceptable para ti: los requisitos y la evidencia son tuyos, y una dispensa queda como decisión, no como aprobado.",
          "Compartir el registro con un equipo en tiempo real. Está previsto para los planes de pago.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Precio", h2: "Lo que cuesta",
      ps: [
        "Nada. El registro, la matriz, la exportación BCF y el control de entregas funcionan en tu navegador, así que no nos cuestan nada y siguen siendo gratis. Los planes de pago que añaden un servidor compartido están en la [página de precios](pricing).",
      ],
    },
  ],
  faq: [
    ["¿Qué es un registro de requisitos de licitación?", "Una lista de cada requisito del pliego o del EIR, con su origen, el responsable, la fecha límite, cómo se verifica y la evidencia de que se cumple. Es lo que enseñas al cliente cuando pregunta si la entrega cumple."],
    ["¿Puede leer los requisitos del PDF del pliego?", "Los propone: las frases con una obligación (deberá, shall, must, muss, doit…) en diez idiomas se convierten en requisitos propuestos con su cláusula y página. Cada propuesta tiene que aceptarla una persona antes de contar. No se usa IA y el PDF no se sube."],
    ["¿Cómo se marca un requisito como cumplido?", "Con evidencia. Un requisito verificado por una regla IDS, un nombre de archivo o una comprobación de la puerta se cumple cuando el último modelo comprobado lo pasa. Los manuales los firma una persona con su nombre. Nadie marca una casilla."],
    ["¿Puedo enviar los requisitos no cumplidos al autor del modelo?", "Sí. La exportación BCF escribe una incidencia por requisito no cumplido, con la cláusula, el responsable, la fecha límite y los elementos que fallan seleccionados, y se abre en Revit, Archicad o cualquier otra herramienta BCF."],
    ["¿Dónde se guarda el registro?", "En tu navegador. Expórtalo como archivo para guardarlo con el proyecto o enviarlo, e impórtalo en otro ordenador."],
  ],
  bottom: ["Convierte el pliego en un registro", "Gratis, en el navegador, sin subir nada."],
}
