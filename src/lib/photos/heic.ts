// ─── Photos of an iPhone, anywhere in the app ────────────────────────────────
// Safari opens a HEIC by itself; the others mostly do not. So first the browser,
// and only when it cannot, a reader that is brought then (workers/heic.worker.ts).
//   needsReader    does this browser need it for this photo?
//   heicTo         the photo as JPEG, in the sizes that are asked for
//   drawable       the file as it came, or a JPEG of it where it cannot be seen
// One photo at a time on a phone, two on a computer. The file is never changed,
// and it does not leave the browser.

import { looksHeif } from './heif-decode'

export interface Size { px: number; quality: number }
/** What the worker is asked, and what it answers. `no`: `reader` did not come (no network), `damaged` cannot be read, `none` has no small one. */
export interface Asked { n: number; file: Blob; base: string; sizes: readonly Size[]; small: boolean }
export type Trouble = 'reader' | 'damaged' | 'none'
export type Told = { n: number; part: number } | { n: number; no: Trouble } | { n: number; out: Blob[]; full: { width: number; height: number } }
export class NoPicture extends Error { constructor(readonly why: Trouble | 'stopped') { super(why) } }

export const isHeicName = (f: { name: string; type?: string }): boolean => /\.hei[cf]$/i.test(f.name) || /^image\/hei[cf]/i.test(f.type ?? '')
/** By its first bytes: photos change hands with the name of another kind. */
export const isHeicFile = async (f: Blob): Promise<boolean> => { try { return looksHeif(new Uint8Array(await f.slice(0, 64).arrayBuffer())) } catch { return false } }

let blind = false
/** This browser has failed with one that the reader opened: the next ones go straight to the reader. */
export const browserIsBlind = (): boolean => blind
/** True only for a HEIC that this browser does not open. */
export async function needsReader(f: Blob): Promise<boolean> {
  if (!(await isHeicFile(f))) return false
  if (blind) return true
  try { (await createImageBitmap(f)).close(); return false } catch { return true }
}

// ── The queue ────────────────────────────────────────────────────────────────

interface Job { file: Blob; sizes: readonly Size[]; small: boolean; step?: (part: number) => void; done: (x: { out: Blob[]; full: { width: number; height: number } }) => void; fail: (e: NoPicture) => void; stop?: AbortSignal }
const waiting: Job[] = [], idle: Worker[] = []
let busy = 0, count = 0, quiet: ReturnType<typeof setTimeout> | undefined
/** How long a reader with nothing to do is kept: what it has taken of the memory only comes back when it ends. */
const KEEP_MS = 15_000

/** One, or two where there is memory and processors for it. Each photo keeps one busy for seconds, and the page needs its own. */
export function lanesFor(n: { hardwareConcurrency?: number; deviceMemory?: number; userAgent?: string }): number {
  const phone = /Android|iPhone|iPad|Mobile/i.test(n.userAgent ?? ''), cores = n.hardwareConcurrency ?? 2
  // A phone that does not say its memory may have little.
  return cores >= (phone ? 8 : 6) && (n.deviceMemory ?? (phone ? 0 : 8)) >= (phone ? 8 : 4) ? 2 : 1
}

function next(): void {
  clearTimeout(quiet)
  while (waiting.length && busy < lanesFor(navigator)) {
    // The little ones first: they take no time, and with them there is something to look at.
    const i = Math.max(0, waiting.findIndex((j) => j.small)), job = waiting.splice(i, 1)[0]
    if (job.stop?.aborted) { job.fail(new NoPicture('stopped')); continue }
    run(job)
  }
  if (!busy) quiet = setTimeout(() => { for (const w of idle.splice(0)) w.terminate() }, KEEP_MS)
}

function run(job: Job): void {
  let w: Worker, fresh = false
  try { w = idle.pop() ?? (fresh = true, new Worker(new URL('../../workers/heic.worker.ts', import.meta.url), { type: 'module', name: 'heic' })) } catch { job.fail(new NoPicture('reader')); return }
  busy++
  const n = ++count
  const end = (keep: boolean, then: () => void): void => { job.stop?.removeEventListener('abort', halt); w.onmessage = w.onerror = null; busy--; if (keep) idle.push(w); else w.terminate(); then(); next() }
  const halt = (): void => end(false, () => job.fail(new NoPicture('stopped')))
  job.stop?.addEventListener('abort', halt)
  w.onmessage = (e: MessageEvent<Told>) => {
    const m = e.data; if (m.n !== n) return
    if ('part' in m) job.step?.(m.part)
    else if ('no' in m) end(true, () => job.fail(new NoPicture(m.no)))
    else { blind = true; end(true, () => job.done(m)) }
  }
  // Its first photo: it did not load. Later: that photo was too much for it.
  w.onerror = () => end(false, () => job.fail(new NoPicture(fresh ? 'reader' : 'damaged')))
  // An address of its own, whole: the worker is in another folder.
  w.postMessage({ n, file: job.file, base: new URL(`${import.meta.env.BASE_URL ?? '/'}decoders/heif/`, location.href).href, sizes: job.sizes, small: job.small } satisfies Asked)
}

/** The photo as JPEG in each of these sizes, the biggest first. `small`: only the little picture that it carries. Rejects with `NoPicture`. */
export function heicTo(file: Blob, sizes: readonly Size[], o: { small?: boolean; step?: (part: number) => void; stop?: AbortSignal } = {}): Promise<{ out: Blob[]; full: { width: number; height: number } }> {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return Promise.reject(new NoPicture('reader'))
  return new Promise((done, fail) => { waiting.push({ file, sizes, small: !!o.small, step: o.step, stop: o.stop, done, fail }); next() })
}

/** For the places that draw a photo themselves: the same file when the browser opens it, and if not a JPEG of it with its name. Rejects with `NoPicture`. */
export async function drawable(file: File, most = 4096): Promise<File> {
  if (!(await needsReader(file))) return file
  const { out } = await heicTo(file, [{ px: most, quality: 0.9 }])
  return new File([out[0]], `${file.name.replace(/\.hei[cf]$/i, '')}.jpg`, { type: 'image/jpeg', lastModified: file.lastModified })
}

// ── What the file dialog is asked for ────────────────────────────────────────

/** `gallery`: the pictures of the phone. `files`: any file, and on Android the only way that keeps where each one was taken. */
export type Way = 'gallery' | 'files'
export const isAndroid = (ua = navigator.userAgent): boolean => /Android/i.test(ua)
/**
 * Read in the code of WebKit and of Chromium, December 2026:
 *   - Safari gives the HEIC as it is only when `image/*` is there. With the name of
 *     one kind beside it, from 17 to 26.2 it turned the others into that kind
 *     (webkit.org/b/303803): so no `.heic` there.
 *   - The others do not count a HEIC as `image/*` on every computer: it is named.
 *   - Chrome on Android opens the gallery when only pictures and videos are asked
 *     for, and Android takes the place out of what the gallery gives. With any other
 *     kind in the list it opens the files.
 */
export function acceptFor(way: Way, more: readonly string[] = [], ua = navigator.userAgent): string {
  const webkit = /AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg|Android/.test(ua)
  if (way === 'gallery' && isAndroid(ua)) return ['image/*', ...more.filter((x) => /^(image|video)\//.test(x))].join()
  return ['image/*', ...(webkit ? [] : ['.heic', '.heif']), ...more, ...(isAndroid(ua) ? ['application/octet-stream'] : [])].join()
}
