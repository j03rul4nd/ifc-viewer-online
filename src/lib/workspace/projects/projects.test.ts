import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ABSENT, activity, addDelivery, checkKey, createProject, diffIssues, latest, nextLabel, problemsIn, readProjects, removeDelivery, ruleChanges, sameFile, scoreDrop, storable, updateProject, verdict, type CheckedFile, type Delivery, type Project, type StoredIssue, monthsOfCost } from './model'
import { changeProjects, keepFile, keptFile, loadProjects } from './store'
import { memoryCdeStore } from '../cde/store'
import { hashFile, NotIfcError } from './check'
import { DICT, LANGS, projT } from '../../../components/workspace/sections/projects/strings'
import { DICT as ROUND } from '../../../components/workspace/sections/round/strings'
import { mergeProjects, makeBackup, readBackup, restoreBackup } from './backup'
import { deliveryReportHtml } from '../../../components/workspace/sections/projects/report'
import { historyCsv } from '../../../components/workspace/sections/projects/RealProjects'

const KEY = checkKey({ kind: 'profile', id: 'quality' })
const file = (o: Partial<CheckedFile> = {}): CheckedFile => ({ fileName: 'a.ifc', size: 10, sha256: 'aa', score: 80, total: 2, errors: 1, warnings: 1, byRule: { R1: 1, R2: 1 }, checkKey: KEY, ...o })
const issue = (o: Partial<StoredIssue> = {}): StoredIssue => ({ r: 'R1', s: 'error', g: 'G1', c: 'IFCWALL', n: 'Wall', m: 'x', ...o })
const make = (min: number | null = null): [Project[], string] => { const [l, p] = createProject([], { name: ' Hospital  Norte ', check: { kind: 'profile', id: 'quality' }, minScore: min }); return [l, p!.id] }

