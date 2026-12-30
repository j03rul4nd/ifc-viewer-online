// What is in each column: a version of one model, or a day with what each model
// was then. Loose files are the versions of one model without a project.

import { useEffect, useMemo, useState } from 'react'
import { byName, inOrder } from '../../../../lib/compare/any/chain'
import { MOST_AT_ONCE } from '../../../../lib/compare/any/many'
import { daysProposed, daysWith, onDay, onTurn, turnsOf, type Column, type PartOf } from '../../../../lib/compare/any/many-run'
import type { Several, Shown } from '../../../../lib/compare/any/open'
import { lookOf, type Look } from '../../../../lib/compare/any/read'
import { ofDelivery, type Version } from '../../../../lib/compare/any/version'
import { inStream, streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { useProjects } from '../../../../lib/workspace/projects/store'
import { useProjectModels, type ProjectModel } from '../../../workspace/groups/useProjectModels'
import { dayOf, shortNames } from '../look'
import type { M } from './strings'

export interface Option { key: string; label: string; note: string }
export interface Chosen {
  project?: Project; models: ProjectModel[]; about: ReadonlySet<string>; setAbout(s: ReadonlySet<string>): void
  by: 'files' | 'versions' | 'days' | 'turns'
  /** What there is to choose from, and what is in the columns. */ options: Option[]; on: string[]; setOn(keys: string[]): void
  cols: Column[]; parts: PartOf[]
  /** Of loose files, all their looks were read: before that the order would jump. */ known: boolean; dated: boolean
  /** What would bring this back. */ said: Several
}

/** The versions of one model of a project, if that is what they are. */
function ofOne(shown: Shown, projects: readonly Project[]): { project: Project; several: Several } | null {
  const id = shown.several ? shown.projectId : shown.list[0]?.of?.projectId, project = projects.find((p) => p.id === id)
  if (!project) return null
  if (shown.several) return { project, several: shown.several }
  const l = shown.list.map((v) => project.deliveries.find((d) => d.id === v.of?.deliveryId)), s = l[0] && streamOf(l[0])
  return l.every((d) => d && streamOf(d) === s) ? { project, several: { about: [s!], of: l.map((d) => d!.id) } } : null
}

export function useSet(m: M, shown: Shown, extra: readonly Version[]): Chosen {
  const projects = useProjects(), it = useMemo(() => (extra.length ? null : ofOne(shown, projects)), [shown, projects, extra.length]), p = it?.project, models = useProjectModels(p)
  const given = useMemo(() => { const l = [...shown.list, ...extra]; return l.filter((v, i) => l.findIndex((x) => x.key === v.key) === i) }, [shown.list, extra])
  const [asked, setAsked] = useState<Several>({}), say: Several = { ...it?.several, ...asked }, here = new Set(models.map((x) => x.stream))
  const wanted = say.about?.filter((s) => here.has(s) || p?.deliveries.some((d) => streamOf(d) === s)), about = useMemo(() => new Set(wanted?.length ? wanted : models.map((x) => x.stream)), [wanted?.join('|'), models]) // eslint-disable-line react-hooks/exhaustive-deps
  // ── Loose files ────────────────────────────────────────────────────────────
  const [looks, setLooks] = useState<ReadonlyMap<string, Look | null>>(new Map())
  useEffect(() => { if (p) return; let on = true; for (const v of given) void lookOf(v).catch(() => null).then((l) => { if (on) setLooks((x) => new Map(x).set(v.key, l)) }); return () => { on = false } }, [given, p])
  const known = !!p || given.every((v) => looks.has(v.key)), [picked, setPicked] = useState<string[] | null>(null)
  useEffect(() => { setPicked(null) }, [given])

  return useMemo((): Chosen => {
    const base = { project: p, models, about, setAbout: (s: ReadonlySet<string>) => setAsked({ about: [...s], of: undefined, days: undefined, turns: undefined }), known }
    if (!p) {
      const real = new Map([...looks].flatMap(([k, l]) => (l ? [[k, l] as const] : []))), list = known ? inOrder(given, real) : [], names = shortNames(list.map((v) => v.name)), when = (v: Version): string | undefined => (v.of ? v.at : real.get(v.key)?.made)
      const on = picked ?? list.slice(-MOST_AT_ONCE).map((v) => v.key), use = list.filter((v) => on.includes(v.key)), days = use.map(when)
      return { ...base, by: 'files', options: list.map((v, i) => ({ key: v.key, label: names[i], note: dayOf(when(v), m.lang) })), on: use.map((v) => v.key), setOn: setPicked, parts: use.length ? [{ stream: '', name: '' }] : [], said: {},
        cols: use.map((v) => ({ key: v.key, label: names[list.indexOf(v)], ...(when(v) ? { at: when(v) } : {}), of: { '': v } })),
        dated: use.every((v) => v.of) || (days.every(Boolean) && new Set(days).size === days.length) || use.every((v, i) => !i || byName(use[i - 1].fileName, v.fileName) !== 0) }
    }
    const streams = [...about], nameOf = (s: string): string => models.find((x) => x.stream === s)?.name ?? s, version = (d: Delivery | null): Version | null => (d ? ofDelivery(p, d, nameOf(streamOf(d))) : null), many = streams.length > 1
    const parts = streams.map((s) => ({ stream: s, name: nameOf(s) })), say = (k: 'of' | 'days' | 'turns') => (keys: string[]): void => setAsked({ about: streams, of: undefined, days: undefined, turns: undefined, [k]: k === 'turns' ? keys.map(Number) : keys })
    if (!many) {
      const l = inStream(p, streams[0] ?? ''), asks = it!.several.of && !asked.about ? it!.several.of : undefined, want = asked.of ?? asks, use = want ? l.filter((d) => want.includes(d.id)) : l
      const list = (use.length ? use : l).slice(-MOST_AT_ONCE)
      return { ...base, by: 'versions', options: l.map((d) => ({ key: d.id, label: d.label, note: dayOf(d.at, m.lang) })), on: list.map((d) => d.id), setOn: say('of'), parts, dated: true, said: { about: streams, of: list.map((d) => d.id) }, cols: list.map((d) => ({ key: d.id, label: d.label, at: d.at, of: { [streams[0]]: version(d) } })) }
    }
    const days = daysWith(p, streams), short = (d: string, years: boolean): string => new Intl.DateTimeFormat(m.lang, { day: 'numeric', month: 'short', ...(years ? { year: 'numeric' } : {}) }).format(new Date(`${d}T12:00:00`)), of = (o: Record<string, Delivery | null>): Column['of'] => Object.fromEntries(Object.entries(o).map(([s, d]) => [s, version(d)]))
    const labels = (o: Record<string, Delivery | null>): string => streams.map((s) => `${nameOf(s)} ${o[s]?.label ?? '–'}`).join(' · ')
    if (days.length < 2) {
      const n = turnsOf(p, streams), all = Array.from({ length: n }, (_, k) => k), had = say2(asked.turns ?? (asked.about ? undefined : it!.several.turns), all), use = (had.length ? had : all).slice(-MOST_AT_ONCE), name = (k: number): string => m.t('Delivery {{n}}', { n: k + 1 })
      return { ...base, by: 'turns', options: all.map((k) => ({ key: String(k), label: name(k), note: labels(onTurn(p, streams, k)) })), on: use.map(String), setOn: say('turns'), parts, dated: true, said: { about: streams, turns: use }, cols: use.map((k) => ({ key: String(k), label: name(k), of: of(onTurn(p, streams, k)) })) }
    }
    const want = asked.days ?? (asked.about ? undefined : it!.several.days), from = days[0], had = [...new Set(want)].filter((d) => d >= from).sort(), there = [...new Set([...days, ...had])].sort(), use = had.length ? had.slice(-MOST_AT_ONCE) : daysProposed(p, streams, MOST_AT_ONCE), years = new Set(use.map((d) => d.slice(0, 4))).size > 1
    return { ...base, by: 'days', options: there.map((d) => ({ key: d, label: short(d, new Set(there.map((x) => x.slice(0, 4))).size > 1), note: labels(onDay(p, streams, d)) })), on: use, setOn: say('days'), parts, dated: true, said: { about: streams, days: use }, cols: use.map((d) => ({ key: d, label: short(d, years), of: of(onDay(p, streams, d)) })) }
  }, [p, it, models, about, asked, looks, known, given, picked, m])
}
const say2 = <T,>(want: readonly T[] | undefined, there: readonly T[]): T[] => (want ? there.filter((x) => want.includes(x)) : [])
