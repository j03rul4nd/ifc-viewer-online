// The models that one issue needs, open in one scene: the ones that have its
// elements, and not always the newest file of the project. The ones of the issue
// before stay open and hidden, while they fit.

import { localCdeStore } from '../../../../lib/workspace/cde/store'
import type { CdeFile } from '../../../../lib/workspace/cde/model'
import { homeOf, type Home } from '../../../../lib/workspace/bcf/home'
import type { Ids } from '../../../../lib/workspace/bcf/where'
import type { Issue } from '../../../../lib/workspace/issues/model'
import { latestIn, type Project } from '../../../../lib/workspace/projects/model'
import { officialStreams } from '../../../../lib/workspace/projects/lines'
import { keptFile } from '../../../../lib/workspace/projects/store'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { placingOf } from '../../../../lib/evidence/positions'
import type { Send } from '../../studio/useViewer'
import { extraOpen, MANY, roomNow } from '../round/viewer/scene'

export interface Need { file: CdeFile; /** Its version, when it is known. */ d?: string }

/** Where they are, and otherwise the file that always opened. */
export async function needOf(i: Issue, p: Project | undefined, usual: CdeFile, ids: Ids): Promise<{ need: Need[]; home: Home | null }> {
  const home = p ? await homeOf(i, p, ids).catch(() => null) : null, need: Need[] = []
  for (const d of home?.in ?? []) { const file = await keptFile(d.fileId); if (file) need.push({ file, d: d.id }) }
  // It names no piece: it is of the models that somebody said, or of all of them, as they are now, while they fit.
  if (!need.length && p && !i.elements.length) {
    const of = i.models?.length ? i.models : officialStreams(p), l: Need[] = []
    for (const s of of) { const d = latestIn(p, s), f = d && await keptFile(d.fileId); if (f) l.push({ file: f, d: d.id }) }
    l.sort((a, b) => Number(b.file.id === usual.id) - Number(a.file.id === usual.id))
    const room = roomNow(); let sum = 0
    const fit = l.filter((n, k) => { if (k && (k >= MANY || sum + n.file.size > room)) return false; sum += n.file.size; return true })
    if (fit.length) return { need: fit, home }
  }
  return { need: need.length ? need : [{ file: usual, d: p?.deliveries.find((d) => d.fileId === usual.id)?.id }], home }
}

export class Models {
  private open = new Map<string, { model: string; size: number; seen: boolean }>()
  constructor(private send: Send, private paper: string) {}

  /** False when none of them could be opened. */
  async show(need: readonly Need[], p: Project | undefined): Promise<boolean> {
    let got = 0
    for (const { file, d } of need) {
      const was = this.open.get(file.id)
      // The last ones used, last: what is closed for room is what nobody looks at.
      if (was) { this.open.delete(file.id); this.open.set(file.id, was); if (!was.seen) await this.see(was, true); got++; continue }
      const bytes = await (await localCdeStore.getBlob(file.id).catch(() => null))?.arrayBuffer().catch(() => null)
      const r = bytes ? await this.send('load-bytes', { name: file.name, bytes, ...(this.open.size ? { frame: false } : {}) }, [bytes]) : { ok: false, modelId: undefined }
      if (!r.ok) continue
      // Without a name nothing can be told to it, and it stays as it is.
      if (r.modelId) this.open.set(file.id, { model: r.modelId, size: file.size, seen: true })
      const placing = r.modelId && d && p && isSiteOn() ? placingOf((await import('../../../../lib/evidence/seats').then((m) => m.signsNow(p)).catch(() => null))?.get(d)) : null
      if (placing) await this.send('place-model', { modelId: r.modelId, placing })
      if (!got++) await this.send('set-background', { background: this.paper })
    }
    if (!got) return false
    const now = new Set(need.map((n) => n.file.id))
    for (const [id, m] of this.open) if (m.seen && !now.has(id)) await this.see(m, false)
    for (const id of extraOpen([...this.open], (x) => this.open.get(x)?.size ?? 0)) { if (now.has(id)) continue; void this.send('remove-model', { modelId: this.open.get(id)!.model }); this.open.delete(id) }
    return true
  }
  private async see(m: { model: string; seen: boolean }, visible: boolean): Promise<void> { m.seen = visible; await this.send('model-visible', { modelId: m.model, visible }) }
}
