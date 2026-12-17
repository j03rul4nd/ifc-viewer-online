// The viewer behind the studio: the same engine as the free viewer, embedded
// with a clean canvas and driven by its public messages. One request, one
// answer; nothing here knows about the screen around it.

import { useCallback, useEffect, useRef, useState } from 'react'

export interface Reply { ok: boolean; error?: string; data?: unknown; modelId?: string }
export type Send = (type: string, body?: Record<string, unknown>, transfer?: Transferable[]) => Promise<Reply>

export function viewerSrc(lang: string): string {
  const base = import.meta.env.BASE_URL ?? '/'
  return `${base}?embed=1&ui=article&explore=0&wheel=always&lang=${encodeURIComponent(lang)}`
}

export function useViewer(timeoutMs = 120_000): { frame: React.RefObject<HTMLIFrameElement>; ready: boolean; send: Send } {
  const frame = useRef<HTMLIFrameElement>(null)
  const waiting = useRef(new Map<string, (r: Reply) => void>())
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const pending = waiting.current
    const onMsg = (e: MessageEvent) => {
      const d = e.data as { source?: string; type?: string; requestId?: string; ok?: boolean; error?: string; message?: string; data?: unknown; modelId?: string } | null
      if (e.source !== frame.current?.contentWindow || e.origin !== location.origin || d?.source !== 'ifc-validator') return
      if (d.type === 'ready') { setReady(true); return }
      const done = d.requestId ? pending.get(d.requestId) : undefined
      if (!done) return
      if (d.type === 'result') done({ ok: !!d.ok, error: d.error, data: d.data })
      else if (d.type === 'model-loaded') done({ ok: true, modelId: d.modelId })
      else if (d.type === 'model-error') done({ ok: false, error: d.message })
    }
    addEventListener('message', onMsg)
    return () => { removeEventListener('message', onMsg); for (const f of pending.values()) f({ ok: false, error: 'closed' }); pending.clear() }
  }, [])

  const send = useCallback<Send>((type, body = {}, transfer = []) => new Promise((resolve) => {
    const w = frame.current?.contentWindow
    if (!w) { resolve({ ok: false, error: 'closed' }); return }
    const requestId = `st-${Math.random().toString(36).slice(2)}`
    const t = setTimeout(() => finish({ ok: false, error: 'timeout' }), timeoutMs)
    const finish = (r: Reply) => { clearTimeout(t); waiting.current.delete(requestId); resolve(r) }
    waiting.current.set(requestId, finish)
    w.postMessage({ ...body, type: `ifcviewer:${type}`, requestId }, location.origin, transfer)
  }), [timeoutMs])

  return { frame, ready, send }
}

/** A small picture of what is on screen, cropped to 16:10. */
export async function shrink(dataUrl: string, width = 960): Promise<Blob | null> {
  try {
    const img = new Image()
    img.src = dataUrl
    await img.decode()
    const height = Math.round(width / 1.6)
    const c = document.createElement('canvas')
    c.width = width; c.height = height
    const s = Math.max(width / img.width, height / img.height)
    const g = c.getContext('2d')!
    g.imageSmoothingQuality = 'high'
    g.drawImage(img, (width - img.width * s) / 2, (height - img.height * s) / 2, img.width * s, img.height * s)
    return await new Promise((res) => c.toBlob(res, 'image/webp', 0.82))
  } catch { return null }
}
