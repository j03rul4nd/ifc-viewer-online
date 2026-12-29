// A place with no browser and no screen, for the tests: the lists in memory, and
// written with the same functions as the real ones. It is also the proof that the
// acts need nothing else, which is what a server will need.

import { patchIssue, newIssue, type Issue } from '../issues/model'
import type { Project } from '../projects/model'
import { noExtras, type Extras, type WorkSaid } from '../work/extra'
import { givenIn } from '../work/given'
import { createWork, setState, type Person, type WorkItem } from '../work/model'
import { entriesOf, issueIn, issueKeyOf, ME, workIn, workKeys, type Entry } from '../work/work-all'
import { issuePatch, withBehind, workChange, type Change } from '../work/write'
import type { Desk, World } from './types'

export interface Shelf { work: WorkItem[]; issues: Issue[]; extras: Extras; lines: Map<string, Array<{ at: string; set: Partial<WorkSaid> }>> }
export interface Setup { me: string; today: string; people: readonly string[]; projects: readonly string[]; agent?: string | null; may?: Desk['may']; full?: boolean }
export const projectOf = (name: string): Project => ({ id: `p_${name}`, name, deliveries: [], check: { kind: 'none' } }) as unknown as Project

/** key | title | project | who | day | state | waits for */
export function shelfOf(things: string, me: string): Shelf {
  const s: Shelf = { work: [], issues: [], extras: noExtras(), lines: new Map() }, keys = new Map<string, string>(), rows = things.trim().split('\n').map((l) => l.split('|').map((x) => x.trim()))
  rows.forEach(([key, title, project, who = '', due = '', state = ''], k) => {
    const at = new Date(Date.UTC(2026, 11, 1, 8, k)).toISOString(), n = Number(key.slice(1)), projectId = project ? `p_${project}` : undefined
    if (key[0] === 'i') { const i = newIssue({ title, description: '', assignee: who, due: due || null, priority: 'normal', ...(projectId ? { projectId } : {}) }, n, me)!; s.issues.push(i); keys.set(key, issueKeyOf(i)); return }
    const [, item] = createWork([], { title, author: ME, assignees: who ? [who === me ? ME : who] : [], ...(due ? { due } : {}), ...(projectId ? { projectId } : {}) }, at)
    s.work.push({ ...item, n, ...(state ? { state: state as WorkItem['state'] } : {}) }); keys.set(key, `t-${at}`)
  })
  for (const r of rows) if (r[6]) s.extras.work.set(keys.get(r[0])!, { after: r[6].split(' ').map((k) => keys.get(k)!) })
  return s
}
export const deskIn = (s: Shelf, { me, today, people, projects, agent = null, may = () => true, full = false }: Setup): Desk & { world: () => World } => {
  const list = projects.map(projectOf), world = (): World => {
    const entries = entriesOf({ work: s.work, issues: s.issues, projects: list, extras: s.extras, me }), all: Person[] = people.map((name) => ({ id: name === me ? ME : name, name, initials: name.slice(0, 2) }))
    return { entries, by: new Map(entries.map((e) => [e.key, e])), projects: list, people: all, name: (id) => (id === ME ? me : id) }
  }
  const keep = (): (() => Promise<boolean>) => { const was = { work: s.work, issues: s.issues, work2: new Map(s.extras.work), lines: new Map(s.lines) }; return async () => { s.work = was.work; s.issues = was.issues; s.extras.work = was.work2; s.lines = was.lines; return true } }
  const put = ([e, c]: readonly [Entry, Change]): void => {
    const i = issueIn(e), extra = Object.fromEntries((['start', 'hours', 'after', 'rank', 'every'] as const).flatMap((k) => (c[k] === undefined ? [] : [[k, c[k]]])))
    if (i) s.issues = s.issues.map((x) => (x.guid === i.guid ? { ...patchIssue(x, issuePatch(x, c, me), me), ...(c.labels ? { labels: c.labels } : {}) } : x)); else if (workIn(e)) s.work = workChange(s.work, workIn(e)!.n, c)
    if (!Object.keys(extra).length && !c.given) return
    const lines = [...(s.lines.get(e.key) ?? []), { at: new Date().toISOString(), set: { ...extra, ...c.given } as Partial<WorkSaid> }]; s.lines.set(e.key, lines)
    const v = Object.assign({}, s.extras.work.get(e.key), ...lines.map((l) => l.set)) as Partial<WorkSaid>, given = givenIn(v, lines); s.extras.work = new Map(s.extras.work).set(e.key, { ...v, ...(given ? { given } : {}) })
  }
  return {
    me, today, agent, may, tab: false, world, read: async () => world(),
    write: async (w, given) => { if (full) return null; const undo = keep(), l = withBehind(w.entries, given); l.forEach(put); return { undo, also: l.slice(given.length).map(([e]) => e.key) } },
    make: async (d) => {
      if (full) return null; const undo = keep()
      if (d.kind === 'problem') { const i = newIssue({ title: d.title, description: d.text ?? '', assignee: d.who[0] ? (d.who[0] === ME ? me : d.who[0]) : '', due: d.due ?? null, priority: d.high ? 'high' : 'normal', ...(d.projectId ? { projectId: d.projectId } : {}) }, Math.max(0, ...s.issues.map((x) => x.n)) + 1, me)!; s.issues = [...s.issues, i]; return { key: issueKeyOf(i), undo } }
      const [l, item] = createWork(s.work, { title: d.title, body: d.text ?? '', author: ME, assignees: [...d.who], due: d.due, labels: [...(d.labels ?? [])], priority: d.high ? 'high' : 'normal', ...(d.projectId ? { projectId: d.projectId } : {}), ...(d.kind === 'question' ? { ask: true as const } : {}) })
      s.work = d.col && d.col !== 'todo' ? setState(l, item.n, d.col, ME) : l; return { key: workKeys(s.work).get(item.n)!, undo }
    },
    say: async (e, text) => { if (full) return null; const undo = keep(), at = new Date().toISOString(), i = issueIn(e), w = workIn(e); if (i) s.issues = s.issues.map((x) => (x.guid === i.guid ? { ...x, comments: [...x.comments, { guid: at, at, by: me, text }] } : x)); if (w) s.work = s.work.map((x) => (x.n === w.n ? { ...x, events: [...x.events, { at, who: ME, what: 'comment', body: text, id: at }] } : x)); return undo },
    attach: async () => (full ? null : keep()), papers: async () => [], erase: async (l) => { if (full) return null; const undo = keep(), k = new Set(l.map((e) => e.key)), keys = workKeys(s.work); s.work = s.work.filter((x) => !k.has(keys.get(x.n)!)); s.issues = s.issues.filter((x) => !k.has(issueKeyOf(x))); return undo },
  }
}
