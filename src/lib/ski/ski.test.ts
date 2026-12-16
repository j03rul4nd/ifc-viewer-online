import { describe, it, expect } from 'vitest'
import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseRuns, parseLifts, parsePeaks, parseSkiArea, filterToBox, normalizeDifficulty, lineLengthM, GRANDVALIRA_BBOX } from './ski-data'
import { SKI_COLORS, skiRunsLayerStyle, skiProvenanceSource, buildSkiLayer, catenarySpan, ribbonPositions, drapeLine, peakLabel, isDashed } from './ski-layer'
import { flythroughPath, skiTour } from './ski-tour'
import { grandvaliraSceneDoc } from './ski-scene'
import { validateSceneDoc } from '../scene-doc/scene-doc'
import { slopeClass, slopeGridDeg, placePresetById } from '../geo/scene-presets'
import { resolveSceneParam } from '../url-params'

const read = (n: string): unknown => JSON.parse(readFileSync(resolve(__dirname, `../../../public/models/ski/grandvalira-${n}.geojson`), 'utf8'))
const proj = { project: (lon: number, lat: number) => ({ x: (lon - 1.69) * 82_000, z: -(lat - 42.55) * 111_000 }), groundAt: () => 2000 }

describe('ski-data', () => {
  it('parses OSM-tag and OpenSkiData property shapes', () => {
    const fc = { type: 'FeatureCollection', features: [
      { type: 'Feature', id: 'a', geometry: { type: 'LineString', coordinates: [[1.7, 42.5], [1.71, 42.51]] }, properties: { 'piste:type': 'downhill', 'piste:difficulty': 'Intermediate', name: 'Avet' } },
      { type: 'Feature', geometry: { type: 'MultiLineString', coordinates: [[[1.7, 42.5], [1.7, 42.52]]] }, properties: { uses: ['downhill'], difficulty: 'expert' } },
      { type: 'Feature', geometry: { type: 'LineString', coordinates: [[1.7, 42.5], [1.7, 42.52]] }, properties: { 'piste:type': 'nordic' } },
      { type: 'Feature', geometry: { type: 'Point', coordinates: [1.7, 42.5] }, properties: {} },
    ] }
    const runs = parseRuns(fc)
    expect(runs).toHaveLength(2)
    expect(runs[0]).toMatchObject({ id: 'a', name: 'Avet', difficulty: 'intermediate' })
    expect(runs[1].difficulty).toBe('expert')
    expect(normalizeDifficulty('bogus')).toBe('unknown')
  })

  it('lifts drop pylons/stations, peaks need an elevation and sort highest first', () => {
    const lifts = parseLifts({ features: [
      { geometry: { type: 'LineString', coordinates: [[1, 42], [1.01, 42.01]] }, properties: { aerialway: 'chair_lift', name: 'TSD' } },
      { geometry: { type: 'LineString', coordinates: [[1, 42], [1.01, 42.01]] }, properties: { aerialway: 'pylon' } },
    ] })
    expect(lifts.map((l) => l.kind)).toEqual(['chair_lift'])
    const peaks = parsePeaks({ features: [
      { geometry: { type: 'Point', coordinates: [1, 42] }, properties: { ele: '2500,5' } },
      { geometry: { type: 'Point', coordinates: [1, 42] }, properties: { ele: 2900, name: 'Portelleta' } },
      { geometry: { type: 'Point', coordinates: [1, 42] }, properties: {} },
    ] })
    expect(peaks.map((p) => p.ele)).toEqual([2900, 2500.5])
  })

  it('bbox filter and length', () => {
    const area = parseSkiArea({ features: [{ geometry: { type: 'LineString', coordinates: [[0, 0], [0.01, 0]] }, properties: { difficulty: 'easy' } }] }, { features: [] }, { features: [] })
    expect(filterToBox(area, GRANDVALIRA_BBOX).runs).toHaveLength(0)
    expect(lineLengthM([[0, 0], [0.01, 0]])).toBeCloseTo(1113, -1)
  })

  it('the committed Grandvalira snapshot parses, is in the box and small', () => {
    const area = parseSkiArea(read('runs'), read('lifts'), read('peaks'))
    expect(area.runs.length).toBeGreaterThan(100)
    expect(area.lifts.length).toBeGreaterThan(20)
    expect(area.peaks.length).toBeGreaterThan(10)
    expect(filterToBox(area, GRANDVALIRA_BBOX).runs.length).toBe(area.runs.length)
    const bytes = ['runs', 'lifts', 'peaks'].reduce((n, f) => n + statSync(resolve(__dirname, `../../../public/models/ski/grandvalira-${f}.geojson`)).size, 0)
    expect(bytes).toBeLessThan(3_000_000)
  })
})

