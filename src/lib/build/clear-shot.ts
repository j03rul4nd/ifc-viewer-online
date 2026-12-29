// The buildings around come up where one was looking from: the eye ends inside a
// neighbour, or behind its wall. The way of looking stays when the job is seen;
// if not, it goes up little by little, and then round, until it is.

export interface Vec { x: number; y: number; z: number }
export interface Shot { position: Vec; target: Vec }
export interface Box { min: Vec; max: Vec }
/** Which part of these points a neighbour hides, 0 to 1, looking like this. */
export type Hidden = (from: Shot, points: readonly Vec[]) => number

/** Seen well enough: a corner behind a neighbour is how a job in a street looks. */
export const ENOUGH = 0.25
const HIGH = [0, 30, 42, 54, 66, 78], ROUND = [0, 45, -45, 90, -90, 180], rad = Math.PI / 180

/** Points of the job itself: its corners, a little inside, and the middle of its top and of its sides. */
export function pointsOf(b: Box): Vec[] {
  const at = (x: number, y: number, z: number): Vec => ({ x: b.min.x + (b.max.x - b.min.x) * x, y: b.min.y + (b.max.y - b.min.y) * y, z: b.min.z + (b.max.z - b.min.z) * z })
  const out = [at(0.5, 1, 0.5), at(0.5, 0.5, 0.5)]
  for (const y of [0.25, 0.95]) for (const x of [0.05, 0.95]) for (const z of [0.05, 0.95]) out.push(at(x, y, z))
  return out
}

const mid = (b: Box): Vec => ({ x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 }), sizeOf = (b: Box): number => Math.hypot(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z)
/** Nearly from above, and high: over the roofs of a city. */
function above(now: Shot, b: Box): Shot {
  const c = mid(b), far = sizeOf(b) * 4 + 100, a = Math.atan2(now.position.z - now.target.z, now.position.x - now.target.x), e = 82 * rad
  return { target: c, position: { x: c.x + Math.cos(a) * Math.cos(e) * far, y: c.y + Math.sin(e) * far, z: c.z + Math.sin(a) * Math.cos(e) * far } }
}

/** The first way of looking from which the job is seen, or the one that hides it least. Null: the one there is will do. */
export function clearShot(now: Shot, box: Box, hidden: Hidden): Shot | null {
  const points = pointsOf(box), was = hidden(now, points)
  if (was <= ENOUGH) return null
  const c = mid(box), size = sizeOf(box), d = { x: now.position.x - now.target.x, y: now.position.y - now.target.y, z: now.position.z - now.target.z }
  const far = Math.min(Math.max(Math.hypot(d.x, d.y, d.z), size * 1.4), size * 4), turn = Math.atan2(d.z, d.x), up = Math.atan2(d.y, Math.hypot(d.x, d.z)) / rad
  let best: Shot | null = null, least = was
  for (const h of HIGH) {
    if (h && h <= up) continue
    const e = (h || Math.max(up, 5)) * rad
    for (const r of ROUND) {
      if (!h && !r) continue
      const a = turn + r * rad, s: Shot = { target: c, position: { x: c.x + Math.cos(a) * Math.cos(e) * far, y: c.y + Math.sin(e) * far, z: c.z + Math.sin(a) * Math.cos(e) * far } }, n = hidden(s, points)
      if (n <= ENOUGH) return s
      if (n < least) { least = n; best = s }
    }
  }
  return best
}

interface Camera { updateMatrixWorld(force?: boolean): void }
interface Viewer {
  getCameraViewpoint(): Shot | null; setCameraLookAt(position: Vec, target: Vec, animate?: boolean): void; getModelBounds(id?: string): { center: Vec; size: Vec } | null
  projectToScreen(points: Vec[]): Array<{ x: number; y: number }>; splatHost(): { camera(): Camera; canvas: { getBoundingClientRect(): { left: number; top: number } } } | null
}
interface City {
  buildingPointAt(x: number, y: number): Vec | null; pickContextFeature(x: number, y: number): { id: string; kind: string } | null
  setHiddenFeatures(ids: readonly string[]): void; settled(): Promise<void>
}
type Seen = { how: 'seen' | 'moved' } | { how: 'covered'; /** What the map has standing on the job, by its own names. */ by: string[] }

