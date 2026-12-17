import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { mergeScenes } from '../../../components/workspace/studio/useScenes'
import { SAMPLE_FILE_SCENES } from './sample'
import { sampleWork } from '../work/sample'
import { backgroundSpec, cleanViews, distinctLevels, moveView, planCut, viewsToStory, type SceneView } from './views'
import { parseBackgroundSpec } from '../../scene/background'

const v = (id: string, over: Partial<SceneView> = {}): SceneView => ({ id, name: id, camera: { position: [1, 2, 3], target: [0, 0, 0] }, ...over })

describe('saved views', () => {
  it('drops a view without a usable camera and keeps the rest', () => {
    expect(cleanViews([v('a'), { id: 'b', name: 'b' }, v('c', { camera: { position: [NaN, 0, 0], target: [0, 0, 0] } })]).map((x) => x.id)).toEqual(['a'])
  })
  it('never loads a picture from another site', () => {
    expect(cleanViews([v('a', { thumb: 'https://example.com/x.png' })])[0].thumb).toBeUndefined()
  })
  it('moves a view without losing any', () => {
    expect(moveView([v('a'), v('b'), v('c')], 'c', 0).map((x) => x.id)).toEqual(['c', 'a', 'b'])
    expect(moveView([v('a'), v('b')], 'a', 99).map((x) => x.id)).toEqual(['b', 'a'])
  })
  it('tells the story in order, with the note as its text', () => {
    expect(viewsToStory([v('a', { note: 'Look here' }), v('b')])?.steps.map((s) => s.text)).toEqual(['Look here', 'b'])
    expect(viewsToStory([])).toBeUndefined()
  })
})

describe('storeys', () => {
  it('lists each storey once when several models repeat them', () => {
    const l = distinctLevels([{ name: 'Level 01', y: 6.73 }, { name: 'Ground', y: 0 }, { name: 'Level 01', y: 4.2 }, { name: 'Ground', y: 2.53 }])
    expect(l).toEqual([{ name: 'Ground', y: 0 }, { name: 'Level 01', y: 4.2 }])
  })
  it('cuts above the floor and below the next one', () => {
    expect(planCut([{ name: 'A', y: 0 }, { name: 'B', y: 3 }], 0)).toBeCloseTo(1.2)
    expect(planCut([{ name: 'A', y: 0 }, { name: 'B', y: 1 }], 0)).toBeCloseTo(0.8)
  })
})

it('every background the studio offers is one the viewer understands', () => {
  for (const b of ['paper', 'white', 'sky', 'studio', 'blueprint']) expect(parseBackgroundSpec(backgroundSpec(b)), b).not.toBeNull()
})

describe('the sample scenes', () => {
  const views = SAMPLE_FILE_SCENES.flatMap((s) => s.views ?? [])
  it('have views that survive loading, each with its picture', () => {
    expect(views.length).toBeGreaterThan(8)
    expect(cleanViews(views)).toEqual(views)
    expect(new Set(views.map((x) => x.id)).size).toBe(views.length)
    for (const x of views) expect(existsSync(`public${x.thumb}`), x.thumb).toBe(true)
  })
  it('open models that exist', () => {
    for (const l of SAMPLE_FILE_SCENES.flatMap((s) => s.links ?? [])) expect(existsSync(`public${l.url}`), l.url).toBe(true)
  })
  it('hold every view the sample tasks point to', () => {
    for (const l of sampleWork().flatMap((i) => i.links).filter((x) => x.type === 'view')) expect(views.some((x) => x.id === l.id), l.id).toBe(true)
  })
  it('stay removed once removed, and an edited one replaces the original', () => {
    const [a, b] = SAMPLE_FILE_SCENES
    const merged = mergeScenes([{ ...a, removed: true }, { ...b, name: 'Mine' }], SAMPLE_FILE_SCENES)
    expect(merged.some((s) => s.id === a.id)).toBe(false)
    expect(merged.filter((s) => s.id === b.id).map((s) => s.name)).toEqual(['Mine'])
  })
})
