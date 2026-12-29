// ─── Pricing page copy ×10 ────────────────────────────────────────────────────
// `{p}`, `{q}`, `{y}`, `{t}`, `{n}`, `{m}`, `{c}`, `{plan}` are filled by the
// generator with numbers and prices already formatted for the language. Pro, API
// and Enterprise stay in English everywhere (product names); Free, One-off
// report, Project and Organization are translated because they describe the plan.
// Prices and plans follow D-370. Paid plans are early access: anything not built
// yet is labelled "coming" in every language.

import type { PricingLang } from '../../../src/lib/pricing/pricing-paths'
import { fillConversionDeep } from '../../../src/lib/plans/conversion-limits'
import { BUY_ONLINE } from '../buy-online'
import type { GroupId, Plan, Role, RowId, TablePlan } from './pricing-data'

export interface PricingCopy {
  htmlLang: string
  meta: { title: string; description: string }
  nav: { validator: string; sdk: string; blog: string; open: string; theme: string }
  h1: string
  lead: string
  status: string
  pick: {
    legend: string
    roles: Record<Role, string>
    /** One line saying why that plan fits; shown after a role is chosen. */
    why: Record<Plan, string>
    see: string
  }
  plans: {
    h2: string
    sub: string
    show: string
    recommended: string
  }
  names: Record<Plan, string>
  who: Record<TablePlan, string>
  price: {
    free: string
    month: string
    projectMonth: string
    yearly: string
    seats: string
    soon: string
    founder: string
  }
  groups: Record<GroupId, string>
  rows: Record<RowId, { label: string; note?: string; pro?: string; project?: string }>
  included: string
  notIncluded: string
  cta: { free: string; waitlist: string; talk: string }
  reception: {
    h2: string; sub: string; org: string; orgBody: string; body: string
    steps: { b: string; t: string }[]
  }
  more: { h2: string; report: string; reportPrice: string; api: string; apiPrice: string; ent: string; entPrice: string; onPrem: string }
  faq: { h2: string; items: { q: string; a: string }[] }
  dialog: {
    title: string; titleTalk: string; desc: string; email: string; emailPh: string
    role: string; roles: { deliver: string; receive: string; build: string; other: string }
    close: string; join: string; saving: string; ok: string; err: string
  }
  footer: { privacy: string; terms: string; onPrem: string }
}

const en: PricingCopy = {
  "htmlLang": "en",
  "meta": {
    "title": "Pricing — IFC Viewer Online",
    "description": "Free in your browser: IFC viewer, Health Score, IDS, BCF. One-off report and Pro on sale from January 2027; Project, Organization and API as guided pilots."
  },
  "nav": {
    "validator": "Validator",
    "sdk": "SDK",
    "blog": "Blog",
    "open": "Open the viewer",
    "theme": "Switch light or dark"
  },
  "h1": "Free in your browser. Paid when our servers work for you.",
  "lead": "Opening, measuring and checking IFC files stays free for good. Paid plans add a report your client can verify, heavy files opened for you and, on a project, a check on every file you receive.",
  "status": "Paid plans are not on sale yet: they are in early access. Features marked as coming are being built; we write to the waitlist when they open.",
  "pick": {
    "legend": "What do you do with IFC files?",
    "roles": {
      "open": "Open and check a model now and then",
      "once": "Prove one model’s quality to a client",
      "solo": "Deliver models to clients, on my own",
      "receive": "Receive models from subcontractors on a project",
      "build": "Build software on top"
    },
    "why": {
      "free": "Free covers it: viewer, Health Score, IDS and BCF. Your file is not uploaded unless you choose to.",
      "report": "One-off report: one model checked in your browser, with a link your client can open and verify.",
      "pro": "Pro: find the clashes between models, decide which ones matter and export them to BCF, CSV or an HTML report. Heavy files up to {convMax} MB opened for you{soon| · coming}.",
      "project": "Project: subcontractors check against your requirements before sending, and you only open what passes. Guided pilot, with a call.",
      "organization": "Organization: the same delivery control for a team of 25, with company templates. Guided pilot, with a call.",
      "api": "API: the same IFC and IDS checks, called from your platform, priced per check. Guided pilot, with a call. The client SDK stays free.",
      "enterprise": "Enterprise: single sign-on, a DPA and on-premise, on request."
    },
    "see": "See the plan"
  },
  "plans": {
    "h2": "Plans side by side",
    "sub": "From checking a model now and then to controlling every delivery on a project.",
    "show": "Plan",
    "recommended": "Fits what you do"
  },
  "names": {
    "free": "Free",
    "report": "One-off report",
    "pro": "Pro",
    "project": "Project",
    "organization": "Organization",
    "api": "API",
    "enterprise": "Enterprise"
  },
  "who": {
    "free": "Anyone with an IFC",
    "pro": "One person",
    "project": "One company, all its projects"
  },
  "price": {
    "free": "{p}, forever",
    "month": "{p} / month",
    "projectMonth": "{p} a month for your company, all projects included",
    "yearly": "{y} / month billed yearly ({t} a year)",
    "seats": "{n} people included; invitations and roles · coming",
    "soon": "Early access: not on sale yet",
    "founder": "Founding customers: {n}% off the first year on yearly Pro or Project. {t} places, and the offer closes on {date}. After the first year, the normal price applies."
  },
  "groups": {
    "files": "Files and storage",
    "share": "Sharing with your client",
    "quality": "Quality across the team",
    "contract": "Automation and contract"
  },
  "rows": {
    "browser": {
      "label": "Everything in your browser",
      "note": "Viewer, sections, measuring, comparing, Health Score with 45 rules, IDS 1.0, BCF, export, embed SDK. No account and no limits; files are not uploaded unless you choose to. Free forever."
    },
    "storage": {
      "label": "Kept online, in the EU",
      "pro": "Your deliverables for 90 days; 20 GB for your projects · coming",
      "project": "50 GB · coming"
    },
    "checks": {
      "label": "Heavy files opened for you",
      "pro": "Up to {convMax} MB, {convMonth} a month{soon| · coming}. You can try it free today with files up to {freeMax} MB",
      "project": "{projectMonth} a month{soon| · coming}"
    },
    "link": {
      "label": "A link your client can open and verify",
      "pro": "Verifiable certificates with your logo",
      "project": "A link with your requirements: subcontractors check their own file free, with no account, before sending it. Uploading through the link · coming"
    },
    "guests": {
      "label": "Subcontractors",
      "project": "Send for free and never take a seat"
    },
    "ids": {
      "label": "Your requirements, checked on every file you receive (coming)"
    },
    "history": {
      "label": "A record of who sent what, when, and why it was accepted (coming)"
    },
    "seats": {
      "label": "People on your team",
      "pro": "1 person",
      "project": "5 included"
    },
    "dpa": {
      "label": "A data contract for your legal team (on request)"
    }
  },
  "included": "Included",
  "notIncluded": "Not included",
  "cta": {
    "free": "Open the viewer",
    "waitlist": "Join the waitlist",
    "talk": "Ask for a guided pilot",
  },
  "reception": {
    "h2": "For larger teams",
    "sub": "Contractors, developers and owners with more than five people receiving models.",
    "org": "From {p} / month",
    "orgBody": "25 seats, for all your projects. Company IDS templates, roles and portfolio reports · coming.",
    "body": "Stop receiving models you have to send back. Your subcontractors check their files free against your requirements before sending; you only receive what complies. The same flow as Project, for a larger team.",
    "steps": [
      {
        "b": "Publish your requirements",
        "t": "as an IDS per project, with a link or QR for tenders and contracts."
      },
      {
        "b": "Subcontractors check for free",
        "t": "in their browser and fix before sending."
      },
      {
        "b": "A delivery link",
        "t": "checks each file again and accepts or rejects it with BCF issues (coming)."
      },
      {
        "b": "A record per supplier:",
        "t": "deliveries, accepted first time, score trend (coming)."
      },
      {
        "b": "A shareable report",
        "t": "for every delivery, kept for your records (coming)."
      }
    ]
  },
  "more": {
    "h2": "Pay once, build on top, or go enterprise",
    "report": "One model checked in your browser. The report and a verifiable link are kept for {n} months; the original IFC is never stored. No subscription.",
    "reportPrice": "{p} per model · 5 for {q}",
    "api": "IFC and IDS validation by API for platforms, CDEs and automations, with a spending cap. Guided pilot, with a call. The client-side SDK stays free.",
    "apiPrice": "{p} / month, {n} checks included, then {c} per check",
    "ent": "Single sign-on, a data processing agreement, an SLA and an on-premise option with no internet access. On request.",
    "entPrice": "From {p} / year",
    "onPrem": "On-premise validator"
  },
  "faq": {
    "h2": "Questions",
    "items": [
      {
        "q": "Which plan is right for me?",
        "a": "If you open and check models, Free. If you need to prove one model to a client, a one-off report. If you send models to clients regularly, Pro. If you receive models from subcontractors, Project: one price for your company, with all its projects. For more than five people, Organization."
      },
      {
        "q": "Will the free viewer stay free?",
        "a": "Yes. Everything that runs in your browser stays free, with no limits: viewer, measuring, sections, comparing, Health Score, 45 rules, IDS 1.0, BCF, export and the SDK. Paid plans only add what needs our servers or works across a team."
      },
      {
        "q": "Can I pay today?",
        "a": "Not yet. The one-off report and Pro go on sale in January 2027; Project, Organization and API start as guided pilots, with a call. Leave your email and we write once, when your plan opens. Features marked as coming are not available yet."
      },
      {
        "q": "What is kept on paid plans?",
        "a": "Only what you deliver: the report, the fixed file and the link, on servers in the EU. The original IFC of a report is never stored. On the free plan your browser opens the file, and it is not uploaded unless you choose to."
      },
      {
        "q": "Do my subcontractors pay?",
        "a": "No. Subcontractors check their files against your requirements free, in their browser, and never take a seat. Project is paid by whoever receives the deliveries."
      },
      {
        "q": "Does the price include VAT?",
        "a": "Yes. The price you see is the price you pay. The invoice shows the VAT apart, and a company in another EU country with a valid VAT number pays the price without VAT."
      },
      {
        "q": "Can I get my money back?",
        "a": "Yes. Write to us within 30 days of your first payment and we return all of it. You do not have to give a reason."
      },
      {
        "q": "What happens to my work if I cancel?",
        "a": "You keep the plan until the end of the time you have paid. After that you have 90 days to see and download what you had online; then we delete it, and we tell you before. What lives in your browser stays there."
      }
    ]
  },
  "dialog": {
    "title": "Join the {plan} waitlist",
    "titleTalk": "Talk to us about {plan}",
    "desc": "We write once, when this plan opens. No newsletter.",
    "email": "Work email",
    "emailPh": "you@company.com",
    "role": "You mostly",
    "roles": {
      "deliver": "Deliver models to clients",
      "receive": "Receive models from suppliers",
      "build": "Build software on top",
      "other": "Other"
    },
    "close": "Close",
    "join": "Join",
    "saving": "Saving…",
    "ok": "You're on the list. We'll write once, when it opens.",
    "err": "Could not save it. Try again in a moment."
  },
  "footer": {
    "privacy": "Privacy",
    "terms": "Terms",
    "onPrem": "On-premise"
  }
}

