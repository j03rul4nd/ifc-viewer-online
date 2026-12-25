// Fixed and new between two versions, when a requirement fails on more than the
// 200 elements a result keeps as objects, and when one list is partial.
import { describe, expect, it } from 'vitest'
import { checkSpec, summarizeResults } from '../ids/ids-engine'
import { withoutMore } from '../ids/ids-failures'
import { diffIdsResults } from '../ids/ids-diff'
import { idsElementStats } from '../ids/ids-stats'
import type { IdsDocument, IdsElement, IdsResult } from '../ids/ids-types'
import { atLeast, diffIdsAcrossVersions, runIdsOnSet, type IdsSetRun } from './ids-versions'
import { buildNewTopics, planTopicUpdates, type BcfSyncText } from './bcf-sync'
import { diffToHtml, type ReportText } from './report'
import type { ModelSnapshot, SetDiff } from './types'
import type { BcfTopic } from '../../types'

const doc: IdsDocument = { specifications: [{
  name: 'Fire rating', applicability: [{ kind: 'entity', name: { simpleValue: 'IFCWALL' } }],
  requirements: [{ cardinality: 'required', facet: { kind: 'attribute', name: { simpleValue: 'Tag' } } }],
}] }
// 600 walls. Before: 0..499 fail. After: 0..59 are fixed, 500..509 are new: 450 fail.
const FIXED = Array.from({ length: 60 }, (_, i) => `g${i}`)
const NEW = Array.from({ length: 10 }, (_, i) => `g${500 + i}`)
const walls = (fails: (i: number) => boolean, shift: number, order = (i: number) => i): IdsElement[] =>
  Array.from({ length: 600 }, (_, k) => order(k)).map((i, k) => ({
    expressId: shift + k, ifcClass: 'IFCWALL', name: `W${i}`, globalId: `g${i}`, attributes: (fails(i) ? {} : { Tag: 'ok' }) as IdsElement['attributes'], psets: {},
  }))
const snap = (elements: IdsElement[]): ModelSnapshot => ({ fileName: 'a.ifc', schema: 'IFC4', elements } as unknown as ModelSnapshot)
// The second export writes the elements in the opposite order, with other ids.
const before = runIdsOnSet(doc, [snap(walls((i) => i < 500, 1000))])
const after = runIdsOnSet(doc, [snap(walls((i) => (i >= 60 && i < 500) || (i >= 500 && i < 510), 9000, (k) => 599 - k))])
/** As a result saved before the full list existed, or sent by the SDK. */
const cut = (r: IdsSetRun): IdsSetRun => ({ ...r, byFile: Object.fromEntries(Object.entries(r.byFile).map(([f, x]) => [f, withoutMore(x)])) })
const gids = (l: Array<{ globalId: string }>): string[] => l.map((f) => f.globalId).sort()

