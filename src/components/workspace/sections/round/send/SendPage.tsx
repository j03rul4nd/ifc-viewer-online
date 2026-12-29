// Sending a round: what is new gets somebody, each person gets their list and the
// client the minutes. Everything on one page, in that order.
// /workspace/projects/<project>/round/<delivery>/send

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Banner, Primary, Quiet, Skeleton } from '../../../ui'
import HelpButton from '../../../help/HelpButton'
import { saveBlob } from '../../issues/shared'
import { openWorkspace } from '../../MyChecklist'
import { useUndecided } from '../../../../../lib/workspace/decide/useUndecided'
import { isOpen } from '../../../../../lib/workspace/issues/model'
import { issuesBlocked, useIssues } from '../../../../../lib/workspace/issues/store'
import { isOption } from '../../../../../lib/workspace/projects/lines'
import { streamOf, type Delivery, type Project } from '../../../../../lib/workspace/projects/model'
import type { Round } from '../../../../../lib/workspace/round/types'
import { upToDate } from '../../../../../lib/workspace/round-clash/follow'
import { depthsOf } from '../../../../../lib/workspace/decide/worst'
import { takenBy, useCopies } from '../../../../../lib/workspace/round-send/copied'
import { gather } from '../../../../../lib/workspace/round-send/gather'
import { versionName } from '../../../../../lib/workspace/round-send/name'
import { partNames, partsBcf } from '../../../../../lib/workspace/round-send/parts'
import { parcels as parcelsOf } from '../../../../../lib/workspace/round-send/send'
import { useClashRun } from '../clash/session'
import { reviewPath } from '../review/place'
import { newest, roundPath, sortProposals } from '../view'
import Assign from './Assign'
import ClientMinutes, { type Paper } from './ClientMinutes'
import People from './People'
import { teller } from './out'
import { pasteAnswer } from './paste'
import Failed from '../Failed'
import { useS } from './strings'
import { personAsked } from './message-path'
import { personKey } from '../../../../../lib/workspace/round-send/send'
import { page } from '../../../page'

const Went = page(() => import('../../issues/Went'))

