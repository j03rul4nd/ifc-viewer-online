// The picture of a scene, taken when it was saved. Without one, a plain tile.

import { Aperture } from 'lucide-react'
import type { Scene } from '../../lib/open-mine/scenes'

export default function ScenePicture({ s, className = '' }: { s: Pick<Scene, 'picture'>; className?: string }) {
  return (
    <span aria-hidden className={`relative block overflow-hidden rounded-[8px] bg-[var(--surface-2)] ${className}`}>
      {s.picture ? <img src={s.picture} alt="" className="absolute inset-0 w-full h-full object-cover" /> : <Aperture size={18} strokeWidth={1.4} className="absolute inset-0 m-auto text-[var(--text-faint)]" />}
    </span>
  )
}
/** Two with one name are told apart by who made them. */
export const nameOf = (s: Pick<Scene, 'name' | 'twin' | 'by'>): string => (s.twin && s.by ? `${s.name} · ${s.by}` : s.name)
