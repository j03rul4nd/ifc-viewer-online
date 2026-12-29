// ─── The answer to a list ────────────────────────────────────────────────────
// Pure. Plain text a coordinator reads in a message: one line per issue, with its
// number first, and at the end the ones nobody said anything about. Below, the
// same for the app of who asked: so nobody copies it by hand.

import { writeCode, type What } from '../../lib/workspace/round-send/answer-code'
import type { LinkSheet } from '../../lib/workspace/round-send/types'
import { versionOf } from './named'
import type { Say } from './words'

export const CHOICES = ['Done', 'Not mine', 'We need to talk'] as const
export type Choice = (typeof CHOICES)[number]
/** By number of issue. `at`: when it was written. */
export type Answers = Record<number, { choice?: Choice; note: string; at?: number }>
const WHAT: Record<Choice, What> = { Done: 'done', 'Not mine': 'not-mine', 'We need to talk': 'question' }
/** The same the other way: what they said, in the words of the button. */
export const SAID = Object.fromEntries(CHOICES.map((c) => [WHAT[c], c])) as Record<What, Choice>

/** With a choice or with something written: a note alone says something too. */
export const answered = (a: Answers[number] | undefined): boolean => !!a && (!!a.choice || !!a.note.trim())

/** Null for a link of before, that cannot say which issue is which. */
export function codeOf(s: LinkSheet, a: Answers): string | null {
  const of = s.items.filter((i) => answered(a[i.n]) && i.g)
  if (!s.ref || !of.length) return null
  const versions: Array<{ d: string; label: string }> = []
  // Each issue answers the version of its own model; a clash, that is of two, the one the list is about.
  const version = (i: LinkSheet['items'][number]): number => {
    const m = i.in ? s.models?.[i.in.find((x) => s.models?.[x]?.d === s.ref![1]) ?? i.in[0]] : undefined, v = m ? { d: m.d, label: m.v } : { d: s.ref![1], label: s.version }, k = versions.findIndex((x) => x.d === v.d)
    return k >= 0 ? k : versions.push(v) - 1
  }
  const items = of.map((i) => ({ n: i.n, g: i.g!, what: WHAT[a[i.n].choice ?? 'We need to talk'], v: version(i), ...(a[i.n].note.trim() ? { note: a[i.n].note.trim() } : {}) }))
  return writeCode({ project: s.ref[0], versions, who: s.who, at: Math.max(0, ...of.map((i) => a[i.n].at ?? 0)), items })
}

export function answerText(s: LinkSheet, a: Answers, say: Say): string {
  const one = s.items.filter((i) => answered(a[i.n])), rest = s.items.filter((i) => !answered(a[i.n])), code = codeOf(s, a)
  return [
    [s.who ? say('Answer from {{who}}', { who: s.who }) : say('Your answer'), s.project, versionOf(s, say)].join(' · '),
    '',
    ...one.map((i) => { const { choice, note } = a[i.n]; return `#${i.n} ${i.title}: ${[choice && say(choice), note.trim().replace(/\s*\n\s*/g, ' ')].filter(Boolean).join('. ')}` }),
    ...(rest.length ? [say('Without an answer: {{list}}', { list: rest.map((i) => `#${i.n}`).join(', ') })] : []),
    ...(code ? ['', say('The next line is for IFC Viewer Online. Leave it as it is.'), code] : []),
  ].join('\n')
}
