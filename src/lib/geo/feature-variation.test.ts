import { describe, it, expect } from 'vitest'
import {
  hashId, variate, jitter, treeShape, foliageColor,
  facadeColor, storeyBanding, storeysFor, greenTone,
  buildingRegion, roofColorFor, defaultRoofShape, defaultRoofFraction,
  coverSpeciesMix, speciesFor, broadleafVariant, materialTone,
} from './feature-variation'

describe('hashId / variate', () => {
  it('is deterministic — the same site always renders identically', () => {
    expect(hashId('w123')).toBe(hashId('w123'))
    expect(variate('w123', 1)).toBe(variate('w123', 1))
  })

  it('separates different ids', () => {
    expect(hashId('w123')).not.toBe(hashId('w124'))
  })

  it('keeps channels independent, so properties do not correlate', () => {
    // If channels correlated, every tall tree would also be the darkest one —
    // which reads as a pattern rather than variety.
    const a = variate('w1', 1)
    const b = variate('w1', 2)
    expect(a).not.toBeCloseTo(b, 3)
  })

  it('stays in [0,1)', () => {
    for (let i = 0; i < 500; i++) {
      const v = variate(`w${i}`, i % 5)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })

  it('spreads roughly evenly across the range', () => {
    const buckets = new Array(10).fill(0)
    for (let i = 0; i < 2000; i++) buckets[Math.floor(variate(`x${i}`, 0) * 10)]++
    for (const b of buckets) {
      expect(b).toBeGreaterThan(120)  // no empty or starved bucket
      expect(b).toBeLessThan(300)
    }
  })
})

describe('jitter', () => {
  it('stays inside the requested band', () => {
    for (let i = 0; i < 300; i++) {
      const v = jitter(`t${i}`, 0, 10, 0.25)
      expect(v).toBeGreaterThanOrEqual(7.5 - 1e-9)
      expect(v).toBeLessThanOrEqual(12.5 + 1e-9)
    }
  })

  it('is a no-op at amount 0', () => {
    expect(jitter('t1', 0, 10, 0)).toBe(10)
  })

  it('actually varies across features', () => {
    const values = new Set(Array.from({ length: 50 }, (_, i) => jitter(`t${i}`, 0, 10, 0.3)))
    expect(values.size).toBeGreaterThan(40)
  })
})

describe('treeShape', () => {
  it('reads leaf_type when tagged', () => {
    expect(treeShape({ leaf_type: 'needleleaved' })).toBe('needleleaf')
    expect(treeShape({ leaf_type: 'broadleaved' })).toBe('broadleaf')
  })

  it('defaults untagged trees to broadleaf', () => {
    // Most mapped trees are street trees; a street of conifers looks wrong far
    // more often than the reverse.
    expect(treeShape({})).toBe('broadleaf')
    expect(treeShape(undefined)).toBe('broadleaf')
    expect(treeShape({ genus: 'Quercus' })).toBe('broadleaf')
  })
})

describe('foliageColor', () => {
  it('is green — the green channel always leads', () => {
    for (let i = 0; i < 200; i++) {
      const [r, g, b] = foliageColor(`n${i}`, i % 2 ? 'broadleaf' : 'needleleaf')
      expect(g).toBeGreaterThan(r)
      expect(g).toBeGreaterThan(b)
    }
  })

  it('keeps every channel in [0,1]', () => {
    for (let i = 0; i < 300; i++) {
      for (const v of foliageColor(`n${i}`, 'broadleaf')) {
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThanOrEqual(1)
      }
    }
  })

  it('varies between trees instead of one flat green', () => {
    const seen = new Set(Array.from({ length: 60 }, (_, i) => foliageColor(`n${i}`, 'broadleaf').join()))
    expect(seen.size).toBeGreaterThan(50)
  })

  it('renders needleleaf darker than broadleaf on average', () => {
    const mean = (shape: 'broadleaf' | 'needleleaf'): number => {
      let sum = 0
      for (let i = 0; i < 200; i++) sum += foliageColor(`n${i}`, shape)[1]
      return sum / 200
    }
    expect(mean('needleleaf')).toBeLessThan(mean('broadleaf'))
  })

  it('is deterministic per tree', () => {
    expect(foliageColor('n7', 'broadleaf')).toEqual(foliageColor('n7', 'broadleaf'))
  })
})

describe('facadeColor', () => {
  it('produces muted neutrals, never a saturated colour', () => {
    for (let i = 0; i < 200; i++) {
      const [r, g, b] = facadeColor(`w${i}`)
      const max = Math.max(r, g, b)
      const min = Math.min(r, g, b)
      expect(max - min).toBeLessThan(0.2)      // low saturation
      expect(max).toBeLessThanOrEqual(1)
      expect(min).toBeGreaterThan(0.4)         // never near-black
    }
  })

  it('mixes tones across a block instead of one flat grey', () => {
    const seen = new Set(Array.from({ length: 60 }, (_, i) => facadeColor(`w${i}`).join()))
    expect(seen.size).toBeGreaterThan(50)
  })

  it('is deterministic per building', () => {
    expect(facadeColor('w42')).toEqual(facadeColor('w42'))
  })
})

describe('storeyBanding', () => {
  it('stays near 1 — banding is a hint, not a stripe', () => {
    for (let i = 0; i <= 100; i++) {
      const v = storeyBanding(i / 100, 8)
      expect(v).toBeGreaterThan(0.9)
      expect(v).toBeLessThanOrEqual(1)
    }
  })

  it('oscillates once per storey', () => {
    // Sample a 4-storey wall; count the local minima.
    const samples = Array.from({ length: 400 }, (_, i) => storeyBanding(i / 400, 4))
    let minima = 0
    for (let i = 1; i < samples.length - 1; i++) {
      if (samples[i] < samples[i - 1] && samples[i] <= samples[i + 1]) minima++
    }
    expect(minima).toBeGreaterThanOrEqual(3)
    expect(minima).toBeLessThanOrEqual(5)
  })

  it('is disabled by zero strength or a degenerate storey count', () => {
    expect(storeyBanding(0.5, 8, 0)).toBe(1)
    expect(storeyBanding(0.5, 0)).toBe(1)
    expect(storeyBanding(0.5, -3)).toBe(1)
  })
})

describe('storeysFor', () => {
  it('divides height by a storey, never returning zero', () => {
    expect(storeysFor(12.8)).toBe(4)
    expect(storeysFor(3.2)).toBe(1)
    expect(storeysFor(0.5)).toBe(1)
    expect(storeysFor(0)).toBe(1)
  })
})

describe('greenTone', () => {
  it('makes forest markedly darker than a lawn', () => {
    const forest = greenTone({ landuse: 'forest' })
    const park = greenTone({ leisure: 'park' })
    expect(forest[1]).toBeLessThan(park[1])
  })

  it('distinguishes the kinds OSM actually carries', () => {
    const tones = [
      greenTone({ natural: 'wood' }),
      greenTone({ natural: 'scrub' }),
      greenTone({ leisure: 'pitch' }),
      greenTone({ landuse: 'cemetery' }),
      greenTone({ leisure: 'park' }),
    ].map((t) => t.join())
    expect(new Set(tones).size).toBe(5)
  })

  it('is green and in range for every input, including unknown ones', () => {
    const cases: Array<Record<string, string> | undefined> =
      [undefined, {}, { landuse: 'quarry' }, { leisure: 'park' }]
    for (const tags of cases) {
      const [r, g, b] = greenTone(tags)
      expect(g).toBeGreaterThan(r)
      expect(g).toBeGreaterThan(b)
      for (const v of [r, g, b]) {
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThanOrEqual(1)
      }
    }
  })
})

describe('tree species detection', () => {
  it('reads the broad split from leaf_type', () => {
    expect(treeShape({ leaf_type: 'needleleaved' })).toBe('needleleaf')
    expect(treeShape({ leaf_type: 'broadleaved' })).toBe('broadleaf')
  })

  it('recognises the two silhouettes nothing else can stand in for', () => {
    // Spindles: a poplar avenue rendered as round crowns loses its rhythm.
    expect(treeShape({ genus: 'Populus' })).toBe('columnar')
    expect(treeShape({ species: 'Cupressus sempervirens' })).toBe('columnar')
    expect(treeShape({ taxon: 'Thuja occidentalis' })).toBe('columnar')
    // Palms: a coastal site full of green balls is noticed immediately.
    expect(treeShape({ genus: 'Phoenix' })).toBe('palm')
    expect(treeShape({ species: 'Washingtonia robusta' })).toBe('palm')
    expect(treeShape({ 'species:en': 'Canary Island date palm' })).toBe('palm')
  })

  it('lets the species override a contradictory leaf_type', () => {
    // Palms are broadleaved by botany and nothing like a lime by silhouette.
    expect(treeShape({ leaf_type: 'broadleaved', genus: 'Trachycarpus' })).toBe('palm')
  })

  it('falls back to broadleaf for anything unmapped', () => {
    expect(treeShape(undefined)).toBe('broadleaf')
    expect(treeShape({})).toBe('broadleaf')
    expect(treeShape({ genus: 'Tilia' })).toBe('broadleaf')
  })

  it('gives every silhouette its own foliage tone', () => {
    const tones = (['broadleaf', 'needleleaf', 'columnar', 'palm'] as const)
      .map((s) => foliageColor('t1', s).map((v) => v.toFixed(4)).join())
    expect(new Set(tones).size).toBe(4)
  })
})

describe('where the building is', () => {
  it('places the regions that have their own palette', () => {
    expect(buildingRegion(34.99, 135.78)).toBe('east-asia')   // Kyoto
    expect(buildingRegion(41.38, 2.17)).toBe('mediterranean') // Barcelona
    expect(buildingRegion(52.37, 4.90)).toBe('northern-europe')
    expect(buildingRegion(40.71, -74.0)).toBe('north-america')
  })

  it('says generic rather than guessing where it does not know', () => {
    expect(buildingRegion(-33.87, 151.21)).toBe('generic')  // Sydney
    expect(buildingRegion(-1.29, 36.82)).toBe('generic')    // Nairobi
    expect(buildingRegion(NaN, 0)).toBe('generic')
  })
})

describe('facadeColor in context', () => {
  it('is still deterministic — the same block always looks the same', () => {
    const ctx = { use: 'house', region: 'east-asia' } as const
    expect(facadeColor('w1', ctx)).toEqual(facadeColor('w1', ctx))
  })

  it('paints a Kyoto street differently from a Rotterdam one', () => {
    // The whole point. Before this, both came out of one list of six European
    // renders and a neighbourhood in Japan looked like a Dutch suburb.
    const ids = Array.from({ length: 40 }, (_, i) => `b${i}`)
    const asia = ids.map((id) => facadeColor(id, { region: 'east-asia', use: 'house' }))
    const euro = ids.map((id) => facadeColor(id, { region: 'northern-europe', use: 'house' }))
    const differ = asia.filter((c, i) => c.join() !== euro[i].join()).length
    expect(differ).toBeGreaterThan(30)
  })

  it('gives a shrine a palette nothing else in the street has', () => {
    const shrine = facadeColor('s1', { region: 'east-asia', use: 'shrine' })
    const house = facadeColor('s1', { region: 'east-asia', use: 'house' })
    expect(shrine.join()).not.toBe(house.join())
  })

  it('falls back to the old behaviour with no context at all', () => {
    // The plain footprint path has no tags and no site, and must keep working.
    expect(facadeColor('x')).toEqual(facadeColor('x', {}))
  })

  it('goes near-monochrome in the discreet treatment', () => {
    const ids = Array.from({ length: 30 }, (_, i) => `n${i}`)
    const spread = (cs: Array<[number, number, number]>): number => {
      const channel = (k: number): number =>
        Math.max(...cs.map((c) => c[k])) - Math.min(...cs.map((c) => c[k]))
      return Math.max(channel(0), channel(1), channel(2))
    }
    const neutral = ids.map((id) => facadeColor(id, { region: 'east-asia', tone: 'neutral' }))
    const natural = ids.map((id) => facadeColor(id, { region: 'east-asia' }))
    expect(spread(neutral)).toBeLessThan(spread(natural))
    // And every one of them is grey: no channel runs away from the others.
    for (const c of neutral) {
      expect(Math.max(...c) - Math.min(...c)).toBeLessThan(0.05)
    }
  })
})

describe('inferring a roof', () => {
  it('gives an East Asian temple the deep hipped roof it is known for', () => {
    expect(defaultRoofShape({ use: 'temple', region: 'east-asia' })).toBe('pyramidal')
    // And it is most of what you see, not a lid.
    expect(defaultRoofFraction({ use: 'temple' })).toBeGreaterThan(defaultRoofFraction({ use: 'house' }))
  })

  it('pitches a house anywhere', () => {
    expect(defaultRoofShape({ use: 'house', region: 'generic' })).toBe('gabled')
  })

  it('leaves everything urban and everything unknown flat', () => {
    // Inventing pitches across a city centre would be a louder lie than a cap.
    expect(defaultRoofShape({ use: 'apartments' })).toBe('flat')
    expect(defaultRoofShape({ use: 'tower' })).toBe('flat')
    expect(defaultRoofShape({})).toBe('flat')
    expect(defaultRoofShape()).toBe('flat')
  })

  it('states a roof colour only where the place implies one', () => {
    expect(roofColorFor({ use: 'temple', region: 'east-asia' })).not.toBeNull()
    expect(roofColorFor({ use: 'generic', region: 'generic' })).toBeNull()
    // The discreet treatment states nothing.
    expect(roofColorFor({ use: 'temple', region: 'east-asia', tone: 'neutral' })).toBeNull()
  })
})

describe('which species an untagged wood grows', () => {
  it('grows conifer on a Japanese hillside instead of a European default', () => {
    // The measured failure this exists for: 8289 of 8292 seeded trees came out
    // broadleaf over Kyoto, on sugi and hinoki plantation.
    const [dominant] = coverSpeciesMix('forest', 'east-asia')[0]
    expect(dominant).toBe('needleleaf')
  })

  it('keeps every wood a mixture, never a plantation of clones', () => {
    const regions = ['east-asia', 'mediterranean', 'northern-europe', 'generic'] as const
    for (const region of regions) {
      for (const mix of [coverSpeciesMix('forest', region), coverSpeciesMix('park', region)]) {
        expect(mix.length).toBeGreaterThan(1)
        // A minority worth seeing, not a rounding error: no thinner than one
        // tree in ten, which is still one per short row of street trees.
        const smallest = Math.min(...mix.map(([, w]) => w))
        expect(smallest).toBeGreaterThanOrEqual(0.1)
      }
    }
  })

  it('draws both species out of one wood, in roughly the stated proportion', () => {
    const ids = Array.from({ length: 4000 }, (_, i) => `w1@${i}`)
    const needle = ids.filter((id) => speciesFor(id, 'forest', 'east-asia') === 'needleleaf').length
    // 0.75 of the mix. Loose bounds: the point is that BOTH appear and the
    // dominance is real, not that the hash is a perfect uniform.
    expect(needle / ids.length).toBeGreaterThan(0.68)
    expect(needle / ids.length).toBeLessThan(0.82)
  })

  it('is deterministic, so a screenshot is reproducible', () => {
    expect(speciesFor('w7@42', 'forest', 'east-asia')).toBe(speciesFor('w7@42', 'forest', 'east-asia'))
  })

  it('keeps the per-site asset count inside a stated ceiling', () => {
    // Draw calls follow how many DISTINCT trees a site contains, never how many
    // are planted. That ceiling is worth pinning: silhouettes and broadleaf
    // variants multiply, and each combination that a place can reach is one
    // more InstancedMesh in every view of it.
    const covers = ['forest', 'shrub', 'orchard', 'park'] as const
    const regions = ['east-asia', 'mediterranean', 'northern-europe', 'north-america', 'generic'] as const
    // Broadleaf splits again into plain/blossom/olive at draw time, so it is
    // worth three assets wherever it appears at all.
    const assetsFor = (shape: string): number => (shape === 'broadleaf' ? 3 : 1)
    for (const region of regions) {
      const shapes = new Set<string>()
      for (const cover of covers) {
        for (const [shape] of coverSpeciesMix(cover, region)) shapes.add(shape)
      }
      const ceiling = [...shapes].reduce((n, s) => n + assetsFor(s), 0)
      expect(ceiling).toBeLessThanOrEqual(6)
    }
  })

  it('plants cypress and palm in a Mediterranean park', () => {
    const park = coverSpeciesMix('park', 'mediterranean').map(([s]) => s)
    expect(park).toContain('columnar')
    expect(park).toContain('palm')
  })

  it('but never grows a palm in a wood', () => {
    // The Mediterranean box reaches well inland. A palm someone PLANTED in a
    // park is a plausible guess about that band; a palm in a forest is a claim
    // about what grows there, and it would be false across most of the box.
    for (const region of ['mediterranean', 'east-asia', 'northern-europe', 'north-america', 'generic'] as const) {
      expect(coverSpeciesMix('forest', region).map(([s]) => s)).not.toContain('palm')
    }
  })

  it('leaves scrub and orchards unmixed, for reasons that are not species', () => {
    // Scrub is a low rounded mass; an orchard is one crop per field, and mixing
    // it would undo the regularity that makes it read as agriculture.
    expect(coverSpeciesMix('shrub', 'east-asia')).toHaveLength(1)
    expect(coverSpeciesMix('orchard', 'east-asia')).toHaveLength(1)
  })
})

describe('broadleafVariant', () => {
  const ids = Array.from({ length: 400 }, (_, i) => `n${i}`)
  const tally = (region: Parameters<typeof broadleafVariant>[1]): Record<string, number> => {
    const out: Record<string, number> = { plain: 0, blossom: 0, olive: 0 }
    for (const id of ids) out[broadleafVariant(id, region)]++
    return out
  }

  it('is deterministic per tree — a screenshot must not reshuffle the avenue', () => {
    expect(ids.map((id) => broadleafVariant(id, 'mediterranean')))
      .toEqual(ids.map((id) => broadleafVariant(id, 'mediterranean')))
  })

  it('never plants an olive in the north', () => {
    expect(tally('northern-europe').olive).toBe(0)
    expect(tally('east-asia').olive).toBe(0)
    expect(tally('north-america').olive).toBe(0)
  })

  it('plants olives around the Mediterranean, and blossom in east Asia', () => {
    expect(tally('mediterranean').olive).toBeGreaterThan(40)
    expect(tally('east-asia').blossom).toBeGreaterThan(120)
    // ...and neither region turns into a monoculture of its signature tree.
    expect(tally('mediterranean').plain).toBeGreaterThan(tally('mediterranean').olive)
  })

  it('keeps blossom a minority in the north — a cherry avenue is not the default', () => {
    expect(tally('northern-europe').blossom).toBeLessThan(ids.length * 0.2)
  })

  it('falls back to the generic mix for a region with no table of its own', () => {
    const generic = tally('generic')
    expect(generic.plain).toBeGreaterThan(generic.blossom + generic.olive)
  })
})

describe('materialTone — a surveyed material outranks a guessed palette', () => {
  it('reads the three values the Lujiazui patch actually uses', () => {
    // `building:material` is on 88 buildings there: concrete 41, glass 33,
    // mirror 14 — and it lands on the towers.
    for (const m of ['concrete', 'glass', 'mirror']) {
      expect(materialTone(m)).not.toBeNull()
    }
  })

  it('makes glass and mirror cooler than concrete, which is the whole point', () => {
    const [gr, , gb] = materialTone('glass')!
    const [cr, , cb] = materialTone('concrete')!
    // Blue above red is what reads as curtain wall; concrete is warm-neutral.
    expect(gb - gr).toBeGreaterThan(0.05)
    expect(cb - cr).toBeLessThan(0.02)
  })

  it('makes mirror brighter than glass', () => {
    const lum = (c: [number, number, number]) => c[0] + c[1] + c[2]
    expect(lum(materialTone('mirror')!)).toBeGreaterThan(lum(materialTone('glass')!))
  })

  it('keeps brick and wood warm', () => {
    for (const m of ['brick', 'wood']) {
      const [r, , b] = materialTone(m)!
      expect(r).toBeGreaterThan(b)
    }
  })

  it('takes the dominant value of a multi-valued tag', () => {
    expect(materialTone('glass;metal')).toEqual(materialTone('glass'))
    expect(materialTone(' Glass ')).toEqual(materialTone('glass'))
  })

  it('declines an unknown material rather than guessing a near one', () => {
    // OSM materials are a long tail. Rendering `sandstone` as concrete because
    // both are greyish is how a surveyed fact quietly becomes a wrong one.
    expect(materialTone('sandstone')).toBeNull()
    expect(materialTone('unobtainium')).toBeNull()
    expect(materialTone('')).toBeNull()
    expect(materialTone(undefined)).toBeNull()
  })

  it('stays inside the unit range, since these are albedo', () => {
    for (const m of ['glass', 'mirror', 'concrete', 'brick', 'marble', 'steel']) {
      for (const c of materialTone(m)!) {
        expect(c).toBeGreaterThan(0)
        expect(c).toBeLessThanOrEqual(1)
      }
    }
  })
})

import { altitudeShape, clumpTone, greenRoughness, regionalGreenTone, regionalShape } from './feature-variation'
import { greenCover } from './osm-features'
describe('altitudeShape / clumpTone (T-366)', () => {
  const share = (relief: number, north: number) => {
    let n = 0
    for (let i = 0; i < 2000; i++) if (altitudeShape(`t${i}`, 'broadleaf', relief, north) === 'needleleaf') n++
    return n / 2000
  }
  it('puts more conifers upslope and on north faces', () => {
    expect(share(150, 0)).toBeGreaterThan(share(0, 0) + 0.3)
    expect(share(0, 1)).toBeGreaterThan(share(0, -1) + 0.3)
  })
  it('leaves planted silhouettes alone and is deterministic', () => {
    expect(altitudeShape('x', 'palm', 500, 1)).toBe('palm')
    expect(altitudeShape('y', 'broadleaf', 40, 0)).toBe(altitudeShape('y', 'broadleaf', 40, 0))
  })
  it('shares one tone per 40 m stand', () => {
    expect(clumpTone(5, 5)).toEqual(clumpTone(30, 12))
    for (const v of clumpTone(123, 456)) expect(v).toBeGreaterThan(0.7)
  })
})

describe('the south', () => {
  it('has pines for conifers, and firs stay firs elsewhere', () => {
    expect(regionalShape('needleleaf', 'mediterranean')).toBe('pine')
    expect(regionalShape('needleleaf', 'montane')).toBe('needleleaf')
    expect(regionalShape('needleleaf', 'northern-europe')).toBe('needleleaf')
    expect(regionalShape('broadleaf', 'mediterranean')).toBe('broadleaf')
  })
  it('has dry ground under a wood and in a meadow, and green lawns', () => {
    const warm = (tags: Record<string, string>, region: 'mediterranean' | 'northern-europe' = 'mediterranean') => {
      const [r, g] = regionalGreenTone(greenTone(tags), greenCover(tags), greenRoughness(tags), region)
      return r > g
    }
    for (const t of [{ natural: 'wood' }, { natural: 'scrub' }, { landuse: 'meadow' }, { natural: 'grassland' }]) expect(warm(t as unknown as Record<string, string>), JSON.stringify(t)).toBe(true)
    for (const t of [{ landuse: 'grass' }, { leisure: 'park' }, { landuse: 'cemetery' }, { leisure: 'pitch' }, { landuse: 'allotments' }, { leisure: 'golf_course' }]) expect(warm(t as unknown as Record<string, string>), JSON.stringify(t)).toBe(false)
    expect(warm({ natural: 'wood' }, 'northern-europe')).toBe(false)
  })
})
