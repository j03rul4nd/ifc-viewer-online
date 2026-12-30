// "Guille sends the plan": the name with which a line begins may be who does it,
// or not. It is offered, in the ten languages, and never put.
import { describe, expect, it } from 'vitest'
import { understand } from './understand'

const people = [{ id: 'u1', initials: 'GP', name: 'Guille Prats' }, { id: 'u2', initials: 'IR', name: 'Inma Roca' }, { id: 'u3', initials: '佐', name: '佐藤健' }]
const read = (line: string, locale: string): [string, string[], string[]] => { const u = understand(line, { people, projects: [], locale, now: new Date('2026-12-27T10:00:00') }), who = (l: typeof u.parts): string[] => l.flatMap((p) => (p.kind === 'who' ? [p.who] : [])); return [u.title, who(u.parts), who(u.asks)] }
const LINES: Array<[string, string]> = [
  ['es', 'Guille manda el plano de la planta baja a la obra'], ['es', 'Guille tiene que mandar el plano'], ['es', 'Que Guille mande el plano'], ['es', 'Guille Prats manda el plano'], ['en', 'Guille sends the ground floor plan to the site'], ['en', 'Guille to send the plan'],
  ['ca', 'Guille envia el plànol a l’obra'], ['ca', 'En Guille envia el plànol'], ['fr', 'Guille envoie le plan au chantier'], ['de', 'Guille schickt den Plan auf die Baustelle'], ['it', 'Guille manda la pianta al cantiere'],
  ['pt', 'Guille envia a planta para a obra'], ['pt', 'O Guille envia a planta'], ['ja', 'Guilleが図面を送る'], ['ja', '佐藤健が図面を送る'], ['zh', 'Guille把图纸发到工地'], ['zh', 'Guille 发图纸'], ['th', 'Guille ส่งแบบไปที่ไซต์งาน'], ['th', 'Guilleส่งแบบไปที่ไซต์งาน'],
]
describe('a name at the beginning', () => {
  it.each(LINES)('%s: %s', (locale, line) => { const [title, put, asks] = read(line, locale); expect(put).toEqual([]); expect(asks).toEqual([line.startsWith('佐藤') ? 'u3' : 'u1']); expect(title).toBe(line) })
})
