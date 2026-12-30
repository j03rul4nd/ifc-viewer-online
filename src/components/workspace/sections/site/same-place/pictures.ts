// The pictures of a place, opened before they are asked for. A photo of a phone
// takes a tenth of a second to open: with the next and the one before already
// open, going from one to another is not waited for. Few at a time, because open
// they take thirty times what they take closed.

import { fileOf, onPicture, type Size } from '../../../../../lib/evidence/store'

/** As it is asked by the stage: the copy of 2,048 px, or as many as its screen has. */
interface Held { copy: ImageBitmap | null; big: ImageBitmap | null; state: 'coming' | 'here' | 'none'; off: () => void }
export interface Pictures {
  /** The ones to have ready, the most urgent first. The others are closed. */
  want(ids: readonly string[]): void
  /** The one or two that are seen, with as many pixels as their long side takes on the screen. */
  sharp(ids: readonly string[], px: number): void
  get(id: string): { bmp: ImageBitmap | null; none: boolean }
  onChange(f: (id: string) => void): () => void
  /** All of them. It can be asked again. */
  close(): void
  /** Pixels open now, for the tests. */
  size(): { open: number; pixels: number }
}
type Read = (id: string, size: Size) => Promise<Blob | null>
type Open = (b: Blob, px?: number) => Promise<ImageBitmap>
/** `px`: its long side. Only the browser that opens it knows which one that is. */
const openIt: Open = async (b, px) => {
  const bmp = await createImageBitmap(b), long = Math.max(bmp.width, bmp.height); if (!px || long <= px * 1.05) return bmp
  const small = await createImageBitmap(bmp, { resizeWidth: Math.round((bmp.width * px) / long), resizeHeight: Math.round((bmp.height * px) / long), resizeQuality: 'high' }); bmp.close(); return small
}

export function picturesOf(read: Read = fileOf, open: Open = openIt, heard: (id: string, f: () => void) => () => void = onPicture): Pictures {
  const all = new Map<string, Held>(), subs = new Set<(id: string) => void>(); let line: string[] = [], busy = 0, seen: readonly string[] = [], turn = 0
  const tell = (id: string): void => { for (const f of [...subs]) f(id) }, shut = (h: Held): void => { h.copy?.close(); h.big?.close(); h.copy = h.big = null; h.off() }
  const load = async (id: string, h: Held): Promise<void> => {
    const b = await read(id, 'work').catch(() => null), bmp = b && all.get(id) === h ? await open(b).catch(() => null) : null
    if (all.get(id) !== h) { bmp?.close(); return }
    const was = h.copy; h.copy = bmp ?? was; if (bmp) was?.close(); h.state = h.copy ? 'here' : 'none'; tell(id)
  }
  // Two at a time: more, and the one that is asked for waits for the ones that may be.
  const go = (): void => { while (busy < 2) { const id = line.find((x) => all.get(x)?.state === 'coming'); if (!id) return; line = line.filter((x) => x !== id); busy++; void load(id, all.get(id)!).finally(() => { busy--; go() }) } }
  return {
    want(ids) {
      for (const [id, h] of all) if (!ids.includes(id)) { all.delete(id); shut(h) }
      for (const id of ids) if (!all.has(id)) { const h: Held = { copy: null, big: null, state: 'coming', off: () => undefined }; all.set(id, h); h.off = heard(id, () => { if (all.get(id) === h && h.state !== 'coming') void load(id, h) }) }
      line = ids.filter((id) => all.get(id)!.state === 'coming'); go()
    },
    sharp(ids, px) {
      seen = ids.slice(0, 2); const mine = ++turn
      for (const [id, h] of all) if (h.big && !seen.includes(id)) { h.big.close(); h.big = null; tell(id) }
      void (async () => {
        for (const id of seen) {
          const h = all.get(id), has = h && (h.big ?? h.copy); if (!h || !has || px <= Math.max(has.width, has.height) * 1.1) continue
          const b = await read(id, 'original').catch(() => null); if (!b || mine !== turn || all.get(id) !== h) continue
          const bmp = await open(b, px).catch(() => null); if (!bmp) continue
          if (mine !== turn || all.get(id) !== h || Math.max(bmp.width, bmp.height) <= Math.max(has.width, has.height)) { bmp.close(); continue }
          h.big?.close(); h.big = bmp; tell(id)
        }
      })()
    },
    get: (id) => { const h = all.get(id); return { bmp: h?.big ?? h?.copy ?? null, none: h?.state === 'none' } },
    onChange: (f) => { subs.add(f); return () => { subs.delete(f) } },
    close: () => { turn++; line = []; for (const h of all.values()) shut(h); all.clear() },
    size: () => { const l = [...all.values()].flatMap((h) => [h.copy, h.big].filter((x): x is ImageBitmap => !!x)); return { open: l.length, pixels: l.reduce((n, x) => n + x.width * x.height, 0) } },
  }
}
