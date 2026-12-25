// ─── Founder list: the January 2027 waitlist ──────────────────────────────────
// Billing opens in January 2027. Until then, who is on this list gets one
// mail when it opens. It reserves nothing: the founder offer (D-370, the same as
// on the pricing page) is for the first purchases or until its day. Prices and
// the offer come from PRICES (src/lib/pricing/plans.ts), never typed here.
//
// Used by the home block (HomeStory.tsx, home-story-html.ts) and the /founder/
// page ×10 (scripts/seo/generate-founder-pages.ts). Every form POSTs to the same
// Worker /subscribe as the pricing page, with the `website` honeypot.

import { PRICES, formatEur } from '../pricing/plans'
import { founderClosingDay, founderTerms } from '../pricing/founder-terms'
import { PRICING_LANGS, type PricingLang } from '../pricing/pricing-paths'
import { fillConversion, proConversionLive } from '../plans/conversion-limits'

export const FOUNDER_LANGS = PRICING_LANGS
export type FounderLang = PricingLang

export const SUBSCRIBE_ENDPOINT = 'https://ifc-viewer-email-capture.joelbenitezdonari.workers.dev/subscribe'
export const HOME_SOURCE = 'home_founder'
export const PAGE_SOURCE = 'founder_page'
/** Hidden field real people never fill; the Worker answers ok and stores nothing. */
export const HONEYPOT = 'website'

const SLUG: Record<FounderLang, string> = {
  en: 'founder', es: 'fundadores', de: 'gruender', fr: 'fondateurs', pt: 'fundadores',
  it: 'fondatori', ca: 'fundadors', zh: 'founder', ja: 'founder', th: 'founder',
}

export function founderLang(lang: string): FounderLang {
  return (FOUNDER_LANGS as readonly string[]).includes(lang) ? (lang as FounderLang) : 'en'
}

/** Site-relative path of the founder page, with leading and trailing slash. */
export function founderPath(lang: string): string {
  const l = founderLang(lang)
  return l === 'en' ? `/${SLUG.en}/` : `/${l}/${SLUG[l]}/`
}

function eur(l: FounderLang, n: number): string {
  return formatEur(n, l)
}

/** The numbers every text may use, formatted for the language. */
export function founderValues(lang: string): Record<string, string> {
  const l = founderLang(lang)
  const f = PRICES.founder
  return {
    m: eur(l, PRICES.pro.monthly),
    y: eur(l, PRICES.pro.perMonthYearly),
    t: eur(l, PRICES.pro.yearly),
    fy: eur(l, Math.round(PRICES.pro.yearly * (100 - f.discountPct)) / 100),
    pm: eur(l, PRICES.project.monthly),
    py: eur(l, PRICES.project.perMonthYearly),
    pt: eur(l, PRICES.project.yearly),
    ps: String(PRICES.project.seats),
    d: String(f.discountPct),
    n: String(f.customers),
    date: founderClosingDay(l),
    limit: founderTerms(l).limit,
  }
}

/**
 * Fill {m} {y} {t} {fy} {pm} {py} {pt} {ps} {d} {n} {date} {limit}, and the conversion limits.
 * `live`: Pro is on sale (the page generators pass their own switch).
 */
export function fillFounder(s: string, lang: string, live = proConversionLive()): string {
  const v = founderValues(lang)
  return fillConversion(s, live).replace(/\{(\w+)\}/g, (all, k: string) => v[k] ?? all)
}

export interface FounderCopy {
  label: string
  title: string
  body: string
  points: [string, string, string]
  more: string
  emailLabel: string
  placeholder: string
  submit: string
  saving: string
  ok: string
  err: string
  privacy: string
  privacyLink: string
  page: {
    title: string
    desc: string
    nav: string
    home: string
    kicker: string
    h1: string
    lead: string
    plansH: string
    pro: { h: string; price: string; items: string[] }
    project: { h: string; price: string; items: string[] }
    free: string
    offerH: string
    offer: string[]
    imgAlt: string
    imgCap: string
    faqH: string
    faq: Array<[string, string]>
    formH: string
    pricing: string
  }
}

const en: FounderCopy = {
  label: 'Founder list',
  title: 'Pro opens in January 2027. We write to you when it does.',
  body: 'Leave your email and we write to you when it opens. The first year of Pro is −{d} % while the founder offer lasts. {limit} Pro is {m} a month, or {y} a month billed yearly. The free viewer stays free.',
  points: [
    'Find the clashes between models, decide which ones matter and export them to BCF, CSV or an HTML report',
    'Certificates with your logo, as a link your client can verify',
    'Heavy files up to {convMax} MB opened for you, {convMonth} a month{soon| (coming)}. You can try it free today with files up to {freeMax} MB',
  ],
  more: 'More about the founder list',
  emailLabel: 'Email',
  placeholder: 'you@company.com',
  submit: 'Tell me when it opens',
  saving: 'Saving…',
  ok: 'Done. We will write to you when Pro opens, with the founder terms if the offer is still open.',
  err: 'Could not save it. Check the address and try again.',
  privacy: 'We only use this email to tell you when Pro opens. Unsubscribe in one click.',
  privacyLink: 'Privacy policy',
  page: {
    title: 'Founder list: −{d} % on Pro — IFC Viewer Online',
    desc: 'Pro and Project open in January 2027. Join the list and we write to you when they open. −{d} % on the first year while the founder offer lasts.',
    nav: 'Founder list',
    home: 'IFC Viewer Online',
    kicker: 'Founder list · billing opens January 2027',
    h1: 'Hear from us when Pro opens',
    lead: 'Paid plans open in January 2027. Leave your email and we write to you when they open. The first year of yearly Pro or Project is −{d} % while the founder offer lasts: being on the list does not hold a place. One email when it opens, nothing else.',
    plansH: 'What the paid plans add',
    pro: { h: 'Pro, for one person', price: '{m} / month, or {y} / month billed yearly ({t} a year)', items: [
      'Find the clashes between models, decide which ones matter and export them to BCF, CSV or an HTML report',
      'Certificates with your logo, as a link your client can open and verify',
      'Heavy files up to {convMax} MB opened for you, {convMonth} a month{soon| (coming)}. You can try it free today with files up to {freeMax} MB',
      'Deliverables kept online in the EU (coming)',
    ] },
    project: { h: 'Project, for a team that receives models', price: '{pm} a month for your company, all projects included · {py} billed yearly ({pt} a year) · {ps} seats included', items: [
      'A link with your requirements, so each subcontractor checks their file before sending it. Uploading through the link (coming)',
      'Subcontractors send for free and never take a seat',
      'Your requirements checked on every file you receive (coming)',
      'Clashes with an owner and a due date',
    ] },
    free: 'The free viewer does not change: opening, measuring, the Health Score, IDS and BCF stay free in your browser, with no account.',
    offerH: 'The founder offer',
    offer: [
      '−{d} % on your first year of yearly Pro or Project. On Pro that is {fy} for the first year instead of {t}.',
      'For the first {n} customers. The offer closes on {date}; after the first year the normal price applies.',
      'Joining the list costs nothing and commits you to nothing. When billing opens you decide.',
    ],
    imgAlt: 'IFC Viewer Online with a model open and the Health Score panel listing what to fix',
    imgCap: 'The viewer and the Health Score: free today, and the base the paid plans build on.',
    faqH: 'Questions',
    faq: [
      ['Is the free viewer still free?', 'Yes. Everything that is free in your browser today stays free: viewer, Health Score, IDS, BCF and export. Paid plans only add what needs our servers and new professional tools.'],
      ['When does billing start?', 'In January 2027. Until then nothing is charged and no card is asked for. We write to the list when it opens.'],
      ['Can I cancel?', 'Yes, at any time. Monthly plans stop at the end of the month; leaving the list takes one click in any email.'],
      ['Do my files stay in my browser?', 'Your files are not uploaded unless you choose to: the IFC is opened and checked on your computer. A file is sent only when you ask for something that needs our server, such as converting an IFC with a free account or a paid feature.'],
      ['What do you do with my email?', 'We use it only to tell you when Pro opens and what the founder offer is. No newsletter, no sharing.'],
    ],
    formH: 'Join the founder list',
    pricing: 'See all prices',
  },
}

