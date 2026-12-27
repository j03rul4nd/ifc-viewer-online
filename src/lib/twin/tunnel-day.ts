// ─── tunnel-day ───────────────────────────────────────────────────────────────
// A day in a road tunnel, in four minutes: `sim:tunnel-day`. Traffic makes the
// air bad, sensors tell a controller, the controller starts fans, the fans push
// the air out, and the lamps and fans are what the transformer carries. At half
// past two a van stops with smoke in its engine bay.
//
// EVERYTHING HERE IS MADE UP: the traffic, the emissions, the limits at which a
// fan starts. The shape is the one such systems have (air that is made worse
// along the tube and carried off by its speed; a controller that waits before it
// changes its mind), the numbers belong to no tunnel and to no rule. Every
// answer says `simulated: true` and the interface repeats it.
//
// PURE: a function of the time.

export const TUNNEL_DAY_URL = 'sim:tunnel-day'
/** The whole day takes this long. */
export const TUNNEL_DAY_S = 240

/** The equipment, as numbered in the demo files (public/models/envalira). */
export const FANS = 10, ZONES = 4, LAMPS = 183
const ZONE_M = 75, AREA_M2 = 62, DT_S = 5
const FAN_KW = 22, LAMP_W = 60, REST_KW = 14, RATED_KVA = 400
/** Steps of the controller, ppm of CO: start, more, all. Made up. */
export const STEPS_PPM = [22, 38, 55] as const
const FANS_AT = [0, 4, 6, 10] as const
/** A step is held at least this long, and is left only well under where it began. */
const HOLD_S = 240, BACK = 0.72

export type TunnelPhase = 'night' | 'normal' | 'jam' | 'smoke'
export interface TunnelMoment {
  /** Seconds after midnight. */
  s: number; phase: TunnelPhase
  vehH: number; speedKmh: number
  /** Per zone from the mouth inwards. */
  co: number[]; vis: number[]
  airMS: number; level: 0 | 1 | 2 | 3; fans: number
  /** Share of full light: just inside the mouth it follows the daylight, further in it does not. */
  mouth: number; inside: number
  kva: number
}

export const JAM: [number, number] = [7.9 * 3600, 9.1 * 3600], SMOKE: [number, number] = [14.5 * 3600, 15.6 * 3600]
const bump = (h: number, at: number, w: number): number => Math.exp(-(((h - at) / w) ** 2))
const inside = (s: number, [a, b]: [number, number]): boolean => s >= a && s < b

/** Vehicles an hour, both ways. */
export const trafficAt = (s: number): number => { const h = s / 3600; return Math.round(40 + 720 * bump(h, 8.3, 1.1) + 420 * bump(h, 13, 2.6) + 640 * bump(h, 18.2, 1.7)) }
/** Daylight at the mouth, 0 to 1, for a day in March. */
const daylight = (s: number): number => Math.max(0, Math.sin(((s / 3600 - 6.7) / 12.1) * Math.PI))

