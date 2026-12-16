import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseOsmFeatures } from './osm-features'
import { osmApiToOverpass } from './osm-api-source'
import { closableOuter, ringGapM, MAX_CLOSING_GAP_M } from './multipolygon'

// T-361: at Vielha the OSM API (the Overpass fallback) sent the Garona's
// riverbank relation without the member ways outside the box. The open chain
// was closed with a straight line and the "river" covered the town.
const reply = JSON.parse(readFileSync(join(__dirname, '__fixtures__', 'vielha-riverbank-api.json'), 'utf8'))

describe('open water relations (T-361)', () => {
  it('draws no water polygon from a riverbank relation missing members', () => {
    const elements = osmApiToOverpass([reply])
    const drops: string[] = []
    const f = parseOsmFeatures({ elements }, { onDrop: (d) => drops.push(d.reason) })
    expect(f.some((x) => x.kind === 'water')).toBe(false)
    expect(drops).toContain('relation-rings-open')
    // The town around it is untouched.
    expect(f.some((x) => x.kind === 'building')).toBe(true)
  })

  it('still closes a chain whose ends nearly meet (a mapping slip)', () => {
    const chain = [
      { lat: 42.7, lon: 0.79 }, { lat: 42.7, lon: 0.791 }, { lat: 42.701, lon: 0.791 },
      { lat: 42.701, lon: 0.79 }, { lat: 42.70005, lon: 0.79 },
    ]
    expect(ringGapM(chain)).toBeLessThan(MAX_CLOSING_GAP_M)
    expect(closableOuter(chain)).toBe(true)
    const f = parseOsmFeatures({ elements: [{
      type: 'relation', id: 1, tags: { type: 'multipolygon', natural: 'water' },
      members: [{ type: 'way', ref: 1, role: 'outer', geometry: chain }],
    }] })
    expect(f.filter((x) => x.kind === 'water')).toHaveLength(1)
  })

  it('refuses a chain whose ends are hundreds of metres apart', () => {
    expect(closableOuter([{ lat: 42.695, lon: 0.79 }, { lat: 42.71, lon: 0.791 }])).toBe(false)
  })
})
