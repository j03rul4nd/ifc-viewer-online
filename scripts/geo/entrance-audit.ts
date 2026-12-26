// Every mapped mouth of a station in a saved Overpass reply, beside what the
// map draws for it: which type, how far from its node, turned how, over what.
//
//   node_modules/.bin/esbuild scripts/geo/entrance-audit.ts --bundle --platform=node --format=esm \
//     --define:import.meta.env.DEV=false --outfile=/tmp/x/audit.mjs && node /tmp/x/audit.mjs <osm dir> <box,box> [--rows] [--json out.json]
import { readFileSync, writeFileSync } from 'node:fs'
import { parseOsmFeatures, type OsmFeature } from '../../src/lib/geo/osm-features'
import { entrancePlanSteps, footprintCorners, isUnderStreet, segToRect, type EntrancePlan, type Footprint } from '../../src/lib/geo/metro-entrance'
import { runToEnd } from '../../src/lib/geo/steps'

type V = { x: number; y: number }
type LL = { lat: number; lon: number }
interface El { type: string; id: number; lat?: number; lon?: number; tags?: Record<string, string>; geometry?: Array<LL | null>; members?: Array<{ role?: string; geometry?: Array<LL | null> }> }

const inside = (p: V, r: V[]): boolean => {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}
const segDist = (p: V, a: V, b: V): number => {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy
  const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)
}
const edge = (p: V, r: V[], closed = true): number => {
  let d = Infinity
  for (let i = closed ? 0 : 1; i < r.length; i++) d = Math.min(d, segDist(p, r[(i || r.length) - 1], r[i]))
  return d
}

