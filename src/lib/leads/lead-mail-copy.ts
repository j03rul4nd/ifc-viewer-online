/**
 * Copy and renderer for the lead mails (waitlist confirmation per interest,
 * and the welcome a signed-in user gets when they reserve Pro).
 *
 * Voice: a personal letter from Joel, not a newsletter. Short lines, a small
 * true story, one thing worth doing today, one real capture of the product
 * with a caption, the honest status and a P.S. that asks for a reply.
 * Visual: a quiet masthead (wordmark + rule), a framed product capture with
 * an italic caption, a signature block. No tracking pixel, no buttons that
 * look like ads. Works in Gmail/Outlook and follows the reader's dark mode.
 * es + en; other languages fall back to en.
 */

export type MailInterest = 'delivery_control' | 'clash' | 'streaming' | 'report_19' | 'project_plan' | 'pro' | 'other'
/** `welcome` = signed-in user who reserved Pro (source `checkout_disabled:*`). */
export type MailKind = MailInterest | 'welcome'
type Lang2 = 'es' | 'en'

interface Step { lead: string; text: string; link?: { label: string; path: string } }
interface Copy {
  subject: string
  pre: string
  /** Opening lines, one idea per paragraph. */
  open: string[]
  stepsTitle: string
  steps: Step[]
  image: { file: string; alt: string; caption: string }
  /** Optional personal photo shown after the opening (served from /email/). */
  photo?: { file: string; caption: string }
  /** After the picture: why it matters, then the honest status. */
  close: string[]
  ps: string
}

const FRAME: Record<Lang2, { reply: string; sign: string; place: string; why: string; unsub: string }> = {
  en: {
    reply: 'Just hit reply. It comes to me, and I answer.',
    sign: 'Joel',
    place: 'Written at night, like most of this product.',
    why: 'You get this because you left your email on ifcvieweronline.eu. No newsletter: I write again only when what you asked for is ready.',
    unsub: 'Unsubscribe',
  },
  es: {
    reply: 'Dale a responder. Me llega a mí y contesto.',
    sign: 'Joel',
    place: 'Escrito de noche, como casi todo este producto.',
    why: 'Recibes esto porque dejaste tu email en ifcvieweronline.eu. No hay newsletter: vuelvo a escribirte solo cuando lo que pediste esté listo.',
    unsub: 'Darse de baja',
  },
}

const IMG = (f: string) => `/blog/images/${f}`

