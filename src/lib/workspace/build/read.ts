// ─── When an IFC says that each thing is built ────────────────────────────────
// Tasks, their days, what comes out of them, and the properties that look like
// a day. In one reading of the text, in a thread of its own. It says what the
// file has; what that means is in ./pieces. docs/BUILD_TIMELINE.md

import { parseStepString, splitStepArgs } from '../../ifc-header'
import { ClueReader, Grow } from './clues'
import { dayOf, isoDay, isoOf, lastDay } from './days'
import { eachLine, plainText, refOf, refsOf, textOf, wordOf, type Read } from './step'
import { BUILD_LOOK, type BuildFile, type Does, type ScheduleKind, type Span, type Task, type Thing } from './types'

/** Not something that is put up on the site. */
const NOT_THING = /^IFC(SPACE|SITE|BUILDING|BUILDINGSTOREY|SPATIALZONE|ZONE|FACILITY\w*|BRIDGE(PART\w*)?|ROAD(PART\w*)?|RAILWAY(PART\w*)?|MARINE\w*|EXTERNALSPATIAL\w*|OPENING\w*|VIRTUALELEMENT|ANNOTATION|GRID|\w*PORT|ALIGNMENT\w*|REFERENT|LINEARPOSITIONINGELEMENT|\w*FEATURE\w*|EARTHWORKSCUT|STRUCTURAL\w*|PROJECT|\w*(TYPE|STYLE|RESOURCE|LIBRARY|GROUP|SYSTEM|CIRCUIT|INVENTORY|ACTOR|OCCUPANT|CALENDAR|PROCEDURE|EVENT|ORDER|PERMIT|REQUEST|TASK|ASSET))$/
const PLACE = /^IFC(SPACE|SITE|BUILDING|BUILDINGSTOREY|SPATIALZONE|ZONE|FACILITY\w*|BRIDGE(PART\w*)?|ROAD(PART\w*)?|RAILWAY(PART\w*)?|MARINE\w*)$/
const KNOWN = new Set(['IFCTASK', 'IFCTASKTIME', 'IFCTASKTIMERECURRING', 'IFCSCHEDULETIMECONTROL', 'IFCWORKSCHEDULE', 'IFCWORKPLAN', 'IFCCALENDARDATE', 'IFCDATEANDTIME', 'IFCLOCALTIME', 'IFCPROPERTYSET', 'IFCPROPERTYSINGLEVALUE', 'IFCPROPERTYENUMERATEDVALUE',
  'IFCRELNESTS', 'IFCRELAGGREGATES', 'IFCRELASSIGNSTOPRODUCT', 'IFCRELASSIGNSTOPROCESS', 'IFCRELASSIGNSTOCONTROL', 'IFCRELASSIGNSTASKS', 'IFCRELSEQUENCE', 'IFCRELCONTAINEDINSPATIALSTRUCTURE', 'IFCRELDEFINESBYPROPERTIES'])
const DOWN = new Set(['DEMOLITION', 'DISMANTLE', 'REMOVAL', 'DISPOSAL'])
const NEITHER = new Set(['LOGISTIC', 'MOVE', 'ATTENDANCE', 'MAINTENANCE', 'OPERATION', 'INSPECTION', 'TESTING', 'CALIBRATION', 'ADJUSTMENT', 'SAFETY', 'EMERGENCY', 'SHUTDOWN', 'STARTUP', 'TROUBLESHOOTING'])
export const doesOf = (type: string): Does => (DOWN.has(type) ? 'down' : NEITHER.has(type) ? 'none' : 'up')
const KIND: Record<string, ScheduleKind> = { PLANNED: 'planned', BASELINE: 'baseline', ACTUAL: 'actual' }

interface Times { plan: [string, string, string]; early: [string, string]; real: [string, string] }
const said = (s: string): string => parseStepString(plainText(s))

