// What is on this page: where the project is, what there is, and each thing that
// can be done with it. Everything says how it is taken back.

import { useCallback, useMemo, useState } from 'react'
import { settledFrame, type World } from '../../../../lib/evidence/world'
import { buildingOf, type Plan } from '../../../../lib/evidence/plan'
import { frameAt, type Frame } from '../../../../lib/evidence/frame'
import { usedTexts } from '../../../../lib/evidence/level-refs'
import { allGrounds, hideKeys, keepKeys, shareGround, sharedGrounds, type OwnGround } from '../../../../lib/evidence/own-ground'
import { besideOf, broughtId, placeSaid, PLACE_ID, type BroughtSaid, type Drawing } from '../../../../lib/evidence/own/said'
import { asThen, datedOf } from '../../../../lib/evidence/own/then'
import { keepDocument } from '../../../../lib/evidence/paper'
import { tellRows, untellRows, usePlaces } from '../../../../lib/evidence/rows'
import { dayIn } from '../../../../lib/evidence/revisions'
import { setMap, useMap } from '../../../../lib/evidence/store'
import type { Land, SiteMap } from '../../../../lib/evidence/types'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import type { Project } from '../../../../lib/workspace/projects/model'
import { useLands } from '../site/Lands'
import { useSite } from '../site/useSite'
import { useBrought } from './useBrought'

const NO_TEXTS = usedTexts([], null), NEAR = 150
/** A square of nothing, for a project without a model. */
const blank = (r: number): Plan => ({ v: 1, storey: { key: '', name: '', z: 0 }, cut: null, origin: [0, 0], lines: Float32Array.from([-r, -r, -r, -r, r, r, r, r]), of: new Uint16Array(2), elements: [{ g: '', n: '', c: '' }] })
type Undo = () => Promise<boolean>
type Said = Partial<BroughtSaid>
/** What a source says of itself, to go beside what is kept of it. */
export interface Source { source: string; licence: string }

