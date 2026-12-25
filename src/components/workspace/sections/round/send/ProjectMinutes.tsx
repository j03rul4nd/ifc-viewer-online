// The minutes of a whole project: one paper for the client, with a picture of
// each thing that is open. The ones of one version are in ./ClientMinutes.

import { useEffect, useMemo, useState } from 'react'
import { Quiet, Skeleton, Toggle } from '../../../ui'
import { printHtml } from '../../../../delivery/download'
import { loadCompanyBrand } from '../../../../../lib/brand/company-brand'
import { openReview, runOf } from '../../../../../lib/workspace/decide/open'
import { useDecisions } from '../../../../../lib/workspace/decide/log'
import { getPictures, issuesBlocked, useIssues } from '../../../../../lib/workspace/issues/store'
import type { Issue } from '../../../../../lib/workspace/issues/model'
import { newest } from '../../../../../lib/workspace/projects/lines'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { getFindings } from '../../../../../lib/workspace/projects/store'
import { textOf } from '../../../../../lib/workspace/round-send/minutes'
import { projectBlocks, projectMinutes, type NowRead, type ProjectMinutes as Data } from '../../../../../lib/workspace/round-send/project-minutes'
import { leftToDecide } from '../asks'
import { useClashesFound } from '../clash/session'
import Failed from '../Failed'
import { paperHtml } from '../minutes'
import { useS } from './strings'

/** One after another: a round and its problems can be some megabytes. Nothing is worked out for the minutes, only what is known is read. */
async function read(project: Project, issues: readonly Issue[] | null): Promise<Data> {
  const last = newest(project), now = new Map<string, NowRead>()
  for (const d of last) {
    const o = await openReview(project.id, d.id).catch(() => null), round = o?.ok ? o.input.round : null
    now.set(d.id, { found: await getFindings(d.id).catch(() => null), round, undecided: o?.ok ? leftToDecide(o.input).left.filter((x) => !x.done).length : null })
  }
  const run = last.length > 1 ? await runOf(project, last[0].id).catch(() => null) : null, open = (issues ?? []).filter((i) => i.projectId === project.id && (i.status === 'open' || i.status === 'in_progress'))
  const ids = new Set(last.map((d) => d.id)), whole = run && run.sides.every((s) => ids.has(s.deliveryId)) ? run : null
  return projectMinutes({ project, issues, now, run: whole, pictures: await getPictures(open.flatMap((i) => i.viewpoints.map((v) => v.guid))).catch(() => ({})) })
}

export default function ProjectMinutes({ project }: { project: Project }) {
  const { s, tr, lang } = useS(), issues = useIssues(), log = useDecisions(project.id), found = useClashesFound(), blind = !!issues && issuesBlocked()
  const [data, setData] = useState<Data | null>(null), [people, setPeople] = useState(false), [said, setSaid] = useState(''), [wrong, setWrong] = useState(false), [broken, setBroken] = useState(false)
  useEffect(() => {
    if (!issues || log === 'loading') return
    let live = true
    setBroken(false)
    void read(project, blind ? null : issues).then((d) => { if (live) setData(d) }).catch(() => { if (live) setBroken(true) })
    return () => { live = false }
  }, [project, issues, blind, log, found])
  const paper = useMemo(() => {
    if (!data) return null
    const blocks = projectBlocks(data, tr, lang, { people }), own = loadCompanyBrand()
    return { html: paperHtml(blocks, project.name, { studio: own?.name ?? '', logo: own?.logo ?? null }, lang), text: textOf(blocks, lang) }
  }, [data, people, tr, lang, project.name])
  const copy = async (): Promise<void> => { if (!paper) return; try { await navigator.clipboard.writeText(paper.text); setWrong(false); setSaid(s('Copied')) } catch { setSaid(''); setWrong(true) } }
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
      {wrong && <Failed className="mb-3 text-[13px]">{s('It could not be copied. Select the text and copy it.')}</Failed>}
      {broken && <Failed className="mb-3 text-[13px]">{s('It could not be made. Close other tabs and open this page again.')}</Failed>}
      {/* A new frame for each change: a frame that loads again adds a step to the browser's way back. */}
      {/* theme-allow-color: a printed report is always on white paper */}
      {!paper ? !broken && <Skeleton rows={6} /> : <iframe key={paper.html.length + String(people)} title={s('Minutes for the client')} sandbox="" srcDoc={paper.html} className="block w-full h-[70dvh] min-h-[480px] rounded-[10px] border border-[var(--border)] bg-white" />}
    </div>
  )
}
