// ─── building-mesh tests ──────────────────────────────────────────────────────
// The regression these exist for: footprints were triangulated in NORMALIZED
// units, where a 20 m wall is ~3e-8. That is close enough to earcut's
// degeneracy epsilon that most real footprints collapsed to zero triangles and
// were silently dropped — a whole city block rendered as a handful of blocks.

import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { buildBuildingsGeometry, canopyPosts, fitStoreys, orientedFootprint, standingFloorM } from './building-mesh'
import type { BuildingFootprint } from './buildings'

/** Square footprint of `sizeM` metres, anchored near Barcelona. */
function squareFootprint(id: string, sizeM: number, heightM = 12): BuildingFootprint {
  const lat = 41.3874
  const lon = 2.1686
  const dLat = sizeM / 111_132
  const dLon = sizeM / (111_320 * Math.cos((lat * Math.PI) / 180))
  return {
    id,
    ring: [
      { lat, lon },
      { lat, lon: lon + dLon },
      { lat: lat + dLat, lon: lon + dLon },
      { lat: lat + dLat, lon },
    ],
    height: { heightM, minHeightM: 0, estimated: false },
  }
}

const OPTS = { anchorLat: 41.3874 }

/** A perimeter block: a 60 m square with a 30 m courtyard cut out of it. */
function courtyardBlock(): BuildingFootprint & { holes: Array<Array<{ lat: number; lon: number }>> } {
  const outer = squareFootprint('court', 60, 20)
  const lat = 41.3874 + 15 / 111_132
  const lon = 2.1686 + 15 / (111_320 * Math.cos((41.3874 * Math.PI) / 180))
  const inner = squareFootprint('void', 30, 20).ring.map((p) => ({
    lat: p.lat - 41.3874 + lat, lon: p.lon - 2.1686 + lon,
  }))
  return { ...outer, holes: [inner] }
}

describe('courtyards', () => {
  const centre = (() => {
    const b = courtyardBlock()
    const xs = b.holes[0].map((p) => p.lon)
    const ys = b.holes[0].map((p) => p.lat)
    return { lat: (Math.min(...ys) + Math.max(...ys)) / 2, lon: (Math.min(...xs) + Math.max(...xs)) / 2 }
  })()

  for (const detail of ['simple', 'detailed'] as const) {
    it(`leaves the courtyard open to the sky (${detail})`, async () => {
      const { latLonToNormalized } = await import('./geo-math')
      const g = buildBuildingsGeometry([courtyardBlock()], { ...OPTS, detail })!.geometry
      const pos = g.getAttribute('position')
      const c = latLonToNormalized(centre.lat, centre.lon)
      const top = Math.max(...Array.from({ length: pos.count }, (_, i) => pos.getZ(i)))
      // No roof triangle may cover the courtyard centre.
      let covered = false
      for (let i = 0; i < pos.count; i += 3) {
        const a = [pos.getX(i), pos.getY(i)], b = [pos.getX(i + 1), pos.getY(i + 1)], d = [pos.getX(i + 2), pos.getY(i + 2)]
        if (Math.min(pos.getZ(i), pos.getZ(i + 1), pos.getZ(i + 2)) < top * 0.5) continue
        const sgn = (p: number[], q: number[], r: number[]) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1])
        const s1 = sgn([c.nx, c.ny], a, b), s2 = sgn([c.nx, c.ny], b, d), s3 = sgn([c.nx, c.ny], d, a)
        if ((s1 < 0 && s2 < 0 && s3 < 0) || (s1 > 0 && s2 > 0 && s3 > 0)) covered = true
      }
      expect(covered).toBe(false)
    })
  }

  it('gives the courtyard walls that face INTO it', async () => {
    const { latLonToNormalized } = await import('./geo-math')
    const g = buildBuildingsGeometry([courtyardBlock()], { ...OPTS, detail: 'detailed' })!.geometry
    const pos = g.getAttribute('position')
    const nor = g.getAttribute('normal')
    const c = latLonToNormalized(centre.lat, centre.lon)
    const halfVoid = 15 / (111_320 * Math.cos((41.3874 * Math.PI) / 180))
    let inward = 0
    for (let i = 0; i < pos.count; i++) {
      if (nor.getZ(i) !== 0) continue
      const dx = pos.getX(i) - c.nx, dy = pos.getY(i) - c.ny
      // Vertices on the courtyard wall, whose normal points back at its centre.
      if (Math.max(Math.abs(dx), Math.abs(dy)) < halfVoid * 1.3 && dx * nor.getX(i) + dy * nor.getY(i) < 0) inward++
    }
    expect(inward).toBeGreaterThan(0)
  })
})

