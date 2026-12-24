// ─── Founder list: the January 2027 waitlist ──────────────────────────────────
// Billing opens in January 2027. Until then, an email on this list keeps the
// founder price: −{d} % on the first year of yearly Pro or Project (D-370, the
// same offer as the in-viewer FounderEmailCard and the pricing page). Prices and
// the offer come from PRICES (src/lib/pricing/plans.ts), never typed here.
//
// Used by the home block (HomeStory.tsx, home-story-html.ts) and the /founder/
// page ×10 (scripts/seo/generate-founder-pages.ts). Every form POSTs to the same
// Worker /subscribe as the pricing page, with the `website` honeypot.

import { PRICES, formatEur } from '../pricing/plans'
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
  }
}

/**
 * Fill {m} {y} {t} {fy} {pm} {py} {pt} {ps} {d} {n}, and the conversion limits.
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
  title: 'Pro opens in January 2027. Keep the founder price now.',
  body: 'Leave your email and we keep −{d} % on your first year of Pro for you. Pro is {m} a month, or {y} a month billed yearly. The free viewer stays free.',
  points: [
    'Find the clashes between models, decide which ones matter and export them to BCF, CSV or a report with your logo',
    'Reports with your logo, as a link your client can verify',
    'Heavy files up to {convMax} MB opened for you, {convMonth} a month{soon| (coming)}. You can try it free today with files up to {freeMax} MB',
  ],
  more: 'More about the founder list',
  emailLabel: 'Email',
  placeholder: 'you@company.com',
  submit: 'Keep my price',
  saving: 'Saving…',
  ok: 'Done. Your founder price is saved; we will write when Pro opens.',
  err: 'Could not save it. Check the address and try again.',
  privacy: 'We only use this email to tell you when Pro opens. Unsubscribe in one click.',
  privacyLink: 'Privacy policy',
  page: {
    title: 'Founder list: −{d} % on Pro — IFC Viewer Online',
    desc: 'Pro and Project open in January 2027. Join the founder list and keep −{d} % on your first year. The free IFC viewer stays free.',
    nav: 'Founder list',
    home: 'IFC Viewer Online',
    kicker: 'Founder list · billing opens January 2027',
    h1: 'Keep the founder price before Pro opens',
    lead: 'Paid plans open in January 2027. Leave your email now and you keep −{d} % on your first year, on yearly Pro or Project. One email when it opens, nothing else.',
    plansH: 'What the paid plans add',
    pro: { h: 'Pro, for one person', price: '{m} / month, or {y} / month billed yearly ({t} a year)', items: [
      'Find the clashes between models, decide which ones matter and export them to BCF, CSV or a report with your logo',
      'Reports with your logo, as a link your client can open and verify',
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
      'For the first {n} customers. The offer closes on 31 January 2027; after the first year the normal price applies.',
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
      ['What do you do with my email?', 'We use it only to tell you when Pro opens and to keep your founder price. No newsletter, no sharing.'],
    ],
    formH: 'Join the founder list',
    pricing: 'See all prices',
  },
}

const es: FounderCopy = {
  label: 'Lista de fundadores',
  title: 'Pro abre en enero de 2027. Guarda ya el precio de fundador.',
  body: 'Deja tu email y te guardamos −{d} % el primer año de Pro. Pro cuesta {m} al mes, o {y} al mes con pago anual. El visor gratuito sigue gratis.',
  points: [
    'Encuentra las colisiones entre modelos, decide cuáles importan y expórtalas a BCF, CSV o un informe con tu logo',
    'Informes con tu logo, como enlace que tu cliente puede verificar',
    'Archivos pesados de hasta {convMax} MB abiertos por ti, {convMonth} al mes{soon| (próximamente)}. Hoy puedes probarlo gratis con archivos de hasta {freeMax} MB',
  ],
  more: 'Más sobre la lista de fundadores',
  emailLabel: 'Email',
  placeholder: 'tu@empresa.com',
  submit: 'Guardar mi precio',
  saving: 'Guardando…',
  ok: 'Hecho. Tu precio de fundador queda guardado; te escribiremos cuando abra Pro.',
  err: 'No se pudo guardar. Revisa la dirección e inténtalo de nuevo.',
  privacy: 'Solo usamos este email para avisarte cuando abra Pro. Baja en un clic.',
  privacyLink: 'Política de privacidad',
  page: {
    title: 'Lista de fundadores: −{d} % en Pro — IFC Viewer',
    desc: 'Pro y Proyecto abren en enero de 2027. Apúntate a la lista de fundadores y guarda −{d} % el primer año. El visor IFC gratuito sigue gratis.',
    nav: 'Lista de fundadores',
    home: 'IFC Viewer Online',
    kicker: 'Lista de fundadores · el cobro abre en enero de 2027',
    h1: 'Guarda el precio de fundador antes de que abra Pro',
    lead: 'Los planes de pago abren en enero de 2027. Deja tu email ahora y guardas −{d} % el primer año, en Pro o Proyecto anual. Un email cuando abra, nada más.',
    plansH: 'Qué añaden los planes de pago',
    pro: { h: 'Pro, para una persona', price: '{m} / mes, o {y} / mes con pago anual ({t} al año)', items: [
      'Encuentra las colisiones entre modelos, decide cuáles importan y expórtalas a BCF, CSV o un informe con tu logo',
      'Informes con tu logo, como enlace que tu cliente puede abrir y verificar',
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
      'Para los primeros {n} clientes. La oferta cierra el 31 de enero de 2027; tras el primer año se aplica el precio normal.',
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
      ['¿Qué hacéis con mi email?', 'Solo lo usamos para avisarte cuando abra Pro y guardar tu precio de fundador. Sin boletín y sin cederlo a nadie.'],
    ],
    formH: 'Apúntate a la lista de fundadores',
    pricing: 'Ver todos los precios',
  },
}

const de: FounderCopy = {
  label: 'Gründerliste',
  title: 'Pro startet im Januar 2027. Sichern Sie sich jetzt den Gründerpreis.',
  body: 'Hinterlassen Sie Ihre E-Mail und wir sichern Ihnen −{d} % im ersten Jahr Pro. Pro kostet {m} im Monat oder {y} im Monat bei jährlicher Zahlung. Der kostenlose Viewer bleibt kostenlos.',
  points: [
    'Kollisionen zwischen Modellen finden, entscheiden, welche zählen, und als BCF, CSV oder Bericht mit Ihrem Logo exportieren',
    'Berichte mit Ihrem Logo, als Link, den Ihr Auftraggeber prüfen kann',
    'Große Dateien bis {convMax} MB, für Sie geöffnet, {convMonth} pro Monat{soon| (demnächst)}. Heute kostenlos testen mit Dateien bis {freeMax} MB',
  ],
  more: 'Mehr zur Gründerliste',
  emailLabel: 'E-Mail',
  placeholder: 'sie@firma.com',
  submit: 'Preis sichern',
  saving: 'Wird gespeichert…',
  ok: 'Erledigt. Ihr Gründerpreis ist gesichert; wir melden uns, wenn Pro startet.',
  err: 'Speichern fehlgeschlagen. Prüfen Sie die Adresse und versuchen Sie es erneut.',
  privacy: 'Wir nutzen diese E-Mail nur, um Sie über den Start von Pro zu informieren. Abmeldung mit einem Klick.',
  privacyLink: 'Datenschutzerklärung',
  page: {
    title: 'Gründerliste: −{d} % auf Pro — IFC Viewer Online',
    desc: 'Pro und Projekt starten im Januar 2027. Tragen Sie sich in die Gründerliste ein und sichern Sie −{d} % im ersten Jahr. Der IFC-Viewer bleibt kostenlos.',
    nav: 'Gründerliste',
    home: 'IFC Viewer Online',
    kicker: 'Gründerliste · Abrechnung ab Januar 2027',
    h1: 'Den Gründerpreis sichern, bevor Pro startet',
    lead: 'Die bezahlten Pläne starten im Januar 2027. Hinterlassen Sie jetzt Ihre E-Mail und Sie behalten −{d} % im ersten Jahr, auf Pro oder Projekt jährlich. Eine E-Mail zum Start, sonst nichts.',
    plansH: 'Was die bezahlten Pläne hinzufügen',
    pro: { h: 'Pro, für eine Person', price: '{m} / Monat oder {y} / Monat bei jährlicher Zahlung ({t} pro Jahr)', items: [
      'Kollisionen zwischen Modellen finden, entscheiden, welche zählen, und als BCF, CSV oder Bericht mit Ihrem Logo exportieren',
      'Berichte mit Ihrem Logo, als Link, den Ihr Auftraggeber öffnen und prüfen kann',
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
      'Für die ersten {n} Kunden. Das Angebot endet am 31. Januar 2027; nach dem ersten Jahr gilt der normale Preis.',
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
      ['Was machen Sie mit meiner E-Mail?', 'Wir nutzen sie nur, um Sie über den Start von Pro zu informieren und Ihren Gründerpreis zu sichern. Kein Newsletter, keine Weitergabe.'],
    ],
    formH: 'In die Gründerliste eintragen',
    pricing: 'Alle Preise ansehen',
  },
}

const fr: FounderCopy = {
  label: 'Liste des fondateurs',
  title: 'Pro ouvre en janvier 2027. Gardez dès maintenant le prix fondateur.',
  body: 'Laissez votre email et nous vous gardons −{d} % la première année de Pro. Pro coûte {m} par mois, ou {y} par mois en facturation annuelle. La visionneuse gratuite reste gratuite.',
  points: [
    'Trouvez les conflits entre maquettes, décidez lesquels comptent et exportez-les en BCF, CSV ou dans un rapport à votre logo',
    'Des rapports à votre logo, en lien que votre client peut vérifier',
    'Fichiers lourds jusqu’à {convMax} Mo ouverts pour vous, {convMonth} par mois{soon| (bientôt)}. À essayer gratuitement dès aujourd’hui avec des fichiers jusqu’à {freeMax} Mo',
  ],
  more: 'En savoir plus sur la liste des fondateurs',
  emailLabel: 'Email',
  placeholder: 'vous@entreprise.com',
  submit: 'Garder mon prix',
  saving: 'Enregistrement…',
  ok: 'C’est fait. Votre prix fondateur est réservé ; nous vous écrirons à l’ouverture de Pro.',
  err: 'Enregistrement impossible. Vérifiez l’adresse et réessayez.',
  privacy: 'Nous utilisons cet email uniquement pour vous prévenir de l’ouverture de Pro. Désinscription en un clic.',
  privacyLink: 'Politique de confidentialité',
  page: {
    title: 'Liste des fondateurs : −{d} % sur Pro — IFC Viewer',
    desc: 'Pro et Projet ouvrent en janvier 2027. Rejoignez la liste des fondateurs et gardez −{d} % la première année. La visionneuse IFC reste gratuite.',
    nav: 'Liste des fondateurs',
    home: 'IFC Viewer Online',
    kicker: 'Liste des fondateurs · facturation dès janvier 2027',
    h1: 'Gardez le prix fondateur avant l’ouverture de Pro',
    lead: 'Les offres payantes ouvrent en janvier 2027. Laissez votre email maintenant et vous gardez −{d} % la première année, sur Pro ou Projet annuel. Un email à l’ouverture, rien d’autre.',
    plansH: 'Ce qu’ajoutent les offres payantes',
    pro: { h: 'Pro, pour une personne', price: '{m} / mois, ou {y} / mois en facturation annuelle ({t} par an)', items: [
      'Trouvez les conflits entre maquettes, décidez lesquels comptent et exportez-les en BCF, CSV ou dans un rapport à votre logo',
      'Des rapports à votre logo, en lien que votre client peut ouvrir et vérifier',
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
      'Pour les {n} premiers clients. L’offre se termine le 31 janvier 2027 ; après la première année, le prix normal s’applique.',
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
      ['Que faites-vous de mon email ?', 'Nous l’utilisons seulement pour vous prévenir de l’ouverture de Pro et garder votre prix fondateur. Pas de newsletter, aucun partage.'],
    ],
    formH: 'Rejoindre la liste des fondateurs',
    pricing: 'Voir tous les tarifs',
  },
}

const pt: FounderCopy = {
  label: 'Lista de fundadores',
  title: 'O Pro abre em janeiro de 2027. Guarde já o preço de fundador.',
  body: 'Deixe o seu email e guardamos −{d} % no primeiro ano de Pro. O Pro custa {m} por mês, ou {y} por mês com pagamento anual. O visualizador gratuito continua gratuito.',
  points: [
    'Encontre as colisões entre modelos, decida quais importam e exporte para BCF, CSV ou um relatório com o seu logótipo',
    'Relatórios com o seu logótipo, como link que o cliente pode verificar',
    'Ficheiros pesados até {convMax} MB abertos por si, {convMonth} por mês{soon| (em breve)}. Hoje pode experimentar grátis com ficheiros até {freeMax} MB',
  ],
  more: 'Mais sobre a lista de fundadores',
  emailLabel: 'Email',
  placeholder: 'voce@empresa.com',
  submit: 'Guardar o meu preço',
  saving: 'A guardar…',
  ok: 'Feito. O seu preço de fundador está guardado; escreveremos quando o Pro abrir.',
  err: 'Não foi possível guardar. Verifique o endereço e tente novamente.',
  privacy: 'Usamos este email apenas para avisar quando o Pro abrir. Cancele com um clique.',
  privacyLink: 'Política de privacidade',
  page: {
    title: 'Lista de fundadores: −{d} % no Pro — IFC Viewer',
    desc: 'O Pro e o Projeto abrem em janeiro de 2027. Entre na lista de fundadores e guarde −{d} % no primeiro ano. O visualizador IFC continua gratuito.',
    nav: 'Lista de fundadores',
    home: 'IFC Viewer Online',
    kicker: 'Lista de fundadores · cobrança a partir de janeiro de 2027',
    h1: 'Guarde o preço de fundador antes de o Pro abrir',
    lead: 'Os planos pagos abrem em janeiro de 2027. Deixe o seu email agora e guarda −{d} % no primeiro ano, no Pro ou Projeto anual. Um email quando abrir, mais nada.',
    plansH: 'O que os planos pagos acrescentam',
    pro: { h: 'Pro, para uma pessoa', price: '{m} / mês, ou {y} / mês com pagamento anual ({t} por ano)', items: [
      'Encontre as colisões entre modelos, decida quais importam e exporte para BCF, CSV ou um relatório com o seu logótipo',
      'Relatórios com o seu logótipo, como link que o cliente pode abrir e verificar',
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
      'Para os primeiros {n} clientes. A oferta fecha a 31 de janeiro de 2027; depois do primeiro ano aplica-se o preço normal.',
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
      ['O que fazem com o meu email?', 'Usamo-lo só para avisar quando o Pro abrir e guardar o seu preço de fundador. Sem newsletter, sem partilha.'],
    ],
    formH: 'Entrar na lista de fundadores',
    pricing: 'Ver todos os preços',
  },
}

const it: FounderCopy = {
  label: 'Lista dei fondatori',
  title: 'Pro apre a gennaio 2027. Tieni subito il prezzo fondatore.',
  body: 'Lascia la tua email e ti teniamo il −{d} % sul primo anno di Pro. Pro costa {m} al mese, o {y} al mese con pagamento annuale. Il visualizzatore gratuito resta gratuito.',
  points: [
    'Trova le interferenze tra modelli, decidi quali contano ed esportale in BCF, CSV o in un report con il tuo logo',
    'Report con il tuo logo, come link che il cliente può verificare',
    'File pesanti fino a {convMax} MB aperti per te, {convMonth} al mese{soon| (in arrivo)}. Oggi puoi provarlo gratis con file fino a {freeMax} MB',
  ],
  more: 'Di più sulla lista dei fondatori',
  emailLabel: 'Email',
  placeholder: 'tu@azienda.com',
  submit: 'Tieni il mio prezzo',
  saving: 'Salvataggio…',
  ok: 'Fatto. Il tuo prezzo fondatore è riservato; ti scriveremo quando apre Pro.',
  err: 'Impossibile salvare. Controlla l’indirizzo e riprova.',
  privacy: 'Usiamo questa email solo per avvisarti quando apre Pro. Disiscrizione con un clic.',
  privacyLink: 'Informativa sulla privacy',
  page: {
    title: 'Lista dei fondatori: −{d} % su Pro — IFC Viewer',
    desc: 'Pro e Progetto aprono a gennaio 2027. Entra nella lista dei fondatori e tieni il −{d} % sul primo anno. Il visualizzatore IFC resta gratuito.',
    nav: 'Lista dei fondatori',
    home: 'IFC Viewer Online',
    kicker: 'Lista dei fondatori · pagamenti da gennaio 2027',
    h1: 'Tieni il prezzo fondatore prima che apra Pro',
    lead: 'I piani a pagamento aprono a gennaio 2027. Lascia ora la tua email e tieni il −{d} % sul primo anno, su Pro o Progetto annuale. Una email all’apertura, nient’altro.',
    plansH: 'Cosa aggiungono i piani a pagamento',
    pro: { h: 'Pro, per una persona', price: '{m} / mese, o {y} / mese con pagamento annuale ({t} l’anno)', items: [
      'Trova le interferenze tra modelli, decidi quali contano ed esportale in BCF, CSV o in un report con il tuo logo',
      'Report con il tuo logo, come link che il cliente può aprire e verificare',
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
      'Per i primi {n} clienti. L’offerta chiude il 31 gennaio 2027; dopo il primo anno vale il prezzo normale.',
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
      ['Cosa fate con la mia email?', 'La usiamo solo per avvisarti quando apre Pro e tenere il tuo prezzo fondatore. Nessuna newsletter, nessuna cessione.'],
    ],
    formH: 'Entra nella lista dei fondatori',
    pricing: 'Vedi tutti i prezzi',
  },
}

const ca: FounderCopy = {
  label: 'Llista de fundadors',
  title: 'Pro obre el gener de 2027. Guarda ja el preu de fundador.',
  body: 'Deixa el teu correu i et guardem −{d} % el primer any de Pro. Pro costa {m} al mes, o {y} al mes amb pagament anual. El visor gratuït continua sent gratuït.',
  points: [
    'Troba les col·lisions entre models, decideix quines importen i exporta-les a BCF, CSV o un informe amb el teu logo',
    'Informes amb el teu logo, com a enllaç que el client pot verificar',
    'Fitxers pesats de fins a {convMax} MB oberts per tu, {convMonth} al mes{soon| (aviat)}. Avui ho pots provar gratis amb fitxers de fins a {freeMax} MB',
  ],
  more: 'Més sobre la llista de fundadors',
  emailLabel: 'Correu',
  placeholder: 'tu@empresa.com',
  submit: 'Guardar el meu preu',
  saving: 'Desant…',
  ok: 'Fet. El teu preu de fundador queda guardat; t’escriurem quan obri Pro.',
  err: 'No s’ha pogut desar. Revisa l’adreça i torna-ho a provar.',
  privacy: 'Només fem servir aquest correu per avisar-te quan obri Pro. Baixa amb un clic.',
  privacyLink: 'Política de privadesa',
  page: {
    title: 'Llista de fundadors: −{d} % a Pro — IFC Viewer',
    desc: 'Pro i Projecte obren el gener de 2027. Apunta’t a la llista de fundadors i guarda −{d} % el primer any. El visor IFC gratuït continua gratuït.',
    nav: 'Llista de fundadors',
    home: 'IFC Viewer Online',
    kicker: 'Llista de fundadors · el cobrament obre el gener de 2027',
    h1: 'Guarda el preu de fundador abans que obri Pro',
    lead: 'Els plans de pagament obren el gener de 2027. Deixa ara el teu correu i guardes −{d} % el primer any, a Pro o Projecte anual. Un correu quan obri, res més.',
    plansH: 'Què afegeixen els plans de pagament',
    pro: { h: 'Pro, per a una persona', price: '{m} / mes, o {y} / mes amb pagament anual ({t} l’any)', items: [
      'Troba les col·lisions entre models, decideix quines importen i exporta-les a BCF, CSV o un informe amb el teu logo',
      'Informes amb el teu logo, com a enllaç que el client pot obrir i verificar',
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
      'Per als primers {n} clients. L’oferta tanca el 31 de gener de 2027; després del primer any s’aplica el preu normal.',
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
      ['Què feu amb el meu correu?', 'Només el fem servir per avisar-te quan obri Pro i guardar el teu preu de fundador. Sense butlletí i sense cedir-lo.'],
    ],
    formH: 'Apunta’t a la llista de fundadors',
    pricing: 'Veure tots els preus',
  },
}

const zh: FounderCopy = {
  label: '创始用户名单',
  title: 'Pro 将于 2027 年 1 月推出。现在就保留创始价。',
  body: '留下邮箱，我们为您保留 Pro 首年 −{d} % 的优惠。Pro 每月 {m}，按年付费为每月 {y}。免费查看器继续免费。',
  points: [
    '找出模型之间的碰撞，判断哪些重要，并导出为 BCF、CSV 或带您标志的报告',
    '带您标志的报告，以客户可验证的链接提供',
    '最大 {convMax} MB 的大文件由我们为您打开，每月 {convMonth} 个{soon|（即将推出）}。现在可免费试用，文件最大 {freeMax} MB',
  ],
  more: '了解创始用户名单',
  emailLabel: '邮箱',
  placeholder: 'you@company.com',
  submit: '保留我的价格',
  saving: '正在保存…',
  ok: '完成。您的创始价已保留；Pro 推出时我们会通知您。',
  err: '保存失败。请检查邮箱地址后重试。',
  privacy: '此邮箱仅用于在 Pro 推出时通知您。一键退订。',
  privacyLink: '隐私政策',
  page: {
    title: '创始用户名单：Pro 首年 −{d} % — IFC Viewer Online',
    desc: 'Pro 和项目版将于 2027 年 1 月推出。加入创始用户名单，保留首年 −{d} % 的优惠。免费 IFC 查看器继续免费。',
    nav: '创始用户名单',
    home: 'IFC Viewer Online',
    kicker: '创始用户名单 · 2027 年 1 月开始收费',
    h1: '在 Pro 推出前保留创始价',
    lead: '付费方案将于 2027 年 1 月推出。现在留下邮箱，即可在按年付费的 Pro 或项目版上保留首年 −{d} % 的优惠。推出时只发一封邮件，别无其他。',
    plansH: '付费方案增加了什么',
    pro: { h: 'Pro，个人使用', price: '每月 {m}，或按年付费每月 {y}（每年 {t}）', items: [
      '找出模型之间的碰撞，判断哪些重要，并导出为 BCF、CSV 或带您标志的报告',
      '带您标志的报告，以客户可打开并验证的链接提供',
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
      '仅限前 {n} 位客户。优惠于 2027 年 1 月 31 日截止；首年之后按正常价格计费。',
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
      ['你们如何使用我的邮箱？', '只用于在 Pro 推出时通知您并保留您的创始价。没有新闻通讯，也不共享。'],
    ],
    formH: '加入创始用户名单',
    pricing: '查看全部价格',
  },
}

const ja: FounderCopy = {
  label: '創設者リスト',
  title: 'Pro は 2027 年 1 月に開始。創設者価格を今のうちに確保。',
  body: 'メールアドレスを残すと、Pro 初年度の −{d} % を確保します。Pro は月額 {m}、年払いなら月額 {y} です。無料ビューアは無料のままです。',
  points: [
    'モデル間の干渉を見つけ、重要なものを判断し、BCF・CSV・自社ロゴ入りレポートに書き出し',
    '自社ロゴ入りのレポートを、クライアントが検証できるリンクで',
    '最大 {convMax} MB の重いファイルをこちらで開きます（月 {convMonth} 件{soon|、近日公開}）。今は {freeMax} MB までのファイルを無料でお試しいただけます',
  ],
  more: '創設者リストの詳細',
  emailLabel: 'メール',
  placeholder: 'you@company.com',
  submit: '価格を確保',
  saving: '保存中…',
  ok: '完了しました。創設者価格を確保しました。Pro 開始時にお知らせします。',
  err: '保存できませんでした。アドレスを確認して、もう一度お試しください。',
  privacy: 'このメールは Pro 開始のお知らせにのみ使用します。ワンクリックで解除できます。',
  privacyLink: 'プライバシーポリシー',
  page: {
    title: '創設者リスト：Pro が −{d} % — IFC Viewer Online',
    desc: 'Pro とプロジェクトは 2027 年 1 月に開始。創設者リストに登録して初年度 −{d} % を確保。無料の IFC ビューアは無料のままです。',
    nav: '創設者リスト',
    home: 'IFC Viewer Online',
    kicker: '創設者リスト · 課金開始は 2027 年 1 月',
    h1: 'Pro 開始前に創設者価格を確保',
    lead: '有料プランは 2027 年 1 月に開始します。今メールアドレスを残すと、年払いの Pro またはプロジェクトで初年度 −{d} % を確保できます。開始時に 1 通送るだけです。',
    plansH: '有料プランで加わるもの',
    pro: { h: 'Pro（個人向け）', price: '月額 {m}、または年払いで月額 {y}（年 {t}）', items: [
      'モデル間の干渉を見つけ、重要なものを判断し、BCF・CSV・自社ロゴ入りレポートに書き出し',
      '自社ロゴ入りのレポートを、クライアントが開いて検証できるリンクで',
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
      '先着 {n} 社まで。特典は 2027 年 1 月 31 日に終了し、2 年目以降は通常価格です。',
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
      ['メールアドレスは何に使いますか？', 'Pro 開始のお知らせと創設者価格の確保にのみ使います。ニュースレターも第三者提供もありません。'],
    ],
    formH: '創設者リストに登録',
    pricing: 'すべての料金を見る',
  },
}

const th: FounderCopy = {
  label: 'รายชื่อผู้ก่อตั้ง',
  title: 'Pro เปิดเดือนมกราคม 2027 เก็บราคาผู้ก่อตั้งไว้ตั้งแต่ตอนนี้',
  body: 'ฝากอีเมลไว้ แล้วเราจะเก็บส่วนลด −{d} % ปีแรกของ Pro ไว้ให้คุณ Pro ราคา {m} ต่อเดือน หรือ {y} ต่อเดือนเมื่อจ่ายรายปี ตัวดูฟรียังคงฟรี',
  points: [
    'หาจุดชนระหว่างโมเดล ตัดสินว่าจุดไหนสำคัญ แล้วส่งออกเป็น BCF, CSV หรือรายงานพร้อมโลโก้ของคุณ',
    'รายงานพร้อมโลโก้ของคุณ เป็นลิงก์ที่ลูกค้าตรวจสอบได้',
    'เราเปิดไฟล์ขนาดใหญ่สูงสุด {convMax} MB ให้คุณ {convMonth} ไฟล์ต่อเดือน{soon| (เร็ว ๆ นี้)} วันนี้ลองใช้ได้ฟรีกับไฟล์สูงสุด {freeMax} MB',
  ],
  more: 'ข้อมูลเพิ่มเติมเกี่ยวกับรายชื่อผู้ก่อตั้ง',
  emailLabel: 'อีเมล',
  placeholder: 'you@company.com',
  submit: 'เก็บราคาของฉัน',
  saving: 'กำลังบันทึก…',
  ok: 'เรียบร้อย ราคาผู้ก่อตั้งของคุณถูกเก็บไว้แล้ว เราจะแจ้งเมื่อ Pro เปิด',
  err: 'บันทึกไม่สำเร็จ ตรวจสอบที่อยู่อีเมลแล้วลองอีกครั้ง',
  privacy: 'เราใช้อีเมลนี้เพื่อแจ้งเมื่อ Pro เปิดเท่านั้น ยกเลิกได้ในคลิกเดียว',
  privacyLink: 'นโยบายความเป็นส่วนตัว',
  page: {
    title: 'รายชื่อผู้ก่อตั้ง: ลด −{d} % สำหรับ Pro — IFC Viewer',
    desc: 'Pro และ Project เปิดเดือนมกราคม 2027 ลงชื่อในรายชื่อผู้ก่อตั้งและเก็บส่วนลด −{d} % ปีแรก ตัวดู IFC ฟรียังคงฟรี',
    nav: 'รายชื่อผู้ก่อตั้ง',
    home: 'IFC Viewer Online',
    kicker: 'รายชื่อผู้ก่อตั้ง · เริ่มเก็บเงินมกราคม 2027',
    h1: 'เก็บราคาผู้ก่อตั้งก่อนที่ Pro จะเปิด',
    lead: 'แผนแบบชำระเงินเปิดเดือนมกราคม 2027 ฝากอีเมลตอนนี้ แล้วคุณจะได้ส่วนลด −{d} % ปีแรก สำหรับ Pro หรือ Project แบบรายปี เราส่งอีเมลฉบับเดียวเมื่อเปิด ไม่มีอย่างอื่น',
    plansH: 'แผนแบบชำระเงินเพิ่มอะไรบ้าง',
    pro: { h: 'Pro สำหรับหนึ่งคน', price: '{m} / เดือน หรือ {y} / เดือนเมื่อจ่ายรายปี ({t} ต่อปี)', items: [
      'หาจุดชนระหว่างโมเดล ตัดสินว่าจุดไหนสำคัญ แล้วส่งออกเป็น BCF, CSV หรือรายงานพร้อมโลโก้ของคุณ',
      'รายงานพร้อมโลโก้ของคุณ เป็นลิงก์ที่ลูกค้าเปิดและตรวจสอบได้',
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
      'สำหรับลูกค้า {n} รายแรก ข้อเสนอปิดวันที่ 31 มกราคม 2027 หลังปีแรกใช้ราคาปกติ',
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
      ['คุณทำอะไรกับอีเมลของฉัน', 'ใช้เพื่อแจ้งเมื่อ Pro เปิดและเก็บราคาผู้ก่อตั้งของคุณเท่านั้น ไม่มีจดหมายข่าว ไม่แบ่งปัน'],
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
  en: { label: 'Founder offer', title: '−{d} % on your first year of Pro', body: 'Paid yearly: {fy} the first year, then {t} a year. For the first {n} customers, until 31 January 2027. The free viewer stays free.', cta: 'Get Pro, paid yearly' },
  es: { label: 'Oferta de fundador', title: '−{d} % en tu primer año de Pro', body: 'Con pago anual: {fy} el primer año y después {t} al año. Para los primeros {n} clientes, hasta el 31 de enero de 2027. El visor gratuito sigue gratis.', cta: 'Comprar Pro con pago anual' },
  de: { label: 'Gründerangebot', title: '−{d} % im ersten Jahr Pro', body: 'Bei jährlicher Zahlung: {fy} im ersten Jahr, danach {t} pro Jahr. Für die ersten {n} Kunden, bis 31. Januar 2027. Der kostenlose Viewer bleibt kostenlos.', cta: 'Pro kaufen, jährliche Zahlung' },
  fr: { label: 'Offre fondateur', title: '−{d} % sur votre première année de Pro', body: 'En paiement annuel : {fy} la première année, puis {t} par an. Pour les {n} premiers clients, jusqu’au 31 janvier 2027. La visionneuse gratuite le reste.', cta: 'Acheter Pro, paiement annuel' },
  pt: { label: 'Oferta de fundador', title: '−{d} % no seu primeiro ano de Pro', body: 'Pagamento anual: {fy} no primeiro ano, depois {t} por ano. Para os primeiros {n} clientes, até 31 de janeiro de 2027. O visualizador grátis não muda.', cta: 'Comprar Pro, pagamento anual' },
  it: { label: 'Offerta fondatore', title: '−{d} % sul tuo primo anno di Pro', body: 'Pagamento annuale: {fy} il primo anno, poi {t} l’anno. Per i primi {n} clienti, fino al 31 gennaio 2027. Il visualizzatore gratuito non cambia.', cta: 'Acquista Pro, pagamento annuale' },
  ca: { label: 'Oferta de fundador', title: '−{d} % en el teu primer any de Pro', body: 'Pagament anual: {fy} el primer any, després {t} l’any. Per als primers {n} clients, fins al 31 de gener de 2027. El visor gratuït no canvia.', cta: 'Comprar Pro amb pagament anual' },
  zh: { label: '创始优惠', title: 'Pro 首年 −{d} %', body: '按年付费：首年 {fy}，之后每年 {t}。限前 {n} 位客户，截至 2027 年 1 月 31 日。免费查看器继续免费。', cta: '购买 Pro（按年付费）' },
  ja: { label: '創設者オファー', title: 'Pro 初年度が −{d} %', body: '年払い：初年度 {fy}、以降は年 {t}。先着 {n} 名、2027 年 1 月 31 日まで。無料ビューアは無料のままです。', cta: 'Pro を年払いで購入' },
  th: { label: 'ข้อเสนอผู้ก่อตั้ง', title: 'ลด −{d} % ในปีแรกของ Pro', body: 'จ่ายรายปี: {fy} ในปีแรก จากนั้น {t} ต่อปี สำหรับลูกค้า {n} รายแรก ถึงวันที่ 31 มกราคม 2027 ตัวดูฟรียังคงฟรี', cta: 'ซื้อ Pro แบบจ่ายรายปี' },
}
