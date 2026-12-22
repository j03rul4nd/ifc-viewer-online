import { describe, it, expect } from 'vitest'
import { installSplatCinematics } from './splat-cinematic'
import { withRegisteredLayers } from '../cinematic/tracks'
import { useSplatStore, IDENTITY_SPLAT_TRANSFORM } from '../../stores/splatStore'

describe('splat layers on the cinematic timeline', () => {
  it('register on add, unregister on remove', () => {
    const off = installSplatCinematics()
    const n0 = withRegisteredLayers({}).splat?.length ?? 0
    useSplatStore.getState().add({ id: 'splat-t', name: 'x', count: 1, anchored: false, visible: true, opacity: 1, reveal: 1, transform: { ...IDENTITY_SPLAT_TRANSFORM } })
    const reg = withRegisteredLayers({}).splat ?? []
    expect(reg.length).toBe(n0 + 1)
    // No live handle behind the entry: driving it is a harmless no-op.
    expect(() => { reg[reg.length - 1].setOpacity(0.3); reg[reg.length - 1].restore?.() }).not.toThrow()
    useSplatStore.getState().remove('splat-t')
    expect(withRegisteredLayers({}).splat?.length ?? 0).toBe(n0)
    off()
  })
})
