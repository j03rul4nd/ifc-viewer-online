import { describe, expect, it } from 'vitest'
import { change, joinCells, loadCells, readCells, THEIRS_KEY, undoOf } from './store'
import { alike, guess, readWord, wordsOf } from './my-words'
import { TERMS, type Words } from './terms'
import { NOT_TOUCHED, READ, WORDS } from './truth'
import { say, turner } from './turn'
import { own, setTurn } from './words'

const words: Words = Object.fromEntries(Object.entries(WORDS).map(([id, r]) => [id, Object.fromEntries(Object.entries(r).map(([l, [one, more, g]]) => [l, { one, more, g }]))]))
const mem = (): Storage => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage }

describe('the words of the invented company', () => {
  it.each(READ)('%s: %s', (lang, key, ours, theirs) => expect(say(words, lang, key, ours)).toBe(theirs))
  // Kinds of fault that were found by reading our own sentences one by one.
  it.each([
    ['es', 'The issue has changed', 'Las incidencias han cambiado', 'Los defectos han cambiado'],
    ['es', 'The model: all that is in the project is new', 'Es nuevo todo lo que hay en el proyecto', 'Es nuevo todo lo que hay en la obra'],
    ['es', 'Photos and drawings', 'Planos y fotos', 'Láminas e imágenes'],
    ['es', 'Tasks and issues', 'Tareas e incidencias', 'Encargos y defectos'],
    ['es', 'None of its elements', 'Ninguna de sus piezas', 'Ninguno de sus componentes'],
    ['es', 'Open the project', 'Ábrelo: el proyecto', 'Ábrela: la obra'],
    ['fr', 'Where the photos were taken', 'Les photos partent avec le lieu où elles ont été prises', 'Les clichés partent avec le lieu où ils ont été pris'],
    ['fr', 'The new version and the other', 'La nouvelle version', 'Le nouvel indice'],
    ['fr', 'The next version', 'Ce que dit la version suivante d’elle-même', 'Ce que dit l’indice suivant de lui-même'],
    ['de', 'This is the same version', 'Es ist in derselben Version', 'Es ist in demselben Stand'],
    ['de', 'The photos of this element', 'Die Fotos dieses Bauteils', 'Die Bilder dieses Teils'],
    ['de', 'For your client', 'Für Ihren Kunden', 'Für Ihren Bauherrn'],
    ['de', 'There is no issue', 'Es gibt kein Issue', 'Es gibt keinen Mangel'],
  ])('%s: %s', (lang, key, ours, theirs) => expect(say(words, lang, key, ours)).toBe(theirs))
  it('agrees in Catalan, Italian and Portuguese, and says a or an', () => {
    const w: Words = { issue: { ca: { one: 'defecte', more: 'defectes', g: 'm' }, it: { one: 'osservazione', more: 'osservazioni', g: 'f' }, pt: { one: 'defeito', more: 'defeitos', g: 'm' }, en: { one: 'snag', more: 'snags', g: '' } }, project: { it: { one: 'opera', more: 'opere', g: 'f' }, ca: { one: 'obra', more: 'obres', g: 'f' }, pt: { one: 'obra', more: 'obras', g: 'f' }, en: { one: 'job', more: 'jobs', g: '' } } }
    expect(say(w, 'ca', 'The open issues of the project', 'Les incidències obertes del projecte')).toBe('Els defectes oberts de l’obra')
    expect(say(w, 'it', 'The open issues of the project', 'I problemi aperti del progetto')).toBe('Le osservazioni aperte dell’opera')
    expect(say(w, 'it', 'No issue', 'Nessun problema')).toBe('Nessun’osservazione')
    expect(say(w, 'pt', 'The open issues of the project', 'As ocorrências abertas do projeto')).toBe('Os defeitos abertos da obra')
    expect(say(w, 'en', 'Open an issue in the project', 'Open an issue in the project')).toBe('Open a snag in the job')
  })
  it('plain languages change the word and nothing inside another', () => {
    const w: Words = { version: { ja: { one: '改訂', more: '改訂', g: '' } }, task: { th: { one: 'รายการ', more: 'รายการ', g: '' } } }
    expect(say(w, 'ja', 'Version', '版')).toBe('改訂')
    expect(say(w, 'ja', 'The edition of the version', '出版')).toBe('出版')
    expect(say(w, 'th', 'The report of the task', 'รายงาน')).toBe('รายงาน')
  })
  it('never touches what people wrote, nor a word that means another thing', () => {
    setTurn(turner(words))
    expect(own('es', 'Issue: {{title}}', 'Incidencia: {{title}}').replace('{{title}}', NOT_TOUCHED)).toBe(`Defecto: ${NOT_TOUCHED}`)
    expect(own('fr', 'Something went wrong', 'Il y a eu un problème')).toBe('Il y a eu un problème')
    setTurn(null)
    expect(own('es', 'Issue', 'Incidencia')).toBe('Incidencia')
  })
  it('a hard word of 40 letters, an acronym and one from right to left stay as they were written', () => {
    const w: Words = { issue: { es: { one: 'RFI', more: 'RFI', g: 'm' } }, project: { es: { one: 'مشروع', more: 'مشاريع', g: 'm' } } }
    expect(say(w, 'es', 'New issue', 'Nueva incidencia')).toBe('Nuevo RFI')
    expect(say(w, 'es', 'The project', 'El proyecto')).toBe('El مشروع')
  })
})