const es: FounderCopy = {
  label: 'Lista de fundadores',
  title: 'Pro abre en enero de 2027. Te escribimos cuando abra.',
  body: 'Deja tu email y te escribimos cuando abra. El primer año de Pro tiene −{d} % mientras dure la oferta de fundador. {limit} Pro cuesta {m} al mes, o {y} al mes con pago anual. El visor gratuito sigue gratis.',
  points: [
    'Encuentra las colisiones entre modelos, decide cuáles importan y expórtalas a BCF, CSV o un informe HTML',
    'Certificados con tu logo, como enlace que tu cliente puede verificar',
    'Archivos pesados de hasta {convMax} MB abiertos por ti, {convMonth} al mes{soon| (próximamente)}. Hoy puedes probarlo gratis con archivos de hasta {freeMax} MB',
  ],
  more: 'Más sobre la lista de fundadores',
  emailLabel: 'Email',
  placeholder: 'tu@empresa.com',
  submit: 'Avisadme cuando abra',
  saving: 'Guardando…',
  ok: 'Hecho. Te escribiremos cuando abra Pro, con las condiciones de fundador si la oferta sigue abierta.',
  err: 'No se pudo guardar. Revisa la dirección e inténtalo de nuevo.',
  privacy: 'Solo usamos este email para avisarte cuando abra Pro. Baja en un clic.',
  privacyLink: 'Política de privacidad',
  page: {
    title: 'Lista de fundadores: −{d} % en Pro — IFC Viewer',
    desc: 'Pro y Proyecto abren en enero de 2027. Apúntate y te escribimos cuando abran. −{d} % el primer año mientras dure la oferta de fundador.',
    nav: 'Lista de fundadores',
    home: 'IFC Viewer Online',
    kicker: 'Lista de fundadores · el cobro abre en enero de 2027',
    h1: 'Te avisamos cuando abra Pro',
    lead: 'Los planes de pago abren en enero de 2027. Deja tu email y te escribimos cuando abran. El primer año de Pro o Proyecto anual tiene −{d} % mientras dure la oferta de fundador: estar en la lista no reserva plaza. Un email cuando abra, nada más.',
    plansH: 'Qué añaden los planes de pago',
    pro: { h: 'Pro, para una persona', price: '{m} / mes, o {y} / mes con pago anual ({t} al año)', items: [
      'Encuentra las colisiones entre modelos, decide cuáles importan y expórtalas a BCF, CSV o un informe HTML',
      'Certificados con tu logo, como enlace que tu cliente puede abrir y verificar',
      'Archivos pesados de hasta {convMax} MB abiertos por ti, {convMonth} al mes{soon| (próximamente)}. Hoy puedes probarlo gratis con archivos de hasta {freeMax} MB',
      'Entregables guardados en línea en la UE (próximamente)',
    ] },
    project: { h: 'Proyecto, para un equipo que recibe modelos', price: '{pm} al mes para tu empresa, con todos tus proyectos · {py} con facturación anual ({pt} al año) · {ps} puestos incluidos', items: [
      'Un enlace con tus requisitos, para que cada subcontratista compruebe su archivo antes de enviártelo. Subirlo por el enlace (próximamente)',
      'Los subcontratistas envían gratis y nunca ocupan un puesto',
      'Tus requisitos comprobados en cada archivo que recibes (próximamente)',
      'Colisiones con responsable y fecha',
    ] },
    free: 'El visor gratuito no cambia: abrir, medir, el Health Score, IDS y BCF siguen gratis en tu navegador, sin cuenta.',
    offerH: 'La oferta de fundador',
    offer: [
      '−{d} % el primer año de Pro o Proyecto con pago anual. En Pro son {fy} el primer año en lugar de {t}.',
      'Para los primeros {n} clientes. La oferta cierra el {date}; tras el primer año se aplica el precio normal.',
      'Apuntarse no cuesta nada ni te compromete a nada. Cuando abra el cobro, decides tú.',
    ],
    imgAlt: 'IFC Viewer Online con un modelo abierto y el panel del Health Score con lo que hay que corregir',
    imgCap: 'El visor y el Health Score: gratis hoy, y la base sobre la que se construyen los planes de pago.',
    faqH: 'Preguntas',
    faq: [
      ['¿El visor gratuito sigue siendo gratis?', 'Sí. Todo lo que hoy es gratis en tu navegador sigue gratis: visor, Health Score, IDS, BCF y exportación. Los planes de pago solo añaden lo que necesita de nuestros servidores y herramientas profesionales nuevas.'],
      ['¿Cuándo empieza el cobro?', 'En enero de 2027. Hasta entonces no se cobra nada ni se pide tarjeta. Escribiremos a la lista cuando abra.'],
      ['¿Puedo cancelar?', 'Sí, en cualquier momento. Los planes mensuales terminan a final de mes; salir de la lista es un clic en cualquier email.'],
      ['¿Mis archivos se quedan en mi navegador?', 'Tus archivos no se suben salvo que tú lo elijas: el IFC se abre y se comprueba en tu ordenador. Un archivo solo se envía cuando pides algo que necesita nuestro servidor, como convertir un IFC con una cuenta gratuita o una función de pago.'],
      ['¿Qué hacéis con mi email?', 'Solo lo usamos para avisarte cuando abra Pro y contarte la oferta de fundador. Sin boletín y sin cederlo a nadie.'],
    ],
    formH: 'Apúntate a la lista de fundadores',
    pricing: 'Ver todos los precios',
  },
}

