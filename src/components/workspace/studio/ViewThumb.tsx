// The picture of a saved view: shipped with the samples, or captured when the
// view was saved and kept next to the files it shows.

import { useEffect, useState } from 'react'
import { localCdeStore } from '../../../lib/workspace/cde/store'
import { viewThumbKey, type SceneView } from '../../../lib/workspace/scenes/views'

export const THUMB_EVENT = 'ifc:view-thumb'

export function useThumb(view: SceneView | undefined): string | null {
  const [src, setSrc] = useState<string | null>(view?.thumb ?? null)
  const id = view?.id, own = view?.thumb
  useEffect(() => {
    if (!id) { setSrc(null); return }
    let live = true, url: string | null = null
    const read = async () => {
      const blob = await localCdeStore.getBlob(viewThumbKey(id)).catch(() => null)
      if (!live) return
      if (url) URL.revokeObjectURL(url)
      url = blob ? URL.createObjectURL(blob) : null
      setSrc(url ?? own ?? null)
    }
    void read()
    const on = (e: Event) => { if ((e as CustomEvent<string>).detail === id) void read() }
    addEventListener(THUMB_EVENT, on)
    return () => { live = false; removeEventListener(THUMB_EVENT, on); if (url) URL.revokeObjectURL(url) }
  }, [id, own])
  return src
}

export function ViewThumb({ view, className = '' }: { view: SceneView | undefined; className?: string }) {
  const src = useThumb(view)
  return (
    <span className={`block relative aspect-[16/10] overflow-hidden bg-[var(--surface-2)] ${className}`}>
      {src && <img src={src} alt="" loading="lazy" decoding="async" draggable={false} className="absolute inset-0 w-full h-full object-cover" />}
    </span>
  )
}
