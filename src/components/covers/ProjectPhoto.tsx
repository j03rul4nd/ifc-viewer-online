// A job without a model has a picture too: the last photo that was taken there
// or, without any, the first page of its last plan.

import { useEffect, useMemo, useState } from 'react'
import { whenOf } from '../../lib/evidence/facts'
import { useEvidence } from '../../lib/evidence/store'
import type { Proof } from '../../lib/evidence/types'
import { usePicture } from '../workspace/sections/site/Thumb'

/** The last one, by the day that is said of it. */
const lastOf = (l: readonly Proof[], kind: Proof['kind']): Proof | null => l.filter((p) => p.kind === kind).reduce<{ p: Proof; at: string } | null>((m, p) => { const at = whenOf(p)?.value ?? ''; return !m || at > m.at ? { p, at } : m }, null)?.p ?? null

export default function ProjectPhoto({ projectId }: { projectId: string }) {
  const e = useEvidence(projectId), photo = useMemo(() => (e === 'loading' ? null : lastOf(e.proofs, 'photo')), [e]), plan = useMemo(() => (e === 'loading' || photo ? null : lastOf(e.proofs, 'document')), [e, photo])
  return photo ? <Photo id={photo.id} /> : plan && <Plan id={plan.id} name={plan.name} />
}
function Photo({ id }: { id: string }) { const url = usePicture(id, 'work'); return url ? <img src={url} alt="" data-testid="cover-photo" className="absolute inset-0 w-full h-full object-cover" /> : null }
/** A sheet is white, in both themes; its lines are what is there. */
function Plan({ id, name }: { id: string; name: string }) {
  const [url, set] = useState<string | null>(null)
  useEffect(() => { let on = true; set(null); void import('../../lib/evidence/paper').then((m) => m.paperOf(id, name, 1)).then((p) => { if (on && typeof p === 'object') set(p.url) }).catch(() => undefined); return () => { on = false } }, [id, name])
  return url ? <span className="cover-sheet absolute inset-0" data-testid="cover-plan"><img src={url} alt="" className="w-full h-full object-contain" /></span> : null
}
