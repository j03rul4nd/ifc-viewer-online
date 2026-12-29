// The truths of docs/LINKS.md that need no screen. Each one with its number.
import { describe, expect, it } from 'vitest'
import { newId } from '../projects/model'
import { createWork, type WorkItem } from '../work/model'
import { workKeys } from '../work/work-all'
import { isLinkPath, LINK_KINDS, linkTo, opaque, readLink, type Link, type Thing } from './link'
import { answer, type Here } from './open'
import { othersCan, reachOf, type Sharing } from './reach'
import { richList, richOf, teamsHere, teamsUrl } from './rich'

const P = newId('p'), D = newId('d'), D2 = newId('d'), S = newId('sc'), G = '3f2a9c10-7b1e-4c55-9d1e-0a1b2c3d4e5f', ORG = 'org_2abcDEF345ghi', OTHER = 'org_9zzzYYY888xxx', T = 't-2026-12-27T09:30:00.123Z'
const THINGS: Record<string, Thing> = {
  project: { kind: 'project', project: P }, version: { kind: 'version', project: P, id: D }, review: { kind: 'review', project: P, id: D }, compare: { kind: 'compare', project: P, id: D, to: D2 },
  task: { kind: 'task', project: P, id: T }, question: { kind: 'question', project: P, id: `${T}-k3x9` }, issue: { kind: 'issue', project: P, id: G }, delivery: { kind: 'delivery', project: P, id: D }, document: { kind: 'document', project: P, id: G }, photo: { kind: 'photo', project: P, id: G },
  plan: { kind: 'plan', project: P, id: G }, day: { kind: 'day', project: P, id: '2026-12-24' }, rules: { kind: 'rules', project: '', id: G }, scene: { kind: 'scene', project: '', id: S }, meeting: { kind: 'meeting', project: P }, options: { kind: 'options', project: P, id: D },
}
const parts = (url: string): [string, string] => { const [a, b = ''] = url.split('?'); return [a, b && `?${b}`] }
const read = (url: string): Link | null => readLink(...parts(url))