const de: FounderCopy = {
  label: 'Gründerliste',
  title: 'Pro startet im Januar 2027. Wir schreiben Ihnen zum Start.',
  body: 'Hinterlassen Sie Ihre E-Mail, und wir schreiben Ihnen zum Start. Im ersten Jahr Pro gibt es −{d} %, solange das Gründerangebot gilt. {limit} Pro kostet {m} im Monat oder {y} im Monat bei jährlicher Zahlung. Der kostenlose Viewer bleibt kostenlos.',
  points: [
    'Kollisionen zwischen Modellen finden, entscheiden, welche zählen, und als BCF, CSV oder HTML-Bericht exportieren',
    'Zertifikate mit Ihrem Logo, als Link, den Ihr Auftraggeber prüfen kann',
    'Große Dateien bis {convMax} MB, für Sie geöffnet, {convMonth} pro Monat{soon| (demnächst)}. Heute kostenlos testen mit Dateien bis {freeMax} MB',
  ],
  more: 'Mehr zur Gründerliste',
  emailLabel: 'E-Mail',
  placeholder: 'sie@firma.com',
  submit: 'Zum Start benachrichtigen',
  saving: 'Wird gespeichert…',
  ok: 'Erledigt. Wir schreiben Ihnen, wenn Pro startet, mit den Gründerkonditionen, falls das Angebot dann noch gilt.',
  err: 'Speichern fehlgeschlagen. Prüfen Sie die Adresse und versuchen Sie es erneut.',
  privacy: 'Wir nutzen diese E-Mail nur, um Sie über den Start von Pro zu informieren. Abmeldung mit einem Klick.',
  privacyLink: 'Datenschutzerklärung',
  page: {
    title: 'Gründerliste: −{d} % auf Pro — IFC Viewer Online',
    desc: 'Pro und Projekt starten im Januar 2027. Wir schreiben Ihnen zum Start. −{d} % im ersten Jahr, solange das Gründerangebot gilt.',
    nav: 'Gründerliste',
    home: 'IFC Viewer Online',
    kicker: 'Gründerliste · Abrechnung ab Januar 2027',
    h1: 'Wir melden uns, wenn Pro startet',
    lead: 'Die bezahlten Pläne starten im Januar 2027. Hinterlassen Sie Ihre E-Mail, und wir schreiben Ihnen zum Start. Im ersten Jahr gibt es auf Pro oder Projekt jährlich −{d} %, solange das Gründerangebot gilt: Die Liste reserviert keinen Platz. Eine E-Mail zum Start, sonst nichts.',
    plansH: 'Was die bezahlten Pläne hinzufügen',
    pro: { h: 'Pro, für eine Person', price: '{m} / Monat oder {y} / Monat bei jährlicher Zahlung ({t} pro Jahr)', items: [
      'Kollisionen zwischen Modellen finden, entscheiden, welche zählen, und als BCF, CSV oder HTML-Bericht exportieren',
      'Zertifikate mit Ihrem Logo, als Link, den Ihr Auftraggeber öffnen und prüfen kann',
      'Große Dateien bis {convMax} MB, für Sie geöffnet, {convMonth} pro Monat{soon| (demnächst)}. Heute kostenlos testen mit Dateien bis {freeMax} MB',
      'Lieferungen online in der EU gespeichert (demnächst)',
    ] },
    project: { h: 'Projekt, für ein Team, das Modelle erhält', price: '{pm} im Monat für Ihr Unternehmen, alle Projekte inklusive · {py} bei jährlicher Zahlung ({pt} pro Jahr) · {ps} Plätze inklusive', items: [
      'Ein Link mit Ihren Anforderungen, damit jeder Nachunternehmer seine Datei vor dem Senden prüft. Hochladen über den Link (demnächst)',
      'Nachunternehmer senden kostenlos und belegen nie einen Platz',
      'Ihre Anforderungen an jeder erhaltenen Datei geprüft (demnächst)',
      'Kollisionen mit Verantwortlichem und Termin',
    ] },
    free: 'Der kostenlose Viewer ändert sich nicht: Öffnen, Messen, Health Score, IDS und BCF bleiben kostenlos im Browser, ohne Konto.',
    offerH: 'Das Gründerangebot',
    offer: [
      '−{d} % im ersten Jahr auf Pro oder Projekt mit jährlicher Zahlung. Bei Pro sind das {fy} im ersten Jahr statt {t}.',
      'Für die ersten {n} Kunden. Das Angebot endet am {date}; nach dem ersten Jahr gilt der normale Preis.',
      'Die Eintragung kostet nichts und verpflichtet zu nichts. Wenn die Abrechnung startet, entscheiden Sie.',
    ],
    imgAlt: 'IFC Viewer Online mit geöffnetem Modell und dem Health-Score-Panel, das zeigt, was zu beheben ist',
    imgCap: 'Der Viewer und der Health Score: heute kostenlos und die Grundlage der bezahlten Pläne.',
    faqH: 'Fragen',
    faq: [
      ['Bleibt der kostenlose Viewer kostenlos?', 'Ja. Alles, was heute im Browser kostenlos ist, bleibt kostenlos: Viewer, Health Score, IDS, BCF und Export. Bezahlte Pläne fügen nur hinzu, was unsere Server erfordert, und neue professionelle Werkzeuge.'],
      ['Wann beginnt die Abrechnung?', 'Im Januar 2027. Bis dahin wird nichts berechnet und keine Karte verlangt. Wir schreiben der Liste, wenn es losgeht.'],
      ['Kann ich kündigen?', 'Ja, jederzeit. Monatliche Pläne enden zum Monatsende; die Liste verlassen Sie mit einem Klick in jeder E-Mail.'],
      ['Bleiben meine Dateien im Browser?', 'Ihre Dateien werden nur hochgeladen, wenn Sie es wollen: Die IFC wird auf Ihrem Rechner geöffnet und geprüft. Eine Datei wird nur gesendet, wenn Sie etwas anfordern, das unseren Server braucht, etwa die Umwandlung einer IFC mit einem kostenlosen Konto oder eine bezahlte Funktion.'],
      ['Was machen Sie mit meiner E-Mail?', 'Wir nutzen sie nur, um Sie über den Start von Pro und das Gründerangebot zu informieren. Kein Newsletter, keine Weitergabe.'],
    ],
    formH: 'In die Gründerliste eintragen',
    pricing: 'Alle Preise ansehen',
  },
}

const fr: FounderCopy = {
  label: 'Liste des fondateurs',
  title: 'Pro ouvre en janvier 2027. Nous vous écrivons à l’ouverture.',
  body: 'Laissez votre email et nous vous écrivons à l’ouverture. La première année de Pro est à −{d} % tant que dure l’offre fondateur. {limit} Pro coûte {m} par mois, ou {y} par mois en facturation annuelle. La visionneuse gratuite reste gratuite.',
  points: [
    'Trouvez les conflits entre maquettes, décidez lesquels comptent et exportez-les en BCF, CSV ou dans un rapport HTML',
    'Des certificats à votre logo, en lien que votre client peut vérifier',
    'Fichiers lourds jusqu’à {convMax} Mo ouverts pour vous, {convMonth} par mois{soon| (bientôt)}. À essayer gratuitement dès aujourd’hui avec des fichiers jusqu’à {freeMax} Mo',
  ],
  more: 'En savoir plus sur la liste des fondateurs',
  emailLabel: 'Email',
  placeholder: 'vous@entreprise.com',
  submit: 'Me prévenir à l’ouverture',
  saving: 'Enregistrement…',
  ok: 'C’est fait. Nous vous écrirons à l’ouverture de Pro, avec les conditions fondateur si l’offre est encore ouverte.',
  err: 'Enregistrement impossible. Vérifiez l’adresse et réessayez.',
  privacy: 'Nous utilisons cet email uniquement pour vous prévenir de l’ouverture de Pro. Désinscription en un clic.',
  privacyLink: 'Politique de confidentialité',
  page: {
    title: 'Liste des fondateurs : −{d} % sur Pro — IFC Viewer',
    desc: 'Pro et Projet ouvrent en janvier 2027. Nous vous écrivons à l’ouverture. −{d} % la première année tant que dure l’offre fondateur.',
    nav: 'Liste des fondateurs',
    home: 'IFC Viewer Online',
    kicker: 'Liste des fondateurs · facturation dès janvier 2027',
    h1: 'Nous vous prévenons quand Pro ouvre',
    lead: 'Les offres payantes ouvrent en janvier 2027. Laissez votre email et nous vous écrivons à l’ouverture. La première année de Pro ou Projet annuel est à −{d} % tant que dure l’offre fondateur : la liste ne réserve pas de place. Un email à l’ouverture, rien d’autre.',
    plansH: 'Ce qu’ajoutent les offres payantes',
    pro: { h: 'Pro, pour une personne', price: '{m} / mois, ou {y} / mois en facturation annuelle ({t} par an)', items: [
      'Trouvez les conflits entre maquettes, décidez lesquels comptent et exportez-les en BCF, CSV ou dans un rapport HTML',
      'Des certificats à votre logo, en lien que votre client peut ouvrir et vérifier',
      'Fichiers lourds jusqu’à {convMax} Mo ouverts pour vous, {convMonth} par mois{soon| (bientôt)}. À essayer gratuitement dès aujourd’hui avec des fichiers jusqu’à {freeMax} Mo',
      'Livrables conservés en ligne dans l’UE (bientôt)',
    ] },
    project: { h: 'Projet, pour une équipe qui reçoit des maquettes', price: '{pm} par mois pour votre entreprise, tous vos projets inclus · {py} en facturation annuelle ({pt} par an) · {ps} places incluses', items: [
      'Un lien avec vos exigences, pour que chaque sous-traitant contrôle son fichier avant de l’envoyer. Déposer via le lien (bientôt)',
      'Les sous-traitants envoient gratuitement et n’occupent jamais de place',
      'Vos exigences contrôlées sur chaque fichier reçu (bientôt)',
      'Conflits avec un responsable et une échéance',
    ] },
    free: 'La visionneuse gratuite ne change pas : ouvrir, mesurer, le Health Score, IDS et BCF restent gratuits dans votre navigateur, sans compte.',
    offerH: 'L’offre fondateur',
    offer: [
      '−{d} % la première année de Pro ou Projet en facturation annuelle. Sur Pro, cela fait {fy} la première année au lieu de {t}.',
      'Pour les {n} premiers clients. L’offre se termine le {date} ; après la première année, le prix normal s’applique.',
      'S’inscrire ne coûte rien et n’engage à rien. À l’ouverture de la facturation, vous décidez.',
    ],
    imgAlt: 'IFC Viewer Online avec une maquette ouverte et le panneau Health Score listant ce qu’il faut corriger',
    imgCap: 'La visionneuse et le Health Score : gratuits aujourd’hui, et la base des offres payantes.',
    faqH: 'Questions',
    faq: [
      ['La visionneuse gratuite reste-t-elle gratuite ?', 'Oui. Tout ce qui est gratuit aujourd’hui dans votre navigateur le reste : visionneuse, Health Score, IDS, BCF et export. Les offres payantes n’ajoutent que ce qui demande nos serveurs et de nouveaux outils professionnels.'],
      ['Quand commence la facturation ?', 'En janvier 2027. D’ici là, rien n’est facturé et aucune carte n’est demandée. Nous écrirons à la liste à l’ouverture.'],
      ['Puis-je résilier ?', 'Oui, à tout moment. Les offres mensuelles s’arrêtent en fin de mois ; quitter la liste se fait en un clic depuis n’importe quel email.'],
      ['Mes fichiers restent-ils dans mon navigateur ?', 'Vos fichiers ne sont pas envoyés, sauf si vous le choisissez : l’IFC est ouvert et contrôlé sur votre ordinateur. Un fichier n’est envoyé que si vous demandez une action qui a besoin de notre serveur, comme convertir un IFC avec un compte gratuit ou une fonction payante.'],
      ['Que faites-vous de mon email ?', 'Nous l’utilisons seulement pour vous prévenir de l’ouverture de Pro et vous présenter l’offre fondateur. Pas de newsletter, aucun partage.'],
    ],
    formH: 'Rejoindre la liste des fondateurs',
    pricing: 'Voir tous les tarifs',
  },
}

