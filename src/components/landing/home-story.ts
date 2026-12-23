// ─── Home page: the story, section by section ────────────────────────────────
// .orchestra/tasks/T-396-home-story.md. One reader question per section, one
// next action. The React page (HomeStory.tsx) and the static first paint
// (scripts/seo/home-story-html.ts) both read this, so they say the same thing.
//
// Copy rules: short sentences, product nouns and numbers, no buzzwords, few
// dashes, no emoji. home-story.test.ts pins the obvious ones.

import type { HomeLang } from './home-copy'

export type StorySection = 'hero' | 'proof' | 'city' | 'show' | 'how' | 'jobs' | 'film' | 'trust' | 'workspace' | 'founder' | 'paid' | 'more' | 'faq' | 'final'
export const STORY_ORDER: StorySection[] = ['hero', 'proof', 'city', 'show', 'how', 'jobs', 'film', 'trust', 'workspace', 'founder', 'paid', 'more', 'faq', 'final']

interface Item { title: string; body: string }

export interface StoryCopy {
  /** Under the h1: what happens when you drop a file in. */
  sub: string
  /** The one primary button. */
  open: string
  /** Text link: one tap loads the sample model (no file needed). */
  sample: string
  /** Text link to the delivery check demo, for people who receive models. */
  receiving: string
  /** Facts under the button, as one line. */
  facts: string
  proof: { label: string; title: string; body: string; cta: string; names: string; materials: string; empty: string; checkedIn: string }
  how: { label: string; title: string; steps: [Item, Item, Item] }
  jobs: {
    label: string
    title: string
    deliver: Item & { who: string; cta: string }
    accept: Item & { who: string; cta: string }
    dev: { q: string; link: string }
  }
  trust: { label: string; title: string; items: [Item, Item, Item, Item]; tools: string; privacy: string; source: string }
  paid: { label: string; title: string; body: string; points: string[]; cta: string; price: string }
  more: { label: string; title: string }
  final: { title: string; sub: string }
}

/** What the validator says about the apartment building in the clip: read off
 *  the capture ifc-validation-issues-highlighted-in-3d (0 errors, 836 warnings). */
export const PROOF_RESULT = { file: 'vienna.ifc', mb: 12.9, seconds: 3.5, score: 78, names: 507, materials: 239, empty: 87 } as const

