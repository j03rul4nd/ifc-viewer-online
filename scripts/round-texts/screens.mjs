// The screens of La Ronda, one line each. To add one: a name, the world its
// storage has (./data), where it is and, if it is not there yet, how to get to
// it. `env`: what goes wrong (./stage). `writes`: it leaves something kept. `busy`: the screen is the one that waits.
// Nothing here depends on the language: only places, roles and test ids.

import { ifc, N } from './data.mjs'
import { dragOver, dropFiles, ORIGIN } from './stage.mjs'

const id = (x) => `[data-testid="${x}"]`, click = (sel, n = 0) => (p) => p.locator(sel).nth(n).click(), then = (...f) => async (p, o) => { for (const x of f) await x(p, o) }
const wait = (sel) => (p) => p.locator(sel).first().waitFor({ timeout: 15_000 }), ms = (n) => (p) => p.waitForTimeout(n)
const P0 = 'projects/p0', round = (v, q = '', p = 'p0', s = 'A') => `projects/${p}/round/${p}-${s}-${v}${q}`, bad = (v) => round(v, '', 'p6')
const more = then(click('main button[aria-haspopup="dialog"]'), wait('[role="dialog"]'))
const see3d = then(async (p) => p.locator(`${id('round-3d')} button, main ul button[aria-pressed], main ul button`).filter({ visible: true }).first().click(), wait(id('round-viewer')), ms(500))
const clash = (env, act, p = 'p0', v = 3) => ({ path: round(v, '?view=clashes', p), env, act })

const u = N.usual, h = N.hard, home = u.projects[0], file = (s, v, t = u) => t.file(t.projects[0], s, v)
const drop = (...files) => (p) => dropFiles(p, files.map(([name, mark, project = home]) => [name, name.endsWith('.ifc') ? ifc(project, project, mark) : 'x']))
const asked = then(wait('[role="dialog"] button'), ms(150)), dock = wait(`${id('round-dock')} li`)
const room = { ok: false, why: 'no-room' }, trouble = { 'a.ifc': room, 'b.ifc': { ok: false, why: 'gone' }, 'c.ifc': 'boom', 'd.ifc': { ok: false, why: 'twin', label: 'v3', projectId: 'p0', deliveryId: 'p0-A-3' } }
const done = { ok: true, projectId: 'p0', delivery: { id: 'p0-A-3' }, round: {}, kept: false }

