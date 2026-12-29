// The part of ./said as it travels, and what the project of the company has,
// against which it is known what is still to say.
import { bytesOf, unzipped, zipped } from '../projects/copy/zip'
import { readIssue } from '../issues/model'
import type { ApiPart } from '../../cloud/paid-client'
import type { WorkItem } from '../work/model'
import { talkOf } from '../live/talk'
import type { Row } from '../../evidence/rows'
import type { Has, SaidPart } from './said'
import type { Values } from './twice'

export const saidBlob = (p: SaidPart): Blob => zipped(p)
/** Null when it is not one of ours: it says nothing, and stops nobody. */
export const gunzipSaid = async (b: Blob): Promise<unknown> => { const bytes = await bytesOf(b); try { return unzipped(bytes) } catch { return null } }

export async function whatTheyHave(id: string, theirs: readonly ApiPart[], read: (p: ApiPart) => Promise<Blob>): Promise<Has> {
  const open = async (n: string): Promise<unknown> => { const p = theirs.find((x) => x.n === n); return p ? unzipped(await bytesOf(await read(p))) : null }
  const [a, b, c] = [await open('projects.gz') as { tracked?: unknown[] } | null, await open('workspace.gz') as { work?: WorkItem[] } | null, await open(`site/${encodeURIComponent(id)}.gz`) as { places?: Row[] } | null]
  return { issues: (a?.tracked ?? []).flatMap((x) => readIssue(x) ?? []), work: Array.isArray(b?.work) ? b.work : [], talk: talkOf(Array.isArray(c?.places) ? c.places : []) }
}

/** What is here, is not in the company and cannot go: by thing. `goes`: the new issues that did go as words of this person. */
export function heldIn(mine: Values, theirs: Values, goes: ReadonlySet<string>, title: (thing: string) => string | null): Array<{ thing: string; title: string }> {
  const out: Array<{ thing: string; title: string }> = []
  for (const [thing, v] of mine) {
    const t = theirs.get(thing); if (goes.has(thing) || (t && Object.entries(v).every(([k, x]) => t[k as keyof typeof t] === x))) continue
    const name = title(thing); if (name !== null) out.push({ thing, title: name })
  }
  return out.slice(0, 200)
}
