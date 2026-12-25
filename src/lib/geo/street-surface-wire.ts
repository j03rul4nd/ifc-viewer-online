// ─── street-surface-wire ──────────────────────────────────────────────────────
// The streets of a district as flat arrays, to go to a worker and back.
//
// A district is a hundred thousand small `{ x, y }` objects. Handed to
// `postMessage` as they are, the browser copies them in one long task on the
// very thread the worker was meant to free. Packed here a piece at a time, they
// are transferred instead, which costs nothing whatever their number.
//
// Coordinates stay in 64 bits: what the worker reads is bit for bit what the
// main thread wrote, so both solve the same streets to the last millimetre.
//
// PURE: no DOM, no worker. The round trip is tested without one.

import {
  asphaltTest, type KerbLine, type P2, type StreetSurfaceInput, type StreetSurfaces, type SurfacePolygon,
} from './street-surface'
import type { Steps } from './steps'

/** Numbers in writing order, and the keys they point at. */
export interface Packed { data: Float64Array; keys: string[] }

/** How many rings are copied before the thread may be handed back. */
const BATCH = 400

class Writer {
  private data = new Float64Array(1 << 16)
  private n = 0
  private readonly index = new Map<string, number>()
  num(v: number): void {
    if (this.n === this.data.length) {
      const more = new Float64Array(this.data.length * 2)
      more.set(this.data)
      this.data = more
    }
    this.data[this.n++] = v
  }
  flag(v: boolean): void { this.num(v ? 1 : 0) }
  key(k: string): void {
    let at = this.index.get(k)
    if (at === undefined) this.index.set(k, at = this.index.size)
    this.num(at)
  }
  ring(ring: ReadonlyArray<P2>): void {
    this.num(ring.length)
    for (const p of ring) { this.num(p.x); this.num(p.y) }
  }
  nums(list: ReadonlyArray<number>): void {
    this.num(list.length)
    for (const v of list) this.num(v)
  }
  * list<T>(items: ReadonlyArray<T>, put: (item: T) => void): Steps<void> {
    this.num(items.length)
    for (let i = 0; i < items.length; i++) {
      put(items[i])
      if (i % BATCH === BATCH - 1) yield
    }
    yield
  }
  done(): Packed { return { data: this.data.slice(0, this.n), keys: [...this.index.keys()] } }
}

class Reader {
  private n = 0
  constructor(private readonly from: Packed) {}
  num(): number { return this.from.data[this.n++] }
  flag(): boolean { return this.num() === 1 }
  key(): string { return this.from.keys[this.num()] }
  ring(): P2[] {
    const out = new Array<P2>(this.num())
    for (let i = 0; i < out.length; i++) out[i] = { x: this.num(), y: this.num() }
    return out
  }
  nums(): number[] {
    const out = new Array<number>(this.num())
    for (let i = 0; i < out.length; i++) out[i] = this.num()
    return out
  }
  * list<T>(get: () => T): Steps<T[]> {
    const out = new Array<T>(this.num())
    for (let i = 0; i < out.length; i++) {
      out[i] = get()
      if (i % BATCH === BATCH - 1) yield
    }
    yield
    return out
  }
}

export function* packInput(input: StreetSurfaceInput): Steps<Packed> {
  const w = new Writer()
  yield* w.list(input.spans, (s) => {
    w.ring(s.centre); w.nums(s.halfWidths); w.flag(!!s.ring); w.key(s.key)
    w.nums(s.inset ?? [])
  })
  yield* w.list(input.caps, (c) => { w.num(c.at.x); w.num(c.at.y); w.num(c.radius) })
  yield* w.list(input.patches ?? [], (r) => w.ring(r))
  yield* w.list(input.pavement, (p) => { w.ring(p.ring); w.flag(p.firm) })
  yield* w.list(input.walks, (s) => { w.ring(s.centre); w.nums(s.halfWidths); w.key(s.key) })
  yield* w.list(input.walkCaps ?? [], (c) => { w.num(c.at.x); w.num(c.at.y); w.num(c.radius); w.key(c.key) })
  yield* w.list([...input.overPavement ?? []], (k) => w.key(k))
  yield* w.list(input.soft, (r) => w.ring(r))
  yield* w.list(input.floors ?? [], (f) => {
    w.ring(f.outer); w.key(f.key); w.flag(!!f.flat); w.flag(!!f.framed); w.num(f.holes.length)
    for (const h of f.holes) w.ring(h)
  })
  return w.done()
}