/** Looks for it with the viewer itself, between two pictures: nobody sees it look. Then goes there. */
export function seeTheJob(v: Viewer, city: City, models: readonly string[], /** Without going anywhere: more neighbours are still to come. */ stay = false): Seen {
  const now = v.getCameraViewpoint(), boxes = models.flatMap((m) => { const b = v.getModelBounds(m), to = (k: 1 | -1): Vec => ({ x: b!.center.x + k * b!.size.x / 2, y: b!.center.y + k * b!.size.y / 2, z: b!.center.z + k * b!.size.z / 2 }); return b ? [{ min: to(-1), max: to(1) }] : [] })
  const host = v.splatHost(); if (!now || !boxes.length || !host) return { how: 'seen' }
  const all = (k: 'min' | 'max', f: (...n: number[]) => number): Vec => ({ x: f(...boxes.map((b) => b[k].x)), y: f(...boxes.map((b) => b[k].y)), z: f(...boxes.map((b) => b[k].z)) })
  const at = host.canvas.getBoundingClientRect(), look = (s: Shot): void => { v.setCameraLookAt(s.position, s.target, false); host.camera().updateMatrixWorld(true) }
  const box = { min: all('min', Math.min), max: all('max', Math.max) }, by = new Set<string>(); let least = 1
  const hidden: Hidden = (s, points) => {
    look(s); const px = v.projectToScreen([...points]).map((q) => [at.left + q.x, at.top + q.y] as const)
    const behind = points.map((p, i) => { const hit = city.buildingPointAt(...px[i]); return !!hit && Math.hypot(hit.x - s.position.x, hit.y - s.position.y, hit.z - s.position.z) < Math.hypot(p.x - s.position.x, p.y - s.position.y, p.z - s.position.z) - 0.5 })
    // From nearly above, what hides the job stands on it.
    if (s.position.y - s.target.y > Math.hypot(s.position.x - s.target.x, s.position.z - s.target.z) * 4) behind.forEach((b, i) => { const f = b ? city.pickContextFeature(...px[i]) : null; if (f?.kind === 'building') by.add(f.id) })
    const n = behind.filter(Boolean).length / points.length; least = Math.min(least, n); return n
  }
  // While they come, one look from above says what stands on it: going round it all takes a second or more.
  const to = stay ? (hidden(now, pointsOf(box)) > ENOUGH && hidden(above(now, box), pointsOf(box)), null) : clearShot(now, box, hidden)
  // Seen from nowhere: no way of looking is worth moving for.
  if (least > ENOUGH && by.size) { look(now); return { how: 'covered', by: [...by] } }
  look(now); if (!to || stay) return { how: 'seen' }
  v.setCameraLookAt(to.position, to.target, true); return { how: 'moved' }
}

/** The city takes long to be whole, and what stands on the job comes with its first houses: looks now and then, and does not wait for the end. */
export function whileItComes(look: () => Promise<number>, free: () => boolean, every = 1500): () => Promise<number> {
  let n = 0, busy: Promise<void> | null = null
  // Found once, the city takes it away in its own time: looking again would only make it later.
  const id = setInterval(() => { if (!busy && !n && free()) busy = look().then((k) => { n += k }, () => undefined).then(() => { busy = null }) }, every)
  return async () => { clearInterval(id); await busy; return n }
}

/** The map draws what stands there today. Where the job goes, that is not drawn while it is looked at: says how many it left out. */
export async function clearTheJob(v: Viewer, city: City, models: readonly string[], hide: (more: readonly string[]) => readonly string[], left: () => boolean, /** Only sets aside, and does not wait. */ once = false): Promise<number> {
  const out = new Set<string>()
  for (let turn = 0; turn < 3; turn++) {
    const s = seeTheJob(v, city, models, once); if (s.how !== 'covered') break
    const more = s.by.filter((id) => !out.has(id)); if (!more.length) break
    for (const id of more) out.add(id)
    city.setHiddenFeatures(hide(more)); if (once) break
    await city.settled(); if (left()) break
  }
  return out.size
}