describe('buildBuildingsGeometry', () => {
  it('builds geometry for a realistic 20 m footprint (the precision regression)', () => {
    const result = buildBuildingsGeometry([squareFootprint('a', 20)], OPTS)
    expect(result).not.toBeNull()
    expect(result!.count).toBe(1)
    expect(result!.geometry.getAttribute('position').count).toBeGreaterThan(0)
  })

  it('tags every vertex with its own building height (night landmark lighting)', () => {
    const r = buildBuildingsGeometry([squareFootprint('low', 20, 12), squareFootprint('tower', 20, 95)], OPTS)!
    const tops = r.geometry.getAttribute('aTopH')
    expect(tops.count).toBe(r.geometry.getAttribute('position').count)
    const values = new Set(Array.from({ length: tops.count }, (_, i) => tops.getX(i)))
    expect(values).toEqual(new Set([12, 95]))
  })

  it('keeps EVERY building in a dense block, not a fraction of them', () => {
    // 200 small footprints — before the fix the vast majority were dropped.
    const many = Array.from({ length: 200 }, (_, i) => squareFootprint(`b${i}`, 12 + (i % 7)))
    const result = buildBuildingsGeometry(many, OPTS)
    expect(result!.count).toBe(200)
  })

  it('survives footprints down to a few metres across', () => {
    for (const size of [3, 5, 8, 50, 200]) {
      const r = buildBuildingsGeometry([squareFootprint(`s${size}`, size)], OPTS)
      expect(r, `dropped a ${size} m footprint`).not.toBeNull()
      expect(r!.count).toBe(1)
    }
  })

  it('emits matching position, normal and colour attributes', () => {
    const g = buildBuildingsGeometry([squareFootprint('a', 20)], OPTS)!.geometry
    const pos = g.getAttribute('position').count
    expect(g.getAttribute('normal').count).toBe(pos)
    expect(g.getAttribute('color').count).toBe(pos)
  })

  it('produces both a roof cap and walls', () => {
    // A square: roof cap = 2 triangles (6 verts); walls = 4 edges x 2
    // triangles x 3 verts = 24. Non-indexed, so 30 vertices in total.
    const g = buildBuildingsGeometry([squareFootprint('a', 20)], OPTS)!.geometry
    expect(g.getAttribute('position').count).toBe(30)
  })

  it('extrudes upward — the roof sits above the base', () => {
    const g = buildBuildingsGeometry([squareFootprint('a', 20, 30)], OPTS)!.geometry
    const pos = g.getAttribute('position')
    let minZ = Infinity
    let maxZ = -Infinity
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i)
      if (z < minZ) minZ = z
      if (z > maxZ) maxZ = z
    }
    expect(maxZ).toBeGreaterThan(minZ)
    // Taller building → taller extrusion.
    const tallerG = buildBuildingsGeometry([squareFootprint('a', 20, 60)], OPTS)!.geometry
    const tallerPos = tallerG.getAttribute('position')
    let tallerMax = -Infinity
    for (let i = 0; i < tallerPos.count; i++) tallerMax = Math.max(tallerMax, tallerPos.getZ(i))
    expect(tallerMax).toBeGreaterThan(maxZ)
  })

  it('handles both ring windings identically', () => {
    const cw = squareFootprint('cw', 20)
    const ccw: BuildingFootprint = { ...cw, ring: [...cw.ring].reverse() }
    const a = buildBuildingsGeometry([cw], OPTS)!
    const b = buildBuildingsGeometry([ccw], OPTS)!
    expect(a.geometry.getAttribute('position').count)
      .toBe(b.geometry.getAttribute('position').count)
  })

  it('sits buildings on the sampled ground when terrain is present', () => {
    const flat = buildBuildingsGeometry([squareFootprint('a', 20)], OPTS)!.geometry
    const raised = buildBuildingsGeometry([squareFootprint('a', 20)], {
      ...OPTS,
      sampleGroundM: () => 500,
      anchorElevationM: 0,
    })!.geometry
    const topOf = (g: typeof flat): number => {
      const p = g.getAttribute('position')
      let max = -Infinity
      for (let i = 0; i < p.count; i++) max = Math.max(max, p.getZ(i))
      return max
    }
    expect(topOf(raised)).toBeGreaterThan(topOf(flat))
  })

  it('counts estimated heights separately from surveyed ones', () => {
    const surveyed = squareFootprint('a', 20)
    const guessed: BuildingFootprint = {
      ...squareFootprint('b', 20),
      height: { heightM: 12, minHeightM: 0, estimated: true },
    }
    const r = buildBuildingsGeometry([surveyed, guessed], OPTS)!
    expect(r.count).toBe(2)
    expect(r.estimatedCount).toBe(1)
  })

  it('returns null rather than an empty mesh when nothing is usable', () => {
    expect(buildBuildingsGeometry([], OPTS)).toBeNull()
    const degenerate: BuildingFootprint = {
      id: 'd',
      ring: [{ lat: 41, lon: 2 }, { lat: 41, lon: 2 }, { lat: 41, lon: 2 }],
      height: { heightM: 10, minHeightM: 0, estimated: true },
    }
    expect(buildBuildingsGeometry([degenerate], OPTS)).toBeNull()
  })

  it('skips a bad footprint without losing the good ones around it', () => {
    const degenerate: BuildingFootprint = {
      id: 'd',
      ring: [{ lat: 41, lon: 2 }, { lat: 41, lon: 2 }],
      height: { heightM: 10, minHeightM: 0, estimated: true },
    }
    const r = buildBuildingsGeometry([degenerate, squareFootprint('a', 20)], OPTS)!
    expect(r.count).toBe(1)
  })
})

