// ─── Presenter keys ──────────────────────────────────────────────────────────
// A wireless presenter is a keyboard: forward and back arrive as PageDown and
// PageUp, its "black screen" button as `.` or `b`. The rest are the keys people
// already know from slides.

export type MeetingCommand =
  | 'next' | 'prev'
  /** Forward from a remote or Space: stops at the last stop instead of ending in front of everyone. */
  | 'advance'
  | 'first' | 'last' | 'blank' | 'pointer' | 'fullscreen' | 'note' | 'recenter' | 'presenter' | 'escape'

type KeyInput = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'> & { target?: EventTarget | null }

const ALWAYS: Record<string, MeetingCommand> = {
  ArrowRight: 'next', ArrowLeft: 'prev', PageDown: 'advance', PageUp: 'prev',
  ' ': 'advance', Home: 'first', End: 'last', Escape: 'escape', r: 'recenter',
}
const MEETING: Record<string, MeetingCommand> = {
  b: 'blank', '.': 'blank', l: 'pointer', f: 'fullscreen', n: 'note', p: 'presenter',
}

/** The command for a key press, or null when it belongs to somebody else. */
export function commandFor(e: KeyInput, meeting: boolean): MeetingCommand | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null
  // By tag, not instanceof: the presenter window has its own HTMLElement.
  const el = e.target as (HTMLElement & { tagName?: string }) | null | undefined
  const tag = el?.tagName?.toUpperCase()
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return null
  // Space presses the focused button; that is the button's, not ours.
  if (e.key === ' ' && (tag === 'BUTTON' || tag === 'A' || el?.getAttribute?.('role') === 'button')) return null
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
  return ALWAYS[key] ?? (meeting ? MEETING[key] ?? null : null)
}