export async function readBuild(read: Read, size: number, told?: (share: number) => void): Promise<BuildFile> {
  const head = textOf((await read(0, 4096)).slice(0, 4096)), schema = /FILE_SCHEMA\s*\(\s*\(\s*'([^']*)'/i.exec(head)?.[1]?.toUpperCase() ?? '', old = schema.startsWith('IFC2')
  const rows = new Map<number, { c: string; a: string[] }>(), places = new Map<number, { c: string; n: string }>(), tasks = new Map<number, string[]>(), times = new Map<number, string[]>(), plans = new Map<number, string[]>()
  const dates = new Map<number, string>(), both = new Map<number, [number, number]>(), clocks = new Map<number, string>(), timeOf = new Map<number, number>(), inPlan = new Map<number, number[]>()
  const nests: Array<[number, number[]]> = [], wholes: Array<[number, number[]]> = [], out: Array<[number[], number]> = [], into: Array<[number[], number]> = [], waits: string[][] = [], holds: Array<[number[], number]> = []
  const clues = new ClueReader(), to = <T,>(m: Map<number, T[]>, k: number, v: T): void => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]) }

  await eachLine(read, size, (k, first) => KNOWN.has(k) || (first === 0x27 && !k.startsWith('IFCREL') && !/^IFC(MATERIAL|PROPERTY|QUANTITY|CLASSIFICATION|PERSON|ORGANI|COLOUR|SURFACE|PRESENTATION|APPLICATION|DOCUMENT|EXTERNAL|ELEMENTQUANTITY|SHAPE)/.test(k)), (id, k, b) => {
    const a = textOf(b)
    switch (k) {
      case 'IFCPROPERTYSINGLEVALUE': case 'IFCPROPERTYENUMERATEDVALUE': clues.prop(id, a); return
      case 'IFCPROPERTYSET': clues.set(id, a); return
      case 'IFCRELDEFINESBYPROPERTIES': clues.tie(a); return
      case 'IFCTASK': tasks.set(id, splitStepArgs(a)); return
      case 'IFCTASKTIME': case 'IFCTASKTIMERECURRING': case 'IFCSCHEDULETIMECONTROL': times.set(id, splitStepArgs(a)); return
      case 'IFCWORKSCHEDULE': case 'IFCWORKPLAN': plans.set(id, [k, ...splitStepArgs(a)]); return
      case 'IFCCALENDARDATE': { const [d, m, y] = a.split(',').map(Number), n = dayOf(y, m, d); if (n !== null) dates.set(id, isoOf(n)); return }
      case 'IFCLOCALTIME': { const x = a.split(','); clocks.set(id, `T${[0, 1, 2].map((i) => String(Math.floor(Number(x[i]) || 0)).padStart(2, '0')).join(':')}`); return }
      case 'IFCDATEANDTIME': { const x = a.split(','); both.set(id, [refOf(x[0].trim()), refOf(x[1]?.trim())]); return }
      case 'IFCRELSEQUENCE': waits.push(splitStepArgs(a)); return
    }
    if (k.startsWith('IFCREL')) {
      const x = splitStepArgs(a)
      if (k === 'IFCRELNESTS') nests.push([refOf(x[4]), refsOf(x[5])])
      else if (k === 'IFCRELAGGREGATES') wholes.push([refOf(x[4]), refsOf(x[5])])
      else if (k === 'IFCRELCONTAINEDINSPATIALSTRUCTURE') holds.push([refsOf(x[4]), refOf(x[5])])
      else if (k === 'IFCRELASSIGNSTOPRODUCT') out.push([refsOf(x[4]), refOf(x[6])])
      else if (k === 'IFCRELASSIGNSTOPROCESS') into.push([refsOf(x[4]), refOf(x[6])])
      else if (k === 'IFCRELASSIGNSTASKS') { const t = refOf(x[7]); for (const i of refsOf(x[4])) { if (t) timeOf.set(i, t); if (refOf(x[6])) to(inPlan, i, refOf(x[6])) } }
      else for (const i of refsOf(x[4])) to(inPlan, i, refOf(x[6]))
      return
    }
    if (b[23] !== 0x27) return
    if (PLACE.test(k)) { const x = splitStepArgs(a); places.set(id, { c: k, n: x[2] }) } else if (!NOT_THING.test(k)) rows.set(id, { c: k, a: splitStepArgs(a) })
  }, told)

  // ── Tasks ───────────────────────────────────────────────────────────────────
  const planIds = [...plans].filter(([, a]) => a[0] === 'IFCWORKSCHEDULE').map(([id]) => id), planAt = new Map(planIds.map((id, i) => [id, i])), taskAt = new Map([...tasks.keys()].map((id, i) => [id, i]))
  const when = (a: string | undefined): string => { const r = refOf(a); if (!r) return said(a ?? ''); const x = both.get(r); return x ? `${dates.get(x[0]) ?? ''}${clocks.get(x[1]) ?? ''}` : dates.get(r) ?? '' }
  /** Seconds in the old version. */
  const lasts = (a: string | undefined): string => { const s = said(a ?? ''), n = Number(s.replace(/^IFC\w+\(|\)$/gi, '')); return old && n > 0 && n % 86400 === 0 ? `P${n / 86400}D` : s }
  const timesOf = (id: number): Times | null => { const a = times.get(id); if (!a) return null; return a[0]?.startsWith("'") && a.length > 20 && old ? { plan: [when(a[8]), when(a[12]), lasts(a[13])], early: [when(a[6]), when(a[10])], real: [when(a[5]), when(a[9])] } : { plan: [when(a[5]), when(a[6]), lasts(a[4])], early: [when(a[7]), when(a[8])], real: [when(a[16]), when(a[17])] } }
  const span = (s: string, e: string, d = ''): Span | null => { const a = isoDay(s), b = a === null ? isoDay(e) : lastDay(s, e, d); return a === null && b === null ? null : { s: a, e: b } }
  let early = 0
  const list = [...tasks].map(([id, a]): Task => {
    const t = timesOf(old ? timeOf.get(id) ?? 0 : refOf(a[11]) || (timeOf.get(id) ?? 0)), type = old ? '' : wordOf(a[12])
    let plan = t && span(...t.plan); if (t && !plan) { plan = span(...t.early); if (plan) early++ }
    return { id, g: a[0].slice(1, -1), n: said(a[2] ?? ''), code: said(a[5] ?? ''), type, does: doesOf(type), up: -1, title: false, plan: plan ?? null, real: t && span(...t.real), in: (inPlan.get(id) ?? []).flatMap((p) => planAt.get(p) ?? []) }
  })
  for (const [up, kids] of [...nests, ...wholes]) { const u = taskAt.get(up); if (u === undefined) continue; for (const k of kids) { const i = taskAt.get(k); if (i !== undefined && i !== u) { list[i].up = u; list[u].title = true } } }
  // A schedule names the first task; the ones inside are of it too.
  for (const [i, t] of list.entries()) { const seen = new Set<number>(); let u = t.up; while (u >= 0 && !seen.has(u)) { seen.add(u); for (const p of list[u].in) if (!t.in.includes(p)) t.in.push(p); u = list[u].up } if (seen.has(i)) t.up = -1 }

  // ── Elements ────────────────────────────────────────────────────────────────
  const inPlace = new Map<number, number>(); for (const [l, p] of holds) for (const x of l) inPlace.set(x, p)
  const wholeOf = new Map<number, number>(); for (const [w, l] of wholes) if (rows.has(w)) for (const x of l) if (rows.has(x)) wholeOf.set(x, w)
  const need = new Set<number>(wholeOf.values())
  for (const x of wholeOf.keys()) need.add(x)
  let ofPlaces = 0; const outs = new Grow(), ins = new Grow(), pairs: Array<[Grow, number, number]> = []
  for (const [l, p] of out) for (const t of l) { const i = taskAt.get(t); if (i === undefined) continue; if (rows.has(p)) { need.add(p); pairs.push([outs, i, p]) } else if (places.has(p)) ofPlaces++ }
  for (const [l, p] of into) { const i = taskAt.get(p); if (i === undefined) continue; for (const x of l) if (rows.has(x)) { need.add(x); pairs.push([ins, i, x]) } else if (places.has(x)) ofPlaces++ }
  const things: Thing[] = [], thingAt = new Map<number, number>()
  for (const [id, { c, a }] of rows) {
    const shape = refOf(a[6]) > 0; if (!shape && !need.has(id)) continue
    let p: number | undefined = id; for (let k = 0; k < 20 && p !== undefined && !inPlace.has(p); k++) p = wholeOf.get(p)
    const at = p === undefined ? undefined : places.get(inPlace.get(p)!)
    thingAt.set(id, things.push({ id, g: a[0].slice(1, -1), c, n: said(a[2] ?? ''), tag: a[7]?.startsWith("'") ? said(a[7]) : '', at: at ? said(at.n) : '', shape }) - 1)
  }
  for (const [g, t, x] of pairs) { g.push(t); g.push(thingAt.get(x)!) }
  const parts = new Grow(); for (const [x, w] of wholeOf) { parts.push(thingAt.get(w)!); parts.push(thingAt.get(x)!) }
  return {
    look: BUILD_LOOK, schema, things, tasks: list, places: ofPlaces, early,
    schedules: planIds.map((id, i) => { const a = plans.get(id)!; return { n: said(a[3] ?? ''), kind: KIND[wordOf(a[14])] ?? '', tasks: list.reduce((n, t) => n + Number(t.in.includes(i)), 0) } }),
    waits: waits.flatMap((x) => { const a = taskAt.get(refOf(x[4])), b = taskAt.get(refOf(x[5])); return a === undefined || b === undefined ? [] : [{ a, b, kind: wordOf(x[7]) }] }),
    clues: clues.done(thingAt, things.length), out: outs.done(), into: ins.done(), parts: parts.done(),
  }
}
