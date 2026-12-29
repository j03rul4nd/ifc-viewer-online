import { loadProjects, useProjects } from '../../../lib/workspace/projects/store'
import type { Passed } from '../../../lib/workspace/pass/outbox'
import { useSharing } from '../../../lib/workspace/share/live'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
/** The second things that can be done with something, after its button. */
export const small = `shrink-0 inline-flex items-center min-h-[44px] sm:min-h-[28px] px-1 text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] hover:underline underline-offset-2 rounded-[6px] ${ring}`
/** The name of a project, also of one of the company that is not in this browser. */
export const usePlace = (): ((id: string) => string) => { const own = useProjects(), all = useSharing().list; return (id) => own.find((p) => p.id === id)?.name ?? all?.find((p) => p.id === id)?.name ?? '' }
/** The project that is open goes with a file: whoever gets it is told where it is of. */
export const whereOpen = (): Passed[] => { const id = /\/workspace\/projects\/([^/?#]+)/.exec(location.pathname)?.[1]; return id && loadProjects().some((p) => p.id === id && !p.example) ? [{ thing: { kind: 'project', project: id }, title: '' }] : [] }
