// ─── Pricing page copy ×10: plan cards, the now/roadmap split, one email form ──
// Only the strings the card layout added (T-387). Everything else — plan names,
// FAQ, row labels, prices text — stays in pricing-i18n.ts and is reused.
// `{q}` `{t}` `{n}` are filled with numbers already formatted for the language.

import type { PricingLang } from '../../../src/lib/pricing/pricing-paths'
import { whenReady } from '../workspace-ready'

export type CardPlan = 'free' | 'report' | 'pro' | 'project'

export interface PageCopy {
  /** Badge on the free card. Paid cards reuse price.soon ("Early access: not on sale yet"). */
  now: string
  notifyCta: string
  billing: string
  monthly: string
  yearly: string
  forever: string
  perModel: string
  perMonth: string
  perCompany: string
  billedMonthly: string
  /** Under the cards' heading: the buy page says it beside each price. */
  vat: string
  billedYearly: string
  /** The paid cards read the lead of their own page (plan-detail-copy.ts). */
  freeOutcome: string
  freeInc: string[]
  reportInc: string[]
  proClash: string
  /** Clash coordination (C2 in src/lib/plans/features.ts): live, and the Project plan opens it. */
  projClash: string
  /** What Pro and Project list once the workspace is open (workspace-ready-copy.ts). Without them, the cards list what works today and mark the rest as coming. */
  proInc?: string[]
  projectInc?: string[]
  /** One case through the four plans, also on each plan's page. Illustrative: not the building of the captures. */
  example: { heading: string; scenario: string; steps: Record<CardPlan, string> }
  /** Pro against Project: task, Pro, Project. */
  comparison: { heading: string; rows: string[][] }
  alt: Record<CardPlan, string>
  splitH2: string
  nowH: string
  nextH: string
  notifyH2: string
  planLegend: string
  /** Commitment ladder (free sample, certified pack once, Pro) and the Solibri anchor. `{s}` = Solibri Essential, yearly (always name the plan). */
  ladder: Record<'h2' | 'freeName' | 'freeBody' | 'packName' | 'packBody' | 'proName' | 'proBody' | 'perMonth' | 'once' | 'anchor' | 'reserveCta' | 'reserved' | 'noCharge', string>
}

const en: PageCopy = {
  now: 'Available now',
  notifyCta: 'Notify me when available',
  vat: 'The prices of these plans include VAT.',
  billing: 'Billing',
  monthly: 'Monthly',
  yearly: 'Yearly',
  forever: 'forever, no account',
  perModel: 'per model · 5 for {q}',
  perMonth: 'per month',
  perCompany: 'a month for your company, all projects included',
  billedMonthly: 'billed monthly',
  billedYearly: 'billed yearly, {t} a year',
  freeOutcome: 'Open an IFC in your browser and find missing information before you send it. No account needed.',
  freeInc: [
    'Check your client’s requirements with an IDS file',
    'Locate issues in 3D and compare two versions',
    'Your file stays on your device unless you choose to upload it',
  ],
  reportInc: ['Apply the available automatic fixes', 'See the result of each check', 'Share a verifiable link for {n} months'],
  proClash: 'Clash detection across models',
  projClash: 'Clashes with an owner and a due date',
  example: {
    heading: 'One model, four ways to work',
    scenario: 'Your client needs a fire rating on every door. Eight doors are missing it.',
    steps: {
      free: 'Load your client’s IDS and find the eight doors in 3D. Add the ratings in your design software and check the new IFC.',
      report: 'Once the ratings are in place, send the report. Your client can verify which file you checked and see the result of each check.',
      pro: 'Compare the original and revised models. Six doors now have a rating. Find the two that still need attention.',
      project: 'After the first revision, two doors still need a rating. Assign the two doors to the architect for Friday. Check the revised file before closing the issue.',
    },
  },
  comparison: {
    heading: 'Pro or Project?',
    rows: [
      ['Tasks', 'Plan reviews in a list, on a board or on a calendar.', 'Assign owners and due dates. Prepare for meetings with a list of open decisions.'],
      ['Clients', 'Prepare a report with results and changes.', 'Prepare a summary of changes and decisions for your client.'],
    ],
  },
  alt: {
    free: 'Real capture: coordination check of the Hotel Vela federation, units and alignment of three files and 93 issues from 109 clashes',
    report: 'Real capture: delivery report of a passing file, with each check, the file SHA-256, the report fingerprint and how to verify it',
    pro: 'Real capture: clash detection on the Hotel Vela federation, 93 issues from 109 clashes, one clash in a section box with a 340 mm overlap',
    project: 'Real capture: delivery control, 1 of 4 deliveries accepted, three rejected with the reason and the fix',
  },
  splitH2: 'What works today, and what is coming',
  nowH: 'Available now, free',
  nextH: 'Early access and roadmap: not on sale yet',
  notifyH2: 'Hear when your plan opens',
  planLegend: 'Plan',
  ladder: {
    h2: 'One delivery or regular reviews?',
    freeName: 'Free',
    freeBody: 'Check an IFC in your browser without creating an account.',
    packName: 'One-off report',
    packBody: 'Pay once, no subscription. Deliver the corrected IFC and a verifiable report. On sale from January 2027. Leave your email and we write when it opens.',
    proName: 'Pro',
    proBody: "For regular deliveries, cancel any time.",
    perMonth: "per month",
    once: "once",
    anchor: "In Solibri, model checking starts at Essential, {s} a year.",
    reserveCta: "Tell me when it opens",
    reserved: "Done. We will write to you when it opens.",
    noCharge: "Leaving your email costs nothing.",
  },
}