const es: PricingCopy = {
  "htmlLang": "es",
  "meta": {
    "title": "Precios — IFC Viewer Online",
    "description": "Gratis en tu navegador: visor IFC, Health Score, IDS y BCF. Informe y Pro desde enero de 2027; Proyecto, Organización y API como pilotos guiados."
  },
  "nav": {
    "validator": "Validador",
    "sdk": "SDK",
    "blog": "Blog",
    "open": "Abrir el visor",
    "theme": "Cambiar a claro u oscuro"
  },
  "h1": "Gratis en tu navegador. De pago cuando trabajan nuestros servidores.",
  "lead": "Abrir, medir y revisar archivos IFC sigue siendo gratis para siempre. Los planes de pago añaden un informe que tu cliente puede verificar, archivos pesados abiertos por ti y, en un proyecto, una comprobación de cada archivo que recibes.",
  "status": "Los planes de pago aún no están a la venta: están en acceso anticipado. Lo marcado como «próximamente» se está construyendo; escribimos a la lista de espera cuando abra.",
  "pick": {
    "legend": "¿Qué haces con los IFC?",
    "roles": {
      "open": "Abro y reviso algún modelo de vez en cuando",
      "once": "Demuestro a un cliente la calidad de un modelo",
      "solo": "Entrego modelos a clientes, por mi cuenta",
      "receive": "Recibo modelos de subcontratas en una obra",
      "build": "Desarrollo software encima"
    },
    "why": {
      "free": "Te basta el gratuito: visor, Health Score, IDS y BCF. Tu archivo no se sube salvo que tú lo elijas.",
      "report": "Informe puntual: un modelo revisado en tu navegador, con un enlace que tu cliente puede abrir y verificar.",
      "pro": "Pro: encuentra las colisiones entre modelos, decide cuáles importan y expórtalas a BCF, CSV o un informe HTML. Archivos pesados de hasta {convMax} MB abiertos por ti{soon| · próximamente}.",
      "project": "Proyecto: las subcontratas comprueban con tus requisitos antes de enviar y tú solo abres lo que pasa. Piloto guiado, con una llamada.",
      "organization": "Organización: el mismo control de entregas para un equipo de 25, con plantillas de empresa. Piloto guiado, con una llamada.",
      "api": "API: las mismas comprobaciones IFC e IDS, llamadas desde tu plataforma, con precio por comprobación. Piloto guiado, con una llamada. El SDK de cliente sigue gratis.",
      "enterprise": "Enterprise: inicio de sesión único, DPA e instalación en tus servidores, bajo demanda."
    },
    "see": "Ver el plan"
  },
  "plans": {
    "h2": "Planes, uno al lado del otro",
    "sub": "Desde revisar un modelo de vez en cuando hasta controlar cada entrega de una obra.",
    "show": "Plan",
    "recommended": "Encaja con lo que haces"
  },
  "names": {
    "free": "Gratis",
    "report": "Informe puntual",
    "pro": "Pro",
    "project": "Proyecto",
    "organization": "Organización",
    "api": "API",
    "enterprise": "Enterprise"
  },
  "who": {
    "free": "Cualquiera con un IFC",
    "pro": "Una persona",
    "project": "Una empresa, todos sus proyectos"
  },
  "price": {
    "free": "{p}, para siempre",
    "month": "{p} / mes",
    "projectMonth": "{p} al mes para tu empresa, con todos tus proyectos",
    "yearly": "{y} / mes con pago anual ({t} al año)",
    "seats": "{n} personas incluidas; invitaciones y roles · próximamente",
    "soon": "Acceso anticipado: aún no está a la venta",
    "founder": "Clientes fundadores: un {n} % de descuento el primer año en Pro o Proyecto con pago anual. {t} plazas, y la oferta se cierra el {date}. Después del primer año se aplica el precio normal."
  },
  "groups": {
    "files": "Archivos y almacenamiento",
    "share": "Compartir con tu cliente",
    "quality": "Calidad en todo el equipo",
    "contract": "Automatización y contrato"
  },
  "rows": {
    "browser": {
      "label": "Todo en tu navegador",
      "note": "Visor, secciones, medición, comparación, Health Score con 45 reglas, IDS 1.0, BCF, exportación y SDK para incrustar. Sin cuenta y sin límites; los archivos no se suben salvo que tú lo elijas. Gratis para siempre."
    },
    "storage": {
      "label": "Guardado en línea, en la UE",
      "pro": "Tus entregables durante 90 días; 20 GB para tus proyectos · próximamente",
      "project": "50 GB · próximamente"
    },
    "checks": {
      "label": "Archivos pesados abiertos por ti",
      "pro": "Hasta {convMax} MB, {convMonth} al mes{soon| · próximamente}. Hoy puedes probarlo gratis con archivos de hasta {freeMax} MB",
      "project": "{projectMonth} al mes{soon| · próximamente}"
    },
    "link": {
      "label": "Un enlace que tu cliente puede abrir y verificar",
      "pro": "Certificados verificables con tu logo",
      "project": "Un enlace con tus requisitos: la subcontrata comprueba gratis su archivo, sin cuenta, antes de enviártelo. Subirlo por el enlace · próximamente"
    },
    "guests": {
      "label": "Subcontratas",
      "project": "Envían gratis y nunca ocupan un puesto"
    },
    "ids": {
      "label": "Tus requisitos, comprobados en cada archivo que recibes (próximamente)"
    },
    "history": {
      "label": "Un registro de quién envió qué, cuándo y por qué se aceptó (próximamente)"
    },
    "seats": {
      "label": "Personas de tu equipo",
      "pro": "1 persona",
      "project": "5 incluidos"
    },
    "dpa": {
      "label": "Un contrato de datos para tu equipo legal (bajo petición)"
    }
  },
  "included": "Incluido",
  "notIncluded": "No incluido",
  "cta": {
    "free": "Abrir el visor",
    "waitlist": "Apuntarme a la lista",
    "talk": "Pedir un piloto guiado",
  },
  "reception": {
    "h2": "Para equipos más grandes",
    "sub": "Constructoras, promotoras y propiedades con más de cinco personas recibiendo modelos.",
    "org": "Desde {p} / mes",
    "orgBody": "25 usuarios, para todas tus obras. Plantillas IDS de empresa, roles e informes de cartera · próximamente.",
    "body": "Deja de recibir modelos que tienes que devolver. Tus subcontratas comprueban gratis sus archivos contra tus requisitos antes de enviarlos; solo recibes lo que cumple. El mismo flujo que Proyecto, para un equipo más grande.",
    "steps": [
      {
        "b": "Publica tus requisitos",
        "t": "como un IDS por proyecto, con enlace o QR para licitaciones y contratos."
      },
      {
        "b": "Las subcontratas comprueban gratis",
        "t": "en su navegador y corrigen antes de enviar."
      },
      {
        "b": "Un enlace de entrega",
        "t": "vuelve a comprobar cada archivo y lo acepta o rechaza con incidencias BCF (próximamente)."
      },
      {
        "b": "Un historial por proveedor:",
        "t": "entregas, aceptadas a la primera, evolución de la puntuación (próximamente)."
      },
      {
        "b": "Un informe compartible",
        "t": "de cada entrega, guardado como registro (próximamente)."
      }
    ]
  },
  "more": {
    "h2": "Pago puntual, integración o enterprise",
    "report": "Un modelo revisado en tu navegador. El informe y un enlace verificable se guardan {n} meses; el IFC original nunca se guarda. Sin suscripción.",
    "reportPrice": "{p} por modelo · 5 por {q}",
    "api": "Validación IFC e IDS por API para plataformas, CDE y automatizaciones, con tope de gasto. Piloto guiado, con una llamada. El SDK de cliente sigue gratis.",
    "apiPrice": "{p} / mes, {n} chequeos incluidos y después {c} por chequeo",
    "ent": "Inicio de sesión único, acuerdo de tratamiento de datos, SLA e instalación en tus servidores sin acceso a internet. Bajo demanda.",
    "entPrice": "Desde {p} / año",
    "onPrem": "Validador en tus servidores"
  },
  "faq": {
    "h2": "Preguntas",
    "items": [
      {
        "q": "¿Qué plan me conviene?",
        "a": "Si abres y revisas modelos, Gratis. Si necesitas demostrar un modelo a un cliente, un informe puntual. Si entregas modelos a clientes con frecuencia, Pro. Si recibes modelos de subcontratas, Proyecto: un precio para tu empresa, con todas sus obras. Si sois más de cinco personas, Organización."
      },
      {
        "q": "¿El visor gratuito seguirá siendo gratis?",
        "a": "Sí. Todo lo que corre en tu navegador sigue gratis y sin límites: visor, medición, secciones, comparación, Health Score, 45 reglas, IDS 1.0, BCF, exportación y el SDK. Los planes de pago solo añaden lo que necesita nuestros servidores o funciona en equipo."
      },
      {
        "q": "¿Puedo pagar hoy?",
        "a": "Todavía no. El informe puntual y Pro salen a la venta en enero de 2027; Proyecto, Organización y API empiezan como pilotos guiados, con una llamada. Deja tu correo y te escribimos una vez, cuando abra tu plan. Lo marcado como próximamente aún no está disponible."
      },
      {
        "q": "¿Qué se guarda en los planes de pago?",
        "a": "Solo lo que entregas: el informe, el archivo corregido y el enlace, en servidores de la UE. El IFC original de un informe nunca se guarda. En el plan gratuito tu navegador abre el archivo, y no se sube salvo que tú lo elijas."
      },
      {
        "q": "¿Pagan mis subcontratas?",
        "a": "No. Las subcontratas comprueban gratis sus archivos contra tus requisitos, en su navegador, y nunca ocupan un usuario. Proyecto lo paga quien recibe las entregas."
      },
      {
        "q": "¿El precio lleva IVA?",
        "a": "Sí. El precio que ves es el que pagas. La factura muestra el IVA aparte, y una empresa de otro país de la UE con número de IVA válido paga el precio sin IVA."
      },
      {
        "q": "¿Puedo recuperar mi dinero?",
        "a": "Sí. Escríbenos en los 30 días siguientes a tu primer pago y te lo devolvemos entero. No tienes que dar ningún motivo."
      },
      {
        "q": "¿Qué pasa con mi trabajo si cancelo?",
        "a": "Mantienes el plan hasta que termine el tiempo pagado. Después tienes 90 días para ver y descargar lo que tenías en línea; luego lo borramos, y te avisamos antes. Lo que está en tu navegador se queda ahí."
      }
    ]
  },
  "dialog": {
    "title": "Lista de espera de {plan}",
    "titleTalk": "Hablemos de {plan}",
    "desc": "Te escribimos una vez, cuando abra este plan. Sin boletines.",
    "email": "Correo de trabajo",
    "emailPh": "tu@empresa.com",
    "role": "Sobre todo",
    "roles": {
      "deliver": "Entrego modelos a clientes",
      "receive": "Recibo modelos de subcontratas",
      "build": "Desarrollo software encima",
      "other": "Otro"
    },
    "close": "Cerrar",
    "join": "Apuntarme",
    "saving": "Guardando…",
    "ok": "Ya estás en la lista. Te escribiremos una vez, cuando abra.",
    "err": "No se ha podido guardar. Inténtalo de nuevo en un momento."
  },
  "footer": {
    "privacy": "Privacidad",
    "terms": "Condiciones",
    "onPrem": "En tus servidores"
  }
}

const de: PricingCopy = {
  "htmlLang": "de",
  "meta": {
    "title": "Preise — IFC Viewer Online",
    "description": "Kostenlos im Browser: IFC-Viewer, Health Score, IDS, BCF. Einzelbericht und Pro ab Januar 2027; Projekt, Organisation und API als Pilotprojekt."
  },
  "nav": {
    "validator": "Validator",
    "sdk": "SDK",
    "blog": "Blog",
    "open": "Viewer öffnen",
    "theme": "Hell oder dunkel"
  },
  "h1": "Kostenlos im Browser. Kostenpflichtig, wenn unsere Server arbeiten.",
  "lead": "IFC-Dateien öffnen, messen und prüfen bleibt dauerhaft kostenlos. Bezahlte Pläne bringen einen Bericht, den Ihr Kunde prüfen kann, schwere Dateien, die wir für Sie öffnen, und im Projekt eine Prüfung jeder Datei, die Sie erhalten.",
  "status": "Die bezahlten Pläne sind noch nicht im Verkauf, sondern im Early Access. Als „demnächst“ markierte Funktionen sind in Entwicklung; wir schreiben der Warteliste, sobald sie verfügbar sind.",
  "pick": {
    "legend": "Was machen Sie mit IFC-Dateien?",
    "roles": {
      "open": "Ab und zu ein Modell öffnen und prüfen",
      "once": "Einem Auftraggeber die Qualität eines Modells belegen",
      "solo": "Modelle an Auftraggeber liefern, allein",
      "receive": "Modelle von Nachunternehmern in einem Projekt erhalten",
      "build": "Software darauf aufbauen"
    },
    "why": {
      "free": "Kostenlos reicht: Viewer, Health Score, IDS und BCF. Ihre Datei wird nur hochgeladen, wenn Sie es wollen.",
      "report": "Einzelbericht: ein Modell, in Ihrem Browser geprüft, mit einem Link, den Ihr Kunde öffnen und verifizieren kann.",
      "pro": "Pro: Kollisionen zwischen Modellen finden, entscheiden, welche zählen, und als BCF, CSV oder HTML-Bericht exportieren. Schwere Dateien bis {convMax} MB, für Sie geöffnet{soon| · demnächst}.",
      "project": "Projekt: Nachunternehmer prüfen vor dem Senden gegen Ihre Anforderungen, und Sie öffnen nur, was besteht. Begleitetes Pilotprojekt, mit einem Gespräch.",
      "organization": "Organisation: dieselbe Lieferkontrolle für ein Team von 25, mit Firmenvorlagen. Begleitetes Pilotprojekt, mit einem Gespräch.",
      "api": "API: dieselben IFC- und IDS-Prüfungen, aus Ihrer Plattform aufgerufen, pro Prüfung bezahlt. Begleitetes Pilotprojekt, mit einem Gespräch. Das Client-SDK bleibt kostenlos.",
      "enterprise": "Enterprise: Single Sign-on, AVV und On-Premise, auf Anfrage."
    },
    "see": "Zum Plan"
  },
  "plans": {
    "h2": "Die Pläne im Vergleich",
    "sub": "Vom gelegentlichen Prüfen eines Modells bis zur Kontrolle jeder Lieferung in einem Projekt.",
    "show": "Plan",
    "recommended": "Passt zu Ihrer Arbeit"
  },
  "names": {
    "free": "Kostenlos",
    "report": "Einzelbericht",
    "pro": "Pro",
    "project": "Projekt",
    "organization": "Organisation",
    "api": "API",
    "enterprise": "Enterprise"
  },
  "who": {
    "free": "Alle mit einer IFC-Datei",
    "pro": "Eine Person",
    "project": "Ein Unternehmen, alle Projekte"
  },
  "price": {
    "free": "{p}, dauerhaft",
    "month": "{p} / Monat",
    "projectMonth": "{p} im Monat für Ihr Unternehmen, alle Projekte inklusive",
    "yearly": "{y} / Monat bei jährlicher Zahlung ({t} pro Jahr)",
    "seats": "{n} Personen inklusive; Einladungen und Rollen · demnächst",
    "soon": "Early Access: noch nicht im Verkauf",
    "founder": "Gründerkunden: {n} % Rabatt im ersten Jahr auf Pro oder Projekt bei jährlicher Zahlung. {t} Plätze; das Angebot endet am {date}. Nach dem ersten Jahr gilt der normale Preis."
  },
  "groups": {
    "files": "Dateien und Speicher",
    "share": "Mit dem Auftraggeber teilen",
    "quality": "Qualität im ganzen Team",
    "contract": "Automatisierung und Vertrag"
  },
  "rows": {
    "browser": {
      "label": "Alles im Browser",
      "note": "Viewer, Schnitte, Messen, Vergleichen, Health Score mit 45 Regeln, IDS 1.0, BCF, Export, Embed-SDK. Ohne Konto und ohne Limits; Dateien werden nur hochgeladen, wenn Sie es wollen. Dauerhaft kostenlos."
    },
    "storage": {
      "label": "Online gespeichert, in der EU",
      "pro": "Ihre Liefergegenstände 90 Tage lang; 20 GB für Ihre Projekte · demnächst",
      "project": "50 GB · demnächst"
    },
    "checks": {
      "label": "Schwere Dateien, für Sie geöffnet",
      "pro": "Bis {convMax} MB, {convMonth} pro Monat{soon| · demnächst}. Heute kostenlos testen mit Dateien bis {freeMax} MB",
      "project": "{projectMonth} pro Monat{soon| · demnächst}"
    },
    "link": {
      "label": "Ein Link, den Ihr Kunde öffnen und verifizieren kann",
      "pro": "Prüfbare Zertifikate mit Ihrem Logo",
      "project": "Ein Link mit Ihren Anforderungen: Nachunternehmer prüfen ihre Datei kostenlos und ohne Konto, bevor sie sie senden. Hochladen über den Link · demnächst"
    },
    "guests": {
      "label": "Nachunternehmer",
      "project": "Senden kostenlos und belegen nie einen Platz"
    },
    "ids": {
      "label": "Ihre Anforderungen, bei jeder erhaltenen Datei geprüft (demnächst)"
    },
    "history": {
      "label": "Ein Protokoll, wer was wann gesendet hat und warum es angenommen wurde (demnächst)"
    },
    "seats": {
      "label": "Personen in Ihrem Team",
      "pro": "1 Person",
      "project": "5 inklusive"
    },
    "dpa": {
      "label": "Ein Datenvertrag für Ihre Rechtsabteilung (auf Anfrage)"
    }
  },
  "included": "Enthalten",
  "notIncluded": "Nicht enthalten",
  "cta": {
    "free": "Viewer öffnen",
    "waitlist": "Auf die Warteliste",
    "talk": "Begleitetes Pilotprojekt anfragen",
  },
  "reception": {
    "h2": "Für größere Teams",
    "sub": "Bauunternehmen, Projektentwickler und Bauherren, bei denen mehr als fünf Personen Modelle erhalten.",
    "org": "Ab {p} / Monat",
    "orgBody": "25 Nutzer, für alle Ihre Projekte. Firmenweite IDS-Vorlagen, Rollen und Portfolio-Berichte · demnächst.",
    "body": "Schluss mit Modellen, die Sie zurückschicken müssen. Ihre Nachunternehmer prüfen ihre Dateien kostenlos gegen Ihre Anforderungen, bevor sie liefern; Sie erhalten nur, was passt. Derselbe Ablauf wie bei Projekt, für ein größeres Team.",
    "steps": [
      {
        "b": "Anforderungen veröffentlichen",
        "t": "als IDS je Projekt, mit Link oder QR-Code für Ausschreibungen und Verträge."
      },
      {
        "b": "Nachunternehmer prüfen kostenlos",
        "t": "im Browser und korrigieren vor dem Senden."
      },
      {
        "b": "Ein Lieferlink",
        "t": "prüft jede Datei erneut und nimmt sie an oder lehnt sie mit BCF-Themen ab (demnächst)."
      },
      {
        "b": "Eine Historie je Lieferant:",
        "t": "Lieferungen, beim ersten Mal angenommen, Score-Verlauf (demnächst)."
      },
      {
        "b": "Ein teilbarer Bericht",
        "t": "zu jeder Lieferung, für Ihre Unterlagen (demnächst)."
      }
    ]
  },
  "more": {
    "h2": "Einmal zahlen, darauf aufbauen oder Enterprise",
    "report": "Ein Modell, in Ihrem Browser geprüft. Bericht und verifizierbarer Link bleiben {n} Monate erhalten; das Original-IFC wird nie gespeichert. Ohne Abo.",
    "reportPrice": "{p} pro Modell · 5 für {q}",
    "api": "IFC- und IDS-Validierung per API für Plattformen, CDEs und Automationen, mit Ausgabenlimit. Begleitetes Pilotprojekt, mit einem Gespräch. Das Client-SDK bleibt kostenlos.",
    "apiPrice": "{p} / Monat, {n} Prüfungen inklusive, danach {c} pro Prüfung",
    "ent": "Single Sign-on, Auftragsverarbeitungsvertrag, SLA und eine On-Premise-Option ohne Internetzugang. Auf Anfrage.",
    "entPrice": "Ab {p} / Jahr",
    "onPrem": "On-Premise-Validator"
  },
  "faq": {
    "h2": "Fragen",
    "items": [
      {
        "q": "Welcher Plan passt zu mir?",
        "a": "Wenn Sie Modelle öffnen und prüfen: Kostenlos. Wenn Sie einem Auftraggeber ein Modell belegen müssen: ein Einzelbericht. Wenn Sie regelmäßig Modelle liefern: Pro. Wenn Sie Modelle von Nachunternehmern erhalten: Projekt, ein Preis für Ihr Unternehmen mit allen Projekten. Bei mehr als fünf Personen: Organisation."
      },
      {
        "q": "Bleibt der kostenlose Viewer kostenlos?",
        "a": "Ja. Alles, was im Browser läuft, bleibt kostenlos und ohne Limits: Viewer, Messen, Schnitte, Vergleichen, Health Score, 45 Regeln, IDS 1.0, BCF, Export und das SDK. Bezahlte Pläne ergänzen nur, was unsere Server braucht oder im Team funktioniert."
      },
      {
        "q": "Kann ich heute zahlen?",
        "a": "Noch nicht. Einzelbericht und Pro sind ab Januar 2027 erhältlich; Projekt, Organisation und API starten als begleitete Pilotprojekte, mit einem Gespräch. Hinterlassen Sie Ihre E-Mail, und wir schreiben einmal, wenn Ihr Plan öffnet. Als demnächst markierte Funktionen sind noch nicht verfügbar."
      },
      {
        "q": "Was wird in bezahlten Plänen gespeichert?",
        "a": "Nur was Sie liefern: der Bericht, die korrigierte Datei und der Link, auf Servern in der EU. Das Original-IFC eines Berichts wird nie gespeichert. Im kostenlosen Plan öffnet Ihr Browser die Datei; sie wird nur hochgeladen, wenn Sie es wollen."
      },
      {
        "q": "Zahlen meine Nachunternehmer?",
        "a": "Nein. Nachunternehmer prüfen ihre Dateien kostenlos gegen Ihre Anforderungen, im Browser, und belegen nie einen Nutzerplatz. Projekt zahlt, wer die Lieferungen erhält."
      },
      {
        "q": "Ist die Mehrwertsteuer im Preis enthalten?",
        "a": "Ja. Sie zahlen den Preis, den Sie sehen. Die Rechnung weist die MwSt. getrennt aus; ein Unternehmen aus einem anderen EU-Land mit gültiger USt-IdNr. zahlt den Preis ohne MwSt."
      },
      {
        "q": "Bekomme ich mein Geld zurück?",
        "a": "Ja. Schreiben Sie uns innerhalb von 30 Tagen nach Ihrer ersten Zahlung, und wir erstatten den vollen Betrag. Einen Grund müssen Sie nicht nennen."
      },
      {
        "q": "Was passiert mit meiner Arbeit, wenn ich kündige?",
        "a": "Sie behalten den Plan bis zum Ende der bezahlten Zeit. Danach können Sie 90 Tage lang ansehen und herunterladen, was online lag; dann löschen wir es und sagen Ihnen vorher Bescheid. Was in Ihrem Browser liegt, bleibt dort."
      }
    ]
  },
  "dialog": {
    "title": "Warteliste für {plan}",
    "titleTalk": "Sprechen wir über {plan}",
    "desc": "Wir schreiben einmal, wenn dieser Plan startet. Kein Newsletter.",
    "email": "Geschäftliche E-Mail",
    "emailPh": "sie@firma.de",
    "role": "Sie vor allem",
    "roles": {
      "deliver": "Liefern Modelle an Auftraggeber",
      "receive": "Erhalten Modelle von Nachunternehmern",
      "build": "Bauen Software darauf auf",
      "other": "Anderes"
    },
    "close": "Schließen",
    "join": "Eintragen",
    "saving": "Wird gespeichert…",
    "ok": "Sie stehen auf der Liste. Wir schreiben einmal, wenn es losgeht.",
    "err": "Speichern fehlgeschlagen. Bitte gleich noch einmal versuchen."
  },
  "footer": {
    "privacy": "Datenschutz",
    "terms": "AGB",
    "onPrem": "On-Premise"
  }
}

