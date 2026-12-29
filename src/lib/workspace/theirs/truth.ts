// ─── The invented company ────────────────────────────────────────────────────
// Written before the code that has to pass it (docs/YOURS.md, second part). Only
// for tests. Its words are chosen to be hard: most have another gender than ours,
// some begin with a vowel where ours does not, and some have two parts.

export type G = 'm' | 'f' | 'n'
/** One, several, gender. */
export type Said = readonly [string, string, G]
export const COMPANY = 'Ondavira Ingeniería'

export const WORDS: Record<string, Record<'es' | 'fr' | 'de', Said>> = {
  issue: { es: ['defecto', 'defectos', 'm'], fr: ['réserve', 'réserves', 'f'], de: ['Mangel', 'Mängel', 'm'] },
  task: { es: ['encargo', 'encargos', 'm'], fr: ['action', 'actions', 'f'], de: ['Auftrag', 'Aufträge', 'm'] },
  project: { es: ['obra', 'obras', 'f'], fr: ['opération', 'opérations', 'f'], de: ['Baustelle', 'Baustellen', 'f'] },
  version: { es: ['revisión', 'revisiones', 'f'], fr: ['indice', 'indices', 'm'], de: ['Stand', 'Stände', 'm'] },
  delivery: { es: ['envío', 'envíos', 'm'], fr: ['envoi', 'envois', 'm'], de: ['Abgabe', 'Abgaben', 'f'] },
  model: { es: ['maqueta', 'maquetas', 'f'], fr: ['jumeau', 'jumeaux', 'm'], de: ['Fachmodell', 'Fachmodelle', 'n'] },
  photo: { es: ['imagen', 'imágenes', 'f'], fr: ['cliché', 'clichés', 'm'], de: ['Bild', 'Bilder', 'n'] },
  drawing: { es: ['lámina', 'láminas', 'f'], fr: ['planche', 'planches', 'f'], de: ['Blatt', 'Blätter', 'n'] },
  level: { es: ['altura', 'alturas', 'f'], fr: ['plateau', 'plateaux', 'm'], de: ['Etage', 'Etagen', 'f'] },
  element: { es: ['componente', 'componentes', 'm'], fr: ['ouvrage', 'ouvrages', 'm'], de: ['Teil', 'Teile', 'n'] },
  discipline: { es: ['gremio', 'gremios', 'm'], fr: ['lot', 'lots', 'm'], de: ['Fach', 'Fächer', 'n'] },
  clash: { es: ['interferencia', 'interferencias', 'f'], fr: ['interférence', 'interférences', 'f'], de: ['Konflikt', 'Konflikte', 'm'] },
  rule: { es: ['criterio', 'criterios', 'm'], fr: ['exigence', 'exigences', 'f'], de: ['Vorgabe', 'Vorgaben', 'f'] },
  visit: { es: ['inspección', 'inspecciones', 'f'], fr: ['tournée', 'tournées', 'f'], de: ['Rundgang', 'Rundgänge', 'm'] },
  minutes: { es: ['resumen', 'resúmenes', 'm'], fr: ['procès-verbal', 'procès-verbaux', 'm'], de: ['Niederschrift', 'Niederschriften', 'f'] },
  report: { es: ['memoria', 'memorias', 'f'], fr: ['dossier', 'dossiers', 'm'], de: ['Dossier', 'Dossiers', 'n'] },
  client: { es: ['propiedad', 'propiedades', 'f'], fr: ['maître d’ouvrage', 'maîtres d’ouvrage', 'm'], de: ['Bauherr', 'Bauherren', 'm'] },
  option: { es: ['alternativa', 'alternativas', 'f'], fr: ['variante', 'variantes', 'f'], de: ['Variante', 'Varianten', 'f'] },
  document: { es: ['escrito', 'escritos', 'm'], fr: ['pièce écrite', 'pièces écrites', 'f'], de: ['Schriftstück', 'Schriftstücke', 'n'] },
  meeting: { es: ['sesión', 'sesiones', 'f'], fr: ['séance', 'séances', 'f'], de: ['Sitzung', 'Sitzungen', 'f'] },
}

