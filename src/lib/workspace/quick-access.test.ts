import { describe, expect, it } from 'vitest'
import { recordVisit, recents, mostUsed, favourites, toggleFavourite, isFavourite, pinFavourites, MAX_RECENTS, QUICK_PREFIX } from './quick-access'

function mem() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, m }
}

describe('workspace quick access', () => {
  it('keeps recents newest first, without repeats, bounded', () => {
    const s = mem()
    recordVisit({ kind: 'section', id: 'jobs', label: 'jobs' }, 1, s)
    recordVisit({ kind: 'project', id: 'hospital', label: 'Hospital' }, 2, s)
    recordVisit({ kind: 'section', id: 'jobs', label: 'jobs' }, 3, s)
    expect(recents(10, s).map((e) => e.key)).toEqual(['section:jobs', 'project:hospital'])
    for (let i = 0; i < 30; i++) recordVisit({ kind: 'file', id: `f${i}.ifc`, label: `f${i}.ifc` }, 10 + i, s)
    expect(recents(100, s)).toHaveLength(MAX_RECENTS)
    expect(recents(1, s)[0].key).toBe('file:f29.ifc')
  })

  it('ranks most used by count, then recency, and needs two visits', () => {
    const s = mem()
    for (let i = 0; i < 3; i++) recordVisit({ kind: 'section', id: 'delivery', label: 'delivery' }, i, s)
    for (let i = 0; i < 2; i++) recordVisit({ kind: 'section', id: 'jobs', label: 'jobs' }, 10 + i, s)
    recordVisit({ kind: 'section', id: 'team', label: 'team' }, 20, s)
    const top = mostUsed(5, s)
    expect(top.map((e) => [e.key, e.count])).toEqual([['section:delivery', 3], ['section:jobs', 2]])
  })

  it('stars and unstars, and pins favourites first', () => {
    const s = mem()
    expect(toggleFavourite({ kind: 'project', id: 'school', label: 'CEIP' }, 1, s)).toBe(true)
    expect(isFavourite('project:school', s)).toBe(true)
    expect(favourites(s).map((f) => f.key)).toEqual(['project:school'])
    expect(toggleFavourite({ kind: 'project', id: 'school', label: 'CEIP' }, 2, s)).toBe(false)
    expect(favourites(s)).toEqual([])
    const pinned = pinFavourites([{ key: 'a' }, { key: 'b' }, { key: 'c' }], new Set(['c']))
    expect(pinned.map((x) => x.key)).toEqual(['c', 'a', 'b'])
  })

  it('stores under ifc-ws-quick:* and survives junk or no storage', () => {
    const s = mem()
    recordVisit({ kind: 'section', id: 'jobs', label: 'jobs' }, 1, s)
    expect([...s.m.keys()].every((k) => k.startsWith(QUICK_PREFIX))).toBe(true)
    s.m.set(`${QUICK_PREFIX}recents`, '{not json')
    s.m.set(`${QUICK_PREFIX}favourites`, '{"a":1}')
    expect(recents(5, s)).toEqual([])
    expect(favourites(s)).toEqual([])
    expect(recents(5, null)).toEqual([])
    expect(() => recordVisit({ kind: 'section', id: 'x', label: 'x' }, 1, null)).not.toThrow()
  })
})
