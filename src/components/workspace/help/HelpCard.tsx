// What the "?" opens (./SideCard): an entry of the help, and the ones it leads to.

import { useState } from 'react'
import { entryOf } from '../../../lib/workspace/help/entries'
import { openWorkspace } from '../sections/MyChecklist'
import HelpBody from './HelpBody'
import SideCard from './SideCard'
import { WITH } from '../../../lib/workspace/help/with'
import { Here } from './with/Ring'
import WithButton from './with/WithButton'
import { useHelp } from './text'

export interface HelpCardProps { id: string; anchor: React.RefObject<HTMLElement>; /** `back`: the focus goes back to the "?". */ onClose: (back: boolean) => void }
const quiet = 'min-h-[44px] sm:min-h-[32px] text-[13.5px] text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'

export default function HelpCard({ id, anchor, onClose }: HelpCardProps) {
  const { h, titleOf } = useHelp(), [trail, setTrail] = useState<string[]>([id]), now = trail[trail.length - 1], entry = entryOf(now), page = entryOf(id)?.kind === 'page'
  if (!entry) return null
  const go = (path: string): void => { onClose(false); openWorkspace(path) }
  return (
    <SideCard title={titleOf(entry)} anchor={anchor} now={now} under={page} testid="help-card" onBack={trail.length > 1 ? () => setTrail(trail.slice(0, -1)) : undefined} onClose={onClose}>
      <HelpBody entry={entry} onMore={(x) => setTrail([...trail, x])} />
      {page && WITH[now] && <Here at={WITH[now].steps[0].at} />}
      {page && <div className="mt-3 empty:hidden"><WithButton id={now} onGo={() => onClose(false)} /></div>}
      {/* From a field nothing leads out of the page: what was written would be lost. */}
      {page && <p className="mt-1 flex flex-wrap gap-x-4">{now !== id && entry.to && <button type="button" className={quiet} onClick={() => go(entry.to!)}>{h('Go there')}</button>}<button type="button" className={quiet} onClick={() => go(`support?about=${now}`)}>{h('All the help')}</button></p>}
    </SideCard>
  )
}