const es: PageCopy = {
  now: 'Disponible ya',
  notifyCta: 'Avísame cuando esté disponible',
  vat: 'Los precios de estos planes incluyen IVA.',
  billing: 'Facturación',
  monthly: 'Mensual',
  yearly: 'Anual',
  forever: 'para siempre, sin cuenta',
  perModel: 'por modelo · 5 por {q}',
  perMonth: 'al mes',
  perCompany: 'al mes para tu empresa, con todos tus proyectos',
  billedMonthly: 'facturado cada mes',
  billedYearly: 'facturado al año, {t} al año',
  freeOutcome: 'Abre un IFC en el navegador y descubre qué información falta antes de enviarlo. Sin crear una cuenta.',
  freeInc: [
    'Comprueba los requisitos de tu cliente con un archivo IDS',
    'Localiza errores en 3D y compara dos versiones',
    'Tu archivo se queda en tu dispositivo salvo que decidas subirlo',
  ],
  reportInc: ['Aplica las correcciones automáticas disponibles', 'Consulta el resultado de cada comprobación', 'Comparte un enlace verificable durante {n} meses'],
  proClash: 'Detección de colisiones entre modelos',
  projClash: 'Colisiones con responsable y fecha',
  example: {
    heading: 'Un mismo modelo, cuatro formas de trabajar',
    scenario: 'Tu cliente pide que cada puerta indique su resistencia al fuego. En ocho puertas falta ese dato.',
    steps: {
      free: 'Carga el IDS del cliente y localiza las ocho puertas en 3D. Completa los datos en tu programa de diseño y vuelve a comprobar el IFC.',
      report: 'Una vez añadidos los datos, envía el informe. Tu cliente puede verificar qué archivo revisaste y ver el resultado de cada comprobación.',
      pro: 'Compara la primera versión con la nueva. Seis puertas ya tienen el dato. Localiza las dos pendientes para la próxima entrega.',
      project: 'Tras la primera corrección quedan dos puertas sin el dato. Asigna la incidencia a la arquitecta para el viernes. Revisa el archivo corregido antes de cerrarla.',
    },
  },
  comparison: {
    heading: '¿Pro o Proyecto?',
    rows: [
      [
        'Tareas',
        'Planifica tus revisiones en una lista, un tablero o un calendario.',
        'Asigna responsables y fechas. Prepara la reunión con las decisiones pendientes.',
      ],
      ['Clientes', 'Prepara un informe con los resultados y los cambios.', 'Prepara un resumen de cambios y decisiones para el cliente.'],
    ],
  },
  alt: {
    free: 'Captura real: comprobación de coordinación de la federación Hotel Vela, unidades y alineación de tres archivos y 93 incidencias de 109 colisiones',
    report: 'Captura real: informe de entrega de un archivo que cumple, con cada comprobación, el SHA-256 del archivo, la huella del informe y cómo verificarlo',
    pro: 'Captura real: detección de colisiones en la federación Hotel Vela, 93 incidencias de 109 colisiones, una colisión en caja de sección con 340 mm de solape',
    project: 'Captura real: control de entregas, 1 de 4 entregas aceptada, tres rechazadas con el motivo y la corrección',
  },
  splitH2: 'Qué funciona hoy y qué está por llegar',
  nowH: 'Disponible ya, gratis',
  nextH: 'Acceso anticipado y hoja de ruta: aún no a la venta',
  notifyH2: 'Te avisamos cuando abra tu plan',
  planLegend: 'Plan',
  ladder: {
    h2: '¿Una entrega o varias revisiones?',
    freeName: 'Gratis',
    freeBody: 'Revisa un IFC en el navegador sin crear una cuenta.',
    packName: 'Informe puntual',
    packBody: 'Pago único, sin suscripción. Entrega el IFC corregido y un informe verificable. A la venta en enero de 2027. Deja tu correo y te avisaremos cuando esté disponible.',
    proName: 'Pro',
    proBody: "Para entregas habituales, cancela cuando quieras.",
    perMonth: "al mes",
    once: "una vez",
    anchor: "En Solibri, la verificación de modelos empieza en Essential, {s} al año.",
    reserveCta: "Avisadme cuando abra",
    reserved: "Hecho. Te escribiremos cuando abra.",
    noCharge: "Dejar tu email no cuesta nada.",
  },
}

