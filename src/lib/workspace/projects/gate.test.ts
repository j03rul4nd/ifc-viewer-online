import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addDelivery, checkKey, createProject, type CheckedFile, type Project, type ProjectCheck } from './model'
import { except, houseRules, judge, loadLog, publish, publishedIn, removeException, saveHouseRules, withdraw } from './gate'

const IDS: ProjectCheck = { kind: 'ids', name: 'c.ids', xml: '<ids/>' }
const make = (o: Partial<CheckedFile> = {}, check: ProjectCheck = { kind: 'profile', id: 'quality' }): Project => {
  const [l, p] = createProject([], { name: 'Hospital', check })
  return addDelivery(l, p!.id, { fileName: 'a.ifc', size: 1, sha256: 'aa', score: 90, total: 0, errors: 0, warnings: 0, byRule: {}, checkKey: checkKey(check), ...o }, null)[0][0]
}
const outcome = async (p: Project) => (await judge(p, p.deliveries[0])).outcome

beforeEach(() => { localStorage.clear(); vi.restoreAllMocks() })

describe('workspace quality gate', () => {
  it('approves a good delivery and rejects a low score or repeated GlobalIds', async () => {
    expect(await outcome(make())).toBe('approved')
    expect(await outcome(make({ score: 69 }))).toBe('rejected')
    expect(await outcome(make({ byRule: { RULE_DUPLICATE_GUID: 2 } }))).toBe('rejected')
  })
  it('asks for a person when a rule was not run, instead of taking silence for a pass', async () => {
    const { VALIDATION_PROFILES } = await import('../../../types')
    const off = VALIDATION_PROFILES.filter((p) => !p.rules.RULE_DUPLICATE_GUID), on = VALIDATION_PROFILES.filter((p) => p.rules.RULE_DUPLICATE_GUID)
    for (const p of off) expect(await outcome(make({}, { kind: 'profile', id: p.id }))).toBe('pending_review')
    for (const p of on) expect(await outcome(make({}, { kind: 'profile', id: p.id }))).toBe('approved')
  })
  it('looks at the IDS only where the project has one', async () => {
    const ids = (failed: number) => ({ passed: 1, failed, total: 1 + failed, failing: [] })
    expect(await outcome(make({ ids: ids(0) }, IDS))).toBe('approved')
    expect(await outcome(make({ ids: ids(1) }, IDS))).toBe('rejected')
    expect(await outcome(make({}, IDS))).toBe('pending_review')
  })
  it('never publishes what is rejected, and says who published the rest', async () => {
    const bad = make({ score: 10 }), good = make()
    expect(await publish(bad, bad.deliveries[0], 'Ana')).toBe('blocked')
    expect(await publish(good, good.deliveries[0], ' ')).toBe('needs-name')
    expect(await publish(good, good.deliveries[0], 'Ana')).toBe('ok')
    expect(publishedIn(loadLog(), good, '')).toMatchObject({ d: { label: 'v1' }, e: { by: 'Ana', outcome: 'approved' } })
    expect(withdraw(good, good.deliveries[0], 'Ana', '')).toBe('needs-reason')
    expect(withdraw(good, good.deliveries[0], 'Ana', 'wrong file')).toBe('ok')
    expect(publishedIn(loadLog(), good, '')).toBeNull()
    expect(loadLog().map((e) => e.type)).toEqual(['withdrawn', 'published'])
  })
  it('each discipline has its own: publishing the interiors does not take back the structure', async () => {
    const one = make(), str = { ...one.deliveries[0], id: 'str', label: 'v1', stream: 'S', sha256: 'bb' }, p = { ...one, deliveries: [...one.deliveries, str] }
    await publish(p, str, 'Ana'); await publish(p, p.deliveries[0], 'Pau')
    const log = loadLog(), who = (q: Project, s: string) => publishedIn(log, q, s)?.e.by
    expect([who(p, 'S'), who(p, ''), who(p, 'M')]).toEqual(['Ana', 'Pau', undefined])
    // Deleted, it leaves nothing published in its discipline and the other as it was.
    expect([who({ ...p, deliveries: [str] }, ''), who({ ...p, deliveries: [str] }, 'S')]).toEqual([undefined, 'Ana'])
    // An old event did not say its discipline: once its version is gone, nothing older is called published.
    expect(publishedIn(log.map(({ stream: _, ...e }) => e), { ...p, deliveries: [str] }, 'S')).toBeNull()
  })
  it('a review needs a reason', async () => {
    const p = make({}, IDS)
    expect(await publish(p, p.deliveries[0], 'Ana')).toBe('needs-reason')
    expect(await publish(p, p.deliveries[0], 'Ana', 'checked by hand')).toBe('ok')
  })
  it('an exception opens the gate for that file only, until it is removed', async () => {
    const p = make({ score: 10 }), d = p.deliveries[0]
    expect(except(p, d, 'score', 'Ana', '')).toBe('needs-reason')
    expect(except(p, d, 'score', 'Ana', 'early draft')).toBe('ok')
    expect(await outcome(p)).toBe('approved_with_observations')
    expect(await outcome(make({ score: 10, sha256: 'bb' }))).toBe('rejected')
    removeException(p, d, 'score', 'Ana')
    expect(await outcome(p)).toBe('rejected')
  })
  it('keeps the house rules and writes the change down', async () => {
    expect(houseRules()).toEqual({ minScore: 70, guids: true, ids: true })
    expect(saveHouseRules({ minScore: 95, guids: false, ids: true }, 'Ana')).toBe('ok')
    expect(houseRules()).toEqual({ minScore: 95, guids: false, ids: true })
    expect(await outcome(make())).toBe('rejected')
    expect(loadLog()[0]).toMatchObject({ type: 'rules', by: 'Ana' })
  })
  it('says so when the browser cannot save', async () => {
    const p = make()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full') })
    expect(await publish(p, p.deliveries[0], 'Ana')).toBe('no-room')
    expect(except(p, p.deliveries[0], 'score', 'Ana', 'x')).toBe('no-room')
    expect(saveHouseRules({ minScore: 5, guids: true, ids: true }, 'Ana')).toBe('no-room')
  })
})
