// ─── What a version is called wherever it goes ───────────────────────────────
// Pure. "v2" says nothing in a project with four of them, and two can be of the
// same discipline: a version is always told with its model, "Architecture · FAC
// · v2", with the same words as on the screens (sections/round/words).

import { lineOf, lineParts, partName } from '../projects/lines'
import { streamOf, type Delivery, type Project } from '../projects/model'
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
}
type Its = Pick<Delivery, 'label' | 'fileName' | 'stream' | 'trade'>

function linesOf(p: Project, stream: string): ModelRef['lines'] {
  const l = lineParts(stream)
  if (!l) { const name = partName(p, stream); return name ? [{ is: 'name', tag: '', name }] : [] }
  const name = lineOf(p, stream)?.name ?? ''
  // A part stands next to the first one of its discipline, not inside it.
  return l.kind === 'part' ? [{ is: 'part', tag: l.tag, name }] : [...linesOf(p, l.base), { is: 'option', tag: l.tag, name }]
}
export function refOf(p: Project, d: Its): ModelRef {
  const stranger = strangerName(p, streamOf(d)); if (stranger) return { t: '', own: '', lines: [{ is: 'name', tag: '', name: stranger }], v: d.label }
  const t = tradeIn(p, d)
  return { t, own: t || p.discipline === 'X' ? '' : p.discipline, lines: linesOf(p, streamOf(d)), v: d.label }
}

export const linesText = (tr: Tr, r: ModelRef): string => r.lines.map((l) => (l.is === 'option' ? [tr('Option {{letter}}', { letter: l.tag }), l.name && `«${l.name}»`].filter(Boolean).join(' ') : l.name || tr('Part {{n}}', { n: l.tag }))).join(' · ')
/** "Architecture · FAC"; '' when nothing is known of it. */
export const modelText = (tr: Tr, r: ModelRef): string => [DISCIPLINE[r.t] ? tr(DISCIPLINE[r.t]) : r.own, linesText(tr, r)].filter(Boolean).join(' · ')
/** "Architecture · FAC · v2". */
export const versionText = (tr: Tr, r: ModelRef): string => [modelText(tr, r), r.v].filter(Boolean).join(' · ')
export const versionName = (tr: Tr, p: Project, d: Its): string => versionText(tr, refOf(p, d))
