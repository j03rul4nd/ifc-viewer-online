// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mergeIssues, newIssue, readIssue, toTopic, type Issue } from '../../../../lib/workspace/issues/model'

const kept: { issues: Issue[]; pictures: Record<string, string>; ok: boolean } = { issues: [], pictures: {}, ok: true }
vi.mock('../../../../lib/workspace/issues/store', () => ({
  useIssues: () => kept.issues,
  changeIssues: async (f: (l: Issue[], n: () => number) => { issues: Issue[]; pictures?: Record<string, string> }) => { if (!kept.ok) return false; const c = f(kept.issues, () => kept.issues.length + 1); kept.issues = c.issues; Object.assign(kept.pictures, c.pictures); return true },
}))
vi.mock('../../../../lib/evidence/share', async (real) => ({ ...(await real<object>()), copyToGive: async (b: Blob) => b }))
import SiteIssue, { IssuesOf } from './SiteIssue'

const project = { id: 'p1', name: 'Estación', deliveries: [] } as never, spot = { proof: 'a'.repeat(64) }
let box: HTMLDivElement, root: ReturnType<typeof createRoot>
const text = (): string => box.textContent ?? '', wait = (): Promise<void> => act(async () => { await new Promise((r) => setTimeout(r, 30)) })
const type = (label: RegExp, v: string): void => { const i = [...box.querySelectorAll('label')].find((l) => label.test(l.textContent ?? ''))!.querySelector('input')!; act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })) }) }
const press = async (what: RegExp): Promise<void> => { const b = [...box.querySelectorAll('button')].find((x) => what.test(x.textContent ?? ''))!; await act(async () => { b.click(); await new Promise((r) => setTimeout(r, 30)) }) }
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  kept.issues = []; kept.pictures = {}; kept.ok = true; localStorage.clear()
  vi.stubGlobal('createImageBitmap', async () => ({ width: 400, height: 300, close: () => undefined })); URL.createObjectURL = () => 'blob:x'; URL.revokeObjectURL = () => undefined
  box = document.createElement('div'); document.body.append(box); root = createRoot(box)
})
afterEach(() => { act(() => root.unmount()); box.remove(); vi.unstubAllGlobals() })
const show = async (picture: Blob | null, camera: never | null = null): Promise<void> => { await act(async () => { root.render(<SiteIssue project={project} seen={{ picture: async () => picture, spot, where: 'Hall · 12 Nov, 00:26', camera }} onClose={() => undefined} />) }); await wait() }

it('the photo, the place, the hour and the person go in the issue', async () => {
  await show(new Blob(['x'], { type: 'image/jpeg' }), { eye: [1, 2, 3], target: [1, 2, -2], field: 50 } as never)
  type(/What is wrong/, 'Pipe out of place'); type(/Assignee/, 'Rubio'); type(/Your name/, 'Tomás'); await press(/Create the issue/)
  const [i] = kept.issues
  expect(i).toMatchObject({ title: 'Pipe out of place', assignee: 'Rubio', author: 'Tomás', projectId: 'p1', description: 'Hall · 12 Nov, 00:26', site: { proof: spot.proof, view: i.viewpoints[0].guid } })
  expect(i.viewpoints[0]).toMatchObject({ cameraPosition: { x: 1, y: 2, z: 3 }, cameraDirection: { x: 0, y: 0, z: -1 }, fieldOfView: 50 })
  expect(kept.pictures[i.site!.view!]).toMatch(/^data:image\/jpeg/)
  // Any tool of the trade gets the photo in the file.
  expect(toTopic(i, kept.pictures).viewpoints?.[0].snapshotBase64).toBeTruthy()
  expect(text()).toContain('Issue #1 is for Rubio')
})
it('without the picture it is still made, and it is said', async () => {
  await show(null); expect(text()).toContain('goes without it')
  type(/What is wrong/, 'x'); type(/Your name/, 'T'); await press(/Create the issue/)
  expect(kept.issues[0].viewpoints).toEqual([]); expect(kept.issues[0].site?.proof).toBe(spot.proof)
})
it('says what is missing, and does not say that it is made when it was not kept', async () => {
  await show(null); expect(text()).toContain('Say what is wrong first'); type(/What is wrong/, 'x'); expect(text()).toContain('It needs your name'); type(/Your name/, 'T')
  kept.ok = false; await press(/Create the issue/); expect(text()).toContain('Not saved'); expect(text()).not.toContain('is created')
})
it('where it came from stays when it is read back and joined with a copy', () => {
  const i = newIssue({ title: 'x', projectId: 'p1', site: { ...spot, to: 40, walk: 'w' } }, 1, 'T')!
  expect(readIssue(JSON.parse(JSON.stringify(i)))!.site).toEqual(i.site); expect(readIssue({ ...i, site: { proof: 3 } })!.site).toBeUndefined()
  expect(mergeIssues([i], [{ ...i, updated: '2099', status: 'closed' }], () => 2)[0].site).toEqual(i.site)
})
it('the photo says which issues came out of it, and no other', async () => {
  kept.issues = [newIssue({ title: 'Mine', projectId: 'p1', assignee: 'Rubio', site: spot }, 1, 'T')!, newIssue({ title: 'Of another project', projectId: 'p2', site: spot }, 2, 'T')!]
  await act(async () => { root.render(<IssuesOf proofs={[spot.proof]} projectId="p1" />) }); expect(text()).toContain('Issue #1 · Mine · Open · Rubio'); expect(text()).not.toContain('another')
})
it('what is covered while making it stays covered in the photo, with what was covered before', async () => {
  const draftFor = `site-issue:p1|${spot.proof}`, { keepDraft } = await import('../../../../lib/workspace/keep/draft'), covered = await import('../../../../lib/evidence/covered')
  const a = { x0: 0.1, y0: 0.1, x1: 0.2, y1: 0.2 }, b = { x0: 0.5, y0: 0.5, x1: 0.6, y1: 0.6 }, tell = vi.spyOn(covered, 'sayCovers').mockResolvedValue(true), read = vi.spyOn(covered, 'coversNow').mockResolvedValue(new Map([[spot.proof, [a]]]))
  const open = async (flat: boolean): Promise<void> => { keepDraft(draftFor, { title: 'x', who: '', due: '', boxes: [b] }); await act(async () => { root.render(<SiteIssue key={String(flat)} project={project} seen={{ picture: async () => new Blob(['x'], { type: 'image/jpeg' }), flat, spot, where: '', camera: null }} onClose={() => undefined} />) }); await wait(); if (/Your name/.test(text())) type(/Your name/, 'T'); await press(/Create the issue/) }
  await open(true); expect(kept.issues).toHaveLength(1); expect(tell).toHaveBeenCalledWith('p1', 'T', spot.proof, [a, b])
  // It could not be kept: there is no issue with a face that the report shows bare.
  tell.mockResolvedValue(false); kept.issues = []; await act(async () => { root.render(<div />) }); await open(true); expect(kept.issues).toHaveLength(0); tell.mockRestore(); read.mockRestore()
})