describe('roof shapes', () => {
  const withStyle = (shape: 'flat' | 'gabled' | 'pyramidal', roofHeightM = 3) => ({
    ...squareFootprint('r', 20, 12),
    style: { roofShape: shape, roofHeightM },
  })

  it('a flat roof caps the extrusion at the top', () => {
    const g = buildBuildingsGeometry([withStyle('flat')], OPTS)!.geometry
    expect(g.getAttribute('position').count).toBe(30)
  })

  it('a gabled roof adds ridge geometry beyond the flat cap', () => {
    const flat = buildBuildingsGeometry([withStyle('flat')], OPTS)!.geometry
    const gabled = buildBuildingsGeometry([withStyle('gabled')], OPTS)!.geometry
    expect(gabled.getAttribute('position').count)
      .toBeGreaterThan(flat.getAttribute('position').count)
  })

  it('a pyramidal roof rises to a single apex', () => {
    const g = buildBuildingsGeometry([withStyle('pyramidal')], OPTS)!.geometry
    const p = g.getAttribute('position')
    let maxZ = -Infinity
    let atMax = 0
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i)
      if (z > maxZ + 1e-12) { maxZ = z; atMax = 1 } else if (Math.abs(z - maxZ) < 1e-12) atMax++
    }
    // Four apex vertices (one per fanned edge), all at the same point.
    expect(atMax).toBe(4)
  })

  it('never exceeds the tagged total height — the roof eats into it', () => {
    const top = (shape: 'flat' | 'gabled' | 'pyramidal'): number => {
      const p = buildBuildingsGeometry([withStyle(shape)], OPTS)!.geometry.getAttribute('position')
      let max = -Infinity
      for (let i = 0; i < p.count; i++) max = Math.max(max, p.getZ(i))
      return max
    }
    expect(top('gabled')).toBeCloseTo(top('flat'), 12)
    expect(top('pyramidal')).toBeCloseTo(top('flat'), 12)
  })

  it('clamps an absurd roof height to half the building', () => {
    // roof:height 999 on a 12 m building must not invert the walls.
    const g = buildBuildingsGeometry([withStyle('gabled', 999)], OPTS)!.geometry
    const p = g.getAttribute('position')
    let min = Infinity
    let max = -Infinity
    for (let i = 0; i < p.count; i++) { min = Math.min(min, p.getZ(i)); max = Math.max(max, p.getZ(i)) }
    expect(max).toBeGreaterThan(min)
  })

  it('gives simple detail the roofs of its region, one per building and never one for all', () => {
    const many = Array.from({ length: 24 }, (_, i) => squareFootprint(`r${i}`, 20))
    const roofs = (anchorLat: number, anchorLon: number) => {
      const g = buildBuildingsGeometry(many, { ...OPTS, anchorLat, anchorLon })!.geometry
      const c = g.getAttribute('color'), n = g.getAttribute('normal'), out = new Set<string>()
      for (let i = 0; i < c.count; i++) if (n.getZ(i) > 0.9) out.add([c.getX(i), c.getY(i), c.getZ(i)].map((v) => v.toFixed(3)).join())
      return [...out].map((k) => k.split(',').map(Number))
    }
    const red = (list: number[][]) => list.filter((c) => c[0] > c[2] * 1.5).length / list.length
    const south = roofs(41.4, 2.17), west = roofs(48.85, 2.35)
    expect(south.length).toBeGreaterThan(2)
    expect(west.length).toBeGreaterThan(2)
    expect(red(south)).toBeGreaterThan(red(west))
  })

  it('tints roof and walls from tagged colours', () => {
    const plain = buildBuildingsGeometry([squareFootprint('a', 20)], { ...OPTS, contextTone: 'neutral' })!.geometry
    const tintedG = buildBuildingsGeometry([{
      ...squareFootprint('a', 20),
      style: { roofShape: 'flat', roofHeightM: 0, roofColor: '#ff0000', wallColor: '#0000ff' },
    }], OPTS)!.geometry
    const colorOf = (g: typeof plain, i: number): number[] => {
      const c = g.getAttribute('color')
      return [c.getX(i), c.getY(i), c.getZ(i)]
    }
    // A neutral context is greyscale; a tagged colour is not.
    const [pr, pg, pb] = colorOf(plain, 0)
    expect(pr).toBeCloseTo(pg, 9)
    expect(pg).toBeCloseTo(pb, 9)
    const [tr, tg] = colorOf(tintedG, 0)
    expect(tr).toBeGreaterThan(tg)
  })
})

describe('facade variation and storey banding', () => {
  it('gives a block many facade tones, not one flat grey', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({
      ...squareFootprint(`b${i}`, 20),
      id: `w${i}`,
    }))
    const g = buildBuildingsGeometry(many, OPTS)!.geometry
    const c = g.getAttribute('color')
    const wall = new Set<string>()
    // Sample wall vertices (they follow the 6 roof-cap vertices of each block).
    for (let i = 10; i < c.count; i += 30) {
      wall.add([c.getX(i), c.getY(i), c.getZ(i)].map((v) => v.toFixed(4)).join())
    }
    expect(wall.size).toBeGreaterThan(20)
  })

  it('is deterministic — the same block renders identically every time', () => {
    const f = { ...squareFootprint('a', 20), id: 'w7' }
    const colorsOf = (): number[] => {
      const c = buildBuildingsGeometry([f], OPTS)!.geometry.getAttribute('color')
      return Array.from({ length: c.count }, (_, i) => c.getX(i))
    }
    expect(colorsOf()).toEqual(colorsOf())
  })

  it('keeps facades muted — context must not out-shout the model', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({
      ...squareFootprint(`b${i}`, 20),
      id: `w${i}`,
    }))
    const c = buildBuildingsGeometry(many, OPTS)!.geometry.getAttribute('color')
    for (let i = 10; i < c.count; i += 30) {
      const [r, g, b] = [c.getX(i), c.getY(i), c.getZ(i)]
      expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(0.25)
    }
  })

  it('still lets a tagged wall colour win over the generated tone', () => {
    const tagged = buildBuildingsGeometry([{
      ...squareFootprint('a', 20),
      id: 'w1',
      style: { roofShape: 'flat' as const, roofHeightM: 0, wallColor: '#ff0000' },
    }], OPTS)!.geometry.getAttribute('color')
    // Wall vertices (after the 6 roof-cap ones) must be strongly red.
    const [r, g] = [tagged.getX(10), tagged.getY(10)]
    expect(r).toBeGreaterThan(g * 3)
  })
})

describe('facade detail levels', () => {
  const tower = {
    ...squareFootprint('a', 24),
    id: 'w1',
    height: { heightM: 32, minHeightM: 0, estimated: false },
  }

  it('models each storey when asked, and one quad per wall when not', () => {
    const simple = buildBuildingsGeometry([tower], OPTS)!.geometry
    const detailed = buildBuildingsGeometry([tower], { ...OPTS, detail: 'detailed' })!.geometry
    const verts = (g: THREE.BufferGeometry): number => g.getAttribute('position').count

    // 32 m ≈ 10 storeys, each two bands — an order of magnitude more wall.
    expect(verts(detailed)).toBeGreaterThan(verts(simple) * 4)
    // Still ONE merged geometry: the whole point is that detail costs
    // triangles, never draw calls.
    expect(detailed.groups.length).toBe(simple.groups.length)
  })

  it('gives the facade a rhythm instead of one flat gradient', () => {
    const lums = (detail: 'simple' | 'detailed'): number[] => {
      const g = buildBuildingsGeometry([tower], { ...OPTS, detail })!.geometry
      const pos = g.getAttribute('position')
      const col = g.getAttribute('color')
      const out: number[] = []
      for (let i = 0; i < pos.count; i++) {
        // Wall vertices only: the roof cap is the one facing straight up.
        if (g.getAttribute('normal').getZ(i) === 0) {
          out.push(Number((col.getX(i) + col.getY(i) + col.getZ(i)).toFixed(4)))
        }
      }
      return out
    }

    const simple = lums('simple')
    const detailed = lums('detailed')

    // Banding means several distinct tones up a wall, not a two-stop gradient.
    expect(new Set(detailed).size).toBeGreaterThan(new Set(simple).size)
    // And the darkest thing on the facade — ground-floor glazing — is darker
    // than anything the plain extrusion produces.
    expect(Math.min(...detailed)).toBeLessThan(Math.min(...simple))
  })

  it('keeps a tagged colour in charge at either level', () => {
    const red = {
      ...tower,
      style: { roofShape: 'flat' as const, roofHeightM: 0, wallColor: '#ff0000' },
    }
    for (const detail of ['simple', 'detailed'] as const) {
      const col = buildBuildingsGeometry([red], { ...OPTS, detail })!.geometry.getAttribute('color')
      let reddest = 0
      for (let i = 0; i < col.count; i++) {
        if (col.getX(i) > col.getY(i) * 3) reddest++
      }
      expect(reddest).toBeGreaterThan(0)
    }
  })

  it('does not explode on a 200-storey tower', () => {
    const spire = { ...tower, height: { heightM: 640, minHeightM: 0, estimated: false } }
    const g = buildBuildingsGeometry([spire], { ...OPTS, detail: 'detailed' })!.geometry
    // Banding is capped, so height cannot run the triangle budget away.
    expect(g.getAttribute('position').count).toBeLessThan(2000)
  })
})

