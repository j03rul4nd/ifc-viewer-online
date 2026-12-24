// The screens of La Ronda, one line each. To add one: a name, the world its
// storage has (./data), where it is and, if it is not there yet, how to get to
// it. `env`: what goes wrong (./stage). `busy`: the screen is the one that waits.
// Nothing here depends on the language: only places, roles and test ids.

import { ifc, N } from './data.mjs'
import { dragOver, dropFiles } from './stage.mjs'

const id = (x) => `[data-testid="${x}"]`, click = (sel, n = 0) => (p) => p.locator(sel).nth(n).click(), then = (...f) => async (p, o) => { for (const x of f) await x(p, o) }
const wait = (sel) => (p) => p.locator(sel).first().waitFor({ timeout: 15_000 }), ms = (n) => (p) => p.waitForTimeout(n)
const P0 = 'projects/p0', round = (v, q = '', p = 'p0', s = 'A') => `projects/${p}/round/${p}-${s}-${v}${q}`, bad = (v) => round(v, '', 'p6')
const more = then(click('main button[aria-haspopup="dialog"]'), wait('[role="dialog"]'))
const clash = (env, act, p = 'p0', v = 3) => ({ path: round(v, '?view=clashes', p), env, act })

const u = N.usual, h = N.hard, home = u.projects[0], file = (s, v, t = u) => t.file(t.projects[0], s, v)
const drop = (...files) => (p) => dropFiles(p, files.map(([name, mark, project = home]) => [name, name.endsWith('.ifc') ? ifc(project, project, mark) : 'x']))
const asked = then(wait('[role="dialog"] button'), ms(150)), dock = wait(`${id('round-dock')} li`)
const room = { ok: false, why: 'no-room' }, trouble = { 'a.ifc': room, 'b.ifc': { ok: false, why: 'gone' }, 'c.ifc': 'boom', 'd.ifc': { ok: false, why: 'twin', label: 'v3', projectId: 'p0', deliveryId: 'p0-A-3' } }
const done = { ok: true, projectId: 'p0', delivery: { id: 'p0-A-3' }, round: {}, kept: false }

