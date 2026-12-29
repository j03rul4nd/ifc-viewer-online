// The acts on the work: tasks, questions, issues and deliveries. Each one is the
// same as its button (../work/{make,write,erase}).

import { EVERIES, type Every } from '../work/extra'
import { deliveryIn, isOpen, issueIn, type Col, type Entry, type Kind } from '../work/work-all'
import type { Change } from '../work/write'
import { day, one, pathOf, people, project, some, stop } from './pick'
import { act, no, type Desk, type Done, type World } from './types'

const THINGS = { type: 'things', says: 'Tasks, questions or issues: their keys, numbers (“task 12”, “issue 3”) or titles.' } as const, THING = { type: 'thing', says: 'A task, question or issue: its key, number (“task 12”, “issue 3”) or title.' } as const
const DAY = { type: 'day', says: 'A day, yyyy-mm-dd. Empty: without a day.' } as const, WHO = { type: 'people', says: 'Who does it, by name. An issue has one person. `me` is who asks. Somebody that nobody knows here yet goes with + before the name.' } as const
const COLS = ['todo', 'doing', 'review'] as const

/** All together, or nothing. */
async function change(d: Desk, w: World, list: ReadonlyArray<readonly [Entry, Change]>): Promise<Done> {
  if (!list.length) return no('already')
  const did = await d.write(w, list); if (!did) return no('full')
  return { ok: true, things: list.map(([e]) => e.key), undo: did.undo, also: did.also, path: pathOf(list[0][0]) }
}
/** Where a version is answered is its own page: it is not finished, given nor moved from a line. */
const ours = (l: readonly Entry[]): readonly Entry[] => { const v = l.find((e) => deliveryIn(e)); return v ? stop('person', 'things', v.title) : l }
const same = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x) => b.includes(x))