describe('lit facades', () => {
  const block = {
    ...squareFootprint('a', 24),
    id: 'w1',
    height: { heightM: 28, minHeightM: 0, estimated: false },
  }

  it('leaves directional shading OUT when a shader will do the lighting', () => {
    // Unlit: opposite walls differ, because the sun is baked into the colours.
    const baked = buildBuildingsGeometry([block], OPTS)!.geometry
    // Lit: the same walls carry the same albedo, and the material shades them.
    const albedo = buildBuildingsGeometry([block], { ...OPTS, lit: true })!.geometry

    const wallTones = (g: THREE.BufferGeometry): Set<string> => {
      const n = g.getAttribute('normal')
      const c = g.getAttribute('color')
      const out = new Set<string>()
      for (let i = 0; i < c.count; i++) {
        if (n.getZ(i) === 0) out.add(c.getX(i).toFixed(4))
      }
      return out
    }

    // Baking a sun into four differently-oriented walls produces more distinct
    // tones than pure albedo does.
    expect(wallTones(baked).size).toBeGreaterThan(wallTones(albedo).size)
  })

  it('keeps the contact shading at grade — a lit building must not float', () => {
    const g = buildBuildingsGeometry([block], { ...OPTS, lit: true })!.geometry
    const pos = g.getAttribute('position')
    const nor = g.getAttribute('normal')
    const col = g.getAttribute('color')

    let lowest = Infinity, highest = -Infinity
    for (let i = 0; i < pos.count; i++) {
      if (nor.getZ(i) !== 0) continue
      lowest = Math.min(lowest, pos.getZ(i))
      highest = Math.max(highest, pos.getZ(i))
    }
    let atBase = 0, atTop = 0
    for (let i = 0; i < pos.count; i++) {
      if (nor.getZ(i) !== 0) continue
      if (pos.getZ(i) === lowest) atBase = Math.max(atBase, col.getX(i))
      if (pos.getZ(i) === highest) atTop = Math.max(atTop, col.getX(i))
    }
    expect(atBase).toBeLessThan(atTop)
  })

  it('sets a parapet on detailed flat roofs, and none on simple ones', () => {
    const roofZ = (detail: 'simple' | 'detailed'): number => {
      const g = buildBuildingsGeometry([block], { ...OPTS, detail })!.geometry
      const pos = g.getAttribute('position')
      const nor = g.getAttribute('normal')
      let z = -Infinity
      for (let i = 0; i < pos.count; i++) {
        if (nor.getZ(i) === 1) z = Math.max(z, pos.getZ(i))
      }
      return z
    }
    const wallTop = (detail: 'simple' | 'detailed'): number => {
      const g = buildBuildingsGeometry([block], { ...OPTS, detail })!.geometry
      const pos = g.getAttribute('position')
      const nor = g.getAttribute('normal')
      let z = -Infinity
      for (let i = 0; i < pos.count; i++) {
        if (nor.getZ(i) === 0) z = Math.max(z, pos.getZ(i))
      }
      return z
    }
    // Simple: roof deck is flush with the top of the wall.
    expect(roofZ('simple')).toBeCloseTo(wallTop('simple'), 12)
    // Detailed: the wall carries on above the deck as an upstand.
    expect(roofZ('detailed')).toBeLessThan(wallTop('detailed'))
  })
})

describe('hit-testing a merged neighbourhood', () => {
  it('reports which slice of the buffer each building owns', () => {
    const a = { ...squareFootprint('a', 20), id: 'w1' }
    const b = { ...squareFootprint('b', 20), id: 'w2' }
    const built = buildBuildingsGeometry([a, b], OPTS)!

    expect(built.ranges).toHaveLength(2)
    expect(built.ranges[0].id).toBe('w1')
    expect(built.ranges[1].id).toBe('w2')
    // Contiguous and in order — that is what lets a hit be binary-searched.
    expect(built.ranges[0].start).toBe(0)
    expect(built.ranges[0].end).toBe(built.ranges[1].start)
    expect(built.ranges[1].end).toBe(built.geometry.getAttribute('position').count)
  })

  it('skips buildings with no id rather than mis-attributing them', () => {
    const anon = { ...squareFootprint('a', 20), id: undefined }
    const named = { ...squareFootprint('b', 20), id: 'w2' }
    const built = buildBuildingsGeometry([anon, named], OPTS)!
    expect(built.ranges.map((r) => r.id)).toEqual(['w2'])
  })
})

