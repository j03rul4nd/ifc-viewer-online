import { describe, it, expect } from 'vitest'
import { createPointCloudMaterial } from './pc-material'
import { DEFAULT_DISPLAY } from './pc-types'

describe('scan RGB colour space', () => {
  it('decodes sRGB scan colours before the output encode (no pastel wash)', () => {
    const m = createPointCloudMaterial(DEFAULT_DISPLAY, 1)
    expect(m.vertexShader).toMatch(/vColor = srgbToLinear3\(pcColor\)/)
    expect(m.fragmentShader).toMatch(/colorspace_fragment/)
    m.dispose()
  })
})
