// ─── The answer to a list ────────────────────────────────────────────────────
// Pure. Plain text a coordinator reads in a message: one line per issue, with its
// number first, and at the end the ones nobody said anything about.

import type { LinkSheet } from '../../lib/workspace/round-send/types'
import type { Say } from './strings'

export const CHOICES = ['Done', 'Not mine', 'We need to talk'] as const
export type Choice = (typeof CHOICES)[number]
/** By number of issue. */
export type Answers = Record<number, { choice?: Choice; note: string }>

/** With a choice or with something written: a note alone says something too. */
export const answered = (a: Answers[number] | undefined): boolean => !!a && (!!a.choice || !!a.note.trim())

export function answerText(s: LinkSheet, a: Answers, say: Say): string {
  const one = s.items.filter((i) => answered(a[i.n])), rest = s.items.filter((i) => !answered(a[i.n]))
  return [
    [s.who ? say('Answer from {{who}}', { who: s.who }) : say('Your answer'), s.project, s.version].join(' · '),
    '',
    ...one.map((i) => { const { choice, note } = a[i.n]; return `#${i.n} ${i.title}: ${[choice && say(choice), note.trim().replace(/\s*\n\s*/g, ' ')].filter(Boolean).join('. ')}` }),
    ...(rest.length ? [say('Without an answer: {{list}}', { list: rest.map((i) => `#${i.n}`).join(', ') })] : []),
  ].join('\n')
}
