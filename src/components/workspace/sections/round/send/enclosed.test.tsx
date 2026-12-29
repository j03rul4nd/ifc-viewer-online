// @vitest-environment jsdom
// A photo does not go in a message, and it is said before it goes, with one
// press to give it: covered where it was covered, and never said to be sent.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser } from '../../../../../lib/workspace/round/test-kit'

vi.mock('react-i18next', async (o) => ({ ...(await o<object>()), useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'es' } }) }))
vi.mock('../../../../../lib/evidence/flag', async (o) => ({ ...(await o<object>()), isSiteOn: () => true }))
const left: Array<{ covers: number }> = []
// jsdom draws nothing: what is asked of the drawing is enough.
vi.mock('../../../../../lib/evidence/share', async (o) => ({ ...(await o<object>()), copyToGive: async (_: Blob, covers: readonly unknown[]) => { left.push({ covers: covers.length }); return new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' }) } }))
vi.mock('../../../../../lib/workspace/issues/bare-picture', async (o) => ({ ...(await o<object>()), barePicture: async (b: Uint8Array) => ({ b }) }))
await installBrowser({ validator: async () => undefined, ids: async () => undefined })
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const { default: Enclosed, useOutside } = await import('./Enclosed'), { countsOf, issueThing, outsideOf, readyOf, taskThing } = await import('../../../../../lib/workspace/round-send/files')
const { addProofs, keepFile } = await import('../../../../../lib/evidence/store'), { attachFiles, link } = await import('../../../../../lib/evidence/attach'), { sayCovers } = await import('../../../../../lib/evidence/covered'), { newIssue } = await import('../../../../../lib/workspace/issues/model')
type Proof = import('../../../../../lib/evidence/types').Proof
type Thing = import('../../../../../lib/workspace/round-send/files').Thing

const P = 'p1', photo = (id: string): Proof => ({ v: 1, id, projectId: P, kind: 'photo', name: `${id}.heic`, type: 'image/heic', bytes: 3, addedAt: '2026-12-01T10:00:00.000Z', by: 'Omar', read: { v: 1 }, said: [], kept: { work: false, original: false } }) as unknown as Proof
const issue = newIssue({ title: 'Marco roto', assignee: 'Marta', projectId: P }, 1, 'Omar')!, task = taskThing({ created: '2026-12-01T10:00:00.001Z' }, P)
let root: Root, box: HTMLElement
const rest = (): Promise<void> => act(async () => { await new Promise((r) => setTimeout(r, 60)) }), text = (): string => box.textContent ?? ''
beforeEach(async () => {
  clearDbs(); left.length = 0; localStorage.clear(); box = document.body.appendChild(document.createElement('div')); root = createRoot(box); HTMLElement.prototype.scrollIntoView = () => undefined
  URL.createObjectURL = () => 'blob:x'; URL.revokeObjectURL = () => undefined
  await addProofs([photo('a'), photo('b')]); for (const id of ['a', 'b']) await keepFile(P, id, { work: new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' }) })
  await link(P, 'Omar', ['a'], { to: 'issue', id: issue.guid, name: issue.title }); await link(P, 'Omar', ['a', 'b'], { to: 'task', id: task.id, name: 'Medir' })
  await attachFiles(P, [new File(['%PDF-1'], 'medidas.pdf', { type: 'application/pdf' })], { to: 'issue', id: issue.guid, name: issue.title }, 'Omar')
})
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.unstubAllGlobals(); vi.restoreAllMocks() })
const phone = (share: (d: { files: File[]; text: string }) => Promise<void>): void => { vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined })); Object.assign(navigator, { share, canShare: () => true }) }
const show = async (things: Thing[], onTaken = vi.fn()): Promise<ReturnType<typeof vi.fn>> => { const Page = () => <Enclosed items={useOutside(things)} who="Marta" text={() => 'Hola, Marta'} onTaken={onTaken} />; await act(async () => root.render(<Page />)); await rest(); await rest(); return onTaken }
const press = async (what: RegExp): Promise<void> => { const b = [...box.querySelectorAll('button')].find((x) => what.test(x.textContent ?? '')); expect(b, `${what} in ${text()}`).toBeTruthy(); await act(async () => { b!.click() }); await rest() }

describe('what a message cannot carry', () => {
  it('each photo and file once, and by thing for the list of who gets it', async () => {
    const l = await outsideOf([issueThing(issue), task]); expect(l.map((o) => [o.name, o.photo, o.of.length])).toEqual([['a.heic', true, 2], ['medidas.pdf', false, 1], ['b.heic', true, 1]])
    expect([...countsOf(l)]).toEqual([[issue.guid, [1, 1]], [task.id, [2, 0]]])
  })
  it('what is covered in a photo goes covered, a paper goes whole, and what is not here is named', async () => {
    await sayCovers(P, 'Omar', 'a', [{ x0: 0.1, y0: 0.1, x1: 0.2, y1: 0.2 }]); await addProofs([photo('c')]); await link(P, 'Omar', ['c'], { to: 'issue', id: issue.guid })
    const r = await readyOf(await outsideOf([issueThing(issue)])); expect(r.files.map((f) => [f.name, f.type])).toEqual([['a.jpg', 'image/jpeg'], ['medidas.pdf', 'application/pdf']]); expect(left).toEqual([{ covers: 1 }]); expect(r.missing).toEqual(['c.heic'])
  })
})
describe('where a message is made', () => {
  it('with nothing attached nothing is said', async () => { await show([issueThing({ ...issue, guid: 'other' })]); expect(text()).toBe('') })
  it('on a phone they go with the words to the app that is chosen, and it is not said that they were sent', async () => {
    const got: Array<{ files: File[]; text: string }> = []; phone(async (d) => { got.push(d) }); Object.assign(navigator, { clipboard: { writeText: async () => undefined } })
    const taken = await show([task]); expect(text()).toContain('No va en el mensaje: 2 fotos.'); expect(text()).toContain('sin el lugar')
    await press(/^Enviar las fotos y el texto$/); expect(got.map((d) => [d.files.map((f) => f.name), d.text])).toEqual([[['a.jpg', 'b.jpg'], 'Hola, Marta']]); expect(taken).toHaveBeenCalledTimes(1)
    expect(text()).toContain('Aquí no se sabe si llega'); expect(text()).not.toMatch(/enviad[oa]/i)
  })
  it('closing the list of apps is an answer: nothing is saved nor said', async () => {
    const save = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined); phone(async () => { throw new DOMException('no', 'AbortError') })
    const taken = await show([task]); await press(/^Enviar las fotos/); expect(save).not.toHaveBeenCalled(); expect(taken).not.toHaveBeenCalled(); expect(box.querySelector('[role="status"]')!.textContent).toBe('')
  })
  it('where nothing can be given they are saved, and who has to attach them is said', async () => {
    Object.assign(navigator, { share: undefined, canShare: undefined }); const save = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    const taken = await show([issueThing(issue)]); expect(text()).toContain('No va en el mensaje: 1 foto y 1 archivo.')
    await press(/^Guardar los archivos$/); await act(async () => { await new Promise((r) => setTimeout(r, 400)) }); expect(save).toHaveBeenCalledTimes(2); expect(text()).toContain('Guardado en este dispositivo: a.jpg, medidas.pdf. Adjúntalo tú al mensaje para Marta.'); expect(taken).not.toHaveBeenCalled()
  })
})
