// @vitest-environment jsdom
// An issue that somebody wrote by hand is told by no version: who has to look is
// said, before keeping the answer and after.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { newIssue, type Issue } from '../../../../../lib/workspace/issues/model'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { writeCode } from '../../../../../lib/workspace/round-send/answer-code'
import { issueMark, mark } from '../../../../../lib/workspace/round-send/mark'

let list: Issue[] = []
vi.mock('react-i18next', async (o) => ({ ...(await o<object>()), useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'es' } }) }))
vi.mock('../../../../../lib/workspace/issues/store', async (o) => ({ ...(await o<object>()), useIssues: () => list, changeIssues: async (f: (l: Issue[]) => { issues: Issue[] }) => { list = f(list).issues; return true } }))
const d = { id: 'v2', label: 'v2', at: '2026-12-01T10:00:00.000Z', fileName: 'a.ifc', byRule: {}, total: 0 } as unknown as Delivery
const project = { id: 'p', name: 'Casa', client: '', deliveries: [d] } as unknown as Project
vi.mock('../../../../../lib/workspace/projects/store', async (o) => ({ ...(await o<object>()), loadProjects: () => [project] }))
const { default: PasteAnswer } = await import('./PasteAnswer')
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const found = newIssue({ title: 'Muro sin nombre', assignee: 'Marta', projectId: 'p', elements: [{ g: 'x' }], origin: { deliveryId: 'v2', label: 'v2', rule: 'R', checkKey: 'k' } }, 1, 'Joel')!
const byHand = newIssue({ title: 'Falta el pasamanos', assignee: 'Marta', projectId: 'p' }, 2, 'Joel')!, second = newIssue({ title: 'Hueco sin medir', assignee: 'Marta', projectId: 'p' }, 3, 'Joel')!
const answer = (l: Issue[]): string => writeCode({ project: mark('p'), versions: [{ d: mark('v2'), label: 'v2' }], who: 'Marta', at: Date.parse('2026-12-03T10:00:00.000Z'), items: l.map((i) => ({ n: i.n, g: issueMark(i.guid), what: 'done' as const, v: 0 })) })
let root: Root
const text = (): string => document.body.textContent ?? '', rest = (): Promise<void> => act(async () => { await new Promise((r) => setTimeout(r, 20)) })
beforeEach(() => { list = [found, byHand, second]; document.body.innerHTML = '<div id="r"></div>'; root = createRoot(document.getElementById('r')!) })
afterEach(() => act(() => root.unmount()))
async function paste(l: Issue[]): Promise<{ before: string; after: string }> {
  await act(async () => { root.render(<PasteAnswer onClose={() => undefined} />) })
  const box = document.querySelector('textarea')!
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, answer(l)); box.dispatchEvent(new Event('input', { bubbles: true })) }); await rest()
  const before = text(); await act(async () => { [...document.querySelectorAll('button')].find((b) => /^Guardar /.test(b.textContent ?? ''))!.click() }); await rest()
  return { before, after: document.querySelector('[data-testid="answer-kept"]')?.textContent ?? '' }
}

it('what a check found, the next version tells', async () => {
  const { before, after } = await paste([found])
  for (const t of [before, after]) { expect(t).toContain('la próxima versión dirá si lo que se da por hecho lo está'); expect(t).not.toContain('alguien') }
})
it('what somebody wrote by hand stays open until somebody looks at it, and no version is promised', async () => {
  const { before, after } = await paste([byHand])
  for (const t of [before, after]) { expect(t).toContain('sigue abierta hasta que alguien lo mire y la cierre'); expect(t).not.toContain('versión dirá') }
})
it('with both kinds in one answer, each one says its own', async () => {
  const { before, after } = await paste([found, byHand, second])
  for (const t of [before, after]) { expect(t).toContain('La próxima versión dirá si está hecho: #1.'); expect(t).toContain('Sigue abierto hasta que alguien lo mire y lo cierre: #2, #3.') }
})
