// "What is this?" and "Its story", over the 3D of the comparison: of the one
// element that is being looked at there.

import type { Pointed } from '../../../../../lib/compare/any/stage'
import { useProjects } from '../../../../../lib/workspace/projects/store'
import StoryLink from './StoryLink'

export default function StoryOf({ projectId, before, now, at }: { projectId: string; before: string; now: string; at: Pointed }) {
  const p = useProjects().find((x) => x.id === projectId), of = (id: string) => p?.deliveries.find((d) => d.id === id)
  if (!p || (at.now.length || at.before.length) !== 1) return null
  return <div className="absolute left-3 top-3 text-[13px] max-w-[calc(100%-24px)] px-3 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] shadow-lg [&>div]:mt-0"><StoryLink project={p} look={{ key: '', now: [...at.now], before: [...at.before], side: 'after' }} now={of(now)} before={of(before)} /></div>
}
