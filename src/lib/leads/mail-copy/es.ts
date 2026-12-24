import type { LangPack } from './types'

// Español. Las imágenes están en public/blog/images/.
const es: LangPack = {
  frame: {
    reply: 'Dale a responder. Me llega a mí y contesto.',
    sign: 'Joel',
    place: 'Escrito de noche, como casi todo este producto.',
    why: 'Recibes esto porque dejaste tu email en ifcvieweronline.eu. No hay newsletter: vuelvo a escribirte solo cuando lo que pediste esté listo.',
    whyAccount: 'Recibes esto porque tienes cuenta en ifcvieweronline.eu. Escribo poco, y solo sobre lo que usas.',
    unsub: 'Darse de baja',
  },
  copy: {
    delivery_control: {
      subject: 'El modelo que llega mal el viernes',
      pre: 'Un enlace que lo evita, gratis, hoy.',
      open: [
        'Conoces el momento.',
        'Viernes por la tarde, llega el modelo de la subcontrata y lo primero que abres está mal: nombre de archivo incorrecto, sin clasificación, la mitad de las propiedades vacías.',
        'Ahora el problema es tuyo, y la semana se ha ido.',
        'Hice el control de entregas justo por eso. Y la parte que lo arregla ya es gratis.',
      ],
      stepsTitle: 'Lo que yo haría hoy:',
      steps: [
        { lead: 'Escribe el paquete una vez.', text: 'Tu IDS si lo tienes, un Health Score mínimo y el nombre de archivo ISO 19650.', link: { label: 'Prepararlo', path: '/delivery' } },
        { lead: 'Manda un enlace.', text: 'Copia el enlace para subcontratistas y envíalo con su próxima entrega. Solo uno, para probar.' },
        { lead: 'Que comprueben ellos primero.', text: 'Prueban su IFC en su propio navegador y te mandan el informe antes de que el modelo te llegue.' },
      ],
      image: { file: 'delivery-control-report-verified.jpg', alt: 'Informe de entrega comprobado contra un paquete de requisitos', caption: 'Lo que te devuelve la subcontrata. Captura real, no una maqueta.' },
      close: [
        'La revisión se hace en su ordenador y no sube el modelo, así que no hay conversación con informática.',
        'Lo que aún no existe es la parte alojada: un enlace de recepción para todas las entregas, historial por proyecto y aviso cuando llega una versión nueva. Está en acceso anticipado y no se vende. Te escribo una vez cuando abra.',
      ],
      ps: 'P.D. ¿Qué entregas te siguen llegando mal, y de quién? Estoy decidiendo qué construir después con las respuestas.',
    },
    clash: {
      subject: 'Empieza por la planta que más duele',
      pre: 'Cómo leo yo un informe de colisiones, y la prueba gratis.',
      open: [
        'La primera vez que pasé colisiones a un modelo real de hotel, salieron cientos.',
        'Cientos suena a desastre. Casi nunca lo es.',
        'La mayoría son el mismo error repetido en una planta entre las mismas dos disciplinas. Lo corriges una vez y desaparece un bloque entero.',
        'Preguntaste por la detección de colisiones. La comprobación ya funciona en tu navegador, con tus propios modelos.',
      ],
      stepsTitle: 'Pruébalo así:',
      steps: [
        { lead: 'Carga dos disciplinas.', text: 'Estructura e instalaciones es la pareja clásica.', link: { label: 'Abrir el visor', path: '/' } },
        { lead: 'Sin complicarte.', text: 'Abre Colisiones, deja Dura con la tolerancia por defecto y agrupa por planta.' },
        { lead: 'Ve donde duele.', text: 'Empieza por la planta con más colisiones y, dentro, por la pareja de disciplinas que se repite.' },
      ],
      image: { file: 'clash-groups-by-storey.jpg', alt: 'Colisiones agrupadas por planta', caption: 'Colisiones agrupadas por planta en un modelo de hotel. Es la vista desde la que empiezo.' },
      close: [
        'La ejecución gratuita enseña 20 colisiones completas y el total real del resto, así sabes el tamaño del problema antes de verlo entero. No se sube nada.',
        'La lista completa, las ejecuciones guardadas y la exportación BCF son de Pro. Pro está en acceso anticipado y no se vende. Te escribo una vez cuando abra.',
      ],
      ps: 'P.D. ¿Qué estás federando y de qué herramientas salen los modelos? Revit y Tekla se portan muy distinto aquí.',
    },
    streaming: {
      subject: 'Tu modelo pesaba demasiado. Culpa mía.',
      pre: 'Tres cosas que lo abren hoy, y lo que estoy construyendo.',
      open: [
        'Tu archivo no se abrió, y eso es culpa mía, no tuya.',
        'Una pestaña del navegador tiene una memoria fija. Un IFC de 400 MB pide más de lo que muchos portátiles le dan.',
        'Estoy construyendo el streaming para que eso deje de importar. No está listo, así que te cuento lo que abre hoy la mayoría de modelos pesados.',
      ],
      stepsTitle: 'Tres ajustes, dos minutos:',
      steps: [
        { lead: 'Rendimiento, no Calidad.', text: 'La oclusión ambiental y los bordes gastan memoria que necesita el modelo.', link: { label: 'Abrir el visor', path: '/' } },
        { lead: 'Oculta lo que no uses.', text: 'Espacios, mobiliario, anotaciones. O exporta dividido por disciplina o planta.' },
        { lead: 'Sáltate el 3D.', text: 'Si lo que necesitas son los datos, «Validar sin 3D» te da el Health Score y todas las incidencias sin cargar geometría.' },
      ],
      image: { file: 'ifc-model-checker-missing-material-selected.jpg', alt: 'Validar un IFC en el navegador sin subirlo', caption: 'Todo corre en tu ordenador. Esa es la razón, y también el límite.' },
      close: [
        'La mayoría de cargas que fallan son archivos de más de 300 MB. Para esos, cierra otras pestañas y usa un navegador de escritorio.',
        'El streaming convierte el modelo una vez y lo envía por partes, así un archivo de varios cientos de MB se abre en un portátil normal. Está en acceso anticipado y no se vende. Te escribo una vez cuando abra.',
      ],
      ps: 'P.D. ¿Cuánto pesa el archivo y de qué herramienta sale? Si me lo dices, pruebo ese caso primero.',
    },
    report_19: {
      subject: 'Una puntuación no es una nota',
      pre: 'Cómo leer el Health Score y los tres arreglos que hacer primero.',
      open: [
        'La gente abre su primer informe, ve un 62 sobre 100 y se siente juzgada.',
        'No lo hagas. El número es un resumen. Lo útil está debajo: qué reglas fallan y en cuántos elementos.',
        'Preguntaste por el informe de conformidad. Lo que más ayuda ya es gratis.',
      ],
      stepsTitle: 'Hazlo una vez, hoy:',
      steps: [
        { lead: 'Pásalo.', text: 'Abre tu IFC y deja que el validador termine.', link: { label: 'Validar un modelo', path: '/' } },
        { lead: 'Ordena por elementos afectados.', text: 'No por gravedad. La regla que toca 800 elementos importa más que la que toca 3.' },
        { lead: 'Corrige las tres primeras.', text: 'En la herramienta de origen, cada regla explica cómo. Los nombres vacíos o duplicados se arreglan de una vez con «Corregir». Exporta y vuelve a pasarlo.' },
      ],
      image: { file: 'ifc-model-checker-health-score-issue-in-3d.jpg', alt: 'Health Score con una incidencia marcada en el modelo', caption: 'Pulsas una incidencia y se ilumina en el modelo. Captura real.' },
      close: [
        'La puntuación sale de 45 reglas que corren en tu navegador. La revisión no sube el archivo.',
        'El informe de pago añade un documento firmado para el cliente, la comprobación contra tus propios requisitos e historial por entrega. Está en acceso anticipado y no se vende. Te escribo una vez cuando abra.',
      ],
      ps: 'P.D. ¿Para quién revisas modelos: un cliente, un BEP, tu propio control de calidad? Cambia qué reglas importan.',
    },
    project_plan: {
      subject: 'Cómo fluye una entrega, de principio a fin',
      pre: 'Tres pasos que puedes probar hoy, y los números del plan.',
      open: [
        'Preguntaste por el plan Proyecto, así que me salto el discurso y te enseño el flujo.',
        'Tres pasos. Los tres funcionan hoy, gratis. Júzgalo antes de que abra.',
      ],
      stepsTitle: 'El flujo:',
      steps: [
        { lead: 'Un paquete por entrega.', text: 'IDS, Health Score mínimo y regla de nombre de archivo.', link: { label: 'Abrir la demo', path: '/delivery' } },
        { lead: 'Un enlace por subcontrata.', text: 'Comprueban su IFC en su navegador antes de enviarlo.' },
        { lead: 'Tú decides.', text: 'El informe llega con el modelo y en cada incidencia aceptas, devuelves o dispensas.' },
      ],
      image: { file: 'delivery-control-receiver-summary.jpg', alt: 'Tabla resumen con cuatro archivos IFC, su Health Score, los resultados de IDS y nombre de archivo, y los botones de aceptar o rechazar', caption: 'Cuatro envíos contra un mismo paquete: uno lo cumple, dos fallan el IDS y uno falla el nombre de archivo.' },
      close: [
        'El plan añade el proyecto alojado: enlace compartido, historial de versiones y 5 puestos, a {{price.project.monthly}} al mes ({{price.project.perMonthYearly}} al mes en anual). Los 10 primeros clientes tienen un 30 % de descuento durante 12 meses.',
        'Está en acceso anticipado y no se vende. Te escribo una vez cuando abra, con esas condiciones.',
      ],
      ps: 'P.D. ¿Cuántas subcontratas te mandan modelos en un proyecto normal? Ese número decide si te compensa.',
    },
    pro: {
      subject: 'Antes de pagarme nada',
      pre: 'Lo que ya funciona gratis, y lo que añade Pro.',
      open: [
        'Preguntaste por Pro. Los pagos aún no están abiertos y, sinceramente, de momento lo prefiero así.',
        'Prefiero que uses la parte gratis hasta que te moleste que falte algo. Ahí Pro tiene sentido.',
      ],
      stepsTitle: 'Lo que puedes hacer hoy, gratis:',
      steps: [
        { lead: 'Abre y federa.', text: 'Mide, secciona y carga varios modelos a la vez.', link: { label: 'Abrir el visor', path: '/' } },
        { lead: 'Compruébalo.', text: 'Health Score y tus propias reglas IDS.' },
        { lead: 'Entrégalo.', text: 'Exporta el informe de entrega, o las incidencias en BCF para tu herramienta de coordinación.' },
      ],
      image: { file: 'clash-detection-coordination-report.jpg', alt: 'Informe de coordinación exportado desde el visor', caption: 'Un informe de coordinación, exportado en un clic.' },
      close: [
        'Todo corre en tu navegador. Tus archivos no se suben salvo que tú lo elijas.',
        'Pro está en acceso anticipado y no se vende. Te escribo una vez cuando abra, con las condiciones de fundador.',
      ],
      ps: 'P.D. ¿Qué haría que pagaras por esto mañana? Con una frase me basta.',
    },
    welcome: {
      subject: 'Ya estás dentro. Esto es lo que recuerda.',
      pre: 'Qué hace hoy tu cuenta, sin adornos, y por dónde empezar.',
      open: [
        'Gracias por entrar y reservar Pro. Eres de los primeros, y lo digo literalmente.',
        'Déjame ser claro con lo que hace hoy la cuenta, porque casi ningún correo de este tipo lo es.',
        'Guarda lo que tú decides guardar: perfiles de reglas y certificados. Y ahora cada proyecto tiene su historial de Health Score en tu cuenta, así que te sigue a cualquier dispositivo. El historial guarda solo las puntuaciones; tus archivos no se suben salvo que tú lo elijas.',
      ],
      photo: { file: 'joel-kibune.jpg', caption: 'Kibune, Kioto, enero de 2025. Hay subidas que mejor despacio.' },
      stepsTitle: 'Por dónde empezaría yo:',
      steps: [
        { lead: 'Saca tu punto de partida.', text: 'Abre un modelo, deja que el validador termine y apunta el Health Score.', link: { label: 'Validar un modelo', path: '/' } },
        { lead: 'Escribe tus reglas una vez.', text: 'Un paquete (IDS, puntuación mínima, nombre de archivo) para tu próxima entrega.', link: { label: 'Definir el paquete', path: '/delivery' } },
        { lead: 'O lo miramos juntos.', text: '15 minutos, tu modelo real, mi pantalla.', link: { label: 'Reservar una llamada', path: '/call' } },
      ],
      image: { file: 'ifc-model-checker-open-ifc-file-health-score.jpg', alt: 'Un IFC abierto en el visor con su Health Score', caption: 'Tu primera puntuación no es buena ni mala. Es la línea desde la que mejoras.' },
      close: [
        'Todo lo anterior corre en tu navegador. Tus archivos no se suben salvo que tú lo elijas.',
        'Pro queda reservado para ti; los pagos no están abiertos. Te escribo una vez cuando lo estén, con las condiciones de fundador. Nada más hasta entonces.',
      ],
      ps: 'P.D. ¿Para qué revisas modelos? Respóndeme con una línea y te digo qué configuraría yo primero.',
    },
    other: {
      subject: 'Recibido. Una cosa para probar.',
      pre: 'Mientras lo que pediste no está listo.',
      open: [
        'Recibido, gracias por dejar tu email.',
        'Lo que pediste aún no está listo. En vez de hacerte esperar con nada, te cuento lo que ya funciona, gratis.',
      ],
      stepsTitle: 'Dos minutos:',
      steps: [
        { lead: 'Abre tu IFC.', text: 'El tamaño que aguante tu portátil.', link: { label: 'Abrir el visor', path: '/' } },
        { lead: 'Lee la lista, no el número.', text: 'Qué reglas fallan y en cuántos elementos.' },
        { lead: 'Llévatelo.', text: 'Exporta el informe o las incidencias en BCF.' },
      ],
      image: { file: 'ifc-validation-errors-list-fix-guide.jpg', alt: 'Lista de incidencias de un IFC con cómo corregir cada una', caption: 'Cada incidencia viene con cómo corregirla en tu herramienta.' },
      close: [
        'Todo corre en tu navegador. Tus archivos no se suben salvo que tú lo elijas.',
        'Te escribo una vez cuando lo que pediste esté listo.',
      ],
      ps: 'P.D. ¿Qué querías hacer con tu modelo? La respuesta sincera me ayuda más de lo que crees.',
    },
    signin_welcome: {
      subject: 'Tu cuenta, y lo que guarda',
      pre: 'Qué se guarda hoy, sin adornos, y tres primeros pasos.',
      open: [
        'Gracias por entrar. Soy Joel, quien construye esto.',
        'Déjame ser claro con lo que hace hoy la cuenta.',
        'Guarda el historial de Health Score de cada proyecto, y ese historial te sigue a cualquier dispositivo. También perfiles de reglas y certificados.',
        'El historial guarda solo las puntuaciones; tus archivos no se suben salvo que tú lo elijas. Los modelos se siguen abriendo en tu navegador.',
      ],
      stepsTitle: 'Por dónde empezaría yo:',
      steps: [
        { lead: 'Saca tu punto de partida.', text: 'Abre un modelo, deja que el validador termine y apunta el Health Score.', link: { label: 'Validar un modelo', path: '/' } },
        { lead: 'Guarda un perfil de reglas.', text: 'Quédate con las reglas que le importan a tu cliente y la próxima revisión empieza desde ahí.' },
        { lead: 'Revisa una entrega antes de que llegue.', text: 'Un paquete (IDS, puntuación mínima, nombre de archivo) para tu próxima entrega.', link: { label: 'Definir el paquete', path: '/delivery' } },
      ],
      image: { file: 'screens/proof/certificate-crop.jpg', alt: 'Informe de calidad verificable de un modelo IFC', caption: 'El certificado de una revisión. Una de las cosas que guarda tu cuenta.' },
      close: [
        'Todo lo anterior es gratis y corre en tu navegador.',
        'Abre el mismo proyecto en otro ordenador y tus puntuaciones anteriores estarán ahí. Nada que configurar.',
      ],
      ps: 'P.D. ¿Qué te hizo entrar hoy? Con una línea basta, y me dice qué construir después.',
    },
    first_upload: {
      subject: 'Tu primera puntuación, y qué hacer ahora',
      pre: 'Cómo leer el Health Score en dos minutos y los tres arreglos que hacer primero.',
      open: [
        'Acabas de validar tu primer modelo aquí. Gracias por probarlo con un archivo real.',
        'El número de arriba es un resumen, no una nota. Sale de 45 reglas que han corrido sobre tu modelo, en tu navegador.',
        'Lo útil está debajo: qué reglas fallan y en cuántos elementos.',
      ],
      stepsTitle: 'Dos minutos, hoy:',
      steps: [
        { lead: 'Ordena por elementos afectados.', text: 'No por gravedad. La regla que toca 800 elementos importa más que la que toca 3.' },
        { lead: 'Pulsa una incidencia.', text: 'Se ilumina en el modelo y ves dónde vive el problema.' },
        { lead: 'Corrige las tres primeras.', text: 'En la herramienta de origen; cada regla explica cómo. Luego exporta y vuelve a pasarlo.', link: { label: 'Validar de nuevo', path: '/' } },
      ],
      image: { file: 'ifc-model-checker-health-score-issue-in-3d.jpg', alt: 'Health Score con una incidencia marcada en el modelo', caption: 'Pulsas una incidencia y se ilumina en el modelo. Captura real.' },
      close: [
        'Pásalo otra vez tras los arreglos y compara las dos puntuaciones. Esa diferencia es lo que puedes enseñar a un cliente.',
        'La revisión no sube el archivo, y la segunda pasada tampoco lo hará.',
      ],
      ps: 'P.D. ¿Qué regla falló en más elementos? Dímelo y te cuento cómo la corregiría yo en tu herramienta.',
    },
    performance_tips: {
      subject: '¿Modelo pesado? Tres ajustes que ayudan',
      pre: 'Lo que abre hoy la mayoría de IFC grandes en el navegador.',
      open: [
        'Tu modelo parecía ir con dificultad. Es el navegador quedándose sin memoria, no algo que hayas hecho mal.',
        'Una pestaña tiene una memoria fija, y un IFC grande pide mucha.',
        'Esto es lo que abre hoy la mayoría de modelos pesados.',
      ],
      stepsTitle: 'Tres ajustes, dos minutos:',
      steps: [
        { lead: 'Rendimiento, no Calidad.', text: 'La oclusión ambiental y los bordes gastan memoria que necesita el modelo.', link: { label: 'Abrir el visor', path: '/' } },
        { lead: 'Oculta categorías enteras.', text: 'Espacios, mobiliario, anotaciones. Lo oculto deja de costarte.' },
        { lead: 'Sáltate el 3D.', text: 'Si lo que necesitas son los datos, «Validar sin 3D» te da el Health Score y todas las incidencias sin cargar geometría.' },
      ],
      image: { file: 'ifc-model-checker-missing-material-selected.jpg', alt: 'Validar un IFC en el navegador sin subirlo', caption: 'Todo corre en tu ordenador. Esa es la razón, y también el límite.' },
      close: [
        'La mayoría de cargas que fallan son archivos de más de 300 MB. Para esos, cierra otras pestañas, usa un navegador de escritorio o exporta el modelo dividido por disciplina o planta.',
        'Estoy construyendo una forma de abrir archivos de varios cientos de MB en un portátil normal. No está lista, y no la venderé antes de que lo esté.',
      ],
      ps: 'P.D. ¿Cuánto pesaba el archivo y de qué herramienta sale? Pruebo primero los casos reales.',
    },
    error_tips: {
      subject: '¿Muchos errores? Empieza por el mayor',
      pre: 'Ordena por elementos afectados, sigue la guía de tu herramienta y arregla los nombres de una vez.',
      open: [
        'Tu última revisión mostró una lista larga de incidencias. Parece peor de lo que es.',
        'Una lista larga suele ser un puñado de reglas repetidas en muchos elementos. Corriges la regla una vez en la herramienta de origen y desaparecen cientos de líneas.',
      ],
      stepsTitle: 'En este orden:',
      steps: [
        { lead: 'Ordena por elementos afectados.', text: 'Las tres primeras reglas son donde tu tiempo rinde.', link: { label: 'Abrir el validador', path: '/' } },
        { lead: 'Sigue la guía de tu herramienta.', text: 'Cada regla explica el arreglo para la herramienta de la que sale el modelo: Revit, Archicad, Tekla y otras.' },
        { lead: '«Corregir» para los nombres.', text: 'Los nombres vacíos o duplicados se arreglan de una vez, sin tocar el modelo de origen.' },
      ],
      image: { file: 'ifc-validation-errors-how-to-fix-per-tool.jpg', alt: 'Incidencia de validación IFC con el arreglo para cada herramienta', caption: 'El arreglo, escrito para la herramienta de la que sale el modelo.' },
      close: [
        'Después exporta otra vez y pasa la revisión, para ver qué se ha movido.',
        'Todo corre en tu navegador. La revisión no sube el archivo.',
      ],
      ps: 'P.D. ¿Qué regla tenía más elementos? Respóndeme con su nombre y tu herramienta, y la miro.',
    },
    checkout_abandoned: {
      subject: 'Te paraste en el pago. Está bien.',
      pre: 'Sin presión. Lo que tendrías y una línea abierta para dudas.',
      open: [
        'Empezaste a pagar y te paraste. Aquí no hay cuenta atrás ni truco de descuento.',
        'Prefiero saber por qué. Quizá el precio, quizá una duda sobre lo que incluye, quizá simplemente hoy no. Todas son buenas respuestas.',
      ],
      stepsTitle: 'Por si te ayuda a decidir:',
      steps: [
        { lead: 'Mira qué incluye.', text: 'La página de precios dice qué está listo y qué sigue marcado como próximo.', link: { label: 'Ver los planes', path: '@pricing' } },
        { lead: 'Quédate con lo gratis.', text: 'Visor, Health Score, IDS y BCF siguen gratis, con plan o sin él.' },
        { lead: 'Pregúntame.', text: 'Responde con la duda. Contesto yo.' },
      ],
      image: { file: 'delivery-control-report-html.jpg', alt: 'Informe de entrega generado en el visor', caption: 'Un informe de entrega de la versión que funciona. Los planes de pago parten de aquí.' },
      close: [
        'No se ha cobrado nada.',
        'Es el único correo sobre esto. No voy a perseguirte.',
      ],
      ps: 'P.D. ¿Qué te frenó? Con una palabra basta: precio, duda o momento.',
    },
    purchase_receipt: {
      subject: 'Gracias. Esto es lo que se desbloquea.',
      pre: 'Qué añade tu plan, cómo pedir factura y cómo encontrarme.',
      open: [
        'Gracias. Pagas por una herramienta que hace una sola persona, casi siempre de noche, y no me lo tomo a la ligera.',
        'Te cuento qué cambia desde hoy y cómo conseguir el papeleo.',
      ],
      stepsTitle: 'Tres cosas que saber:',
      steps: [
        { lead: 'Qué se desbloquea.', text: 'Tu plan aparece en tu cuenta. Lo marcado como acceso anticipado ya funciona; lo marcado como próximo llega según se construye.', link: { label: 'Abrir el visor', path: '/' } },
        { lead: 'Tu factura.', text: 'Responde con el nombre de tu empresa, la dirección y el NIF, y te la envío.' },
        { lead: 'Si algo no funciona.', text: 'Respóndeme y cuéntamelo. Lo que has pagado se arregla primero.' },
      ],
      image: { file: 'ifc-validation-report-export-formats.jpg', alt: 'Formatos de exportación de informes en el visor', caption: 'Informes que puedes entregar. Captura real.' },
      close: [
        'Lo gratis sigue gratis. Tu plan suma; no quita nada.',
        'Si algún día quieres cancelar, responde a este correo. Sin formularios.',
      ],
      ps: 'P.D. ¿Qué te hizo decidirte a pagar? Tu respuesta decide lo próximo que construyo.',
    },
    payments_open: {
      subject: 'Los planes de pago ya están abiertos',
      pre: 'Los precios, las condiciones de fundador y nada que tengas que hacer.',
      open: [
        'Hace un tiempo me pediste que te escribiera cuando abrieran los planes de pago. Ya están abiertos.',
        'Este es el único correo que te prometí. No viene ninguna secuencia detrás.',
      ],
      stepsTitle: 'Lo que hay:',
      steps: [
        { lead: 'Pro, {{price.pro.monthly}} al mes.', text: 'Para una persona. O {{price.pro.yearly}} al año, que son {{price.pro.perMonthYearly}} al mes.' },
        { lead: 'Proyecto, {{price.project.monthly}} al mes.', text: 'Para toda tu empresa: todos los proyectos y 5 puestos incluidos, subcontratas gratis. {{price.project.perMonthYearly}} al mes en anual.' },
        { lead: 'Condiciones de fundador.', text: 'Los 10 primeros clientes de Proyecto u Organización tienen un 30 % de descuento durante 12 meses.', link: { label: 'Ver los planes', path: '@pricing' } },
      ],
      image: { file: 'delivery-control-receiver-summary.jpg', alt: 'Tabla resumen con cuatro archivos IFC, su Health Score, los resultados de IDS y nombre de archivo, y los botones de aceptar o rechazar', caption: 'Cuatro envíos contra un mismo paquete: uno lo cumple, dos fallan el IDS y uno falla el nombre de archivo.' },
      close: [
        'El visor, el Health Score, IDS y BCF siguen gratis. Nada pasa detrás de un muro de pago.',
        'Si nada de esto te encaja, ignora este correo. No volveré a escribirte sobre ello.',
      ],
      ps: 'P.D. Si estás dudando, ¿qué es lo único que falta? Respóndeme y cuéntamelo.',
    },
  },
}

export default es
