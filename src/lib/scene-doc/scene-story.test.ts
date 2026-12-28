import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fillStoryText, parseStory, pickText, restingBindings, stepCuts, stepGround } from './scene-story'
import { validateSceneDoc } from './scene-doc'

const SCENES = join(dirname(fileURLToPath(import.meta.url)), '../../../public/scenes')
const LANGS = ['en', 'es', 'ca', 'de', 'fr', 'it', 'pt', 'ja', 'zh', 'th']

describe('scene story', () => {
  it('keeps valid steps, per-language text, cameras and known bindings', () => {
    const warnings: string[] = []
    const story = parseStory({ steps: [
      { title: { en: 'A bike station', es: 'Una estación' }, text: { en: 'Now: {value} bikes', es: 'Ahora: {value} bicis' }, binding: 'docks' },
      { title: 'Overview', text: 'The square', camera: { position: [1, 2, 3], target: [0, 0, 0] } },
    ] }, new Set(['docks']), warnings)
    expect(warnings).toEqual([])
    expect(story?.steps).toHaveLength(2)
    expect(story?.steps[0].binding).toBe('docks')
    expect(story?.steps[1].camera?.position).toEqual([1, 2, 3])
  })

  it('drops what it cannot use and says where', () => {
    const warnings: string[] = []
    const story = parseStory({ steps: [
      { title: 'No text' },
      { title: 'Bad camera', text: 'x', camera: { position: [1, 2] , target: [0, 0, 0] } },
      { title: 'Unknown binding', text: 'x', binding: 'nope' },
    ] }, new Set(['docks']), warnings)
    expect(story?.steps.map((s) => s.title)).toEqual(['Bad camera', 'Unknown binding'])
    expect(story?.steps[0].camera).toBeUndefined()
    expect(story?.steps[1].binding).toBeUndefined()
    expect(warnings.join(' ')).toMatch(/steps\[0\].*title and a text/)
    expect(warnings.join(' ')).toMatch(/steps\[1\]\.camera/)
    expect(warnings.join(' ')).toMatch(/steps\[2\]\.binding/)
    expect(parseStory({ nope: 1 }, new Set(), [])).toBeUndefined()
  })

  it('picks the language, then its base, then English', () => {
    const t = { en: 'Hello', es: 'Hola', pt: 'Olá' }
    expect(pickText(t, 'es')).toBe('Hola')
    expect(pickText(t, 'pt-BR')).toBe('Olá')
    expect(pickText(t, 'ja')).toBe('Hello')
    expect(pickText('Same everywhere', 'de')).toBe('Same everywhere')
  })

  it('quotes the live value, or waits for it', () => {
    expect(fillStoryText('Now: {value} bikes', '9')).toBe('Now: 9 bikes')
    expect(fillStoryText('Now: {value} bikes', null)).toBe('Now: … bikes')
  })

  it('travels in a scene document', () => {
    const res = validateSceneDoc({
      format: 'ifc-viewer-scene', v: 1, meta: { title: 't' }, models: [{ url: '/m.ifc' }], view: {},
      twin: { sources: [{ id: 's', url: 'https://x/feed', mapping: { listPath: 'a', idField: 'id' } }], bindings: [{ id: 'b', sourceId: 's', deviceId: '1', targets: [], rules: [] }] },
      story: { steps: [{ title: 'One', text: 'Two {value}', binding: 'b' }] },
    })
    expect(res.ok && res.doc.story?.steps[0].binding).toBe('b')
  })

  // The published scenes carry their tours: every step must survive the
  // parser, in every blog language, and point somewhere.
  it.each(['barcelona-placa-catalunya', 'helsinki-rautatientori', 'tokyo-tochomae', 'tokyo-waseda'])('the %s tour is whole', (name) => {
    const res = validateSceneDoc(JSON.parse(readFileSync(join(SCENES, `${name}.scene.json`), 'utf-8')))
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.warnings).toEqual([])
    const steps = res.doc.story?.steps ?? []
    expect(steps.length).toBeGreaterThanOrEqual(4)
    for (const step of steps) {
      for (const lang of LANGS) {
        expect(typeof step.title === 'object' && step.title[lang], `${lang} title`).toBeTruthy()
        expect(typeof step.text === 'object' && step.text[lang], `${lang} text`).toBeTruthy()
      }
      expect(step.camera ?? step.binding).toBeTruthy()
    }
    // What the tour, the explorer and the legend name — bindings and their
    // rules — reads in the same languages (twin/localize.ts).
    for (const b of res.doc.twin?.bindings ?? []) {
      for (const item of [b, ...b.rules]) {
        for (const lang of LANGS.filter((l) => l !== 'en')) expect(item.names?.[lang], `${item.name} → ${lang}`).toBeTruthy()
      }
    }
  })
})

describe('a step that shows some bindings', () => {
  it('lets rest what other steps show, and never what no step names', () => {
    const warnings: string[] = []
    const { steps } = parseStory({ steps: [{ title: 'Before', text: 'x', show: ['a', 'b'] }, { title: 'After', text: 'x', show: ['b', 'c', 'lost'] }, { title: 'All', text: 'x' }] }, new Set(['a', 'b', 'c', 'always']), warnings)!
    expect(steps[1].show).toEqual(['b', 'c'])
    expect(warnings).toHaveLength(1)
    expect(restingBindings(steps, 0)).toEqual(['c'])
    expect(restingBindings(steps, 1)).toEqual(['a'])
    expect(restingBindings(steps, 2)).toEqual([])
  })
})

describe('a step that cuts the scene', () => {
  it('cuts in its own step, shows the rest whole, and leaves a tour without cuts alone', () => {
    const warnings: string[] = [], cut = { point: [0, 1, 0], normal: [0, 0, -1] }
    const { steps } = parseStory({ steps: [{ title: 'Whole', text: 'x' }, { title: 'Inside', text: 'x', section: cut }, { title: 'Bad', text: 'x', section: { point: [0, 0, 0], normal: [0, 0, 0] } }] }, new Set(), warnings)!
    expect(steps[1].section).toEqual(cut)
    expect(steps[2].section).toBeUndefined()
    expect(warnings).toHaveLength(1)
    expect(stepCuts(steps, 0)).toEqual([])
    expect(stepCuts(steps, 1)).toEqual([{ point: { x: 0, y: 1, z: 0 }, normal: { x: 0, y: 0, z: -1 } }])
    expect(stepCuts([steps[0]], 0)).toBeNull()
  })

  it('shows the ground as each step says, and whole in the steps that say nothing', () => {
    const warnings: string[] = []
    const say = (ground?: string) => ({ title: 'a', text: 'b', ...(ground ? { ground } : {}) })
    const steps = parseStory({ steps: [say(), say('xray'), say('glass')] }, new Set(), warnings)!.steps
    expect(steps.map((_, i) => stepGround(steps, i))).toEqual(['surface', 'xray', 'surface'])
    expect(stepGround([steps[0]], 0)).toBeNull()
    expect(warnings).toHaveLength(1)
  })
})
