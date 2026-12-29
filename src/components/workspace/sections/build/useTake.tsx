// To take it away: the sequence as a video, this day as a picture, and the list of
// a week. Each of them says who says its days. The lines go in "More", and what
// happens is said beside the day: over the 3D it covered what somebody was reading.

import { useEffect, useRef, useState } from 'react'
import { Film as FilmIcon, Image, List } from 'lucide-react'
import type { Film, Filmed } from '../../../../lib/build/film'
import { hasWebCodecs } from '../../../../lib/capture/media-codec'
import { downloadFile, shareOrDownload } from '../../../../lib/share-file'
import { listOf } from '../../../../lib/workspace/build/days-list'
import { isoOf, weekOf, type Day } from '../../../../lib/workspace/build/days'
import type { Shown } from '../../../../lib/workspace/build/said'
import { countsOf, Sweep } from '../../../../lib/workspace/build/state'
import type { BuildFile } from '../../../../lib/workspace/build/types'
import { safeName } from '../../../../lib/workspace/end/names'
import { MenuItem } from '../../Pop'
import { Quiet } from '../../ui'
import { noun } from '../round/review/say'
import type { BuildViewerHandle } from './BuildViewer'
import { sayBasis, sayCount } from './basis'
import { longDay, nameOf, type Names } from './say'
import { useB } from './strings'

export interface TakeProps { f: BuildFile; shown: Shown; names: Names; first: Day; last: Day; day: Day; project: string; /** Of which models, when they are not all: it goes in all that is taken away. */ about: string; ask: BuildViewerHandle['ask']; onStart: () => void; onEnd: () => void }
/** More days than this and some are skipped: a video of ten years is not longer than one of two. */
const MOST = 900
const color = (v: string): string => getComputedStyle(document.querySelector('[data-testid="build-page"]') ?? document.body).getPropertyValue(v).trim()

export function useTake(p: TakeProps): { lines: (close: () => void) => React.ReactNode; told: React.ReactNode } {
  const w = useB(), { t, many, lang } = w, { f, shown, names, first, last, day, project } = p, [busy, setBusy] = useState<number | null>(null), [bad, setBad] = useState(''), [done, setDone] = useState(''), on = useRef(true)
  useEffect(() => { on.current = true; return () => { on.current = false } }, [])
  useEffect(() => {
    if (busy === null) return
    const hear = (e: MessageEvent): void => { const d = e.data as { source?: string; type?: string; share?: number } | null; if (e.origin === location.origin && d?.source === 'ifc-validator' && d.type === 'build-progress') setBusy(d.share ?? 0) }
    addEventListener('message', hear); return () => removeEventListener('message', hear)
  }, [busy === null]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!done) return; const id = setTimeout(() => setDone(''), 6000); return () => clearTimeout(id) }, [done])
  const title = `${safeName(project)} ${names ? safeName(longDay(day, lang, names)) : isoOf(day)}`, step = Math.max(1, Math.ceil((last - first + 1) / MOST))
  const make = async (days: Day[]): Promise<void> => {
    const s = new Sweep(shown.build.pieces), film: Film = {
      frames: days.map((d) => { s.to(d); return { day: d - first, title: longDay(d, lang, names), sub: [sayCount(w, shown, countsOf(s.states).done, shown.build.pieces.length), p.about].filter(Boolean).join(' · ') } }), project,
      look: { paper: color('--surface'), ink: color('--text'), dim: color('--text-dim'), rule: color('--border'), accent: color('--accent') }, seconds: names ? days.length * 2 : Math.max(10, Math.min(30, days.length / 7)),
    }
    setBad(''); setDone(''); setBusy(0); p.onStart()
    const r = await p.ask('build', { film }); if (!on.current) return
    setBusy(null); p.onEnd()
    if (!r.ok) { if (!/stopped|abort/i.test(r.error ?? '')) setBad(days.length > 1 ? t('The video could not be made.') : t('The picture could not be made.')); return }
    const { blob, ext } = r.data as Filmed, name = `${ext === 'png' ? title : safeName(`${project} ${t('How it gets built')}`)}.${ext}`
    if (await shareOrDownload(blob, name) !== 'cancelled') setDone(ext === 'png' ? t('The picture is made.') : t('The video is made.'))
  }
  const all = (): Day[] => { const l: Day[] = []; for (let d = first; d < last; d += step) l.push(d); l.push(last); return l }
  const list = (): void => {
    const from = names ? day : weekOf(day), x = listOf(f, shown.build, from, names ? from : from + 6, { head: [t('The piece'), t('Kind'), t('Place'), t('It begins'), t('It ends'), t('Task'), t('Who says so')], kind: (c) => noun(lang, [c], 1), name: (i) => nameOf(f, i, lang), by: sayBasis(w, shown) || t('What really happened'), names }, lang)
    setBad(''); setDone('')
    if (!x.rows) { setBad(t('Nothing begins or ends this week.')); return }
    downloadFile(new Blob([x.csv], { type: 'text/csv;charset=utf-8' }), `${safeName(project)} ${names ? safeName(longDay(day, lang, names)) : isoOf(from)}.csv`); setDone(many('The list has {{n}} piece./The list has {{n}} pieces.', x.rows))
  }
  return {
    lines: (close) => busy !== null ? null : <>
      {hasWebCodecs() && <MenuItem icon={<FilmIcon aria-hidden size={15} />} onClick={() => { close(); void make(all()) }}>{t('A video, from the first day to the last')}</MenuItem>}
      <MenuItem icon={<Image aria-hidden size={15} />} onClick={() => { close(); void make([day]) }}>{names ? t('A picture, as it is now') : t('A picture of this day')}</MenuItem>
      <MenuItem icon={<List aria-hidden size={15} />} onClick={() => { close(); list() }}>{names ? t('The list of this step') : t('The list of this week')}</MenuItem>
    </>,
    told: busy !== null ? <span role="status" className="flex items-center gap-3 text-[13px] tabular-nums">{t('Making it… {{n}} %', { n: Math.round(busy * 100) })}<Quiet onClick={() => void p.ask('build', { film: 'stop' })}>{t('Cancel')}</Quiet></span>
      : bad || done ? <span role={bad ? 'alert' : 'status'} data-testid="build-told" className={`text-[13px] ${bad ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}`}>{bad || done}</span> : null,
  }
}