describe('ski-layer', () => {
  it('European colours and dashed freeride', () => {
    expect(SKI_COLORS.novice).toBe('#2e9b43')
    expect(SKI_COLORS.intermediate).toBe('#d7263d')
    expect(isDashed('freeride')).toBe(true)
    expect(isDashed('easy')).toBe(false)
    const style = skiRunsLayerStyle()
    expect(style.groups.map((g) => g.style.line.color)).toContain(SKI_COLORS.easy)
    expect(style.groups[0].filters[0]).toMatchObject({ field: 'difficulty', op: 'in' })
  })

  it('provenance is ODbL with credit', () => {
    const p = skiProvenanceSource('2026-12-04T00:00:00Z', '2026-12-04')
    expect(p.licence).toBe('ODbL-1.0')
    expect(p.attribution).toMatch(/OpenStreetMap/)
  })

  it('drapes, ribbons and sags', () => {
    const pts = drapeLine([[1.69, 42.55], [1.70, 42.55]], proj, 15, 1)
    expect(pts.length).toBeGreaterThan(50)
    expect(pts.every((p) => p.y === 2001)).toBe(true)
    expect(ribbonPositions(pts, 10).length).toBe((pts.length - 1) * 18)
    expect(ribbonPositions(pts, 10, true).length).toBeLessThan((pts.length - 1) * 18)
    const span = catenarySpan({ x: 0, y: 10, z: 0 }, { x: 100, y: 10, z: 0 }, 0.025)
    expect(span[6].y).toBeCloseTo(10 - 2.5)
    expect(span[0].y).toBe(10)
    expect(peakLabel('Pic Blanc', 2617.4)).toBe('Pic Blanc 2617 m')
  })

  it('builds the real snapshot and disposes everything', () => {
    const area = parseSkiArea(read('runs'), read('lifts'), read('peaks'))
    const built = buildSkiLayer(area, proj, { labels: false })
    expect(built.stats.triangles).toBeGreaterThan(1000)
    expect(built.labels.some((l) => l.kind === 'peak')).toBe(true)
    const disposed: string[] = []
    built.group.traverse((o) => {
      const m = o as unknown as { geometry?: { addEventListener(e: string, f: () => void): void } }
      m.geometry?.addEventListener('dispose', () => disposed.push(o.name))
    })
    // The 3D lifts / POIs sit in nested groups: count every object that owns a geometry.
    let meshes = 0
    built.group.traverse((o) => { if ((o as unknown as { geometry?: unknown }).geometry) meshes++ })
    built.dispose()
    expect(disposed.length).toBe(meshes)
    expect(built.group.children.length).toBe(0)
  })
})

describe('ski-scene / presets / url', () => {
  it('?scene=grandvalira resolves to the bundled scene', () => {
    expect(resolveSceneParam('grandvalira')).toBe('/scenes/grandvalira.scene.json')
    expect(resolveSceneParam('https://x.org/a.json')).toBe('https://x.org/a.json')
    expect(placePresetById('Grandvalira')?.slopeClasses).toBe(true)
  })

  it('the committed scene file matches the generator and validates', () => {
    const file = JSON.parse(readFileSync(resolve(__dirname, '../../../public/scenes/grandvalira.scene.json'), 'utf8'))
    expect(file).toEqual(JSON.parse(JSON.stringify(grandvaliraSceneDoc())))
    const v = validateSceneDoc(file)
    expect(v.ok).toBe(true)
    if (v.ok) expect(v.doc.layers).toHaveLength(3)
  })

  it('slope classes 30/35/40/45', () => {
    expect([29, 30, 36, 44, 50].map(slopeClass)).toEqual([-1, 0, 1, 2, 3])
    // A plane rising 1 m per metre eastwards is 45°.
    const g = slopeGridDeg([0, 1, 2, 0, 1, 2, 0, 1, 2], 3, 3, 1)
    expect(g[4]).toBeCloseTo(45)
  })
})

describe('ski-tour', () => {
  const line = Array.from({ length: 11 }, (_, i) => ({ x: i * 100, y: 2000 - i * 30, z: 0 }))
  it('chase camera sits behind and above, looking ahead', () => {
    const path = flythroughPath(line, { speedMps: 50 })
    expect(path.durationS).toBeCloseTo(path.lengthM / 50)
    const mid = path.sample(0.5)
    expect(mid.position.x).toBeLessThan(mid.target.x)
    expect(mid.position.y).toBeGreaterThan(mid.target.y)
    expect(path.sample(0).position.x).toBeLessThan(0)
  })
  it('tour steps for the player', () => {
    const t = skiTour('Run', line, 5)
    expect(t.steps).toHaveLength(5)
    expect(() => flythroughPath([line[0]])).toThrow()
  })
})
