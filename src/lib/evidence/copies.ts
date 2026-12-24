// ─── The smaller copies of a photo ───────────────────────────────────────────
// One to look at and one for the lists. In workers, several at once; in the page
// where a browser cannot do it there.

export interface Copies { work: Blob; thumb: Blob }
export const SIZES = { work: { px: 2048, quality: 0.85 }, thumb: { px: 320, quality: 0.78 } } as const

async function inPage(b: Blob): Promise<Copies | null> {
  try {
    const full = await createImageBitmap(b, { imageOrientation: 'from-image' })
    try {
      const draw = async ({ px, quality }: { px: number; quality: number }): Promise<Blob> => {
        const k = Math.min(1, px / Math.max(full.width, full.height)), c = document.createElement('canvas')
        c.width = Math.max(1, Math.round(full.width * k)); c.height = Math.max(1, Math.round(full.height * k))
        const x = c.getContext('2d'); if (!x) throw new Error('no canvas')
        x.imageSmoothingQuality = 'medium'; x.drawImage(full, 0, 0, c.width, c.height)
        const out = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', quality)); c.width = c.height = 0
        if (!out) throw new Error('no picture')
        return out
      }
      return { work: await draw(SIZES.work), thumb: await draw(SIZES.thumb) }
    } finally { full.close() }
  } catch { return null }
}

/** How many at once: each one holds a whole photo without compressing, some 50 MB. */
export function lanes(): number {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return 1
  const n = navigator as { hardwareConcurrency?: number; deviceMemory?: number }
  return Math.max(1, Math.min(4, Math.floor((n.hardwareConcurrency ?? 2) / 2), n.deviceMemory && n.deviceMemory < 4 ? 2 : 4))
}

/** One photo after another. `null`: this browser cannot draw it. */
export function copier(): { copy(file: Blob): Promise<Copies | null>; end(): void } {
  let worker: Worker | null = null, broken = typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined', n = 0
  const end = (): void => { worker?.terminate(); worker = null }
  const there = (file: Blob): Promise<Copies | null | 'broken'> => new Promise((res) => {
    try { worker ??= new Worker(new URL('../../workers/photo-copy.worker.ts', import.meta.url), { type: 'module' }) } catch { res('broken'); return }
    const mine = ++n
    worker.onmessage = (e: MessageEvent<{ n: number; copies: Copies | null }>) => { if (e.data.n === mine) res(e.data.copies) }
    // It did not load, or it ran out of memory: the page does it from here on.
    worker.onerror = () => res('broken')
    worker.postMessage({ n: mine, file })
  })
  return {
    async copy(file) {
      if (!broken) { const r = await there(file); if (r !== 'broken') return r; broken = true; end() }
      return inPage(file)
    },
    end,
  }
}
