import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Project } from '../../../../lib/workspace/projects/model'
import { clearDbs, installBrowser } from '../../../../lib/workspace/round/test-kit'
import WallHoles from './WallHoles'

// What the kept search says, whether one is going on, and how many have ended.
const w = vi.hoisted(() => ({ away: false, looking: false, found: 0, odd: false }))
vi.mock('../../../../lib/workspace/decide/open', () => ({ runOf: async () => ({ id: 'A1', sides: [{ deliveryId: 'A1', stream: 'A' }, ...(w.odd ? [] : [{ deliveryId: 'P1', stream: 'P' }])], notChecked: w.odd ? [{ side: { deliveryId: 'P1', stream: 'P', fileName: 'pipes.ifc' }, why: 'units' }] : [], clashes: [], ...(w.away ? { elsewhere: true } : {}), holes: { list: [], idle: [], mute: [] } }) }))
vi.mock('../round/clash/session', () => ({ useClashesFound: () => w.found, useLooking: () => new Set(w.looking ? ['p'] : []) }))
const d = (stream: string) => ({ id: `${stream}1`, stream, label: 'v1', at: '2026-12-25T01:00:00Z', fileName: `${stream}.ifc`, fileId: `f${stream}`, size: 1e6 }), project = { id: 'p', name: 'House', deliveries: [d('A'), d('P')] } as unknown as Project
let box: HTMLDivElement, root: Root
const state = async (seats: string): Promise<string | undefined> => { await act(async () => root.render(<WallHoles project={project} wall="W" seats={seats} lang="en" />)); await act(async () => { await new Promise((r) => setTimeout(r, 30)) }); return box.querySelector<HTMLElement>('[data-testid=wall-holes]')?.dataset.state }
beforeEach(async () => { Object.assign(w, { away: false, looking: false, found: 0, odd: false }); vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.unstubAllGlobals() })

it('a model that is put in another place while the wall is open: what was found is not said any more, and the new search is', async () => {
  const before = await state('[null,null]'); expect(before).not.toMatch(/old|looking|never/)
  w.away = true; expect(await state('[null,{"dx":5}]')).toBe('old')
  w.looking = true; expect(await state('[null,{"dx":5}]')).toBe('looking'); expect(box.querySelector('button')).toBeNull()
  Object.assign(w, { away: false, looking: false, found: 1 }); expect(await state('[null,{"dx":5}]')).toBe(before)
})
it('a model that was not measured is named, and nobody says that nothing of it goes through the wall', async () => {
  expect(await state('[null,null]')).toBe('nothing'); expect(box.textContent).toContain('No pipe, duct or tray')
  w.odd = true; await state('[1]'); expect(box.textContent).toContain('pipes.ifc is not of its real size'); expect(box.textContent).not.toContain('No pipe, duct or tray'); expect(box.textContent).not.toContain('look again')
})