export function useOwn(project: Project, day = '') {
  const said = usePlaces(project.id), map = useMap(project.id), rows = said === 'loading' ? null : said.rows, site = useSite(project, rows, NO_TEXTS), put = map === 'loading' ? null : map?.place ?? null
  const spoken = useMemo(() => (rows ? placeSaid(rows) : null), [rows]), known = useMemo(() => (put && settledFrame(put.pairs)) ?? site.frame, [put, site.frame])
  // A model that is on the map wins over what somebody wrote when there was none.
  // On the ellipsoid: the frame of the map alone is 0.3 % out, and three points of a drawing would say it as theirs.
  const frame: Frame | null = useMemo(() => known ?? (spoken && frameAt(spoken.lat, spoken.lon, 0, { x: 0, y: 0 }, null)), [known, spoken])
  const plan = useMemo((): Plan => { if (!known) return blank(NEAR); const l = site.floors.map((f) => site.planOf(f)).filter((p) => p.lines.length); return l.length ? l.reduce((a, b) => (b.of.length > a.of.length ? b : a)) : blank(NEAR) }, [known, site])
  const box = useMemo(() => buildingOf(plan), [plan]), heart: World | null = useMemo(() => (frame && box ? frame.toWorld({ x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 }) : null), [frame, box])
  const own = useMemo(() => allGrounds(map === 'loading' ? [] : map?.own), [map]), land = useMemo(() => (map === 'loading' ? [] : map?.land ?? []), [map]), beside = useMemo(() => besideOf(rows ?? []), [rows]), dated = useMemo(() => datedOf(own, beside, map === 'loading' ? null : map?.base?.id ?? null), [own, beside, map]), then = useMemo(() => asThen(own, dated, day), [own, dated, day]), brought = useBrought(rows ?? undefined, then, frame, day), lands = useLands(land, frame, plan.origin, box)
  const [last, setLast] = useState<{ text: string; undo: Undo | null } | null>(null), [failed, setFailed] = useState(false)
  const done = useCallback((ok: boolean, text: string, undo: Undo | null): boolean => { setFailed(!ok); if (ok && text) setLast({ text, undo }); return ok }, [])
  const remap = (what: (m: SiteMap) => Partial<SiteMap>): Promise<boolean> => setMap(project.id, what), by = loadPerson(), next = Date.now()
  /** Something said beside one of them. Without words nothing is told: a slider. */
  const tell = async (id: string, set: Said, text = ''): Promise<boolean> => { const n = await tellRows(project.id, by, 'person', [{ id, kind: 'brought', set }]); return done(!!n, text, n ? () => untellRows(project.id, n) : null) }

  return {
    ready: rows !== null && map !== 'loading' && (site.whole || !!frame), reading: site.reading, frame, /** Its place is only what somebody wrote. */ spoken: known ? null : spoken, /** Its model is not on the map, and there is one. */ adrift: !known && site.versions.length > 0, plan, box, heart, epsg: useMemo(() => { for (const m of site.models.raw.values()) if (typeof m === 'object' && m.geo?.epsgCode) return m.geo.epsgCode; return null }, [site.models]),
    base: map === 'loading' ? null : map?.base ?? null, own, /** Only to be drawn: with the day that is looked at. */ then, dated, land, lands: lands.lands, badLands: lands.bad, ...brought, last, setLast, failed, setFailed, tell,
    setBase: (base: SiteMap['base']) => remap((m) => { const g = own.find((x) => x.id === base?.id); return { base, ...(g && !m.own?.some((x) => x.id === g.id) ? { own: [...(m.own ?? []), g] } : {}) } }).then((ok) => done(ok, '', null)),
    sayPlace: (at: World, text: string) => tell(PLACE_ID, { of: 'place', at, gone: false }, text),

    /** A map: over the ground when it lets see through it, and if not it is the ground. */
    async keepMap(g: Omit<OwnGround, 'id' | 'at' | 'by'>, over: boolean, rest: boolean, s: Source, text: string): Promise<boolean> {
      const { url, keys } = hideKeys(g.url), one: OwnGround = { ...g, id: `own-${crypto.randomUUID()}`, url, at: new Date().toISOString(), by }; let was: SiteMap['base'] = null
      if (!keepKeys(url, keys)) return done(false, '', null)
      if (!(await remap((m) => { was = m.base; return { own: [...(m.own ?? []), one], ...(over ? {} : { base: { id: one.id, opacity: 1 } }) } }))) return done(false, '', null)
      const off = (): Promise<boolean> => remap((m) => ({ own: (m.own ?? []).filter((x) => x.id !== one.id), ...(m.base?.id === one.id ? { base: was } : {}) }))
      const row = await tellRows(project.id, by, 'person', [{ id: broughtId(one.id), kind: 'brought', set: { of: 'map', over, on: true, opacity: 1, up: next, ...s } }])
      if (!row) { await off(); return done(false, '', null) }
      if (rest) shareGround(one, true)
      return done(true, text, async () => { if (rest) shareGround(one, false); return (await off()) && untellRows(project.id, row) })
    },
    async keepLand(f: File, name: string, from: Land['from'], s: Source, text: string): Promise<boolean> {
      const proof = await keepDocument(project.id, f, by); if (!proof) return done(false, '', null)
      const one: Land = { id: crypto.randomUUID(), proof, name, on: true, ...(from ? { from } : {}), at: new Date().toISOString(), by }, off = (): Promise<boolean> => remap((m) => ({ land: (m.land ?? []).filter((x) => x.id !== one.id) }))
      if (!(await remap((m) => ({ land: [...(m.land ?? []), one] })))) return done(false, '', null)
      const row = await tellRows(project.id, by, 'person', [{ id: broughtId(one.id), kind: 'brought', set: { of: 'land', ...s } }])
      if (!row) { await off(); return done(false, '', null) }
      return done(true, text, async () => (await off()) && untellRows(project.id, row))
    },
    async keepDrawing(f: File, what: Pick<Drawing, 'name' | 'page' | 'corners' | 'pins' | 'system' | 'guessed' | 'opacity'>, text: string): Promise<boolean> {
      const proof = await keepDocument(project.id, f, by), day = dayIn(f.name); return proof ? tell(broughtId(crypto.randomUUID()), { of: 'drawing', proof, on: true, up: next, ...(day ? { day, dayBy: 'name' } : {}), ...what }, text) : done(false, '', null)
    },
    turnMap: (g: OwnGround, on: boolean) => (brought.beside.get(g.id)?.over ? tell(broughtId(g.id), { on }) : remap((m) => ({ base: on ? { id: g.id, opacity: 1 } : m.base?.id === g.id ? null : m.base, ...(on && !m.own?.some((x) => x.id === g.id) ? { own: [...(m.own ?? []), g] } : {}) })).then((ok) => done(ok, '', null))),
    /** From being the ground to going over it, and back. */
    async liftMap(g: OwnGround, over: boolean): Promise<boolean> { if (!(await tell(broughtId(g.id), { of: 'map', over, on: true, opacity: brought.beside.get(g.id)?.opacity ?? 1, up: next }))) return false; return done(await remap((m) => ({ base: over ? (m.base?.id === g.id ? null : m.base) : { id: g.id, opacity: 1 }, ...(m.own?.some((x) => x.id === g.id) ? {} : { own: [...(m.own ?? []), g] }) })), '', null) },
    turnLand: (l: Land, on: boolean) => remap((m) => ({ land: (m.land ?? []).map((x) => (x.id === l.id ? { ...x, on } : x)) })).then((ok) => done(ok, '', null)),
    dropMap: async (g: OwnGround, text: string) => { const all = sharedGrounds().some((x) => x.url === g.url); let was: SiteMap['base'] = null, had = false; const ok = await remap((m) => { was = m.base; had = !!m.own?.some((x) => x.id === g.id); return { own: (m.own ?? []).filter((x) => x.id !== g.id), base: m.base?.id === g.id ? null : m.base } }); if (ok) shareGround(g, false); return done(ok, text, () => { if (all) shareGround(g, true); return remap((m) => ({ ...(had ? { own: [...(m.own ?? []), g] } : {}), ...(was?.id === g.id ? { base: was } : {}) })) }) },
    dropLand: async (l: Land, text: string) => done(await remap((m) => ({ land: (m.land ?? []).filter((x) => x.id !== l.id) })), text, () => remap((m) => ({ land: [...(m.land ?? []), l] }))),
    dropDrawing: (d: Drawing, text: string) => tell(broughtId(d.id), { gone: true }, text),
  }
}
export type Own = ReturnType<typeof useOwn>
