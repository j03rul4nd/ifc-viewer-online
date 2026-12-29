import { describe, expect, it } from 'vitest'
import { openIds } from './ids-open'

const b = (s: string): Uint8Array => new TextEncoder().encode(s)
const IDS = (inner: string): string => `<ids:ids xmlns:ids="http://standards.buildingsmart.org/IDS"><ids:info><ids:title>Ñandú</ids:title></ids:info><ids:specifications>${inner}</ids:specifications></ids:ids>`
const SPEC = '<ids:specification name="Muros" ifcVersion="IFC4"><ids:applicability><ids:entity><ids:name><ids:simpleValue>IFCWALL</ids:simpleValue></ids:name></ids:entity></ids:applicability><ids:requirements/></ids:specification>'
const latin = (s: string): Uint8Array => Uint8Array.from([...s].map((c) => c.charCodeAt(0)))

describe('a file of requirements from outside', () => {
  it('opens in the letters it was saved with', () => {
    const of = (x: Uint8Array): string | undefined => { const r = openIds(x); return r.ok ? r.doc.title : r.why }
    expect(of(b(IDS(SPEC)))).toBe('Ñandú'); expect(of(b(`\uFEFF${IDS(SPEC)}`))).toBe('Ñandú')
    expect(of(latin(`<?xml version="1.0" encoding="ISO-8859-1"?>${IDS(SPEC)}`))).toBe('Ñandú')
    const wide = new Uint8Array(new Uint16Array([...`\uFEFF${IDS(SPEC)}`].map((c) => c.charCodeAt(0))).buffer); expect(of(wide)).toBe('Ñandú')
  })
  it('says what it is when it is not one', () => {
    const why = (s: string | Uint8Array): unknown => { const { ok: _, ...r } = openIds(typeof s === 'string' ? b(s) : s) as { ok: boolean }; return r }
    expect(why('')).toEqual({ why: 'empty' }); expect(why('  \n')).toEqual({ why: 'empty' })
    expect(why(new Uint8Array([0x50, 0x4b, 3, 4, 1]))).toEqual({ why: 'zip' }); expect(why('%PDF-1.7')).toEqual({ why: 'pdf' }); expect(why('ISO-10303-21;\nHEADER;')).toEqual({ why: 'ifc' })
    expect(why('<!DOCTYPE html><p>404')).toEqual({ why: 'web' }); expect(why('<?xml version="1.0"?>\n<html><body/></html>')).toEqual({ why: 'web' })
    expect(why('name;value')).toEqual({ why: 'text' }); expect(why('<Markup><Topic/></Markup>')).toEqual({ why: 'other-xml', root: 'Markup' })
    expect(why(IDS(''))).toEqual({ why: 'no-rules' }); expect(why(IDS(SPEC).slice(0, -20))).toMatchObject({ why: 'broken' })
  })
})
