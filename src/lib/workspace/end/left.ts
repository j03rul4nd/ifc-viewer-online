// ─── What does not go in the folder ──────────────────────────────────────────
// Said in the window before it is made and in its first page afterwards, with the
// same words. A folder that keeps quiet what it lacks is worse than none.

import { lineOf } from '../projects/lines'
import { tagOf } from '../share/number'
import { streamOf } from '../projects/model'
import { linesText, refOf, versionName } from '../round-send/name'
import { trFor } from '../round-send/strings'
import { isOpen } from '../issues/model'
import { whyNot } from './choose'
import { KINDS, chosenIn, issuesOf, jobFor, notesIn, placed, talkIn, type Job, type Kind } from './job'
import { endT, type Tr } from './words'

export type Why = 'no-model' | 'no-photo' | 'not-clean' | 'small' | 'where' | 'not-picked' | 'older' | 'no-document' | 'no-rules' | 'no-picture' | 'too-big' | 'old-models' | 'open' | 'place' | 'talk' | 'notes' | 'not-chosen' | 'unread' | /** Which option each version was: nothing is left out, and whoever makes the folder reads it. */ 'chosen' | /** Issues of an option that does not count. Whoever makes the folder reads it, and the client never. */ 'aside' | 'option' | /** An option that nobody has decided about yet: it is not one that was not chosen. */ 'undecided'
/** `names`: which ones. `kinds`: whole kinds that were not ticked, and how many. */
export interface Left { why: Why; /** Of the options: the client is told how many there were. */ tell?: true; names?: string[]; n?: number; kinds?: Array<[Kind, number]> }
export interface Choice {
  /** Of whoever receives it. */ lang: string; kinds: ReadonlySet<Kind>
  /** Ids of the documents that go (choose.ts). */ docs: ReadonlySet<string>
  /** With the coordinates of the photos. */ place: boolean
  /** With what the team wrote between themselves in the issues. */ talk: boolean
  /** With the note of each version, that nobody was told that would be read outside. */ notes: boolean
  /** The client reads how many options were studied and not chosen, never which ones, and the issues that were opened on them, apart. The ones that still wait, too. */ options?: boolean
}

const TEXT: Record<Exclude<Why, 'not-chosen'>, (t: Tr, v: { list: string; n: string }) => string> = {
  'no-model': (t, v) => t('Versions whose file was not in the browser: {{list}}.', v), 'no-photo': (t, v) => t('Photos that were not in the browser: {{list}}.', v),
  'not-clean': (t, v) => t('Photos that could not be cleaned of what must not be seen: {{list}}.', v), small: (t, v) => t('Photos that go only in small, because the browser had nothing better: {{list}}.', v),
  where: (t, v) => t('Files that can say where they were recorded, such as videos and tracks: {{list}}.', v), 'not-picked': (t, v) => t('Documents that you did not choose: {{list}}.', v), older: (t, v) => t('Older versions of documents, that have a newer one: {{list}}.', v), 'no-document': (t, v) => t('Documents whose file was not in the browser: {{list}}.', v),
  'no-rules': (t, v) => t('Rules whose file was not kept: {{list}}.', v), 'no-picture': (t, v) => t('Pictures of issues that could not be cleaned of what must not be seen: {{list}}.', v), 'too-big': (t, v) => t('Too big for a ZIP file: {{list}}.', v),
  'old-models': (t, v) => t('Versions of models that have a newer one go too: {{list}}. The folder says which one is the last.', v),
  open: (t, v) => t('Issues that were still open: {{list}}.', v), place: (t, v) => t('Photos that know the place where they were taken, that is not given: {{n}}.', v),
  talk: (t, v) => t('Messages that the team wrote between themselves in the issues: {{n}}.', v), notes: (t, v) => t('Notes that the team wrote in the versions: {{n}}.', v), option: (t, v) => t('Options that were studied and not chosen: {{list}}.', v), undecided: (t, v) => t('Options that nobody has decided about yet: {{list}}.', v),
  chosen: (t, v) => t('Options that were chosen, and go in the folder as the version they became: {{list}}.', v),
  aside: (t, v) => t('Issues of options that do not count: {{list}}.', v),
  unread: (t, v) => t('Photos or documents that this version of the app cannot read: {{n}}.', v),
}
export const kindName = (t: Tr, k: Kind): string => ({ models: t('Models'), photos: t('Photos'), documents: t('Documents'), issues: t('Issues'), rules: t('Rules'), plans: t('Plans') })[k]

