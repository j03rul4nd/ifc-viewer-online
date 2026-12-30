// @vitest-environment jsdom
// "It is not mine", and it goes to somebody else: who does not know until a
// person copies their message. And what the page of sending has as its button.
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, it, vi } from 'vitest'
import { newIssue, patchIssue, type Issue } from '../../../../../lib/workspace/issues/model'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { emptyModel } from '../../../../../lib/workspace/round/elements'
import type { Round } from '../../../../../lib/workspace/round/types'
import { took } from '../../../../../lib/workspace/round-send/copied'
import { openWorkspace } from '../../MyChecklist'
import Talk from './Talk'

let list: Issue[] = []
vi.mock('react-i18next', async (o) => ({ ...(await o<object>()), useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'es' } }) }))
vi.mock('../../../../../lib/workspace/issues/store', async (o) => ({ ...(await o<object>()), useIssues: () => list, issuesBlocked: () => false }))
vi.mock('../../../../../lib/workspace/decide/useUndecided', () => ({ useUndecided: ({ round }: { round: Round }) => ({ round, has: () => false }) }))
vi.mock('../../../../../lib/workspace/round-send/gather', () => ({ gather: async () => ({ models: new Map(), asks: new Map() }) }))
let left = 0
vi.mock('./ClientMinutes', async () => { const { useEffect } = await import('react'); return { default: ({ onLeft }: { onLeft: (n: number) => void }) => { useEffect(() => onLeft(left), [onLeft]); return null } } })
vi.mock('../../MyChecklist', () => ({ openWorkspace: vi.fn() }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const d = { id: 'v2', label: 'v2', at: '2026-12-01T10:00:00.000Z', fileName: 'a.ifc', byRule: {}, total: 0 } as unknown as Delivery
const project = { id: 'p', name: 'Casa', client: '', discipline: 'Arquitectura', deliveries: [d] } as unknown as Project
const round = (items: unknown[] = []): Round => ({ v: 1, id: 'v2', projectId: 'p', fromId: null, stream: '', at: d.at, items, counts: { new: items.length, same: 0, fixed: 0, gone: 0, unknown: 0 }, model: emptyModel('first'), proposals: [], quantities: null, timings: { total: 0 } }) as unknown as Round
const marta: Issue = { ...newIssue({ title: 'El muro cruza la zapata', assignee: 'Marta', projectId: 'p' }, 3, 'Joel', '2026-12-02T10:00:00.000Z')!, said: [{ id: 's', at: '2026-12-03T10:00:00.000Z', by: 'Marta', what: 'not-mine', note: 'Las zapatas son de estructuras', label: 'v2', deliveryId: 'v2' }] }
const diego = patchIssue(marta, { assignee: 'Diego' }, 'Joel', '2026-12-04T10:00:00.000Z')
beforeEach(() => { HTMLElement.prototype.scrollIntoView = vi.fn(); vi.mocked(openWorkspace).mockClear(); document.body.innerHTML = '<div id="r"></div>' })
const show = async (x: ReactNode) => { const root = createRoot(document.getElementById('r')!); await act(async () => { root.render(x) }); await act(async () => { await new Promise((r) => setTimeout(r, 30)) }); return () => act(async () => root.unmount()) }
const main = (): string[] => [...document.querySelectorAll('button')].filter((b) => /bg-\[var\(--accent\)\]/.test(b.className)).map((b) => b.textContent!)

it('the page of sending: his message says who had it, the button is the one that copies, and with nothing to hand out that part is not there', async () => {
  const { default: SendPage } = await import('./SendPage')
  list = [diego]
  let shut = await show(<SendPage round={round()} project={project} d={d} />)
  expect(document.querySelector('h1')!.textContent).toBe('Enviar Arquitectura · v2'); expect(document.body.textContent).not.toContain('Problemas nuevos')
  expect(document.querySelector('textarea')!.value).toMatch(/· El muro cruza la zapata\n {2}Marta: No es mío\. Las zapatas son de estructuras/)
  expect(main()).toEqual(['Copiar mensaje']); await shut()
  const item = { id: 'i', state: 'new', rule: 'RULE_EMPTY_NAME', severity: 'warning', el: { g: 'g', n: '', c: 'IfcWall' }, m: '' }
  shut = await show(<SendPage round={round([item])} project={project} d={d} />); expect(document.body.textContent).toContain('Problemas nuevos'); expect(main()).toEqual(['Copiar mensaje']); await shut()
  // With nobody to write to, the first thing is to hand them out.
  list = []; shut = await show(<SendPage round={round([item])} project={project} d={d} />); expect(main()).toEqual(['Crear 1 incidencia']); await shut()
  // The review comes first: what hands out without looking waits closed.
  left = 3; shut = await show(<SendPage round={round([item])} project={project} d={d} />); expect(main()).toEqual(['Seguir con la revisión']); expect(document.body.textContent).toContain('Quedan 3 cosas de los modelos por decidir'); expect(document.querySelector('details')!.open).toBe(false); await shut(); left = 0
})
it('asked for from an issue, only the message of its person; the rest is one press away', async () => {
  const { default: SendPage } = await import('./SendPage'), { personKey } = await import('../../../../../lib/workspace/round-send/send')
  list = [diego, { ...marta, guid: 'other', n: 4 }]; left = 3; history.replaceState(null, '', `/?to=${encodeURIComponent(personKey('Diego'))}`)
  const shut = await show(<SendPage round={round()} project={project} d={d} />), heads = (): string[] => [...document.querySelectorAll('[data-person]')].map((x) => (x as HTMLElement).dataset.person!)
  expect(document.querySelector('h1')!.textContent).toBe('Mensaje para Diego'); expect(heads()).toEqual(['Diego']); expect(main()).toEqual(['Copiar mensaje']); expect(document.body.textContent).not.toContain('por decidir')
  await act(async () => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Los mensajes de todos')!.click())
  expect(document.querySelector('h1')!.textContent).toBe('Enviar Arquitectura · v2'); expect(heads().sort()).toEqual(['Diego', 'Marta']); expect(document.body.textContent).toContain('Quedan 3 cosas de los modelos por decidir'); expect(location.search).toBe('')
  await shut(); left = 0
})
it('Diego does not know yet: it says so, and goes to his message; once it is copied, no more', async () => {
  const left = vi.fn(), talk = <Talk issue={diego} issues={[diego]} project={project} me="Joel" onReply={async () => true} onGive={() => {}} onLeave={left} />
  let shut = await show(talk)
  expect(document.body.textContent).toContain('Ahora está a nombre de Diego, que todavía no lo sabe.')
  const go = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Ir al mensaje de Diego')!
  await act(async () => go.click())
  expect([main(), left.mock.calls.length, vi.mocked(openWorkspace).mock.calls]).toEqual([['Ir al mensaje de Diego'], 1, [['projects/p/round/v2/send?to=diego']]])
  await shut(); took('v2', 'Diego', 'message', '2026-12-04T11:00:00.000Z'); shut = await show(talk)
  expect(document.body.textContent).not.toContain('todavía no lo sabe'); await shut()
})
