// Whatever moves by itself for more than a moment can be stopped, and started
// again: a button in its corner, always in sight.

import { Pause, Play } from 'lucide-react'
import { useC } from '../workspace/help/clip/strings'

export function Control({ on, onPress }: { on: boolean; onPress: () => void }) {
  const c = useC(), I = on ? Pause : Play
  return (
    <button type="button" data-testid="clip-control" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onPress() }} aria-label={on ? c('Pause') : c('Play')} title={on ? c('Pause') : c('Play')}
      className="absolute z-[1] right-1.5 bottom-1.5 grid place-items-center w-11 h-11 sm:w-8 sm:h-8 rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">
      <I aria-hidden size={14} />
    </button>
  )
}
