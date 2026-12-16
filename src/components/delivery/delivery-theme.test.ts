import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'

// The inline pre-paint script in index.html: /delivery follows lp-theme, else the system.
function runShell(path: string, store: Record<string, string>, prefersLight: boolean): string | null {
  const html = readFileSync('index.html', 'utf-8')
  const src = html.match(/<script>\s*\/\/ Theme before first paint[\s\S]*?<\/script>/)![0].replace(/<\/?script>/g, '')
  let theme: string | null = null
  const doc = { documentElement: { setAttribute: (_: string, v: string) => { theme = v } } }
  const ls = { getItem: (k: string) => store[k] ?? null }
  new Function('document', 'localStorage', 'matchMedia', 'location', 'URLSearchParams', src)(
    doc, ls, () => ({ matches: prefersLight }), { pathname: path, search: '' }, URLSearchParams)
  return theme
}

describe('delivery shell theme', () => {
  it('follows the system with no stored choice', () => {
    expect(runShell('/delivery/', {}, true)).toBe('light')
    expect(runShell('/delivery/', {}, false)).toBe('dark')
  })
  it('prefers the stored site theme', () => {
    expect(runShell('/delivery/', { 'lp-theme': 'dark' }, true)).toBe('dark')
    expect(runShell('/delivery', { 'lp-theme': 'light' }, false)).toBe('light')
  })
  it('uses the same site theme everywhere (#784)', () => {
    expect(runShell('/', {}, true)).toBe('light')
    expect(runShell('/', { 'ifc-theme': 'dark' }, true)).toBe('dark')
  })
})