describe('projects', () => {
  it('needs a name, tidies it, and never reuses a label', () => {
    expect(createProject([], { name: ' a ', check: { kind: 'profile', id: 'basic' } })[1]).toBeNull()
    let [l, id] = make()
    expect(l[0].name).toBe('Hospital Norte')
    ;[l] = addDelivery(l, id, file(), null); ;[l] = addDelivery(l, id, file({ sha256: 'bb' }), null)
    l = removeDelivery(l, id, l[0].deliveries[0].id)
    expect(nextLabel(l[0])).toBe('v3')
  })
  it('matches issues by rule and GlobalId, not by STEP number', () => {
    const d = diffIssues([issue(), issue({ g: null, m: 'Entity #12 broken' }), issue({ g: 'G3' })], [issue({ m: 'other text' }), issue({ g: null, m: 'Entity #99 broken' }), issue({ g: 'G4' })])
    expect([d.added.map((i) => i.g), d.fixed.map((i) => i.g), d.kept]).toEqual([['G4'], ['G3'], 2])
  })
  describe('a list that is not whole', () => {
    const R = 'RULE_MISSING_NAME', says = (n: number, o: object = {}) => ({ byRule: { [R]: n }, ...o })
    const some = (from: number, n: number) => Array.from({ length: n }, (_, k) => issue({ r: R, g: `G${from + k}` }))
    it('what fell out of it is not fixed, and what came into it is not new', () => {
      expect(diffIssues(some(0, 5), some(5, 5), says(9), says(8))).toEqual({ added: [], fixed: [], kept: 0, partial: { before: 9, after: 8 } })
    })
    it('a whole list now proves what was fixed; a whole one before, what is new', () => {
      const less = diffIssues(some(0, 5), some(4, 2), says(9), says(2)), more = diffIssues(some(0, 2), some(1, 5), says(2), says(9))
      expect([less.fixed.length, less.added.length, more.fixed.length, more.added.length]).toEqual([4, 0, 0, 4])
    })
    it('a rule that did not run to the end has fixed nothing', () => {
      expect(diffIssues(some(0, 3), [], says(3), { byRule: {}, notRun: [R] }).fixed).toEqual([])
    })
    it('the line that says how many are left is not a problem, and the other rules compare as always', () => {
      const more = (n: number) => issue({ r: R, g: null, c: '', n: '', m: `${n} more found — showing first 500.` })
      const d = diffIssues([...some(0, 2), more(7), issue()], [...some(0, 2), more(3), issue({ g: 'G2' })])
      expect(d).toEqual({ added: [issue({ g: 'G2' })], fixed: [issue()], kept: 2, partial: { before: 9, after: 5 } })
    })
    it('says nothing of it when both are whole', () => {
      expect(diffIssues(some(0, 3), some(1, 3), says(3), says(3))).not.toHaveProperty('partial')
    })
  })
  it('counts repeated equal issues one by one', () => {
    expect(diffIssues([issue(), issue()], [issue()])).toMatchObject({ added: [], kept: 1, fixed: [issue()] })
  })
  it('keeps errors when it has to cut', () => {
    const i = (severity: 'info' | 'error') => ({ ruleId: 'R', severity, globalId: 'g', ifcClass: '', elementName: '', message: '' }) as never
    expect(storable([i('info'), i('info'), i('error')], 1)[0].s).toBe('error')
  })
  it('the first delivery has nothing to compare with; the next says what is new', () => {
    let [l, id] = make()
    ;[l] = addDelivery(l, id, file(), null)
    ;[l] = addDelivery(l, id, file({ sha256: 'bb', score: 70 }), { added: [issue()], fixed: [] })
    expect(latest(l[0])).toMatchObject({ label: 'v2', newIssues: 1, fixedIssues: 0 })
    expect(scoreDrop(l[0])).toBe(10)
    expect(ruleChanges({ byRule: { A: 5, B: 1 } }, { byRule: { A: 2, B: 4 } }).map((r) => r.rule)).toEqual(['B', 'A'])
  })
  it('does not call it a drop when the requirements changed', () => {
    let [l, id] = make()
    ;[l] = addDelivery(l, id, file(), null)
    l = updateProject(l, id, { check: { kind: 'ids', name: 'x.ids', xml: '<ids/>' } })
    expect(sameFile(l[0], 'aa')).toBeUndefined()
    ;[l] = addDelivery(l, id, file({ score: 10, checkKey: checkKey(l[0].check) }), null)
    expect(scoreDrop(l[0])).toBe(0)
  })
  it('a verdict needs something to meet', () => {
    const run = (min: number | null, o: Partial<CheckedFile> = {}, ids = false) => { let [l, id] = make(min); if (ids) l = updateProject(l, id, { check: { kind: 'ids', name: 'a', xml: 'b' } }); const [n, d] = addDelivery(l, id, file(o), null); return verdict(n[0], d!) }
    expect([run(null), run(80), run(81)]).toEqual(['unset', 'meets', 'below'])
    expect(run(null, { ids: { passed: 1, failed: 1, total: 2, failing: [] } }, true)).toBe('below')
  })
  it('counts what happened in a period', () => {
    let [l, id] = make(75)
    ;[l] = addDelivery(l, id, file(), null, '2026-10-01T00:00:00Z')
    ;[l] = addDelivery(l, id, file({ score: 50 }), { added: [], fixed: [issue()] }, '2026-12-01T00:00:00Z')
    expect(activity(l, '2026-11-01')).toEqual({ checked: 1, stopped: 1, met: 0, fixed: 1, projects: 1 })
  })
  it('leaves out what it cannot read and keeps the rest', () => {
    let [l, id] = make(); ;[l] = addDelivery(l, id, file(), null)
    const stored = JSON.parse(JSON.stringify({ v: 1, projects: [...l, { id: 1 }, null] }))
    stored.projects[0].deliveries.push({ id: 'broken' })
    expect(readProjects(stored)).toEqual(l)
    expect([readProjects(null), readProjects({ projects: 'x' })]).toEqual([[], []])
  })
})

describe('storage', () => {
  beforeEach(() => { localStorage.clear(); vi.restoreAllMocks() })
  it('changes what is stored now, and says so when it could not save', () => {
    expect(changeProjects((l) => createProject(l, { name: 'One', check: { kind: 'profile', id: 'basic' } })[0])).toBe(true)
    expect(loadProjects()).toHaveLength(1)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
    expect(changeProjects(() => [])).toBe(false)
    expect(loadProjects()).toHaveLength(1)
  })
  it('keeps the IFC in Files, in a folder of the project', async () => {
    const store = memoryCdeStore()
    const id = await keepFile({ name: 'Hospital/Norte' }, new File(['x'], 'm.ifc'), 'me', store)
    expect((await keptFile(id, store))?.name).toBe('m.ifc')
    expect(Object.values((await store.load())!.nodes).map((n) => n.name)).toContain('Hospital-Norte')
    expect(await keptFile('gone', store)).toBeNull()
  })
  it('refuses a file that is not an IFC before any engine runs', async () => {
    const f = new File(['PK'], 'a.ifc'); f.arrayBuffer ??= async () => new TextEncoder().encode('PK').buffer as ArrayBuffer
    await expect(hashFile(f)).rejects.toBeInstanceOf(NotIfcError)
  })
})