const de: PageCopy = {
  now: 'Jetzt verfügbar',
  notifyCta: 'Bei Start benachrichtigen',
  vat: 'Die Preise dieser Pläne enthalten die MwSt.',
  billing: 'Abrechnung',
  monthly: 'Monatlich',
  yearly: 'Jährlich',
  forever: 'dauerhaft, ohne Konto',
  perModel: 'pro Modell · 5 für {q}',
  perMonth: 'pro Monat',
  perCompany: 'im Monat für Ihr Unternehmen, alle Projekte inklusive',
  billedMonthly: 'monatliche Abrechnung',
  billedYearly: 'jährliche Abrechnung, {t} pro Jahr',
  freeOutcome: 'Öffnen Sie ein IFC im Browser und finden Sie fehlende Angaben vor der Abgabe. Ohne Konto.',
  freeInc: [
    'Kundenanforderungen mit einer IDS-Datei prüfen',
    'Fehler in 3D finden und zwei Versionen vergleichen',
    'Dateien werden nur hochgeladen, wenn Sie es wollen',
  ],
  reportInc: ['Ein Modell, in Ihrem Browser geprüft', 'Bericht und verifizierbarer Link für {n} Monate', 'Das Original-IFC wird nie gespeichert', 'Ohne Abo'],
  proClash: 'Kollisionsprüfung zwischen Modellen',
  projClash: 'Kollisionen mit Verantwortlichem und Termin',
  example: {
    heading: 'Ein Modell, vier Arbeitsweisen',
    scenario: 'Ihr Kunde verlangt für jede Tür eine Feuerwiderstandsklasse. Bei acht Türen fehlt sie.',
    steps: {
      free: 'Laden Sie die IDS und finden Sie die acht Türen in 3D. Ergänzen Sie die Werte im Planungsprogramm und prüfen Sie das IFC erneut.',
      report: 'Senden Sie nach der Korrektur den Bericht. Ihr Kunde kann die geprüfte Datei und jedes Ergebnis nachvollziehen.',
      pro: 'Vergleichen Sie beide Versionen. Bei sechs Türen ist der Wert eingetragen. Finden Sie die beiden übrigen Türen.',
      project: 'Nach der ersten Korrektur fehlt der Wert noch bei zwei Türen. Weisen Sie die zwei Türen der Architektin bis Freitag zu. Prüfen Sie die Korrektur vor dem Abschluss.',
    },
  },
  comparison: {
    heading: 'Pro oder Projekt?',
    rows: [
      ['Aufgaben', 'Prüfungen in Liste, Board oder Kalender planen.', 'Aufgaben und Termine zuweisen und offene Entscheidungen besprechen.'],
      ['Kunden', 'Ergebnisse und Änderungen im Bericht zusammenfassen.', 'Eine Zusammenfassung der Änderungen und Entscheidungen für den Kunden vorbereiten.'],
    ],
  },
  alt: {
    free: 'Echter Screenshot: Koordinationsprüfung der Föderation Hotel Vela, Einheiten und Ausrichtung von drei Dateien und 93 Befunde aus 109 Kollisionen',
    report: 'Echter Screenshot: Lieferbericht einer bestandenen Datei mit jeder Prüfung, SHA-256 der Datei, Fingerabdruck des Berichts und Prüfanleitung',
    pro: 'Echter Screenshot: Kollisionsprüfung der Föderation Hotel Vela, 93 Befunde aus 109 Kollisionen, eine Kollision im Schnittquader mit 340 mm Überlappung',
    project: 'Echter Screenshot: Lieferkontrolle, 1 von 4 Lieferungen angenommen, drei abgelehnt mit Grund und Korrektur',
  },
  splitH2: 'Was heute funktioniert und was kommt',
  nowH: 'Jetzt verfügbar, kostenlos',
  nextH: 'Early Access und Roadmap: noch nicht käuflich',
  notifyH2: 'Erfahren Sie, wenn Ihr Plan startet',
  planLegend: 'Plan',
  ladder: {
    h2: "Von kostenlos bis Pro, Schritt für Schritt",
    freeName: 'Kostenlos',
    freeBody: "Prüfen Sie Ihr Modell und sehen Sie die ersten Korrekturen im Browser, ohne Konto.",
    packName: 'Einzelbericht',
    packBody: "Einmalzahlung, kein Abo. Ein Modell korrigiert und zertifiziert, mit einem Bericht zur Übergabe. Erhältlich ab Januar 2027; hinterlassen Sie Ihre E-Mail, wir schreiben Ihnen zum Start.",
    proName: 'Pro',
    proBody: "Für regelmäßige Lieferungen, jederzeit kündbar.",
    perMonth: "pro Monat",
    once: "einmalig",
    anchor: "In Solibri beginnt die Modellprüfung bei Essential, {s} pro Jahr.",
    reserveCta: "Zum Start benachrichtigen",
    reserved: "Erledigt. Wir schreiben Ihnen zum Start.",
    noCharge: "Ihre E-Mail zu hinterlassen kostet nichts.",
  },
}

const fr: PageCopy = {
  now: 'Disponible maintenant',
  notifyCta: 'Me prévenir à l’ouverture',
  vat: 'Les prix de ces offres incluent la TVA.',
  billing: 'Facturation',
  monthly: 'Mensuel',
  yearly: 'Annuel',
  forever: 'pour toujours, sans compte',
  perModel: 'par maquette · 5 pour {q}',
  perMonth: 'par mois',
  perCompany: 'par mois pour votre entreprise, tous vos projets inclus',
  billedMonthly: 'facturé chaque mois',
  billedYearly: 'facturé à l’année, {t} par an',
  freeOutcome: 'Ouvrez un IFC dans votre navigateur et repérez les données manquantes avant l’envoi. Sans compte.',
  freeInc: [
    'Vérifiez les exigences du client avec un fichier IDS',
    'Repérez les erreurs en 3D et comparez deux versions',
    'Les fichiers ne sont pas envoyés, sauf si vous le choisissez',
  ],
  reportInc: ['Un modèle vérifié dans votre navigateur', 'Rapport et lien vérifiable conservés {n} mois', 'L’IFC original n’est jamais stocké', 'Sans abonnement'],
  proClash: 'Détection de conflits entre maquettes',
  projClash: 'Conflits avec un responsable et une échéance',
  example: {
    heading: 'Une maquette, quatre façons de travailler',
    scenario: 'Le client exige la résistance au feu de chaque porte. Il manque cette donnée sur huit portes.',
    steps: {
      free: 'Chargez l’IDS et repérez les huit portes en 3D. Complétez les données dans votre logiciel de conception et vérifiez à nouveau l’IFC.',
      report: 'Après correction, envoyez le rapport. Le client peut vérifier quel fichier a été contrôlé et consulter chaque résultat.',
      pro: 'Comparez les deux versions. Six portes sont renseignées. Repérez les deux autres.',
      project: 'Après la première correction, la valeur manque encore sur deux portes. Confiez les deux portes à l’architecte pour vendredi. Vérifiez le fichier corrigé avant de clore le sujet.',
    },
  },
  comparison: {
    heading: 'Pro ou Projet ?',
    rows: [
      [
        'Tâches',
        'Planifiez les vérifications dans une liste, un tableau ou un calendrier.',
        'Attribuez les tâches, fixez les échéances et préparez les décisions à prendre en réunion.',
      ],
      ['Clients', 'Préparez un rapport des résultats et des changements.', 'Préparez un résumé des changements et des décisions pour le client.'],
    ],
  },
  alt: {
    free: 'Capture réelle : contrôle de coordination de la fédération Hotel Vela, unités et alignement de trois fichiers et 93 problèmes issus de 109 conflits',
    report: 'Capture réelle : rapport de livraison d’un fichier conforme, avec chaque contrôle, le SHA-256 du fichier, l’empreinte du rapport et comment le vérifier',
    pro: 'Capture réelle : détection de conflits sur la fédération Hotel Vela, 93 problèmes issus de 109 conflits, un conflit dans une boîte de coupe avec 340 mm de recouvrement',
    project: 'Capture réelle : contrôle des livraisons, 1 livraison sur 4 acceptée, trois refusées avec le motif et la correction',
  },
  splitH2: 'Ce qui fonctionne aujourd’hui, et ce qui arrive',
  nowH: 'Disponible maintenant, gratuit',
  nextH: 'Accès anticipé et feuille de route : pas encore en vente',
  notifyH2: 'Soyez prévenu à l’ouverture de votre offre',
  planLegend: 'Offre',
  ladder: {
    h2: "Du gratuit à Pro, étape par étape",
    freeName: 'Gratuit',
    freeBody: "Vérifiez votre modèle et voyez les premières corrections dans votre navigateur, sans compte.",
    packName: 'Rapport ponctuel',
    packBody: "Paiement unique, sans abonnement. Un modèle corrigé et certifié, avec un rapport à remettre. En vente à partir de janvier 2027 ; laissez votre email et nous vous écrivons à l’ouverture.",
    proName: 'Pro',
    proBody: "Pour des livraisons régulières, résiliable à tout moment.",
    perMonth: "par mois",
    once: "une fois",
    anchor: "Dans Solibri, la vérification de modèles commence avec Essential, {s} par an.",
    reserveCta: "Me prévenir à l’ouverture",
    reserved: "C’est fait. Nous vous écrirons à l’ouverture.",
    noCharge: "Laisser votre email ne coûte rien.",
  },
}