const pt: FounderCopy = {
  label: 'Lista de fundadores',
  title: 'O Pro abre em janeiro de 2027. Escrevemos-lhe quando abrir.',
  body: 'Deixe o seu email e escrevemos-lhe quando abrir. O primeiro ano de Pro tem −{d} % enquanto durar a oferta de fundador. {limit} O Pro custa {m} por mês, ou {y} por mês com pagamento anual. O visualizador gratuito continua gratuito.',
  points: [
    'Encontre as colisões entre modelos, decida quais importam e exporte para BCF, CSV ou um relatório HTML',
    'Certificados com o seu logótipo, como link que o cliente pode verificar',
    'Ficheiros pesados até {convMax} MB abertos por si, {convMonth} por mês{soon| (em breve)}. Hoje pode experimentar grátis com ficheiros até {freeMax} MB',
  ],
  more: 'Mais sobre a lista de fundadores',
  emailLabel: 'Email',
  placeholder: 'voce@empresa.com',
  submit: 'Avisem-me quando abrir',
  saving: 'A guardar…',
  ok: 'Feito. Escrevemos-lhe quando o Pro abrir, com as condições de fundador se a oferta ainda estiver aberta.',
  err: 'Não foi possível guardar. Verifique o endereço e tente novamente.',
  privacy: 'Usamos este email apenas para avisar quando o Pro abrir. Cancele com um clique.',
  privacyLink: 'Política de privacidade',
  page: {
    title: 'Lista de fundadores: −{d} % no Pro — IFC Viewer',
    desc: 'O Pro e o Projeto abrem em janeiro de 2027. Escrevemos-lhe quando abrirem. −{d} % no primeiro ano enquanto durar a oferta de fundador.',
    nav: 'Lista de fundadores',
    home: 'IFC Viewer Online',
    kicker: 'Lista de fundadores · cobrança a partir de janeiro de 2027',
    h1: 'Avisamos quando o Pro abrir',
    lead: 'Os planos pagos abrem em janeiro de 2027. Deixe o seu email e escrevemos-lhe quando abrirem. O primeiro ano do Pro ou Projeto anual tem −{d} % enquanto durar a oferta de fundador: estar na lista não reserva lugar. Um email quando abrir, mais nada.',
    plansH: 'O que os planos pagos acrescentam',
    pro: { h: 'Pro, para uma pessoa', price: '{m} / mês, ou {y} / mês com pagamento anual ({t} por ano)', items: [
      'Encontre as colisões entre modelos, decida quais importam e exporte para BCF, CSV ou um relatório HTML',
      'Certificados com o seu logótipo, como link que o cliente pode abrir e verificar',
      'Ficheiros pesados até {convMax} MB abertos por si, {convMonth} por mês{soon| (em breve)}. Hoje pode experimentar grátis com ficheiros até {freeMax} MB',
      'Entregas guardadas online na UE (em breve)',
    ] },
    project: { h: 'Projeto, para uma equipa que recebe modelos', price: '{pm} por mês para a sua empresa, com todos os projetos · {py} com faturação anual ({pt} por ano) · {ps} lugares incluídos', items: [
      'Um link com os seus requisitos, para que cada subempreiteiro verifique o ficheiro antes de o enviar. Carregá-lo pelo link (em breve)',
      'Os subempreiteiros enviam grátis e nunca ocupam um lugar',
      'Os seus requisitos verificados em cada ficheiro recebido (em breve)',
      'Colisões com responsável e prazo',
    ] },
    free: 'O visualizador gratuito não muda: abrir, medir, o Health Score, IDS e BCF continuam gratuitos no navegador, sem conta.',
    offerH: 'A oferta de fundador',
    offer: [
      '−{d} % no primeiro ano de Pro ou Projeto com pagamento anual. No Pro são {fy} no primeiro ano em vez de {t}.',
      'Para os primeiros {n} clientes. A oferta fecha a {date}; depois do primeiro ano aplica-se o preço normal.',
      'Entrar na lista não custa nada nem o compromete. Quando a cobrança abrir, decide você.',
    ],
    imgAlt: 'IFC Viewer Online com um modelo aberto e o painel do Health Score com o que corrigir',
    imgCap: 'O visualizador e o Health Score: gratuitos hoje, e a base dos planos pagos.',
    faqH: 'Perguntas',
    faq: [
      ['O visualizador gratuito continua gratuito?', 'Sim. Tudo o que hoje é gratuito no navegador continua gratuito: visualizador, Health Score, IDS, BCF e exportação. Os planos pagos só acrescentam o que precisa dos nossos servidores e novas ferramentas profissionais.'],
      ['Quando começa a cobrança?', 'Em janeiro de 2027. Até lá nada é cobrado e não se pede cartão. Escrevemos à lista quando abrir.'],
      ['Posso cancelar?', 'Sim, a qualquer momento. Os planos mensais terminam no fim do mês; sair da lista é um clique em qualquer email.'],
      ['Os meus ficheiros ficam no navegador?', 'Os seus ficheiros não são enviados, a menos que o escolha: o IFC é aberto e verificado no seu computador. Um ficheiro só é enviado quando pede algo que precisa do nosso servidor, como converter um IFC com uma conta gratuita ou uma função paga.'],
      ['O que fazem com o meu email?', 'Usamo-lo só para avisar quando o Pro abrir e explicar a oferta de fundador. Sem newsletter, sem partilha.'],
    ],
    formH: 'Entrar na lista de fundadores',
    pricing: 'Ver todos os preços',
  },
}