const [dir, boxes, ...rest] = process.argv.slice(2)
const all: unknown[] = []
for (const box of boxes.split(',')) {
  const json = JSON.parse(readFileSync(`${dir}/${box}.json`, 'utf8')) as { elements: El[] }
  const els = json.elements
  const o = els.find((e) => e.type === 'node' && e.lat !== undefined) as LL
  const kx = 111_320 * Math.cos((o.lat * Math.PI) / 180)
  const L = (p: LL): V => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * 111_132 })
  const t0 = performance.now()
  const features: OsmFeature[] = parseOsmFeatures(json)
  const t1 = performance.now()
  const plans: EntrancePlan[] = runToEnd(entrancePlanSteps(features, L))
  const t2 = performance.now()
  const ringOf = (e: El): V[][] => (e.type === 'way' ? [e.geometry ?? []] : (e.members ?? []).filter((m) => m.role !== 'inner').map((m) => m.geometry ?? []))
    .map((g) => g.filter((p): p is LL => !!p).map(L)).filter((r) => r.length > 2)
  const seen = new Set<string>()
  const uniq = els.filter((e) => { const k = e.type + e.id; if (seen.has(k)) return false; seen.add(k); return true })
  const buildings = uniq.filter((e) => e.tags?.['building'] && e.tags['building'] !== 'no').flatMap((e) => ringOf(e).map((r) => ({ t: e.tags!, r, id: e.id })))
  const decks = uniq.filter((e) => e.type === 'way' && e.tags && (e.tags['bridge'] ?? 'no') !== 'no' && (e.tags['highway'] || e.tags['railway'])).map((e) => ({ t: e.tags!, r: (e.geometry ?? []).filter((p): p is LL => !!p).map(L) }))
  const plaza = uniq.filter((e) => e.tags && ((e.tags['highway'] === 'pedestrian' && e.tags['area'] === 'yes') || e.tags['area:highway'] || e.tags['place'] === 'square')).flatMap(ringOf)
  const ways = uniq.filter((e) => e.type === 'way' && e.tags?.['highway'] && e.geometry)
  const at = new Map<string, El[]>()
  const key = (p: LL): string => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`
  for (const w of ways) for (const p of w.geometry!) if (p) { const k = key(p); const l = at.get(k); if (l) l.push(w); else at.set(k, [w]) }
  // What is really in the way, from the features the map draws.
  const roads = features.filter((f) => (f.kind === 'road' || f.kind === 'rail') && f.ring && f.widthM !== undefined && !f.style.crossing && !f.style.accessKind
    && (f.kind === 'rail' || f.style.roadClass !== 'pedestrian') && f.vertical?.structure !== 'tunnel' && f.vertical?.structure !== 'bridge')
    .map((f) => ({ half: f.widthM! / 2, pts: f.ring!.map(L), rail: f.kind === 'rail' }))
  const solid = features.filter((f) => f.kind === 'building' && f.ring && !f.style.openCanopy && (f.height.minHeightM ?? 0) <= 2).map((f) => f.ring!.map(L))
  const trees = features.filter((f) => f.kind === 'tree' && f.point).map((f) => L(f.point!))
  const rect = (p: EntrancePlan): Footprint => (p as { rect?: Footprint }).rect ?? (p.kind === 'lift' ? { at: p, yaw: p.yaw, l: p.widthM / 2, w: p.widthM, back: p.widthM / 2 }
    : p.kind === 'sign' ? { at: p, yaw: 0, l: 0.1, w: 0.2, back: 0.1 } : { at: p, yaw: p.yaw, l: Math.max(0.2, p.lengthM), w: p.widthM })
  const hits = (p: EntrancePlan): string[] => {
    const r = rect(p), out: string[] = []
    if (roads.some((q) => q.pts.some((a, i) => i > 0 && segToRect(q.pts[i - 1], a, r) < q.half - 0.05))) out.push('carriageway')
    if (p.kind !== 'facade' && !(p as { inBuilding?: boolean }).inBuilding && solid.some((g) => footprintCorners(r).some((c) => inside(c, g) && edge(c, g) > 0.1) || g.some((a, i) => segToRect(g[(i || g.length) - 1], a, r) === 0))) out.push('building')
    if (trees.some((t) => segToRect(t, t, r) < 0.3)) out.push('tree')
    for (const q of plans) if (q !== p && Math.hypot(q.x - p.x, q.y - p.y) < 30) {
      const s = rect(q), c = footprintCorners(s)
      if (c.some((v, i) => segToRect(v, c[(i + 1) % 4], r) === 0)) { out.push(`mouth ${q.kind}`); break }
    }
    return out
  }
  const byId = new Map(plans.flatMap((p) => [[p.id, p] as const, ...((p as { also?: string[] }).also ?? []).map((a) => [a, p] as const)]))
  const rows: Array<Record<string, unknown>> = []
  const mapped = uniq.filter((e) => e.type === 'node' && e.tags && (/^(subway_entrance|train_station_entrance)$/.test(e.tags['railway'] ?? '') || e.tags['public_transport'] === 'entrance'))
  for (const e of mapped) {
    const t = e.tags!, p = L(e as LL)
    const near = buildings.map((b) => ({ b, d: edge(p, b.r), i: inside(p, b.r) })).filter((q) => q.d < 12 || q.i).sort((a, b) => a.d - b.d)
    const on = near.find((q) => q.d < 0.4), host = near.find((q) => q.i && q.d >= 0.4)
    const touch = at.get(key(e as LL)) ?? []
    const steps = touch.filter((w) => w.tags!['highway'] === 'steps')
    const plan = byId.get(`n${e.id}`) ?? byId.get(`n${e.id}#down`)
    const access = features.find((f) => f.id === `n${e.id}` || f.id === `n${e.id}#down`)?.style.access
    // The head of the mapped stairs, or their foot on the street: the node may lie at either end.
    const marks = [p, ...[access?.head, access?.foot, access?.up?.foot].filter((q): q is LL => !!q).map(L)]
    let turn: number | null = null
    if (plan && steps.length && plan.kind === 'stairs') {
      for (const s of steps) {
        const g = s.geometry!.filter((q): q is LL => !!q).map(L)
        // A flight may bend: the opening follows one of its straight runs.
        for (let k = 1; k < g.length; k++) {
          const a = g[k - 1], b = g[k]
          if (Math.hypot(b.x - a.x, b.y - a.y) < 0.8) continue
          let d = Math.abs(((Math.atan2(b.y - a.y, b.x - a.x) - plan.yaw) * 180) / Math.PI) % 180
          d = Math.min(d, 180 - d)
          if (turn === null || d < turn) turn = d
        }
      }
    }
    rows.push({
      box, id: `n${e.id}`, at: `${e.lat},${e.lon}`, rail: t['railway'] ?? 'pt', ref: t['ref'] ?? t['local_ref'] ?? '', level: t['level'] ?? '', layer: t['layer'] ?? '', lift: t['highway'] === 'elevator',
      place: on ? 'on outline' : host ? `inside ${host.d.toFixed(0)} m` : near[0] && near[0].d < 2.5 ? 'beside wall' : plaza.some((r) => inside(p, r)) ? 'plaza' : 'open',
      station: !!(on ?? host) && /station|transport/.test(`${(on ?? host)!.b.t['building']} ${(on ?? host)!.b.t['public_transport'] ?? ''}`),
      under: decks.some((d) => d.r.length > 1 && edge(p, d.r, false) < (d.t['railway'] ? 4 : 5)) || near.some((q) => q.i && (q.b.t['building'] === 'roof' || Number(q.b.t['building:min_level'] ?? 0) > 0)),
      ways: touch.map((w) => w.tags!['highway'] + (isUnderStreet(w.tags!) ? '-' : '')).join('+'),
      draws: plan?.kind ?? 'nothing', type: (plan as { type?: string } | undefined)?.type ?? '', off: plan ? Math.min(...marks.map((q) => Math.hypot(plan.x - q.x, plan.y - q.y))) : null, why: plan ? (plan.kind === 'facade' ? `door by ${plan.orientation}` : plan.movedFor ? `moved for ${plan.movedFor}` : '') : access?.offStreet ? `off street: ${access.offStreet}` : access ? `no room or no wall (${access.evidence})` : 'not read', shift: plan?.shiftM ?? null, turn, hits: plan ? hits(plan) : [], evidence: plan?.orientation ?? '',
    })
  }
  all.push(...rows)
  const n = (f: (r: Record<string, unknown>) => boolean): number => rows.filter(f).length
  const tally = (k: string): string => Object.entries(rows.reduce<Record<string, number>>((s, r) => { const v = String(r[k]).replace(/ \d+ m/, ''); s[v] = (s[v] ?? 0) + 1; return s }, {})).sort((a, b) => b[1] - a[1]).map(([k2, v]) => `${k2} ${v}`).join(', ')
  console.log('  why    :', tally('why'))
  const everything = plans.flatMap(hits)
  console.log(`\n== ${box}: ${mapped.length} entrance nodes, ${plans.length} drawn (parse ${(t1 - t0).toFixed(0)} ms, plan ${(t2 - t1).toFixed(0)} ms)`)
  console.log('  mapped :', tally('place'), '| under a deck', n((r) => !!r.under), '| with ref', n((r) => !!r.ref), '| station building', n((r) => !!r.station))
  console.log('  draws  :', tally('draws')); if (rows.some((r) => r.type)) console.log('  types  :', tally('type'))
  console.log('  all    :', JSON.stringify(plans.reduce<Record<string, number>>((s, p) => { const k = `${p.kind}${(p as { type?: string }).type ? `/${(p as { type?: string }).type}` : ''}`; s[k] = (s[k] ?? 0) + 1; return s }, {})))
  console.log('  off    : >1 m', n((r) => (r.off as number) > 1), '>3 m', n((r) => (r.off as number) > 3), '>6 m', n((r) => (r.off as number) > 6), '| stairs >1 m', n((r) => r.draws === 'stairs' && r.type !== 'kiosk' && (r.off as number) > 1), '| turned >15° from its stairs', n((r) => (r.turn as number) > 15))
  console.log('  overlap:', JSON.stringify(everything.reduce<Record<string, number>>((s, h) => { s[h] = (s[h] ?? 0) + 1; return s }, {})))
  const cross: Record<string, Record<string, number>> = {}
  for (const r of rows) { const a = String(r.place).replace(/ \d+ m/, '') + (/steps/.test(String(r.ways)) ? '+steps' : ''), b = String(r.type || r.draws); (cross[a] ??= {})[b] = (cross[a][b] ?? 0) + 1 }
  for (const [k, v] of Object.entries(cross)) console.log(`    ${k.padEnd(20)}`, Object.entries(v).map(([a, b]) => `${a} ${b}`).join(', '))
  if (rest.includes('--rows')) for (const r of rows) console.log('   ', r.id, r.at, `[${r.ref}]`, r.level, r.lift ? 'LIFT' : '', '|', r.place, r.under ? 'UNDER' : '', '|', r.ways, '|', r.type || r.draws, r.why, r.off === null ? '' : (r.off as number).toFixed(1), r.turn === null ? '' : `${(r.turn as number).toFixed(0)}°`, (r.hits as string[]).join(';'))
}
const j = rest.indexOf('--json'); if (j >= 0) writeFileSync(rest[j + 1], JSON.stringify(all))