const pt: PageCopy = {
  now: 'Disponível já',
  notifyCta: 'Avisar-me quando abrir',
  vat: 'Os preços destes planos incluem IVA.',
  billing: 'Faturação',
  monthly: 'Mensal',
  yearly: 'Anual',
  forever: 'para sempre, sem conta',
  perModel: 'por modelo · 5 por {q}',
  perMonth: 'por mês',
  perCompany: 'por mês para a sua empresa, com todos os projetos',
  billedMonthly: 'faturado mensalmente',
  billedYearly: 'faturado anualmente, {t} por ano',
  freeOutcome: 'Abra um IFC no navegador e veja que dados faltam antes de o enviar. Sem criar conta.',
  freeInc: [
    'Verifique os requisitos do cliente com um ficheiro IDS',
    'Localize erros em 3D e compare duas versões',
    'Os ficheiros não são enviados, a menos que o escolha',
  ],
  reportInc: ['Um modelo verificado no seu navegador', 'Relatório e link verificável guardados {n} meses', 'O IFC original nunca é guardado', 'Sem assinatura'],
  proClash: 'Deteção de colisões entre modelos',
  projClash: 'Colisões com responsável e prazo',
  example: {
    heading: 'Um modelo, quatro formas de trabalhar',
    scenario: 'O cliente pede a resistência ao fogo de cada porta. Falta esse dado em oito portas.',
    steps: {
      free: 'Carregue o IDS e localize as oito portas em 3D. Complete os dados no seu programa de desenho e volte a verificar o IFC.',
      report: 'Após a correção, envie o relatório. O cliente pode confirmar qual o ficheiro verificado e consultar cada resultado.',
      pro: 'Compare as duas versões. Seis portas já têm o valor. Localize as outras duas.',
      project: 'Após a primeira correção, ainda falta o valor em duas portas. Atribua as duas portas à arquiteta até sexta-feira. Verifique a correção antes de fechar a tarefa.',
    },
  },
  comparison: {
    heading: 'Pro ou Projeto?',
    rows: [
      [
        'Tarefas',
        'Planeie as revisões numa lista, num quadro ou no calendário.',
        'Atribua responsáveis e prazos. Prepare a reunião com as decisões pendentes.',
      ],
      ['Clientes', 'Prepare um relatório com os resultados e alterações.', 'Prepare um resumo das alterações e decisões para o cliente.'],
    ],
  },
  alt: {
    free: 'Captura real: verificação de coordenação da federação Hotel Vela, unidades e alinhamento de três ficheiros e 93 problemas de 109 colisões',
    report: 'Captura real: relatório de entrega de um ficheiro conforme, com cada verificação, o SHA-256 do ficheiro, a impressão digital do relatório e como verificá-lo',
    pro: 'Captura real: deteção de colisões na federação Hotel Vela, 93 problemas de 109 colisões, uma colisão numa caixa de corte com 340 mm de sobreposição',
    project: 'Captura real: controlo de entregas, 1 de 4 entregas aceite, três rejeitadas com o motivo e a correção',
  },
  splitH2: 'O que funciona hoje e o que está para chegar',
  nowH: 'Disponível já, grátis',
  nextH: 'Acesso antecipado e roteiro: ainda não à venda',
  notifyH2: 'Saiba quando o seu plano abrir',
  planLegend: 'Plano',
  ladder: {
    h2: "Do gratuito ao Pro, passo a passo",
    freeName: 'Gratuito',
    freeBody: "Verifique o seu modelo e veja as primeiras correções no navegador, sem conta.",
    packName: 'Relatório avulso',
    packBody: "Pagamento único, sem subscrição. Um modelo corrigido e certificado, com um relatório para entregar. À venda a partir de janeiro de 2027; deixe o seu email e escrevemos-lhe quando abrir.",
    proName: 'Pro',
    proBody: "Para entregas regulares, cancele quando quiser.",
    perMonth: "por mês",
    once: "uma vez",
    anchor: "No Solibri, a verificação de modelos começa no Essential, {s} por ano.",
    reserveCta: "Avisem-me quando abrir",
    reserved: "Feito. Escrevemos-lhe quando abrir.",
    noCharge: "Deixar o seu email não custa nada.",
  },
}

