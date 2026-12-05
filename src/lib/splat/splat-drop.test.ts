import { describe, it, expect, vi } from 'vitest'
import { openSplatDrop, splatFailureOf } from './splat-drop'
import { SplatBudgetError } from './splat-layer'

describe('splat failures are reported, never silent', () => {
  it('classifies budget, georef and other errors', () => {
    expect(splatFailureOf('a.spz', new SplatBudgetError(2_000_000, 1_000_000))).toEqual({ file: 'a.spz', reason: 'tooManySplats', count: 2_000_000, max: 1_000_000 })
    expect(splatFailureOf('a.spz', new Error('georef: missing or invalid epsg'))).toMatchObject({ reason: 'georef' })
    expect(splatFailureOf('a.spz', new SyntaxError('Unexpected token'))).toMatchObject({ reason: 'georef' })
    expect(splatFailureOf('a.spz', new Error('decode failed'))).toEqual({ file: 'a.spz', reason: 'failed', detail: 'decode failed' })
  })

  it('reports every splat when there is no viewer to place it in', async () => {
    const onError = vi.fn()
    const file = new File([new Uint8Array(8)], 'slope.spz')
    await openSplatDrop({ splats: [file], plys: [], georefs: [], rest: [] }, () => null, onError)
    expect(onError).toHaveBeenCalledWith({ file: 'slope.spz', reason: 'noViewer' })
  })
})
