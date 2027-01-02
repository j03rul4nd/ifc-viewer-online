import type { PageCopy } from '../types'

export const cde: PageCopy = {
  title: "CDE ligero para estudios BIM pequeños — archivos y roles",
  desc: "Los modelos, los planos, las fotos de obra y las tareas de un estudio BIM pequeño, en un solo sitio. Todos saben cuál es el archivo bueno y quién lo lleva.",
  nav: "CDE ligero para estudios pequeños",
  kicker: "Modelos · Planos · Fotos · Tareas · Un solo buscador",
  h1: ["CDE ligero", "para estudios BIM pequeños"],
  lead: "Los modelos, los planos, las fotos de la obra y las tareas, en un solo sitio. Se acabó buscar la última versión en el correo o preguntar quién tiene el plano bueno: escribes una palabra y aparece.",
  cta: "Lo quiero para mi estudio",
  cta2: "o abre el modelo de ejemplo",
  note: "Va con el plan Proyecto: lo ponemos en marcha contigo, estudio a estudio. Deja tu correo y te escribimos.",
  sections: [
    {
      kind: 'steps', label: "Cómo funciona", h2: "De carpetas sueltas y correos a un proyecto en orden",
      steps: [
        ["Suelta lo que tienes", "Archivos, carpetas enteras o un ZIP. Llegan en sus carpetas, tal como estaban."],
        ["Di cuál es el bueno", "Cada archivo dice si es un borrador, si está compartido o si es el definitivo, con los estados de la ISO 19650. Fija los que abres cada día."],
        ["Pásalo", "Das un archivo a un compañero con un comentario y una fecha. Lo ve en su propia lista, sin otro correo."],
        ["Encuéntralo en segundos", "Un solo buscador mira en el edificio, en los problemas y dentro de los documentos. Con un clic abres el modelo en el [visor](viewer)."],
      ],
    },
    {
      kind: 'text', label: "Incluido", h2: "Qué trae el espacio de trabajo",
      ps: [
        "Archivos que se entienden sin abrirlos. La portada de cada uno sale de lo que lleva dentro: las primeras líneas del acta, el plano, el total del albarán. Consulta la [guía de archivos](helpFiles).",
        "Cada uno ve lo que necesita. Tú eliges quién puede ver, editar o aprobar, y la pantalla lo dice con palabras normales. Los clientes y las subcontratas no ocupan plaza de pago. Consulta la [guía de equipo](helpTeam).",
        "Lleva tu nombre. Tu logo y tu color van en los informes y en lo que abre tu cliente. Consulta la [guía de marca](helpBrand) y la [guía de búsqueda](helpSearch).",
        "Nadie necesita un curso. Cada parte tiene un recorrido corto, y hay guías de [flujos de trabajo](helpWorkflows), [listas de control](helpChecklists), [entregas](helpDelivery) e [integraciones](helpIntegrations).",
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
          "Guardar los archivos en línea para todo el equipo, todavía: esa parte está en camino. Hoy cada persona guarda los suyos en su navegador.",
          "Subir nada para leer tus archivos: portadas, vista rápida y descompresión de ZIP se ejecutan en tu navegador.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Precio", h2: "Cuánto cuesta",
      ps: [
        "El espacio de trabajo de esta página va con el plan Proyecto: un precio para tu empresa, con todos tus proyectos. Empieza con un correo y lo ponemos en marcha contigo. Si trabajas por tu cuenta, Pro ya se compra en línea. Los dos están en la [página de precios](pricing).",
        "El visor, el validador y el [control de entregas](delivery) siguen siendo gratis y funcionando en tu navegador.",
      ],
    },
  ],
  faq: [
    ["¿Qué es un CDE ligero?", "Un entorno común de datos sin complicaciones: un solo sitio para los archivos de un proyecto, con carpetas, estados, responsables y quién puede hacer qué, sin la configuración ni la formación de una plataforma empresarial. Está pensado para estudios y empresas pequeñas que hoy usan una unidad compartida."],
    ["¿Puedo subir un ZIP con todo el proyecto?", "Sí. Suelta el ZIP y se descomprime en el navegador en una carpeta con el mismo nombre y sus subcarpetas. Los ZIP anidados se quedan como archivos y se pueden descomprimir desde la vista rápida."],
    ["¿Cómo funcionan los roles?", "Cada persona tiene un rol. Un rol es un conjunto de interruptores por área (proyectos, archivos, calidad, entregas, equipo, facturación) en tres niveles: ver, editar y aprobar. La pantalla dice con palabras claras qué podrá y qué no podrá hacer la persona, y si el rol ocupa una plaza de pago."],
    ["¿Ya está disponible?", "Los planes de pago ya están abiertos. Pro y el informe puntual se compran en línea. Este espacio de trabajo va con Proyecto, que ponemos en marcha con cada estudio: deja tu correo en la [página de precios](pricing) y te escribimos. Guardar los archivos en línea para todo el equipo está en camino."],
    ["¿Se envían mis archivos a algún sitio?", "No. Los archivos se guardan en este navegador y las portadas se dibujan en tu ordenador. Cuando se puedan guardar en línea para el equipo, estarán en servidores de la UE."],
  ],
  bottom: ["Pon en orden los archivos de tu estudio", "Cuéntanos cómo trabajas hoy y lo ponemos en marcha contigo."],
}
