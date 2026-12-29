// The requests of the projects of the company that are not on this computer. Only
// the small part where they live is read, and once for each change of the project.
import { paidApi } from '../../cloud/paid-client'
import type { ApiShared } from '../../cloud/paid-client'
import type { Row } from '../../evidence/rows'
import { unzipped } from '../projects/full-backup'
import { asksIn, type Ask } from './ask'

/** The part has photos listed too: more than this is not read just to look. */
const MAX = 8 * 1024 * 1024
const read = new Map<string, Promise<Ask[]>>()

async function one(id: string): Promise<Ask[]> {
  const now = await paidApi.sharedNow(id, 0)
  if (!now.ok || now.value.same) throw new Error('unread')
  const p = now.value.parts.find((x) => x.n === `site/${encodeURIComponent(id)}.gz`)
  if (!p || p.s > MAX) return []
  const at = await paidApi.readParts(id, [p.h]), url = at.ok ? at.value.parts.find((x) => x.h === p.h)?.url : undefined, res = url ? await fetch(url) : null
  if (!res?.ok) throw new Error('unread')
  const rows = (unzipped(new Uint8Array(await res.arrayBuffer())) as { places?: unknown }).places
  return Array.isArray(rows) ? asksIn(rows.filter((r): r is Row => !!r && typeof r === 'object' && (r as Row).kind as string === 'ask' && Array.isArray((r as Row).said)).map((r) => ({ ...r, projectId: id }))) : []
}
/** One that cannot be read now says nothing, and is asked again the next time. */
export async function asksAway(list: readonly ApiShared[]): Promise<Ask[]> {
  const out: Ask[] = []
  for (const s of list) {
    const k = `${s.id}@${s.rev}`
    let p = read.get(k)
    if (!p) { for (const old of [...read.keys()]) if (old.startsWith(`${s.id}@`)) read.delete(old); p = one(s.id); read.set(k, p); p.catch(() => read.delete(k)) }
    out.push(...await p.catch(() => []))
  }
  return out
}
