import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { positionsOf } from '../../../../lib/evidence/positions'
import { ANY_PLACE, placesOf, tellRows, usePlaces, usePlacesTurn } from '../../../../lib/evidence/rows'
import type { Project } from '../../../../lib/workspace/projects/model'
import { clearDbs, installBrowser } from '../../../../lib/workspace/round/test-kit'

const searched = vi.hoisted(() => [] as string[])
vi.mock('../round/clash/alone', () => ({ searchPlaced: (p: string, d: string) => { searched.push(`${p} ${d}`) } }))
import AskedLines from './AskedLines'

const project = { id: 'p', name: 'Casa', deliveries: ['A', 'S'].map((s) => ({ id: `${s}2`, stream: s, label: 'v2', at: '2026-03-02T09:00:00Z', fileName: `${s}.ifc`, fileId: s, size: 1 })) } as unknown as Project
let box: HTMLDivElement, root: Root, turn = 0
function Page() { const p = usePlaces('p'); turn = usePlacesTurn(ANY_PLACE); return p === 'loading' ? null : <AskedLines project={project} rows={p.rows} lang="en" /> }
const settle = async (): Promise<void> => { await act(async () => { await new Promise((r) => setTimeout(r, 60)) }) }
const press = async (text: string): Promise<void> => { await act(async () => [...document.querySelectorAll('button')].find((x) => x.textContent === text)!.click()); await settle() }
beforeEach(async () => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); searched.length = 0; box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.unstubAllGlobals() })

it('put there from the page of the project, and taken back: its clashes are looked for again, and the page hears of it', async () => {
  // It was in the old version when it was moved: what is looked at again is the one of today.
  const asked = [{ stream: 'S', from: 'S1', dx: 3, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] as [number, number], why: 'by-hand' }]
  await tellRows('p', 'Nora', 'person', [{ id: 'lk:1', kind: 'look', set: { name: 'Viewer', manifest: { id: 'x', models: [] }, of: {}, asked } as never }])
  await act(async () => root.render(<Page />)); await settle(); const was = turn
  await press('Put it there'); expect(searched).toEqual(['p S2']); expect(turn).toBe(was + 1); expect(positionsOf((await placesOf('p')).rows).get('S')?.dx).toBe(3)
  await press('Undo'); expect(searched).toEqual(['p S2', 'p S2']); expect(positionsOf((await placesOf('p')).rows).has('S')).toBe(false)
})
it('left where it is, nothing has moved and nothing is looked for', async () => {
  await tellRows('p', 'Nora', 'person', [{ id: 'lk:1', kind: 'look', set: { name: 'Viewer', manifest: { id: 'x', models: [] }, of: {}, asked: [{ stream: 'S', from: 'S2', dx: 3, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0], why: 'by-hand' }] } as never }])
  await act(async () => root.render(<Page />)); await settle(); await press('Leave it where it is'); expect(searched).toEqual([])
})
