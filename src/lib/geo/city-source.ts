// ─── city-source ──────────────────────────────────────────────────────────────
// Where the first picture of a district comes from, when nobody can say how long
// the full answer will take.
//
// Overpass gives the most complete city, but it is a shared public service: on a
// busy evening a question of one node takes 40 s, and the whole map used to wait
// for it. Now the scene waits a few seconds; past them it is drawn from the best
// source that answers at once, and the full reply, still on its way, completes it.

import type { OsmBranch } from './provenance'

/** How long the scene waits for the full answer before drawing from another source. */
export const PATIENCE_MS = 10_000
/** With an older copy of this very place at hand there is less to wait for. */
export const PATIENCE_WITH_COPY_MS = 4_000
/** A server that says it is full asks to be left alone for a while. Asked again once. */
export const RETRY_AFTER_MS = 20_000

export interface CitySources {
  /** An older copy of this place kept in the browser. */
  kept: unknown | null
  /** The full question. Asked once, and once more if every server refuses it. */
  full(): Promise<unknown>
  /** The OpenStreetMap API: the same objects, inside the box only. */
  api(): Promise<unknown>
  /** The basemap's own tiles: a city without fine tags. */
  tiles(): Promise<unknown>
  sleep(ms: number): Promise<void>
}

export interface FirstCity {
  json: unknown
  branch: OsmBranch
  /** Drawn from the tiles: thinner, and labelled as such. */
  fallback: boolean
  /** The full answer, when the scene did not wait for it. Null if it never comes. */
  late: Promise<unknown | null> | null
}

export async function firstCity(s: CitySources): Promise<FirstCity> {
  type Asked = { ok: true; json: unknown } | { ok: false; error: unknown }
  const settle = (p: Promise<unknown>): Promise<Asked> => p.then(
    (json) => ({ ok: true as const, json }), (error: unknown) => ({ ok: false as const, error }))

  const asked = settle(s.full())
  const soon = await Promise.race([asked, s.sleep(s.kept ? PATIENCE_WITH_COPY_MS : PATIENCE_MS).then(() => null)])
  if (soon?.ok) return { json: soon.json, branch: 'osm-overpass', fallback: false, late: null }

  const late = asked.then(async (a) => {
    if (a.ok) return a.json
    await s.sleep(RETRY_AFTER_MS)
    const again = await settle(s.full())
    return again.ok ? again.json : null
  })

  if (s.kept) return { json: s.kept, branch: 'osm-cache', fallback: false, late }
  const api = await settle(s.api())
  if (api.ok) return { json: api.json, branch: 'osm-api', fallback: false, late }
  const tiles = await settle(s.tiles())
  if (tiles.ok) return { json: tiles.json, branch: 'omt', fallback: true, late }

  // Nothing answers at once: whatever is left of the full question is the only hope.
  const json = await late
  if (json) return { json, branch: 'osm-overpass', fallback: false, late: null }
  const a = await asked
  const why = (e: unknown): string => (e instanceof Error ? e.message : String(e))
  throw new Error(`${a.ok ? 'no answer' : why(a.error)} — fallback failed too: ${why(tiles.error)}`)
}

/**
 * Is the full answer worth drawing the district again for? Only when it brings
 * objects the scene lacks: a ski area's far runs, a river seen whole.
 */
export function cityGains(full: unknown, shown: unknown): boolean {
  const ids = (json: unknown): Set<string> => {
    const els = (json as { elements?: Array<{ type?: string; id?: unknown }> } | null)?.elements
    return new Set((Array.isArray(els) ? els : []).filter((e) => e.type !== 'node').map((e) => `${e.type}/${String(e.id)}`))
  }
  const have = ids(shown), all = ids(full)
  let missing = 0
  for (const id of all) if (!have.has(id)) missing++
  return missing > Math.max(5, all.size * 0.01)
}
