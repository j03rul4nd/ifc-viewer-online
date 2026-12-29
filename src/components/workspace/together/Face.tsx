// Somebody of the company, by the initials of their name.
import { initials } from '../work/roster'

export default function Face({ name, size = 30, on }: { name: string; size?: number; /** Here now. */ on?: boolean }) {
  return (
    <span aria-hidden className="relative inline-grid shrink-0 place-items-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] font-semibold text-[var(--text)]" style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}>
      {initials(name || '?')}
      {on && <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full bg-[var(--ok)] ring-2 ring-[var(--surface)]" />}
    </span>
  )
}
export const firstName = (s: string): string => s.trim().split(/\s+/)[0] ?? ''
/** "Ana and Leo", as each language says it. No Intl.ListFormat: an old browser does not have it. */
export const andOf = (l: readonly string[], and: string): string => (l.length < 2 ? l[0] ?? '' : `${l.slice(0, -1).join(', ')} ${and} ${l[l.length - 1]}`)