describe('context palette and tone', () => {
  /** Every distinct wall colour in the merged buffer. */
  const tones = (g: THREE.BufferGeometry): Set<string> => {
    const c = g.getAttribute('color')
    const out = new Set<string>()
    for (let i = 0; i < c.count; i++) {
      out.add([c.getX(i), c.getY(i), c.getZ(i)].map((n) => n.toFixed(3)).join())
    }
    return out
  }

  const block = (n: number): BuildingFootprint[] =>
    Array.from({ length: n }, (_, i) => squareFootprint(`b${i}`, 16, 10 + (i % 5)))

  it('paints the same block differently in Kyoto and in Barcelona', () => {
    // The regression this closes: with no longitude, one list of six European
    // renders painted the planet, and a street in Japan came out a Dutch suburb.
    const kyoto = buildBuildingsGeometry(block(24), { anchorLat: 34.99, anchorLon: 135.78 })!
    const bcn = buildBuildingsGeometry(block(24), { anchorLat: 41.38, anchorLon: 2.17 })!
    expect([...tones(kyoto.geometry)].join('|')).not.toBe([...tones(bcn.geometry)].join('|'))
  })

  it('behaves exactly as before when nobody says where it is', () => {
    const a = buildBuildingsGeometry(block(12), OPTS)!
    const b = buildBuildingsGeometry(block(12), { anchorLat: 41.3874 })!
    expect([...tones(a.geometry)]).toEqual([...tones(b.geometry)])
  })

  it('gives a temple the roof it is known for, without a roof tag', () => {
    const plain = buildBuildingsGeometry(
      [squareFootprint('t', 20, 12)], { anchorLat: 34.99, anchorLon: 135.78 },
    )!
    const temple = buildBuildingsGeometry([{
      ...squareFootprint('t', 20, 12),
      style: { roofShape: 'flat', roofHeightM: 0, use: 'temple' },
    }], { anchorLat: 34.99, anchorLon: 135.78 })!
    // A pitched roof is more geometry than a flat cap, and a temple gets one.
    expect(temple.geometry.getAttribute('position').count)
      .toBeGreaterThan(plain.geometry.getAttribute('position').count)
  })

  it('still lets a tagged roof shape win over anything inferred', () => {
    const tagged = buildBuildingsGeometry([{
      ...squareFootprint('t', 20, 12),
      style: { roofShape: 'flat', roofHeightM: 0, roofTagged: true, use: 'house' },
    }], { anchorLat: 34.99, anchorLon: 135.78 })!
    // 30 vertices is the flat-capped square from the roof-shape tests above.
    expect(tagged.geometry.getAttribute('position').count).toBe(30)
  })

  it('drains the colour in the discreet treatment but keeps the massing', () => {
    const natural = buildBuildingsGeometry(block(24), { anchorLat: 34.99, anchorLon: 135.78 })!
    const neutral = buildBuildingsGeometry(
      block(24), { anchorLat: 34.99, anchorLon: 135.78, contextTone: 'neutral' },
    )!
    // Same skyline, same footprints — only the paint changes.
    expect(neutral.geometry.getAttribute('position').count)
      .toBe(natural.geometry.getAttribute('position').count)
    expect(tones(neutral.geometry).size).toBeLessThan(tones(natural.geometry).size)
  })

  it('keeps an inferred pitched roof on top of the building that has it', () => {
    // THE KYOTO SHARD. A 5 m shrine at Kiyomizu-dera came out as a 1.1 km dark
    // blade across the map. `building=shrine` in east Asia infers a PYRAMIDAL
    // roof, whose apex sits at the ring's centroid — and the centroid was
    // computed by shoelace on ABSOLUTE normalized coordinates, where the whole
    // ring spans ~1e-7 at an offset of ~0.38. The terms cancel to the last bits
    // of a double and the quotient lands anywhere; measured, 1151 m away.
    //
    // Only an INFERRED pitched roof reads the centroid, so every flat-roofed
    // block was fine and this survived until a site full of shrines rendered.
    // A small building is the sharp case: the smaller the ring, the worse the
    // cancellation, so this must not be relaxed into a large footprint.
    const lat = 34.9953251
    const lon = 135.7850208
    const sizeM = 4.65
    const dLat = sizeM / 111_132
    const dLon = sizeM / (111_320 * Math.cos((lat * Math.PI) / 180))
    const shrine = {
      id: 'w339277293',
      ring: [
        { lat, lon },
        { lat, lon: lon + dLon },
        { lat: lat + dLat, lon: lon + dLon },
        { lat: lat + dLat, lon },
      ],
      height: { heightM: 8, minHeightM: 0, estimated: true },
      // `roofTagged` absent and the shape left flat is exactly what the OSM
      // parser emits for an untagged roof, so the shape is INFERRED here —
      // which is the only path that reads the centroid.
      style: { roofShape: 'flat' as const, roofHeightM: 0, use: 'shrine' as const },
    }
    for (const detail of ['simple', 'detailed'] as const) {
      const g = buildBuildingsGeometry(
        [shrine], { anchorLat: lat, anchorLon: lon, detail },
      )!
      const pos = g.geometry.getAttribute('position')
      // The building is 4.65 m across; nothing it emits may be more than a few
      // metres from it. Compared in normalized units against the ring's own
      // extent, so the assertion means the same thing at any latitude.
      let minX = Infinity; let maxX = -Infinity
      let minY = Infinity; let maxY = -Infinity
      for (let i = 0; i < pos.count; i++) {
        minX = Math.min(minX, pos.getX(i)); maxX = Math.max(maxX, pos.getX(i))
        minY = Math.min(minY, pos.getY(i)); maxY = Math.max(maxY, pos.getY(i))
      }
      const span = Math.max(maxX - minX, maxY - minY)
      const ringSpan = Math.max(
        ...shrine.ring.map((p) => p.lon)) - Math.min(...shrine.ring.map((p) => p.lon),
      )
      // Generous: three ring-widths still catches a shard by two orders.
      expect(span).toBeLessThan(ringSpan * 3 * (Math.PI / 180) / (2 * Math.PI))
    }
  })

  it('overrides even a tagged colour when the context must stay quiet', () => {
    const loud = [{
      ...squareFootprint('c', 20, 12),
      style: { roofShape: 'flat' as const, roofHeightM: 0, wallColor: '#ff0000' },
    }]
    const g = buildBuildingsGeometry(loud, { anchorLat: 41.38, contextTone: 'neutral' })!
    const c = g.geometry.getAttribute('color')
    for (let i = 0; i < c.count; i++) {
      // Nothing red survives: a discreet context that lets one building shout
      // is not discreet.
      expect(c.getX(i) - c.getZ(i)).toBeLessThan(0.2)
    }
  })
})