const COPY: Record<MailKind, Record<Lang2, Copy>> = {
  delivery_control: {
    en: {
      subject: 'The model that arrives wrong on Friday',
      pre: 'One link that stops it, free, today.',
      open: [
        'You know the moment.',
        'Friday afternoon, the subcontractor\'s model lands, and the first thing you open is broken: wrong file name, no classification, half the properties empty.',
        'Now it is your problem, and the week is gone.',
        'I built delivery control because of exactly that. And the part that fixes it is already free.',
      ],
      stepsTitle: 'What I would do today:',
      steps: [
        { lead: 'Write the package once.', text: 'Your IDS if you have one, a minimum Health Score and the ISO 19650 file name.', link: { label: 'Set it up', path: '/delivery' } },
        { lead: 'Send one link.', text: 'Copy the subcontractor link and send it with their next delivery. Just one, to try.' },
        { lead: 'Let them check first.', text: 'They test their IFC in their own browser and send you the report before the model reaches you.' },
      ],
      image: { file: 'delivery-control-report-verified.jpg', alt: 'Delivery report checked against a requirements package', caption: 'What the subcontractor sends you back. Real capture, not a mock-up.' },
      close: [
        'The model never leaves their computer. Nobody uploads anything, so there is no IT conversation to have.',
        'What is not built yet is the hosted side: one reception link for every delivery, history per project, a notice when a new version arrives. That is in early access and not on sale. I will write once when it opens.',
      ],
      ps: 'P.S. Which deliveries keep arriving wrong, and from whom? I am deciding what to build next from the answers.',
    },
    es: {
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
        'El modelo no sale de su ordenador. Nadie sube nada, así que no hay conversación con informática.',
        'Lo que aún no existe es la parte alojada: un enlace de recepción para todas las entregas, historial por proyecto y aviso cuando llega una versión nueva. Está en acceso anticipado y no se vende. Te escribo una vez cuando abra.',
      ],
      ps: 'P.D. ¿Qué entregas te siguen llegando mal, y de quién? Estoy decidiendo qué construir después con las respuestas.',
    },
  },
  clash: {
    en: {
      subject: 'Start with the storey that hurts most',
      pre: 'How I read a clash run, and the free check.',
      open: [
        'The first time I ran a clash check on a real hotel model, it found hundreds of clashes.',
        'Hundreds sounds like a disaster. It almost never is.',
        'Most of them are the same mistake, repeated on one storey between the same two disciplines. Fix that once and a whole block disappears.',
        'You asked about clash detection. The check already runs in your browser, on your own models.',
      ],
      stepsTitle: 'Try it like this:',
      steps: [
        { lead: 'Load two disciplines.', text: 'Structure and MEP is the classic pair.', link: { label: 'Open the viewer', path: '/' } },
        { lead: 'Keep it simple.', text: 'Open Clash, leave Hard with the default tolerance, group by storey.' },
        { lead: 'Go where it hurts.', text: 'Start with the storey with the most clashes, and inside it the discipline pair that repeats.' },
      ],
      image: { file: 'live-clash-hotel-vela-groups.jpg', alt: 'Clash results grouped by storey and discipline pair', caption: 'Clashes grouped by storey on a hotel model. This is the view I start from.' },
      close: [
        'The free run shows 20 clashes in full and the real total for the rest, so you know the size of the problem before you see all of it. Nothing is uploaded.',
        'The full list, saved runs and BCF export are Pro. Pro is in early access and not on sale. I will write once when it opens.',
      ],
      ps: 'P.S. What are you federating, and which tools do the models come from? Revit and Tekla behave very differently here.',
    },
    es: {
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
      image: { file: 'live-clash-hotel-vela-groups.jpg', alt: 'Colisiones agrupadas por planta y pareja de disciplinas', caption: 'Colisiones agrupadas por planta en un modelo de hotel. Es la vista desde la que empiezo.' },
      close: [
        'La ejecución gratuita enseña 20 colisiones completas y el total real del resto, así sabes el tamaño del problema antes de verlo entero. No se sube nada.',
        'La lista completa, las ejecuciones guardadas y la exportación BCF son de Pro. Pro está en acceso anticipado y no se vende. Te escribo una vez cuando abra.',
      ],
      ps: 'P.D. ¿Qué estás federando y de qué herramientas salen los modelos? Revit y Tekla se portan muy distinto aquí.',
    },
  },
  streaming: {
    en: {
      subject: 'Your model was too heavy. My fault.',
      pre: 'Three things that open it today, and what I am building.',
      open: [
        'Your file did not open, and that is on me, not on you.',
        'A browser tab gets a fixed amount of memory. A 400 MB IFC asks for more than many laptops will give it.',
        'I am building streaming so that stops mattering. It is not ready, so here is what gets most heavy models open today.',
      ],
      stepsTitle: 'Three settings, two minutes:',
      steps: [
        { lead: 'Performance, not Quality.', text: 'Ambient occlusion and edges cost memory the model needs.', link: { label: 'Open the viewer', path: '/' } },
        { lead: 'Hide what you do not need.', text: 'Spaces, furniture, annotations. Or export split by discipline or storey.' },
        { lead: 'Skip the 3D.', text: 'If you need the data, "Validate without 3D" gives you the Health Score and every issue without loading geometry.' },
      ],
      image: { file: 'validate-ifc-locally-no-upload-1600x900.jpg', alt: 'Validating an IFC in the browser without uploading it', caption: 'Everything runs on your machine. That is the reason, and the limit.' },
      close: [
        'Most failed loads we see are files over 300 MB. For those, close other tabs and use a desktop browser.',
        'Streaming converts the model once and sends it in pieces, so a file of several hundred MB opens on a normal laptop. It is in early access and not on sale. I will write once when it opens.',
      ],
      ps: 'P.S. How big is the file, and which tool exports it? If you tell me, I will test that case first.',
    },
    es: {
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
      image: { file: 'validate-ifc-locally-no-upload-1600x900.jpg', alt: 'Validar un IFC en el navegador sin subirlo', caption: 'Todo corre en tu ordenador. Esa es la razón, y también el límite.' },
      close: [
        'La mayoría de cargas que fallan son archivos de más de 300 MB. Para esos, cierra otras pestañas y usa un navegador de escritorio.',
        'El streaming convierte el modelo una vez y lo envía por partes, así un archivo de varios cientos de MB se abre en un portátil normal. Está en acceso anticipado y no se vende. Te escribo una vez cuando abra.',
      ],
      ps: 'P.D. ¿Cuánto pesa el archivo y de qué herramienta sale? Si me lo dices, pruebo ese caso primero.',
    },
  },
  report_19: {
    en: {
      subject: 'A score is not a grade',
      pre: 'How to read the Health Score, and the three fixes to make first.',
      open: [
        'People open their first report, see 62 out of 100, and feel judged.',
        'Do not. The number is a summary. The useful part is underneath it: which rules fail, and on how many elements.',
        'You asked about the compliance report. The part that helps most is already free.',
      ],
      stepsTitle: 'Do this once, today:',
      steps: [
        { lead: 'Run it.', text: 'Open your IFC and let the validator finish.', link: { label: 'Validate a model', path: '/' } },
        { lead: 'Sort by elements affected.', text: 'Not by severity. The rule that touches 800 elements matters more than the one that touches 3.' },
        { lead: 'Fix the top three.', text: 'In the authoring tool, each rule says how. Empty or duplicate names go in one click with "Fix all". Export and run it again.' },
      ],
      image: { file: 'ifc-model-checker-health-score-issue-in-3d.jpg', alt: 'Health Score with an issue highlighted on the model', caption: 'Click an issue and it lights up on the model. Real capture.' },
      close: [
        'The score comes from 44 rules that run in your browser. The file is never uploaded.',
        'The paid report adds a signed document for the client, checks against your own requirement set and a history per delivery. It is in early access and not on sale. I will write once when it opens.',
      ],
      ps: 'P.S. Who are you checking models for: a client, a BEP, your own QA? It changes which rules matter.',
    },
    es: {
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
        'La puntuación sale de 44 reglas que corren en tu navegador. El archivo no se sube nunca.',
        'El informe de pago añade un documento firmado para el cliente, la comprobación contra tus propios requisitos e historial por entrega. Está en acceso anticipado y no se vende. Te escribo una vez cuando abra.',
      ],
      ps: 'P.D. ¿Para quién revisas modelos: un cliente, un BEP, tu propio control de calidad? Cambia qué reglas importan.',
    },
  },
  project_plan: {
    en: {
      subject: 'How one delivery flows, start to end',
      pre: 'Three steps you can try today, and the numbers of the plan.',
      open: [
        'You asked about the Project plan, so I will skip the pitch and show you the flow.',
        'Three steps. The first three work today, free. Judge it before it opens.',
      ],
      stepsTitle: 'The flow:',
      steps: [
        { lead: 'One package per delivery.', text: 'IDS, minimum Health Score and file name rule.', link: { label: 'Open the demo', path: '/delivery' } },
        { lead: 'One link per subcontractor.', text: 'They check their IFC in their browser before sending it.' },
        { lead: 'You decide.', text: 'The report arrives with the model, and you accept, return or waive each issue.' },
      ],
      image: { file: 'live-reception-demo-flow.jpg', alt: 'Delivery reception flow from package to decision', caption: 'The whole flow on one screen. Captured from the working build.' },
      close: [
        'The plan adds the hosted project: a shared link, version history and 5 seats, at 149 € a month (119 € a month on the annual plan). The first 10 customers get 30 % off for 12 months.',
        'It is in early access and not on sale. I will write once when it opens, with those terms.',
      ],
      ps: 'P.S. How many subcontractors send you models on a typical project? That number decides if this is worth it for you.',
    },
    es: {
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
      image: { file: 'live-reception-demo-flow.jpg', alt: 'Flujo de recepción de entregas, del paquete a la decisión', caption: 'Todo el flujo en una pantalla. Capturado de la versión que funciona.' },
      close: [
        'El plan añade el proyecto alojado: enlace compartido, historial de versiones y 5 puestos, a 149 € al mes (119 € al mes en anual). Los 10 primeros clientes tienen un 30 % de descuento durante 12 meses.',
        'Está en acceso anticipado y no se vende. Te escribo una vez cuando abra, con esas condiciones.',
      ],
      ps: 'P.D. ¿Cuántas subcontratas te mandan modelos en un proyecto normal? Ese número decide si te compensa.',
    },
  },
  pro: {
    en: {
      subject: 'Before you pay me anything',
      pre: 'What already works free, and what Pro adds.',
      open: [
        'You asked about Pro. Payments are not open yet, and honestly I prefer it that way for now.',
        'I would rather you use the free part until it annoys you that something is missing. Then Pro makes sense.',
      ],
      stepsTitle: 'What you can do today, free:',
      steps: [
        { lead: 'Open and federate.', text: 'Measure, section and load several models at once.', link: { label: 'Open the viewer', path: '/' } },
        { lead: 'Check it.', text: 'Health Score and your own IDS rules.' },
        { lead: 'Hand it over.', text: 'Export the delivery report, or the issues as BCF for your coordination tool.' },
      ],
      image: { file: 'clash-detection-coordination-report.jpg', alt: 'Coordination report exported from the viewer', caption: 'A coordination report, exported in one click.' },
      close: [
        'All of it runs in your browser. Your files are never uploaded.',
        'Pro is in early access and not on sale. I will write once when it opens, with the founder terms.',
      ],
      ps: 'P.S. What would make you pay for this tomorrow? One sentence is enough.',
    },
    es: {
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
        'Todo corre en tu navegador. Tus archivos no se suben nunca.',
        'Pro está en acceso anticipado y no se vende. Te escribo una vez cuando abra, con las condiciones de fundador.',
      ],
      ps: 'P.D. ¿Qué haría que pagaras por esto mañana? Con una frase me basta.',
    },
  },
  welcome: {
    en: {
      subject: 'You are in. Here is what it remembers.',
      pre: 'What your account does today, honestly, and where to start.',
      open: [
        'Thanks for signing in and reserving Pro. You are one of the first, and I mean that literally.',
        'Let me be straight about what the account does today, because most welcome emails are not.',
        'It keeps what you choose to keep: rule profiles and certificates. The validation history of your projects stays on this computer for now. Sync between devices is built, but not switched on yet.',
      ],
      photo: { file: 'joel-kibune.jpg', caption: 'Kibune, Kyoto, January 2025. Some climbs are better done slowly.' },
      stepsTitle: 'Where I would start:',
      steps: [
        { lead: 'Get your baseline.', text: 'Open a model, let the validator finish and note the Health Score.', link: { label: 'Validate a model', path: '/' } },
        { lead: 'Write your rules once.', text: 'A package (IDS, minimum score, file name) for your next delivery.', link: { label: 'Set the package', path: '/delivery' } },
        { lead: 'Or let us look together.', text: '15 minutes, your real model, my screen.', link: { label: 'Book a call', path: '/call' } },
      ],
      image: { file: 'ifc-model-checker-open-ifc-file-health-score.jpg', alt: 'An IFC open in the viewer with its Health Score', caption: 'Your first score is not good or bad. It is the line you improve from.' },
      close: [
        'Everything above runs in your browser. Your files are never uploaded.',
        'Pro is reserved for you; payments are not open. I will write once when they are, with the founder terms. Nothing else until then.',
      ],
      ps: 'P.S. What do you check models for? Reply with one line and I will tell you what I would set up first.',
    },
    es: {
      subject: 'Ya estás dentro. Esto es lo que recuerda.',
      pre: 'Qué hace hoy tu cuenta, sin adornos, y por dónde empezar.',
      open: [
        'Gracias por entrar y reservar Pro. Eres de los primeros, y lo digo literalmente.',
        'Déjame ser claro con lo que hace hoy la cuenta, porque casi ningún correo de este tipo lo es.',
        'Guarda lo que tú decides guardar: perfiles de reglas y certificados. El historial de validaciones de tus proyectos se queda de momento en este equipo. La sincronización entre dispositivos está hecha, pero aún no está activada.',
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
        'Todo lo anterior corre en tu navegador. Tus archivos no se suben nunca.',
        'Pro queda reservado para ti; los pagos no están abiertos. Te escribo una vez cuando lo estén, con las condiciones de fundador. Nada más hasta entonces.',
      ],
      ps: 'P.D. ¿Para qué revisas modelos? Respóndeme con una línea y te digo qué configuraría yo primero.',
    },
  },
  other: {
    en: {
      subject: 'Got your email. One thing to try.',
      pre: 'While what you asked for is not ready.',
      open: [
        'Got it, thanks for leaving your email.',
        'What you asked for is not ready yet. Rather than make you wait with nothing, here is what already works, free.',
      ],
      stepsTitle: 'Two minutes:',
      steps: [
        { lead: 'Open your IFC.', text: 'Any size your laptop can handle.', link: { label: 'Open the viewer', path: '/' } },
        { lead: 'Read the list, not the number.', text: 'Which rules fail, and on how many elements.' },
        { lead: 'Take it with you.', text: 'Export the report, or the issues as BCF.' },
      ],
      image: { file: 'ifc-validation-errors-list-fix-guide.jpg', alt: 'List of IFC validation issues with how to fix each one', caption: 'Every issue comes with how to fix it in your authoring tool.' },
      close: [
        'All of it runs in your browser. Your files are never uploaded.',
        'I will write once when what you asked for is ready.',
      ],
      ps: 'P.S. What were you hoping to do with your model? The honest answer helps me more than you think.',
    },
    es: {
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
        'Todo corre en tu navegador. Tus archivos no se suben nunca.',
        'Te escribo una vez cuando lo que pediste esté listo.',
      ],
      ps: 'P.D. ¿Qué querías hacer con tu modelo? La respuesta sincera me ayuda más de lo que crees.',
    },
  },
}

