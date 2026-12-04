// ─── Pricing page copy ×10 ────────────────────────────────────────────────────
// `{p}`, `{q}`, `{y}`, `{t}`, `{n}`, `{m}`, `{c}`, `{plan}` are filled by the
// generator with numbers and prices already formatted for the language. Pro, API
// and Enterprise stay in English everywhere (product names); Free, One-off
// report, Project and Organization are translated because they describe the plan.
// Prices and plans follow D-370. Paid plans are early access: anything not built
// yet is labelled "coming" in every language.

import type { PricingLang } from '../../../src/lib/pricing/pricing-paths'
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
  cta: { free: string; waitlist: string; talk: string; reserve: string }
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
    "description": "Everything in your browser is free: IFC viewer, Health Score, IDS, BCF. Paid plans — one-off report, Pro, Project, Organization and API — are in early access."
  },
  "nav": {
    "validator": "Validator",
    "sdk": "SDK",
    "blog": "Blog",
    "open": "Open the viewer",
    "theme": "Switch light or dark"
  },
  "h1": "Free in your browser. Paid when our servers work for you.",
  "lead": "Opening, measuring and checking IFC files stays free for good. Paid plans add EU storage, links for your client, team quality gates and a desk that receives deliveries from your supply chain.",
  "status": "Paid plans are not on sale yet: they are in early access. Features marked as coming are being built; the waitlist gets them first, with the founding offer.",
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
      "free": "Free covers it: viewer, Health Score, IDS and BCF, with nothing uploaded.",
      "report": "One-off report: one model checked on our servers, with a report you can share.",
      "pro": "Pro: reports with your logo, large files on our servers and projects in the cloud.",
      "project": "Project: your IDS requirements per project and a delivery link that checks before you accept.",
      "organization": "Organization: every project, with company IDS templates and roles.",
      "api": "API: IFC and IDS checks for your platform, paid per check. The client SDK stays free.",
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
    "project": "Per active project"
  },
  "price": {
    "free": "{p}, forever",
    "month": "{p} / month",
    "projectMonth": "{p} per active project / month",
    "yearly": "{y} / month billed yearly ({t} a year)",
    "seats": "{n} seats included",
    "soon": "Early access: not on sale yet",
    "founder": "Founding offer for Project and Organization: {n}% off for {m} months for the first {t} customers, in exchange for a published case study."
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
      "note": "Viewer, sections, measuring, comparing, Health Score with 44 rules, IDS 1.0, BCF, export, embed SDK. No account and no limits; files never leave your browser. Free forever."
    },
    "storage": {
      "label": "Cloud storage in the EU (coming)",
      "pro": "20 GB",
      "project": "100 GB"
    },
    "checks": {
      "label": "Checks on our servers (coming)",
      "pro": "20 a month, files up to 1 GB",
      "project": "150 a month"
    },
    "link": {
      "label": "Shareable report and delivery link (coming)",
      "pro": "Reports with your logo",
      "project": "Delivery link that checks before accepting"
    },
    "guests": {
      "label": "Subcontractors who deliver",
      "project": "Unlimited and free, not counted as seats"
    },
    "ids": {
      "label": "IDS requirements per project, checked on every delivery (coming)"
    },
    "history": {
      "label": "Auditable delivery history (coming)"
    },
    "seats": {
      "label": "Seats",
      "pro": "1 person",
      "project": "5 included"
    },
    "dpa": {
      "label": "Data processing agreement"
    }
  },
  "included": "Included",
  "notIncluded": "Not included",
  "cta": {
    "free": "Open the viewer",
    "waitlist": "Join the waitlist",
    "talk": "Talk to us",
    "reserve": "Reserve launch price"
  },
  "reception": {
    "h2": "For firms with many projects",
    "sub": "Contractors, developers and owners who receive models across several projects.",
    "org": "From {p} / month",
    "orgBody": "Unlimited projects, 25 seats, company IDS templates, roles and portfolio reports.",
    "body": "Stop receiving models you have to send back. Your subcontractors check their files free against your requirements before sending; you only receive what complies. The same flow as Project, across every project.",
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
    "report": "One model checked on our servers, with a shareable report kept for {n} months. No subscription.",
    "reportPrice": "{p} per model · 5 for {q}",
    "api": "IFC and IDS validation by API for platforms, CDEs and automations, with a spending cap. The client-side SDK stays free.",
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
        "a": "If you open and check models, Free. If you need to prove one model to a client, a one-off report. If you send models to clients regularly, Pro. If you receive models from subcontractors on a project, Project; across many projects, Organization."
      },
      {
        "q": "Will the free viewer stay free?",
        "a": "Yes. Everything that runs in your browser stays free, with no limits: viewer, measuring, sections, comparing, Health Score, 44 rules, IDS 1.0, BCF, export and the SDK. Paid plans only add what needs our servers or works across a team."
      },
      {
        "q": "Can I pay today?",
        "a": "Not yet. Paid plans are in early access and open to the waitlist first. Leave your email and we write once, when your plan opens. Features marked as coming are not available yet."
      },
      {
        "q": "Where are files stored on paid plans?",
        "a": "On servers in the EU. On the free plan nothing is uploaded: your browser opens the file."
      },
      {
        "q": "Do my subcontractors pay?",
        "a": "No. Subcontractors check their files against your requirements free, in their browser, and never take a seat. Project is paid by whoever receives the deliveries."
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
    "description": "Todo lo que corre en tu navegador es gratis: visor IFC, Health Score, IDS y BCF. Los planes de pago (informe puntual, Pro, Proyecto, Organización y API) están en acceso anticipado."
  },
  "nav": {
    "validator": "Validador",
    "sdk": "SDK",
    "blog": "Blog",
    "open": "Abrir el visor",
    "theme": "Cambiar a claro u oscuro"
  },
  "h1": "Gratis en tu navegador. De pago cuando trabajan nuestros servidores.",
  "lead": "Abrir, medir y revisar IFC sigue siendo gratis para siempre. Los planes de pago añaden almacenamiento en la UE, enlaces para tu cliente, control de calidad del equipo y una bandeja que recibe las entregas de tus subcontratas.",
  "status": "Los planes de pago aún no están a la venta: están en acceso anticipado. Lo marcado como «próximamente» se está construyendo; la lista de espera lo recibe primero, con la oferta de fundador.",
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
      "free": "Te basta el gratuito: visor, Health Score, IDS y BCF, sin subir nada.",
      "report": "Informe puntual: un modelo revisado en nuestros servidores, con un informe que puedes compartir.",
      "pro": "Pro: informes con tu logo, archivos grandes en nuestros servidores y proyectos en la nube.",
      "project": "Proyecto: tus requisitos IDS por proyecto y un enlace de entrega que comprueba antes de aceptar.",
      "organization": "Organización: todos tus proyectos, con plantillas IDS de empresa y roles.",
      "api": "API: comprobaciones IFC e IDS para tu plataforma, pago por chequeo. El SDK de cliente sigue siendo gratis.",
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
    "project": "Por proyecto activo"
  },
  "price": {
    "free": "{p}, para siempre",
    "month": "{p} / mes",
    "projectMonth": "{p} por proyecto activo / mes",
    "yearly": "{y} / mes con pago anual ({t} al año)",
    "seats": "{n} usuarios incluidos",
    "soon": "Acceso anticipado: aún no está a la venta",
    "founder": "Oferta de fundador para Proyecto y Organización: {n} % de descuento durante {m} meses para los {t} primeros clientes, a cambio de un caso publicado."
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
      "note": "Visor, secciones, medición, comparación, Health Score con 44 reglas, IDS 1.0, BCF, exportación y SDK para incrustar. Sin cuenta y sin límites; los archivos no salen de tu navegador. Gratis para siempre."
    },
    "storage": {
      "label": "Almacenamiento en la nube de la UE (próximamente)",
      "pro": "20 GB",
      "project": "100 GB"
    },
    "checks": {
      "label": "Chequeos en nuestros servidores (próximamente)",
      "pro": "20 al mes, archivos de hasta 1 GB",
      "project": "150 al mes"
    },
    "link": {
      "label": "Informe compartible y enlace de entrega (próximamente)",
      "pro": "Informes con tu logo",
      "project": "Enlace de entrega que comprueba antes de aceptar"
    },
    "guests": {
      "label": "Subcontratas que entregan",
      "project": "Ilimitadas y gratis, no cuentan como usuarios"
    },
    "ids": {
      "label": "Requisitos IDS por proyecto, comprobados en cada entrega (próximamente)"
    },
    "history": {
      "label": "Historial de entregas auditable (próximamente)"
    },
    "seats": {
      "label": "Usuarios",
      "pro": "1 persona",
      "project": "5 incluidos"
    },
    "dpa": {
      "label": "Acuerdo de encargo de tratamiento de datos"
    }
  },
  "included": "Incluido",
  "notIncluded": "No incluido",
  "cta": {
    "free": "Abrir el visor",
    "waitlist": "Apuntarme a la lista",
    "talk": "Hablar con nosotros",
    "reserve": "Reservar precio de lanzamiento"
  },
  "reception": {
    "h2": "Para empresas con muchas obras",
    "sub": "Constructoras, promotoras y propiedades que reciben modelos en varias obras.",
    "org": "Desde {p} / mes",
    "orgBody": "Proyectos ilimitados, 25 usuarios, plantillas IDS de empresa, roles e informes de cartera.",
    "body": "Deja de recibir modelos que tienes que devolver. Tus subcontratas comprueban gratis sus archivos contra tus requisitos antes de enviarlos; solo recibes lo que cumple. El mismo flujo que Proyecto, en todas tus obras.",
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
    "report": "Un modelo revisado en nuestros servidores, con un informe compartible que se guarda {n} meses. Sin suscripción.",
    "reportPrice": "{p} por modelo · 5 por {q}",
    "api": "Validación IFC e IDS por API para plataformas, CDE y automatizaciones, con tope de gasto. El SDK de cliente sigue siendo gratis.",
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
        "a": "Si abres y revisas modelos, Gratis. Si necesitas demostrar un modelo a un cliente, un informe puntual. Si entregas modelos a clientes con frecuencia, Pro. Si recibes modelos de subcontratas en una obra, Proyecto; en muchas obras, Organización."
      },
      {
        "q": "¿El visor gratuito seguirá siendo gratis?",
        "a": "Sí. Todo lo que corre en tu navegador sigue gratis y sin límites: visor, medición, secciones, comparación, Health Score, 44 reglas, IDS 1.0, BCF, exportación y el SDK. Los planes de pago solo añaden lo que necesita nuestros servidores o funciona en equipo."
      },
      {
        "q": "¿Puedo pagar hoy?",
        "a": "Todavía no. Los planes de pago están en acceso anticipado y abren primero a la lista de espera. Deja tu correo y te escribimos una vez, cuando abra tu plan. Lo marcado como «próximamente» aún no está disponible."
      },
      {
        "q": "¿Dónde se guardan los archivos en los planes de pago?",
        "a": "En servidores de la UE. En el plan gratuito no se sube nada: tu navegador abre el archivo."
      },
      {
        "q": "¿Pagan mis subcontratas?",
        "a": "No. Las subcontratas comprueban gratis sus archivos contra tus requisitos, en su navegador, y nunca ocupan un usuario. Proyecto lo paga quien recibe las entregas."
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
    "description": "Alles im Browser ist kostenlos: IFC-Viewer, Health Score, IDS, BCF. Die bezahlten Pläne – Einzelbericht, Pro, Projekt, Organisation und API – sind im Early Access."
  },
  "nav": {
    "validator": "Validator",
    "sdk": "SDK",
    "blog": "Blog",
    "open": "Viewer öffnen",
    "theme": "Hell oder dunkel"
  },
  "h1": "Kostenlos im Browser. Kostenpflichtig, wenn unsere Server arbeiten.",
  "lead": "IFC-Dateien öffnen, messen und prüfen bleibt dauerhaft kostenlos. Die bezahlten Pläne ergänzen Speicher in der EU, Links für Ihren Auftraggeber, Qualitätsprüfung im Team und einen Eingang für Lieferungen Ihrer Nachunternehmer.",
  "status": "Die bezahlten Pläne sind noch nicht im Verkauf, sondern im Early Access. Als „demnächst“ markierte Funktionen sind in Entwicklung; die Warteliste bekommt sie zuerst, mit dem Gründerangebot.",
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
      "free": "Kostenlos reicht: Viewer, Health Score, IDS und BCF, ohne Upload.",
      "report": "Einzelbericht: ein Modell, geprüft auf unseren Servern, mit einem teilbaren Bericht.",
      "pro": "Pro: Berichte mit Ihrem Logo, große Dateien auf unseren Servern und Projekte in der Cloud.",
      "project": "Projekt: Ihre IDS-Anforderungen je Projekt und ein Lieferlink, der vor der Annahme prüft.",
      "organization": "Organisation: alle Projekte, mit firmenweiten IDS-Vorlagen und Rollen.",
      "api": "API: IFC- und IDS-Prüfungen für Ihre Plattform, bezahlt pro Prüfung. Das Client-SDK bleibt kostenlos.",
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
    "project": "Je aktivem Projekt"
  },
  "price": {
    "free": "{p}, dauerhaft",
    "month": "{p} / Monat",
    "projectMonth": "{p} je aktivem Projekt / Monat",
    "yearly": "{y} / Monat bei jährlicher Zahlung ({t} pro Jahr)",
    "seats": "{n} Nutzer inklusive",
    "soon": "Early Access: noch nicht im Verkauf",
    "founder": "Gründerangebot für Projekt und Organisation: {n} % Rabatt für {m} Monate für die ersten {t} Kunden, gegen eine veröffentlichte Fallstudie."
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
      "note": "Viewer, Schnitte, Messen, Vergleichen, Health Score mit 44 Regeln, IDS 1.0, BCF, Export, Embed-SDK. Ohne Konto und ohne Limits; Dateien verlassen Ihren Browser nie. Dauerhaft kostenlos."
    },
    "storage": {
      "label": "Cloud-Speicher in der EU (demnächst)",
      "pro": "20 GB",
      "project": "100 GB"
    },
    "checks": {
      "label": "Prüfungen auf unseren Servern (demnächst)",
      "pro": "20 pro Monat, Dateien bis 1 GB",
      "project": "150 pro Monat"
    },
    "link": {
      "label": "Teilbarer Bericht und Lieferlink (demnächst)",
      "pro": "Berichte mit Ihrem Logo",
      "project": "Lieferlink, der vor der Annahme prüft"
    },
    "guests": {
      "label": "Liefernde Nachunternehmer",
      "project": "Unbegrenzt und kostenlos, zählen nicht als Nutzer"
    },
    "ids": {
      "label": "IDS-Anforderungen je Projekt, bei jeder Lieferung geprüft (demnächst)"
    },
    "history": {
      "label": "Nachvollziehbare Lieferhistorie (demnächst)"
    },
    "seats": {
      "label": "Nutzer",
      "pro": "1 Person",
      "project": "5 inklusive"
    },
    "dpa": {
      "label": "Auftragsverarbeitungsvertrag"
    }
  },
  "included": "Enthalten",
  "notIncluded": "Nicht enthalten",
  "cta": {
    "free": "Viewer öffnen",
    "waitlist": "Auf die Warteliste",
    "talk": "Kontakt aufnehmen",
    "reserve": "Startpreis sichern"
  },
  "reception": {
    "h2": "Für Unternehmen mit vielen Projekten",
    "sub": "Bauunternehmen, Projektentwickler und Bauherren, die Modelle in mehreren Projekten erhalten.",
    "org": "Ab {p} / Monat",
    "orgBody": "Unbegrenzte Projekte, 25 Nutzer, firmenweite IDS-Vorlagen, Rollen und Portfolio-Berichte.",
    "body": "Schluss mit Modellen, die Sie zurückschicken müssen. Ihre Nachunternehmer prüfen ihre Dateien kostenlos gegen Ihre Anforderungen, bevor sie liefern; Sie erhalten nur, was passt. Derselbe Ablauf wie bei Projekt, über alle Projekte.",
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
    "report": "Ein Modell, geprüft auf unseren Servern, mit einem teilbaren Bericht, der {n} Monate gespeichert bleibt. Kein Abo.",
    "reportPrice": "{p} pro Modell · 5 für {q}",
    "api": "IFC- und IDS-Validierung per API für Plattformen, CDEs und Automatisierungen, mit Ausgabenlimit. Das clientseitige SDK bleibt kostenlos.",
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
        "a": "Wenn Sie Modelle öffnen und prüfen: Kostenlos. Wenn Sie einem Auftraggeber ein Modell belegen müssen: ein Einzelbericht. Wenn Sie regelmäßig Modelle liefern: Pro. Wenn Sie in einem Projekt Modelle von Nachunternehmern erhalten: Projekt; in vielen Projekten: Organisation."
      },
      {
        "q": "Bleibt der kostenlose Viewer kostenlos?",
        "a": "Ja. Alles, was im Browser läuft, bleibt kostenlos und ohne Limits: Viewer, Messen, Schnitte, Vergleichen, Health Score, 44 Regeln, IDS 1.0, BCF, Export und das SDK. Bezahlte Pläne ergänzen nur, was unsere Server braucht oder im Team funktioniert."
      },
      {
        "q": "Kann ich heute zahlen?",
        "a": "Noch nicht. Die bezahlten Pläne sind im Early Access und öffnen zuerst für die Warteliste. Hinterlassen Sie Ihre E-Mail; wir schreiben einmal, wenn Ihr Plan startet. Als „demnächst“ markierte Funktionen sind noch nicht verfügbar."
      },
      {
        "q": "Wo liegen die Dateien in den bezahlten Plänen?",
        "a": "Auf Servern in der EU. Im kostenlosen Plan wird nichts hochgeladen: Ihr Browser öffnet die Datei."
      },
      {
        "q": "Zahlen meine Nachunternehmer?",
        "a": "Nein. Nachunternehmer prüfen ihre Dateien kostenlos gegen Ihre Anforderungen, im Browser, und belegen nie einen Nutzerplatz. Projekt zahlt, wer die Lieferungen erhält."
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
    "description": "Tout ce qui tourne dans votre navigateur est gratuit : visionneuse IFC, Health Score, IDS, BCF. Les offres payantes – rapport ponctuel, Pro, Projet, Organisation et API – sont en accès anticipé."
  },
  "nav": {
    "validator": "Validateur",
    "sdk": "SDK",
    "blog": "Blog",
    "open": "Ouvrir la visionneuse",
    "theme": "Mode clair ou sombre"
  },
  "h1": "Gratuit dans votre navigateur. Payant quand nos serveurs travaillent.",
  "lead": "Ouvrir, mesurer et vérifier des fichiers IFC reste gratuit pour toujours. Les offres payantes ajoutent le stockage dans l’UE, des liens pour votre client, un contrôle qualité d’équipe et une boîte qui reçoit les livrables de vos sous-traitants.",
  "status": "Les offres payantes ne sont pas encore en vente : elles sont en accès anticipé. Les fonctions marquées « bientôt » sont en cours de développement ; la liste d’attente les reçoit en premier, avec l’offre fondateur.",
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
      "free": "L’offre gratuite suffit : visionneuse, Health Score, IDS et BCF, sans rien envoyer.",
      "report": "Rapport ponctuel : un modèle vérifié sur nos serveurs, avec un rapport à partager.",
      "pro": "Pro : rapports à votre logo, gros fichiers sur nos serveurs et projets dans le cloud.",
      "project": "Projet : vos exigences IDS par projet et un lien de livraison qui vérifie avant d’accepter.",
      "organization": "Organisation : tous vos projets, avec des modèles IDS d’entreprise et des rôles.",
      "api": "API : vérifications IFC et IDS pour votre plateforme, payées à la vérification. Le SDK client reste gratuit.",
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
    "project": "Par projet actif"
  },
  "price": {
    "free": "{p}, pour toujours",
    "month": "{p} / mois",
    "projectMonth": "{p} par projet actif / mois",
    "yearly": "{y} / mois en paiement annuel ({t} par an)",
    "seats": "{n} utilisateurs inclus",
    "soon": "Accès anticipé : pas encore en vente",
    "founder": "Offre fondateur pour Projet et Organisation : {n} % de réduction pendant {m} mois pour les {t} premiers clients, en échange d’une étude de cas publiée."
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
      "note": "Visionneuse, coupes, mesures, comparaison, Health Score avec 44 règles, IDS 1.0, BCF, export, SDK d’intégration. Sans compte ni limite ; les fichiers ne quittent jamais votre navigateur. Gratuit pour toujours."
    },
    "storage": {
      "label": "Stockage cloud dans l’UE (bientôt)",
      "pro": "20 Go",
      "project": "100 Go"
    },
    "checks": {
      "label": "Vérifications sur nos serveurs (bientôt)",
      "pro": "20 par mois, fichiers jusqu’à 1 Go",
      "project": "150 par mois"
    },
    "link": {
      "label": "Rapport partageable et lien de livraison (bientôt)",
      "pro": "Rapports à votre logo",
      "project": "Lien de livraison qui vérifie avant d’accepter"
    },
    "guests": {
      "label": "Sous-traitants qui livrent",
      "project": "Illimités et gratuits, non comptés comme utilisateurs"
    },
    "ids": {
      "label": "Exigences IDS par projet, vérifiées à chaque livraison (bientôt)"
    },
    "history": {
      "label": "Historique des livraisons traçable (bientôt)"
    },
    "seats": {
      "label": "Utilisateurs",
      "pro": "1 personne",
      "project": "5 inclus"
    },
    "dpa": {
      "label": "Accord de traitement des données"
    }
  },
  "included": "Inclus",
  "notIncluded": "Non inclus",
  "cta": {
    "free": "Ouvrir la visionneuse",
    "waitlist": "Rejoindre la liste",
    "talk": "Nous contacter",
    "reserve": "Réserver le prix de lancement"
  },
  "reception": {
    "h2": "Pour les entreprises aux nombreux projets",
    "sub": "Entreprises générales, promoteurs et maîtres d’ouvrage qui reçoivent des modèles sur plusieurs projets.",
    "org": "À partir de {p} / mois",
    "orgBody": "Projets illimités, 25 utilisateurs, modèles IDS d’entreprise, rôles et rapports de portefeuille.",
    "body": "Arrêtez de recevoir des modèles à renvoyer. Vos sous-traitants vérifient gratuitement leurs fichiers selon vos exigences avant l’envoi ; vous ne recevez que ce qui est conforme. Le même parcours que Projet, sur tous vos projets.",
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
    "report": "Un modèle vérifié sur nos serveurs, avec un rapport partageable conservé {n} mois. Sans abonnement.",
    "reportPrice": "{p} par modèle · 5 pour {q}",
    "api": "Validation IFC et IDS par API pour plateformes, CDE et automatisations, avec plafond de dépense. Le SDK côté client reste gratuit.",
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
        "a": "Si vous ouvrez et vérifiez des modèles : Gratuit. Si vous devez prouver un modèle à un client : un rapport ponctuel. Si vous livrez régulièrement des modèles : Pro. Si vous recevez des modèles de sous-traitants sur un projet : Projet ; sur de nombreux projets : Organisation."
      },
      {
        "q": "La visionneuse gratuite restera-t-elle gratuite ?",
        "a": "Oui. Tout ce qui tourne dans votre navigateur reste gratuit et sans limite : visionneuse, mesures, coupes, comparaison, Health Score, 44 règles, IDS 1.0, BCF, export et le SDK. Les offres payantes n’ajoutent que ce qui demande nos serveurs ou fonctionne en équipe."
      },
      {
        "q": "Puis-je payer aujourd’hui ?",
        "a": "Pas encore. Les offres payantes sont en accès anticipé et ouvrent d’abord à la liste d’attente. Laissez votre e-mail : nous écrivons une fois, à l’ouverture de votre offre. Les fonctions marquées « bientôt » ne sont pas encore disponibles."
      },
      {
        "q": "Où sont stockés les fichiers dans les offres payantes ?",
        "a": "Sur des serveurs dans l’UE. Avec l’offre gratuite, rien n’est envoyé : votre navigateur ouvre le fichier."
      },
      {
        "q": "Mes sous-traitants paient-ils ?",
        "a": "Non. Les sous-traitants vérifient gratuitement leurs fichiers selon vos exigences, dans leur navigateur, et n’occupent jamais de place utilisateur. Projet est payé par celui qui reçoit les livraisons."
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
    "description": "Tudo o que roda no navegador é gratuito: visualizador IFC, Health Score, IDS, BCF. Os planos pagos – relatório avulso, Pro, Projeto, Organização e API – estão em acesso antecipado."
  },
  "nav": {
    "validator": "Validador",
    "sdk": "SDK",
    "blog": "Blog",
    "open": "Abrir o visualizador",
    "theme": "Mudar para claro ou escuro"
  },
  "h1": "Gratuito no navegador. Pago quando nossos servidores trabalham.",
  "lead": "Abrir, medir e verificar arquivos IFC continua gratuito para sempre. Os planos pagos adicionam armazenamento na UE, links para o seu cliente, controle de qualidade da equipe e uma caixa que recebe as entregas dos seus subempreiteiros.",
  "status": "Os planos pagos ainda não estão à venda: estão em acesso antecipado. O que está marcado como “em breve” está sendo construído; a lista de espera recebe primeiro, com a oferta de fundador.",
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
      "free": "O gratuito resolve: visualizador, Health Score, IDS e BCF, sem enviar nada.",
      "report": "Relatório avulso: um modelo verificado nos nossos servidores, com um relatório para compartilhar.",
      "pro": "Pro: relatórios com o seu logotipo, arquivos grandes nos nossos servidores e projetos na nuvem.",
      "project": "Projeto: os seus requisitos IDS por projeto e um link de entrega que verifica antes de aceitar.",
      "organization": "Organização: todos os projetos, com modelos IDS da empresa e funções.",
      "api": "API: verificações IFC e IDS para a sua plataforma, pagas por verificação. O SDK de cliente continua gratuito.",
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
    "project": "Por projeto ativo"
  },
  "price": {
    "free": "{p}, para sempre",
    "month": "{p} / mês",
    "projectMonth": "{p} por projeto ativo / mês",
    "yearly": "{y} / mês no plano anual ({t} por ano)",
    "seats": "{n} usuários incluídos",
    "soon": "Acesso antecipado: ainda não está à venda",
    "founder": "Oferta de fundador para Projeto e Organização: {n}% de desconto por {m} meses para os {t} primeiros clientes, em troca de um estudo de caso publicado."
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
      "note": "Visualizador, cortes, medição, comparação, Health Score com 44 regras, IDS 1.0, BCF, exportação, SDK de incorporação. Sem conta e sem limites; os arquivos nunca saem do seu navegador. Gratuito para sempre."
    },
    "storage": {
      "label": "Armazenamento em nuvem na UE (em breve)",
      "pro": "20 GB",
      "project": "100 GB"
    },
    "checks": {
      "label": "Verificações nos nossos servidores (em breve)",
      "pro": "20 por mês, arquivos até 1 GB",
      "project": "150 por mês"
    },
    "link": {
      "label": "Relatório compartilhável e link de entrega (em breve)",
      "pro": "Relatórios com o seu logotipo",
      "project": "Link de entrega que verifica antes de aceitar"
    },
    "guests": {
      "label": "Subempreiteiros que entregam",
      "project": "Ilimitados e gratuitos, não contam como usuários"
    },
    "ids": {
      "label": "Requisitos IDS por projeto, verificados em cada entrega (em breve)"
    },
    "history": {
      "label": "Histórico de entregas auditável (em breve)"
    },
    "seats": {
      "label": "Usuários",
      "pro": "1 pessoa",
      "project": "5 incluídos"
    },
    "dpa": {
      "label": "Acordo de tratamento de dados"
    }
  },
  "included": "Incluído",
  "notIncluded": "Não incluído",
  "cta": {
    "free": "Abrir o visualizador",
    "waitlist": "Entrar na lista",
    "talk": "Fale conosco",
    "reserve": "Reservar preço de lançamento"
  },
  "reception": {
    "h2": "Para empresas com muitas obras",
    "sub": "Construtoras, incorporadoras e proprietários que recebem modelos em várias obras.",
    "org": "A partir de {p} / mês",
    "orgBody": "Projetos ilimitados, 25 usuários, modelos IDS da empresa, funções e relatórios de portfólio.",
    "body": "Pare de receber modelos que precisa devolver. Os seus subempreiteiros verificam gratuitamente os arquivos contra os seus requisitos antes de enviar; você só recebe o que está conforme. O mesmo fluxo do Projeto, em todas as obras.",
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
    "report": "Um modelo verificado nos nossos servidores, com um relatório compartilhável guardado por {n} meses. Sem assinatura.",
    "reportPrice": "{p} por modelo · 5 por {q}",
    "api": "Validação IFC e IDS por API para plataformas, CDEs e automações, com teto de gasto. O SDK do lado do cliente continua gratuito.",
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
        "a": "Se você abre e verifica modelos, Gratuito. Se precisa comprovar um modelo para um cliente, um relatório avulso. Se entrega modelos a clientes com frequência, Pro. Se recebe modelos de subempreiteiros numa obra, Projeto; em muitas obras, Organização."
      },
      {
        "q": "O visualizador gratuito vai continuar gratuito?",
        "a": "Sim. Tudo o que roda no navegador continua gratuito e sem limites: visualizador, medição, cortes, comparação, Health Score, 44 regras, IDS 1.0, BCF, exportação e o SDK. Os planos pagos só adicionam o que precisa dos nossos servidores ou funciona em equipe."
      },
      {
        "q": "Posso pagar hoje?",
        "a": "Ainda não. Os planos pagos estão em acesso antecipado e abrem primeiro para a lista de espera. Deixe o seu e-mail e escrevemos uma vez, quando o seu plano abrir. O que está marcado como “em breve” ainda não está disponível."
      },
      {
        "q": "Onde ficam os arquivos nos planos pagos?",
        "a": "Em servidores na UE. No plano gratuito nada é enviado: o seu navegador abre o arquivo."
      },
      {
        "q": "Os meus subempreiteiros pagam?",
        "a": "Não. Os subempreiteiros verificam gratuitamente os arquivos contra os seus requisitos, no navegador, e nunca ocupam um usuário. O Projeto é pago por quem recebe as entregas."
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
    "description": "Tutto ciò che gira nel browser è gratis: visualizzatore IFC, Health Score, IDS, BCF. I piani a pagamento – report singolo, Pro, Progetto, Organizzazione e API – sono in accesso anticipato."
  },
  "nav": {
    "validator": "Validatore",
    "sdk": "SDK",
    "blog": "Blog",
    "open": "Apri il visualizzatore",
    "theme": "Tema chiaro o scuro"
  },
  "h1": "Gratis nel browser. A pagamento quando lavorano i nostri server.",
  "lead": "Aprire, misurare e verificare file IFC resta gratis per sempre. I piani a pagamento aggiungono archiviazione nell’UE, link per il tuo cliente, controllo qualità del team e una casella che riceve le consegne dei tuoi subappaltatori.",
  "status": "I piani a pagamento non sono ancora in vendita: sono in accesso anticipato. Le funzioni segnate come «in arrivo» sono in sviluppo; la lista d’attesa le riceve per prima, con l’offerta fondatori.",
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
      "free": "Ti basta il gratuito: visualizzatore, Health Score, IDS e BCF, senza caricare nulla.",
      "report": "Report singolo: un modello verificato sui nostri server, con un report da condividere.",
      "pro": "Pro: report con il tuo logo, file grandi sui nostri server e progetti nel cloud.",
      "project": "Progetto: i tuoi requisiti IDS per progetto e un link di consegna che verifica prima di accettare.",
      "organization": "Organizzazione: tutti i progetti, con modelli IDS aziendali e ruoli.",
      "api": "API: verifiche IFC e IDS per la tua piattaforma, pagate a verifica. L’SDK client resta gratis.",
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
    "project": "Per progetto attivo"
  },
  "price": {
    "free": "{p}, per sempre",
    "month": "{p} / mese",
    "projectMonth": "{p} per progetto attivo / mese",
    "yearly": "{y} / mese con pagamento annuale ({t} l’anno)",
    "seats": "{n} utenti inclusi",
    "soon": "Accesso anticipato: non ancora in vendita",
    "founder": "Offerta fondatori per Progetto e Organizzazione: {n}% di sconto per {m} mesi ai primi {t} clienti, in cambio di un caso di studio pubblicato."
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
      "note": "Visualizzatore, sezioni, misure, confronto, Health Score con 44 regole, IDS 1.0, BCF, esportazione, SDK per l’embed. Senza account e senza limiti; i file non lasciano mai il browser. Gratis per sempre."
    },
    "storage": {
      "label": "Archiviazione cloud nell’UE (in arrivo)",
      "pro": "20 GB",
      "project": "100 GB"
    },
    "checks": {
      "label": "Verifiche sui nostri server (in arrivo)",
      "pro": "20 al mese, file fino a 1 GB",
      "project": "150 al mese"
    },
    "link": {
      "label": "Report condivisibile e link di consegna (in arrivo)",
      "pro": "Report con il tuo logo",
      "project": "Link di consegna che verifica prima di accettare"
    },
    "guests": {
      "label": "Subappaltatori che consegnano",
      "project": "Illimitati e gratis, non contano come utenti"
    },
    "ids": {
      "label": "Requisiti IDS per progetto, verificati a ogni consegna (in arrivo)"
    },
    "history": {
      "label": "Storico delle consegne tracciabile (in arrivo)"
    },
    "seats": {
      "label": "Utenti",
      "pro": "1 persona",
      "project": "5 inclusi"
    },
    "dpa": {
      "label": "Accordo sul trattamento dei dati"
    }
  },
  "included": "Incluso",
  "notIncluded": "Non incluso",
  "cta": {
    "free": "Apri il visualizzatore",
    "waitlist": "Iscriviti alla lista",
    "talk": "Contattaci",
    "reserve": "Prenota il prezzo di lancio"
  },
  "reception": {
    "h2": "Per aziende con molti progetti",
    "sub": "Imprese, sviluppatori immobiliari e committenti che ricevono modelli su più progetti.",
    "org": "Da {p} / mese",
    "orgBody": "Progetti illimitati, 25 utenti, modelli IDS aziendali, ruoli e report di portafoglio.",
    "body": "Smetti di ricevere modelli da rimandare indietro. I tuoi subappaltatori verificano gratis i file rispetto ai tuoi requisiti prima di inviarli; ricevi solo ciò che è conforme. Lo stesso flusso di Progetto, su tutti i progetti.",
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
    "report": "Un modello verificato sui nostri server, con un report condivisibile conservato {n} mesi. Senza abbonamento.",
    "reportPrice": "{p} a modello · 5 per {q}",
    "api": "Validazione IFC e IDS via API per piattaforme, CDE e automazioni, con tetto di spesa. L’SDK lato client resta gratis.",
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
        "a": "Se apri e controlli modelli, Gratis. Se devi dimostrare un modello a un cliente, un report singolo. Se consegni modelli ai clienti con regolarità, Pro. Se ricevi modelli dai subappaltatori su un progetto, Progetto; su molti progetti, Organizzazione."
      },
      {
        "q": "Il visualizzatore gratuito resterà gratuito?",
        "a": "Sì. Tutto ciò che gira nel browser resta gratis e senza limiti: visualizzatore, misure, sezioni, confronto, Health Score, 44 regole, IDS 1.0, BCF, esportazione e l’SDK. I piani a pagamento aggiungono solo ciò che richiede i nostri server o funziona in team."
      },
      {
        "q": "Posso pagare oggi?",
        "a": "Non ancora. I piani a pagamento sono in accesso anticipato e aprono prima alla lista d’attesa. Lascia la tua email e ti scriviamo una volta, quando apre il tuo piano. Le funzioni segnate come «in arrivo» non sono ancora disponibili."
      },
      {
        "q": "Dove sono archiviati i file nei piani a pagamento?",
        "a": "Su server nell’UE. Nel piano gratuito non si carica nulla: il browser apre il file."
      },
      {
        "q": "I miei subappaltatori pagano?",
        "a": "No. I subappaltatori verificano gratis i file rispetto ai tuoi requisiti, nel browser, e non occupano mai un posto utente. Progetto lo paga chi riceve le consegne."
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
    "description": "Tot el que funciona al navegador és gratuït: visor IFC, Health Score, IDS i BCF. Els plans de pagament (informe puntual, Pro, Projecte, Organització i API) són en accés anticipat."
  },
  "nav": {
    "validator": "Validador",
    "sdk": "SDK",
    "blog": "Blog",
    "open": "Obrir el visor",
    "theme": "Canviar a clar o fosc"
  },
  "h1": "Gratuït al navegador. De pagament quan treballen els nostres servidors.",
  "lead": "Obrir, mesurar i revisar IFC continua sent gratuït per sempre. Els plans de pagament afegeixen emmagatzematge a la UE, enllaços per al teu client, control de qualitat de l’equip i una safata que rep els lliuraments de les subcontractes.",
  "status": "Els plans de pagament encara no estan a la venda: són en accés anticipat. El que està marcat com a «aviat» s’està construint; la llista d’espera ho rep primer, amb l’oferta de fundador.",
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
      "free": "En tens prou amb el gratuït: visor, Health Score, IDS i BCF, sense pujar res.",
      "report": "Informe puntual: un model revisat als nostres servidors, amb un informe que pots compartir.",
      "pro": "Pro: informes amb el teu logo, fitxers grans als nostres servidors i projectes al núvol.",
      "project": "Projecte: els teus requisits IDS per projecte i un enllaç de lliurament que comprova abans d’acceptar.",
      "organization": "Organització: tots els projectes, amb plantilles IDS d’empresa i rols.",
      "api": "API: comprovacions IFC i IDS per a la teva plataforma, pagament per comprovació. L’SDK de client continua sent gratuït.",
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
    "project": "Per projecte actiu"
  },
  "price": {
    "free": "{p}, per sempre",
    "month": "{p} / mes",
    "projectMonth": "{p} per projecte actiu / mes",
    "yearly": "{y} / mes amb pagament anual ({t} l’any)",
    "seats": "{n} usuaris inclosos",
    "soon": "Accés anticipat: encara no està a la venda",
    "founder": "Oferta de fundador per a Projecte i Organització: {n} % de descompte durant {m} mesos per als {t} primers clients, a canvi d’un cas publicat."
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
      "note": "Visor, seccions, mesurament, comparació, Health Score amb 44 regles, IDS 1.0, BCF, exportació i SDK per incrustar. Sense compte i sense límits; els fitxers no surten del teu navegador. Gratuït per sempre."
    },
    "storage": {
      "label": "Emmagatzematge al núvol de la UE (aviat)",
      "pro": "20 GB",
      "project": "100 GB"
    },
    "checks": {
      "label": "Comprovacions als nostres servidors (aviat)",
      "pro": "20 al mes, fitxers de fins a 1 GB",
      "project": "150 al mes"
    },
    "link": {
      "label": "Informe compartible i enllaç de lliurament (aviat)",
      "pro": "Informes amb el teu logo",
      "project": "Enllaç de lliurament que comprova abans d’acceptar"
    },
    "guests": {
      "label": "Subcontractes que lliuren",
      "project": "Il·limitades i gratuïtes, no compten com a usuaris"
    },
    "ids": {
      "label": "Requisits IDS per projecte, comprovats a cada lliurament (aviat)"
    },
    "history": {
      "label": "Historial de lliuraments auditable (aviat)"
    },
    "seats": {
      "label": "Usuaris",
      "pro": "1 persona",
      "project": "5 inclosos"
    },
    "dpa": {
      "label": "Acord d’encàrrec de tractament de dades"
    }
  },
  "included": "Inclòs",
  "notIncluded": "No inclòs",
  "cta": {
    "free": "Obrir el visor",
    "waitlist": "Apuntar-me a la llista",
    "talk": "Parlar amb nosaltres",
    "reserve": "Reservar preu de llançament"
  },
  "reception": {
    "h2": "Per a empreses amb moltes obres",
    "sub": "Constructores, promotores i propietats que reben models en diverses obres.",
    "org": "Des de {p} / mes",
    "orgBody": "Projectes il·limitats, 25 usuaris, plantilles IDS d’empresa, rols i informes de cartera.",
    "body": "Deixa de rebre models que has de retornar. Les teves subcontractes comproven gratis els fitxers contra els teus requisits abans d’enviar-los; només reps el que compleix. El mateix flux que Projecte, a totes les obres.",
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
    "report": "Un model revisat als nostres servidors, amb un informe compartible que es desa {n} mesos. Sense subscripció.",
    "reportPrice": "{p} per model · 5 per {q}",
    "api": "Validació IFC i IDS per API per a plataformes, CDE i automatitzacions, amb límit de despesa. L’SDK de client continua sent gratuït.",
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
        "a": "Si obres i revises models, Gratuït. Si has de demostrar un model a un client, un informe puntual. Si lliures models a clients sovint, Pro. Si reps models de subcontractes en una obra, Projecte; en moltes obres, Organització."
      },
      {
        "q": "El visor gratuït continuarà sent gratuït?",
        "a": "Sí. Tot el que funciona al navegador continua gratuït i sense límits: visor, mesurament, seccions, comparació, Health Score, 44 regles, IDS 1.0, BCF, exportació i l’SDK. Els plans de pagament només afegeixen el que necessita els nostres servidors o funciona en equip."
      },
      {
        "q": "Puc pagar avui?",
        "a": "Encara no. Els plans de pagament són en accés anticipat i s’obren primer a la llista d’espera. Deixa el teu correu i t’escrivim una vegada, quan s’obri el teu pla. El que està marcat com a «aviat» encara no està disponible."
      },
      {
        "q": "On es desen els fitxers als plans de pagament?",
        "a": "En servidors de la UE. Al pla gratuït no es puja res: el teu navegador obre el fitxer."
      },
      {
        "q": "Paguen les meves subcontractes?",
        "a": "No. Les subcontractes comproven gratis els fitxers contra els teus requisits, al seu navegador, i mai no ocupen un usuari. Projecte el paga qui rep els lliuraments."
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
    "description": "浏览器中的一切都免费：IFC 查看器、Health Score、IDS、BCF。付费方案（单次报告、Pro、项目、组织和 API）处于抢先体验阶段。"
  },
  "nav": {
    "validator": "验证器",
    "sdk": "SDK",
    "blog": "博客",
    "open": "打开查看器",
    "theme": "切换浅色或深色"
  },
  "h1": "在浏览器中免费。用到我们的服务器时才付费。",
  "lead": "打开、测量和检查 IFC 文件永久免费。付费方案增加欧盟存储、给业主的链接、团队质量门禁，以及接收分包商交付的收件箱。",
  "status": "付费方案尚未开售，目前处于抢先体验阶段。标注“即将推出”的功能正在开发中；候补名单将优先获得，并享受创始优惠。",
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
      "free": "免费版就够用：查看器、Health Score、IDS 和 BCF，无需上传任何内容。",
      "report": "单次报告：在我们的服务器上检查一个模型，并生成可分享的报告。",
      "pro": "Pro：带你的标志的报告、在我们服务器上处理大文件、云端项目。",
      "project": "项目：按项目设定 IDS 要求，交付链接在接收前先行检查。",
      "organization": "组织：覆盖所有项目，提供企业 IDS 模板和角色。",
      "api": "API：为你的平台提供 IFC 和 IDS 检查，按次计费。客户端 SDK 仍然免费。",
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
    "project": "按活跃项目"
  },
  "price": {
    "free": "{p}，永久",
    "month": "{p} / 月",
    "projectMonth": "每个活跃项目 {p} / 月",
    "yearly": "按年付费 {y} / 月（每年 {t}）",
    "seats": "含 {n} 个席位",
    "soon": "抢先体验：尚未开售",
    "founder": "项目和组织方案的创始优惠：前 {t} 位客户 {m} 个月内享 {n}% 折扣，条件是发布一篇客户案例。"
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
      "note": "查看器、剖切、测量、比较、含 44 条规则的 Health Score、IDS 1.0、BCF、导出、嵌入 SDK。无需账号，不限次数；文件从不离开你的浏览器。永久免费。"
    },
    "storage": {
      "label": "欧盟云存储（即将推出）",
      "pro": "20 GB",
      "project": "100 GB"
    },
    "checks": {
      "label": "在我们服务器上的检查（即将推出）",
      "pro": "每月 20 次，文件最大 1 GB",
      "project": "每月 150 次"
    },
    "link": {
      "label": "可分享报告和交付链接（即将推出）",
      "pro": "带你的标志的报告",
      "project": "接收前先检查的交付链接"
    },
    "guests": {
      "label": "交付模型的分包商",
      "project": "不限数量且免费，不占席位"
    },
    "ids": {
      "label": "按项目设定 IDS 要求，每次交付都检查（即将推出）"
    },
    "history": {
      "label": "可审计的交付记录（即将推出）"
    },
    "seats": {
      "label": "席位",
      "pro": "1 人",
      "project": "含 5 个"
    },
    "dpa": {
      "label": "数据处理协议"
    }
  },
  "included": "包含",
  "notIncluded": "不包含",
  "cta": {
    "free": "打开查看器",
    "waitlist": "加入候补名单",
    "talk": "联系我们",
    "reserve": "锁定首发价格"
  },
  "reception": {
    "h2": "面向拥有多个项目的企业",
    "sub": "在多个项目中接收模型的总包、开发商和业主。",
    "org": "{p} / 月起",
    "orgBody": "不限项目、25 个席位、企业 IDS 模板、角色和项目组合报告。",
    "body": "不再接收需要退回的模型。分包商在发送前免费按你的要求检查文件；你只接收合格的内容。与项目方案相同的流程，覆盖所有项目。",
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
    "report": "在我们的服务器上检查一个模型，可分享的报告保留 {n} 个月。无需订阅。",
    "reportPrice": "每个模型 {p} · 5 个 {q}",
    "api": "面向平台、CDE 和自动化的 IFC 与 IDS 验证 API，可设置消费上限。客户端 SDK 仍然免费。",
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
        "a": "如果你打开并检查模型，选免费版。如果需要向业主证明一个模型，选单次报告。如果经常向业主交付模型，选 Pro。如果在一个项目中接收分包商的模型，选项目；多个项目，选组织。"
      },
      {
        "q": "免费查看器会一直免费吗？",
        "a": "会。在浏览器中运行的一切都保持免费且不限次数：查看器、测量、剖切、比较、Health Score、44 条规则、IDS 1.0、BCF、导出和 SDK。付费方案只增加需要我们服务器或团队协作的功能。"
      },
      {
        "q": "现在可以付费吗？",
        "a": "还不行。付费方案处于抢先体验阶段，先向候补名单开放。留下邮箱，你的方案开放时我们只发一封邮件。标注“即将推出”的功能尚不可用。"
      },
      {
        "q": "付费方案的文件存放在哪里？",
        "a": "存放在欧盟的服务器上。免费版不上传任何内容：由你的浏览器打开文件。"
      },
      {
        "q": "我的分包商需要付费吗？",
        "a": "不需要。分包商在浏览器中免费按你的要求检查文件，且不占用席位。项目方案由接收交付的一方付费。"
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
    "description": "ブラウザで動くものはすべて無料：IFC ビューア、Health Score、IDS、BCF。有料プラン（単発レポート、Pro、プロジェクト、組織、API）はアーリーアクセス中です。"
  },
  "nav": {
    "validator": "バリデータ",
    "sdk": "SDK",
    "blog": "ブログ",
    "open": "ビューアを開く",
    "theme": "ライト／ダーク切替"
  },
  "h1": "ブラウザでは無料。サーバーを使うときだけ有料。",
  "lead": "IFC ファイルを開く・測る・チェックするのはずっと無料です。有料プランでは EU 内の保存、クライアント用リンク、チームの品質ゲート、協力会社からの納品を受け取る受付箱が加わります。",
  "status": "有料プランはまだ販売していません。アーリーアクセス中です。「近日公開」と表示した機能は開発中で、ウェイトリストの方に創業者特典付きで先行提供します。",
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
      "free": "無料で十分です：ビューア、Health Score、IDS、BCF。何もアップロードしません。",
      "report": "単発レポート：当社サーバーで 1 モデルを検査し、共有できるレポートを作成します。",
      "pro": "Pro：自社ロゴ入りレポート、当社サーバーでの大容量ファイル、クラウド上のプロジェクト。",
      "project": "プロジェクト：プロジェクトごとの IDS 要件と、受け入れ前に検査する納品リンク。",
      "organization": "組織：すべてのプロジェクトで、全社共通の IDS テンプレートとロール。",
      "api": "API：プラットフォーム向けの IFC・IDS 検査、検査ごとの課金。クライアント SDK は引き続き無料です。",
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
    "project": "アクティブなプロジェクトごと"
  },
  "price": {
    "free": "{p}、ずっと",
    "month": "{p} / 月",
    "projectMonth": "アクティブなプロジェクトごとに {p} / 月",
    "yearly": "年払いで {y} / 月（年 {t}）",
    "seats": "{n} 席を含む",
    "soon": "アーリーアクセス：まだ販売していません",
    "founder": "プロジェクトと組織の創業者特典：最初の {t} 社は {m} か月間 {n}% オフ。導入事例の公開が条件です。"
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
      "note": "ビューア、断面、計測、比較、44 ルールの Health Score、IDS 1.0、BCF、エクスポート、埋め込み SDK。アカウント不要、制限なし。ファイルはブラウザの外に出ません。ずっと無料。"
    },
    "storage": {
      "label": "EU 内のクラウドストレージ（近日公開）",
      "pro": "20 GB",
      "project": "100 GB"
    },
    "checks": {
      "label": "当社サーバーでの検査（近日公開）",
      "pro": "月 20 回、1 ファイル最大 1 GB",
      "project": "月 150 回"
    },
    "link": {
      "label": "共有レポートと納品リンク（近日公開）",
      "pro": "自社ロゴ入りレポート",
      "project": "受け入れ前に検査する納品リンク"
    },
    "guests": {
      "label": "納品する協力会社",
      "project": "無制限・無料、席数に含まれません"
    },
    "ids": {
      "label": "プロジェクトごとの IDS 要件、納品のたびに検査（近日公開）"
    },
    "history": {
      "label": "監査可能な納品履歴（近日公開）"
    },
    "seats": {
      "label": "席数",
      "pro": "1 人",
      "project": "5 席を含む"
    },
    "dpa": {
      "label": "データ処理契約"
    }
  },
  "included": "含まれる",
  "notIncluded": "含まれない",
  "cta": {
    "free": "ビューアを開く",
    "waitlist": "ウェイティングリストに登録",
    "talk": "お問い合わせ",
    "reserve": "発売記念価格を予約"
  },
  "reception": {
    "h2": "多くのプロジェクトを抱える企業向け",
    "sub": "複数のプロジェクトでモデルを受け取るゼネコン、デベロッパー、発注者。",
    "org": "{p} / 月から",
    "orgBody": "プロジェクト無制限、25 席、全社共通の IDS テンプレート、ロール、ポートフォリオレポート。",
    "body": "差し戻しが必要なモデルを受け取るのはもう終わりです。協力会社は送信前にあなたの要件で無料でファイルを検査し、あなたは適合したものだけを受け取ります。プロジェクトと同じ流れを、すべてのプロジェクトで。",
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
    "report": "当社サーバーで 1 モデルを検査し、共有できるレポートを {n} か月保管します。サブスクリプション不要。",
    "reportPrice": "1 モデル {p} · 5 モデル {q}",
    "api": "プラットフォーム、CDE、自動化向けの API による IFC・IDS 検証。利用上限を設定できます。クライアント側 SDK は引き続き無料です。",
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
        "a": "モデルを開いて確認するなら無料。発注者に 1 つのモデルを証明するなら単発レポート。定期的にモデルを納品するなら Pro。プロジェクトで協力会社からモデルを受け取るならプロジェクト、多数のプロジェクトなら組織です。"
      },
      {
        "q": "無料のビューアはずっと無料ですか？",
        "a": "はい。ブラウザで動くものはすべて無料・無制限のままです：ビューア、計測、断面、比較、Health Score、44 ルール、IDS 1.0、BCF、エクスポート、SDK。有料プランは当社サーバーが必要なものやチームで使う機能だけを追加します。"
      },
      {
        "q": "今すぐ支払えますか？",
        "a": "まだです。有料プランはアーリーアクセス中で、まずウェイトリストに公開します。メールを登録いただければ、プラン公開時に一度だけご連絡します。「近日公開」の機能はまだ利用できません。"
      },
      {
        "q": "有料プランのファイルはどこに保存されますか？",
        "a": "EU 内のサーバーです。無料プランでは何もアップロードされず、ブラウザがファイルを開きます。"
      },
      {
        "q": "協力会社は料金を払いますか？",
        "a": "いいえ。協力会社はブラウザで無料であなたの要件に照らしてファイルを検査し、席を使いません。プロジェクトの料金は納品を受け取る側が支払います。"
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
    "description": "ทุกอย่างในเบราว์เซอร์ใช้ฟรี: โปรแกรมดู IFC, Health Score, IDS, BCF แผนแบบชำระเงิน ได้แก่ รายงานครั้งเดียว, Pro, โครงการ, องค์กร และ API อยู่ในช่วงทดลองใช้ก่อนเปิดตัว"
  },
  "nav": {
    "validator": "ตัวตรวจสอบ",
    "sdk": "SDK",
    "blog": "บล็อก",
    "open": "เปิดตัวดู",
    "theme": "สลับโหมดสว่างหรือมืด"
  },
  "h1": "ฟรีในเบราว์เซอร์ จ่ายเมื่อใช้เซิร์ฟเวอร์ของเรา",
  "lead": "การเปิด วัด และตรวจไฟล์ IFC ยังฟรีตลอดไป แผนแบบชำระเงินเพิ่มพื้นที่เก็บในสหภาพยุโรป ลิงก์สำหรับลูกค้า ด่านตรวจคุณภาพของทีม และกล่องรับงานส่งมอบจากผู้รับเหมาช่วง",
  "status": "แผนแบบชำระเงินยังไม่เปิดขาย อยู่ในช่วงทดลองใช้ก่อนเปิดตัว ฟีเจอร์ที่ระบุว่า “เร็ว ๆ นี้” กำลังพัฒนาอยู่ ผู้ที่อยู่ในรายชื่อรอจะได้รับก่อน พร้อมข้อเสนอผู้ก่อตั้ง",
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
      "free": "แผนฟรีก็เพียงพอ: โปรแกรมดู, Health Score, IDS และ BCF โดยไม่ต้องอัปโหลดอะไร",
      "report": "รายงานครั้งเดียว: ตรวจโมเดลหนึ่งไฟล์บนเซิร์ฟเวอร์ของเรา พร้อมรายงานที่แชร์ได้",
      "pro": "Pro: รายงานที่มีโลโก้ของคุณ ไฟล์ขนาดใหญ่บนเซิร์ฟเวอร์ของเรา และโครงการบนคลาวด์",
      "project": "โครงการ: ข้อกำหนด IDS ของแต่ละโครงการ และลิงก์ส่งมอบที่ตรวจก่อนรับ",
      "organization": "องค์กร: ทุกโครงการ พร้อมเทมเพลต IDS ขององค์กรและบทบาทผู้ใช้",
      "api": "API: การตรวจ IFC และ IDS สำหรับแพลตฟอร์มของคุณ คิดค่าบริการต่อครั้ง SDK ฝั่งไคลเอนต์ยังคงฟรี",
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
    "project": "ต่อโครงการที่ใช้งานอยู่"
  },
  "price": {
    "free": "{p} ตลอดไป",
    "month": "{p} / เดือน",
    "projectMonth": "{p} ต่อโครงการที่ใช้งานอยู่ / เดือน",
    "yearly": "{y} / เดือน เมื่อชำระรายปี ({t} ต่อปี)",
    "seats": "รวมผู้ใช้ {n} คน",
    "soon": "ทดลองใช้ก่อนเปิดตัว: ยังไม่เปิดขาย",
    "founder": "ข้อเสนอผู้ก่อตั้งสำหรับแผนโครงการและองค์กร: ลด {n}% เป็นเวลา {m} เดือน สำหรับลูกค้า {t} รายแรก แลกกับกรณีศึกษาที่เผยแพร่ได้"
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
      "note": "โปรแกรมดู, ภาพตัด, การวัด, การเปรียบเทียบ, Health Score 44 กฎ, IDS 1.0, BCF, การส่งออก, SDK สำหรับฝัง ไม่ต้องมีบัญชีและไม่จำกัด ไฟล์ไม่ออกจากเบราว์เซอร์ของคุณ ฟรีตลอดไป"
    },
    "storage": {
      "label": "พื้นที่จัดเก็บบนคลาวด์ใน EU (เร็ว ๆ นี้)",
      "pro": "20 GB",
      "project": "100 GB"
    },
    "checks": {
      "label": "การตรวจบนเซิร์ฟเวอร์ของเรา (เร็ว ๆ นี้)",
      "pro": "20 ครั้งต่อเดือน ไฟล์สูงสุด 1 GB",
      "project": "150 ครั้งต่อเดือน"
    },
    "link": {
      "label": "รายงานที่แชร์ได้และลิงก์ส่งมอบ (เร็ว ๆ นี้)",
      "pro": "รายงานที่มีโลโก้ของคุณ",
      "project": "ลิงก์ส่งมอบที่ตรวจก่อนรับ"
    },
    "guests": {
      "label": "ผู้รับเหมาช่วงที่ส่งมอบ",
      "project": "ไม่จำกัดและฟรี ไม่นับเป็นผู้ใช้"
    },
    "ids": {
      "label": "ข้อกำหนด IDS ต่อโครงการ ตรวจทุกครั้งที่ส่งมอบ (เร็ว ๆ นี้)"
    },
    "history": {
      "label": "ประวัติการส่งมอบที่ตรวจสอบย้อนหลังได้ (เร็ว ๆ นี้)"
    },
    "seats": {
      "label": "ผู้ใช้",
      "pro": "1 คน",
      "project": "รวม 5 คน"
    },
    "dpa": {
      "label": "ข้อตกลงการประมวลผลข้อมูล"
    }
  },
  "included": "รวมอยู่",
  "notIncluded": "ไม่รวม",
  "cta": {
    "free": "เปิดตัวดู",
    "waitlist": "เข้ารายชื่อรอ",
    "talk": "ติดต่อเรา",
    "reserve": "จองราคาเปิดตัว"
  },
  "reception": {
    "h2": "สำหรับบริษัทที่มีหลายโครงการ",
    "sub": "ผู้รับเหมาหลัก ผู้พัฒนาโครงการ และเจ้าของ ที่รับโมเดลในหลายโครงการ",
    "org": "เริ่มต้น {p} / เดือน",
    "orgBody": "โครงการไม่จำกัด ผู้ใช้ 25 คน เทมเพลต IDS ขององค์กร บทบาทผู้ใช้ และรายงานภาพรวมทุกโครงการ",
    "body": "เลิกรับโมเดลที่ต้องส่งกลับไปแก้ ผู้รับเหมาช่วงตรวจไฟล์ของตนกับข้อกำหนดของคุณฟรีก่อนส่ง คุณจะได้รับเฉพาะไฟล์ที่ผ่าน ขั้นตอนเดียวกับแผนโครงการ ในทุกโครงการ",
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
    "report": "ตรวจโมเดลหนึ่งไฟล์บนเซิร์ฟเวอร์ของเรา พร้อมรายงานที่แชร์ได้ เก็บไว้ {n} เดือน ไม่ต้องสมัครสมาชิก",
    "reportPrice": "{p} ต่อโมเดล · 5 โมเดล {q}",
    "api": "การตรวจสอบ IFC และ IDS ผ่าน API สำหรับแพลตฟอร์ม CDE และระบบอัตโนมัติ ตั้งเพดานค่าใช้จ่ายได้ SDK ฝั่งไคลเอนต์ยังคงฟรี",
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
        "a": "ถ้าคุณเปิดและตรวจโมเดล ใช้แผนฟรี ถ้าต้องพิสูจน์โมเดลหนึ่งไฟล์ให้ลูกค้า ใช้รายงานครั้งเดียว ถ้าส่งมอบโมเดลให้ลูกค้าเป็นประจำ ใช้ Pro ถ้ารับโมเดลจากผู้รับเหมาช่วงในโครงการ ใช้แผนโครงการ หากมีหลายโครงการ ใช้แผนองค์กร"
      },
      {
        "q": "โปรแกรมดูฟรีจะฟรีต่อไปไหม?",
        "a": "ใช่ ทุกอย่างที่ทำงานในเบราว์เซอร์ยังคงฟรีและไม่จำกัด: โปรแกรมดู การวัด ภาพตัด การเปรียบเทียบ Health Score 44 กฎ IDS 1.0 BCF การส่งออก และ SDK แผนแบบชำระเงินเพิ่มเฉพาะสิ่งที่ต้องใช้เซิร์ฟเวอร์ของเราหรือทำงานเป็นทีม"
      },
      {
        "q": "ชำระเงินวันนี้ได้ไหม?",
        "a": "ยังไม่ได้ แผนแบบชำระเงินอยู่ในช่วงทดลองใช้ก่อนเปิดตัว และเปิดให้รายชื่อรอก่อน ฝากอีเมลไว้ แล้วเราจะเขียนถึงคุณครั้งเดียวเมื่อแผนของคุณเปิด ฟีเจอร์ที่ระบุว่า “เร็ว ๆ นี้” ยังใช้ไม่ได้"
      },
      {
        "q": "ในแผนแบบชำระเงิน ไฟล์ถูกเก็บที่ไหน?",
        "a": "บนเซิร์ฟเวอร์ใน EU ในแผนฟรีไม่มีการอัปโหลดใด ๆ เบราว์เซอร์ของคุณเป็นผู้เปิดไฟล์"
      },
      {
        "q": "ผู้รับเหมาช่วงของฉันต้องจ่ายไหม?",
        "a": "ไม่ต้อง ผู้รับเหมาช่วงตรวจไฟล์กับข้อกำหนดของคุณได้ฟรีในเบราว์เซอร์ และไม่นับเป็นผู้ใช้ แผนโครงการชำระโดยฝ่ายที่รับการส่งมอบ"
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

export const COPY: Record<PricingLang, PricingCopy> = { en, es, de, fr, pt, it, ca, zh, ja, th }