describe('a triumphal arch is its opening', () => {
  // The Arc de Triomf is `building=triumphal_arch` with `height=29` and a
  // 38-vertex traced outline. Extruded like any other footprint it is a 29 m
  // brick cube — the one building on the site everybody recognises, drawn as
  // the one thing it is not.

  const LAT = 41.3909
  const LON = 2.1805

  /** A `wideM` x `deepM` monument, optionally turned off the world axes. */
  const arch = (wideM: number, deepM: number, turnDeg = 0, monument = true) => {
    const mLat = 111_132
    const mLon = 111_320 * Math.cos((LAT * Math.PI) / 180)
    const c = Math.cos((turnDeg * Math.PI) / 180)
    const s = Math.sin((turnDeg * Math.PI) / 180)
    const corners: Array<[number, number]> = [
      [-wideM / 2, -deepM / 2], [wideM / 2, -deepM / 2],
      [wideM / 2, deepM / 2], [-wideM / 2, deepM / 2],
    ]
    return {
      id: 'arc',
      ring: corners.map(([x, y]) => ({
        lat: LAT + (x * s + y * c) / mLat,
        lon: LON + (x * c - y * s) / mLon,
      })),
      height: { heightM: 29, minHeightM: 0, estimated: false },
      style: {
        roofShape: 'flat' as const, roofHeightM: 0,
        ...(monument ? { monument: 'arch' as const } : {}),
      },
    }
  }

  /** Every triangle whose PLAN projection covers (x, y), with its z and normal. */
  const covering = (
    g: THREE.BufferGeometry, x: number, y: number,
  ): Array<{ z: number; nz: number }> => {
    const pos = g.getAttribute('position')
    const nor = g.getAttribute('normal')
    const out: Array<{ z: number; nz: number }> = []
    for (let i = 0; i < pos.count; i += 3) {
      const ax = pos.getX(i); const ay = pos.getY(i)
      const bx = pos.getX(i + 1); const by = pos.getY(i + 1)
      const cx = pos.getX(i + 2); const cy = pos.getY(i + 2)
      const den = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
      if (Math.abs(den) < 1e-20) continue        // a vertical wall has no plan area
      const u = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / den
      const v = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / den
      if (u < 0 || v < 0 || u + v > 1) continue
      out.push({
        z: (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3,
        nz: nor.getZ(i),
      })
    }
    return out.sort((p, q) => p.z - q.z)
  }

  const planCentre = (g: THREE.BufferGeometry): { x: number; y: number } => {
    g.computeBoundingBox()
    const b = g.boundingBox!
    return { x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2 }
  }

  it('leaves a hole through the middle, under a curved head', () => {
    const built = buildBuildingsGeometry([arch(30, 12)], OPTS)!
    expect(built.count).toBe(1)
    const c = planCentre(built.geometry)
    const hits = covering(built.geometry, c.x, c.y)
    expect(hits.length, 'nothing over the passage at all').toBeGreaterThan(0)

    built.geometry.computeBoundingBox()
    const top = built.geometry.boundingBox!.max.z
    // The lowest thing over the middle of the passage is the soffit, which is
    // the crown of the arch — well below the top of the monument, and facing
    // down. A solid extrusion has only its roof up there.
    expect(hits[0].nz, 'the soffit faces down into the passage').toBeLessThan(0)
    expect(hits[0].z).toBeLessThan(top * 0.999)
  })

  it('is a solid block without the tag — the A/B this exists for', () => {
    const solid = buildBuildingsGeometry([arch(30, 12, 0, false)], OPTS)!
    const c = planCentre(solid.geometry)
    const hits = covering(solid.geometry, c.x, c.y)
    solid.geometry.computeBoundingBox()
    const top = solid.geometry.boundingBox!.max.z
    // Everything over the middle is the roof cap, at the top, facing up.
    expect(hits.every((h) => h.nz > 0)).toBe(true)
    expect(hits[0].z).toBeCloseTo(top, 12)
  })

  it('keeps the monument its tagged height', () => {
    const built = buildBuildingsGeometry([arch(30, 12)], OPTS)!
    const solid = buildBuildingsGeometry([arch(30, 12, 0, false)], OPTS)!
    built.geometry.computeBoundingBox()
    solid.geometry.computeBoundingBox()
    expect(built.geometry.boundingBox!.max.z)
      .toBeCloseTo(solid.geometry.boundingBox!.max.z, 12)
  })

  it('turns the passage with the monument, not with north', () => {
    // Barcelona's grid is on the diagonal, and the Arc is on the grid. An arch
    // whose opening is cut on the world axes is turned 45° to its own street.
    const turned = buildBuildingsGeometry([arch(30, 12, 45)], OPTS)!
    const c = planCentre(turned.geometry)
    const hits = covering(turned.geometry, c.x, c.y)
    turned.geometry.computeBoundingBox()
    expect(hits[0].nz).toBeLessThan(0)
    expect(hits[0].z).toBeLessThan(turned.geometry.boundingBox!.max.z * 0.999)
  })
})

describe('orientedFootprint', () => {
  const rect = (wide: number, deep: number, turnDeg: number): THREE.Vector2[] => {
    const c = Math.cos((turnDeg * Math.PI) / 180)
    const s = Math.sin((turnDeg * Math.PI) / 180)
    return ([[-wide / 2, -deep / 2], [wide / 2, -deep / 2], [wide / 2, deep / 2], [-wide / 2, deep / 2]] as const)
      .map(([x, y]) => new THREE.Vector2(x * c - y * s, x * s + y * c))
  }

  it('finds the real axes of a turned rectangle', () => {
    for (const turn of [0, 17, 45, 90, 123]) {
      const box = orientedFootprint(rect(40, 10, turn))
      expect(box.halfU * 2, `wide at ${turn}°`).toBeCloseTo(40, 6)
      expect(box.halfV * 2, `deep at ${turn}°`).toBeCloseTo(10, 6)
      expect(box.centre.length()).toBeLessThan(1e-6)
      // u and v are a right-angled pair of unit vectors.
      expect(box.u.dot(box.v)).toBeCloseTo(0, 9)
      expect(box.u.length()).toBeCloseTo(1, 9)
    }
  })

  it('always reports the LONG side as u, whichever edge the ring starts on', () => {
    const box = orientedFootprint(rect(10, 40, 0))
    expect(box.halfU).toBeGreaterThan(box.halfV)
  })

  it('is not fooled by the longest diagonal, which points between the axes', () => {
    // A 40 x 10 box has its diameter at ~14° off the long axis. Cutting the
    // opening on that line puts it through a corner.
    const box = orientedFootprint(rect(40, 10, 0))
    expect(Math.abs(box.u.y)).toBeLessThan(1e-6)
  })
})

describe('roof shapes that used to be flattened into something else', () => {
  /** A rectangle `wM` by `dM`, so the long and short axes are distinguishable. */
  function rect(id: string, wM: number, dM: number, heightM = 12): BuildingFootprint {
    const lat = 41.3874
    const lon = 2.1686
    const dLat = dM / 111_132
    const dLon = wM / (111_320 * Math.cos((lat * Math.PI) / 180))
    return {
      id,
      ring: [
        { lat, lon }, { lat, lon: lon + dLon },
        { lat: lat + dLat, lon: lon + dLon }, { lat: lat + dLat, lon },
      ],
      height: { heightM, minHeightM: 0, estimated: false },
    }
  }
  const zs = (b: BuildingFootprint) => {
    const g = buildBuildingsGeometry([b], OPTS)!.geometry
    const p = g.getAttribute('position')
    return Array.from({ length: p.count }, (_, i) => p.getZ(i))
  }
  const roof = (shape: string, extra: Record<string, unknown> = {}) => ({
    ...rect('r', 40, 20),
    style: { roofShape: shape, roofTagged: true, roofHeightM: 4, ...extra },
  }) as BuildingFootprint

  it('builds a dome out of several bands, not one cone', () => {
    // A cone is one triangle per edge. A dome is bands, so it costs strictly
    // more — that is what makes its silhouette curved instead of pointed.
    const domeV = buildBuildingsGeometry([roof('dome')], OPTS)!
      .geometry.getAttribute('position').count
    const pyrV = buildBuildingsGeometry([roof('pyramidal')], OPTS)!
      .geometry.getAttribute('position').count
    expect(domeV).toBeGreaterThan(pyrV)
  })

  it('keeps a dome under its own ridge height, never above it', () => {
    const flat = Math.max(...zs(roof('flat')))
    const dome = Math.max(...zs(roof('dome')))
    // The roof rises above the eaves...
    expect(dome).toBeGreaterThan(flat - 1e-6)
    // ...and a dome is a cap on the building, not a second storey.
    expect(dome).toBeLessThan(flat + 10)
  })

  it('slopes a skillion instead of capping it flat', () => {
    // The bug this replaces: `skillion` fell through to `flat`, which is the
    // one shape a mono-pitch is not.
    //
    // The total z RANGE cannot tell them apart — the walls span it either way.
    // What separates them is how many distinct heights the cap sits at: a flat
    // roof is one, a mono-pitch is a different one at every vertex.
    const levels = (v: number[]) => new Set(v.map((z) => z.toFixed(9))).size
    expect(levels(zs(roof('skillion')))).toBeGreaterThan(levels(zs(roof('flat'))))
  })

  it('turns the ridge ninety degrees when the survey says `across`', () => {
    // 8 of the 10 tagged roofs in Lujiazui and all 10 in Barcelona say
    // `across`, and each was drawn with its ridge along the long axis anyway.
    const along = buildBuildingsGeometry([roof('gabled')], OPTS)!
    const across = buildBuildingsGeometry([roof('gabled', { roofAcross: true })], OPTS)!
    const px = (r: typeof along) => {
      const p = r.geometry.getAttribute('position')
      return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)].join(','))
        .join('|')
    }
    expect(px(across)).not.toBe(px(along))
  })

  it('leaves a roof alone when the orientation is not stated', () => {
    const bare = buildBuildingsGeometry([roof('gabled')], OPTS)!
    const along = buildBuildingsGeometry([roof('gabled', { roofAcross: false })], OPTS)!
    const px = (r: typeof bare) => r.geometry.getAttribute('position').count
    expect(px(bare)).toBe(px(along))
  })
})