export function* unpackInput(from: Packed): Steps<StreetSurfaceInput> {
  const r = new Reader(from)
  const spans = yield* r.list(() => {
    const centre = r.ring(), halfWidths = r.nums(), ring = r.flag(), key = r.key(), inset = r.nums()
    return { centre, halfWidths, ring, key, inset: inset.length === 2 ? [inset[0], inset[1]] as const : undefined }
  })
  const caps = yield* r.list(() => ({ at: { x: r.num(), y: r.num() }, radius: r.num() }))
  const patches = yield* r.list(() => r.ring())
  const pavement = yield* r.list(() => ({ ring: r.ring(), firm: r.flag() }))
  const walks = yield* r.list(() => ({ centre: r.ring(), halfWidths: r.nums(), key: r.key() }))
  const walkCaps = yield* r.list(() => ({ at: { x: r.num(), y: r.num() }, radius: r.num(), key: r.key() }))
  const overPavement = new Set(yield* r.list(() => r.key()))
  const soft = yield* r.list(() => r.ring())
  const floors = yield* r.list(() => {
    const outer = r.ring(), key = r.key(), flat = r.flag(), framed = r.flag(), holes = new Array<P2[]>(r.num())
    for (let i = 0; i < holes.length; i++) holes[i] = r.ring()
    return { outer, holes, key, flat, framed }
  })
  return { spans, caps, patches, pavement, walks, walkCaps, overPavement, soft, floors }
}

export function* packSurfaces(s: StreetSurfaces): Steps<Packed> {
  const w = new Writer()
  const polygon = (p: SurfacePolygon): void => {
    w.ring(p.outer); w.num(p.holes.length)
    for (const h of p.holes) w.ring(h)
  }
  for (const group of [s.carriageway, s.walks, s.floors, s.borders]) {
    w.num(group.length)
    for (const c of group) { w.key(c.key); yield* w.list(c.polygons, polygon) }
  }
  yield* w.list(s.pavement, polygon)
  yield* w.list(s.kerbs, (k) => {
    w.ring(k.points); w.flag(k.closed); w.nums(k.kerbed.map(Number)); w.nums(k.ring.map(Number))
  })
  yield* w.list([...s.asphalt], ([id, rings]) => {
    w.key(id); w.num(rings.length)
    for (const path of rings) w.ring(path.map((p) => ({ x: p.X, y: p.Y })))
  })
  return w.done()
}

export function* unpackSurfaces(from: Packed): Steps<StreetSurfaces> {
  const r = new Reader(from)
  const polygon = (): SurfacePolygon => {
    const outer = r.ring(), holes = new Array<P2[]>(r.num())
    for (let i = 0; i < holes.length; i++) holes[i] = r.ring()
    return { outer, holes }
  }
  const groups = function* (): Steps<StreetSurfaces['walks']> {
    const out: StreetSurfaces['walks'] = []
    for (let n = r.num(); n > 0; n--) out.push({ key: r.key(), polygons: yield* r.list(polygon) })
    return out
  }
  const carriageway = yield* groups(), walks = yield* groups(), floors = yield* groups(), borders = yield* groups()
  const pavement = yield* r.list(polygon)
  const kerbs = yield* r.list((): KerbLine => ({
    points: r.ring(), closed: r.flag(), kerbed: r.nums().map(Boolean), ring: r.nums().map(Boolean),
  }))
  const asphalt = new Map(yield* r.list(() => {
    const id = r.key(), rings = new Array<Array<{ X: number; Y: number }>>(r.num())
    for (let i = 0; i < rings.length; i++) rings[i] = r.ring().map((p) => ({ X: p.x, Y: p.y }))
    return [id, rings] as const
  }))
  return { carriageway, pavement, walks, floors, borders, kerbs, asphalt, onCarriageway: asphaltTest(asphalt) }
}