const it: PageCopy = {
  now: 'Disponibile ora',
  notifyCta: 'Avvisami all’apertura',
  vat: 'I prezzi di questi piani includono l’IVA.',
  billing: 'Fatturazione',
  monthly: 'Mensile',
  yearly: 'Annuale',
  forever: 'per sempre, senza account',
  perModel: 'per modello · 5 a {q}',
  perMonth: 'al mese',
  perCompany: 'al mese per la tua azienda, con tutti i progetti',
  billedMonthly: 'fatturato mensilmente',
  billedYearly: 'fatturato annualmente, {t} all’anno',
  freeOutcome: 'Apri un IFC nel browser e scopri quali dati mancano prima di inviarlo. Senza account.',
  freeInc: [
    'Verifica i requisiti del cliente con un file IDS',
    'Individua gli errori in 3D e confronta due versioni',
    'I file non vengono caricati, a meno che non lo scelga tu',
  ],
  reportInc: ['Un modello verificato nel tuo browser', 'Report e link verificabile per {n} mesi', 'L’IFC originale non viene mai conservato', 'Senza abbonamento'],
  proClash: 'Rilevamento delle interferenze tra modelli',
  projClash: 'Interferenze con un responsabile e una scadenza',
  example: {
    heading: 'Un modello, quattro modi di lavorare',
    scenario: 'Il cliente richiede la resistenza al fuoco di ogni porta. Il dato manca per otto porte.',
    steps: {
      free: 'Carica l’IDS e individua le otto porte in 3D. Aggiungi i dati nel software di progettazione e verifica di nuovo l’IFC.',
      report: 'Dopo la correzione, invia il report. Il cliente può verificare quale file hai controllato e vedere ogni risultato.',
      pro: 'Confronta le versioni. Sei porte hanno il dato richiesto. Individua le due rimanenti.',
      project: 'Dopo la prima correzione, due porte sono ancora senza il dato. Assegna le due porte all’architetta per venerdì. Verifica la correzione prima di chiudere la segnalazione.',
    },
  },
  comparison: {
    heading: 'Pro o Progetto?',
    rows: [
      [
        'Attività',
        'Pianifica le revisioni in un elenco, una bacheca o un calendario.',
        'Assegna compiti e scadenze. Prepara le decisioni da prendere in riunione.',
      ],
      ['Clienti', 'Prepara un report con risultati e modifiche.', 'Prepara un riepilogo di modifiche e decisioni per il cliente.'],
    ],
  },
  alt: {
    free: 'Cattura reale: controllo di coordinamento della federazione Hotel Vela, unità e allineamento di tre file e 93 problemi da 109 interferenze',
    report: 'Cattura reale: rapporto di consegna di un file conforme, con ogni controllo, lo SHA-256 del file, l’impronta del rapporto e come verificarlo',
    pro: 'Cattura reale: rilevamento interferenze sulla federazione Hotel Vela, 93 problemi da 109 interferenze, un’interferenza in un box di sezione con 340 mm di sovrapposizione',
    project: 'Cattura reale: controllo consegne, 1 consegna su 4 accettata, tre rifiutate con il motivo e la correzione',
  },
  splitH2: 'Cosa funziona oggi e cosa arriverà',
  nowH: 'Disponibile ora, gratis',
  nextH: 'Accesso anticipato e roadmap: non ancora in vendita',
  notifyH2: 'Ti avvisiamo quando apre il tuo piano',
  planLegend: 'Piano',
  ladder: {
    h2: "Dal gratuito a Pro, un passo alla volta",
    freeName: 'Gratis',
    freeBody: "Controlla il tuo modello e vedi le prime correzioni nel browser, senza account.",
    packName: 'Report singolo',
    packBody: "Pagamento unico, nessun abbonamento. Un modello corretto e certificato, con un report da consegnare. In vendita da gennaio 2027; lascia la tua email e ti scriviamo all’apertura.",
    proName: 'Pro',
    proBody: "Per consegne regolari, disdici quando vuoi.",
    perMonth: "al mese",
    once: "una volta",
    anchor: "In Solibri la verifica dei modelli parte da Essential, {s} all’anno.",
    reserveCta: "Avvisatemi all’apertura",
    reserved: "Fatto. Ti scriveremo all’apertura.",
    noCharge: "Lasciare la tua email non costa nulla.",
  },
}