/** The client reads the name only of what was meant to go: the name of a contract says too much, and so does the one of a photo that had to be hidden. */
const NAMED: ReadonlySet<Why> = new Set<Why>(['no-model', 'no-photo', 'small', 'no-rules', 'too-big', 'open'])
/** `most`: names that are said before counting the rest; with none, only how many. */
export function leftText(lang: string, l: Left, to: 'maker' | 'client', most = Infinity): string {
  const t: Tr = (x, v) => endT(lang, x, v), num = (n: number): string => n.toLocaleString(lang)
  if (l.why === 'not-chosen') return t('Not chosen by whoever made this folder: {{list}}.', { list: (l.kinds ?? []).map(([k, n]) => `${kindName(t, k)} (${num(n)})`).join(', ') })
  const all = l.names ?? [], quiet = l.why === 'chosen' && !l.tell ? ` ${t('The client does not read it.')}` : '', n = num(l.n ?? all.length)
  return TEXT[l.why](t, { list: !most || (to === 'client' && !NAMED.has(l.why)) ? n : all.slice(0, most).join(', ') + (all.length > most ? ` +${num(all.length - most)}` : ''), n }) + quiet
}
/** For the client, one document that was not chosen is one more of what was not chosen; and an option is nothing unless somebody said that it is told. */
export function forClient(all: readonly Left[]): Left[] {
  // Of the versions, its page says which one is the last: here it is only for whoever makes it.
  const l = all.filter((x) => x.why !== 'old-models').filter((x) => (x.why !== 'option' && x.why !== 'undecided' && x.why !== 'aside' && x.why !== 'chosen') || (x.tell && x.why !== 'chosen'))
  const n = l.find((x) => x.why === 'not-picked')?.names?.length; if (!n) return [...l]
  const kinds = [...(l.find((x) => x.why === 'not-chosen')?.kinds ?? []), ['documents', n] as [Kind, number]].sort((a, b) => KINDS.indexOf(a[0]) - KINDS.indexOf(b[0]))
  return [...l.filter((x) => x.why !== 'not-picked' && x.why !== 'not-chosen'), { why: 'not-chosen', kinds }]
}

/** What is known before making it. What fails while it is made is added by whoever makes it. */
export function leftOf(whole: Job, c: Choice): Left[] {
  const job = jobFor(whole, c.options)
  const out: Left[] = [], has = (k: Kind): boolean => c.kinds.has(k), tr = trFor(c.lang), t: Tr = (x, v) => endT(c.lang, x, v), add = (k: Kind, why: Why, names: string[]): void => { if (has(k) && names.length) out.push({ why, names }) }
  const off = job.documents.filter((x) => !x.from || !c.docs.has(x.p.id)).map((x) => ({ name: x.p.name, why: whyNot(x, job) })).sort((a, b) => a.name.localeCompare(b.name, 'en'))
  add('models', 'no-model', job.models.filter((m) => m.size === null).map((m) => versionName(tr, job.project, m.d)))
  add('models', 'old-models', job.models.filter((m) => m.size !== null && !m.last).map((m) => versionName(tr, job.project, m.d)))
  add('photos', 'no-photo', job.photos.filter((x) => !x.from).map((x) => x.p.name)); add('photos', 'small', job.photos.filter((x) => x.from === 'thumb').map((x) => x.p.name))
  add('documents', 'not-picked', off.filter((x) => x.why === null || x.why === 'loose' || x.why === 'table').map((x) => x.name)); add('documents', 'older', off.filter((x) => x.why === 'older').map((x) => x.name)); add('documents', 'where', off.filter((x) => x.why === 'where').map((x) => x.name)); add('documents', 'no-document', off.filter((x) => x.why === 'not-here').map((x) => x.name))
  add('plans', 'no-document', job.plans.filter((x) => !x.from).map((x) => x.p.name))
  add('rules', 'no-rules', job.rules.filter((r) => !r.xml).map((r) => r.name || t('Rules without a name')))
  if (has('photos') && !c.place && placed(job).length) out.push({ why: 'place', n: placed(job).length })
  if (has('issues') && !c.talk && talkIn(job)) out.push({ why: 'talk', n: talkIn(job) })
  for (const why of ['option', 'undecided'] as const) {
    const l = job.options.filter((d) => !lineOf(job.project, streamOf(d))?.end === (why === 'undecided'))
    if (has('models') && l.length) out.push({ why, names: l.map((d) => versionName(tr, job.project, d)), ...(c.options ? { tell: true as const } : {}) })
  }
  const was = has('models') ? chosenIn(job) : []; if (was.length) out.push({ why: 'chosen', names: was.map(({ d, option }) => `${linesText(tr, refOf(job.project, { ...d, id: undefined, stream: option }))} → ${versionName(tr, job.project, d)}`), ...(c.options ? { tell: true as const } : {}) })
  if (has('models') && !c.notes && notesIn(job)) out.push({ why: 'notes', n: notesIn(job) })
  add('issues', 'open', issuesOf(job).ours.filter(isOpen).map((i) => `${tagOf(i)}${i.title}`))
  if (job.quiet) add('issues', 'aside', issuesOf(whole).aside.map((i) => `${tagOf(i)}${i.title}`))
  if (job.unread) out.push({ why: 'unread', n: job.unread })
  const not = countOf(job).filter(({ kind, n }) => n && !has(kind)).map(({ kind, n }): [Kind, number] => [kind, n]); if (not.length) out.push({ why: 'not-chosen', kinds: not })
  return out
}

export interface Line { kind: Kind; /** Everything there is of it, and how much of it is here to go. */ n: number; here: number; bytes: number }
/** `docs`: only these documents. */
export function countOf(job: Job, docs?: ReadonlySet<string>): Line[] {
  const of = (kind: Kind, l: ReadonlyArray<number | null>): Line => ({ kind, n: l.length, here: l.filter((x) => x !== null).length, bytes: l.reduce<number>((a, b) => a + (b ?? 0), 0) }), size = (l: Job['photos']): Array<number | null> => l.map((x) => (x.from ? x.size : null))
  return [of('models', job.models.map((m) => m.size)), of('photos', size(job.photos)), of('documents', size(docs ? job.documents.filter((x) => docs.has(x.p.id)) : job.documents)), of('issues', job.issues.map(() => 0)), of('rules', job.rules.map((r) => (r.xml === null ? null : r.xml.length))), of('plans', size(job.plans))]
}
