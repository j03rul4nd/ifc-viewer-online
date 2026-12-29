import { describe, expect, it } from 'vitest'
import { noExtras } from '../../../lib/workspace/work/extra'
import { newIssue } from '../../../lib/workspace/issues/model'
import { createWork, type WorkItem } from '../../../lib/workspace/work/model'
import { entriesOf } from '../../../lib/workspace/work/work-all'
import { workAnswer, workAsked } from './work-asked'

const NOW = new Date(2026, 11, 28, 9), T = '2026-12-28', people = [{ id: 'm1', name: 'Clara Vidal' }, { id: 'Jens Wolf', name: 'Jens Wolf' }, { id: 'Luis', name: 'Luis' }], at = (lang: string, q: string) => workAsked(q, lang, people, NOW)

describe('what is asked of the work', () => {
  it.each([
    ['de', 'Aufgabe 25', { n: 25 }], ['es', 'tarea 25', { n: 25 }], ['es', 'incidencia nº 4', { n: 4 }], ['en', 'task #25', { n: 25 }], ['ja', 'タスク25', { n: 25 }], ['zh', '任务 25', { n: 25 }],
    ['de', 'Was ist morgen fällig?', { due: '2026-12-29' }], ['es', '¿Qué vence mañana?', { due: '2026-12-29' }], ['ca', 'què venç demà', { due: '2026-12-29' }], ['fr', 'qu’est-ce qui est à rendre demain', { due: '2026-12-29' }], ['it', 'cosa scade domani', { due: '2026-12-29' }], ['pt', 'o que vence amanhã', { due: '2026-12-29' }], ['en', 'what is due tomorrow', { due: '2026-12-29' }], ['ja', '明日が期限のタスク', { due: '2026-12-29' }], ['zh', '明天到期的任务', { due: '2026-12-29' }], ['th', 'งานที่ครบกำหนดพรุ่งนี้', { due: '2026-12-29' }],
    ['de', 'Was hat Jens zu tun?', { who: 'Jens Wolf' }], ['es', '¿Qué tiene que hacer Luis?', { who: 'Luis' }], ['en', 'what does Luis have to do', { who: 'Luis' }], ['fr', 'que doit faire Luis', { who: 'Luis' }], ['it', 'cosa deve fare Luis', { who: 'Luis' }],
    ['es', 'qué tengo que hacer hoy', { who: 'm1', due: T }], ['en', 'what do I have to do today', { who: 'm1', due: T }], ['es', 'tareas atrasadas', { late: true }], ['de', 'was ist überfällig', { late: true }], ['es', 'tareas atrasadas de Luis', { who: 'Luis', late: true }],
  ])('%s: %s', (lang, q, said) => { expect(at(lang, q)).toEqual(said) })
  it.each([['es', 'Luis'], ['es', 'tarea'], ['es', 'crear una tarea'], ['es', 'muro 25'], ['es', 'horas de Luis'], ['en', 'task for the wall tomorrow'], ['de', 'Aufgabe löschen'], ['es', 'quién es Luis'], ['en', 'work'], ['es', 'cómo hago una tarea'], ['es', 'mañana'], ['es', 'planos de la tarea 25 del muro']])('%s: "%s" is another thing', (lang, q) => { expect(at(lang, q)).toBeNull() })
  it('the answer is the work itself, with what is done only by its number', () => {
    let work: WorkItem[] = []; for (const [k, title, who, due] of [[1, 'Doors', 'Luis', '2026-12-29'], [2, 'Stairs', 'Luis', '2026-12-20'], [3, 'Roof', 'm1', '2026-12-29']] as const) [work] = createWork(work, { title, author: 'm1', assignees: [who], due }, `2026-12-01T10:00:00.00${k}Z`)
    work = work.map((i) => (i.title === 'Roof' ? { ...i, state: 'done' } : i))
    const l = entriesOf({ work, issues: [newIssue({ title: 'Crack', assignee: 'Luis', due: '2026-12-29' }, 1, 'Ana')!], projects: [], extras: noExtras(), me: 'Clara Vidal' }), name = (id: string): string => (id === 'm1' ? 'Clara Vidal' : id), say = (a: Parameters<typeof workAnswer>[0]) => workAnswer(a, l, 'es', T, name)
    expect(say({ due: '2026-12-29' }).items.map((i) => i.label).sort()).toEqual(['Crack', 'Doors']); expect(say({ who: 'Luis', late: true }).items.map((i) => i.label)).toEqual(['Stairs'])
    expect(say({ who: 'Luis' })).toMatchObject({ title: 'Luis', items: [{ label: 'Stairs' }, {}, {}] }); expect(say({ n: 3 }).items[0]).toMatchObject({ label: 'Roof', hint: expect.stringContaining('Tarea 3') })
    expect(say({ n: 99 }).items.map((i) => i.label)).toEqual(['Nada tiene el número 99']); expect(say({ who: 'm1' }).items).toMatchObject([{ label: 'No queda nada', target: { path: 'work?view=list&mine=1' } }])
  })
  it('what is of an option that does not count goes after the rest, and says it', () => {
    const [one] = entriesOf({ work: createWork([], { title: 'Doors', author: 'm1', assignees: ['Luis'], due: '2026-12-20' }, '2026-12-01T10:00:00.000Z')[0], issues: [], projects: [], extras: noExtras(), me: 'Clara Vidal' })
    const l = workAnswer({ who: 'Luis', late: true }, [{ ...one, key: 'b', title: 'Wall of B', due: '2026-12-10', aside: 'A~oB' }, one], 'es', T, (id) => id).items
    expect(l.map((i) => [i.label, i.hint!.includes('De opciones que no cuentan')])).toEqual([['Doors', false], ['Wall of B', true]])
  })
})
