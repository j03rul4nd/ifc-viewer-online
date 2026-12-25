import { describe, expect, it } from 'vitest'
import { cleanInterior, DEFAULT_INTERIOR, interiorToParam, parseInterior } from './scene-interior'
import { sceneToQuery, validateSceneDoc } from './scene-doc'
import { parseAppUrlParams } from '../url-params'

describe('the light inside, in a scene', () => {
  it('goes from the scene to the link and back', () => {
    const v = validateSceneDoc({ format: 'ifc-viewer-scene', v: 1, meta: { title: 'x' }, models: [{ url: '/a.ifc' }], view: { map: '1', interior: { on: false, level: 9, kelvin: 3000 } } })
    if (!v.ok) throw new Error('not valid')
    expect(v.doc.view.interior).toEqual({ on: false, level: 1.8, kelvin: 3000 })
    const q = sceneToQuery(v.doc)
    expect(q.get('interior')).toBe('off,1.8,3000')
    expect(parseAppUrlParams(`?${q}`).interior).toEqual(v.doc.view.interior)
    expect(sceneToQuery({ ...v.doc, view: { interior: DEFAULT_INTERIOR } }).get('interior')).toBeNull()
  })

  it('makes a whole setting of half a one, and nothing of nonsense', () => {
    expect(parseInterior('on')).toEqual(DEFAULT_INTERIOR)
    expect(parseInterior('maybe,1')).toBeUndefined()
    expect(parseInterior(null)).toBeUndefined()
    expect(cleanInterior([])).toBeNull()
    expect(cleanInterior({ level: 'x' })).toEqual(DEFAULT_INTERIOR)
    expect(parseInterior(interiorToParam({ on: true, level: 0.5, kelvin: 6000 }))).toEqual({ on: true, level: 0.5, kelvin: 6000 })
  })
})
