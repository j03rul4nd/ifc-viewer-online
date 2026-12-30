// The number of a thing, the same on its row as on the picture. An outline: it
// is behind something there. A dotted one: it has no place in it.

export type How = 'seen' | 'behind' | 'none'
export default function Num({ n, how = 'seen', on }: { n: number; how?: How; on?: boolean }) {
  return <span aria-hidden className={`shrink-0 grid place-items-center min-w-[22px] h-[22px] px-1 rounded-full text-[12px] font-semibold tabular-nums ${on ? 'bg-[var(--accent)] text-[var(--accent-contrast)]' : how === 'seen' ? 'bg-[var(--surface-2)]' : how === 'behind' ? 'border border-[var(--border-control)]' : 'border border-dashed border-[var(--border-control)] text-[var(--text-dim)]'}`}>{n}</span>
}