it('sets against the work only the months since the first delivery', () => {
  const now = new Date('2026-12-17T10:00:00Z'), at = (d: string) => { let [l, id] = make(); ;[l] = addDelivery(l, id, file(), null, d); return l }
  expect(monthsOfCost(at('2026-12-17T08:00:00Z'), 3, now)).toEqual({ months: 1, since: '2026-12-17T08:00:00Z' })
  expect(monthsOfCost(at('2026-11-01T08:00:00Z'), 3, now).months).toBe(2)
  expect(monthsOfCost(at('2026-01-01T08:00:00Z'), 3, now)).toEqual({ months: 3, since: null })
  expect(monthsOfCost([], 3, now).months).toBe(3)
})

describe('backup', () => {
  beforeEach(() => localStorage.clear())
  it('merges: keeps every delivery of both and the settings changed last', () => {
    let [l, id] = make(); ;[l] = addDelivery(l, id, file(), null, '2026-12-01T00:00:00Z')
    const [a] = addDelivery(l, id, file({ sha256: 'bb' }), null, '2026-12-03T00:00:00Z'), [b] = addDelivery(l, id, file({ sha256: 'cc' }), null, '2026-12-02T00:00:00Z')
    const renamed = updateProject(b, id, { name: 'Renamed' }, '2026-12-09T00:00:00Z')
    const m = mergeProjects(a, renamed)
    expect([m.length, m[0].name, m[0].deliveries.map((d) => d.sha256)]).toEqual([1, 'Renamed', ['aa', 'cc', 'bb']])
    expect(mergeProjects(m, renamed)).toEqual(m)
  })
  it('a version that came with the clock wrong stays where it was', () => {
    let [l, id] = make(); for (const [k, at] of ['2026-12-01', '2026-12-02', '2025-11-01'].entries()) [l] = addDelivery(l, id, file({ sha256: `s${k + 1}` }), null, `${at}T00:00:00Z`)
    const order = (x: typeof l): string[] => x[0].deliveries.map((d) => d.label)
    expect(order(mergeProjects(l, l))).toEqual(['v1', 'v2', 'v3'])
    const [more] = addDelivery(l, id, file({ sha256: 's4' }), null, '2026-12-09T00:00:00Z')
    expect([order(mergeProjects(l, more)), order(mergeProjects(more, l))]).toEqual([['v1', 'v2', 'v3', 'v4'], ['v1', 'v2', 'v3', 'v4']])
  })
  it('goes out and back in, and refuses any other file', async () => {
    let [l, id] = make(); ;[l] = addDelivery(l, id, file(), null)
    changeProjects(() => l)
    const text = JSON.stringify(await makeBackup())
    localStorage.clear()
    expect(await restoreBackup(text)).toEqual({ ok: true, projects: 1, deliveries: 1 })
    expect(loadProjects()).toEqual(l)
    expect(await restoreBackup(text)).toEqual({ ok: true, projects: 0, deliveries: 0 })
    for (const bad of ['nope', '{}', '{"kind":"other","v":1}']) expect(await restoreBackup(bad)).toEqual({ ok: false, why: 'not-a-backup' })
  })
  it('drops issues that are not issues or belong to nothing', () => {
    let [l, id] = make(); ;[l] = addDelivery(l, id, file(), null)
    const d = l[0].deliveries[0].id
    expect(readBackup(JSON.stringify({ kind: 'ifc-viewer-online/projects', v: 1, projects: l, issues: { [d]: [issue(), { r: 1 }, null], other: [issue()] } }))!.issues).toEqual({ [d]: [issue()] })
  })
})

