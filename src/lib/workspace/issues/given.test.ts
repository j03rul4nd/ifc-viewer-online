// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'

const has = vi.hoisted(() => ({ covers: new Map<string, unknown[]>() as Map<string, unknown[]> | null }))
const url = (t: string): string => `data:image/jpeg;base64,${btoa(t)}`
vi.mock('./store', () => ({ getPictures: async (l: string[]) => Object.fromEntries(l.map((g) => [g, `data:image/jpeg;base64,${btoa(g)}`])) }))
vi.mock('../../evidence/covered', () => ({ coversNow: async () => { if (!has.covers) throw new Error('covers'); return has.covers } }))
import type { Issue } from './model'
import { picturesToGive } from './given'

const issue = (n: number, site?: Issue['site']): Issue => ({ guid: `i${n}`, projectId: 'p', viewpoints: [{ guid: `v${n}` }, { guid: `other${n}` }], ...(site ? { site } : {}) }) as unknown as Issue
const paint = async (b: Blob, l: readonly unknown[]): Promise<Blob> => new Blob([`${await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsText(b) })}+${l.length}`], { type: 'image/jpeg' })

describe('the pictures of issues that leave', () => {
  it('of a photo that has something covered since, painted; the others as they are', async () => {
    has.covers = new Map([['a', [{}, {}]]])
    expect(await picturesToGive([issue(1, { proof: 'a', view: 'v1' }), issue(2, { proof: 'b', view: 'v2' }), issue(3)], true, paint)).toEqual({ v1: url('v1+2'), v2: url('v2'), v3: url('v3') })
    expect(Object.keys(await picturesToGive([issue(1, { proof: 'a', view: 'v1' })], false, paint))).toEqual(['v1', 'other1'])
  })
  it('never bare: when it cannot be painted, when it is a view of a walk, or when nobody knows what was covered', async () => {
    has.covers = new Map([['a', [{}]]])
    expect(await picturesToGive([issue(1, { proof: 'a', view: 'v1' })], true, async () => null)).toEqual({})
    expect(await picturesToGive([issue(1, { proof: 'a', view: 'v1', walk: 'w' })], true, paint)).toEqual({})
    has.covers = null; expect(await picturesToGive([issue(1, { proof: 'a', view: 'v1' }), issue(3)], true, paint)).toEqual({ v3: url('v3') })
  })
})
