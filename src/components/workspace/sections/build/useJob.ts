// The models of the job on this page: which ones are seen, which ones go with the
// days, and what each of them says of its days. They are read one after another,
// and the page is of use with the first one.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { placesOf, usePlaces, type Row } from '../../../../lib/evidence/rows'
import type { Placing, FitSay } from '../../../../lib/evidence/fit'
import { positionsOf } from '../../../../lib/evidence/positions'
import { seatsNow } from '../../../../lib/evidence/seats'
import { thatFit, togetherLimit } from '../../../../lib/evidence/together'
import { canMove, type One } from '../../../../lib/workspace/build/join'
import { buildKept, buildOf, hasDays, type Got } from '../../../../lib/workspace/build/run'
import { saidOf, shownOf, type DaysSaid, type Shown } from '../../../../lib/workspace/build/said'
import { waysOf, type Way } from '../../../../lib/workspace/build/ways'
import type { ModelOf } from '../../../../lib/workspace/groups/groups'
import { newest, partName, tradeOf } from '../../../../lib/workspace/projects/lines'
import { streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { fileOf } from '../../../../lib/workspace/round/prepare'
import { chainDiscipline } from '../../../../lib/workspace/round/intake'
import { useR } from '../round/strings'
import { chainText, disciplineText } from '../round/words'
import { keep, readKept } from './seen'

/** `off`: it was not asked for yet. `ask`: it has several schedules, and nobody said which one. */
export type Step = 'off' | 'reading' | 'ready' | 'gone' | 'broken'
export interface ModelRow extends ModelOf { d: Delivery; step: Step; share: number; got?: Extract<Got, { ok: true }>['f']; shown: Shown | 'ask' | null | undefined; said: Partial<DaysSaid> | null; ways: Way[] }
export interface UseJob {
  rows: ModelRow[]; /** Of the project: what was said of it. Null: still being asked for. */ said: readonly Row[] | null
  /** In the order they came: the 3D takes them so, and a place in it does not change. */ ones: One[]
  /** Another one when a model that was drawn is not of the project any more: the 3D begins again. */ epoch: string
  seen: ReadonlySet<string>; still: ReadonlySet<string>
  see: (streams: ReadonlySet<string>) => void; stand: (stream: string, still: boolean) => void; look: (stream: string, way: string) => void
}
const asked = (k: string): string => new URLSearchParams(location.search).get(k) ?? ''
const list = (s: string): string[] => s.split(',').map((x) => x.trim()).filter(Boolean)
/** On a phone a browser has less memory than it says. */
const limit = (): number => (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 90 * 1024 * 1024 : togetherLimit((navigator as { deviceMemory?: number }).deviceMemory))

export function useJob(project: Project): UseJob {
  const r = useR(), places = usePlaces(project.id), said = places === 'loading' ? null : places.rows
  // A version that is not the last one is seen too, when a link asks for it: in the place of the last one of its discipline.
  const [only] = useState(() => project.deliveries.find((x) => x.id === asked('d')) ?? null), versions = useMemo(() => { const l = newest(project); if (!only || l.some((x) => x.id === only.id) || !project.deliveries.some((x) => x.id === only.id)) return l; const s = streamOf(only); return l.some((x) => streamOf(x) === s) ? l.map((x) => (streamOf(x) === s ? only : x)) : [...l, only] }, [project, only])
  const has = useMemo(() => new Set(versions.map(streamOf)), [versions])
  // What a link asks for, else what this person left, else all that this device can hold.
  const [picked, setPicked] = useState<{ seen: string[] | null; still: string[] }>(() => { const k = readKept(project.id), link = asked('see'); return only && !link ? { seen: [streamOf(only)], still: [] } : { seen: link ? list(link) : k.seen ?? null, still: asked('still') ? list(asked('still')) : k.still ?? [] } })
  const seen = useMemo(() => { const l = picked.seen?.filter((s) => has.has(s)); if (l?.length) return new Set(l); const fit = thatFit(versions.map((d) => ({ d, bytes: d.size })), limit()); return new Set((fit.length ? fit.map((x) => x.d) : versions.slice(0, 1)).map(streamOf)) }, [picked.seen, has, versions]), still = useMemo(() => new Set(picked.still), [picked.still])

  const [got, setGot] = useState<ReadonlyMap<string, Got>>(new Map()), [share, setShare] = useState<{ id: string; share: number } | null>(null), [order, setOrder] = useState<string[]>([]), done = useRef(got); done.current = got
  const wanted = versions.filter((d) => seen.has(streamOf(d))).map((d) => d.id).join()
  useEffect(() => {
    let on = true
    void (async () => {
      const { rows } = await placesOf(project.id), todo = versions.filter((d) => wanted.split(',').includes(d.id) && !done.current.has(d.id)), first: Delivery[] = [], rest: Delivery[] = []
      // The ones that are known to have days go first: with one of them there is already something to see.
      for (const d of todo) { const s = saidOf(rows, streamOf(d)), f = s?.from && s.from !== 'file' ? null : await buildKept(d.sha256); ((s?.from && s.from !== 'file') || (f && hasDays(f)) ? first : rest).push(d) }
      for (const d of [...first, ...rest.sort((a, b) => a.size - b.size)]) {
        if (!on) return
        setShare({ id: d.id, share: 0 })
        const g = await buildOf(d.sha256, () => fileOf(d), (n) => { if (on) setShare({ id: d.id, share: n }) }); if (!on) return
        setGot((m) => new Map(m).set(d.id, g)); if (g.ok) setOrder((l) => (l.includes(d.id) ? l : [...l, d.id]))
      }
      if (on) setShare(null)
    })()
    return () => { on = false }
  }, [project.id, wanted, versions])

  const [ways, setWays] = useState<Readonly<Record<string, string>>>({})
  const rows = useMemo(() => versions.map((d): ModelRow => {
    const stream = streamOf(d), trade = tradeOf(stream) || chainDiscipline(project), g = got.get(d.id), f = g?.ok ? g.f : undefined, its = said && saidOf(said, stream), way = ways[stream]
    return { stream, name: chainText(r, project, d) || d.fileName, trade, tradeName: disciplineText(r, trade), place: partName(project, stream), d, step: g ? (g.ok ? 'ready' : g.why) : share?.id === d.id || seen.has(stream) ? 'reading' : 'off', share: share?.id === d.id ? share.share : 0, got: f, said: its, ways: f ? waysOf(f).ways : [], shown: f && said ? shownOf(f, way ? { from: 'file', way } : its) : undefined }
  }), [versions, project, got, said, ways, share, seen, r])
  const ones = useMemo(() => order.flatMap((id): One[] => { const m = rows.find((x) => x.d.id === id); return m?.got && m.shown !== undefined ? [{ stream: m.stream, delivery: id, name: m.name, f: m.got, shown: m.shown === 'ask' ? null : m.shown, seen: seen.has(m.stream), moves: !still.has(m.stream) }] : [] }), [order, rows, seen, still])
  const put = useCallback((n: Partial<{ seen: string[]; still: string[] }>) => { setPicked((p) => ({ ...p, ...n })); keep(project.id, n) }, [project.id])
  return {
    rows, said, ones, epoch: order.filter((id) => !versions.some((d) => d.id === id)).join(), seen, still,
    see: useCallback((s) => { if (s.size) put({ seen: [...s] }) }, [put]),
    stand: useCallback((stream, on) => { const n = new Set(still); if (on) n.add(stream); else n.delete(stream); put({ still: [...n] }) }, [still, put]),
    look: useCallback((stream, way) => setWays((w) => ({ ...w, [stream]: way })), []),
  }
}
export { canMove }

/** Where each model goes, by its chain, and the ones that do not fit with the others. Null: it is still being asked, and nothing that was moved is drawn before. */
export function useSeats(project: Project, said: readonly Row[] | null): { moves: ReadonlyMap<string, Placing>; odd: ReadonlyMap<string, FitSay> } | null {
  const none = useMemo(() => (said && !positionsOf(said).size ? new Map<string, Placing>() : null), [said]), [v, set] = useState<{ moves: ReadonlyMap<string, Placing>; odd: ReadonlyMap<string, FitSay> } | null>(null)
  useEffect(() => {
    if (!said) return
    let on = true
    // Only with what was read of them before: this page does not open every file again to look at how they fit.
    void seatsNow(project, newest(project)).then(({ moves, seats }) => { if (on) set({ moves, odd: new Map(seats.flatMap((s) => (s.fit && !['fits', 'unknown'].includes(s.fit.say) && s.standing !== 'used' ? [[streamOf(s.d), s.fit.say] as const] : []))) }) }).catch(() => { if (on) set({ moves: new Map(), odd: new Map() }) })
    return () => { on = false }
  }, [project, said])
  return useMemo(() => v ?? (none ? { moves: none, odd: new Map() } : null), [v, none])
}