const fr: PricingCopy = {
  "htmlLang": "fr",
  "meta": {
    "title": "Tarifs — IFC Viewer Online",
    "description": "Gratuit dans votre navigateur : visionneuse IFC, Health Score, IDS, BCF. Rapport et Pro dès janvier 2027 ; Projet, Organisation et API en pilote."
  },
  "nav": {
    "validator": "Validateur",
    "sdk": "SDK",
    "blog": "Blog",
    "open": "Ouvrir la visionneuse",
    "theme": "Mode clair ou sombre"
  },
  "h1": "Gratuit dans votre navigateur. Payant quand nos serveurs travaillent.",
  "lead": "Ouvrir, mesurer et vérifier des fichiers IFC reste gratuit pour de bon. Les offres payantes ajoutent un rapport que votre client peut vérifier, des fichiers lourds ouverts pour vous et, sur un projet, une vérification de chaque fichier reçu.",
  "status": "Les offres payantes ne sont pas encore en vente : elles sont en accès anticipé. Les fonctions marquées « bientôt » sont en cours de développement ; nous écrivons à la liste d’attente à leur ouverture.",
  "pick": {
    "legend": "Que faites-vous avec des fichiers IFC ?",
    "roles": {
      "open": "J’ouvre et vérifie un modèle de temps en temps",
      "once": "Je prouve la qualité d’un modèle à un client",
      "solo": "Je livre des modèles à des clients, seul",
      "receive": "Je reçois des modèles de sous-traitants sur un projet",
      "build": "Je développe un logiciel par-dessus"
    },
    "why": {
      "free": "L’offre gratuite suffit : visionneuse, Health Score, IDS et BCF. Votre fichier n’est pas envoyé, sauf si vous le choisissez.",
      "report": "Rapport ponctuel : un modèle vérifié dans votre navigateur, avec un lien que votre client peut ouvrir et vérifier.",
      "pro": "Pro : trouvez les conflits entre modèles, décidez lesquels comptent et exportez-les en BCF, CSV ou dans un rapport HTML. Fichiers lourds jusqu’à {convMax} Mo ouverts pour vous{soon| · bientôt}.",
      "project": "Projet : les sous-traitants vérifient selon vos exigences avant d’envoyer, et vous n’ouvrez que ce qui passe. Pilote accompagné, avec un appel.",
      "organization": "Organisation : le même contrôle des livraisons pour une équipe de 25, avec des modèles d’entreprise. Pilote accompagné, avec un appel.",
      "api": "API : les mêmes vérifications IFC et IDS, appelées depuis votre plateforme, facturées à la vérification. Pilote accompagné, avec un appel. Le SDK client reste gratuit.",
      "enterprise": "Enterprise : authentification unique, DPA et installation sur site, sur demande."
    },
    "see": "Voir l’offre"
  },
  "plans": {
    "h2": "Les offres côte à côte",
    "sub": "De la vérification ponctuelle d’un modèle au contrôle de chaque livraison d’un projet.",
    "show": "Offre",
    "recommended": "Correspond à votre activité"
  },
  "names": {
    "free": "Gratuit",
    "report": "Rapport ponctuel",
    "pro": "Pro",
    "project": "Projet",
    "organization": "Organisation",
    "api": "API",
    "enterprise": "Enterprise"
  },
  "who": {
    "free": "Toute personne avec un IFC",
    "pro": "Une personne",
    "project": "Une entreprise, tous ses projets"
  },
  "price": {
    "free": "{p}, pour toujours",
    "month": "{p} / mois",
    "projectMonth": "{p} par mois pour votre entreprise, tous vos projets inclus",
    "yearly": "{y} / mois en paiement annuel ({t} par an)",
    "seats": "{n} personnes incluses ; invitations et rôles · bientôt",
    "soon": "Accès anticipé : pas encore en vente",
    "founder": "Clients fondateurs : {n} % de remise la première année sur Pro ou Projet en paiement annuel. {t} places, et l’offre se termine le {date}. Après la première année, le prix normal s’applique."
  },
  "groups": {
    "files": "Fichiers et stockage",
    "share": "Partager avec votre client",
    "quality": "Qualité dans toute l’équipe",
    "contract": "Automatisation et contrat"
  },
  "rows": {
    "browser": {
      "label": "Tout dans votre navigateur",
      "note": "Visionneuse, coupes, mesures, comparaison, Health Score avec 45 règles, IDS 1.0, BCF, export, SDK d’intégration. Sans compte ni limite ; les fichiers ne sont pas envoyés, sauf si vous le choisissez. Gratuit pour toujours."
    },
    "storage": {
      "label": "Conservé en ligne, dans l’UE",
      "pro": "Vos livrables pendant 90 jours ; 20 Go pour vos projets · bientôt",
      "project": "50 Go · bientôt"
    },
    "checks": {
      "label": "Fichiers lourds ouverts pour vous",
      "pro": "Jusqu’à {convMax} Mo, {convMonth} par mois{soon| · bientôt}. À essayer gratuitement dès aujourd’hui avec des fichiers jusqu’à {freeMax} Mo",
      "project": "{projectMonth} par mois{soon| · bientôt}"
    },
    "link": {
      "label": "Un lien que votre client peut ouvrir et vérifier",
      "pro": "Des certificats vérifiables à votre logo",
      "project": "Un lien avec vos exigences : le sous-traitant vérifie son fichier gratuitement, sans compte, avant de l’envoyer. Déposer via le lien · bientôt"
    },
    "guests": {
      "label": "Sous-traitants",
      "project": "Envoient gratuitement et n’occupent jamais de place"
    },
    "ids": {
      "label": "Vos exigences, vérifiées sur chaque fichier reçu (bientôt)"
    },
    "history": {
      "label": "Un registre de qui a envoyé quoi, quand, et pourquoi c’était accepté (bientôt)"
    },
    "seats": {
      "label": "Personnes de votre équipe",
      "pro": "1 personne",
      "project": "5 inclus"
    },
    "dpa": {
      "label": "Un contrat de données pour votre service juridique (sur demande)"
    }
  },
  "included": "Inclus",
  "notIncluded": "Non inclus",
  "cta": {
    "free": "Ouvrir la visionneuse",
    "waitlist": "Rejoindre la liste",
    "talk": "Demander un pilote accompagné",
  },
  "reception": {
    "h2": "Pour les équipes plus grandes",
    "sub": "Entreprises générales, promoteurs et maîtres d’ouvrage où plus de cinq personnes reçoivent des modèles.",
    "org": "À partir de {p} / mois",
    "orgBody": "25 utilisateurs, pour tous vos projets. Modèles IDS d’entreprise, rôles et rapports de portefeuille · bientôt.",
    "body": "Arrêtez de recevoir des modèles à renvoyer. Vos sous-traitants vérifient gratuitement leurs fichiers selon vos exigences avant l’envoi ; vous ne recevez que ce qui est conforme. Le même parcours que Projet, pour une équipe plus grande.",
    "steps": [
      {
        "b": "Publiez vos exigences",
        "t": "sous forme d’IDS par projet, avec un lien ou un QR pour les appels d’offres et les contrats."
      },
      {
        "b": "Les sous-traitants vérifient gratuitement",
        "t": "dans leur navigateur et corrigent avant l’envoi."
      },
      {
        "b": "Un lien de livraison",
        "t": "revérifie chaque fichier et l’accepte ou le refuse avec des sujets BCF (bientôt)."
      },
      {
        "b": "Un historique par fournisseur :",
        "t": "livraisons, acceptées du premier coup, évolution du score (bientôt)."
      },
      {
        "b": "Un rapport partageable",
        "t": "pour chaque livraison, conservé dans vos archives (bientôt)."
      }
    ]
  },
  "more": {
    "h2": "Payer une fois, développer par-dessus ou passer en Enterprise",
    "report": "Un modèle vérifié dans votre navigateur. Le rapport et un lien vérifiable sont conservés {n} mois ; l’IFC original n’est jamais stocké. Sans abonnement.",
    "reportPrice": "{p} par modèle · 5 pour {q}",
    "api": "Validation IFC et IDS par API pour plateformes, CDE et automatisations, avec plafond de dépenses. Pilote accompagné, avec un appel. Le SDK côté client reste gratuit.",
    "apiPrice": "{p} / mois, {n} vérifications incluses, puis {c} par vérification",
    "ent": "Authentification unique, accord de traitement des données, SLA et option sur site sans accès à internet. Sur demande.",
    "entPrice": "À partir de {p} / an",
    "onPrem": "Validateur sur site"
  },
  "faq": {
    "h2": "Questions",
    "items": [
      {
        "q": "Quelle offre me convient ?",
        "a": "Si vous ouvrez et vérifiez des modèles : Gratuit. Si vous devez prouver un modèle à un client : un rapport ponctuel. Si vous livrez régulièrement des modèles : Pro. Si vous recevez des modèles de sous-traitants : Projet, un prix pour votre entreprise avec tous ses projets. Au-delà de cinq personnes : Organisation."
      },
      {
        "q": "La visionneuse gratuite restera-t-elle gratuite ?",
        "a": "Oui. Tout ce qui tourne dans votre navigateur reste gratuit et sans limite : visionneuse, mesures, coupes, comparaison, Health Score, 45 règles, IDS 1.0, BCF, export et le SDK. Les offres payantes n’ajoutent que ce qui demande nos serveurs ou fonctionne en équipe."
      },
      {
        "q": "Puis-je payer aujourd’hui ?",
        "a": "Pas encore. Le rapport ponctuel et Pro sont en vente dès janvier 2027 ; Projet, Organisation et API démarrent en pilote accompagné, avec un appel. Laissez votre e-mail et nous écrivons une fois, à l’ouverture de votre offre. Ce qui est marqué bientôt n’est pas encore disponible."
      },
      {
        "q": "Que conservent les offres payantes ?",
        "a": "Seulement ce que vous livrez : le rapport, le fichier corrigé et le lien, sur des serveurs dans l’UE. L’IFC original d’un rapport n’est jamais stocké. Avec l’offre gratuite, votre navigateur ouvre le fichier ; il n’est pas envoyé, sauf si vous le choisissez."
      },
      {
        "q": "Mes sous-traitants paient-ils ?",
        "a": "Non. Les sous-traitants vérifient gratuitement leurs fichiers selon vos exigences, dans leur navigateur, et n’occupent jamais de place utilisateur. Projet est payé par celui qui reçoit les livraisons."
      },
      {
        "q": "Le prix comprend-il la TVA ?",
        "a": "Oui. Le prix affiché est le prix que vous payez. La facture indique la TVA à part, et une entreprise d’un autre pays de l’UE avec un numéro de TVA valide paie le prix sans TVA."
      },
      {
        "q": "Puis-je être remboursé ?",
        "a": "Oui. Écrivez-nous dans les 30 jours qui suivent votre premier paiement et nous vous remboursons en totalité. Vous n’avez pas à donner de raison."
      },
      {
        "q": "Que devient mon travail si je résilie ?",
        "a": "Vous gardez l’offre jusqu’à la fin de la période payée. Ensuite, vous avez 90 jours pour consulter et télécharger ce que vous aviez en ligne ; puis nous le supprimons, en vous prévenant avant. Ce qui est dans votre navigateur y reste."
      }
    ]
  },
  "dialog": {
    "title": "Liste d’attente {plan}",
    "titleTalk": "Parlons de {plan}",
    "desc": "Nous écrivons une fois, à l’ouverture de cette offre. Pas de newsletter.",
    "email": "E-mail professionnel",
    "emailPh": "vous@entreprise.fr",
    "role": "Surtout, vous",
    "roles": {
      "deliver": "Livrez des modèles à des clients",
      "receive": "Recevez des modèles de sous-traitants",
      "build": "Développez un logiciel par-dessus",
      "other": "Autre"
    },
    "close": "Fermer",
    "join": "M’inscrire",
    "saving": "Enregistrement…",
    "ok": "Vous êtes sur la liste. Nous écrirons une fois, à l’ouverture.",
    "err": "Enregistrement impossible. Réessayez dans un instant."
  },
  "footer": {
    "privacy": "Confidentialité",
    "terms": "Conditions",
    "onPrem": "Sur site"
  }
}

