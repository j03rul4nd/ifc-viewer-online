// Where the heap of a project is seen, and how it is brought in with a button.
// Only this comes with the page of the project: the rest, with the first heap.

import { Suspense, useEffect } from 'react'
import { isSiteOn } from '../../../../lib/evidence/flag'
import type { Project } from '../../../../lib/workspace/projects/model'
import { MenuItem } from '../../Pop'
import { page } from '../../page'
import { NAV_EVENT } from '../../ui'
import { session } from '../../sections/round/session'
import { bring } from './bring'
import { useHeap } from './state'
import { useH } from './strings'

const HeapCard = page(() => import('./HeapCard'), !isSiteOn())

export function HeapHere({ project }: { project: Project }) {
  const h = useHeap(project.id), id = project.id
  // Loaded again, or asked for from what happened lately: it can still be undone.
  useEffect(() => {
    if (!isSiteOn()) return
    const look = (): void => {
      const q = new URLSearchParams(location.search), asked = q.get('came')
      if (asked) { q.delete('came'); history.replaceState(history.state, '', `${location.pathname}${q.size ? `?${q}` : ''}`) }
      void import('./kept').then((m) => m.comeBack(id, asked)).catch(() => undefined)
    }
    look(); addEventListener(NAV_EVENT, look); return () => removeEventListener(NAV_EVENT, look)
  }, [id])
  return h && <Suspense fallback={null}><HeapCard project={project} heap={h} /></Suspense>
}

/** For the menu of a project. The menu closes with its press, so what opens the files does not live in it. */
export function HeapItem({ projectId, onPick }: { projectId: string; onPick: () => void }) {
  const { t } = useH()
  if (!isSiteOn()) return null
  const choose = (): void => {
    const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.hidden = true; i.dataset.testid = 'heap-files'
    const end = (): void => i.remove()
    i.onchange = () => { const plain = [...(i.files ?? [])]; end(); if (plain.length) bring({ plain, entries: [] }, projectId, (l) => session.take(l, { into: projectId })) }
    i.addEventListener('cancel', end); document.body.append(i); i.click(); onPick()
  }
  return <MenuItem onClick={choose}><span className="block">{t('Bring a mix of files')}</span><span className="block text-[12px] text-[var(--text-dim)] whitespace-normal">{t('A ZIP or a folder with everything mixed up is fine too: each thing goes to its place.')}</span></MenuItem>
}
