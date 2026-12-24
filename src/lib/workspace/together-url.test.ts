import { afterEach, describe, expect, it, vi } from 'vitest'
import { hasProjects, togetherIn, togetherUrl } from './together-url'

// With any of the three switches off, the viewer does not know about projects: no button, no address, and the file of a set as always.
const at = (search: string): void => { vi.stubGlobal('location', { ...window.location, search, pathname: '/' }); window.history.replaceState(null, '', `/${search}`) }
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); sessionStorage.clear(); window.history.replaceState(null, '', '/') })
describe('the viewer and the projects', () => {
  it('off, the address opens nothing', () => { at('?together=p1'); expect(hasProjects()).toBe(false); expect(togetherIn('?together=p1')).toBeNull() })
  it('on, it says which project and which of its models', () => {
    const u = togetherUrl('p_1', ['', 'S~p2']); at(u.slice(u.indexOf('?')))
    expect(hasProjects()).toBe(true); expect(togetherIn(u.slice(u.indexOf('?')))).toEqual({ projectId: 'p_1', only: ['', 'S~p2'] }); expect(togetherIn('?together=../x')).toBeNull(); expect(togetherIn('')).toBeNull()
  })
})
