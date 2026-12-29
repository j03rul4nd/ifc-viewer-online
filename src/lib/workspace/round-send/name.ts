// ─── What a version is called wherever it goes ───────────────────────────────
// Pure. "v2" says nothing in a project with four of them, and two can be of the
// same discipline: a version is always told with its model, "Architecture · FAC
// · v2", with the same words as on the screens (sections/round/words).

import { disciplineCode } from '../projects/discipline-words'
import { isOption, lineOf, lineParts, partName } from '../projects/lines'
import { inStream, streamOf, type Delivery, type Project } from '../projects/model'
import { strangerName } from '../round/intake'
import type { Tr } from './strings'
import { tradeIn } from './trade'

export const DISCIPLINE: Record<string, string> = { A: 'Architecture', S: 'Structure', M: 'Air conditioning', E: 'Electrical', P: 'Plumbing', F: 'Fire protection', C: 'Civil works', L: 'Landscape' }

/** Without words, so that whoever reads it says it in their language. */
export interface ModelRef {
  /** Code of lib/federation; '' when it is not known. */
  t: string
  /** What the project calls itself, only when there is no code. */
  own: string
  /** What tells it from the others of its discipline, the outermost first. */
  lines: Array<{ is: 'name' | 'part' | 'option'; tag: string; name: string }>
  v: string
  /** Of an option: how it is. Whoever is outside reads a paper alone, and nothing else says that it does not count. */
  now?: OptionNow
}
/** `past`: another version of it came after this one. `v`: that one, or the version it became. */
export interface OptionNow { is: 'open' | 'kept' | 'chosen' | 'past'; v?: string }
type Its = Pick<Delivery, 'label' | 'fileName' | 'stream' | 'trade'> & { id?: string }

function linesOf(p: Project, stream: string): ModelRef['lines'] {
  const l = lineParts(stream)
  if (!l) { const name = partName(p, stream); return name ? [{ is: 'name', tag: '', name }] : [] }
  const name = lineOf(p, stream)?.name ?? ''
  // A part stands next to the first one of its discipline, not inside it.
  return l.kind === 'part' ? [{ is: 'part', tag: l.tag, name }] : [...linesOf(p, l.base), { is: 'option', tag: l.tag, name }]
}
export function optionNow(p: Project, d: Its): OptionNow | null {
  const stream = streamOf(d); if (!isOption(stream)) return null
  const end = lineOf(p, stream)?.end; if (end?.what === 'kept') return { is: 'kept' }
  if (!end) return { is: 'open' }
  const as = p.deliveries.find((x) => x.id === end.as), all = inStream(p, stream), next = all[all.findIndex((x) => x.id === d.id) + 1]
  return as && as.from !== d.id && next ? { is: 'past', v: next.label } : { is: 'chosen', ...((v) => (v ? { v } : {}))(as?.label ?? end.there?.as) }
}
export function refOf(p: Project, d: Its): ModelRef {
  const stranger = strangerName(p, streamOf(d)); if (stranger) return { t: '', own: '', lines: [{ is: 'name', tag: '', name: stranger }], v: d.label }
  const t = tradeIn(p, d) || disciplineCode(p.discipline)
  return { t, own: t || p.discipline === 'X' ? '' : p.discipline, lines: linesOf(p, streamOf(d)), v: d.label, ...((now) => (now ? { now } : {}))(optionNow(p, d)) }
}
/** '' of what is not an option. */
export const nowText = (tr: Tr, r: Pick<ModelRef, 'now'>): string => { const n = r.now; return !n ? '' : n.is === 'open' ? tr('being studied: it does not count') : n.is === 'kept' ? tr('put away: it does not count') : n.is === 'past' ? tr('{{label}} came after it', { label: n.v }) : n.v ? tr('chosen: it is {{label}}', { label: n.v }) : tr('chosen') }
const withNow = (tr: Tr, r: ModelRef, text: string): string => { const now = nowText(tr, r); return now ? `${text} (${now})` : text }

export const linesText = (tr: Tr, r: ModelRef): string => r.lines.map((l) => (l.is === 'option' ? [tr('Option {{letter}}', { letter: l.tag }), l.name && `«${l.name}»`].filter(Boolean).join(' ') : l.name || tr('Part {{n}}', { n: l.tag }))).join(' · ')
/** "Architecture · FAC"; '' when nothing is known of it. */
export const modelText = (tr: Tr, r: ModelRef): string => [DISCIPLINE[r.t] ? tr(DISCIPLINE[r.t]) : r.own, linesText(tr, r)].filter(Boolean).join(' · ')
/** "Architecture · FAC · v2". */
export const plainText = (tr: Tr, r: ModelRef): string => [modelText(tr, r), r.v].filter(Boolean).join(' · ')
/** The same, and of an option how it is: "Architecture · Option C · C1 (being studied: it does not count)". */
export const versionText = (tr: Tr, r: ModelRef): string => withNow(tr, r, plainText(tr, r))
/** Without its version. */
export const modelNow = (tr: Tr, r: ModelRef): string => withNow(tr, r, modelText(tr, r) || r.v)
/** Its parts, for what leaves with the model and the version apart. */
export const partText = (tr: Tr, r: ModelRef): string => withNow(tr, r, linesText(tr, r))
export const versionName = (tr: Tr, p: Project, d: Its): string => plainText(tr, refOf(p, d))
/** A word of the screen at the beginning of the name of a file. */
export const fileWord = (word: string): string => word.toLocaleLowerCase().trim().replace(/\s+/g, '-')
