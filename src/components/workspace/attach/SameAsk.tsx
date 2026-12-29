// "Is it a new version of the one that is here?" Asked where the file is seen:
// a name only proposes, and nothing is joined until somebody says it.

import { useEffect, useState } from 'react'
import type { Facts } from '../../../lib/evidence/pdf-facts'
import { sameDocument, spotsOf } from '../../../lib/evidence/spots'
import type { Proof } from '../../../lib/evidence/types'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import { fmtBytes } from '../../../lib/workspace/cde/model'
import { cameOf } from '../../../lib/workspace/pass/came'
import { shortMoment } from '../dates'
import { Quiet } from '../ui'
import { useF } from './strings'

export type Told = { text: string; undo?: () => Promise<boolean> }
const TAP = '!h-[44px] sm:!h-[32px]'

export default function SameAsk({ projectId, every, p, act, named, picked, className = '' }: { /** The older one, chosen by whoever knows it: names say nothing here. */ picked?: Proof; projectId: string; every: readonly Proof[]; /** Asked only of the later one of the two. */ p: Proof; act: (what: Promise<Told | null>) => unknown; /** Where its name is not seen beside it. */ named?: boolean; className?: string }) {
  const f = useF(), found = picked ? { older: picked, later: p } : sameDocument(every, p), [newer, setNewer] = useState('')
  if (!found || found.later.id !== p.id) return null
  // Both have the same name: nothing says which one is newer, and the day they were kept may be the other way round. Whoever knows says it.
  const alike = !picked && found.older.name === found.later.name, turned = alike && newer === found.older.id, ask = turned ? { older: found.later, later: found.older } : found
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
  if (alike && !(newer && spots.length)) {
    const no = say('keepApart', f('They are two different documents.'))
    const pick = (x: Proof): void => {
      const o = x.id === found.later.id ? found.older : found.later; if (spotsOf(o).length) { setNewer(x.id); return }
      void act((async () => { const id = await (await import('../../../lib/evidence/attach')).joinVersions(projectId, loadPerson(), o, x); return id ? { text: f('It is said. Where the old one is, it says that there is a newer one.'), undo: async () => (await import('../../../lib/evidence/store')).unsay(projectId, id) } : null })())
    }
    return (
      <div data-testid="attached-same" className={`text-[13px] ${className}`}>
        <p className="[overflow-wrap:anywhere]">{f('Two have the same name: “{{name}}”. Is one a newer version of the other?', { name: p.name })}</p>
        <ul className="mt-1 divide-y divide-[var(--border)]">{[found.older, found.later].sort((a, b) => (whenOf(a) < whenOf(b) ? -1 : 1)).map((x) => <Which key={x.id} p={x} onPick={() => pick(x)} />)}</ul>
        <Quiet className={`mt-1 ${TAP}`} onClick={no}>{f('They are two different documents')}</Quiet>
      </div>
    )
  }
  return (
    <div data-testid="attached-same" className={`text-[13px] ${className}`}>
      <p className="[overflow-wrap:anywhere]">{named ? f('Is “{{name}}” a new version of “{{before}}”?', { name: p.name, before: ask.older.name }) : f('Is it a new version of “{{name}}”?', { name: ask.older.name })}</p>
      <p className="mt-1 flex flex-wrap gap-2">
        {spots.length > 0 && <Quiet className={TAP} onClick={replace}>{f('Yes, and put it in its places')}</Quiet>}
        <Quiet className={TAP} onClick={say('joinVersions', f('It is said. Where the old one is, it says that there is a newer one.'))}>{f('Yes, it is')}</Quiet>
        {!picked && <Quiet className={TAP} onClick={say('keepApart', f('They are two different documents.'))}>{f('No, it is another one')}</Quiet>}
      </p>
    </div>
  )
}

const whenOf = (p: Proof): string => cameOf(p.id)?.at ?? p.addedAt
/** What tells it from the other one: when it came, how much it weighs, its pages, the day it says and its first page. */
function Which({ p, onPick }: { p: Proof; onPick: () => void }) {
  const f = useF(), [is, setIs] = useState<Facts | null>(null), came = cameOf(p.id), pdf = /\.pdf$/i.test(p.name) && p.kept.original
  useEffect(() => { if (!pdf) return; let on = true; void Promise.all([import('../../../lib/evidence/store'), import('../../../lib/evidence/pdf-facts')]).then(async ([s, m]) => { const b = await s.fileOf(p.id, 'original'), x = b && await m.pdfFacts(b); if (on && x) setIs(x) }).catch(() => undefined); return () => { on = false } }, [p.id, pdf])
  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-1 py-1.5">
      {pdf && <span aria-hidden className="block h-[56px] w-[44px] shrink-0 overflow-hidden rounded-[6px] border border-[var(--border)] bg-[var(--surface-2)]">{is?.url && <img src={is.url} alt="" className="h-full w-full object-cover object-top" />}</span>}
      <span className="min-w-[150px] flex-1 text-[13px] text-[var(--text-dim)]"><span className="block text-[var(--text)]">{came ? f('It came on {{when}}', { when: shortMoment(came.at) }) : f('Kept here on {{when}}', { when: shortMoment(p.addedAt) })}</span>{[fmtBytes(p.bytes), is?.pages && f('Pages: {{n}}', { n: is.pages }), is?.made && f('made on {{day}}', { day: shortMoment(is.made) })].filter(Boolean).join(' · ')}</span>
      <Quiet className={TAP} onClick={onPick}>{f('This is the newer one')}</Quiet>
    </li>
  )
}
