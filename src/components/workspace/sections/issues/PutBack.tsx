// The text that was here before a file, or a person, wrote over it: one press.

import type { Event, Issue } from '../../../../lib/workspace/issues/model'
import { useE } from './event-strings'

export default function PutBack({ issue: i, event: e, onPress }: { issue: Issue; event: Event; onPress: () => void }) {
  const b = useE(); if ((e.what !== 'title' && e.what !== 'description') || !e.was || i[e.what] === e.was) return null
  return <button type="button" data-testid="put-back" onClick={onPress} className="min-h-[var(--tap,24px)] sm:min-h-[24px] text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{b('Put it back')}</button>
}
