// The wall that was pressed: what goes through it, by company, and whether there
// is a hole for it. It is what the last search for clashes found (round-holes);
// here nothing is worked out again.

import { useEffect, useState } from 'react'
import { newest } from '../../../../lib/workspace/projects/lines'
import type { Project } from '../../../../lib/workspace/projects/model'
import { isOpen } from '../../../../lib/workspace/issues/model'
import type { ClashRun } from '../../../../lib/workspace/round-clash/types'
import { endsOf } from '../../../../lib/workspace/round-clash/pairs'
import { ofWall, type WallRow } from '../../../../lib/workspace/round-holes/of-wall'
import { Quiet } from '../../ui'
import { openWorkspace } from '../MyChecklist'
import { useClashesFound, useLooking } from '../round/clash/session'
import { listText, useC } from '../round/clash/strings'
import { sideText, useClashT } from '../round/viewer/clash-strings'
import { IssuesOf } from './SiteIssue'
import { fitsPath } from './path'
import { useNoSearchHere } from '../../together/here-yet'
import { useS } from './strings'
import { distance } from './words'

/** A round pipe made of flat faces is a few millimetres thinner than the real one: up to the next half centimetre. */
const ROUND = 0.001
const SHOWN = 5, HOST = /^IFC(WALL|SLAB|ROOF)/i, tap = '!h-[44px] sm:!h-[34px]'
/** "Basic Wall:Interior - 123mm:564772": the number at the end is of the program that wrote it. */
const plain = (n: string): string => n.replace(/:\d{4,}$/, '')

export const isHost = (c: string): boolean => HOST.test(c)

