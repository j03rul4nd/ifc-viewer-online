// @vitest-environment node
// The numbers of a version, against the ones that its own page says: they are
// counted there one by one from the round, and here from what the version keeps.

import { readFileSync } from 'node:fs'
import { beforeAll, beforeEach, expect, it, vi } from 'vitest'
import type { Delivery } from '../projects/model'
import { NOT_WRITTEN } from '../round-send/rule-words'
import { clearDbs, installBrowser, storage } from '../round/test-kit'
import { foundIn } from './found'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})
const FILES = ['hole', 'field-a'].map((f) => `tests/fixtures/round-truth/${f}.ifc`)
type Mods = typeof import('../round/prepare') & typeof import('../projects/store')
let m: Mods
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../workers/validator.worker'), ids: () => import('../../../workers/ids.worker') })
  m = { ...await import('../round/prepare'), ...await import('../projects/store') } as Mods
}, 60_000)
beforeEach(() => { clearDbs(); storage.clear(); m.changeProjects(() => []); storage.clear() })

it('says of a version what its page says, also what is only a piece of advice', async () => {
  for (const file of FILES) {
    const opened = await m.openFile(new File([readFileSync(file)], 'casa.ifc')), r = await m.prepareRound({ opened, to: { newProject: { name: 'Casa', check: { kind: 'profile', id: 'quality' } } }, by: 'me', droppedAt: 0 })
    if (!r.ok) throw new Error(r.why)
    const d = m.loadProjects()[0].deliveries[0], rules = r.round.items.map((x) => x.rule), missing = rules.filter((x) => NOT_WRITTEN.has(x)).length, names = rules.filter((x) => x === 'RULE_DUPLICATE_NAME').length
    expect(rules.length).toBeGreaterThan(0); expect(foundIn(d)).toEqual({ problems: rules.length - missing - names, missing, names })
  }
}, 60_000)

it('counts what an IDS asked for and did not get, and does not split what nobody split', () => {
  const d = (x: Partial<Delivery>): Delivery => ({ total: 0, errors: 0, warnings: 0, byRule: {}, ...x }) as Delivery
  // Found by hand: 4 + 1 of its rules, 3 with no material, 2 names, and two requirements that 5 and 0 pieces do not meet (none at all counts as one).
  expect(foundIn(d({ total: 10, byRule: { RULE_X: 4, RULE_Y: 1, RULE_MISSING_MATERIAL: 3, RULE_DUPLICATE_NAME: 2 }, ids: { passed: 1, failed: 2, total: 3, failing: [{ name: 'a', failed: 5 }, { name: 'b', failed: 0 }] } }))).toEqual({ problems: 11, missing: 3, names: 2 })
  expect(foundIn(d({ total: 10 }))).toEqual({ problems: 10, missing: 0, names: 0 })
})