const ca: PageCopy = {
  now: 'Disponible ja',
  notifyCta: 'Avisa’m quan obri',
  vat: 'Els preus d’aquests plans inclouen l’IVA.',
  billing: 'Facturació',
  monthly: 'Mensual',
  yearly: 'Anual',
  forever: 'per sempre, sense compte',
  perModel: 'per model · 5 per {q}',
  perMonth: 'al mes',
  perCompany: 'al mes per a la teva empresa, amb tots els projectes',
  billedMonthly: 'facturat cada mes',
  billedYearly: 'facturat anualment, {t} l’any',
  freeOutcome: 'Obre un IFC al navegador i descobreix quina informació falta abans d’enviar-lo. Sense crear cap compte.',
  freeInc: [
    'Comprova els requisits del client amb un fitxer IDS',
    'Localitza errors en 3D i compara dues versions',
    'Els fitxers no es pugen si tu no ho decideixes',
  ],
  reportInc: ['Un model revisat al teu navegador', 'Informe i enllaç verificable desats {n} mesos', 'L’IFC original no es desa mai', 'Sense subscripció'],
  proClash: 'Detecció de col·lisions entre models',
  projClash: 'Col·lisions amb responsable i data',
  example: {
    heading: 'Un model, quatre maneres de treballar',
    scenario: 'El client demana que cada porta indiqui la resistència al foc. En vuit portes falta aquesta dada.',
    steps: {
      free: 'Carrega l’IDS i localitza les vuit portes en 3D. Afegeix les dades al programa de disseny i torna a comprovar l’IFC.',
      report: 'Després de corregir les dades, envia l’informe. El client pot verificar quin fitxer has revisat i consultar cada resultat.',
      pro: 'Compara les versions. Sis portes ja tenen la dada. Localitza les dues que falten.',
      project: 'Després de la primera correcció, encara falta la dada en dues portes. Assigna les dues portes a l’arquitecta per a divendres. Revisa la correcció abans de tancar la incidència.',
    },
  },
  comparison: {
    heading: 'Pro o Projecte?',
    rows: [
      [
        'Tasques',
        'Planifica les revisions en una llista, un tauler o un calendari.',
        'Assigna responsables i dates. Prepara la reunió amb les decisions pendents.',
      ],
      ['Clients', 'Prepara un informe amb els resultats i els canvis.', 'Prepara un resum dels canvis i les decisions per al client.'],
    ],
  },
  alt: {
    free: 'Captura real: comprovació de coordinació de la federació Hotel Vela, unitats i alineació de tres fitxers i 93 incidències de 109 col·lisions',
    report: 'Captura real: informe de lliurament d’un fitxer que compleix, amb cada comprovació, el SHA-256 del fitxer, l’empremta de l’informe i com verificar-lo',
    pro: 'Captura real: detecció de col·lisions a la federació Hotel Vela, 93 incidències de 109 col·lisions, una col·lisió en una caixa de secció amb 340 mm de solapament',
    project: 'Captura real: control de lliuraments, 1 de 4 lliuraments acceptat, tres rebutjats amb el motiu i la correcció',
  },
  splitH2: 'Què funciona avui i què arribarà',
  nowH: 'Disponible ja, gratuït',
  nextH: 'Accés anticipat i full de ruta: encara no a la venda',
  notifyH2: 'T’avisem quan obri el teu pla',
  planLegend: 'Pla',
  ladder: {
    h2: "De gratis a Pro, pas a pas",
    freeName: 'Gratuït',
    freeBody: "Revisa el teu model i veu els primers arranjaments al navegador, sense compte.",
    packName: 'Informe puntual',
    packBody: "Pagament únic, sense subscripció. Un model arranjat i certificat, amb un informe que pots lliurar. A la venda el gener de 2027; deixa el teu correu i t’escrivim quan obri.",
    proName: 'Pro',
    proBody: "Per a lliuraments habituals, cancel·la quan vulguis.",
    perMonth: "al mes",
    once: "un cop",
    anchor: "A Solibri, la verificació de models comença a Essential, {s} l’any.",
    reserveCta: "Aviseu-me quan obri",
    reserved: "Fet. T’escriurem quan obri.",
    noCharge: "Deixar el teu correu no costa res.",
  },
}

const zh: PageCopy = {
  now: '现已可用',
  notifyCta: '开放时通知我',
  vat: '这些方案的价格均含增值税。',
  billing: '计费方式',
  monthly: '按月',
  yearly: '按年',
  forever: '永久免费，无需账户',
  perModel: '每个模型 · 5 个 {q}',
  perMonth: '每月',
  perCompany: '每家公司 / 月，含所有项目',
  billedMonthly: '按月计费',
  billedYearly: '按年计费，每年 {t}',
  freeOutcome: '在浏览器中打开 IFC，发送前找出缺失的信息。无需注册。',
  freeInc: ['使用 IDS 文件核对客户要求', '在三维模型中定位问题并比较两个版本', '除非您选择上传，否则文件不会上传'],
  reportInc: ['在您的浏览器中检查一个模型', '报告和可验证链接保留 {n} 个月', '原始 IFC 从不保存', '无需订阅'],
  proClash: '跨模型碰撞检测',
  projClash: '碰撞可指定负责人和截止日期',
  example: {
    heading: '同一个模型，四种工作方式',
    scenario: '客户要求每扇门都标明耐火等级，但有八扇门缺少该数据。',
    steps: {
      free: '加载客户的 IDS 文件，在三维视图中找到这八扇门。在设计软件中补齐数据后重新检查 IFC。',
      report: '补齐数据后发送报告。客户可以核实你检查的是哪个文件，并查看每项结果。',
      pro: '比较两个版本。六扇门已有数据，找出剩下的两扇门。',
      project: '第一次修改后，还有两扇门缺少数据。 请建筑师周五前补齐两扇门的数据，核对修改结果后再关闭问题。',
    },
  },
  comparison: {
    heading: '选 Pro 还是项目版？',
    rows: [
      ['任务', '用列表、看板或日历安排审核。', '分配负责人并设置截止日期，汇总会议上待决定的事项。'],
      ['客户', '准备包含结果和变更的报告。', '为客户准备变更和决定的摘要。'],
    ],
  },
  alt: {
    free: '真实截图：Hotel Vela 联合模型的协调检查，三个文件的单位与对齐，109 处碰撞归为 93 个问题',
    report: '真实截图：合格文件的交付报告，含每项检查、文件 SHA-256、报告指纹及验证方法',
    pro: '真实截图：Hotel Vela 联合模型的碰撞检测，109 处碰撞归为 93 个问题，剖切框中一处重叠 340 mm 的碰撞',
    project: '真实截图：交付控制，4 份交付中 1 份通过，3 份被拒并附原因和修改方法',
  },
  splitH2: '现在可用的和即将推出的',
  nowH: '现已可用，免费',
  nextH: '抢先体验与路线图：尚未开售',
  notifyH2: '您的方案开放时通知您',
  planLegend: '方案',
  ladder: {
    h2: "从免费到 Pro，一步一步",
    freeName: '免费',
    freeBody: "在浏览器中检查您的模型，查看首批修复，无需账户。",
    packName: '单次报告',
    packBody: "一次性付款，无需订阅。修复并认证一个模型，附可交付的报告。2027 年 1 月开售；留下邮箱，推出时我们会写信通知您。",
    proName: 'Pro',
    proBody: "适合经常交付，随时可取消。",
    perMonth: "每月",
    once: "一次",
    anchor: "在 Solibri 中，模型检查从 Essential 版起，每年 {s}。",
    reserveCta: "推出时通知我",
    reserved: "完成。推出时我们会写信通知您。",
    noCharge: "留下邮箱不收取任何费用。",
  },
}