const pt: PricingCopy = {
  "htmlLang": "pt",
  "meta": {
    "title": "Preços — IFC Viewer Online",
    "description": "Grátis no seu navegador: visualizador IFC, Health Score, IDS, BCF. Relatório e Pro a partir de janeiro de 2027; Projeto, Organização e API em piloto."
  },
  "nav": {
    "validator": "Validador",
    "sdk": "SDK",
    "blog": "Blog",
    "open": "Abrir o visualizador",
    "theme": "Mudar para claro ou escuro"
  },
  "h1": "Gratuito no navegador. Pago quando nossos servidores trabalham.",
  "lead": "Abrir, medir e verificar arquivos IFC continua gratuito para sempre. Os planos pagos adicionam um relatório que o seu cliente pode verificar, arquivos pesados abertos por você e, num projeto, uma verificação de cada arquivo que recebe.",
  "status": "Os planos pagos ainda não estão à venda: estão em acesso antecipado. O que está marcado como “em breve” está sendo construído; escrevemos à lista de espera quando abrir.",
  "pick": {
    "legend": "O que você faz com arquivos IFC?",
    "roles": {
      "open": "Abro e verifico um modelo de vez em quando",
      "once": "Comprovo a qualidade de um modelo para um cliente",
      "solo": "Entrego modelos a clientes, por conta própria",
      "receive": "Recebo modelos de subempreiteiros numa obra",
      "build": "Desenvolvo software sobre a plataforma"
    },
    "why": {
      "free": "O gratuito resolve: visualizador, Health Score, IDS e BCF. O seu ficheiro não é enviado, a menos que o escolha.",
      "report": "Relatório avulso: um modelo verificado no seu navegador, com um link que o seu cliente pode abrir e verificar.",
      "pro": "Pro: encontre as colisões entre modelos, decida quais importam e exporte para BCF, CSV ou um relatório HTML. Arquivos pesados de até {convMax} MB abertos por você{soon| · em breve}.",
      "project": "Projeto: os subempreiteiros verificam com os seus requisitos antes de enviar, e você só abre o que passa. Piloto guiado, com uma chamada.",
      "organization": "Organização: o mesmo controle de entregas para uma equipe de 25, com modelos da empresa. Piloto guiado, com uma chamada.",
      "api": "API: as mesmas verificações IFC e IDS, chamadas a partir da sua plataforma, com preço por verificação. Piloto guiado, com uma chamada. O SDK de cliente continua gratuito.",
      "enterprise": "Enterprise: login único, DPA e instalação nos seus servidores, sob consulta."
    },
    "see": "Ver o plano"
  },
  "plans": {
    "h2": "Os planos lado a lado",
    "sub": "De verificar um modelo de vez em quando a controlar cada entrega de uma obra.",
    "show": "Plano",
    "recommended": "Adequado ao que você faz"
  },
  "names": {
    "free": "Gratuito",
    "report": "Relatório avulso",
    "pro": "Pro",
    "project": "Projeto",
    "organization": "Organização",
    "api": "API",
    "enterprise": "Enterprise"
  },
  "who": {
    "free": "Qualquer pessoa com um IFC",
    "pro": "Uma pessoa",
    "project": "Uma empresa, todos os seus projetos"
  },
  "price": {
    "free": "{p}, para sempre",
    "month": "{p} / mês",
    "projectMonth": "{p} por mês para a sua empresa, com todos os projetos",
    "yearly": "{y} / mês no plano anual ({t} por ano)",
    "seats": "{n} pessoas incluídas; convites e funções · em breve",
    "soon": "Acesso antecipado: ainda não está à venda",
    "founder": "Clientes fundadores: {n}% de desconto no primeiro ano no Pro ou Projeto com pagamento anual. {t} vagas, e a oferta termina em {date}. Depois do primeiro ano aplica-se o preço normal."
  },
  "groups": {
    "files": "Arquivos e armazenamento",
    "share": "Compartilhar com o cliente",
    "quality": "Qualidade em toda a equipe",
    "contract": "Automação e contrato"
  },
  "rows": {
    "browser": {
      "label": "Tudo no seu navegador",
      "note": "Visualizador, cortes, medição, comparação, Health Score com 45 regras, IDS 1.0, BCF, exportação, SDK de incorporação. Sem conta e sem limites; os arquivos não são enviados, a menos que você queira. Gratuito para sempre."
    },
    "storage": {
      "label": "Guardado online, na UE",
      "pro": "Os seus entregáveis durante 90 dias; 20 GB para os seus projetos · em breve",
      "project": "50 GB · em breve"
    },
    "checks": {
      "label": "Arquivos pesados abertos por você",
      "pro": "Até {convMax} MB, {convMonth} por mês{soon| · em breve}. Hoje pode experimentar grátis com arquivos até {freeMax} MB",
      "project": "{projectMonth} por mês{soon| · em breve}"
    },
    "link": {
      "label": "Um link que o seu cliente pode abrir e verificar",
      "pro": "Certificados verificáveis com o seu logótipo",
      "project": "Um link com os seus requisitos: o subempreiteiro verifica o arquivo grátis, sem conta, antes de enviar. Enviar pelo link · em breve"
    },
    "guests": {
      "label": "Subempreiteiros",
      "project": "Enviam de graça e nunca ocupam um lugar"
    },
    "ids": {
      "label": "Os seus requisitos, verificados em cada arquivo que recebe (em breve)"
    },
    "history": {
      "label": "Um registro de quem enviou o quê, quando e por que foi aceito (em breve)"
    },
    "seats": {
      "label": "Pessoas da sua equipe",
      "pro": "1 pessoa",
      "project": "5 incluídos"
    },
    "dpa": {
      "label": "Um contrato de dados para o seu jurídico (sob consulta)"
    }
  },
  "included": "Incluído",
  "notIncluded": "Não incluído",
  "cta": {
    "free": "Abrir o visualizador",
    "waitlist": "Entrar na lista",
    "talk": "Pedir um piloto guiado",
  },
  "reception": {
    "h2": "Para equipes maiores",
    "sub": "Construtoras, incorporadoras e proprietários com mais de cinco pessoas recebendo modelos.",
    "org": "A partir de {p} / mês",
    "orgBody": "25 usuários, para todas as obras. Modelos IDS da empresa, funções e relatórios de portfólio · em breve.",
    "body": "Pare de receber modelos que precisa devolver. Os seus subempreiteiros verificam gratuitamente os arquivos contra os seus requisitos antes de enviar; você só recebe o que está conforme. O mesmo fluxo do Projeto, para uma equipe maior.",
    "steps": [
      {
        "b": "Publique os seus requisitos",
        "t": "como um IDS por projeto, com link ou QR para licitações e contratos."
      },
      {
        "b": "Os subempreiteiros verificam grátis",
        "t": "no navegador e corrigem antes de enviar."
      },
      {
        "b": "Um link de entrega",
        "t": "verifica de novo cada arquivo e o aceita ou rejeita com tópicos BCF (em breve)."
      },
      {
        "b": "Um histórico por fornecedor:",
        "t": "entregas, aceitas à primeira, evolução da pontuação (em breve)."
      },
      {
        "b": "Um relatório compartilhável",
        "t": "de cada entrega, guardado como registro (em breve)."
      }
    ]
  },
  "more": {
    "h2": "Pagar uma vez, integrar ou Enterprise",
    "report": "Um modelo verificado no seu navegador. O relatório e um link verificável ficam guardados {n} meses; o IFC original nunca é guardado. Sem assinatura.",
    "reportPrice": "{p} por modelo · 5 por {q}",
    "api": "Validação IFC e IDS por API para plataformas, CDE e automações, com limite de gastos. Piloto guiado, com uma chamada. O SDK do lado do cliente continua gratuito.",
    "apiPrice": "{p} / mês, {n} verificações incluídas e depois {c} por verificação",
    "ent": "Login único, acordo de tratamento de dados, SLA e instalação nos seus servidores sem acesso à internet. Sob consulta.",
    "entPrice": "A partir de {p} / ano",
    "onPrem": "Validador nos seus servidores"
  },
  "faq": {
    "h2": "Perguntas",
    "items": [
      {
        "q": "Qual plano é o certo para mim?",
        "a": "Se você abre e verifica modelos, Gratuito. Se precisa comprovar um modelo para um cliente, um relatório avulso. Se entrega modelos a clientes com frequência, Pro. Se recebe modelos de subempreiteiros, Projeto: um preço para a sua empresa, com todas as obras. Para mais de cinco pessoas, Organização."
      },
      {
        "q": "O visualizador gratuito vai continuar gratuito?",
        "a": "Sim. Tudo o que roda no navegador continua gratuito e sem limites: visualizador, medição, cortes, comparação, Health Score, 45 regras, IDS 1.0, BCF, exportação e o SDK. Os planos pagos só adicionam o que precisa dos nossos servidores ou funciona em equipe."
      },
      {
        "q": "Posso pagar hoje?",
        "a": "Ainda não. O relatório avulso e o Pro estarão à venda em janeiro de 2027; Projeto, Organização e API começam como pilotos guiados, com uma chamada. Deixe o seu e-mail e escrevemos uma vez, quando o seu plano abrir. O que está marcado como em breve ainda não está disponível."
      },
      {
        "q": "O que fica guardado nos planos pagos?",
        "a": "Só o que você entrega: o relatório, o arquivo corrigido e o link, em servidores na UE. O IFC original de um relatório nunca é guardado. No plano gratuito o seu navegador abre o arquivo, que não é enviado, a menos que o escolha."
      },
      {
        "q": "Os meus subempreiteiros pagam?",
        "a": "Não. Os subempreiteiros verificam gratuitamente os arquivos contra os seus requisitos, no navegador, e nunca ocupam um usuário. O Projeto é pago por quem recebe as entregas."
      },
      {
        "q": "O preço inclui IVA?",
        "a": "Sim. O preço que vê é o que paga. A fatura mostra o IVA à parte, e uma empresa de outro país da UE com número de IVA válido paga o preço sem IVA."
      },
      {
        "q": "Posso recuperar o meu dinheiro?",
        "a": "Sim. Escreva-nos nos 30 dias seguintes ao primeiro pagamento e devolvemos tudo. Não precisa de indicar o motivo."
      },
      {
        "q": "O que acontece ao meu trabalho se cancelar?",
        "a": "Mantém o plano até ao fim do período pago. Depois tem 90 dias para ver e descarregar o que tinha online; a seguir apagamos, avisando antes. O que está no seu navegador fica lá."
      }
    ]
  },
  "dialog": {
    "title": "Lista de espera do {plan}",
    "titleTalk": "Falemos do {plan}",
    "desc": "Escrevemos uma vez, quando este plano abrir. Sem newsletter.",
    "email": "E-mail profissional",
    "emailPh": "voce@empresa.com.br",
    "role": "Sobretudo",
    "roles": {
      "deliver": "Entrego modelos a clientes",
      "receive": "Recebo modelos de subempreiteiros",
      "build": "Desenvolvo software sobre a plataforma",
      "other": "Outro"
    },
    "close": "Fechar",
    "join": "Entrar",
    "saving": "Salvando…",
    "ok": "Você já está na lista. Escreveremos uma vez, quando abrir.",
    "err": "Não foi possível salvar. Tente novamente em instantes."
  },
  "footer": {
    "privacy": "Privacidade",
    "terms": "Termos",
    "onPrem": "Nos seus servidores"
  }
}