const it: FounderCopy = {
  label: 'Lista dei fondatori',
  title: 'Pro apre a gennaio 2027. Ti scriviamo all’apertura.',
  body: 'Lascia la tua email e ti scriviamo all’apertura. Il primo anno di Pro ha −{d} % finché dura l’offerta fondatori. {limit} Pro costa {m} al mese, o {y} al mese con pagamento annuale. Il visualizzatore gratuito resta gratuito.',
  points: [
    'Trova le interferenze tra modelli, decidi quali contano ed esportale in BCF, CSV o in un report HTML',
    'Certificati con il tuo logo, come link che il cliente può verificare',
    'File pesanti fino a {convMax} MB aperti per te, {convMonth} al mese{soon| (in arrivo)}. Oggi puoi provarlo gratis con file fino a {freeMax} MB',
  ],
  more: 'Di più sulla lista dei fondatori',
  emailLabel: 'Email',
  placeholder: 'tu@azienda.com',
  submit: 'Avvisatemi all’apertura',
  saving: 'Salvataggio…',
  ok: 'Fatto. Ti scriveremo quando apre Pro, con le condizioni fondatori se l’offerta è ancora aperta.',
  err: 'Impossibile salvare. Controlla l’indirizzo e riprova.',
  privacy: 'Usiamo questa email solo per avvisarti quando apre Pro. Disiscrizione con un clic.',
  privacyLink: 'Informativa sulla privacy',
  page: {
    title: 'Lista dei fondatori: −{d} % su Pro — IFC Viewer',
    desc: 'Pro e Progetto aprono a gennaio 2027. Ti scriviamo all’apertura. −{d} % il primo anno finché dura l’offerta fondatori.',
    nav: 'Lista dei fondatori',
    home: 'IFC Viewer Online',
    kicker: 'Lista dei fondatori · pagamenti da gennaio 2027',
    h1: 'Ti avvisiamo quando apre Pro',
    lead: 'I piani a pagamento aprono a gennaio 2027. Lascia la tua email e ti scriviamo all’apertura. Il primo anno di Pro o Progetto annuale ha −{d} % finché dura l’offerta fondatori: la lista non riserva un posto. Una email all’apertura, nient’altro.',
    plansH: 'Cosa aggiungono i piani a pagamento',
    pro: { h: 'Pro, per una persona', price: '{m} / mese, o {y} / mese con pagamento annuale ({t} l’anno)', items: [
      'Trova le interferenze tra modelli, decidi quali contano ed esportale in BCF, CSV o in un report HTML',
      'Certificati con il tuo logo, come link che il cliente può aprire e verificare',
      'File pesanti fino a {convMax} MB aperti per te, {convMonth} al mese{soon| (in arrivo)}. Oggi puoi provarlo gratis con file fino a {freeMax} MB',
      'Consegne conservate online nell’UE (in arrivo)',
    ] },
    project: { h: 'Progetto, per un team che riceve modelli', price: '{pm} al mese per la tua azienda, con tutti i progetti · {py} con fatturazione annuale ({pt} l’anno) · {ps} postazioni incluse', items: [
      'Un link con i tuoi requisiti, così ogni subappaltatore controlla il file prima di inviarlo. Caricarlo dal link (in arrivo)',
      'I subappaltatori inviano gratis e non occupano mai una postazione',
      'I tuoi requisiti controllati su ogni file ricevuto (in arrivo)',
      'Interferenze con un responsabile e una scadenza',
    ] },
    free: 'Il visualizzatore gratuito non cambia: aprire, misurare, Health Score, IDS e BCF restano gratuiti nel browser, senza account.',
    offerH: 'L’offerta fondatore',
    offer: [
      '−{d} % sul primo anno di Pro o Progetto con pagamento annuale. Su Pro sono {fy} il primo anno invece di {t}.',
      'Per i primi {n} clienti. L’offerta chiude il {date}; dopo il primo anno vale il prezzo normale.',
      'Iscriversi non costa nulla e non impegna a nulla. Quando aprono i pagamenti, decidi tu.',
    ],
    imgAlt: 'IFC Viewer Online con un modello aperto e il pannello Health Score con cosa correggere',
    imgCap: 'Il visualizzatore e l’Health Score: gratuiti oggi, e la base dei piani a pagamento.',
    faqH: 'Domande',
    faq: [
      ['Il visualizzatore gratuito resta gratuito?', 'Sì. Tutto ciò che oggi è gratuito nel browser resta gratuito: visualizzatore, Health Score, IDS, BCF ed esportazione. I piani a pagamento aggiungono solo ciò che richiede i nostri server e nuovi strumenti professionali.'],
      ['Quando iniziano i pagamenti?', 'A gennaio 2027. Fino ad allora non si paga nulla e non si chiede alcuna carta. Scriveremo alla lista all’apertura.'],
      ['Posso disdire?', 'Sì, in qualsiasi momento. I piani mensili terminano a fine mese; uscire dalla lista è un clic da qualsiasi email.'],
      ['I miei file restano nel browser?', 'I tuoi file non vengono caricati, a meno che non lo scelga tu: l’IFC viene aperto e verificato sul tuo computer. Un file viene inviato solo quando chiedi qualcosa che richiede il nostro server, come convertire un IFC con un account gratuito o una funzione a pagamento.'],
      ['Cosa fate con la mia email?', 'La usiamo solo per avvisarti quando apre Pro e spiegarti l’offerta fondatori. Nessuna newsletter, nessuna cessione.'],
    ],
    formH: 'Entra nella lista dei fondatori',
    pricing: 'Vedi tutti i prezzi',
  },
}

const ca: FounderCopy = {
  label: 'Llista de fundadors',
  title: 'Pro obre el gener de 2027. T’escrivim quan obri.',
  body: 'Deixa el teu correu i t’escrivim quan obri. El primer any de Pro té −{d} % mentre duri l’oferta de fundador. {limit} Pro costa {m} al mes, o {y} al mes amb pagament anual. El visor gratuït continua sent gratuït.',
  points: [
    'Troba les col·lisions entre models, decideix quines importen i exporta-les a BCF, CSV o un informe HTML',
    'Certificats amb el teu logo, com a enllaç que el client pot verificar',
    'Fitxers pesats de fins a {convMax} MB oberts per tu, {convMonth} al mes{soon| (aviat)}. Avui ho pots provar gratis amb fitxers de fins a {freeMax} MB',
  ],
  more: 'Més sobre la llista de fundadors',
  emailLabel: 'Correu',
  placeholder: 'tu@empresa.com',
  submit: 'Aviseu-me quan obri',
  saving: 'Desant…',
  ok: 'Fet. T’escriurem quan obri Pro, amb les condicions de fundador si l’oferta continua oberta.',
  err: 'No s’ha pogut desar. Revisa l’adreça i torna-ho a provar.',
  privacy: 'Només fem servir aquest correu per avisar-te quan obri Pro. Baixa amb un clic.',
  privacyLink: 'Política de privadesa',
  page: {
    title: 'Llista de fundadors: −{d} % a Pro — IFC Viewer',
    desc: 'Pro i Projecte obren el gener de 2027. Apunta’t i t’escrivim quan obrin. −{d} % el primer any mentre duri l’oferta de fundador.',
    nav: 'Llista de fundadors',
    home: 'IFC Viewer Online',
    kicker: 'Llista de fundadors · el cobrament obre el gener de 2027',
    h1: 'T’avisem quan obri Pro',
    lead: 'Els plans de pagament obren el gener de 2027. Deixa el teu correu i t’escrivim quan obrin. El primer any de Pro o Projecte anual té −{d} % mentre duri l’oferta de fundador: ser a la llista no reserva plaça. Un correu quan obri, res més.',
    plansH: 'Què afegeixen els plans de pagament',
    pro: { h: 'Pro, per a una persona', price: '{m} / mes, o {y} / mes amb pagament anual ({t} l’any)', items: [
      'Troba les col·lisions entre models, decideix quines importen i exporta-les a BCF, CSV o un informe HTML',
      'Certificats amb el teu logo, com a enllaç que el client pot obrir i verificar',
      'Fitxers pesats de fins a {convMax} MB oberts per tu, {convMonth} al mes{soon| (aviat)}. Avui ho pots provar gratis amb fitxers de fins a {freeMax} MB',
      'Lliuraments desats en línia a la UE (aviat)',
    ] },
    project: { h: 'Projecte, per a un equip que rep models', price: '{pm} al mes per a la teva empresa, amb tots els projectes · {py} amb facturació anual ({pt} l’any) · {ps} places incloses', items: [
      'Un enllaç amb els teus requisits, perquè cada subcontractista comprovi el fitxer abans d’enviar-te’l. Pujar-lo per l’enllaç (aviat)',
      'Els subcontractistes envien de franc i mai no ocupen una plaça',
      'Els teus requisits comprovats en cada fitxer que reps (aviat)',
      'Col·lisions amb responsable i data',
    ] },
    free: 'El visor gratuït no canvia: obrir, mesurar, el Health Score, IDS i BCF continuen gratuïts al navegador, sense compte.',
    offerH: 'L’oferta de fundador',
    offer: [
      '−{d} % el primer any de Pro o Projecte amb pagament anual. A Pro són {fy} el primer any en lloc de {t}.',
      'Per als primers {n} clients. L’oferta tanca el {date}; després del primer any s’aplica el preu normal.',
      'Apuntar-s’hi no costa res ni et compromet a res. Quan obri el cobrament, decideixes tu.',
    ],
    imgAlt: 'IFC Viewer Online amb un model obert i el plafó del Health Score amb el que cal corregir',
    imgCap: 'El visor i el Health Score: gratuïts avui, i la base dels plans de pagament.',
    faqH: 'Preguntes',
    faq: [
      ['El visor gratuït continua sent gratuït?', 'Sí. Tot el que avui és gratuït al navegador continua gratuït: visor, Health Score, IDS, BCF i exportació. Els plans de pagament només afegeixen el que necessita els nostres servidors i eines professionals noves.'],
      ['Quan comença el cobrament?', 'El gener de 2027. Fins aleshores no es cobra res ni es demana targeta. Escriurem a la llista quan obri.'],
      ['Puc cancel·lar?', 'Sí, en qualsevol moment. Els plans mensuals acaben a final de mes; sortir de la llista és un clic en qualsevol correu.'],
      ['Els meus fitxers es queden al navegador?', 'Els teus fitxers no es pugen si tu no ho decideixes: l’IFC s’obre i es comprova al teu ordinador. Un fitxer només s’envia quan demanes una cosa que necessita el nostre servidor, com convertir un IFC amb un compte gratuït o una funció de pagament.'],
      ['Què feu amb el meu correu?', 'Només el fem servir per avisar-te quan obri Pro i explicar-te l’oferta de fundador. Sense butlletí i sense cedir-lo.'],
    ],
    formH: 'Apunta’t a la llista de fundadors',
    pricing: 'Veure tots els preus',
  },
}

