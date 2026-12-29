import { expect, it, vi } from 'vitest'
import { ME, type Entry } from '../../../../lib/workspace/work/work-all'
import { hoursT } from '../../hours/strings'
import { allT } from './strings'
import { teamText } from './summary'

const at = vi.hoisted(() => ({ lang: 'en' }))
vi.mock('../../i18n', async (real) => ({ ...(await real<object>()), wsLocale: () => at.lang }))

const e = (title: string, due: string, who: string[], project = '', hours = 0, col = 'todo'): Entry => ({ title, key: title, due, who, project, hours, col }) as unknown as Entry
const text = (l: Entry[], lang: string, more: string[] = []): string => { at.lang = lang; return teamText(l, { a: (t, v) => allT(lang, t, v), h: (t, v) => hoursT(lang, t, v), lang, today: '2026-12-27', who: [{ id: ME, name: 'Julia', more: [] }, { id: 'Luis', name: 'Luis', more }] }).join('\n') }
it('says each project with its last day and each person with what they have, what is late first', () => {
  const l = [e('Planos', '2027-01-08', ['Luis'], 'Casa', 8), e('Gruista', '2026-12-26', ['Luis'], '', 0.5), e('Hecha', '2026-12-20', ['Luis'], 'Casa', 1, 'done'), e('Medir', '', [ME], 'Escuela')]
  expect(text(l, 'es', ['1 espera tu respuesta'])).toBe(['Casa: 1 abierta. Última fecha apuntada: viernes, 8 de enero.', 'Escuela: 1 abierta. Sin ninguna fecha apuntada.', '', 'Julia: 1 abierta', '- Medir (Escuela)', '', 'Luis: 2 abiertas, 1 va tarde, 8,5 h previstas, 1 espera tu respuesta', '- Gruista: sábado, 26 de diciembre, va tarde', '- Planos (Casa): viernes, 8 de enero'].join('\n'))
  expect(text(l, 'de')).toContain('Luis: 2 offen, 1 überfällig, 8,5 h geplant')
})
it('of a thing of two people, whose hours they are is not said; and a long list says how many more', () => {
  expect(text([e('Juntos', '2027-01-08', [ME, 'Luis'], '', 4)], 'es')).not.toContain('previstas')
  expect(text(Array.from({ length: 9 }, (_, k) => e(`T${k}`, '', ['Luis'])), 'es')).toContain('- y 3 más')
})