describe('delivery report', () => {
  const j = (t: string, v?: Record<string, unknown>) => projT('en', t, v)
  it('escapes what comes from the file and the user, and names no studio when there is none', () => {
    let [l, id] = make(90); ;[l] = addDelivery(l, id, file({ fileName: '<img src=x>.ifc', note: '<script>1</script>', score: 50 }), null)
    const html = deliveryReportHtml({ project: l[0], d: l[0].deliveries[0], issues: [issue({ n: '<b>W</b>' })], brand: { studio: '' }, j, lang: 'en' })
    expect(html).not.toMatch(/<script>|<img src=x|<b>W/)
    expect(html).toContain('Does not meet the requirements')
    expect(html).toContain('<html lang="en">')
    expect(html).not.toContain('Published by')
    const out = deliveryReportHtml({ project: l[0], d: l[0].deliveries[0], issues: null, brand: { studio: '' }, j, lang: 'en', published: { at: '2026-12-17T00:00:00Z', type: 'published', by: '<i>Ana</i>' } })
    expect(out).toContain('Published by &lt;i&gt;Ana')
  })
  it('says what is wrong: once when it is the same for all, on each element when it is not, and for the whole file', () => {
    let [l, id] = make(); ;[l] = addDelivery(l, id, file({ byRule: { R1: 2, R2: 2, R3: 1 } }), null)
    const html = deliveryReportHtml({ project: l[0], d: l[0].deliveries[0], brand: { studio: '' }, j, lang: 'en', say: (m) => `${m}!`, issues: [
      issue({ m: 'No name' }), issue({ g: 'G2', m: 'No name' }), issue({ r: 'R2', m: 'Missing <A>' }), issue({ r: 'R2', g: 'G2', m: 'Missing B' }), issue({ r: 'R3', g: null, m: 'No author' }),
    ] })
    expect(html.split('No name!').length - 1).toBe(1)
    expect(html).toContain('<td>Missing &lt;A&gt;!</td>'); expect(html).toContain('<td>Missing B!</td>')
    expect(html).toContain('<p class="muted">No author!</p>')
  })
  it('with rules of its own it is about them, and the general score says what it measures', () => {
    const check = { kind: 'ids', name: 'Junta', xml: '<ids/>' } as const, failing = [{ name: 'Rooms', failed: 1 }, { name: 'Fire', failed: 4 }], text = (d: Parameters<typeof file>[0], round = true, issues: Parameters<typeof deliveryReportHtml>[0]['issues'] = null): string => {
      let [l, id] = make(); l = updateProject(l, id, { check, minScore: null }); ;[l] = addDelivery(l, id, file(d), null)
      return deliveryReportHtml({ round, project: l[0], d: l[0].deliveries[0], issues, brand: { studio: '' }, j, lang: 'en' })
    }
    const mine = { score: 91, checkKey: checkKey(check), rules: 'Junta', ids: { passed: 5, failed: 2, total: 8, failing } }
    const now = text(mine, true, [issue({ r: 'ids:Rooms', g: null, c: '', m: ABSENT })])
    expect(now).toContain('2 of 8 rules are not met'); expect(now).toContain('Checked with “Junta”'); expect(now).toContain('1 rule found nothing to look at')
    expect(now).toContain('At least one is required, and the model has none.'); expect(now).not.toContain(ABSENT)
    expect(now).toContain('Health Score 91 of 100: it measures general faults'); expect(now).not.toContain('<div class="big">')
    // Checked with other rules: nothing is said of the ones of now, and never that it meets them.
    const old = text({ score: 91, checkKey: 'profile:quality' })
    expect(old).toContain('Not checked yet with “Junta”'); expect(old).toContain('Checked with “Quality review”'); expect(old).not.toMatch(/Meets the|<div class="big">/)
    expect(text({ checkKey: 'ids:1:a', rules: 'Older' })).toContain('Checked with “Older”')
    // With rounds off, the report is the one it was.
    expect(text(mine, false)).toContain('<div class="big">91</div>')
  })
  it('does not name requirements the delivery was not checked with', () => {
    let [l, id] = make(); ;[l] = addDelivery(l, id, file(), null); ;[l] = addDelivery(l, id, file({ checkKey: 'ids:1:a' }), null)
    const html = deliveryReportHtml({ project: l[0], d: l[0].deliveries[1], issues: null, brand: { studio: '' }, j, lang: 'en' })
    expect(html).not.toContain('Requirements:')
  })
})