describe('the address', () => {
  it('L3: every kind comes back the same, with its company and without one', () => {
    expect(Object.keys(THINGS).sort()).toEqual([...LINK_KINDS].sort())
    for (const t of Object.values(THINGS)) for (const c of [ORG, '']) {
      const url = linkTo(t, c)!; expect(url, t.kind).toBeTruthy(); expect(isLinkPath(parts(url)[0])).toBe(true)
      expect(read(url)).toEqual({ ...t, company: c }); expect(read(url.replace('?', '/?'))).toEqual({ ...t, company: c })
    }
  })
  it('L1: nothing to read in it, not even the kind or the day', () => {
    for (const t of Object.values(THINGS)) {
      const url = linkTo(t, ORG, { round: '1' })!; expect(url).toMatch(/^\/workspace\/go\/[a-z]\/[\w-]+(\/[\w-]+){0,2}\?c=org_\w+&round=1$/); expect(url).not.toContain('#')
      expect(url.replace('/workspace/', '')).not.toMatch(/project|version|review|task|issue|photo|plan|meeting|2026|12-2/)
    }
  })
  it('L2: what reads like a name makes no link', () => {
    for (const id of ['torre-norte', 'p_torre', 'Hospital 2026', 'marta@firm.com', 'p_torrenorteblock', 'planta-baja-2026', '../../x', 'p1', '']) { expect(opaque(id), id).toBe(false); expect(linkTo({ kind: 'project', project: id }), id).toBeNull(); expect(linkTo({ kind: 'issue', project: P, id }), id).toBeNull() }
    expect(linkTo({ kind: 'task', project: P, id: 't-review the doors' })).toBeNull(); expect(linkTo({ kind: 'day', project: P, id: 'monday' })).toBeNull(); expect(linkTo({ kind: 'day', project: P, id: '2026-02-31' })).toBeNull()
    for (const k of ['project', 'version', 'photo', 'day'] as const) expect(linkTo({ kind: k, project: '', id: G }), k).toBeNull()
    expect(linkTo(THINGS.project, 'Estudio Vidal')).not.toContain('?')
  })
  it('L3: cut, changed or made up gives nothing', () => {
    const good = linkTo(THINGS.issue, ORG)!, [path] = parts(good)
    for (const bad of [path.slice(0, -1), `${path}/more`, path.replace('/i/', '/zz/'), path.replace('/i/', '/constructor/'), '/workspace/go', '/workspace/go/', '/workspace/go/i', `/workspace/go/i/-/%00`, '/workspace/projects/x', `/workspace/go/v/-/${D}`]) expect(readLink(bad), bad).toBeNull()
    expect(readLink(path, '?c=somebody')).toBeNull(); expect(readLink(path, `?c=${ORG}<b>`)).toBeNull()
    let seed = 7; const any = (): number => (seed = (seed * 48271) % 2147483647)
    for (let i = 0; i < 4000; i++) { const s = [...good].map((c) => (any() % 9 === 0 ? String.fromCharCode(33 + (any() % 94)) : c)).join(''); expect(() => read(s)).not.toThrow() }
  })
  it('L4: the same task has the same link in two computers, whatever number it has in each', () => {
    const at = '2026-06-01T10:00:00.001Z', one = (l: WorkItem[]): string => workKeys(l).get(l.find((x) => x.title === 'Doors')!.n)!, [a] = createWork([], { title: 'Doors', author: 'm1' }, at)
    let b: WorkItem[] = []; for (const t of ['x', 'y', 'z']) [b] = createWork(b, { title: t, author: 'm1' }, `2026-05-0${t === 'x' ? 1 : t === 'y' ? 2 : 3}T10:00:00.000Z`); [b] = createWork(b, { title: 'Doors', author: 'm1' }, at)
    expect(a[0].n).not.toBe(b.find((x) => x.title === 'Doors')!.n)
    expect(linkTo({ kind: 'task', project: P, id: one(a) })).toBe(linkTo({ kind: 'task', project: P, id: one(b) }))
  })
})

const HERE: Here = { session: { at: 'in', company: ORG }, projects: new Map([[P, { versions: new Set([D, D2]) }]]), company: new Map([[P, { by: 'Marta' }]]), issues: new Map([[G, 12]]), tasks: [T], proofs: new Set([G]), plans: new Map([[G, 'Planta 2']]), rules: new Set([G]), scenes: new Set([S]) }
const link = (t: Thing, company = ORG): Link => ({ ...t, company }), nothing: Partial<Here> = { projects: new Map(), issues: new Map(), tasks: [], proofs: new Set(), plans: new Map(), rules: new Set(), scenes: new Set() }