const zh: FounderCopy = {
  label: '创始用户名单',
  title: 'Pro 将于 2027 年 1 月推出。届时我们会写信通知您。',
  body: '留下邮箱，推出时我们会写信通知您。创始优惠有效期间，Pro 首年 −{d} %。{limit}Pro 每月 {m}，按年付费为每月 {y}。免费查看器继续免费。',
  points: [
    '找出模型之间的碰撞，判断哪些重要，并导出为 BCF、CSV 或 HTML 报告',
    '带您标志的证书，以客户可验证的链接提供',
    '最大 {convMax} MB 的大文件由我们为您打开，每月 {convMonth} 个{soon|（即将推出）}。现在可免费试用，文件最大 {freeMax} MB',
  ],
  more: '了解创始用户名单',
  emailLabel: '邮箱',
  placeholder: 'you@company.com',
  submit: '推出时通知我',
  saving: '正在保存…',
  ok: '完成。Pro 推出时我们会写信通知您；如果创始优惠仍然有效，会附上其条件。',
  err: '保存失败。请检查邮箱地址后重试。',
  privacy: '此邮箱仅用于在 Pro 推出时通知您。一键退订。',
  privacyLink: '隐私政策',
  page: {
    title: '创始用户名单：Pro 首年 −{d} % — IFC Viewer Online',
    desc: 'Pro 和项目版将于 2027 年 1 月推出。加入名单，推出时我们会写信通知您。创始优惠有效期间首年 −{d} %。',
    nav: '创始用户名单',
    home: 'IFC Viewer Online',
    kicker: '创始用户名单 · 2027 年 1 月开始收费',
    h1: 'Pro 推出时，我们会通知您',
    lead: '付费方案将于 2027 年 1 月推出。留下邮箱，推出时我们会写信给您。创始优惠有效期间，按年付费的 Pro 或项目版首年 −{d} %：加入名单并不预留名额。推出时只发一封邮件，别无其他。',
    plansH: '付费方案增加了什么',
    pro: { h: 'Pro，个人使用', price: '每月 {m}，或按年付费每月 {y}（每年 {t}）', items: [
      '找出模型之间的碰撞，判断哪些重要，并导出为 BCF、CSV 或 HTML 报告',
      '带您标志的证书，以客户可打开并验证的链接提供',
      '最大 {convMax} MB 的大文件由我们为您打开，每月 {convMonth} 个{soon|（即将推出）}。现在可免费试用，文件最大 {freeMax} MB',
      '交付成果在欧盟境内在线保存（即将推出）',
    ] },
    project: { h: '项目版，适合接收模型的团队', price: '每家公司每月 {pm}，含所有项目 · 按年付费 {py}（每年 {pt}） · 含 {ps} 个席位', items: [
      '一个包含您要求的链接，分包商发送前先自查文件。通过链接上传（即将推出）',
      '分包商免费发送，从不占用席位',
      '您收到的每个文件都按您的要求检查（即将推出）',
      '碰撞可指定负责人和截止日期',
    ] },
    free: '免费查看器不会改变：打开、测量、Health Score、IDS 和 BCF 继续在浏览器中免费使用，无需账户。',
    offerH: '创始优惠',
    offer: [
      '按年付费的 Pro 或项目版首年 −{d} %。Pro 首年为 {fy}，而不是 {t}。',
      '仅限前 {n} 位客户。优惠于 {date}截止；首年之后按正常价格计费。',
      '加入名单不收费，也没有任何义务。开始收费时由您决定。',
    ],
    imgAlt: 'IFC Viewer Online 打开了一个模型，Health Score 面板列出需要修复的问题',
    imgCap: '查看器和 Health Score：今天免费，也是付费方案的基础。',
    faqH: '常见问题',
    faq: [
      ['免费查看器还免费吗？', '是的。今天在浏览器中免费的一切都继续免费：查看器、Health Score、IDS、BCF 和导出。付费方案只增加需要我们服务器的功能和新的专业工具。'],
      ['什么时候开始收费？', '2027 年 1 月。在此之前不收任何费用，也不需要银行卡。开始时我们会通知名单上的用户。'],
      ['可以取消吗？', '可以，随时取消。月付方案在月底结束；在任意邮件中一键即可退出名单。'],
      ['我的文件会留在浏览器中吗？', '除非您选择上传，否则文件不会上传：IFC 在您的电脑上打开和检查。只有当您请求需要我们服务器的操作时才会发送文件，例如使用免费账户转换 IFC，或使用付费功能。'],
      ['你们如何使用我的邮箱？', '只用于在 Pro 推出时通知您，并说明创始优惠。没有新闻通讯，也不共享。'],
    ],
    formH: '加入创始用户名单',
    pricing: '查看全部价格',
  },
}

