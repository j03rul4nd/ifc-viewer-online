// @vitest-environment node
// The house exported with another north: its site is turned, and nothing in it is another.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, expect, it } from 'vitest'
import type { ModelSnapshot } from '../../compare/types'
import { matchElements } from './elements'
import { snapshotOf } from './test-kit'

const text = (v: string): string => readFileSync(join(process.cwd(), `src/lib/workspace/round-affected/house/NAVE-IVO-ZZ-XX-M3-A-0001-${v}.ifc`), 'latin1')
const SITE = '#12=IFCAXIS2PLACEMENT3D(#11,$,$);', a = (20 * Math.PI) / 180
const turned = (t: string): string => t.replace(SITE, `#90001=IFCDIRECTION((0.,0.,1.));\n#90002=IFCDIRECTION((${Math.cos(a).toFixed(12)},${Math.sin(a).toFixed(12)},0.));\n#90003=IFCCARTESIANPOINT((30.,-12.,1.5));\n#12=IFCAXIS2PLACEMENT3D(#90003,#90001,#90002);`)
const none: ReadonlySet<string> = new Set(), compare = (before: ModelSnapshot, after: ModelSnapshot) => matchElements({ before, after, failedBefore: none, failsNow: none, failure: null as never }).model
let one: ModelSnapshot, one20: ModelSnapshot, two: ModelSnapshot, two20: ModelSnapshot
beforeAll(async () => { const s = (t: string) => snapshotOf(Uint8Array.from(Buffer.from(t, 'latin1'))); expect(text('P01')).toContain(SITE); expect(text('P02')).toContain(SITE); one = await s(text('P01')); one20 = await s(turned(text('P01'))); two = await s(text('P02')); two20 = await s(turned(text('P02'))) }, 60_000)

it('only turned and moved: one sentence, and not one change', () => {
  const m = compare(one, one20); expect(m.turn).toBeCloseTo(20, 2); expect(m.changes).toEqual([]); expect(m.notCompared).toMatchObject(compare(one, one).notCompared)
  expect(compare(one20, one).turn).toBeCloseTo(-20, 2); expect(compare(one20, one).changes).toEqual([]); expect(compare(one, one).turn).toBeUndefined()
})
it('turned, and with the changes of its new version: they are the same ones as without the turn', () => {
  const plain = compare(one, two), m = compare(one, two20), said = (x: typeof m) => x.changes.map((c) => `${c.kind} ${c.el.g}`).sort()
  expect(plain.changes.length).toBeGreaterThan(0); expect(m.turn).toBeCloseTo(20, 2); expect(said(m)).toEqual(said(plain)); expect(m.byKind).toEqual(plain.byKind)
})