describe('opening one', () => {
  it('D7: what is here opens exactly there', () => {
    const path = (t: Thing): string => { const a = answer(link(t), HERE); return a.what === 'open' ? a.path : a.what }
    expect(path(THINGS.project)).toBe(`projects/${P}`); expect(path(THINGS.version)).toBe(`projects/${P}/round/${D}`); expect(path(THINGS.review)).toBe(`round/${P}/${D}/review`); expect(path(THINGS.compare)).toBe(`round/${P}/compare?from=${D}&to=${D2}`)
    expect(path(THINGS.issue)).toBe(`issues/${THINGS.issue.id}`); expect(path(THINGS.task)).toBe(`work?open=${encodeURIComponent(T)}`); expect(path(THINGS.delivery)).toBe(`work?open=d-${D}`); expect(path(THINGS.document)).toBe(`projects/${P}?tab=documents&doc=${G}`); expect(path(THINGS.photo)).toBe(`projects/${P}/site?photo=${G}`)
    expect(path(THINGS.plan)).toBe(`projects/${P}/site?sheets=1&floor=Planta+2`); expect(path(THINGS.day)).toBe(`projects/${P}/day?on=2026-12-24`); expect(path(THINGS.rules)).toBe(`rules/library?set=${G}`); expect(path(THINGS.scene)).toBe(`scenes/${S}`); expect(path(THINGS.meeting)).toBe(`meeting?project=${P}`); expect(path({ kind: 'meeting', project: '' })).toBe('meeting'); expect(path(THINGS.options)).toBe(`projects/${P}/options/of/${D}`)
  })
  it('D1: without a session, to sign in, also when it is here', () => { for (const t of Object.values(THINGS)) expect(answer(link(t), { ...HERE, session: { at: 'out' } })).toEqual({ what: 'sign-in' }) })
  it('D2: of another company, closed, and with not one word more, also when it is here', () => {
    for (const t of Object.values(THINGS)) for (const h of [HERE, { ...HERE, ...nothing }]) expect(answer(link(t, OTHER), h)).toEqual({ what: 'closed' })
  })
  it('D3: until the company is known, it waits; and if nobody answers it says so', () => {
    for (const session of [{ at: 'loading' }, { at: 'in', company: '' }] as const) for (const t of Object.values(THINGS)) { expect(answer(link(t), { ...HERE, session })).toEqual({ what: 'wait' }); expect(answer(link(t), { ...HERE, session, late: true })).toEqual({ what: 'unchecked' }) }
    const mine = new Map([[P, { versions: new Set([D]), shared: ORG }]]), s = { at: 'in', company: '' } as const
    expect(answer(link(THINGS.version), { ...HERE, projects: mine, session: s, late: true })).toMatchObject({ what: 'open' }); expect(answer(link(THINGS.version, OTHER), { ...HERE, projects: mine, session: s, late: true })).toEqual({ what: 'unchecked' })
  })
  it('D4: shared and not here, it is brought', () => { for (const t of Object.values(THINGS).filter((x) => x.project)) expect(answer(link(t), { ...HERE, ...nothing })).toEqual({ what: 'bring', project: P }) })
  it('D5: not here and not shared: away, and not that it does not exist', () => {
    for (const t of Object.values(THINGS).filter((x) => x.project)) expect(answer(link(t), { ...HERE, ...nothing, company: new Map() })).toEqual({ what: 'away' })
    expect(answer(link(THINGS.project), { ...HERE, ...nothing, company: null })).toEqual({ what: 'wait' })
    expect(answer({ kind: 'task', project: '', id: T, company: '' }, { ...HERE, ...nothing })).toEqual({ what: 'away' })
  })
  it('D6: the project is here and the thing is not', () => {
    const h = { ...HERE, ...nothing, projects: new Map([[P, { versions: new Set<string>() }]]) }
    for (const k of ['version', 'review', 'compare', 'task', 'question', 'issue', 'delivery', 'document', 'photo', 'plan'] as const) expect(answer(link(THINGS[k]), h), k).toEqual({ what: 'missing', kind: k, project: P, by: 'Marta' })
    for (const k of ['issue', 'task', 'photo', 'plan'] as const) expect(answer(link(THINGS[k]), { ...h, issues: null, tasks: null, proofs: null, plans: null }), k).toEqual({ what: 'wait' })
  })
  it('D8: without accounts nobody is asked to sign in', () => {
    const h: Here = { ...HERE, session: { at: 'none' }, company: null }
    expect(answer(link(THINGS.issue, ''), h)).toMatchObject({ what: 'open' }); expect(answer(link(THINGS.issue), h)).toMatchObject({ what: 'open' }); expect(answer(link(THINGS.issue, ''), { ...h, ...nothing })).toEqual({ what: 'away' }); expect(answer(link(THINGS.issue, ''), { ...h, ...nothing, session: { at: 'out' } })).toEqual({ what: 'away' })
  })
  it('L4: two tasks of the same instant are told apart, and if not, both are shown', () => {
    const a = `${T}-aa1`, b = `${T}-bb2`, q = (id: string, tasks: string[]) => answer(link({ kind: 'task', project: P, id }), { ...HERE, tasks })
    expect(q(a, [a, b])).toMatchObject({ what: 'open', path: `work?${new URLSearchParams({ open: a })}` }); expect(q(T, [a, b])).toEqual({ what: 'which', keys: [a, b] }); expect(q(a, [T])).toMatchObject({ what: 'open' })
  })
  it('a link that is broken says so', () => { expect(answer(null, HERE)).toEqual({ what: 'broken' }) })
})

