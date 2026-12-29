// Where a file is, each place with its way to look at it.

import type { Project } from '../../../lib/workspace/projects/model'
import { openWorkspace } from '../sections/MyChecklist'
import What from '../what/What'
import type { Where } from './where'

const link = 'min-h-[44px] sm:min-h-[28px] text-left text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[4px] [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'

export default function Places({ project, at }: { project: Project; at: readonly Where[] }) {
  if (!at.length) return null
  return <ul data-testid="file-places" className="mt-0.5 m-0 p-0 list-none flex flex-wrap gap-x-4 gap-y-0.5 text-[13px]">{at.map((w) => <li key={w.key} className="min-w-0 [overflow-wrap:anywhere]">{w.delivery && w.spot ? <What of={{ kind: 'element', project, delivery: w.delivery, el: { g: w.spot.id, n: w.text, c: '' } }}>{w.text}</What> : w.to ? <button type="button" className={link} onClick={() => openWorkspace(w.to!)}>{w.text}</button> : <span className="text-[var(--text-dim)]">{w.text}</span>}</li>)}</ul>
}
