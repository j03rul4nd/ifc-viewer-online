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
  it('a set that somebody saved goes in the address, alone or with some of its models; without one, it is not there', () => {
    const u = togetherUrl('p_1', ['S'], 's_1'), q = u.slice(u.indexOf('?')); at(q); expect(togetherIn(q)).toEqual({ projectId: 'p_1', only: ['S'], set: 's_1' })
    expect(new URLSearchParams(togetherUrl('p_1', null, undefined, 'es').split('?')[1]).get('lang')).toBe('es'); expect(u).not.toContain('lang')
    expect(togetherIn('?together=p_1')).not.toHaveProperty('set'); expect(togetherIn('?together=p_1&set=')).toHaveProperty('set', '')
  })
})
