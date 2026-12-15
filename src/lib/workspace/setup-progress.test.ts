import { describe, it, expect } from 'vitest'
import { setupProgress, CDE_KEY } from './setup-progress'
import { saveCompanyBrand } from '../brand/company-brand'

function mem() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, removeItem: (k: string) => { m.delete(k) } }
}

describe('setupProgress', () => {
  it('is all false on a new browser', () => {
    expect(setupProgress(mem())).toEqual({ files: false, workflow: false, register: false, brand: false })
  })

  it('counts files, not folders', () => {
    const s = mem()
    s.setItem(CDE_KEY, JSON.stringify({ nodes: { a: { id: 'a', kind: 'folder', name: 'A', parent: null } } }))
    expect(setupProgress(s).files).toBe(false)
    s.setItem(CDE_KEY, JSON.stringify({ nodes: { b: { id: 'b', kind: 'file', name: 'b.ifc', parent: null } } }))
    expect(setupProgress(s).files).toBe(true)
  })

  it('survives broken storage', () => {
    const s = mem()
    s.setItem(CDE_KEY, '{nope')
    expect(setupProgress(s).files).toBe(false)
  })

  it('sees a saved brand', () => {
    const s = mem()
    saveCompanyBrand({ name: 'Estudio Norte' }, s)
    expect(setupProgress(s).brand).toBe(true)
  })
})
