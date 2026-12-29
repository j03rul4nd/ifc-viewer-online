// A job without a model has a picture too: the last photo that was taken there.

import { useMemo } from 'react'
import { whenOf } from '../../lib/evidence/facts'
import { useEvidence } from '../../lib/evidence/store'
import { usePicture } from '../workspace/sections/site/Thumb'

export default function ProjectPhoto({ projectId }: { projectId: string }) {
  const e = useEvidence(projectId), last = useMemo(() => (e === 'loading' ? null : e.proofs.filter((p) => p.kind === 'photo').reduce<{ id: string; at: string } | null>((m, p) => { const at = whenOf(p)?.value ?? ''; return !m || at > m.at ? { id: p.id, at } : m }, null)), [e])
  return last && <Photo id={last.id} />
}
function Photo({ id }: { id: string }) { const url = usePicture(id, 'work'); return url ? <img src={url} alt="" data-testid="cover-photo" className="absolute inset-0 w-full h-full object-cover" /> : null }
