// What is said of what is pressed in a photo: sure, perhaps, or nothing.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Project } from '../../../../lib/workspace/projects/model'
import { CornersGone, PressedCard, type Asked } from './Pressed'

const project = { id: 'p', name: 'House', deliveries: [{ id: 'A1', stream: 'A', label: 'v1', at: '2026-12-25T01:00:00Z', fileName: 'a.ifc', fileId: 'f', size: 1 }] } as unknown as Project
const wall = { g: 'W', n: 'North wall', c: 'IFCWALL', s: 'Ground', z: 0, d: 'A1' }, pipe = { ...wall, g: 'P', n: 'Pipe 3' }
const asked = (x: Partial<Asked>): Asked => ({ at: { u: 0.5, v: 0.5 }, got: null, f: 0, failed: false, part: false, gone: [], press: () => undefined, clear: () => undefined, ...x })
let box: HTMLDivElement, root: Root
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.unstubAllGlobals() })
const card = async (x: Partial<Asked>, onIssue = vi.fn()): Promise<string> => { await act(async () => root.render(<PressedCard asked={asked(x)} margin={0.42} project={project} onIssue={onIssue} onPhotos={() => null} />)); return box.textContent ?? '' }

it('a piece that is sure: its name, its floor and how far, to what is designed', async () => {
  const onIssue = vi.fn(), said = await card({ got: { piece: wall, metres: 3.21, at: [0, 0, 0], or: [], gap: false, behind: null } }, onIssue)
  expect(said).toContain('North wall'); expect(said).toContain('Ground'); expect(said).toContain('Some 3.2 m away, give or take 0.5 m: to what is designed, not to what is built.'); expect(said).not.toContain('Perhaps')
  await act(async () => [...box.querySelectorAll('button')].find((b) => /issue/.test(b.textContent ?? ''))!.click()); expect(onIssue).toHaveBeenCalledWith(wall, 'North wall', true)
})
it('one that may be another is not said to be it, and its issue is not tied to it', async () => {
  const onIssue = vi.fn(), said = await card({ got: { piece: wall, metres: 3, at: [0, 0, 0], or: [pipe], gap: false, behind: null } }, onIssue); expect(said).toMatch(/^Perhaps North wall/); expect(said).toContain('Pipe 3')
  await act(async () => [...box.querySelectorAll('button')].find((b) => /issue/.test(b.textContent ?? ''))!.click()); expect(onIssue).toHaveBeenCalledWith(wall, 'Perhaps North wall', false)
})
it('who is looking at the wall says which one it is, and says it built from there', async () => {
  const photo = { id: 'f1', day: '2026-12-22' }, got = { piece: wall, metres: 3, at: [0, 0, 0] as [number, number, number], or: [pipe], gap: false, behind: null }
  await act(async () => root.render(<PressedCard asked={asked({ got })} margin={0.4} project={project} photo={photo} onIssue={vi.fn()} onPhotos={() => null} />))
  const which = box.querySelector('[data-testid=pressed-which]')!, one = [...which.querySelectorAll('button')]; expect(one.map((b) => b.textContent)).toEqual(['North wall', 'Pipe 3']); expect(box.querySelector('[data-testid=say-here]')).toBeNull()
  await act(async () => one[1].click()); expect(one[1].getAttribute('aria-pressed')).toBe('true'); expect(which.querySelector('[data-testid=say-here]')).not.toBeNull()
})
it('one that may be nothing of the model is not sure either', async () => { expect(await card({ got: { piece: wall, metres: 3, at: [0, 0, 0], or: [], gap: true, behind: null } })).toMatch(/^Perhaps North wall.*it can also be: nothing of the model/) })
it('nothing of the model, and models that were not read, are not the same', async () => {
  expect(await card({ got: 'none' })).toContain('There is nothing of the model there.'); expect(await card({ got: 'none', part: true })).toContain('Not all the models could be read.')
  expect(await card({ failed: true })).toContain('it is not known what is there')
})
it('the corners that went elsewhere are named, with how far', async () => {
  await act(async () => root.render(<CornersGone asked={asked({ gone: [{ i: 1, by: 0.2 }, { i: 4, by: null }] })} n={6} />)); expect(box.textContent).toBe('In the models of today 2 of its corners are somewhere else: 2 (20 cm) and 5 (its piece is not there). The photo stays where it was taken.')
})
