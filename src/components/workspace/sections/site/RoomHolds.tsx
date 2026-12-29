// The room that was pressed: what there is inside of each model, by class. From
// the box kept of each element of the current versions (evidence/contents).

import { useEffect, useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { byClass, contentsOf, type HeldModel, type Holding, type Thing } from '../../../../lib/evidence/contents'
import type { LevelFloor } from '../../../../lib/evidence/levels'
import type { Place } from '../../../../lib/evidence/rooms'
import type { ModelSnapshot } from '../../../../lib/compare/types'
import { tableForExcel } from '../../../../lib/evidence/excel'
import { streamOf, type Project } from '../../../../lib/workspace/projects/model'
import { isOpen } from '../../../../lib/workspace/issues/model'
import { Quiet } from '../../ui'
import { openWorkspace } from '../MyChecklist'
import { saveBlob } from '../issues/shared'
import { listText } from '../round/clash/strings'
import { useR } from '../round/strings'
import { classText } from '../round/viewer/clash-strings'
import { chainText } from '../round/words'
import { asks } from './Fits'
import { fitsPath } from './path'
import { IssuesOf } from './SiteIssue'
import { useS } from './strings'
import type { Models } from './useModels'
import { PieceSign } from '../../signs/Sign'

const tap = '!h-[44px] sm:!h-[34px]', SHOWN = 200
/** Two levels nearer than this are one room high, and over the last one a storey is counted. */
const NEXT_M = 1.8, TALL_M = 5
const plain = (n: string): string => n.replace(/:\d{4,}$/, '')
// The ones of the page that is open: going from room to room does not open them again.
let kept: { key: string; got: Promise<Array<ModelSnapshot | null>> } = { key: '', got: Promise.resolve([]) }

export function bandOf(floor: LevelFloor, floors: readonly LevelFloor[]): [number, number] | null {
  if (floor.unknown) return null
  return [floor.z, Math.min(floor.z + TALL_M, ...floors.filter((f) => !f.unknown && f.z >= floor.z + NEXT_M).map((f) => f.z))]
}

export default function RoomHolds({ project, place, floor, floors, models, lang }: { project: Project; place: Place; floor: LevelFloor; floors: readonly LevelFloor[]; models: Models; lang: string }) {
  const { t, many } = useS(), r = useR(), [snaps, setSnaps] = useState<ReadonlyArray<ModelSnapshot | null> | null>(null), ids = models.versions.map((d) => d.id).join(), band = bandOf(floor, floors), [low, high] = band ?? [0, 0]
  useEffect(() => {
    let here = true; setSnaps(null)
    if (kept.key !== ids) kept = { key: ids, got: import('../../../../lib/workspace/round/store').then((m) => Promise.all(ids.split(',').filter(Boolean).map((id) => m.getSnapshot(id)))).catch(() => []) }
    void kept.got.then((l) => { if (here) setSnaps(l) })
    return () => { here = false }
  }, [ids])
  const held = useMemo((): Holding[] | null => {
    if (!snaps || !models.whole) return null
    return contentsOf(place.ring, low, high, models.versions.map((d, i): HeldModel => { const m = models.got.get(d.id); return { d: d.id, elements: snaps[i]?.elements ?? [], move: models.move(streamOf(d)), storeys: m && typeof m === 'object' ? m.storeys : [] } }))
  }, [snaps, models, place.ring, low, high])
  const box = (body: React.ReactNode, state: string) => <section data-testid="room-holds" data-state={state} aria-live="polite" className="mt-4 mb-5"><h3 className="text-[15.5px] font-semibold">{t('What there is inside')}</h3>{body}</section>
  const say = (text: string) => <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-dim)] max-w-[56ch]">{text}</p>
  if (!band) return box(say(t('The height of this level is not known, so it cannot be said what there is inside.')), 'unknown')
  if (!held) return box(say(t('Looking at what there is inside…')), 'reading')

  const name = (id: string): string => { const d = models.versions.find((x) => x.id === id); return d ? chainText(r, project, d) || d.fileName : '' }, names = (l: readonly string[]): string => listText(lang, l)
  const things = held.flatMap((h) => h.things), old = [...held.filter((h) => h.old).map((h) => h.d), ...models.versions.filter((_, i) => snaps && !snaps[i]).map((d) => d.id)], edge = things.filter((x) => x.edge).length, wrong = things.filter((x) => x.says)
  // One that is not in its place has here what is of another room.
  const out = models.seats.filter(asks).map((s) => s.d.id), g = new Set(things.map((x) => x.g))
  const where = (x: Thing): string => (x.pass ? t('only goes through') : x.edge ? t('on its edge') : t('inside'))
  const save = (): void => {
    const rows = [[t('Model'), t('What it is'), 'IFC', t('Name'), 'GlobalId', t('Where'), t('Level that its file says')], ...held.flatMap((h) => byClass(h.things).flatMap((c) => c.list.map((x) => [name(h.d), classText(lang, x.c, 'label'), x.c, x.n, x.g, where(x), x.says ?? ''])))]
    saveBlob(`${[place.code, place.name].filter(Boolean).join(' ').replace(/[\\/:*?"<>|]+/g, '-') || 'room'}.csv`, tableForExcel(rows, lang))
  }
  return box(<>
    {!things.length && !old.length && say(t('Apart from walls, slabs, doors and windows, nothing of these models is in here.'))}
    {held.filter((h) => h.things.length).map((h) => (
      <div key={h.d} data-testid="room-company" className="mt-3">
        <h4 className="text-[14px] font-medium">{name(h.d)}</h4>
        <ul className="mt-1 m-0 p-0 list-none">{byClass(h.things).map(({ c, pass, list }) => (
          <li key={`${c}|${pass}`} data-n={list.length}><details className="group"><summary className="min-h-[44px] sm:min-h-[30px] flex items-center gap-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden rounded-[5px] text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><ChevronRight size={14} aria-hidden className="shrink-0 text-[var(--text-dim)] group-open:rotate-90 motion-safe:transition-transform" /><PieceSign c={c} /><span className="first-letter:uppercase">{classText(lang, c, 'label')}</span><span className="tabular-nums text-[var(--text-dim)]">{list.length.toLocaleString(lang)}{pass && ` · ${many('only goes through/only go through', list.length)}`}</span></summary>
            <ul className="mb-1.5 ml-[50px] p-0 list-none text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{list.slice(0, SHOWN).map((x) => <li key={x.g}>{plain(x.n) || t('Element without a name')}{x.edge && ` · ${t('on its edge')}`}{x.says && ` · ${t('its file says {{level}}', { level: x.says })}`}</li>)}{list.length > SHOWN && <li>{t('The rest is in the list.')}</li>}</ul>
          </details></li>))}</ul>
      </div>))}
    {wrong.length > 0 && <p data-testid="room-wrong" className="mt-2 text-[13.5px] leading-relaxed max-w-[58ch]">{many('{{n}} of them is on another level according to its file: {{list}}/{{n}} of them are on another level according to their file: {{list}}', wrong.length, { list: names([...new Set(wrong.map((x) => x.says!))].slice(0, 4)) })}</p>}
    {edge > 0 && <p className="mt-2 text-[13px] text-[var(--text-dim)] max-w-[58ch]">{many('{{n}} is on its edge, and may be of the other side of the wall./{{n}} are on its edge, and may be of the other side of the wall.', edge)}</p>}
    {out.length > 0 && things.length > 0 && <div className="mt-2"><p className="text-[13.5px] max-w-[58ch]">{t('{{list}} is out of its place, or it is not known: what it has here may be of another room.', { list: names(out.map(name)) })}</p><div className="mt-2"><Quiet className={tap} onClick={() => openWorkspace(fitsPath(project.id))}>{t('See how they fit')}</Quiet></div></div>}
    {old.length > 0 && <p className="mt-2 text-[13.5px] text-[var(--text-dim)] max-w-[58ch]">{t('Not known of {{list}}: it was kept without the place of its elements.', { list: names(old.map(name)) })}</p>}
    {things.length > 0 && <><p className="mt-2 text-[12.5px] text-[var(--text-dim)]">{t('Walls, slabs, doors and windows are not counted.')}</p><div className="mt-2"><Quiet className={tap} onClick={save}>{t('Take the list to Excel')}</Quiet></div></>}
    <IssuesOf projectId={project.id} about={(i) => isOpen(i) && i.elements.some((e) => g.has(e.g))} />
  </>, things.length ? 'found' : 'nothing')
}
