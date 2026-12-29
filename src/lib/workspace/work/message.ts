// ─── A message with what somebody has ─────────────────────────────────────────
// Tasks, questions and deliveries have no page of their own for who is outside:
// what is sent is a text to paste in a mail or a chat. Nothing goes out by itself. Pure.

import { deliveryIn, isOpen, type Entry } from './work-all'

export interface MessageWords {
  hello: (who: string) => string
  /** For one thing, and for several. */
  one: string
  several: string
  by: (day: string) => string
  day: (d: string) => string
  answer: string
  /** A delivery, asked to who has to look at it. */
  look: (name: string) => string
  /** What it has the link of, each with its name: the text of a question says that they are there. */
  links?: (e: Entry) => readonly string[]
}
/** What can be told with a text: what is open, and a delivery when somebody was asked to look at it. The problems have their own list, with a link. */
export const tellable = (e: Entry): boolean => isOpen(e) && (e.kind === 'task' || e.kind === 'question' || deliveryIn(e)?.handover?.state === 'ready')
const bodyOf = (e: Entry): string => { const h = deliveryIn(e)?.handover; return h ? [h.what, h.why].map((s) => s.trim()).filter(Boolean).join('\n') : ('work' in e.of ? e.of.work.body ?? '' : '').trim() }

/** The ones with the nearest day first; without a day, at the end. `more`: what there is of the problems, one text for each project, after them. */
export function messageFor(who: string, list: readonly Entry[], me: string, w: MessageWords, more: readonly string[] = []): string {
  const l = [...list].sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || a.created.localeCompare(b.created)), many = l.length > 1
  const lines = l.map((e, i) => { const pad = many ? '   ' : '', under = [e.due && w.by(w.day(e.due)), !deliveryIn(e) && e.project].filter(Boolean).join(' · '), body = bodyOf(e); return [`${many ? `${i + 1}. ` : ''}${deliveryIn(e) ? w.look(e.title) : e.title}`, under && pad + under, ...(body ? body.split('\n').map((s) => pad + s) : []), ...(w.links?.(e) ?? []).map((s) => pad + s)].filter(Boolean).join('\n') })
  return [w.hello(who), ...(l.length ? [many ? w.several : w.one, lines.join('\n\n')] : []), ...more, w.answer, ...(me ? [me] : [])].join('\n\n')
}
