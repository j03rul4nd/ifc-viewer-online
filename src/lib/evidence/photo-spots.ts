// ─── Where each photo is in the world ────────────────────────────────────────
// For the map of the photos. What a person said wins over what the phone says,
// and the walk somebody drew over nothing; each place keeps where it comes from.
// It only reads: the models are taken as they were left the last time they were
// read, because a map of all the projects cannot open all their files.

import { newest } from '../workspace/projects/lines'
import { streamOf, type Project } from '../workspace/projects/model'
import { compassOf, fieldOf, lookOf, whenOf, whereOf } from './facts'
import { frameOf, type Frame } from './frame'
import { movedFrame, positionsFor } from './positions'
import { placesOf } from './rows'
import { evidenceOf, mapOf, siteModelKept } from './store'
import type { Fact, Proof } from './types'
import { walkPlaces } from './walk'
import { settledFrame } from './world'

export interface Spot {
  /** Of this photo in this project: the same photo may be in two. */
  key: string
  projectId: string
  p: Proof
  lat: number; lon: number
  when: Fact<string> | null
  /** Where the place comes from, and how far off it may be. */
  where: Omit<Fact<unknown>, 'value'>
  /** Which way it looked, in degrees clockwise from the north. */
  look: Fact<number> | null
  /** How wide it sees, in degrees. */
  field: number
}
export interface Spots { spots: Spot[]; /** How many of each project do not say where they are. */ nowhere: Map<string, number> }

export const spotKey = (projectId: string, id: string): string => `${projectId}|${id}`

/** From what is known of a project to the places of its photos. */
export function spotsIn(projectId: string, proofs: readonly Proof[], frame: Frame | null): { spots: Spot[]; nowhere: number } {
  const walked = walkPlaces(proofs, (p) => whereOf(p, frame)), spots: Spot[] = []
  let nowhere = 0
  for (const p of proofs) {
    const own = p.read.place, on = walked.get(p.id) ?? whereOf(p, frame), said = on && on.how !== 'device-place' ? on : null, world = said && frame?.toWorld(said.value)
    // The phone gives the world itself: going through the plan would only add its error.
    const at = world ?? own
    if (!at || !Number.isFinite(at.lat) || !Number.isFinite(at.lon)) { nowhere++; continue }
    const seen = lookOf(p, frame), look: Fact<number> | null = seen && frame ? { ...seen, value: (((seen.value - frame.northDeg) % 360) + 360) % 360 }
      : compassOf(p)
    spots.push({
      key: spotKey(projectId, p.id), projectId, p, lat: at.lat, lon: at.lon, when: whenOf(p), look, field: fieldOf(p).h,
      where: world && said ? { from: said.from, how: said.how, margin: said.margin === null || !frame || frame.margin === null ? null : said.margin + frame.margin } : { from: 'file', how: 'device-place', margin: own?.errorM ?? null },
    })
  }
  return { spots, nowhere }
}

/** How the project falls on the world: what somebody pressed on the map, or what its models of today say. */
export async function frameKept(project: Project): Promise<Frame | null> {
  const put = (await mapOf(project.id))?.place, hand = put && settledFrame(put.pairs)
  if (hand) return hand
  const moved = positionsFor((await placesOf(project.id)).rows, newest(project)), all: Frame[] = []
  for (const d of newest(project)) { const m = await siteModelKept(d.id), f = m && frameOf(m.geo), p = moved.get(streamOf(d)); if (f) all.push(p ? movedFrame(f, p) : f) }
  return all.find((f) => f.margin !== null) ?? all[0] ?? null
}

export async function spotsOf(projects: readonly Project[]): Promise<Spots> {
  const spots: Spot[] = [], nowhere = new Map<string, number>()
  for (const one of await Promise.all(projects.map(async (p) => { const { proofs } = await evidenceOf(p.id); return { id: p.id, ...(proofs.length ? spotsIn(p.id, proofs, await frameKept(p)) : { spots: [], nowhere: 0 }) } }))) {
    spots.push(...one.spots); if (one.nowhere) nowhere.set(one.id, one.nowhere)
  }
  return { spots, nowhere }
}
