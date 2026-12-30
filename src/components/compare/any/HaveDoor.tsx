// The second door: the versions of the projects, the most alike first and that
// one ticked. Only for who has projects; the free viewer never loads this.

import { useEffect, useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { byLikeness, type About, type Near } from '../../../lib/compare/any/near'
import { lookOf } from '../../../lib/compare/any/read'
import { ofDelivery, type Version } from '../../../lib/compare/any/version'
import { latestIn, streamOf, type Delivery, type Project } from '../../../lib/workspace/projects/model'
import { keptFile, useProjects } from '../../../lib/workspace/projects/store'
import { getKnownIds, hasSnapshot } from '../../../lib/workspace/round/store'
import { chainName } from '../../workspace/sections/projects/chain-name'
import { useJ } from '../../workspace/sections/projects/strings'
import { dayOf } from './look'
import { useA } from './strings'
import VersionPicture from './VersionPicture'

const FIRST = 4, KNOWN = 16
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]'
const plain = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export default function HaveDoor({ base, bases, out, ticked, full, onToggle, onBest, onKnown, onBase }: {
  base: Version
  /** All that is on screen, when nobody has chosen one yet. */
  bases?: readonly Version[]
  /** Of them, one that has another version to be compared with, when the first one has none. */
  onBase?: (key: string) => void
  /** Already being compared. */
  out?: readonly Version[]
  ticked: readonly Version[]
  full: boolean
  onToggle: (v: Version) => void
  /** The most alike, or null when none is enough. */
  onBest: (v: Version | null) => void
  /** Which version of a project the one on screen is. */
  onKnown: (v: Version) => void
}) {
  const a = useA(), j = useJ(), all = useProjects(), [near, setNear] = useState<Near[] | null>(null), [here, setHere] = useState<Readonly<Record<string, boolean>>>({}), [show, setShow] = useState(FIRST), [find, setFind] = useState('')
  const projects = useMemo(() => all.filter((p) => !p.archived && p.deliveries.length), [all])

  useEffect(() => {
    let live = true
    void (async () => {
      const list: Array<{ p: Project; d: Delivery; v: Version }> = projects.flatMap((p) => p.deliveries.map((d) => ({ p, d, v: ofDelivery(p, d, chainName(j, p, streamOf(d))) })))
      // The one on screen may be one of these: opened from its project, or dropped again.
      const mine = base.of ? list.find((x) => x.d.id === base.of!.deliveryId) : list.find((x) => x.d.fileName === base.fileName && x.d.size === base.size)
      const lasts = projects.flatMap((p) => [...new Set(p.deliveries.map(streamOf))].flatMap((s) => latestIn(p, s) ?? [])).sort((x, y) => y.at.localeCompare(x.at)).slice(0, KNOWN)
      const [look, known] = await Promise.all([lookOf(base).catch(() => null), getKnownIds(lasts.map((d) => d.id))])
      if (!live) return
      const chain = new Map<string, ReadonlySet<string>>()
      for (const p of projects) for (const d of p.deliveries) { const ids = known.get(d.id); if (ids) chain.set(`${p.id}|${streamOf(d)}`, ids) }
      const its: Version = mine && !base.of ? { ...base, name: mine.v.name, project: mine.v.project, discipline: mine.v.discipline, at: mine.v.at, of: mine.v.of } : base
      if (its !== base) onKnown(its)
      const skip = new Set([mine?.d.id, ...(out ?? []).map((v) => v.of?.deliveryId)].filter(Boolean))
      const said = byLikeness(its, { ids: look?.skim.ids, gid: look?.gid }, list.filter((x) => !skip.has(x.d.id)).map((x) => ({ v: x.v, about: { ids: chain.get(`${x.p.id}|${streamOf(x.d)}`), gid: x.d.gid ?? null } satisfies About })))
      setNear(said)
      // The one before is what people want nine times of ten: of its own chain, the one that came right before it.
      const older = mine && said.filter((n) => n.sure && n.v.of?.projectId === mine.p.id && n.v.of.stream === streamOf(mine.d) && mine.p.deliveries.findIndex((d) => d.id === n.v.of!.deliveryId) < mine.p.deliveries.indexOf(mine.d))[0]
      const best = older || said.find((n) => n.sure) || null
      const can = best && (await usable(best.v, projects))
      if (live) onBest(can ? best.v : null)
    })()
    return () => { live = false }
  }, [projects, base, out, j]) // eslint-disable-line react-hooks/exhaustive-deps

  // Three disciplines on screen: what is asked about is the one that has come twice, not the one that was opened last.
  useEffect(() => {
    if (!bases || bases.length < 2 || !onBase) return
    const twice = (v: Version): boolean => projects.some((p) => { const d = p.deliveries.find((x) => (v.of ? x.id === v.of.deliveryId : x.fileName === v.fileName && x.size === v.size)); return !!d && p.deliveries.filter((x) => streamOf(x) === streamOf(d)).length > 1 })
    if (twice(bases[0])) return
    const other = bases.find(twice)
    if (other) onBase(other.key)
  }, [projects]) // eslint-disable-line react-hooks/exhaustive-deps

  const q = plain(find.trim()), found = useMemo(() => (near ?? []).filter(({ v }) => !q || plain([v.name, v.project, v.discipline, v.fileName].join(' ')).includes(q)), [near, q])
  // What is ticked is never hidden.
  const first = found.slice(0, show), seen = [...ticked.filter((t) => t.of && !first.some((n) => n.v.key === t.key)).flatMap((t) => (near ?? []).filter((n) => n.v.key === t.key)), ...first]
  const keys = seen.map((n) => n.v.of?.deliveryId).join()
  useEffect(() => {
    let live = true
    for (const { v } of seen) if (v.of && here[v.of.deliveryId] === undefined) void usable(v, projects).then((is) => { if (live) setHere((h) => ({ ...h, [v.of!.deliveryId]: is })) })
    return () => { live = false }
  }, [keys]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section data-testid="compare-have" aria-labelledby="compare-have-title">
      <div className="flex items-center gap-3 mb-2"><h3 id="compare-have-title" className="flex-1 text-[14px] font-medium">{a('A version you already have')}</h3>
        {(near?.length ?? 0) > 8 && <input type="search" value={find} onChange={(e) => { setFind(e.target.value); setShow(FIRST * 2) }} aria-label={a('Search')} placeholder={a('Search')} className={`w-[150px] h-[44px] sm:h-[32px] px-2.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[13px] ${ring}`} />}</div>
      {near === null ? <div aria-busy="true" className="h-[64px] rounded-[10px] bg-[var(--surface-2)]" />
        : !near.length ? <p className="text-[13px] text-[var(--text-dim)]">{projects.length ? a('This is the only version there is.') : a('There are no projects yet. Add a version in a project and you will find it here.')}</p>
          : (
            <>
              <ul className="grid gap-1.5">
                {seen.map(({ v, sure }) => {
                  const is = ticked.some((x) => x.key === v.key), no = here[v.of!.deliveryId] === false
                  return (
                    <li key={v.key}>
                      <button type="button" role="checkbox" aria-checked={is} data-testid="compare-version" disabled={no || (full && !is)} onClick={() => onToggle(v)}
                        className={`w-full flex items-center gap-3 p-1.5 pr-3 rounded-[10px] border text-left ${is ? 'border-[var(--accent)] bg-[var(--surface-2)]' : 'border-[var(--border)] enabled:hover:bg-[var(--surface-2)]'} disabled:opacity-60 ${ring}`}>
                        <VersionPicture v={v} className="w-[76px] h-[54px] shrink-0" />
                        <span className="flex-1 min-w-0">
                          <span className="block text-[14px] font-medium [overflow-wrap:anywhere]">{[v.name, v.discipline].filter(Boolean).join(' · ')}</span>
                          <span className="block text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[v.project, dayOf(v.at, a.lang), sure && a('Looks like the same work')].filter(Boolean).join(' · ')}</span>
                          {v.fileName && v.fileName !== v.name && <span className="block truncate text-[12px] text-[var(--text-dim)]" title={v.fileName}>{v.fileName}</span>}
                          {no && <span className="block text-[12.5px] text-[var(--text-dim)]">{a('Its file is not in this browser.')}</span>}
                        </span>
                        <span aria-hidden className={`shrink-0 grid place-items-center w-[20px] h-[20px] rounded-[6px] border ${is ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-contrast)]' : 'border-[var(--border-strong,var(--border))]'}`}>{is && <Check size={14} strokeWidth={2.6} />}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
              {!seen.length && <p className="text-[13px] text-[var(--text-dim)]">{a('Nothing with that name.')}</p>}
              {found.length > show && <button type="button" onClick={() => setShow((n) => n + 8)} className={`mt-1.5 min-h-[44px] sm:min-h-[32px] text-[13px] text-[var(--accent-text)] rounded ${ring}`}>{a('Show more ({{n}})', { n: found.length - show })}</button>}
            </>
          )}
    </section>
  )
}

/** Its file is here, or at least what a round read of it. */
async function usable(v: Version, projects: readonly Project[]): Promise<boolean> {
  const d = projects.find((p) => p.id === v.of?.projectId)?.deliveries.find((x) => x.id === v.of!.deliveryId)
  return !!d && (!!(await keptFile(d.fileId)) || hasSnapshot(d.id))
}