/** A link made by the same code that makes it in the app. */
const sheet = (kind) => async (page) => {
  await page.goto(`${ORIGIN}/round/`)
  const packed = await page.evaluate(async ([kind, t]) => {
    const { packSheet } = await import('/src/lib/workspace/round-send/link.ts'), hard = kind === 'hard', count = { empty: 0, one: 1, hard: 24 }[kind] ?? 4
    const el = (k, i) => [[t.people[0], 'Muro 20', '', t.titles[0]][k % 4], ['IfcWall', 'IfcDoor'][k % 2], ['Planta 1', '', 'Planta 2'][k % 3], `2O2Fr$t4X7Zf8NOew3F${i}${k}N`]
    const items = Array.from({ length: count }, (_, i) => { const els = Array.from({ length: [2, 9, 0, 14][i % 4] }, (_, k) => el(k, i % 10)); return {
      n: hard ? 900001 + i : i + 1, g: `a${i}bcd`.slice(0, 5), title: t.titles[i % 4], priority: ['critical', 'high', 'normal'][i % 3], ...(i % 3 ? { due: i % 2 ? '2026-01-04' : '2031-03-02' } : {}), text: i % 2 ? t.text : undefined, els,
      rule: ['RULE_EMPTY_PROPERTY_VALUE', 'RULE_MISSING_TYPE'][i % 2], ...(i % 2 ? { std: true } : {}), need: ['Pset_WallCommon.FireRating', hard ? t.titles[0] : 'Pset_WallCommon.LoadBearing'], want: hard ? t.text : 'EI 60',
      facts: els.map((_, k) => [`s${t.people[1]}`, 'wMuro 20\nkP-1', '', `t${t.titles[0]}`, 'pEscalera 1'][k % 5]), in: i % 3 ? [0] : els.map((_, k) => k % 2), nums: els.map((_, k) => (k % 3 ? 138584 + k : 0)),
      ...(i === 1 ? { more: 234567 } : {}), ...(i === 2 ? { fixed: 'v3' } : {}), ...(i % 4 === 3 ? { said: { v: 'v2', still: i % 8 === 3 } } : {}) } })
    const file = (k) => (hard ? `${t.titles[0]}${k}.ifc` : `HN-ZZ-XX-M3-${'AS'[k]}-0001_P03.ifc`)
    return packSheet({ v: 1, project: t.projects[0], version: 'v3', date: '2026-12-23', from: kind === 'one' ? '' : t.people[1], who: kind === 'one' ? '' : t.people[0], ref: ['abcdefg', 'hijklmn'], lang: 'xx', models: [0, 1].map((k) => ({ t: 'AS'[k], v: 'v3', d: `hijklm${k}`, file: file(k), app: 'revit' })), items, ...(hard ? { more: 41, cut: { ids: true, how: true } } : {}) })
  }, [kind, JSON.parse(JSON.stringify(kind === 'hard' ? h : u))])
  return `/round/?round=1&k=${kind}#l=${packed}`
}
/** All of them, also the ones that go away when they are pressed. */
const each = (sel) => async (p) => { for (const x of await p.locator(sel).elementHandles()) await x.click() }
const answer = async (p) => { for (const n of [0, 4, 8]) { const l = p.locator('.choices label').nth(n); if (await l.count()) await l.click() } await p.locator('fieldset textarea').first().fill(h.note) }
const noCopy = (p) => p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('x')) } }) })
const mailed = click(`${id('round-send')} .flex-wrap > button`)
/** The answer of somebody, written by the code of the page of the link, about the issues of this world: one of each kind. */
const paste = (who, how = '') => async (p) => {
  await mailed(p); await wait('[role="dialog"] textarea')(p); await ms(150)(p)
  const text = await p.evaluate(async ([who, note, how]) => {
    const [{ writeCode }, { mark, issueMark }] = await Promise.all([import('/src/lib/workspace/round-send/answer-code.ts'), import('/src/lib/workspace/round-send/mark.ts')])
    const all = await new Promise((go) => { const q = indexedDB.open('ifc-workspace-issues'); q.onsuccess = () => { const r = q.result.transaction('issues').objectStore('issues').getAll(); r.onsuccess = () => { q.result.close(); go(r.result) } } })
    const items = all.filter((i) => i.projectId === 'p0').map((i, k) => ({ n: i.n, g: issueMark(i.guid), what: ['done', 'question', 'not-mine'][k % 3], v: k % 2, ...(k % 3 ? { note } : {}) }))
    const code = writeCode({ project: mark(how === 'elsewhere' ? 'x' : 'p0'), versions: [{ d: mark('p0-A-2'), label: 'v2' }, { d: mark('p0-A-3'), label: 'v3' }], who, at: Date.now() - (how === 'old' ? 9e8 : 6e4), items: [...items, { n: 99, g: 'zzzzz', what: 'done', v: 1 }] })
    return `Hola\n\n${how === 'broken' ? code.slice(0, -9) : code}`
  }, [who, how === 'old' ? h.note : '¿Los de la planta baja también?', how])
  await p.locator('[role="dialog"] textarea').fill(text); await ms(150)(p)
}