export default function WallHoles({ project, wall, of, seats, lang }: { project: Project; /** Where its models are now, in one text. The search counts for that place and for no other. */ seats: string; wall: string; /** Version whose wall it is, when the plan knows it. */ of?: string; lang: string }) {
  const noSearch = useNoSearchHere(project.id), { t, many } = useS(), tr = useClashT(), c = useC(), [run, setRun] = useState<ClashRun | null | 'reading'>('reading'), [whole, setWhole] = useState<ReadonlySet<string>>(new Set())
  const now = newest(project), ids = now.map((d) => d.id).join(), found = useClashesFound(), looking = useLooking().has(project.id)
  useEffect(() => {
    let here = true; setRun('reading')
    if (!now.length) { setRun(null); return }
    void import('../../../../lib/workspace/decide/open').then((m) => m.runOf(project, now[0].id)).catch(() => null).then((r) => { if (here) setRun(r) })
    return () => { here = false }
  }, [project.id, ids, seats, found]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setWhole(new Set()), [wall])
  if (now.length < 2) return null

  const box = (body: React.ReactNode, state: string) => <section data-testid="wall-holes" data-state={state} aria-live="polite" className="mt-4 mb-5"><h3 className="text-[15px] font-semibold">{t('What goes through it')}</h3>{body}
    <IssuesOf projectId={project.id} about={(i) => isOpen(i) && (i.elements.some((e) => e.g === wall) || (i.clash?.pairs ?? []).some((p) => endsOf(p)?.some((e) => e.g === wall)))} /></section>
  const say = (text: string, go?: string) => <><p className="mt-1 text-[15px] leading-relaxed text-[var(--text-dim)] max-w-[56ch]">{text}</p>{go && <div className="mt-2"><Quiet className={tap} onClick={() => openWorkspace(`projects/${project.id}/round/${run && run !== 'reading' && now.some((d) => d.id === run.id) ? run.id : now[0].id}?view=clashes`)}>{go}</Quiet></div>}</>
  if (run === 'reading') return box(say(t('Looking at what goes through it…')), 'reading')
  // What it finds is shown when it ends.
  const seen = run ? [...run.sides, ...run.notChecked.map((x) => x.side)] : []
  const stale = !run || run.elsewhere || seen.length !== now.length || seen.some((s) => !now.some((d) => d.id === s.deliveryId))
  if (stale && looking) return box(say(t('Clashes are being looked for with the models where they are now. This will say it when it ends.')), 'looking')
  if (!run) return box(say(noSearch ?? t('Nobody has looked for clashes with these versions yet, so it is not known what goes through it.'), t('Look for clashes')), 'never')
  if (stale) return box(say(t('The search was made with other versions, or before a model was moved: look again to know what goes through it today.'), t('Look for clashes')), 'old')
  // A model that could not be measured, or is not of its real size: that nothing of it was found says nothing.
  const missing = run.notChecked.map(({ side, why }) => { const name = side.fileName; return why === 'no-file' ? c('The file of {{name}} is not in this browser.', { name }) : why === 'too-big' ? c('{{name}} is too big for this computer.', { name }) : why === 'units' ? c('{{name}} is not of its real size, so it was not measured: its unit of length is wrong.', { name }) : c('{{name}} could not be read.', { name }) })
  const unsaid = missing.length > 0 && <div data-testid="wall-missing" className="mt-2">{say(t('Not everything could be looked at, so something may be missing here.'))}{missing.map((x) => <p key={x} className="mt-1 text-[13px] text-[var(--text-dim)] max-w-[60ch] [overflow-wrap:anywhere]">{x}</p>)}{run.notChecked.some((x) => x.why === 'units') && !run.notChecked.some((x) => x.why !== 'units') && <div className="mt-2"><Quiet className={tap} onClick={() => openWorkspace(fitsPath(project.id))}>{t('See how they fit')}</Quiet></div>}</div>
  if (of && run.notChecked.some((x) => x.side.deliveryId === of)) return box(unsaid, 'missing')
  const v = ofWall(run, wall, of)
  if (!v) return box(say(t('The holes were not looked at in the last search. Look for clashes again to know.'), t('Look for clashes')), 'unread')

  const name = (d: number): string => sideText(run, d, tr), names = (l: readonly number[]): string => listText(lang, l.map(name)), dist = (m: number): string => distance(Math.ceil((m - ROUND) * 200) / 200, lang)
  const says = (p: WallRow): string => (p.says === 'made' ? t('It has its hole')
    : p.says === 'tight' ? t('It does not fit in its hole: it sticks out up to {{m}}', { m: dist(p.short ?? 0) })
    : p.says === 'asked' ? (p.short ? t('No hole yet, and the one that {{model}} asks for is too small: it sticks out up to {{m}}', { model: name(p.by?.d ?? p.x.d), m: dist(p.short) }) : t('No hole yet, and {{model}} asks for one', { model: name(p.by?.d ?? p.x.d) }))
    : p.says === 'unseen' ? t('It cannot be said: its faces are not flat')
    : p.door ? t('It goes through where a door or a window is') : p.way === 'ends' ? t('It ends inside, with no hole for it') : p.way === 'along' ? t('It runs along inside, with no hole for it') : t('No hole for it'))
  const colour = (p: WallRow): string => (p.says === 'made' ? (p.next ? 'var(--warn)' : 'var(--ok)') : p.says === 'unseen' || (p.says === 'none' && v.mute.includes(p.host.d)) ? 'var(--text-faint)' : p.says === 'asked' ? 'var(--warn)' : 'var(--danger)')
  const twin = (p: WallRow): string => (!p.other ? '' : p.other.says === 'made' ? t('The same wall in {{model}} has the hole', { model: name(p.other.d) }) : p.says === 'made' && p.other.says === 'none' ? t('The same wall in {{model}} does not have it', { model: name(p.other.d) }) : '')
  const fit = (v.loose.length > 0 || (!v.groups.length && v.doubt)) && <div className="mt-2"><Quiet className={tap} onClick={() => openWorkspace(fitsPath(project.id))}>{t('See how they fit')}</Quiet></div>
  const clashes = v.groups.some((g) => g.rows.some((p) => (p.says === 'none' || p.says === 'tight') && !p.skin)), skins = v.groups.some((g) => g.rows.some((p) => p.skin && p.says === 'tight'))
  return box(<>
    {!v.groups.length && !unsaid && say(v.loose.length || v.doubt ? t('Not known if the models are together, so what goes through it cannot be said yet.') : v.cut ? t('Nothing was found, but there are too many to keep them all, so it is not certain.') : t('No pipe, duct or tray of these models goes through it.'))}
    {v.groups.map(({ d, rows }) => {
      const through = rows.filter((p) => !p.way).length, lines = new Map<string, WallRow[]>()
      for (const p of rows) { const k = [[says(p), p.skin ? t('counting its insulation') : ''].filter(Boolean).join(', '), twin(p), p.next ? t('But not in the layer next to it, “{{wall}}”', { wall: plain(p.next.n) || p.next.t || t('Element without a name') }) : ''].filter(Boolean).join('. '); lines.set(k, [...(lines.get(k) ?? []), p]) }
      return (
        <div key={d} data-testid="wall-company" className="mt-3">
          <h4 className="text-[15px] font-medium">{through ? many('{{model}}: {{n}} goes through it/{{model}}: {{n}} go through it', through, { model: name(d) }) : name(d)}</h4>
          <ul className="mt-1 m-0 p-0 list-none">{[...lines].map(([k, l]) => { const id = `${d}|${k}`, some = whole.has(id) || l.length <= SHOWN + 1 ? l : l.slice(0, SHOWN); return (
            <li key={k} data-says={l[0].says} data-n={l.length} className="flex gap-2.5 py-1.5 text-[15px] leading-snug"><span aria-hidden className="mt-[6px] shrink-0 w-[8px] h-[8px] rounded-full" style={{ background: colour(l[0]) }} />
              <div className="min-w-0 [overflow-wrap:anywhere]">{k}{l.length > 1 && <span className="tabular-nums text-[var(--text-dim)]"> · {l.length.toLocaleString(lang)}</span>}
                {some.map((p, i) => <span key={`${p.x.g}|${i}`} className="block text-[13px] text-[var(--text-dim)]">{plain(p.x.n) || p.x.t || t('Element without a name')}</span>)}
                {some.length < l.length && <button type="button" onClick={() => setWhole(new Set([...whole, id]))} className="min-h-[44px] sm:min-h-[28px] text-[13px] text-[var(--accent-text)] rounded-[6px] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{many('{{n}} more/{{n}} more', l.length - some.length)}</button>}
              </div></li>) })}</ul>
        </div>)
    })}
    {v.groups.length > 0 && v.loose.length > 0 && <p className="mt-2 text-[13px] text-[var(--text-dim)]">{t('Not counted, because it is not known if they are in their place: {{list}}.', { list: names(v.loose) })}</p>}
    {fit}
    {v.mute.map((d) => <p key={d} className="mt-2 text-[13px] leading-relaxed text-[var(--text-dim)] max-w-[60ch]">{t('{{model}} has almost no holes for services drawn in any wall: “no hole” may only mean that they are not drawn.', { model: name(d) })}</p>)}
    {v.idle.length > 0 && <div data-testid="wall-idle" className="mt-3"><h4 className="text-[15px] font-medium">{many('{{n}} hole that nobody uses/{{n}} holes that nobody uses', v.idle.length)}</h4><p className="mt-0.5 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{listText(lang, v.idle.slice(0, SHOWN).map((h) => plain(h.n) || h.g))}</p></div>}
    {clashes && <div className="mt-2"><Quiet className={tap} onClick={() => openWorkspace(`projects/${project.id}/round/${run.id}?view=clashes`)}>{t('See the clashes')}</Quiet></div>}
    {skins && <p className="mt-2 text-[13px] text-[var(--text-dim)] max-w-[60ch]">{t('The list of clashes leaves out what only the insulation crosses: it is said here.')}</p>}
    {unsaid}
    {v.groups.length > 0 && <p className="mt-2 text-[13px] text-[var(--text-dim)]">{t('It only looks at the shapes: it is not a structural check, nor a fire one.')}</p>}
  </>, v.groups.length ? 'found' : 'nothing')
}
