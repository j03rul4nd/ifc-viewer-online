// The picture of a version, wherever one is shown. Better covers go here and
// nowhere else. Without one, a plain tile: never a drawing that is not of it.

import { useEffect, useState } from 'react'
import { Box } from 'lucide-react'
import { modelRegistry } from '../../../lib/model-registry'
import { onPicture, pictureNow, pictureOf } from '../../../lib/compare/any/pictures'
import type { Version } from '../../../lib/compare/any/version'

export default function VersionPicture({ v, className = '' }: { v: Pick<Version, 'key' | 'modelId' | 'cover'>; className?: string }) {
  const [url, set] = useState<string | null>(() => pictureNow(v.key) ?? null), live = v.modelId ? modelRegistry.get(v.modelId)?.thumbnailUrl : undefined
  useEffect(() => {
    let on = true, made: string | null = null
    // The one of Files, when it was never compared.
    const look = (): void => { void pictureOf(v.key).then(async (u) => {
      const b = u || made ? null : await v.cover?.().catch(() => null)
      if (!on) return
      if (b) made = URL.createObjectURL(b)
      set(u ?? made)
    }) }
    look()
    const off = onPicture(look)
    return () => { on = false; off(); if (made) URL.revokeObjectURL(made) }
  }, [v.key]) // eslint-disable-line react-hooks/exhaustive-deps
  const src = url ?? live
  return (
    <span aria-hidden className={`relative block overflow-hidden rounded-[8px] bg-[var(--surface-2)] ${className}`}>
      {src ? <img src={src} alt="" className="absolute inset-0 w-full h-full object-cover" /> : <Box size={20} strokeWidth={1.4} className="absolute inset-0 m-auto text-[var(--text-faint)]" />}
    </span>
  )
}
