// "Is it a new version of the one that is here?" Asked where the file is seen:
// a name only proposes, and nothing is joined until somebody says it.

import { sameDocument, spotsOf } from '../../../lib/evidence/spots'
import type { Proof } from '../../../lib/evidence/types'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import { Quiet } from '../ui'
import { useF } from './strings'

export type Told = { text: string; undo?: () => Promise<boolean> }
const TAP = '!h-[44px] sm:!h-[32px]'

export default function SameAsk({ projectId, every, p, act, named, className = '' }: { projectId: string; every: readonly Proof[]; /** Asked only of the later one of the two. */ p: Proof; act: (what: Promise<Told | null>) => unknown; /** Where its name is not seen beside it. */ named?: boolean; className?: string }) {
  const f = useF(), ask = sameDocument(every, p); if (!ask || ask.later.id !== p.id) return null
  const say = (how: 'joinVersions' | 'keepApart', text: string) => () => void act((async () => {
    const id = await (await import('../../../lib/evidence/attach'))[how](projectId, loadPerson(), ask.older, ask.later)
    return id ? { text, undo: async () => (await import('../../../lib/evidence/store')).unsay(projectId, id) } : null
  })())
  // Attached to something: said once, the new one takes its place there. All of it or nothing, and one undo.
  const spots = spotsOf(ask.older), replace = () => void act((async () => {
    const m = await import('../../../lib/evidence/attach'), s = await import('../../../lib/evidence/store'), off: string[] = []
    const id = await m.joinVersions(projectId, loadPerson(), ask.older, ask.later); if (!id) return null
    const on = await m.linkToAll(projectId, loadPerson(), ask.later.id, spots)
    const undo = async (): Promise<boolean> => { let ok = true; for (const at of off) ok = (await s.putBack(projectId, ask.older.id, at)) && ok; if (on) ok = (await s.unsay(projectId, on)) && ok; return (await s.unsay(projectId, id)) && ok }
    if (on === null) { await undo(); return null }
    for (const x of spots) { const at = await m.takeOff(projectId, ask.older.id, x); if (!at) { await undo(); return null } off.push(at) }
    return { text: f('{{name}} is now where the old one was. The old one stays in the documents.', { name: ask.later.name }), undo }
  })())
  return (
    <div data-testid="attached-same" className={`text-[13px] ${className}`}>
      <p className="[overflow-wrap:anywhere]">{named ? f('Is “{{name}}” a new version of “{{before}}”?', { name: p.name, before: ask.older.name }) : f('Is it a new version of “{{name}}”?', { name: ask.older.name })}</p>
      <p className="mt-1 flex flex-wrap gap-2">
        {spots.length > 0 && <Quiet className={TAP} onClick={replace}>{f('Yes, and put it in its places')}</Quiet>}
        <Quiet className={TAP} onClick={say('joinVersions', f('It is said. Where the old one is, it says that there is a newer one.'))}>{f('Yes, it is')}</Quiet>
        <Quiet className={TAP} onClick={say('keepApart', f('They are two different documents.'))}>{f('No, it is another one')}</Quiet>
      </p>
    </div>
  )
}
