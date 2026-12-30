// ─── The example, ready made ─────────────────────────────────────────────────
// Everything that scripts/example/make-pack.mjs left done by the program: it is
// asked for only when somebody opens the example, read in their language, moved to
// the days of now and put in place as the copy of a project. Nothing is worked out
// here, and that is why it takes a moment (docs/FIRST_MINUTE.md, 1).

import { keyOf, type KeyParts } from '../../../covers/keys'
import type { Picture } from '../../../covers/store'
import { checkKey, readProjects } from '../../projects/model'
import type { Entries } from '../../projects/copy/zip'
import url from './corner.zip?url'
import { calledNow, namedIn, renamed, type Renamed } from './storeys'
import { wordIn } from './words'

const DAY = 86_400_000
/** What a text of the example becomes: its marks in words, and its days so many later. In a JSON, and in the XML that is inside of one. */
export function said(text: string, w: (key: string) => string, days: number): string {
  return text
    .replace(/§([\w.]+)§/g, (_, k: string) => w(k))
    .replace(/\b(20\d\d-\d\d-\d\d)(?=[T"])/g, (d) => new Date(Date.parse(`${d}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10))
    // The days of the plan are numbers: `["guid",from,to]`.
    .replace(/(\["[\w$]{22}",)(\d{5}),(\d{5})\]/g, (_, g: string, a: string, b: string) => `${g}${Number(a) + days},${Number(b) + days}]`)
}
export const localDay = (d = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const daysTo = (day: string, today: string): number => Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / DAY)

export interface Ready { entries: Entries; pictures: Array<{ picture: Omit<Picture, 'image' | 'row'>; image: () => Promise<Blob>; row?: () => Promise<Blob> }>; projectId: string; deliveryId: string }
/** `z`: the pack. Its entries, as the copy of a project has them. */
export async function readPack(z: Blob, locale: string, today = localDay()): Promise<Ready> {
  const { bytesOf, openZip, unzipped, zipped } = await import('../../projects/copy/zip'), open = await openZip(z); if (!open || open.cut) throw new Error('the example came cut short')
  const text = async (n: string): Promise<string> => (await open.entries.get(n)!()).text(), days = daysTo((JSON.parse(await text('example.json')) as { day: string }).day, today), w = wordIn(locale)
  // The storeys have their name in the language, in the files as well: they are other files then, and are called so everywhere.
  const files = new Map<string, Renamed>(); if (w('floor') !== wordIn('en')('floor')) await Promise.all([...open.entries].filter(([n]) => n.startsWith('files/')).map(async ([n, get]) => { files.set(n, await renamed(await get(), locale)) }))
  const called = (s: string): string => (files.size ? calledNow(namedIn(s, locale), [...files.values()]) : s)
  // The requirements are another text in each language, and what was checked against them is called by it.
  const raw = called(await text('projects.json')), was = (JSON.parse(raw) as { projects: Array<{ check: Parameters<typeof checkKey>[0] }> }).projects[0].check, now = readProjects(JSON.parse(said(raw, w, days)))[0]
  const from = checkKey(was), to = checkKey(now.check), read = (s: string): string => said(called(s), w, days).split(from).join(to)
  const entries = new Map<string, () => Promise<Blob>>(), covers = JSON.parse(read(await text('covers.json'))) as Array<Omit<Picture, 'image' | 'row'> & { type: string; row?: true; /** What its name is made of. */ parts: KeyParts }>
  for (const [n, get] of open.entries) {
    if (/^(covers|example)(\/|\.json$)/.test(n)) continue
    if (n === 'projects.json' || n === 'workspace.json') entries.set(n, async () => new Blob([read(await text(n))]))
    else if (n.endsWith('.json')) entries.set(n.replace(/\.json$/, '.gz').split(from).join(to), async () => zipped(JSON.parse(read(await text(n)))))
    else if (files.has(n)) entries.set(n, async () => files.get(n)!.file)
    else if (files.size && n.startsWith('snapshots/')) entries.set(n, async () => zipped(JSON.parse(called(JSON.stringify(unzipped(await bytesOf(await get())))))))
    else entries.set(n, get)
    // The photo that is looked at is also its original.
    if (/^photos\/.*\/work$/.test(n)) entries.set(n.replace(/work$/, 'original'), get)
  }
  const last = now.deliveries[now.deliveries.length - 1]
  return { entries, projectId: now.id, deliveryId: last.id, pictures: covers.map(({ type, row, parts, ...picture }, i) => { const of = (n: string) => async (): Promise<Blob> => new Blob([await open.entries.get(n)!()], { type }); return { picture: { ...picture, key: keyOf(parts), at: Date.now() }, image: of(`covers/${i}.webp`), ...(row ? { row: of(`covers/${i}-row.webp`) } : {}) } }) }
}

/** Null: it could not be brought or kept. Whoever calls takes away what is left (../example). */
export async function putCorner(locale: string, o: { signal?: AbortSignal } = {}): Promise<{ projectId: string; deliveryId: string; /** What nobody is waiting for: the two papers. */ rest: () => Promise<void> } | null> {
  const [r, { bringEntries }, { putPicture }] = await Promise.all([fetch(url, { signal: o.signal }), import('../../projects/full-backup'), import('../../../covers/store')])
  if (!r.ok) return null
  const today = localDay(), p = await readPack(await r.blob(), locale, today)
  const [got] = await Promise.all([bringEntries(p.entries), ...p.pictures.map(async (x) => putPicture({ ...x.picture, image: await x.image(), ...(x.row ? { row: await x.row() } : {}) }).catch(() => undefined))])
  if (!got.ok || o.signal?.aborted) return null
  return { projectId: p.projectId, deliveryId: p.deliveryId, rest: async () => {
    const [{ deliveryNote, minutes }, { attachFiles }] = await Promise.all([import('./papers'), import('../../../evidence/attach')]), w = wordIn(locale), before = (n: number): string => localDay(new Date(Date.now() - n * DAY))
    await attachFiles(p.projectId, [deliveryNote(w, before(2))], null, 'Leila'); await attachFiles(p.projectId, [minutes(w, before(1))], null, 'Marta')
  } }
}