describe('what they wrote is kept', () => {
  it('goes back to ours, and undo brings it again', () => {
    const s = mem(); change({ 'word/issue/es': { one: 'defecto', more: 'defectos', g: 'm' } }, THEIRS_KEY, s, 1)
    const had = loadCells(THEIRS_KEY, s); expect(wordsOf(had).issue?.es?.one).toBe('defecto')
    change({ 'word/issue/es': null }, THEIRS_KEY, s, 2); expect(wordsOf(loadCells(THEIRS_KEY, s))).toEqual({})
    change(undoOf(had, { 'word/issue/es': null }), THEIRS_KEY, s, 3); expect(wordsOf(loadCells(THEIRS_KEY, s)).issue?.es?.more).toBe('defectos')
  })
  it('two copies join the same in any order, and a clock behind does not lose the last thing done', () => {
    const a = { x: ['a', 2], y: ['b', 1] } as const, b = { x: ['c', 1], z: ['d', 5] } as const
    expect(joinCells(a, b)).toEqual(joinCells(b, a)); expect(joinCells(a, b).x).toEqual(['a', 2])
    const s = mem(); change({ k: 1 }, THEIRS_KEY, s, 100); change({ k: 2 }, THEIRS_KEY, s, 50); expect(loadCells(THEIRS_KEY, s).k![0]).toBe(2)
  })
  it('does not break with what is not ours, and says when it does not fit', () => {
    expect(readCells({ cells: { a: 1, b: ['x'], c: ['y', 3], d: ['z'.repeat(5000), 1] } })).toEqual({ c: ['y', 3] })
    const s = mem(); s.setItem(THEIRS_KEY, '{oh'); expect(loadCells(THEIRS_KEY, s)).toEqual({})
    const full = { getItem: () => null, setItem: () => { throw new Error('full') } } as unknown as Storage
    expect(change({ a: 1 }, THEIRS_KEY, full)).toBe(false)
    expect(readWord({ one: ' a\nb\u202e ', more: '' }, 'es')).toEqual({ one: 'a b', more: 'a b', g: '' })
  })
  it('two things called the same are said', () => expect(alike({}, 'es', 'issue', 'Tarea')).toBe('task'))
})

describe('the plural and the gender that we guess', () => {
  it.each([
    ['es', 'defecto', 'defectos', 'm'], ['es', 'revisión', 'revisiones', 'f'], ['es', 'punto de revisión', 'puntos de revisión', 'm'], ['es', 'resumen', 'resúmenes', 'm'], ['es', 'propiedad', 'propiedades', 'f'],
    ['ca', 'revisió', 'revisions', 'f'], ['ca', 'obra', 'obres', 'f'], ['fr', 'réserve', 'réserves', 'f'], ['fr', 'plateau', 'plateaux', 'm'], ['it', 'osservazione', 'osservazioni', 'f'],
    ['pt', 'revisão', 'revisões', 'f'], ['de', 'Zeichnung', 'Zeichnungen', 'f'], ['en', 'delivery', 'deliveries', ''],
    ['es', 'requisito técnico con un nombre largo', 'requisitos técnicos con un nombre largo', 'm'], ['fr', 'point bloquant du chantier', 'points bloquants du chantier', 'm'],
  ])('%s: %s', (lang, one, more, g) => expect(guess(lang, one)).toEqual({ more, g }))
  it('every word of ours has its forms in the ten languages', () => { for (const t of TERMS) for (const l of ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']) expect(t.said[l]?.[0]?.[0], `${t.id} ${l}`).toBeTruthy() })
})
