import type { PageCopy } from '../types'

export const workflows: PageCopy = {
  title: "Flujos y plantillas BIM por cliente — desde IDS o EIR",
  desc: "Guarda lo que pide cada cliente como plantilla: requisitos, reglas IDS, puerta de calidad, checklist y flujo, propuestos desde su IDS, EIR en PDF o Excel.",
  nav: "Flujos y plantillas BIM por cliente",
  kicker: "IDS · EIR en PDF · Excel · Puerta de calidad · Checklists",
  h1: ["Flujos BIM por cliente", "y plantillas que reutilizas"],
  lead: "Cada cliente pide lo mismo a su manera. Trae una vez su IDS, su EIR en PDF o su lista en Excel y obtén una plantilla con los requisitos, las comprobaciones de la puerta de calidad, un checklist y el flujo, propuestos para que los revises. El siguiente proyecto de ese cliente parte de ella, y un flujo guiado muestra el siguiente paso como un botón.",
  cta: "Lo quiero para mi estudio",
  cta2: "o abre el modelo de ejemplo",
  note: "Va con el plan Proyecto: lo ponemos en marcha contigo, estudio a estudio. Deja tu correo y te escribimos.",
  sections: [
    {
      kind: 'steps', label: "Cómo funciona", h2: "De los documentos del cliente a un proyecto que avanza solo, en cuatro pasos",
      steps: [
        ["Trae lo que te dio el cliente", "Su IDS, el EIR en PDF, una lista de requisitos en Excel o CSV, o una plantilla anterior. Se leen en tu navegador: las frases que obligan se convierten en requisitos propuestos, con su cláusula y página, y las reglas IDS entran como comprobaciones."],
        ["Revisa la plantilla", "El registro, las comprobaciones de la puerta de calidad, un checklist y los pasos del flujo se muestran antes de guardar nada. Conserva, edita o descarta cada parte."],
        ["Empieza un proyecto con ella", "El registro se carga en el [control de entregas](delivery), sus comprobaciones quedan listas para ser las reglas del paquete, el flujo arranca y se crea el checklist del proyecto."],
        ["Reutilízala", "Duplica una plantilla para un cliente parecido, cópiala como texto y pégala en otro navegador, o compara dos plantillas parte por parte y pega solo lo que necesites."],
      ],
    },
    {
      kind: 'cols', label: "Qué hace", h2: "Qué hace, y qué no",
      cols: [
        { h: "Hace", items: [
          "Incluye cuatro flujos para los trabajos habituales: recibir una entrega de una subcontrata, preparar un registro de requisitos de licitación, emitir un modelo al cliente y la ronda semanal de coordinación.",
          "Marca pasos solo a partir de lo que las herramientas de entrega gratuitas registran en este navegador, como un registro guardado o una entrega decidida.",
          "Guarda cualquier flujo que hayas ejecutado como plantilla propia.",
          "Lleva checklists para ti, el equipo o un proyecto, con responsable y fecha límite, y objetivos con meta y progreso.",
          "Permite que un revisor vea y apruebe sin editar, con un rol explicado en palabras claras, y Ctrl+K salta a cualquier sección, proyecto o archivo.",
        ] },
        { h: "No hace", items: [
          "Leer los documentos del cliente con IA. Las propuestas salen de reglas sobre las frases y del propio IDS, y una persona las revisa.",
          "Subir los documentos. Todo se lee en tu navegador.",
          "Compartir plantillas con el equipo por sí solo, todavía. Hoy se copian y se pegan; compartirlas en línea está en camino.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Precio", h2: "Cuánto cuesta",
      ps: [
        "Los flujos, las plantillas de cliente, las listas de control y los objetivos van con el plan Proyecto: un precio para tu empresa, con todos tus proyectos. Empieza con un correo y lo ponemos en marcha contigo. Los precios están en la [página de precios](pricing).",
        "El registro de licitación, la puerta de calidad y el [control de entregas](delivery) que mueven estos flujos siguen siendo gratis.",
      ],
    },
  ],
  faq: [
    ["¿Qué es una plantilla de cliente?", "Lo que acordaste con un cliente, junto: el registro de requisitos con sus reglas IDS, las comprobaciones de la puerta de calidad, un checklist y el flujo. El siguiente proyecto de ese cliente parte de ella en lugar de una página en blanco."],
    ["¿Puede crear la plantilla a partir del EIR del cliente?", "Propone una. Las frases con una obligación (deberá, shall, must, is required to…) del EIR en PDF se convierten en requisitos con su cláusula y página, una lista en Excel o CSV se lee fila a fila y un IDS entra como reglas. Lo revisas todo antes de guardar. No se usa IA."],
    ["¿Puedo copiar una plantilla de un cliente a otro?", "Sí. Duplícala, cópiala como texto y pégala en otro sitio, o compara dos plantillas parte por parte (requisitos, puerta, checklist, pasos) y pega añadiendo lo que falta o reemplazando."],
    ["¿Cómo sabe un flujo que un paso está hecho?", "Algunos pasos se marcan solos a partir de lo que las herramientas de entrega dejan en este navegador: un registro guardado o revisado, una política de puerta guardada, una decisión de entrega registrada. El resto los marcas tú."],
    ["¿Ya está disponible?", "Los planes de pago ya están abiertos. Pro y el informe puntual se compran en línea. Este espacio de trabajo va con Proyecto, que ponemos en marcha con cada estudio: deja tu correo en la [página de precios](pricing) y te escribimos. Hoy tus plantillas y tus flujos se guardan en tu navegador."],
  ],
  bottom: ["Empieza el próximo proyecto de cada cliente desde una plantilla", "Cuéntanos cómo trabajas hoy y lo ponemos en marcha contigo."],
}