// The review: which one of the list, by how its id begins, and what is pressed.
const review = (p, d) => `round/${p}/${d}/review`, R3 = review('p0', 'p0-A-3'), top = `${id('review')} header button[aria-pressed]`
const at = (k) => then(wait(top), async (p) => { if (!(await p.locator(id('review-queue')).count())) await p.locator(top).click() }, async (p) => p.locator(`${id('review-queue')} li[data-row^="${k}"] [data-go]`).first().click(), wait(id('review-item')))
const NAME = 'rule:RULE_EMPTY_NAME', issue = (n) => `issue:00000000-0000-4000-8000-00000000000${n}`, back = async (p) => p.locator('body').press('ArrowLeft')
/** The list, with these chosen, and what is asked of all of them. */
const batch = (...k) => then(wait(top), click(top), async (p) => { for (const x of k) await p.locator(`${id('review-queue')} li[data-row^="${x}"] input`).first().click() })
const inBatch = (a) => click(`${id('review-batch')} [data-action="${a}"] button`), tab = (t) => click(`[data-tab="${t}"]`)
const what = (a) => (p) => p.locator(`[data-action="${a}"] button`).first().click()
/** Assign, and not to who it proposes. */
const whom = async (p) => { const all = p.locator(`${id('review-actions')} > div button`); await what('assign')(p); if (!(await p.locator(id('form-assign')).count())) await all.last().click(); await p.locator(id('form-assign')).waitFor() }
const why = (t) => then(what('accept'), async (p) => p.locator(`${id('form-accept')} input`).first().fill(t))
const accept = (t) => then(why(t), async (p) => { const me = p.locator(`${id('form-accept')} input[autocomplete="name"]`); if (await me.count()) await me.fill(u.people[1]); await p.locator(`${id('form-accept')} button[type="submit"]`).click() }, ms(500))
/** After the last one. */
const last = async (p) => { await wait(top)(p); for (let i = 0; i < 40 && !(await p.locator(id('review-end')).count()); i++) await p.locator('body').press('ArrowRight') }

