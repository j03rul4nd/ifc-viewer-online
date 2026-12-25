// The tools that left the menu, where somebody would look for them. Only with
// the round on, and only the ones this person may open.

import { useEffect, useState } from 'react'
import { useTx } from '../../i18n'
import type { SectionId } from '../../registry'
import { canSee, useAccess } from '../../roles'
import type { Project } from '../../../../lib/workspace/projects/model'
import { keptFile } from '../../../../lib/workspace/projects/store'
import { openWorkspace } from '../MyChecklist'
import { useRoundOn } from './on'

export interface SectionLink { id: SectionId; label: string; /** A place inside the section. */ to?: string }

export default function SectionLinks({ links, label, className = '' }: { links: readonly SectionLink[]; label: string; className?: string }) {
  const on = useRoundOn(), { can } = useAccess(), seen = links.filter((l) => canSee(l.id, can))
  if (!on || !seen.length) return null
  return (
    <nav aria-label={label} data-testid="section-links" className={`flex flex-wrap gap-x-5 ${className}`}>
      {seen.map((l) => <a key={l.id} href={`/workspace/${l.to ?? l.id}`} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); openWorkspace(l.to ?? l.id) }}
        className="inline-flex items-center min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-[32px] rounded-[5px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] underline decoration-[var(--border-strong)] underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{l.label}</a>)}
    </nav>
  )
}

/** The folder of the project in Files, where its newest file that is still there is. */
export function useFolder(project: Project): string | null {
  const on = useRoundOn(), [folder, setFolder] = useState<string | null>(null), files = on ? project.deliveries.flatMap((d) => d.fileId ?? []).join() : ''
  useEffect(() => {
    let live = true
    void (async () => { for (const id of files.split(',').filter(Boolean).reverse()) { const f = await keptFile(id); if (f) { if (live) setFolder(f.parent); return } } if (live) setFolder(null) })()
    return () => { live = false }
  }, [files])
  return folder
}

/** What a project has outside its own page: its folder in Files, and what is made from it. */
export function ProjectLinks({ project, issues }: { project: Project; /** Only when the page does not say already how many are open. */ issues: boolean }) {
  const tx = useTx(), folder = useFolder(project)
  return <SectionLinks className="-mt-3 mb-4" label={project.name} links={[
    ...(issues ? [{ id: 'issues' as const, label: tx('Issues'), to: `issues?project=${encodeURIComponent(project.id)}` }] : []),
    { id: 'files', label: tx('Files'), ...(folder ? { to: `files/${encodeURIComponent(folder)}` } : {}) },
    { id: 'scenes', label: tx('Scenes') }, { id: 'pages', label: tx('Client pages') }, { id: 'certificates', label: tx('Certificates') }, { id: 'reception', label: tx('Reception') },
  ]} />
}
