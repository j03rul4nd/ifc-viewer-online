// The first time that somebody else has something to do: no mail goes out by
// itself, and who writes a name may think that it does.

import { isOpen, ME } from '../../../lib/workspace/work/work-all'
import type { All } from '../sections/all-work/data'
import { openWorkspace } from '../sections/MyChecklist'
import Tip from './Tip'

export default function NameTip({ all }: { all: All }) {
  const example = new Set(all.projects.filter((p) => p.example).map((p) => p.id)), others = new Set(all.entries.filter((e) => isOpen(e) && !(e.projectId && example.has(e.projectId))).flatMap((e) => e.who.filter((w) => w !== ME)))
  // With more than one, whoever uses it knows it already.
  return <Tip id="a-name" when={others.size === 1} name={all.name([...others][0] ?? '')} onAct={() => openWorkspace('team')} className="mb-4" />
}
