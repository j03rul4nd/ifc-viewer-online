// @vitest-environment node
// The building of the example against its truth, which was written before
// (fixtures/example/expected.json): the real engines find what is wrong on
// purpose, what changed and what crosses, and nothing else.
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
// @ts-expect-error plain .mjs, no types
import { FILES as MADE, NEXT as AFTER } from '../../../../../scripts/example/building.mjs'
import { clearDbs, storage } from '../../round/test-kit'
import { install } from '../../decide/truth/kit'
import type { CheckResult } from '../../projects/check'
import type { Delivery } from '../../projects/model'
import type { Round } from '../../round/types'
import { ASKS, askSet, mark } from './asks'

const truth = JSON.parse(readFileSync('fixtures/example/expected.json', 'utf8')) as {
  building: { storeys: string[]; columns: Record<string, number>; teethOfTheRoof: number; trees: string[] }
  versions: Record<string, { general: Record<string, string[]>; asked: Record<string, string[]> }>
  changes: Record<'A' | 'S', { added: string[]; removed: string[]; moved: string[]; data: string[] }>
  clashes: { before: string[][]; after: string[][]; movedCm: Record<string, number> }
  everyday: { door: { column: string; door: string }; stair: { headCm: [number, number] }; afterNext: string[][] }
  client: { asks: number; metByA2: number }
}
const ASK_OF: Record<string, string> = { fireDoors: 'doors' }
type Key = 'A1' | 'S1' | 'M1' | 'A2' | 'S2' | 'S3' | 'M2'
type Made = Record<Key, [string, () => string]>
const FILES = MADE as Partial<Made>, ALL = { ...MADE, ...AFTER } as Made
const text = Object.fromEntries(Object.entries(ALL).map(([k, [, make]]) => [k, make()])) as Record<Key, string>
const tagOf = (file: string, g: string): string => { const l = file.split('\n').find((x) => x.includes(`('${g}'`))!; return /=IFCSPACE\(/.test(l) ? /^[^']*'[^']*',[^,]*,'([^']*)'/.exec(l)![1] : [...l.matchAll(/'([^']*)'/g)].map((m) => m[1]).pop()! }

const found: Partial<Record<Key, CheckResult>> = {}, rounds: Partial<Record<Key, Round>> = {}, born: Partial<Record<Key, Delivery>> = {}
let clashes: Partial<Record<Key, string[][]>> = {}
beforeAll(async () => {
  await install(); clearDbs(); storage.clear()
  const [{ openFile, prepareRound }, { checkFile }, { ruleSetCheck }, { runRoundClash }, { loadClashRun }, { loadProjects }] = await Promise.all([import('../../round/prepare'), import('../../projects/check'), import('../../rules/store'), import('../../round-clash/run'), import('../../round-clash/store'), import('../../projects/store')])
  const check = (await ruleSetCheck(askSet('2026-01-05')))!; clashes = {}
  let projectId = ''
  for (const k of ['A1', 'S1', 'M1', 'A2', 'S2', 'S3', 'M2'] as Key[]) {
    const file = new File([text[k]], ALL[k][0]), opened = await openFile(file), stream = k[0] === 'A' ? '' : k[0]
    found[k] = await checkFile({ name: file.name, bytes: opened.bytes, sha256: opened.sha256 }, check)
    const r = await prepareRound({ opened, to: projectId ? { projectId, stream } : { newProject: { name: 'Corner', discipline: 'A', check } }, by: '', droppedAt: Date.now() })
    if (!r.ok) throw new Error(`${k}: ${r.why}`)
    projectId = r.projectId; rounds[k] = r.round; born[k] = r.delivery
    await runRoundClash({ project: loadProjects()[0], deliveryId: r.delivery.id }); const run = await loadClashRun(r.delivery.id)
    clashes[k] = (run?.clashes ?? []).map((c) => [c.a.n, c.b.n].sort())
  }
}, 240_000)

describe('the building of the example', () => {
  it('is what the truth says it is', () => {
    const A = text.A1, S = text.S1
    expect([...A.matchAll(/=IFCBUILDINGSTOREY\('[^']*',#\d+,'([^']*)'/g)].map((m) => m[1])).toEqual(truth.building.storeys)
    expect(Object.fromEntries(Object.keys(truth.building.columns).map((l, i) => [l, [...S.matchAll(/=IFCCOLUMN\([^\n]*'C-([B0-9])\.\d\d'/g)].filter((m) => m[1] === ['B', '0', '1', '2'][i]).length]))).toEqual(truth.building.columns)
    expect((A.match(/=IFCSLAB\([^\n]*\.ROOF\./g) ?? []).length).toBe(truth.building.teethOfTheRoof)
    expect([...A.matchAll(/=IFCGEOGRAPHICELEMENT\([^\n]*'(T-\d\d)'/g)].map((m) => m[1])).toEqual(truth.building.trees)
  })
  it('is always the same bytes', () => { for (const k of Object.keys(ALL) as Key[]) expect(ALL[k][1]()).toBe(text[k]) })

  for (const k of ['A1', 'S1', 'M1', 'A2', 'S2'] as Key[]) it(`${k}: what is wrong is what is wrong on purpose`, () => {
    const by = (l: ReadonlyArray<{ r: string; g: string | null; m: string }>): Record<string, string[]> => { const o: Record<string, string[]> = {}; for (const i of l) (o[i.r] ??= []).push(i.g ? tagOf(text[k], i.g) : i.m); for (const x of Object.values(o)) x.sort(); return o }
    expect(by(found[k]!.issues)).toEqual(truth.versions[k].general)
    const asked = Object.fromEntries(Object.entries(truth.versions[k].asked).map(([a, l]) => [mark(`ask.${ASK_OF[a] ?? a}`), l])), got = by(found[k]!.requirements ?? [])
    expect(Object.fromEntries(Object.entries(got).map(([r, l]) => [Object.keys(asked).find((a) => r.includes(a)) ?? r, l]))).toEqual(asked)
    expect(found[k]!.blind).toBeUndefined()
  })
  it('meets as many of the rules of the client as it says', () => { const s = found.A2!.file.ids!; expect([ASKS.length, s.passed + s.failed <= s.total, s.failed]).toEqual([truth.client.asks, true, truth.client.asks - truth.client.metByA2]) })

  for (const k of ['A', 'S'] as const) it(`${k}: what changed between its two versions`, () => {
    const l = rounds[`${k}2` as Key]!.model.changes, t = truth.changes[k], of = (f: (c: (typeof l)[number]) => boolean): string[] => l.filter(f).map((c) => (c.el.g ? tagOf(text[`${k}${c.kind === 'removed' ? 1 : 2}` as Key], c.el.g) : '?')).sort()
    expect(rounds[`${k}2` as Key]!.model.failure).toBeNull()
    expect({ added: of((c) => c.kind === 'added'), removed: of((c) => c.kind === 'removed'), rest: of((c) => c.kind !== 'added' && c.kind !== 'removed') }).toEqual({ added: t.added, removed: t.removed, rest: [...t.moved, ...t.data].sort() })
  })
  it('what does not fit is what does not fit on purpose, and in the next version nothing is left', () => {
    const l = (k: Key): string[][] => [...clashes[k] ?? []].sort((a, b) => a.join().localeCompare(b.join()))
    expect([l('A1'), l('S1')]).toEqual([[], []]); expect(l('M1')).toEqual(truth.clashes.before); expect(l('A2')).toEqual(truth.clashes.before); expect(l('S2')).toEqual(truth.clashes.after); expect(l('M2')).toEqual(truth.everyday.afterNext)
  })
  it('moves what it says, by what it says', () => {
    const at = (k: Key, tag: string): number[] => { const t = text[k], line = (id: string): string => t.split('\n').find((x) => x.startsWith(`${id}=`))!, own = t.split('\n').find((x) => x.includes(`'${tag}'`))!, nums = (x: string): string[] => [...x.matchAll(/#\d+/g)].map((m) => m[0]); let id = nums(own).slice(1).find((x) => /IFCLOCALPLACEMENT/.test(line(x)))!; id = nums(line(id)).pop()!; const p = line(nums(line(id))[1]); return /\(\(([^)]*)\)\)/.exec(p)![1].split(',').map(Number) }
    for (const [tag, cm] of Object.entries(truth.clashes.movedCm)) { const a = at('S1', tag), b = at('S2', tag), c = at('S3', tag); expect(Math.round(Math.hypot(...a.map((x, i) => x - b[i])) * 100), tag).toBe(cm); expect(c).toEqual(a) }
  })
})
