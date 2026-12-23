import { describe, expect, it } from 'vitest'
import { groundSamplesZ, samplePatchM, type GroundSamples } from './ground-samples'
import { createGroundFrame } from './ground-frame'
import { coarseMosaicOrigin, COARSE_DEM_PX, latticeSurfaceN, type CoarseDem } from './coarse-dem'
import { latLonToNormalized } from './geo-math'

const LAT = 41.39
const at = latLonToNormalized(LAT, 2.17)
const centre = { nx: at.nx, ny: at.ny }
const n = 2 ** 12
const heights = new Float32Array(COARSE_DEM_PX ** 2)
for (let i = 0; i < heights.length; i++) heights[i] = 50 + 20 * Math.sin(i / 97)
const coarse: CoarseDem = {
  zoom: 12, ...coarseMosaicOrigin((at.nx + 0.5) * n, (0.5 - at.ny) * n), size: COARSE_DEM_PX, heights, minM: 30, maxM: 70,
}
const grid = 4
const patch = Float32Array.from({ length: 25 }, (_, i) => 100 + i)
const samples = { centre, sizeN: 1e-4, grid, heights: patch, coarse }

describe('ground-samples', () => {
  it('reads the patch inside it, north edge first, and the coarse relief outside', () => {
    expect(samplePatchM(samples, centre.nx - 5e-5, centre.ny + 5e-5)).toBeCloseTo(100)
    expect(samplePatchM(samples, centre.nx, centre.ny)).toBeCloseTo(112)
    expect(samplePatchM(samples, centre.nx + 2e-4, centre.ny)).toBe(latticeSurfaceN(coarse, centre.nx + 2e-4, centre.ny))
    expect(samplePatchM({ ...samples, coarse: null }, centre.nx + 2e-4, centre.ny)).toBeCloseTo(114)
  })

  it('gives a worker the same scene z as the page\'s ground frame', () => {
    const frame = createGroundFrame({
      anchorLat: LAT, anchorElevationM: 107, exaggeration: 2,
      sampleGroundM: (nx, ny) => samplePatchM(samples, nx, ny),
    })
    const g: GroundSamples = { ...samples, version: 1, anchorElevationM: 107, mToN: frame.mToN, exaggeration: 2 }
    for (const d of [-3e-4, -2e-5, 0, 1.3e-5, 4e-4]) {
      expect(groundSamplesZ(g, centre.nx + d, centre.ny - d / 2)).toBe(frame.groundZ(centre.nx + d, centre.ny - d / 2))
    }
    expect(groundSamplesZ({ ...g, coarse: null, heights: patch.map(() => NaN) }, centre.nx, centre.ny)).toBe(0)
  })
})