export const STORY: Record<HomeLang, StoryCopy> = {
  en: {
    sub: 'It opens in your browser, with nothing to install and no account.\nThe file stays on your device.',
    open: 'Open an IFC file',
    sample: 'Try it with a sample',
    receiving: 'Receiving models from subcontractors? See a delivery check',
    facts: 'IFC2x3, IFC4 and IFC4.3',
    proof: {
      label: 'What you get',
      title: 'A score, and a list of what to fix first',
      body: 'This apartment building scores 78 out of 100. The biggest problem comes first: 507 elements share their name with another one. Press Fix all 507 and your browser renames them.',
      cta: 'Try it with your own model',
      names: 'Duplicate names',
      materials: 'Missing materials',
      empty: 'Empty names',
      checkedIn: 'Checked in',
    },
    how: {
      label: 'How it works',
      title: 'Three steps, about a minute',
      steps: [
        { title: 'Open the file', body: 'Drag an IFC into the page. It is read in your browser, so nothing is uploaded. Files of several hundred MB open too.' },
        { title: 'Read the score', body: '44 checks run in the background: duplicate GUIDs, storeys, missing types, empty names, units. You get a score from 0 to 100 in seconds.' },
        { title: 'Fix and send', body: 'Repair GUIDs and names in place, check against the client’s IDS, and export the corrected IFC, a BCF file or a PDF report.' },
      ],
    },
    jobs: {
      label: 'Two jobs',
      title: 'Most people come here for one of two reasons',
      deliver: {
        who: 'You deliver models',
        title: 'Send a model that passes the first time',
        body: 'Load the client’s IDS and each requirement passes or fails on its own line. A failed one lists the elements and the missing property. Fix them before the model leaves your office.',
        cta: 'Check an IFC against an IDS',
      },
      accept: {
        who: 'You receive models',
        title: 'Know what you are accepting',
        body: 'Check what subcontractors and designers send against your requirements. You keep a report of each delivery, with the date and the result, for the client or the site team.',
        cta: 'See the delivery check',
      },
      dev: { q: 'Building software on IFC?', link: 'Embed the viewer with the SDK' },
    },
    trust: {
      label: 'Why you can use it on a real project',
      title: 'Your model never leaves your computer',
      items: [
        { title: 'Read in the browser', body: 'The IFC is parsed by web-ifc compiled to WebAssembly. Open the Network tab in DevTools and drop a file: no model data is sent anywhere.' },
        { title: 'Open source', body: 'Every line is on GitHub. Your IT or legal team can read the code before the first file is opened.' },
        { title: 'IFC2x3, IFC4 and IFC4.3', body: 'Buildings, steel and civil works, including alignments and IFC4.3 infrastructure entities.' },
        { title: 'No account', body: 'No sign-up to open, check or export. No cookies for tracking. The privacy policy says exactly what is measured.' },
      ],
      tools: 'Works with IFC exported from Revit, ArchiCAD, Tekla, Allplan, Vectorworks and BricsCAD BIM.',
      privacy: 'Read the privacy policy',
      source: 'See the source on GitHub',
    },
    paid: {
      label: 'For contractors, in early access',
      title: 'Check every delivery before it reaches your project',
      body: 'The viewer stays free. Delivery control is the paid part, for teams that receive models from others. It is in early access, and we are setting it up with the first firms one by one.',
      points: [
        'Publish your requirements once, as a link',
        'Subcontractors check their model before they send it',
        'Each delivery arrives with a report you can keep',
      ],
      cta: 'Ask for early access',
      price: 'See prices',
    },
    more: { label: 'Also in the viewer', title: 'Several models, maps, measurements and more' },
    final: { title: 'Open your IFC and see the score', sub: 'Free, in your browser, with nothing uploaded.' },
  },
  es: {
    sub: 'Se abre en el navegador, sin instalar nada y sin cuenta.\nEl archivo no sale de tu dispositivo.',
    open: 'Abrir un archivo IFC',
    sample: 'Probar con un ejemplo',
    receiving: '¿Recibes modelos de subcontratas? Mira una revisión de entrega',
    facts: 'IFC2x3, IFC4 e IFC4.3',
    proof: {
      label: 'Lo que obtienes',
      title: 'Una nota y la lista de lo que hay que corregir primero',
      body: 'Este edificio de viviendas saca un 78 sobre 100. El problema más grande va primero: 507 elementos comparten nombre con otro. Pulsa Corregir 507 y tu navegador los renombra.',
      cta: 'Pruébalo con tu propio modelo',
      names: 'Nombres duplicados',
      materials: 'Sin material',
      empty: 'Nombres vacíos',
      checkedIn: 'Revisado en',
    },
    how: {
      label: 'Cómo funciona',
      title: 'Tres pasos, más o menos un minuto',
      steps: [
        { title: 'Abre el archivo', body: 'Arrastra un IFC a la página. Se lee en tu navegador, así que no se sube nada. También se abren archivos de varios cientos de MB.' },
        { title: 'Lee la nota', body: 'Se ejecutan 44 comprobaciones en segundo plano: GUID duplicados, plantas, tipos que faltan, nombres vacíos, unidades. En segundos tienes una nota de 0 a 100.' },
        { title: 'Corrige y envía', body: 'Repara GUID y nombres en el propio visor, comprueba el IDS del cliente y exporta el IFC corregido, un BCF o un informe en PDF.' },
      ],
    },
    jobs: {
      label: 'Dos trabajos',
      title: 'Casi todo el mundo llega aquí por uno de estos dos motivos',
      deliver: {
        who: 'Entregas modelos',
        title: 'Envía un modelo que pase a la primera',
        body: 'Carga el IDS del cliente y cada requisito sale aprobado o suspendido en su propia línea. Si uno falla, ves los elementos y la propiedad que falta. Corrígelo antes de que el modelo salga de tu oficina.',
        cta: 'Comprobar un IFC con un IDS',
      },
      accept: {
        who: 'Recibes modelos',
        title: 'Sabe qué estás aceptando',
        body: 'Revisa lo que mandan subcontratas y proyectistas contra tus requisitos. Guardas un informe de cada entrega, con fecha y resultado, para la propiedad o para obra.',
        cta: 'Ver la revisión de entregas',
      },
      dev: { q: '¿Desarrollas software sobre IFC?', link: 'Integra el visor con el SDK' },
    },
    trust: {
      label: 'Por qué puedes usarlo en un proyecto real',
      title: 'Tu modelo no sale de tu ordenador',
      items: [
        { title: 'Se lee en el navegador', body: 'El IFC lo procesa web-ifc compilado a WebAssembly. Abre la pestaña Red de las DevTools y suelta un archivo: no se envía ningún dato del modelo.' },
        { title: 'Código abierto', body: 'Todo el código está en GitHub. Tu equipo de sistemas o el jurídico pueden revisarlo antes de abrir el primer archivo.' },
        { title: 'IFC2x3, IFC4 e IFC4.3', body: 'Edificación, estructura metálica y obra civil, con alineaciones y entidades de infraestructura de IFC4.3.' },
        { title: 'Sin cuenta', body: 'No hay que registrarse para abrir, comprobar ni exportar. Sin cookies de seguimiento. La política de privacidad dice exactamente qué se mide.' },
      ],
      tools: 'Funciona con IFC exportados desde Revit, ArchiCAD, Tekla, Allplan, Vectorworks y BricsCAD BIM.',
      privacy: 'Leer la política de privacidad',
      source: 'Ver el código en GitHub',
    },
    paid: {
      label: 'Para constructoras, en acceso anticipado',
      title: 'Revisa cada entrega antes de que entre en tu proyecto',
      body: 'El visor sigue siendo gratis. El control de entregas es la parte de pago, para equipos que reciben modelos de otros. Está en acceso anticipado y lo estamos montando con las primeras empresas, una a una.',
      points: [
        'Publicas tus requisitos una vez, como un enlace',
        'La subcontrata comprueba su modelo antes de enviarlo',
        'Cada entrega llega con un informe que puedes guardar',
      ],
      cta: 'Pedir acceso anticipado',
      price: 'Ver precios',
    },
    more: { label: 'También en el visor', title: 'Varios modelos, mapas, mediciones y más' },
    final: { title: 'Abre tu IFC y mira la nota', sub: 'Gratis, en tu navegador, sin subir nada.' },
  },
  ca: {
    sub: 'S’obre al navegador, sense instal·lar res i sense compte.\nEl fitxer no surt del teu dispositiu.',
    open: 'Obrir un fitxer IFC',
    sample: 'Provar amb un exemple',
    receiving: 'Reps models de subcontractes? Mira una revisió de lliurament',
    facts: 'IFC2x3, IFC4 i IFC4.3',
    proof: {
      label: 'Què obtens',
      title: 'Una nota i la llista del que cal corregir primer',
      body: 'Aquest edifici d’habitatges treu un 78 sobre 100. El problema més gran va primer: 507 elements comparteixen nom amb un altre. Prem Corregeix 507 i el teu navegador els reanomena.',
      cta: 'Prova-ho amb el teu model',
      names: 'Noms duplicats',
      materials: 'Sense material',
      empty: 'Noms buits',
      checkedIn: 'Revisat en',
    },
    how: {
      label: 'Com funciona',
      title: 'Tres passos, més o menys un minut',
      steps: [
        { title: 'Obre el fitxer', body: 'Arrossega un IFC a la pàgina. Es llegeix al navegador, així que no es puja res. També s’obren fitxers de diversos centenars de MB.' },
        { title: 'Llegeix la nota', body: 'S’executen 44 comprovacions en segon pla: GUID duplicats, plantes, tipus que falten, noms buits, unitats. En pocs segons tens una nota de 0 a 100.' },
        { title: 'Corregeix i envia', body: 'Repara GUID i noms al mateix visor, comprova l’IDS del client i exporta l’IFC corregit, un BCF o un informe en PDF.' },
      ],
    },
    jobs: {
      label: 'Dues feines',
      title: 'Gairebé tothom arriba aquí per un d’aquests dos motius',
      deliver: {
        who: 'Lliures models',
        title: 'Envia un model que passi a la primera',
        body: 'Carrega l’IDS del client i cada requisit surt aprovat o suspès en una línia pròpia. Si un falla, veus els elements i la propietat que falta. Corregeix-ho abans que el model surti del despatx.',
        cta: 'Comprovar un IFC amb un IDS',
      },
      accept: {
        who: 'Reps models',
        title: 'Sàpigues què acceptes',
        body: 'Revisa el que envien subcontractes i projectistes segons els teus requisits. Guardes un informe de cada lliurament, amb data i resultat, per a la propietat o per a l’obra.',
        cta: 'Veure la revisió de lliuraments',
      },
      dev: { q: 'Desenvolupes programari sobre IFC?', link: 'Integra el visor amb l’SDK' },
    },
    trust: {
      label: 'Per què el pots fer servir en un projecte real',
      title: 'El teu model no surt del teu ordinador',
      items: [
        { title: 'Es llegeix al navegador', body: 'L’IFC el processa web-ifc compilat a WebAssembly. Obre la pestanya Xarxa de les DevTools i deixa-hi un fitxer: no s’envia cap dada del model.' },
        { title: 'Codi obert', body: 'Tot el codi és a GitHub. El teu equip de sistemes o el jurídic el poden revisar abans d’obrir el primer fitxer.' },
        { title: 'IFC2x3, IFC4 i IFC4.3', body: 'Edificació, estructura metàl·lica i obra civil, amb alineacions i entitats d’infraestructura d’IFC4.3.' },
        { title: 'Sense compte', body: 'No cal registrar-se per obrir, comprovar ni exportar. Sense galetes de seguiment. La política de privadesa diu exactament què es mesura.' },
      ],
      tools: 'Funciona amb IFC exportats des de Revit, ArchiCAD, Tekla, Allplan, Vectorworks i BricsCAD BIM.',
      privacy: 'Llegir la política de privadesa',
      source: 'Veure el codi a GitHub',
    },
    paid: {
      label: 'Per a constructores, en accés anticipat',
      title: 'Revisa cada lliurament abans que entri al teu projecte',
      body: 'El visor continua sent gratuït. El control de lliuraments és la part de pagament, per a equips que reben models d’altres. És en accés anticipat i l’estem muntant amb les primeres empreses, una a una.',
      points: [
        'Publiques els requisits una vegada, com un enllaç',
        'La subcontracta comprova el model abans d’enviar-lo',
        'Cada lliurament arriba amb un informe que pots desar',
      ],
      cta: 'Demanar accés anticipat',
      price: 'Veure preus',
    },
    more: { label: 'També al visor', title: 'Diversos models, mapes, amidaments i més' },
    final: { title: 'Obre el teu IFC i mira la nota', sub: 'Gratuït, al navegador, sense pujar res.' },
  },
  de: {
    sub: 'Läuft im Browser, ohne Installation und ohne Konto.\nDie Datei bleibt auf Ihrem Gerät.',
    open: 'IFC-Datei öffnen',
    sample: 'Mit einem Beispiel testen',
    receiving: 'Sie erhalten Modelle von Nachunternehmern? Eine Lieferprüfung ansehen',
    facts: 'IFC2x3, IFC4 und IFC4.3',
    proof: {
      label: 'Was Sie bekommen',
      title: 'Eine Bewertung und eine Liste, was zuerst zu beheben ist',
      body: 'Dieses Wohnhaus erreicht 78 von 100 Punkten. Das größte Problem steht oben: 507 Elemente teilen sich ihren Namen mit einem anderen. Ein Klick auf „507 beheben“, und Ihr Browser benennt sie um.',
      cta: 'Mit dem eigenen Modell testen',
      names: 'Doppelte Namen',
      materials: 'Fehlende Materialien',
      empty: 'Leere Namen',
      checkedIn: 'Geprüft in',
    },
    how: {
      label: 'So funktioniert es',
      title: 'Drei Schritte, etwa eine Minute',
      steps: [
        { title: 'Datei öffnen', body: 'Eine IFC-Datei auf die Seite ziehen. Sie wird im Browser gelesen, es wird also nichts hochgeladen. Auch Dateien mit mehreren hundert MB lassen sich öffnen.' },
        { title: 'Bewertung lesen', body: '44 Prüfungen laufen im Hintergrund: doppelte GUIDs, Geschosse, fehlende Typen, leere Namen, Einheiten. In Sekunden steht eine Bewertung von 0 bis 100.' },
        { title: 'Korrigieren und senden', body: 'GUIDs und Namen direkt im Viewer reparieren, gegen die IDS des Auftraggebers prüfen und die korrigierte IFC, eine BCF-Datei oder einen PDF-Bericht exportieren.' },
      ],
    },
    jobs: {
      label: 'Zwei Aufgaben',
      title: 'Die meisten kommen aus einem von zwei Gründen',
      deliver: {
        who: 'Sie liefern Modelle',
        title: 'Ein Modell abgeben, das beim ersten Mal durchgeht',
        body: 'Laden Sie die IDS des Auftraggebers, und jede Anforderung steht als bestanden oder nicht bestanden in einer eigenen Zeile. Bei einem Fehler sehen Sie die Elemente und die fehlende Eigenschaft. Beheben Sie es, bevor das Modell Ihr Büro verlässt.',
        cta: 'IFC gegen IDS prüfen',
      },
      accept: {
        who: 'Sie erhalten Modelle',
        title: 'Wissen, was Sie annehmen',
        body: 'Prüfen Sie Lieferungen von Nachunternehmern und Planern gegen Ihre Anforderungen. Zu jeder Lieferung bleibt ein Bericht mit Datum und Ergebnis, für den Bauherrn oder die Baustelle.',
        cta: 'Lieferprüfung ansehen',
      },
      dev: { q: 'Sie entwickeln Software mit IFC?', link: 'Viewer mit dem SDK einbetten' },
    },
    trust: {
      label: 'Warum Sie es im echten Projekt nutzen können',
      title: 'Ihr Modell verlässt Ihren Rechner nicht',
      items: [
        { title: 'Im Browser gelesen', body: 'Die IFC wird von web-ifc als WebAssembly verarbeitet. Öffnen Sie in den DevTools den Tab Netzwerk und ziehen Sie eine Datei hinein: Es werden keine Modelldaten gesendet.' },
        { title: 'Open Source', body: 'Der gesamte Code liegt auf GitHub. Ihre IT oder Rechtsabteilung kann ihn prüfen, bevor die erste Datei geöffnet wird.' },
        { title: 'IFC2x3, IFC4 und IFC4.3', body: 'Hochbau, Stahlbau und Tiefbau, mit Achsen (Alignments) und den Infrastruktur-Entitäten von IFC4.3.' },
        { title: 'Kein Konto', body: 'Öffnen, prüfen und exportieren ohne Registrierung. Keine Tracking-Cookies. Die Datenschutzerklärung nennt genau, was gemessen wird.' },
      ],
      tools: 'Funktioniert mit IFC aus Revit, ArchiCAD, Tekla, Allplan, Vectorworks und BricsCAD BIM.',
      privacy: 'Datenschutzerklärung lesen',
      source: 'Quellcode auf GitHub ansehen',
    },
    paid: {
      label: 'Für Bauunternehmen, im Early Access',
      title: 'Jede Lieferung prüfen, bevor sie ins Projekt kommt',
      body: 'Der Viewer bleibt kostenlos. Die Lieferkontrolle ist der kostenpflichtige Teil, für Teams, die Modelle von anderen erhalten. Sie ist im Early Access, und wir richten sie mit den ersten Firmen einzeln ein.',
      points: [
        'Anforderungen einmal als Link veröffentlichen',
        'Nachunternehmer prüfen ihr Modell vor dem Senden',
        'Jede Lieferung kommt mit einem Bericht zum Aufbewahren',
      ],
      cta: 'Early Access anfragen',
      price: 'Preise ansehen',
    },
    more: { label: 'Außerdem im Viewer', title: 'Mehrere Modelle, Karten, Messungen und mehr' },
    final: { title: 'IFC öffnen und die Bewertung sehen', sub: 'Kostenlos, im Browser, ohne Upload.' },
  },
  fr: {
    sub: 'Tout se passe dans le navigateur, sans installation ni compte.\nLe fichier reste sur votre appareil.',
    open: 'Ouvrir un fichier IFC',
    sample: 'Essayer avec un exemple',
    receiving: 'Vous recevez des maquettes de sous-traitants ? Voir un contrôle de livraison',
    facts: 'IFC2x3, IFC4 et IFC4.3',
    proof: {
      label: 'Ce que vous obtenez',
      title: 'Une note, et la liste de ce qu’il faut corriger d’abord',
      body: 'Cet immeuble obtient 78 sur 100. Le plus gros problème vient en premier : 507 éléments portent le même nom qu’un autre. Cliquez sur Corriger 507 et votre navigateur les renomme.',
      cta: 'Essayer avec votre maquette',
      names: 'Noms en double',
      materials: 'Matériaux manquants',
      empty: 'Noms vides',
      checkedIn: 'Contrôlé en',
    },
    how: {
      label: 'Comment ça marche',
      title: 'Trois étapes, environ une minute',
      steps: [
        { title: 'Ouvrez le fichier', body: 'Glissez un IFC dans la page. Il est lu dans votre navigateur, donc rien n’est envoyé. Les fichiers de plusieurs centaines de Mo s’ouvrent aussi.' },
        { title: 'Lisez la note', body: '44 contrôles tournent en arrière-plan : GUID en double, niveaux, types manquants, noms vides, unités. Vous avez une note de 0 à 100 en quelques secondes.' },
        { title: 'Corrigez et envoyez', body: 'Réparez GUID et noms sur place, contrôlez l’IDS du client et exportez l’IFC corrigé, un fichier BCF ou un rapport PDF.' },
      ],
    },
    jobs: {
      label: 'Deux métiers',
      title: 'La plupart des gens viennent pour l’une de ces deux raisons',
      deliver: {
        who: 'Vous livrez des maquettes',
        title: 'Livrer une maquette acceptée du premier coup',
        body: 'Chargez l’IDS du client : chaque exigence est validée ou non sur sa propre ligne. Pour une exigence en échec, vous voyez les éléments et la propriété manquante. Corrigez avant que la maquette ne quitte votre bureau.',
        cta: 'Contrôler un IFC avec un IDS',
      },
      accept: {
        who: 'Vous recevez des maquettes',
        title: 'Savoir ce que vous acceptez',
        body: 'Contrôlez ce qu’envoient sous-traitants et concepteurs selon vos exigences. Vous gardez un rapport par livraison, avec la date et le résultat, pour le maître d’ouvrage ou le chantier.',
        cta: 'Voir le contrôle des livraisons',
      },
      dev: { q: 'Vous développez un logiciel autour de l’IFC ?', link: 'Intégrer la visionneuse avec le SDK' },
    },
    trust: {
      label: 'Pourquoi l’utiliser sur un vrai projet',
      title: 'Votre maquette ne quitte pas votre ordinateur',
      items: [
        { title: 'Lu dans le navigateur', body: 'L’IFC est analysé par web-ifc compilé en WebAssembly. Ouvrez l’onglet Réseau des DevTools et déposez un fichier : aucune donnée de la maquette n’est envoyée.' },
        { title: 'Open source', body: 'Tout le code est sur GitHub. Votre service informatique ou juridique peut le relire avant d’ouvrir le premier fichier.' },
        { title: 'IFC2x3, IFC4 et IFC4.3', body: 'Bâtiment, charpente métallique et génie civil, avec les alignements et les entités d’infrastructure d’IFC4.3.' },
        { title: 'Sans compte', body: 'Aucune inscription pour ouvrir, contrôler ou exporter. Aucun cookie de suivi. La politique de confidentialité dit exactement ce qui est mesuré.' },
      ],
      tools: 'Fonctionne avec les IFC exportés depuis Revit, ArchiCAD, Tekla, Allplan, Vectorworks et BricsCAD BIM.',
      privacy: 'Lire la politique de confidentialité',
      source: 'Voir le code sur GitHub',
    },
    paid: {
      label: 'Pour les entreprises, en accès anticipé',
      title: 'Contrôlez chaque livraison avant qu’elle n’entre dans le projet',
      body: 'La visionneuse reste gratuite. Le contrôle des livraisons est la partie payante, pour les équipes qui reçoivent des maquettes d’autres intervenants. Il est en accès anticipé et nous le mettons en place avec les premières entreprises, une par une.',
      points: [
        'Vous publiez vos exigences une fois, sous forme de lien',
        'Le sous-traitant contrôle sa maquette avant de l’envoyer',
        'Chaque livraison arrive avec un rapport à conserver',
      ],
      cta: 'Demander l’accès anticipé',
      price: 'Voir les tarifs',
    },
    more: { label: 'Aussi dans la visionneuse', title: 'Plusieurs maquettes, cartes, mesures et plus' },
    final: { title: 'Ouvrez votre IFC et voyez sa note', sub: 'Gratuit, dans votre navigateur, sans rien envoyer.' },
  },
  it: {
    sub: 'Si apre nel browser, senza installare nulla e senza account.\nIl file resta sul tuo dispositivo.',
    open: 'Apri un file IFC',
    sample: 'Prova con un esempio',
    receiving: 'Ricevi modelli dai subappaltatori? Guarda un controllo di consegna',
    facts: 'IFC2x3, IFC4 e IFC4.3',
    proof: {
      label: 'Cosa ottieni',
      title: 'Un punteggio e l’elenco di cosa correggere per primo',
      body: 'Questo edificio residenziale ottiene 78 su 100. Il problema più grande viene prima: 507 elementi hanno lo stesso nome di un altro. Premi Correggi 507 e il tuo browser li rinomina.',
      cta: 'Provalo con il tuo modello',
      names: 'Nomi duplicati',
      materials: 'Materiali mancanti',
      empty: 'Nomi vuoti',
      checkedIn: 'Controllato in',
    },
    how: {
      label: 'Come funziona',
      title: 'Tre passaggi, circa un minuto',
      steps: [
        { title: 'Apri il file', body: 'Trascina un IFC nella pagina. Viene letto nel browser, quindi non si carica nulla. Si aprono anche file da diverse centinaia di MB.' },
        { title: 'Leggi il punteggio', body: 'In background girano 44 controlli: GUID duplicati, piani, tipi mancanti, nomi vuoti, unità. In pochi secondi hai un punteggio da 0 a 100.' },
        { title: 'Correggi e invia', body: 'Ripara GUID e nomi direttamente nel visualizzatore, verifica l’IDS del committente ed esporta l’IFC corretto, un BCF o un report PDF.' },
      ],
    },
    jobs: {
      label: 'Due lavori',
      title: 'Quasi tutti arrivano qui per uno di questi due motivi',
      deliver: {
        who: 'Consegni modelli',
        title: 'Consegna un modello che passa al primo colpo',
        body: 'Carica l’IDS del committente e ogni requisito risulta superato o no su una riga propria. Se uno fallisce, vedi gli elementi e la proprietà mancante. Correggi prima che il modello esca dallo studio.',
        cta: 'Verifica un IFC con un IDS',
      },
      accept: {
        who: 'Ricevi modelli',
        title: 'Sapere cosa stai accettando',
        body: 'Verifica ciò che inviano subappaltatori e progettisti rispetto ai tuoi requisiti. Per ogni consegna conservi un report con data ed esito, per il committente o per il cantiere.',
        cta: 'Vedi il controllo delle consegne',
      },
      dev: { q: 'Sviluppi software su IFC?', link: 'Integra il visualizzatore con l’SDK' },
    },
    trust: {
      label: 'Perché puoi usarlo su un progetto vero',
      title: 'Il tuo modello non lascia il tuo computer',
      items: [
        { title: 'Letto nel browser', body: 'L’IFC è elaborato da web-ifc compilato in WebAssembly. Apri la scheda Rete dei DevTools e trascina un file: nessun dato del modello viene inviato.' },
        { title: 'Open source', body: 'Tutto il codice è su GitHub. Il tuo reparto IT o legale può leggerlo prima di aprire il primo file.' },
        { title: 'IFC2x3, IFC4 e IFC4.3', body: 'Edilizia, carpenteria metallica e opere civili, con allineamenti ed entità infrastrutturali di IFC4.3.' },
        { title: 'Nessun account', body: 'Nessuna registrazione per aprire, verificare o esportare. Nessun cookie di tracciamento. L’informativa privacy dice esattamente cosa si misura.' },
      ],
      tools: 'Funziona con IFC esportati da Revit, ArchiCAD, Tekla, Allplan, Vectorworks e BricsCAD BIM.',
      privacy: 'Leggi l’informativa privacy',
      source: 'Vedi il codice su GitHub',
    },
    paid: {
      label: 'Per le imprese, in accesso anticipato',
      title: 'Controlla ogni consegna prima che entri nel progetto',
      body: 'Il visualizzatore resta gratuito. Il controllo delle consegne è la parte a pagamento, per i team che ricevono modelli da altri. È in accesso anticipato e lo stiamo avviando con le prime aziende, una alla volta.',
      points: [
        'Pubblichi i requisiti una volta, come link',
        'Il subappaltatore verifica il modello prima di inviarlo',
        'Ogni consegna arriva con un report da conservare',
      ],
      cta: 'Richiedi l’accesso anticipato',
      price: 'Vedi i prezzi',
    },
    more: { label: 'Inoltre nel visualizzatore', title: 'Più modelli, mappe, misure e altro' },
    final: { title: 'Apri il tuo IFC e guarda il punteggio', sub: 'Gratis, nel browser, senza caricare nulla.' },
  },
  pt: {
    sub: 'Abre no navegador, sem instalar nada e sem conta.\nO ficheiro não sai do seu dispositivo.',
    open: 'Abrir um ficheiro IFC',
    sample: 'Experimentar com um exemplo',
    receiving: 'Recebe modelos de subempreiteiros? Veja uma verificação de entrega',
    facts: 'IFC2x3, IFC4 e IFC4.3',
    proof: {
      label: 'O que obtém',
      title: 'Uma nota e a lista do que corrigir primeiro',
      body: 'Este edifício de habitação tem 78 em 100. O maior problema vem primeiro: 507 elementos partilham o nome com outro. Prima Corrigir 507 e o seu navegador dá-lhes novos nomes.',
      cta: 'Experimente com o seu modelo',
      names: 'Nomes duplicados',
      materials: 'Materiais em falta',
      empty: 'Nomes vazios',
      checkedIn: 'Verificado em',
    },
    how: {
      label: 'Como funciona',
      title: 'Três passos, cerca de um minuto',
      steps: [
        { title: 'Abra o ficheiro', body: 'Arraste um IFC para a página. É lido no navegador, por isso nada é carregado. Também abre ficheiros de várias centenas de MB.' },
        { title: 'Leia a nota', body: 'Correm 44 verificações em segundo plano: GUID duplicados, pisos, tipos em falta, nomes vazios, unidades. Em segundos tem uma nota de 0 a 100.' },
        { title: 'Corrija e envie', body: 'Repare GUID e nomes no próprio visualizador, verifique o IDS do cliente e exporte o IFC corrigido, um BCF ou um relatório em PDF.' },
      ],
    },
    jobs: {
      label: 'Dois trabalhos',
      title: 'Quase toda a gente chega aqui por uma de duas razões',
      deliver: {
        who: 'Entrega modelos',
        title: 'Envie um modelo que passa à primeira',
        body: 'Carregue o IDS do cliente e cada requisito aparece aprovado ou reprovado na sua própria linha. Se um falhar, vê os elementos e a propriedade em falta. Corrija antes de o modelo sair do escritório.',
        cta: 'Verificar um IFC com um IDS',
      },
      accept: {
        who: 'Recebe modelos',
        title: 'Saiba o que está a aceitar',
        body: 'Verifique o que subempreiteiros e projetistas enviam face aos seus requisitos. Guarda um relatório de cada entrega, com data e resultado, para o dono de obra ou para a obra.',
        cta: 'Ver a verificação de entregas',
      },
      dev: { q: 'Desenvolve software sobre IFC?', link: 'Integre o visualizador com o SDK' },
    },
    trust: {
      label: 'Porque pode usá-lo num projeto real',
      title: 'O seu modelo não sai do seu computador',
      items: [
        { title: 'Lido no navegador', body: 'O IFC é processado pelo web-ifc compilado para WebAssembly. Abra o separador Rede das DevTools e largue um ficheiro: nenhum dado do modelo é enviado.' },
        { title: 'Código aberto', body: 'Todo o código está no GitHub. A sua equipa de informática ou jurídica pode lê-lo antes de abrir o primeiro ficheiro.' },
        { title: 'IFC2x3, IFC4 e IFC4.3', body: 'Edifícios, estruturas metálicas e obras civis, com alinhamentos e entidades de infraestrutura do IFC4.3.' },
        { title: 'Sem conta', body: 'Não é preciso registo para abrir, verificar ou exportar. Sem cookies de rastreio. A política de privacidade diz exatamente o que é medido.' },
      ],
      tools: 'Funciona com IFC exportados do Revit, ArchiCAD, Tekla, Allplan, Vectorworks e BricsCAD BIM.',
      privacy: 'Ler a política de privacidade',
      source: 'Ver o código no GitHub',
    },
    paid: {
      label: 'Para construtoras, em acesso antecipado',
      title: 'Verifique cada entrega antes de entrar no seu projeto',
      body: 'O visualizador continua grátis. O controlo de entregas é a parte paga, para equipas que recebem modelos de terceiros. Está em acesso antecipado e estamos a montá-lo com as primeiras empresas, uma a uma.',
      points: [
        'Publica os seus requisitos uma vez, como um link',
        'O subempreiteiro verifica o modelo antes de o enviar',
        'Cada entrega chega com um relatório que pode guardar',
      ],
      cta: 'Pedir acesso antecipado',
      price: 'Ver preços',
    },
    more: { label: 'Também no visualizador', title: 'Vários modelos, mapas, medições e mais' },
    final: { title: 'Abra o seu IFC e veja a nota', sub: 'Grátis, no navegador, sem carregar nada.' },
  },
  ja: {
    sub: 'ブラウザで開くので、インストールもアカウントも不要。\nファイルは端末から出ません。',
    open: 'IFC ファイルを開く',
    sample: 'サンプルで試す',
    receiving: '協力会社からモデルを受け取る方へ：納品チェックを見る',
    facts: 'IFC2x3、IFC4、IFC4.3',
    proof: {
      label: 'わかること',
      title: 'スコアと、最初に直すべき項目の一覧',
      body: 'この集合住宅のスコアは 100 点中 78 点です。一番大きな問題が先頭に出ます。名前が重複している要素は 507 個。「507 件をすべて修正」を押すと、ブラウザの中で名前が付け直されます。',
      cta: '自分のモデルで試す',
      names: '名前の重複',
      materials: '材料なし',
      empty: '名前なし',
      checkedIn: 'チェック時間',
    },
    how: {
      label: '使い方',
      title: '3 ステップ、約 1 分',
      steps: [
        { title: 'ファイルを開く', body: 'IFC をページにドラッグします。ブラウザ内で読み込むので、アップロードはありません。数百 MB のファイルも開けます。' },
        { title: 'スコアを見る', body: 'GUID の重複、階、タイプの欠落、空の名前、単位など 44 項目のチェックがバックグラウンドで走り、数秒で 0〜100 のスコアが出ます。' },
        { title: '直して送る', body: 'GUID や名前はその場で修正できます。発注者の IDS でチェックし、修正済み IFC、BCF、PDF レポートを書き出せます。' },
      ],
    },
    jobs: {
      label: '2 つの用途',
      title: 'ここに来る方の多くは、次のどちらかが目的です',
      deliver: {
        who: 'モデルを納品する',
        title: '一度で受け入れられるモデルを送る',
        body: '発注者の IDS を読み込むと、要件ごとに合否が 1 行ずつ表示されます。不合格の要件では、該当要素と不足しているプロパティがわかります。社外に出す前に直せます。',
        cta: 'IDS で IFC をチェック',
      },
      accept: {
        who: 'モデルを受け取る',
        title: '何を受け入れるのかを把握する',
        body: '協力会社や設計者から届くモデルを自社の要件でチェックします。納品ごとに日付と結果を記したレポートが残り、発注者や現場に共有できます。',
        cta: '納品チェックを見る',
      },
      dev: { q: 'IFC を使ったソフトウェアを開発していますか？', link: 'SDK でビューアを組み込む' },
    },
    trust: {
      label: '実案件で使える理由',
      title: 'モデルはお使いのパソコンから出ません',
      items: [
        { title: 'ブラウザ内で読み込み', body: 'IFC は WebAssembly 版の web-ifc で処理します。DevTools のネットワークタブを開いてファイルをドロップしても、モデルのデータは一切送信されません。' },
        { title: 'オープンソース', body: 'コードはすべて GitHub で公開しています。最初のファイルを開く前に、情報システム部門や法務部門が確認できます。' },
        { title: 'IFC2x3、IFC4、IFC4.3', body: '建築、鉄骨、土木に対応。IFC4.3 の線形（アライメント）やインフラ要素も扱えます。' },
        { title: 'アカウント不要', body: '開く、チェックする、書き出すのに登録は不要です。トラッキング用 Cookie もありません。何を計測しているかはプライバシーポリシーに明記しています。' },
      ],
      tools: 'Revit、ArchiCAD、Tekla、Allplan、Vectorworks、BricsCAD BIM から書き出した IFC に対応。',
      privacy: 'プライバシーポリシーを読む',
      source: 'GitHub でソースを見る',
    },
    paid: {
      label: '施工会社向け・先行アクセス',
      title: 'すべての納品を、プロジェクトに入る前にチェック',
      body: 'ビューアは今後も無料です。有料なのは納品チェックで、他社からモデルを受け取るチーム向けです。現在は先行アクセス中で、最初の数社と 1 社ずつ導入を進めています。',
      points: [
        '要件を一度、リンクとして公開する',
        '協力会社は送る前に自分でモデルをチェックする',
        '納品ごとに保管できるレポートが届く',
      ],
      cta: '先行アクセスを申し込む',
      price: '料金を見る',
    },
    more: { label: 'ビューアのその他の機能', title: '複数モデル、地図、計測など' },
    final: { title: 'IFC を開いてスコアを確認', sub: '無料、ブラウザ内で完結、アップロードなし。' },
  },
  zh: {
    sub: '在浏览器中直接打开，无需安装，也无需注册。\n文件不会离开您的设备。',
    open: '打开 IFC 文件',
    sample: '用示例模型试试',
    receiving: '要接收分包商的模型？看看交付检查',
    facts: 'IFC2x3、IFC4、IFC4.3',
    proof: {
      label: '您会得到什么',
      title: '一个评分，和一份先改什么的清单',
      body: '这栋住宅楼得分 78（满分 100）。最大的问题排在最前面：507 个构件与其他构件重名。点击“全部修复（507）”，浏览器就会为它们重新命名。',
      cta: '用自己的模型试试',
      names: '重复名称',
      materials: '缺少材质',
      empty: '空名称',
      checkedIn: '检查用时',
    },
    how: {
      label: '使用方法',
      title: '三步，大约一分钟',
      steps: [
        { title: '打开文件', body: '把 IFC 拖到页面上。文件在浏览器中读取，不会上传。几百 MB 的文件也能打开。' },
        { title: '查看评分', body: '后台运行 44 项检查：重复 GUID、楼层、缺失类型、空名称、单位等。几秒内得到 0 到 100 的评分。' },
        { title: '修改并发送', body: '直接在查看器里修复 GUID 和名称，按业主的 IDS 检查，然后导出修正后的 IFC、BCF 文件或 PDF 报告。' },
      ],
    },
    jobs: {
      label: '两种工作',
      title: '大多数人来这里，是为了下面两件事之一',
      deliver: {
        who: '您负责交付模型',
        title: '交出一次就能通过的模型',
        body: '加载业主的 IDS，每条要求单独一行显示通过或未通过。未通过的要求会列出相关构件和缺少的属性。在模型离开办公室之前就改好。',
        cta: '用 IDS 检查 IFC',
      },
      accept: {
        who: '您负责接收模型',
        title: '清楚自己验收的是什么',
        body: '按您的要求检查分包和设计方提交的模型。每次交付都会留下一份带日期和结果的报告，可交给业主或现场团队。',
        cta: '查看交付检查',
      },
      dev: { q: '在开发基于 IFC 的软件？', link: '用 SDK 嵌入查看器' },
    },
    trust: {
      label: '为什么可以放心用于真实项目',
      title: '您的模型不会离开您的电脑',
      items: [
        { title: '在浏览器中读取', body: 'IFC 由编译为 WebAssembly 的 web-ifc 解析。打开 DevTools 的“网络”面板再拖入文件，可以看到没有任何模型数据被发送。' },
        { title: '开源', body: '全部代码都在 GitHub 上。打开第一个文件之前，您的 IT 或法务团队就可以审查。' },
        { title: 'IFC2x3、IFC4 和 IFC4.3', body: '覆盖建筑、钢结构和土木工程，包括 IFC4.3 的线形（Alignment）和基础设施实体。' },
        { title: '无需账号', body: '打开、检查、导出都不用注册。没有跟踪 Cookie。隐私政策写明了统计哪些数据。' },
      ],
      tools: '支持从 Revit、ArchiCAD、Tekla、Allplan、Vectorworks 和 BricsCAD BIM 导出的 IFC。',
      privacy: '阅读隐私政策',
      source: '在 GitHub 上查看源代码',
    },
    paid: {
      label: '面向总包单位，抢先体验中',
      title: '每次交付在进入项目之前先检查',
      body: '查看器继续免费。交付检查是付费部分，面向需要接收他人模型的团队。目前处于抢先体验阶段，我们正在和首批企业逐一搭建。',
      points: [
        '把要求发布一次，生成一个链接',
        '分包商在发送前自行检查模型',
        '每次交付都附带一份可存档的报告',
      ],
      cta: '申请抢先体验',
      price: '查看价格',
    },
    more: { label: '查看器的其他功能', title: '多模型、地图、测量等' },
    final: { title: '打开您的 IFC，看看评分', sub: '免费，在浏览器中运行，不上传任何内容。' },
  },
  th: {
    sub: 'เปิดในเบราว์เซอร์ได้เลย ไม่ต้องติดตั้งและไม่ต้องสมัครบัญชี\nไฟล์อยู่ในเครื่องของคุณ',
    open: 'เปิดไฟล์ IFC',
    sample: 'ลองกับโมเดลตัวอย่าง',
    receiving: 'รับโมเดลจากผู้รับเหมาช่วงอยู่หรือไม่? ดูตัวอย่างการตรวจรับ',
    facts: 'IFC2x3, IFC4 และ IFC4.3',
    proof: {
      label: 'สิ่งที่คุณจะได้',
      title: 'คะแนน และรายการสิ่งที่ต้องแก้ก่อน',
      body: 'อาคารที่พักอาศัยนี้ได้ 78 จาก 100 ปัญหาใหญ่ที่สุดมาก่อน: 507 ชิ้นมีชื่อซ้ำกับชิ้นอื่น กดแก้ไขทั้งหมด (507) แล้วเบราว์เซอร์ของคุณจะตั้งชื่อใหม่ให้',
      cta: 'ลองกับโมเดลของคุณเอง',
      names: 'ชื่อซ้ำ',
      materials: 'ไม่มีวัสดุ',
      empty: 'ชื่อว่าง',
      checkedIn: 'ตรวจใน',
    },
    how: {
      label: 'วิธีใช้งาน',
      title: 'สามขั้นตอน ประมาณหนึ่งนาที',
      steps: [
        { title: 'เปิดไฟล์', body: 'ลากไฟล์ IFC มาวางในหน้าเว็บ ไฟล์ถูกอ่านในเบราว์เซอร์ จึงไม่มีการอัปโหลด ไฟล์ขนาดหลายร้อย MB ก็เปิดได้' },
        { title: 'ดูคะแนน', body: 'ระบบตรวจ 44 รายการอยู่เบื้องหลัง เช่น GUID ซ้ำ ชั้นอาคาร ประเภทที่ขาด ชื่อว่าง และหน่วย ภายในไม่กี่วินาทีคุณจะได้คะแนน 0 ถึง 100' },
        { title: 'แก้แล้วส่ง', body: 'แก้ GUID และชื่อได้ในตัวดูเลย ตรวจตาม IDS ของเจ้าของงาน แล้วส่งออก IFC ที่แก้แล้ว ไฟล์ BCF หรือรายงาน PDF' },
      ],
    },
    jobs: {
      label: 'สองงานหลัก',
      title: 'คนส่วนใหญ่มาที่นี่ด้วยเหตุผลข้อใดข้อหนึ่งนี้',
      deliver: {
        who: 'คุณส่งมอบโมเดล',
        title: 'ส่งโมเดลที่ผ่านตั้งแต่ครั้งแรก',
        body: 'โหลด IDS ของเจ้าของงาน แล้วแต่ละข้อกำหนดจะแสดงผ่านหรือไม่ผ่านแยกบรรทัด ข้อที่ไม่ผ่านจะบอกชิ้นส่วนและคุณสมบัติที่ขาด แก้ให้เรียบร้อยก่อนโมเดลออกจากสำนักงาน',
        cta: 'ตรวจ IFC ด้วย IDS',
      },
      accept: {
        who: 'คุณรับโมเดล',
        title: 'รู้ว่ากำลังรับมอบอะไร',
        body: 'ตรวจโมเดลที่ผู้รับเหมาช่วงและผู้ออกแบบส่งมาตามข้อกำหนดของคุณ ทุกการส่งมอบมีรายงานพร้อมวันที่และผลตรวจ เก็บไว้ให้เจ้าของโครงการหรือทีมหน้างาน',
        cta: 'ดูการตรวจรับ',
      },
      dev: { q: 'กำลังพัฒนาซอฟต์แวร์บน IFC?', link: 'ฝังตัวดูด้วย SDK' },
    },
    trust: {
      label: 'ทำไมใช้กับโครงการจริงได้',
      title: 'โมเดลของคุณไม่ออกจากเครื่อง',
      items: [
        { title: 'อ่านในเบราว์เซอร์', body: 'IFC ถูกประมวลผลด้วย web-ifc ที่คอมไพล์เป็น WebAssembly เปิดแท็บ Network ใน DevTools แล้ววางไฟล์ จะเห็นว่าไม่มีข้อมูลโมเดลถูกส่งออกไป' },
        { title: 'โอเพนซอร์ส', body: 'โค้ดทั้งหมดอยู่บน GitHub ทีมไอทีหรือฝ่ายกฎหมายตรวจได้ก่อนเปิดไฟล์แรก' },
        { title: 'IFC2x3, IFC4 และ IFC4.3', body: 'งานอาคาร โครงสร้างเหล็ก และงานโยธา รวมถึงแนวเส้นทาง (alignment) และเอนทิตีโครงสร้างพื้นฐานของ IFC4.3' },
        { title: 'ไม่ต้องมีบัญชี', body: 'เปิด ตรวจ และส่งออกได้โดยไม่ต้องสมัคร ไม่มีคุกกี้ติดตาม นโยบายความเป็นส่วนตัวระบุชัดว่าวัดอะไรบ้าง' },
      ],
      tools: 'ใช้กับ IFC ที่ส่งออกจาก Revit, ArchiCAD, Tekla, Allplan, Vectorworks และ BricsCAD BIM',
      privacy: 'อ่านนโยบายความเป็นส่วนตัว',
      source: 'ดูซอร์สโค้ดบน GitHub',
    },
    paid: {
      label: 'สำหรับผู้รับเหมาหลัก ช่วงทดลองใช้ก่อน',
      title: 'ตรวจทุกการส่งมอบก่อนเข้าโครงการ',
      body: 'ตัวดูยังฟรีเหมือนเดิม ส่วนที่เสียเงินคือการตรวจรับไฟล์ สำหรับทีมที่รับโมเดลจากผู้อื่น ตอนนี้เปิดให้ทดลองใช้ก่อน และเรากำลังติดตั้งให้บริษัทกลุ่มแรกทีละราย',
      points: [
        'เผยแพร่ข้อกำหนดครั้งเดียวเป็นลิงก์',
        'ผู้รับเหมาช่วงตรวจโมเดลเองก่อนส่ง',
        'ทุกการส่งมอบมาพร้อมรายงานที่เก็บไว้ได้',
      ],
      cta: 'ขอทดลองใช้ก่อน',
      price: 'ดูราคา',
    },
    more: { label: 'ความสามารถอื่นของตัวดู', title: 'หลายโมเดล แผนที่ การวัด และอื่นๆ' },
    final: { title: 'เปิดไฟล์ IFC ของคุณแล้วดูคะแนน', sub: 'ฟรี ทำงานในเบราว์เซอร์ ไม่อัปโหลดอะไรเลย' },
  },
}
