// ── What changes in the sale pages once the workspace is open ────────────────
// The copy files say what can be used while the workspace is a preview. These
// strings take their place when the build opens it (workspace-ready.ts):
// projects kept, files received by link, roles, approvals and client pages.
// Arrays are patched by position; a whole array replaces the other one.
// What is still pending after that (company colours, storage) stays marked.

import type { PricingLang } from '../../../src/lib/pricing/pricing-paths'

export interface ReadyCopy { pricing: object; page: { proInc: string[]; projectInc: string[]; example: object; comparison: object; ladder?: object }; workspace: object; detail: object }

export const READY_COPY: Record<PricingLang, ReadyCopy> = {
  en: {
    pricing: {
      price: { seats: '{n} users included' },
      rows: {
        link: { project: 'A link with your requirements: subcontractors check their own file free, with no account, before sending it. They upload it through the same link.' },
        ids: { label: 'Your requirements, checked on every file you receive' },
      },
    },
    page: {
      proInc: [
        'Group files by project and discipline',
        'Reuse each client’s requirements',
        'Compare versions in 3D and see what still needs work',
        'Find clashes between models',
      ],
      projectInc: [
        'Everything in Pro, plus shared projects and individual permissions',
        'Collect files via a link at no cost to suppliers',
        'Assign tasks and record who approved each delivery',
      ],
      example: {
        steps: {
          pro: 'Open the project history. Six of the eight doors now have a rating. Compare versions and find the two that still need attention.',
          project: 'After the first revision, two doors still need a rating. Ask the architect to update the two remaining doors by Friday. Review the revised file and record who approved the submission.',
        },
      },
      comparison: {
        rows: [
          ['Files', 'Organise your models, drawings and photos by project.', 'Share folders and choose who can view, edit or approve.'],
          ['Versions', 'See what changed since your last delivery.', 'Find the approved version and see who signed off.'],
          ['Tasks', 'Plan reviews in a list, on a board or on a calendar.', 'Assign owners and due dates. Prepare for meetings with a list of open decisions.'],
          ['Clients', 'Prepare a report with results and changes.', 'Choose which models and updates to show on each client’s page.'],
        ],
      },
      ladder: { proBody: 'Keep each project’s versions, client requirements and tasks together.' },
    },
    workspace: {
      h2: 'Working with your projects',
      sub: 'Organise models, documents and reviews by project. With Project, coordinate team submissions too.',
      items: {
        files: { 1: 'Add files and they sort themselves into folders by type, discipline and status, with every version kept.' },
        gate: { 1: 'Check each file against your house standard before you accept it.' },
        roles: { 1: 'Invite people with a role, so each one sees and does what their job needs.' },
        pages: { 1: 'Design a page for each client with your logo and colours and publish it with a link.' },
      },
    },
    detail: {
      plans: {
        pro: {
          lead: 'Keep models, drawings and documents together by project. See what changed in each version and what still needs work.',
          features: {
            2: {
              h: 'Prepare a client delivery',
              body: 'Reuse your client’s template. Link each tender or EIR requirement to a check or supporting document. Prepare the report and add your logo to the verifiable certificate.',
              problem: 'Each client asks for different information. It is easy to miss a requirement.',
              saved: 'See what was checked and what needs manual review.',
            },
            3: {
              h: 'Find the version you delivered',
              body: 'Organise each project’s models, drawings and documents by discipline. Open the history to compare the latest delivery with earlier versions.',
              problem: 'Email threads and similar file names can make it hard to find what you sent.',
              saved: 'Pick up the review without piecing the project back together from emails.',
            },
          },
          compare: [
            { row: 'Organise projects', hand: 'Folders and attachments', generic: 'Separate files', plan: 'Models and documents by project' },
            { row: 'Compare versions', hand: 'Find earlier copies', generic: 'Open two files', plan: 'Version history and changes in 3D' },
            { row: 'Repeat a review', hand: 'Read the brief again', generic: 'Per-file settings', plan: 'Client templates' },
            { row: 'Review issues', hand: 'Compare screenshots', generic: 'Visual inspection', plan: 'Issues located in 3D and BCF export' },
            { row: 'Prepare a delivery', hand: 'Write a summary', generic: 'Model screenshots', plan: 'Report with review results' },
          ],
          faq: {
            0: {
              q: 'Do I need Pro to compare two files?',
              a: 'You can compare two IFC files for free. Pro keeps the project history, requirements and tasks so you can pick up the review when a new version arrives.',
            },
            1: {
              q: 'Can I keep using my design software?',
              a: 'Yes. Keep modelling in your usual application and export the IFC for review. A BCF file lets you open an issue at the same spot in the model in a compatible tool.',
            },
            2: {
              q: 'When should I choose Project?',
              a: 'Use Pro to manage your own deliveries. Choose Project if several people need to share files, assign tasks and approve versions.',
            },
          },
        },
        project: {
          description: 'Share projects with your team. Everyone can see who needs to fix what, when it’s due and which version was approved.',
          lead: 'Collect team submissions in one place. Everyone can see which version was approved, who needs to make changes and when they’re due.',
          features: {
            0: {
              h: 'Collect models in one place',
              body: 'Share a project link with your suppliers. When a file arrives, see which requirements it meets and where to request changes.',
              problem: 'Each discipline sends files through a different channel.',
              saved: 'Each supplier knows what to fix before resubmitting.',
            },
            2: {
              h: 'Give each task an owner and a deadline',
              body: 'Assign the issue, point to the exact spot in the model and set a due date. The plan includes {s} internal users. Suppliers who only send files do so for free without using a seat.',
              problem: 'After a meeting nobody remembers who agreed to fix the issue.',
              saved: 'Everyone can see what is outstanding before the next meeting.',
            },
            3: {
              h: 'See who approved which version',
              body: 'Record each decision against the file you reviewed. Explain any request for changes. Choose which models and updates to display on the client page.',
              problem: 'An email approval might refer to an earlier file.',
              saved: 'The team keeps the full history and the client sees the updates you select.',
            },
          },
          compare: [
            { row: 'Receive models', hand: 'Email and transfer links', generic: 'Shared folder', plan: 'One delivery link per project' },
            { row: 'Check requirements', hand: 'Open each file, compare with a PDF', generic: 'Depends on the viewer', plan: 'Check the file against the project’s IDS rules' },
            { row: 'Send back what fails', hand: 'Write an email per file', generic: 'Write an email per file', plan: 'Return the file with a reason and a requested change' },
            { row: 'Assign work', hand: 'Emails and notes', generic: 'Model comments', plan: 'An owner and a deadline for each issue' },
            { row: 'Subcontractor cost', hand: '—', generic: 'Depends on the service', plan: 'Free submissions for suppliers' },
            { row: 'Find an approval', hand: 'Search your inbox', generic: 'File dates', plan: 'Submission and approval history' },
          ],
          faq: {
            0: {
              q: 'Is Project billed per project?',
              a: 'For {p} a month, your company gets {s} users across all its projects. Suppliers who only send files via a link do not take a seat.',
            },
            1: { q: 'Do subcontractors need an account?', a: 'No. Suppliers can check their files using your requirements link for free, without taking a seat.' },
            2: {
              q: 'Can I use my own IDS?',
              a: 'Yes. Share the project’s IDS rules so each supplier can check a model before submitting it. Checking a model against an IDS file is already included in Free.',
            },
          },
        },
      },
    },
  },
  es: {
    pricing: {
      price: { seats: '{n} usuarios incluidos' },
      rows: {
        link: { project: 'Un enlace con tus requisitos: la subcontrata comprueba gratis su archivo, sin cuenta, antes de enviártelo. Lo sube por el mismo enlace.' },
        ids: { label: 'Tus requisitos, comprobados en cada archivo que recibes' },
      },
    },
    page: {
      proInc: [
        'Agrupa los archivos por proyecto y disciplina',
        'Reutiliza los requisitos de cada cliente',
        'Compara versiones en 3D y comprueba qué sigue pendiente',
        'Detecta interferencias entre modelos',
      ],
      projectInc: [
        'Todo lo de Pro, con proyectos compartidos y permisos por usuario',
        'Recibe archivos por enlace sin coste para el proveedor',
        'Asigna tareas y registra quién aprueba cada entrega',
      ],
      example: {
        steps: {
          pro: 'Abre el historial del proyecto. Seis de las ocho puertas ya tienen el dato. Compara las versiones y localiza las dos pendientes.',
          project: 'Tras la primera corrección quedan dos puertas sin el dato. Encarga a la arquitecta que lo complete antes del viernes. Revisa la nueva versión y registra quién la aprobó.',
        },
      },
      comparison: {
        rows: [
          ['Archivos', 'Organiza tus modelos, planos y fotos por proyecto.', 'Comparte carpetas y decide quién puede ver, editar o aprobar.'],
          ['Versiones', 'Consulta qué cambió desde tu última entrega.', 'Identifica la versión aprobada y quién dio el visto bueno.'],
          [
            'Tareas',
            'Planifica tus revisiones en una lista, un tablero o un calendario.',
            'Asigna responsables y fechas. Prepara la reunión con las decisiones pendientes.',
          ],
          ['Clientes', 'Prepara un informe con los resultados y los cambios.', 'Elige qué modelos y avances mostrar en la página de cada cliente.'],
        ],
      },
      ladder: { proBody: 'Conserva las versiones, los requisitos del cliente y las tareas de cada proyecto.' },
    },
    workspace: {
      h2: 'Cómo trabajar con tus proyectos',
      sub: 'Organiza modelos, documentos y revisiones por proyecto. Con Proyecto, coordina además las entregas del equipo.',
      items: {
        files: { 1: 'Añade archivos y se ordenan solos en carpetas por tipo, disciplina y estado, con todas las versiones guardadas.' },
        gate: { 1: 'Comprueba cada archivo con tu estándar antes de darlo por bueno.' },
        roles: { 1: 'Invita a personas con un rol, para que cada una vea y haga lo que su trabajo necesita.' },
        pages: { 1: 'Diseña una página para cada cliente con tu logo y tus colores y publícala con un enlace.' },
      },
    },
    detail: {
      plans: {
        pro: {
          lead: 'Guarda modelos, planos y documentos por proyecto. Con cada nueva versión, comprueba qué cambió y qué queda por resolver.',
          features: {
            2: {
              h: 'Prepara la entrega para tu cliente',
              body: 'Reutiliza la plantilla del cliente. Relaciona cada requisito del pliego o EIR con una regla o con un documento que lo justifique. Prepara el informe y añade tu logo al certificado verificable.',
              problem: 'Cada cliente pide datos distintos y es fácil olvidar un requisito.',
              saved: 'Ves qué se ha comprobado y qué necesita revisión manual.',
            },
            3: {
              h: 'Encuentra la versión que entregaste',
              body: 'Organiza los modelos, los planos y los documentos de cada proyecto por disciplina. Abre el historial para contrastar la última entrega con las anteriores.',
              problem: 'Entre correos, planos y archivos con nombres parecidos cuesta saber cuál se envió.',
              saved: 'Puedes retomar una revisión sin reconstruir el proyecto a partir de correos.',
            },
          },
          compare: [
            { row: 'Organizar proyectos', hand: 'Carpetas y adjuntos', generic: 'Archivos sueltos', plan: 'Modelos y documentos por proyecto' },
            { row: 'Comparar versiones', hand: 'Buscar copias anteriores', generic: 'Abrir dos archivos', plan: 'Historial y cambios en 3D' },
            { row: 'Repetir una revisión', hand: 'Volver a leer el pliego', generic: 'Configuración por archivo', plan: 'Plantillas por cliente' },
            { row: 'Revisar incidencias', hand: 'Comparar capturas', generic: 'Inspección visual', plan: 'Incidencias en el modelo y exportación BCF' },
            { row: 'Preparar la entrega', hand: 'Redactar un resumen', generic: 'Capturas del modelo', plan: 'Informe con los resultados de la revisión' },
          ],
          faq: {
            0: {
              q: '¿Necesito Pro para comparar dos archivos?',
              a: 'Puedes comparar dos IFC gratis. Pro conserva el historial del proyecto, sus requisitos y sus tareas para retomar la revisión cuando llegue otra versión.',
            },
            1: {
              q: '¿Puedo seguir usando mi programa de diseño?',
              a: 'Sí. Sigue modelando en tu aplicación habitual. Exporta el IFC para revisarlo aquí. Un archivo BCF permite abrir la incidencia en el punto exacto del modelo desde una herramienta compatible.',
            },
            2: {
              q: '¿Cuándo me conviene pasar a Proyecto?',
              a: 'Elige Pro para gestionar tus propias entregas. Si varias personas necesitan compartir archivos, asignar tareas y aprobar versiones, elige Proyecto.',
            },
          },
        },
        project: {
          description: 'Comparte proyectos con tu equipo. Todos saben quién debe corregir cada problema, para cuándo y qué versión está aprobada.',
          lead: 'Reúne las entregas del equipo en un solo lugar. Cada persona sabe qué versión se aprobó, qué debe corregir y para cuándo.',
          features: {
            0: {
              h: 'Un solo lugar para recibir los modelos',
              body: 'Comparte el enlace del proyecto con los proveedores. Al recibir un archivo, revisa qué requisitos cumple y cuáles requieren cambios.',
              problem: 'Cada disciplina envía sus archivos por un canal distinto.',
              saved: 'Cada proveedor sabe qué debe corregir antes de la siguiente entrega.',
            },
            2: {
              h: 'Cada tarea tiene responsable y fecha',
              body: 'Asigna la incidencia, señala el punto del modelo y fija una fecha. El plan incluye {s} usuarios internos. Los proveedores que solo envían archivos no pagan ni ocupan plaza.',
              problem: 'Después de una reunión, nadie recuerda quién iba a corregir el problema.',
              saved: 'El equipo puede ver qué sigue pendiente antes de la próxima reunión.',
            },
            3: {
              h: 'Qué versión se aprobó y quién lo decidió',
              body: 'Registra cada decisión junto al archivo revisado. Si pides cambios, deja el motivo. Elige qué modelos y avances mostrar en la página del cliente.',
              problem: 'Una aprobación en un correo puede referirse a una versión anterior.',
              saved: 'El equipo conserva el historial y el cliente ve la información que seleccionas.',
            },
          },
          compare: [
            { row: 'Recibir modelos', hand: 'Correo y enlaces de transferencia', generic: 'Carpeta compartida', plan: 'Un enlace de entrega por proyecto' },
            { row: 'Comprobar requisitos', hand: 'Abrir cada archivo y comparar con un PDF', generic: 'Según el visor', plan: 'Comprueba el archivo con las reglas IDS del proyecto' },
            { row: 'Devolver lo que falla', hand: 'Un correo por archivo', generic: 'Un correo por archivo', plan: 'Explica qué debe cambiar al devolver el archivo' },
            { row: 'Repartir tareas', hand: 'Correos y notas', generic: 'Comentarios sobre el modelo', plan: 'Una persona y una fecha para cada incidencia' },
            { row: 'Coste por subcontrata', hand: '—', generic: 'Según el servicio', plan: 'Envíos gratuitos para los proveedores' },
            { row: 'Consultar una aprobación', hand: 'Buscar en tu bandeja', generic: 'Fechas de archivo', plan: 'Historial de entregas y aprobaciones' },
          ],
          faq: {
            0: {
              q: '¿Se paga por cada proyecto?',
              a: 'Por {p} al mes, tu empresa dispone de {s} usuarios para todos sus proyectos. Los proveedores que solo envían archivos por enlace no ocupan plaza.',
            },
            1: { q: '¿Las subcontratas necesitan cuenta?', a: 'No. Pueden comprobar sus archivos con tu enlace de requisitos sin pagar ni ocupar una plaza del equipo.' },
            2: {
              q: '¿Puedo usar mi propio IDS?',
              a: 'Sí. Comparte las reglas IDS del proyecto para que cada proveedor pueda comprobar su modelo antes de enviarlo. La comprobación de un archivo IDS ya está incluida en Gratis.',
            },
          },
        },
      },
    },
  },
  de: {
    pricing: {
      price: { seats: '{n} Personen inklusive, mit Einladungen und Rollen' },
      rows: {
        link: { project: 'Ein Link mit Ihren Anforderungen: Nachunternehmer prüfen ihre Datei kostenlos und ohne Konto, bevor sie sie senden. Hochgeladen wird über denselben Link.' },
        ids: { label: 'Ihre Anforderungen, bei jeder erhaltenen Datei geprüft' },
      },
    },
    page: {
      proInc: [
        'Dateien nach Projekt und Fachbereich ordnen',
        'Anforderungen je Kunde wiederverwenden',
        'Versionen in 3D vergleichen und offene Punkte verfolgen',
        'Kollisionsprüfung zwischen Modellen',
      ],
      projectInc: [
        'Alles aus Pro sowie gemeinsame Projekte und Zugriffsrechte',
        'Dateien per Link empfangen. Zulieferer zahlen nichts.',
        'Aufgaben zuweisen und Freigaben dokumentieren',
      ],
      example: {
        steps: {
          pro: 'Im Projektverlauf sehen Sie, dass sechs Türen jetzt einen Wert haben. Vergleichen Sie die Versionen und finden Sie die beiden übrigen Türen.',
          project: 'Nach der ersten Korrektur fehlt der Wert noch bei zwei Türen. Weisen Sie die zwei Türen der Architektin bis Freitag zu. Prüfen Sie die neue Datei und halten Sie fest, wer sie freigegeben hat.',
        },
      },
      comparison: {
        rows: [
          ['Dateien', 'Modelle, Pläne und Fotos nach Projekt ordnen.', 'Ordner teilen und festlegen, wer lesen, bearbeiten oder freigeben darf.'],
          ['Versionen', 'Änderungen seit der letzten Abgabe sehen.', 'Freigegebene Version und zuständige Person finden.'],
          ['Aufgaben', 'Prüfungen in Liste, Board oder Kalender planen.', 'Aufgaben und Termine zuweisen und offene Entscheidungen besprechen.'],
          ['Kunden', 'Ergebnisse und Änderungen im Bericht zusammenfassen.', 'Modelle und Fortschritte für die Kundenseite auswählen.'],
        ],
      },
    },
    workspace: {
      h2: 'Arbeiten mit Ihren Projekten',
      sub: 'Ordnen Sie Modelle, Dokumente und Prüfungen je Projekt. Mit Projekt koordinieren Sie die Abgaben im Team.',
      items: {
        files: { 1: 'Dateien hinzufügen, und sie sortieren sich nach Typ, Fachdisziplin und Status in Ordner, jede Version bleibt erhalten.' },
        gate: { 1: 'Jede Datei gegen Ihren Hausstandard prüfen, bevor Sie sie annehmen.' },
        roles: { 1: 'Personen mit einer Rolle einladen, damit jede sieht und tut, was ihre Aufgabe braucht.' },
        pages: { 1: 'Gestalten Sie für jeden Kunden eine Seite mit Ihrem Logo und Ihren Farben und veröffentlichen Sie sie per Link.' },
      },
    },
    detail: {
      plans: {
        pro: { lead: 'Ihr persönlicher Arbeitsbereich für Modelle, Pläne und Dokumente. Sehen Sie, was sich seit der letzten Abgabe geändert hat und was offen ist.' },
        project: {
          description: 'Teilen Sie Projekte im Team. Alle sehen, wer bis wann welche Aufgabe übernimmt und welche Version freigegeben ist.',
          lead: 'Teilen Sie Projekte im Team. Alle sehen, wer bis wann welche Aufgabe übernimmt und welche Version freigegeben ist.',
          features: {
            0: {
              body: 'Sie teilen einen Link mit Ihren Anforderungen. Jeder Nachunternehmer öffnet ihn und prüft seine Datei im Browser, ohne Konto, bevor er sie Ihnen sendet. Fügen Sie eine Datei hinzu, sehen Sie, ob sie die Anforderungen erfüllt, warum nicht, und einen Bericht mit der Korrektur, bereit zum Senden. Hochgeladen wird über denselben Link.',
            },
            2: { body: 'Wer liefert, belegt keinen Platz und zahlt nie. {s} Personen Ihres Teams sind enthalten, mit Einladungen und Rollen. Prüfungen im Browser sind unbegrenzt.' },
            3: {
              body: 'Jede Lieferung, jedes Prüfergebnis und jede Entscheidung, mit dem Fingerabdruck der Datei. Alles bleibt im Verlauf des Projekts. Ein Datenvertrag für Ihre Rechtsabteilung ist auf Anfrage erhältlich.',
            },
          },
          compare: {
            0: { plan: 'Ein Link mit Ihren Anforderungen; die Datei kommt über denselben Link' },
            5: { plan: 'Ein Protokoll mit Datei-Fingerabdrücken im Projektverlauf' },
          },
        },
      },
    },
  },
  fr: {
    pricing: {
      price: { seats: '{n} personnes incluses, avec invitations et rôles' },
      rows: {
        link: { project: 'Un lien avec vos exigences : le sous-traitant vérifie son fichier gratuitement, sans compte, avant de l’envoyer. Il le dépose via le même lien.' },
        ids: { label: 'Vos exigences, vérifiées sur chaque fichier reçu' },
      },
    },
    page: {
      proInc: [
        'Classez les fichiers par projet et par discipline',
        'Réutilisez les exigences de chaque client',
        'Comparez les versions en 3D et suivez les problèmes en cours',
        'Détection de conflits entre maquettes',
      ],
      projectInc: [
        'Tout Pro, avec projets partagés et droits d’accès',
        'Recevez les fichiers par lien, sans frais pour les prestataires',
        'Attribuez les tâches et consignez qui valide chaque livraison',
      ],
      example: {
        steps: {
          pro: 'Dans l’historique, six portes ont désormais une valeur. Comparez les versions pour retrouver les deux portes restantes.',
          project: 'Après la première correction, la valeur manque encore sur deux portes. Confiez les deux portes à l’architecte pour vendredi. Vérifiez le nouveau fichier et consignez qui l’a approuvé.',
        },
      },
      comparison: {
        rows: [
          ['Fichiers', 'Classez vos maquettes, plans et photos par projet.', 'Partagez les dossiers et définissez qui peut consulter, modifier ou approuver.'],
          ['Versions', 'Repérez les changements depuis la dernière livraison.', 'Retrouvez la version validée et la personne qui l’a approuvée.'],
          [
            'Tâches',
            'Planifiez les vérifications dans une liste, un tableau ou un calendrier.',
            'Attribuez les tâches, fixez les échéances et préparez les décisions à prendre en réunion.',
          ],
          ['Clients', 'Préparez un rapport des résultats et des changements.', 'Choisissez les maquettes et les avancées à publier sur la page du client.'],
        ],
      },
    },
    workspace: {
      h2: 'Travailler avec vos projets',
      sub: 'Organisez les maquettes, les documents et les contrôles par projet. Avec Projet, coordonnez les livraisons en équipe.',
      items: {
        files: { 1: 'Ajoutez des fichiers : ils se rangent seuls dans des dossiers par type, discipline et statut, chaque version conservée.' },
        gate: { 1: 'Vérifiez chaque fichier selon votre standard maison avant de l’accepter.' },
        roles: { 1: 'Invitez des personnes avec un rôle : chacune voit et fait ce que son travail demande.' },
        pages: { 1: 'Concevez une page pour chaque client avec votre logo et vos couleurs et publiez-la avec un lien.' },
      },
    },
    detail: {
      plans: {
        pro: { lead: 'Votre espace personnel pour les maquettes, plans et documents. Retrouvez ce qui a changé depuis la dernière livraison et ce qui reste à corriger.' },
        project: {
          description: 'Partagez vos projets. Chacun sait qui doit intervenir, pour quelle date et quelle version a été approuvée.',
          lead: 'Partagez vos projets. Chacun sait qui doit intervenir, pour quelle date et quelle version a été approuvée.',
          features: {
            0: {
              body: 'Vous partagez un lien avec vos exigences. Chaque sous-traitant l’ouvre et vérifie son fichier dans le navigateur, sans compte, avant de vous l’envoyer. Quand vous ajoutez un fichier, vous voyez s’il est conforme, pourquoi il ne l’est pas, et un rapport avec la correction, prêt à envoyer. Les fichiers se déposent via le même lien.',
            },
            2: {
              body: 'Ceux qui livrent n’occupent pas de place et ne paient jamais. {s} personnes de votre équipe sont incluses, avec invitations et rôles. Les vérifications dans le navigateur sont sans limite.',
            },
            3: {
              body: 'Chaque livraison, résultat et décision, avec l’empreinte du fichier. Tout reste dans l’historique du projet. Un contrat de données pour votre service juridique est disponible sur demande.',
            },
          },
          compare: {
            0: { plan: 'Un lien avec vos exigences et le dépôt des fichiers' },
            5: { plan: 'Un registre avec empreintes de fichiers dans l’historique du projet' },
          },
        },
      },
    },
  },
  pt: {
    pricing: {
      price: { seats: '{n} pessoas incluídas, com convites e funções' },
      rows: {
        link: { project: 'Um link com os seus requisitos: o subempreiteiro verifica o arquivo grátis, sem conta, antes de enviar. Envia-o pelo mesmo link.' },
        ids: { label: 'Os seus requisitos, verificados em cada arquivo que recebe' },
      },
    },
    page: {
      proInc: [
        'Agrupe ficheiros por projeto e disciplina',
        'Reutilize os requisitos de cada cliente',
        'Compare versões em 3D e acompanhe as questões pendentes',
        'Deteção de colisões entre modelos',
      ],
      projectInc: [
        'Tudo do Pro, com projetos partilhados e permissões',
        'Receba ficheiros por ligação. Os fornecedores enviam grátis.',
        'Atribua tarefas e registe quem aprovou cada entrega',
      ],
      example: {
        steps: {
          pro: 'No histórico, seis portas já têm o valor. Compare as versões e localize as duas que faltam.',
          project: 'Após a primeira correção, ainda falta o valor em duas portas. Atribua as duas portas à arquiteta até sexta-feira. Verifique o novo ficheiro e registe quem o aprovou.',
        },
      },
      comparison: {
        rows: [
          ['Ficheiros', 'Organize modelos, plantas e fotografias por projeto.', 'Partilhe pastas e decida quem pode ver, editar ou aprovar.'],
          ['Versões', 'Veja o que mudou desde a última entrega.', 'Identifique a versão aprovada e quem a aprovou.'],
          [
            'Tarefas',
            'Planeie as revisões numa lista, num quadro ou no calendário.',
            'Atribua responsáveis e prazos. Prepare a reunião com as decisões pendentes.',
          ],
          ['Clientes', 'Prepare um relatório com os resultados e alterações.', 'Escolha os modelos e os avanços a mostrar na página do cliente.'],
        ],
      },
    },
    workspace: {
      h2: 'Trabalhar com os seus projetos',
      sub: 'Organize modelos, documentos e revisões por projeto. Com Projeto, coordene também as entregas da equipa.',
      items: {
        files: { 1: 'Adicione ficheiros e eles arrumam-se sozinhos em pastas por tipo, disciplina e estado, com todas as versões guardadas.' },
        gate: { 1: 'Verifique cada ficheiro com o seu padrão antes de o aceitar.' },
        roles: { 1: 'Convide pessoas com uma função, para que cada uma veja e faça o que o seu trabalho precisa.' },
        pages: { 1: 'Desenhe uma página para cada cliente com o seu logótipo e cores e publique-a com um link.' },
      },
    },
    detail: {
      plans: {
        pro: { lead: 'O seu espaço pessoal para modelos, plantas e documentos. Veja o que mudou desde a última entrega e o que falta resolver.' },
        project: {
          description: 'Partilhe projetos com a equipa. Todos sabem quem deve corrigir cada problema, até quando e qual a versão aprovada.',
          lead: 'Partilhe projetos com a equipa. Todos sabem quem deve corrigir cada problema, até quando e qual a versão aprovada.',
          features: {
            0: {
              body: 'Partilha um link com os seus requisitos. Cada subempreiteiro abre-o e verifica o seu ficheiro no navegador, sem conta, antes de lho enviar. Ao adicionar um ficheiro, vê se cumpre, porque não, e tem um relatório com a correção, pronto a enviar. Os ficheiros são carregados pelo mesmo link.',
            },
            2: { body: 'Quem entrega não ocupa lugar e nunca paga. Incluem-se {s} pessoas da sua equipa, com convites e funções. Verificar no navegador não tem limite.' },
            3: {
              body: 'Cada entrega, resultado e decisão, com a impressão digital do ficheiro. Tudo fica no histórico do projeto. Um contrato de dados para o seu jurídico está disponível sob consulta.',
            },
          },
          compare: {
            0: { plan: 'Um link com os seus requisitos e para carregar os ficheiros' },
            5: { plan: 'Um registo com impressões digitais dos ficheiros no histórico do projeto' },
          },
        },
      },
    },
  },
  it: {
    pricing: {
      price: { seats: '{n} persone incluse, con inviti e ruoli' },
      rows: {
        link: { project: 'Un link con i tuoi requisiti: il subappaltatore verifica gratis il suo file, senza account, prima di inviarlo. Lo carica dallo stesso link.' },
        ids: { label: 'I tuoi requisiti, verificati su ogni file che ricevi' },
      },
    },
    page: {
      proInc: [
        'Raggruppa i file per progetto e disciplina',
        'Riutilizza i requisiti di ciascun cliente',
        'Confronta le versioni in 3D e segui le questioni aperte',
        'Rilevamento delle interferenze tra modelli',
      ],
      projectInc: [
        'Tutto Pro, con progetti condivisi e permessi',
        'Ricevi file tramite link. I fornitori inviano gratis.',
        'Assegna le attività e registra chi approva ogni consegna',
      ],
      example: {
        steps: {
          pro: 'Nella cronologia, sei porte ora riportano il dato. Confronta le versioni e individua le due rimanenti.',
          project: 'Dopo la prima correzione, due porte sono ancora senza il dato. Assegna le due porte all’architetta per venerdì. Verifica il nuovo file e registra chi lo ha approvato.',
        },
      },
      comparison: {
        rows: [
          ['File', 'Organizza modelli, tavole e foto per progetto.', 'Condividi cartelle e decidi chi può vedere, modificare o approvare.'],
          ['Versioni', 'Scopri le modifiche dall’ultima consegna.', 'Trova la versione approvata e chi l’ha approvata.'],
          [
            'Attività',
            'Pianifica le revisioni in un elenco, una bacheca o un calendario.',
            'Assegna compiti e scadenze. Prepara le decisioni da prendere in riunione.',
          ],
          ['Clienti', 'Prepara un report con risultati e modifiche.', 'Scegli i modelli e gli aggiornamenti per la pagina del cliente.'],
        ],
      },
    },
    workspace: {
      h2: 'Lavorare con i tuoi progetti',
      sub: 'Organizza modelli, documenti e revisioni per progetto. Con Progetto coordini anche le consegne del gruppo.',
      items: {
        files: { 1: 'Aggiungi i file e si ordinano da soli in cartelle per tipo, disciplina e stato, con ogni versione conservata.' },
        gate: { 1: 'Verifica ogni file con il tuo standard prima di accettarlo.' },
        roles: { 1: 'Invita persone con un ruolo, così ognuna vede e fa ciò che il suo lavoro richiede.' },
        pages: { 1: 'Progetta una pagina per ogni cliente con il tuo logo e i tuoi colori e pubblicala con un link.' },
      },
    },
    detail: {
      plans: {
        pro: { lead: 'Il tuo spazio personale per modelli, tavole e documenti. Scopri cosa è cambiato dall’ultima consegna e cosa resta da risolvere.' },
        project: {
          description: 'Condividi i progetti. Tutti sanno chi deve correggere ogni problema, entro quando e quale versione è stata approvata.',
          lead: 'Condividi i progetti. Tutti sanno chi deve correggere ogni problema, entro quando e quale versione è stata approvata.',
          features: {
            0: {
              body: 'Condividi un link con i tuoi requisiti. Ogni subappaltatore lo apre e verifica il proprio file nel browser, senza account, prima di inviartelo. Quando aggiungi un file vedi se li rispetta, perché no, e hai un report con la correzione, pronto da inviare. I file si caricano dallo stesso link.',
            },
            2: { body: 'Chi consegna non occupa posti e non paga mai. Sono incluse {s} persone del tuo team, con inviti e ruoli. Le verifiche nel browser non hanno limiti.' },
            3: {
              body: 'Ogni consegna, esito e decisione, con l’impronta del file. Tutto resta nella cronologia del progetto. Un contratto sui dati per il tuo ufficio legale è disponibile su richiesta.',
            },
          },
          compare: {
            0: { plan: 'Un link con i tuoi requisiti e per caricare i file' },
            5: { plan: 'Un registro con le impronte dei file nella cronologia del progetto' },
          },
        },
      },
    },
  },
  ca: {
    pricing: {
      price: { seats: '{n} persones incloses, amb invitacions i rols' },
      rows: {
        link: { project: 'Un enllaç amb els teus requisits: la subcontracta comprova gratis el seu fitxer, sense compte, abans d’enviar-te’l. El puja pel mateix enllaç.' },
        ids: { label: 'Els teus requisits, comprovats a cada fitxer que reps' },
      },
    },
    page: {
      proInc: [
        'Agrupa els fitxers per projecte i disciplina',
        'Reutilitza els requisits de cada client',
        'Compara versions en 3D i segueix les incidències pendents',
        'Detecció de col·lisions entre models',
      ],
      projectInc: [
        'Tot el que inclou Pro, amb projectes compartits i permisos',
        'Rep fitxers per enllaç. Els proveïdors els envien de franc.',
        'Assigna tasques i registra qui aprova cada lliurament',
      ],
      example: {
        steps: {
          pro: 'A l’historial, sis portes ja tenen la dada. Compara les versions i localitza les dues que falten.',
          project: 'Després de la primera correcció, encara falta la dada en dues portes. Assigna les dues portes a l’arquitecta per a divendres. Revisa el nou fitxer i registra qui l’ha aprovat.',
        },
      },
      comparison: {
        rows: [
          ['Fitxers', 'Organitza models, plànols i fotos per projecte.', 'Comparteix carpetes i decideix qui pot veure, editar o aprovar.'],
          ['Versions', 'Consulta què ha canviat des del darrer lliurament.', 'Identifica la versió aprovada i qui hi ha donat el vistiplau.'],
          [
            'Tasques',
            'Planifica les revisions en una llista, un tauler o un calendari.',
            'Assigna responsables i dates. Prepara la reunió amb les decisions pendents.',
          ],
          ['Clients', 'Prepara un informe amb els resultats i els canvis.', 'Tria els models i els avenços que veu cada client a la seva pàgina.'],
        ],
      },
    },
    workspace: {
      h2: 'Treballa amb els teus projectes',
      sub: 'Organitza models, documents i revisions per projecte. Amb Projecte, coordina també els lliuraments de l’equip.',
      items: {
        files: { 1: 'Afegeix fitxers i s’ordenen sols en carpetes per tipus, disciplina i estat, amb totes les versions guardades.' },
        gate: { 1: 'Comprova cada fitxer amb el teu estàndard abans d’acceptar-lo.' },
        roles: { 1: 'Convida persones amb un rol, perquè cadascuna vegi i faci el que la seva feina necessita.' },
        pages: { 1: 'Dissenya una pàgina per a cada client amb el teu logo i colors i publica-la amb un enllaç.' },
      },
    },
    detail: {
      plans: {
        pro: { lead: 'El teu espai personal per a models, plànols i documents. Mira què ha canviat des del darrer lliurament i què falta resoldre.' },
        project: {
          description: 'Comparteix projectes amb l’equip. Tothom sap qui ha de corregir cada problema, per a quan i quina versió s’ha aprovat.',
          lead: 'Comparteix projectes amb l’equip. Tothom sap qui ha de corregir cada problema, per a quan i quina versió s’ha aprovat.',
          features: {
            0: {
              body: 'Comparteixes un enllaç amb els teus requisits. Cada subcontracta l’obre i comprova el seu fitxer al navegador, sense compte, abans d’enviar-te’l. En afegir un fitxer veus si compleix, per què no, i tens un informe amb la correcció, a punt per enviar. Els fitxers es pugen pel mateix enllaç.',
            },
            2: { body: 'Qui lliura no ocupa cap lloc i no paga mai. S’inclouen {s} persones del teu equip, amb invitacions i rols. Comprovar al navegador no té límit.' },
            3: {
              body: 'Cada lliurament, resultat i decisió, amb l’empremta del fitxer. Tot queda a l’historial del projecte. Un contracte de dades per al teu equip legal està disponible sota petició.',
            },
          },
          compare: {
            0: { plan: 'Un enllaç amb els teus requisits i per pujar-hi els fitxers' },
            5: { plan: 'Un registre amb empremtes de fitxer a l’historial del projecte' },
          },
        },
      },
    },
  },
  zh: {
    pricing: {
      price: { seats: '含 {n} 人，支持邀请和角色' },
      rows: {
        link: { project: '一个包含您要求的链接：分包商无需账户，发送前免费自查文件。文件通过同一链接上传。' },
        ids: { label: '您的要求，在收到的每个文件上检查' },
      },
    },
    page: {
      proInc: ['按项目和专业整理文件', '复用每位客户的要求', '在三维视图中比较版本并跟踪未解决的问题', '跨模型碰撞检测'],
      projectInc: ['包含 Pro 的全部功能，支持项目共享和权限管理', '通过链接接收文件，供应商免费提交', '分配任务并记录每次交付的审批人'],
      example: {
        steps: { pro: '打开项目历史记录。六扇门已经有了耐火等级，比较版本即可找到剩下的两扇门。', project: '第一次修改后，还有两扇门缺少数据。请建筑师在周五前补齐这两扇门的数据。收到新文件后复核变更并记录审批人。' },
      },
      comparison: {
        rows: [
          ['文件', '按项目整理模型、图纸和照片。', '共享文件夹并设置查看、编辑和审批权限。'],
          ['版本', '查看自上次交付以来的变化。', '找到已批准的版本并查看审批人。'],
          ['任务', '用列表、看板或日历安排审核。', '分配负责人并设置截止日期，汇总会议上待决定的事项。'],
          ['客户', '准备包含结果和变更的报告。', '选择在客户页面上显示的模型和项目进展。'],
        ],
      },
    },
    workspace: {
      h2: '管理您的项目',
      sub: '按项目整理模型、文档和审核记录。使用项目版协调团队交付。',
      items: {
        files: { 1: '添加文件后按类型、专业和状态自动归入文件夹，并保留每个版本。' },
        gate: { 1: '接收前按你的内部标准检查每个文件。' },
        roles: { 1: '按角色邀请成员，每个人看到和操作其工作所需的内容。' },
        pages: { 1: '用你的标志和配色为每个客户设计一个页面，并通过链接发布。' },
      },
    },
    detail: {
      plans: {
        pro: { lead: '在个人工作区集中管理模型、图纸和文档。查看自上次交付以来的变化和待解决的问题。' },
        project: {
          description: '与团队共享项目。每个人都能看到谁负责修改、何时到期，以及哪个版本已获批准。',
          lead: '与团队共享项目。每个人都能看到谁负责修改、何时到期，以及哪个版本已获批准。',
          features: {
            0: { body: '您分享一个包含要求的链接。每家分包商打开链接，无需账户，在浏览器中自查文件后再发给您。您添加文件时，能看到是否符合、不符合的原因，以及附修复说明、可直接发送的报告。文件通过同一链接上传。' },
            2: { body: '交付方不占席位，也从不付费。包含您团队的 {s} 人，支持邀请和角色。浏览器中的检查不限次数。' },
            3: { body: '每次交付、检查结果和决定，连同文件指纹。全部保留在项目历史中。可按需提供给法务团队的数据协议。' },
          },
          compare: {
            0: { plan: '一个包含您要求的链接，并通过它上传文件' },
            5: { plan: '项目历史中带文件指纹的记录' },
          },
        },
      },
    },
  },
  ja: {
    pricing: {
      price: { seats: '{n} 人分を含む（招待とロール付き）' },
      rows: {
        link: { project: 'あなたの要件を入れたリンク：協力会社は送る前に、アカウントなしで無料で自分のファイルをチェックできます。ファイルは同じリンクからアップロードします。' },
        ids: { label: 'あなたの要件を、受け取るすべてのファイルでチェック' },
      },
    },
    page: {
      proInc: ['案件と分野ごとにファイルを整理', '顧客ごとの要件を再利用', '3D で版を比較し、未解決の課題を追跡', 'モデル間の干渉チェック'],
      projectInc: ['Pro の全機能に加え、プロジェクト共有と権限管理', 'リンクでファイルを受領。協力会社は無料で提出可能', '作業を割り当て、納品ごとに承認者を記録'],
      example: {
        steps: { pro: '履歴を開くと 6 か所は入力済みです。版を比較して残りの 2 か所を特定します。', project: '最初の修正後も 2 か所が未入力です。残りの 2 か所を建築担当者に割り当て、期限を金曜日に設定します。修正版を確認し、承認者を記録します。' },
      },
      comparison: {
        rows: [
          ['ファイル', '案件ごとにモデル、図面、写真を整理します。', 'フォルダを共有し、閲覧、編集、承認の権限を設定します。'],
          ['バージョン', '前回の納品からの変更点を確認します。', '承認済みの版と承認者を確認します。'],
          ['タスク', 'リスト、ボード、カレンダーで確認作業を計画します。', '担当者と期限を設定し、会議で決める項目を整理します。'],
          ['顧客', '結果と変更点をまとめた報告書を作成します。', '顧客のページに載せるモデルや進捗を選択します。'],
        ],
      },
    },
    workspace: {
      h2: 'プロジェクトでの作業',
      sub: 'モデル、資料、レビューを案件ごとに整理。プロジェクトプランでチームの納品も管理できます。',
      items: {
        files: { 1: 'ファイルを追加すると種類・分野・ステータスごとに自動でフォルダへ整理され、すべての版が残ります。' },
        gate: { 1: '受け入れる前に、各ファイルを社内標準でチェックします。' },
        roles: { 1: 'ロールを付けて招待し、各メンバーは仕事に必要なものを見て操作します。' },
        pages: { 1: '顧客ごとに、ロゴとブランドカラー入りのページをデザインし、リンクで公開できます。' },
      },
    },
    detail: {
      plans: {
        pro: { lead: 'モデル、図面、資料をまとめる個人用の作業スペース。前回の納品からの変更点と未解決の課題がわかります。' },
        project: {
          description: 'プロジェクトを共有し、修正の担当者と期限、承認済みの版を全員で確認できます。',
          lead: 'プロジェクトを共有し、修正の担当者と期限、承認済みの版を全員で確認できます。',
          features: {
            0: { body: '要件を入れたリンクをひとつ共有します。協力会社はそれを開き、アカウントなしで、送る前にブラウザで自分のファイルをチェックします。あなたがファイルを追加すると、合否とその理由、修正内容を記した、そのまま送れるレポートが得られます。ファイルは同じリンクからアップロードします。' },
            2: { body: '納品する側は席を使わず、料金もかかりません。チームの {s} 人分が含まれます。招待とロールも使えます。ブラウザでのチェックに回数制限はありません。' },
            3: { body: 'すべての納品、チェック結果、判断を、ファイルのフィンガープリントとともに記録します。すべてプロジェクトの履歴に残ります。法務向けのデータ契約はご要望に応じて用意します。' },
          },
          compare: {
            0: { plan: '要件を入れたリンク（アップロードも同じリンクから）' },
            5: { plan: 'プロジェクト履歴にフィンガープリント付きの記録' },
          },
        },
      },
    },
  },
  th: {
    pricing: {
      price: { seats: 'รวม {n} คน พร้อมการเชิญและบทบาท' },
      rows: {
        link: { project: 'ลิงก์ที่มีข้อกำหนดของคุณ: ผู้รับเหมาช่วงตรวจไฟล์ของตนฟรีก่อนส่ง โดยไม่ต้องมีบัญชี แล้วอัปโหลดผ่านลิงก์เดียวกัน' },
        ids: { label: 'ข้อกำหนดของคุณ ตรวจทุกไฟล์ที่ได้รับ' },
      },
    },
    page: {
      proInc: [
        'จัดไฟล์ตามโครงการและสาขางาน',
        'ใช้ข้อกำหนดของลูกค้าแต่ละรายซ้ำได้',
        'เปรียบเทียบรุ่นในภาพ 3 มิติและติดตามปัญหาที่ยังค้างอยู่',
        'ตรวจการชนกันระหว่างโมเดล',
      ],
      projectInc: ['รวมทุกอย่างใน Pro พร้อมแชร์โครงการและกำหนดสิทธิ์', 'รับไฟล์ผ่านลิงก์ ผู้รับเหมาช่วงส่งได้ฟรี', 'มอบหมายงานและบันทึกว่าใครอนุมัติการส่งแต่ละครั้ง'],
      example: {
        steps: {
          pro: 'เปิดประวัติโครงการ ประตูหกบานมีข้อมูลแล้ว เปรียบเทียบรุ่นเพื่อหาอีกสองบานที่เหลือ',
          project: 'หลังแก้ครั้งแรกยังขาดข้อมูลอีกสองบาน มอบหมายให้สถาปนิกแก้ไขประตูสองบานภายในวันศุกร์ เมื่อได้รับไฟล์ใหม่ให้ตรวจการแก้ไขและบันทึกผู้อนุมัติ',
        },
      },
      comparison: {
        rows: [
          ['ไฟล์', 'จัดโมเดล แบบ และรูปภาพแยกตามโครงการ', 'แชร์โฟลเดอร์และกำหนดว่าใครดู แก้ไข หรืออนุมัติได้'],
          ['รุ่นของไฟล์', 'ดูว่ามีอะไรเปลี่ยนไปจากการส่งครั้งก่อน', 'ดูรุ่นที่อนุมัติแล้วพร้อมชื่อผู้อนุมัติ'],
          ['งาน', 'วางแผนการตรวจในรายการ บอร์ด หรือปฏิทิน', 'กำหนดผู้รับผิดชอบและวันครบกำหนด เตรียมเรื่องที่ต้องตัดสินใจในที่ประชุม'],
          ['ลูกค้า', 'ทำรายงานผลและรายการเปลี่ยนแปลง', 'เลือกโมเดลและความคืบหน้าที่จะแสดงบนหน้าของลูกค้า'],
        ],
      },
    },
    workspace: {
      h2: 'ทำงานกับโครงการของคุณ',
      sub: 'จัดโมเดล เอกสาร และงานตรวจตามโครงการ ใช้แผนโครงการเพื่อประสานงานส่งมอบของทีม',
      items: {
        files: { 1: 'เพิ่มไฟล์แล้วระบบจัดเข้าโฟลเดอร์ตามประเภท สาขา และสถานะให้เอง พร้อมเก็บทุกเวอร์ชัน' },
        gate: { 1: 'ตรวจแต่ละไฟล์ตามมาตรฐานของคุณก่อนรับ' },
        roles: { 1: 'เชิญคนพร้อมบทบาท ให้แต่ละคนเห็นและทำสิ่งที่งานของเขาต้องใช้' },
        pages: { 1: 'ออกแบบหน้าสำหรับลูกค้าแต่ละรายด้วยโลโก้และสีของคุณ แล้วเผยแพร่ผ่านลิงก์' },
      },
    },
    detail: {
      plans: {
        pro: { lead: 'เก็บโมเดล แบบ และเอกสารในพื้นที่ส่วนตัว ดูว่ามีอะไรเปลี่ยนไปจากการส่งครั้งก่อนและยังเหลืออะไรต้องแก้ไข' },
        project: {
          description: 'แชร์โครงการให้ทุกคนเห็นว่าใครต้องแก้ไขอะไร ภายในวันไหน และไฟล์รุ่นใดได้รับอนุมัติแล้ว',
          lead: 'แชร์โครงการให้ทุกคนเห็นว่าใครต้องแก้ไขอะไร ภายในวันไหน และไฟล์รุ่นใดได้รับอนุมัติแล้ว',
          features: {
            0: {
              body: 'คุณแชร์ลิงก์เดียวที่มีข้อกำหนดของคุณ ผู้รับเหมาช่วงแต่ละรายเปิดลิงก์และตรวจไฟล์ของตนในเบราว์เซอร์ก่อนส่งให้คุณ โดยไม่ต้องมีบัญชี เมื่อคุณเพิ่มไฟล์ คุณเห็นว่าผ่านหรือไม่ เพราะอะไร พร้อมรายงานวิธีแก้ที่ส่งต่อได้ทันที ไฟล์อัปโหลดผ่านลิงก์เดียวกัน',
            },
            2: { body: 'ผู้ส่งมอบไม่ใช้ที่นั่งและไม่ต้องจ่ายเลย รวม {s} คนในทีมของคุณ พร้อมการเชิญและบทบาท การตรวจในเบราว์เซอร์ไม่จำกัดจำนวน' },
            3: { body: 'ทุกการส่งมอบ ผลการตรวจ และการตัดสินใจ พร้อมลายนิ้วมือของไฟล์ ทั้งหมดอยู่ในประวัติของโครงการ มีสัญญาข้อมูลสำหรับฝ่ายกฎหมายตามคำขอ' },
          },
          compare: {
            0: { plan: 'ลิงก์ที่มีข้อกำหนดของคุณ และใช้อัปโหลดไฟล์' },
            5: { plan: 'บันทึกพร้อมลายนิ้วมือของไฟล์ในประวัติของโครงการ' },
          },
        },
      },
    },
  },
}