const ja: PageCopy = {
  now: '今すぐ利用可能',
  notifyCta: '開始時に通知を受け取る',
  vat: 'これらのプランの価格は税込です。',
  billing: '請求',
  monthly: '月払い',
  yearly: '年払い',
  forever: 'ずっと無料・アカウント不要',
  perModel: '1 モデルあたり · 5 件で {q}',
  perMonth: '月額',
  perCompany: '1 社 / 月、全プロジェクト込み',
  billedMonthly: '毎月請求',
  billedYearly: '年額請求（年 {t}）',
  freeOutcome: 'ブラウザで IFC を開き、送付前に不足している情報を確認。アカウントは不要です。',
  freeInc: ['IDS ファイルで顧客の要件を確認', '3D で問題箇所を特定し、2 つの版を比較', 'ご自身で選ばない限り、ファイルはアップロードされません'],
  reportInc: ['ブラウザで 1 モデルをチェック', 'レポートと検証可能なリンクを {n} か月保管', '元の IFC は保存しません', 'サブスクリプション不要'],
  proClash: 'モデル間の干渉チェック',
  projClash: '担当者と期限を付けられる干渉',
  example: {
    heading: '同じモデルで見る 4 つの使い方',
    scenario: 'すべてのドアに耐火等級を記載するよう求められましたが、8 か所が未入力です。',
    steps: {
      free: '顧客の IDS を読み込み、3D で 8 か所を特定。設計ソフトで入力し、IFC を再確認します。',
      report: '修正後にレポートを送付します。顧客は対象のファイルと各項目の結果を確認できます。',
      pro: '2 つの版を比較します。6 か所は入力済みです。残りの 2 か所を特定します。',
      project: '最初の修正後も 2 か所が未入力です。 残りの 2 か所を金曜までに建築担当者に修正してもらい、確認してから課題を閉じます。',
    },
  },
  comparison: {
    heading: 'Pro とプロジェクトの違い',
    rows: [
      ['タスク', 'リスト、ボード、カレンダーで確認作業を計画します。', '担当者と期限を設定し、会議で決める項目を整理します。'],
      ['顧客', '結果と変更点をまとめた報告書を作成します。', '変更点と決定事項の要約を顧客向けに作成します。'],
    ],
  },
  alt: {
    free: '実際の画面：Hotel Vela 統合モデルの整合チェック、3 ファイルの単位と位置合わせ、109 件の干渉から 93 件の課題',
    report: '実際の画面：合格ファイルの納品レポート。各チェック、ファイルの SHA-256、レポートのフィンガープリントと検証方法',
    pro: '実際の画面：Hotel Vela 統合モデルの干渉チェック、109 件の干渉から 93 件の課題、断面ボックス内の重なり 340 mm の干渉',
    project: '実際の画面：納品チェック、4 件中 1 件を受理、3 件を理由と修正方法付きで差し戻し',
  },
  splitH2: '今使えるものと、これから来るもの',
  nowH: '今すぐ利用可能・無料',
  nextH: 'アーリーアクセスとロードマップ：まだ販売していません',
  notifyH2: 'プラン開始時にお知らせします',
  planLegend: 'プラン',
  ladder: {
    h2: "無料から Pro まで、一歩ずつ",
    freeName: '無料',
    freeBody: "アカウントなしで、ブラウザ上でモデルをチェックし、最初の修正を確認できます。",
    packName: '単発レポート',
    packBody: "一回払い、サブスクリプションなし。1 つのモデルを修正・認証し、提出できるレポート付き。2027 年 1 月発売。メールアドレスを残していただければ、開始時にご連絡します。",
    proName: 'Pro',
    proBody: "定期的な納品向け。いつでも解約できます。",
    perMonth: "月額",
    once: "1 回",
    anchor: "Solibri では、モデルチェックは Essential から、年 {s} です。",
    reserveCta: "開始時に知らせる",
    reserved: "完了しました。開始時にご連絡します。",
    noCharge: "メールアドレスの登録に料金はかかりません。",
  },
}

