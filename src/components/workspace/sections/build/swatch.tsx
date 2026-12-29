// The little drawing that says a state of the 3D. Not only a colour: a tick, a half,
// a dashed outline, thin lines.

import { DONE, GOING, GONE, NOT_YET, TAKING } from '../../../../lib/workspace/build/state'

const base = 'inline-block shrink-0 w-[14px] h-[14px] rounded-[3px]'
export const UNDATED = -1
export function Mark({ s }: { s: number }) {
  // theme-allow-color: the colours of the 3D
  if (s === DONE) return <svg aria-hidden viewBox="0 0 14 14" className="shrink-0 w-[14px] h-[14px]"><rect width="14" height="14" rx="3" fill="var(--text)" /><path d="M3.5 7.2 6 9.6l4.5-5" fill="none" stroke="var(--surface)" strokeWidth="1.8" /></svg>
  if (s === GOING) return <span aria-hidden className={`${base} border-2 border-[var(--build-going)]`} style={{ background: 'linear-gradient(0deg, var(--build-going) 50%, transparent 50%)' }} />
  if (s === TAKING) return <span aria-hidden className={`${base} border-2 border-[var(--build-taking)]`} style={{ background: 'linear-gradient(180deg, var(--build-taking) 50%, transparent 50%)' }} />
  if (s === GONE) return <span aria-hidden className={`${base} border-2 border-[var(--build-taking)]`} />
  if (s === NOT_YET) return <span aria-hidden className={`${base} border-2 border-dashed border-[var(--text-dim)]`} />
  return <span aria-hidden className={`${base} border border-[var(--text-faint)]`} style={{ background: 'repeating-linear-gradient(135deg, var(--text-faint) 0 1.2px, transparent 1.2px 4px)' }} />
}
/** Of the ones that come later or earlier than something else. */
export const Ink = ({ look }: { look: React.CSSProperties }) => <span aria-hidden className={base} style={look} />