const it: PricingCopy = {
  "htmlLang": "it",
  "meta": {
    "title": "Prezzi — IFC Viewer Online",
    "description": "Gratis nel browser: visualizzatore IFC, Health Score, IDS, BCF. Report e Pro da gennaio 2027; Progetto, Organizzazione e API come pilota guidato."
  },
  "nav": {
    "validator": "Validatore",
    "sdk": "SDK",
    "blog": "Blog",
    "open": "Apri il visualizzatore",
    "theme": "Tema chiaro o scuro"
  },
  "h1": "Gratis nel browser. A pagamento quando lavorano i nostri server.",
  "lead": "Aprire, misurare e verificare file IFC resta gratuito per sempre. I piani a pagamento aggiungono un report che il tuo cliente può verificare, file pesanti aperti per te e, in un progetto, un controllo su ogni file che ricevi.",
  "status": "I piani a pagamento non sono ancora in vendita: sono in accesso anticipato. Le funzioni segnate come «in arrivo» sono in sviluppo; scriviamo alla lista d’attesa quando aprono.",
  "pick": {
    "legend": "Cosa fai con i file IFC?",
    "roles": {
      "open": "Apro e controllo un modello ogni tanto",
      "once": "Dimostro a un cliente la qualità di un modello",
      "solo": "Consegno modelli ai clienti, da solo",
      "receive": "Ricevo modelli dai subappaltatori su un progetto",
      "build": "Sviluppo software sopra"
    },
    "why": {
      "free": "Ti basta il gratuito: visualizzatore, Health Score, IDS e BCF. Il tuo file non viene caricato, a meno che non lo scelga tu.",
      "report": "Report singolo: un modello verificato nel tuo browser, con un link che il tuo cliente può aprire e verificare.",
      "pro": "Pro: trova le interferenze tra modelli, decidi quali contano ed esportale in BCF, CSV o in un report HTML. File pesanti fino a {convMax} MB aperti per te{soon| · in arrivo}.",
      "project": "Progetto: i subappaltatori verificano sui tuoi requisiti prima di inviare, e tu apri solo ciò che passa. Pilota guidato, con una chiamata.",
      "organization": "Organizzazione: lo stesso controllo delle consegne per un team di 25, con modelli aziendali. Pilota guidato, con una chiamata.",
      "api": "API: le stesse verifiche IFC e IDS, chiamate dalla tua piattaforma, con prezzo per verifica. Pilota guidato, con una chiamata. L’SDK client resta gratuito.",
      "enterprise": "Enterprise: single sign-on, DPA e installazione on-premise, su richiesta."
    },
    "see": "Vedi il piano"
  },
  "plans": {
    "h2": "I piani a confronto",
    "sub": "Dal controllo occasionale di un modello al controllo di ogni consegna di un progetto.",
    "show": "Piano",
    "recommended": "Adatto a quello che fai"
  },
  "names": {
    "free": "Gratis",
    "report": "Report singolo",
    "pro": "Pro",
    "project": "Progetto",
    "organization": "Organizzazione",
    "api": "API",
    "enterprise": "Enterprise"
  },
  "who": {
    "free": "Chiunque abbia un IFC",
    "pro": "Una persona",
    "project": "Un’azienda, tutti i suoi progetti"
  },
  "price": {
    "free": "{p}, per sempre",
    "month": "{p} / mese",
    "projectMonth": "{p} al mese per la tua azienda, con tutti i progetti",
    "yearly": "{y} / mese con pagamento annuale ({t} l’anno)",
    "seats": "{n} persone incluse; inviti e ruoli · in arrivo",
    "soon": "Accesso anticipato: non ancora in vendita",
    "founder": "Clienti fondatori: {n}% di sconto il primo anno su Pro o Progetto con pagamento annuale. {t} posti, e l’offerta chiude il {date}. Dopo il primo anno si applica il prezzo normale."
  },
  "groups": {
    "files": "File e archiviazione",
    "share": "Condividere con il cliente",
    "quality": "Qualità in tutto il team",
    "contract": "Automazione e contratto"
  },
  "rows": {
    "browser": {
      "label": "Tutto nel tuo browser",
      "note": "Visualizzatore, sezioni, misure, confronto, Health Score con 45 regole, IDS 1.0, BCF, esportazione, SDK per l’embed. Senza account e senza limiti; i file non vengono caricati, a meno che non lo scelga tu. Gratis per sempre."
    },
    "storage": {
      "label": "Conservato online, nell’UE",
      "pro": "Le tue consegne per 90 giorni; 20 GB per i tuoi progetti · in arrivo",
      "project": "50 GB · in arrivo"
    },
    "checks": {
      "label": "File pesanti aperti per te",
      "pro": "Fino a {convMax} MB, {convMonth} al mese{soon| · in arrivo}. Oggi puoi provarlo gratis con file fino a {freeMax} MB",
      "project": "{projectMonth} al mese{soon| · in arrivo}"
    },
    "link": {
      "label": "Un link che il tuo cliente può aprire e verificare",
      "pro": "Certificati verificabili con il tuo logo",
      "project": "Un link con i tuoi requisiti: il subappaltatore verifica gratis il suo file, senza account, prima di inviarlo. Caricarlo dal link · in arrivo"
    },
    "guests": {
      "label": "Subappaltatori",
      "project": "Inviano gratis e non occupano mai un posto"
    },
    "ids": {
      "label": "I tuoi requisiti, verificati su ogni file che ricevi (in arrivo)"
    },
    "history": {
      "label": "Un registro di chi ha inviato cosa, quando e perché è stato accettato (in arrivo)"
    },
    "seats": {
      "label": "Persone del tuo team",
      "pro": "1 persona",
      "project": "5 inclusi"
    },
    "dpa": {
      "label": "Un contratto sui dati per il tuo ufficio legale (su richiesta)"
    }
  },
  "included": "Incluso",
  "notIncluded": "Non incluso",
  "cta": {
    "free": "Apri il visualizzatore",
    "waitlist": "Iscriviti alla lista",
    "talk": "Chiedi un pilota guidato",
  },
  "reception": {
    "h2": "Per team più grandi",
    "sub": "Imprese, sviluppatori immobiliari e committenti con più di cinque persone che ricevono modelli.",
    "org": "Da {p} / mese",
    "orgBody": "25 utenti, per tutti i tuoi progetti. Modelli IDS aziendali, ruoli e report di portafoglio · in arrivo.",
    "body": "Smetti di ricevere modelli da rimandare indietro. I tuoi subappaltatori verificano gratis i file rispetto ai tuoi requisiti prima di inviarli; ricevi solo ciò che è conforme. Lo stesso flusso di Progetto, per un team più grande.",
    "steps": [
      {
        "b": "Pubblica i tuoi requisiti",
        "t": "come IDS per progetto, con link o QR per gare e contratti."
      },
      {
        "b": "I subappaltatori verificano gratis",
        "t": "nel browser e correggono prima di inviare."
      },
      {
        "b": "Un link di consegna",
        "t": "riverifica ogni file e lo accetta o rifiuta con segnalazioni BCF (in arrivo)."
      },
      {
        "b": "Uno storico per fornitore:",
        "t": "consegne, accettate al primo colpo, andamento del punteggio (in arrivo)."
      },
      {
        "b": "Un report condivisibile",
        "t": "per ogni consegna, conservato agli atti (in arrivo)."
      }
    ]
  },
  "more": {
    "h2": "Pagare una volta, sviluppare sopra o Enterprise",
    "report": "Un modello verificato nel tuo browser. Il report e un link verificabile restano disponibili {n} mesi; l’IFC originale non viene mai conservato. Senza abbonamento.",
    "reportPrice": "{p} a modello · 5 per {q}",
    "api": "Validazione IFC e IDS via API per piattaforme, CDE e automazioni, con tetto di spesa. Pilota guidato, con una chiamata. L’SDK lato client resta gratuito.",
    "apiPrice": "{p} / mese, {n} verifiche incluse, poi {c} a verifica",
    "ent": "Single sign-on, accordo sul trattamento dei dati, SLA e opzione on-premise senza accesso a internet. Su richiesta.",
    "entPrice": "Da {p} / anno",
    "onPrem": "Validatore on-premise"
  },
  "faq": {
    "h2": "Domande",
    "items": [
      {
        "q": "Quale piano fa per me?",
        "a": "Se apri e controlli modelli, Gratis. Se devi dimostrare un modello a un cliente, un report singolo. Se consegni modelli ai clienti con regolarità, Pro. Se ricevi modelli dai subappaltatori, Progetto: un prezzo per la tua azienda, con tutti i progetti. Oltre le cinque persone, Organizzazione."
      },
      {
        "q": "Il visualizzatore gratuito resterà gratuito?",
        "a": "Sì. Tutto ciò che gira nel browser resta gratis e senza limiti: visualizzatore, misure, sezioni, confronto, Health Score, 45 regole, IDS 1.0, BCF, esportazione e l’SDK. I piani a pagamento aggiungono solo ciò che richiede i nostri server o funziona in team."
      },
      {
        "q": "Posso pagare oggi?",
        "a": "Non ancora. Report singolo e Pro sono in vendita da gennaio 2027; Progetto, Organizzazione e API partono come pilota guidato, con una chiamata. Lascia la tua email e scriviamo una volta, quando apre il tuo piano. Ciò che è segnato come in arrivo non è ancora disponibile."
      },
      {
        "q": "Cosa viene conservato nei piani a pagamento?",
        "a": "Solo ciò che consegni: il report, il file corretto e il link, su server nell’UE. L’IFC originale di un report non viene mai conservato. Nel piano gratuito il tuo browser apre il file, che non viene caricato, a meno che non lo scelga tu."
      },
      {
        "q": "I miei subappaltatori pagano?",
        "a": "No. I subappaltatori verificano gratis i file rispetto ai tuoi requisiti, nel browser, e non occupano mai un posto utente. Progetto lo paga chi riceve le consegne."
      },
      {
        "q": "Il prezzo comprende l’IVA?",
        "a": "Sì. Il prezzo che vedi è quello che paghi. La fattura riporta l’IVA a parte, e un’azienda di un altro Paese UE con partita IVA valida paga il prezzo senza IVA."
      },
      {
        "q": "Posso riavere i miei soldi?",
        "a": "Sì. Scrivici entro 30 giorni dal primo pagamento e ti restituiamo tutto. Non devi dare motivazioni."
      },
      {
        "q": "Che cosa succede al mio lavoro se disdico?",
        "a": "Mantieni il piano fino alla fine del periodo pagato. Poi hai 90 giorni per vedere e scaricare ciò che avevi online; dopo lo cancelliamo, avvisandoti prima. Ciò che è nel tuo browser resta lì."
      }
    ]
  },
  "dialog": {
    "title": "Lista d’attesa di {plan}",
    "titleTalk": "Parliamo di {plan}",
    "desc": "Ti scriviamo una volta, quando apre questo piano. Niente newsletter.",
    "email": "Email di lavoro",
    "emailPh": "tu@azienda.it",
    "role": "Soprattutto",
    "roles": {
      "deliver": "Consegno modelli ai clienti",
      "receive": "Ricevo modelli dai subappaltatori",
      "build": "Sviluppo software sopra",
      "other": "Altro"
    },
    "close": "Chiudi",
    "join": "Iscrivimi",
    "saving": "Salvataggio…",
    "ok": "Sei nella lista. Ti scriveremo una volta, all’apertura.",
    "err": "Impossibile salvare. Riprova tra un momento."
  },
  "footer": {
    "privacy": "Privacy",
    "terms": "Termini",
    "onPrem": "On-premise"
  }
}

