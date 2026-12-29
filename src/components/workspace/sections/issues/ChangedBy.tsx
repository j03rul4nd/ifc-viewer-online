// Under a comment that another person changed in another program: who, and their
// words apart. The ones of who wrote it are above, with their name.

import type { Comment } from '../../../../lib/workspace/issues/model'
import { changedWords, useC, type Say } from './changed-strings'

const other = (c: Comment): boolean => c.editedBy !== undefined && c.editedBy.trim().toLowerCase() !== c.by.trim().toLowerCase()
export const isChanged = (c: Comment): boolean => !!c.changed || other(c)
function textOf(b: Say, c: Comment): string {
  if (c.changed) return c.changed.by ? b('{{who}} changed it in another program:', { who: c.changed.by }) : b('It was changed in another program:')
  return b('These words are of {{who}}, who changed it in another program.', { who: c.editedBy || b('No name') })
}
/** In a line of text, for a paper. */
export const changedText = (lang: string, c: Comment): string => (isChanged(c) ? [textOf(changedWords(lang), c), c.changed?.text].filter(Boolean).join(' ') : '')

export default function ChangedBy({ c }: { c: Comment }) {
  const b = useC(); if (!isChanged(c)) return null
  return <div data-testid="changed-by" className="mt-1 text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]"><p>{textOf(b, c)}</p>{c.changed && <p className="mt-0.5 border-l-2 border-[var(--border)] pl-2 text-[13px] whitespace-pre-line text-[var(--text)]">{c.changed.text || b('Empty')}</p>}</div>
}
