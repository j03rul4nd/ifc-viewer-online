// The minutes of a whole project: one paper for the client, with a picture of
// each thing that is open. The ones of one version are in ./ClientMinutes.

import { Suspense, useEffect, useMemo, useState } from 'react'
import { Quiet, Skeleton, Toggle } from '../../../ui'
import { printHtml } from '../../../../delivery/download'
import { loadCompanyBrand } from '../../../../../lib/brand/company-brand'
import { openReview, runOf } from '../../../../../lib/workspace/decide/open'
import { useDecisions } from '../../../../../lib/workspace/decide/log'
import { getPictures, issuesBlocked, useIssues } from '../../../../../lib/workspace/issues/store'
import type { Issue } from '../../../../../lib/workspace/issues/model'
import { newest } from '../../../../../lib/workspace/projects/lines'
import type { ClashRun } from '../../../../../lib/workspace/round-clash/types'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { getFindings } from '../../../../../lib/workspace/projects/store'
import { textOf } from '../../../../../lib/workspace/round-send/minutes'
import { projectBlocks, projectMinutes, type NowRead, type ProjectMinutes as Data } from '../../../../../lib/workspace/round-send/project-minutes'
import { leftToDecide } from '../asks'
import { acceptedPairs } from '../review/accepted'
import { useClashesFound } from '../clash/session'
import Failed from '../Failed'
import { page } from '../../../page'
import { pictureScene } from '../viewer/picture-scene'
import { paperHtml } from '../minutes'
import { useS } from './strings'

const Pictures = page(() => import('../viewer/Pictures'))

/** One after another: a round and its problems can be some megabytes. Nothing is worked out for the minutes, only what is known is read. */
async function read(project: Project, issues: readonly Issue[] | null): Promise<{ data: Data; run: ClashRun | null }> {
  const last = newest(project), now = new Map<string, NowRead>()
  for (const d of last) {
    const o = await openReview(project.id, d.id).catch(() => null), round = o?.ok ? o.input.round : null
    now.set(d.id, { found: await getFindings(d.id).catch(() => null), round, undecided: o?.ok ? leftToDecide(o.input).left.flatMap((x) => (x.done ? [] : [x.about === 'cause' ? x.id : `${d.id}|${x.id}`])) : null, ...(o?.ok ? { accepted: acceptedPairs(o.input) } : {}) })
  }
  const run = last.length > 1 ? await runOf(project, last[0].id).catch(() => null) : null, open = (issues ?? []).filter((i) => i.projectId === project.id && (i.status === 'open' || i.status === 'in_progress'))
  const ids = new Set(last.map((d) => d.id)), whole = run && run.sides.every((s) => ids.has(s.deliveryId)) ? run : null
  return { data: projectMinutes({ project, issues, now, run: whole, pictures: await getPictures(open.flatMap((i) => i.viewpoints.map((v) => v.guid))).catch(() => ({})) }), run: whole }
}

