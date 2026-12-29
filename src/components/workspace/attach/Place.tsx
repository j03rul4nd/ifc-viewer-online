// To what one or several papers are attached: a version, a piece, an issue, a
// task or a day. A room is chosen where it is seen: from its own card.

import { useState } from 'react'
import { tagOf } from '../../../lib/workspace/share/number'
import { type Spot } from '../../../lib/evidence/spots'
import type { Proof } from '../../../lib/evidence/types'
import { isOpen } from '../../../lib/workspace/issues/model'
import { useIssues } from '../../../lib/workspace/issues/store'
import { official } from '../../../lib/workspace/projects/lines'
import type { Project } from '../../../lib/workspace/projects/model'
import { loadWork } from '../../../lib/workspace/work/store'
import { trFor } from '../../../lib/workspace/round-send/strings'
import { versionName } from '../../../lib/workspace/round-send/name'
import { shortDay } from '../dates'
import { wsLocale } from '../i18n'
import { Dialog, Field, fmtInt, inputClass, Primary, Quiet } from '../ui'
import PiecePick, { type Picked } from './PiecePick'
import { useF } from './strings'
import { dayInName } from './where'

const dim = 'text-[var(--text-dim)]'

type Kind = 'version' | 'element' | 'issue' | 'task' | 'day'
export default function Place({ of, project, onClose, onPlace }: { of: readonly Proof[]; project: Project; onClose: () => void; onPlace: (s: Spot[], text: string) => Promise<void> }) {
  const p = of[0], several = of.length > 1, f = useF(), issues = (useIssues() ?? []).filter((i) => i.projectId === project.id).sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)) || b.n - a.n), versions = [...official(project)].sort((a, b) => (a.at < b.at ? 1 : -1)), [tasks] = useState(() => (loadWork() ?? []).filter((w) => w.projectId === project.id && !!w.created).sort((a, b) => Number(b.state !== 'done') - Number(a.state !== 'done') || b.n - a.n))
  const kinds: Kind[] = [...(versions.length ? ['element' as const, 'version' as const] : []), ...(issues.length ? ['issue' as const] : []), ...(tasks.length ? ['task' as const] : []), 'day'], [named] = useState(() => { const day = dayInName(p.name); return of.every((x) => dayInName(x.name) === day) ? day : '' }), [to, setTo] = useState<Kind>(named ? 'day' : kinds[0]), [id, setId] = useState(named), [busy, setBusy] = useState(false), [piece, setPiece] = useState<Picked | null>(null)
  // With several nobody chooses for the person: the first of the list is not the one they mean.
  const one = <T,>(l: readonly T[], is: (x: T) => boolean): T | undefined => l.find(is) ?? (l.length === 1 ? l[0] : undefined), tr = trFor(wsLocale())
  const d = one(versions, (x) => x.id === id), i = one(issues, (x) => x.guid === id), w = one(tasks, (x) => x.created === id), called = (x: (typeof versions)[number]): string => versionName(tr, project, x), nameOf = (x: (typeof versions)[number]): string => [called(x), x.fileName].filter(Boolean).join(' · ')
  const what: Picked | null | undefined | '' = to === 'element' ? piece : to === 'version' ? d && { spots: [{ to, id: d.id, name: called(d) }], text: nameOf(d) } : to === 'issue' ? i && { spots: [{ to, id: i.guid, name: i.title }], text: `${tagOf(i)}${i.title}` } : to === 'task' ? w && { spots: [{ to, id: w.created, name: w.title }], text: w.title } : id && { spots: [{ to, id }], text: shortDay(id) }
  return (
    <Dialog title={several ? f('Attach {{n}} documents', { n: fmtInt(of.length) }) : f('Attach {{name}}', { name: p.name })} onClose={onClose} footer={<><Quiet onClick={onClose}>{f('Cancel')}</Quiet><Primary disabled={busy || !what} onClick={() => { if (what) { setBusy(true); void onPlace(what.spots, what.text).finally(() => setBusy(false)) } }}>{several ? f('Attach them') : f('Attach it')}</Primary></>}>
      <Field label={f('To what')}><select className={inputClass} value={to} onChange={(e) => { setTo(e.target.value as typeof to); setId(e.target.value === 'day' ? named : '') }}>{kinds.map((k) => <option key={k} value={k}>{k === 'version' ? f('A version of a model') : k === 'element' ? f('A piece of the model') : k === 'issue' ? f('An issue') : k === 'task' ? f('A task') : f('A day of the job')}</option>)}</select></Field>
      {to === 'element' ? <PiecePick project={project} value={piece?.spots[0].id ?? null} onPick={setPiece} /> : <Field className="mt-3" label={to === 'version' ? f('Which version') : to === 'issue' ? f('Which issue') : to === 'task' ? f('Which task') : f('Which day')}>
        {to === 'day' ? <input type="date" className={inputClass} value={id} onChange={(e) => setId(e.target.value)} /> : <select className={inputClass} value={(to === 'version' ? d?.id : to === 'task' ? w?.created : i?.guid) ?? ''} onChange={(e) => setId(e.target.value)}>{!(to === 'version' ? d : to === 'task' ? w : i) && <option value="" disabled>{f('Choose one')}</option>}{to === 'version' ? versions.map((x) => <option key={x.id} value={x.id}>{nameOf(x)}</option>) : to === 'task' ? tasks.map((x) => <option key={x.n} value={x.created}>{`${x.n} ${x.title}`}</option>) : issues.map((x) => <option key={x.guid} value={x.guid}>{`${tagOf(x)}${x.title}`}</option>)}</select>}
      </Field>}
      {to === 'day' && named && !several && id === named && <p className={`mt-1 text-[13px] ${dim}`}>{f('The name of the file says this day.')}</p>}
    </Dialog>
  )
}
