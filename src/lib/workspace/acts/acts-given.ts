// A task that can be given, and what came in (../work/given).

import { canStart, holdOf, missing, standOf, STANDS, unproved, type GivenSaid, type Stand } from '../work/given'
import { byUrgency, isOpen, type Entry } from '../work/work-all'
import { one, pathOf, project, stop } from './pick'
import { act, no, type Desk, type Done, type World } from './types'
import type { Change } from '../work/write'

const THING = { type: 'thing', says: 'A task, question or issue: its key, number (“task 12”, “issue 3”) or title.' } as const
const put = async (d: Desk, w: World, e: Entry, c: Change): Promise<Done> => { const did = await d.write(w, [[e, c]]); return did ? { ok: true, things: [e.key], undo: did.undo, also: did.also, path: pathOf(e) } : no('full') }
/** Whoever takes or gives back says who they are: the others read it. */
const by = (d: Desk): { by: string; agent?: string; at: string } => ({ by: d.me.trim() ? d.me : stop('needs', 'me'), ...(d.agent ? { agent: d.agent } : {}), at: new Date().toISOString() })
/** The one who took it, and nobody else, hands it in or leaves it. */
const mine = (d: Desk, e: Entry): boolean => { const h = holdOf(e.given); return !!h && h.by === d.me && (h.agent ?? null) === d.agent }

