// At the top of a version: it is there only when its file says when it is built.

import { useEffect, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { buildKept, buildOf, hasDays } from '../../../../lib/workspace/build/run'
import { shownOf } from '../../../../lib/workspace/build/said'
import type { Delivery } from '../../../../lib/workspace/projects/model'
import { fileOf } from '../../../../lib/workspace/round/prepare'
import { openWorkspace } from '../MyChecklist'
import { daysPath } from '../site/path'
import { useB } from './strings'

/** A bigger one is read when somebody asks for its days, and not only to offer them. */
const BY_ITSELF = 150 * 1024 * 1024
export default function DaysLine({ projectId, d }: { projectId: string; d: Delivery }) {
  const { t } = useB(), [has, setHas] = useState('')
  useEffect(() => {
    let on = true
    void (async () => { const f = await buildKept(d.sha256) ?? (d.size <= BY_ITSELF ? await buildOf(d.sha256, () => fileOf(d)).then((g) => (g.ok ? g.f : null)) : null); if (on && f && hasDays(f) && shownOf(f, null)) setHas(d.id) })().catch(() => { /* it is not offered */ })
    return () => { on = false }
  }, [d.id, d.sha256]) // eslint-disable-line react-hooks/exhaustive-deps
  if (has !== d.id) return null
  return <button type="button" data-testid="days-line" onClick={() => openWorkspace(daysPath(projectId, d.id))} className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[28px] text-left text-[13px] text-[var(--accent-text)] hover:underline underline-offset-4 rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{t('This model has dates: see how it gets built')}<ChevronRight aria-hidden size={14} className="shrink-0" /></button>
}
