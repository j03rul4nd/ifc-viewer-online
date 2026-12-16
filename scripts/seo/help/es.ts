import type { HelpCopy } from './types'

export const es: HelpCopy = {
  ui: {
    hub: 'Ayuda: el espacio de trabajo de pago',
    hubIntro: 'Guías breves del espacio de trabajo de pago: recepción de entregas, archivos, flujos de trabajo, el equipo, la búsqueda, su marca, el control de entregas y las integraciones.',
    preview: 'Vista previa: estas funciones aún no están abiertas al registro. Las guías describen cómo funcionan hoy.',
    local: 'Hasta que el backend de pago esté en marcha, lo que cree con estas herramientas se queda en este navegador: no se envía a nuestros servidores y otro navegador o dispositivo no lo verá.',
    all: 'Todas las guías',
    home: 'IFC Viewer Online',
    pricing: 'Planes',
  },
  topics: {
    setup: {
      title: 'Configurar un proyecto',
      desc: 'De un espacio de trabajo vacío a la primera entrega comprobada, en cinco pasos.',
      sections: [
        ['1. Crear el proyecto', 'Un proyecto es una obra o un contrato. Póngale un nombre, un código corto (de 2 a 6 letras mayúsculas, usado al inicio de cada nombre de fichero) y la puntuación mínima que necesita una entrega. Puede cambiarlo todo más adelante.'],
        ['2. Definir los requisitos', 'Elija una plantilla (un perfil EIR) o suba su propio IDS. Los proveedores se comprueban contra él antes de enviar, y de nuevo en el servidor cuando llega el fichero.'],
        ['3. Invitar a los proveedores', 'Cada proveedor recibe su propio enlace de subida; no necesita cuenta. El enlace se muestra una sola vez: copie el mensaje preparado y envíelo desde su propio correo.'],
        ['4. Conectar una carpeta o un webhook', 'Las entregas también pueden llegar desde una carpeta vigilada de SharePoint o Drive, y cada veredicto puede enviarse a sus herramientas por webhook. Ambas opciones son opcionales.'],
        ['5. Enviar una entrega de prueba', 'La lista de primeros pasos envía un IFC público pequeño por las mismas comprobaciones que el fichero de un proveedor, de modo que ve un veredicto en la bandeja antes de que nadie entregue.'],
      ],
    },
    suppliers: {
      title: 'Preparar a sus proveedores',
      desc: 'Qué ve un proveedor, qué debe hacer bien y qué significa cada error.',
      sections: [
        ['Su enlace', 'El enlace abre una página con los requisitos del proyecto, la regla de nombres de fichero y la próxima fecha de entrega. Cualquiera con el enlace puede entregar en nombre de ese proveedor, así que no debe compartirse. Si se filtra, cree uno nuevo desde la ficha del proveedor: el anterior deja de funcionar al instante.'],
        ['La comprobación gratuita', 'Cuando un proveedor elige un fichero, se comprueba en su propio navegador: si es un IFC completo, la regla de nombres y la puntuación. Ve qué corregir, con una guía gratuita para cada regla, antes de enviar nada.'],
        ['El nombre del fichero', 'Los nombres siguen ISO 19650: código de proyecto, código propio del proveedor, volumen, nivel, tipo, función, número, estado (S0 a S4) y revisión, por ejemplo `TNO-ESTRUC-ZZ-02-M3-S-0001-S2-P01.ifc`. Un nombre que incumple la regla también lo rechaza el servidor.'],
        ['Cuando algo falla', 'Demasiado grande: exporte sin elementos no usados o divida el modelo. No es un IFC: exporte de nuevo como IFC, ya que un fichero nativo renombrado no sirve. Dañado: el fichero se cortó durante la exportación o la descarga, así que expórtelo de nuevo. Demasiados intentos: espere un minuto; no se pierde nada.'],
      ],
    },
    verdict: {
      title: 'Leer un veredicto',
      desc: 'El estado del fichero, el veredicto automático y su revisión son tres cosas distintas.',
      sections: [
        ['El fichero', 'Cada entrega recibe primero un estado de fichero: correcto, dañado (cortado o sin cerrar, nunca se puntúa), no es un IFC, o no es el fichero declarado (su SHA-256 no coincide).'],
        ['El veredicto automático', 'Un fichero que se abre se puntúa de 0 a 100 frente a sus requisitos. Si alcanza o supera el mínimo del proyecto se acepta automáticamente; por debajo, se rechaza con el motivo. Este veredicto es del servidor y se conserva.'],
        ['Su revisión', 'Una persona puede aceptar o devolver cualquier entrega con un motivo, y esa decisión queda sellada en el registro con la huella del fichero. Una entrega no puede aceptarse antes de validarse; devolverla antes sigue siendo posible.'],
        ['El registro', 'Cada recepción y decisión se guarda en orden, con quién la hizo y cuándo. Expórtelo en cualquier momento desde la pestaña del proyecto, como ZIP (JSON y CSV) o JSON.'],
      ],
    },
    api: {
      title: 'API y webhooks',
      desc: 'Entregas, veredictos y eventos para sus propias herramientas.',
      sections: [
        ['Entregas', 'La lista de entregas devuelve, para cada una, el estado del fichero, el veredicto automático (`auto`) y la revisión de una persona (`review`) como campos separados. `verdict` sigue siendo el valor efectivo para integraciones anteriores. El contrato completo se describe en OpenAPI.'],
        ['Webhooks', 'Elija los eventos (recibida, validada, aceptada, devuelta) y una dirección https. Cada llamada se firma con HMAC-SHA256 sobre la marca de tiempo y el cuerpo; el secreto se muestra una sola vez. Las direcciones de redes privadas se rechazan.'],
        ['Carpetas vigiladas', 'Una carpeta de SharePoint o Drive puede entregar en nombre de un proveedor. Se procesan varios ficheros a la vez, y el informe se escribe junto a cada modelo. Un fichero que falló por la red se reintenta en la siguiente comprobación.'],
        ['Límites', 'Las páginas públicas permiten 60 peticiones por minuto por dirección, y la API con sesión iniciada permite 600 por minuto por usuario. Por encima, la respuesta es un 429 con `Retry-After: 60`.'],
      ],
    },
    security: {
      title: 'Seguridad y sus datos',
      desc: 'Cómo se mantienen separados los datos de cada empresa y cómo sacarlos todos.',
      sections: [
        ['Cada empresa por separado', 'Cada consulta se filtra por empresa, y la propia base de datos también lo impone (seguridad a nivel de fila): una empresa nunca lee ni cambia los datos de otra, ni siquiera pidiendo un id conocido.'],
        ['Roles', 'Propietarios y administradores gestionan personas, enlaces de proveedores, webhooks y el borrado de proyectos. Los editores revisan entregas, los revisores comentan y los lectores consultan. Un proveedor solo ve sus propias entregas.'],
        ['Registro de auditoría', 'Invitar o revocar a un proveedor, decisiones, enlaces de cliente, webhooks, automatizaciones, roles, el logotipo, exportaciones y borrados dejan cada uno una línea con quién lo hizo y cuándo.'],
        ['Sacar los datos', 'Desde la pestaña del proyecto, exporte todo (entregas con ambos veredictos, el registro y las incidencias) o borre el proyecto. Borrar exige escribir el nombre del proyecto, elimina también los ficheros y deja solo una línea en el registro de auditoría.'],
      ],
    },
    files: {
      title: 'Archivos: los archivos del proyecto en un solo sitio',
      desc: 'Suba archivos, carpetas y ZIP, ordénelos en carpetas, fije lo importante y pase un archivo a un compañero.',
      sections: [
        ['Añadir archivos', 'Abra Archivos y use Subir archivos, Subir carpeta, o arrastre archivos, carpetas o un ZIP sobre la lista. Un ZIP se descomprime en una carpeta con el mismo nombre, en este dispositivo. Un ZIP dañado o protegido con contraseña no se puede descomprimir; el resto de archivos se añade igualmente. Un ZIP que ya está en la lista se abre y se descomprime con Descomprimir aquí.'],
        ['Carpetas', 'Nueva carpeta crea una donde esté; la ruta sobre la lista le lleva hacia arriba. Arrastre elementos sobre una carpeta o sobre un tramo de la ruta para moverlos, o selecciónelos y use Mover. Color e icono da a una carpeta un color y un icono para encontrarla de un vistazo.'],
        ['Fijar, marcar y estado', 'Fijar arriba mantiene un archivo o una carpeta por encima del resto. Marcar como importante señala un archivo, y el filtro Importante muestra solo esos. Seleccione archivos y use Cambiar estado para marcarlos como WIP, Compartido, Publicado o Archivado, como en ISO 19650. La búsqueda, los filtros de tipo y responsable y Ordenar por ayudan a encontrar un archivo en una lista larga.'],
        ['Pasar un archivo a alguien', 'Asignar abre un formulario corto: la persona, un comentario con lo que debe hacer y una fecha límite opcional. Esa persona lo ve en Asignados a mí, con su comentario, y lo cierra con Marcar como hecho. Seleccione varios archivos para asignarlos de una vez.'],
      ],
    },
    workflows: {
      title: 'Flujos guiados y plantillas de cliente',
      desc: 'Trabajos habituales paso a paso, y una plantilla por cliente creada a partir de su IDS, su EIR en PDF o su Excel.',
      sections: [
        ['Empezar un flujo', 'Abra Flujos de trabajo. En Empezar un flujo, elija un trabajo habitual, como recibir la entrega de un subcontratista o preparar un registro de requisitos del pliego, y pulse Iniciar. La barra muestra cuántos pasos están hechos, y Siguiente abre la herramienta adecuada para el paso siguiente.'],
        ['Pasos que se marcan solos', 'Los pasos con Se marca solo se marcan cuando hace el trabajo en las herramientas gratuitas de este navegador, por ejemplo al guardar un control de calidad o registrar una decisión. Cualquier paso se puede marcar también a mano. Guardar como mi plantilla conserva los mismos pasos con su propio nombre; Detener este flujo lo elimina.'],
        ['Una plantilla por cliente', 'En la pestaña Plantillas de cliente, elija Nueva plantilla de cliente, escriba el cliente y un nombre, y añada lo que le dio el cliente: un IDS, un EIR en PDF o una lista de requisitos en Excel o CSV. También puede partir de una plantilla anterior. Proponer lee los archivos en este navegador y sugiere los requisitos, las comprobaciones del control de calidad, una lista y los pasos del flujo; revíselos y pulse Guardar plantilla.'],
        ['Empezar un proyecto con ella', 'Empezar un proyecto carga los requisitos y las comprobaciones en el registro de /delivery/, inicia el flujo y crea la lista del proyecto. Si ya hay un registro en este navegador, se sustituye: expórtelo antes si lo necesita.'],
        ['Copiar entre clientes', 'Duplicar para otro cliente copia todo con un nombre de cliente nuevo. Copiar pone la plantilla en el portapapeles como texto; en otro navegador o espacio de trabajo, Pegar una plantilla la añade. Comparar y pegar muestra lo que solo está en una plantilla o es distinto, y permite añadir lo que falta o sustituir partes enteras.'],
      ],
    },
    checklists: {
      title: 'Listas y objetivos',
      desc: 'Listas de tareas y metas medibles, para usted, el equipo o un proyecto.',
      sections: [
        ['Crear una lista', 'Abra Flujos de trabajo, luego la pestaña Listas y objetivos, y elija Nueva lista. Póngale nombre y elija con quién se comparte: Solo yo, El equipo o Un proyecto. Añada elementos con responsable y fecha límite, y márquelos al terminarlos.'],
        ['Fijar un objetivo', 'Nuevo objetivo pide un nombre, una cifra meta, una unidad (por ejemplo modelos o requisitos), con quién se comparte y una fecha límite opcional. Actualice el valor actual según avance; la barra muestra cuánto falta para la meta.'],
        ['Su propia lista en el resumen', 'Mi lista, en el resumen, reúne los elementos abiertos que son suyos: sus listas personales y los elementos compartidos que tiene asignados. Los vencidos salen primero, y puede marcarlos allí mismo.'],
        ['Filtrar', 'Mostrar reduce la pestaña a una sola lista, para que una lista de proyecto no se pierda entre las personales.'],
      ],
    },
    team: {
      title: 'Roles y permisos del equipo',
      desc: 'Quién está en el espacio de trabajo, qué puede hacer cada rol y excepciones para un proyecto.',
      sections: [
        ['Invitar personas', 'Abra Team y pulse Invitar personas. Pegue una o varias direcciones de correo, separadas por comas o saltos de línea, y elija un rol. Un rol ocupa una plaza de pago solo si sube, publica, cambia el estándar o gestiona personas; revisores, clientes y subcontratistas son gratis.'],
        ['Roles en palabras sencillas', 'La pestaña Roles lista plantillas listas: propietario, BIM manager, coordinador BIM, modelador, revisor, cliente y subcontratista, cada una con una frase sobre para qué sirve. Las plantillas no cambian; use Duplicar para modificar una, o Crear un rol y parta de una plantilla. Para cada área (proyectos, archivos, calidad, entregas, equipo, facturación) elija si el rol puede ver, editar o aprobar, y lea el resumen de lo que la persona podrá y no podrá hacer.'],
        ['Excepciones para un proyecto', 'En la pestaña Personas, la columna Proyectos abre los proyectos de esa persona. Dele otro rol en un proyecto u ocúltele un proyecto. Quién puede hacer qué muestra, para un proyecto, el rol que tiene allí cada persona con las excepciones aplicadas.'],
        ['Cambios en bloque', 'Seleccione varias personas para cambiarles el rol a la vez o quitarlas. El espacio de trabajo siempre conserva al menos un propietario, y se rechaza un cambio que necesite más plazas de pago de las que tiene.'],
      ],
    },
    search: {
      title: 'Búsqueda, favoritos y recientes',
      desc: 'Encuentre cualquier sección, proyecto, archivo o persona con un atajo, y tenga a mano lo que más usa.',
      sections: [
        ['Abrir la búsqueda', 'Pulse `Ctrl+K` (o `Cmd+K` en un Mac) en cualquier lugar del espacio de trabajo, o use el botón de búsqueda de la cabecera. Escriba parte de un nombre: se buscan a la vez secciones, proyectos, archivos, personas, funciones y visitas guiadas.'],
        ['Con el teclado', 'Las flechas arriba y abajo recorren los resultados, Intro abre el resaltado y Esc cierra el cuadro. Sin nada escrito, el cuadro muestra sus favoritos y sus páginas recientes.'],
        ['Favoritos', 'Marque con la estrella una sección, un proyecto o un archivo para fijarlo. Los favoritos aparecen en la barra lateral en un ordenador y en el resumen; pulsar de nuevo la estrella lo quita.'],
        ['Recientes y más usados', 'Las páginas que abre aparecen en Recientes, y lo que más abre aparece en Más usados cuando lleva un tiempo usando el espacio de trabajo. Ambos se guardan en este navegador.'],
      ],
    },
    brand: {
      title: 'Su marca en los informes',
      desc: 'Su logotipo, nombre de empresa, color y pie en los informes y enlaces que comparte.',
      sections: [
        ['Dónde se configura', 'Abra Ajustes y busque Tu marca en el visor y el informe. Escriba el nombre de la empresa, suba un logotipo (PNG, SVG o JPG, hasta 512 KB), elija un color de acento y escriba una línea de pie, como su dirección o un aviso. La vista previa de al lado muestra cómo quedará; pulse Guardar.'],
        ['Dónde aparece', 'Se configura una vez: el informe de validación y el certificado, el informe del control de calidad, la matriz de cumplimiento, las incidencias BCF y los enlaces compartidos del visor la llevan. Los enlaces compartidos muestran una barra "Compartido por" con su nombre y su color.'],
        ['Colores legibles', 'Si el texto sobre su color sería difícil de leer, la pantalla lo avisa; elija uno más oscuro o más claro. Sin color vuelve al predeterminado.'],
        ['Planes', 'La marca forma parte del plan Proyecto. En otros planes los informes se imprimen sin marca. Quitar marca la elimina de todas partes.'],
      ],
    },
    delivery: {
      title: 'Entregas y QA y el registro de requisitos del pliego',
      desc: 'Compruebe los modelos antes de que le lleguen y guarde cada requisito del pliego con su origen y su evidencia.',
      sections: [
        ['El resumen', 'Entregas y QA, en el espacio de trabajo, muestra para este navegador cuántos requisitos tiene el registro, cuántos se cumplen y cuántos no, cuántos propuestos esperan revisión y cuántas políticas de control hay guardadas. Desde ahí se abre el control de entregas, el registro, la demo del control de calidad o la comparación de revisiones.'],
        ['Empezar el registro', 'En /delivery/, en Registro de requisitos, elija Empezar un registro. Añada requisitos a mano o tráigalos: Leer PDF del pliego convierte las frases que obligan (deberá, debe) en requisitos propuestos con página y cita; Importar Excel/CSV lee la columna titulada Requisito o Descripción; Importar IDS convierte cada especificación en un requisito comprobado por esa regla. Todo se lee en este navegador.'],
        ['Revisar lo propuesto', 'Los requisitos importados llegan como propuestos. Acepte, edite o descarte cada uno, o pulse Aceptar todos. Solo cuentan los aceptados. Cada uno conserva su documento de origen, página, cláusula, responsable, fecha límite y cómo se verifica.'],
        ['Usarlo e informar', 'Usar en el paquete convierte los requisitos comprobables en el IDS, la puntuación mínima y el control de calidad del paquete. Los estados salen solo de la evidencia: las comprobaciones que se hicieron sobre los archivos indicados. Exporte la matriz de cumplimiento a Excel o imprímala en PDF, y envíe al proveedor una incidencia BCF por cada requisito no cumplido. Exportar registro guarda todo el registro en un archivo.'],
      ],
    },
    integrations: {
      title: 'Registro de auditoría y webhooks',
      desc: 'Quién hizo qué y cuándo, y eventos enviados a su chat o a sus automatizaciones.',
      sections: [
        ['El registro de auditoría', 'Abra Control de calidad y baje hasta Registro de auditoría. Cada línea dice qué pasó, quién lo hizo y cuándo. Filtre por evento y use Exportar CSV para abrirlo en una hoja de cálculo.'],
        ['Añadir un webhook', 'Abra Integraciones y busque Añadir un webhook. Pegue la dirección de un webhook entrante de Slack o Teams para recibir mensajes en el chat, o cualquier otra dirección https (por ejemplo n8n, Zapier, Make o Power Automate) para recibir JSON firmado. Marque los eventos y pulse Añadir webhook. Solo se aceptan direcciones https públicas.'],
        ['Los eventos', 'Puede elegir `delivery.received`, `delivery.accepted`, `delivery.rejected`, `validation.completed`, `score.dropped`, `issue.created`, `issue.closed`, `link.opened` y `automation.fired`. La lista Eventos de webhook indica cuándo se envía cada uno.'],
        ['Comprobar la firma', 'El secreto de firma se muestra una sola vez, al añadir el webhook: guárdelo junto al receptor. Cada petición va firmada con HMAC-SHA256 en la cabecera `X-Signature`, y una llamada fallida se reintenta durante unos dos días. Quitar detiene un webhook al instante.'],
      ],
    },
  },
}
