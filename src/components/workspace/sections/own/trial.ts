// What is being looked at and is not kept yet.

import { bringThings, type NotBrought } from '../../../../lib/evidence/own/bring'
import { kindOf, lookAt, seatFrom, type Look, type NoLook, type Seat } from '../../../../lib/evidence/own/drawing'
import { shortTimes } from '../../../../lib/evidence/own/times'
import type { Item, What } from '../../../../lib/evidence/own/what'
import { hideKeys, tryGround, type NoGround, type OwnGround } from '../../../../lib/evidence/own-ground'
import { readLand, type NoLand } from '../../../../lib/evidence/land'
import type { World } from '../../../../lib/evidence/world'
import type { VectorLayerData } from '../../../../lib/layers/geojson'
import type { Source } from './useOwn'

export type Trial =
  | { as: 'map'; name: string; /** With its key: it is only here until it is kept. */ ground: Omit<OwnGround, 'id' | 'at' | 'by'>; clear: boolean; keyed: boolean; item: Item; s: Source }
  | { as: 'land'; name: string; file: File; n: number; more: boolean; data: VectorLayerData; host: string; s: Source }
  | { as: 'drawing'; name: string; file: File; look: Look; seat: Seat; /** Which of the systems. */ at: number }
/** One that does not say where it goes: the same points are pressed on both. */
export interface Loose { name: string; file: File; look: Look; /** It has a file of its place, and falls far from here in every system. */ lost: boolean }

/** Some of it can be seen through: it goes over the ground, and does not take its place. */
async function lets(b: Blob): Promise<boolean> {
  try { const i = await createImageBitmap(b), c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; x.drawImage(i, 0, 0, 64, 64); i.close(); const { data } = x.getImageData(0, 0, 64, 64); let n = 0; for (let k = 3; k < data.length; k += 4) if (data[k] < 250) n++; return n > 40 } catch { return false }
}
/** Few say it with a word, and "none" is an answer. */
export const sourceOf = (w: What): Source => ({ source: [w.credit, w.host].filter(Boolean).join(' · '), licence: [...new Set([w.fees, w.terms].filter(Boolean))].join(' · ') })

export async function tryMap(w: What, item: Item, at: World): Promise<Trial | NoGround> {
  const template = item.template!, r = await tryGround({ template, levels: item.levels }, at); if (typeof r === 'string') return r
  const name = (item.title || w.title || w.host).slice(0, 80)
  return { as: 'map', name, item, clear: /transparent=true/i.test(template) && await lets(r.picture), keyed: hideKeys(template).keys.length > 0, s: sourceOf(w), ground: { name, url: template, attribution: (w.credit || w.host).slice(0, 200), maxZoom: r.maxZoom, side: r.side, ...(item.levels ? { levels: item.levels } : {}), ...(item.timed && item.said ? { times: shortTimes(item.said) } : {}) } }
}
export async function tryThings(w: What, item: Item, at: World, radius: number): Promise<Trial | NotBrought> {
  const r = await bringThings(w, item, at, radius); if (typeof r === 'string') return r
  const d = await readLand(r.file, r.file.name); return typeof d === 'string' ? d : { as: 'land', name: (item.title || w.title || r.file.name).slice(0, 80), file: r.file, n: r.n, more: r.more, data: d, host: w.host, s: sourceOf(w) }
}
export const tryLand = async (f: File): Promise<Trial | NoLand> => { const d = await readLand(f, f.name); return typeof d === 'string' ? d : { as: 'land', name: f.name, file: f, n: d.features.length, more: false, data: d, host: '', s: { source: '', licence: '' } } }

export type NoFile = NoLook | 'beside' | 'scan' | 'model' | 'other'
/** `f` with the files that were dropped with it. Its bytes are not kept: they are looked at here. */
export async function tryDrawing(f: File, beside: readonly File[], at: World, own: string | null): Promise<Trial | { loose: Loose } | NoLook> {
  const l = await lookAt(f); if (typeof l === 'string') return l
  const s = await seatFrom(l, beside, f.name, at, own)
  return s?.guesses.length ? { as: 'drawing', name: f.name, file: f, look: l, seat: s, at: 0 } : { loose: { name: f.name, file: f, look: l, lost: !!s } }
}
/** The one that is drawn, of all that was dropped, and what goes with it. */
export function sorted(files: readonly File[]): { main: File | null; kind: ReturnType<typeof kindOf>; beside: File[]; /** They come one by one. */ rest: number } {
  const of = files.map((f) => ({ f, k: kindOf(f) })), beside = of.filter((x) => x.k === 'beside').map((x) => x.f), others = of.filter((x) => x.k !== 'beside'), first = others.find((x) => x.k === 'drawing' || x.k === 'data') ?? others[0]
  return { main: first?.f ?? null, kind: first?.k ?? 'beside', beside, rest: Math.max(0, others.length - 1) }
}
