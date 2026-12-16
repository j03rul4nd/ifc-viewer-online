import type { PageCopy } from '../types'

export const cde: PageCopy = {
  title: "CDE ligero para estudios BIM pequeños — archivos y roles",
  desc: "Archivos, carpetas, fijados y asignaciones para un equipo BIM pequeño, con roles en lenguaje claro y búsqueda Ctrl+K. Plan de pago en acceso anticipado.",
  nav: "CDE ligero para estudios pequeños",
  kicker: "Archivos · ZIP · Estado ISO 19650 · Roles · Búsqueda Ctrl+K · Acceso anticipado",
  h1: ["CDE ligero", "para estudios BIM pequeños"],
  lead: "Un solo sitio para los archivos de proyecto de un estudio pequeño: suelta un ZIP y se descomprime en carpetas, fija lo importante, marca lo urgente y pasa un archivo a un compañero con un comentario y una fecha. Los roles dicen con palabras claras quién puede ver, editar o aprobar, y Ctrl+K encuentra cualquier archivo, persona o pantalla.",
  cta: "Unirse al acceso anticipado",
  cta2: '',
  note: "Forma parte de los planes de pago, en acceso anticipado. El cobro empieza en enero de 2027; hasta entonces la vista previa guarda tus archivos en este dispositivo y no se cobra nada.",
  shots: [
    { alt: "Sección Archivos del espacio de trabajo: la carpeta 02 Shared de un proyecto de hospital, un modelo IFC marcado como importante y asignado a Marta Soler con el comentario “Clashes with structure on level 2 — please review before Friday” y una fecha límite, y una hoja de cálculo, ambos con estado ISO 19650 Compartido", cap: "Una carpeta compartida de un proyecto: el modelo MEP está marcado, asignado con un comentario y una fecha límite, y los dos archivos llevan su estado ISO 19650." },
    { alt: "Diálogo para crear un rol: áreas Proyectos, Archivos, Calidad, Entregas, Equipo y Facturación con interruptores de ver, editar y aprobar, un resumen de lo que la persona podrá y no podrá hacer, la plaza de pago que ocupa y un aviso sobre el borrado", cap: "Un rol hecho con interruptores. El resumen dice con palabras claras qué puede y qué no puede hacer la persona, y qué plaza ocupa." },
  ],
  sections: [
    {
      kind: 'steps', label: "Cómo funciona", h2: "De un ZIP a un proyecto ordenado, en cuatro pasos",
      steps: [
        ["Suelta los archivos", "Archivos, carpetas enteras o ZIP. Un ZIP se convierte en una carpeta con su árbol dentro, descomprimido en el navegador; los archivos de sistema y las rutas que intentan salir de la carpeta se omiten."],
        ["Ponlos en orden", "Carpetas con color e icono, archivos con estado ISO 19650 (en curso, compartido, publicado, archivado), fijados para lo que abres cada día y una marca de importante. Arrastra para mover y selecciona varios para actuar sobre todos."],
        ["Pásalos", "Asigna un archivo a un compañero con un comentario y una fecha límite. Cada persona tiene una vista «Asignado a mí» con lo que le espera."],
        ["Encuentra y abre", "Cada archivo tiene una portada sacada de su propio contenido y una vista rápida: páginas de PDF, filas de hoja de cálculo, el contenido de un ZIP o los datos clave de un IFC. Abrir lleva el IFC al [visor](viewer). Ctrl+K (Cmd+K en Mac) busca archivos, proyectos, personas y pantallas, con favoritos y recientes."],
      ],
    },
    {
      kind: 'text', label: "Incluido", h2: "Qué trae el espacio de trabajo",
      ps: [
        "Archivos: ZIP descomprimidos en el navegador, carpetas con color e icono, fijados, marca de importante, un archivo asignado con un comentario y una fecha límite, y una vista rápida que también funciona en el móvil. Consulta la [guía de archivos](helpFiles).",
        "Equipo: roles con palabras claras, un creador de roles con interruptores de ver, editar y aprobar por área, y un rol distinto para una persona en un proyecto concreto. Consulta la [guía de equipo](helpTeam).",
        "Búsqueda y marca: Ctrl+K (Cmd+K en Mac) encuentra archivos, proyectos, personas, pantallas y guías, con favoritos y recientes. En el plan Proyecto, tu logo, nombre y color aparecen en los informes, el certificado, el informe de la puerta de calidad, la matriz de cumplimiento, las incidencias BCF y los enlaces compartidos del visor. Consulta la [guía de búsqueda](helpSearch) y la [guía de marca](helpBrand).",
        "Cada sección tiene un recorrido guiado corto, y el centro de ayuda tiene guías de [flujos de trabajo](helpWorkflows), [listas de control](helpChecklists), [entregas](helpDelivery) e [integraciones](helpIntegrations), con el registro de auditoría, su exportación a CSV y webhooks firmados con HMAC-SHA256. En el acceso anticipado todo se queda en este navegador.",
      ],
    },
    {
      kind: 'cols', label: "Qué hace", h2: "Qué hace, y qué no",
      cols: [
        { h: "Hace", items: [
          "Guarda los archivos de cada proyecto en carpetas que un equipo pequeño entiende sin formación.",
          "Da roles en lenguaje claro: plantillas para BIM manager, coordinador, modelador, revisor, cliente y subcontrata, o tu propio rol hecho con interruptores de ver, editar y aprobar por área.",
          "Cambia el rol de una persona solo en un proyecto, cambia o quita a varias personas a la vez, y siempre mantiene un propietario.",
          "Cuenta las plazas que ocupa cada rol: revisores, clientes y subcontratas son plazas gratuitas.",
        ] },
        { h: "No hace", items: [
          "Sustituir un CDE empresarial grande con transmittals y flujos de aprobación entre empresas. Está hecho para los archivos de un estudio.",
          "Compartir archivos con el equipo todavía. En el acceso anticipado todo se queda en este dispositivo; el almacenamiento compartido llega con el servidor de pago.",
          "Subir nada para leer tus archivos: portadas, vista rápida y descompresión de ZIP se ejecutan en tu navegador.",
          "Cobrar nada antes de enero de 2027.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Precio", h2: "Cuánto cuesta",
      ps: [
        "Archivos y búsqueda forman parte de los planes de pago; los roles para un equipo forman parte del plan Proyecto. El cobro empieza en enero de 2027 y los precios están en la [página de precios](pricing). Únete allí al acceso anticipado y te escribiremos cuando abra.",
        "El visor, el validador y el [control de entregas](delivery) siguen siendo gratis y funcionando en tu navegador.",
      ],
    },
  ],
  faq: [
    ["¿Qué es un CDE ligero?", "Un entorno común de datos sin complicaciones: un solo sitio para los archivos de un proyecto, con carpetas, estados, responsables y quién puede hacer qué, sin la configuración ni la formación de una plataforma empresarial. Está pensado para estudios y empresas pequeñas que hoy usan una unidad compartida."],
    ["¿Puedo subir un ZIP con todo el proyecto?", "Sí. Suelta el ZIP y se descomprime en el navegador en una carpeta con el mismo nombre y sus subcarpetas. Los ZIP anidados se quedan como archivos y se pueden descomprimir desde la vista rápida."],
    ["¿Cómo funcionan los roles?", "Cada persona tiene un rol. Un rol es un conjunto de interruptores por área (proyectos, archivos, calidad, entregas, equipo, facturación) en tres niveles: ver, editar y aprobar. La pantalla dice con palabras claras qué podrá y qué no podrá hacer la persona, y si el rol ocupa una plaza de pago."],
    ["¿Ya está disponible?", "Está en acceso anticipado: puedes probarlo en la vista previa del espacio de trabajo, donde los archivos se quedan en este dispositivo. El cobro empieza en enero de 2027 y compartir con tu equipo llega con el servidor de pago."],
    ["¿Se envían mis archivos a algún sitio?", "No en el acceso anticipado. Los archivos se guardan en el almacenamiento de este navegador y las portadas se dibujan en local. Cuando abra el almacenamiento compartido, los planes de pago guardan los proyectos en servidores de la UE."],
  ],
  bottom: ["Pon en orden los archivos de tu estudio", "Plan de pago en acceso anticipado. El cobro empieza en enero de 2027."],
}
