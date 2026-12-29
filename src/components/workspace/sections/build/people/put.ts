// Something is put on a day, or on a piece: it is written where that kind of thing
// lives, and beside it where in the job it was. One undo takes all of it away.

import { tellRows, untellRows } from '../../../../../lib/evidence/rows'
import { changeIssue } from '../../../../../lib/workspace/issues/store'
import { addView } from '../../../../../lib/workspace/issues/model'
import type { As, OnBar } from '../../../../../lib/workspace/build-people/said'
import { workRow } from '../../../../../lib/workspace/work/extra'
import { bring } from '../../../attach/bring'
import { make, type Draft, type Made } from '../../all-work/make'
import type { Pressed } from '../lanes'

/** What can be put, in the order it is offered. `ask`: to find out. */
export type What = 'task' | 'review' | 'ask' | 'note' | 'issue' | 'stage'
export const kindOf = (w: What): Draft['kind'] => (w === 'issue' ? 'problem' : w === 'ask' ? 'question' : 'task')
const AS: Partial<Record<What, As>> = { note: 'note', review: 'review', stage: 'stage' }

export interface Putting { projectId: string; at: Pressed; what: What; /** Its stage. */ stage?: string; begins: string; files: readonly File[]; picture: Promise<Blob | null> }

/** Small enough to keep one with each thing: a screen of now is several megabytes. */
async function smaller(b: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(b).catch(() => null); if (!bmp) return b
  const k = Math.min(1, 1280 / bmp.width), c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')?.drawImage(bmp, 0, 0, c.width, c.height); bmp.close()
  return new Promise((res) => c.toBlob((x) => res(x ?? b), 'image/webp', 0.82))
}
const asUrl = (b: Blob): Promise<string> => new Promise((res, no) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = no; r.readAsDataURL(b) })

/** Null: it was not saved. */
export async function put(all: Parameters<typeof make>[0], d: Draft, p: Putting): Promise<Made | null> {
  const { at, what } = p, as = AS[what], first = at.pieces[0]
  // The day that was written wins over the one that was pressed; a note has no day to be done by.
  const day = what === 'note' ? d.due || at.day : at.day
  const on: OnBar = {
    day, ...(at.to && what !== 'note' && at.to > day ? { to: at.to } : {}), ...(at.pieces.length ? { pieces: at.pieces.map((x) => ({ g: x.guid, n: x.name, m: x.model })), d: first.delivery } : {}),
    ...(at.tasks.length ? { tasks: at.tasks, m: first?.model ?? '' } : {}), ...(p.begins ? { begins: p.begins } : {}),
  }
  const made = await make(all, {
    ...d, kind: kindOf(what), projectId: p.projectId, ...(what === 'note' ? { due: undefined, start: undefined, who: [] } : {}),
    ...(what === 'review' ? { who: [], more: { kind: 'review' as const, reviewers: d.who.map((who) => ({ who, state: 'pending' as const })) } } : {}),
    ...(what === 'stage' ? { start: d.start ?? at.day, due: d.due && d.due >= (d.start ?? at.day) ? d.due : at.to ?? at.day } : {}),
    ...(what === 'issue' ? { about: { elements: at.pieces.map((x) => ({ g: x.guid, n: x.name })), ...(first ? { model: first.model } : {}) } } : {}),
  })
  if (!made) return null
  const said = await tellRows(p.projectId, all.me, 'person', [{ id: workRow(made.key), kind: 'work', set: { on, ...(as ? { as } : {}), ...(p.stage ? { in: p.stage } : {}) } }])
  // Without where it is, it would be somewhere else in the job: neither of the two.
  if (said === null) { await made.undo(); return null }
  let there = true, drop: (() => Promise<unknown>) | null = null
  void p.picture.then(async (b) => {
    if (!there) return
    const spot = made.spot!, small = b && await smaller(b)
    if (what === 'issue') { if (small) { const guid = crypto.randomUUID(), url = await asUrl(small); if (there) await changeIssue(spot.id, (i) => addView(i, { guid, componentGuids: at.pieces.map((x) => x.guid) }), { [guid]: url }) }; bring(p.projectId, spot, p.files); return }
    bring(p.projectId, spot, p.files); if (!small) return
    // Not a photo of the site: a `.jpg` would be taken for one.
    const seen = new File([small], `${at.day}${first?.name ? ` ${first.name.replace(/[\\/:*?"<>|]/g, ' ')}` : ''}.${small.type === 'image/webp' ? 'webp' : 'png'}`, { type: small.type }), { attachFiles, undoBrought } = await import('../../../../../lib/evidence/attach')
    const got = await attachFiles(p.projectId, [seen], spot, all.me), away = (): Promise<unknown> => undoBrought(p.projectId, got); if (there) drop = away; else await away()
  }).catch(() => { /* the line is kept: the picture was only to help */ })
  return { ...made, undo: async () => { there = false; await drop?.(); return (await made.undo()) && untellRows(p.projectId, said) } }
}