export const WORK_ACTS = [
  act({
    name: 'make', says: 'Writes a task, a question or an issue.', does: 'change', may: 'issue.create',
    needs: {
      title: { type: 'text', says: 'What has to be done, in a few words.' }, kind: { type: 'one', of: ['task', 'question', 'issue'], says: 'As it comes, a task.', optional: true }, who: { ...WHO, optional: true }, day: { ...DAY, optional: true },
      start: { type: 'day', says: 'Its first day, when it takes several.', optional: true }, hours: { type: 'number', says: 'Hours that it needs.', optional: true }, every: { type: 'one', of: EVERIES, says: 'It comes back. Not for issues.', optional: true },
      labels: { type: 'texts', says: 'Labels.', optional: true }, project: { type: 'project', says: 'Its project, by name or id.', optional: true }, text: { type: 'text', says: 'What has to be known to do it.', optional: true }, urgent: { type: 'yes', says: 'It goes before the others.', optional: true },
    },
    run: async (i, d, w) => {
      if (!i.title.trim()) return no('needs', 'title')
      const kind: Kind = i.kind === 'issue' ? 'problem' : i.kind === 'question' ? 'question' : 'task', who = people(w, i.who ?? []); if (kind === 'problem' && who.length > 1) return no('one', 'who')
      const made = await d.make({ kind, title: i.title, who, ...(i.day ? { due: day(i.day) } : {}), ...(i.start ? { start: day(i.start, 'start') } : {}), ...(i.hours && i.hours > 0 ? { hours: i.hours } : {}), ...(i.every ? { every: i.every as Every } : {}), ...(i.labels ? { labels: i.labels } : {}), ...(i.project ? { projectId: project(w, i.project) } : {}), ...(i.text ? { text: i.text } : {}), ...(i.urgent ? { high: true } : {}) })
      return made ? { ok: true, things: [made.key], undo: made.undo, path: pathOf(made) } : no('full')
    },
  }),
  act({
    name: 'finish', says: 'Marks as done. Only a person does it: an agent hands it in (hand_in).', does: 'change', may: 'issue.edit', person: true, needs: { things: THINGS },
    run: async (i, d, w) => { const l = ours(some(w, i.things)).filter(isOpen); return change(d, w, l.map((e) => [e, { col: 'done' }] as const)) },
  }),
  act({
    name: 'reopen', says: 'Opens again what was finished.', does: 'change', may: 'issue.edit', needs: { things: THINGS },
    run: async (i, d, w) => change(d, w, ours(some(w, i.things)).filter((e) => !isOpen(e)).map((e) => [e, { col: 'todo' }] as const)),
  }),
  act({
    name: 'give', says: 'Gives things to somebody, in the place of who has them now; with their day if one is said.', does: 'change', may: 'issue.edit', needs: { things: THINGS, who: WHO, day: { ...DAY, optional: true } },
    run: async (i, d, w) => {
      const l = ours(some(w, i.things)), who = people(w, i.who), due = i.day === undefined ? undefined : day(i.day); if (!who.length) return no('needs', 'who')
      if (who.length > 1 && l.some((e) => issueIn(e))) return no('one', 'who')
      return change(d, w, l.flatMap((e) => { const c: Change = { ...(same(e.who, who) ? {} : { who }), ...(due === undefined || due === e.due ? {} : { due }) }; return Object.keys(c).length ? [[e, c] as const] : [] }))
    },
  }),
  act({
    name: 'set_day', says: 'Moves things to a day. What waits for them moves behind.', does: 'change', may: 'issue.edit', needs: { things: THINGS, day: DAY },
    run: async (i, d, w) => { const due = day(i.day); return change(d, w, ours(some(w, i.things)).filter((e) => e.due !== due).map((e) => [e, { due }] as const)) },
  }),
  act({
    name: 'change', says: 'Changes what a task or an issue says: title, description, urgency, hours, first day, project, or where it stands.', does: 'change', may: 'issue.edit',
    needs: { thing: THING, title: { type: 'text', says: 'New title.', optional: true }, text: { type: 'text', says: 'New description, whole: it takes the place of the one before.', optional: true }, urgent: { type: 'yes', says: 'Urgent or not.', optional: true }, hours: { type: 'number', says: 'Hours it needs.', optional: true }, start: { type: 'day', says: 'First day.', optional: true }, project: { type: 'project', says: 'Another project.', optional: true }, stands: { type: 'one', of: COLS, says: 'To do, being done or to be reviewed. To finish it there is `finish`.', optional: true } },
    run: async (i, d, w) => {
      const e = one(w, i.thing); ours([e]); const c: Change = {}
      if (i.title?.trim() && i.title.trim() !== e.title) c.title = i.title.trim()
      if (i.text !== undefined) c.text = i.text
      if (i.urgent !== undefined && i.urgent !== e.high) c.high = i.urgent
      if (i.hours !== undefined && i.hours >= 0 && i.hours !== e.hours) c.hours = i.hours
      if (i.start !== undefined && day(i.start, 'start') !== e.start) c.start = i.start
      if (i.project !== undefined) { const p = i.project ? project(w, i.project) : ''; if (p !== e.projectId) c.projectId = p }
      if (i.stands && i.stands !== e.col) { if (!isOpen(e)) return no('already', 'stands'); c.col = i.stands as Col }
      return Object.keys(c).length ? change(d, w, [[e, c]]) : no('already')
    },
  }),
  act({
    name: 'label', says: 'Puts labels on things, or takes them off.', does: 'change', may: 'issue.edit', needs: { things: THINGS, labels: { type: 'texts', says: 'The labels.' }, off: { type: 'yes', says: 'Take them off.', optional: true } },
    run: async (i, d, w) => {
      const wanted = i.labels.map((l) => l.trim().replace(/^#/, '').slice(0, 40)).filter(Boolean), key = (l: string): string => l.toLowerCase().replace(/\s+/g, '-'); if (!wanted.length) return no('needs', 'labels')
      return change(d, w, ours(some(w, i.things)).flatMap((e) => { const had = new Set(e.labels.map(key)), has = wanted.filter((l) => had.has(key(l))), labels = i.off ? e.labels.filter((l) => !wanted.some((x) => key(x) === key(l))) : [...e.labels, ...wanted.filter((l) => !had.has(key(l)))]; return (i.off ? has.length : has.length < wanted.length) ? [[e, { labels }] as const] : [] }))
    },
  }),
  act({
    name: 'comment', says: 'Writes in the conversation of a thing.', does: 'change', may: 'comment', needs: { thing: THING, text: { type: 'text', says: 'What is said.' } },
    run: async (i, d, w) => { const e = one(w, i.thing); if (!i.text.trim()) return no('needs', 'text'); const undo = await d.say(e, i.text.trim()); return undo ? { ok: true, things: [e.key], undo, path: pathOf(e) } : no('full') },
  }),
  act({
    name: 'attach', says: 'Ties papers that the project already has to a task or an issue. New files are dropped by a person.', does: 'change', may: 'issue.edit', needs: { thing: THING, papers: { type: 'texts', says: 'Names or ids of the papers.' } },
    run: async (i, d, w) => {
      const e = one(w, i.thing), all = e.projectId ? await d.papers(e.projectId) : [], ids = i.papers.map((s) => { const l = all.filter((p) => p.id === s || p.name.toLowerCase() === s.trim().toLowerCase()), some = l.length ? l : all.filter((p) => p.name.toLowerCase().includes(s.trim().toLowerCase())); return some.length === 1 ? some[0].id : stop(some.length ? 'which' : 'none', 'papers', s, some.map((p) => p.name)) })
      if (!ids.length) return no('needs', 'papers')
      const undo = await d.attach(e, ids); return undo ? { ok: true, things: [e.key], undo, path: pathOf(e) } : no('full')
    },
  }),
  act({
    name: 'delete', says: 'Takes things out of the list. They wait thirty days in Deleted.', does: 'delete', may: 'issue.edit', person: true, needs: { things: THINGS },
    run: async (i, d, w) => { const l = ours(some(w, i.things)), undo = await d.erase(l); return undo ? { ok: true, things: l.map((e) => e.key), undo } : no('full') },
  }),
]