export const SCREENS = [
  // Today
  { id: 'today-first', world: 'none' },
  { id: 'today-example-making', world: 'none', env: { fake: { example: 'hang' } }, act: then(click(`${id('example-offer')} button`), wait('[role="progressbar"]')) },
  { id: 'today-example-failed', world: 'none', env: { fake: { example: 'fail' } }, act: then(click(`${id('example-offer')} button`), wait('[role="alert"]')) },
  { id: 'today-setup-open', world: 'none', act: click('main summary') },
  { id: 'today', world: 'usual' },
  { id: 'today-hard', world: 'hard', act: async (p) => { for (const s of await p.locator('main details > summary').all()) await s.click() } },
  { id: 'today-many', world: 'thirty', act: click(`${id('today-page')} > button`) },
  { id: 'today-example', world: 'one' },
  { id: 'today-calm', world: 'calm' },
  { id: 'today-more', world: 'usual', act: more },
  { id: 'today-loading', world: 'usual', env: { hang: 'ifc-workspace-round-clash' }, busy: true },
  { id: 'today-blocked', world: 'usual', env: { blocked: true } },
  // Projects
  { id: 'projects', world: 'usual', path: 'projects' },
  { id: 'projects-hard', world: 'hard', path: 'projects' },
  { id: 'projects-none', world: 'none', path: 'projects' },
  { id: 'projects-new', world: 'usual', path: 'projects', act: then(click('[data-tour="page-action"] button'), wait('[role="dialog"]')) },
  // A project
  { id: 'project', world: 'usual', path: P0 },
  { id: 'project-hard', world: 'hard', path: P0, act: click(`${id('history')} summary`) },
  { id: 'project-long', world: 'rows', path: P0 },
  { id: 'project-example', world: 'one', path: P0 },
  { id: 'project-other-building', world: 'usual', path: 'projects/p2' },
  { id: 'project-never-compared', world: 'hard', path: 'projects/p1' },
  { id: 'project-archived', world: 'usual', path: 'projects/p4' },
  { id: 'project-empty', world: 'hard', path: 'projects/p5' },
  { id: 'project-loading', world: 'usual', path: P0, env: { hang: 'ifc-workspace-rounds' }, busy: true },
  { id: 'project-blocked', world: 'usual', path: P0, env: { blocked: true } },
  { id: 'project-more', world: 'usual', path: P0, act: more },
  { id: 'project-tasks', world: 'hard', path: `${P0}?tab=tasks` },
  { id: 'project-activity', world: 'hard', path: `${P0}?tab=activity` },
  { id: 'project-settings', world: 'hard', path: `${P0}?tab=settings` },
  { id: 'project-delete', world: 'hard', path: `${P0}?tab=settings`, act: async (p) => { await p.locator(`${id('project-sub')} section button`).last().click(); await p.locator('[role="dialog"]').waitFor() } },
  { id: 'project-version', world: 'hard', path: P0, act: then(async (p) => p.locator(`${id('history')} button.font-medium`).filter({ visible: true }).first().click(), wait('[role="dialog"]')) },
  { id: 'project-compare', world: 'usual', path: P0, env: { blocked: true }, act: then(async (p) => p.locator(`${id('history')} :is(td, li) button`).filter({ visible: true }).nth(3).click(), wait('[role="dialog"]')) },
  // A round and its tabs
  { id: 'round', world: 'usual', path: round(3) },
  { id: 'round-hard', world: 'hard', path: round(3) },
  { id: 'round-same', world: 'usual', path: round(3, '?show=same') },
  { id: 'round-fixed', world: 'hard', path: round(3, '?show=fixed') },
  { id: 'round-gone', world: 'hard', path: round(3, '?show=gone') },
  { id: 'round-unknown', world: 'hard', path: round(3, '?show=unknown') },
  { id: 'round-model', world: 'usual', path: round(3, '?view=model') },
  { id: 'round-model-hard', world: 'hard', path: round(3, '?view=model') },
  { id: 'round-amounts', world: 'usual', path: round(3, '?view=amounts') },
  { id: 'round-amounts-hard', world: 'hard', path: round(3, '?view=amounts') },
  { id: 'round-prices', world: 'hard', path: round(3, '?view=amounts'), act: then(click(`${id('round-amounts')} > button`), wait('[role="dialog"]')) },
  { id: 'round-first', world: 'usual', path: round(1) },
  { id: 'round-rows', world: 'rows', path: round(100) },
  { id: 'round-one', world: 'one', path: round(2) },
  { id: 'round-no-file', world: 'usual', path: bad(2) },
  { id: 'round-unreadable', world: 'usual', path: bad(3) },
  { id: 'round-too-big', world: 'usual', path: bad(4) },
  { id: 'round-skipped', world: 'usual', path: bad(5) },
  { id: 'round-other-building', world: 'usual', path: bad(6), act: wait('[role="status"] button') },
  { id: 'round-said-same', world: 'usual', path: bad(7) },
  { id: 'round-missing', world: 'usual', path: bad(8) },
  { id: 'round-stale', world: 'usual', path: bad(9) },
  { id: 'round-stale-failed', world: 'usual', path: bad(9), env: { fake: { again: 'fail' } }, act: wait(`${id('round-stale')} button`) },
  { id: 'round-3d', world: 'usual', path: bad(11), act: see3d },
  { id: 'round-3d-opening', world: 'usual', path: bad(11), env: { fake: { viewer: 'hang' } }, busy: true, act: see3d },
  { id: 'round-3d-failed', world: 'usual', path: bad(11), env: { fake: { viewer: 'fail' } }, act: see3d },
  { id: 'round-loading', world: 'usual', path: round(3), env: { hang: 'ifc-workspace-rounds' }, busy: true },
  { id: 'round-not-here', world: 'usual', path: round('99') },
  { id: 'round-no-project', world: 'none', path: round(1, '', 'nobody') },
  { id: 'round-accepted', world: 'usual', writes: true, path: R3, act: then(at(NAME), accept(h.note), click(`${id('review')} header button`), wait(id('round-accepted')), click(`${id('round-accepted')} summary`)) },
  // The review of a round, one decision after another
  { id: 'review-problem', world: 'usual', path: R3, act: at(NAME) },
  { id: 'review-problem-hard', world: 'hard', path: R3, act: at('rule:RULE_MISSING_TYPE') },
  { id: 'review-value', world: 'usual', path: R3, act: at('rule:ids') },
  { id: 'review-clash', world: 'usual', path: R3, act: at('cause:one') },
  { id: 'review-clash-hard', world: 'hard', path: R3, act: at('cause:one') },
  { id: 'review-duplicates', world: 'usual', path: R3, act: at('cause:dup') },
  { id: 'review-to-close', world: 'usual', path: R3, act: at(issue(1)) },
  { id: 'review-to-close-hard', world: 'hard', path: R3, act: at(issue(1)) },
  { id: 'review-closed', world: 'usual', writes: true, path: R3, act: then(at(issue(4)), what('close'), ms(500), back) },
  { id: 'review-again', world: 'hard', path: R3, act: at(issue(2)) },
  { id: 'review-unknown', world: 'usual', path: R3, act: then(at(issue(3)), each('main details summary')) },
  { id: 'review-accept', world: 'usual', path: R3, act: then(at(NAME), what('accept')) },
  { id: 'review-accept-hard', world: 'hard', path: R3, act: then(at(NAME), why(h.note)) },
  { id: 'review-assign', world: 'usual', path: R3, act: then(at(NAME), whom) },
  { id: 'review-assign-hard', world: 'hard', path: R3, act: then(at('cause:one'), whom) },
  { id: 'review-later', world: 'usual', path: R3, act: then(at(NAME), what('later')) },
  { id: 'review-put-off', world: 'usual', writes: true, path: R3, act: then(at(NAME), what('later'), async (p) => { const me = p.locator(`${id('form-later')} input[autocomplete="name"]`); if (await me.count()) await me.fill(u.people[1]); await p.locator(`${id('form-later')} button`).first().click() }, ms(500), back) },
  { id: 'review-saved', world: 'usual', writes: true, path: R3, act: then(at(NAME), accept(u.note)) },
  { id: 'review-no-room', world: 'usual', path: R3, env: { full: true }, act: then(at(NAME), accept(h.note), wait('[role="alert"]')) },
  { id: 'review-details', world: 'hard', path: R3, act: then(at('rule:RULE_EMPTY_PROPERTY'), each('main details summary, main button[aria-expanded="false"]')) },
  { id: 'review-list', world: 'usual', path: R3, act: click(top) },
  { id: 'review-list-hard', world: 'hard', path: R3, act: click(top) },
  { id: 'review-material', world: 'usual', path: R3, act: at('rule:RULE_MISSING_MATERIAL') },
  { id: 'review-several', world: 'usual', path: R3, act: then(batch('cause:same', 'cause:rep', NAME), inBatch('assign')) },
  { id: 'review-several-hard', world: 'hard', path: R3, act: then(batch('cause:same', 'cause:rep', NAME), inBatch('accept')) },
  { id: 'review-list-later', world: 'usual', writes: true, path: R3, act: then(at(NAME), what('later'), async (p) => { const me = p.locator(`${id('form-later')} input[autocomplete="name"]`); if (await me.count()) await me.fill(u.people[1]); await p.locator(`${id('form-later')} button`).first().click() }, ms(500), click(top), tab('later')) },
  { id: 'review-list-decided', world: 'hard', writes: true, path: R3, act: then(at(NAME), accept(h.note), click(top), tab('decided')) },
  { id: 'review-keys', world: 'usual', path: R3, act: then(at(NAME), async (p) => p.locator('body').press('?'), wait('[role="dialog"]')) },
  { id: 'review-end-left', world: 'usual', path: R3, act: last },
  { id: 'review-end-left-hard', world: 'hard', path: R3, act: last },
  { id: 'review-end', world: 'calm', writes: true, path: review('p0', 'p0-A-2'), act: then(at(NAME), accept(u.note), wait(id('review-end'))) },
  { id: 'review-rows', world: 'rows', path: review('p0', 'p0-A-100') },
  { id: 'review-old', world: 'usual', path: review('p0', 'p0-A-2'), act: at(NAME) },
  { id: 'review-3d', world: 'usual', path: review('p6', 'p6-A-11'), act: then(at('rule:RULE_MISSING_TYPE'), ms(900)) },
  { id: 'review-no-round', world: 'usual', path: review('p6', 'p6-A-8') },
  { id: 'review-gone', world: 'usual', path: review('p0', 'nothing') },
  { id: 'review-loading', world: 'usual', path: R3, env: { hang: 'ifc-workspace-decisions' }, busy: true },
  { id: 'review-blocked', world: 'usual', path: R3, env: { blocked: true } },
  // Clashes
  { id: 'clashes', world: 'usual', ...clash() },
  { id: 'clashes-hard', world: 'hard', ...clash({}, wait('main ul[aria-label]')) },
  { id: 'clashes-none', world: 'usual', ...clash({}, undefined, 'p7', 1) },
  { id: 'clashes-never', world: 'usual', ...clash({}, undefined, 'p2', 2) },
  { id: 'clashes-alone', world: 'usual', ...clash({}, undefined, 'p3', 2) },
  { id: 'clashes-working', world: 'usual', ...clash({}, then(click(`${id('clash-start')} button`), ms(400)), 'p2', 2) },
  { id: 'clashes-failed', world: 'usual', ...clash({ fake: { clash: 'fail' } }, then(click(`${id('clash-start')} button`), ms(400)), 'p2', 2) },
  // The way in
  { id: 'drop', world: 'usual', act: then(dragOver, wait(id('round-drop'))) },
  { id: 'ask-next', world: 'usual', act: then(drop([file('A', 4), 'v4']), dockOrAsk) },
  { id: 'ask-older', world: 'usual', act: then(drop([file('A', 1).replace('P01', 'P00'), 'v0']), asked) },
  { id: 'ask-which', world: 'usual', act: then(drop(['modelo nuevo.ifc', 'which', 'Otra cosa']), asked) },
  { id: 'ask-option', world: 'usual', act: then(drop([file('A', 4).replace('.ifc', '_opcion B.ifc'), 'opt']), asked) },
  { id: 'ask-new', world: 'none', act: then(drop([h.file('x', 'A', 1), 'new', h.projects[0]]), asked) },
  { id: 'ask-many', world: 'usual', act: then(drop([file('A', 4), 'm1'], [file('S', 3), 'm2'], [h.file('x', 'B', 1), 'm3', 'Otro'], ['plano.dwg', 'm4'], [h.file('y', 'C', 1), 'm5', h.projects[0]]), asked) },
  { id: 'ask-many-change', world: 'usual', act: then(drop([file('A', 4), 'm1'], [file('S', 3), 'm2'], [h.file('x', 'B', 1), 'm3', 'Otro']), asked, click(`${id('plan-row')} button`)) },
  { id: 'queue-working', world: 'usual', path: P0, act: then(drop([file('A', 4), 'q1']), dock) },
  { id: 'queue-hard', world: 'hard', path: 'projects', act: then(drop([h.file('x', 'B', 9), 'q1', h.projects[0]]), yes, dock) },
  { id: 'queue-troubles', world: 'usual', path: 'projects/p3', env: { fake: { engine: trouble } }, act: troubles },
  { id: 'queue-done', world: 'usual', path: P0, env: { fake: { engine: { '*': done } } }, act: then(drop([file('A', 4), 'q1']), dock) },
  // Send
  { id: 'send', world: 'usual', path: round(3, '/send') },
  { id: 'send-hard', world: 'hard', path: round(3, '/send') },
  { id: 'send-nothing', world: 'calm', path: round(2, '/send') },
  { id: 'send-old', world: 'usual', path: round(2, '/send') },
  { id: 'send-loading', world: 'usual', path: round(3, '/send'), env: { hang: 'ifc-workspace-issues' }, busy: true },
  { id: 'send-message-more', world: 'hard', path: round(3, '/send'), act: then(wait('[data-person]'), click('[data-person] [aria-haspopup="dialog"]'), wait('[role="dialog"]')) },
  { id: 'send-not-copied', world: 'hard', path: round(3, '/send'), act: then(noCopy, click('[data-person] button[aria-label]:not([aria-haspopup])'), ms(200)) },
  { id: 'send-answers-open', world: 'usual', path: round(3, '/send'), act: each(`${id('person-answers')} button[aria-expanded="false"]`) },
  { id: 'paste-empty', world: 'usual', path: round(3, '/send'), act: then(mailed, wait('[role="dialog"] textarea')) },
  { id: 'paste', world: 'usual', path: round(3, '/send'), act: paste(u.people[1]) },
  { id: 'paste-hard', world: 'hard', path: round(3, '/send'), act: paste(h.people[0], 'old') },
  { id: 'paste-damaged', world: 'usual', path: round(3, '/send'), act: paste(u.people[1], 'broken') },
  { id: 'paste-nothing', world: 'usual', path: round(3, '/send'), act: then(mailed, async (p) => p.locator('[role="dialog"] textarea').fill('Hola')) },
  { id: 'paste-elsewhere', world: 'usual', path: round(3, '/send'), act: paste(u.people[1], 'elsewhere') },
  { id: 'paste-no-room', world: 'usual', path: round(3, '/send'), env: { full: true }, act: then(paste(u.people[1]), async (p) => p.locator('[role="dialog"] button').last().click(), wait('[role="alert"]')) },
  { id: 'paste-kept', world: 'one', writes: true, path: round(2, '/send'), act: then(paste(u.people[1]), async (p) => p.locator('[role="dialog"] button').last().click(), wait(id('answer-kept'))) },
  { id: 'minutes', world: 'hard', path: round(3, '/send'), act: async (p) => { const f = p.locator(`${id('send-minutes')} iframe`); await f.waitFor(); await p.setContent(await f.getAttribute('srcdoc')) } },
  // The page of the link
  { id: 'link', world: 'none', url: sheet('usual') },
  { id: 'link-hard', world: 'none', url: sheet('hard') },
  { id: 'link-answer', world: 'none', url: sheet('usual'), act: answer },
  { id: 'link-answer-hard', world: 'none', url: sheet('hard'), act: then(answer, noCopy, click('.actions .main'), ms(100)) },
  { id: 'link-open', world: 'none', url: sheet('usual'), act: then(each('button.link'), each('.revit button'), each('main details summary'), ms(900)) },
  { id: 'link-one', world: 'none', url: sheet('one') },
  { id: 'link-empty', world: 'none', url: sheet('empty') },
  { id: 'link-broken', world: 'none', url: '/round/?round=1#l=abc' },
  { id: 'link-off', world: 'none', url: '/round/#l=abc' },
  { id: 'link-old-browser', world: 'none', url: '/round/?round=1#l=abc', env: { old: true } },
]

async function dockOrAsk(p) { await p.locator(`[role="dialog"] button, ${id('round-dock')} li`).first().waitFor({ timeout: 15_000 }) }
/** What it proposes, as many times as it asks. */
async function yes(p) { const b = p.locator('[role="dialog"] button:not([disabled])').last(); for (let i = 0; i < 6; i++) { if (!(await b.waitFor({ timeout: 900 }).then(() => true, () => false))) return; await b.click().catch(() => {}) } }
async function troubles(p) {
  for (const n of ['a.ifc', 'b.ifc', 'c.ifc', 'd.ifc']) { await drop([n, n, 'x'])(p); await yes(p); await p.waitForTimeout(250) }
  await dropFiles(p, [['plano.dwg', 'x']]); await dropFiles(p, [['roto.ifc', ifc('x', 'x', 'cut').slice(0, 300)]]); await p.waitForTimeout(400)
}