export default function SendPage({ round, project, d }: { round: Round; project: Project; d: Delivery }) {
  const { s, tr, lang } = useS(), issues = useIssues(), h = useRef<HTMLHeadingElement>(null), paper = useRef<(() => Paper) | null>(null)
  const [out, setOut] = useState<ReadonlySet<string>>(new Set()), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(false), [missing, setMissing] = useState<string[]>([]), [left, setLeft] = useState<number | null>(null)
  useEffect(() => { h.current?.focus({ preventScroll: true }); h.current?.scrollIntoView({ block: 'nearest' }) }, [])
  const copies = useCopies()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `copies`: read again when one is taken
  const { run, placed } = useClashRun(project, d.id), list = useMemo(() => (issues ? parcelsOf({ project, round, issues, depths: depthsOf(issues, placed ? null : run), taken: (who) => takenBy(project.deliveries.map((x) => x.id), who) }) : []), [issues, project, round, run, placed, copies]), open = useUndecided({ project, delivery: d, round, issues })
  // From an issue, the message of its person and nothing else: what is left to decide of the models is not what was pressed.
  const [asked, setAsked] = useState(personAsked); useEffect(() => { const look = (): void => setAsked(personAsked()); addEventListener('workspace:navigate', look); return () => removeEventListener('workspace:navigate', look) }, [])
  const alone = asked ? list.find((p) => p.who && personKey(p.who) === asked) : undefined, name = alone ? s('Message for {{who}}', { who: alone.who }) : s('Send {{label}}', { label: versionName(tr, project, d) })
  // Read as none, it would be said that nobody has anything open.
  const blind = !!issues && issuesBlocked()
  const back = (): void => openWorkspace(roundPath(project.id, d.id)), waiting = sortProposals(upToDate(round, project, placed).proposals).fixed.filter((x) => !issues || issues.some((i) => i.guid === x.guid && isOpen(i))).length, old = !newest(project).some((x) => x.id === d.id)
  const base = partNames([{ who: s('Minutes'), issues: [], fresh: 0, back: 0, waiting: 0 }], { project, delivery: d, nobody: '', tr })[0].replace(/\.bcfzip$/, '')

  const all = async (): Promise<void> => {
    setBusy(true); setWrong(false); setMissing([])
    try {
      const [{ strToU8, zipSync }, parts] = await Promise.all([import('fflate'), gather(project, list.flatMap((p) => p.issues), round).then((known) => partsBcf(list, { project, delivery: d, nobody: s('Without a person'), tr, round, tell: teller(project, known, tr, lang) }))])
      // The minutes read what was accepted: a moment, when the page has just opened.
      for (let k = 0; !paper.current && k < 100; k++) await new Promise((r) => setTimeout(r, 100))
      const made = paper.current?.()
      if (!made) throw new Error('no minutes')
      const files: Record<string, Uint8Array> = { [`${base}.html`]: strToU8(made.html), [`${base}.txt`]: strToU8(made.text) }
      for (const p of parts) files[p.name] = new Uint8Array(await p.blob.arrayBuffer())
      saveBlob(`${base.slice(0, base.lastIndexOf('_'))}.zip`, new Blob([zipSync(files) as BlobPart], { type: 'application/zip' }))
      setMissing([...new Set(parts.flatMap((p) => p.missing))])
    } catch { setWrong(true) }
    setBusy(false)
  }
  // One button in colour: the message when there is somebody to write to, and if not, the review.
  const Review = list.some((p) => p.who) ? Quiet : Primary
  return (
    <div data-testid="round-send">
      <button type="button" onClick={back} className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[32px] mb-2 text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ChevronLeft aria-hidden size={15} />{s('Back to the version')}</button>
      <div className="mb-5 flex flex-col sm:flex-row sm:items-end gap-3">
        <div className="flex-1 min-w-0"><div className="flex items-center gap-1.5"><h1 ref={h} tabIndex={-1} className="text-[22px] font-semibold tracking-[-0.015em] outline-none [overflow-wrap:anywhere]">{name}</h1><HelpButton id="send" name={name} /></div><p className="mt-1 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{project.name}</p></div>
        <div className="flex flex-wrap gap-2">{alone && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => { setAsked(''); history.replaceState(history.state, '', location.pathname) }}>{s('Everybody’s messages')}</Quiet>}<Quiet className="!h-[44px] sm:!h-[34px]" onClick={pasteAnswer}>{s('Paste an answer')}</Quiet></div>
      </div>
      {old && <Banner tone="info" title={isOption(streamOf(d)) ? s('This is an option. Problems and messages are handed out from the current version.') : s('There is a newer version of this model. Problems and messages are handed out from it.')} />}
      {!issues || open === 'loading' ? <Skeleton rows={4} /> : (
        <div>
          {blind && !old && <div className="min-w-0 max-w-[720px]"><Banner tone="warn" title={s('The issues cannot be read in this browser')}>{s('Who has something open cannot be known, so there are no messages. A private window or its privacy settings may be the reason.')}</Banner></div>}
          {!old && !blind && <div className="min-w-0 max-w-[720px]">
            {/* The review is where things are decided; handing out the problems by hand is the short way, and waits behind it. */}
            {alone ? null : left === null ? <Skeleton rows={1} /> : left > 0 && <section data-testid="send-left" className="mb-6 flex flex-col sm:flex-row sm:items-center gap-x-4 gap-y-3">
              <p className="flex-1 min-w-0 text-[14px]">{left === 1 ? tr('1 thing of the models is still to be decided.') : tr('{{n}} things of the models are still to be decided.', { n: left })}{waiting > 0 && <span className="block text-[13px] text-[var(--text-dim)]">{waiting === 1 ? s('1 issue looks fixed and nobody has decided. It goes in the lists as open.') : s('{{n}} issues look fixed and nobody has decided. They go in the lists as open.', { n: waiting })}</span>}</p>
              <Review className="shrink-0 !h-[44px] sm:!h-[34px]" onClick={() => openWorkspace(reviewPath(project.id, d.id))}>{s('Go on with the review')}</Review>
            </section>}
            {!alone && left !== null && <Assign project={project} d={d} open={open} issues={issues} out={out} onOut={setOut} main={!left && !list.some((p) => p.who)} fold={!!left} onMade={() => document.getElementById('send-people')?.focus({ preventScroll: true })} />}
            <People project={project} d={d} round={round} parcels={list} issues={issues} {...(alone ? { only: asked } : {})} />
          </div>}
          <div hidden={!!alone} className="min-w-0 max-w-[820px]"><ClientMinutes open={old} more={list.length > 0 && <Quiet className="max-w-full !whitespace-normal !h-auto min-h-[44px] sm:min-h-[34px] py-1.5" disabled={busy} onClick={() => void all()}>{s('Download the minutes and the BCF of each one')}</Quiet>} onLeft={setLeft} project={project} d={d} round={round} issues={blind ? null : issues} onPaper={(make) => { paper.current = make }} />{missing.length > 0 && <Suspense fallback={null}><Went className="mt-3" missing={missing} /></Suspense>}{wrong && <Failed className="mt-3 text-[13.5px]">{s('The file could not be made.')}</Failed>}</div>
        </div>
      )}
    </div>
  )
}