describe('a late Catastro height re-cuts the mesh (T-361)', () => {
  // T-360 saw identical triangle counts in Fast and High and suspected the
  // meshes were not rebuilt. An extrusion has the same triangles at any
  // height: the count cannot tell; the vertices can.
  it('moves the roof but keeps the triangle count', () => {
    const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3
    const topZ = (g: THREE.BufferGeometry) => {
      const p = g.getAttribute('position')
      let top = -Infinity
      for (let i = 0; i < p.count; i++) top = Math.max(top, p.getZ(i))
      return top
    }
    const osm = buildBuildingsGeometry([squareFootprint('w1', 20, 9)], OPTS)!
    const cat = buildBuildingsGeometry([squareFootprint('w1', 20, 21)], OPTS)!
    expect(tris(cat.geometry)).toBe(tris(osm.geometry))
    // Positions are in scene units, not metres: compare the ratio of the roofs.
    expect(topZ(cat.geometry) / topZ(osm.geometry)).toBeCloseTo(21 / 9, 1)
  })
})

describe('flat roofs up close', () => {
  const lit = { ...OPTS, anchorLon: undefined as number | undefined, detail: 'detailed' as const, lit: true, genericFacades: true }
  const read = (b: BuildingFootprint) => {
    const g = buildBuildingsGeometry([b], lit)!.geometry
    return { g, p: g.getAttribute('position'), n: g.getAttribute('normal'), a: g.getAttribute('aFacA'), f: g.getAttribute('aFacB') }
  }
  it('has a parapet with a top and an inner side, and every attribute in step', () => {
    const { p, n, a, f } = read(squareFootprint('near', 20, 18))
    expect(a.count).toBe(p.count)
    expect(f.count).toBe(p.count)
    let wallTop = -Infinity, copingZ = -Infinity
    for (let i = 0; i < p.count; i++) if (f.getY(i) > 0) wallTop = Math.max(wallTop, p.getZ(i))
    let coping = 0
    for (let i = 0; i < p.count; i++) if (n.getZ(i) === 1 && Math.abs(p.getZ(i) - wallTop) < 1e-13) { coping++; copingZ = p.getZ(i) }
    expect(coping).toBe(4 * 2 * 3)
    expect(copingZ).toBeCloseTo(wallTop, 12)
  })
  it('lays the deck in its own metres and says with what', () => {
    const { p, n, a, f } = read(squareFootprint('deck', 20, 18))
    let kinds = 0
    for (let i = 0; i < p.count; i++) if (f.getY(i) === 0 && f.getX(i) > 0) {
      kinds++
      expect(n.getZ(i)).toBe(1)
      expect(Math.abs(a.getX(i))).toBeLessThan(30)
    }
    expect(kinds).toBe(6)
  })
})