const th: PageCopy = {
  now: 'ใช้ได้แล้ว',
  notifyCta: 'แจ้งฉันเมื่อเปิด',
  vat: 'ราคาของแพ็กเกจเหล่านี้รวม VAT แล้ว',
  billing: 'การเรียกเก็บเงิน',
  monthly: 'รายเดือน',
  yearly: 'รายปี',
  forever: 'ฟรีตลอดไป ไม่ต้องมีบัญชี',
  perModel: 'ต่อโมเดล · 5 โมเดล {q}',
  perMonth: 'ต่อเดือน',
  perCompany: 'ต่อบริษัท / เดือน รวมทุกโครงการ',
  billedMonthly: 'เรียกเก็บรายเดือน',
  billedYearly: 'เรียกเก็บรายปี ปีละ {t}',
  freeOutcome: 'เปิด IFC ในเบราว์เซอร์แล้วดูว่าข้อมูลใดขาดหายก่อนส่งงาน โดยไม่ต้องสมัครบัญชี',
  freeInc: ['ตรวจข้อกำหนดของลูกค้าด้วยไฟล์ IDS', 'หาจุดที่ผิดในภาพ 3 มิติและเปรียบเทียบสองรุ่น', 'ไฟล์จะไม่ถูกอัปโหลด เว้นแต่คุณจะเลือกเอง'],
  reportInc: ['ตรวจหนึ่งโมเดลในเบราว์เซอร์ของคุณ', 'รายงานและลิงก์ที่ตรวจสอบได้เก็บไว้ {n} เดือน', 'ไม่เคยเก็บ IFC ต้นฉบับ', 'ไม่ต้องสมัครสมาชิก'],
  proClash: 'ตรวจการชนกันระหว่างโมเดล',
  projClash: 'จุดชนที่กำหนดผู้รับผิดชอบและวันครบกำหนดได้',
  example: {
    heading: 'โมเดลเดียว ทำงานได้สี่แบบ',
    scenario: 'ลูกค้าต้องการให้ประตูทุกบานระบุระดับการทนไฟ แต่ยังขาดข้อมูลนี้อยู่แปดบาน',
    steps: {
      free: 'โหลด IDS ของลูกค้าเพื่อหาประตูทั้งแปดบานในภาพ 3 มิติ เพิ่มข้อมูลในโปรแกรมออกแบบแล้วตรวจ IFC อีกครั้ง',
      report: 'ส่งรายงานหลังแก้ไข ลูกค้าตรวจสอบได้ว่าเป็นไฟล์ใดและดูผลการตรวจแต่ละข้อได้',
      pro: 'เปรียบเทียบสองรุ่น ประตูหกบานมีข้อมูลแล้ว ค้นหาอีกสองบานที่เหลือ',
      project: 'หลังแก้ครั้งแรกยังขาดข้อมูลอีกสองบาน ให้สถาปนิกแก้ประตูสองบานภายในวันศุกร์ ตรวจไฟล์ใหม่ก่อนปิดงาน',
    },
  },
  comparison: {
    heading: 'Pro หรือโครงการดี',
    rows: [
      ['งาน', 'วางแผนการตรวจในรายการ บอร์ด หรือปฏิทิน', 'กำหนดผู้รับผิดชอบและวันครบกำหนด เตรียมเรื่องที่ต้องตัดสินใจในที่ประชุม'],
      ['ลูกค้า', 'ทำรายงานผลและรายการเปลี่ยนแปลง', 'ทำสรุปการเปลี่ยนแปลงและการตัดสินใจให้ลูกค้า'],
    ],
  },
  alt: {
    free: 'ภาพจริง: การตรวจประสานงานของโมเดลรวม Hotel Vela หน่วยและการจัดแนวของสามไฟล์ และ 93 ปัญหาจาก 109 จุดชน',
    report: 'ภาพจริง: รายงานการส่งมอบของไฟล์ที่ผ่าน พร้อมทุกการตรวจ SHA-256 ของไฟล์ ลายนิ้วมือของรายงาน และวิธีตรวจสอบ',
    pro: 'ภาพจริง: การตรวจจุดชนบนโมเดลรวม Hotel Vela 93 ปัญหาจาก 109 จุดชน หนึ่งจุดชนในกล่องตัดที่ซ้อนทับ 340 มม.',
    project: 'ภาพจริง: การควบคุมการส่งมอบ ยอมรับ 1 จาก 4 รายการ ปฏิเสธสามรายการพร้อมเหตุผลและวิธีแก้',
  },
  splitH2: 'สิ่งที่ใช้ได้วันนี้ และสิ่งที่กำลังจะมา',
  nowH: 'ใช้ได้แล้ว ฟรี',
  nextH: 'ทดลองใช้ก่อนและแผนงาน: ยังไม่เปิดขาย',
  notifyH2: 'รับแจ้งเมื่อแพ็กเกจของคุณเปิด',
  planLegend: 'แพ็กเกจ',
  ladder: {
    h2: "จากฟรีสู่ Pro ทีละขั้น",
    freeName: 'ฟรี',
    freeBody: "ตรวจโมเดลของคุณและดูการแก้ไขชุดแรกในเบราว์เซอร์ โดยไม่ต้องมีบัญชี",
    packName: 'รายงานครั้งเดียว',
    packBody: "จ่ายครั้งเดียว ไม่มีการสมัครสมาชิก โมเดลหนึ่งรายการได้รับการแก้ไขและรับรอง พร้อมรายงานสำหรับส่งมอบ เปิดขายมกราคม 2027 ฝากอีเมลไว้ แล้วเราจะเขียนถึงคุณเมื่อเปิด",
    proName: 'Pro',
    proBody: "สำหรับการส่งมอบเป็นประจำ ยกเลิกได้ทุกเมื่อ",
    perMonth: "ต่อเดือน",
    once: "ครั้งเดียว",
    anchor: "ใน Solibri การตรวจโมเดลเริ่มที่แพ็กเกจ Essential {s} ต่อปี",
    reserveCta: "แจ้งฉันเมื่อเปิด",
    reserved: "เรียบร้อย เราจะเขียนถึงคุณเมื่อเปิด",
    noCharge: "การฝากอีเมลไม่มีค่าใช้จ่าย",
  },
}

export const PAGE_COPY: Record<PricingLang, PageCopy> = whenReady({ en, es, de, fr, pt, it, ca, zh, ja, th }, 'page')

/** A line under the plan's name. The other languages use the heading of the plan's own page. */
export const SHORT_TITLE: Partial<Record<PricingLang, Record<CardPlan, string>>> = {
  en: { free: 'Check a model', report: 'Send a verifiable report', pro: 'Organise your projects and versions', project: 'Coordinate team submissions' },
  es: { free: 'Revisa un modelo', report: 'Entrega un informe verificable', pro: 'Organiza tus proyectos y versiones', project: 'Coordina las entregas del equipo' },
}
