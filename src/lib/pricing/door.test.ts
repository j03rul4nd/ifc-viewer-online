import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { entryOf, type Who } from './door-entry'
import { isDoorOn, isOwnWorkspace, isTrusted, isWorkspaceOpen, trust } from './door'
import { hasProjects, togetherUrl } from '../workspace/together-url'

const shelf = (): Storage => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), clear: () => m.clear(), key: () => null, length: 0 } as Storage }
beforeEach(() => { vi.stubGlobal('sessionStorage', shelf()); vi.stubGlobal('localStorage', shelf()) })
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('the switch of the door', () => {
  it('is off for everybody: the address does not exist without the preview', () => { expect([isDoorOn(''), isWorkspaceOpen(), isOwnWorkspace(), hasProjects()]).toEqual([false, false, false, false]) })
  it('does nothing without La Ronda, and opens with both', () => {
    vi.stubEnv('VITE_FEATURE_WORKSPACE', '1'); expect(isDoorOn('')).toBe(false)
    vi.stubEnv('VITE_FEATURE_ROUND', '1'); expect([isDoorOn(''), isWorkspaceOpen(), isOwnWorkspace()]).toEqual([true, true, true])
    expect(isDoorOn('?door=0')).toBe(false)
  })
  it('the preview of the team is still the preview', () => {
    vi.stubEnv('VITE_FEATURE_WORKSPACE', '1'); vi.stubEnv('VITE_FEATURE_ROUND', '1'); sessionStorage.setItem('ifc:preview-pricing', '1')
    expect([isWorkspaceOpen(), isOwnWorkspace()]).toEqual([true, false]); expect(togetherUrl('p', null)).toContain('preview=pricing')
  })
  it('the free viewer knows of projects only for who was let in, and never sends anybody to the preview', () => {
    for (const k of ['WORKSPACE', 'ROUND', 'SITE']) vi.stubEnv(`VITE_FEATURE_${k}`, '1')
    expect(hasProjects()).toBe(false); trust(true); expect(hasProjects()).toBe(true); expect(togetherUrl('p', null)).not.toContain('preview')
  })
})

describe('who comes in', () => {
  const at = (plan: Who['plan'], status: Who['status'], asked = true, trusted = false) => entryOf({ plan, status }, asked, trusted)
  it('a company with its plan, also under its old names, and while a card is tried again', () => { expect([at('reception', 'active'), at('team', 'active'), at('org', 'active'), at('enterprise', 'active'), at('reception', 'past_due'), at('reception', 'active', false)]).toEqual(['in', 'in', 'in', 'in', 'in', 'in']) })
  it('nobody else', () => { expect([at('free', 'active'), at('pro', 'active'), at('developer', 'active'), at('reception', 'canceled'), at('free', 'anonymous', true, true)]).toEqual(['no-plan', 'no-plan', 'no-plan', 'ended', 'sign-in']) })
  it('who has just paid is not told that there is no plan before the server says it', () => { expect([at('free', 'active', false), at('reception', 'canceled', false)]).toEqual(['waiting', 'waiting']) })
  it('without network, who was let in some days ago comes in; the rest waits', () => { expect([at('free', 'checking', false, true), at('free', 'active', false, true), at('free', 'checking', false)]).toEqual(['in', 'in', 'waiting']) })
  it('that lasts fourteen days, and a clock put forward does not make it longer', () => {
    const now = 1_800_000_000_000, day = 86_400_000; trust(true, now)
    expect([isTrusted(now), isTrusted(now + 13 * day), isTrusted(now + 14 * day), isTrusted(now - day)]).toEqual([true, true, false, false]); trust(false); expect(isTrusted(now)).toBe(false)
  })
})