describe('IDS across versions, beyond 200 failures', () => {
  it('names exactly the fixed and the new ones when both lists are whole', () => {
    const d = diffIdsAcrossVersions(before, after)
    expect(gids(d.resolved)).toEqual([...FIXED].sort())
    expect(gids(d.introduced)).toEqual([...NEW].sort())
    expect(d.persistent).toBe(440)
    expect(d.partialSpecs).toEqual([])
    expect(d.bySpec[0]).toMatchObject({ baseFailed: 500, headFailed: 450, partial: false })
  })

  it('partial before: claims nothing new; what it calls fixed is fixed', () => {
    const d = diffIdsAcrossVersions(cut(before), after)
    expect(d.introduced).toEqual([])
    expect(gids(d.resolved)).toEqual([...FIXED].sort()) // the first 200 hold them, and the new list is whole
    expect(d.partialSpecs).toEqual(['Fire rating'])
    expect(d.bySpec[0]).toMatchObject({ baseFailed: 500, headFailed: 450, partial: true })
  })

  it('partial after: claims nothing fixed; what it calls new is new', () => {
    const d = diffIdsAcrossVersions(before, cut(after))
    expect(d.resolved).toEqual([])
    expect(gids(d.introduced)).toEqual([...NEW].sort())
    expect(d.partialSpecs).toEqual(['Fire rating'])
  })

  it('both partial: no claim at all, only the true counts', () => {
    const d = diffIdsAcrossVersions(cut(before), cut(after))
    expect([d.resolved, d.introduced]).toEqual([[], []])
    expect(d.bySpec[0]).toMatchObject({ baseFailed: 500, headFailed: 450, partial: true })
    expect(atLeast(d.resolved.length, d)).toBe('—')
    expect(atLeast(3, d)).toBe('≥ 3')
    expect(atLeast(0, { partialSpecs: [] })).toBe('0')
  })

  it('an element without GlobalId is never called fixed or new', () => {
    const anon = (n: number): IdsSetRun => runIdsOnSet(doc, [snap([{ expressId: n, ifcClass: 'IFCWALL', name: 'x', attributes: {}, psets: {} }])])
    const d = diffIdsAcrossVersions(anon(1), anon(2))
    expect([d.resolved, d.introduced, d.partialSpecs]).toEqual([[], [], ['Fire rating']])
  })

  it('a required element absent in both versions is still the same failure', () => {
    const none = runIdsOnSet(doc, [snap([])])
    expect(diffIdsAcrossVersions(none, { ...none, byFile: { 'b.ifc': none.byFile['a.ifc'] } })).toMatchObject({ resolved: [], introduced: [], persistent: 1, partialSpecs: [] })
  })

  it('BCF proposes no closing and opens no topic on what is not known', () => {
    const text = { idsResolved: () => 'resolved', unchanged: () => 'unchanged', proposeClose: 'close', idsTopicTitle: (s: string, n: number) => `${s} ${n}`, author: 'a' } as unknown as BcfSyncText
    const diff = { elements: [], headLabel: 'v2' } as unknown as SetDiff
    // g300 fails in both versions and is beyond the first 200 of the second.
    const topics = [{ guid: 't', viewpoints: [{ guid: 'v', componentGuids: ['g300'] }] } as unknown as BcfTopic]
    const d = diffIdsAcrossVersions(before, cut(after))
    expect(planTopicUpdates(topics, diff, text, d)[0].proposedStatus).toBeUndefined()
    expect(buildNewTopics(diff, text, diffIdsAcrossVersions(cut(before), cut(after)))).toEqual([])
    expect(buildNewTopics(diff, text, diffIdsAcrossVersions(before, after))[0].title).toBe('Fire rating 10')
  })

  it('the HTML report says the list is partial, and only then', () => {
    const text = { idsPartial: (s: string) => `PARTIAL ${s}`, subtitle: () => '', truncated: () => '', pairing: {}, statusLabel: {}, category: {}, idsResolved: 'Resolved' } as unknown as ReportText
    const diff = { createdAt: 0, counts: { added: 0, removed: 0, modified: 0, unchanged: 1 }, elements: [], files: [], byClass: {}, byStorey: {} } as unknown as SetDiff
    const html = diffToHtml(diff, text, diffIdsAcrossVersions(cut(before), cut(after)))
    expect(html).toContain('PARTIAL Fire rating')
    expect(html).toContain('500/600')
    expect(diffToHtml(diff, text, diffIdsAcrossVersions(before, after))).not.toContain('PARTIAL')
  })
})

describe('re-run of the same file, beyond 200 failures', () => {
  const run = (from: number, to: number): IdsResult =>
    summarizeResults('t', [checkSpec(doc.specifications[0], walls((i) => i >= from && i < to, 1), { moreLimit: 5000 })])
  const a = run(0, 500), b = run(60, 510)

  it('whole lists: 60 fixed, 10 new', () => {
    const d = diffIdsResults(a, b)
    expect(d).toMatchObject({ resolved: 60, added: 10, persistent: 440 })
    expect(d.partial).toBeUndefined()
    expect(idsElementStats(a).failingElements).toBe(500)
  })

  it('a partial list claims only what it knows, and gives the true counts', () => {
    const partial = { prevFailed: 500, currFailed: 450 }
    expect(diffIdsResults(withoutMore(a), b)).toMatchObject({ resolved: 60, added: 0, partial })
    expect(diffIdsResults(a, withoutMore(b))).toMatchObject({ resolved: 0, added: 0, partial }) // the new ones are beyond its first 200
    expect(diffIdsResults(withoutMore(a), withoutMore(b))).toMatchObject({ resolved: 0, added: 0, partial, unchanged: false })
  })

  it('has its sentences in ten languages', () => {
    const ids = import.meta.glob('../../locales/*/ids.json', { import: 'default', eager: true }) as Record<string, { diff: { partial?: string } }>
    const cmp = import.meta.glob('../../locales/*/compare.json', { import: 'default', eager: true }) as Record<string, { ids: { partial?: string } }>
    expect([Object.keys(ids).length, Object.keys(cmp).length]).toEqual([10, 10])
    for (const [p, j] of Object.entries(ids)) for (const v of ['{{prevFailed}}', '{{currFailed}}']) expect(j.diff.partial, p).toContain(v)
    for (const [p, j] of Object.entries(cmp)) expect(j.ids.partial, p).toContain('{{specs}}')
  })
})