describe('C5: who can open it', () => {
  const on: Sharing = { live: true, company: ORG, list: [{ id: P }], mine: { [P]: {} }, how: { [P]: { now: 'fine' } } }, of = (s: Partial<Sharing>, o = {}): string => reachOf(THINGS.issue, { ...on, ...s }, o)
  it('says each case', () => {
    expect(of({})).toBe('company'); expect(of({ live: false })).toBe('only-you'); expect(of({ list: null })).toBe('unknown'); expect(of({ list: [], mine: {} })).toBe('only-you'); expect(of({}, { example: true })).toBe('example')
    for (const now of ['no-net', 'no-room', 'failed', 'unread', 'looks', 'over']) expect(of({ how: { [P]: { now } } }), now).toBe('stuck')
    expect(of({ how: {} })).toBe('soon'); expect(of({ how: { [P]: { now: 'working' } } })).toBe('soon')
    const at = Date.parse('2026-12-27T10:00:10Z'); expect(of({}, { changed: '2026-12-27T10:00:07Z', now: at })).toBe('soon'); expect(of({}, { changed: '2026-12-27T09:00:07Z', now: at })).toBe('company')
    expect(reachOf(THINGS.scene, on)).toBe('loose'); expect(reachOf({ kind: 'task', project: '' }, on)).toBe('loose'); expect(reachOf({ kind: 'meeting', project: '' }, on)).toBe('company')
  })
  it('only two of them are for others', () => { expect((['company', 'soon', 'stuck', 'only-you', 'example', 'loose', 'unknown'] as const).filter(othersCan)).toEqual(['company', 'soon']) })
})

describe('what is copied', () => {
  const card = { name: 'Doors <b>"A" & B</b>\n of the hall', facts: ['Task', '', "L'Hospital <script>alert(1)</script>", 'Doing'], url: 'https://x.test/workspace/go/t/a/b?c=1&round=1' }
  it('C1, C3: the name is the link, and it is pasted as it is written', () => {
    const r = richOf(card), box = document.createElement('div'); box.innerHTML = r.html
    expect(box.querySelectorAll('a')).toHaveLength(1); expect(box.querySelector('a')!.getAttribute('href')).toBe(card.url); expect(box.querySelector('a')!.textContent).toBe('Doors <b>"A" & B</b> of the hall'); expect(box.querySelector('script, b')).toBeNull()
    expect(box.textContent).toBe('Doors <b>"A" & B</b> of the hall · Task · L\'Hospital <script>alert(1)</script> · Doing'); expect(r.plain).toBe(`Doors <b>"A" & B</b> of the hall\n${card.url}`)
    expect(richOf({ ...card, url: 'javascript:alert(1)' }).html).not.toContain('<a')
  })
  it('M8: a summary has links only where there are, and leaves out what is empty', () => {
    const r = richList('Meeting', [{ title: 'Finished', cards: [card, { ...card, url: '' }] }, { title: 'Late', cards: [] }], 'Without a link: 1')
    expect(r.html.match(/<a /g)).toHaveLength(1); expect(r.html).not.toContain('Late'); expect(r.plain).not.toContain('Late'); expect(r.plain.match(/https:/g)).toHaveLength(1); expect(r.plain.endsWith('Without a link: 1')).toBe(true)
  })
  it('C6: Teams gets the link and nothing else', () => {
    const u = new URL(teamsUrl(card.url)); expect(u.origin + u.pathname).toBe('https://teams.microsoft.com/share'); expect([...u.searchParams.keys()]).toEqual(['href', 'preview']); expect(u.searchParams.get('href')).toBe(card.url)
    expect(teamsHere('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 Edg/140.0')).toBe(true); expect(teamsHere('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0')).toBe(false); expect(teamsHere('Mozilla/5.0 (Linux; Android 15) Chrome/140.0 Mobile Safari/537.36')).toBe(false)
  })
})
