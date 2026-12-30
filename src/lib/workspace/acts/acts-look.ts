// The acts that only look, and the ones that open the place where something is
// prepared: nothing goes out of here by itself.

import { askOf } from '../figures/ask'
import { writeFigure } from '../figures/place'
import { askSaidIn } from '../figures/read'
import { endedSince } from '../meeting/meeting'
import { official } from '../projects/lines'
import { filterEntries, isBare, isLate, isOpen, ME, NO_FILTER, type Entry, type Kind } from '../work/work-all'
import { holdOf, missing, standOf } from '../work/given'
import { day, one, pathOf, people, project, stop } from './pick'
import { plain } from './find'
import { act, no, type World } from './types'

const KIND: Record<string, Kind> = { task: 'task', question: 'question', issue: 'problem', delivery: 'delivery' }
/** One thing, small: enough to speak of it. */
export const brief = (w: World, e: Entry): object => ({ key: e.key, kind: e.kind === 'problem' ? 'issue' : e.kind, n: e.n, title: e.title, who: e.who.map(w.name), day: e.due, stands: e.col, project: e.project, ...(e.labels.length ? { labels: e.labels } : {}), ...(e.high ? { urgent: true } : {}), ...(standOf(e) ? { ready: standOf(e) } : {}) })
/** More than this is not read by anybody: how many there are is said. */
export const MOST = 50
const list = (w: World, l: readonly Entry[], path: string): { ok: true; things: string[]; found: object; path: string; unseen?: string[] } => ({ ok: true, things: l.map((e) => e.key), found: { of: l.length, list: l.slice(0, MOST).map((e) => brief(w, e)) }, path, ...(l.length > MOST ? { unseen: [`${l.length - MOST} more`] } : {}) })

/** A version of a project by its label. The same label can be of two disciplines. */
function version(w: World, projectId: string, said: string, field: string): string {
  const p = w.projects.find((x) => x.id === projectId)!, l = official(p).filter((v) => v.id === said || plain(v.label) === plain(said) || plain(v.fileName) === plain(said))
  return l.length === 1 ? l[0].id : stop(l.length ? 'which' : 'none', field, said, (l.length ? l : official(p)).map((v) => (l.length ? `${v.label} · ${v.fileName}` : v.label)).slice(-8))
}