export interface RenderedMail { subject: string; preheader: string; html: string; text: string }

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!))

/** `scheme` only forces colours for previews; sent mail uses 'auto' (follows the reader). */
export function renderLeadMail(
  kind: MailKind,
  locale: string,
  o: { base: string; unsubscribeUrl: string; scheme?: 'auto' | 'light' | 'dark' },
): RenderedMail {
  const lang: Lang2 = locale === 'es' ? 'es' : 'en'
  const c = COPY[kind][lang]
  const f = FRAME[lang]
  const url = (path: string) => {
    const u = new URL(path, o.base)
    u.searchParams.set('utm_source', 'email')
    u.searchParams.set('utm_medium', 'lead')
    u.searchParams.set('utm_campaign', kind)
    return u.toString()
  }
  const img = new URL(IMG(c.image.file), o.base).toString()
  const dark = o.scheme === 'dark'
  const fg = dark ? '#e8e6e1' : '#1b1b19' // theme-allow-color: email client
  const bg = dark ? '#151514' : '#ffffff' // theme-allow-color: email client
  const muted = dark ? '#9b9890' : '#6b6a65' // theme-allow-color: email client
  const rule = dark ? '#2e2d2a' : '#e7e5df' // theme-allow-color: email client
  const link = dark ? '#7cc4c4' : '#00696a' // theme-allow-color: email client
  const frBg = dark ? '#1d1c1a' : '#faf9f6' // theme-allow-color: email client
  const DARK_CSS = '@media (prefers-color-scheme: dark){body,.w{background:#151514!important}.t{color:#e8e6e1!important}.m{color:#9b9890!important}.l{color:#7cc4c4!important}.r{border-color:#2e2d2a!important}.fr{border-color:#2e2d2a!important;background:#1d1c1a!important}}' // theme-allow-color: email client
  const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"
  const P = `margin:0 0 18px;font-size:17px;line-height:1.65;color:${fg}`
  const A = `color:${link};text-decoration:underline`
  const steps = c.steps.map((s) =>
    `<li class="t" style="margin:0 0 12px;font-size:17px;line-height:1.6;color:${fg}"><strong>${esc(s.lead)}</strong> ${esc(s.text)}${s.link ? ` <a class="l" href="${esc(url(s.link.path))}" style="${A}">${esc(s.link.label)}&nbsp;&rarr;</a>` : ''}</li>`,
  ).join('')
  const para = (ps: string[]) => ps.map((p) => `<p class="t" style="${P}">${esc(p)}</p>`).join('\n')
  const auto = o.scheme === 'light' || o.scheme === 'dark' ? '' : `
${DARK_CSS}`
  const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(c.subject)}</title><style>${auto}</style></head>