/** The day, once a minute. Worked out when first asked, a few milliseconds. */
function live(): TunnelMoment[] {
  const out: TunnelMoment[] = [], co = Array<number>(ZONES).fill(4), soot = Array<number>(ZONES).fill(0)
  let level: 0 | 1 | 2 | 3 = 0, since = -HOLD_S, air = 1.4
  // Half an hour of the night before, so that midnight joins midnight.
  for (let s = -1800; s < 86_400; s += DT_S) {
    const t = (s + 86_400) % 86_400, jam = inside(t, JAM), smoke = inside(t, SMOKE)
    const speedKmh = smoke ? 0 : jam ? 9 : 60, vehH = smoke ? 0 : trafficAt(t)
    // Vehicles in a zone at once; one that crawls or idles makes more, and stays longer.
    const present = smoke ? 0 : Math.min((vehH / (speedKmh * 1000)) * ZONE_M, 14), each = jam ? 0.55 : 0.32
    const wants = smoke ? 3 : co.some((v) => v > STEPS_PPM[2]) ? 3 : co.some((v) => v > STEPS_PPM[1]) ? 2 : co.some((v) => v > STEPS_PPM[0]) ? 1 : 0
    const keeps = level > 0 && co.some((v) => v > STEPS_PPM[level - 1] * BACK)
    if (wants > level) { level = wants as 1 | 2 | 3; since = s } else if (wants < level && !keeps && s - since > HOLD_S) { level = (level - 1) as 0 | 1 | 2; since = s }
    air += ((1.1 + FANS_AT[level] * 0.34 + (present > 0 && !jam ? 0.4 : 0)) - air) * (DT_S / 90)
    for (let z = 0; z < ZONES; z++) {
      const made = present * each * (1 + 0.12 * Math.sin(s / 61 + z * 2)), k = Math.min(0.9, (air * DT_S) / ZONE_M)
      co[z] += (made * 62 * DT_S) / (AREA_M2 * ZONE_M) * 12 + ((z === 0 ? 3 : co[z - 1]) - co[z]) * k
      // The van stands in the third zone; its smoke goes the way of the air.
      const smoky = smoke && t < SMOKE[0] + 2400 && z === 2 ? 0.02 : 0
      soot[z] += smoky * DT_S + ((z === 0 ? 0 : soot[z - 1]) - soot[z]) * k
    }
    if (s < 0 || s % 60 !== 0) continue
    const mouth = 0.18 + 0.82 * daylight(t), deep = t < 6 * 3600 || t > 22.5 * 3600 ? 0.3 : 0.55, fans = FANS_AT[level]
    const kw = REST_KW + fans * FAN_KW + (LAMPS * LAMP_W * (0.3 * (smoke ? 1 : mouth) + 0.7 * (smoke ? 1 : deep))) / 1000
    out.push({
      s: t, phase: smoke ? 'smoke' : jam ? 'jam' : t < 6 * 3600 || t > 22.5 * 3600 ? 'night' : 'normal', vehH, speedKmh, co: [...co], vis: soot.map((v) => Math.max(8, 100 - v * 1000)),
      airMS: air, level, fans, mouth: smoke ? 1 : mouth, inside: smoke ? 1 : deep, kva: kw / 0.92,
    })
  }
  return out
}
let day: TunnelMoment[] | null = null
/** The tunnel at a second of its day. */
export const tunnelMoment = (s: number): TunnelMoment => { day ??= live(); return day[Math.min(day.length - 1, Math.floor((((s % 86_400) + 86_400) % 86_400) / 60))] }
/** Which second of the tunnel's day it is now. */
export const tunnelSecond = (tMs: number): number => (((tMs / 1000) % TUNNEL_DAY_S) / TUNNEL_DAY_S) * 86_400

const r1 = (v: number): number => Math.round(v * 10) / 10
const clock = (s: number): string => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`

export function tunnelAnswer(m: TunnelMoment, updated: string): unknown {
  const smoke = m.phase === 'smoke', all = { clock: clock(m.s), phase: m.phase, simulated: true, updated }
  const each = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i))
  return {
    simulated: true, clock: all.clock, phase: m.phase,
    devices: [
      { id: 'tunnel', ...all, level: m.level, veh_h: m.vehH, speed_kmh: m.speedKmh, air_ms: r1(m.airMS), co_max_ppm: Math.round(Math.max(...m.co)) },
      // They start in pairs from the mouth inwards.
      ...each(FANS, (i) => { const on = i < m.fans; return { id: `fan-${i + 1}`, ...all, running: on, rpm: on ? 1470 : 0, kw: on ? FAN_KW : 0 } }),
      ...each(ZONES, (z) => ({ id: `co-${z + 1}`, ...all, ppm: Math.round(m.co[z]), label: `${Math.round(m.co[z])} ppm` })),
      ...each(ZONES, (z) => ({ id: `no2-${z + 1}`, ...all, ppm: r1(m.co[z] * 0.013) })),
      ...each(ZONES, (z) => ({ id: `visibility-${z + 1}`, ...all, pct: Math.round(m.vis[z]) })),
      ...each(ZONES, (z) => ({ id: `air-${z + 1}`, ...all, ms: r1(m.airMS), label: `${r1(m.airMS)} m/s` })),
      ...each(4, (i) => ({ id: `damper-${i + 1}`, ...all, open: smoke })),
      { id: 'lamps-mouth', ...all, pct: Math.round(m.mouth * 100) },
      { id: 'lamps-inside', ...all, pct: Math.round(m.inside * 100) },
      { id: 'transformer', ...all, kva: Math.round(m.kva), load_pct: Math.round((m.kva / RATED_KVA) * 100), label: `${Math.round(m.kva)} kVA` },
      { id: 'lanes', ...all, state: smoke ? 'closed' : m.phase === 'jam' ? 'slow' : 'open' },
      { id: 'way-out', ...all, state: smoke ? 'follow' : 'ready' },
    ],
  }
}
export const simulateTunnelDay = (tMs: number): unknown => tunnelAnswer(tunnelMoment(tunnelSecond(tMs)), new Date(tMs).toISOString())