const sheet = (kind) => async (page) => {
  // Made by the same code that makes it in the app.
  await page.goto(`${process.env.ROUND_ORIGIN ?? 'http://127.0.0.1:3473'}/round/`)
  const packed = await page.evaluate(async ([kind, t]) => {
    const { packSheet } = await import('/src/lib/workspace/round-send/link.ts')
    const items = kind === 'empty' ? [] : Array.from({ length: kind === 'hard' ? 60 : 4 }, (_, i) => ({ n: kind === 'hard' ? 1000001 + i : i + 1, title: t.titles[i % 4], priority: ['critical', 'high', 'normal'][i % 3], ...(i % 3 ? { due: i % 2 ? '2026-01-04' : '2031-03-02' } : {}), text: t.text, els: Array.from({ length: i % 2 ? 9 : 2 }, (_, k) => [[t.people[0], 'Muro 20', '', t.titles[0]][k % 4], ['IfcWall', 'IfcDoor'][k % 2], ['Planta 1', ''][k % 2], '2O2Fr$t4X7Zf8NOew3FK9N']), ...(i === 1 ? { more: 1234567 } : {}) }))
    return packSheet({ v: 1, project: t.projects[0], version: 'v3', date: '2026-12-23', from: t.people[1], who: t.people[0], items, ...(kind === 'hard' ? { more: 41 } : {}) })
  }, [kind, kind === 'hard' ? { ...h, file: 0, el: 0, storey: 0 } : { ...u, file: 0, el: 0, storey: 0 }])
  return `/round/?round=1&k=${kind}#l=${packed}`
}
const answer = async (p) => { await p.locator('.bar button.main').first().click(); for (const n of [0, 4]) await p.locator('.choices input').nth(n).check({ force: true }); await p.locator('fieldset textarea').first().fill(h.note) }
const noCopy = (p) => p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('x')) })
const PAPER = 'minutes'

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
  { id: 'project-version', world: 'hard', path: P0, act: then(click(`${id('disciplines')} p button`), wait('[role="dialog"]')) },
  { id: 'project-compare', world: 'hard', path: 'projects/p2', act: then(async (p) => p.locator(`${id('history')} :is(td, li) button`).filter({ visible: true }).nth(1).click(), ms(600)) },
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
  { id: 'round-3d', world: 'usual', path: bad(11), act: then(async (p, o) => { if (o.width < 1024) await p.locator('main button').filter({ hasText: '3D' }).first().click() }, wait(id('round-viewer')), ms(500)) },
  { id: 'round-3d-opening', world: 'usual', path: bad(11), env: { fake: { viewer: 'hang' } }, busy: true, act: then(async (p, o) => { if (o.width < 1024) await p.locator('main button').filter({ hasText: '3D' }).first().click() }, wait(id('round-viewer'))) },
  { id: 'round-3d-failed', world: 'usual', path: bad(11), env: { fake: { viewer: 'fail' } }, act: then(async (p, o) => { if (o.width < 1024) await p.locator('main button').filter({ hasText: '3D' }).first().click() }, wait(id('round-viewer')), ms(500)) },
  { id: 'round-loading', world: 'usual', path: round(3), env: { hang: 'ifc-workspace-rounds' }, busy: true },
  { id: 'round-not-here', world: 'usual', path: round('99') },
  { id: 'round-no-project', world: 'none', path: round(1, '', 'nobody') },
  // Clashes
  { id: 'clashes', world: 'usual', ...clash() },
  { id: 'clashes-hard', world: 'hard', ...clash({}, wait('main ul[aria-label]')) },
  { id: 'clashes-none', world: 'usual', ...clash({}, undefined, 'p7', 1) },
  { id: 'clashes-never', world: 'usual', ...clash({}, undefined, 'p1') },
  { id: 'clashes-alone', world: 'usual', ...clash({}, undefined, 'p3', 2) },
  { id: 'clashes-working', world: 'usual', ...clash({}, then(click('[role="tablist"] ~ div button, main .mb-6 button', 0), ms(400)), 'p1'), look: true },
  { id: 'clashes-failed', world: 'usual', ...clash({ fake: { clash: 'fail' } }, then(click('[role="tablist"] ~ div button, main .mb-6 button', 0), ms(400)), 'p1'), look: true },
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
  { id: PAPER, world: 'hard', path: round(3, '/send'), act: async (p) => { const f = p.locator(`${id('send-minutes')} iframe`); await f.waitFor(); await p.setContent(await f.getAttribute('srcdoc')) } },
  // The page of the link
  { id: 'link', world: 'none', url: sheet('usual') },
  { id: 'link-hard', world: 'none', url: sheet('hard') },
  { id: 'link-answer', world: 'none', url: sheet('usual'), act: answer },
  { id: 'link-answer-hard', world: 'none', url: sheet('hard'), act: then(answer, noCopy, click('.actions .main'), ms(100)) },
  { id: 'link-empty', world: 'none', url: sheet('empty') },
  { id: 'link-broken', world: 'none', url: '/round/?round=1#l=abc' },
  { id: 'link-off', world: 'none', url: '/round/#l=abc' },
  { id: 'link-old-browser', world: 'none', url: '/round/?round=1#l=abc', env: { old: true } },
]

async function dockOrAsk(p) { await p.locator(`[role="dialog"] button, ${id('round-dock')} li`).first().waitFor({ timeout: 15_000 }) }
async function yes(p) { await dockOrAsk(p); const b = p.locator('[role="dialog"] button'); if (await b.count()) await b.last().click() }
async function troubles(p) {
  for (const n of ['a.ifc', 'b.ifc', 'c.ifc', 'd.ifc']) { await drop([n, n, 'x'])(p); await yes(p); await p.waitForTimeout(250) }
  await dropFiles(p, [['plano.dwg', 'x']]); await dropFiles(p, [['roto.ifc', ifc('x', 'x', 'cut').slice(0, 300)]]); await p.waitForTimeout(400)
}