<body style="margin:0;padding:0;background:${bg}">
<div style="display:none;max-height:0;overflow:hidden">${esc(c.pre)}</div>
<table role="presentation" class="w" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${bg}"><tr><td align="center" style="padding:32px 20px">
<div style="max-width:580px;margin:0 auto;text-align:left;font-family:${FONT};color:${fg}">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px"><tr><td style="padding-right:12px;vertical-align:middle"><img src="${esc(new URL('/email/joel-avatar.png', o.base).toString())}" alt="" width="40" height="40" style="display:block;width:40px;height:40px;border-radius:50%;border:0"></td><td style="vertical-align:middle;font-family:${FONT}"><span class="t" style="font-size:15px;font-weight:600;color:${fg}">Joel</span><br><span class="m" style="font-size:13px;color:${muted}">IFC Viewer Online</span></td></tr></table>
${para(c.open)}
${c.photo ? `<img src="${esc(new URL('/email/' + c.photo.file, o.base).toString())}" alt="" width="580" style="display:block;width:100%;max-width:580px;height:auto;border:0;border-radius:4px;margin:6px 0 8px"><p class="m" style="margin:0 0 28px;font-size:13px;line-height:1.5;font-style:italic;color:${muted}">${esc(c.photo.caption)}</p>` : ''}
<p class="t" style="${P};margin-bottom:10px"><strong>${esc(c.stepsTitle)}</strong></p>
<ol class="t" style="margin:0 0 26px;padding-left:22px">${steps}</ol>
<div class="fr" style="border:1px solid ${rule};border-radius:6px;padding:6px;background:${frBg};margin:0 0 8px"><img src="${esc(img)}" alt="${esc(c.image.alt)}" width="566" style="display:block;width:100%;max-width:566px;height:auto;border:0;border-radius:3px"></div>
<p class="m" style="margin:0 0 28px;font-size:13px;line-height:1.5;font-style:italic;color:${muted}">${esc(c.image.caption)}</p>
${para(c.close)}
<p class="t" style="${P};margin-bottom:4px">${esc(f.sign)}</p>
<p class="m" style="margin:0 0 26px;font-size:14px;font-style:italic;color:${muted}">${esc(f.place)}</p>
<div class="r" style="border-top:1px solid ${rule};margin:0 0 22px"></div>
<p class="t" style="${P}">${esc(c.ps)} ${esc(f.reply)}</p>
<p class="m" style="margin:36px 0 0;font-size:12px;line-height:1.55;color:${muted}">${esc(f.why)} <a class="l" href="${esc(o.unsubscribeUrl)}" style="${A}">${esc(f.unsub)}</a></p>
</div></td></tr></table></body></html>`
  const text = [
    ...c.open.flatMap((p) => [p, '']),
    c.stepsTitle,
    ...c.steps.map((s, i) => `${i + 1}. ${s.lead} ${s.text}${s.link ? `\n   ${s.link.label}: ${url(s.link.path)}` : ''}`), '',
    `[${c.image.caption}]`, '',
    ...c.close.flatMap((p) => [p, '']),
    f.sign, f.place, '',
    `${c.ps} ${f.reply}`, '', '--',
    f.why,
    `${f.unsub}: ${o.unsubscribeUrl}`,
  ].join('\n')
  return { subject: c.subject, preheader: c.pre, html, text }
}

export const MAIL_KINDS = Object.keys(COPY) as MailKind[]
