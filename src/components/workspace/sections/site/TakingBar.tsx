// How far the photos are, with the photos: who has chosen thirty sees them come
// in one by one, goes on working, and can stop it. It keeps its own count: with
// hundreds of photos on the page, drawing all of it again at each step made it stumble.

import { useEffect, useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import type { Coming, Taking } from '../../../../lib/evidence/take'
import { onStep, stopTaking } from '../../../../lib/evidence/taking'
import { fmtInt, Quiet } from '../../ui'
import { useS } from './strings'
import Thumb from './Thumb'

/** How many are drawn: two that are ready before the one that is being made, and what follows. */
const BEFORE = 3, SEEN = 24

export default function TakingBar({ projectId, first }: { projectId: string; first: Taking }) {
  const { t, many } = useS(), [at, set] = useState(first)
  useEffect(() => onStep(projectId, set), [projectId])
  const n = at.coming.length, ready = at.coming.filter((c) => c.state !== 'waiting').length, parts = at.coming.reduce((s, c) => s + (c.state === 'waiting' ? c.part : 1), 0)
  const looked = at.read + at.had + at.lost.length, reading = !at.mending && looked < at.total && !ready, of = Math.max(1, at.total - (at.mending ? 0 : at.had))
  // Knowing what they are is a tenth of the work, and the pictures the rest.
  const done = at.mending ? parts / of : 0.1 * (looked / Math.max(1, at.total)) + 0.9 * (parts / of), next = at.coming.findIndex((c) => c.state === 'waiting'), from = Math.max(0, Math.min(next < 0 ? n : next, n) - BEFORE)
  return (
    <div data-testid="site-taking" aria-live="off" className="rounded-[10px] border border-[var(--border)] p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><p className="font-medium text-[15px]">{reading ? t('Looking at when and where each one was taken: {{n}} of {{of}}', { n: fmtInt(looked), of: fmtInt(at.total) }) : at.mending ? t('Preparing photos that could not be seen: {{n}} of {{of}}', { n: fmtInt(ready), of: fmtInt(at.total) }) : t('Preparing the photos: {{n}} of {{of}}', { n: fmtInt(ready), of: fmtInt(of) })}</p>
          <p className="mt-0.5 text-[13.5px] text-[var(--text-dim)]">{t('You can go on working. Do not close this page until they are done.')}</p></div>
        <Quiet className="shrink-0 !h-[44px] sm:!h-[34px]" onClick={() => stopTaking(projectId)}>{t('Stop')}</Quiet>
      </div>
      <div role="progressbar" aria-label={many('{{n}} photo/{{n}} photos', at.total)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(100 * done)} className="mt-2.5 h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden"><div className="h-full bg-[var(--accent)] transition-[width] motion-reduce:transition-none" style={{ width: `${Math.min(100, Math.round(100 * done))}%` }} /></div>
      {n > 0 && <ul className="mt-3 flex gap-1.5 overflow-hidden" data-testid="site-coming">{at.coming.slice(from, from + SEEN).map((c) => <One key={c.id} c={c} />)}</ul>}
    </div>
  )
}

function One({ c }: { c: Coming }) {
  const { t } = useS(), bad = c.state === 'bad'
  return (
    <li data-state={c.state} title={c.name} className="relative shrink-0 w-[60px] h-[60px] rounded-[7px] overflow-hidden bg-[var(--surface-2)]">
      <span className={`block w-full h-full transition-opacity motion-reduce:transition-none ${c.state === 'waiting' ? 'opacity-55' : ''}`}><Thumb id={c.id} alt={c.name} turn={0} wait={!bad} /></span>
      {/* theme-allow-color: over a photo, that is the same in light and dark */}
      {c.state === 'waiting' && c.part > 0 && <span aria-hidden className="absolute inset-x-1.5 bottom-1.5 h-1 rounded-full bg-black/40 overflow-hidden"><span className="block h-full bg-white" style={{ width: `${Math.round(100 * c.part)}%` }} /></span>}
      {bad && <span className="absolute inset-0 grid place-items-center text-[var(--danger)] bg-[var(--surface-2)]"><TriangleAlert size={18} aria-label={t('It could not be opened')} /></span>}
    </li>
  )
}
