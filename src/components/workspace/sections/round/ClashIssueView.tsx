// The issues made from clashes, one after another in 3D. Its two elements are in
// two models: with one alone, as ../issues/IssueView opens it, nobody sees what
// crosses what. Same bar as that one, and the 3D of the review.

import { useMemo, useState } from 'react'
import { tagOf } from '../../../../lib/workspace/share/number'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { Issue } from '../../../../lib/workspace/issues/model'
import { useSigns } from '../../../../lib/evidence/useSigns'
import { officialStreams } from '../../../../lib/workspace/projects/lines'
import { latestIn, type Project } from '../../../../lib/workspace/projects/model'
import { endsOf } from '../../../../lib/workspace/round-clash/pairs'
import { Modal } from '../../../Modal'
import StatusSelect from '../issues/StatusSelect'
import { useJ } from '../projects/strings'
import { useTeamTx } from '../team/i18n'
import { chainText } from './words'
import { useFiles } from './review/files'
import { useR } from './strings'
import { CLASH_COLORS } from './viewer/colors'
import { inOrder } from './viewer/ends'
import ReviewViewer, { type ReviewScene, type ScenePart } from './viewer/ReviewViewer'

const iconBtn = 'w-11 h-11 sm:w-8 sm:h-8 shrink-0 grid place-items-center rounded-[7px] hover:bg-[var(--surface-2)] disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

/** The first of its clashes, whole, and the other elements of it, in the last version of each discipline: with the colours of its picture, and as close as it while the two models are the ones it was made with. */
export function sceneOfIssue(i: Issue, p: Project): ReviewScene | null {
  const all = (i.clash?.pairs ?? []).slice(0, 400).flatMap((x) => { const e = endsOf(x); return e && e[0].g && e[1].g ? [e] : [] })
  if (!all.length) return null
  const first = all[0] = inOrder(all[0], null, i.elements), v = i.clash?.versions, same = !!v && first.every((e) => !!v[e.stream] && v[e.stream] === latestIn(p, e.stream)?.id)
  const parts = first.map(({ stream, g }, k): ScenePart | null => {
    const d = latestIn(p, stream)?.id, more = [...new Set(all.slice(1).flatMap((e) => e.filter((x) => x.stream === stream && !first.some((y) => y.g === x.g)).map((x) => x.g)))]
    // Of one discipline alone, the rest go once.
    return d ? { d, ids: [g], color: CLASH_COLORS[k], ...(more.length && !(k && first[0].stream === stream) ? { more } : {}) } : null
  })
  return parts[0] && parts[1] ? { key: i.guid, parts: parts as ScenePart[], show: [...new Set((parts as ScenePart[]).map((x) => x.d))], ...(same && i.clash?.at ? { at: i.clash.at } : {}) } : null
}

export default function ClashIssueView({ issues, start, project, me, onClose }: { issues: readonly Issue[]; start: string; project: Project; me: string; onClose: (guid: string) => void }) {
  const tt = useTeamTx(), j = useJ(), r = useR(), [guid, setGuid] = useState(start), at = issues.findIndex((i) => i.guid === guid), i = issues[at]
  const scene = useMemo(() => (i ? sceneOfIssue(i, project) : null), [i, project]), coming = useMemo(() => (issues[at + 1] ? sceneOfIssue(issues[at + 1], project) : null), [issues, at, project])
  const ids = useMemo(() => [...new Set([...(scene?.parts ?? []), ...(coming?.parts ?? [])].map((x) => x.d))].sort(), [scene, coming]), files = useFiles(project, ids)
  const name = (id: string): string => { const d = project.deliveries.find((x) => x.id === id); return d ? [chainText(r, project, d), d.label].filter(Boolean).join(' ') : '' }
  const signs = useSigns(project, useMemo(() => officialStreams(project).flatMap((s) => latestIn(project, s) ?? []), [project]))
  if (!i) return null
  return (
    <Modal open bare size="full" title={`${tagOf(i, ' · ')}${i.title}`} onClose={() => onClose(guid)} className="!bg-[var(--bg)]">
    <div className="h-full flex flex-col text-[var(--text)]" data-testid="clash-issue-view">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-3 sm:px-4 py-2 border-b border-[var(--border)]">
        <div className="flex items-center gap-1 min-w-0 flex-1 basis-[260px]">
          {issues.length > 1 && <>
            <button type="button" className={iconBtn} disabled={at <= 0} onClick={() => setGuid(issues[at - 1].guid)} aria-label={j('Previous issue')}><ChevronLeft size={17} aria-hidden /></button>
            <button type="button" className={iconBtn} disabled={at >= issues.length - 1} onClick={() => setGuid(issues[at + 1].guid)} aria-label={j('Next issue')}><ChevronRight size={17} aria-hidden /></button>
            <span className="mx-1 text-[12.5px] tabular-nums text-[var(--text-dim)] whitespace-nowrap">{at + 1} / {issues.length}</span></>}
          <span className="ml-1 min-w-0 text-[14px] font-medium [overflow-wrap:anywhere]">{tagOf(i, ' · ')}{i.title}</span>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <StatusSelect issue={i} me={me} label={tt('Status')} className="!w-auto" />
          <button type="button" autoFocus className={`${iconBtn} ml-auto`} onClick={() => onClose(guid)} aria-label={tt('Close')}><X size={17} aria-hidden /></button>
        </div>
        {scene && <ul className="basis-full flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-[var(--text-dim)]">{scene.parts.map((x, k) => <li key={k} className="flex items-center gap-2 min-w-0 [overflow-wrap:anywhere]"><span aria-hidden className={`shrink-0 w-3 h-3 border border-[var(--border-control)] ${k ? 'rounded-full' : 'rounded-[2px]'}`} style={{ background: x.color }} />{[i.elements.find((e) => e.g === x.ids[0])?.n, name(x.d)].filter(Boolean).join(' · ')}</li>)}</ul>}
      </div>
      <div className="flex-1 min-h-0 flex p-3">{signs && <ReviewViewer className="flex-1" scene={scene} next={coming} files={files} name={name} signs={signs} />}</div>
    </div>
    </Modal>
  )
}