const ca: PricingCopy = {
  "htmlLang": "ca",
  "meta": {
    "title": "Preus — IFC Viewer Online",
    "description": "Gratis al navegador: visor IFC, Health Score, IDS i BCF. Informe i Pro des del gener de 2027; Projecte, Organització i API com a pilots guiats."
  },
  "nav": {
    "validator": "Validador",
    "sdk": "SDK",
    "blog": "Blog",
    "open": "Obrir el visor",
    "theme": "Canviar a clar o fosc"
  },
  "h1": "Gratuït al navegador. De pagament quan treballen els nostres servidors.",
  "lead": "Obrir, mesurar i revisar fitxers IFC continua sent gratuït per sempre. Els plans de pagament afegeixen un informe que el teu client pot verificar, fitxers pesants oberts per tu i, en un projecte, una comprovació de cada fitxer que reps.",
  "status": "Els plans de pagament encara no estan a la venda: són en accés anticipat. El que està marcat com a «aviat» s’està construint; escrivim a la llista d’espera quan obri.",
  "pick": {
    "legend": "Què fas amb els IFC?",
    "roles": {
      "open": "Obro i reviso algun model de tant en tant",
      "once": "Demostro a un client la qualitat d’un model",
      "solo": "Lliuro models a clients, pel meu compte",
      "receive": "Rebo models de subcontractes en una obra",
      "build": "Desenvolupo programari a sobre"
    },
    "why": {
      "free": "En tens prou amb el gratuït: visor, Health Score, IDS i BCF. El teu fitxer no es puja si tu no ho decideixes.",
      "report": "Informe puntual: un model revisat al teu navegador, amb un enllaç que el teu client pot obrir i verificar.",
      "pro": "Pro: troba les col·lisions entre models, decideix quines importen i exporta-les a BCF, CSV o un informe HTML. Fitxers pesants de fins a {convMax} MB oberts per tu{soon| · aviat}.",
      "project": "Projecte: les subcontractes comproven amb els teus requisits abans d’enviar i tu només obres el que passa. Pilot guiat, amb una trucada.",
      "organization": "Organització: el mateix control de lliuraments per a un equip de 25, amb plantilles d’empresa. Pilot guiat, amb una trucada.",
      "api": "API: les mateixes comprovacions IFC i IDS, cridades des de la teva plataforma, amb preu per comprovació. Pilot guiat, amb una trucada. L’SDK de client continua gratuït.",
      "enterprise": "Enterprise: inici de sessió únic, DPA i instal·lació als teus servidors, sota demanda."
    },
    "see": "Veure el pla"
  },
  "plans": {
    "h2": "Els plans, un al costat de l’altre",
    "sub": "Des de revisar un model de tant en tant fins a controlar cada lliurament d’una obra.",
    "show": "Pla",
    "recommended": "Encaixa amb el que fas"
  },
  "names": {
    "free": "Gratuït",
    "report": "Informe puntual",
    "pro": "Pro",
    "project": "Projecte",
    "organization": "Organització",
    "api": "API",
    "enterprise": "Enterprise"
  },
  "who": {
    "free": "Qualsevol amb un IFC",
    "pro": "Una persona",
    "project": "Una empresa, tots els seus projectes"
  },
  "price": {
    "free": "{p}, per sempre",
    "month": "{p} / mes",
    "projectMonth": "{p} al mes per a la teva empresa, amb tots els projectes",
    "yearly": "{y} / mes amb pagament anual ({t} l’any)",
    "seats": "{n} persones incloses; invitacions i rols · aviat",
    "soon": "Accés anticipat: encara no està a la venda",
    "founder": "Clients fundadors: un {n} % de descompte el primer any a Pro o Projecte amb pagament anual. {t} places, i l’oferta es tanca el {date}. Després del primer any s’aplica el preu normal."
  },
  "groups": {
    "files": "Fitxers i emmagatzematge",
    "share": "Compartir amb el client",
    "quality": "Qualitat a tot l’equip",
    "contract": "Automatització i contracte"
  },
  "rows": {
    "browser": {
      "label": "Tot al teu navegador",
      "note": "Visor, seccions, mesurament, comparació, Health Score amb 45 regles, IDS 1.0, BCF, exportació i SDK per incrustar. Sense compte i sense límits; els fitxers no es pugen si tu no ho decideixes. Gratuït per sempre."
    },
    "storage": {
      "label": "Desat en línia, a la UE",
      "pro": "Els teus lliurables durant 90 dies; 20 GB per als teus projectes · aviat",
      "project": "50 GB · aviat"
    },
    "checks": {
      "label": "Fitxers pesants oberts per tu",
      "pro": "Fins a {convMax} MB, {convMonth} al mes{soon| · aviat}. Avui ho pots provar gratis amb fitxers de fins a {freeMax} MB",
      "project": "{projectMonth} al mes{soon| · aviat}"
    },
    "link": {
      "label": "Un enllaç que el teu client pot obrir i verificar",
      "pro": "Certificats verificables amb el teu logo",
      "project": "Un enllaç amb els teus requisits: la subcontracta comprova gratis el seu fitxer, sense compte, abans d’enviar-te’l. Pujar-lo per l’enllaç · aviat"
    },
    "guests": {
      "label": "Subcontractes",
      "project": "Envien gratis i mai no ocupen cap lloc"
    },
    "ids": {
      "label": "Els teus requisits, comprovats a cada fitxer que reps (aviat)"
    },
    "history": {
      "label": "Un registre de qui va enviar què, quan i per què es va acceptar (aviat)"
    },
    "seats": {
      "label": "Persones del teu equip",
      "pro": "1 persona",
      "project": "5 inclosos"
    },
    "dpa": {
      "label": "Un contracte de dades per al teu equip legal (sota petició)"
    }
  },
  "included": "Inclòs",
  "notIncluded": "No inclòs",
  "cta": {
    "free": "Obrir el visor",
    "waitlist": "Apuntar-me a la llista",
    "talk": "Demanar un pilot guiat",
  },
  "reception": {
    "h2": "Per a equips més grans",
    "sub": "Constructores, promotores i propietats amb més de cinc persones rebent models.",
    "org": "Des de {p} / mes",
    "orgBody": "25 usuaris, per a totes les obres. Plantilles IDS d’empresa, rols i informes de cartera · aviat.",
    "body": "Deixa de rebre models que has de retornar. Les teves subcontractes comproven gratis els fitxers contra els teus requisits abans d’enviar-los; només reps el que compleix. El mateix flux que Projecte, per a un equip més gran.",
    "steps": [
      {
        "b": "Publica els teus requisits",
        "t": "com un IDS per projecte, amb enllaç o QR per a licitacions i contractes."
      },
      {
        "b": "Les subcontractes comproven gratis",
        "t": "al seu navegador i corregeixen abans d’enviar."
      },
      {
        "b": "Un enllaç de lliurament",
        "t": "torna a comprovar cada fitxer i l’accepta o el rebutja amb incidències BCF (aviat)."
      },
      {
        "b": "Un historial per proveïdor:",
        "t": "lliuraments, acceptats a la primera, evolució de la puntuació (aviat)."
      },
      {
        "b": "Un informe compartible",
        "t": "de cada lliurament, desat com a registre (aviat)."
      }
    ]
  },
  "more": {
    "h2": "Pagament puntual, integració o Enterprise",
    "report": "Un model revisat al teu navegador. L’informe i un enllaç verificable es desen {n} mesos; l’IFC original no es desa mai. Sense subscripció.",
    "reportPrice": "{p} per model · 5 per {q}",
    "api": "Validació IFC i IDS per API per a plataformes, CDE i automatitzacions, amb límit de despesa. Pilot guiat, amb una trucada. L’SDK de client continua gratuït.",
    "apiPrice": "{p} / mes, {n} comprovacions incloses i després {c} per comprovació",
    "ent": "Inici de sessió únic, acord de tractament de dades, SLA i instal·lació als teus servidors sense accés a internet. Sota demanda.",
    "entPrice": "Des de {p} / any",
    "onPrem": "Validador als teus servidors"
  },
  "faq": {
    "h2": "Preguntes",
    "items": [
      {
        "q": "Quin pla em convé?",
        "a": "Si obres i revises models, Gratuït. Si has de demostrar un model a un client, un informe puntual. Si lliures models a clients sovint, Pro. Si reps models de subcontractes, Projecte: un preu per a la teva empresa, amb totes les obres. Si sou més de cinc persones, Organització."
      },
      {
        "q": "El visor gratuït continuarà sent gratuït?",
        "a": "Sí. Tot el que funciona al navegador continua gratuït i sense límits: visor, mesurament, seccions, comparació, Health Score, 45 regles, IDS 1.0, BCF, exportació i l’SDK. Els plans de pagament només afegeixen el que necessita els nostres servidors o funciona en equip."
      },
      {
        "q": "Puc pagar avui?",
        "a": "Encara no. L’informe puntual i Pro surten a la venda el gener de 2027; Projecte, Organització i API comencen com a pilots guiats, amb una trucada. Deixa el teu correu i t’escrivim un cop, quan s’obri el teu pla. El que està marcat com aviat encara no està disponible."
      },
      {
        "q": "Què es desa als plans de pagament?",
        "a": "Només el que lliures: l’informe, el fitxer corregit i l’enllaç, en servidors de la UE. L’IFC original d’un informe no es desa mai. Al pla gratuït el teu navegador obre el fitxer, i no es puja si tu no ho decideixes."
      },
      {
        "q": "Paguen les meves subcontractes?",
        "a": "No. Les subcontractes comproven gratis els fitxers contra els teus requisits, al seu navegador, i mai no ocupen un usuari. Projecte el paga qui rep els lliuraments."
      },
      {
        "q": "El preu porta IVA?",
        "a": "Sí. El preu que veus és el que pagues. La factura mostra l’IVA a part, i una empresa d’un altre país de la UE amb número d’IVA vàlid paga el preu sense IVA."
      },
      {
        "q": "Puc recuperar els diners?",
        "a": "Sí. Escriu-nos dins dels 30 dies següents al primer pagament i t’ho tornem tot. No has de donar cap motiu."
      },
      {
        "q": "Què passa amb la meva feina si cancel·lo?",
        "a": "Mantens el pla fins que s’acabi el temps pagat. Després tens 90 dies per veure i descarregar el que tenies en línia; llavors ho esborrem, i t’avisem abans. El que hi ha al teu navegador s’hi queda."
      }
    ]
  },
  "dialog": {
    "title": "Llista d’espera de {plan}",
    "titleTalk": "Parlem de {plan}",
    "desc": "T’escrivim una vegada, quan s’obri aquest pla. Sense butlletins.",
    "email": "Correu de feina",
    "emailPh": "tu@empresa.cat",
    "role": "Sobretot",
    "roles": {
      "deliver": "Lliuro models a clients",
      "receive": "Rebo models de subcontractes",
      "build": "Desenvolupo programari a sobre",
      "other": "Altres"
    },
    "close": "Tancar",
    "join": "Apuntar-me",
    "saving": "Desant…",
    "ok": "Ja ets a la llista. T’escriurem una vegada, quan s’obri.",
    "err": "No s’ha pogut desar. Torna-ho a provar d’aquí a un moment."
  },
  "footer": {
    "privacy": "Privadesa",
    "terms": "Condicions",
    "onPrem": "Als teus servidors"
  }
}

const zh: PricingCopy = {
  "htmlLang": "zh",
  "meta": {
    "title": "价格 — IFC Viewer Online",
    "description": "浏览器中的一切都免费：IFC 查看器、Health Score、IDS、BCF。单次报告和 Pro 于 2027 年 1 月开售；项目、组织和 API 以有人陪同的试点开始。"
  },
  "nav": {
    "validator": "验证器",
    "sdk": "SDK",
    "blog": "博客",
    "open": "打开查看器",
    "theme": "切换浅色或深色"
  },
  "h1": "在浏览器中免费。用到我们的服务器时才付费。",
  "lead": "打开、测量和检查 IFC 文件永远免费。付费方案增加：客户可验证的报告、由我们为您打开的大文件，以及在项目中对您收到的每个文件的检查。",
  "status": "付费方案尚未开售，目前处于抢先体验阶段。标注“即将推出”的功能正在开发中；开放时我们会写信通知候补名单。",
  "pick": {
    "legend": "你用 IFC 文件做什么？",
    "roles": {
      "open": "偶尔打开并检查模型",
      "once": "向业主证明某个模型的质量",
      "solo": "独自向业主交付模型",
      "receive": "在项目中接收分包商的模型",
      "build": "基于它开发软件"
    },
    "why": {
      "free": "免费版就够用：查看器、Health Score、IDS 和 BCF。除非您选择上传，否则文件不会上传。",
      "report": "单次报告：在您的浏览器中检查一个模型，附带一个客户可以打开并验证的链接。",
      "pro": "Pro：找出模型之间的碰撞，判断哪些重要，并导出为 BCF、CSV 或 HTML 报告。最大 {convMax} MB 的大文件由我们为您打开{soon| · 即将推出}。",
      "project": "项目：分包商在发送前按您的要求自查，您只打开通过的文件。有人陪同的试点，先通一次电话。",
      "organization": "组织：为 25 人团队提供同样的交付控制，配公司模板。有人陪同的试点，先通一次电话。",
      "api": "API：同样的 IFC 与 IDS 检查，从您的平台调用，按次计费。有人陪同的试点，先通一次电话。客户端 SDK 依然免费。",
      "enterprise": "Enterprise：单点登录、DPA 和本地部署，按需提供。"
    },
    "see": "查看方案"
  },
  "plans": {
    "h2": "方案对比",
    "sub": "从偶尔检查一个模型，到管控项目中的每一次交付。",
    "show": "方案",
    "recommended": "适合你的工作"
  },
  "names": {
    "free": "免费",
    "report": "单次报告",
    "pro": "Pro",
    "project": "项目",
    "organization": "组织",
    "api": "API",
    "enterprise": "Enterprise"
  },
  "who": {
    "free": "任何有 IFC 文件的人",
    "pro": "个人",
    "project": "一家公司，所有项目"
  },
  "price": {
    "free": "{p}，永久",
    "month": "{p} / 月",
    "projectMonth": "每家公司 {p} / 月，含所有项目",
    "yearly": "按年付费 {y} / 月（每年 {t}）",
    "seats": "含 {n} 人；邀请和角色 · 即将推出",
    "soon": "抢先体验：尚未开售",
    "founder": "创始客户：选择年付的 Pro 或项目方案，第一年享 {n}% 折扣。名额 {t} 个，优惠于 {date}截止。第一年之后恢复正常价格。"
  },
  "groups": {
    "files": "文件与存储",
    "share": "与业主共享",
    "quality": "全团队质量",
    "contract": "自动化与合同"
  },
  "rows": {
    "browser": {
      "label": "浏览器中的一切",
      "note": "查看器、剖切、测量、比较、含 45 条规则的 Health Score、IDS 1.0、BCF、导出、嵌入 SDK。无需账号，不限次数；除非你选择上传，否则文件不会上传。永久免费。"
    },
    "storage": {
      "label": "在线保存于欧盟",
      "pro": "您的交付文件保存 90 天；项目 20 GB · 即将推出",
      "project": "50 GB · 即将推出"
    },
    "checks": {
      "label": "为您打开大文件",
      "pro": "最大 {convMax} MB，每月 {convMonth} 次{soon| · 即将推出}。现在可免费试用，文件最大 {freeMax} MB",
      "project": "每月 {projectMonth} 次{soon| · 即将推出}"
    },
    "link": {
      "label": "客户可以打开并验证的链接",
      "pro": "带您标志的可验证证书",
      "project": "一个包含您要求的链接：分包商无需账户，发送前免费自查文件。通过链接上传 · 即将推出"
    },
    "guests": {
      "label": "分包商",
      "project": "免费发送，从不占用席位"
    },
    "ids": {
      "label": "您的要求，在收到的每个文件上检查（即将推出）"
    },
    "history": {
      "label": "记录谁在何时发送了什么，以及为何被接受（即将推出）"
    },
    "seats": {
      "label": "团队人数",
      "pro": "1 人",
      "project": "含 5 个"
    },
    "dpa": {
      "label": "给法务团队的数据协议（按需提供）"
    }
  },
  "included": "包含",
  "notIncluded": "不包含",
  "cta": {
    "free": "打开查看器",
    "waitlist": "加入候补名单",
    "talk": "申请陪同试点",
  },
  "reception": {
    "h2": "面向更大的团队",
    "sub": "有五人以上接收模型的总包、开发商和业主。",
    "org": "{p} / 月起",
    "orgBody": "25 个席位，适用于您的所有项目。企业 IDS 模板、角色和项目组合报告 · 即将推出。",
    "body": "不再接收需要退回的模型。分包商在发送前免费按你的要求检查文件；你只接收合格的内容。与项目方案相同的流程，适合更大的团队。",
    "steps": [
      {
        "b": "发布你的要求",
        "t": "以每个项目的 IDS 形式，附链接或二维码，用于招标和合同。"
      },
      {
        "b": "分包商免费检查",
        "t": "在浏览器中完成，发送前修正。"
      },
      {
        "b": "交付链接",
        "t": "再次检查每个文件，并以 BCF 问题接受或拒绝（即将推出）。"
      },
      {
        "b": "每个供应商的记录：",
        "t": "交付次数、一次通过率、得分趋势（即将推出）。"
      },
      {
        "b": "可分享的报告",
        "t": "每次交付都有，留存备查（即将推出）。"
      }
    ]
  },
  "more": {
    "h2": "单次付费、二次开发或企业版",
    "report": "在您的浏览器中检查一个模型。报告和可验证链接保留 {n} 个月；原始 IFC 从不保存。无需订阅。",
    "reportPrice": "每个模型 {p} · 5 个 {q}",
    "api": "面向平台、CDE 与自动化流程的 IFC 和 IDS API 校验，可设消费上限。有人陪同的试点，先通一次电话。客户端 SDK 依然免费。",
    "apiPrice": "{p} / 月，含 {n} 次检查，超出后每次 {c}",
    "ent": "单点登录、数据处理协议、SLA，以及无需联网的本地部署选项。按需提供。",
    "entPrice": "{p} / 年起",
    "onPrem": "本地部署验证器"
  },
  "faq": {
    "h2": "常见问题",
    "items": [
      {
        "q": "哪个方案适合我？",
        "a": "如果你打开并检查模型，选免费版。如果需要向业主证明一个模型，选单次报告。如果经常向业主交付模型，选 Pro。如果接收分包商的模型，选项目：一家公司一个价格，含所有项目。超过五人，选组织。"
      },
      {
        "q": "免费查看器会一直免费吗？",
        "a": "会。在浏览器中运行的一切都保持免费且不限次数：查看器、测量、剖切、比较、Health Score、45 条规则、IDS 1.0、BCF、导出和 SDK。付费方案只增加需要我们服务器或团队协作的功能。"
      },
      {
        "q": "现在可以付费吗？",
        "a": "还不能。单次报告和 Pro 于 2027 年 1 月开售；项目、组织和 API 以有人陪同的试点开始，先通一次电话。留下邮箱，您的方案开放时我们只发一封邮件。标为即将推出的功能尚不可用。"
      },
      {
        "q": "付费方案会保存什么？",
        "a": "只保存您交付的内容：报告、修正后的文件和链接，存放在欧盟境内。报告所用的原始 IFC 从不保存。免费方案由您的浏览器打开文件；除非您选择上传，否则文件不会上传。"
      },
      {
        "q": "我的分包商需要付费吗？",
        "a": "不需要。分包商在浏览器中免费按你的要求检查文件，且不占用席位。项目方案由接收交付的一方付费。"
      },
      {
        "q": "价格含增值税吗？",
        "a": "含。您看到的价格就是您支付的价格。发票会单独列出增值税；欧盟其他国家持有有效增值税号的企业，支付不含税价格。"
      },
      {
        "q": "可以退款吗？",
        "a": "可以。在首次付款后 30 天内写信给我们，我们全额退还，无需说明理由。"
      },
      {
        "q": "如果取消，我的工作成果会怎样？",
        "a": "方案会保留到已付费的期限结束。之后您有 90 天时间查看和下载在线内容；然后我们会删除，并在删除前通知您。保存在您浏览器中的内容不受影响。"
      }
    ]
  },
  "dialog": {
    "title": "加入 {plan} 候补名单",
    "titleTalk": "咨询 {plan}",
    "desc": "方案开放时我们只发一封邮件。不发简报。",
    "email": "工作邮箱",
    "emailPh": "you@company.com",
    "role": "你的主要工作",
    "roles": {
      "deliver": "向业主交付模型",
      "receive": "接收分包商的模型",
      "build": "基于它开发自己的软件",
      "other": "其他"
    },
    "close": "关闭",
    "join": "加入",
    "saving": "正在保存…",
    "ok": "已加入名单。开放时我们会发一封邮件通知你。",
    "err": "保存失败，请稍后再试。"
  },
  "footer": {
    "privacy": "隐私",
    "terms": "条款",
    "onPrem": "本地部署"
  }
}