describe('fitStoreys', () => {
  it('ends on a whole storey', () => {
    const { groundFloorM, fittedStorey } = fitStoreys(18.3, 4, 3)
    expect(((18.3 - groundFloorM) / fittedStorey) % 1).toBeCloseTo(0, 6)
  })
  it('makes a low house two floors, and a lower one a single floor', () => {
    const two = fitStoreys(5.4, 4, 3)
    expect(two.groundFloorM + two.fittedStorey).toBeCloseTo(5.4, 6)
    expect(two.fittedStorey).toBeGreaterThan(2.2)
    expect(fitStoreys(3, 4, 3).groundFloorM).toBe(3)
  })
})

describe('posts of an open roof', () => {
  it('stand at the corners, not at the vertices along an edge', () => {
    const ring = [[0, 0], [5, 0.1], [10, 0], [10, 6], [0, 6]].map(([x, y]) => ({ x, y }))
    expect([...canopyPosts(ring)]).toEqual([0, 2, 3, 4])
  })
  it('hold up a round roof too', () => {
    const ring = Array.from({ length: 36 }, (_, i) => ({ x: Math.cos(i * Math.PI / 18), y: Math.sin(i * Math.PI / 18) }))
    expect(canopyPosts(ring).size).toBe(6)
  })
})

describe('blank walls', () => {
  // Two houses against each other, 10 m deep: the second begins where the first ends.
  const D = 1 / 111_320, K = 1 / (111_320 * Math.cos((41.3874 * Math.PI) / 180))
  const house = (id: string, x0: number, x1: number, y1 = 10): BuildingFootprint => ({
    ...squareFootprint(id, 10, 15),
    ring: [[x0, 0], [x1, 0], [x1, y1], [x0, y1]].map(([x, y]) => ({ lat: 41.3874 + y * D, lon: 2.17 + x * K })),
  })
  const windowed = (list: BuildingFootprint[]) => {
    const g = buildBuildingsGeometry(list, { ...OPTS, detail: 'detailed', lit: true, genericFacades: true })!.geometry
    const n = g.getAttribute('normal'), a = g.getAttribute('aFacA'), b = g.getAttribute('aFacB')
    const at = (x: number, y: number) => {
      let walls = 0, open = 0
      for (let i = 0; i < n.count; i += 6) if (n.getX(i) * x + n.getY(i) * y > 0.9 && a.getZ(i) > 0) { walls++; if (b.getZ(i) > 0) open++ }
      return { walls, open }
    }
    return at
  }
  it('are those two houses share', () => {
    const at = windowed([house('a', 0, 10), house('b', 10, 20)])
    expect(at(1, 0)).toEqual({ walls: 2, open: 1 })
    expect(at(0, -1)).toEqual({ walls: 2, open: 2 })
  })
  it('are not those of a building mapped as an outline and as a part of it', () => {
    const at = windowed([house('a', 0, 20), house('part', 0, 10)])
    expect(at(0, -1)).toEqual({ walls: 2, open: 2 })
    expect(at(-1, 0)).toEqual({ walls: 2, open: 2 })
  })
  it('do not depend on which way round a neighbour was drawn', () => {
    const b = house('b', 10, 20)
    expect(windowed([house('a', 0, 10), { ...b, ring: [...b.ring].reverse() }])(1, 0)).toEqual({ walls: 2, open: 1 })
  })
})

describe('a building across a slope', () => {
  it('stands on its lowest corner while the hill leaves a storey of it to see', () => {
    expect(standingFloorM(100, 103, 8, false)).toBe(100)
    expect(standingFloorM(100, 104, 3, false)).toBeCloseTo(103.6)
    // What was measured is kept as far as it can be seen at all.
    expect(standingFloorM(100, 104, 6, true)).toBe(100)
    expect(standingFloorM(100, 104, 4, true)).toBeCloseTo(101)
  })
  it('is never closed over by the hill', async () => {
    const { latLonToNormalized, metresToNormalized } = await import('./geo-math')
    const low = { ...squareFootprint('low', 50, 3), height: { heightM: 3, minHeightM: 0, estimated: true, basis: 'guess' as const } }
    const k = metresToNormalized(OPTS.anchorLat), o = latLonToNormalized(low.ring[0].lat, low.ring[0].lon)
    // Four metres in fifty, climbing north.
    const sampleGroundM = (_nx: number, ny: number): number => 100 + ((ny - o.ny) / k) * 0.08
    const pos = buildBuildingsGeometry([low], { ...OPTS, anchorElevationM: 100, sampleGroundM, detail: 'detailed' })!.geometry.getAttribute('position')
    let top = -Infinity
    for (let i = 0; i < pos.count; i++) top = Math.max(top, pos.getZ(i) / k)
    expect(top).toBeGreaterThan(4 + 2.4)
  })
})
