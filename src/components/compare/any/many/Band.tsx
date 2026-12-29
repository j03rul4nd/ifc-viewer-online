// How a piece goes along the versions, seen: the same band, the same piece. Where
// it breaks it changed; where there is none, it is not there. The colours are the
// ones of the 3D (lib/compare/any/many-stage.ts).

import { bandsOf, type Piece } from './look'

const LOOK: Record<Piece['tone'], string> = {
  first: 'bg-[color-mix(in_srgb,var(--text)_45%,transparent)]', new: 'bg-[var(--rc-added)]', second: 'bg-[var(--rc-reshaped)]', third: 'bg-[var(--rc-properties)]', fourth: 'bg-[var(--rc-moved)]',
  away: 'border border-dashed border-[color-mix(in_srgb,var(--text)_28%,transparent)]', left: 'border-[1.5px] border-[var(--rc-removed)]', dark: '', none: '',
}
const HATCH = { backgroundImage: 'repeating-linear-gradient(135deg, var(--text-faint) 0 2px, transparent 2px 5px)' }
/** `mark`: a letter for each version. It is for the eyes: the sentence beside it says the same. */
export default function Band({ mark, className = '' }: { mark: string; className?: string }) {
  return (
    <div aria-hidden data-mark={mark} className={`grid gap-x-[3px] items-center h-[14px] ${className}`} style={{ gridTemplateColumns: `repeat(${mark.length}, minmax(0, 1fr))` }}>
      {bandsOf(mark).map((p) => <span key={p.from} data-tone={p.tone} className={`h-[10px] rounded-[6px] ${LOOK[p.tone]}`} style={{ gridColumn: `${p.from + 1} / ${p.to + 2}`, ...(p.tone === 'dark' ? HATCH : {}) }} />)}
    </div>
  )
}