const ja: FounderCopy = {
  label: '創設者リスト',
  title: 'Pro は 2027 年 1 月に開始。開始時にご連絡します。',
  body: 'メールアドレスを残していただければ、開始時にご連絡します。創設者オファーの期間中は、Pro の初年度が −{d} % です。{limit}Pro は月額 {m}、年払いなら月額 {y} です。無料ビューアは無料のままです。',
  points: [
    'モデル間の干渉を見つけ、重要なものを判断し、BCF・CSV・HTML レポートに書き出し',
    '自社ロゴ入りの証明書を、クライアントが検証できるリンクで',
    '最大 {convMax} MB の重いファイルをこちらで開きます（月 {convMonth} 件{soon|、近日公開}）。今は {freeMax} MB までのファイルを無料でお試しいただけます',
  ],
  more: '創設者リストの詳細',
  emailLabel: 'メール',
  placeholder: 'you@company.com',
  submit: '開始時に知らせる',
  saving: '保存中…',
  ok: '完了しました。Pro の開始時にご連絡します。創設者オファーがまだ有効であれば、その条件もお知らせします。',
  err: '保存できませんでした。アドレスを確認して、もう一度お試しください。',
  privacy: 'このメールは Pro 開始のお知らせにのみ使用します。ワンクリックで解除できます。',
  privacyLink: 'プライバシーポリシー',
  page: {
    title: '創設者リスト：Pro が −{d} % — IFC Viewer Online',
    desc: 'Pro とプロジェクトは 2027 年 1 月に開始。登録すると開始時にご連絡します。創設者オファーの期間中は初年度 −{d} %。',
    nav: '創設者リスト',
    home: 'IFC Viewer Online',
    kicker: '創設者リスト · 課金開始は 2027 年 1 月',
    h1: 'Pro が始まったらお知らせします',
    lead: '有料プランは 2027 年 1 月に開始します。メールアドレスを残していただければ、開始時にご連絡します。創設者オファーの期間中は、年払いの Pro またはプロジェクトの初年度が −{d} % です。リストへの登録で枠が確保されるわけではありません。開始時に 1 通送るだけです。',
    plansH: '有料プランで加わるもの',
    pro: { h: 'Pro（個人向け）', price: '月額 {m}、または年払いで月額 {y}（年 {t}）', items: [
      'モデル間の干渉を見つけ、重要なものを判断し、BCF・CSV・HTML レポートに書き出し',
      '自社ロゴ入りの証明書を、クライアントが開いて検証できるリンクで',
      '最大 {convMax} MB の重いファイルをこちらで開きます（月 {convMonth} 件{soon|、近日公開}）。今は {freeMax} MB までのファイルを無料でお試しいただけます',
      '成果物を EU 内にオンライン保存（近日公開）',
    ] },
    project: { h: 'プロジェクト（モデルを受け取るチーム向け）', price: '1 社あたり月額 {pm}、全プロジェクト込み · 年払い {py}（年 {pt}） · {ps} 席込み', items: [
      '要件を入れたリンクで、協力会社が送る前に自分のファイルをチェック。リンクからのアップロード（近日公開）',
      '協力会社は無料で送信でき、席を使いません',
      '受け取るすべてのファイルを要件どおりにチェック（近日公開）',
      '担当者と期限を付けられる干渉',
    ] },
    free: '無料ビューアは変わりません。開く、計測、Health Score、IDS、BCF はブラウザで無料のまま、アカウントも不要です。',
    offerH: '創設者特典',
    offer: [
      '年払いの Pro またはプロジェクトの初年度が −{d} %。Pro なら初年度は {t} ではなく {fy} です。',
      '先着 {n} 社まで。特典は {date}に終了し、2 年目以降は通常価格です。',
      '登録は無料で、何の義務もありません。課金開始時にご判断ください。',
    ],
    imgAlt: 'モデルを開いた IFC Viewer Online と、修正点を一覧表示する Health Score パネル',
    imgCap: 'ビューアと Health Score：今日は無料で、有料プランの土台です。',
    faqH: 'よくある質問',
    faq: [
      ['無料ビューアは無料のままですか？', 'はい。今ブラウザで無料のものはすべて無料のままです：ビューア、Health Score、IDS、BCF、エクスポート。有料プランはサーバーが必要な機能と新しいプロ向けツールを追加するだけです。'],
      ['課金はいつ始まりますか？', '2027 年 1 月です。それまでは一切請求されず、カードも不要です。開始時にリストへお知らせします。'],
      ['解約できますか？', 'はい、いつでも。月払いプランは月末で終了し、リストからの解除はどのメールからでもワンクリックです。'],
      ['ファイルはブラウザ内に留まりますか？', 'ご自身で選ばない限り、ファイルはアップロードされません。IFC はお使いのコンピューターで開かれ、チェックされます。ファイルが送信されるのは、無料アカウントでの IFC の変換や有料機能など、当社のサーバーが必要な処理をご依頼になったときだけです。'],
      ['メールアドレスは何に使いますか？', 'Pro の開始と創設者オファーのお知らせにのみ使います。ニュースレターも第三者提供もありません。'],
    ],
    formH: '創設者リストに登録',
    pricing: 'すべての料金を見る',
  },
}

