import { expect, it } from 'vitest'
import * as THREE from 'three'
import { buildLinearLayer, solveSceneVertical } from './osm-scene'
import { metresToNormalized } from './geo-math'
import { parseOsmFeatures } from './osm-features'

// Barcelona, Ronda Litoral by the Vila Olímpica: a slip road leaves an open cutting and
// two carriageways part at its mouth. One of the pieces came out with two stations at
// the same point, and its joint, as a share of nothing, reached ten thousand kilometres:
// two dark lines across the sea. (OpenStreetMap contributors, ODbL.)
const way = (id: number, tags: Record<string, string>, geometry: number[][]) => ({ type: 'way', id, tags, geometry: geometry.map(([lat, lon]) => ({ lat, lon })) })
const ELEMENTS = [
  way(126464284, { highway: 'trunk_link', layer: '-1', lanes: '1', oneway: 'yes' }, [[41.3861953, 2.1936417], [41.3858133, 2.193127], [41.3854528, 2.1925883], [41.385211, 2.1921774], [41.3850059, 2.1917536], [41.3847681, 2.1911796]]),
  way(283764984, { highway: 'trunk', lanes: '3', oneway: 'yes' }, [[41.3847681, 2.1911796], [41.3840458, 2.1897453], [41.3832489, 2.1880118], [41.3829879, 2.1874469]]),
  way(906391079, { highway: 'trunk', lanes: '2', oneway: 'yes' }, [[41.3862834, 2.1936284], [41.3859312, 2.1931604], [41.3855767, 2.1926563], [41.3852969, 2.1922022], [41.3850372, 2.191714], [41.3847681, 2.1911796]]),
]

it('no piece of road runs away where two of its stations are one point', () => {
  const widths: Record<string, number> = { w126464284: 5.7, w283764984: 10.2, w906391079: 7 }
  const roads = parseOsmFeatures({ elements: ELEMENTS }).filter((f) => f.kind === 'road').map((f) => ({ ...f, widthM: widths[f.id] ?? f.widthM }))
  expect(roads).toHaveLength(3)
  const opts = { anchorLat: 41.3835, anchorLon: 2.196, quality: 'detailed' as const }
  const layer = buildLinearLayer(roads, 'road', { ...opts, vertical: solveSceneVertical(roads, opts) })!
  const km = 1000 * metresToNormalized(41.3835)
  layer.object.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh) return
    const p = o.geometry.getAttribute('position')
    for (let i = 0; i < p.count; i++) expect(Math.abs(p.getX(i)) / km).toBeLessThan(5)
  })
})
