// Which project, in a window that asks nothing else: each one with what it looks
// like, and a press is the answer. From eight on, a box to search.

import { useState } from 'react'
import type { Project } from '../../lib/workspace/projects/model'
import Cover from '../covers/Cover'
import { fold } from './search/fuzzy'
import { useR } from './sections/round/strings'
import { inputClass } from './ui'

const MANY = 8

export default function PickProject({ projects, onPick }: { projects: readonly Project[]; onPick: (p: Project) => void }) {
  const r = useR(), [q, setQ] = useState(''), found = projects.filter((p) => fold(p.name).includes(fold(q.trim())))
  return <>
    {projects.length >= MANY && <input type="search" aria-label={r('Search a project')} placeholder={r('Search a project')} className={`${inputClass} mb-2`} value={q} onChange={(e) => setQ(e.target.value)} />}
    <ul data-do="pick-project" className="m-0 p-0 list-none divide-y divide-[var(--border)] border-y border-[var(--border)]">
      {found.map((p) => (
        <li key={p.id}><button type="button" data-cover-card onClick={() => onPick(p)} className="w-full flex items-center gap-3 py-2 min-h-[60px] text-left text-[14px] font-medium hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--focus-ring)]">
          <Cover of={{ kind: 'project', project: p }} size="sm" /><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{p.name}</span><span aria-hidden className="mr-1 w-[7px] h-[7px] border-r-[1.5px] border-t-[1.5px] border-[var(--text-dim)] rotate-45" />
        </button></li>
      ))}
    </ul>
    {!found.length && <p role="status" className="py-4 text-[13px] text-[var(--text-dim)]">{r('No project is called that.')}</p>}
  </>
}