const th: FounderCopy = {
  label: 'รายชื่อผู้ก่อตั้ง',
  title: 'Pro เปิดเดือนมกราคม 2027 เราจะเขียนถึงคุณเมื่อเปิด',
  body: 'ฝากอีเมลไว้ แล้วเราจะเขียนถึงคุณเมื่อเปิด ปีแรกของ Pro ลด −{d} % ระหว่างที่ข้อเสนอผู้ก่อตั้งยังมีอยู่ {limit} Pro ราคา {m} ต่อเดือน หรือ {y} ต่อเดือนเมื่อจ่ายรายปี ตัวดูฟรียังคงฟรี',
  points: [
    'หาจุดชนระหว่างโมเดล ตัดสินว่าจุดไหนสำคัญ แล้วส่งออกเป็น BCF, CSV หรือรายงาน HTML',
    'ใบรับรองพร้อมโลโก้ของคุณ เป็นลิงก์ที่ลูกค้าตรวจสอบได้',
    'เราเปิดไฟล์ขนาดใหญ่สูงสุด {convMax} MB ให้คุณ {convMonth} ไฟล์ต่อเดือน{soon| (เร็ว ๆ นี้)} วันนี้ลองใช้ได้ฟรีกับไฟล์สูงสุด {freeMax} MB',
  ],
  more: 'ข้อมูลเพิ่มเติมเกี่ยวกับรายชื่อผู้ก่อตั้ง',
  emailLabel: 'อีเมล',
  placeholder: 'you@company.com',
  submit: 'แจ้งฉันเมื่อเปิด',
  saving: 'กำลังบันทึก…',
  ok: 'เรียบร้อย เราจะเขียนถึงคุณเมื่อ Pro เปิด พร้อมเงื่อนไขผู้ก่อตั้งหากข้อเสนอยังเปิดอยู่',
  err: 'บันทึกไม่สำเร็จ ตรวจสอบที่อยู่อีเมลแล้วลองอีกครั้ง',
  privacy: 'เราใช้อีเมลนี้เพื่อแจ้งเมื่อ Pro เปิดเท่านั้น ยกเลิกได้ในคลิกเดียว',
  privacyLink: 'นโยบายความเป็นส่วนตัว',
  page: {
    title: 'รายชื่อผู้ก่อตั้ง: ลด −{d} % สำหรับ Pro — IFC Viewer',
    desc: 'Pro และ Project เปิดเดือนมกราคม 2027 ลงชื่อแล้วเราจะเขียนถึงคุณเมื่อเปิด ปีแรกลด −{d} % ระหว่างที่ข้อเสนอผู้ก่อตั้งยังมีอยู่',
    nav: 'รายชื่อผู้ก่อตั้ง',
    home: 'IFC Viewer Online',
    kicker: 'รายชื่อผู้ก่อตั้ง · เริ่มเก็บเงินมกราคม 2027',
    h1: 'เราจะแจ้งคุณเมื่อ Pro เปิด',
    lead: 'แผนแบบชำระเงินเปิดเดือนมกราคม 2027 ฝากอีเมลไว้ แล้วเราจะเขียนถึงคุณเมื่อเปิด ปีแรกของ Pro หรือ Project แบบรายปีลด −{d} % ระหว่างที่ข้อเสนอผู้ก่อตั้งยังมีอยู่ การอยู่ในรายชื่อไม่ใช่การจองสิทธิ์ เราส่งอีเมลฉบับเดียวเมื่อเปิด ไม่มีอย่างอื่น',
    plansH: 'แผนแบบชำระเงินเพิ่มอะไรบ้าง',
    pro: { h: 'Pro สำหรับหนึ่งคน', price: '{m} / เดือน หรือ {y} / เดือนเมื่อจ่ายรายปี ({t} ต่อปี)', items: [
      'หาจุดชนระหว่างโมเดล ตัดสินว่าจุดไหนสำคัญ แล้วส่งออกเป็น BCF, CSV หรือรายงาน HTML',
      'ใบรับรองพร้อมโลโก้ของคุณ เป็นลิงก์ที่ลูกค้าเปิดและตรวจสอบได้',
      'เราเปิดไฟล์ขนาดใหญ่สูงสุด {convMax} MB ให้คุณ {convMonth} ไฟล์ต่อเดือน{soon| (เร็ว ๆ นี้)} วันนี้ลองใช้ได้ฟรีกับไฟล์สูงสุด {freeMax} MB',
      'เก็บงานส่งมอบออนไลน์ใน EU (เร็ว ๆ นี้)',
    ] },
    project: { h: 'Project สำหรับทีมที่รับโมเดล', price: '{pm} ต่อบริษัท / เดือน รวมทุกโปรเจกต์ · {py} เมื่อชำระรายปี ({pt} ต่อปี) · รวม {ps} ที่นั่ง', items: [
      'ลิงก์ที่มีข้อกำหนดของคุณ ให้ผู้รับเหมาช่วงตรวจไฟล์ก่อนส่ง การอัปโหลดผ่านลิงก์ (เร็ว ๆ นี้)',
      'ผู้รับเหมาช่วงส่งได้ฟรีและไม่ใช้ที่นั่ง',
      'ตรวจข้อกำหนดของคุณกับทุกไฟล์ที่ได้รับ (เร็ว ๆ นี้)',
      'จุดชนที่กำหนดผู้รับผิดชอบและวันครบกำหนดได้',
    ] },
    free: 'ตัวดูฟรีไม่เปลี่ยนแปลง: การเปิด การวัด Health Score, IDS และ BCF ยังฟรีในเบราว์เซอร์ ไม่ต้องมีบัญชี',
    offerH: 'ข้อเสนอผู้ก่อตั้ง',
    offer: [
      'ลด −{d} % ปีแรกสำหรับ Pro หรือ Project แบบรายปี สำหรับ Pro คือ {fy} ในปีแรกแทน {t}',
      'สำหรับลูกค้า {n} รายแรก ข้อเสนอปิดวันที่ {date} หลังปีแรกใช้ราคาปกติ',
      'การลงชื่อไม่มีค่าใช้จ่ายและไม่มีข้อผูกมัด เมื่อเปิดเก็บเงิน คุณเป็นผู้ตัดสินใจ',
    ],
    imgAlt: 'IFC Viewer Online เปิดโมเดลพร้อมแผง Health Score ที่แสดงสิ่งที่ต้องแก้ไข',
    imgCap: 'ตัวดูและ Health Score: ฟรีในวันนี้ และเป็นฐานของแผนแบบชำระเงิน',
    faqH: 'คำถาม',
    faq: [
      ['ตัวดูฟรียังฟรีอยู่ไหม', 'ใช่ ทุกอย่างที่ฟรีในเบราว์เซอร์วันนี้ยังคงฟรี: ตัวดู, Health Score, IDS, BCF และการส่งออก แผนแบบชำระเงินเพิ่มเฉพาะสิ่งที่ต้องใช้เซิร์ฟเวอร์ของเราและเครื่องมือมืออาชีพใหม่'],
      ['เริ่มเก็บเงินเมื่อไร', 'มกราคม 2027 ก่อนหน้านั้นไม่มีการเรียกเก็บเงินและไม่ต้องใช้บัตร เราจะแจ้งรายชื่อเมื่อเปิด'],
      ['ยกเลิกได้ไหม', 'ได้ทุกเมื่อ แผนรายเดือนสิ้นสุดเมื่อสิ้นเดือน และออกจากรายชื่อได้ในคลิกเดียวจากอีเมลใดก็ได้'],
      ['ไฟล์ของฉันอยู่ในเบราว์เซอร์ไหม', 'ไฟล์ของคุณจะไม่ถูกอัปโหลด เว้นแต่คุณจะเลือกเอง: IFC ถูกเปิดและตรวจบนคอมพิวเตอร์ของคุณ ไฟล์จะถูกส่งเฉพาะเมื่อคุณขอสิ่งที่ต้องใช้เซิร์ฟเวอร์ของเรา เช่น แปลง IFC ด้วยบัญชีฟรี หรือฟีเจอร์แบบชำระเงิน'],
      ['คุณทำอะไรกับอีเมลของฉัน', 'ใช้เพื่อแจ้งเมื่อ Pro เปิดและบอกข้อเสนอผู้ก่อตั้งเท่านั้น ไม่มีจดหมายข่าว ไม่แบ่งปัน'],
    ],
    formH: 'ลงชื่อในรายชื่อผู้ก่อตั้ง',
    pricing: 'ดูราคาทั้งหมด',
  },
}

export const FOUNDER_COPY: Record<FounderLang, FounderCopy> = { en, es, de, fr, pt, it, ca, zh, ja, th }

/**
 * The same offer once billing is on: the price with yearly payment and a button
 * to pay, instead of the list. It always names yearly billing, the only one it is for.
 */
export interface FounderBuyCopy { label: string; title: string; body: string; cta: string }

export const FOUNDER_BUY: Record<FounderLang, FounderBuyCopy> = {
  en: { label: 'Founder offer', title: '−{d} % on your first year of Pro', body: 'Paid yearly: {fy} the first year, then {t} a year. For the first {n} customers, until {date}. The free viewer stays free.', cta: 'Get Pro, paid yearly' },
  es: { label: 'Oferta de fundador', title: '−{d} % en tu primer año de Pro', body: 'Con pago anual: {fy} el primer año y después {t} al año. Para los primeros {n} clientes, hasta el {date}. El visor gratuito sigue gratis.', cta: 'Comprar Pro con pago anual' },
  de: { label: 'Gründerangebot', title: '−{d} % im ersten Jahr Pro', body: 'Bei jährlicher Zahlung: {fy} im ersten Jahr, danach {t} pro Jahr. Für die ersten {n} Kunden, bis {date}. Der kostenlose Viewer bleibt kostenlos.', cta: 'Pro kaufen, jährliche Zahlung' },
  fr: { label: 'Offre fondateur', title: '−{d} % sur votre première année de Pro', body: 'En paiement annuel : {fy} la première année, puis {t} par an. Pour les {n} premiers clients, jusqu’au {date}. La visionneuse gratuite le reste.', cta: 'Acheter Pro, paiement annuel' },
  pt: { label: 'Oferta de fundador', title: '−{d} % no seu primeiro ano de Pro', body: 'Pagamento anual: {fy} no primeiro ano, depois {t} por ano. Para os primeiros {n} clientes, até {date}. O visualizador grátis não muda.', cta: 'Comprar Pro, pagamento anual' },
  it: { label: 'Offerta fondatore', title: '−{d} % sul tuo primo anno di Pro', body: 'Pagamento annuale: {fy} il primo anno, poi {t} l’anno. Per i primi {n} clienti, fino al {date}. Il visualizzatore gratuito non cambia.', cta: 'Acquista Pro, pagamento annuale' },
  ca: { label: 'Oferta de fundador', title: '−{d} % en el teu primer any de Pro', body: 'Pagament anual: {fy} el primer any, després {t} l’any. Per als primers {n} clients, fins al {date}. El visor gratuït no canvia.', cta: 'Comprar Pro amb pagament anual' },
  zh: { label: '创始优惠', title: 'Pro 首年 −{d} %', body: '按年付费：首年 {fy}，之后每年 {t}。限前 {n} 位客户，截至 {date}。免费查看器继续免费。', cta: '购买 Pro（按年付费）' },
  ja: { label: '創設者オファー', title: 'Pro 初年度が −{d} %', body: '年払い：初年度 {fy}、以降は年 {t}。先着 {n} 名、{date}まで。無料ビューアは無料のままです。', cta: 'Pro を年払いで購入' },
  th: { label: 'ข้อเสนอผู้ก่อตั้ง', title: 'ลด −{d} % ในปีแรกของ Pro', body: 'จ่ายรายปี: {fy} ในปีแรก จากนั้น {t} ต่อปี สำหรับลูกค้า {n} รายแรก ถึงวันที่ {date} ตัวดูฟรียังคงฟรี', cta: 'ซื้อ Pro แบบจ่ายรายปี' },
}
