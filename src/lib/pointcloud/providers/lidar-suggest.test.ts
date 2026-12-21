import { describe, expect, it } from 'vitest'
import { dismissOffer, isDismissed, markShown, projectKey, shouldOffer, type StorageLike } from './lidar-suggest'

function mem(): StorageLike { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v) } } }
const SURFACE = { route: 'viewer', embedded: false, embedParam: false, clientMode: false, tourPlaying: false, studioOpen: false, quiet: false }
const base = { surface: SURFACE, project: 'glories', hasOffer: true, otherModalOpen: false, hasClouds: false }

describe('lidar offer gate', () => {
  it('offers on the full viewer only', () => {
    expect(shouldOffer(base, mem(), mem())).toBe(true)
    for (const k of ['embedded', 'embedParam', 'clientMode', 'tourPlaying', 'studioOpen', 'quiet'] as const) {
      expect(shouldOffer({ ...base, surface: { ...SURFACE, [k]: true } }, mem(), mem())).toBe(false)
    }
    expect(shouldOffer({ ...base, surface: { ...SURFACE, route: 'landing' } }, mem(), mem())).toBe(false)
  })
  it('never stacks, never with a cloud already, never without coverage', () => {
    expect(shouldOffer({ ...base, otherModalOpen: true }, mem(), mem())).toBe(false)
    expect(shouldOffer({ ...base, hasClouds: true }, mem(), mem())).toBe(false)
    expect(shouldOffer({ ...base, hasOffer: false }, mem(), mem())).toBe(false)
  })
  it('remembers dismissal per project', () => {
    const store = mem()
    dismissOffer('glories', store)
    expect(isDismissed('glories', store)).toBe(true)
    expect(shouldOffer(base, store, mem())).toBe(false)
    expect(shouldOffer({ ...base, project: 'other' }, store, mem())).toBe(true)
  })
  it('one unprompted offer per session', () => {
    const session = mem()
    markShown('glories', session)
    expect(shouldOffer(base, mem(), session)).toBe(true) // same project re-renders
    expect(shouldOffer({ ...base, project: 'other' }, mem(), session)).toBe(false)
  })
  it('project key', () => {
    expect(projectKey('Torre-Glories.IFC')).toBe('torre-glories')
    expect(projectKey(null)).toBe('untitled')
  })
})