const ja: PricingCopy = {
  "htmlLang": "ja",
  "meta": {
    "title": "料金 — IFC Viewer Online",
    "description": "ブラウザで動くものはすべて無料：IFC ビューア、Health Score、IDS、BCF。単発レポートと Pro は 2027 年 1 月に販売開始。プロジェクト、組織、API はガイド付きパイロットから始めます。"
  },
  "nav": {
    "validator": "バリデータ",
    "sdk": "SDK",
    "blog": "ブログ",
    "open": "ビューアを開く",
    "theme": "ライト／ダーク切替"
  },
  "h1": "ブラウザでは無料。サーバーを使うときだけ有料。",
  "lead": "IFC ファイルを開く、測る、チェックするのはずっと無料です。有料プランでは、顧客が検証できるレポート、重いファイルの代行オープン、そしてプロジェクトでは受け取るすべてのファイルのチェックが加わります。",
  "status": "有料プランはまだ販売していません。アーリーアクセス中です。「近日公開」と表示した機能は開発中で、開始時にウェイトリストの方へご連絡します。",
  "pick": {
    "legend": "IFC ファイルで何をしていますか？",
    "roles": {
      "open": "ときどきモデルを開いて確認する",
      "once": "発注者にモデルの品質を証明する",
      "solo": "個人で発注者にモデルを納品する",
      "receive": "プロジェクトで協力会社からモデルを受け取る",
      "build": "その上にソフトウェアを開発する"
    },
    "why": {
      "free": "無料で十分です：ビューア、Health Score、IDS、BCF。ご自身で選ばない限り、ファイルはアップロードされません。",
      "report": "単発レポート：ブラウザで 1 つのモデルをチェックし、顧客が開いて検証できるリンクを付けます。",
      "pro": "Pro：モデル間の干渉を見つけ、重要なものを判断し、BCF・CSV・HTML レポートに書き出せます。{convMax} MB までの重いファイルの代行オープン{soon| · 近日公開}。",
      "project": "プロジェクト：協力会社は送る前にあなたの要件でチェックし、あなたは合格したものだけを開きます。通話付きのガイド付きパイロット。",
      "organization": "組織：25 人のチームで同じ納品管理を、会社テンプレートとともに。通話付きのガイド付きパイロット。",
      "api": "API：同じ IFC・IDS チェックをあなたのプラットフォームから呼び出し、チェックごとに課金。通話付きのガイド付きパイロット。クライアント SDK は無料のままです。",
      "enterprise": "Enterprise：シングルサインオン、DPA、オンプレミス。ご要望に応じて提供します。"
    },
    "see": "プランを見る"
  },
  "plans": {
    "h2": "プランの比較",
    "sub": "ときどきのモデル確認から、プロジェクトのすべての納品管理まで。",
    "show": "プラン",
    "recommended": "あなたの業務に合うプラン"
  },
  "names": {
    "free": "無料",
    "report": "単発レポート",
    "pro": "Pro",
    "project": "プロジェクト",
    "organization": "組織",
    "api": "API",
    "enterprise": "Enterprise"
  },
  "who": {
    "free": "IFC を扱うすべての人",
    "pro": "個人",
    "project": "1 社、すべてのプロジェクト"
  },
  "price": {
    "free": "{p}、ずっと",
    "month": "{p} / 月",
    "projectMonth": "1 社 {p} / 月、全プロジェクト込み",
    "yearly": "年払いで {y} / 月（年 {t}）",
    "seats": "{n} 人分を含む；招待とロール · 近日公開",
    "soon": "アーリーアクセス：まだ販売していません",
    "founder": "創業者顧客：Pro またはプロジェクトを年払いで契約すると初年度 {n}% オフ。枠は {t} 社、{date}で締め切ります。2 年目以降は通常価格です。"
  },
  "groups": {
    "files": "ファイルと保存",
    "share": "クライアントとの共有",
    "quality": "チーム全体の品質",
    "contract": "自動化と契約"
  },
  "rows": {
    "browser": {
      "label": "ブラウザでできるすべて",
      "note": "ビューア、断面、計測、比較、45 ルールの Health Score、IDS 1.0、BCF、エクスポート、埋め込み SDK。アカウント不要、制限なし。ご自身で選ばない限り、ファイルはアップロードされません。ずっと無料。"
    },
    "storage": {
      "label": "EU 内でオンライン保管",
      "pro": "納品物を 90 日間；プロジェクト用 20 GB · 近日公開",
      "project": "50 GB · 近日公開"
    },
    "checks": {
      "label": "重いファイルを代わりに開く",
      "pro": "{convMax} MB まで月 {convMonth} 回{soon| · 近日公開}。今は {freeMax} MB までのファイルを無料でお試しいただけます",
      "project": "月 {projectMonth} 回{soon| · 近日公開}"
    },
    "link": {
      "label": "顧客が開いて検証できるリンク",
      "pro": "自社ロゴ入りの検証可能な証明書",
      "project": "あなたの要件を入れたリンク：協力会社は送る前に、アカウントなしで無料で自分のファイルをチェックできます。リンクからのアップロード · 近日公開"
    },
    "guests": {
      "label": "協力会社",
      "project": "無料で送れて、席を使いません"
    },
    "ids": {
      "label": "あなたの要件を、受け取るすべてのファイルでチェック（近日公開）"
    },
    "history": {
      "label": "誰が何をいつ送り、なぜ受理されたかの記録（近日公開）"
    },
    "seats": {
      "label": "チームの人数",
      "pro": "1 人",
      "project": "5 席を含む"
    },
    "dpa": {
      "label": "法務向けのデータ契約（ご要望に応じて）"
    }
  },
  "included": "含まれる",
  "notIncluded": "含まれない",
  "cta": {
    "free": "ビューアを開く",
    "waitlist": "ウェイティングリストに登録",
    "talk": "ガイド付きパイロットを依頼",
  },
  "reception": {
    "h2": "より大きなチーム向け",
    "sub": "5 人を超えるチームでモデルを受け取るゼネコン、デベロッパー、発注者。",
    "org": "{p} / 月から",
    "orgBody": "25 席、すべてのプロジェクトで使えます。全社共通の IDS テンプレート、ロール、ポートフォリオレポート · 近日公開。",
    "body": "差し戻しが必要なモデルを受け取るのはもう終わりです。協力会社は送信前にあなたの要件で無料でファイルを検査し、あなたは適合したものだけを受け取ります。プロジェクトと同じ流れを、より大きなチームで。",
    "steps": [
      {
        "b": "要件を公開",
        "t": "プロジェクトごとの IDS として、入札や契約用のリンクや QR で。"
      },
      {
        "b": "協力会社は無料で検査",
        "t": "ブラウザで行い、送信前に修正します。"
      },
      {
        "b": "納品リンク",
        "t": "が各ファイルを再検査し、BCF の指摘付きで受け入れまたは差し戻します（近日公開）。"
      },
      {
        "b": "協力会社ごとの記録：",
        "t": "納品数、一度で受け入れられた数、スコアの推移（近日公開）。"
      },
      {
        "b": "共有できるレポート",
        "t": "を納品ごとに作成し、記録として保管します（近日公開）。"
      }
    ]
  },
  "more": {
    "h2": "単発払い、開発、または Enterprise",
    "report": "ブラウザで 1 つのモデルをチェック。レポートと検証可能なリンクは {n} か月保管し、元の IFC は保存しません。サブスクリプション不要。",
    "reportPrice": "1 モデル {p} · 5 モデル {q}",
    "api": "プラットフォーム、CDE、自動化向けの API による IFC・IDS 検証。支出上限付き。通話付きのガイド付きパイロット。クライアント側 SDK は無料のままです。",
    "apiPrice": "{p} / 月、{n} 回の検査を含み、超過分は 1 回 {c}",
    "ent": "シングルサインオン、データ処理契約、SLA、インターネット接続なしのオンプレミス。ご要望に応じて提供します。",
    "entPrice": "{p} / 年から",
    "onPrem": "オンプレミス版バリデータ"
  },
  "faq": {
    "h2": "よくある質問",
    "items": [
      {
        "q": "どのプランが合っていますか？",
        "a": "モデルを開いて確認するなら無料。発注者に 1 つのモデルを証明するなら単発レポート。定期的にモデルを納品するなら Pro。協力会社からモデルを受け取るならプロジェクト（1 社ひとつの料金で全プロジェクト込み）、5 人を超えるなら組織です。"
      },
      {
        "q": "無料のビューアはずっと無料ですか？",
        "a": "はい。ブラウザで動くものはすべて無料・無制限のままです：ビューア、計測、断面、比較、Health Score、45 ルール、IDS 1.0、BCF、エクスポート、SDK。有料プランは当社サーバーが必要なものやチームで使う機能だけを追加します。"
      },
      {
        "q": "今すぐ支払えますか？",
        "a": "まだです。単発レポートと Pro は 2027 年 1 月に販売開始、プロジェクト、組織、API は通話付きのガイド付きパイロットから始めます。メールを残していただければ、プランの開始時に一度だけご連絡します。近日公開と記した機能はまだ使えません。"
      },
      {
        "q": "有料プランでは何が保管されますか？",
        "a": "納品するものだけです：レポート、修正済みファイル、リンクを EU 内のサーバーに保管します。レポートの元の IFC は保存しません。無料プランではブラウザがファイルを開き、ご自身で選ばない限りアップロードされません。"
      },
      {
        "q": "協力会社は料金を払いますか？",
        "a": "いいえ。協力会社はブラウザで無料であなたの要件に照らしてファイルを検査し、席を使いません。プロジェクトの料金は納品を受け取る側が支払います。"
      },
      {
        "q": "価格に税は含まれますか？",
        "a": "はい。表示価格がお支払い額です。請求書には付加価値税を分けて記載します。有効な VAT 番号をお持ちの他の EU 加盟国の企業は、税抜価格になります。"
      },
      {
        "q": "返金してもらえますか？",
        "a": "はい。最初のお支払いから30日以内にご連絡いただければ、全額返金します。理由は不要です。"
      },
      {
        "q": "解約したら、作業内容はどうなりますか？",
        "a": "お支払い済みの期間が終わるまでプランを利用できます。その後90日間は、オンラインにあった内容の閲覧とダウンロードができます。その後、事前にお知らせしたうえで削除します。ブラウザー内のデータはそのまま残ります。"
      }
    ]
  },
  "dialog": {
    "title": "{plan} のウェイティングリスト",
    "titleTalk": "{plan} について相談する",
    "desc": "プラン開始時に一度だけご連絡します。ニュースレターは送りません。",
    "email": "仕事用メールアドレス",
    "emailPh": "you@company.co.jp",
    "role": "主な業務",
    "roles": {
      "deliver": "クライアントにモデルを納品",
      "receive": "協力会社からモデルを受け取る",
      "build": "自社ソフトに組み込む",
      "other": "その他"
    },
    "close": "閉じる",
    "join": "登録する",
    "saving": "保存中…",
    "ok": "登録しました。開始時に一度だけご連絡します。",
    "err": "保存できませんでした。しばらくしてからもう一度お試しください。"
  },
  "footer": {
    "privacy": "プライバシー",
    "terms": "利用規約",
    "onPrem": "オンプレミス"
  }
}