export const GIVEN_ACTS = [
  act({
    name: 'describe', says: 'Says what makes a task ready to be given. Only what is written here changes. What nobody knows is asked to a person, and not made up.', does: 'change', may: 'issue.edit',
    needs: { thing: THING, now: { type: 'text', says: 'What there is now.', optional: true }, should: { type: 'text', says: 'What it should be.', optional: true }, known: { type: 'texts', says: 'How it will be known that it is done: things that can be checked one by one.', optional: true }, out: { type: 'text', says: 'What is not included. `-`: nothing is left out.', optional: true }, about: { type: 'texts', says: 'The versions, pieces, papers and rules it is about, by name.', optional: true } },
    run: async (i, d, w) => {
      const e = one(w, i.thing), given: Partial<GivenSaid> = {}
      // Whoever does it does not change how it will be known that it is done.
      if (d.agent && i.known && holdOf(e.given)) return no('person', 'known')
      for (const k of ['now', 'should', 'out'] as const) if (i[k] !== undefined && i[k]!.trim() !== (e.given?.[k] ?? '')) given[k] = i[k]!.trim()
      if (i.known) given.known = i.known.map((x) => x.trim()).filter(Boolean)
      // What was chosen from the project keeps what it is tied to.
      if (i.about) given.about = i.about.map((x) => x.trim()).filter(Boolean).map((label) => e.given?.about.find((a) => a.label === label) ?? { kind: 'words', label })
      return Object.keys(given).length ? put(d, w, e, { given }) : no('already')
    },
  }),
  act({
    name: 'sort', says: 'Says what a thing that came in waits for: an answer (with the questions, and to whom), to be given, a person (and why), or that it will not be done (and why; only a person says this).', does: 'change', may: 'issue.edit',
    needs: { thing: THING, as: { type: 'one', of: STANDS, says: 'answer, ready, person or no.' }, why: { type: 'text', says: 'Needed for `person` (a decision, a visit, an outside access) and for `no`.', optional: true }, ask: { type: 'texts', says: 'The questions, needed for `answer`.', optional: true }, to: { type: 'person', says: 'Who has to answer.', optional: true } },
    run: async (i, d, w) => {
      const e = one(w, i.thing), as = i.as as Stand, ask = i.ask?.map((x) => x.trim()).filter(Boolean) ?? []
      if (as === 'no' && d.agent) return no('person', 'as')
      if (as === 'ready') { const m = missing(e); if (m.length) return no('missing', 'thing', e.title, m) }
      if (as === 'answer' && !ask.length) return no('needs', 'ask')
      if ((as === 'person' || as === 'no') && !i.why?.trim()) return no('needs', 'why')
      const s = { as, ...(as === 'answer' ? { ask, ...(i.to?.trim() ? { to: i.to.trim() } : {}) } : {}), ...((as === 'person' || as === 'no') ? { why: i.why!.trim() } : {}), ...(d.agent ? { agent: d.agent } : {}) }
      // What will not be done is not waiting for anybody any more.
      return put(d, w, e, { given: { sort: s }, ...(as === 'no' && isOpen(e) ? { col: 'done' as const } : as !== 'no' && e.given?.sort?.as === 'no' && !isOpen(e) ? { col: 'todo' as const } : {}) })
    },
  }),
  act({
    name: 'ready', says: 'What is ready to be given and has nothing in front, the most urgent first. Begin here.', does: 'look', may: 'read', needs: { project: { type: 'project', says: 'Only of this project.', optional: true } },
    run: async (i, d, w) => { const p = i.project ? project(w, i.project) : '', l = w.entries.filter((e) => canStart(e, w.by) && (!p || e.projectId === p)).sort(byUrgency(d.today)); return { ok: true, things: l.map((e) => e.key), found: l.map((e) => ({ key: e.key, n: e.n, title: e.title, day: e.due, project: e.project, ...e.given, turns: undefined })), path: 'work?mine=0&stand=ready' } },
  }),
  act({
    name: 'take', says: 'Takes a task that is ready to be given: nobody else takes it. It is seen who has it and since when.', does: 'change', may: 'issue.edit', needs: { thing: THING },
    run: async (i, d, w) => {
      const e = one(w, i.thing), h = holdOf(e.given); if (!isOpen(e)) return no('already')
      if (h) return no(mine(d, e) ? 'already' : 'taken', 'thing', e.title, [h.agent ? `${h.agent} (${h.by})` : h.by])
      if (standOf(e) !== 'ready') return no('missing', 'thing', e.title, missing(e))
      if (!canStart(e, w.by)) return no('taken', 'thing', e.title, e.after.flatMap((k) => { const x = w.by.get(k); return x && x.col !== 'done' ? [x.title] : [] }))
      return put(d, w, e, { given: { turn: { what: 'take', ...by(d) } }, col: 'doing' })
    },
  }),
  act({
    name: 'leave', says: 'Leaves a task that was taken, so that somebody else can.', does: 'change', may: 'issue.edit', needs: { thing: THING },
    run: async (i, d, w) => { const e = one(w, i.thing); if (!holdOf(e.given)) return no('already'); return d.agent && !mine(d, e) ? no('taken', 'thing', e.title) : put(d, w, e, { given: { turn: { what: 'leave', ...by(d) } }, ...(isOpen(e) ? { col: 'todo' as const } : {}) }) },
  }),
  act({
    name: 'hand_in', says: 'Hands in a task that was taken: what was done, the proof of each point, and what could not be checked. It stays to be reviewed: a person closes it.', does: 'change', may: 'issue.edit',
    needs: { thing: THING, did: { type: 'text', says: 'What was done.' }, points: { type: 'points', says: 'Each point of “how it will be known”, with its text as it is there; `ok` only if it was checked, and `proof`: what shows it, or why it could not be checked.' }, not: { type: 'texts', says: 'What else was not looked at.', optional: true } },
    run: async (i, d, w) => {
      const e = one(w, i.thing); if (!mine(d, e)) return no('taken', 'thing', e.title)
      if (!i.did.trim()) return no('needs', 'did')
      const left = unproved(e.given?.known ?? [], i.points); if (left !== null) return no('needs', 'points', left)
      return put(d, w, e, { given: { turn: { what: 'hand', ...by(d), did: i.did.trim(), points: i.points.map((p) => ({ text: p.text.trim(), ok: p.ok === true, proof: p.proof.trim() })), ...(i.not?.length ? { not: i.not } : {}) } }, col: 'review' })
    },
  }),
  act({
    name: 'send_back', says: 'Sends back what was handed in, with one line that says why.', does: 'change', may: 'issue.edit', person: true, needs: { thing: THING, why: { type: 'text', says: 'What is missing.' } },
    run: async (i, d, w) => { const e = one(w, i.thing); if (!holdOf(e.given)?.handed) return no('already'); if (!i.why.trim()) return no('needs', 'why'); return put(d, w, e, { given: { turn: { what: 'back', ...by(d), why: i.why.trim() } }, col: 'doing' }) },
  }),
]
