// A piece pressed in a photo is said to be built from there: on the day of the photo, with the photo as its proof, and it can be taken back.
import { savePerson } from '../../../../lib/workspace/projects/gate'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser } from '../../../../lib/workspace/round/test-kit'
import { placesOf } from '../../../../lib/evidence/rows'
import { builtLines } from '../../../../lib/workspace/round-built/said'
import type { Project } from '../../../../lib/workspace/projects/model'
vi.mock('../../../../lib/workspace/round/prepare', async (all) => ({ ...(await all<object>()), modelOf: async () => ({ snapshot: { elements: [
  { expressId: 1, globalId: 'STAIR', ifcClass: 'IFCSTAIR', name: 'Stair', storey: 'Ground' }, { expressId: 2, globalId: 'FLIGHT', ifcClass: 'IFCSTAIRFLIGHT', name: 'Flight', storey: 'Ground', partOf: [{ relation: 'IFCRELAGGREGATES', parentExpressId: 1 }] }] }, failure: null }) }))
import SayHere from './SayHere'

const project = { id: 'p', name: 'House', deliveries: [{ id: 'A1', stream: 'A', label: 'v1', at: '2026-12-25T01:00:00Z', fileName: 'a.ifc', fileId: 'f', size: 1 }] } as unknown as Project
const flight = { g: 'FLIGHT', n: 'Flight', c: 'IFCSTAIRFLIGHT', s: 'Ground', z: 0, d: 'A1' }
let box: HTMLDivElement, root: Root
const settle = async (): Promise<void> => { await act(async () => { await new Promise((r) => setTimeout(r, 120)) }) }
const press = async (s: string): Promise<void> => { await act(async () => [...box.querySelectorAll('button')].find((b) => b.textContent === s)!.click()); await settle() }
const lines = async (): Promise<ReturnType<typeof builtLines>> => builtLines((await placesOf('p')).rows)
beforeEach(async () => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.unstubAllGlobals() })

it('the whole stair is said by its flight, on the day of the photo and with it, and taken back', async () => {
  await act(async () => root.render(<SayHere project={project} piece={flight} photo={{ id: 'ph1', day: '2026-12-10' }} />)); await settle()
  expect(box.textContent).toContain('Nobody has said if it is built.'); expect(await lines()).toEqual([])
  await press('Built'); expect(await lines()).toEqual([]); expect(box.textContent).toContain('Write your name first'); savePerson('Nuria')
  await press('Built'); expect((await lines()).map((l) => [l.state, l.ids.sort(), l.day, l.proof, l.s])).toEqual([['done', ['FLIGHT', 'STAIR'], '2026-12-10', ['ph1'], 'A']]); expect(box.textContent).toContain('Already built on December 10')
  await press('Undo'); expect(await lines()).toEqual([]); expect(box.textContent).toContain('Nobody has said if it is built.')
})
it('a photo of a day that has not come says nothing of what is built', async () => { await act(async () => root.render(<SayHere project={project} piece={flight} photo={{ id: 'ph1', day: '2099-01-01' }} />)); expect(box.textContent).toBe('') })