export const LOOK_ACTS = [
  act({
    name: 'find', says: 'Looks in the work: tasks, questions, issues and deliveries, by words, person, kind, project, state or label.', does: 'look', may: 'read',
    needs: { text: { type: 'text', says: 'Words of its title, project, labels or person.', optional: true }, kind: { type: 'one', of: ['task', 'question', 'issue', 'delivery'], says: 'Only of this kind.', optional: true }, who: { type: 'person', says: 'Who has it.', optional: true }, project: { type: 'project', says: 'Its project.', optional: true }, state: { type: 'one', of: ['open', 'done', 'all'], says: 'As it comes, open.', optional: true }, late: { type: 'yes', says: 'Only what is late.', optional: true }, label: { type: 'text', says: 'With this label.', optional: true } },
    run: async (i, d, w) => {
      const f = { ...NO_FILTER, find: i.text ?? '', kind: i.kind ? KIND[i.kind] : '' as const, who: i.who ? people(w, [i.who])[0] : '', project: i.project ? project(w, i.project) : '', state: (i.state ?? 'open') as 'open' | 'done' | 'all', late: !!i.late, label: i.label ?? '' }
      const q = new URLSearchParams({ mine: '0', ...(f.find ? { find: f.find } : {}), ...(f.kind ? { kind: f.kind } : {}), ...(f.who ? { who: f.who } : {}), ...(f.project ? { project: f.project } : {}), ...(f.state !== 'open' ? { state: f.state } : {}), ...(f.late ? { late: '1' } : {}), ...(f.label ? { label: f.label } : {}) })
      return list(w, filterEntries(w.entries, f, d.today, w.name), `work?${q}`)
    },
  }),
  act({
    name: 'look', says: 'Everything of one thing: what it says, its people, days, what it waits for and what is missing so that it can be given.', does: 'look', may: 'read', needs: { thing: { type: 'thing', says: 'Its key, number or title.' } },
    run: async (i, _d, w) => { const e = one(w, i.thing), text = 'issue' in e.of ? e.of.issue.description : 'work' in e.of ? e.of.work.body : e.of.handover?.what ?? ''; return { ok: true, things: [e.key], found: { ...brief(w, e), text, waitsFor: e.after.flatMap((k) => w.by.get(k)?.title ?? []), missing: missing(e), given: e.given, has: holdOf(e.given) }, path: pathOf(e) } },
  }),
  act({
    name: 'waiting', says: 'What waits for somebody: what is late first.', does: 'look', may: 'read', needs: { who: { type: 'person', says: 'As it comes, who asks.', optional: true } },
    run: async (i, d, w) => { const id = i.who ? people(w, [i.who])[0] : ME, l = w.entries.filter((e) => isOpen(e) && !isBare(e) && e.who.includes(id)).sort((a, b) => Number(isLate(b, d.today)) - Number(isLate(a, d.today)) || (a.due || '9').localeCompare(b.due || '9')); return list(w, l, id === ME ? 'work?mine=1' : `work?mine=0&who=${encodeURIComponent(id)}`) },
  }),
  act({
    name: 'changed_since', says: 'What happened since a day: what was written, what was finished and the versions that came.', does: 'look', may: 'read', needs: { day: { type: 'day', says: 'Since this day.' }, project: { type: 'project', says: 'Only of this project.', optional: true } },
    run: async (i, _d, w) => {
      const from = day(i.day); if (!from) return no('needs', 'day'); const p = i.project ? project(w, i.project) : '', at = new Date(`${from}T00:00:00`).toISOString(), l = w.entries.filter((e) => (!p || e.projectId === p) && !isBare(e))
      const made = l.filter((e) => e.created >= at), ended = endedSince(l, at), came = w.projects.filter((x) => !p || x.id === p).flatMap((x) => official(x).filter((v) => v.at >= at).map((v) => ({ project: x.name, label: v.label, file: v.fileName, at: v.at })))
      return { ok: true, things: [...made, ...ended].map((e) => e.key), found: { made: made.map((e) => brief(w, e)), finished: ended.map((e) => brief(w, e)), versions: came }, path: p ? `projects/${p}?tab=activity` : 'work?mine=0&state=all' }
    },
  }),
  act({
    name: 'compare', says: 'Opens the comparison of two versions of a project.', does: 'look', may: 'read', needs: { project: { type: 'project', says: 'The project.' }, from: { type: 'text', says: 'The label of the older version.' }, to: { type: 'text', says: 'The label of the newer one.' } },
    run: async (i, d, w) => { if (!d.tab) return no('tab'); const p = project(w, i.project), q = new URLSearchParams({ from: version(w, p, i.from, 'from'), to: version(w, p, i.to, 'to') }); return { ok: true, things: [], path: `round/${p}/compare?${q}` } },
  }),
  act({
    name: 'check', says: 'Opens the last version of a project against its rules.', does: 'look', may: 'read', needs: { project: { type: 'project', says: 'The project.' } },
    run: async (i, d, w) => { if (!d.tab) return no('tab'); const p = project(w, i.project), l = official(w.projects.find((x) => x.id === p)!), last = l[l.length - 1]; return last ? { ok: true, things: [], path: `projects/${p}/round/${last.id}` } : no('none', 'project', i.project) },
  }),
  act({
    name: 'graph', says: 'Opens a graph of the issues, the tasks, the hours or the versions, asked for with words: "issues by week of the hospital".', does: 'look', may: 'read', needs: { text: { type: 'text', says: 'Of what, by what (day, week, month, person, discipline…), of which project and since when. In English or in the language of who asks.' } },
    run: async (i, d, w) => { if (!d.tab) return no('tab'); const q = askOf(i.text) ?? ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th'].map((l) => askSaidIn(i.text, l, w.projects)).find(Boolean); return q ? { ok: true, things: [], path: writeFigure({ ask: q, beside: [] }) } : no('none', 'text', i.text) },
  }),
  act({
    name: 'agenda', says: 'Opens the meeting, prepared: what to speak of, by person or of one project.', does: 'open', may: 'read', needs: { project: { type: 'project', says: 'Only of this project.', optional: true } },
    run: async (i, _d, w) => ({ ok: true, things: [], path: i.project ? `meeting?${new URLSearchParams({ project: project(w, i.project) })}` : 'meeting' }),
  }),
  act({
    name: 'minutes', says: 'Opens the minutes of a project, between two days if they are said. A person reads and sends them.', does: 'open', may: 'read', needs: { project: { type: 'project', says: 'The project.' }, from: { type: 'day', says: 'First day.', optional: true }, to: { type: 'day', says: 'Last day.', optional: true } },
    run: async (i, _d, w) => ({ ok: true, things: [], path: `projects/${project(w, i.project)}?tab=minutes${i.from && i.to ? `&from=${day(i.from, 'from')}&to=${day(i.to, 'to')}` : ''}` }),
  }),
  act({
    name: 'message', says: 'Opens the message of one person with what they have. A person reads it and sends it.', does: 'open', may: 'read', needs: { who: { type: 'person', says: 'To whom.' } },
    run: async (i, _d, w) => { people(w, [i.who]); return { ok: true, things: [], path: 'team' } },
  }),
]
