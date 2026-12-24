// How far the photos are. It keeps its own count: with hundreds of photos on
// the page, drawing all of it again at each step made it stumble.

import { useEffect, useState } from 'react'
import type { Taking } from '../../../../lib/evidence/take'
import { fmtInt } from '../../ui'
import { useS } from './strings'

export default function TakingBar({ first, tell }: { first: Taking; tell: React.MutableRefObject<((t: Taking) => void) | null> }) {
  const { t } = useS(), [at, set] = useState(first)
  useEffect(() => { tell.current = set; return () => { tell.current = null } }, [tell])
  return (
    <div data-testid="site-taking" className="rounded-[10px] border border-[var(--border)] p-3.5"><p>{at.pictures ? t('Keeping the pictures: {{n}} of {{of}}. You can go on meanwhile, without closing this page.', { n: fmtInt(at.pictures), of: fmtInt(at.total) }) : t('Reading when and where each one was taken: {{n}} of {{of}}', { n: fmtInt(at.read + at.had), of: fmtInt(at.total) })}</p>
      <div className="mt-2 h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden"><div className="h-full bg-[var(--accent)] transition-[width] motion-reduce:transition-none" style={{ width: `${Math.round((100 * (at.read + at.had + at.pictures)) / Math.max(1, at.total * 2))}%` }} /></div>
    </div>
  )
}