export default function ProjectMinutes({ project }: { project: Project }) {
  const { s, tr, lang } = useS(), issues = useIssues(), log = useDecisions(project.id), found = useClashesFound(), blind = !!issues && issuesBlocked()
  const [got, setGot] = useState<{ data: Data; run: ClashRun | null } | null>(null), data = got?.data ?? null, [tried, setTried] = useState<ReadonlySet<string>>(new Set()), [making, setMaking] = useState<Issue[] | null>(null), [at, setAt] = useState<{ n: number; of: number } | null>(null), [people, setPeople] = useState(false), [said, setSaid] = useState(''), [wrong, setWrong] = useState(false), [broken, setBroken] = useState(false)
  useEffect(() => {
    // While its pictures are being made the paper waits: it is made once, with all of them.
    if (!issues || log === 'loading' || making) return
    let live = true
    setBroken(false)
    void read(project, blind ? null : issues).then((d) => { if (live) setGot(d) }).catch(() => { if (live) setBroken(true) })
    return () => { live = false }
  }, [project, issues, blind, log, found, making])
  const paper = useMemo(() => {
    if (!data) return null
    const blocks = projectBlocks(data, tr, lang, { people }), own = loadCompanyBrand()
    return { html: paperHtml(blocks, project.name, { studio: own?.name ?? '', logo: own?.logo ?? null }, lang), text: textOf(blocks, lang) }
  }, [data, people, tr, lang, project.name])
  const copy = async (): Promise<void> => { if (!paper) return; try { await navigator.clipboard.writeText(paper.text); setWrong(false); setSaid(s('Copied')) } catch { setSaid(''); setWrong(true) } }
  const bare = got && !blind ? (issues ?? []).filter((i) => i.projectId === project.id && (i.status === 'open' || i.status === 'in_progress') && !i.viewpoints.length && pictureScene(i, got.run)) : [], rest = bare.filter((i) => !tried.has(i.guid)), none = bare.length - rest.length
  const tap = '!h-[44px] sm:!h-[34px]'
  return (
    <div data-testid="project-minutes" className="max-w-[820px]">
      <p className="mb-2 max-w-[64ch] text-[14px] leading-relaxed text-[var(--text-dim)]">{s('All the models of the project in one paper: what is open, with its picture, and what was closed since the last time.')}</p>
      <label className="flex items-center gap-3 py-[11px] sm:py-2 cursor-pointer"><Toggle checked={people} onChange={(v) => { setPeople(v); setSaid('') }} label={s('Include people’s names')} /><span aria-hidden className="text-[13.5px]">{s('Include people’s names')}</span></label>
      <div className="mt-2 mb-3 flex flex-wrap items-center gap-2">
        <Quiet className={tap} disabled={!paper} onClick={() => paper && printHtml(paper.html)}>{s('Print or save as PDF')}</Quiet>
        <Quiet className={tap} disabled={!paper} onClick={() => void copy()}>{s('Copy text')}</Quiet>
        <span role="status" className="text-[13px] text-[var(--text-dim)]">{said}</span>
      </div>
      {(making || rest.length > 0) && <div data-testid="minutes-bare" className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[14px]"><p role="status">{making ? s('Making the pictures: {{n}} of {{of}}', { n: at?.n ?? 1, of: at?.of ?? making.length }) : rest.length === 1 ? s('1 open issue goes without a picture.') : s('{{n}} open issues go without a picture.', { n: rest.length })}</p>{!making && <Quiet className={tap} onClick={() => setMaking(rest)}>{s('Make them')}</Quiet>}</div>}
      {making && <Suspense fallback={null}><Pictures project={project} run={got?.run ?? null} issues={making} onAt={(n, of) => setAt({ n, of })} onEnd={() => { setTried(new Set([...tried, ...making.map((i) => i.guid)])); setMaking(null); setAt(null) }} /></Suspense>}
      {!making && none > 0 && <p role="status" data-testid="minutes-no-shape" className="mb-3 text-[13.5px] text-[var(--text-dim)]">{none === 1 ? s('One open issue has no picture: what it is about could not be drawn in 3D.') : s('{{n}} open issues have no picture: what they are about could not be drawn in 3D.', { n: none })}</p>}
      {wrong && <Failed className="mb-3 text-[13px]">{s('It could not be copied. Select the text and copy it.')}</Failed>}
      {broken && <Failed className="mb-3 text-[13px]">{s('It could not be made. Close other tabs and open this page again.')}</Failed>}
      {/* A new frame for each change: a frame that loads again adds a step to the browser's way back. */}
      {/* theme-allow-color: a printed report is always on white paper */}
      {!paper ? !broken && <Skeleton rows={6} /> : <iframe key={paper.html.length + String(people)} title={s('Minutes for the client')} sandbox="" srcDoc={paper.html} className="block w-full h-[70dvh] min-h-[480px] rounded-[10px] border border-[var(--border)] bg-white" />}
    </div>
  )
}