/** Their steps, each over one of our columns. */
export const STEPS = [
  { name: 'Por hacer', of: 'todo' }, { name: 'En obra', of: 'doing' }, { name: 'Esperando a la DF', of: 'doing' }, { name: 'Revisado', of: 'review' }, { name: 'Cerrado', of: 'done' },
] as const

/** Their eight fields. */
export const FIELDS = [
  { name: 'Coste estimado', kind: 'number', unit: '€', on: ['problem'] },
  { name: 'Causa', kind: 'list', list: ['Proyecto', 'Ejecución', 'Material', 'Uso'], on: ['problem'] },
  { name: 'Avisado', kind: 'yes', on: ['problem', 'task'] },
  { name: 'Fecha de compromiso', kind: 'day', on: ['task'] },
  { name: 'Empresa', kind: 'company', on: ['problem', 'task'] },
  { name: 'Código interno', kind: 'text', on: ['document'] },
  { name: 'Expediente', kind: 'text', on: ['project'] },
  { name: 'Responsable en obra', kind: 'person', on: ['project'] },
] as const

/** Sentences of ours (key, language) and how that company has to read them. Written by hand. */
export const READ: ReadonlyArray<readonly [lang: string, key: string, ours: string, theirs: string]> = [
  ['es', 'Issues', 'Incidencias', 'Defectos'],
  ['es', 'New issue', 'Nueva incidencia', 'Nuevo defecto'],
  ['es', '{{n}} open issues', '{{n}} incidencias abiertas', '{{n}} defectos abiertos'],
  ['es', 'All the issues of the project', 'Todas las incidencias del proyecto', 'Todos los defectos de la obra'],
  ['es', 'The issue is closed', 'La incidencia está cerrada', 'El defecto está cerrado'],
  ['es', 'No issue in this version', 'Ninguna incidencia en esta versión', 'Ningún defecto en esta revisión'],
  ['es', 'Go to the model', 'Ir al modelo', 'Ir a la maqueta'],
  ['es', 'The minutes of the meeting', 'El acta de la reunión', 'El resumen de la sesión'],
  ['fr', 'New issue', 'Nouveau problème', 'Nouvelle réserve'],
  ['fr', 'The version of the project', 'La version du projet', 'L’indice de l’opération'],
  ['fr', 'This version', 'Cette version', 'Cet indice'],
  ['fr', '{{n}} open issues', '{{n}} problèmes ouverts', '{{n}} réserves ouvertes'],
  ['fr', 'No rule', 'Aucune règle', 'Aucune exigence'],
  ['es', 'These projects are only in this browser: from another computer you will not see them.', 'Estos proyectos están solo en este navegador: desde otro ordenador no los verás.', 'Estas obras están solo en este navegador: desde otro ordenador no las verás.'],
  ['es', 'The whole model has moved', 'Todo el modelo se ha movido', 'Toda la maqueta se ha movido'],
  // The noun is left out, and everything agrees with it.
  ['es', 'It stays open until {{from}} closes it.', 'Sigue abierta hasta que {{from}} la cierre.', 'Sigue abierto hasta que {{from}} lo cierre.'],
  ['es', 'Closed: {{n}}', 'Cerradas: {{n}}', 'Cerrados: {{n}}'],
  ['fr', 'Closed: {{n}}', 'Clos : {{n}}', 'Closes : {{n}}'],
  ['fr', 'One of the two models could not be read.', 'L’une des deux maquettes n’a pas pu être lue.', 'L’un des deux jumeaux n’a pas pu être lu.'],
  ['de', '{{n}} open issues', '{{n}} offene Issues', '{{n}} offene Mängel'],
  ['de', 'In the project', 'Im Projekt', 'In der Baustelle'],
  ['de', 'With {{n}} issues', 'Mit {{n}} Issues', 'Mit {{n}} Mängeln'],
  ['de', 'This version', 'Diese Version', 'Dieser Stand'],
]
/** What people wrote is never touched. */
export const NOT_TOUCHED = 'Incidencia en el proyecto de la versión'
