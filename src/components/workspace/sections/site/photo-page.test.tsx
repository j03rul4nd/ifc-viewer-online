// @vitest-environment jsdom
// The page of a photo: what nobody knows takes one line and not four, and it is
// not deleted without saying which issues are left without it.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser } from '../../../../lib/workspace/round/test-kit'

vi.mock('react-i18next', async (o) => ({ ...(await o<object>()), useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'es' } }) }))
const at = vi.hoisted(() => ({ issues: [] as unknown[] }))
vi.mock('../../../../lib/evidence/flag', async (o) => ({ ...(await o<object>()), isSiteOn: () => true }))
vi.mock('../../../../lib/workspace/issues/store', async (o) => ({ ...(await o<object>()), useIssues: () => at.issues }))
await installBrowser({ validator: async () => undefined, ids: async () => undefined })
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const { default: PhotoPage } = await import('./PhotoPage'), { newIssue } = await import('../../../../lib/workspace/issues/model')
type Known = import('./PhotoPage').Known

const p = { v: 1, id: 'a'.repeat(64), projectId: 'p1', kind: 'photo', name: 'foto.jpg', type: 'image/jpeg', bytes: 3, addedAt: '2026-12-01T10:00:00.000Z', by: 'Omar', read: { v: 1 }, said: [], kept: { work: false, original: false } }
const nothing = { p, when: null, where: null, look: null, floor: null, away: null } as unknown as Known, project = { id: 'p1', name: 'Obra', deliveries: [] } as never
let box: HTMLElement, root: Root
const text = (): string => box.textContent ?? '', names = (): string[] => [...box.querySelectorAll('dt')].map((x) => x.textContent ?? '')
const press = async (what: RegExp): Promise<void> => { const b = [...box.querySelectorAll('button')].filter((x) => what.test(x.textContent ?? '')).pop(); expect(b, String(what)).toBeTruthy(); await act(async () => { b!.click(); await new Promise((r) => setTimeout(r, 30)) }) }
const show = async (k: Known, onDrop = vi.fn()): Promise<ReturnType<typeof vi.fn>> => { const no = (): undefined => undefined; await act(async () => { root.render(<PhotoPage k={k} project={project} moved={null as never} spot="" onNote={async () => true} room={null as never} floors={[]} versions={[]} nameOf={() => ''} move={null as never} turn={0 as never} place="" prev={null} next={null} onGo={no} onPlace={no} onFloor={no} onWhen={no} clock={{ device: '', n: 0 }} pair={null} after={0} onDrop={onDrop} />); await new Promise((r) => setTimeout(r, 30)) }); return onDrop }
beforeEach(() => { clearDbs(); localStorage.clear(); at.issues = []; box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(async () => { await act(async () => root.unmount()); box.remove() })

it('with nothing known there is one line, and one way to say it that opens the rows', async () => {
  await show(nothing); expect(names()).toEqual([]); expect(box.querySelector('[data-testid="photo-unknown"]')!.textContent).toContain('No se sabe cuándo'); expect(text().match(/No se sabe/g)).toHaveLength(1)
  await press(/^Decirlo$/); expect(names()).toEqual(['Cuándo', 'Planta', 'Dónde', 'Miraba']); expect(box.querySelector('input[type="datetime-local"]')).toBeTruthy(); expect(box.querySelector('[data-testid="photo-unknown"]')).toBeNull()
})
it('what is known keeps its row', async () => {
  await show({ ...nothing, when: { value: '2026-12-01T10:00:00', from: 'file', how: 'camera-clock' } } as unknown as Known); expect(names()).toEqual(['Cuándo']); expect(box.querySelector('[data-testid="photo-unknown"]')!.textContent).not.toContain('cuándo se hizo')
})
it('before it is deleted, the issues that have it are named, each with its way', async () => {
  at.issues = [{ ...newIssue({ title: 'Marco roto', projectId: 'p1' }, 7, 'Omar')!, site: { proof: p.id } }]
  const drop = await show(nothing); await press(/^Borrar la foto$/); expect(drop).not.toHaveBeenCalled(); const card = box.querySelector('[data-testid="delete-photo"]')!
  expect(card.textContent).toContain('Marco roto'); expect(card.querySelector('a[href*="issues/7"], button')).toBeTruthy(); await press(/^Borrar la foto$/); expect(drop).toHaveBeenCalledTimes(1)
})

it('says what it was attached to, and an issue only once', async () => {
  await show(nothing); expect(box.querySelector('[data-testid="photo-used"]')).toBeNull()
  const link = (to: string, id: string, name: string): object => ({ what: 'link', value: { to, id, name }, at: '2026-12-02T10:00:00.000Z', by: 'Omar', d: `${to}-${id}` })
  await show({ ...nothing, p: { ...p, said: [link('task', '2026-12-01T10:00:00.000Z', 'Revisar la losa'), link('issue', 'g7', 'Marco roto')] } } as unknown as Known)
  const used = box.querySelector('[data-testid="photo-used"]')!; expect(used.textContent).toContain('Revisar la losa'); expect(used.textContent).not.toContain('Marco roto')
})