const th: PricingCopy = {
  "htmlLang": "th",
  "meta": {
    "title": "ราคา — IFC Viewer Online",
    "description": "ใช้ฟรีในเบราว์เซอร์: โปรแกรมดู IFC, Health Score, IDS, BCF รายงานและ Pro เริ่มขายมกราคม 2027 ส่วนโครงการ องค์กร และ API เริ่มแบบนำร่อง"
  },
  "nav": {
    "validator": "ตัวตรวจสอบ",
    "sdk": "SDK",
    "blog": "บล็อก",
    "open": "เปิดตัวดู",
    "theme": "สลับโหมดสว่างหรือมืด"
  },
  "h1": "ฟรีในเบราว์เซอร์ จ่ายเมื่อใช้เซิร์ฟเวอร์ของเรา",
  "lead": "การเปิด วัด และตรวจไฟล์ IFC ยังฟรีตลอดไป แผนแบบชำระเงินเพิ่มรายงานที่ลูกค้าตรวจสอบได้ ไฟล์ขนาดใหญ่ที่เราเปิดให้ และในโครงการ การตรวจทุกไฟล์ที่คุณได้รับ",
  "status": "แผนแบบชำระเงินยังไม่เปิดขาย อยู่ในช่วงทดลองใช้ก่อนเปิดตัว ฟีเจอร์ที่ระบุว่า “เร็ว ๆ นี้” กำลังพัฒนาอยู่ เราจะเขียนถึงผู้ที่อยู่ในรายชื่อรอเมื่อเปิด",
  "pick": {
    "legend": "คุณใช้ไฟล์ IFC ทำอะไร",
    "roles": {
      "open": "เปิดและตรวจโมเดลเป็นครั้งคราว",
      "once": "พิสูจน์คุณภาพโมเดลให้ลูกค้าเห็น",
      "solo": "ส่งมอบโมเดลให้ลูกค้าด้วยตัวเอง",
      "receive": "รับโมเดลจากผู้รับเหมาช่วงในโครงการ",
      "build": "พัฒนาซอฟต์แวร์ต่อยอด"
    },
    "why": {
      "free": "แผนฟรีก็เพียงพอ: โปรแกรมดู, Health Score, IDS และ BCF ไฟล์ของคุณจะไม่ถูกอัปโหลด เว้นแต่คุณจะเลือกเอง",
      "report": "รายงานครั้งเดียว: ตรวจหนึ่งโมเดลในเบราว์เซอร์ของคุณ พร้อมลิงก์ที่ลูกค้าเปิดและตรวจสอบได้",
      "pro": "Pro: หาจุดชนระหว่างโมเดล ตัดสินว่าจุดไหนสำคัญ แล้วส่งออกเป็น BCF, CSV หรือรายงาน HTML ไฟล์ใหญ่สูงสุด {convMax} MB ที่เราเปิดให้{soon| · เร็ว ๆ นี้}",
      "project": "โครงการ: ผู้รับเหมาช่วงตรวจตามข้อกำหนดของคุณก่อนส่ง และคุณเปิดเฉพาะไฟล์ที่ผ่าน โครงการนำร่องที่มีคนดูแล พร้อมโทรคุย",
      "organization": "องค์กร: การควบคุมการส่งมอบแบบเดียวกันสำหรับทีม 25 คน พร้อมเทมเพลตของบริษัท โครงการนำร่องที่มีคนดูแล พร้อมโทรคุย",
      "api": "API: การตรวจ IFC และ IDS แบบเดียวกัน เรียกจากแพลตฟอร์มของคุณ คิดราคาต่อครั้ง โครงการนำร่องที่มีคนดูแล พร้อมโทรคุย SDK ฝั่งไคลเอนต์ยังฟรี",
      "enterprise": "Enterprise: การลงชื่อเข้าใช้ครั้งเดียว, DPA และติดตั้งในองค์กร ตามคำขอ"
    },
    "see": "ดูแผน"
  },
  "plans": {
    "h2": "เปรียบเทียบแผน",
    "sub": "ตั้งแต่ตรวจโมเดลเป็นครั้งคราว ไปจนถึงควบคุมการส่งมอบทุกครั้งในโครงการ",
    "show": "แผน",
    "recommended": "เหมาะกับงานของคุณ"
  },
  "names": {
    "free": "ฟรี",
    "report": "รายงานครั้งเดียว",
    "pro": "Pro",
    "project": "โครงการ",
    "organization": "องค์กร",
    "api": "API",
    "enterprise": "Enterprise"
  },
  "who": {
    "free": "ทุกคนที่มีไฟล์ IFC",
    "pro": "หนึ่งคน",
    "project": "หนึ่งบริษัท ทุกโครงการ"
  },
  "price": {
    "free": "{p} ตลอดไป",
    "month": "{p} / เดือน",
    "projectMonth": "{p} ต่อบริษัท / เดือน รวมทุกโครงการ",
    "yearly": "{y} / เดือน เมื่อชำระรายปี ({t} ต่อปี)",
    "seats": "รวม {n} คน; การเชิญและบทบาท · เร็ว ๆ นี้",
    "soon": "ทดลองใช้ก่อนเปิดตัว: ยังไม่เปิดขาย",
    "founder": "ลูกค้าผู้ก่อตั้ง: ส่วนลด {n}% ในปีแรกสำหรับ Pro หรือโครงการแบบชำระรายปี มี {t} ที่ และข้อเสนอปิดวันที่ {date} หลังปีแรกใช้ราคาปกติ"
  },
  "groups": {
    "files": "ไฟล์และพื้นที่เก็บ",
    "share": "แชร์กับลูกค้า",
    "quality": "คุณภาพทั้งทีม",
    "contract": "ระบบอัตโนมัติและสัญญา"
  },
  "rows": {
    "browser": {
      "label": "ทุกอย่างในเบราว์เซอร์ของคุณ",
      "note": "โปรแกรมดู, ภาพตัด, การวัด, การเปรียบเทียบ, Health Score 45 กฎ, IDS 1.0, BCF, การส่งออก, SDK สำหรับฝัง ไม่ต้องมีบัญชีและไม่จำกัด ไฟล์จะไม่ถูกอัปโหลด เว้นแต่คุณจะเลือกเอง ฟรีตลอดไป"
    },
    "storage": {
      "label": "เก็บออนไลน์ใน EU",
      "pro": "ไฟล์ส่งมอบของคุณ 90 วัน; 20 GB สำหรับโครงการของคุณ · เร็ว ๆ นี้",
      "project": "50 GB · เร็ว ๆ นี้"
    },
    "checks": {
      "label": "ไฟล์ใหญ่ที่เราเปิดให้",
      "pro": "สูงสุด {convMax} MB, {convMonth} ครั้งต่อเดือน{soon| · เร็ว ๆ นี้} วันนี้ลองใช้ได้ฟรีกับไฟล์สูงสุด {freeMax} MB",
      "project": "{projectMonth} ครั้งต่อเดือน{soon| · เร็ว ๆ นี้}"
    },
    "link": {
      "label": "ลิงก์ที่ลูกค้าเปิดและตรวจสอบได้",
      "pro": "ใบรับรองที่ตรวจสอบได้พร้อมโลโก้ของคุณ",
      "project": "ลิงก์ที่มีข้อกำหนดของคุณ: ผู้รับเหมาช่วงตรวจไฟล์ของตนฟรีก่อนส่ง โดยไม่ต้องมีบัญชี การอัปโหลดผ่านลิงก์ · เร็ว ๆ นี้"
    },
    "guests": {
      "label": "ผู้รับเหมาช่วง",
      "project": "ส่งได้ฟรีและไม่ใช้ที่นั่ง"
    },
    "ids": {
      "label": "ข้อกำหนดของคุณ ตรวจทุกไฟล์ที่ได้รับ (เร็ว ๆ นี้)"
    },
    "history": {
      "label": "บันทึกว่าใครส่งอะไร เมื่อไร และทำไมจึงรับ (เร็ว ๆ นี้)"
    },
    "seats": {
      "label": "คนในทีมของคุณ",
      "pro": "1 คน",
      "project": "รวม 5 คน"
    },
    "dpa": {
      "label": "สัญญาข้อมูลสำหรับฝ่ายกฎหมาย (ตามคำขอ)"
    }
  },
  "included": "รวมอยู่",
  "notIncluded": "ไม่รวม",
  "cta": {
    "free": "เปิดตัวดู",
    "waitlist": "เข้ารายชื่อรอ",
    "talk": "ขอโครงการนำร่อง",
  },
  "reception": {
    "h2": "สำหรับทีมที่ใหญ่ขึ้น",
    "sub": "ผู้รับเหมาหลัก ผู้พัฒนาโครงการ และเจ้าของ ที่มีคนรับโมเดลมากกว่าห้าคน",
    "org": "เริ่มต้น {p} / เดือน",
    "orgBody": "ผู้ใช้ 25 คน สำหรับทุกโครงการของคุณ เทมเพลต IDS ขององค์กร บทบาทผู้ใช้ และรายงานภาพรวม · เร็ว ๆ นี้",
    "body": "เลิกรับโมเดลที่ต้องส่งกลับไปแก้ ผู้รับเหมาช่วงตรวจไฟล์ของตนกับข้อกำหนดของคุณฟรีก่อนส่ง คุณจะได้รับเฉพาะไฟล์ที่ผ่าน ขั้นตอนเดียวกับแผนโครงการ สำหรับทีมที่ใหญ่ขึ้น",
    "steps": [
      {
        "b": "เผยแพร่ข้อกำหนดของคุณ",
        "t": "เป็น IDS ของแต่ละโครงการ พร้อมลิงก์หรือ QR สำหรับการประกวดราคาและสัญญา"
      },
      {
        "b": "ผู้รับเหมาช่วงตรวจได้ฟรี",
        "t": "ในเบราว์เซอร์ และแก้ไขก่อนส่ง"
      },
      {
        "b": "ลิงก์ส่งมอบ",
        "t": "ตรวจแต่ละไฟล์อีกครั้ง และรับหรือปฏิเสธพร้อมประเด็น BCF (เร็ว ๆ นี้)"
      },
      {
        "b": "ประวัติของผู้ส่งแต่ละราย:",
        "t": "จำนวนการส่งมอบ ผ่านในครั้งแรก แนวโน้มคะแนน (เร็ว ๆ นี้)"
      },
      {
        "b": "รายงานที่แชร์ได้",
        "t": "สำหรับทุกการส่งมอบ เก็บไว้เป็นหลักฐาน (เร็ว ๆ นี้)"
      }
    ]
  },
  "more": {
    "h2": "จ่ายครั้งเดียว พัฒนาต่อยอด หรือ Enterprise",
    "report": "ตรวจหนึ่งโมเดลในเบราว์เซอร์ของคุณ รายงานและลิงก์ที่ตรวจสอบได้เก็บไว้ {n} เดือน ไม่เคยเก็บ IFC ต้นฉบับ ไม่ต้องสมัครสมาชิก",
    "reportPrice": "{p} ต่อโมเดล · 5 โมเดล {q}",
    "api": "ตรวจสอบ IFC และ IDS ผ่าน API สำหรับแพลตฟอร์ม CDE และระบบอัตโนมัติ มีเพดานค่าใช้จ่าย โครงการนำร่องที่มีคนดูแล พร้อมโทรคุย SDK ฝั่งไคลเอนต์ยังฟรี",
    "apiPrice": "{p} / เดือน รวมการตรวจ {n} ครั้ง จากนั้น {c} ต่อครั้ง",
    "ent": "การลงชื่อเข้าใช้ครั้งเดียว ข้อตกลงการประมวลผลข้อมูล SLA และตัวเลือกติดตั้งในองค์กรโดยไม่ต้องเชื่อมต่ออินเทอร์เน็ต ตามคำขอ",
    "entPrice": "เริ่มต้น {p} / ปี",
    "onPrem": "ตัวตรวจสอบแบบติดตั้งในองค์กร"
  },
  "faq": {
    "h2": "คำถามที่พบบ่อย",
    "items": [
      {
        "q": "แผนไหนเหมาะกับฉัน?",
        "a": "ถ้าคุณเปิดและตรวจโมเดล ใช้แผนฟรี ถ้าต้องพิสูจน์โมเดลหนึ่งไฟล์ให้ลูกค้า ใช้รายงานครั้งเดียว ถ้าส่งมอบโมเดลให้ลูกค้าเป็นประจำ ใช้ Pro ถ้ารับโมเดลจากผู้รับเหมาช่วง ใช้แผนโครงการ: ราคาเดียวต่อบริษัท รวมทุกโครงการ หากมีมากกว่าห้าคน ใช้แผนองค์กร"
      },
      {
        "q": "โปรแกรมดูฟรีจะฟรีต่อไปไหม?",
        "a": "ใช่ ทุกอย่างที่ทำงานในเบราว์เซอร์ยังคงฟรีและไม่จำกัด: โปรแกรมดู การวัด ภาพตัด การเปรียบเทียบ Health Score 45 กฎ IDS 1.0 BCF การส่งออก และ SDK แผนแบบชำระเงินเพิ่มเฉพาะสิ่งที่ต้องใช้เซิร์ฟเวอร์ของเราหรือทำงานเป็นทีม"
      },
      {
        "q": "ชำระเงินวันนี้ได้ไหม?",
        "a": "ยังไม่ได้ รายงานครั้งเดียวและ Pro เริ่มขายมกราคม 2027 ส่วนโครงการ องค์กร และ API เริ่มแบบโครงการนำร่องที่มีคนดูแล พร้อมโทรคุย ฝากอีเมลไว้ แล้วเราจะเขียนถึงคุณครั้งเดียวเมื่อแผนเปิด ฟีเจอร์ที่ระบุว่าเร็ว ๆ นี้ยังใช้ไม่ได้"
      },
      {
        "q": "แผนแบบชำระเงินเก็บอะไรไว้บ้าง?",
        "a": "เฉพาะสิ่งที่คุณส่งมอบ: รายงาน ไฟล์ที่แก้แล้ว และลิงก์ บนเซิร์ฟเวอร์ใน EU ไม่เคยเก็บ IFC ต้นฉบับของรายงาน ในแผนฟรี เบราว์เซอร์ของคุณเปิดไฟล์เอง และไฟล์จะไม่ถูกอัปโหลด เว้นแต่คุณจะเลือกเอง"
      },
      {
        "q": "ผู้รับเหมาช่วงของฉันต้องจ่ายไหม?",
        "a": "ไม่ต้อง ผู้รับเหมาช่วงตรวจไฟล์กับข้อกำหนดของคุณได้ฟรีในเบราว์เซอร์ และไม่นับเป็นผู้ใช้ แผนโครงการชำระโดยฝ่ายที่รับการส่งมอบ"
      },
      {
        "q": "ราคารวมภาษีมูลค่าเพิ่มหรือไม่?",
        "a": "รวมแล้ว ราคาที่เห็นคือราคาที่คุณจ่าย ใบแจ้งหนี้จะแสดงภาษีมูลค่าเพิ่มแยกไว้ และบริษัทในประเทศ EU อื่นที่มีเลข VAT ที่ใช้ได้จะจ่ายราคาไม่รวมภาษี"
      },
      {
        "q": "ขอเงินคืนได้หรือไม่?",
        "a": "ได้ เขียนถึงเราภายใน 30 วันหลังการชำระเงินครั้งแรก แล้วเราจะคืนเงินให้เต็มจำนวน โดยไม่ต้องบอกเหตุผล"
      },
      {
        "q": "ถ้ายกเลิก งานของฉันจะเป็นอย่างไร?",
        "a": "คุณใช้แผนได้จนสิ้นสุดระยะเวลาที่ชำระไว้ หลังจากนั้นมีเวลา 90 วันในการดูและดาวน์โหลดสิ่งที่เก็บไว้ออนไลน์ แล้วเราจะลบออกโดยแจ้งให้ทราบก่อน ส่วนที่อยู่ในเบราว์เซอร์ของคุณจะยังคงอยู่"
      }
    ]
  },
  "dialog": {
    "title": "รายชื่อรอ {plan}",
    "titleTalk": "คุยกับเราเรื่อง {plan}",
    "desc": "เราจะเขียนถึงคุณครั้งเดียวเมื่อแผนนี้เปิด ไม่มีจดหมายข่าว",
    "email": "อีเมลที่ทำงาน",
    "emailPh": "you@company.com",
    "role": "งานหลักของคุณ",
    "roles": {
      "deliver": "ส่งมอบโมเดลให้ลูกค้า",
      "receive": "รับโมเดลจากผู้รับเหมาช่วง",
      "build": "พัฒนาซอฟต์แวร์ต่อยอด",
      "other": "อื่น ๆ"
    },
    "close": "ปิด",
    "join": "เข้ารายชื่อ",
    "saving": "กำลังบันทึก…",
    "ok": "คุณอยู่ในรายชื่อแล้ว เราจะเขียนถึงคุณครั้งเดียวเมื่อเปิด",
    "err": "บันทึกไม่สำเร็จ ลองอีกครั้งในอีกสักครู่"
  },
  "footer": {
    "privacy": "ความเป็นส่วนตัว",
    "terms": "ข้อกำหนด",
    "onPrem": "ติดตั้งในองค์กร"
  }
}

// {convMax}, {convMonth} and {soon|…}: src/lib/plans/conversion-limits.ts.
export const COPY: Record<PricingLang, PricingCopy> = fillConversionDeep({ en, es, de, fr, pt, it, ca, zh, ja, th }, BUY_ONLINE)