describe('words', () => {
  it.each([['projects', DICT], ['round', ROUND]] as const)('every text has nine translations with the same values in it: %s', (_, dict) => {
    const params = (s: string) => [...new Set([...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))].sort().join()
    for (const [en, row] of Object.entries(dict)) {
      expect(row, en).toHaveLength(LANGS.length)
      for (const t of row) { expect(t.trim(), en).not.toBe(''); expect(params(t), en).toBe(params(en)) }
    }
    expect(projT('es-ES', 'Compare')).toBe('Comparar')
  })
  it('every word borrowed from the workspace catalogue is still in it', async () => {
    // The extractor does not read these folders, so a key can go when another screen stops using it.
    const { readdirSync, readFileSync } = await import('node:fs')
    const en = JSON.parse(readFileSync('src/locales/en/workspace.json', 'utf8')) as Record<string, string>
    for (const dir of ['projects', 'certificates', 'quality', 'data', 'pro', 'issues', 'round'].map((d) => `src/components/workspace/sections/${d}`)) {
      for (const f of readdirSync(dir).filter((x) => x.endsWith('.tsx'))) {
        for (const m of readFileSync(`${dir}/${f}`, 'utf8').matchAll(/\btx\('([^']+)'/g)) expect(m[1] in en || `${m[1]}_other` in en, `${f}: ${m[1]}`).toBe(true)
      }
    }
  })
  it('every text the screens ask for is there', async () => {
    const { readdirSync, readFileSync } = await import('node:fs')
    const dir = 'src/components/workspace/sections/projects'
    for (const f of [...readdirSync(dir).filter((x) => /\.tsx$|^report\.ts$/.test(x)).map((x) => `${dir}/${x}`), 'src/components/workspace/sections/Projects.tsx', 'src/components/workspace/sections/Value.tsx', 'src/components/workspace/sections/certificates/RealCertificates.tsx', 'src/components/workspace/sections/quality/RealGate.tsx', 'src/components/workspace/sections/data/OwnConnections.tsx', 'src/components/workspace/sections/DataSources.tsx', 'src/components/workspace/sections/IssuesHome.tsx', ...readdirSync('src/components/workspace/sections/issues').filter((x) => !x.includes('.test.')).map((x) => `src/components/workspace/sections/issues/${x}`), 'src/components/workspace/sections/pro/BatchFolder.tsx', 'src/components/workspace/sections/pro/AddToProject.tsx']) {
      const code = readFileSync(f, 'utf8')
      for (const m of code.matchAll(/^  (?:'[\w-]+'|\w+): '([^']+)',$/gm)) expect(DICT, `${f}: ${m[1]}`).toHaveProperty([m[1]])
      for (const m of code.matchAll(/\btext: '([^']+)'/g)) expect(DICT, `${f}: ${m[1]}`).toHaveProperty([m[1]])
      for (const m of code.matchAll(/\bj\('([^']+)'/g)) expect(DICT, `${f}: ${m[1]}`).toHaveProperty([m[1]])
    }
  })
  it('every text of the round is there, and none is left over', async () => {
    const { readdirSync, readFileSync } = await import('node:fs')
    const dir = 'src/components/workspace/sections/round', used = new Set<string>()
    for (const f of (readdirSync(dir, { recursive: true }) as string[]).filter((x) => /\.tsx?$/.test(x) && !x.includes('.test.') && !/strings\.ts$/.test(x))) {
      const code = readFileSync(`${dir}/${f}`, 'utf8')
      // In its folders too: there "r" is this sheet only for who takes it from here.
      if (f.includes('/') && !/\b(useR|Rt|roundT)\b/.test(code)) continue
      for (const m of code.matchAll(/\br\((?:[^'()]*\? )?'([^']+)'(?:\s*:\s*'([^']+)')?/g)) for (const x of [m[1], m[2]]) if (x) used.add(x)
      for (const m of code.matchAll(/\b[ASMEPFCL]: '([^']+)'/g)) used.add(m[1])
    }
    // The rest of the workspace says a few of them too.
    for (const f of ['Connected', 'Door', 'WorkspacePreview', 'PlanComparison', ...['BillingLive', 'BillingNone', 'Overview', 'Privacy', 'Support'].map((x) => `sections/${x}`)]) for (const m of readFileSync(`src/components/workspace/${f}.tsx`, 'utf8').matchAll(/\br\((?:[^'()]*\? )?'([^']+)'(?:\s*:\s*'([^']+)')?/g)) for (const x of [m[1], m[2]]) if (x) used.add(x)
    expect([...used].filter((k) => !ROUND[k])).toEqual([])
    expect(Object.keys(ROUND).filter((k) => !used.has(k))).toEqual([])
  })
  it('the CSV cannot run a formula', () => {
    let [l, id] = make(); ;[l] = addDelivery(l, id, file({ fileName: '=1+1.ifc' }), null)
    expect(historyCsv(l[0], ['a'])).toContain("'=1+1.ifc")
  })
})

it('the problems of a version are the ones of the check and the ones of its own requirements', () => {
  // As the version of the exam: 27 of the check and 12 of the requirements, that its review counts as 39.
  expect(problemsIn({ total: 27, ids: { passed: 1, failed: 2, total: 3, failing: [{ name: 'Walls', failed: 10 }, { name: 'Slabs', failed: 2 }] } } as unknown as Delivery)).toBe(39)
  // A requirement that found nothing to look at is one.
  expect(problemsIn({ total: 1, ids: { passed: 0, failed: 1, total: 1, failing: [{ name: 'Lifts', failed: 0 }] } } as unknown as Delivery)).toBe(2)
  expect(problemsIn({ total: 4 } as Delivery)).toBe(4)
})
