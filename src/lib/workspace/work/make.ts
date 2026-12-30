// A task or an issue is written in its store, from the line, from the window or
// from a sentence (../acts), and taken away again when it is undone.

import { newIssue, type Draft as IssueDraft } from '../issues/model'
import { changeIssues } from '../issues/store'
import { createWork, setState, type NewWork } from './model'
import { untellRows } from '../../evidence/rows'
import { nextTurn } from './repeat'
import { withBehind, write, type Change, type Undo } from './write'
import { isOpen, issueKeyOf, ME, workIn, workKeys, type Col, type Entry, type Kind } from './work-all'
import { NO_PROJECT, sayWork } from './extra'
import type { Every } from './extra'
import type { Hands } from './write'

export interface Draft { kind: Kind; title: string; text?: string; who: readonly string[]; due?: string; labels?: readonly string[]; high?: boolean; projectId?: string; col?: Col; /** Their step, inside of that column. */ step?: string; hours?: number; /** Its first day, when it has two. */ start?: string; /** Of a task or a question. */ every?: Every; more?: Partial<NewWork>; /** Of an issue: its pieces, and the model they are of. */ about?: Partial<Pick<IssueDraft, 'elements' | 'model' | 'models'>> }
export interface Made { key: string; /** Where its files go. */ spot?: { to: 'issue' | 'task'; id: string; name: string }; undo: () => Promise<boolean> }

/** Null: it was not saved. */
export async function make(all: { work: Pick<Hands, 'commit'>; me: string }, d: Draft): Promise<Made | null> {
  const title = d.title.trim(), labels = [...(d.labels ?? [])], project = d.projectId ? { projectId: d.projectId } : {}
  if (!title) return null
  let made: Made | null = null
  if (d.kind === 'problem') {
    let guid = ''
    const ok = await changeIssues((l, next) => {
      const i = newIssue({ title, description: d.text ?? '', assignee: d.who[0] ? (d.who[0] === ME ? all.me : d.who[0]) : '', due: d.due || null, priority: d.high ? 'high' : 'normal', ...project, ...d.about }, next(), all.me); if (!i) return { issues: l }
      guid = i.guid; return { issues: [...l, { ...i, ...(labels.length ? { labels } : {}), ...(d.col === 'doing' ? { status: 'in_progress' as const } : {}) }] }
    })
    if (ok && guid) made = { key: issueKeyOf({ guid }), spot: { to: 'issue', id: guid, name: title }, undo: () => changeIssues((l) => ({ issues: l.filter((x) => x.guid !== guid) })) }
  } else {
    let key = '', created = ''
    const ok = all.work.commit((l) => {
      // Of its instant it takes its name: never the one of another.
      let at = Date.now(); const used = new Set(l.map((i) => i.created)); while (used.has(new Date(at).toISOString())) at++
      created = new Date(at).toISOString()
      const [next, item] = createWork(l, { title, body: d.text ?? '', author: ME, assignees: [...d.who], due: d.due || undefined, labels, priority: d.high ? 'high' : 'normal', ...project, ...(d.kind === 'question' ? { ask: true } : {}), ...d.more }, created)
      key = workKeys(next).get(item.n) ?? ''
      return d.col && d.col !== 'todo' ? setState(next, item.n, d.col, ME) : next
    })
    if (ok && key) made = { key, spot: { to: 'task', id: created, name: title }, undo: async () => all.work.commit((l) => l.filter((i) => i.created !== created)) }
  }
  const every = d.kind === 'problem' ? undefined : d.every
  if (made && (d.hours || every || d.start || d.step)) await sayWork(d.projectId ?? '', all.me, made.key, { ...(d.hours ? { hours: d.hours } : {}), ...(d.start ? { start: d.start } : {}), ...(every ? { every } : {}), ...(d.step ? { step: d.step } : {}) })
  return made
}

/** Of what was just finished, what comes back: the next one is written with its day, and this one does not come back twice. */
export async function comeBack(list: ReadonlyArray<readonly [Entry, Change]>, all: Parameters<typeof make>[0], today: string): Promise<Array<{ due: string; undo: () => Promise<boolean> }>> {
  const out: Array<{ due: string; undo: () => Promise<boolean> }> = []
  for (const [e, c] of list) {
    const w = workIn(e); if (!w || !e.every || c.col !== 'done' || !isOpen(e)) continue
    const due = nextTurn(e.due, e.every, today), next = await make(all, { kind: e.kind, title: e.title, text: w.body, who: e.who, due, labels: e.labels, high: e.high, projectId: e.projectId, hours: e.hours, every: e.every }).catch(() => null)
    if (!next) continue
    const said = await sayWork(e.projectId, all.me, e.key, { every: '' })
    out.push({ due, undo: async () => (await next.undo()) && (!said || untellRows(e.projectId || NO_PROJECT, said)) })
  }
  return out
}

export interface Settled { /** What was asked, and after it what moved with it. */ list: ReadonlyArray<readonly [Entry, Change]>; /** The next ones of what comes back: it is not waited for. */ coming: ReturnType<typeof comeBack>; undo: Undo }
/** What a change brings with it: what waits for something that moves, moves too, and what comes back is written again. One way back for all of it. Null: it was not saved. */
export async function settle(entries: readonly Entry[], given: ReadonlyArray<readonly [Entry, Change]>, h: Hands, today: string): Promise<Settled | null> {
  const list = withBehind(entries, given), wrote = await write(list, h); if (!wrote) return null
  const coming = comeBack(list, { me: h.me, work: { commit: h.commit } }, today).catch(() => [])
  return { list, coming, undo: async () => { let ok = true; for (const x of [...(await coming)].reverse()) ok = (await x.undo()) && ok; return (await wrote()) && ok } }
}
